// af03: hood + fur trim of the long black winter coat (`wear: 'mantel'` on the narrator, `af3_fitri_jubah` on Fitri). Same pieces for both, sized by CUT.
// Everything is built in REST space = the breath frame in the neutral pose (Z up, front = -y). Each vertex follows the chest (h = 0) or the head (h = 1), so turning the head never tears the hood.
import React, { useMemo } from 'react';
import * as THREE from 'three';
import { HEAD_SCALE, worldOf } from '../three/rig';
import { FORM, FORM_BODY, FORM_HEAD, outlineMat, toonGradient } from '../three/toon';

type Mats = Record<string, THREE.Matrix4>;
const V3 = THREE.Vector3, TAU = Math.PI * 2;
const c01 = (x: number) => Math.max(0, Math.min(1, x));
const ss = (x: number) => { const t = c01(x); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const hr = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const vec = (p: number[]) => new V3(p[0], p[1], p[2]);

/** c / r = centre and radii of the hood, face = middle of the face opening, rim = opening from the crown down her/his left side to the chest, tail = rim behind the neck,
 *  cowl = [z, a, b] rows of the shoulder piece, ruff = fur path when the hood is down (chest to nape), sack = hood lying on the back [centre, radii], f = fur size, h0/h1 = heights between which chest turns into head */
type Cut = { c: number[]; r: number[]; face: number; rim: number[][]; tail: number[][]; cowl: number[][]; ruff: number[][]; sack: number[][]; f: number; h0: number; h1: number };
const CUT: Record<'nar' | 'fitri', Cut> = {
  nar: { c: [0, 0.03, 0.735], r: [0.2, 0.222, 0.238], face: 0.72, f: 1, h0: 0.54, h1: 0.64,
    rim: [[0, -0.2, 0.918], [0.082, -0.18, 0.888], [0.134, -0.14, 0.81], [0.147, -0.114, 0.72], [0.139, -0.122, 0.635], [0.112, -0.147, 0.565], [0.066, -0.17, 0.518], [0.016, -0.178, 0.5]], tail: [[0.12, -0.01, 0.56], [0.06, 0.08, 0.56], [0, 0.1, 0.56]],
    cowl: [[0.605, 0.132, 0.15], [0.56, 0.172, 0.17], [0.515, 0.222, 0.174], [0.47, 0.252, 0.166], [0.435, 0.257, 0.162], [0.42, 0.236, 0.135]],
    ruff: [[0.02, -0.176, 0.487], [0.09, -0.164, 0.508], [0.165, -0.105, 0.548], [0.178, 0.02, 0.58], [0.13, 0.12, 0.598], [0, 0.16, 0.606]], sack: [[0, 0.15, 0.43], [0.165, 0.092, 0.15]] },
  fitri: { c: [0, 0.035, 0.81], r: [0.352, 0.35, 0.37], face: 0.8, f: 1.3, h0: 0.54, h1: 0.66,
    rim: [[0, -0.3, 1.09], [0.155, -0.275, 1.045], [0.255, -0.215, 0.93], [0.276, -0.18, 0.8], [0.258, -0.182, 0.675], [0.2, -0.205, 0.585], [0.11, -0.232, 0.527], [0.025, -0.24, 0.505]], tail: [[0.21, -0.02, 0.555], [0.11, 0.12, 0.55], [0, 0.15, 0.55]],
    cowl: [[0.63, 0.23, 0.22], [0.59, 0.27, 0.23], [0.55, 0.3, 0.228], [0.5, 0.316, 0.205], [0.45, 0.304, 0.176]],
    ruff: [[0.025, -0.236, 0.492], [0.14, -0.222, 0.518], [0.262, -0.13, 0.565], [0.282, 0.03, 0.598], [0.205, 0.165, 0.612], [0, 0.222, 0.62]], sack: [[0, 0.21, 0.44], [0.215, 0.11, 0.17]] },
};

/** vertices in rest space + follow weight, deformed every frame */
type Soft = { g: THREE.BufferGeometry; rest: Float32Array; h: Float32Array; stiff: boolean };
const soft = (P: number[], I: number[], h: (z: number) => number, col?: number[]): Soft => { const g = new THREE.BufferGeometry(), rest = new Float32Array(P), H = new Float32Array(P.length / 3); for (let i = 0; i < H.length; i++) H[i] = h(rest[i * 3 + 2]); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(I); g.computeVertexNormals(); return { g, rest, h: H, stiff: false }; };
const sheet = (nu: number, nv: number, fn: (u: number, v: number) => number[], flip = false) => { const P: number[] = [], I: number[] = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(...fn(i / nu, j / nv)); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; if (flip) I.push(a, a + 1, b, b, a + 1, b + 1); else I.push(a, b, a + 1, b, b + 1, a + 1); } return { P, I }; };
const curve = (p: number[][]) => new THREE.CatmullRomCurve3(p.map(vec), false, 'centripetal');
const mir = (p: number[]) => [-p[0], p[1], p[2]];

