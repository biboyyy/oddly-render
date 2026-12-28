// af03: hood + fur trim of the long black winter coat (`wear: 'mantel'` on the narrator, `af3_fitri_jubah` on Fitri). Same pieces for both, sized by CUT.
// Everything is built in REST space = the breath frame in the neutral pose (Z up, front = -y). Each vertex follows the chest (h = 0) or the head (h = 1), so turning the head never tears the hood.
import React, { useMemo } from 'react';
import * as THREE from 'three';
import { HEAD_SCALE, worldOf } from '../three/rig';
import { FORM, FORM_BODY, FORM_HEAD, outlineMat } from '../three/toon';

type Mats = Record<string, THREE.Matrix4>;
const V3 = THREE.Vector3, TAU = Math.PI * 2;
const c01 = (x: number) => Math.max(0, Math.min(1, x));
const ss = (x: number) => { const t = c01(x); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const hr = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const vec = (p: number[]) => new V3(p[0], p[1], p[2]);

/** c / r = centre and radii of the hood, face = middle of the face opening, rim = opening from the crown to under the jaw, tail = rim behind the neck, neck = inner collar top [a, b, z], cowl = [z, a, b front, b back] rows of the cloth that flows from the hood over the shoulders,
 *  sack = hood lying on the back [centre, radii], k = hair length factor, h0/h1 = heights between which chest turns into head.
 *  Fur band rows (her/his left side, bottom to top): [x, y, z, w = width, b = bulge, O = across the band away from the opening (3), F = out of the band (3)]; a row without O/F lies on the hood rim */
type Cut = { c: number[]; r: number[]; face: number; rim: number[][]; tail: number[][]; neck: number[]; cowl: number[][]; sack: number[][]; k: number; h0: number; h1: number; chest: number[][]; up: number[][]; down: number[][] };
const CUT: Record<'nar' | 'fitri', Cut> = {
  nar: { c: [0, 0.03, 0.735], r: [0.172, 0.212, 0.182], face: 0.72, k: 1, h0: 0.54, h1: 0.64,
    rim: [[0, -0.228, 0.822], [0.052, -0.222, 0.812], [0.088, -0.202, 0.772], [0.0995, -0.182, 0.705], [0.101, -0.168, 0.635], [0.106, -0.157, 0.57]], tail: [[0.12, -0.01, 0.56], [0.06, 0.08, 0.56], [0, 0.1, 0.56]],
    neck: [0.138, 0.152, 0.606], cowl: [[0.72, 0.16, 0.15, 0.218], [0.68, 0.166, 0.155, 0.224], [0.635, 0.167, 0.16, 0.214], [0.592, 0.184, 0.165, 0.2], [0.556, 0.222, 0.17, 0.187], [0.522, 0.256, 0.17, 0.177], [0.482, 0.263, 0.162, 0.166], [0.43, 0.246, 0.148, 0.153], [0.385, 0.229, 0.141, 0.144], [0.35, 0.212, 0.132, 0.135]], sack: [[0, 0.15, 0.43], [0.165, 0.092, 0.15]],
    chest: [[0.09, -0.118, 0.02, 0.062, 0.018, 0.9, 0.42, 0, 0.42, -0.9, 0], [0.086, -0.101, 0.12, 0.064, 0.022, 0.83, 0.56, 0, 0.5, -0.86, 0], [0.089, -0.118, 0.22, 0.078, 0.022, 0.86, 0.5, 0, 0.48, -0.87, 0], [0.092, -0.138, 0.32, 0.102, 0.026, 0.91, 0.41, 0, 0.41, -0.91, 0], [0.095, -0.14, 0.41, 0.13, 0.03, 0.91, 0.42, 0, 0.4, -0.91, 0.1]],
    up: [[0.103, -0.152, 0.49, 0.145, 0.03, 0.93, 0.32, 0.05, 0.3, -0.93, 0.2], [0.108, -0.155, 0.57, 0.085, 0.022, 0.86, 0.5, -0.1, 0.48, -0.86, 0.1], [0.101, -0.168, 0.64, 0.062, 0.018], [0.0995, -0.182, 0.705, 0.052, 0.015], [0.088, -0.202, 0.772, 0.05, 0.015], [0.052, -0.222, 0.812, 0.05, 0.015], [0, -0.228, 0.822, 0.05, 0.015]],
    down: [[0.1, -0.138, 0.485, 0.155, 0.03, 0.94, 0.32, 0.05, 0.25, -0.88, 0.4], [0.108, -0.075, 0.56, 0.16, 0.03, 0.9, 0, -0.42, 0.35, -0.35, 0.87], [0.105, 0.03, 0.6, 0.165, 0.03, 0.78, 0.35, -0.52, 0.42, 0.22, 0.87], [0.06, 0.1, 0.615, 0.16, 0.03, 0.4, 0.72, -0.57, 0.22, 0.5, 0.84], [0, 0.115, 0.62, 0.155, 0.03, 0, 0.8, -0.6, 0, 0.6, 0.8]] },
  fitri: { c: [0, 0.035, 0.81], r: [0.35, 0.348, 0.325], face: 0.8, k: 1.3, h0: 0.54, h1: 0.66,
    rim: [[0, -0.33, 1.02], [0.125, -0.31, 0.995], [0.212, -0.258, 0.915], [0.236, -0.218, 0.8], [0.224, -0.21, 0.68], [0.185, -0.215, 0.585]], tail: [[0.21, -0.02, 0.555], [0.11, 0.12, 0.55], [0, 0.15, 0.55]],
    neck: [0.235, 0.224, 0.626], cowl: [[0.76, 0.332, 0.29, 0.345], [0.7, 0.33, 0.285, 0.348], [0.64, 0.314, 0.27, 0.325], [0.59, 0.316, 0.25, 0.285], [0.545, 0.334, 0.235, 0.248], [0.49, 0.336, 0.218, 0.226], [0.43, 0.32, 0.196, 0.202], [0.38, 0.3, 0.18, 0.186]], sack: [[0, 0.21, 0.44], [0.215, 0.11, 0.17]], chest: [],
    up: [[0.115, -0.215, 0.49, 0.14, 0.034, 0.94, 0.3, 0.05, 0.28, -0.94, 0.15], [0.185, -0.215, 0.585, 0.105, 0.03, 0.85, 0.45, -0.2, 0.45, -0.88, 0], [0.224, -0.21, 0.68, 0.08, 0.022], [0.236, -0.218, 0.8, 0.074, 0.021], [0.212, -0.258, 0.915, 0.074, 0.021], [0.125, -0.31, 0.995, 0.074, 0.021], [0, -0.33, 1.02, 0.074, 0.021]],
    down: [[0.105, -0.2, 0.48, 0.17, 0.034, 0.94, 0.3, 0.05, 0.28, -0.9, 0.3], [0.175, -0.145, 0.565, 0.15, 0.034, 0.88, 0.1, -0.45, 0.4, -0.3, 0.87], [0.19, 0, 0.6, 0.15, 0.034, 0.85, 0.25, -0.47, 0.42, 0.15, 0.9], [0.14, 0.135, 0.615, 0.15, 0.034, 0.55, 0.65, -0.52, 0.3, 0.45, 0.84], [0, 0.185, 0.62, 0.15, 0.034, 0, 0.84, -0.55, 0, 0.55, 0.84]] },
};

/** vertices in rest space + follow weight, deformed every frame */
type Soft = { wrap?: number; g: THREE.BufferGeometry; rest: Float32Array; h: Float32Array; stiff: boolean };
const soft = (P: number[], I: number[], h: (z: number) => number): Soft => { const g = new THREE.BufferGeometry(), rest = new Float32Array(P), H = new Float32Array(P.length / 3); for (let i = 0; i < H.length; i++) H[i] = h(rest[i * 3 + 2]); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return { g, rest, h: H, stiff: false }; };
const sheet = (nu: number, nv: number, fn: (u: number, v: number) => number[], flip = false) => { const P: number[] = [], I: number[] = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(...fn(i / nu, j / nv)); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; if (flip) I.push(a, a + 1, b, b, a + 1, b + 1); else I.push(a, b, a + 1, b, b + 1, a + 1); } return { P, I }; };
const curve = (p: number[][]) => new THREE.CatmullRomCurve3(p.map(vec), false, 'centripetal');
const mir = (p: number[]) => [-p[0], p[1], p[2]];

