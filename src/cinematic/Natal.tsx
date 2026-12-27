// nt01 "Kursi Bapak" (Christmas): sets, instanced congregation and hand props.
//   ntchurch  nave with pews, aisle, arched windows, altar + plain cross, big tree, star lanterns, balcony on two pillars
//             (BAPAK'S PILLAR: wreath + framed hymn number + floor lamp). keys: lamps 0..1 (go out one by one), glow 0..1 (candle light), pl (floor lamp)
//   ntcrowd   instanced toon people (sit / stand, gaze, candles lighting at their own frame). keys: stand, gaze (amount), sing, mouth
//   ntprop    jacket / umbrella / umbrellaopen / book / bag / candle / iron / glass / drop / phone : keyed pos/rot/scale/visible
//   nthouse   living room (tree, clock, open door to a wet street) + vanity + wardrobe corners
//   ntext     church front at night, wet ground, tree, lettered sign with bulbs
// three.js coordinates (Y up, metres), rot in degrees, times = scene-local frames. Pure functions of the frame.
import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { useCurrentFrame } from 'remotion';
import { DEG, Key, sample } from './tracks';
import { Halo, glowTex } from './Electric';
import { toonGradient } from '../three/toon';

type O = { id: string; keys?: Key[]; [k: string]: any };
const hr = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const c01 = (x: number) => Math.max(0, Math.min(1, x));
const ss = (x: number) => { const t = c01(x); return t * t * (3 - 2 * t); };
const rad = (r: number[]) => r.map((v) => v * DEG) as [number, number, number];
type M = { c?: string; r?: number; m?: number; e?: string; ei?: number; map?: THREE.Texture; op?: number; ds?: boolean };
const Mat: React.FC<M> = ({ c = '#888', r = 0.8, m = 0, e, ei = 1, map, op = 1, ds }) => (
  <meshStandardMaterial color={map ? '#ffffff' : c} map={map} roughness={r} metalness={m} emissive={e ?? '#000'} emissiveIntensity={e ? ei : 0} emissiveMap={e && map ? map : null}
    transparent={op < 1} opacity={op} depthWrite={op >= 1} side={ds ? THREE.DoubleSide : THREE.FrontSide} />
);
const Bx: React.FC<{ s: number[]; p: number[]; rot?: number[]; sh?: boolean } & M> = ({ s, p, rot, sh = true, ...m }) => (
  <mesh position={p as any} rotation={rot ? rad(rot) : undefined} castShadow={sh} receiveShadow><boxGeometry args={s as any} /><Mat {...m} /></mesh>
);
const rbCache = new Map<string, THREE.BufferGeometry>();
const rbox = (w: number, h: number, d: number, r: number) => { const k = `${w}|${h}|${d}|${r}`; let g = rbCache.get(k); if (!g) rbCache.set(k, (g = new RoundedBoxGeometry(w, h, d, 3, r))); return g; };
const Rb: React.FC<{ s: number[]; p: number[]; rd?: number; rot?: number[]; sh?: boolean } & M> = ({ s, p, rot, rd = 0.03, sh = true, ...m }) => (
  <mesh position={p as any} rotation={rot ? rad(rot) : undefined} castShadow={sh} receiveShadow geometry={rbox(s[0], s[1], s[2], Math.min(rd, Math.min(...s) * 0.49))}><Mat {...m} /></mesh>
);
const Cy: React.FC<{ r0: number; r1?: number; h: number; p: number[]; rot?: number[]; seg?: number; sh?: boolean; open?: boolean } & M> = ({ r0, r1, h, p, rot, seg = 20, sh = true, open, ...m }) => (
  <mesh position={p as any} rotation={rot ? rad(rot) : undefined} castShadow={sh} receiveShadow><cylinderGeometry args={[r1 ?? r0, r0, h, seg, 1, !!open]} /><Mat {...m} /></mesh>
);
const Sp: React.FC<{ s: number | number[]; p: number[]; rot?: number[]; sh?: boolean } & M> = ({ s, p, rot, sh = true, ...m }) => (
  <mesh position={p as any} rotation={rot ? rad(rot) : undefined} scale={s as any} castShadow={sh} receiveShadow><sphereGeometry args={[1, 24, 16]} /><Mat {...m} /></mesh>
);
const Pl: React.FC<{ s: number[]; p: number[]; rot?: number[] } & M> = ({ s, p, rot, ...m }) => (
  <mesh position={p as any} rotation={rot ? rad(rot) : undefined} receiveShadow><planeGeometry args={s as any} /><Mat {...m} /></mesh>
);
const Rod: React.FC<{ a: number[]; b: number[]; r?: number } & M> = ({ a, b, r = 0.02, ...m }) => {
  const A = new THREE.Vector3(...(a as any)), B = new THREE.Vector3(...(b as any)), d = B.clone().sub(A);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  return <mesh position={A.add(B).multiplyScalar(0.5)} quaternion={q} castShadow><cylinderGeometry args={[r, r, d.length(), 10]} /><Mat {...m} /></mesh>;
};
const tcache = new Map<string, THREE.CanvasTexture>();
const ctex = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) => {
  const hit = tcache.get(key); if (hit) return hit;
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; tcache.set(key, t); return t;
};
const rep = (t: THREE.CanvasTexture, x: number, y: number) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(x, y); return t; };
const fit = (g: CanvasRenderingContext2D, txt: string, x: number, y: number, maxW: number, fs: number, font = 'Montserrat, sans-serif', wt = 900) => {
  g.font = `${wt} ${fs}px ${font}`; const w = g.measureText(txt).width; if (w > maxW) g.font = `${wt} ${Math.floor((fs * maxW) / w)}px ${font}`;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, x, y);
};
const Inst: React.FC<{ geo: THREE.BufferGeometry; mats: THREE.Matrix4[]; mat: THREE.Material; colors?: string[]; shadow?: boolean }> = ({ geo, mats, mat, colors, shadow }) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => { const m = ref.current; if (!m) return; mats.forEach((x, i) => m.setMatrixAt(i, x)); m.instanceMatrix.needsUpdate = true; }, [mats]);
  useLayoutEffect(() => { const m = ref.current; if (!m) return; if (!colors) return; const c = new THREE.Color(); colors.forEach((x, i) => m.setColorAt(i, c.set(x))); if (m.instanceColor) m.instanceColor.needsUpdate = true; }, [colors]);
  return mats.length ? <instancedMesh key={mats.length} ref={ref} args={[geo, mat, mats.length]} frustumCulled={false} castShadow={!!shadow} receiveShadow={!!shadow} /> : null;
};
const E1 = new THREE.Euler(), Q1 = new THREE.Quaternion(), V1 = new THREE.Vector3(), V2 = new THREE.Vector3();
const TRS = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(V1.set(x, y, z), Q1.setFromEuler(E1.set(rx, ry, rz, 'YXZ')), V2.set(sx, sy, sz));
/** capsule-like bar between two points in a parent frame */
const bar = (a: number[], b: number[], r: number) => { const A = new THREE.Vector3(a[0], a[1], a[2]), d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const L = d.length(); return new THREE.Matrix4().compose(A.addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(r, L, r)); };
const toonM = (c: string, e?: string, ei = 0) => new THREE.MeshToonMaterial({ color: c, gradientMap: toonGradient(), emissive: e ?? '#000', emissiveIntensity: ei });

/** many soft glow sprites in one draw call: pts [x,y,z,size], per point brightness */
const PT_V = 'attribute vec3 ip; attribute float sz; attribute vec3 col; varying vec3 vc; varying vec2 vq; void main(){ vc = col; vq = position.xy * 2.0; vec4 mv = modelViewMatrix * vec4(ip, 1.0); mv.xy += position.xy * sz; mv.z += 0.05; gl_Position = projectionMatrix * mv; }';
const PT_F = 'varying vec3 vc; varying vec2 vq; void main(){ float d = length(vq); if (d > 1.0) discard; float a = exp(-d*d*5.0) - 0.0067; gl_FragColor = vec4(vc * a, 1.0); }';
/** additive light that leaves the frame alpha alone (af02: alpha 0 = this pixel keeps its colour when the world is drained) */
export const ADDA = { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } as const;
const Glows: React.FC<{ pts: number[][]; cols: THREE.Color[] }> = ({ pts, cols }) => {
  const mat = useMemo(() => new THREE.ShaderMaterial({ vertexShader: PT_V, fragmentShader: PT_F, transparent: true, depthWrite: false, ...ADDA }), []);
  const geo = useMemo(() => { const g = new THREE.InstancedBufferGeometry(); const n = pts.length; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n; g.setAttribute('ip', new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('sz', new THREE.InstancedBufferAttribute(new Float32Array(n), 1)); g.setAttribute('col', new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3)); return g; }, [pts.length]);
  const P = geo.attributes.ip.array as Float32Array, S = geo.attributes.sz.array as Float32Array, C = geo.attributes.col.array as Float32Array;
  pts.forEach((p, i) => { P.set([p[0], p[1], p[2]], i * 3); S[i] = p[3]; C.set([cols[i].r, cols[i].g, cols[i].b], i * 3); });
  geo.attributes.ip.needsUpdate = geo.attributes.sz.needsUpdate = geo.attributes.col.needsUpdate = true;
  return pts.length ? <mesh geometry={geo} material={mat} frustumCulled={false} renderOrder={10} /> : null;
};

