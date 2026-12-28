// af03 "Jangan Nengok": Fitri (SMA girl) and the stalker. Both ARE standard ODDLY NPCs: AuCast draws them with the same <Character> (head, eyes, nose, mouth, visemes, body)
// and <Dress> as au_rani / au_bimo; this file only holds their looks plus small add-on pieces (skirt, tie, bag, belly, jacket, lids, a few strands of hair) and the yellow raincoat,
// which the narrator can wear too (Aura.tsx, `wear: 'jas'`).
//   looks   af3_fitri  af3_fitri_jas (raincoat)  af3_fitri_jubah (narrator's hooded fur coat, hood 0|1)  af3_penguntit
//   aucast options (all optional): wear 'seragam'|'jas'|'jubah', hood 0|1, open 0..1 (raincoat front), bag 0|1, umb 'open'|'closed'|'none', umbHand 'L'|'R'
// Toon space: Z up, front = -y, L = +x. Pure functions of the frame.
import React, { useMemo } from 'react';
import { useCurrentFrame } from 'remotion';
import * as THREE from 'three';
import { CharPose, EXPRESSIONS, fk, LOOKS, worldOf } from '../three/rig';
import { Prim } from '../three/prims';
import { edgeOf, Mantel } from './Mantel';
import { FORM, FORM_BODY, FORM_HEAD, outlineMat, toon, toonGradient } from '../three/toon';