// ------------------------------------------------------------------ fur: ONE band from the hem up both front edges and round the hood rim (or the collar). A dark matte strip carries thousands of thin curved hairs in tufts, black at the root, grey at the tip.
/** one cross-section of the band in rig world space */
export type Sta = { p: THREE.Vector3; o: THREE.Vector3; f: THREE.Vector3; w: number; b: number };
const NU = 44, NE = 20; // stations per side on the upper body and along the lower front edge (given by the coat)
const NS = 2 * (NU + NE) - 1; // right hem ... crown/nape ... left hem
const bandRows = (q: Cut, up: boolean) => [...q.chest, ...(up ? q.up : q.down)].map((r) => { if (r.length > 5) return r; const l = Math.hypot(r[0], r[2] - q.face), x = r[0] / l, z = (r[2] - q.face) / l; return [...r, x * 0.8, 0.6, z * 0.8, x * 0.6, -0.8, z * 0.6]; });
const uppers = new Map<string, number[][]>();
/** NU rows resampled at even distance, chest to crown */
const upperOf = (who: 'nar' | 'fitri', up: boolean) => { const id = who + up; let r = uppers.get(id); if (r) return r; const K = bandRows(CUT[who], up), n = K.length - 1, c = curve(K), at = (t: number, k: number) => { const x = t * n, i = Math.min(n - 1, Math.floor(x)); return lerp(K[i][k], K[i + 1][k], ss(x - i)); }; r = Array.from({ length: NU }, (_, i) => { const t = c.getUtoTmapping(i / (NU - 1), 0), p = c.getPoint(t); return [p.x, p.y, p.z, ...Array.from({ length: 8 }, (_, k) => at(t, k + 3))]; }); uppers.set(id, r); return r; };
type Fur = { idx: Int16Array; fr: Float32Array; loc: Float32Array; nrm: Float32Array; g: THREE.BufferGeometry };
const F0 = new THREE.Color('#050608'), F1 = new THREE.Color('#2b2e34'), F2 = new THREE.Color('#8d929b'), F3 = new THREE.Color('#d3d7dd');
/** place on the band at o (0..1 of the width): a flat pillow */
const pillow = (x: number) => Math.pow(Math.max(0, Math.sin(Math.PI * Math.max(0, Math.min(1, x)))), 0.55);
const furs = new Map<string, { core: Fur; hair: Fur }>();
const furOf = (who: 'nar' | 'fitri', up: boolean) => {
  const id = who + up; let R = furs.get(id); if (R) return R; const q = CUT[who], U = upperOf(who, up), K = q.k, low = who === 'nar' ? 0.66 : 1.1;
  // nominal arc length, width and bulge per station
  const W: number[] = [], Bu: number[] = [], S: number[] = [0], st = (k: number) => { const m = NU + NE - 1, d = Math.abs(k - m); return d < NU ? U[NU - 1 - d] : null; };
  for (let k = 0; k < NS; k++) { const r = st(k) ?? U[0]; W.push(r[3]); Bu.push(r[4]); if (k) { const a = st(k - 1), b = st(k); S.push(S[k - 1] + (a && b ? Math.hypot(Math.abs(a[0]) - Math.abs(b[0]), a[1] - b[1], a[2] - b[2]) : low / NE)); } }
  const L = S[NS - 1], find = (s: number): [number, number] => { let i = 1; while (i < NS - 1 && S[i] < s) i++; return [i - 1, c01((s - S[i - 1]) / Math.max(1e-6, S[i] - S[i - 1]))]; };
  const mk = () => ({ i: [] as number[], f: [] as number[], l: [] as number[], n: [] as number[], c: [] as number[], t: [] as number[] }), pack = (a: ReturnType<typeof mk>): Fur => { const g = new THREE.BufferGeometry(), n = a.i.length; g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(a.c, 3)); g.setIndex(a.t); return { idx: new Int16Array(a.i), fr: new Float32Array(a.f), loc: new Float32Array(a.l), nrm: new Float32Array(a.n), g }; };
  // base strip, closed underneath
  const A = mk(), NC = 14; for (let k = 0; k < NS; k++) for (let c = 0; c <= NC; c++) { const x = c / NC, f = Bu[k] * pillow(x), s = Math.max(0, Math.min(1, x)); A.i.push(Math.min(k, NS - 2)); A.f.push(k === NS - 1 ? 1 : 0); A.l.push(s * W[k], f - 0.002, 0); const v = Math.cos(Math.PI * x); A.n.push(-v * 0.7, 0.75, 0); A.c.push(F0.r * 1.6, F0.g * 1.6, F0.b * 1.6); } for (let k = 0; k < NS - 1; k++) for (let c = 0; c < NC; c++) { const a = k * (NC + 1) + c, b = a + NC + 1; A.t.push(a, b, a + 1, b, b + 1, a + 1); }
  // three overlapping layers of tufts; a tuft = a handful of thin hairs that lean the same way
  const H = mk(), col = new THREE.Color(); let sd = 1; const rnd = () => hr(sd++ * 1.37 + (up ? 5 : 9));
  [[0.8, 0.30], [1, 0.55], [1.12, 0.85]].forEach(([ln, lift], layer) => {
    const area = W.reduce((a, w, k) => a + (k ? w * (S[k] - S[k - 1]) : 0), 0), n = Math.round(area / (0.000165 * K * K)) ;
    const wMax = Math.max(...W); for (let made = 0; made < n;) {
      const s0 = rnd() * L, [k0, u0] = find(s0), w0 = lerp(W[k0], W[k0 + 1], u0); if (rnd() * wMax > w0 * 0.85 + wMax * 0.15) { sd++; continue; } made++;
      const x0 = -0.04 + 1.06 * rnd(), mid = s0 - L / 2, side = mid < 0 ? -1 : 1, away = ss(Math.abs(mid) / (0.16 * K)), wide = Math.min(1.2, 0.5 + w0 / (0.19 * K)), sw = rnd() - 0.5, tone = Math.pow(rnd(), 1.3), LN = 0.043 * K * ln * wide * (0.75 + 0.5 * rnd());
      const inner = ss((0.2 - x0) / 0.2), dO = lerp(0.72, -0.5, inner) + 0.35 * (rnd() - 0.5), dT = side * away * lerp(0.62, 0.7, inner) + 0.85 * sw, dF = lift * (0.65 + 0.4 * rnd()) + 0.25 * inner;
      for (let h = 0; h < 5; h++) {
        const s = Math.max(0, Math.min(L, s0 + 0.011 * K * (rnd() - 0.5))), [k, u] = find(s), w = lerp(W[k], W[k + 1], u), x = Math.max(0, Math.min(1, x0 + (0.010 * K * (rnd() - 0.5)) / w)), b = lerp(Bu[k], Bu[k + 1], u), root = [x * w, b * pillow(x) - 0.003, 0];
        const d = new V3(dO + 0.28 * (rnd() - 0.5), dF + 0.2 * (rnd() - 0.5), dT + 0.28 * (rnd() - 0.5)).normalize(), l = LN * (0.65 + 0.6 * rnd()), hw = 0.00135 * K * (0.8 + 0.6 * rnd()), cv = [0.3 * (rnd() - 0.5), -0.42 - 0.2 * rnd(), side * away * 0.3 + 0.4 * (rnd() - 0.5)], ax = new V3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(d).normalize(), light = rnd() > 0.9 ? 1 : 0, o = H.i.length;
        for (let j = 0; j < 4; j++) { const t = j / 3, ww = hw * (j === 3 ? 0 : 1 - 0.55 * t * t), P = [0, 1, 2].map((a) => root[a] + l * ([d.x, d.y, d.z][a] * t + cv[a] * t * t * 0.5)); col.copy(F0).lerp(F1, ss(t / 0.5)).lerp(F2, Math.pow(t, 1.7) * (0.35 + 0.65 * tone)); if (light) col.lerp(F3, 0.65 * t * t);
          for (const e of j === 3 ? [0] : [-1, 1]) { H.i.push(k); H.f.push(u); H.l.push(P[0] + ax.x * ww * e, P[1] + ax.y * ww * e, P[2] + ax.z * ww * e); H.n.push(d.x * 0.55 - Math.cos(Math.PI * x) * 0.45, 0.75, d.z * 0.35); H.c.push(col.r, col.g, col.b); } }
        H.t.push(o, o + 1, o + 2, o + 2, o + 1, o + 3, o + 2, o + 3, o + 4, o + 4, o + 3, o + 5, o + 4, o + 5, o + 6);
      }
    } void layer;
  });
  R = { core: pack(A), hair: pack(H) }; furs.set(id, R); return R;
};
/** lay a strip or its hairs along the stations */
const Along: React.FC<{ s: Fur; st: Sta[]; m: THREE.Material; cast?: boolean }> = ({ s, st, m, cast = false }) => {
  const g = useMemo(() => s.g.clone(), [s]), P = g.attributes.position.array as Float32Array, N = g.attributes.normal.array as Float32Array, n = st.length;
  const T = st.map((_, k) => st[Math.min(n - 1, k + 1)].p.clone().sub(st[Math.max(0, k - 1)].p).normalize()), M = new Float32Array(n * 12); st.forEach((q, k) => { M.set([q.p.x, q.p.y, q.p.z, q.o.x, q.o.y, q.o.z, q.f.x, q.f.y, q.f.z, T[k].x, T[k].y, T[k].z], k * 12); });
  for (let i = 0; i < s.idx.length; i++) { const a = s.idx[i] * 12, b = a + 12, u = s.fr[i], v = 1 - u, x = s.loc[i * 3], y = s.loc[i * 3 + 1], z = s.loc[i * 3 + 2], nx = s.nrm[i * 3], ny = s.nrm[i * 3 + 1], nz = s.nrm[i * 3 + 2]; for (let c = 0; c < 3; c++) { const O = M[a + 3 + c] * v + M[b + 3 + c] * u, F = M[a + 6 + c] * v + M[b + 6 + c] * u, E = M[a + 9 + c] * v + M[b + 9 + c] * u; P[i * 3 + c] = M[a + c] * v + M[b + c] * u + O * x + F * y + E * z; N[i * 3 + c] = O * nx + F * ny + E * nz; } }
  g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true;
  return <mesh geometry={g} material={m} castShadow={cast} receiveShadow={false} frustumCulled={false} />;
};

