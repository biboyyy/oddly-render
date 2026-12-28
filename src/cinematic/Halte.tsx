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
const FI = { cleanFace: true, skin: '#F3BC94', hair: '#3d241c', hairStyle: 'round', outfit: 'gown', top: '#F7F7F4', topDark: '#DDE2EA', legs: '#F3BC94', fringe: true, shortHair: true, hairFade: '#3d241c', shoe: '#1b1d24', sole: '#0f1015', iris: '#4e2a1b', brow: '#6e4334', browS: [0.036, 0.007, 0.0065], blush: '#FF8A9C', au2: { collar: 1 } };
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
export type RainOpt = { hood?: number; open?: number; len?: number; k?: number; hs?: number; hz?: number; hide?: number; up?: number[][]; n?: number };
/** hood up: cut-open egg round the head (head frame); hide = brim pulled over the face */
const hoodG = new Map<string, THREE.BufferGeometry>();
const hoodOf = (hide: number, part: 'main' | 'rim') => { const k = `${hide}${part}`; let g = hoodG.get(k); if (!g) { const f0 = lerp(1.06, 0.86, hide); g = fill(newGeo(80, part === 'main' ? 40 : 6), 80, part === 'main' ? 40 : 6, (u, v) => { const a = u * TAU, ph = part === 'main' ? lerp(f0, Math.PI, v) : lerp(f0 - 0.012, f0 + 0.1, v), q = part === 'main' ? 1 : 1.02, r = Math.sin(ph) * q, up = Math.max(0, Math.cos(a)), dn = Math.max(0, -Math.cos(a)), y = -Math.cos(ph); return [Math.sin(a) * r * (0.276 + 0.006 * dn), 0.036 - 0.05 * hide + y * 0.292 - (0.02 + 0.075 * hide) * up * up * gs(ph - f0, 0.5) + 0.03 * dn * gs(ph - f0, 0.4), 0.215 + Math.cos(a) * r * (0.297 + 0.005 * up) - 0.17 * hide * up * gs(ph - f0, 0.45) + 0.02 * up * Math.sin(ph)]; }, true, true); hoodG.set(k, g); } return g; };
/** hood down: soft pouch lying on the back, open towards the neck */
const HOODDN = shell(72, 36, (th, v) => { const ph = v * Math.PI, r = Math.sin(ph), bk = 0.5 - 0.5 * Math.cos(th), k = bk * bk; return [Math.sin(th) * r * lerp(0.165, 0.2, bk), 0.03 - Math.cos(th) * r * lerp(0.085, 0.255, bk), 0.53 + Math.cos(ph) * (0.045 + 0.02 * k) - 0.15 * k * r * r * r + 0.02 * k * Math.sin(ph * 2)]; });
const HOODIN = shell(48, 12, (th, v) => { const bk = 0.5 - 0.5 * Math.cos(th); return [Math.sin(th) * (0.078 + 0.075 * v), 0.03 - Math.cos(th) * (0.072 + lerp(0.03, 0.12, bk) * v), 0.548 + 0.05 * v - 0.036 * v * v - 0.03 * bk * v * v]; });
export const Raincoat: React.FC<{ l: Mats; q: RainOpt }> = ({ l, q }) => {
  const k = q.k ?? 1, len = q.len ?? 0.5, op = c01(q.open ?? 0), y = T3(YEL, { rim: 0.2, warm: true }), y2 = T3(YEL2, { rim: 0.1, warm: true }), inn = T3('#B8760A', { side: THREE.BackSide, rim: 0, warm: true }), sn = T3('#FFF6DC');
  const S: Spec = { n: q.n ?? 3, up: (q.up ?? [[0, 0.232, 0.176], [0.2, 0.236, 0.172], [0.36, 0.25, 0.165], [0.45, 0.25, 0.156], [0.505, 0.205, 0.14], [0.54, 0.13, 0.112], [0.556, 0.1, 0.1]]).map((r) => [r[0], r[1] * k, r[2] * k]), A: (s) => ((q.up?.[0][1] ?? 0.232) + 0.05 * s) * k, B: (s) => ((q.up?.[0][2] ?? 0.176) + 0.045 * s) * k, len: () => len, max: len, fold: (th, s) => s * 0.035 * Math.sin(th * 7 + 0.5) };
  // bent forward with a leg in front: the front hangs from the chest to the knee instead of folding into the waist (only deep folds are filled, a straight pose is untouched)
  const E0 = cloth(l, S), fw = new V3(0, -1, 0).transformDirection(worldOf(l, 'hips')).setZ(0).normalize(), E: Cl = (th, t, off = 0) => { const p = E0(th, t, off), w = ss(Math.cos(th) * 1.5 + 0.1); if (w <= 0 || t <= 0.3 || t >= 1.8) return p; const a = E0(th, 0.3, off), b = E0(th, 1.8, off), u = (t - 0.3) / 1.5, d = ((lerp(a[0], b[0], u) - p[0]) * fw.x + (lerp(a[1], b[1], u) - p[1]) * fw.y - 0.03) * w; return d > 0 ? [p[0] + fw.x * d, p[1] + fw.y * d, p[2]] : p; };
  const o = (t: number) => op * lerp(0.28, 0.62, ss(t / 1.2)) , B = worldOf(l, 'breath'), H = worldOf(l, 'head'), pos = (th: number, t: number, off: number) => E(th, t, off) as any;
  return <>
    <Garb E={E} o={op > 0.02 ? o : undefined} m={y} mi={inn} nu={120} nv={72} />
    <Garb E={E} a={(t) => [o(t), o(t) + 0.13]} m={y2} off={0.007} nu={6} nv={60} t0={0.1} ol={0.004} />
    {[0.3, 0.52, 0.74, 0.96, 1.25, 1.55].map((t) => <Mo key={t} g={S1} m={sn} ol={0.003} s={0.0125} p={pos(o(t) + 0.06, t, 0.011)} sh={false} />)}
    <Garb E={E} o={op > 0.02 ? o : undefined} m={y2} off={0.003} t0={1.93} t1={1.995} nu={96} nv={3} ol={false} />
    {[1, -1].map((s) => <Garb key={s} E={E} a={() => (s > 0 ? [0.86, 1.3] : [TAU - 1.3, TAU - 0.86])} m={y2} off={0.009} t0={1.1} t1={1.2} nu={10} nv={5} ol={0.004} />)}
    {(['L', 'R'] as const).map((s) => <Sleeve key={s} l={l} s={s} R={[0.07, 0.085, 0.092, 0.084, 0.079, 0.078, 0.076, 0.08].map((r) => r * k)} end={0.225} m={y} cuff={y2} />)}
    {(q.hood ?? 0) > 0.5 ? <>
      <N m={H}><group scale={q.hs ?? 1} position={[0, 0, q.hz ?? 0]}><Mo g={hoodOf(q.hide ?? 0, 'main')} m={y} ol={0.01} /><mesh geometry={hoodOf(q.hide ?? 0, 'main')} material={inn} /><Mo g={hoodOf(q.hide ?? 0, 'rim')} m={y2} ol={0.006} /></group></N>
      <N m={B}><Mo g={S1} m={y} p={[0, 0.02, 0.515]} s={[0.165 * k, 0.142 * k, 0.05]} ol={0.007} /></N>
    </> : <N m={B}><group scale={q.up ? [1.16, 1.24, 1.12] : [k, k, 1]} position={[0, 0, q.up ? -0.055 : 0]}><Mo g={HOODDN} m={y} ol={0.008} /><Mo g={HOODIN} m={y2} ol={0.004} /></group></N>}
  </>;
};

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
const LK: Record<string, Lock> = { sL: sideLock(1, 0, 0.8, -0.05), sR: sideLock(-1, 0, 0.8, -0.05), sLo: sideLock(1, 1, 0.55), sRo: sideLock(-1, 1, 0.55), sLs: sideLock(1, 0, 0.95, 0.03), sRs: sideLock(-1, 0, 0.95, 0.03), sLh: sideLock(1, 1, 0.5), sRh: sideLock(-1, 1, 0.5), bks: backHair(0.04), bkh: backHair(-0.03) };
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
    {(wear === 'seragam' ? ['sL', 'sR'] : wear === 'jas' ? hood ? ['sLh', 'sRh', 'bks'] : ['sLo', 'sRo', 'bkh'] : hood ? [] : ['sLs', 'sRs', 'bks']).map((k) => <Strand key={k} k={k} H={H} B={B} m={wear === 'jas' && k[1] !== 'k' ? toon('#5d3b2c') : hair} />)}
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
    <N m={W('breath')}><Mo g={BELLY} m={sk} ol={0.01} />
      <Mo g={SHIRT} m={sh} ol={0.01} />{SPOTS.map((g, i) => <mesh key={i} geometry={g} material={st} receiveShadow />)}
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
const JASUP = [[0, 0.262, 0.192], [0.2, 0.262, 0.19], [0.36, 0.272, 0.19], [0.46, 0.278, 0.186], [0.525, 0.264, 0.172], [0.552, 0.205, 0.145], [0.566, 0.12, 0.11]];
export const HalteBody: React.FC<{ look: any; pose: CharPose; o: any }> = ({ look, pose, o }) => {
  const h = look.h3, v = (k: string, d: any) => o[k] ?? h[k] ?? d, l = fk(pose);
  if (h.who === 'penguntit') return <StalkerBody l={l} look={look} pose={pose} umb={v('umb', 'closed')} uh={v('umbHand', 'R')} />;
  const wear = v('wear', 'seragam');
  return <><FitriBody l={l} wear={wear} bag={!!v('bag', 0)} tie={wear !== 'jas' || v('open', 0) > 0.3} /><FitriHead l={l} look={look} f={pose.face} wear={wear} hood={v('hood', wear === 'jubah' ? 0 : 1) > 0.5} />
    {wear === 'jas' && <Raincoat l={l} q={{ hood: v('hood', 1), open: v('open', 0), len: 0.5, up: JASUP, n: 4.5 }} />}{wear === 'jubah' && <Bigcoat l={l} hood={v('hood', 0) > 0.5} />}</>;
};