type M4 = THREE.Matrix4;
type Mats = Record<string, M4>;
const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
const c01 = (x: number) => Math.max(0, Math.min(1, x));
const ss = (x: number) => { const t = c01(x); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const gs = (v: number, s: number) => Math.exp(-((v / s) ** 2));
/** rows [t, ...values], smooth interpolation */
const rows = (K: number[][], t: number) => {
  if (t <= K[0][0]) return K[0]; const e = K[K.length - 1]; if (t >= e[0]) return e;
  let i = 1; while (t > K[i][0]) i++;
  const a = K[i - 1], b = K[i], p = K[Math.max(0, i - 2)], n = K[Math.min(K.length - 1, i + 1)], d = b[0] - a[0], u = (t - a[0]) / d, u2 = u * u, u3 = u2 * u;
  return a.map((v, k) => { const m0 = ((b[k] - p[k]) / (b[0] - p[0])) * d, m1 = ((n[k] - v) / (n[0] - a[0])) * d; return (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * b[k] + (u3 - u2) * m1; });
};
/** superellipse, th 0 = front (-y), +x at 90 deg */
const sup = (th: number, a: number, b: number, n = 2.7) => { const s = Math.sin(th), c = Math.cos(th); return [a * Math.sign(s) * Math.pow(Math.abs(s), 2 / n), -b * Math.sign(c) * Math.pow(Math.abs(c), 2 / n)]; };

// ------------------------------------------------------------------ looks and expressions (rig.ts stays untouched)
const FI = { cleanFace: true, skin: '#F3BC94', hair: '#3d241c', hairStyle: 'round', outfit: 'gown', top: '#F7F7F4', topDark: '#DDE2EA', legs: '#F3BC94', fringe: true, shortHair: true, hairFade: '#3d241c', shoe: '#1b1d24', sole: '#0f1015', iris: '#4e2a1b', brow: '#3a2219', browS: [0.034, 0.006, 0.0048], blush: '#FF8A9C', au2: { collar: 1 } };
Object.assign(LOOKS, {
  af3_fitri: { ...FI, h3: { who: 'fitri', wear: 'seragam', bag: 1 } },
  af3_fitri_jas: { ...FI, h3: { who: 'fitri', wear: 'jas', hood: 1, open: 0, bag: 0 } },
  af3_fitri_jubah: { ...FI, h3: { who: 'fitri', wear: 'jubah', bag: 0 } },
  af3_penguntit: { skin: '#C9986C', hair: '#2a201b', hairStyle: 'underhat', noNape: true, outfit: 'tee', top: '#454a44', topDark: '#454a44', legs: '#5d5648', barefoot: true, iris: '#5a4a22', brow: '#241a16', browS: [0.05, 0.011, 0.0165], blush: '#C96A5A', h3: { who: 'penguntit', umb: 'closed' } },
} as any);
//                    browZ browRot eyes smile frown open round lid skew arc
Object.assign(EXPRESSIONS, {
  af3_manis: [0.006, 0.05, 1.0, 0.74, 0, 0, 0], af3_ketawa: [0.014, 0.04, 0.9, 1.3, 0, 0.62, 0], af3_cemas: [0.012, 0.3, 0.96, 0.55, 1, 0, 0], af3_kaget: [0.028, 0.12, 1.12, 0, 0, 0.5, 1],
  af3_licik: [0.002, -0.1, 0.52, 1.0, 0, 0, 0, 0, 0.95, 0], af3_kesal: [-0.006, -0.34, 0.62, 0.35, 1, 0, 0], af3_ngamuk: [-0.008, -0.5, 1.05, 0.2, 1, 1.15, 0], af3_takut: [0.05, 0.5, 1.4, 0.1, 1, 0.3, 0],
});
const lookC = new Map<string, any>();
/** the look <Character> gets: long back hair only when no coat covers it */
export const h3Look = (look: any, o: any) => { if (look.h3.who !== 'fitri' || (o.wear ?? look.h3.wear) !== 'seragam') return look; const k = JSON.stringify(look); if (!lookC.has(k)) lookC.set(k, { ...look, longHair: true }); return lookC.get(k); };
/** the stalker's eyes are smaller and stay round; his heavy lids (below) do the closing */
/** 0..1 terror: wide eyes turn into small whites with pin pupils */
const terror = (f: CharPose['face']) => (f.frown > 0.5 ? ss((f.eyes - 1.12) / 0.2) : 0);
export const h3Pose = (look: any, p: CharPose): CharPose => (look.h3.who === 'penguntit' ? { ...p, face: { ...p.face, eyes: (0.76 - 0.36 * terror(p.face)) * lerp(p.face.eyes, 1, p.face.eyes < 0.9 ? 0.75 : 0.2), lid: 0, asym: (p.face.asym ?? 0) + 0.35 * (1 - terror(p.face)) } } : p);

// ------------------------------------------------------------------ materials: same toon response + shared form shadow as toon.ts, with a map and an adjustable rim
const mats = new Map<string, THREE.MeshToonMaterial>();
const T3 = (color: string, o: { map?: THREE.Texture; key?: string; side?: THREE.Side; rim?: number; ei?: number; warm?: boolean } = {}) => {
  const k = `${color}|${o.key}|${o.side}|${o.rim}|${o.ei}|${o.warm}`; let m = mats.get(k); if (m) return m;
  m = new THREE.MeshToonMaterial({ color, map: o.map ?? null, gradientMap: toonGradient(), side: o.side ?? THREE.FrontSide, emissive: color, emissiveIntensity: o.ei ?? 0 });
  const rim = (o.rim ?? 0.1).toFixed(3);
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, FORM); sh.fragmentShader = FORM_HEAD + sh.fragmentShader.replace('#include <opaque_fragment>', `${FORM_BODY}float rk3 = 1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0); outgoingLight += smoothstep(0.62, 0.8, rk3) * ${rim} * vec3(0.75, 0.85, 1.0);${o.warm ? ' outgoingLight.r = max(outgoingLight.r, outgoingLight.g * 1.38);' : ''}\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => `h3-${rim}-${!!o.warm}`; mats.set(k, m); return m;
};

// ------------------------------------------------------------------ geometry helpers
type Fn = (u: number, v: number) => number[];
const newGeo = (nu: number, nv: number) => { const g = new THREE.BufferGeometry(), I: number[] = [], U: number[] = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) U.push(i / nu, 1 - j / nv); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; I.push(a, b, a + 1, b, b + 1, a + 1); } g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((nu + 1) * (nv + 1) * 3), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g; };
/** fill a (nu, nv) surface; closed = u wraps (seam normals averaged); flip = winding inwards */
const fill = (g: THREE.BufferGeometry, nu: number, nv: number, fn: Fn, closed = false, flip = false) => {
  const P = g.attributes.position as THREE.BufferAttribute; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = fn(i / nu, j / nv); P.setXYZ(j * (nu + 1) + i, q[0], q[1], q[2]); }
  if (flip && !g.userData.fl) { const I = g.index!.array as any; for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } g.index!.needsUpdate = true; g.userData.fl = true; }
  P.needsUpdate = true; g.computeVertexNormals();
  if (closed) { const N = g.attributes.normal as THREE.BufferAttribute; for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu; const n = new V3(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, n.x, n.y, n.z); N.setXYZ(b, n.x, n.y, n.z); } }
  const N2 = g.attributes.normal as THREE.BufferAttribute; for (const j of [0, nv]) { const a = j * (nu + 1), m = a + (nu >> 1); if (Math.hypot(P.getX(a) - P.getX(m), P.getY(a) - P.getY(m), P.getZ(a) - P.getZ(m)) > 1e-4) continue; const n = new V3(); for (let i = 0; i <= nu; i++) n.add(new V3(N2.getX(a + i) || 0, N2.getY(a + i) || 0, N2.getZ(a + i) || 0)); n.normalize(); for (let i = 0; i <= nu; i++) N2.setXYZ(a + i, n.x, n.y, n.z); } // poles: one shared normal, no pinholes
  g.computeBoundingSphere(); return g;
};
/** closed surface whose u runs th = 0..2pi from the front over +x, v from top to bottom: outward winding */
const shell = (nu: number, nv: number, fn: (th: number, v: number) => number[]) => fill(newGeo(nu, nv), nu, nv, (u, v) => fn(u * TAU, v), true, SHELL_FLIP);
const SHELL_FLIP = false;
const useSurf = (nu: number, nv: number) => useMemo(() => newGeo(nu, nv), [nu, nv]);
const S1 = new THREE.SphereGeometry(1, 28, 20), B1 = new THREE.BoxGeometry(1, 1, 1), C1 = (() => { const g = new THREE.CylinderGeometry(1, 1, 1, 24); g.rotateX(Math.PI / 2); return g; })();
/** soft box with an even radius */
const softs = new Map<string, THREE.BufferGeometry>();
const softBox = (a: number, b: number, h: number, n = 5, r = 0.35) => { const k = [a, b, h, n, r].join(); let g = softs.get(k); if (!g) { g = shell(48, 20, (th, v) => { const t = v * Math.PI, z = Math.cos(t), e = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(z), 1 / r)), r * 0.9), q = sup(th, a * e, b * e, n); return [q[0], q[1], h * Math.sign(z) * Math.pow(Math.abs(z), 0.55)]; }); softs.set(k, g); } return g; };
const N: React.FC<{ m: M4; children?: React.ReactNode }> = ({ m, children }) => <group matrixAutoUpdate={false} matrix={m}>{children}</group>;
type MP = { g: THREE.BufferGeometry; m: THREE.Material; ol?: number | false; p?: number[]; r?: number[]; s?: number[] | number; sh?: boolean; rc?: boolean; mx?: M4 };
/** mesh + ink outline */
const Mo: React.FC<MP> = ({ g, m, ol = 0.009, p, r, s = 1, sh = true, rc = true, mx }) => (
  <group position={p as any} rotation={r as any} scale={s as any} {...(mx ? { matrixAutoUpdate: false, matrix: mx } : {})}>
    <mesh geometry={g} material={m} castShadow={sh} receiveShadow={rc} frustumCulled={false} />{ol && <mesh geometry={g} material={outlineMat(ol)} frustumCulled={false} />}
  </group>
);
/** cylinder between two points */
const rodM = (a: number[], b: number[], r: number, r2 = r) => { const A = new V3(...(a as [number, number, number])), B = new V3(...(b as [number, number, number])), d = B.clone().sub(A), q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 0, 1), d.clone().normalize()); return new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), q, new V3(r, r2, d.length())); };
/** tapered limb along -z with rounded top */
const limbs = new Map<string, THREE.BufferGeometry>();
const limb = (K: number[][]) => { const k = JSON.stringify(K); let g = limbs.get(k); if (!g) { g = shell(28, 24, (th, v) => { const z = lerp(K[0][0], K[K.length - 1][0], v), [, a, b] = rows(K, z); return [Math.sin(th) * a, -Math.cos(th) * b, -z]; }); limbs.set(k, g); } return g; };

// ------------------------------------------------------------------ the shared ODDLY head: ellipsoid 0.21 x 0.2 x 0.227 around z 0.21 (same numbers as Character.tsx)
const HC = 0.21, HX = 0.21, HY = 0.2, HZ = 0.227;
const faceY = (x: number, z: number) => -HY * Math.sqrt(Math.max(0, 1 - (x / HX) ** 2 - ((z - HC) / HZ) ** 2));
/** point on the head, az 0 = front, + = her left; phi from the crown; k = distance factor */
const skull = (az: number, phi: number, k: number): number[] => [HX * k * Math.sin(phi) * Math.sin(az), -HY * k * Math.sin(phi) * Math.cos(az), HC + HZ * k * Math.cos(phi)];
const tubes = new Map<string, THREE.BufferGeometry>();
/** round rope through points, closed ends */
const rope = (P: number[][], r: number) => { const k = JSON.stringify([P, r]); let g = tubes.get(k); if (!g) { const c = new THREE.CatmullRomCurve3(P.map((p) => new V3(p[0], p[1], p[2]))), n = 40, fr = c.computeFrenetFrames(n); g = shell(12, n, (th, v) => { const j = Math.round(v * n), p = c.getPoint(j / n), w = r * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(2 * v - 1), 10))), a = fr.normals[j], b = fr.binormals[j]; return [p.x + (a.x * Math.cos(th) - b.x * Math.sin(th)) * w, p.y + (a.y * Math.cos(th) - b.y * Math.sin(th)) * w, p.z + (a.z * Math.cos(th) - b.z * Math.sin(th)) * w]; }); tubes.set(k, g); } return g; };
const WHT = () => toon('#FFFFFF', { emissive: '#FFFFFF', emissiveIntensity: 1 });


// ------------------------------------------------------------------ skirts and long coats: rings that follow both legs (standing, walking, sitting)
type Ring = { P: THREE.Vector3; lat: THREE.Vector3; fr: THREE.Vector3; sx: number; sf: number; sb: number };
/** centre line of the cloth: hangs from the hips when he stands or walks (legs only push it out), follows the thighs when seated */
const chain = (l: Mats) => {
  const H = worldOf(l, 'hips'), pt = (n: string) => new V3().setFromMatrixPosition(worldOf(l, n)), lat = new V3(1, 0, 0).transformDirection(H), dn = new V3(0, 0, -1), legs = (['L', 'R'] as const).map((s) => [pt(`hip${s}`), pt(`knee${s}`), pt(`ankle${s}`)]), M0 = legs[0][0].clone().add(legs[1][0]).multiplyScalar(0.5);
  const th = legs.reduce((a, [h, k]) => a.add(k.clone().sub(h).normalize()), new V3()).normalize(), free = 0.72 * ss((-th.z - 0.45) / 0.35), up = new V3(0, 0, 1).transformDirection(worldOf(l, 'breath'));
  return (D: number): Ring => { const Q: THREE.Vector3[] = [], T = new V3(); for (const [h, k, a] of legs) { const t = k.clone().sub(h), s = a.clone().sub(k), lt = t.length(); t.normalize(); s.normalize(); Q.push(D < lt ? h.clone().addScaledVector(t, D) : k.clone().addScaledVector(s, D - lt)); T.add(t.lerp(s, ss((D - lt + 0.1) / 0.2))); } T.normalize().lerp(dn, free).normalize(); const d = Q[0].clone().sub(Q[1]), fr = T.clone().cross(lat).normalize(), P = Q[0].clone().add(Q[1]).multiplyScalar(0.5).lerp(M0.clone().addScaledVector(dn, D), free), f = Q.map((q) => q.clone().sub(P).dot(fr)); return { P, lat, fr, sx: Math.max(0, Math.abs(d.dot(lat)) / 2 - 0.1), sf: Math.max(0, ...f) + 0.2 * Math.max(0, up.dot(fr)) * free, sb: Math.max(0, ...f.map((v) => -v)) }; };
};
type Spec = { up: number[][]; n?: number; A: (s: number) => number; B: (s: number) => number; len: (th: number) => number; max: number; fold?: (th: number, s: number) => number; drag?: boolean };
/** surface point of a garment: t 0..1 = chest frame (rows of `up`, top to waist), 1..2 = below the hips */
const cloth = (l: Mats, S: Spec) => {
  const B = worldOf(l, 'breath'), ch = chain(l), z0 = S.up[S.up.length - 1][0], z1 = S.up[0][0], RN = 40, R = Array.from({ length: RN + 1 }, (_, i) => ch((i / RN) * S.max)), p = new V3(), q = new V3(), e = S.up[0];
  return (th: number, t: number, off = 0): number[] => {
    if (t <= 1) { const z = lerp(z0, z1, t), [, a, b] = rows(S.up, z), x = sup(th, a + off, b + off, S.n ?? 3); p.set(x[0], x[1], z).applyMatrix4(B); return [p.x, p.y, p.z]; }
    const D = (t - 1) * S.len(th), s = D / S.max, i = Math.min(RN - 1, Math.floor(s * RN)), u = s * RN - i, r0 = R[i], r1 = R[i + 1], fo = 1 + (S.fold?.(th, s) ?? 0), x = sup(th, S.A(s) * fo + lerp(r0.sx, r1.sx, u) + off, S.B(s) * fo + (Math.cos(th) > 0 ? lerp(r0.sf, r1.sf, u) : lerp(r0.sb, r1.sb, u)) + off, lerp(S.n ?? 3, 2.3, ss(s * 2)));
    p.copy(r0.P).lerp(r1.P, u).addScaledVector(r0.lat, x[0]).addScaledVector(q.copy(r0.fr).lerp(r1.fr, u).normalize(), -x[1]);
    const w = ss(D / 0.27); if (w < 1) { const y = sup(th, lerp(e[1], S.A(s), w) + off, lerp(e[2], S.B(s), w) + (Math.cos(th) > 0 ? lerp(r0.sf, r1.sf, u) : lerp(r0.sb, r1.sb, u) * 0.6) * ss(D / 0.07) + off, S.n ?? 3); q.set(y[0], y[1], z1 - D * 0.9 * (1 - w * 0.2)).applyMatrix4(B); p.lerp(q, 1 - w); }
    if (S.drag) { const fl = 0.014 + 0.012 * (0.5 + 0.5 * Math.sin(th * 9)); if (p.z < fl + 0.02) { const ex = fl + 0.02 - p.z; const c = r1.P, dx = p.x - c.x, dy = p.y - c.y, d = Math.hypot(dx, dy) || 1; p.x += (dx / d) * ex * 0.8; p.y += (dy / d) * ex * 0.8; p.z = fl + 0.02 * Math.exp(-ex / 0.02); } }
    return [p.x, p.y, p.z];
  };
};
type Cl = ReturnType<typeof cloth>;
/** whole garment (o = half opening angle per t), and strips lying on it */
const Garb: React.FC<{ E: Cl; o?: (t: number) => number; t0?: number; t1?: number; m: THREE.Material; mi?: THREE.Material; nu?: number; nv?: number; ol?: number | false; off?: number; a?: (t: number) => [number, number] }> = ({ E, o, t0 = 0, t1 = 2, m, mi, nu = 96, nv = 64, ol = 0.009, off = 0, a }) => {
  const g = useSurf(nu, nv), shut = !o && !a; fill(g, nu, nv, (u, v) => { const t = lerp(t0, t1, v), [p, q] = a ? a(t) : [o ? o(t) : 0, TAU - (o ? o(t) : 0)]; return E(lerp(p, q, u), t, off); }, shut);
  return <><Mo g={g} m={m} ol={ol} />{mi && <mesh geometry={g} material={mi} frustumCulled={false} />}</>;
};
/** sleeve as one bent tube: shoulder, elbow, wrist. R = radii, end = distance below the elbow */
const Sleeve: React.FC<{ l: Mats; s: 'L' | 'R'; R: number[]; end: number; m: THREE.Material; ol?: number; from?: number; cuff?: THREE.Material; stop?: number }> = ({ l, s, R, end, m, ol = 0.009, from = 0.14, cuff, stop = 1 }) => {
  const q = s === 'L' ? 1 : -1, ch = worldOf(l, 'chest'), el = worldOf(l, `el${s}`), sh = worldOf(l, `sh${s}`), at3 = (x: M4, a: number, b: number, c: number) => new V3(a, b, c).applyMatrix4(x), S0 = at3(sh, 0, 0, 0), E0 = at3(el, 0, 0, 0), W = at3(el, 0, 0, -end), c = new THREE.CatmullRomCurve3([at3(ch, q * from, 0.0, -0.035), S0.clone().lerp(at3(ch, q * from, 0, -0.03), 0.35), S0.clone().lerp(E0, 0.12), S0.clone().lerp(E0, 0.55), S0.clone().lerp(E0, 0.88), E0.clone().lerp(W, 0.2), E0.clone().lerp(W, 0.6), W], false, 'centripetal');
  const g = useSurf(30, 60), g2 = useSurf(30, 8), F: { p: THREE.Vector3; n: THREE.Vector3; b: THREE.Vector3; r: number }[] = []; let n = new V3(0, 0, 1).transformDirection(ch); const T0 = new V3();
  for (let j = 0; j <= 60; j++) { const t = (j / 60) * stop, T = c.getTangent(t); if (j) n.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(T0, T)); T0.copy(T); n = n.clone().addScaledVector(T, -n.dot(T)).normalize(); const k = t * 7, i = Math.min(6, Math.floor(k)), r = lerp(R[i], R[i + 1], ss(k - i)); F.push({ p: c.getPoint(t), n, b: T.clone().cross(n), r: r * (1 + 0.035 * Math.sin(t * 60) * gs(t - 0.62, 0.1)) }); }
  const pt = (j: number, a: number, k: number) => { const f = F[j], x = Math.cos(a) * f.r * k, y = Math.sin(a) * f.r * k; return [f.p.x + f.n.x * x + f.b.x * y, f.p.y + f.n.y * x + f.b.y * y, f.p.z + f.n.z * x + f.b.z * y]; };
  fill(g, 30, 60, (u, v) => pt(Math.round(v * 60), -u * TAU, 1), true); if (cuff) fill(g2, 30, 8, (u, v) => pt(52 + Math.round(v * 8), -u * TAU, 1.09), true);
  return <><Mo g={g} m={m} ol={ol} />{cuff && <Mo g={g2} m={cuff} ol={ol * 0.7} />}</>;
};

// ------------------------------------------------------------------ yellow raincoat (Fitri and the narrator)
const YEL = '#FFC21A', YEL2 = '#E39A0A';
export type RainOpt = { who?: 'nar' | 'fitri'; hood?: number; open?: number; len?: number; hide?: number; seal?: number };
/** matte wet rubber: toon response, thin highlights on the fold ridges, never greenish in the form shadow. vc = vertex colours (darker fold valleys) */
const rub = new Map<string, THREE.MeshToonMaterial>();
const RUB = (color: string, side: THREE.Side = THREE.FrontSide, vc = false, gl = 0.055) => {
  const k = `${color}|${side}|${vc}|${gl}`; let m = rub.get(k); if (m) return m; m = new THREE.MeshToonMaterial({ color, side, vertexColors: vc, gradientMap: toonGradient() });
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, FORM); sh.fragmentShader = FORM_HEAD + sh.fragmentShader.replace('#include <opaque_fragment>', `${FORM_BODY}{ vec3 Nj = normalize(normal), Vj = normalize(vViewPosition); float rj = 1.0 - clamp(dot(Nj, Vj), 0.0, 1.0), hj = max(0.0, dot(Nj, normalize(Vj + normalize(vec3(-0.55, 0.75, 0.4))))); outgoingLight += (smoothstep(0.7, 0.86, rj) * 0.09 * vec3(0.8, 0.88, 1.0) + smoothstep(0.988, 0.996, hj) * ${gl.toFixed(3)} * clamp(outgoingLight.r * 1.6, 0.0, 1.0) * vec3(1.0, 0.96, 0.82)); outgoingLight.r = max(outgoingLight.r, outgoingLight.g * 1.38); }\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => `jas-${vc}-${gl}`; rub.set(k, m); return m;
};
/** one garment, two sizes. up = body rows [z, half width, half depth]; fa / fb = flare to the hem; R = sleeve radii, end = sleeve end below the elbow, drop = how far the sleeve head hangs under the shoulder joint
 *  hood rings, crown to shoulders: [half width, y front, y back, z front, z back], brim = ring 4, chin = ring 8; om = half opening angle; roll / bag = hood lying down */
type JCut = { up: number[][]; n: number; fa: number; fb: number; len: number; R: number[]; end: number; drop: number; hood: number[][]; om: number; roll: number[][]; bag: number[][]; nk: number[]; pk: number[] };
const JCUT: Record<'nar' | 'fitri', JCut> = {
  nar: { up: [[0, 0.226, 0.17], [0.2, 0.226, 0.166], [0.34, 0.234, 0.159], [0.42, 0.232, 0.151], [0.47, 0.208, 0.139], [0.51, 0.162, 0.125], [0.54, 0.118, 0.108], [0.558, 0.088, 0.094]], n: 2.8, fa: 0.1, fb: 0.085, len: 0.47, R: [0.045, 0.06, 0.07, 0.079, 0.078, 0.077, 0.075, 0.077], end: 0.222, drop: 0.045,
    hood: [[0.004, 0.158, 0.17, 0.9, 0.89], [0.046, 0.05, 0.205, 0.932, 0.878], [0.09, -0.08, 0.218, 0.918, 0.848], [0.127, -0.182, 0.228, 0.872, 0.805], [0.148, -0.232, 0.23, 0.822, 0.762], [0.156, -0.222, 0.224, 0.745, 0.71], [0.15, -0.202, 0.206, 0.665, 0.655], [0.141, -0.186, 0.182, 0.605, 0.606], [0.142, -0.174, 0.172, 0.562, 0.572], [0.166, -0.164, 0.163, 0.518, 0.534], [0.203, -0.152, 0.15, 0.47, 0.486], [0.196, -0.13, 0.122, 0.435, 0.455]], om: 0.76,
    roll: [[0.028, -0.142, 0.5, 0.017], [0.085, -0.12, 0.533, 0.025], [0.13, -0.05, 0.558, 0.034], [0.142, 0.04, 0.57, 0.042], [0.1, 0.12, 0.577, 0.05], [0, 0.152, 0.579, 0.053]], bag: [[0, 0.6, 0.05, 0.15, 0.02], [0.12, 0.588, 0.135, 0.165, 0.055], [0.35, 0.52, 0.168, 0.186, 0.064], [0.6, 0.44, 0.162, 0.19, 0.057], [0.85, 0.365, 0.112, 0.182, 0.042], [1, 0.335, 0.003, 0.172, 0.004]], nk: [0.07, 0.068, 0.55], pk: [0.072, 0.182] },
  fitri: { up: [[0, 0.302, 0.224], [0.2, 0.302, 0.22], [0.34, 0.304, 0.212], [0.44, 0.297, 0.201], [0.5, 0.274, 0.184], [0.54, 0.236, 0.167], [0.565, 0.17, 0.142], [0.582, 0.118, 0.116]], n: 3.4, fa: 0.12, fb: 0.105, len: 0.56, R: [0.058, 0.09, 0.1, 0.108, 0.108, 0.106, 0.104, 0.108], end: 0.305, drop: 0.02,
    hood: [[0.006, 0.245, 0.262, 1.128, 1.114], [0.085, 0.085, 0.318, 1.17, 1.085], [0.17, -0.09, 0.342, 1.152, 1.035], [0.25, -0.25, 0.354, 1.09, 0.975], [0.299, -0.335, 0.354, 1.0, 0.905], [0.318, -0.332, 0.344, 0.885, 0.84], [0.308, -0.308, 0.318, 0.75, 0.745], [0.28, -0.272, 0.276, 0.635, 0.648], [0.266, -0.245, 0.25, 0.57, 0.588], [0.264, -0.22, 0.226, 0.52, 0.548], [0.281, -0.2, 0.202, 0.475, 0.502], [0.262, -0.172, 0.17, 0.44, 0.465]], om: 0.82,
    roll: [[0.038, -0.176, 0.52, 0.022], [0.12, -0.152, 0.553, 0.032], [0.19, -0.06, 0.576, 0.042], [0.205, 0.06, 0.586, 0.052], [0.14, 0.168, 0.592, 0.061], [0, 0.205, 0.594, 0.065]], bag: [[0, 0.615, 0.07, 0.205, 0.025], [0.12, 0.602, 0.18, 0.222, 0.068], [0.35, 0.525, 0.222, 0.242, 0.078], [0.6, 0.435, 0.212, 0.244, 0.07], [0.85, 0.35, 0.145, 0.232, 0.052], [1, 0.315, 0.004, 0.22, 0.005]], nk: [0.1, 0.095, 0.56], pk: [0.09, 0.225] },
};
/** cloth in rest space (breath frame, neutral pose): h = how much a vertex follows the head */
type JSoft = { rest: Float32Array; h: Float32Array; col?: Float32Array; nu: number; nv: number; closed: boolean };
const jsoft = (nu: number, nv: number, fn: Fn, h: (z: number) => number, closed = false, shade?: (u: number, v: number) => number): JSoft => { const n = (nu + 1) * (nv + 1), rest = new Float32Array(n * 3), H = new Float32Array(n), col = shade ? new Float32Array(n * 3) : undefined; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const k = j * (nu + 1) + i, p = fn(i / nu, j / nv); rest.set(p, k * 3); H[k] = h(p[2]); if (col) col.fill(shade!(i / nu, j / nv), k * 3, k * 3 + 3); } return { rest, h: H, col, nu, nv, closed }; };
const JS: React.FC<{ s: JSoft; l: Mats; m: THREE.Material; mi?: THREE.Material; ol?: number | false }> = ({ s, l, m, mi, ol = 0.008 }) => {
  const g = useMemo(() => { const q = newGeo(s.nu, s.nv); if (s.col) q.setAttribute('color', new THREE.BufferAttribute(s.col, 3)); return q; }, [s]), BR = worldOf(l, 'breath'), H = worldOf(l, 'head').clone().multiply(REST.clone().invert()), a = new V3(), b = new V3();
  fill(g, s.nu, s.nv, (u, v) => { const i = Math.round(v * s.nv) * (s.nu + 1) + Math.round(u * s.nu), w = s.h[i]; a.set(s.rest[i * 3], s.rest[i * 3 + 1], s.rest[i * 3 + 2]); b.copy(a); a.applyMatrix4(BR); if (w > 0) a.lerp(b.applyMatrix4(H), w); return [a.x, a.y, a.z]; }, s.closed);
  return <><Mo g={g} m={m} ol={ol} />{mi && <mesh geometry={g} material={mi} frustumCulled={false} />}</>;
};
/** tube with a radius per point, as cloth */
const jtube = (P: number[][], n: number, loop: boolean, h: (z: number) => number, k = 10): JSoft => { const c = new THREE.CatmullRomCurve3(P.map((p) => new V3(p[0], p[1], p[2])), loop, 'centripetal'), fr = c.computeFrenetFrames(n, loop), N = P.length - (loop ? 0 : 1); return jsoft(k, n, (u, v) => { const j = Math.round(v * n), p = c.getPointAt(j / n), t = c.getUtoTmapping(j / n, 0) * N, i = Math.min(N - 1, Math.floor(t)), r = lerp(P[i][3], P[(i + 1) % P.length][3], ss(t - i)) * (loop ? 1 : Math.sqrt(Math.max(0.0001, 1 - Math.pow(Math.abs(2 * v - 1), 14)))), a = u * TAU, x = fr.normals[j], y = fr.binormals[j], C = Math.cos(a) * r, S = -Math.sin(a) * r; return [p.x + x.x * C + y.x * S, p.y + x.y * C + y.y * S, p.z + x.z * C + y.z * S]; }, h, true); };
type JHood = { up: JSoft; rim: JSoft; seam: JSoft; roll: JSoft; bag: JSoft; bagSeam: JSoft; well: JSoft };
const jhoods = new Map<string, JHood>();
const jhoodOf = (who: 'nar' | 'fitri', hide: number): JHood => {
  const id = `${who}${hide.toFixed(2)}`; let R = jhoods.get(id); if (R) return R; const Q = JCUT[who], sc = who === 'nar' ? 1 : 1.45, K = Q.hood.map((r, i) => { const w = Math.exp(-(((i - 4) / 0.9) ** 2)) * hide; return [i, r[0], r[1] - 0.014 * sc * w, r[2], r[3] - 0.02 * sc * w, r[4]]; }), h = (z: number) => ss((z - 0.545) / 0.12), body = () => 0;
  const op = (t: number) => { const s = (t - 4) / 4; return s <= 0 || s >= 1 ? 0 : Q.om * (s < 0.42 ? Math.pow(1 - (1 - s / 0.42) ** 2, 0.5) : Math.pow(Math.cos(((s - 0.42) / 0.58) * Math.PI * 0.5), 0.72)); };
  const cr = (th: number, t: number) => { const bk = ss(0.5 - 0.75 * Math.cos(th)), sd = Math.abs(Math.sin(th)); // creases: nape rolls, soft drapes from the crown
    return bk * 0.034 * Math.sin((t - 6) * 5.2 + 1.5 * Math.cos(th * 2)) * gs(t - 7, 1.0) + 0.03 * Math.sin(th * 4 + t * 2.4 + (Math.sin(th) > 0 ? 0 : 1.1)) * sd * ss((t - 0.8) / 1.2) * (1 - ss((t - 7.6) / 1)) - 0.014 * gs(Math.abs(th - Math.PI), 0.1) * ss((t - 0.5) / 1) * (1 - ss((t - 6) / 2)); };
  const pt = (th: number, t: number, off = 0): number[] => { const [, a, yf, yb, zf, zb] = rows(K, t), c = Math.cos(th), s = Math.sin(th), cy = (yf + yb) / 2, k = 1 + cr(th, t), y = (c > 0 ? (yf - cy) : (yb - cy)) * Math.pow(Math.abs(c), 0.92); return [Math.sign(s) * Math.pow(Math.abs(s), 0.92) * a * k + off * s, cy + y * k - off * c, lerp(zb, zf, 0.5 + 0.5 * c)]; };
  const T: number[] = [...Array.from({ length: 18 }, (_, i) => (i / 18) * 4), ...Array.from({ length: 48 }, (_, i) => 4 + 2 * (1 - Math.cos((Math.PI * i) / 48))), ...Array.from({ length: 19 }, (_, i) => 8 + i / 6)], nv = T.length - 1, thOf = (u: number, t: number) => lerp(op(t), TAU - op(t), u);
  const up = jsoft(112, nv, (u, v) => { const t = T[Math.round(v * nv)]; return pt(thOf(u, t), t); }, h, false, (u, v) => { const t = T[Math.round(v * nv)]; return 1 - 0.42 * c01(-cr(thOf(u, t), t) / 0.03); });
  const s = Array.from({ length: 27 }, (_, i) => 4 + 2 * (1 - Math.cos((Math.PI * i) / 26))), rr = 0.0048 * sc, rim = jtube([...s.map((t) => [...pt(op(t), t), rr]), ...s.slice(1, -1).reverse().map((t) => [...pt(-op(t), t), rr])], 220, true, h, 8);
  const sr = 0.0028 * sc, seam = jtube([...[3.95, 3.2, 2.4, 1.6, 0.8].map((t) => [...pt(0, t), sr]), ...[0.15, 0.8, 1.6, 2.4, 3.2, 4, 5, 6, 6.6, 7.2, 7.8, 8.5, 9].map((t) => [...pt(Math.PI, t), sr])], 120, false, h, 6);
  const half = Q.roll, roll = jtube([...half, ...half.slice(0, -1).reverse().map((r) => [-r[0], r[1], r[2], r[3]])], 96, false, body, 18);
  for (let j = 0; j <= roll.nv; j++) for (let i = 0; i <= roll.nu; i++) { const k = (j * (roll.nu + 1) + i) * 3; const v = j / roll.nv, w = 0.0045 * sc * Math.sin(v * 46 + (i / roll.nu) * TAU) * Math.sin(Math.PI * v); roll.rest[k + 2] += w; roll.rest[k + 1] += w * 0.6; } // soft rumples
  const bp = (th: number, v: number, off = 0) => { const [, z, a, yc, d] = rows(Q.bag, v), c = Math.cos(th), sn = Math.sin(th), f = 0.007 * sc * Math.sin(v * 21 - Math.abs(sn) * 3.4) * Math.sin(Math.PI * v); return [sn * a, yc - c * (d + off) + (c < 0 ? f : 0), z - 0.02 * sc * sn * sn * (v - 0.5)]; };
  const bag = jsoft(72, 44, (u, v) => bp(u * TAU, v), body, true, (u, v) => 1 - 0.28 * c01(-Math.sin(v * 21 - Math.abs(Math.sin(u * TAU)) * 3.4)) * c01(-Math.cos(u * TAU) * 2) * Math.sin(Math.PI * v)), bagSeam = jtube([0.14, 0.3, 0.45, 0.6, 0.75, 0.9, 0.97].map((v) => [...bp(Math.PI, v), sr]), 50, false, body, 6);
  const rc = new THREE.CatmullRomCurve3([...half, ...half.slice(0, -1).reverse().map((r) => [-r[0], r[1], r[2]])].map((r) => new V3(r[0], r[1], r[2])), false, 'centripetal'), well = jsoft(64, 6, (u, v) => { const p = rc.getPointAt(u), a = lerp(0.12, TAU - 0.12, u); return [lerp(p.x, Math.sin(a) * Q.nk[0], v), lerp(p.y, 0.008 - Math.cos(a) * Q.nk[1], v), lerp(p.z + 0.006, Q.nk[2] - 0.01, v)]; }, body);
  R = { up, rim, seam, roll, bag, bagSeam, well }; jhoods.set(id, R); return R;
};
/** loose straight sleeve from a dropped shoulder: elbow and wrist creases, turned cuff, dark inside */
const JSleeve: React.FC<{ l: Mats; s: 'L' | 'R'; Q: JCut; y: THREE.Material; inn: THREE.Material; seal?: boolean }> = ({ l, s, Q, y, inn, seal }) => {
  const q = s === 'L' ? 1 : -1, ch = worldOf(l, 'chest'), el = worldOf(l, `el${s}`), dn = new V3(0, 0, -Q.drop).transformDirection(ch).multiplyScalar(Q.drop), S0 = new V3().setFromMatrixPosition(worldOf(l, `sh${s}`)), E0 = new V3().setFromMatrixPosition(el), hd = new V3().setFromMatrixPosition(worldOf(l, `hand${s}`)), lift = ss((hd.z - E0.z) / 0.16), W = new V3(0, 0, -lerp(Q.end, Math.min(Q.end, 0.235), lift)).applyMatrix4(el), S1_ = S0.clone().add(dn), mid = (a: THREE.Vector3, b: THREE.Vector3, t: number) => a.clone().lerp(b, t);
  const c = new THREE.CatmullRomCurve3([new V3(q * 0.09, 0, -0.06 - Q.drop * 0.6).applyMatrix4(ch), new V3(q * 0.165, 0, -0.055 - Q.drop * 0.9).applyMatrix4(ch), mid(S1_, E0, 0.08), mid(S1_, E0, 0.5), mid(S1_, E0, 0.86), mid(E0, W, 0.2), mid(E0, W, 0.6), W], false, 'centripetal');
  const nv = 72, nu = 36, g = useMemo(() => newGeo(nu, nv), []), g2 = useSurf(nu, 6), g3 = useSurf(nu, 8), F: [THREE.Vector3, THREE.Vector3, THREE.Vector3, number, number][] = []; let n = new V3(0, 0, 1).transformDirection(ch); const T0 = new V3(); if (!g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array((nu + 1) * (nv + 1) * 3), 3));
  for (let j = 0; j <= nv; j++) { const t = j / nv, T = c.getTangent(t); if (j) n.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(T0, T)); T0.copy(T); n = n.clone().addScaledVector(T, -n.dot(T)).normalize(); const k = t * 7, i = Math.min(6, Math.floor(k)); F.push([c.getPoint(t), n, T.clone().cross(n), lerp(Q.R[i], Q.R[i + 1], ss(k - i)), t]); }
  const cr = (t: number, a: number) => 0.045 * Math.sin(t * 58 + 1.3 * Math.sin(a) + 0.6) * gs(t - 0.63, 0.085) + 0.03 * Math.sin(t * 66 + 1.6 * Math.cos(a + 0.8)) * gs(t - 0.87, 0.06) + 0.05 * Math.sin(2 * a + t * 9) * gs(t - 0.42, 0.14), pt = (j: number, a: number, k: number): number[] => { const [p, x, b, r, t] = F[j], w = r * k * (1 + (k > 1 ? 0 : cr(t, a))), C = Math.cos(a) * w, S = Math.sin(a) * w; return [p.x + x.x * C + b.x * S, p.y + x.y * C + b.y * S, p.z + x.z * C + b.z * S]; };
  fill(g, nu, nv, (u, v) => pt(Math.round(v * nv), -u * TAU, 1), true); const C = g.attributes.color as THREE.BufferAttribute; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const w = 1 - 0.3 * c01(-cr(j / nv, (-i / nu) * TAU) / 0.05); C.setXYZ(j * (nu + 1) + i, w, w, w); } C.needsUpdate = true;
  fill(g2, nu, 6, (u, v) => pt(nv - 6 + Math.round(v * 6), -u * TAU, 1.055), true);
  if (seal) fill(g3, nu, 8, (u, v) => pt(nv - Math.round(v * 3), -u * TAU, lerp(1.045, 0.3, v)), true);
  return <><Mo g={g} m={y} ol={0.008} /><mesh geometry={g} material={inn} frustumCulled={false} /><Mo g={g2} m={RUB(YEL)} ol={0.006} /><mesh geometry={g2} material={inn} frustumCulled={false} />{seal && <mesh geometry={g3} material={RUB('#C98A0C', THREE.DoubleSide, false, 0)} frustumCulled={false} />}</>;
};
const JU = 176, JV = 92;
export const Raincoat: React.FC<{ l: Mats; q: RainOpt }> = ({ l, q }) => {
  const who = q.who ?? 'nar', Q = JCUT[who], len = q.len ?? Q.len, op = c01(q.open ?? 0), y = RUB(YEL, THREE.FrontSide, true), y1 = RUB(YEL), ln = RUB('#8f5c06', THREE.FrontSide, false, 0), y2 = RUB(YEL2, THREE.FrontSide, false, 0.05), inn = RUB('#4e330c', THREE.BackSide, false, 0), sn = T3('#FFF6DC');
  const S: Spec = { n: Q.n, up: Q.up, A: (s) => Q.up[0][1] + Q.fa * s, B: (s) => Q.up[0][2] + Q.fb * s, len: (th) => len * (1 + 0.022 * Math.sin(2 * th + 1) + 0.013 * Math.sin(5 * th + 0.4)), max: len * 1.04 }, E = cloth(l, S), o = (t: number) => (op > 0.02 ? op * lerp(0.28, 0.62, ss(t / 1.2)) : 0);
  const g = useMemo(() => { const x = newGeo(JU, JV); x.setAttribute('color', new THREE.BufferAttribute(new Float32Array((JU + 1) * (JV + 1) * 3), 3)); return x; }, []), W1 = JU + 1, X = new Float32Array(W1 * (JV + 1) * 3), C = g.attributes.color as THREE.BufferAttribute;
  const H = worldOf(l, 'hips'), F = new V3(0, -1, 0).transformDirection(H).setZ(0).normalize(), Lt = new V3(1, 0, 0).transformDirection(H).setZ(0).normalize(), P3 = (n: string) => new V3().setFromMatrixPosition(worldOf(l, n)), tz = (P3('kneeL').sub(P3('hipL')).normalize().z + P3('kneeR').sub(P3('hipR')).normalize().z) / 2, free = ss((-tz - 0.4) / 0.35), j0 = Math.round(0.17 * JV);
  for (let i = 0; i <= JU; i++) {
    const thA = (j: number) => { const a = o((j / JV) * 2); return lerp(a, TAU - a, i / JU); }, th0 = thA(JV), ox = Lt.x * Math.sin(th0) + F.x * Math.cos(th0), oy = Lt.y * Math.sin(th0) + F.y * Math.cos(th0);
    for (let j = 0; j <= JV; j++) X.set(E(thA(j), (j / JV) * 2), (j * W1 + i) * 3);
    // the cloth hangs like a taut string from chest / shoulder blades over the hips to the hem: no fold can sink into the waist
    if (free > 0) {
      const n = JV - j0, pts: [number, number][] = [], q0 = (j0 * W1 + i) * 3, qe = (JV * W1 + i) * 3; for (let j = j0; j <= JV; j++) { const k = (j * W1 + i) * 3; if (X[k + 2] <= X[q0 + 2] + 1e-6) pts.push([-X[k + 2], X[k] * ox + X[k + 1] * oy]); }
      pts.sort((a, c) => a[0] - c[0]); const st: [number, number][] = []; for (const p of pts) { while (st.length > 1) { const a = st[st.length - 2], m = st[st.length - 1]; if ((m[1] - a[1]) * (p[0] - a[0]) <= (p[1] - a[1]) * (m[0] - a[0])) st.pop(); else break; } st.push(p); }
      const zT = X[q0 + 2], zE = X[qe + 2]; let s = 0; for (let a = 0; a <= n; a++) { const k = ((a + j0) * W1 + i) * 3, z = lerp(zT, zE, a / n); while (s < st.length - 2 && st[s + 1][0] < -z) s++; const p = st[s], m = st[Math.min(st.length - 1, s + 1)], w = m[0] - p[0] > 1e-6 ? c01((-z - p[0]) / (m[0] - p[0])) : 0, d = (lerp(p[1], m[1], w) - (X[k] * ox + X[k + 1] * oy)) * free; X[k] += ox * d; X[k + 1] += oy * d; X[k + 2] = lerp(X[k + 2], z, free); }
    }
    for (let it = 0; it < 5; it++) for (const c of [0, 1, 2]) { let pv = X[((j0 - 1) * W1 + i) * 3 + c]; for (let j = j0; j < JV - 1; j++) { const k = (j * W1 + i) * 3 + c, cur = X[k], w = 0.25 * ss((j / JV - 0.2) / 0.15) * (1 - ss((j / JV - 0.8) / 0.18)); X[k] = cur + w * (pv + X[k + W1 * 3] - 2 * cur); pv = cur; } }
    // long vertical folds growing to the hem, a few soft creases at the waist and under the arms
    for (let j = 0; j <= JV; j++) { const t = (j / JV) * 2, th = thA(j), k = (j * W1 + i) * 3, fr = Math.min(th, TAU - th), wv = th + 0.2 * Math.sin(2 * th + 0.7) + 0.1 * Math.sin(3 * th), fo = Math.sqrt(Math.cos(2.5 * wv + 0.5) ** 2 + 0.025) * 1.65 - 1, kF = ss((fr - 0.1) / 0.3), am = (0.013 * ss((t - 0.35) / 0.6) + 0.036 * ss((t - 0.75) / 1.25)) * kF * lerp(0.6, 1, free), cz = 0.003 * Math.sin(t * 30 + 2.6 * Math.sin(th) + (Math.sin(th) > 0 ? 0 : 1.4)) * gs(t - 0.62, 0.3) * kF, d = fo * am + cz; X[k] += (Lt.x * Math.sin(th) + F.x * Math.cos(th)) * d; X[k + 1] += (Lt.y * Math.sin(th) + F.y * Math.cos(th)) * d; const sh = 1 - 0.46 * c01(-fo * 1.25) * Math.min(1, am / 0.02) - 0.16 * c01(-cz / 0.003); C.setXYZ(j * W1 + i, sh, sh, sh); }
  }
  C.needsUpdate = true; fill(g, JU, JV, (u, v) => { const k = (Math.round(v * JV) * W1 + Math.round(u * JU)) * 3; return [X[k], X[k + 1], X[k + 2]]; }, op <= 0.02);
  const N0 = g.attributes.normal.array as Float32Array, PA = g.attributes.position.array as Float32Array;
  /** point on the finished cloth, s metres round from the front edge (+ = left), off metres above it */
  const near = (s: number, t: number, off: number): number[] => { const J = Math.min(JV - 0.001, (t / 2) * JV), j = Math.floor(J), r = [0, 0, 0, 0, 0, 0]; for (const [jj, w] of [[j, 1 - (J - j)], [j + 1, J - j]]) { let i = s >= 0 ? 0 : JU, a = 0; const st = s >= 0 ? 1 : -1, S_ = Math.abs(s); for (;;) { const k = (jj * W1 + i) * 3, m = k + st * 3, e = Math.hypot(PA[m] - PA[k], PA[m + 1] - PA[k + 1], PA[m + 2] - PA[k + 2]); if (a + e >= S_ || i === (st > 0 ? JU - 1 : 1)) { const u = e > 1e-6 ? Math.min(1, (S_ - a) / e) : 0; for (let c = 0; c < 3; c++) { r[c] += w * lerp(PA[k + c], PA[m + c], u); r[c + 3] += w * lerp(N0[k + c], N0[m + c], u); } break; } a += e; i += st; } } const nl = Math.hypot(r[3], r[4], r[5]) || 1; return [r[0] + (r[3] / nl) * off, r[1] + (r[4] / nl) * off, r[2] + (r[5] / nl) * off, r[3] / nl, r[4] / nl, r[5] / nl]; };
  const pw = who === 'nar' ? 0.02 : 0.024, pc = op > 0.02 ? pw : 0, bt = who === 'nar' ? 0.0115 : 0.0135, HD = jhoodOf(who, c01(q.hide ?? 0)), dt = 0.0045 / len;
  return <>
    <Mo g={g} m={y} ol={0.009} /><mesh geometry={g} material={inn} frustumCulled={false} />
    <JPatch f={near} s0={pc - pw - 0.0028} s1={pc + pw + 0.0028} t0={0.12} t1={1.985} off={0.0022} m={ln} nv={70} /><JPatch f={near} s0={pc - pw} s1={pc + pw} t0={0.12} t1={1.985} off={0.0055} m={y1} nv={70} />
    {[0.26, 0.48, 0.7, 0.92, 1.17, 1.44].map((t) => { const p = near(pc, t, 0.007); return <Mo key={t} g={S1} m={sn} ol={0.0028} sh={false} mx={new THREE.Matrix4().compose(new V3(p[0], p[1], p[2]), new THREE.Quaternion().setFromUnitVectors(new V3(0, 0, 1), new V3(p[3], p[4], p[5])), new V3(bt, bt, bt * 0.42))} />; })}
    {[1, -1].map((sd) => { const [a, b] = Q.pk, R_ = (e: number) => (sd > 0 ? [a - e, b + e] : [-b - e, -a + e]), z0 = 1.05, z1 = z0 + 0.135 / len, zf = z0 + 0.045 / len; return <React.Fragment key={sd}>
      <JPatch f={near} s0={R_(0.0028)[0]} s1={R_(0.0028)[1]} t0={z0} t1={z1 + dt * 0.7} off={0.0022} m={ln} /><JPatch f={near} s0={R_(0)[0]} s1={R_(0)[1]} t0={z0} t1={z1} off={0.006} m={y1} />
      <JPatch f={near} s0={R_(0.0075)[0]} s1={R_(0.0075)[1]} t0={z0 - dt * 2.2} t1={zf + dt * 0.9} off={0.0075} m={ln} /><JPatch f={near} s0={R_(0.005)[0]} s1={R_(0.005)[1]} t0={z0 - dt * 1.6} t1={zf} off={0.0115} m={y1} /></React.Fragment>; })}
    <JPatch f={(u, t, off) => { const k = (Math.floor(Math.min(JV - 1, (t / 2) * JV)) * W1 + Math.round(u * JU)) * 3, m = k + W1 * 3, w = (t / 2) * JV - Math.floor(Math.min(JV - 1, (t / 2) * JV)); return [0, 1, 2].map((c) => lerp(PA[k + c], PA[m + c], w) + N0[k + c] * off); }} s0={0} s1={1} t0={2 - 0.05 / len} t1={2 - 0.045 / len} off={0.0018} m={y2} nu={JU} nv={2} />
    {(['L', 'R'] as const).map((s) => <JSleeve key={s} l={l} s={s} Q={Q} y={y} inn={inn} seal={!!q.seal} />)}
    {(q.hood ?? 0) > 0.5 ? <group key="up"><JS s={HD.up} l={l} m={y} mi={inn} ol={0.009} /><JS s={HD.rim} l={l} m={y1} ol={0.003} /><JS s={HD.seam} l={l} m={y2} ol={false} /></group>
      : <group key="dn"><JS s={HD.well} l={l} m={RUB('#4e330c', THREE.DoubleSide, false, 0)} ol={false} /><JS s={HD.bag} l={l} m={y} ol={0.008} /><JS s={HD.bagSeam} l={l} m={y2} ol={false} /><JS s={HD.roll} l={l} m={y1} ol={0.008} /></group>}
  </>;
};
/** piece of cloth sewn onto the coat: follows its surface exactly, edges pressed down */
const JPatch: React.FC<{ f: (s: number, t: number, off: number) => number[]; s0: number; s1: number; t0: number; t1: number; off: number; m: THREE.Material; nu?: number; nv?: number }> = ({ f, s0, s1, t0, t1, off, m, nu = 14, nv = 14 }) => { const g = useSurf(nu, nv); fill(g, nu, nv, (u, v) => f(lerp(s0, s1, u), lerp(t0, t1, v), off).slice(0, 3)); return <mesh geometry={g} material={m} receiveShadow frustumCulled={false} />; };

