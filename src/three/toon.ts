// Toon (cel-shaded) material system: hard 3-band lighting + inverted-hull
// outlines in the ODDLY palette.
import * as THREE from 'three';

export const INK = '#101B32';

export const PAL = {
  navy: '#101B32',
  blue: '#2865A5',
  lightBlue: '#7FC8FF',
  yellow: '#FFD447',
  white: '#FFFFFF',
  skin: '#F7CBA6',
  hair: '#1B1E2B',
  red: '#FF5A5F',
  pink: '#F49AB0',
};

/** shadow-band multiplier RGB; cel-toon style cool tint (was flat 110,110,110 grey). */
const SHADOW_BAND = [104, 108, 148];
let gradient: THREE.DataTexture | null = null;
export const toonGradient = () => {
  if (gradient) return gradient;
  // 3 hard bands: shadow / mid / lit
  gradient = new THREE.DataTexture(new Uint8Array([
    // painted cool shadow band (blue-violet, not grey), neutral mid, full lit
    ...SHADOW_BAND, 255,
    185, 185, 190, 255,
    255, 255, 255, 255,
  ]), 3, 1, THREE.RGBAFormat);
  gradient.minFilter = THREE.NearestFilter;
  gradient.magFilter = THREE.NearestFilter;
  gradient.generateMipmaps = false;
  gradient.needsUpdate = true;
  return gradient;
};

/** deeper shadow side for scenes with one clear key light: the default band returns 41 % of EVERY light on the far side, which looks unlit */
let deep = false;
export const toonContrast = () => { if (deep) return; deep = true; const g = toonGradient(); (g.image.data as Uint8Array).set([176, 178, 190, 255, 222, 222, 226, 255, 255, 255, 255, 255]); g.needsUpdate = true; };

/** FORMSH: sculpted shadow side shared by toon and standard materials. fsD = world direction to the key light, fsK = strength (0 = off) */
export const FORM = { fsD: { value: new THREE.Vector3(-0.6, 0.6, 0.5) }, fsK: { value: 0 }, fsC: { value: new THREE.Color(0.3, 0.35, 0.5) } };
export const FORM_HEAD = 'uniform vec3 fsD; uniform float fsK; uniform vec3 fsC;\n';
export const FORM_BODY = '{ float fs = smoothstep(-0.22, 0.42, dot(normalize(normal), normalize((viewMatrix * vec4(fsD, 0.0)).xyz))); outgoingLight *= mix(vec3(1.0), mix(fsC, vec3(1.1, 1.07, 1.02), fs), fsK); }\n';
/** faces do not catch the ragged shadow of their own hair while the form shadow is on */
export const formOn = () => FORM.fsK.value > 0;

const cache = new Map<string, THREE.Material>();

export type MatOpts = { emissive?: string; emissiveIntensity?: number; opacity?: number; side?: THREE.Side; clip?: THREE.Plane[]; unique?: string; flat?: boolean };

export const toon = (color: string, o: MatOpts = {}): THREE.MeshToonMaterial => {
  const key = o.unique ?? `${color}|${o.emissive}|${o.emissiveIntensity}|${o.opacity}|${o.side}|${o.clip ? 'c' : ''}|${o.flat}`;
  if (!o.unique && cache.has(key)) return cache.get(key) as THREE.MeshToonMaterial;
  const m = new THREE.MeshToonMaterial({
    color,
    gradientMap: toonGradient(),
    emissive: o.emissive ?? '#000000',
    emissiveIntensity: o.emissiveIntensity ?? 0,
    transparent: (o.opacity ?? 1) < 1 || !!o.unique,
    opacity: o.opacity ?? 1,
    side: o.side ?? THREE.FrontSide,
    clippingPlanes: o.clip ?? null,
    clipIntersection: !!o.clip,
  });
  addRim(m);
  if (!o.unique) cache.set(key, m);
  return m;
};

/** crisp stepped rim light on silhouettes (cel-toon): adds a thin hard highlight where the surface turns away from the camera */
const addRim = (m: THREE.MeshToonMaterial) => {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, FORM);
    sh.fragmentShader = FORM_HEAD + sh.fragmentShader.replace(
      '#include <opaque_fragment>',
      `${FORM_BODY}float rimK = 1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
       outgoingLight += step(0.74, rimK) * 0.10 * vec3(0.75, 0.85, 1.0);
       #include <opaque_fragment>`,
    );
  };
  m.customProgramCacheKey = () => 'oddly-rim-v2';
};

export const basic = (color: string, opacity = 1) => {
  const key = `basic|${color}|${opacity}`;
  if (cache.has(key)) return cache.get(key) as THREE.MeshBasicMaterial;
  const m = new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, toneMapped: false });
  cache.set(key, m);
  return m;
};

/** Inverted hull: back faces pushed out along normals, flat ink colour. */
const outlineCache = new Map<string, THREE.ShaderMaterial>();
export const outlineMat = (thickness = 0.012, color = INK, clip?: THREE.Plane[]) => {
  const key = `${thickness}|${color}|${clip ? 'c' : ''}`;
  if (!clip && outlineCache.has(key)) return outlineCache.get(key)!;
  const m = new THREE.ShaderMaterial({
    uniforms: { thickness: { value: thickness }, color: { value: new THREE.Color(color) }, opacity: { value: 1 } },
    vertexShader: /* glsl */ `
      uniform float thickness;
      #include <clipping_planes_pars_vertex>
      void main() {
        vec3 n = normalize(normal);
        // compensate non-uniform object scale so the line width stays even
        vec3 s = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));
        vec3 p = position + n * thickness / max(s, vec3(1e-4));
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <clipping_planes_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      uniform float opacity;
      #include <clipping_planes_pars_fragment>
      void main() {
        #include <clipping_planes_fragment>
        gl_FragColor = vec4(color, opacity);
      }`,
    side: THREE.BackSide,
    clipping: !!clip,
    clippingPlanes: clip ?? null,
    clipIntersection: !!clip,
    transparent: false,
  });
  if (!clip) outlineCache.set(key, m);
  return m;
};
