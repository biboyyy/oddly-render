// af03: the narrator's ribbed turtleneck (one garment from the hem to under the jaw) and real trousers, for wear 'mantel' and 'turtle'. His normal coat does not use this file.
// Rest space = breath frame of the neutral pose (Z up, front = -y); hips and chest frames share its origin.
import React, { useMemo } from 'react';
import * as THREE from 'three';
import { worldOf } from '../three/rig';

type Mats = Record<string, THREE.Matrix4>;
const V3 = THREE.Vector3, TAU = Math.PI * 2;
const c01 = (x: number) => Math.max(0, Math.min(1, x)), ss = (x: number) => { const t = c01(x); return t * t * (3 - 2 * t); }, lerp = (a: number, b: number, t: number) => a + (b - a) * t, gs = (v: number, s: number) => Math.exp(-((v / s) ** 2));
const rows = (K: number[][], t: number) => { if (t <= K[0][0]) return K[0]; const e = K[K.length - 1]; if (t >= e[0]) return e; let i = 1; while (t > K[i][0]) i++; const a = K[i - 1], b = K[i], p = K[Math.max(0, i - 2)], n = K[Math.min(K.length - 1, i + 1)], d = b[0] - a[0], u = (t - a[0]) / d, u2 = u * u, u3 = u2 * u; return a.map((v, k) => { const m0 = ((b[k] - p[k]) / (b[0] - p[0])) * d, m1 = ((n[k] - v) / (n[0] - a[0])) * d; return (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * b[k] + (u3 - u2) * m1; }); };
const quads = (nu: number, nv: number) => { const I: number[] = []; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; I.push(a, a + 1, b, b, a + 1, b + 1); } return I; };
/** average the normals where a closed surface meets itself */
const seam = (g: THREE.BufferGeometry, nu: number, nv: number) => { const N = g.attributes.normal as THREE.BufferAttribute, n = new V3(); for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu; n.set(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, n.x, n.y, n.z); N.setXYZ(b, n.x, n.y, n.z); } };