// ------------------------------------------------------------------ the narrator's hooded fur coat on Fitri: far too big, hem on the floor
const CO = '#1d2027', CO2 = '#14161b';
const Bigcoat: React.FC<{ l: Mats; hood: boolean }> = ({ l, hood }) => {
  const m = T3(CO, { rim: 0.2 }), inn = T3('#0c0e13', { side: THREE.BackSide, rim: 0 });
  const S: Spec = { n: 3, up: [[0, 0.252, 0.182], [0.13, 0.25, 0.178], [0.3, 0.272, 0.182], [0.41, 0.312, 0.186], [0.475, 0.31, 0.182], [0.53, 0.282, 0.172], [0.558, 0.19, 0.145]], A: (s) => 0.252 + 0.115 * s, B: (s) => 0.182 + 0.16 * s, len: (th) => lerp(0.7, 0.96, ss((Math.PI - Math.abs(th - Math.PI)) / Math.PI * 1.15)), max: 0.96, drag: true, fold: (th, s) => s * 0.05 * Math.sin(th * 6 + 0.6) };
  const E = cloth(l, S), o = (t: number) => (t < 1.1 ? 0.11 : lerp(0.11, 0.62, Math.pow(c01((t - 1.1) / 0.9), 0.9)));
  const edge = (s: number) => edgeOf(Array.from({ length: 30 }, (_, i) => { const t = lerp(0.24, 1.985, i / 29), a = o(t), at = (x: number) => new V3(...(E(s > 0 ? x : TAU - x, t, 0.004) as [number, number, number])); return [at(a), at(a + 0.16)] as [THREE.Vector3, THREE.Vector3]; }), 0.095, 0.026, -s);
  // raised forearms: the long sleeves slide back so the hands stay free
  const arm = (s: 'L' | 'R') => { const e = new V3().setFromMatrixPosition(worldOf(l, `el${s}`)), w = new V3().setFromMatrixPosition(worldOf(l, `hand${s}`)); return ss((w.z - e.z) / 0.16); };
  return <>
    <Garb E={E} o={o} m={m} mi={inn} nu={140} nv={96} ol={0.008} />
    {(['L', 'R'] as const).map((s) => <Sleeve key={s} l={l} s={s} from={0.16} R={[0.08, 0.11, 0.116, 0.104, 0.096, 0.094, 0.092, 0.098]} end={lerp(0.335, 0.215, arm(s))} m={m} cuff={T3(CO2, { rim: 0.24 })} />)}
    <Mantel who="fitri" l={l} up={hood} coat={T3(CO, { rim: 0.2 })} lining={inn} inner={T3('#0c0e13', { side: THREE.DoubleSide, rim: 0 })} olc={0.007} edge={[edge(1), edge(-1)]} />
  </>;
};

