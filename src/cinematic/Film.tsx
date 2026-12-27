// Opt-in "film" look for cinematic scenes (sw19+): `cinematic.look = "film"` (or an object of overrides).
// Works under --gl=swangle (CPU) because it does NOT use EffectComposer: a priority-1 useFrame takes over
// rendering, draws the scene into a HalfFloat render target (+ depth texture) and runs our own passes:
//   bloom (bright-pass at 1/4 res + 2x separable gaussian) -> depth-of-field (golden-angle gather, CoC from
//   depth vs the per-shot focus distance) -> exposure + ACES (same maths as three's ACESFilmic) -> warm/teal
//   split-tone grade, contrast, saturation -> vignette -> deterministic film grain (seed = frame).
// Focus: camera key `focus: [x,y,z]` (world point, keyed/eased like pos/look); default = the camera `look` target.
// Optional camera keys `aperture` (CoC scale) also sample per frame.
// Scenes without `look` never mount this component, so old episodes render exactly as before.
import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { camPose, DEG, Key, sample } from './tracks';

export type FilmLook = {
  bokeh?: number;      // extra weight of bright samples in the DOF gather (pops bokeh discs on practical lights)
  halation?: number;   // 0..1 warm/red tint of the bloom (film halation)
  aperture?: number;   // max CoC radius as a fraction of frame height for objects far from focus (0 = no DOF)
  dofScale?: number;   // CoC = aperture * clamp(|d - focus| / d * dofScale, 0, 1)
  bloom?: number;      // bloom strength
  threshold?: number;  // linear luminance (pre-exposure) where bloom starts
  knee?: number;
  warm?: string;       // highlight tint
  teal?: string;       // shadow tint
  grade?: number;      // split-tone amount 0..1
  contrast?: number;   // S-curve amount
  saturation?: number;
  lift?: number;       // black lift (keeps toon faces from crushing)
  dark?: number;       // af02: dark grade dial, 0 = off (default), 1 = recipe A
  vignette?: number;
  grain?: number;
  exposure?: number;   // multiplies the scene exposure
  mblur?: number;      // nt01: camera motion blur, shutter as a fraction of the frame (0 = off). Camera key `mblur` overrides per frame
  msaa?: number;       // nt01: MSAA samples of the scene target (0 = off)
  dofTaps?: number;    // nt01: depth-of-field samples (40 = the original kernel, above that also jittered)
  dofDead?: number;    // nt01: metres around the focus plane that stay fully sharp
};

export const FILM_DEFAULT: Required<FilmLook> = {
  aperture: 0.016, dofScale: 2.6, bloom: 1.0, threshold: 1.35, knee: 0.6, bokeh: 2.2, halation: 0.55,
  warm: '#ffb56b', teal: '#1f6f7a', grade: 0.8, contrast: 0.3, saturation: 1.12, lift: 0.006,
  dark: 0, vignette: 0.58, grain: 0.045, exposure: 1.0, mblur: 0, msaa: 0, dofDead: 0, dofTaps: 40,
};

export const filmOf = (look: any): Required<FilmLook> | null => {
  if (!look) return null;
  if (look === 'film') return FILM_DEFAULT;
  if (typeof look === 'object' && (look.type ?? look.preset ?? 'film') === 'film') return { ...FILM_DEFAULT, ...look };
  return null;
};

const VERT0 = 'varying vec2 vUv0; void main(){ vUv0 = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'; // composite
const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const BRIGHT = `
uniform sampler2D tColor; uniform float threshold; uniform float knee; uniform vec2 texel; varying vec2 vUv;
void main(){
  // 4-tap box downsample (input is full res, target 1/4) then soft-knee threshold
  vec3 c = texture2D(tColor, vUv + texel * vec2(-1.0,-1.0)).rgb + texture2D(tColor, vUv + texel * vec2(1.0,-1.0)).rgb
         + texture2D(tColor, vUv + texel * vec2(-1.0, 1.0)).rgb + texture2D(tColor, vUv + texel * vec2(1.0, 1.0)).rgb;
  c *= 0.25;
  float l = max(c.r, max(c.g, c.b));
  float soft = clamp(l - threshold + knee, 0.0, 2.0 * knee); soft = soft * soft / (4.0 * knee + 1e-4);
  float w = max(soft, l - threshold) / max(l, 1e-4);
  gl_FragColor = vec4(min(c * w, vec3(12.0)), 1.0);
}`;