//                 z      a      b      centre y
const SW: number[][] = [[-0.006, 0.169, 0.116, 0], [0.05, 0.163, 0.112, 0], [0.13, 0.152, 0.106, 0], [0.22, 0.164, 0.113, 0], [0.32, 0.194, 0.122, 0], [0.4, 0.213, 0.125, 0], [0.445, 0.218, 0.118, 0.001], [0.475, 0.206, 0.108, 0.002], [0.5, 0.175, 0.096, 0.004], [0.52, 0.128, 0.084, 0.006], [0.536, 0.096, 0.076, 0.007], [0.55, 0.0785, 0.0705, 0.008], [0.57, 0.0695, 0.0675, 0.008], [0.6, 0.067, 0.0665, 0.008], [0.62, 0.064, 0.064, 0.008]];
const RIBS = 60, SU = RIBS * 6, SVN = 96;
const sweat = (() => {
  const P = new Float32Array((SU + 1) * (SVN + 1) * 3), C = new Float32Array(P.length);
  for (let j = 0; j <= SVN; j++) for (let i = 0; i <= SU; i++) {
    const v = j / SVN, z = lerp(-0.006, 0.62, v), [, a, b, cy] = rows(SW, z), th = (i / SU) * TAU, s = Math.sin(th), c = Math.cos(th), k = (j * (SU + 1) + i) * 3, e = 0.93;
    const x = a * Math.sign(s) * Math.pow(Math.abs(s), e), y0 = -b * Math.sign(c) * Math.pow(Math.abs(c), e), fr = ss(c * 1.7), ax = Math.abs(x);
    const vol = fr * (0.015 * gs(ax - 0.082, 0.058) * (z > 0.365 ? gs(z - 0.365, 0.06) : gs(z - 0.365, 0.045)) - 0.004 * gs(x, 0.018) * gs(z - 0.36, 0.08) + 0.0035 * gs(ax, 0.075) * gs(z - 0.14, 0.07) - 0.003 * gs(z - 0.275, 0.02)); // chest, line between, stomach
    const roll = ss((z - 0.55) / 0.007) * 0.0022 - 0.0025 * ss((z - 0.608) / 0.012), hem = 0.0028 * (1 - ss((z - 0.03) / 0.004)), rib = 0.5 + 0.5 * Math.cos(th * RIBS), am = lerp(0.0021, 0.0011, ss((z - 0.5) / 0.06)), fold = 0.0022 * Math.sin(z * 58 + 2.4 * Math.cos(th)) * gs(z - 0.1, 0.075), r = 1 + (am * (Math.sqrt(rib) - 0.6) + roll + hem + fold) / Math.hypot(x, y0);
    P[k] = x * r; P[k + 1] = y0 * r - vol + cy; P[k + 2] = z; const w = lerp(0.34, 1.16, Math.pow(rib, 0.7)) * (Math.abs(z - 0.031) < 0.0035 || Math.abs(z - 0.551) < 0.0035 ? 0.55 : 1); C[k] = C[k + 1] = C[k + 2] = w;
  }
  return { P, C, I: quads(SU, SVN) };
})();
/** ribbed turtleneck: hem follows the hips, body the chest, neck the head */
export const Sweater: React.FC<{ l: Mats; m: THREE.Material }> = ({ l, m }) => {
  const g = useMemo(() => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(sweat.P.length), 3)); q.setAttribute('color', new THREE.BufferAttribute(sweat.C, 3)); q.setIndex(sweat.I); return q; }, []);
  const B = worldOf(l, 'breath'), H = worldOf(l, 'hips'), K = worldOf(l, 'neck').clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, -0.52)), a = new V3(), b = new V3(), P = g.attributes.position as THREE.BufferAttribute, S = sweat.P;
  for (let i = 0; i < P.count; i++) { const z = S[i * 3 + 2]; a.set(S[i * 3], S[i * 3 + 1], z); const wh = 1 - ss((z + 0.006) / 0.15), wn = ss((z - 0.505) / 0.06); b.copy(a); a.applyMatrix4(B); if (wh > 0) a.lerp(b.applyMatrix4(H), wh); else if (wn > 0) a.lerp(b.applyMatrix4(K), wn); P.setXYZ(i, a.x, a.y, a.z); }
  P.needsUpdate = true; g.computeVertexNormals(); seam(g, SU, SVN);
  return <mesh geometry={g} material={m} castShadow receiveShadow frustumCulled={false} />;
};
/** alternating light / dark columns: ribs for a sleeve grid with nu columns */
export const ribColour = (g: THREE.BufferGeometry, nu: number, nv: number) => { const C = new Float32Array((nu + 1) * (nv + 1) * 3); for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) C.fill(i % 2 ? 1.16 : 0.42, (j * (nu + 1) + i) * 3, (j * (nu + 1) + i) * 3 + 3); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); return g; };