const Umbrella: React.FC<{ p: THREE.Vector3; open: boolean; yaw: number }> = ({ p, open, yaw }) => {
  const k = T3('#1b1d24', { rim: 0.34, side: THREE.DoubleSide }), st = T3('#9aa3b2'), wd = T3('#4a2f1c'), can = useMemo(() => shell(96, 20, (th, v) => { const s = v, rib = Math.abs(((th * 4) / Math.PI) % 1 - 0.5) * 2, r = 0.56 * Math.sin(s * 1.25) / Math.sin(1.25) * (1 - 0.055 * (1 - rib) * s); return [Math.sin(th) * r, -Math.cos(th) * r, 0.25 * (Math.cos(s * 1.42) - 1) / (1 - Math.cos(1.42)) + 0.022 * (1 - rib) * s * s]; }), []), cl = useMemo(() => shell(48, 30, (th, v) => { const r = rows([[0, 0.006], [0.08, 0.018], [0.5, 0.036], [0.9, 0.046], [1, 0.03]], 1 - v)[1] * (1 + 0.12 * Math.sin(th * 8 + v * 5)); return [Math.sin(th) * r, Math.cos(th) * -r, lerp(-0.05, -0.56, v)]; }), []);
  const hook = useMemo(() => { const c = new THREE.CatmullRomCurve3([[0, 0, 0.1], [0, 0, 0.0], [0, -0.012, -0.045], [0, -0.05, -0.06], [0, -0.076, -0.03]].map((q) => new V3(...(q as [number, number, number])))); return new THREE.TubeGeometry(c, 30, 0.0145, 12); }, []);
  return <group position={p} rotation={[0, 0, yaw]}>{open ? <><Mo g={C1} m={st} mx={rodM([0, 0, 0.05], [0, 0, 0.98], 0.008)} ol={0.003} /><Mo g={hook} m={wd} ol={0.005} /><Mo g={can} m={k} p={[0, 0, 0.98]} ol={0.007} /><Mo g={C1} m={st} mx={rodM([0, 0, 0.97], [0, 0, 1.04], 0.007)} ol={0.003} /></> : <group rotation={[-0.1, 0, 0]}><group rotation={[Math.PI, 0, 0]}><Mo g={hook} m={wd} ol={0.005} p={[0, 0, -0.03]} /></group><Mo g={cl} m={k} ol={0.006} /><Mo g={C1} m={st} mx={rodM([0, 0, -0.62], [0, 0, -0.55], 0.006)} ol={0.003} /></group>}</group>;
};

