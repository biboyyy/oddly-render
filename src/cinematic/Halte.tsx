// af03 "Jangan Nengok": Fitri (SMA girl) and the stalker, both on the shared ODDLY NPC rig (same fk, same head size, toon + ink outline as au_rani / au_bimo),
// with their own sculpted head, painted face and clothes. Also the yellow raincoat, which the narrator can wear too (Aura.tsx, `wear: 'jas'`).
//   looks   af3_fitri  af3_fitri_jas (raincoat)  af3_fitri_jubah (narrator's coat)  af3_penguntit
//   aucast options (all optional): wear 'seragam'|'jas'|'jubah', hood 0|1, open 0..1 (raincoat front), bag 0|1, umb 'open'|'closed'|'none', umbHand 'L'|'R'
// Drawn by AuCast in Aura.tsx for every look that carries `h3`. Toon space: Z up, front = -y, L = +x. Pure functions of the frame.
import React, { useMemo } from 'react';
import * as THREE from 'three';
import { CharPose, EXPRESSIONS, fk, L2, LOOKS, worldOf } from '../three/rig';
import { FORM, FORM_BODY, FORM_HEAD, outlineMat, toonGradient } from '../three/toon';

type M4 = THREE.Matrix4;
type G2 = CanvasRenderingContext2D;
type Mats = Record<string, M4>;
const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
const c01 = (x: number) => Math.max(0, Math.min(1, x));
const ss = (x: number) => { const t = c01(x); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const gs = (v: number, s: number) => Math.exp(-((v / s) ** 2));
const hr = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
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
Object.assign(LOOKS, {
  af3_fitri: { skin: '#FFC394', hair: '#3a221b', hairStyle: 'side', outfit: 'tee', top: '#F7F7F4', legs: '#7C828E', h3: { who: 'fitri', wear: 'seragam', bag: 1 } },
  af3_fitri_jas: { skin: '#FFC394', hair: '#3a221b', hairStyle: 'side', outfit: 'tee', top: '#F7F7F4', legs: '#7C828E', h3: { who: 'fitri', wear: 'jas', hood: 1, open: 0, bag: 0 } },
  af3_fitri_jubah: { skin: '#FFC394', hair: '#3a221b', hairStyle: 'side', outfit: 'tee', top: '#F7F7F4', legs: '#7C828E', h3: { who: 'fitri', wear: 'jubah', bag: 0 } },
  af3_penguntit: { skin: '#C9966C', hair: '#1f1813', hairStyle: 'side', outfit: 'tee', top: '#A79C82', legs: '#565044', h3: { who: 'penguntit', umb: 'closed' } },
} as any);
//                    browZ browRot eyes smile frown open round lid skew arc
Object.assign(EXPRESSIONS, {
  af3_manis: [0.005, 0.05, 1.0, 1.15, 0, 0, 0], af3_ketawa: [0.012, 0.04, 0.9, 1.35, 0, 0.62, 0, 0, 0, 0], af3_cemas: [0.010, 0.26, 1.08, 0.35, 1, 0, 0], af3_kaget: [0.02, 0.16, 1.24, 0, 0, 0.5, 1],
  af3_licik: [0.006, -0.02, 0.56, 1.55, 0, 0, 0, 1, 0.8, 0], af3_kesal: [-0.004, -0.32, 0.62, 0.35, 1, 0, 0, 1, 0, 0], af3_ngamuk: [-0.008, -0.55, 1.2, 0.2, 1, 1.15, 0, 0, 0, 0], af3_takut: [0.024, 0.42, 1.75, 0.1, 1, 0.62, 0, 0, 0, 0],
});

// ------------------------------------------------------------------ materials: same toon response + shared form shadow as toon.ts, with a map and an adjustable rim
const mats = new Map<string, THREE.MeshToonMaterial>();
const T3 = (color: string, o: { map?: THREE.Texture; key?: string; side?: THREE.Side; rim?: number; ei?: number; warm?: boolean } = {}) => {
  const k = `${color}|${o.key}|${o.side}|${o.rim}|${o.ei}|${o.warm}`; let m = mats.get(k); if (m) return m;
  m = new THREE.MeshToonMaterial({ color, map: o.map ?? null, gradientMap: toonGradient(), side: o.side ?? THREE.FrontSide, emissive: color, emissiveIntensity: o.ei ?? 0 });
  const rim = (o.rim ?? 0.1).toFixed(3);
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, FORM); sh.fragmentShader = FORM_HEAD + sh.fragmentShader.replace('#include <opaque_fragment>', `${FORM_BODY}float rk3 = 1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0); outgoingLight += smoothstep(0.62, 0.8, rk3) * ${rim} * vec3(0.75, 0.85, 1.0);${o.warm ? ' outgoingLight.r = max(outgoingLight.r, outgoingLight.g * 1.38);' : ''}\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => `h3-${rim}-${!!o.warm}`; mats.set(k, m); return m;
};
const texs = new Map<string, THREE.CanvasTexture>();
const ctex = (key: string, w: number, h: number, draw: (g: G2, w: number, h: number) => void) => { let t = texs.get(key); if (t) return t; const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!, w, h); t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; texs.set(key, t); return t; };
/** glossy combed hair: v runs from the crown to the tips */
const hairTex = (base: string, lo: string, hi: string) => ctex(`h3hair${base}`, 1024, 512, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 700; i++) { g.strokeStyle = hr(i) > 0.5 ? hi : lo; g.globalAlpha = 0.04 + 0.09 * hr(i + 3); g.lineWidth = 1.5 + 5 * hr(i + 7); const x = hr(i + 11) * w; g.beginPath(); g.moveTo(x, -5); g.bezierCurveTo(x + 8 * (hr(i + 2) - 0.5), h * 0.3, x + 8 * (hr(i + 5) - 0.5), h * 0.6, x, h + 5); g.stroke(); }
  g.globalAlpha = 1; for (const [y, b, a] of [[0.36, 0.1, 0.3], [0.44, 0.05, 0.16]]) { const q = g.createLinearGradient(0, (y - b) * h, 0, (y + b) * h); q.addColorStop(0, 'rgba(214,150,112,0)'); q.addColorStop(0.5, `rgba(214,150,112,${a})`); q.addColorStop(1, 'rgba(214,150,112,0)'); g.fillStyle = q; g.fillRect(0, (y - b) * h, w, 2 * b * h); }
});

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

// ------------------------------------------------------------------ sculpted heads (NPC size: 0.21 x 0.20 x 0.227 around z 0.21)
type HK = { rx: number; ry: number; rz: number; wide: (z: number, Z: number) => number; rel: (x: number, z: number) => number };
const HC = 0.21;
const HEADS: Record<string, HK> = {
  // soft oval, small chin, button nose
  fitri: { rx: 0.207, ry: 0.198, rz: 0.227, wide: (_z, Z) => (Z < 0 ? 1 - 0.33 * Math.pow(-Z, 1.55) : 1 - 0.02 * Z) + 0.014 * gs(Z + 0.25, 0.22), rel: (x, z) => -0.021 * gs(x, 0.0125) * gs(z - 0.148, 0.0135) - 0.006 * gs(x, 0.010) * gs(z - 0.175, 0.03) - 0.005 * gs(Math.abs(x) - 0.105, 0.045) * gs(z - 0.128, 0.035) - 0.0035 * gs(x, 0.03) * gs(z - 0.098, 0.014) - 0.007 * gs(x, 0.035) * gs(z - 0.03, 0.024) + 0.004 * gs(Math.abs(x) - 0.078, 0.04) * gs(z - 0.2, 0.035) },
  // pear shape: narrow skull, heavy jowls, fat nose, brow ridge, bags
  penguntit: { rx: 0.2, ry: 0.2, rz: 0.222, wide: (z, Z) => (Z > 0 ? 1 - 0.13 * Math.pow(Z, 1.3) : 1) + 0.2 * gs(z - 0.075, 0.072), rel: (x, z) => { const a = Math.abs(x); return -0.044 * gs(x, 0.027) * gs(z - 0.158, 0.026) - 0.018 * gs(a - 0.03, 0.014) * gs(z - 0.15, 0.015) - 0.016 * gs(x, 0.016) * gs(z - 0.195, 0.035) - 0.013 * gs(a - 0.05, 0.05) * gs(z - 0.25, 0.016) + 0.013 * gs(a - 0.058, 0.026) * gs(z - 0.213, 0.016) - 0.010 * gs(a - 0.062, 0.026) * gs(z - 0.18, 0.011) - 0.016 * gs(a - 0.125, 0.04) * gs(z - 0.105, 0.04) - 0.012 * gs(x, 0.07) * gs(z - 0.092, 0.03) - 0.015 * gs(x, 0.045) * gs(z - 0.03, 0.022); } },
};
const front = (Y: number) => ss(-Y / 0.4);
const drop = (z: number, Y: number, op: number) => -0.03 * op * ss((0.105 - z) / 0.075) * front(Y - 0.15);
const headPt = (K: HK, X: number, Y: number, Z: number, op = 0): number[] => { const z = HC + K.rz * Z, x = K.rx * X * K.wide(z, Z); return [x, K.ry * Y * (Z < 0 ? 1 - 0.1 * Z * Z : 1) + front(Y) * K.rel(x, z), z + drop(z, Y, op)]; };
/** front surface at (x, z) of the closed-mouth head, pushed out by off */
const facePt = (K: HK, x: number, z: number, off = 0, op = 0): number[] => { const Z = Math.max(-0.999, Math.min(0.999, (z - HC) / K.rz)), X = x / (K.rx * K.wide(z, Z)), Y = -Math.sqrt(Math.max(0, 1 - X * X - Z * Z)), p = headPt(K, X, Y, Z, op), n = new V3(X / K.rx, Y / K.ry, Z / K.rz).normalize(); return [p[0] + n.x * off, p[1] + n.y * off, p[2] + n.z * off]; };
/** skull direction (az 0 = front, + = her left; phi from the crown), scaled k about the centre */
const skull = (K: HK, az: number, phi: number, k: number, flat = true): number[] => { const X = Math.sin(phi) * Math.sin(az), Y = -Math.sin(phi) * Math.cos(az), Z = Math.cos(phi), p = flat ? [K.rx * X * K.wide(HC + K.rz * Z, Z), K.ry * Y, HC + K.rz * Z] : headPt(K, X, Y, Z); return [p[0] * k, p[1] * k, HC + (p[2] - HC) * k]; };
const FX = 0.18, FZ0 = -0.005, FZ1 = 0.37, PK = 4200; // painted window of the face (metres) and pixels per metre
const heads = new Map<string, { head: THREE.BufferGeometry; a: THREE.BufferGeometry; b: THREE.BufferGeometry }>();
const headOf = (who: string, op: number) => {
  const q = Math.round(c01(op) * 8), k = `${who}${q}`; let h = heads.get(k); if (h) return h; const K = HEADS[who], o = q / 8;
  const patch = (off: number) => { const g = newGeo(72, 72); fill(g, 72, 72, (u, v) => { const z = lerp(FZ1, FZ0, v), Z = (z - HC) / K.rz, lim = K.rx * K.wide(z, Z) * Math.sqrt(Math.max(0, 1 - Z * Z)) * 0.985, x = Math.max(-lim, Math.min(lim, lerp(-FX, FX, u))); return facePt(K, x, z, off, o); }); const P = g.attributes.uv as THREE.BufferAttribute; for (let j = 0; j <= 72; j++) for (let i = 0; i <= 72; i++) { const z = lerp(FZ1, FZ0, j / 72), Z = (z - HC) / K.rz, lim = K.rx * K.wide(z, Z) * Math.sqrt(Math.max(0, 1 - Z * Z)) * 0.985, x = Math.max(-lim, Math.min(lim, lerp(-FX, FX, i / 72))); P.setXY(j * 73 + i, (x + FX) / (2 * FX), 1 - j / 72); } return g; };
  h = { head: shell(128, 96, (th, v) => headPt(K, Math.sin(v * Math.PI) * Math.sin(th), -Math.sin(v * Math.PI) * Math.cos(th), Math.cos(v * Math.PI), o)), a: patch(0.0012), b: patch(0.0022) }; heads.set(k, h); return h;
};

// ------------------------------------------------------------------ painting. local eye space: x outwards, y DOWN, metres
const useCanvas = () => useMemo(() => { const c = document.createElement('canvas'); c.width = Math.round(2 * FX * PK); c.height = Math.round((FZ1 - FZ0) * PK); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { c, g: c.getContext('2d')!, t, k: '' }; }, []);
const at = (g: G2, x: number, z: number, s: number, fn: () => void) => { g.save(); g.translate((x + FX) * PK, (FZ1 - z) * PK); g.scale(s * PK, PK); g.lineCap = 'round'; g.lineJoin = 'round'; fn(); g.restore(); };
const ell = (g: G2, x: number, y: number, a: number, b: number, c: any, r = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, Math.max(1e-5, a), Math.max(1e-5, b), r, 0, TAU); g.fill(); };
const line = (g: G2, c: string, w: number, p: number[], al = 1) => { g.save(); g.globalAlpha *= al; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); if (p.length === 6) g.quadraticCurveTo(p[2], p[3], p[4], p[5]); else if (p.length === 8) g.bezierCurveTo(p[2], p[3], p[4], p[5], p[6], p[7]); else g.lineTo(p[2], p[3]); g.stroke(); g.restore(); };
const blob = (g: G2, x: number, z: number, a: number, b: number, col: string, al: number, hard = 0) => at(g, x, z, 1, () => { g.scale(1, b / a); const q = g.createRadialGradient(0, 0, a * hard, 0, 0, a); q.addColorStop(0, `rgba(${col},${al})`); q.addColorStop(1, `rgba(${col},0)`); ell(g, 0, 0, a, a, q); });
type Face = CharPose['face'];

const fitriEye = (g: G2, s: number, f: Face, gx: number, gy: number) => at(g, s * 0.079, 0.196, s, () => {
  const e = f.eyes * (1 - 0.1 * c01(f.cheek ?? 0)), ck = c01((f.cheek ?? 0) * 0.6 + (f.smile > 1.1 ? 0.5 : 0)), w = 0.0438, I = '#1b0d10';
  if (e < 0.2 || (f.arc ?? 0) > 0.5) { // closed: soft lash arc (down when blinking, up when laughing)
    const up = (f.arc ?? 0) > 0.5, d = up ? -0.024 : 0.018; line(g, I, 0.0075, [-w, 0.01, 0, 0.01 + d * 1.5, w, 0.006]); for (const q of [0.55, 0.8, 1]) { const x = w * q, y = 0.01 + (up ? -0.012 : 0.01) * (1 - q); line(g, I, 0.0035, [x, y, x + 0.008, y + (up ? -0.004 : 0.008)]); } return;
  }
  const yT = lerp(0.03, -0.0475, Math.min(1.28, e)), yB = lerp(0.031, 0.0405, Math.min(1.15, e)) - 0.008 * ck, ci = lerp(0.024, 0.008, c01(e)), co = lerp(0.02, -0.006, c01(e)); // lids, inner / outer corner
  const top = () => { g.moveTo(-w, ci); g.bezierCurveTo(-w * 0.86, yT * 1.3, w * 0.5, yT * 1.42, w, co); }, path = () => { g.beginPath(); top(); g.bezierCurveTo(w * 0.86, yB * 1.22, -w * 0.62, yB * 1.38, -w, ci); g.closePath(); };
  g.save(); path(); g.fillStyle = '#FFFAF7'; g.fill(); g.clip();
  const ix = s * gx * 0.0085 - 0.0012, iy = 0.001 + gy * 0.007, a = 0.0318, b = 0.0395; const q = g.createLinearGradient(0, iy - b, 0, iy + b); q.addColorStop(0, '#120706'); q.addColorStop(0.45, '#2a120b'); q.addColorStop(0.8, '#472414'); q.addColorStop(1, '#6e4026');
  ell(g, ix, iy, a, b, '#190a08'); ell(g, ix, iy + 0.0006, a - 0.0026, b - 0.003, q); ell(g, ix, iy + 0.021, a * 0.62, b * 0.33, 'rgba(168,104,66,0.4)'); ell(g, ix, iy - 0.002, 0.0135, 0.0185, '#120504');
  for (let i = 0; i < 16; i++) { const t = 0.35 + (i / 15) * 2.44; line(g, '#c08a60', 0.0011, [ix + Math.cos(t) * 0.016, iy + Math.sin(t) * 0.021, ix + Math.cos(t) * 0.025, iy + Math.sin(t) * 0.032], 0.16); }
  const lx = -s; ell(g, ix + lx * 0.0105, iy - 0.0165, 0.0118, 0.0142, '#ffffff', lx * 0.3); ell(g, ix - lx * 0.0125, iy + 0.0155, 0.0056, 0.0068, 'rgba(255,255,255,0.95)'); ell(g, ix - lx * 0.0145, iy - 0.007, 0.0028, 0.0033, 'rgba(255,255,255,0.85)'); // same light side in both eyes
  g.save(); g.translate(0, 0.0095); g.beginPath(); g.moveTo(-w * 1.2, -0.09); g.lineTo(-w, ci - 0.01); g.bezierCurveTo(-w * 0.86, yT * 1.3 - 0.0015, w * 0.5, yT * 1.42 - 0.0015, w, co - 0.01); g.lineTo(w * 1.2, -0.09); g.closePath(); g.fillStyle = 'rgba(70,34,48,0.32)'; g.fill(); g.restore(); // lid shadow
  g.restore();
  // upper lashes: one tapered shape, thin at the nose, thick and winged outside
  g.fillStyle = I; g.beginPath(); top(); g.lineTo(w + 0.0115, co - 0.011); g.bezierCurveTo(w * 0.62, yT * 1.42 - 0.0125, -w * 0.8, yT * 1.3 - 0.0075, -w - 0.0008, ci + 0.0006); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(w * 0.6, yT * 0.78); g.quadraticCurveTo(w * 0.86, yT * 0.86, w * 1.12, yT * 0.86 - 0.007); g.quadraticCurveTo(w * 0.98, yT * 0.6, w * 0.82, yT * 0.5); g.closePath(); g.fill();
  line(g, '#5d2f2c', 0.0022, [w * 0.98, co + 0.004, w * 0.66, yB * 0.98, w * 0.12, yB * 1.02], 0.75); line(g, '#a8644f', 0.002, [-w * 0.62, yT * 1.02 - 0.0085, w * 0.12, yT * 1.18 - 0.0155, w * 0.86, yT * 0.55 - 0.0125], 0.55 * c01(e * 1.2));
});
const fitriBrow = (g: G2, s: number, f: Face) => at(g, s * 0.079, 0.272 + f.browZ * 0.8 + (f.asym ?? 0) * (s > 0 ? 0.008 : -0.003), s, () => { g.rotate(f.browRot * 0.85); g.fillStyle = '#5a3426'; g.beginPath(); g.moveTo(-0.034, 0.0035); g.bezierCurveTo(-0.012, -0.0065, 0.014, -0.0105, 0.043, 0.0035); g.bezierCurveTo(0.016, -0.0035, -0.010, 0.0015, -0.033, 0.0095); g.bezierCurveTo(-0.0375, 0.009, -0.037, 0.0045, -0.034, 0.0035); g.fill(); });

type MS = { W: number; h: number; cy: number; r: number; te: number; to: number; smile: number; sk: number };
/** one open mouth: corners at cy (y down), flat upper lip, round lower lip */
const mouthPath = (g: G2, m: MS) => { const { W, h, cy, r } = m, t = -h * lerp(0.3, 0.75, r), b = h * lerp(1.25, 1.02, r), k = lerp(0.62, 0.9, r); g.beginPath(); g.moveTo(-W, cy + m.sk * 0.5); g.bezierCurveTo(-W * k, t + cy * 0.25, W * k, t + cy * 0.25, W, cy - m.sk); g.bezierCurveTo(W * lerp(0.86, 1, r), b, -W * lerp(0.86, 1, r), b, -W, cy + m.sk * 0.5); g.closePath(); };
const mouthOf = (f: Face, big: number): MS | null => {
  const v = f.vis, up = f.frown > 0.5 ? 0.0045 : -0.0075 * Math.min(1.4, f.smile);
  if (v && v.h > 0.04) return { W: 0.031 * (0.55 + 0.45 * v.w) * (1 - 0.35 * v.r) * big, h: (0.0035 + 0.027 * v.h) * big, cy: up * 0.45 * (1 - v.r) * big, r: v.r, te: v.te, to: v.to, smile: f.smile, sk: 0 };
  if (!v && f.open > 0.06) { const o = Math.min(1.2, f.open); return { W: (f.round > 0.5 ? 0.016 + 0.004 * o : 0.026 + 0.009 * Math.min(1.2, f.smile) + 0.006 * o) * big, h: (0.006 + (f.round > 0.5 ? 0.017 : 0.024) * o) * big, cy: f.round > 0.5 ? 0 : up * big, r: f.round > 0.5 ? 1 : 0.1, te: f.round > 0.5 ? 0.2 : 1, to: 1, smile: f.smile, sk: 0 }; }
  return null;
};
const fitriMouth = (g: G2, f: Face) => at(g, 0, 0.094, 1, () => {
  const m = mouthOf(f, 1), lip = '#DE7F83', dk = '#8a3540';
  if (m) {
    g.save(); g.translate(0, 0.002); mouthPath(g, { ...m, W: m.W + 0.0035, h: m.h + 0.0042 }); g.fillStyle = lip; g.fill(); mouthPath(g, m); g.fillStyle = '#6d2530'; g.fill(); g.clip();
    if (m.to > 0.3 && m.h > 0.012) ell(g, 0, m.h * 0.86, m.W * 0.62, m.h * 0.48, '#EE8D92'); if (m.te > 0.25 && m.h > 0.008) { g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(-m.W * 0.86, m.cy * 0.7 - 0.02); g.lineTo(m.W * 0.86, m.cy * 0.7 - 0.02); g.quadraticCurveTo(m.W * 0.7, -m.h * 0.12 + 0.0052, 0, -m.h * 0.12 + 0.0062); g.quadraticCurveTo(-m.W * 0.7, -m.h * 0.12 + 0.0052, -m.W * 0.86, m.cy * 0.7 - 0.02); g.fill(); } g.restore(); return;
  }
  const sm = f.vis ? Math.min(0.6, f.smile) : f.smile, fr = f.frown > 0.5, W = fr ? 0.0205 : 0.0245 + 0.0065 * Math.min(1.4, sm), c = fr ? 0.0055 : -0.0085 * Math.min(1.4, sm), mid = fr ? -0.001 : 0.0055 * Math.min(1.4, sm);
  g.fillStyle = lip; g.beginPath(); g.moveTo(-W * 0.86, c * 0.8); g.quadraticCurveTo(-W * 0.4, mid - 0.0085, 0, mid - 0.0045); g.quadraticCurveTo(W * 0.4, mid - 0.0085, W * 0.86, c * 0.8); g.quadraticCurveTo(W * 0.5, mid + 0.0135, 0, mid + 0.0138); g.quadraticCurveTo(-W * 0.5, mid + 0.0135, -W * 0.86, c * 0.8); g.fill(); ell(g, -0.004, mid + 0.0066, 0.006, 0.0018, 'rgba(255,235,232,0.75)');
  line(g, dk, 0.0033, [-W, c, -W * 0.45, mid * 1.45 + 0.0008, W * 0.45, mid * 1.45 + 0.0008, W, c]); if (!fr) { line(g, dk, 0.0024, [-W - 0.0018, c - 0.0022, -W + 0.001, c + 0.0024], 0.7); line(g, dk, 0.0024, [W + 0.0018, c - 0.0022, W - 0.001, c + 0.0024], 0.7); }
});
const drawFitri = (g: G2, f: Face, gx: number, gy: number) => { for (const s of [1, -1]) { fitriEye(g, s, f, gx, gy); fitriBrow(g, s, f); } fitriMouth(g, f); };
const fitriSkin = () => ctex('h3skF', Math.round(2 * FX * PK), Math.round((FZ1 - FZ0) * PK), (g, w, h) => { g.clearRect(0, 0, w, h); for (const s of [1, -1]) { blob(g, s * 0.113, 0.136, 0.044, 0.026, '255,104,112', 0.62); at(g, s * 0.113, 0.138, s, () => { for (const q of [-0.009, 0, 0.009]) line(g, '#ea6f78', 0.002, [q + 0.0022, -0.004, q - 0.0022, 0.004], 0.42); }); } blob(g, 0, 0.140, 0.017, 0.009, '214,112,92', 0.42); blob(g, -0.003, 0.153, 0.0062, 0.0052, '255,255,255', 0.8, 0.25); });

const TEETH = ['#d8bf72', '#c4a552', '#e2d08f', '#a98238', '#d2b765', '#dcc67c', '#bd9a47', '#cdb263'];
const stalkEye = (g: G2, s: number, f: Face, gx: number, gy: number) => at(g, s * 0.058, 0.209, s, () => {
  const e = f.eyes, w = 0.0265 * (1 + 0.1 * c01(e - 1)), yT = -0.0165 * Math.min(1.7, e), yB = 0.0135 * lerp(0.5, 1, c01(e)) + 0.004 * c01(e - 1), lk = '#2c1610';
  // greasy dark skin of the socket, moves with the lid
  g.fillStyle = 'rgba(92,44,40,0.34)'; g.beginPath(); g.ellipse(0, -0.004, w * 1.3, 0.0275, 0, 0, TAU); g.fill();
  if (e < 0.18) { line(g, lk, 0.0048, [-w, 0.002, 0, 0.0115, w, 0.004]); line(g, lk, 0.0022, [-w * 0.8, -0.007, 0, -0.012, w, -0.004], 0.6); return; }
  const path = () => { g.beginPath(); g.moveTo(-w, 0.004); g.bezierCurveTo(-w * 0.55, yT * 1.33, w * 0.6, yT * 1.33, w, 0.0005); g.bezierCurveTo(w * 0.6, yB * 1.33, -w * 0.5, yB * 1.33, -w, 0.004); g.closePath(); };
  g.save(); path(); g.fillStyle = '#E4DAB0'; g.fill(); g.clip(); for (let i = 0; i < 9; i++) { const q = i % 2 ? 1 : -1, y = (hr(i) - 0.5) * 0.018; line(g, '#b8382c', 0.0009, [q * w, y, q * w * 0.75, y + 0.003 * (hr(i + 3) - 0.5), q * w * (0.42 + 0.14 * hr(i + 6)), y * 0.7], 0.75); }
  const ix = s * gx * 0.0075 - 0.001, iy = gy * 0.005 + (e > 1.3 ? 0 : -0.001), a = e > 1.4 ? 0.0074 : 0.0098; ell(g, ix, iy, a, a * 1.04, '#22130a'); ell(g, ix, iy, a * 0.8, a * 0.82, '#5b4121'); ell(g, ix, iy, a * 0.45, a * 0.47, '#0b0503'); ell(g, ix - s * 0.003, iy - 0.0034, 0.0021, 0.0021, '#fffbe6'); g.fillStyle = 'rgba(50,20,20,0.3)'; g.fillRect(-w, yT * 1.1, 2 * w, 0.006); g.restore();
  line(g, lk, 0.0046, [-w, 0.004, -w * 0.55, yT * 1.33, w * 0.6, yT * 1.33, w * 1.06, 0.002]); line(g, '#7a3a34', 0.0024, [-w, 0.005, -w * 0.5, yB * 1.36, w * 0.6, yB * 1.36, w, 0.002]); line(g, '#4a241c', 0.0024, [-w * 0.95, yT * 0.8 - 0.005, 0, yT * 1.15 - 0.0085, w * 1.12, yT * 0.3 - 0.0045], 0.7);
});
const stalkBrow = (g: G2, s: number, f: Face) => at(g, s * 0.058, 0.247 + f.browZ * 0.8 + (f.asym ?? 0) * (s > 0 ? 0.008 : -0.003) + (s > 0 ? 0.007 * (f.skew ?? 0) : 0), s, () => { g.rotate(f.browRot * 0.8); g.fillStyle = 'rgba(38,24,18,0.55)'; g.beginPath(); g.ellipse(0.0, 0, 0.034, 0.0052, -0.05, 0, TAU); g.fill(); for (let i = 0; i < 46; i++) { const x = -0.04 + 0.08 * hr(i + s * 40), y = -0.004 + 0.009 * hr(i + 9) - 0.05 * x; line(g, '#21150f', 0.0019, [x, y + 0.003, x + 0.006 + 0.003 * hr(i + 5), y - 0.0055 * (0.4 + hr(i + 2))], 0.85); } });
const stalkTeeth = (g: G2, W: number, y: number, len: number, bot = false) => { let x = -W * 0.94; for (let i = 0; x < W * 0.94; i++) { const w = (0.0105 + 0.0062 * hr(i + (bot ? 31 : 17))) * (Math.abs(x) > W * 0.6 ? 0.8 : 1), h = len * (0.72 + 0.5 * hr(i + 5)), gap = i === (bot ? 2 : 6); g.save(); g.translate(x + w / 2, y); g.rotate((hr(i + 23) - 0.5) * 0.4); if (!gap) { g.fillStyle = TEETH[(i + (bot ? 3 : 0)) % 8]; g.strokeStyle = '#5a3a18'; g.lineWidth = 0.0013; g.beginPath(); g.roundRect(-w * 0.47, bot ? -h : -0.004, w * 0.94, h + 0.004, 0.003); g.fill(); g.stroke(); ell(g, 0, bot ? -0.002 : 0.001, w * 0.4, 0.0022, 'rgba(110,66,20,0.5)'); } g.restore(); x += w * 0.97; } };
const stalkMouth = (g: G2, f: Face) => at(g, 0, 0.092, 1, () => {
  let m = mouthOf(f, 1.55); const grin = !m && !f.vis && f.frown < 0.5 && f.smile > 0.7, dk = '#4a1c18', lip = '#9c5348';
  if (m && f.open > 1 && !f.vis) m = { ...m, W: 0.058, h: 0.046, cy: 0.006, te: 1 }; else if (m && f.open > 0.5 && f.frown > 0.5 && !f.vis) m = { ...m, W: 0.045, h: 0.027, cy: 0.009, te: 1 };
  if (grin) { // slimy grin: parted lips, one corner pulled up, crooked yellow teeth
    const W = 0.058 + 0.007 * Math.min(1.4, f.smile), k = 0.006 * (f.skew ?? 0), c = -0.0145 * Math.min(1.35, f.smile), P = (o: number) => { g.beginPath(); g.moveTo(-W - o, c + k); g.bezierCurveTo(-W * 0.5, 0.008 - o, W * 0.45, 0.008 - o, W + o, c - k * 1.6); g.bezierCurveTo(W * 0.62, 0.031 + o, -W * 0.62, 0.031 + o, -W - o, c + k); g.closePath(); };
    P(0.0042); g.fillStyle = lip; g.fill(); g.save(); P(0); g.fillStyle = '#3c100f'; g.fill(); g.clip(); g.save(); g.translate(0, 0.001); let x = -W * 0.93; for (let i = 0; x < W * 0.93; i++) { const w = 0.0112 + 0.0064 * hr(i + 17), u = (x + w / 2) / W, y0 = lerp(0.0035, c * 0.8, u * u) - k * u, h = 0.0165 * (0.75 + 0.5 * hr(i + 5)) * (1 - 0.35 * u * u); g.save(); g.translate(x + w / 2, y0); g.rotate((hr(i + 23) - 0.5) * 0.42 - u * 0.25); if (i !== 6) { g.fillStyle = TEETH[i % 8]; g.strokeStyle = '#5a3a18'; g.lineWidth = 0.0014; g.beginPath(); g.roundRect(-w * 0.47, -0.004, w * 0.94, h + 0.004, 0.0032); g.fill(); g.stroke(); ell(g, 0, 0.0005, w * 0.42, 0.0024, 'rgba(110,66,20,0.5)'); } g.restore(); x += w * 0.97; } g.restore(); g.restore();
    P(0); g.strokeStyle = dk; g.lineWidth = 0.0022; g.stroke(); line(g, dk, 0.003, [W + 0.003, c - k * 1.6 - 0.006, W + 0.0085, c - k, W + 0.004, c + 0.007], 0.8); line(g, dk, 0.003, [-W - 0.003, c + k - 0.006, -W - 0.0085, c + k, -W - 0.004, c + k + 0.007], 0.8); return;
  }
  if (m) { mouthPath(g, { ...m, W: m.W + 0.0045, h: m.h + 0.005 }); g.fillStyle = lip; g.fill(); g.strokeStyle = dk; g.lineWidth = 0.0018; g.stroke(); g.save(); mouthPath(g, m); g.fillStyle = '#35090b'; g.fill(); g.clip(); if (m.h > 0.02) { ell(g, 0, m.h * 0.8, m.W * 0.6, m.h * 0.36, '#a8484a'); line(g, '#7c2c30', 0.0016, [0, m.h * 0.6, 0, m.h * 0.95], 0.8); } if (m.te > 0.25 && m.h > 0.01) stalkTeeth(g, m.W, m.cy * 0.45 - m.h * 0.2, Math.min(0.0165, m.h * 0.52)); if (m.h > 0.034) stalkTeeth(g, m.W * 0.7, m.h * 0.93, 0.0105, true); g.restore(); return; }
  const fr = f.frown > 0.5, W = 0.045, c = fr ? 0.012 : -0.006 * Math.min(1, f.smile), mid = fr ? -0.004 : 0.004; // closed, sagging
  g.fillStyle = lip; g.beginPath(); g.moveTo(-W * 0.9, c); g.quadraticCurveTo(-W * 0.4, mid - 0.010, 0, mid - 0.0055); g.quadraticCurveTo(W * 0.4, mid - 0.010, W * 0.9, c); g.quadraticCurveTo(W * 0.4, mid + 0.0195, 0, mid + 0.0175); g.quadraticCurveTo(-W * 0.4, mid + 0.0195, -W * 0.9, c); g.fill();
  line(g, dk, 0.0036, [-W, c, -W * 0.4, mid - (fr ? 0.002 : -0.003), W * 0.4, mid - (fr ? 0.002 : -0.003), W, c]); if (fr) { line(g, dk, 0.0026, [-W - 0.001, c, -W - 0.004, c + 0.013], 0.65); line(g, dk, 0.0026, [W + 0.001, c, W + 0.004, c + 0.013], 0.65); }
});
const drawStalker = (g: G2, f: Face, gx: number, gy: number) => { for (const s of [1, -1]) { stalkEye(g, s, f, gx, gy); stalkBrow(g, s, f); } if (f.browRot < -0.22) for (const s of [1, -1]) at(g, s * 0.013, 0.244, s, () => line(g, '#5a2c20', 0.003, [0, 0.013, -0.004, 0, 0.001, -0.013], 0.75)); stalkMouth(g, f); };
const stalkSkin = () => ctex('h3skP', Math.round(2 * FX * PK), Math.round((FZ1 - FZ0) * PK), (g, w, h) => {
  g.clearRect(0, 0, w, h);
  blob(g, 0, 0.158, 0.05, 0.032, '176,62,46', 0.42); for (const s of [1, -1]) { blob(g, s * 0.12, 0.135, 0.05, 0.034, '168,66,48', 0.34); blob(g, s * 0.060, 0.181, 0.036, 0.017, '86,40,62', 0.72); }
  for (const s of [1, -1]) at(g, s * 0.060, 0.184, s, () => { line(g, '#4f2632', 0.0034, [-0.027, -0.002, 0, 0.017, 0.031, -0.004], 0.85); line(g, '#4f2632', 0.0022, [-0.02, 0.009, 0.002, 0.021, 0.026, 0.008], 0.6); line(g, '#e2b28c', 0.003, [-0.018, -0.004, 0.002, 0.008, 0.022, -0.004], 0.4); });
  for (const s of [1, -1]) at(g, s * 0.047, 0.142, s, () => line(g, '#5a2c1e', 0.0036, [-0.006, -0.004, 0.017, 0.006, 0.031, 0.038], 0.62)); // smile folds
  for (const [z, a] of [[0.29, 0.075], [0.31, 0.065], [0.328, 0.05]]) at(g, 0.004, z, 1, () => line(g, '#6e3a26', 0.0026, [-a, 0.003, 0, -0.007, a, 0.002], 0.45));
  for (let i = 0; i < 5200; i++) { const x = (hr(i) - 0.5) * 0.35, z = 0.0 + 0.155 * hr(i + 0.37), a = Math.abs(x); if ((x / 0.056) ** 2 + ((z - 0.09) / 0.02) ** 2 < 1.05 || (a < 0.05 && z > 0.135) || z > 0.085 + 0.45 * a) continue; const p = Math.sin(x * 61 + 1.3) * Math.sin(z * 83 + x * 20) + 0.35 * Math.sin(x * 140 + z * 120); if (p < -0.12) continue; at(g, x, z, 1, () => line(g, '#1c130e', 0.0009 + 0.0005 * hr(i + 4), [0, 0, 0.0018 * (hr(i + 8) - 0.5), 0.0022 + 0.0024 * hr(i + 6)], 0.6)); }
  for (const [x, z, r] of [[-0.098, 0.27, 0.0052], [0.112, 0.118, 0.0058], [0.07, 0.3, 0.0044], [-0.13, 0.15, 0.0046], [0.022, 0.05, 0.0045]]) { blob(g, x, z, r * 2, r * 2, '186,40,34', 0.7); blob(g, x, z, r * 0.7, r * 0.7, '246,226,170', 0.95, 0.4); }
  at(g, -0.09, 0.122, 1, () => { ell(g, 0, 0, 0.0075, 0.0068, '#3a1f16'); ell(g, -0.002, -0.002, 0.0024, 0.002, 'rgba(190,130,100,0.8)'); line(g, '#120a07', 0.0011, [0.001, 0, 0.007, 0.006, 0.006, 0.017]); });
  // grease
  for (const [x, z, a, b, al] of [[-0.062, 0.334, 0.046, 0.016, 0.6], [0.05, 0.322, 0.02, 0.008, 0.42], [-0.006, 0.168, 0.0135, 0.0105, 0.85], [-0.112, 0.156, 0.022, 0.0095, 0.55], [0.118, 0.158, 0.015, 0.0065, 0.42], [-0.012, 0.043, 0.018, 0.008, 0.42]]) blob(g, x, z, a, b, '255,246,222', al, 0.35);
});
const FaceOn: React.FC<{ who: string; f: Face }> = ({ who, f }) => {
  const op = f.vis ? f.vis.h * 0.7 : f.open, G = headOf(who, op), cv = useCanvas(), r = (v: number, n = 100) => Math.round(v * n) / n;
  const gx = r(f.eyeOff[0] / 0.012, 20), gy = r(-f.eyeOff[1] / 0.01, 20) * 0.7;
  const q: Face = { ...f, eyes: r(f.eyes), browZ: r(f.browZ, 1500), browRot: r(f.browRot), smile: r(f.smile, 40), open: r(f.open, 40), cheek: r(f.cheek ?? 0, 30), asym: r(f.asym ?? 0, 40), skew: r(f.skew ?? 0, 30), vis: f.vis ? { h: r(f.vis.h, 50), w: r(f.vis.w, 40), r: r(f.vis.r, 30), te: r(f.vis.te, 20), to: r(f.vis.to, 20) } : null };
  const k = JSON.stringify([q.eyes, q.browZ, q.browRot, q.smile, q.frown, q.open, q.round, q.cheek, q.asym, q.skew, q.arc, q.vis, gx, gy]);
  if (cv.k !== k) { cv.g.clearRect(0, 0, cv.c.width, cv.c.height); (who === 'fitri' ? drawFitri : drawStalker)(cv.g, q, gx, gy); cv.k = k; cv.t.needsUpdate = true; }
  const m = useMemo(() => { const a = T3('#ffffff', { map: who === 'fitri' ? fitriSkin() : stalkSkin(), key: `sk${who}`, rim: 0 }); a.transparent = true; a.depthWrite = false; a.polygonOffset = true; a.polygonOffsetFactor = -1; const b = new THREE.MeshToonMaterial({ map: cv.t, emissiveMap: cv.t, emissive: '#ffffff', emissiveIntensity: who === 'fitri' ? 0.3 : 0.12, gradientMap: toonGradient(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); return { a, b }; }, [who]);
  return <><Mo g={G.head} m={T3(SKIN[who])} ol={0.01} rc={false} /><mesh geometry={G.a} material={m.a} renderOrder={2} /><mesh geometry={G.b} material={m.b} renderOrder={3} /></>;
};
const SKIN: Record<string, string> = { fitri: '#FFC394', penguntit: '#C9966C' };

// ------------------------------------------------------------------ Fitri's hair
const HF = HEADS.fitri, HAIR = () => T3('#ffffff', { map: hairTex('#3b2119', '#1c0d0a', '#7a4a35'), key: 'hF', rim: 0.16 });
const phiOf = (z: number) => Math.acos(Math.max(-1, Math.min(1, (z - HC) / HF.rz)));
const CAP = shell(120, 40, (th, v) => { const a = Math.abs(th > Math.PI ? th - TAU : th), m = rows([[0, 0.98], [0.7, 1.04], [1.05, 1.3], [1.35, 1.75], [1.8, 1.95], [Math.PI, 2.05]], a)[1], ph = Math.max(0.0001, v) * m, k = 1.07 + 0.004 * Math.sin(th * 26) * Math.sin(ph) + 0.014 * gs(ph - 0.75, 0.5); return skull(HF, th, ph, k); });
/** fringe: one combed sheet, pointed soft tips above the brows, longer at the temples */
const TIPS = [-1.32, -1.02, -0.72, -0.5, -0.2, 0.02, 0.3, 0.5, 0.78, 1.04, 1.32], DEEP = [0.022, 0.026, 0.016, 0.024, 0.015, 0.024, 0.016, 0.025, 0.02, 0.022];
const FRINGE = fill(newGeo(260, 44), 260, 44, (u, v) => {
  const az = lerp(-1.3, 1.3, u); let i = 0; while (i < TIPS.length - 2 && az > TIPS[i + 1]) i++; const t = c01((az - TIPS[i]) / (TIPS[i + 1] - TIPS[i])), md = 0.72, sc = t < md ? 1 - t / md : (t - md) / (1 - md); // tips lean to her left; 0 = tip, 1 = parting between two locks
  const zt = lerp(0.284, 0.165, ss((Math.abs(az) - 0.45) / 0.85)) + DEEP[i] * (1 - Math.pow(1 - sc, 1.7)), ph = lerp(0.12, phiOf(zt), v), w = v * v, k = 1.094 + 0.012 * (1 - sc * sc) * ss(v * 1.8) - 0.012 * w * sc + 0.012 * Math.sin(v * Math.PI);
  return skull(HF, az - 0.05 * (1 - w), ph, k);
}, false);
const CLIP = [0.302, 0.328].map((z, i) => rodM(skull(HF, 0.86 + i * 0.03, phiOf(z), 1.128), skull(HF, 1.2 + i * 0.03, phiOf(z - 0.028), 1.128), 0.0085));
type Lock = { rest: Float32Array; w: Float32Array; nu: number; nv: number };
const REST = new THREE.Matrix4().makeTranslation(0, 0, 0.565).multiply(new THREE.Matrix4().makeScale(1.14, 1.14, 1.14));
const lockOf = (nu: number, nv: number, fn: Fn): Lock => { const rest = new Float32Array((nu + 1) * (nv + 1) * 3), w = new Float32Array((nu + 1) * (nv + 1)); for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = fn(i / nu, j / nv), k = j * (nu + 1) + i; rest.set(p, k * 3); w[k] = ss((0.03 - p[2]) / 0.16); } return { rest, w, nu, nv }; };
//               z      cx     cy     half width, thickness, direction of the broad axis (deg: 90 = along y)
const SIDE = [[-0.335, 0.150, -0.146, 0.004, 0.004, 6], [-0.30, 0.151, -0.149, 0.022, 0.012, 8], [-0.2, 0.156, -0.152, 0.032, 0.016, 12], [-0.1, 0.165, -0.142, 0.037, 0.02, 24], [-0.02, 0.182, -0.108, 0.043, 0.024, 45], [0.08, 0.2, -0.064, 0.053, 0.026, 68], [0.2, 0.21, -0.036, 0.066, 0.025, 80], [0.3, 0.184, -0.03, 0.062, 0.02, 86], [0.36, 0.145, -0.02, 0.045, 0.01, 90]];
const sideLock = (q: number, end: number, out = 0, slim = 1) => lockOf(28, 60, (u, v) => { const z = lerp(0.36, end, v), [, cx, cy, hw, tk, an] = rows(SIDE, z), a = u * TAU, d = (an * Math.PI) / 180, c = Math.cos(a) * hw * slim, s = Math.sin(a) * tk * slim * (1 + 0.1 * Math.cos(a * 5)); const ou = out * ss((0.12 - z) / 0.16); return [q * (cx - 0.018 * (1 - slim) / 0.2 * ss((0.3 - z) / 0.15) - 0.032 * ou + c * Math.cos(d) + s * Math.sin(d)), cy - 0.052 * ou + c * Math.sin(d) - s * Math.cos(d), z]; });
//             z     half width, y front, y back
const BACK = [[-0.29, 0.13, 0.128, 0.166], [-0.2, 0.166, 0.126, 0.186], [-0.1, 0.182, 0.11, 0.2], [-0.03, 0.19, 0.03, 0.208], [0.05, 0.204, -0.045, 0.217], [0.15, 0.216, -0.04, 0.224], [0.24, 0.207, -0.02, 0.214], [0.3, 0.176, -0.01, 0.186], [0.35, 0.12, -0.01, 0.14]];
const backHair = (end: number) => lockOf(96, 44, (u, v) => { const th = u * TAU, tip = 0.02 * Math.abs(Math.sin(th * 3.5 + 0.6)) * ss((v - 0.7) / 0.3), z = lerp(0.34, end, Math.min(1, v / 0.96)) + tip, [, a, f, b] = rows(BACK, z), k = v > 0.96 ? 1 - ((v - 0.96) / 0.04) * 0.97 : 1, q = sup(th, a * k, ((b - f) / 2) * k, lerp(2.6, 2.05, ss((z - 0.02) / 0.16))), st = 1 + 0.012 * Math.sin(th * 22); return [q[0] * st, (f + b) / 2 + q[1] * st, z]; });
const LK: Record<string, Lock> = { sL: sideLock(1, -0.335), sR: sideLock(-1, -0.335), bk: backHair(-0.29), sLo: sideLock(1, -0.335, 1), sRo: sideLock(-1, -0.335, 1), sLh: sideLock(1, -0.335, 1, 0.8), sRh: sideLock(-1, -0.335, 1, 0.8), bks: backHair(0.06), bkh: backHair(-0.02) };
/** hair volume that follows the head at the top and the chest at the tips */
const Strand: React.FC<{ k: string; H: M4; B: M4 }> = ({ k, H, B }) => {
  const L = LK[k], g = useSurf(L.nu, L.nv), BR = B.clone().multiply(REST), a = new V3(), b = new V3();
  fill(g, L.nu, L.nv, (u, v) => { const i = Math.round(v * L.nv) * (L.nu + 1) + Math.round(u * L.nu), r = L.rest; a.set(r[i * 3], r[i * 3 + 1], r[i * 3 + 2]); b.copy(a).applyMatrix4(BR); a.applyMatrix4(H).lerp(b, L.w[i]); return [a.x, a.y, a.z]; }, true, k.startsWith('sL'));
  return <Mo g={g} m={HAIR()} ol={0.008} />;
};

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
export type RainOpt = { hood?: number; open?: number; len?: number; k?: number; hs?: number; hz?: number; hide?: number };
/** hood up: cut-open egg round the head (head frame); hide = brim pulled over the face */
const hoodG = new Map<string, THREE.BufferGeometry>();
const hoodOf = (hide: number, part: 'main' | 'rim') => { const k = `${hide}${part}`; let g = hoodG.get(k); if (!g) { const f0 = lerp(1.06, 0.86, hide); g = fill(newGeo(80, part === 'main' ? 40 : 6), 80, part === 'main' ? 40 : 6, (u, v) => { const a = u * TAU, ph = part === 'main' ? lerp(f0, Math.PI, v) : lerp(f0 - 0.012, f0 + 0.1, v), q = part === 'main' ? 1 : 1.02, r = Math.sin(ph) * q, up = Math.max(0, Math.cos(a)), dn = Math.max(0, -Math.cos(a)), y = -Math.cos(ph); return [Math.sin(a) * r * (0.276 + 0.006 * dn), 0.036 - 0.05 * hide + y * 0.292 - (0.02 + 0.075 * hide) * up * up * gs(ph - f0, 0.5) + 0.03 * dn * gs(ph - f0, 0.4), 0.215 + Math.cos(a) * r * (0.297 + 0.005 * up) - 0.17 * hide * up * gs(ph - f0, 0.45) + 0.02 * up * Math.sin(ph)]; }, true, true); hoodG.set(k, g); } return g; };
/** hood down: soft pouch lying on the back, open towards the neck */
const HOODDN = shell(72, 36, (th, v) => { const ph = v * Math.PI, r = Math.sin(ph), bk = 0.5 - 0.5 * Math.cos(th), k = bk * bk; return [Math.sin(th) * r * lerp(0.165, 0.2, bk), 0.03 - Math.cos(th) * r * lerp(0.085, 0.255, bk), 0.53 + Math.cos(ph) * (0.045 + 0.02 * k) - 0.15 * k * r * r * r + 0.02 * k * Math.sin(ph * 2)]; });
const HOODIN = shell(48, 12, (th, v) => { const bk = 0.5 - 0.5 * Math.cos(th); return [Math.sin(th) * (0.078 + 0.075 * v), 0.03 - Math.cos(th) * (0.072 + lerp(0.03, 0.12, bk) * v), 0.548 + 0.05 * v - 0.036 * v * v - 0.03 * bk * v * v]; });
export const Raincoat: React.FC<{ l: Mats; q: RainOpt }> = ({ l, q }) => {
  const k = q.k ?? 1, len = q.len ?? 0.5, op = c01(q.open ?? 0), y = T3(YEL, { rim: 0.2, warm: true }), y2 = T3(YEL2, { rim: 0.1, warm: true }), inn = T3('#B8760A', { side: THREE.BackSide, rim: 0, warm: true }), sn = T3('#FFF6DC');
  const S: Spec = { n: 3, up: [[0, 0.232, 0.176], [0.2, 0.236, 0.172], [0.36, 0.25, 0.165], [0.45, 0.25, 0.156], [0.505, 0.205, 0.14], [0.54, 0.13, 0.112], [0.556, 0.1, 0.1]].map((r) => [r[0], r[1] * k, r[2] * k]), A: (s) => (0.232 + 0.05 * s) * k, B: (s) => (0.176 + 0.045 * s) * k, len: () => len, max: len, fold: (th, s) => s * 0.035 * Math.sin(th * 7 + 0.5) };
  const E = cloth(l, S), o = (t: number) => op * lerp(0.28, 0.62, ss(t / 1.2)) , B = worldOf(l, 'breath'), H = worldOf(l, 'head'), pos = (th: number, t: number, off: number) => E(th, t, off) as any;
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
    </> : <N m={B}><group scale={[k, k, 1]}><Mo g={HOODDN} m={y} ol={0.008} /><Mo g={HOODIN} m={y2} ol={0.004} /></group></N>}
  </>;
};

// ------------------------------------------------------------------ the narrator's coat on Fitri: far too big, collar up, hem on the floor
const CO = '#343a47', CO2 = '#1f232c';
const Bigcoat: React.FC<{ l: Mats }> = ({ l }) => {
  const m = T3(CO, { rim: 0.3 }), d = T3(CO2, { rim: 0.24, side: THREE.DoubleSide }), inn = T3('#141820', { side: THREE.BackSide, rim: 0 }), st = T3('#AEBBCB'), B = worldOf(l, 'breath');
  const S: Spec = { n: 3, up: [[0, 0.232, 0.168], [0.13, 0.226, 0.162], [0.3, 0.27, 0.176], [0.41, 0.312, 0.178], [0.47, 0.302, 0.166], [0.512, 0.232, 0.15], [0.545, 0.16, 0.135]], A: (s) => 0.232 + 0.125 * s, B: (s) => 0.168 + 0.16 * s, len: (th) => lerp(0.7, 0.96, ss((Math.PI - Math.abs(th - Math.PI)) / Math.PI * 1.15)), max: 0.96, drag: true, fold: (th, s) => s * (0.06 * Math.sin(th * 7 + 0.6) + 0.025 * Math.sin(th * 13)) };
  const E = cloth(l, S), o = (t: number) => (t < 0.72 ? lerp(0.62, 0.07, ss(t / 0.72)) : t < 1.1 ? 0.07 : lerp(0.07, 0.8, Math.pow(c01((t - 1.1) / 0.9), 0.9)));
  const col = useMemo(() => fill(newGeo(60, 12), 60, 12, (u, v) => { const a = lerp(0.72, TAU - 0.72, u), bk = 0.5 - 0.5 * Math.cos(a), w = 1 - v, r = lerp(0.15, 0.292, Math.pow(w, 0.6)); const q = sup(a, r * 1.03, r * 0.98, 2.2); return [q[0], q[1] + 0.012 + 0.012 * bk * w, 0.5 + w * (0.09 + 0.125 * bk)]; }), []);
  return <>
    <Garb E={E} o={o} m={m} mi={inn} nu={140} nv={96} ol={0.008} />
    {[1, -1].map((s) => <Garb key={s} E={E} a={(t) => { const w = 0.46 * Math.sin(Math.PI * Math.min(1, 0.16 + (t / 0.72) * 0.84)); return s > 0 ? [o(t) - 0.02, o(t) + w] : [TAU - o(t) - w, TAU - o(t) + 0.02]; }} m={d} off={0.012} t0={0.02} t1={0.72} nu={12} nv={30} ol={0.005} />)}
    {[0.78, 0.98].flatMap((t) => [1, -1].map((s) => <Mo key={`${t}${s}`} g={S1} m={st} ol={0.003} s={0.0125} p={E(s > 0 ? 0.24 : TAU - 0.24, t, 0.006)} sh={false} />))}
    {(['L', 'R'] as const).map((s) => <Sleeve key={s} l={l} s={s} from={0.16} R={[0.08, 0.11, 0.116, 0.104, 0.096, 0.094, 0.092, 0.098]} end={0.335} m={m} cuff={T3(CO2, { rim: 0.24 })} />)}
    <N m={B}><Mo g={col} m={d} ol={0.007} /></N>
  </>;
};

// ------------------------------------------------------------------ Fitri: body and uniform
const BF = [[-0.05, 0.176, 0.118], [0.05, 0.172, 0.114], [0.16, 0.178, 0.117], [0.3, 0.196, 0.123], [0.42, 0.219, 0.126], [0.48, 0.219, 0.12], [0.518, 0.182, 0.106], [0.54, 0.11, 0.08], [0.549, 0.05, 0.05]];
const TOPF = shell(80, 60, (th, v) => { const z = lerp(0.549, -0.05, v), [, a, b] = rows(BF, z), q = sup(th, a, b, 3.4); return [q[0], q[1], z]; });
const onF = (x: number, z: number, off = 0.004) => { const [, a, b] = rows(BF, z); return -b * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x) / a, 3.4)), 1 / 3.4) - off; };
const ribbon = (nu: number, nv: number, x0: (v: number) => number, x1: (v: number) => number, z0: number, z1: number, off: number) => fill(newGeo(nu, nv), nu, nv, (u, v) => { const z = lerp(z0, z1, v), x = lerp(x0(v), x1(v), u); return [x, onF(x, z, off), z]; });
const TIE = ribbon(8, 30, (v) => -lerp(0.0135, 0.029, Math.min(1, v / 0.86)) * (v > 0.86 ? 1 - (v - 0.86) / 0.142 : 1), (v) => lerp(0.0135, 0.029, Math.min(1, v / 0.86)) * (v > 0.86 ? 1 - (v - 0.86) / 0.142 : 1), 0.47, 0.16, 0.0085);
const PLACK = ribbon(4, 30, () => -0.016, () => 0.016, 0.5, 0.05, 0.003);
const POCK = ribbon(8, 8, () => 0.07, () => 0.135, 0.37, 0.3, 0.0045), POCKT = ribbon(8, 3, () => 0.068, () => 0.137, 0.376, 0.36, 0.0065);
const COLS = [0, 1].map((e) => [1, -1].map((s) => fill(newGeo(24, 10), 24, 10, (u, v) => { const x = lerp(0.004 - 0.003 * e, 0.112 + 0.004 * e, u), w = 0.0075 * e + (u < 0.55 ? lerp(0.034, 0.108, u / 0.55) : lerp(0.108, 0.014, Math.pow((u - 0.55) / 0.45, 0.75))), z = 0.536 - 0.004 * u - v * w; return [s * x, onF(Math.min(x, 0.1), Math.min(z, 0.531), 0.0145 - 0.003 * v - 0.004 * e) + 0.075 * Math.pow(u, 3), z + 0.01 * u * (1 - v)]; }, false, s < 0)));
const STR = [1, -1].map((s) => fill(newGeo(4, 40), 4, 40, (u, v) => { const c = [[0, 0.118, 0.15, 0.43], [0.18, 0.12, 0.07, 0.535], [0.3, 0.122, -0.02, 0.553], [0.45, 0.127, -0.125, 0.5], [0.68, 0.138, -0.141, 0.34], [0.8, 0.158, -0.128, 0.25], [0.88, 0.186, -0.085, 0.19], [0.94, 0.194, -0.01, 0.16], [1, 0.186, 0.1, 0.14]], [, x, y, z] = rows(c, v), k = ss((v - 0.72) / 0.16); return [s * (x + (u - 0.5) * 0.036 * (1 - k)), y - 0.004, z + (u - 0.5) * 0.034 * k]; }, false, s < 0));
const SHOE = shell(40, 24, (th, v) => { const ph = v * Math.PI, z = Math.cos(ph), r = Math.pow(Math.sin(ph), 0.62), q = sup(th, 0.054 * r, 0.118 * r, 2.6), toe = c01((-q[1] - 0.01) / 0.1); return [q[0] * (1 - 0.1 * toe), q[1] - 0.042, z > 0 ? 0.052 * Math.pow(z, 0.8) * lerp(1.1, 0.72, toe) : -0.022 * Math.pow(-z, 0.4)]; });
const FitriBody: React.FC<{ l: Mats; pose: CharPose; wear: string; bag: boolean; tieOn: boolean }> = ({ l, pose, wear, bag, tieOn }) => {
  const W = (n: string) => worldOf(l, n), sk = T3(SKIN.fitri), wh = T3('#F6F6F2'), wh2 = T3('#DDE2EA'), gr = T3('#7f8694'), gr2 = T3('#5d6472'), tie = T3('#6a7080', { side: THREE.DoubleSide }), bl = T3('#17191f', { rim: 0.24 }), B = W('breath');
  const S: Spec = { n: 3.2, up: [[0, 0.184, 0.125], [0.02, 0.18, 0.121], [0.055, 0.177, 0.119]], A: (s) => 0.184 + 0.068 * Math.pow(s, 0.8), B: (s) => 0.125 + 0.075 * Math.pow(s, 0.8), len: () => 0.56, max: 0.56, fold: (th, s) => (0.022 + 0.05 * s) * (Math.abs(((th * 9) / Math.PI) % 2 - 1) * 2 - 1) };
  const E = cloth(l, S), bg = T3('#2f7480'), bg2 = T3('#24565f'), bg3 = T3('#e9dcc0');
  return <>
    <Garb E={E} m={gr} nu={216} nv={40} ol={0.008} t1={wear === 'jas' ? 1.9 : 2} />
    <Garb E={E} m={bl} off={0.005} t0={0.1} t1={0.72} nu={64} nv={3} ol={0.004} />
    <N m={B}>
      <Mo g={TOPF} m={wh} /><Mo g={PLACK} m={wh2} ol={false} />{[0.13, 0.08].map((z) => <mesh key={z} geometry={S1} material={gr2} position={[0, onF(0, z, 0.006), z]} scale={[0.007, 0.003, 0.007]} />)}
      <Mo g={POCK} m={wh} ol={0.0035} /><Mo g={POCKT} m={wh2} ol={0.0025} /><Mo g={B1} m={T3('#C9CED8')} s={[0.034, 0.013, 0.014]} p={[0, onF(0, 0.082, 0.006), 0.022]} ol={0.003} />
      {tieOn && <><Mo g={TIE} m={tie} ol={0.0045} /><Mo g={softBox(0.02, 0.0125, 0.019, 3)} m={tie} p={[0, -0.133, 0.482]} r={[0.1, 0, 0]} ol={0.0025} />{COLS.map((c, e) => c.map((g, i) => <Mo key={`${e}${i}`} g={g} m={e ? T3('#39415a', { side: THREE.DoubleSide }) : T3('#FFFFFF', { side: THREE.DoubleSide })} ol={false} />))}</>}
      {bag && <>{STR.map((g, i) => <Mo key={i} g={g} m={T3('#24565f', { side: THREE.DoubleSide })} ol={0.0045} />)}
        <group position={[0, 0.212, 0.235]}><Mo g={softBox(0.158, 0.084, 0.196, 4.2)} m={bg} /><Mo g={softBox(0.118, 0.034, 0.082, 4.5)} m={bg2} p={[0, 0.075, -0.085]} ol={0.006} /><Mo g={B1} m={bg3} s={[0.17, 0.006, 0.008]} p={[0, 0.107, -0.028]} ol={0.002} /><Mo g={C1} m={bg2} mx={rodM([-0.03, 0.02, 0.2], [0.03, 0.02, 0.2], 0.011)} ol={0.004} />
          <Mo g={S1} m={bg3} s={[0.018, 0.012, 0.018]} p={[0.075, 0.116, -0.06]} ol={0.003} /></group></>}
    </N>
    <N m={W('neck')}><Mo g={C1} m={sk} p={[0, 0, 0.03]} s={[0.05, 0.05, 0.13]} ol={0.006} /></N>
    {(['L', 'R'] as const).map((s) => { const q = s === 'L' ? 1 : -1; return <React.Fragment key={s}>
      <N m={W(`sh${s}`)}>{wear === 'seragam' && <><Mo g={S1} m={wh} s={0.076} p={[0, 0, -0.014]} ol={0.008} /><Mo g={limb([[0, 0.07, 0.07], [0.1, 0.075, 0.075], [0.168, 0.081, 0.081], [0.17, 0.045, 0.045]])} m={wh} /><Mo g={C1} m={wh2} s={[0.0825, 0.0825, 0.016]} p={[0, 0, -0.158]} ol={0.004} /></>}<Mo g={limb([[0.1, 0.047, 0.047], [0.2, 0.046, 0.046], [0.29, 0.043, 0.043]])} m={sk} ol={0.008} /></N>
      <N m={W(`el${s}`)}><Mo g={S1} m={sk} s={0.0435} ol={0.007} /><Mo g={limb([[0, 0.043, 0.043], [0.1, 0.042, 0.042], [0.24, 0.034, 0.034]])} m={sk} ol={0.008} />
        <group position={[0, 0, -L2]}><Mo g={S1} m={sk} s={[0.049, 0.04, 0.058]} ol={0.007} /><Mo g={S1} m={sk} p={[-q * 0.026, -0.028, 0.006]} s={[0.014, 0.0145, 0.028]} ol={0.005} />{pose.arms[s].finger > 0.05 && <Mo g={C1} m={sk} p={[0, 0, -0.075]} s={[0.012, 0.012, 0.075 * pose.arms[s].finger]} ol={0.004} />}</group></N>
      <N m={W(`hip${s}`)}><Mo g={limb([[0, 0.07, 0.07], [0.37, 0.054, 0.054]])} m={sk} ol={0.006} /></N>
      <N m={W(`knee${s}`)}><Mo g={S1} m={sk} s={0.054} ol={0.006} /><Mo g={limb([[0, 0.053, 0.053], [0.12, 0.053, 0.054], [0.33, 0.043, 0.043]])} m={sk} ol={0.006} /><Mo g={limb([[0.115, 0.057, 0.058], [0.14, 0.0575, 0.0585], [0.22, 0.054, 0.054], [0.345, 0.048, 0.048]])} m={T3('#F8F8F6')} ol={0.007} />
        <N m={W0(l, s)}><Mo g={SHOE} m={bl} p={[0, 0, -0.03]} ol={0.007} /><Mo g={softBox(0.057, 0.121, 0.011, 2.8)} m={T3('#0c0d11', { rim: 0.2 })} p={[0, -0.042, -0.052]} ol={0.004} /><Mo g={B1} m={T3('#2b2f39', { rim: 0.24 })} p={[0, -0.03, 0.021]} r={[0.24, 0, 0]} s={[0.052, 0.05, 0.007]} ol={0.003} /></N></N>
    </React.Fragment>; })}
  </>;
};
const W0 = (l: Mats, s: 'L' | 'R') => l[`ankle${s}`];
const FitriHead: React.FC<{ l: Mats; pose: CharPose; wear: string; hood: boolean }> = ({ l, pose, wear, hood }) => {
  const H = worldOf(l, 'head'), B = worldOf(l, 'breath');
  return <><N m={H}><FaceOn who="fitri" f={pose.face} /><Mo g={CAP} m={HAIR()} ol={0.009} /><Mo g={FRINGE} m={HAIR()} ol={0.007} />{(wear !== 'jas' || !hood) && CLIP.map((m, i) => <Mo key={i} g={C1} m={T3('#FFD25A', { rim: 0.2 })} mx={m} ol={0.004} />)}</N>
    {(wear === 'seragam' ? ['sL', 'sR', 'bk'] : wear === 'jas' ? hood ? ['sLh', 'sRh', 'bks'] : ['sLo', 'sRo', 'bkh'] : ['sLo', 'sRo', 'bks']).map((k) => <Strand key={k} k={k} H={H} B={B} />)}</>;
};

// ------------------------------------------------------------------ the stalker: pear body, belly out of a T-shirt that is too small, tired jacket, sandals
//            z     a      front  back
const BP = [[-0.14, 0.2, 0.15, 0.15], [-0.07, 0.262, 0.262, 0.168], [0.0, 0.294, 0.33, 0.175], [0.08, 0.31, 0.362, 0.176], [0.16, 0.305, 0.352, 0.172], [0.25, 0.284, 0.3, 0.166], [0.34, 0.268, 0.234, 0.172], [0.42, 0.262, 0.186, 0.19], [0.48, 0.238, 0.152, 0.184], [0.52, 0.18, 0.125, 0.155], [0.55, 0.11, 0.1, 0.11], [0.56, 0.05, 0.05, 0.05]];
const bellyPt = (th: number, z: number, off = 0): number[] => { const [, a, f, b] = rows(BP, z), c = Math.cos(th), q = sup(th, a + off, (c > 0 ? f : b) + off, lerp(2.15, 2.7, ss((z - 0.25) / 0.15))); return [q[0], q[1], z]; };
const HEM = (th: number) => 0.105 + 0.016 * Math.sin(th * 3 + 0.8) - 0.07 * ss(-Math.cos(th)) + 0.012 * Math.max(0, Math.cos(th));
const BELLY = shell(80, 40, (th, v) => bellyPt(th, lerp(0.16, -0.14, v)));
const SHIRT = shell(96, 60, (th, v) => { const z = lerp(0.56, HEM(th), v), w = 0.0035 * Math.sin(z * 90 + 3 * Math.cos(th)) * gs(z - 0.16, 0.09) * Math.max(0, Math.cos(th)); return bellyPt(th, z, 0.009 + w + 0.005 * ss((v - 0.93) / 0.05)); });
const shirtTex = () => ctex('h3shirt', 1024, 512, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); const st = (x: number, y: number, a: number, b: number, c: string) => { g.save(); g.translate(x * w, y * h); g.scale(1, b / a); const q = g.createRadialGradient(0, 0, a * 0.25, 0, 0, a); q.addColorStop(0, c); q.addColorStop(0.8, c); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, a, 0, TAU); g.fill(); g.restore(); }; for (const d of [-1, 0, 1]) { st(0.035 + d, 0.42, 32, 24, 'rgba(120,78,30,0.45)'); st(-0.045 + d, 0.6, 24, 32, 'rgba(96,66,34,0.42)'); st(0.06 + d, 0.74, 17, 13, 'rgba(140,60,24,0.4)'); st(0.24 + d, 0.3, 40, 60, 'rgba(110,100,60,0.4)'); st(0.76 + d, 0.3, 40, 60, 'rgba(110,100,60,0.4)'); st(d, 0.13, 70, 20, 'rgba(110,100,60,0.35)'); } });
const JOP = [[-0.09, 1.02], [0.08, 0.98], [0.22, 0.86], [0.36, 0.62], [0.46, 0.46], [0.53, 0.42]];
const jacketPt = (z: number, u: number, off: number) => { const o = rows(JOP, z)[1], th = lerp(o, TAU - o, u); const w = 0.006 * Math.sin(z * 52 + th * 3) * gs(z - 0.1, 0.16) + 0.004 * Math.sin(th * 11 + z * 18); return bellyPt(th, z, off + w); };
const JACK = fill(newGeo(110, 60), 110, 60, (u, v) => { const z = lerp(0.545, -0.085, v); return jacketPt(z, u, z > 0.5 ? 0.022 : 0.026); });
const JHEM = fill(newGeo(110, 5), 110, 5, (u, v) => jacketPt(lerp(-0.045, -0.092, v), u, 0.033)), JEDGE = [0, 1].map((q) => fill(newGeo(4, 60), 4, 60, (u, v) => jacketPt(lerp(0.53, -0.08, v), q ? lerp(0.985, 1, u) : lerp(0, 0.015, u), 0.031)));
const JCOL = fill(newGeo(60, 12), 60, 12, (u, v) => { const a = lerp(0.5, TAU - 0.5, u), bk = 0.5 - 0.5 * Math.cos(a), t = v, up = Math.sin(t * Math.PI * 0.62), q = sup(a, lerp(0.166, 0.232, t), lerp(0.158, 0.218, t), 2.2); return [q[0], q[1] + 0.012 + 0.03 * bk * t, 0.52 + 0.058 * up * (0.45 + 0.55 * bk) - 0.045 * t * t]; });
const HIPSP = shell(64, 24, (th, v) => { const ph = v * Math.PI, r = Math.pow(Math.sin(ph), 0.55), q = sup(th, 0.262 * r, 0.2 * r, 2.5); return [q[0], q[1] - 0.01, -0.095 + 0.115 * Math.cos(ph) - 0.035 * Math.max(0, Math.cos(th)) * Math.max(0, Math.cos(ph))]; });
const PH = HEADS.penguntit;
/** thick neck in one piece: double chin in front, two fat rolls at the back, no gap to the head or the collar */
const NECKP = shell(72, 48, (th, v) => { const z = lerp(0.15, -0.07, v), f = ss(0.5 + 0.5 * Math.cos(th)), b = 1 - f, r = 0.15 + f * (0.03 * gs(z - 0.055, 0.032) - 0.012 * gs(z - 0.012, 0.01) + 0.008 * gs(z + 0.02, 0.022)) + b * (0.014 * Math.cos((z - 0.05) * 95) * ss((0.12 - z) / 0.05)); return [Math.sin(th) * r * 1.04, -Math.cos(th) * r * lerp(0.86, 0.97, f) + 0.012 * b, z]; });
/** thin side hair from ear to ear round the back; the crown is bare */
const FRNG = fill(newGeo(110, 16), 110, 16, (u, v) => { const az = lerp(1.36, TAU - 1.36, u), e = Math.min(u, 1 - u), t0 = lerp(1.24, 1.1, ss(e / 0.3)) + 0.03 * Math.sin(az * 9), t1 = lerp(1.6, 1.92, ss(e / 0.16)); return skull(PH, az, lerp(t0, t1, v), 1.0 + 0.012 * Math.sin(Math.PI * v)); });
const wisp = (P: number[][], r: number, k = 1.012) => { const c = new THREE.CatmullRomCurve3(P.map(([a, p, o]) => new V3(...(skull(PH, a, p, k + (o ?? 0)) as [number, number, number])))); return shell(10, 40, (th, v) => { const p = c.getPoint(v), T = c.getTangent(v), n = new V3(p.x, p.y, p.z - HC).normalize(), b = T.clone().cross(n).normalize(), w = r * Math.pow(Math.max(0.02, Math.sin(Math.PI * (0.06 + 0.94 * v))), 0.55); return [p.x + b.x * Math.cos(th) * w + n.x * Math.sin(th) * w * 0.45, p.y + b.y * Math.cos(th) * w + n.y * Math.sin(th) * w * 0.45, p.z + b.z * Math.cos(th) * w + n.z * Math.sin(th) * w * 0.45]; }); };
/** comb-over: greasy strands from the left temple across the skull, a few stuck to the forehead */
const WISPS = [...Array.from({ length: 9 }, (_, i) => { const y = -0.42 + i * 0.125, a = (x: number, yy: number) => [Math.atan2(x, -yy), Math.asin(Math.min(0.999, Math.hypot(x, yy)))]; return wisp([[1.0, y * 0.7 + 0.08], [0.72, y + 0.02 * hr(i)], [0.3, y + 0.05 * (hr(i + 2) - 0.5)], [-0.2, y + 0.06 * (hr(i + 4) - 0.5)], [-0.62, y + 0.1 * (hr(i + 7) - 0.2)], [-0.8 - 0.1 * hr(i + 1), y * 0.8 + 0.12]].map(([x, yy]) => { const m = Math.hypot(x, yy); return a(x / Math.max(1, m * 1.02), yy / Math.max(1, m * 1.02)); }), 0.0042 + 0.0036 * hr(i + 3)); }), wisp([[0.5, 0.55], [0.3, 0.75], [0.2, 0.92], [0.24, 1.08]], 0.0062), wisp([[0.1, 0.5], [-0.12, 0.75], [-0.25, 0.95], [-0.2, 1.14]], 0.0058), wisp([[-0.3, 0.6], [-0.55, 0.8], [-0.62, 1.02]], 0.005)];
const SIDEW = Array.from({ length: 62 }, (_, i) => { const az = lerp(1.38, TAU - 1.38, (i + 0.5 * hr(i)) / 61.5), e = Math.min(az - 1.38, TAU - 1.38 - az), a0 = lerp(1.16, 0.96, ss(e / 0.8)) + 0.2 * hr(i + 2), a1 = lerp(1.62, 1.98, ss(e / 0.4)) + 0.26 * (hr(i + 5) - 0.55), d = 0.16 * (hr(i + 8) - 0.5); return wisp([[az - d * 0.4, a0], [az, lerp(a0, a1, 0.35)], [az + d * 0.6, lerp(a0, a1, 0.7)], [az + d * 1.4, a1]], 0.0095 + 0.006 * hr(i + 3), 1.016); });
const EARP = shell(28, 20, (th, v) => { const ph = v * Math.PI; return [0.02 * Math.cos(ph), -Math.cos(th) * Math.sin(ph) * 0.036, -Math.sin(th) * Math.sin(ph) * 0.058]; });
const FOOT = shell(40, 24, (th, v) => { const ph = v * Math.PI, z = Math.cos(ph), r = Math.pow(Math.sin(ph), 0.7), q = sup(th, 0.056 * r, 0.112 * r, 2.4), toe = c01((-q[1]) / 0.11); return [q[0] * (1 + 0.1 * toe), q[1] - 0.045, z > 0 ? 0.052 * z * lerp(1.15, 0.5, toe) : 0.016 * z]; });
const STRAPS = [1, -1].map((s) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[s * 0.008, -0.158, -0.036], [s * 0.012, -0.138, 0.001], [s * 0.038, -0.095, 0.013], [s * 0.062, -0.052, -0.004], [s * 0.066, -0.035, -0.046]].map((q) => new V3(...(q as [number, number, number])))), 30, 0.0115, 10));
const LEGP = limb([[-0.03, 0.128, 0.142], [0.12, 0.13, 0.14], [0.3, 0.118, 0.124], [0.38, 0.112, 0.116]]), SHINP = limb([[-0.06, 0.112, 0.114], [0.1, 0.112, 0.116], [0.2, 0.106, 0.112], [0.23, 0.11, 0.114], [0.255, 0.099, 0.102], [0.28, 0.104, 0.106], [0.3, 0.092, 0.092]]);
const Umbrella: React.FC<{ p: THREE.Vector3; open: boolean; yaw: number }> = ({ p, open, yaw }) => {
  const k = T3('#1b1d24', { rim: 0.34, side: THREE.DoubleSide }), st = T3('#9aa3b2'), wd = T3('#4a2f1c'), can = useMemo(() => shell(96, 20, (th, v) => { const s = v, rib = Math.abs(((th * 4) / Math.PI) % 1 - 0.5) * 2, r = 0.56 * Math.sin(s * 1.25) / Math.sin(1.25) * (1 - 0.055 * (1 - rib) * s); return [Math.sin(th) * r, -Math.cos(th) * r, 0.25 * (Math.cos(s * 1.42) - 1) / (1 - Math.cos(1.42)) + 0.022 * (1 - rib) * s * s]; }), []), cl = useMemo(() => shell(48, 30, (th, v) => { const r = rows([[0, 0.006], [0.08, 0.018], [0.5, 0.036], [0.9, 0.046], [1, 0.03]], 1 - v)[1] * (1 + 0.12 * Math.sin(th * 8 + v * 5)); return [Math.sin(th) * r, Math.cos(th) * -r, lerp(-0.05, -0.56, v)]; }), []);
  const hook = useMemo(() => { const c = new THREE.CatmullRomCurve3([[0, 0, 0.1], [0, 0, 0.0], [0, -0.012, -0.045], [0, -0.05, -0.06], [0, -0.076, -0.03]].map((q) => new V3(...(q as [number, number, number])))); return new THREE.TubeGeometry(c, 30, 0.0145, 12); }, []);
  return <group position={p} rotation={[0, 0, yaw]}>{open ? <><Mo g={C1} m={st} mx={rodM([0, 0, 0.05], [0, 0, 0.98], 0.008)} ol={0.003} /><Mo g={hook} m={wd} ol={0.005} /><Mo g={can} m={k} p={[0, 0, 0.98]} ol={0.007} /><Mo g={C1} m={st} mx={rodM([0, 0, 0.97], [0, 0, 1.04], 0.007)} ol={0.003} /></> : <group rotation={[-0.1, 0, 0]}><group rotation={[Math.PI, 0, 0]}><Mo g={hook} m={wd} ol={0.005} p={[0, 0, -0.03]} /></group><Mo g={cl} m={k} ol={0.006} /><Mo g={C1} m={st} mx={rodM([0, 0, -0.62], [0, 0, -0.55], 0.006)} ol={0.003} /></group>}</group>;
};
const StalkerBody: React.FC<{ l: Mats; pose: CharPose; umb: string; uh: 'L' | 'R' }> = ({ l, pose, umb, uh }) => {
  const W = (n: string) => worldOf(l, n), sk = T3(SKIN.penguntit), jk = T3('#474a42', { rim: 0.2 }), jd = T3('#33352f', { rim: 0.16 }), jds = T3('#3b3d36', { rim: 0.16, side: THREE.DoubleSide }), pn = T3('#5d5648'), sh = T3('#B9AC8C', { map: shirtTex(), key: 'shirt' }), hair = T3('#241b15', { rim: 0.4 });
  return <>
    <N m={W('hips')}><Mo g={HIPSP} m={pn} /></N>
    <N m={W('breath')}><Mo g={BELLY} m={sk} /><Mo g={S1} m={T3('#6b3d2a')} p={[0, bellyPt(0, 0.03)[1] + 0.004, 0.028]} s={[0.013, 0.007, 0.016]} ol={false} />{Array.from({ length: 16 }, (_, i) => { const x = (hr(i) - 0.5) * 0.07, z = -0.03 + 0.09 * hr(i + 4), th = Math.asin(x / 0.28); return <mesh key={i} geometry={B1} material={T3('#2b1c14')} position={bellyPt(th, z, 0.001) as any} rotation={[0, (hr(i + 7) - 0.5) * 1.4, 0]} scale={[0.0018, 0.0018, 0.014]} />; })}
      <Mo g={SHIRT} m={sh} ol={0.007} /><Mo g={JACK} m={jk} ol={0.009} /><mesh geometry={JACK} material={T3('#23241f', { side: THREE.BackSide, rim: 0 })} /><Mo g={JHEM} m={jd} ol={0.006} />{JEDGE.map((g, i) => <Mo key={i} g={g} m={jd} ol={0.004} />)}<Mo g={JCOL} m={jds} ol={0.006} />
      <Mo g={B1} m={T3('#6a6350')} p={jacketPt(0.3, 0.13, 0.034)} r={[0, 0, 0.95]} s={[0.075, 0.006, 0.06]} ol={0.003} /></N>
    <N m={W('neck')}><Mo g={NECKP} m={sk} ol={0.006} /></N>
    <N m={W('head')}><FaceOn who="penguntit" f={pose.face} />
      <Mo g={FRNG} m={T3('#5f4230', { side: THREE.DoubleSide })} ol={false} />{SIDEW.map((g, i) => <Mo key={`s${i}`} g={g} m={i % 3 ? hair : T3('#382a20', { rim: 0.45 })} ol={i % 4 ? false : 0.003} sh={false} />)}{WISPS.map((g, i) => <Mo key={i} g={g} m={hair} ol={false} sh={false} />)}
      {[1, -1].map((s) => <group key={s} position={[s * 0.207, 0.004, 0.186]} rotation={[0, s * 0.18, s * -0.45]}><Mo g={EARP} m={sk} ol={0.006} /><mesh geometry={S1} material={T3('#8c5236')} position={[s * 0.014, -0.003, 0.004]} scale={[0.0105, 0.02, 0.034]} /></group>)}</N>
    {(['L', 'R'] as const).map((s) => { const q = s === 'L' ? 1 : -1; return <React.Fragment key={s}>
      <Sleeve l={l} s={s} from={0.13} R={[0.082, 0.106, 0.112, 0.102, 0.092, 0.09, 0.08, 0.078]} end={0.215} m={jk} cuff={jd} />
      <N m={W(`el${s}`)}><Mo g={limb([[0.12, 0.054, 0.054], [0.25, 0.05, 0.05]])} m={sk} ol={0.007} /><group position={[0, 0, -L2]}><Mo g={S1} m={sk} s={[0.07, 0.056, 0.07]} ol={0.008} /><Mo g={S1} m={sk} p={[-q * 0.036, -0.038, 0.004]} s={[0.02, 0.021, 0.034]} ol={0.005} />{pose.arms[s].finger > 0.05 && <Mo g={C1} m={sk} p={[0, 0, -0.085]} s={[0.018, 0.018, 0.075 * pose.arms[s].finger]} ol={0.004} />}</group></N>
      <N m={W(`hip${s}`)}><Mo g={LEGP} m={pn} /></N>
      <N m={W(`knee${s}`)}><Mo g={SHINP} m={pn} /><Mo g={limb([[0.28, 0.05, 0.05], [0.35, 0.046, 0.05]])} m={sk} ol={0.006} />
        <N m={W0(l, s)}><Mo g={FOOT} m={sk} p={[0, 0, -0.032]} ol={0.006} />{[0, 1, 2, 3, 4].map((k) => <Mo key={k} g={S1} m={sk} p={[-q * (0.043 - k * 0.0205), -0.152 + k * k * 0.0024, -0.033]} s={k ? [0.0115, 0.019, 0.0125] : [0.0165, 0.024, 0.0155]} ol={0.004} />)}
          <Mo g={softBox(0.068, 0.136, 0.0095, 2.7)} m={T3('#6a3b22')} p={[0, -0.05, -0.053]} ol={0.005} />{STRAPS.map((g, i) => <Mo key={`st${i}`} g={g} m={T3('#2f62a0')} ol={0.004} />)}</N></N>
    </React.Fragment>; })}
    {umb !== 'none' && <Umbrella p={new V3().setFromMatrixPosition(worldOf(l, `hand${uh}`))} open={umb === 'open'} yaw={pose.yaw} />}
  </>;
};

/** one af03 NPC. Options on the aucast object override the ones in its look */
export const HalteBody: React.FC<{ look: any; pose: CharPose; o: any }> = ({ look, pose, o }) => {
  const h = look.h3, v = (k: string, d: any) => o[k] ?? h[k] ?? d, l = fk(pose);
  if (h.who === 'penguntit') return <StalkerBody l={l} pose={pose} umb={v('umb', 'closed')} uh={v('umbHand', 'R')} />;
  const wear = v('wear', 'seragam');
  return <><FitriBody l={l} pose={pose} wear={wear} bag={!!v('bag', 0)} tieOn={wear !== 'jas' || v('open', 0) > 0.3} /><FitriHead l={l} pose={pose} wear={wear} hood={v('hood', 1) > 0.5} />
    {wear === 'jas' && <Raincoat l={l} q={{ hood: v('hood', 1), open: v('open', 0), len: 0.5 }} />}{wear === 'jubah' && <Bigcoat l={l} />}</>;
};