const BLUR = `
uniform sampler2D tSrc; uniform vec2 dir; varying vec2 vUv;
void main(){
  vec3 c = texture2D(tSrc, vUv).rgb * 0.227027;
  c += texture2D(tSrc, vUv + dir * 1.3846).rgb * 0.3162162; c += texture2D(tSrc, vUv - dir * 1.3846).rgb * 0.3162162;
  c += texture2D(tSrc, vUv + dir * 3.2308).rgb * 0.0702703; c += texture2D(tSrc, vUv - dir * 3.2308).rgb * 0.0702703;
  gl_FragColor = vec4(c, 1.0);
}`;

// camera motion blur: rebuild the world point from depth, project it with the camera at shutter open / close, average along that path
const MBLUR = `
uniform sampler2D tColor; uniform sampler2D tDepth; uniform mat4 invVP; uniform mat4 vp0; uniform mat4 vp1; uniform float maxLen; uniform float aspect; uniform float seed; varying vec2 vUv;
// af02: optional dark grade (film.dark: 0 = off, 1 = recipe A: curve 0/0 .25/.15 .5/.38 .75/.67 1/.95, cool shadows, saturation .88, corner fall-off)
float her(float u, float a, float b, float m, float n){ float u2 = u * u, u3 = u2 * u; return a * (2.0 * u3 - 3.0 * u2 + 1.0) + m * (u3 - 2.0 * u2 + u) + b * (3.0 * u2 - 2.0 * u3) + n * (u3 - u2); }
float crv(float x){ return x < 0.25 ? her(x*4.0-0.0, 0.000, 0.150, 0.13304, 0.18393) : x < 0.5 ? her(x*4.0-1.0, 0.150, 0.380, 0.18393, 0.27125) : x < 0.75 ? her(x*4.0-2.0, 0.380, 0.670, 0.27125, 0.29107) : her(x*4.0-3.0, 0.670, 0.950, 0.29107, 0.27446); }
vec3 darkGrade(vec3 c, vec2 uv){
  vec3 g = vec3(crv(c.r), crv(c.g), crv(c.b));
  float L = max(g.r, max(g.g, g.b)) + min(g.r, min(g.g, g.b));
  float s = clamp((0.333 - L) * 4.0 + 0.5, 0.0, 1.0) * 0.7, m = clamp((L - 0.333) * 4.0 + 0.5, 0.0, 1.0) * clamp((1.0 - L - 0.333) * 4.0 + 0.5, 0.0, 1.0) * 0.7;
  g = clamp(g + vec3(-0.05, 0.0, 0.07) * s + vec3(-0.01, 0.0, 0.02) * m, 0.0, 1.0);
  g = mix(vec3(dot(g, vec3(0.299, 0.587, 0.114))), g, 0.88);
  float a = cos(0.6283185 * length((uv - 0.5) * res) / (0.5 * length(res)));
  return clamp(mix(c, g * a * a * a * a, dark), 0.0, 1.0);
}
float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 cl(vec2 v){ float l = length(v * vec2(aspect, 1.0)); return l > maxLen ? v * (maxLen / l) : v; }
void main(){
  float d = texture2D(tDepth, vUv).x;
  vec4 w = invVP * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); w /= w.w;
  vec4 a = vp0 * w, b = vp1 * w;
  vec2 va = a.w > 0.0 ? cl(a.xy / a.w * 0.5 + 0.5 - vUv) : vec2(0.0), vb = b.w > 0.0 ? cl(b.xy / b.w * 0.5 + 0.5 - vUv) : vec2(0.0);
  float j = hash(gl_FragCoord.xy + seed) - 0.5;
  vec3 acc = vec3(0.0);
  for (int i = 0; i < 12; i++) { float u = (float(i) + 0.5 + j * 0.8) / 12.0 * 2.0 - 1.0; acc += min(texture2D(tColor, clamp(vUv + (u < 0.0 ? -u * va : u * vb), 0.001, 0.999)).rgb, vec3(24.0)); }
  gl_FragColor = vec4(acc / 12.0, texture2D(tColor, vUv).a);
}`;