// ------------------------------------------------------------------ Fitri: hair locks, eyes a little bigger, lashes, clip
type Lock = { rest: Float32Array; w: Float32Array; nu: number; nv: number };
const REST = new THREE.Matrix4().makeTranslation(0, 0, 0.565).multiply(new THREE.Matrix4().makeScale(1.14, 1.14, 1.14));
const lockOf = (nu: number, nv: number, fn: Fn): Lock => { const rest = new Float32Array((nu + 1) * (nv + 1) * 3), w = new Float32Array((nu + 1) * (nv + 1)); for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = fn(i / nu, j / nv), k = j * (nu + 1) + i; rest.set(p, k * 3); w[k] = ss((0.03 - p[2]) / 0.16); } return { rest, w, nu, nv }; };
//               z      cx     cy     half width, thickness, direction of the broad axis (deg: 90 = along y)
const SIDE = [[-0.25, 0.186, -0.150, 0.0015, 0.0015, 14], [-0.235, 0.184, -0.151, 0.0065, 0.0055, 14], [-0.17, 0.179, -0.152, 0.0165, 0.0125, 16], [-0.08, 0.178, -0.14, 0.024, 0.0175, 26], [0, 0.187, -0.104, 0.030, 0.021, 45], [0.1, 0.201, -0.06, 0.036, 0.0235, 66], [0.22, 0.197, -0.036, 0.040, 0.025, 80], [0.31, 0.165, -0.03, 0.028, 0.013, 86]];
/** end = height of the tip (short locks stop at the jaw, for coats that hide the long hair) */
const sideLock = (q: number, out = 0, slim = 1, end = -0.25) => lockOf(28, 60, (u, v) => { const z = lerp(0.31, end, v), [, cx, cy, hw, tk, an] = rows(SIDE, z), a = u * TAU, d = (an * Math.PI) / 180, tp = end > -0.2 ? Math.pow(Math.max(0.0004, 1 - Math.pow(v, 3)), 0.8) : 1, c = Math.cos(a) * hw * slim * tp, s = Math.sin(a) * tk * slim * tp, ou = out * ss((0.12 - z) / 0.16); return [q * (cx - (slim < 0.9 ? 0.02 : 0.09 * (1 - slim)) * ss((0.3 - z) / 0.15) - 0.03 * ou + c * Math.cos(d) + s * Math.sin(d)), cy - 0.05 * ou + c * Math.sin(d) - s * Math.cos(d), z]; });
//             z     half width, y front, y back
const BACK = [[-0.06, 0.18, 0.02, 0.2], [0.0, 0.2, 0.0, 0.215], [0.1, 0.216, -0.04, 0.225], [0.2, 0.216, -0.04, 0.222], [0.28, 0.19, -0.01, 0.196], [0.35, 0.12, -0.01, 0.14]];
const backHair = (end: number) => lockOf(64, 44, (u, v) => { const th = u * TAU, z = lerp(0.34, end, v), [, a, f, b] = rows(BACK, z), k = Math.sqrt(Math.max(0.0004, 1 - Math.pow(ss((v - 0.72) / 0.28), 3))), q = sup(th, a * k, ((b - f) / 2) * k, 2.2); return [q[0], (f + b) / 2 + q[1], z]; });
const LK: Record<string, Lock> = { sL: sideLock(1, 0, 0.8, 0.015), sR: sideLock(-1, 0, 0.8, 0.015), sLo: sideLock(1, 0, 0.8, 0.015), sRo: sideLock(-1, 0, 0.8, 0.015), sLs: sideLock(1, 0, 0.95, 0.03), sRs: sideLock(-1, 0, 0.95, 0.03), sLh: sideLock(1, 1, 0.5), sRh: sideLock(-1, 1, 0.5), bks: backHair(0.04), bkh: backHair(-0.03) };
/** chunky hair volume that follows the head at the top and the chest at the tips */
const Strand: React.FC<{ k: string; H: M4; B: M4; m: THREE.Material }> = ({ k, H, B, m }) => {
  const L = LK[k], g = useSurf(L.nu, L.nv), BR = B.clone().multiply(REST), a = new V3(), b = new V3();
  fill(g, L.nu, L.nv, (u, v) => { const i = Math.round(v * L.nv) * (L.nu + 1) + Math.round(u * L.nu), r = L.rest; a.set(r[i * 3], r[i * 3 + 1], r[i * 3 + 2]); b.copy(a).applyMatrix4(BR); a.applyMatrix4(H).lerp(b, L.w[i]); return [a.x, a.y, a.z]; }, true, k.startsWith('sL'));
  return <Mo g={g} m={m} ol={/h$|o$/.test(k) && k[0] === 's' ? 0.004 : 0.008} />;
};
const EX = 0.078, EZ = 0.215; // eye centre in Character.tsx
const FitriHead: React.FC<{ l: Mats; look: any; f: CharPose['face']; wear: string; hood: boolean }> = ({ l, look, f, wear, hood }) => {
  const H = worldOf(l, 'head'), B = worldOf(l, 'breath'), hair = toon(look.hair), ink = toon('#141824'), e = Math.max(0.06, f.eyes * (1 - 0.14 * c01(f.cheek ?? 0))), [ox, oz] = f.eyeOff, open = (f.arc ?? 0) <= 0.5;
  return <>
    <N m={H}>
      {open && [1, -1].map((s) => <React.Fragment key={s}>
        <group position={[s * EX + ox, faceY(EX, EZ), EZ + oz]} scale={[1, 1, e]}>
          <Prim kind="sphere" mat={ink} scale={[0.0365, 0.0128, 0.051]} outline={false} />
          <Prim kind="sphere" mat={toon(look.iris)} pos={[0, -0.0068, -0.0145]} scale={[0.0265, 0.0088, 0.0245]} outline={false} />
          <Prim kind="sphere" mat={WHT()} pos={[s * 0.011, -0.0135, 0.0185]} scale={[0.0125, 0.0042, 0.014]} outline={false} shadow={false} />
          <Prim kind="sphere" mat={WHT()} pos={[-s * 0.0105, -0.0135, -0.019]} scale={[0.007, 0.0032, 0.007]} outline={false} shadow={false} />
        </group>
        {[[0.62, 0.019], [0.95, 0.021], [1.28, 0.018]].map(([a, len], i) => { const p = (r: number) => { const x = EX + Math.sin(a) * (0.0345 + r), z = EZ + Math.cos(a) * (0.049 + r) * e; return [s * x + ox, faceY(x, z) - 0.005, z + oz + r * 0.35]; }; return <Mo key={i} g={rope([p(-0.004), p(len * 0.5), p(len)], 0.0042)} m={ink} ol={false} sh={false} />; })}
      </React.Fragment>)}
      {(wear === 'seragam' || !hood) && <Mo g={rope([skull(0.78, 0.98, 1.2), skull(0.95, 1.06, 1.2), skull(1.12, 1.16, 1.19)], 0.0145)} m={toon('#FFD447')} ol={0.005} />}
    </N>
    {(wear === 'seragam' ? ['sL', 'sR'] : wear === 'jas' ? hood ? ['sLs', 'sRs'] : ['sLo', 'sRo', 'bkh'] : hood ? [] : ['sLs', 'sRs', 'bks']).map((k) => <Strand key={k} k={k} H={H} B={B} m={hair} />)}
  </>;
};