// ------------------------------------------------------------------ fur: many short rounded tufts in rows round a thin core roll, matte charcoal, tips a little lighter
const F0 = new THREE.Color('#13161c'), F1 = new THREE.Color('#262b35'), F2 = new THREE.Color('#566073');
/** phi = place on the roll, dir = where the lock points (deg, 0 = away from the opening, 90 = forward, 180 = into the opening) */
type Row = [phi: number, dir: number, len: number, back: number];
const furOf = (path: number[][], frame: (p: THREE.Vector3) => [THREE.Vector3, THREE.Vector3], K: number, table: Row[], core: number, h: (z: number) => number, seed: number): Soft => {
  const P: number[] = [], I: number[] = [], C: number[] = [], col = new THREE.Color(), NS = 6, NT = 7;
  const put = (v: THREE.Vector3, t: number) => { P.push(v.x, v.y, v.z); col.copy(F0).lerp(F1, ss((t - 0.2) / 0.5)).lerp(F2, Math.pow(c01((t - 0.6) / 0.4), 1.5)); C.push(col.r, col.g, col.b); };
  const full = curve([...path.slice(1).reverse().map(mir), ...path]), L = full.getLength();
  // core roll
  { const n = 72, o = P.length / 3; for (let j = 0; j <= n; j++) { const u = j / n, c = full.getPointAt(u), [O, F] = frame(c), r = core * K * Math.pow(Math.sin(Math.PI * lerp(0.03, 0.97, u)), 0.22); for (let i = 0; i < NS; i++) { const a = (i / NS) * TAU; put(c.clone().addScaledVector(O, Math.cos(a) * r).addScaledVector(F, Math.sin(a) * r), 0); } } for (let j = 0; j < n; j++) for (let i = 0; i < NS; i++) { const a = o + j * NS + i, b = o + j * NS + ((i + 1) % NS); I.push(a, b, a + NS, b, b + NS, a + NS); } }
  table.forEach(([phi, dir, len, back], r) => {
    const n = Math.round(L / (0.0098 * K));
    for (let k = 0; k <= n; k++) {
      const q = seed + r * 97 + k * 3.7, u = c01((k + (r % 2 ? 0.5 : 0) + 1.1 * (hr(q) - 0.5)) / n), c = full.getPointAt(u), T = full.getTangentAt(u), [O, F] = frame(c), down = u < 0.5 ? -1 : 1, mid = Math.min(1, Math.abs(u - 0.5) * 9), ph = ((phi + 26 * (hr(q + 6) - 0.5)) * Math.PI) / 180, dr = ((dir + 34 * (hr(q + 1) - 0.5)) * Math.PI) / 180;
      const D0 = O.clone().multiplyScalar(Math.cos(ph)).addScaledVector(F, Math.sin(ph)), D = O.clone().multiplyScalar(Math.cos(dr)).addScaledVector(F, Math.sin(dr)), end = lerp(0.62, 1, ss(Math.min(u, 1 - u) / 0.09)), ln = len * K * end * (0.75 + 0.5 * hr(q + 2)), wd = 0.0074 * K * (0.65 + 0.7 * hr(q + 3)) * lerp(0.75, 1, end), th = wd * 0.8;
      const base = c.clone().addScaledVector(D0, core * K * 0.7), d0 = D.clone().addScaledVector(T, down * 0.4 * mid + 0.5 * (hr(q + 4) - 0.5)).normalize(), bend = T.clone().multiplyScalar(down * mid * 0.75 + 0.8 * (hr(q + 5) - 0.5)).addScaledVector(O, -back).add(new V3(0, 0, -0.3));
      const S = d0.clone().cross(bend).cross(d0).normalize(), sd = D.clone().cross(d0.clone().addScaledVector(T, 0.001)).lengthSq() > 1 ? S : T.clone().addScaledVector(d0, -T.dot(d0)).normalize(), nn = d0.clone().cross(sd).normalize(), o = P.length / 3;
      for (let j = 0; j < NT; j++) { const t = j / (NT - 1), p = base.clone().addScaledVector(d0, ln * t).addScaledVector(bend, ln * 0.42 * t * t), w = Math.sqrt(Math.max(0, 1 - Math.pow(t, 2.6))) * (0.8 + 0.3 * t) + 0.002; for (let i = 0; i < NS; i++) { const a = (i / NS) * TAU; put(p.clone().addScaledVector(sd, Math.cos(a) * wd * w).addScaledVector(nn, Math.sin(a) * th * w), t); } }
      for (let j = 0; j < NT - 1; j++) for (let i = 0; i < NS; i++) { const a = o + j * NS + i, b = o + j * NS + ((i + 1) % NS); I.push(a, b, a + NS, b, b + NS, a + NS); }
    }
  });
  return soft(P, I, h, C);
};