type Set = { hood: Soft; cowl: Soft; sack: Soft; inUp: Soft; inDn: Soft };
/** make a cloth piece face away from c, so outside = front side and the lining = back side */
const outward = (s: Soft, c: number[]): Soft => { const N = s.g.attributes.normal, r = s.rest; let d = 0; for (let i = 0; i < s.h.length; i++) d += N.getX(i) * (r[i * 3] - c[0]) + N.getY(i) * (r[i * 3 + 1] - c[1]) + N.getZ(i) * (r[i * 3 + 2] - c[2]); if (d < 0) { const I = s.g.index!.array as any; for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } s.g.computeVertexNormals(); } return s; };
const build = (who: 'nar' | 'fitri'): Set => {
  const q = CUT[who], [cx, cy, cz] = q.c, [ax, ay, az] = q.r, h = (z: number) => ss((z - q.h0) / (q.h1 - q.h0)), jaw = q.rim, body = () => 0;
  // hood: from the rim over a sphere-like shell to a point low on the back of the head
  const half = [...jaw, ...q.tail], loop = curve([...half.slice(1).reverse().map(mir), ...half]);
  const hood = sheet(120, 40, (u, v) => {
    const P = loop.getPoint(u), X = P.x / ax, Y = (P.y - cy) / ay, Z = (P.z - cz) / az, a = Math.atan2(X, Z), p0 = Math.atan2(Math.hypot(X, Z), -Y), E = (p: number): number[] => { const up = Math.max(0, Math.cos(a)), pk = 0.09 * Math.pow(up, 4) * Math.exp(-(((p - 2.0) / 0.4) ** 2)), k = 1 + pk - 0.05 * Math.sin(p) * ss((-Math.cos(a) - 0.1) / 0.7) + 0.036 * Math.sin(a * 5 + p * 2.6) * Math.sin(p) ** 2 * ss((p - 1.1) / 0.5); return [cx + ax * k * Math.sin(p) * Math.sin(a), cy - ay * k * Math.cos(p), cz + az * k * Math.sin(p) * Math.cos(a)]; };
    const e0 = E(p0), e = E(lerp(p0, Math.PI, v)), w = Math.pow(1 - v, 3); return [e[0] + (P.x - e0[0]) * w, e[1] + (P.y - e0[1]) * w, e[2] + (P.z - e0[2]) * w];
  });
  { const o = 40 * 121; hood.I.forEach((i, k) => { if (i >= o) hood.I[k] = o; }); } // one vertex at the back pole: no pinch
  const cowl = sheet(90, 48, (u, v) => { const a0 = who === 'nar' ? 0.88 : 1.05, a = lerp(a0, TAU - a0, u), n = q.cowl.length - 1, i = Math.min(n - 1, Math.floor(v * n)), t = v * n - i, A = q.cowl[i], B = q.cowl[i + 1], k = 1 + 0.02 * Math.sin(a * 6 + v * 4) * Math.sin(v * Math.PI); return [Math.sin(a) * lerp(A[1], B[1], t) * k, 0.012 - Math.cos(a) * (Math.cos(a) > 0 ? lerp(A[2], B[2], t) : lerp(lerp(A[2], B[2], t), lerp(A[3], B[3], t), ss(-Math.cos(a) * 1.4))) * k, lerp(A[0], B[0], t)]; });
  const [sc, sr] = q.sack;
  const sack = sheet(56, 28, (u, v) => { const a = u * TAU, p = v * Math.PI, z = Math.cos(p), n = 1 - 0.45 * ss((-z - 0.1) / 0.9); return [sc[0] + sr[0] * Math.sin(p) * Math.sin(a) * n, sc[1] - sr[1] * Math.sin(p) * Math.cos(a) * (1 + 0.1 * Math.sin(a * 3 + 1)), sc[2] + sr[2] * z]; });
  // inner collar: dark cloth from the edge of the fur down to the neck, all the way round, so nothing shows through beside or behind the neck
  const nk = who === 'nar' ? [0.074, 0.07, 0.548, 0.008] : [0.1, 0.095, 0.56, 0], funnel = (top: (a: number) => number[]) => sheet(72, 10, (u, v) => { const a = lerp(0.5, TAU - 0.5, u), T = top(a), k = Math.pow(v, 0.7), bz = nk[2] - 0.012; return [lerp(T[0], Math.sin(a) * nk[0], k), lerp(T[1], nk[3] - Math.cos(a) * nk[1], k), lerp(T[2], bz, v)]; });
  const D = [...q.chest.slice(-1), ...q.down], dn = curve([...D.map((r) => r.slice(0, 3)), ...D.slice(0, -1).reverse().map(mir)]), iu = funnel((a) => [Math.sin(a) * q.neck[0], 0.012 - Math.cos(a) * q.neck[1], q.neck[2]]), id = funnel((a) => { const p = dn.getPointAt(lerp(0.12, 0.88, (a - 0.5) / (TAU - 1))); return [p.x * 1.05, p.y * 1.05, p.z + 0.006]; });
  return { hood: { ...outward(soft(hood.P, hood.I, h), q.c), wrap: 120 }, cowl: outward(soft(cowl.P, cowl.I, h), [0, 0, 0.45]), sack: outward(soft(sack.P, sack.I, body), sc), inUp: soft(iu.P, iu.I, (z) => 0.4 * h(z)), inDn: soft(id.P, id.I, body) };
};
const sets = new Map<string, Set>();
const setOf = (who: 'nar' | 'fitri') => { let s = sets.get(who); if (!s) { s = build(who); sets.set(who, s); } return s; };