const COMPOSITE = `
#include <packing>
uniform sampler2D tColor; uniform sampler2D tDepth; uniform sampler2D tBloom;
uniform float cNear; uniform float cFar; uniform float focus; uniform float aperture; uniform float dofScale;
uniform vec2 res; uniform float bloom; uniform float exposure; uniform float bokeh; uniform float halation;
uniform vec3 warm; uniform vec3 teal; uniform float grade; uniform float contrast; uniform float saturation; uniform float lift;
uniform vec4 ripple; uniform float drain; uniform float inv; uniform float dofDead; uniform float vignette; uniform float dark; uniform float grain; uniform float seed; uniform float srgbInput;
varying vec2 vUv0;

float viewDist(vec2 uv){ float d = texture2D(tDepth, uv).x; return -perspectiveDepthToViewZ(d, cNear, cFar); }
float cocPx(float dist){ return aperture * res.y * clamp(max(0.0, abs(dist - focus) - dofDead) / max(dist, 1e-3) * dofScale, 0.0, 1.0); }

vec3 RRTAndODTFit(vec3 v){ vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
vec3 aces(vec3 color){
  const mat3 I = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
  const mat3 O = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
  color *= exposure / 0.6; color = I * color; color = RRTAndODTFit(color); color = O * color; return clamp(color, 0.0, 1.0);
}
vec3 toSRGB(vec3 c){ return mix(pow(c, vec3(1.0 / 2.4)) * 1.055 - 0.055, c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))); }
float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }

void main(){
  vec2 texel = 1.0 / res;
  // af01: snap shockwave (ripple = centre uv, radius in frame heights, strength): glass ring that bends the picture; drain = colour loss inside the ring
  vec2 rv = (vUv0 - ripple.xy) * vec2(res.x / res.y, 1.0); float rd = length(rv); float rw = exp(-pow((rd - ripple.z) / 0.035, 2.0)) - 0.6 * exp(-pow((rd - ripple.z + 0.075) / 0.03, 2.0));
  vec2 vUv = ripple.w > 0.0 ? clamp(vUv0 - (rv / max(rd, 1e-3) * rw + rv * 1.6 * (1.0 - smoothstep(0.0, max(ripple.z, 0.02), rd))) * ripple.w * vec2(res.y / res.x, 1.0), 0.001, 0.999) : vUv0;
  float cd = viewDist(vUv);
  float cc = cocPx(cd);
  vec3 col = texture2D(tColor, vUv).rgb;
  if (cc > 0.75) {
    vec3 acc = col; float ws = 1.0;
    float dofJit = DOFN > 40 ? (hash(gl_FragCoord.xy) - 0.5) * 0.5 : 0.0;
    const int N = DOFN;
    for (int i = 0; i < N; i++) {
      float fi = float(i) + 0.5;
      float r = sqrt(fi / float(N)) * cc;
      float a = fi * 2.39996323 + dofJit;
      vec2 suv = vUv + vec2(cos(a), sin(a)) * r * texel;
      float sd = viewDist(suv);
      float sc = cocPx(sd);
      // behind the centre: always (the centre's own blur covers it); in front: only if that sample is itself blurred enough to reach us
      float w = sd >= cd - 0.05 ? 1.0 : smoothstep(r - 1.0, r + 1.0, sc);
      vec3 sc3 = texture2D(tColor, suv).rgb;
      w *= 1.0 + bokeh * max(0.0, dot(sc3, vec3(0.2126, 0.7152, 0.0722)) - 0.9);
      acc += sc3 * w; ws += w;
    }
    col = acc / ws;
  }
  vec3 bl = texture2D(tBloom, vUv).rgb;
  col += bl * bloom * mix(vec3(1.0), vec3(1.25, 0.72, 0.45), halation);
  vec3 c = srgbInput > 0.5 ? col : col; // (8-bit sRGB targets are decoded by the sampler, so both paths are linear here)
  c = toSRGB(aces(c));
  // warm highlights / teal shadows split tone (display space), luminance-preserving-ish
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float sh = 1.0 - smoothstep(0.0, 0.42, l), hi = smoothstep(0.38, 1.0, l);
  // multiplicative tints (normalised to unit luminance) so blacks stay black (an additive tint read as a grey veil)
  vec3 tN = teal / max(dot(teal, vec3(0.2126, 0.7152, 0.0722)), 1e-3);
  vec3 wN = warm / max(dot(warm, vec3(0.2126, 0.7152, 0.0722)), 1e-3);
  c *= mix(vec3(1.0), tN, sh * grade * 0.35);
  c *= mix(vec3(1.0), wN, hi * grade * 0.22);
  // gentle S-curve around 0.45 + saturation + black lift
  c = clamp(c, 0.0, 1.0);
  c = mix(c, c * c * (3.0 - 2.0 * c), contrast);
  l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, saturation);
  if (inv > 0.0) c = mix(c, vec3(1.0) - clamp(c, 0.0, 1.0), inv);
  if (drain > 0.0) { float ins = 1.0 - smoothstep(ripple.z - 0.05, ripple.z + 0.01, rd); vec3 st = mix(vec3(l), c, 0.34) * vec3(0.80, 0.98, 1.22); c = mix(c, clamp(st * 1.04, 0.0, 1.0), drain * ins * clamp(texture2D(tColor, vUv).a, 0.0, 1.0)); /* af02: alpha 0 = keeps its colour */ c += vec3(0.35, 0.6, 0.8) * ripple.w * 5.0 * max(rw, 0.0) * 0.5; }
  c = lift + c * (1.0 - lift);
  // vignette (portrait: slightly elliptical)
  vec2 q = (vUv - 0.5) * vec2(1.0, 0.82);
  c *= 1.0 - vignette * smoothstep(0.28, 0.78, length(q) * 1.414);
  if (dark > 0.0) c = darkGrade(clamp(c, 0.0, 1.0), vUv0);
  // deterministic grain, stronger in the mids
  float g = hash(vUv * res + seed * 17.13) + hash(vUv * res * 1.7 - seed * 9.71) - 1.0;
  c += g * grain * (0.35 + 0.65 * (1.0 - abs(l - 0.5) * 2.0));
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

type Targets = { w: number; h: number; main: THREE.WebGLRenderTarget; a: THREE.WebGLRenderTarget; b: THREE.WebGLRenderTarget; half: boolean; mb?: THREE.WebGLRenderTarget };

export const FilmPass: React.FC<{ film: Required<FilmLook>; camKeys: Key[]; exposure: number; cam?: { fov?: number; keys: Key[]; shake?: number } }> = ({ film, camKeys, exposure, cam: camSpec }) => {
  const { fps } = useVideoConfig();
  const gl = useThree((s) => s.gl);
  const frame = useCurrentFrame();
  const tg = useRef<Targets | null>(null);
  const quad = useMemo(() => {
    const scene = new THREE.Scene();
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const mk = (fs: string, u: Record<string, any>) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
    const bright = mk(BRIGHT, { tColor: { value: null }, threshold: { value: 1 }, knee: { value: 0.4 }, texel: { value: new THREE.Vector2() } });
    const blur = mk(BLUR, { tSrc: { value: null }, dir: { value: new THREE.Vector2() } });
    const comp = mk(COMPOSITE, {
      tColor: { value: null }, tDepth: { value: null }, tBloom: { value: null }, cNear: { value: 0.05 }, cFar: { value: 5000 },
      focus: { value: 5 }, aperture: { value: 0 }, dofScale: { value: 1 }, res: { value: new THREE.Vector2(1, 1) }, bloom: { value: 0 },
      exposure: { value: 1 }, bokeh: { value: 0 }, halation: { value: 0 }, warm: { value: new THREE.Color() }, teal: { value: new THREE.Color() }, grade: { value: 0 }, contrast: { value: 0 },
      saturation: { value: 1 }, lift: { value: 0 }, vignette: { value: 0 }, dark: { value: 0 }, grain: { value: 0 }, ripple: { value: new THREE.Vector4(0.5, 0.5, 9, 0) }, drain: { value: 0 }, inv: { value: 0 }, dofDead: { value: 0 }, seed: { value: 0 }, srgbInput: { value: 0 },
    });
    comp.vertexShader = VERT0; comp.defines = { DOFN: Math.round(film.dofTaps) };
    const mb = mk(MBLUR, { tColor: { value: null }, tDepth: { value: null }, invVP: { value: new THREE.Matrix4() }, vp0: { value: new THREE.Matrix4() }, vp1: { value: new THREE.Matrix4() }, maxLen: { value: 0.07 }, aspect: { value: 0.5625 }, seed: { value: 0 } });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), comp);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return { scene, cam, mesh, bright, blur, comp, mb };
  }, [film.dofTaps]);
  // hard cuts = two `pos` keys one frame apart; the shutter never opens across one
  const cuts = useMemo(() => { const k = camKeys.filter((q) => q.pos !== undefined).sort((a, b) => a.at - b.at); return k.slice(1).filter((q, i) => q.at - k[i].at <= 1.01).map((q) => q.at); }, [camKeys]);

  useFrame((state) => {
    const { scene, camera } = state;
    const size = gl.getDrawingBufferSize(new THREE.Vector2());
    const w = Math.max(1, Math.floor(size.x)), h = Math.max(1, Math.floor(size.y));
    if (!tg.current || tg.current.w !== w || tg.current.h !== h) {
      tg.current?.main.dispose(); tg.current?.a.dispose(); tg.current?.b.dispose(); tg.current?.mb?.dispose();
      const half = gl.capabilities.isWebGL2 && (gl.extensions.has('EXT_color_buffer_float') || gl.extensions.has('EXT_color_buffer_half_float'));
      const depthTexture = new THREE.DepthTexture(w, h);
      depthTexture.type = THREE.UnsignedIntType;
      const main = new THREE.WebGLRenderTarget(w, h, { type: half ? THREE.HalfFloatType : THREE.UnsignedByteType, depthTexture, depthBuffer: true, samples: film.msaa });
      if (!half) main.texture.colorSpace = THREE.SRGBColorSpace; // 8-bit fallback: store sRGB-encoded (no dark banding)
      const bw = Math.max(1, Math.floor(w / 4)), bh = Math.max(1, Math.floor(h / 4));
      const opt = { type: half ? THREE.HalfFloatType : THREE.UnsignedByteType, depthBuffer: false };
      const a = new THREE.WebGLRenderTarget(bw, bh, opt), b = new THREE.WebGLRenderTarget(bw, bh, opt);
      [main.texture, a.texture, b.texture].forEach((t) => { t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; });
      tg.current = { w, h, main, a, b, half };
      // eslint-disable-next-line no-console
      console.log(`[film] targets ${w}x${h} ${half ? 'HalfFloat' : 'UnsignedByte sRGB'}`);
    }
    const T = tg.current;
    const cam = camera as THREE.PerspectiveCamera;
    // 1. scene -> HDR target (three skips tone mapping/sRGB for render targets: we do both in the composite)
    gl.setRenderTarget(T.main); gl.clear(); gl.render(scene, cam);
    // 2. bloom: bright pass 1/4 res, blur a->b->a twice (growing radius)
    const { mesh, bright, blur, comp, mb } = quad;
    let colorTex = T.main.texture;
    const shutter = camSpec ? sample<number>(camKeys, 'mblur', frame, film.mblur) : 0;
    if (shutter > 0.001 && camSpec) {
      let f0 = frame - shutter / 2, f1 = frame + shutter / 2;
      for (const c of cuts) { if (frame >= c && f0 < c) f0 = c; if (frame < c && f1 > c - 1) f1 = Math.max(frame, c - 1); }
      const vp = (fr: number) => {
        const q = camPose(camSpec, fr, fps), c = new THREE.PerspectiveCamera(q.fov, cam.aspect, cam.near, cam.far);
        c.position.set(q.pos[0], q.pos[1], q.pos[2]); c.lookAt(q.look[0], q.look[1], q.look[2]); c.rotateZ(q.roll * DEG); c.updateMatrixWorld(true); c.updateProjectionMatrix();
        return new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
      };
      if (!T.mb) { T.mb = new THREE.WebGLRenderTarget(w, h, { type: T.half ? THREE.HalfFloatType : THREE.UnsignedByteType, depthBuffer: false }); T.mb.texture.minFilter = T.mb.texture.magFilter = THREE.LinearFilter; if (!T.half) T.mb.texture.colorSpace = THREE.SRGBColorSpace; }
      const m = mb.uniforms; m.tColor.value = T.main.texture; m.tDepth.value = T.main.depthTexture; m.invVP.value.copy(vp(frame)).invert(); m.vp0.value.copy(vp(f0)); m.vp1.value.copy(vp(f1)); m.aspect.value = w / h; m.seed.value = frame % 61;
      mesh.material = mb; gl.setRenderTarget(T.mb); gl.render(quad.scene, quad.cam); colorTex = T.mb.texture;
    }
    mesh.material = bright;
    bright.uniforms.tColor.value = colorTex;
    bright.uniforms.threshold.value = film.threshold; bright.uniforms.knee.value = film.knee;
    bright.uniforms.texel.value.set(1 / w, 1 / h);
    gl.setRenderTarget(T.a); gl.render(quad.scene, quad.cam);
    mesh.material = blur;
    for (const r of [1, 2.2, 4.0]) {
      blur.uniforms.tSrc.value = T.a.texture; blur.uniforms.dir.value.set(r / T.a.width, 0);
      gl.setRenderTarget(T.b); gl.render(quad.scene, quad.cam);
      blur.uniforms.tSrc.value = T.b.texture; blur.uniforms.dir.value.set(0, r / T.a.height);
      gl.setRenderTarget(T.a); gl.render(quad.scene, quad.cam);
    }
    // 3. composite to screen
    const f = state.camera.position;
    const look = sample<number[]>(camKeys, 'look', frame, [0, 1, 0]);
    const fp = sample<number[]>(camKeys, 'focus', frame, look);
    const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd);
    const fd = Math.max(0.2, new THREE.Vector3(fp[0] - f.x, fp[1] - f.y, fp[2] - f.z).dot(fwd));
    const u = comp.uniforms;
    u.dofDead.value = film.dofDead; u.tColor.value = colorTex; u.tDepth.value = T.main.depthTexture; u.tBloom.value = T.a.texture;
    u.cNear.value = cam.near; u.cFar.value = cam.far; u.focus.value = fd;
    u.aperture.value = sample<number>(camKeys, 'aperture', frame, film.aperture);
    u.dofScale.value = film.dofScale; u.res.value.set(w, h);
    u.bloom.value = film.bloom; u.bokeh.value = film.bokeh; u.halation.value = film.halation; u.exposure.value = exposure * film.exposure;
    u.warm.value.set(film.warm); u.teal.value.set(film.teal);
    u.grade.value = film.grade; u.contrast.value = film.contrast; u.saturation.value = film.saturation; u.lift.value = film.lift;
    u.vignette.value = film.vignette; u.dark.value = film.dark ?? 0; u.grain.value = film.grain; u.seed.value = frame % 997; u.srgbInput.value = T.half ? 0 : 1;
    { const r = sample<number[]>(camKeys, 'ripple', frame, [0.5, 0.5, 9, 0]); u.ripple.value.set(r[0], 1 - r[1], r[2], r[3]); u.inv.value = sample<number>(camKeys, 'inv', frame, 0); u.drain.value = sample<number>(camKeys, 'drain', frame, 0); u.saturation.value = sample<number>(camKeys, 'sat', frame, film.saturation); } // af01 (defaults = no change)
    mesh.material = comp;
    gl.setRenderTarget(null); gl.render(quad.scene, quad.cam);
  }, 1);
  return null;
};