type Set = { hood: Soft; cowl: Soft; cape: Soft; furUp: Soft; furDn: Soft; sack: Soft };
const build = (who: 'nar' | 'fitri'): Set => {
  const q = CUT[who], [cx, cy, cz] = q.c, [ax, ay, az] = q.r, h = (z: number) => ss((z - q.h0) / (q.h1 - q.h0)), jaw = q.rim.slice(0, 6), body = () => 0;
  // hood: from the rim over a sphere-like shell to a point low on the back of the head
  const half = [...jaw, ...q.tail], loop = curve([...half.slice(1).reverse().map(mir), ...half]);
  const hood = sheet(120, 40, (u, v) => {
    const P = loop.getPoint(u), X = P.x / ax, Y = (P.y - cy) / ay, Z = (P.z - cz) / az, a = Math.atan2(X, Z), p0 = Math.atan2(Math.hypot(X, Z), -Y), E = (p: number): number[] => { const up = Math.max(0, Math.cos(a)), pk = 0.23 * Math.pow(up, 4) * Math.exp(-(((p - 2.0) / 0.4) ** 2)), k = 1 + pk - 0.05 * Math.sin(p) * ss((-Math.cos(a) - 0.1) / 0.7) + 0.036 * Math.sin(a * 5 + p * 2.6) * Math.sin(p) ** 2 * ss((p - 1.1) / 0.5); return [cx + ax * k * Math.sin(p) * Math.sin(a), cy - ay * k * Math.cos(p), cz + az * k * Math.sin(p) * Math.cos(a)]; };
    const e0 = E(p0), e = E(lerp(p0, Math.PI, v)), w = Math.pow(1 - v, 3); return [e[0] + (P.x - e0[0]) * w, e[1] + (P.y - e0[1]) * w, e[2] + (P.z - e0[2]) * w];
  });
  { const o = 40 * 121; hood.I.forEach((i, k) => { if (i >= o) hood.I[k] = o; }); } // one vertex at the back pole: no pinch
  const cowl = sheet(90, 24, (u, v) => { const a = u * TAU, dip = 0.5 + 0.5 * Math.cos(a), n = q.cowl.length - 1, i = Math.min(n - 1, Math.floor(v * n)), t = ss(v * n - i) * 0.4 + (v * n - i) * 0.6, A = q.cowl[i], B = q.cowl[i + 1], k = 1 + 0.02 * Math.sin(a * 6 + v * 4) * Math.sin(v * Math.PI); return [Math.sin(a) * lerp(A[1], B[1], t) * k, 0.012 - Math.cos(a) * lerp(A[2], B[2], t) * k, lerp(A[0], B[0], t) - 0.075 * Math.pow(dip, 1.5) * Math.pow(1 - v, 2)]; });
  const upF = (p: THREE.Vector3): [THREE.Vector3, THREE.Vector3] => { const s = p.x >= 0 ? 1 : -1, r = new V3(p.x, 0, p.z - q.face).normalize(), side = new V3(s, 0.1, 0.12); return [side.lerp(r, ss((p.z - 0.54) / (q.face - 0.54))).normalize(), new V3(0, -1, 0)]; };
  const dnF = (p: THREE.Vector3): [THREE.Vector3, THREE.Vector3] => { const O = new V3(p.x, p.y * 1.25, 0).normalize(), f = ss((-p.y / Math.abs(q.ruff[0][1]) - 0.55) / 0.45), s = p.x >= 0 ? 1 : -1; return [O.lerp(new V3(s, -0.25, 0), f).normalize(), new V3(0, 0, 1).lerp(new V3(0, -1, 0.1), f).normalize()]; };
  const [sc, sr] = q.sack;
  const sack = sheet(56, 28, (u, v) => { const a = u * TAU, p = v * Math.PI, z = Math.cos(p), n = 1 - 0.45 * ss((-z - 0.1) / 0.9); return [sc[0] + sr[0] * Math.sin(p) * Math.sin(a) * n, sc[1] - sr[1] * Math.sin(p) * Math.cos(a) * (1 + 0.1 * Math.sin(a * 3 + 1)), sc[2] + sr[2] * z]; });
  return { hood: soft(hood.P, hood.I, h), cowl: soft(cowl.P, cowl.I, (z) => 0.55 * h(z)), cape: soft(cowl.P, cowl.I, body), sack: soft(sack.P, sack.I, body),
    furUp: furOf(q.rim, upF, q.f, [[-60, -30, 0.032, 0], [-20, -8, 0.037, 0], [18, 8, 0.036, 0], [55, 14, 0.034, 0], [92, 18, 0.029, 0], [128, 158, 0.02, 0]], 0.0135, h, 11),
    furDn: furOf([...q.ruff].reverse(), dnF, q.f, [[-60, -40, 0.044, 0], [-25, -14, 0.05, 0], [10, 6, 0.05, 0], [45, 20, 0.046, 0], [80, 30, 0.04, 0], [118, 70, 0.03, 0]], 0.022, body, 57) };
};
const sets = new Map<string, Set>();
const setOf = (who: 'nar' | 'fitri') => { let s = sets.get(who); if (!s) { s = build(who); sets.set(who, s); } return s; };