// ------------------------------------------------------------------ trousers: two legs that share the seat; above the crotch each one is half of the hips, so there is no separate pelvis piece
const TU = 48, TV = 110, TOP = 0.055;
//               depth below the hip joint: half width, half depth of the hips
const HP: number[][] = [[-0.055, 0.157, 0.106], [0, 0.166, 0.111], [0.06, 0.176, 0.115], [0.14, 0.182, 0.115]];
const Leg: React.FC<{ l: Mats; s: 'L' | 'R'; m: THREE.Material; th: number; sh: number }> = ({ l, s, m, th, sh }) => {
  const q = s === 'L' ? 1 : -1, g = useMemo(() => { const x = new THREE.BufferGeometry(); x.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((TU + 1) * (TV + 1) * 3), 3)); x.setIndex(quads(TU, TV)); return x; }, []);
  const H = worldOf(l, 'hips'), at = (n: string) => new V3().setFromMatrixPosition(worldOf(l, n)), A = at(`hip${s}`), K = at(`knee${s}`), E = at(`ankle${s}`), X = new V3(1, 0, 0).transformDirection(H), t1 = K.clone().sub(A).normalize(), t2 = E.clone().sub(K).normalize(), bend = c01((1 - t1.dot(t2)) / 1.0), max = th + sh - 0.012, R = [[0, 0.083, 0.088], [0.12, 0.08, 0.084], [th * 0.6, 0.073, 0.077], [th, 0.066, 0.069], [th + 0.12, 0.065, 0.069], [th + sh * 0.7, 0.062, 0.066], [max, 0.066, 0.072]];
  const P = g.attributes.position as THREE.BufferAttribute, C = new V3(), T = new V3(), F = new V3(), a = new V3(), b = new V3();
  for (let j = 0; j <= TV; j++) {
    const D = lerp(-TOP, max, j / TV), e = 0.085; // the knee bends over 2e
    if (D < th - e) C.copy(A).addScaledVector(t1, Math.max(0, D)); else if (D > th + e) C.copy(K).addScaledVector(t2, D - th); else { const u = (D - th + e) / (2 * e), p0 = K.clone().addScaledVector(t1, -e), p2 = K.clone().addScaledVector(t2, e); C.copy(p0).multiplyScalar((1 - u) ** 2).addScaledVector(K, 2 * u * (1 - u)).addScaledVector(p2, u * u); }
    T.copy(t1).lerp(t2, ss((D - th + e) / (2 * e))).normalize(); F.copy(T).cross(X).normalize(); // F = forward
    const [, rx, ry] = rows(R, Math.max(0, D)), [, ha, hb] = rows(HP, D);
    for (let i = 0; i <= TU; i++) {
      const f = (i / TU) * TAU, sn = Math.sin(f), cs = Math.cos(f), inn = ss(-sn * 1.6), crease = 0.0048 * (gs(Math.atan2(sn, cs), 0.13) + 0.8 * gs(Math.abs(Math.atan2(sn, cs)) - Math.PI, 0.13)) * ss((D - 0.1) / 0.1);
      const fold = 0.0032 * (1 + 1.6 * bend) * Math.sin(D * 135 + 1.7 * sn + 0.8 * cs) * gs(D - th - 0.01, 0.052) + 0.0052 * Math.sin((D - max) * 125 + 1.3 * Math.cos(f - 0.7)) * gs(D - max + 0.05, 0.042) + 0.0026 * Math.sin(D * 90 + 2.6 * f) * gs(D - 0.1, 0.05) * ss(cs), k = crease + fold;
      a.copy(C).addScaledVector(X, q * sn * (rx + k)).addScaledVector(F, cs * (ry + k));
      const w = lerp(ss((D + 0.005) / 0.15), ss((D - 0.045) / 0.075), inn); if (w < 1) { b.set(q * Math.max(0, sn) ** 0.92 * ha, -Math.sign(cs) * Math.pow(Math.abs(cs), 0.92) * hb * (sn < 0 ? 1 : 1) + 0.002, -0.02 - D).applyMatrix4(H); a.lerp(b, 1 - w); }
      P.setXYZ(j * (TU + 1) + i, a.x, a.y, a.z);
    }
  }
  P.needsUpdate = true; g.computeVertexNormals(); seam(g, TU, TV);
  return <mesh geometry={g} material={m} castShadow receiveShadow frustumCulled={false} />;
};
const BELT = (() => { const P: number[] = [], n = 72, m = 6; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const f = (i / n) * TAU, z = lerp(-0.034, -0.006, j / m), [, a, b] = rows(HP, -0.02 - z), o = 0.0045 - 0.003 * Math.pow(Math.abs(2 * (j / m) - 1), 4), s = Math.sin(f), c = Math.cos(f); P.push((a + o) * Math.sign(s) * Math.pow(Math.abs(s), 0.92), -(b + o) * Math.sign(c) * Math.pow(Math.abs(c), 0.92) + 0.002, z); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(quads(n, m)); g.computeVertexNormals(); return g; })();
const BOX = new THREE.BoxGeometry(1, 1, 1);
/** th / sh = thigh and shin length of the (longer) narrator leg */
export const Trousers: React.FC<{ l: Mats; m: THREE.Material; belt: THREE.Material; steel: THREE.Material; th: number; sh: number }> = ({ l, m, belt, steel, th, sh }) => <>
  <Leg l={l} s="L" m={m} th={th} sh={sh} /><Leg l={l} s="R" m={m} th={th} sh={sh} />
  <group matrixAutoUpdate={false} matrix={worldOf(l, 'hips')}><mesh geometry={BELT} material={belt} castShadow receiveShadow />
    {[[0, 0.0125, 0.034, 0.004], [0, -0.0125, 0.034, 0.004], [0.015, 0, 0.004, 0.029], [-0.015, 0, 0.004, 0.029]].map(([x, z, w, h], i) => <mesh key={i} geometry={BOX} material={steel} position={[x, -0.1175, -0.02 + z]} scale={[w, 0.005, h]} />)}</group>
</>;