// ------------------------------------------------------------------ Christmas tree
const TREE_COL = ['#ff4a3a', '#ffd25a', '#5ad27a', '#ffb060', '#6ab0ff'];
export const Tree: React.FC<{ p: number[]; h?: number; seed?: number; on?: number; pot?: boolean; light?: number }> = ({ p, h = 4, seed = 1, on = 1, light = 0 }) => {
  const f = useCurrentFrame(); const R = h * 0.27, n = Math.round(60 + h * 26);
  const { bulbs, balls, bc, tuft, tc } = useMemo(() => {
    const at = (k: number) => { const u = Math.pow(hr(seed * 7 + k * 3.1), 0.75); const y = h * (0.16 + 0.76 * (1 - u)); const a = k * 2.399 + hr(k + seed) * 0.5; const lay = ((y / h - 0.14) * 5) % 1; const r = R * (1 - (y / h - 0.12) / 0.86) * (1.06 - 0.28 * lay); return [Math.cos(a) * r, y, Math.sin(a) * r]; };
    const bulbs = Array.from({ length: n }, (_, k) => at(k)); const balls = Array.from({ length: Math.round(n * 0.32) }, (_, k) => at(k + 500));
    const tuft: THREE.Matrix4[] = [], tc: string[] = [];
    for (let k = 0; k < 170; k++) { const q = at(k + 900); const a = Math.atan2(q[2], q[0]); const s = 0.05 * h * (0.6 + 0.6 * hr(k)); tuft.push(TRS(q[0] * 0.95, q[1] - s * 0.3, q[2] * 0.95, 0, -a, -1.95, s * 0.5, s * 1.5, s * 0.5)); tc.push(['#1f5a36', '#2a6b40', '#184a2c'][k % 3]); }
    return { bulbs, balls, bc: balls.map((_, k) => ['#c8262e', '#e8b83a', '#c8262e', '#f0ece0'][k % 4]), tuft, tc };
  }, [h, n, R, seed]);
  const sph = useMemo(() => new THREE.SphereGeometry(1, 12, 8), []), cone = useMemo(() => new THREE.ConeGeometry(1, 1, 6), []);
  const mB = useMemo(() => new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.25, metalness: 0.35 }), []), mT = useMemo(() => new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.9 }), []);
  const mL = useMemo(() => new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false }), []);
  const tw = (k: number) => on * (0.55 + 0.45 * Math.sin(f / 9 + k * 1.9) * Math.sin(f / 23 + k));
  const lm = bulbs.map((q, k) => TRS(q[0], q[1], q[2], 0, 0, 0, 0.006 * h + 0.008));
  const cols = bulbs.map((_, k) => new THREE.Color(TREE_COL[k % 5]).multiplyScalar(0.5 + 1.1 * tw(k)));
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => { const m = ref.current; if (!m) return; lm.forEach((x, i) => { m.setMatrixAt(i, x); m.setColorAt(i, cols[i].clone().multiplyScalar(2.2)); }); m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; });
  return (
    <group position={p as any}>
      <Cy r0={0.05 * h} r1={0.065 * h} h={0.1 * h} p={[0, 0.05 * h, 0]} c="#a8322a" r={0.6} /><Cy r0={0.02 * h} h={0.12 * h} p={[0, 0.12 * h, 0]} c="#5a3a22" />
      {[0, 1, 2, 3, 4].map((i) => { const y0 = h * (0.13 + i * 0.155), hh = h * 0.27, r = R * (1 - i * 0.175); return <mesh key={i} position={[0, y0 + hh / 2, 0]} castShadow receiveShadow><coneGeometry args={[r, hh, 22]} /><Mat c={i % 2 ? '#1f5a36' : '#1a4f2f'} r={0.95} /></mesh>; })}
      <Inst geo={cone} mats={tuft} colors={tc} mat={mT} shadow /><Inst geo={sph} mats={balls.map((q, k) => TRS(q[0], q[1], q[2], 0, 0, 0, 0.013 * h + 0.012))} colors={bc} mat={mB} />
      <instancedMesh ref={ref} args={[sph, mL, n]} frustumCulled={false} />
      <Glows pts={bulbs.map((q, k) => [q[0] * 1.03, q[1], q[2] * 1.03, 0.055 * h + 0.03])} cols={cols.map((c) => c.clone().multiplyScalar(0.42 * on))} />
      <group position={[0, h * 1.01, 0]}><Star s={0.055 * h} c="#ffd86a" ei={1.6 * Math.max(0.15, on)} /></group>
      <Halo pos={[0, h * 1.01, 0.05]} size={0.3 * h} color="#ffd070" opacity={0.6 * on} />
      {light > 0 && <pointLight position={[0, h * 0.45, R * 1.5]} color="#ffb870" intensity={light * on} distance={h * 2.2} decay={1.6} />}
    </group>
  );
};
const starShape = (() => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.42 : 1, a = Math.PI / 2 + (i * Math.PI) / 5; (i ? s.lineTo : s.moveTo).call(s, r * Math.cos(a), r * Math.sin(a)); } s.closePath(); return s; })();
const starGeo = (() => { const g = new THREE.ExtrudeGeometry(starShape, { depth: 0.28, bevelEnabled: true, bevelThickness: 0.16, bevelSize: 0.1, bevelSegments: 1 }); g.translate(0, 0, -0.14); return g; })();
const Star: React.FC<{ s: number; c: string; ei?: number; ry?: number }> = ({ s, c, ei = 1, ry = 0 }) => <mesh geometry={starGeo} scale={s} rotation={[0, ry, 0]}><Mat c={c} e={c} ei={ei} r={0.5} /></mesh>;
const Wreath: React.FC<{ p: number[]; r?: number; rot?: number[] }> = ({ p, r = 0.2, rot }) => (
  <group position={p as any} rotation={rot ? rad(rot) : undefined}>
    <mesh castShadow><torusGeometry args={[r, r * 0.27, 10, 30]} /><Mat c="#1f6a3a" r={0.95} /></mesh>
    {Array.from({ length: 26 }, (_, k) => { const a = k * 0.2417 * 1; const q = r * (0.86 + 0.3 * hr(k)); return <mesh key={k} position={[Math.cos(a) * q, Math.sin(a) * q, r * 0.2]} rotation={[0.5, 0, a + hr(k) * 2]}><coneGeometry args={[r * 0.11, r * 0.42, 5]} /><Mat c={k % 2 ? '#2f8a4c' : '#1a5a30'} r={0.9} /></mesh>; })}
    {[0, 1, 2, 3, 4, 5, 6].map((k) => { const a = 0.4 + k * 0.9; return <Sp key={k} s={r * 0.1} p={[Math.cos(a) * r, Math.sin(a) * r, r * 0.3]} c="#d8262e" r={0.35} />; })}
    {[-1, 1].map((q) => <mesh key={q} position={[q * r * 0.3, -r * 0.98, r * 0.34]} rotation={[0, 0, q * 1.25]} castShadow><coneGeometry args={[r * 0.22, r * 0.55, 4]} /><Mat c="#c8161e" r={0.6} /></mesh>)}
    <Sp s={r * 0.13} p={[0, -r * 0.98, r * 0.4]} c="#a8121a" />
  </group>
);
const Poinsettia: React.FC<{ p: number[]; s?: number; k?: number }> = ({ p, s = 1, k = 0 }) => (
  <group position={p as any} scale={s}>
    <Cy r0={0.09} r1={0.13} h={0.2} p={[0, 0.1, 0]} c="#c9a14a" r={0.5} m={0.2} />
    {[[0, 0.36, 0], [-0.13, 0.3, 0.05], [0.13, 0.31, 0.03], [0.02, 0.28, 0.13], [0, 0.29, -0.12]].map((q, i) => (
      <group key={i} position={q as any} rotation={[0.35 * (q[2] * 6), i + k, -q[0] * 3]}>
        {Array.from({ length: 6 }, (_, j) => <mesh key={j} rotation={[0, (j * Math.PI) / 3, 0]} position={[Math.sin((j * Math.PI) / 3) * 0.055, 0, Math.cos((j * Math.PI) / 3) * 0.055]} scale={[0.034, 0.012, 0.07]} castShadow><sphereGeometry args={[1, 8, 6]} /><Mat c={(i + k) % 5 === 4 ? '#f3e3d0' : '#d01f2c'} r={0.7} /></mesh>)}
        <Sp s={0.017} p={[0, 0.014, 0]} c="#f2c94c" sh={false} />
      </group>
    ))}
    {[0, 1, 2, 3, 4].map((j) => <mesh key={`l${j}`} position={[Math.sin(j * 1.26) * 0.15, 0.22, Math.cos(j * 1.26) * 0.15]} rotation={[0.3, j * 1.26, 0]} scale={[0.05, 0.012, 0.09]}><sphereGeometry args={[1, 8, 6]} /><Mat c="#2a7042" r={0.8} /></mesh>)}
  </group>
);
/** garland with bulbs sagging between points */
const Garland: React.FC<{ a: number[]; b: number[]; sag?: number; n?: number; on?: number; size?: number; green?: boolean }> = ({ a, b, sag = 0.25, n = 14, on = 1, size = 0.16, green = true }) => {
  const f = useCurrentFrame(); const P = (u: number) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u];
  const pts = Array.from({ length: n }, (_, k) => P((k + 0.5) / n)); const tw = (k: number) => on * (0.75 + 0.25 * Math.sin(f / 11 + k * 2.3));
  return (
    <group>
      {Array.from({ length: 10 }, (_, k) => <Rod key={k} a={P(k / 10)} b={P((k + 1) / 10)} r={green ? 0.045 : 0.007} c={green ? '#1f6a3a' : '#2a2a2a'} r1={0} {...({} as any)} />)}
      {pts.map((q, k) => <mesh key={k} position={[q[0], q[1] - 0.04, q[2]]}><sphereGeometry args={[0.02, 10, 8]} /><meshBasicMaterial color={new THREE.Color('#ffc873').multiplyScalar(0.3 + 2.2 * tw(k))} toneMapped={false} /></mesh>)}
      <Glows pts={pts.map((q) => [q[0], q[1] - 0.04, q[2], size])} cols={pts.map((_, k) => new THREE.Color('#ffb050').multiplyScalar(0.7 * tw(k)))} />
    </group>
  );
};