let FM: THREE.MeshToonMaterial | null = null;
/** toon fur with the shared form shadow; the narrator passes his own rim-lit version */
export const furMat = () => { if (FM) return FM; FM = new THREE.MeshToonMaterial({ color: '#ffffff', vertexColors: true, gradientMap: toonGradient() }); FM.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, FORM); sh.fragmentShader = FORM_HEAD + sh.fragmentShader.replace('#include <opaque_fragment>', `${FORM_BODY}#include <opaque_fragment>`); }; FM.customProgramCacheKey = () => 'mantel-fur'; return FM; };

const RESTINV = new THREE.Matrix4().makeTranslation(0, 0, 0.565).multiply(new THREE.Matrix4().makeScale(HEAD_SCALE, HEAD_SCALE, HEAD_SCALE)).invert();
/** one deformed piece; every instance owns its geometry (the aura trail draws older poses at the same time) */
const Piece: React.FC<{ s: Soft; l: Mats; m: THREE.Material; mi?: THREE.Material; ol?: number }> = ({ s, l, m, mi, ol }) => {
  const g = useMemo(() => s.g.clone(), [s]), B = worldOf(l, 'breath'), H = worldOf(l, 'head').clone().multiply(RESTINV), a = new V3(), b = new V3(), P = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < s.h.length; i++) { a.set(s.rest[i * 3], s.rest[i * 3 + 1], s.rest[i * 3 + 2]); b.copy(a); const w = s.h[i]; if (w < 1) a.applyMatrix4(B); if (w > 0) { b.applyMatrix4(H); a.lerp(b, w); } P.setXYZ(i, a.x, a.y, a.z); }
  P.needsUpdate = true; g.computeVertexNormals();
  return <><mesh geometry={g} material={m} castShadow receiveShadow frustumCulled={false} />{mi && <mesh geometry={g} material={mi} frustumCulled={false} />}{ol && <mesh geometry={g} material={outlineMat(ol, ol < 0.002 ? '#0b0e14' : '#080a10')} frustumCulled={false} />}</>;
};
/** hood + fur in rig world space. up = hood on the head; ink = false for the aura copies; olc = outline of the cloth parts */
export const Mantel: React.FC<{ who: 'nar' | 'fitri'; l: Mats; up: boolean; coat: THREE.Material; lining: THREE.Material; fur?: THREE.Material; ink?: boolean; olc?: number }> = ({ who, l, up, coat, lining, fur, ink = true, olc }) => {
  const s = setOf(who), f = fur ?? furMat(), o = ink ? 0.0011 : undefined, c = ink ? olc : undefined;
  return up ? <group key="up"><Piece s={s.hood} l={l} m={coat} mi={lining} ol={c} /><Piece s={s.cowl} l={l} m={coat} mi={lining} ol={c} /><Piece s={s.furUp} l={l} m={f} ol={o} /></group> : <group key="dn"><Piece s={s.cape} l={l} m={coat} mi={lining} ol={c} /><Piece s={s.sack} l={l} m={coat} ol={c} /><Piece s={s.furDn} l={l} m={f} ol={o} /></group>;
};