// ------------------------------------------------------------------ Fitri: uniform over the shared body (white one-piece top with collar = <Dress>)
const STRAP = [1, -1].map((s) => [[0.118, 0.17, 0.42], [0.12, 0.13, 0.53], [0.12, 0.05, 0.558], [0.122, -0.06, 0.558], [0.126, -0.142, 0.52], [0.132, -0.152, 0.4], [0.15, -0.15, 0.3], [0.19, -0.142, 0.22], [0.226, -0.09, 0.17], [0.232, 0.02, 0.14], [0.2, 0.16, 0.13]].map((p) => [s * p[0], p[1], p[2]]));
const FitriBody: React.FC<{ l: Mats; wear: string; bag: boolean; tie: boolean }> = ({ l, wear, bag, tie }) => {
  const gr = toon('#7f8694'), gd = toon('#626978'), tm = toon('#6b7282');
  const S: Spec = { n: 5, up: [[0, 0.234, 0.149], [0.03, 0.234, 0.149], [0.05, 0.233, 0.148]], A: (s) => 0.234 + 0.055 * s, B: (s) => 0.149 + 0.085 * s, len: () => 0.55, max: 0.55, fold: (th, s) => s * 0.04 * Math.cos(th * 8) };
  const E = cloth(l, S);
  return <>
    <Garb E={E} m={gr} nu={160} nv={40} ol={0.01} t1={wear === 'jas' ? 1.88 : 2} />
    <Garb E={E} m={gd} off={0.006} t0={0} t1={1.02} nu={96} nv={3} ol={0.005} />
    <N m={worldOf(l, 'breath')}>
      {tie && <><Prim kind="box" mat={tm} pos={[0, -0.152, 0.35]} scale={[0.026, 0.0075, 0.115]} args={{ round: 0.3 }} outline={0.005} /><Prim kind="box" mat={tm} pos={[0, -0.153, 0.235]} scale={[0.0185, 0.0068, 0.0185]} rot={[0, Math.PI / 4, 0]} outline={0.005} /><Prim kind="box" mat={gd} pos={[0, -0.158, 0.482]} scale={[0.025, 0.013, 0.021]} args={{ round: 0.4 }} outline={0.005} />
        <Prim kind="box" color="#E6EAF0" pos={[0.122, -0.147, 0.36]} scale={[0.042, 0.005, 0.044]} args={{ round: 0.25 }} outline={0.004} /></>}
      {bag && <>{STRAP.map((p, i) => <Mo key={i} g={rope(p, 0.0175)} m={toon('#24565f')} ol={0.006} />)}
        <Prim kind="box" color="#2f7f8c" pos={[0, 0.245, 0.25]} scale={[0.17, 0.095, 0.2]} args={{ round: 0.45 }} /><Prim kind="box" color="#24656f" pos={[0, 0.335, 0.165]} scale={[0.12, 0.035, 0.085]} args={{ round: 0.45 }} outline={0.008} /><Prim kind="box" color="#FFD447" pos={[0, 0.372, 0.205]} scale={[0.022, 0.006, 0.012]} args={{ round: 0.4 }} outline={0.004} /></>}
    </N>
    {(['L', 'R'] as const).map((s) => <React.Fragment key={s}>
      {wear === 'seragam' && <N m={worldOf(l, `sh${s}`)}><Prim kind="sphere" color="#F7F7F4" pos={[0, 0, -0.012]} scale={0.084} outline={0.008} /><Prim kind="cyl" color="#F7F7F4" pos={[0, 0, -0.09]} scale={[0.08, 0.08, 0.15]} args={{ r2: 0.95, seg: 26 }} outline={0.008} /><Prim kind="cyl" color="#DDE2EA" pos={[0, 0, -0.162]} scale={[0.083, 0.083, 0.02]} args={{ seg: 26 }} outline={0.006} /></N>}
      <N m={worldOf(l, `knee${s}`)}><Prim kind="cyl" color="#FFFFFF" pos={[0, 0, -0.215]} scale={[0.0685, 0.0685, 0.17]} args={{ seg: 24 }} outline={0.008} /><Prim kind="cyl" color="#E3E7EE" pos={[0, 0, -0.14]} scale={[0.072, 0.072, 0.026]} args={{ seg: 24 }} outline={0.005} /></N>
    </React.Fragment>)}
  </>;
};