let FM: THREE.MeshLambertMaterial | null = null;
/** fully matte hair: lit like the band it grows on (own normals on both faces), no specular, no outline */
export const furMat = () => { if (FM) return FM; FM = new THREE.MeshLambertMaterial({ color: '#ffffff', vertexColors: true, side: THREE.DoubleSide }); FM.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, FORM); sh.fragmentShader = FORM_HEAD + sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;').replace('#include <opaque_fragment>', `${FORM_BODY}#include <opaque_fragment>`); }; FM.customProgramCacheKey = () => 'mantel-hair'; return FM; };

const RESTINV = new THREE.Matrix4().makeTranslation(0, 0, 0.565).multiply(new THREE.Matrix4().makeScale(HEAD_SCALE, HEAD_SCALE, HEAD_SCALE)).invert();
/** one deformed piece; every instance owns its geometry (the aura trail draws older poses at the same time) */
const Piece: React.FC<{ s: Soft; l: Mats; m: THREE.Material; mi?: THREE.Material; ol?: number }> = ({ s, l, m, mi, ol }) => {
  const g = useMemo(() => s.g.clone(), [s]), B = worldOf(l, 'breath'), H = worldOf(l, 'head').clone().multiply(RESTINV), a = new V3(), b = new V3(), P = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < s.h.length; i++) { a.set(s.rest[i * 3], s.rest[i * 3 + 1], s.rest[i * 3 + 2]); b.copy(a); const w = s.h[i]; if (w < 1) a.applyMatrix4(B); if (w > 0) { b.applyMatrix4(H); a.lerp(b, w); } P.setXYZ(i, a.x, a.y, a.z); }
  P.needsUpdate = true; g.computeVertexNormals(); if (s.wrap) { const N = g.attributes.normal as THREE.BufferAttribute, w = s.wrap; for (let i = 0; i + w < s.h.length; i += w + 1) { a.set(N.getX(i) + N.getX(i + w), N.getY(i) + N.getY(i + w), N.getZ(i) + N.getZ(i + w)).normalize(); N.setXYZ(i, a.x, a.y, a.z); N.setXYZ(i + w, a.x, a.y, a.z); } }
  return <><mesh geometry={g} material={m} castShadow receiveShadow frustumCulled={false} />{mi && <mesh geometry={g} material={mi} frustumCulled={false} />}{ol && <mesh geometry={g} material={outlineMat(ol, '#080a10')} frustumCulled={false} />}</>;
};
/** hood + fur in rig world space. up = hood on the head; edge = lower front edges of the coat, [left, right], each top to hem; ghost = aura copy (no single hairs); olc = outline of the cloth parts */
export const Mantel: React.FC<{ who: 'nar' | 'fitri'; l: Mats; up: boolean; coat: THREE.Material; lining: THREE.Material; edge: [Sta[], Sta[]]; inner: THREE.Material; fur?: THREE.Material; ghost?: boolean; olc?: number }> = ({ who, l, up, coat, lining, edge, inner, fur: fm, ghost = false, olc }) => {
  const s = setOf(who), c = ghost ? undefined : olc, q = CUT[who], fur = furOf(who, up), B = worldOf(l, 'breath'), H = worldOf(l, 'head').clone().multiply(RESTINV), a = new V3(), b = new V3();
  const side = (x: number): Sta[] => upperOf(who, up).map((r) => { const w = up ? ss((r[2] - q.h0) / (q.h1 - q.h0)) : 0, at = (d: number[], k: number) => { a.set(x * (r[0] + d[0] * k), r[1] + d[1] * k, r[2] + d[2] * k); b.copy(a).applyMatrix4(H); return a.applyMatrix4(B).lerp(b, w).clone(); }, p = at([0, 0, 0], 0), o = at(r.slice(5, 8), 1).sub(p).normalize(), f = at(r.slice(8, 11), 1).sub(p); f.addScaledVector(o, -f.dot(o)).normalize(); return { p, o, f, w: r[3], b: r[4] }; });
  const fit = (E: Sta[]) => Array.from({ length: NE }, (_, i) => { const x = ((i + 1) / NE) * (E.length - 1), k = Math.min(E.length - 2, Math.floor(x)), u = x - k, A = E[k], C = E[k + 1]; return { p: A.p.clone().lerp(C.p, u), o: A.o.clone().lerp(C.o, u).normalize(), f: A.f.clone().lerp(C.f, u).normalize(), w: A.w, b: A.b }; });
  const LU = side(1), RU = side(-1), st: Sta[] = [...fit(edge[1]).reverse(), ...RU, ...LU.slice(0, -1).reverse(), ...fit(edge[0])];
  return <>
    {up ? <group key="up"><Piece s={s.hood} l={l} m={coat} mi={lining} ol={c} /><Piece s={s.cowl} l={l} m={coat} mi={lining} ol={c} /></group> : <Piece key="dn" s={s.sack} l={l} m={coat} ol={c} />}
    <Piece key={`i${up}`} s={up ? s.inUp : s.inDn} l={l} m={inner} />
    <Along key={`c${up}`} s={fur.core} st={st} m={fm ?? furMat()} cast />{!ghost && <Along key={`h${up}`} s={fur.hair} st={st} m={fm ?? furMat()} />}
  </>;
};
/** stations along a lower front edge from points on the edge and a little further into the cloth */
export const edgeOf = (pts: [THREE.Vector3, THREE.Vector3][], w: number, b: number, sgn: number): Sta[] => pts.map(([p, q], k) => { const o = q.clone().sub(p).normalize(), n = pts[Math.min(pts.length - 1, k + 1)][0].clone().sub(pts[Math.max(0, k - 1)][0]).normalize(), f = o.clone().cross(n).multiplyScalar(sgn).normalize(); return { p: p.clone(), o, f, w, b }; });