// ------------------------------------------------------------------ church
export const NT = { rowZ: -4.5, pitch: 1.05, rows: 9, seats: [1.28, 2.16, 3.04, 3.92], pil: [1.15, 6.4] };
const floorTex = () => ctex('ntfloor', 1024, 1024, (g, w) => { const n = 4, s = w / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = hr(i * 5 + j * 11); g.fillStyle = (i + j) % 2 ? `rgb(${196 + v * 14},${170 + v * 12},${138 + v * 10})` : `rgb(${168 + v * 12},${136 + v * 10},${106 + v * 8})`; g.fillRect(i * s, j * s, s, s); g.strokeStyle = 'rgba(70,45,30,0.5)'; g.lineWidth = 5; g.strokeRect(i * s, j * s, s, s); } });
const woodTex = () => ctex('ntwood', 512, 256, (g, w, h) => { g.fillStyle = '#8a5530'; g.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(${hr(i) > 0.5 ? '50,25,10' : '190,125,75'},${0.06 + hr(i + 3) * 0.12})`; g.lineWidth = 1 + hr(i + 1) * 3; const y = hr(i + 2) * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 8 * (hr(i + 4) - 0.5), w * 0.6, y + 12 * (hr(i + 5) - 0.5), w, y); g.stroke(); } });
const winTex = (day: boolean) => ctex(`ntwin${day}`, 256, 640, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); if (day) { gr.addColorStop(0, '#dfe9ee'); gr.addColorStop(1, '#a9bfca'); } else { gr.addColorStop(0, '#2c4fa8'); gr.addColorStop(0.6, '#3f6ec8'); gr.addColorStop(1, '#7a86c8'); } g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const cs = day ? ['#c9d8c8', '#d8c9a8', '#b8cdd8', '#d8b8a8'] : ['#4a7ad8', '#c88a3a', '#3a5ab8', '#b0485a'];
  for (let y = 0; y < 10; y++) for (let x = 0; x < 4; x++) { if (hr(x * 3 + y * 7) > 0.62) { g.globalAlpha = 0.55; g.fillStyle = cs[(x + y * 3) % 4]; g.beginPath(); const cx = (x + 0.5) * w / 4, cy = (y + 0.5) * h / 10; g.moveTo(cx, cy - 32); g.lineTo(cx + 32, cy); g.lineTo(cx, cy + 32); g.lineTo(cx - 32, cy); g.fill(); g.globalAlpha = 1; } }
  g.strokeStyle = day ? '#5a5048' : '#1a1620'; g.lineWidth = 5; for (let k = -10; k < 14; k++) { g.beginPath(); g.moveTo(k * 64, 0); g.lineTo(k * 64 + h, h); g.stroke(); g.beginPath(); g.moveTo(k * 64 + h, 0); g.lineTo(k * 64, h); g.stroke(); }
});
const archShape = (w: number, h: number) => { const s = new THREE.Shape(); const r = w / 2; s.moveTo(-r, 0); s.lineTo(-r, h - r * 1.25); s.quadraticCurveTo(-r, h - r * 0.35, 0, h); s.quadraticCurveTo(r, h - r * 0.35, r, h - r * 1.25); s.lineTo(r, 0); s.closePath(); return s; };
const archGeo = (w: number, h: number) => { const g = new THREE.ShapeGeometry(archShape(w, h), 10); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h); return g; };
const archFrame = (w: number, h: number, t: number, d: number) => { const s = archShape(w + t * 2, h + t); s.holes.push(new THREE.Path(archShape(w, h).getPoints(10))); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 10 }); };
const AW = archGeo(1.0, 2.9), AF = archFrame(1.0, 2.9, 0.13, 0.14), DW = archFrame(2.0, 2.75, 0.2, 0.3);
const Win: React.FC<{ p: number[]; ry: number; day: boolean; ei: number }> = ({ p, ry, day, ei }) => (
  <group position={p as any} rotation={[0, ry * DEG, 0]}><mesh geometry={AW}><Mat map={winTex(day)} e="#ffffff" ei={ei} r={0.4} /></mesh><mesh geometry={AF} position={[0, -0.02, -0.02]} castShadow><Mat c="#cdb491" r={0.9} /></mesh><Rb s={[1.45, 0.1, 0.3]} p={[0, -0.05, 0.1]} c="#cdb491" /><Bx s={[0.045, 2.8, 0.05]} p={[0, 1.4, 0.02]} c="#4a3626" /></group>
);
const hymnTex = (rows: string[], k: string) => ctex(`nthymn${k}`, 300, 420, (g, w, h) => { g.fillStyle = '#f6ecd2'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8a6a34'; g.lineWidth = 8; g.strokeRect(14, 14, w - 28, h - 28); g.fillStyle = '#3a2414'; rows.forEach((r, i) => fit(g, r, w / 2, h * ((i + 0.75) / (rows.length + 0.5)), w * 0.78, i ? 130 : 58, 'Georgia, serif', 700)); });
const Pew: React.FC<{ x: number; z: number; s: number }> = ({ x, z, s }) => {
  const t = woodTex(); const L = 3.5;
  return (
    <group position={[x, 0, z]}>
      <Rb s={[L, 0.05, 0.47]} p={[0, 0.32, -0.005]} rd={0.018} map={t} r={0.42} />
      <Rb s={[L, 0.44, 0.045]} p={[0, 0.62, 0.262]} rot={[5, 0, 0]} rd={0.015} map={t} r={0.42} /><Rb s={[L + 0.02, 0.055, 0.09]} p={[0, 0.85, 0.285]} rd={0.024} c="#6f4122" r={0.4} />
      <Bx s={[L - 0.1, 0.22, 0.03]} p={[0, 0.19, -0.17]} c="#6a3f22" r={0.6} /><Rb s={[L - 0.1, 0.03, 0.13]} p={[0, 0.66, 0.36]} rd={0.01} c="#7a4a28" r={0.5} />
      {[-1, 1].map((q) => <group key={q} position={[q * (L / 2), 0, 0]}><Rb s={[0.06, 0.5, 0.52]} p={[0, 0.25, 0.02]} rd={0.02} c="#7a4a28" r={0.45} /><Rb s={[0.06, 0.88, 0.13]} p={[0, 0.44, 0.27]} rd={0.025} c="#7a4a28" r={0.45} /><Rb s={[0.075, 0.045, 0.5]} p={[0, 0.515, 0.0]} rd={0.02} c="#5f361b" r={0.4} /></group>)}
    </group>
  );
};
const PillarCol: React.FC<{ p: number[]; h: number; r?: number }> = ({ p, h, r = 0.22 }) => (
  <group position={p as any}><Rb s={[r * 2.9, 0.2, r * 2.9]} p={[0, 0.1, 0]} c="#b89a74" /><Cy r0={r * 1.25} r1={r * 1.05} h={0.12} p={[0, 0.26, 0]} c="#cbb08a" seg={32} /><Cy r0={r} r1={r * 0.94} h={h - 0.5} p={[0, 0.3 + (h - 0.5) / 2, 0]} c="#efe0c4" r={0.75} seg={36} /><Cy r0={r * 1.0} r1={r * 1.4} h={0.16} p={[0, h - 0.18, 0]} c="#cbb08a" seg={32} /><Rb s={[r * 2.9, 0.1, r * 2.9]} p={[0, h - 0.05, 0]} c="#b89a74" /></group>
);
export const NtChurch: React.FC<{ o: O }> = ({ o }) => {
  const f = useCurrentFrame(); const day = !!o.day; const lamps = sample<number>(o.keys, 'lamps', f, o.lamps ?? 1), glow = sample<number>(o.keys, 'glow', f, o.glow ?? 0), pl = sample<number>(o.keys, 'pl', f, o.pl ?? lamps);
  const tr = sample<number>(o.keys, 'tree', f, o.tree ?? 1); const wall = o.wall ?? '#e6d2b0';
  const lampPos: number[][] = []; for (const z of [-6.4, -2.6, 1.2]) for (const x of [-2.6, 2.6]) lampPos.push([x, 3.55, z]);
  const li = (i: number) => c01(lamps * (lampPos.length + 1) - i); // last lamp dies first
  const ft = rep(floorTex(), 3.2, 6); const flick = 0.9 + 0.1 * Math.sin(f / 3.1) * Math.sin(f / 7.7);
  const sway = (k: number) => 0.03 * Math.sin(f / 34 + k * 1.7);
  const stars = [[-1.5, 4.0, -7.0], [1.55, 4.15, -4.6], [-1.4, 4.1, -2.2], [1.5, 4.0, 0.4], [-1.55, 4.2, 2.8], [1.45, 4.1, 4.6]];
  const year = o.banner as string | undefined;
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -0.75]} receiveShadow><planeGeometry args={[12.4, 23]} /><Mat map={ft} r={0.34} m={0.05} /></mesh>
      <Bx s={[1.3, 0.012, 16.6]} p={[0, 0.006, 2.1]} c="#96202a" r={0.95} sh={false} />{[-1, 1].map((q) => <Bx key={q} s={[0.05, 0.014, 16.6]} p={[q * 0.6, 0.007, 2.1]} c="#d9ac4e" r={0.7} sh={false} />)}
      {/* side walls, wainscot, windows, wall lamps */}
      {[-1, 1].map((q) => (
        <group key={q}>
          <Bx s={[0.2, 6, 23]} p={[q * 6.2, 3, -0.75]} c={wall} r={0.95} sh={false} /><Bx s={[0.06, 1.15, 23]} p={[q * 6.08, 0.575, -0.75]} c="#7c4d2b" r={0.6} sh={false} /><Bx s={[0.12, 0.07, 23]} p={[q * 6.06, 1.18, -0.75]} c="#5f361b" sh={false} />
          {[-9.4, -6, -2.6, 0.8, 4.2].map((z) => <Win key={z} p={[q * 6.05, 1.75, z]} ry={-q * 90} day={day} ei={day ? 0.95 : 0.62} />)}
          {[-7.7, -4.3, -0.9, 2.5].map((z, k) => <group key={z}><PillarCol p={[q * 5.15, 0, z]} h={4.9} r={0.21} /><Wreath p={[q * 4.93, 2.7, z]} r={0.19} rot={[0, -q * 90, 0]} />{li(k) > 0.01 && <Halo pos={[q * 4.86, 3.35, z]} size={0.9 * li(k)} color="#ffc070" opacity={0.75 * li(k)} />}<Cy r0={0.05} r1={0.09} h={0.16} p={[q * 4.9, 3.35, z]} c="#fff0d0" e="#ffcf8a" ei={0.15 + 1.9 * li(k)} /></group>)}
          <Garland a={[q * 5.0, 3.9, -7.7]} b={[q * 5.0, 3.9, -4.3]} on={tr} /><Garland a={[q * 5.0, 3.9, -4.3]} b={[q * 5.0, 3.9, -0.9]} on={tr} /><Garland a={[q * 5.0, 3.9, -0.9]} b={[q * 5.0, 3.9, 2.5]} on={tr} />
        </group>
      ))}
      {/* pitched ceiling with beams */}
      {[-1, 1].map((q) => <Bx key={q} s={[7.1, 0.12, 23]} p={[q * 3.1, 7.1, -0.75]} rot={[0, 0, -q * 24]} c="#7a5233" r={0.9} sh={false} />)}
      {[-10, -7, -4, -1, 2, 5, 8].map((z) => <group key={z}>{[-1, 1].map((q) => <Bx key={q} s={[7.0, 0.22, 0.2]} p={[q * 3.1, 6.92, z]} rot={[0, 0, -q * 24]} c="#4f3018" sh={false} />)}<Bx s={[12.2, 0.2, 0.18]} p={[0, 5.75, z]} c="#5a371c" sh={false} /></group>)}
      {/* chancel */}
      <Bx s={[12.2, 5.95, 0.2]} p={[0, 2.97, -12.1]} c={wall} r={0.95} sh={false} /><Bx s={[8, 3.4, 0.2]} p={[0, 6.6, -12.12]} c={wall} sh={false} />
      <Rb s={[9.4, 0.16, 4.0]} p={[0, 0.08, -10.2]} rd={0.02} c="#b98f62" r={0.5} /><Rb s={[8.6, 0.16, 3.4]} p={[0, 0.24, -10.5]} rd={0.02} c="#a87c50" r={0.5} />
      <mesh geometry={archGeo(3.0, 4.7)} position={[0, 0.5, -11.97]}><Mat c="#a8683a" r={0.9} e="#ffb060" ei={0.1 + 0.16 * lamps + 0.12 * glow} /></mesh><mesh geometry={archFrame(3.0, 4.7, 0.18, 0.12)} position={[0, 0.48, -11.98]}><Mat c="#cdb491" /></mesh>
      <group position={[0, 3.15, -11.8]}><Rb s={[0.17, 2.3, 0.1]} p={[0, 0, 0]} rd={0.02} c="#4a2a14" /><Rb s={[1.2, 0.17, 0.1]} p={[0, 0.45, 0]} rd={0.02} c="#4a2a14" /></group><Halo pos={[0, 3.35, -11.86]} size={4.2} color="#ffb765" opacity={0.3 + 0.3 * Math.max(lamps, glow * 0.7)} />
      <Rb s={[2.2, 0.85, 0.8]} p={[0, 0.74, -10.8]} rd={0.03} c="#f4eee0" r={0.9} /><Bx s={[0.6, 0.8, 0.02]} p={[0, 0.72, -10.385]} c="#a8202a" sh={false} /><Bx s={[0.05, 0.42, 0.022]} p={[0, 0.8, -10.375]} c="#e0b84a" sh={false} /><Bx s={[0.24, 0.05, 0.022]} p={[0, 0.88, -10.375]} c="#e0b84a" sh={false} />
      {[-0.8, -0.5, 0.5, 0.8].map((x, k) => <group key={x} position={[x, 1.17, -10.8]}><Cy r0={0.035} h={0.26 + 0.08 * (k % 2)} p={[0, 0.15, 0]} c="#fbf6e8" e="#ffcf90" ei={0.2} /><Flame p={[0, 0.34 + 0.08 * (k % 2), 0]} k={k + 40} s={1.4} /></group>)}
      <group position={[0, 1.18, -10.75]}><Rb s={[0.42, 0.04, 0.3]} p={[0, 0.1, 0]} rot={[-28, 0, 0]} rd={0.01} c="#5a2a18" /><Rb s={[0.38, 0.03, 0.27]} p={[0, 0.125, 0.01]} rot={[-28, 0, 0]} rd={0.01} c="#fbf4e0" /></group>
      {!o.noTree && <Tree p={[3.3, 0.16, -10.2]} h={4.1} seed={3} on={tr} light={o.treeLight ?? 5} />}<Tree p={[-3.7, 0.16, -10.7]} h={2.5} seed={5} on={tr} />
      {(o.noTree ? [-4.4, -2.7] : [-4.4, -2.7, -2.1, -1.5, 1.5, 2.1]).map((x, k) => <Poinsettia key={x} p={[x, x < -4 ? 0.16 : 0.16, -8.55 + 0.1 * (k % 2)]} k={k} s={1.15} />)}
      {/* gift boxes under the tree */}
      {[[2.35, 0.3, '#c8262e', '#f2d27a'], [2.75, 0.22, '#2f7a4a', '#f4eee0'], [4.15, 0.34, '#e8b83a', '#c8262e']].map(([x, s, c, r], k) => <group key={k} position={[x as number, 0.16, -9.2 + 0.1 * k]} rotation={[0, k * 0.5, 0]}><Rb s={[s as number, s as number, s as number]} p={[0, (s as number) / 2, 0]} c={c as string} r={0.6} /><Bx s={[(s as number) * 1.02, (s as number) * 1.01, 0.05]} p={[0, (s as number) / 2, 0]} c={r as string} /></group>)}
      {/* hymn boards */}
      {[-1, 1].map((q) => <group key={q} position={[q * 2.35, 2.5, -11.96]}><Rb s={[0.86, 1.2, 0.07]} p={[0, 0, 0]} c="#5a3319" /><Pl s={[0.74, 1.06]} p={[0, 0, 0.04]} map={hymnTex(['NYANYIAN', '92', '99', '109'], 'b')} r={0.9} /></group>)}
      {/* pews */}
      {Array.from({ length: NT.rows }, (_, r) => [-1, 1].map((q) => <Pew key={`${r}${q}`} x={q * 2.6} z={NT.rowZ + r * NT.pitch} s={q} />))}
      {/* pendant lamps */}
      {lampPos.map((p, i) => { const k = li(i); const x = p[0] + sway(i) * 0.4; return <group key={i}><Rod a={[p[0], 5.7, p[2]]} b={[x, p[1] + 0.2, p[2]]} r={0.012} c="#3a2616" /><Cy r0={0.24} r1={0.08} h={0.18} p={[x, p[1] + 0.13, p[2]]} c="#8a5a2a" r={0.4} m={0.4} seg={28} /><Sp s={[0.15, 0.13, 0.15]} p={[x, p[1], p[2]]} c="#fff4dc" e="#ffd596" ei={0.08 + 1.75 * k} sh={false} />{k > 0.01 && <Halo pos={[x, p[1], p[2]]} size={1.5} color="#ffc070" opacity={0.7 * k} />}</group>; })}
      {[-6.4, -1.6, 3.0].map((z, i) => <pointLight key={z} position={[0, 3.5, z]} color="#ffd6a0" intensity={(o.lampI ?? 9) * c01(lamps * 1.5 - i * 0.25)} distance={11} decay={1.5} />)}
      {/* candle light pools (level = glow) */}
      {[[-2.4, 1.5, -3.2], [2.4, 1.5, -3.2], [-2.4, 1.5, 1.2], [2.4, 1.5, 1.2]].map((p, i) => <pointLight key={i} position={p as any} color="#ff9e4a" intensity={(o.glowI ?? 3.6) * glow * (0.92 + 0.08 * Math.sin(f / 4 + i * 2))} distance={6.5} decay={1.5} />)}
      {/* star lanterns */}
      {stars.map((s, k) => <group key={k}><Rod a={[s[0], 5.7, s[2]]} b={[s[0] + sway(k), s[1] + 0.25, s[2]]} r={0.006} c="#3a2616" /><group position={[s[0] + sway(k), s[1], s[2]]}><Star s={0.27} c={k % 2 ? '#ffcf6a' : '#ff8a5a'} ei={(day ? 0.25 : 0.9) * (0.35 + 0.65 * tr)} ry={0.4 * Math.sin(f / 60 + k)} /></group>{!day && <Halo pos={[s[0], s[1], s[2]]} size={1.2} color="#ffb060" opacity={0.42 * tr} />}</group>)}
      {/* back: wall, door, balcony on two pillars */}
      <Bx s={[4.9, 5.95, 0.2]} p={[-3.65, 2.97, 10.6]} c={wall} sh={false} /><Bx s={[4.9, 5.95, 0.2]} p={[3.65, 2.97, 10.6]} c={wall} sh={false} /><Bx s={[2.6, 3.4, 0.2]} p={[0, 4.4, 10.6]} c={wall} sh={false} /><Bx s={[8, 3.4, 0.2]} p={[0, 6.6, 10.62]} c={wall} sh={false} />
      <mesh geometry={DW} position={[0, 0, 10.35]} castShadow><Mat c="#b89a74" /></mesh>
      {o.door === 'open' ? <><Pl s={[2.2, 2.9]} p={[0, 1.4, 11.4]} rot={[0, 180, 0]} c={day ? '#cfdde2' : '#35509a'} e={day ? '#cfdde2' : '#35509a'} ei={0.7} />{[-1, 1].map((q) => <Rb key={q} s={[0.95, 2.5, 0.07]} p={[q * 1.25, 1.27, 9.9]} rot={[0, q * 72, 0]} c="#6f3f1e" />)}</>
        : <group>{[-1, 1].map((q) => <group key={q}><Bx s={[0.99, 2.7, 0.08]} p={[q * 0.5, 1.35, 10.55]} c="#7a4522" r={0.6} />{[0.55, 1.5].map((y) => <Rb key={y} s={[0.66, 0.72, 0.03]} p={[q * 0.5, y + 0.12, 10.5]} rd={0.012} c="#5f331a" />)}<Sp s={0.04} p={[q * 0.1, 1.15, 10.47]} c="#e0b84a" m={0.7} r={0.3} /></group>)}</group>}
      <Bx s={[12.2, 0.24, 4.5]} p={[0, 3.32, 8.4]} c="#8a5a34" r={0.8} /><Bx s={[12.2, 0.1, 0.1]} p={[0, 4.24, 6.2]} c="#5f361b" />
      {Array.from({ length: 41 }, (_, k) => <Cy key={k} r0={0.028} h={0.8} p={[-6 + k * 0.3, 3.84, 6.2]} c="#efe0c4" seg={8} sh={false} />)}
      {[-6, -3.6, -1.15, 1.15, 3.6].map((x, k, A) => k < 4 ? <Garland key={x} a={[x, 3.48, 6.1]} b={[A[k + 1], 3.48, 6.1]} sag={0.2} n={10} on={tr} /> : <Garland key={x} a={[x, 3.48, 6.1]} b={[6, 3.48, 6.1]} sag={0.2} n={10} on={tr} />)}
      {[-3.6, -1.15, 1.15, 3.6].map((x) => <PillarCol key={x} p={[x, 0, NT.pil[1]]} h={3.2} r={0.23} />)}
      {/* BAPAK'S PILLAR: wreath, framed hymn number, floor lamp beside it */}
      <Wreath p={[NT.pil[0], 2.72, NT.pil[1] - 0.27]} r={0.23} rot={[0, 180, 0]} />
      <group position={[NT.pil[0], 2.16, NT.pil[1] - 0.25]} rotation={[0, Math.PI, 0]}><Rb s={[0.34, 0.45, 0.04]} p={[0, 0, 0]} rd={0.012} c="#8a5a1e" r={0.4} m={0.2} /><Pl s={[0.27, 0.38]} p={[0, 0, 0.023]} map={hymnTex(['NO.', '92'], 'p')} e="#ffffff" ei={0.25} /></group>
      <group position={[NT.pil[0] + 0.78, 0, NT.pil[1] - 0.05]}><Cy r0={0.17} h={0.04} p={[0, 0.02, 0]} c="#6a4a22" m={0.5} r={0.4} /><Cy r0={0.018} h={1.62} p={[0, 0.83, 0]} c="#a8803a" m={0.6} r={0.35} /><Cy r0={0.23} r1={0.13} h={0.3} p={[0, 1.76, 0]} open ds c="#f6dcae" e="#ffc26a" ei={0.12 + 1.15 * pl} seg={32} /><Halo pos={[0, 1.72, -0.05]} size={1.5} color="#ffb860" opacity={0.62 * pl} /><pointLight position={[-0.05, 1.72, -0.35]} color="#ffbe78" intensity={(o.plI ?? 2.6) * pl} distance={4.5} decay={1.6} /></group>
      {/* welcome table, noticeboard and umbrella stand near the door */}
      <Rb s={[1.3, 0.05, 0.5]} p={[-3.0, 0.8, 9.6]} c="#f4eee0" /><Bx s={[1.26, 0.76, 0.46]} p={[-3.0, 0.4, 9.6]} c="#b0202c" /><Poinsettia p={[-3.35, 0.82, 9.6]} k={2} /><group position={[2.6, 1.8, 10.46]} rotation={[0, Math.PI, 0]}><Rb s={[1.3, 0.95, 0.06]} p={[0, 0, 0]} c="#6a3f1e" /><Pl s={[1.18, 0.83]} p={[0, 0, 0.035]} c="#c9a068" />{[-0.35, 0, 0.35].map((x, k) => <Pl key={x} s={[0.27, 0.36]} p={[x, 0.05 * (k % 2), 0.04]} rot={[0, 0, (k - 1) * 4]} c={['#fbf4e0', '#ffe0a0', '#dff0e0'][k]} />)}</group>
      <Halo pos={[0, 2.95, 8.4]} size={1.6} color="#ffc070" opacity={0.55 * lamps} /><Sp s={[0.13, 0.08, 0.13]} p={[0, 3.12, 8.4]} c="#fff0d0" e="#ffd596" ei={0.1 + 1.6 * lamps} sh={false} />
      {year && <group position={[NT.pil[0] - 0.02, 3.42, 6.0]} rotation={[0, Math.PI, 0]}><Rb s={[1.75, 0.46, 0.03]} p={[0, 0, 0]} rd={0.01} c={o.bannerC ?? '#a8202a'} /><Pl s={[1.7, 0.42]} p={[0, 0, 0.02]} map={ctex(`ntyear${year}${o.bannerC}`, 850, 210, (g, w, h) => { g.fillStyle = o.bannerC ?? '#a8202a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f2d27a'; g.lineWidth = 8; g.strokeRect(12, 12, w - 24, h - 24); g.fillStyle = '#fff3d6'; fit(g, year, w / 2, h / 2 + 6, w * 0.86, 140); })} e="#ffffff" ei={0.4} /></group>}
      {/* dust in the light */}
      {o.dust !== 0 && <Glows pts={Array.from({ length: 90 }, (_, k) => [(hr(k) - 0.5) * 9 + 0.3 * Math.sin(f / 70 + k), 0.6 + ((hr(k + 1) * 3.6 + f * 0.0012 * (0.4 + hr(k + 5))) % 3.6), -7.5 + hr(k + 2) * 13, 0.028])} cols={Array.from({ length: 90 }, (_, k) => new THREE.Color(day ? '#dfeaf2' : '#ffc888').multiplyScalar((o.dust ?? 0.35) * (0.5 + 0.5 * Math.sin(f / 21 + k * 3)) * (0.3 + 0.7 * Math.max(lamps, glow))))} />}
      {day && [-6, -2.6, 0.8].map((z) => <Shaft key={z} a={[-5.9, 4.2, z]} b={[-1.2, 0.05, z + 0.9]} w={0.95} op={o.shaft ?? 0.13} />)}
      <pointLight position={[0, 3.2, -9.6]} color="#ffc684" intensity={6 * Math.max(0.25 * glow, lamps) + (day ? 1 : 1.2) * flick} distance={8} decay={1.5} />
    </group>
  );
};
const Shaft: React.FC<{ a: number[]; b: number[]; w: number; op: number }> = ({ a, b, w, op }) => {
  const m = useMemo(() => new THREE.ShaderMaterial({ uniforms: { op: { value: op } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform float op; varying vec2 u; void main(){ float e = smoothstep(0.,.35,u.x)*smoothstep(1.,.65,u.x); gl_FragColor = vec4(vec3(0.82,0.92,1.0)*op*e*(0.2+0.8*u.y)*smoothstep(0.,0.12,u.y), 1.); }', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), [op]);
  const g = useMemo(() => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([b[0], b[1], b[2] - w / 2, b[0], b[1], b[2] + w / 2, a[0], a[1], a[2] + w / 2, a[0], a[1], a[2] - w / 2], 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); q.setIndex([0, 1, 2, 0, 2, 3]); return q; }, []);
  return <mesh geometry={g} material={m} renderOrder={9} />;
};
const flameGeo = (() => { const p: THREE.Vector2[] = []; for (let i = 0; i <= 12; i++) { const u = i / 12; p.push(new THREE.Vector2(0.5 * Math.sin(Math.PI * Math.pow(u, 0.62)) * (1 - u * 0.35) + 0.0001, u)); } return new THREE.LatheGeometry(p, 12); })();
const flameMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc45e').multiplyScalar(2.3), toneMapped: false });
const Flame: React.FC<{ p: number[]; k?: number; s?: number; on?: number; halo?: number }> = ({ p, k = 0, s = 1, on = 1, halo = 1 }) => {
  const f = useCurrentFrame(); const fl = 1 + 0.12 * Math.sin(f / 2.3 + k * 2) + 0.08 * Math.sin(f / 1.4 + k); if (on < 0.02) return null;
  return <group position={p as any}><mesh geometry={flameGeo} material={flameMat} scale={[0.026 * s * on, 0.068 * s * fl * on, 0.026 * s * on]} rotation={[0.08 * Math.sin(f / 5 + k), 0, 0.12 * Math.sin(f / 4.1 + k * 3)]} /><Halo pos={[0, 0.03 * s, 0]} size={0.42 * s * on * halo * (0.95 + 0.05 * fl)} color="#ffa94a" opacity={0.7 * on} /></group>;
};

// ------------------------------------------------------------------ congregation (instanced)
const G_T = new RoundedBoxGeometry(1, 1, 1, 4, 0.24), G_S = new THREE.SphereGeometry(1, 20, 14), G_C = new THREE.CylinderGeometry(1, 0.9, 1, 12), G_B = new THREE.BoxGeometry(1, 1, 1);
const SKIN = ['#E3AE86', '#D9A17A', '#C98E66', '#EDBB94', '#C48A62'], HAIR = ['#1B1E2B', '#2A1C14', '#3A2A20', '#1B1E2B', '#8A8A8A', '#5A3A26'];
const CLOTH = ['#b8323a', '#2f6f4f', '#e6d6b4', '#7a2f44', '#c98a3a', '#35557f', '#efe6d6', '#8a4a34', '#4f7a5e', '#a33c2a', '#6a4a7a'];
type Person = { x: number; z: number; y?: number; yaw: number; s?: number; sd?: number; hold?: 'none' | 'book' | 'candle'; on?: number; sc?: number; fan?: boolean };
export const NtCrowd: React.FC<{ o: O }> = ({ o }) => {
  const fr = useCurrentFrame(); const f = fr + (o.t0 ?? 0); const P = o.people as Person[]; const stand = sample<number>(o.keys, 'stand', fr, o.stand ?? 0), ga = sample<number>(o.keys, 'gaze', fr, o.gaze ?? 0), gt = sample<number[]>(o.keys, 'target', fr, o.target ?? [1, 1.5, 5.8]), sing = sample<number>(o.keys, 'sing', fr, o.sing ?? 0);
  const mats = useMemo(() => ({ w: toonM('#ffffff'), ink: new THREE.MeshBasicMaterial({ color: '#15162a', side: THREE.BackSide }), eye: new THREE.MeshBasicMaterial({ color: '#171a28' }), wax: new THREE.MeshStandardMaterial({ color: '#fdf6e4', emissive: '#ffb45a', emissiveIntensity: 0.25 }), page: toonM('#fbf4e2') }), []);
  const col = useMemo(() => { const b: any = { skin: [], hair: [], cloth: [], cloth2: [], skin2: [], leg: [], leg2: [], long: [], book: [] }; P.forEach((p, i) => { const k = (p.sd ?? i) * 1.37 + (o.seed ?? 0); const sk = SKIN[Math.floor(hr(k) * 5)], ha = HAIR[Math.floor(hr(k + 1) * 6)], cl = CLOTH[Math.floor(hr(k + 2) * CLOTH.length)], lg = ['#2b2f3a', '#3b3028', '#3b4660'][Math.floor(hr(k + 4) * 3)]; b.skin.push(sk); b.hair.push(ha); b.cloth.push(cl); b.cloth2.push(cl, cl); b.skin2.push(sk, sk); b.leg.push(lg); if (hr(k + 3) > 0.52) b.long.push(ha); if (p.hold === 'book') b.book.push(['#7a1f2a', '#23407a'][i % 2]); }); return b; }, [P, o.seed]);
  const A: Record<string, THREE.Matrix4[]> = { torso: [], arm: [], fore: [], hand: [], head: [], hair: [], long: [], eye: [], mouth: [], thigh: [], shin: [], book: [], page: [], wax: [], cup: [], fan: [] };
  const flames: number[][] = [], fcol: THREE.Color[] = [], fm: THREE.Matrix4[] = [];
  P.forEach((p, i) => {
    const k = (p.sd ?? i) * 1.37 + (o.seed ?? 0); const jit = hr(k + 7); const st = p.s !== undefined ? p.s : ss(stand * 1.6 - jit * 0.6); const S = (p.sc ?? 1) * (0.93 + 0.12 * hr(k + 8));
    const h = 0.45 + 0.36 * st + 0.004 * Math.sin(f / 13 + k * 3); const lean = 0.03 * Math.sin(f / 47 + k * 2.1) + (hr(k + 12) > 0.8 ? 0.05 * Math.sin(f / 30 + k) : 0) + sing * 0.035 * Math.sin(f / 19 + k * 0.4);
    const root = TRS(p.x, p.y ?? 0, p.z, 0, p.yaw * DEG, 0, S);
    // gaze: head (and a little torso) turns toward the target
    let want = Math.atan2(gt[0] - p.x, gt[2] - p.z) - p.yaw * DEG; want = Math.atan2(Math.sin(want), Math.cos(want)); const amt = ss(ga * 1.7 - jit * 0.7) * (hr(k + 15) > 0.12 ? 1 : 0);
    if (Math.abs(want) > 2.6) want = Math.sign(want || 1) * 2.3; const tw = Math.max(-0.6, Math.min(0.6, want * 0.35)) * amt, hy = Math.max(-1.25, Math.min(1.25, want - tw)) * amt + (1 - amt) * (0.28 * Math.sin(f / 55 + k * 5) * (hr(k + 16) > 0.45 ? 1 : 0.25) + (hr(k + 20) > 0.86 ? 0.55 * ss(Math.sin(f / 38 + k) * 2) : 0));
    const body = root.clone().multiply(TRS(0, h, 0, 0, tw, lean)); const add = (key: string, m: THREE.Matrix4, base = body) => A[key].push(base.clone().multiply(m));
    add('torso', TRS(0, 0.25, 0, 0, 0, 0, 0.44, 0.62, 0.26));
    const hd = p.hold ?? 'none'; const cx = hd === 'candle' ? (p.x < 0 ? -0.17 : 0.17) : 0; /* candle on the aisle side, not hidden by the row in front */ const hy0 = hd === 'candle' ? 0.43 : hd === 'book' ? 0.3 : 0.1 - 0.06 * st, hz = hd === 'none' ? 0.3 - 0.18 * st : 0.36, hx = hd === 'candle' ? 0.05 : hd === 'book' ? 0.12 : 0.13 + 0.14 * st;
    for (const q of [-1, 1]) { const el = [q * 0.31, 0.15, 0.07], ha = [q * hx + cx, hy0, hz]; add('arm', bar([q * 0.245, 0.45, 0], el, 0.066)); add('fore', bar(el, ha, 0.047)); add('hand', TRS(ha[0], ha[1], ha[2], 0, 0, 0, 0.062)); }
    add('thigh', TRS(0, -0.03, 0.2 * (1 - st), 0, 0, 0, 0.36, 0.15 + 0.3 * st, 0.17 + 0.32 * (1 - st)), root.clone().multiply(TRS(0, h - 0.18 * st, 0))); add('shin', TRS(0, 0.21, 0.36 * (1 - st), 0, 0, 0, 0.33, 0.42, 0.15), root);
    const nod = 0.05 * Math.sin(f / 33 + k * 4) + (hd === 'book' && amt < 0.3 ? 0.2 : 0) - sing * 0.06; const head = body.clone().multiply(TRS(0, 0.56, 0, 0, hy, 0)).multiply(TRS(0, 0.245, 0, nod, 0, 0.05 * Math.sin(f / 41 + k)));
    add('head', TRS(0, 0, 0, 0, 0, 0, 0.238, 0.256, 0.228), head); add('hair', TRS(0, 0.062, -0.04, 0, 0, 0, 0.254, 0.232, 0.243), head); if (hr(k + 3) > 0.52) add('long', TRS(0, -0.1, -0.1, 0, 0, 0, 0.23, 0.27, 0.14), head);
    const bl = (f + k * 37) % 97 < 4 ? 0.12 : 1; for (const q of [-1, 1]) add('eye', TRS(q * 0.087, 0.008, 0.208, 0, q * 0.35, 0, 0.033, 0.05 * bl, 0.014), head);
    const mo = sing * (0.35 + 0.65 * Math.abs(Math.sin(f / 8 + k * 0.7))); add('mouth', TRS(0, -0.1, 0.212, 0.2, 0, 0, 0.036, 0.006 + 0.026 * mo, 0.012), head);
    if (hd === 'book') { add('book', TRS(0, hy0 + 0.05, hz + 0.05, -0.75, 0, 0, 0.27, 0.022, 0.19)); add('page', TRS(0, hy0 + 0.064, hz + 0.043, -0.75, 0, 0, 0.25, 0.022, 0.17)); }
    if (p.fan) add('fan', TRS(0.2, 0.42 + 0.02 * Math.sin(f / 3), 0.34, -0.3 + 0.35 * Math.sin(f / 3.2 + k), 0.3, 0, 0.2, 0.24, 0.012));
    if (hd === 'candle') {
      add('wax', TRS(cx, hy0 + 0.13, hz + 0.01, 0, 0, 0, 0.017, 0.24, 0.017)); add('cup', TRS(cx, hy0 + 0.075, hz + 0.01, 0, 0, 0, 0.058, 0.055, 0.058));
      const on = p.on === undefined ? 1 : c01((fr - p.on) / 7); if (on > 0) { const fk = 0.85 + 0.15 * Math.sin(f / 2.6 + k * 5) + 0.35 * (p.on !== undefined ? Math.max(0, 1 - (fr - p.on) / 14) : 0); const v = new THREE.Vector3(cx, hy0 + 0.25, hz + 0.01).applyMatrix4(body); fm.push(new THREE.Matrix4().compose(v, new THREE.Quaternion(), new THREE.Vector3(0.032 * on, 0.085 * on * fk, 0.032 * on))); flames.push([v.x, v.y + 0.03, v.z, 0.6]); fcol.push(new THREE.Color('#ff9a3c').multiplyScalar(1.1 * on * fk)); }
    }
  });
  const big = (ms: THREE.Matrix4[], g: number) => ms.map((m) => m.clone().multiply(TRS(0, 0, 0, 0, 0, 0, g)));
  return (
    <group>
      <Inst geo={G_T} mats={A.torso} mat={mats.w} colors={col.cloth} shadow /><Inst geo={G_T} mats={big(A.torso, 1.045)} mat={mats.ink} />
      <Inst geo={G_C} mats={A.arm} mat={mats.w} colors={col.cloth2} shadow /><Inst geo={G_C} mats={A.fore} mat={mats.w} colors={col.skin2} /><Inst geo={G_S} mats={A.hand} mat={mats.w} colors={col.skin2} />
      <Inst geo={G_T} mats={A.thigh} mat={mats.w} colors={col.leg} shadow /><Inst geo={G_T} mats={A.shin} mat={mats.w} colors={col.leg} />
      <Inst geo={G_S} mats={A.head} mat={mats.w} colors={col.skin} shadow /><Inst geo={G_S} mats={big(A.head, 1.04)} mat={mats.ink} /><Inst geo={G_S} mats={A.hair} mat={mats.w} colors={col.hair} shadow /><Inst geo={G_S} mats={big(A.hair, 1.035)} mat={mats.ink} /><Inst geo={G_S} mats={A.long} mat={mats.w} colors={col.long} />
      <Inst geo={G_S} mats={A.eye} mat={mats.eye} /><Inst geo={G_S} mats={A.mouth} mat={mats.eye} />
      <Inst geo={G_B} mats={A.book} mat={mats.w} colors={col.book} /><Inst geo={G_B} mats={A.page} mat={mats.page} /><Inst geo={G_B} mats={A.fan} mat={mats.page} /><Inst geo={G_C} mats={A.wax} mat={mats.wax} /><Inst geo={G_C} mats={A.cup} mat={mats.wax} />
      {fm.length > 0 && <Inst geo={flameGeo} mats={fm} mat={flameMat} />}{fm.length > 0 && <Glows pts={flames} cols={fcol} />}
    </group>
  );
};

// ------------------------------------------------------------------ props
export const JK = { c: '#8a4f26', d: '#5c3116', s: '#f0dcae' }; // THE JACKET: warm brown, dark collar, cream stripe
const bookTex = () => ctex('ntbook', 256, 340, (g, w, h) => { g.fillStyle = '#7a1826'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e0b84a'; g.lineWidth = 7; g.strokeRect(16, 16, w - 32, h - 32); g.fillStyle = '#e0b84a'; g.fillRect(w / 2 - 9, 70, 18, 110); g.fillRect(w / 2 - 38, 100, 76, 18); fit(g, 'BUKU', w / 2, 230, 180, 42); fit(g, 'NYANYIAN', w / 2, 275, 190, 42); });
const PropBody: React.FC<{ o: O; f: number }> = ({ o, f }) => {
  switch (o.kind) {
    case 'jacket': return ( // folded: collar toward -z (local), stripe across, one sleeve tucked over
      <group>
        <Rb s={[0.46, 0.055, 0.36]} p={[0, 0.03, 0]} rd={0.026} c={JK.d} r={0.9} /><Rb s={[0.45, 0.06, 0.35]} p={[0.004, 0.078, 0.002]} rd={0.028} c={JK.c} r={0.85} /><Rb s={[0.43, 0.045, 0.33]} p={[-0.004, 0.122, 0.0]} rd={0.022} c={JK.c} r={0.85} />
        <Rb s={[0.434, 0.05, 0.05]} p={[-0.004, 0.1235, 0.07]} rd={0.012} c={JK.s} r={0.85} /><Rb s={[0.434, 0.05, 0.016]} p={[-0.004, 0.1235, 0.118]} rd={0.006} c={JK.s} r={0.85} />
        <Bx s={[0.008, 0.004, 0.2]} p={[0, 0.146, -0.06]} c={JK.d} sh={false} />
        {[-1, 1].map((q) => <Rb key={q} s={[0.13, 0.03, 0.075]} p={[q * 0.06, 0.156, -0.125]} rot={[0, q * 24, q * -6]} rd={0.014} c={JK.d} r={0.8} />)}
        <Rb s={[0.1, 0.035, 0.3]} p={[0.17, 0.148, 0.0]} rot={[0, 6, 0]} rd={0.017} c="#96582c" r={0.85} /><Rb s={[0.102, 0.036, 0.03]} p={[0.178, 0.149, 0.07]} rot={[0, 6, 0]} rd={0.01} c={JK.s} />
      </group>);
    case 'umbrella': return ( // closed, along local x, handle at +x
      <group><mesh rotation={[0, 0, Math.PI / 2]} position={[-0.06, 0.045, 0]} castShadow><coneGeometry args={[0.05, 0.56, 10]} /><Mat c="#2a4a86" r={0.7} /></mesh><Cy r0={0.052} h={0.03} p={[0.1, 0.045, 0]} rot={[0, 0, 90]} c="#1c3360" /><Cy r0={0.012} h={0.3} p={[0.32, 0.045, 0]} rot={[0, 0, 90]} c="#c9ced8" m={0.6} r={0.3} />
        <mesh position={[0.45, 0.045, 0.05]} rotation={[Math.PI / 2, 0, -Math.PI / 2]}><torusGeometry args={[0.05, 0.016, 8, 16, Math.PI]} /><Mat c="#6a3f1e" r={0.5} /></mesh><Cy r0={0.008} h={0.07} p={[-0.37, 0.045, 0]} rot={[0, 0, 90]} c="#c9ced8" /></group>);
    case 'umbrellaopen': return ( // origin = hand on the shaft
      <group><mesh position={[0, 0.2, 0]} castShadow><sphereGeometry args={[0.95, 24, 8, 0, Math.PI * 2, 0, 0.95]} /><Mat c={o.c ?? '#b0242e'} ds r={0.7} /></mesh><mesh position={[0, 0.2, 0]} scale={1.004}><sphereGeometry args={[0.95, 8, 6, 0, Math.PI * 2, 0, 0.95]} /><meshBasicMaterial color="#5a1018" wireframe transparent opacity={0.25} /></mesh><Cy r0={0.012} h={1.26} p={[0, 0.55, 0]} c="#c9ced8" m={0.6} r={0.3} /><Cy r0={0.02} h={0.16} p={[0, -0.05, 0]} c="#5a3319" /></group>);
    case 'book': return (<group><Rb s={[0.19, 0.036, 0.26]} p={[0, 0.02, 0]} rd={0.008} c="#7a1826" /><Bx s={[0.178, 0.026, 0.25]} p={[0.008, 0.02, 0.002]} c="#fbf4e2" /><mesh position={[0, 0.0395, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.185, 0.25]} /><Mat map={bookTex()} r={0.7} e="#ffffff" ei={0.12} /></mesh></group>);
    case 'bookopen': return (<group>{[-1, 1].map((q) => <group key={q} rotation={[0, 0, q * 0.16]}><Rb s={[0.19, 0.014, 0.26]} p={[q * 0.095, 0, 0]} rd={0.005} c="#7a1826" /><Bx s={[0.176, 0.02, 0.244]} p={[q * 0.09, 0.013, 0]} c="#fbf4e2" />{Array.from({ length: 9 }, (_, k) => <Bx key={k} s={[0.13 - 0.03 * hr(k + q), 0.001, 0.007]} p={[q * 0.09, 0.0238, -0.095 + k * 0.024]} c="#7a6a5a" sh={false} />)}</group>)}<mesh position={[0, -0.022, 0]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[0.15, 0.2]} /><Mat map={bookTex()} e="#ffffff" ei={0.12} /></mesh></group>);
    case 'bag': return (<group><Rb s={[0.34, 0.24, 0.15]} p={[0, 0.13, 0]} rd={0.05} c="#3a4a3e" r={0.8} /><Rb s={[0.345, 0.12, 0.155]} p={[0, 0.2, 0]} rd={0.04} c="#2c3a30" /><mesh position={[0, 0.25, 0]}><torusGeometry args={[0.09, 0.012, 8, 18, Math.PI]} /><Mat c="#1e2822" /></mesh><Bx s={[0.04, 0.05, 0.01]} p={[0, 0.16, 0.08]} c="#d9b45a" m={0.6} r={0.3} /></group>);
    case 'candle': { const on = sample<number>(o.keys, 'on', f, 1); return (<group><Cy r0={0.0185} h={0.28} p={[0, 0.1, 0]} c="#fdf6e4" e="#ffb45a" ei={0.12 + 0.3 * on} seg={16} /><Cy r0={0.032} r1={0.075} h={0.075} p={[0, 0.045, 0]} open ds c="#fff8ea" e="#ffb45a" ei={0.08 + 0.22 * on} seg={22} />{[0, 1, 2].map((k) => <Sp key={k} s={[0.007, 0.016 + 0.012 * hr(k), 0.007]} p={[Math.cos(k * 2.2) * 0.018, 0.2 - 0.03 * hr(k + 1), Math.sin(k * 2.2) * 0.018]} c="#fffaf0" sh={false} />)}<Cy r0={0.003} h={0.02} p={[0, 0.248, 0]} c="#2a1a10" sh={false} /><Flame p={[0, 0.25, 0]} k={o.k ?? 1} s={1.15} on={on} />{on > 0.02 && <pointLight position={(o.lp ?? [0, 0.32, 0]) as any} color="#ffab5c" intensity={(o.light ?? 0.5) * on * (0.94 + 0.06 * Math.sin(f / 2.7 + (o.k ?? 1)))} distance={3.2} decay={1.7} />}</group>); }
    case 'glass': return (<group><Cy r0={0.04} r1={0.048} h={0.1} p={[0, 0.05, 0]} c="#ffb060" e="#ff8a30" ei={0.75} op={0.8} seg={24} /><Flame p={[0, 0.055, 0]} k={7} s={1.0} /><pointLight position={[0, 0.2, -0.05]} color="#ffa650" intensity={o.light ?? 0.5} distance={3} decay={1.7} /></group>);
    case 'iron': return (<group>{[-1, 1].map((q) => <group key={q} rotation={[0, 0, q * (sample<number>(o.keys, 'open', f, 0) * 0.16 + 0.03)]}><Rb s={[0.034, 0.34, 0.044]} p={[q * 0.02, 0.09, 0]} rd={0.014} c="#d84a7a" r={0.4} /><Rb s={[0.014, 0.15, 0.036]} p={[q * 0.004, 0.18, 0]} rd={0.004} c="#e8e2d8" m={0.5} r={0.25} /></group>)}<Rod a={[0, -0.08, 0]} b={[0.03, -0.4, -0.05]} r={0.007} c="#222" /><Sp s={0.006} p={[0.038, 0.02, 0.024]} c="#ff3a2a" e="#ff3a2a" ei={2} /></group>);
    case 'pin': return (<group><mesh><torusGeometry args={[0.012, 0.004, 8, 16]} /><Mat c="#e8ecf2" m={0.6} r={0.25} e="#cfd6e0" ei={0.4} /></mesh>{[0, 1].map((k) => <Rod key={k} a={[0.01, 0.006 - k * 0.013, 0]} b={[0.105, 0.012 - k * 0.022, 0]} r={0.0042} c="#e8ecf2" m={0.6} e="#cfd6e0" ei={0.4} />)}<Rb s={[0.03, 0.034, 0.014]} p={[0.11, 0, 0]} rd={0.006} c="#e8c25a" m={0.4} r={0.3} /></group>);
    case 'drop': return <group><Sp s={[0.0085, 0.013, 0.0085]} p={[0, 0, 0]} c="#fffaf0" e="#ffd8a0" ei={0.6} /></group>;
    case 'blob': return <group scale={[1, 0.45, 1]}><Sp s={0.016} p={[0, 0, 0]} c="#fffaf0" e="#ffd8a0" ei={0.35} /></group>;
    case 'card': return <group><Rb s={[0.4, 0.25, 0.02]} p={[0, 0.125, 0]} rd={0.008} c="#7a4a28" /><Pl s={[0.375, 0.225]} p={[0, 0.125, 0.012]} map={ctex(`ntcard${o.text}`, 600, 360, (g, w, h) => { g.fillStyle = o.c ?? '#a8202a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f2d27a'; g.lineWidth = 10; g.strokeRect(14, 14, w - 28, h - 28); g.fillStyle = '#fff3d6'; (o.text as string).split('\n').forEach((l, i, a) => fit(g, l, w / 2, h * ((i + 0.65) / (a.length + 0.3)), w * 0.84, i ? 170 : 84)); })} e="#ffffff" ei={0.45} /></group>;
    default: return null;
  }
};
export const NtProp: React.FC<{ o: O }> = ({ o }) => {
  const f = useCurrentFrame(); if (sample<number>(o.keys, 'visible', f, 1) < 0.5) return null;
  return <group position={sample<number[]>(o.keys, 'pos', f, o.pos ?? [0, 0, 0]) as any} rotation={rad(sample<number[]>(o.keys, 'rot', f, o.rot ?? [0, 0, 0]))} scale={sample<number>(o.keys, 'scale', f, o.scale ?? 1)}><PropBody o={o} f={f} /></group>;
};

// ------------------------------------------------------------------ house
const plaster = (c: string, d: string, k: string) => ctex(`ntpl${k}`, 512, 512, (g, w) => { g.fillStyle = c; g.fillRect(0, 0, w, w); g.fillStyle = d; for (let x = 0; x < 8; x++) { g.globalAlpha = 0.35; g.fillRect(x * 64 + 20, 0, 14, w); } g.globalAlpha = 0.5; for (let i = 0; i < 32; i++) { g.beginPath(); g.arc((i % 8) * 64 + 58, Math.floor(i / 8) * 128 + (i % 2 ? 64 : 20), 6, 0, 7); g.fill(); } g.globalAlpha = 1; });
const Jar: React.FC<{ p: number[]; c: string; k: number }> = ({ p, c, k }) => <group position={p as any}><Cy r0={0.075} h={0.15} p={[0, 0.075, 0]} c="#e8f2f4" op={0.3} r={0.1} seg={24} />{Array.from({ length: 14 }, (_, i) => <Sp key={i} s={[0.024, 0.016, 0.024]} p={[0.045 * Math.cos(i * 2.4) * (i % 3 ? 1 : 0.3), 0.02 + (Math.floor(i / 5)) * 0.036, 0.045 * Math.sin(i * 2.4) * (i % 3 ? 1 : 0.3)]} c={c} sh={false} />)}<Cy r0={0.08} h={0.03} p={[0, 0.162, 0]} c={['#c8262e', '#2f7a4a', '#e8b83a'][k % 3]} r={0.4} seg={24} /></group>;
const Sofa: React.FC<{ p: number[]; w?: number; c?: string }> = ({ p, w = 1.8, c = '#3f6f66' }) => <group position={p as any}><Rb s={[w, 0.24, 0.72]} p={[0, 0.22, 0]} rd={0.05} c={c} r={0.9} /><Rb s={[w, 0.5, 0.2]} p={[0, 0.55, -0.33]} rd={0.08} c={c} r={0.9} />{[-1, 1].map((q) => <Rb key={q} s={[0.2, 0.42, 0.74]} p={[q * (w / 2 + 0.06), 0.34, 0]} rd={0.07} c={c} r={0.9} />)}{[-0.45, 0.45].map((x, i) => <Rb key={x} s={[0.34, 0.32, 0.12]} p={[x, 0.55, -0.16]} rot={[-14, 0, i ? 8 : -8]} rd={0.05} c={i ? '#c8262e' : '#e8c25a'} r={0.95} />)}</group>;
export const NtHouse: React.FC<{ o: O }> = ({ o }) => {
  const f = useCurrentFrame(); const room = o.room ?? 'living'; const sec = f / 30;
  if (room !== 'living') { // corner for one insert: 'vanity' (Kakak) / 'wardrobe' (Ibu)
    const van = room === 'vanity';
    return (
      <group position={[o.off ?? 0, 0, 0]}>
        <Pl s={[7, 4]} p={[0, 1.6, -1.5]} map={rep(plaster(van ? '#f0c4b8' : '#e9d9b4', van ? '#d89a90' : '#c9b07a', room), 5, 2)} /><Pl s={[7, 5]} p={[0, 0, 0.8]} rot={[-90, 0, 0]} c="#a8764a" />
        {van ? <>
          <Rb s={[1.7, 0.06, 0.42]} p={[0, 0.78, -1.22]} c="#f4ead8" /><Rb s={[1.6, 0.7, 0.36]} p={[0, 0.4, -1.24]} c="#d8b89a" /><mesh position={[0.2, 1.62, -1.47]} scale={[0.62, 0.78, 1]}><circleGeometry args={[1, 40]} /><Mat c="#a9c2cc" r={0.12} m={0.6} e="#8fb0bc" ei={0.25} /></mesh><mesh position={[0.2, 1.62, -1.45]} scale={[0.62, 0.78, 0.7]}><torusGeometry args={[1, 0.055, 10, 48]} /><Mat c="#e0b84a" m={0.4} r={0.35} /></mesh>
          {Array.from({ length: 12 }, (_, k) => { const a = (k / 12) * 6.283; return <group key={k}><Sp s={0.035} p={[0.2 + 0.7 * Math.cos(a), 1.62 + 0.87 * Math.sin(a), -1.4]} c="#fff" e="#ffdca0" ei={2} sh={false} /><Halo pos={[0.2 + 0.7 * Math.cos(a), 1.62 + 0.87 * Math.sin(a), -1.38]} size={0.35} color="#ffd090" opacity={0.6} /></group>; })}
          {[-0.62, -0.5, -0.36, 0.55, 0.7].map((x, k) => <Cy key={x} r0={0.03} h={0.12 + 0.05 * (k % 3)} p={[x, 0.87 + 0.025 * (k % 3), -1.2]} c={['#d84a7a', '#e8c25a', '#7a5ab0', '#4aa0a8', '#f0ece0'][k]} />)}
          <Garland a={[-2.6, 2.75, -1.42]} b={[2.6, 2.75, -1.42]} n={18} sag={0.35} green={false} /><Rb s={[0.4, 0.5, 0.03]} p={[-1.3, 1.9, -1.47]} c="#7a4a28" /><Pl s={[0.34, 0.44]} p={[-1.3, 1.9, -1.45]} c="#8fc0b0" />
        </> : <>
          <Rb s={[1.5, 2.3, 0.5]} p={[0.75, 1.15, -1.22]} c="#8a5a30" />{[0.4, 1.1].map((x) => <group key={x}><Rb s={[0.66, 2.05, 0.04]} p={[x, 1.18, -0.96]} rd={0.01} c="#a06c3c" /><Sp s={0.025} p={[x + (x < 0.7 ? 0.24 : -0.24), 1.15, -0.92]} c="#e0b84a" m={0.6} /></group>)}
          <Rb s={[0.7, 0.95, 0.04]} p={[-0.85, 1.75, -1.47]} c="#cfe0e4" e="#ffe0b0" ei={0.35} />{[-1, 1].map((q) => <Rb key={q} s={[0.26, 1.25, 0.08]} p={[-0.85 + q * 0.42, 1.65, -1.4]} rd={0.03} c="#c8565a" r={0.95} />)}<Rod a={[-1.5, 2.3, -1.38]} b={[-0.2, 2.3, -1.38]} r={0.018} c="#6a3f1e" />
          <Rb s={[0.9, 0.5, 0.42]} p={[-0.95, 0.25, -1.2]} c="#7a4a28" />{['#c8262e', '#2f7a4a', '#f0ece0'].map((c, k) => <Rb key={c} s={[0.5 - k * 0.04, 0.07, 0.32]} p={[-0.95, 0.54 + k * 0.075, -1.18]} rd={0.03} c={c} />)}
          <Garland a={[-2.6, 2.8, -1.3]} b={[2.6, 2.8, -0.94]} n={16} sag={0.3} green={false} />
        </>}
      </group>);
  }
  const [dx, dw, dh] = [1.25, 1.05, 2.2], Z = -2.3; const wt = rep(plaster('#efdcb8', '#d9bd88', 'l'), 5, 2);
  return (
    <group>
      <Pl s={[5.4, 10]} p={[0, 0, 2.6]} rot={[-90, 0, 0]} c="#b9875a" r={0.5} />{Array.from({ length: 9 }, (_, k) => <Bx key={k} s={[0.012, 0.004, 10]} p={[-2.4 + k * 0.6, 0.002, 2.6]} c="#8f6238" sh={false} />)}
      <Bx s={[dx - dw / 2 + 2.7, 3, 0.12]} p={[(dx - dw / 2 - 2.7) / 2, 1.5, Z]} map={wt} /><Bx s={[2.7 - dx - dw / 2, 3, 0.12]} p={[(2.7 + dx + dw / 2) / 2, 1.5, Z]} c="#ecd8b2" /><Bx s={[dw, 3 - dh, 0.12]} p={[dx, (3 + dh) / 2, Z]} c="#ecd8b2" />
      {[-1, 1].map((q) => <Bx key={q} s={[0.12, 3, 6]} p={[q * 2.7, 1.5, 0.6]} c="#e8d2a8" sh={false} />)}<Bx s={[5.4, 0.08, 6]} p={[0, 3.02, 0.6]} c="#f4ead4" sh={false} />
      {/* door frame + door swung outward, wet street behind */}
      {[-1, 1].map((q) => <Bx key={q} s={[0.09, dh + 0.06, 0.2]} p={[dx + q * (dw / 2 + 0.02), dh / 2, Z]} c="#7a4a28" />)}<Bx s={[dw + 0.2, 0.1, 0.2]} p={[dx, dh + 0.05, Z]} c="#7a4a28" /><Rb s={[0.05, dh - 0.04, 0.92]} p={[dx + dw / 2 - 0.02, dh / 2, Z - 0.52]} c="#9a5c30" /><Wreath p={[dx, dh + 0.33, Z + 0.1]} r={0.17} />
      <Pl s={[16, 9]} p={[2, 3.4, -13]} map={ctex('ntdusk', 64, 256, (g, w, h) => { const r = g.createLinearGradient(0, 0, 0, h); r.addColorStop(0, '#8fa6b8'); r.addColorStop(0.6, '#d9c0a0'); r.addColorStop(1, '#f0c890'); g.fillStyle = r; g.fillRect(0, 0, w, h); })} e="#ffffff" ei={0.75} />
      <Pl s={[16, 11]} p={[2, -0.05, -7.8]} rot={[-90, 0, 0]} c="#6f6a68" r={0.18} m={0.25} /><Bx s={[2.6, 0.08, 1.2]} p={[dx, -0.02, Z - 0.66]} c="#c9b494" />
      {[[0.1, '#d8a878', '#a8452e'], [3.4, '#b8c8b0', '#7a3a2a']].map(([x, c, r], k) => <group key={k} position={[x as number, 0, -8.2]}><Bx s={[2.9, 2.3, 1.6]} p={[0, 1.15, 0]} c={c as string} /><mesh position={[0, 2.75, 0]} rotation={[0, Math.PI / 4, 0]}><coneGeometry args={[2.35, 1.1, 4]} /><Mat c={r as string} /></mesh><Bx s={[0.6, 1.4, 0.05]} p={[-0.7, 0.7, 0.82]} c="#6a3f1e" /><Bx s={[0.8, 0.7, 0.05]} p={[0.6, 1.25, 0.82]} c="#ffe0a0" e="#ffcf80" ei={0.9} /></group>)}
      {[[2.35, -5.4], [-0.2, -5.8]].map(([x, z], k) => <group key={k} position={[x, 0, z]}><Cy r0={0.06} r1={0.045} h={2.4} p={[0, 1.2, 0]} c="#7a5a3a" />{Array.from({ length: 8 }, (_, j) => <Sp key={j} s={[0.6, 0.03, 0.1]} p={[0.45 * Math.cos(j * 0.785), 2.38, 0.45 * Math.sin(j * 0.785)]} rot={[0, -j * 45, -22]} c="#3f7a44" />)}</group>)}
      {/* tree, sofa, table with jars, rug */}
      <Tree p={[-1.85, 0, -1.55]} h={1.95} seed={2} light={1.6} />{[[-1.4, '#c8262e', '#f2d27a', 0.22], [-2.25, '#2f7a4a', '#f4eee0', 0.28]].map(([x, c, r, s], k) => <group key={k} position={[x as number, 0, -1.02]} rotation={[0, 0.3 - k, 0]}><Rb s={[s as number, s as number, s as number]} p={[0, (s as number) / 2, 0]} c={c as string} /><Bx s={[(s as number) * 1.02, (s as number) * 1.01, 0.04]} p={[0, (s as number) / 2, 0]} c={r as string} /></group>)}
      {o.sofa !== false && <Sofa p={[-0.35, 0, -1.6]} w={1.5} />}
      <Cy r0={1.25} h={0.012} p={[-0.2, 0.008, -0.1]} c="#a83a34" seg={48} sh={false} /><Cy r0={1.05} h={0.014} p={[-0.2, 0.009, -0.1]} c="#e6cfa0" seg={48} sh={false} />
      {o.table !== false && <group position={o.table ?? [-0.75, 0, -0.35]}><Rb s={[1.0, 0.05, 0.55]} p={[0, 0.42, 0]} c="#8a5530" r={0.4} />{[[-0.42, -0.2], [0.42, -0.2], [-0.42, 0.2], [0.42, 0.2]].map(([x, z]) => <Cy key={`${x}${z}`} r0={0.028} h={0.4} p={[x, 0.2, z]} c="#6a3f1e" />)}<Jar p={[-0.3, 0.445, 0]} c="#e8b04a" k={0} /><Jar p={[-0.08, 0.445, 0.08]} c="#c98a4a" k={1} /><Jar p={[0.14, 0.445, -0.04]} c="#fbf4e4" k={2} /></group>}
      {/* clock (16.00) + service card */}
      <group position={[-0.25, 2.15, Z + 0.08]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.31, 0.31, 0.06, 40]} /><Mat c="#6a3a1c" r={0.4} /></mesh><mesh position={[0, 0, 0.034]}><circleGeometry args={[0.265, 40]} /><Mat map={ctex('ntclock', 512, 512, (g, w) => { g.fillStyle = '#fdf6e6'; g.fillRect(0, 0, w, w); g.fillStyle = '#2a1c14'; for (let i = 1; i <= 12; i++) { const a = (i / 12) * 6.2832 - Math.PI / 2; fit(g, String(i), w / 2 + Math.cos(a) * 195, w / 2 + Math.sin(a) * 195 + 4, 90, 66); } })} e="#ffffff" ei={0.25} /></mesh>
        <group rotation={[0, 0, -(4 / 12) * Math.PI * 2 - sec * 0.0001]} position={[0, 0, 0.045]}><Bx s={[0.022, 0.14, 0.008]} p={[0, 0.06, 0]} c="#2a1c14" /></group><group position={[0, 0, 0.052]}><Bx s={[0.015, 0.2, 0.006]} p={[0, 0.09, 0]} c="#2a1c14" /></group><group rotation={[0, 0, -Math.floor(sec) * 0.10472 - 0.2]} position={[0, 0, 0.058]}><Bx s={[0.006, 0.22, 0.004]} p={[0, 0.08, 0]} c="#c8262e" /></group><Sp s={0.016} p={[0, 0, 0.06]} c="#c8262e" />
      </group>
      <group position={[0.42, 2.12, Z + 0.075]} rotation={[0, 0, -0.03]}><Rb s={[0.5, 0.62, 0.012]} p={[0, 0, 0]} rd={0.004} c="#a8202a" /><Pl s={[0.47, 0.59]} p={[0, 0, 0.009]} map={ctex('ntsvc', 470, 590, (g, w, h) => { g.fillStyle = '#fbf2dc'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c8262e'; g.lineWidth = 12; g.strokeRect(12, 12, w - 24, h - 24); g.fillStyle = '#7a1826'; fit(g, 'IBADAH', w / 2, 110, 360, 84); fit(g, 'MALAM NATAL', w / 2, 200, 380, 70); g.fillStyle = '#1f5a36'; fit(g, '19.00', w / 2, 370, 390, 190); g.fillStyle = '#7a1826'; fit(g, '24 DESEMBER', w / 2, 510, 340, 50); })} e="#ffffff" ei={0.2} /></group>
      <Garland a={[-2.6, 2.86, Z + 0.12]} b={[0.65, 2.86, Z + 0.12]} n={14} sag={0.18} size={0.13} /><Garland a={[0.65, 2.86, Z + 0.12]} b={[2.6, 2.86, Z + 0.12]} n={9} sag={0.12} size={0.13} />
      <group position={[2.3, 1.75, Z + 0.09]}><Rb s={[0.42, 0.54, 0.04]} p={[0, 0, 0]} c="#7a4a28" /><Pl s={[0.35, 0.47]} p={[0, 0, 0.022]} c="#9ac0a8" /><Sp s={[0.14, 0.09, 0.005]} p={[0, -0.1, 0.024]} c="#4f8a5c" sh={false} /><Sp s={[0.05, 0.05, 0.005]} p={[0.07, 0.12, 0.024]} c="#f2d27a" sh={false} /></group>
    </group>
  );
};

// ------------------------------------------------------------------ church exterior at night, wet ground
const LET: Array<[string, number]> = [['SELAMAT', 0], ['HARI NATAL', 1]];
export const NtExt: React.FC<{ o: O }> = ({ o }) => {
  const f = useCurrentFrame(); const on = sample<number>(o.keys, 'sign', f, 1); const W = '#e9d8ba'; const Z = -4;
  // wet ground = the lit front mirrored below a translucent glossy floor (cheap, deterministic)
  const front = (k: string) => (
    <group key={k}>
      <Bx s={[7.2, 5, 0.3]} p={[0, 2.5, Z]} c={W} r={0.95} /><mesh position={[0, 5, Z]}><extrudeGeometry args={[(() => { const s = new THREE.Shape(); s.moveTo(-3.6, 0); s.lineTo(3.6, 0); s.lineTo(0, 2.7); s.closePath(); return s; })(), { depth: 0.3, bevelEnabled: false }]} /><Mat c={W} r={0.95} /></mesh>
      {[-1, 1].map((q) => <Bx key={q} s={[4.75, 0.2, 0.9]} p={[q * 1.93, 6.42, Z + 0.1]} rot={[0, 0, -q * 36.8]} c="#7a3a26" />)}
      <Bx s={[0.13, 1.1, 0.1]} p={[0, 8.35, Z + 0.1]} c="#f4e8cc" e="#ffe0a0" ei={0.7} /><Bx s={[0.62, 0.13, 0.1]} p={[0, 8.55, Z + 0.1]} c="#f4e8cc" e="#ffe0a0" ei={0.7} />
      <mesh geometry={archGeo(2.0, 2.75)} position={[0, 0.15, Z + 0.16]}><Mat c="#ffd28a" e="#ffb85a" ei={1.15} /></mesh><mesh geometry={DW} position={[0, 0.13, Z + 0.1]}><Mat c="#b8926a" /></mesh>{[-1, 1].map((q) => <Rb key={q} s={[0.95, 2.35, 0.07]} p={[q * 1.42, 1.32, Z + 0.52]} rot={[0, -q * 62, 0]} c="#7a4522" />)}
      {[-2.55, 2.55].map((x) => <group key={x}><mesh geometry={AW} position={[x, 1.2, Z + 0.17]}><Mat map={winTex(false)} e="#ffbe70" ei={1.5} /></mesh><mesh geometry={AF} position={[x, 1.18, Z + 0.12]}><Mat c="#cdb491" /></mesh><Halo pos={[x, 2.5, Z + 0.6]} size={3} color="#ffa850" opacity={0.3} /></group>)}
      <mesh position={[0, 4.95, Z + 0.17]}><circleGeometry args={[0.5, 32]} /><Mat map={winTex(false)} e="#ffbe70" ei={1.3} /></mesh><mesh position={[0, 4.95, Z + 0.18]}><torusGeometry args={[0.52, 0.07, 10, 36]} /><Mat c="#cdb491" /></mesh>
      <Halo pos={[0, 1.6, Z + 0.8]} size={5} color="#ffb060" opacity={0.42} />
      <Garland a={[-3.5, 4.75, Z + 0.35]} b={[-0.9, 5.9, Z + 0.35]} n={12} sag={0.15} /><Garland a={[0.9, 5.9, Z + 0.35]} b={[3.5, 4.75, Z + 0.35]} n={12} sag={0.15} />
      <Tree p={[-2.75, 0, Z + 1.7]} h={3.1} seed={9} light={k === 'a' ? 4 : 0} />
      {[-1, 1].map((q) => <group key={q} position={[q * 3.9, 0, Z + 2.4]}><Cy r0={0.045} h={2.7} p={[0, 1.35, 0]} c="#2a2a32" m={0.4} r={0.5} /><Sp s={0.14} p={[0, 2.8, 0]} c="#fff" e="#ffd08a" ei={1.8} sh={false} /><Halo pos={[0, 2.8, 0]} size={1.9} color="#ffb860" opacity={0.7} /></group>)}
      {/* hand-lettered sign with bulbs, hung over the door */}
      <group position={[0, 3.72, Z + 0.62]}><Rb s={[3.7, 1.36, 0.08]} p={[0, 0, 0]} rd={0.03} c="#5a2a16" /><Pl s={[3.6, 1.26]} p={[0, 0, 0.045]} map={ctex('ntsel', 1440, 504, (g, w, h) => { g.fillStyle = '#7a1420'; g.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(255,200,150,0.03)'; g.fillRect(0, hr(i) * h, w, 3); } g.lineJoin = 'round'; LET.forEach(([t, r]) => { let x = 0; const fs = r ? 205 : 185; g.font = `italic 900 ${fs}px "Comic Neue", "Segoe Script", Georgia, serif`; const ws = [...t].map((c) => g.measureText(c).width + 9); const T = ws.reduce((a, b) => a + b, 0); const k = Math.min(1, (w * 0.88) / T); g.save(); g.translate(w / 2 - (T * k) / 2, r ? h * 0.77 : h * 0.35); g.scale(k, 1); [...t].forEach((c, i) => { g.save(); g.translate(x, 14 * Math.sin(i * 1.7 + r)); g.rotate(0.05 * Math.sin(i * 2.3 + r)); g.textBaseline = 'middle'; g.lineWidth = 22; g.strokeStyle = '#4a0a12'; g.strokeText(c, 4, 8); g.fillStyle = r ? '#ffe2a0' : '#fff6e2'; g.fillText(c, 0, 0); g.restore(); x += ws[i]; }); g.restore(); }); })} e="#ffffff" ei={0.12 + 0.75 * on} />
        {Array.from({ length: 34 }, (_, i) => { const L = 9.8, u = (i / 34) * L; const [x, y] = u < 3.6 ? [-1.8 + u, 0.65] : u < 4.9 ? [1.8, 0.65 - (u - 3.6)] : u < 8.5 ? [1.8 - (u - 4.9), -0.65] : [-1.8, -0.65 + (u - 8.5)]; const tw = on * (0.65 + 0.35 * Math.sin(f / 7 + i * 1.57)); return <group key={i}><mesh position={[x, y, 0.07]}><sphereGeometry args={[0.036, 10, 8]} /><meshBasicMaterial color={new THREE.Color('#ffd080').multiplyScalar(0.3 + 1.9 * tw)} toneMapped={false} /></mesh><Halo pos={[x, y, 0.1]} size={0.34} color="#ffb850" opacity={0.6 * tw} /></group>; })}</group>
    </group>);
  return (
    <group>
      {front('a')}<group scale={[1, -1, 1]}>{front('b')}</group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 2]} receiveShadow><planeGeometry args={[40, 40]} /><meshStandardMaterial map={rep(ctex('ntpave', 512, 512, (g, w) => { g.fillStyle = '#3f3a4a'; g.fillRect(0, 0, w, w); for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) { const v = hr(i * 3 + j); g.fillStyle = `rgb(${72 + v * 22},${64 + v * 20},${78 + v * 20})`; g.fillRect(i * 128 + (j % 2 ? 64 : 0) + 3, j * 64 + 3, 122, 58); g.fillRect(i * 128 + (j % 2 ? 64 : 0) - 509, j * 64 + 3, 122, 58); } }), 9, 9)} transparent opacity={0.8} roughness={0.22} metalness={0.15} /></mesh>
      {/* side trees, fence and neighbourhood lights */}
      {[[-6.4, -6], [6.2, -5.5], [-7.4, -1.5], [7.2, -1]].map(([x, z], k) => <group key={k} position={[x, 0, z]}><Cy r0={0.16} r1={0.1} h={2.6} p={[0, 1.3, 0]} c="#3a2a22" />{[[0, 3.4, 0, 1.4], [-0.8, 2.9, 0.3, 1.0], [0.8, 3.0, 0.2, 1.05]].map((q, i) => <Sp key={i} s={q[3]} p={[q[0], q[1], q[2]]} c={i ? '#1e3a34' : '#234238'} />)}</group>)}
      {[-5.4, 5.4].map((x) => Array.from({ length: 5 }, (_, k) => <group key={`${x}${k}`}><Bx s={[0.06, 0.9, 0.06]} p={[x, 0.45, Z + 1 + k * 1.2]} c="#e6dcc8" /></group>))}
      <Glows pts={Array.from({ length: 40 }, (_, k) => [(hr(k) - 0.5) * 34, 0.8 + hr(k + 1) * 3.2, -14 - hr(k + 2) * 10, 0.9])} cols={Array.from({ length: 40 }, (_, k) => new THREE.Color(['#ffb050', '#ffd890', '#ff8a5a'][k % 3]).multiplyScalar(0.8))} />
      <pointLight position={[0, 2.2, Z + 2.0]} color="#ffba70" intensity={14} distance={13} decay={1.4} /><pointLight position={[-3.6, 2.7, Z + 2.7]} color="#ffc080" intensity={6} distance={8} decay={1.5} /><pointLight position={[3.6, 2.7, Z + 2.7]} color="#ffc080" intensity={6} distance={8} decay={1.5} />
      {/* drizzle ripples */}
      {Array.from({ length: 34 }, (_, k) => { const T = 26 + 12 * hr(k); const u = ((f + hr(k + 3) * T) % T) / T; const q = Math.floor((f + hr(k + 3) * T) / T); return <mesh key={k} rotation={[-Math.PI / 2, 0, 0]} position={[(hr(k + q * 7) - 0.5) * 7, 0.008, -2.6 + hr(k + 1 + q * 5) * 5.5]} scale={0.03 + 0.13 * u}><ringGeometry args={[0.86, 1, 24]} /><meshBasicMaterial color="#ffdca8" transparent opacity={0.4 * (1 - u)} depthWrite={false} /></mesh>; })}
    </group>
  );
};

export const NATAL_TYPES = ['ntchurch', 'ntcrowd', 'ntprop', 'nthouse', 'ntext'];
const MAP: Record<string, React.FC<{ o: O }>> = { ntchurch: NtChurch, ntcrowd: NtCrowd, ntprop: NtProp, nthouse: NtHouse, ntext: NtExt };
export const NatalObject: React.FC<{ o: any }> = ({ o }) => { const C = MAP[o.type]; return C ? <C o={o} /> : null; };
export { Mat, Bx, Rb, Cy, Sp, Pl, Rod, ctex, rep as repTex, fit as fitText, Inst, TRS, bar, toonM, Glows, Garland, Star, Wreath, Flame, hr, c01, ss, rad, G_T, G_S, G_C, G_B }; // nt02 reuses the kit
void glowTex;