// ------------------------------------------------------------------ the stalker: add-ons on the shared body
//            z     a      front  back
const BP = [[-0.14, 0.2, 0.15, 0.15], [-0.07, 0.262, 0.262, 0.168], [0.0, 0.294, 0.33, 0.175], [0.08, 0.31, 0.362, 0.176], [0.16, 0.305, 0.352, 0.174], [0.25, 0.286, 0.3, 0.172], [0.34, 0.272, 0.236, 0.176], [0.42, 0.268, 0.19, 0.19], [0.49, 0.26, 0.166, 0.186], [0.53, 0.22, 0.14, 0.162], [0.555, 0.13, 0.1, 0.11], [0.562, 0.05, 0.05, 0.05]];
const bellyPt = (th: number, z: number, off = 0): number[] => { const [, a, f, b] = rows(BP, z), c = Math.cos(th), q = sup(th, a + off, (c > 0 ? f : b) + off, lerp(2.15, 3.6, ss((z - 0.25) / 0.2))); return [q[0], q[1], z]; };
const BELLY = shell(80, 40, (th, v) => bellyPt(th, lerp(0.2, -0.14, v)));
const SHIRT = shell(96, 60, (th, v) => bellyPt(th, lerp(0.562, 0.042 - 0.012 * ss(-Math.cos(th)), v), 0.012 + 0.006 * ss((v - 0.9) / 0.06)));
const SPOT = (th: number, z: number, r: number) => fill(newGeo(24, 6), 24, 6, (u, v) => { const a = u * TAU, d = r * v * (1 + 0.18 * Math.sin(a * 3 + z * 40)); return bellyPt(th + (Math.sin(a) * d) / 0.32, z + Math.cos(a) * d * 0.8, 0.0145); }, true, true);
const SPOTS = [SPOT(0.1, 0.25, 0.034), SPOT(-0.22, 0.17, 0.021)];
const JOP = [[-0.09, 0.98], [0.08, 0.92], [0.22, 0.8], [0.36, 0.58], [0.46, 0.44], [0.54, 0.4]];
const jacketPt = (z: number, u: number, off: number) => { const o = rows(JOP, z)[1]; return bellyPt(lerp(o, TAU - o, u), z, off); };
const JACK = fill(newGeo(110, 60), 110, 60, (u, v) => jacketPt(lerp(0.55, -0.085, v), u, 0.03));
const JHEM = fill(newGeo(110, 5), 110, 5, (u, v) => jacketPt(lerp(-0.04, -0.095, v), u, 0.038));
const JEDGE = [0, 1].map((q) => Array.from({ length: 12 }, (_, i) => jacketPt(lerp(0.52, -0.085, i / 11), q, 0.032)));
const JCOL = Array.from({ length: 15 }, (_, i) => { const a = lerp(0.42, TAU - 0.42, i / 14), bk = 0.5 - 0.5 * Math.cos(a); return [Math.sin(a) * 0.178, -Math.cos(a) * 0.158 + 0.02, 0.535 + 0.035 * bk]; });
const HIPSP = shell(64, 24, (th, v) => { const ph = v * Math.PI, r = Math.pow(Math.sin(ph), 0.55), q = sup(th, 0.262 * r, 0.2 * r, 2.5); return [q[0], q[1] - 0.01, -0.095 + 0.115 * Math.cos(ph) - 0.035 * Math.max(0, Math.cos(th)) * Math.max(0, Math.cos(ph))]; });
const LEGP = limb([[-0.03, 0.128, 0.142], [0.12, 0.13, 0.14], [0.3, 0.12, 0.126], [0.38, 0.114, 0.118]]), SHINP = limb([[-0.06, 0.114, 0.116], [0.1, 0.112, 0.116], [0.25, 0.112, 0.116], [0.285, 0.108, 0.112], [0.29, 0.06, 0.06]]);
/** comb-over: four fat strands, plus one stuck to the forehead */
const COMB = [[0.52, 0.03], [0.24, 0.06], [-0.04, 0.05], [-0.3, 0.04]].map(([y, d]) => rope([[0.98, 0.1 + y * 0.35], [0.74, y], [0.3, y - d], [-0.2, y - d * 1.6], [-0.7, y * 0.9], [-0.97, 0.12 + y * 0.35]].map(([x, yy]) => { const m = Math.min(0.992, Math.hypot(x, yy)), a = Math.atan2(x, -yy); return skull(a, Math.asin(m), 1.022); }), 0.0135));
const CURL = rope([skull(0.45, 0.5, 1.022), skull(0.12, 0.66, 1.026), skull(-0.06, 0.8, 1.026), skull(-0.08, 0.94, 1.03)], 0.0115);
const lids = new Map<string, THREE.BufferGeometry>();
/** heavy upper lid: top cap of a slightly bigger eye, c = how much of the eye it covers; e = dark lash line along its edge */
const lidOf = (c: number, e: boolean) => { const k = `${c}${e}`; let g = lids.get(k); if (!g) { const p1 = Math.acos(Math.max(-0.97, 1 - 2 * c)); g = e ? shell(40, 5, (th, v) => { const p = p1 + (v - 0.4) * 0.17; return [Math.sin(p) * Math.sin(th) * 1.05, -Math.sin(p) * Math.cos(th) * 1.13, Math.cos(p) * 1.02]; }) : shell(40, 16, (th, v) => { const p = v * p1; return [Math.sin(p) * Math.sin(th), -Math.sin(p) * Math.cos(th), Math.cos(p)]; }); lids.set(k, g); } return g; };
/** cheeks and chin of the stalker: widest at the jowls, one soft crease, one round double chin */
const jowlPt = (th: number, v: number, off: number): number[] => { const [z, a, b] = rows([[0, 0.205, 0.12, 0.1], [0.1, 0.185, 0.18, 0.132], [0.24, 0.158, 0.2065, 0.152], [0.4, 0.118, 0.225, 0.166], [0.54, 0.08, 0.232, 0.172], [0.68, 0.04, 0.214, 0.166], [0.8, 0.008, 0.188, 0.158], [0.92, -0.03, 0.15, 0.13], [1, -0.05, 0.0002, 0.0002]], v).slice(1); const q = sup(th, a + (v > 0.99 ? 0 : off), b + (v > 0.99 ? 0 : off), 2.15); return [q[0], q[1], z]; };
const JOWL = shell(96, 48, (th, v) => jowlPt(th, v, 0)), STUB = shell(96, 30, (th, v) => jowlPt(th, lerp(0.44 + 0.1 * Math.pow(Math.abs(Math.sin(th)), 3), 0.975, v), 0.0016));
/** shaking open mouth: wavy lips, 4 phases */
const wob = new Map<string, THREE.BufferGeometry>();
const tremble = (k: number, o: number) => { const id = `${k}|${o}`; let g = wob.get(id); if (!g) { g = fill(newGeo(64, 6), 64, 6, (u, v) => { const a = u * TAU, x = Math.sin(a), z = Math.cos(a), w = 0.0035 * Math.sin(x * 9 + k * 1.57) * (1 - 0.6 * x * x), X = x * (0.047 + o), Z = (z > 0 ? 0.0185 + o : -0.0225 - o) * Math.pow(Math.abs(z), 0.75) + w - 0.007 * x * x; return [X * v, -0.008 - 0.004 * (1 - v) + 0.02 * (X * v) ** 2 / 0.05 , Z * v]; }, true, true); wob.set(id, g); } return g; };
const DROPS = [[-0.135, 0.3, 1.15], [0.125, 0.315, 0.95], [0.158, 0.172, 1.05], [-0.172, 0.185, 0.85]];
const DROP = shell(24, 20, (th, v) => { const p = v * Math.PI, r = 0.0115 * Math.sin(p) * Math.pow(Math.sin(p / 2), 0.9); return [Math.sin(th) * r, -Math.cos(th) * r * 0.8, 0.018 * Math.cos(p) + (v < 0.3 ? 0.006 * (0.3 - v) / 0.3 : 0)]; });
const StalkerHead: React.FC<{ look: any; f: CharPose['face']; ey: number }> = ({ look, f, ey }) => {
  const sk = toon(look.skin), hair = toon(look.hair), ink = toon('#141824'), dk = toon('#a8764f'), tooth = toon('#E6C552'), [ox, oz] = f.eyeOff;
  const tr = f.vis ? 0 : terror(f), fr = useCurrentFrame();
  const c = Math.round(c01(f.eyes < 0.12 ? 0.86 : f.eyes > 1.15 ? 0 : 0.98 - 0.86 * f.eyes) * 40) / 40, mz = 0.115, my = faceY(0, mz) - 0.004, v = f.vis, shout = f.frown > 0.5 && f.open > 1, grin = !v && f.open <= 0.06 && f.frown < 0.5 && f.smile > 0.3;
  // teeth hang from the top of whichever mouth Character draws
  const mO = Math.min(1, 0.45 + f.open * 2.5), H = v ? (0.0036 + 0.031 * v.h) * (shout ? 1.25 : 1) : (0.006 + 0.026 * Math.min(1, f.open) * mO) * (shout ? 1.25 : 1), top = v ? -0.004 * v.h + H * 0.62 : 0.004 - 0.006 * mO + H * 0.66, th = Math.min(0.0085, H * 0.3);
  return <>
    {[1, -1].map((s) => <React.Fragment key={s}>
      {/* bag under the eye + heavy lid, or small white eyes with pin pupils when terrified */}
      {tr > 0.02 && <group position={[s * EX + ox * 0.4, faceY(EX, EZ) - 0.002, EZ + oz * 0.4]} rotation={[0, 0, s * 0.3]} scale={[tr, 1, tr]}><Prim kind="sphere" color="#F4EFDC" scale={[0.0368, 0.017, 0.034]} outline={0.0045} shadow={false} receive={false} /><Prim kind="sphere" mat={ink} pos={[-s * 0.004, -0.0155, -0.001]} scale={[0.0078, 0.004, 0.0084]} outline={false} shadow={false} /></group>}
      <Prim kind="sphere" mat={toon('#8a5a55')} pos={[s * EX, faceY(EX, 0.172) + 0.002, 0.174]} scale={[0.036, 0.0065, 0.0125]} rot={[0, s * -0.1, 0]} outline={false} shadow={false} />
      {c > 0.02 && <group position={[s * EX + ox, faceY(EX, EZ) + 0.001, EZ + oz]} rotation={[0, s * 0.13, 0]} scale={[0.0355, 0.0195, 0.0475 * ey + 0.0025]}><mesh geometry={lidOf(c, false)} material={dk} /><mesh geometry={lidOf(c, true)} material={ink} /></group>}
      {f.eyes < 0.12 && <Prim kind="box" mat={ink} pos={[s * EX + ox, faceY(EX, EZ) - 0.017, EZ + oz - 0.009]} scale={[0.034, 0.005, 0.0045]} rot={[0, s * 0.12, 0]} outline={false} shadow={false} />}
    </React.Fragment>)}
    <Prim kind="sphere" mat={sk} pos={[0, -0.206, 0.18]} scale={[0.029, 0.027, 0.026]} outline={0.004} />
    {/* cheeks + double chin: ONE symmetrical shape, with a stubble shade on its lower half */}
    <mesh geometry={JOWL} material={sk} castShadow /><mesh geometry={JOWL} material={outlineMat(0.01)} />
    <mesh geometry={STUB} material={toon('#3a2f33', { opacity: 0.22 })} />
    {tr > 0.5 && <><group position={[0, my, mz - 0.004]}><mesh geometry={tremble(Math.floor(fr / 2) % 4, 0.007)} material={ink} /><mesh geometry={tremble(Math.floor(fr / 2) % 4, 0)} material={toon('#5a1f28')} position={[0, -0.0035, 0]} /><Prim kind="box" mat={tooth} pos={[-0.017, -0.0125, 0.0105]} scale={[0.0085, 0.003, 0.0085]} args={{ round: 0.35 }} outline={0.002} shadow={false} /><Prim kind="box" mat={tooth} pos={[0.012, -0.0125, 0.0115]} scale={[0.0068, 0.003, 0.007]} args={{ round: 0.35 }} outline={0.002} shadow={false} /></group>
      {DROPS.map(([x, z, k], i) => { const d = 0.006 * Math.sin(fr / 9 + i * 2); return <group key={i} position={[x, faceY(x, z) - 0.004, z - 0.004 + d]} scale={k}><Mo g={DROP} m={toon('#8FD4FF')} ol={0.0035} sh={false} /><Prim kind="sphere" mat={WHT()} pos={[-0.004, -0.0095, -0.003]} scale={[0.0032, 0.002, 0.0045]} outline={false} shadow={false} /></group>; })}</>}
    {grin && [[-0.021, 0.0075, 0.0095], [0.004, 0.0065, 0.0075]].map(([x, a, b]) => <Prim key={x} kind="box" mat={tooth} pos={[x, my - 0.004, mz + 0.001 - b]} scale={[a, 0.005, b]} rot={[0, x * 4, 0]} args={{ round: 0.35 }} outline={0.0025} shadow={false} />)}
    {!grin && tr < 0.5 && (v ? v.h > 0.14 && v.r < 0.6 : f.open > 0.06) && [[-0.013, 0.0075, 1], [0.009, 0.006, 0.8]].map(([x, a, b]) => <Prim key={x} kind="box" mat={tooth} pos={[x, my - 0.0125, mz + top - th * b]} scale={[a, 0.003, th * b]} args={{ round: 0.35 }} outline={false} shadow={false} />)}
    {/* side fringe from ear to ear, comb-over, one greasy shine */}
    <Prim kind="sphere" mat={hair} pos={[0, 0.062, 0.2]} scale={[0.226, 0.172, 0.165]} outline={0.008} />{[-0.15, -0.075, 0, 0.075, 0.15].map((x, i) => <Prim key={x} kind="sphere" mat={hair} pos={[x, 0.055 + 0.135 * Math.sqrt(1 - (x / 0.215) ** 2), 0.092 - 0.01 * (i % 2)]} scale={[0.046, 0.026, 0.046]} outline={0.006} />)}
    {[...COMB, CURL].map((g, i) => <Mo key={i} g={g} m={hair} ol={0.004} sh={false} />)}
    <Prim kind="sphere" mat={toon('#FFFFFF', { opacity: 0.55 })} pos={skull(-0.55, 0.82, 1.0) as any} scale={[0.026, 0.008, 0.013]} rot={[0.6, 0.35, -0.5]} outline={false} shadow={false} />
  </>;
};
const StalkerBody: React.FC<{ l: Mats; look: any; pose: CharPose; umb: string; uh: 'L' | 'R' }> = ({ l, look, pose, umb, uh }) => {
  const W = (n: string) => worldOf(l, n), sk = toon(look.skin), jk = toon(look.top), jd = toon('#30342f'), pn = toon(look.legs), sh = toon('#87484b'), st = toon('#54292c');
  return <>
    <N m={W('hips')}><Mo g={HIPSP} m={pn} ol={0.01} /></N>
    <N m={W('breath')}><Mo g={BELLY} m={sh} ol={0.01} />
      <Mo g={SHIRT} m={sh} ol={0.0015} />{SPOTS.map((g, i) => <mesh key={i} geometry={g} material={st} receiveShadow />)}
      <Mo g={JACK} m={jk} ol={0.01} /><mesh geometry={JACK} material={toon('#23261f', { side: THREE.BackSide })} /><Mo g={JHEM} m={jd} ol={0.007} />{JEDGE.map((p, i) => <Mo key={i} g={rope(p, 0.0135)} m={jd} ol={0.006} />)}<Mo g={rope(JCOL, 0.036)} m={jd} ol={0.008} /></N>
    <N m={W('neck')}><Prim kind="sphere" mat={sk} pos={[0, 0.005, 0.01]} scale={[0.152, 0.14, 0.085]} outline={0.006} /></N>
    <N m={W('head')}><StalkerHead look={look} f={pose.face} ey={h3Pose(look, pose).face.eyes} /></N>
    {(['L', 'R'] as const).map((s) => <React.Fragment key={s}>
      <Sleeve l={l} s={s} from={0.13} R={[0.082, 0.106, 0.112, 0.102, 0.092, 0.09, 0.08, 0.078]} end={0.2} m={jk} cuff={jd} />
      <N m={W(`hip${s}`)}><Mo g={LEGP} m={pn} ol={0.01} /></N>
      <N m={W(`knee${s}`)}><Prim kind="sphere" mat={pn} scale={[0.115, 0.119, 0.115]} outline={0.008} /><Mo g={SHINP} m={pn} ol={0.01} /><Prim kind="sphere" mat={sk} pos={[0, 0, -0.325]} scale={[0.055, 0.055, 0.05]} outline={0.006} />
        <N m={l[`ankle${s}`]}><Prim kind="box" mat={sk} pos={[0, -0.045, -0.018]} scale={[0.062, 0.122, 0.036]} args={{ round: 0.5 }} outline={0.008} /><Prim kind="box" color="#5A3A24" pos={[0, -0.045, -0.057]} scale={[0.07, 0.134, 0.013]} args={{ round: 0.3 }} outline={0.006} /><Mo g={rope([[-0.066, -0.06, -0.045], [-0.05, -0.066, 0.008], [0, -0.07, 0.024], [0.05, -0.066, 0.008], [0.066, -0.06, -0.045]], 0.0155)} m={toon('#2f62a0')} ol={0.006} /></N></N>
    </React.Fragment>)}
    {umb !== 'none' && <Umbrella p={new V3().setFromMatrixPosition(worldOf(l, `hand${uh}`))} open={umb === 'open'} yaw={pose.yaw} />}
  </>;
};

/** the add-on pieces of one af03 NPC (Character and Dress are drawn by AuCast). Options on the aucast object override the ones in its look */
export const HalteBody: React.FC<{ look: any; pose: CharPose; o: any }> = ({ look, pose, o }) => {
  const h = look.h3, v = (k: string, d: any) => o[k] ?? h[k] ?? d, l = fk(pose);
  if (h.who === 'penguntit') return <StalkerBody l={l} look={look} pose={pose} umb={v('umb', 'closed')} uh={v('umbHand', 'R')} />;
  const wear = v('wear', 'seragam');
  return <><FitriBody l={l} wear={wear} bag={!!v('bag', 0)} tie={wear !== 'jas' || v('open', 0) > 0.3} /><FitriHead l={l} look={look} f={pose.face} wear={wear} hood={v('hood', wear === 'jubah' ? 0 : 1) > 0.5} />
    {wear === 'jas' && <Raincoat l={l} q={{ who: 'fitri', hood: v('hood', 1), open: v('open', 0), len: o.len, seal: o.seal }} />}{wear === 'jubah' && <Bigcoat l={l} hood={v('hood', 0) > 0.5} />}</>;
};
