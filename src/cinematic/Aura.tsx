// af01 "Jangan Tonton Sampai Habis" (dark affiliate short): the cold narrator, his sets, frozen-time props and the red thread web.
//   aucast    toon actors from baked choreography; look `au_narator` is drawn by <Noir> (own body: long coat with simulated tails, articulated gloves,
//             painted eyes), every other look by <Character>. mirror: true = upside-down copy for the wet ground.
//   aualley auroom aucafe auroad   sets.   auprop = keyed props (kind).   authread = glowing red threads.   aurain = streaks that stop as hanging beads.
// Time remap / freeze: any cinematic object may carry `warp` (one source frame per output frame), see ObjList in Cinematic.tsx.
// three.js coordinates (Y up, metres), rot in degrees, times = scene-local frames. Pure functions of the frame.
import React, { useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { useTexture } from '@react-three/drei';
import { staticFile, useCurrentFrame } from 'remotion';
import { World } from '../three/world';
import { Character } from '../three/Character';
import { CharPose, EXPRESSIONS, fk, HEAD_SCALE, L2, LOOKS, worldOf } from '../three/rig';
import { toonGradient } from '../three/toon';
import { DEG, Key, sample } from './tracks';
import { Halo } from './Electric';
import { bar, Bx, c01, ctex, Cy, fitText, Glows, G_B, G_C, G_S, G_T, hr, Inst, Mat, Pl, rad, Rb, repTex, Rod, Sp, ss, TRS } from './Natal';

type O = { id: string; keys?: Key[]; [k: string]: any };
const FONT = 'Montserrat, sans-serif';
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// looks / expressions live here so rig.ts stays untouched. The narrator never smiles.
Object.assign(LOOKS, {
  au_narator: { skin: '#E8C6AE', hair: '#10131b', hairStyle: 'side', outfit: 'tee', top: '#15181f', topDark: '#15181f', legs: '#12141a' },
  au_cowok: { skin: '#E3B088', hair: '#231a18', hairStyle: 'side', outfit: 'tee', top: '#E9DCC4', topDark: '#C9B690', legs: '#3b4252', shoe: '#F0ECE2', sole: '#8A7A66', iris: '#5A3A22', shortHair: true, quiff: true, hairFade: '#4A3630' },
  au_cewek: { skin: '#F0C8A4', hair: '#33201a', hairStyle: 'side', outfit: 'tee', top: '#B9869A', topDark: '#94647A', legs: '#4A5666', longHair: true, fringe: true, shortHair: true, hairFade: '#33201a', shoe: '#EDE6DA', sole: '#8A7A66', iris: '#4A2E1C', earring: '#F2D27A' },
  au_ngutang: { skin: '#C98E66', hair: '#1B1E2B', hairStyle: 'spiky', outfit: 'tee', top: '#D98A2E', topDark: '#B56E1C', legs: '#2E3A56', shoe: '#FFFFFF', sole: '#35C2F0', iris: '#4A2E1C', chain: '#E8C25A' },
  au_korban: { skin: '#D9A17A', hair: '#1B1E2B', hairStyle: 'round', outfit: 'tee', top: '#6F8FA8', topDark: '#54728A', legs: '#4A4038', shoe: '#6A4A34', sole: '#2A2220', iris: '#3A2618', shortHair: true, fringe: true, hairFade: '#4A3630' },
  au_barista: { skin: '#D9A17A', hair: '#1B1E2B', hairStyle: 'round', outfit: 'tee', top: '#2E3A3A', topDark: '#1E2828', legs: '#2b2f3a', vest: '#7A4A2A', iris: '#4A2E1C' },
});
// brows a step lighter than the hair, otherwise raised brows vanish into the fringe and the acting is lost
Object.entries({ au_cowok: '#6b4a38', au_cewek: '#6b4636', au_ngutang: '#56628a', au_korban: '#56628a', au_barista: '#56628a' }).forEach(([k, c]) => { LOOKS[k].brow = c; });
//                    browZ browRot eyes smile frown open round lid skew arc
Object.assign(EXPRESSIONS, { au_cold: [-0.002, -0.12, 0.52, 0, 0, 0, 0, 1, 0, 0], au_stare: [-0.004, -0.14, 0.6, 0, 0, 0, 0, 1, 0, 0], au_down: [0, -0.06, 0.34, 0, 0, 0, 0, 1, 0, 0], au_smirk: [0, -0.1, 0.52, 0, 0, 0, 0, 1, 0.55, 0], au_shut: [0, -0.06, 0.02, 0, 0, 0, 0, 1, 0, 0], au_sweet: [0.022, 0.05, 0.82, 1.5, 0, 0, 0], au_hurt: [0.012, 0.36, 0.62, 0.1, 0, 0, 0] });

// ------------------------------------------------------------------ materials with a stylised, camera-space rim (keeps black cloth readable on a phone)
const RIM = { rimC: { value: new THREE.Color('#9fd0ff') }, rimD: { value: new THREE.Vector3(-0.8, 0.45, -0.1) }, rimK: { value: 1 } };
const rimify = <T extends THREE.Material>(m: T, k: number, pw = 2.6): T => {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, RIM);
    sh.fragmentShader = 'uniform vec3 rimC; uniform vec3 rimD; uniform float rimK;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `{ vec3 rn = normalize(normal); float rk = pow(1.0 - clamp(dot(rn, normalize(vViewPosition)), 0.0, 1.0), ${pw.toFixed(2)}); float rs = clamp(dot(rn, normalize(rimD)) * 0.85 + 0.25, 0.0, 1.0); outgoingLight += rimC * rk * rs * rimK * ${k.toFixed(3)}; }\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `au-rim-${k}-${pw}`; return m;
};
const std = (c: string, r = 0.6, m = 0, o: any = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o });
const MX = {
  coat: rimify(std('#0b0e15', 0.86), 0.62, 3.2), coatIn: rimify(std('#0c111c', 0.8, 0, { side: THREE.BackSide }), 0.2), lapel: rimify(std('#080a10', 0.6, 0, { side: THREE.DoubleSide }), 0.6, 3), collar: rimify(std('#0b0e15', 0.8, 0, { side: THREE.DoubleSide }), 0.7, 3),
  knit: rimify(std('#07090d', 1), 0.22, 3), pants: rimify(std('#07090e', 0.92), 0.4, 3.2), shoe: rimify(std('#06070b', 0.48, 0), 0.4, 3), glove: rimify(std('#0b0d13', 0.5, 0), 0.7, 2.8), seam: std('#04050a', 0.9), steel: std('#8fa3ba', 0.32, 0.8),
  hair: rimify(std('#07090f', 0.62, 0), 0.55, 3), hair2: rimify(std('#0d121d', 0.55, 0), 0.6, 3),
  skin: rimify(std('#cfa88f', 0.74), 0.4, 3), skinF: rimify(std('#cfa88f', 0.7, 0, { vertexColors: true }), 0.5, 3),
};

// ------------------------------------------------------------------ narrator head: one sculpted mesh (narrow jaw), analytic front surface for the painted features
const EW = 0.88, MZ = -0.0095; // REFPROP: horizontal scale of the eye area, mouth lowered (chin : philtrum = 2 : 1)
const HRX = 0.146, HRY = 0.196, HRZ = 0.224, HC = 0.21;
const gs = (v: number, s: number) => Math.exp(-((v / s) ** 2));
/** nose: straight bridge from between the brows, full tip, wings */
const nose = (x: number, z: number) => { const up = z > 0.14, w = up ? 0.0165 - 0.006 * c01((z - 0.14) / 0.05) : 0.0165; return 0.038 * gs(x, w) * (up ? gs(z - 0.14, 0.041) : gs(z - 0.14, 0.0125)) + 0.008 * gs(Math.abs(x) - 0.0155, 0.007) * gs(z - 0.137, 0.0115); };
/** chin variants (o.chin): low = length of the lower face, j/jp taper, jw/jz/js jaw corner, c/cw/cz chin forward, width, height, f lower face forward. Preview: content/episodes/nartest/headshape.py */
type Chin = { low: number; j: number; jp: number; jw: number; jz: number; js: number; c: number; cw: number; cz: number; f: number };
const CHIN: Record<string, Chin> = {
  A: { low: 0.93, j: 0.36, jp: 1.8, jw: 0.08, jz: 0.066, js: 0.034, c: 0.05, cw: 0.046, cz: 0.024, f: 0.022 },
  B: { low: 0.96, j: 0.42, jp: 1.7, jw: 0.06, jz: 0.066, js: 0.036, c: 0.044, cw: 0.044, cz: 0.02, f: 0.02 },
};
const front = (Y: number) => ss(c01(-Y / 0.35));
/** sculpted relief, + = forward: socket, eyeball, brow ridge, dent between the eyes, cheekbone, upper and lower lip */
const relief = (x: number, z: number) => { const a = Math.abs(x) / EW, m = z - MZ; return -0.017 * gs(a - 0.074, 0.036) * gs(z - 0.205, 0.021) + 0.005 * gs(a - 0.074, 0.025) * gs(z - 0.204, 0.012) + /* flat eye plane */ 0.17 * Math.max(0, Math.min(a, 0.112) - 0.036) * (1 - ss(c01((a - 0.108) / 0.045))) * gs(z - 0.208, 0.036) + 0.009 * gs(x, 0.042) * gs(z - 0.11, 0.015) + 0.006 * gs(a - 0.062, 0.045) * gs(z - 0.24, 0.013) - 0.009 * gs(x, 0.022) * gs(z - 0.212, 0.015) + 0.004 * gs(a - 0.095, 0.03) * gs(z - 0.168, 0.018) + 0.006 * gs(x, 0.03) * gs(m - 0.0995, 0.005) + 0.007 * gs(x, 0.027) * gs(m - 0.0865, 0.0055); };
const prof2 = (v: Chin, x: number, z: number) => relief(x, z) + v.f * gs(x, 0.07) * ss(c01((0.118 - z) / 0.058)) + 0.006 * gs(x, 0.032) * gs(z - 0.094, 0.015) - 0.006 * gs(x, 0.036) * gs(z - 0.06, 0.012) + v.c * gs(x, v.cw) * gs(z - v.cz, 0.024);
const jawX = (v: Chin, t: number, z: number) => (1 - v.j * Math.pow(t, v.jp)) * (1 + v.jw * gs(z - v.jz, v.js));
/** unit sphere -> skull; the back narrows into the neck */
const headPt = (v: Chin, X: number, Y: number, Z: number) => { const t = Math.max(0, -Z), z = HC + HRZ * Z * (Z < 0 ? v.low : 1), bk = ss(c01((Y + 0.1) / 0.5)); return [HRX * X * jawX(v, t, z), HRY * Y * (1 - 0.12 * t) * (1 - 0.4 * bk * ss(c01(t / 0.95))) - 0.026 * t * t, z]; };
const faceY = (v: Chin, x: number, z: number) => { let Z = (z - HC) / HRZ; if (Z < 0) Z /= v.low; const t = Math.max(0, -Z); const X = x / (HRX * jawX(v, t, z)); const Y = -Math.sqrt(Math.max(0, 1 - X * X - Z * Z)); return HRY * Y * (1 - 0.12 * t) - 0.026 * t * t - nose(x, z) - prof2(v, x, z) * front(Y); };
/** 0..1 hollow under the cheekbone (runs from the ear down to the mouth corner) */
const hollow = (x: number, z: number) => { const u = c01((0.165 - z) / 0.085), cx = lerp(0.142, 0.07, u), d = (Math.abs(x) - cx) / 0.026; return Math.exp(-d * d) * Math.exp(-(((z - 0.122) / 0.036) ** 2)); };
const mkHead = (cv: Chin) => { const g = new THREE.SphereGeometry(1, 300, 240); g.rotateX(Math.PI / 2); const p = g.attributes.position as THREE.BufferAttribute; const C = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const q = headPt(cv, p.getX(i), p.getY(i), p.getZ(i)); const fr = ss(c01((0.05 - q[1]) / 0.09)), h = fr * hollow(q[0], q[2]); const cb = fr * Math.exp(-(((Math.abs(q[0]) - 0.112) / 0.03) ** 2) - (((q[2] - 0.166) / 0.018) ** 2)); p.setXYZ(i, q[0] * (1 - 0.035 * h + 0.03 * cb), q[1] - (q[1] < 0 ? nose(q[0], q[2]) + prof2(cv, q[0], q[2]) * front(p.getY(i)) : 0) + 0.004 * h - 0.003 * cb, q[2]); const sk = fr * Math.exp(-(((Math.abs(q[0]) - 0.06) / 0.034) ** 2) - (((q[2] - 0.225) / 0.016) ** 2)); const ns = fr * Math.exp(-(((Math.abs(q[0]) - 0.03) / 0.0085) ** 2) - (((q[2] - 0.143) / 0.018) ** 2)) + 1.5 * fr * gs(q[0], 0.024) * gs(q[2] - 0.1235, 0.0055) + 1.6 * fr * gs(Math.abs(q[0]) - 0.0125, 0.0055) * gs(q[2] - 0.129, 0.0042); const ch = fr * Math.exp(-((q[0] / 0.03) ** 2) - (((q[2] - 0.06) / 0.008) ** 2)); const v = 1 - 0.05 * h - 0.2 * sk - 0.14 * ns - 0.16 * ch; C[i * 3] = v; C[i * 3 + 1] = Math.pow(v, 1.25); C[i * 3 + 2] = Math.pow(v, 1.12); } g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.computeVertexNormals();
  const J = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const z = p.getZ(i), w = ss(c01((0.084 - z) / 0.055)) * ss(c01((0.09 - p.getY(i)) / 0.12)); J[i * 3 + 1] = 0.007 * w; J[i * 3 + 2] = -0.021 * w; } // the jaw drops with the mouth
  g.morphAttributes.position = [new THREE.BufferAttribute(J, 3)]; g.morphTargetsRelative = true; return g; };
/** sculpted ear per side (q = 1 | -1): u = towards the back, v = up, w = outward */
const EARG = [1, -1].map((q) => {
  const NR = 34, NT = 72, P: number[] = [], C: number[] = [], I: number[] = [], ph = 0.42, cp = Math.cos(ph); const G1 = (v: number, m: number, d: number) => Math.exp(-(((v - m) / d) ** 2));
  const put = (r: number, th: number, back: boolean) => {
    const cu = Math.cos(th), sv = Math.sin(th); const wd = sv > 0 ? 0.031 : 0.031 - 0.012 * Math.pow(-sv, 1.4); const u = cu * r * wd * (cu < 0 ? 0.78 : 1) + 0.004 * sv * r, v = sv * r * 0.053;
    const rear = ss(c01((cu + 0.55) / 0.7)), lobe = ss(c01((-sv - 0.55) / 0.35)), up = ss(c01((sv + 0.7) / 0.5)); let w = 0, k = 1;
    if (back) w = -0.012 * Math.sqrt(Math.max(0, 1 - r * r)) * 1.2;
    else {
      const rim = G1(r, 0.9, 0.09) * (0.35 + 0.65 * Math.max(rear, up)) * (1 - 0.7 * lobe), groove = G1(r, 0.72, 0.075) * rear * (1 - lobe), anti = G1(r, 0.55, 0.085) * rear * (1 - lobe); const cx = (u + 0.004) / 0.0135, cz = (v + 0.004) / 0.021, bowl = Math.exp(-(cx * cx + cz * cz)); const tr = Math.exp(-(((u + 0.0195) / 0.0055) ** 2) - (((v + 0.006) / 0.0085) ** 2));
      w = 0.0085 * rim - 0.0035 * groove + 0.0055 * anti - 0.011 * bowl + 0.0085 * tr + 0.003 * lobe * (1 - r * r); k = 1 - 0.34 * groove - 0.42 * bowl * (1 - tr) - 0.1 * G1(r, 0.99, 0.04);
    }
const zz = 0.19 + v, Y = 0.012 + u * cp, Zn = (zz - HC) / HRZ, t = Math.max(0, -Zn), base = HRX * jawX(CHIN.A, t, zz) * Math.sqrt(Math.max(0.05, 1 - Zn * Zn - (Y / HRY) ** 2)); /* EARCLR */ const X0 = base + 0.007 + w * 0.95 + 0.34 * Math.max(0, u + 0.022) * r, X = back ? X0 - 0.006 : Math.max(X0, base * 1.03 + 0.0035) - 0.012 * ss(c01((r - 0.93) / 0.07)) * (1 - ss(c01((u + 0.012) / 0.014))); P.push(q * X, Y, zz); C.push(k, Math.pow(k, 1.35), Math.pow(k, 1.25));
  };
  for (const back of [false, true]) { const o = P.length / 3; for (let i = 0; i <= NR; i++) for (let j = 0; j <= NT; j++) put(i / NR, (j / NT) * 6.28319, back); for (let i = 0; i < NR; i++) for (let j = 0; j < NT; j++) { const a = o + i * (NT + 1) + j, b = a + NT + 1; if ((q > 0) !== back) I.push(a, b, a + 1, a + 1, b, b + 1); else I.push(a, a + 1, b, a + 1, b + 1, b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
});
const EARM = rimify(std('#cfa88f', 0.7, 0, { vertexColors: true, side: THREE.DoubleSide }), 0.35, 3);
/** grid patch lying on the face, uv 0..1 over [x0,x1]x[z0,z1] */
const facePatch = (cv: Chin, x0: number, x1: number, z0: number, z1: number, off: number, nx = 40, nz = 26) => { const P: number[] = [], U: number[] = [], I: number[] = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = lerp(x0, x1, i / nx), z = lerp(z0, z1, j / nz); P.push(x, faceY(cv, x, z) - off, z); U.push(i / nx, j / nz); } for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; I.push(a, a + 1, b, b, a + 1, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g; };
const EX0 = -0.15, EX1 = 0.15, EZ0 = 0.13, EZ1 = 0.33, EK = 6400;
const FACES = new Map<string, { head: THREE.BufferGeometry; eyes: THREE.BufferGeometry; mouth: THREE.BufferGeometry }>();
const faceOf = (k: string) => { let q = FACES.get(k); if (!q) { const v = CHIN[k] ?? CHIN.A; q = { head: mkHead(v), eyes: facePatch(v, EX0, EX1, EZ0, EZ1, 0.0018, 150, 100), mouth: facePatch(v, -0.055 * 1.38, 0.055 * 1.38, 0.055 + MZ, 0.125 + MZ, 0.0024, 60, 32) }; FACES.set(k, q); } return q; };

type G2 = CanvasRenderingContext2D;
/** both eyes + brows. open 0..1, gx/gy gaze -1..1, bz/br brow; `em` = emissive pass (iris and catchlights only) */
const drawEyes = (g: G2, k: number, open: number, gx: number, gy: number, bz: number, br: number, em: boolean, as = 0, ck = 0) => {
  const W = (EX1 - EX0) * k, H = (EZ1 - EZ0) * k; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); if (em) { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); }
  g.setTransform(k * EW, 0, 0, -k, -EX0 * k, EZ1 * k); g.lineCap = 'round'; g.lineJoin = 'round';
  for (const q of [-1, 1]) {
    const inn = [q * 0.036, 0.1985], out = [q * 0.111, 0.2115]; const up = -0.0085 + 0.034 * open, lo = -0.0135 * (1 - 0.75 * Math.min(1, ck));
    const top = (g2: G2, d = 0) => g2.bezierCurveTo(q * 0.052, 0.2 + up + d, q * 0.09, 0.2085 + up + d, out[0], out[1] + d * 0.4);
    const lid = () => { g.beginPath(); g.moveTo(inn[0], inn[1]); top(g); g.bezierCurveTo(q * 0.104, 0.2045 + lo * 0.75, q * 0.062, 0.198 + lo, inn[0], inn[1]); g.closePath(); };
    if (!em) { // socket shade + crease
      const s = g.createRadialGradient(q * 0.076, 0.226, 0.004, q * 0.076, 0.222, 0.052); s.addColorStop(0, 'rgba(70,52,72,0.42)'); s.addColorStop(1, 'rgba(70,52,72,0)'); g.fillStyle = s; g.beginPath(); g.ellipse(q * 0.076, 0.22, 0.056, 0.038, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(58,38,46,0.55)'; g.lineWidth = 0.0014; g.beginPath(); g.moveTo(q * 0.046, 0.2095 + up * 0.62); g.bezierCurveTo(q * 0.06, 0.2145 + up * 0.9, q * 0.096, 0.2205 + up * 0.86, q * 0.121, 0.2195 + up * 0.2); g.stroke();
      g.strokeStyle = 'rgba(80,50,56,0.12)'; g.lineWidth = 0.0011; g.beginPath(); g.moveTo(q * 0.05, 0.1835); g.bezierCurveTo(q * 0.066, 0.1765, q * 0.09, 0.179, q * 0.106, 0.1885); g.stroke();
    }
    g.save(); lid(); g.clip();
    { g.fillStyle = em ? '#59616c' : '#fbfdff'; g.fillRect(q > 0 ? 0 : -0.15, 0.12, 0.15, 0.2); }
    const cx = q * 0.0775 + gx * 0.013, cz = 0.2035 + gy * 0.007, R = 0.0156;
    const ir = g.createRadialGradient(cx, cz - 0.004, 0.002, cx, cz, R); if (em) { ir.addColorStop(0, '#7fd0ff'); ir.addColorStop(0.55, '#3f9ada'); ir.addColorStop(0.85, '#0c2c48'); ir.addColorStop(1, '#000'); } else { ir.addColorStop(0, '#e4f7ff'); ir.addColorStop(0.45, '#9fd6f4'); ir.addColorStop(0.78, '#4d95c4'); ir.addColorStop(0.92, '#12324e'); ir.addColorStop(1, '#0a1826'); }
    g.fillStyle = ir; g.beginPath(); g.arc(cx, cz, R, 0, 7); g.fill();
    for (let i = 0; i < 46; i++) { const a = (i / 46) * 6.283 + hr(i) * 0.1, r0 = 0.0062, r1 = R * (0.62 + 0.3 * hr(i + 9)); g.strokeStyle = em ? `rgba(170,225,255,${0.12 + 0.2 * hr(i + 3)})` : i % 2 ? `rgba(240,252,255,${0.2 + 0.3 * hr(i + 3)})` : `rgba(24,70,110,${0.2 + 0.25 * hr(i + 5)})`; g.lineWidth = 0.0005; g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cz + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * r1, cz + Math.sin(a) * r1); g.stroke(); }
    g.fillStyle = em ? '#000' : '#04060b'; g.beginPath(); g.arc(cx, cz, 0.0062, 0, 7); g.fill();
    if (!em) { const sh = g.createLinearGradient(0, 0.2 + up * 0.78, 0, 0.2 + up * 0.78 - 0.02); sh.addColorStop(0, 'rgba(40,52,84,0.34)'); sh.addColorStop(1, 'rgba(40,52,84,0)'); g.fillStyle = sh; g.fillRect(q > 0 ? 0 : -0.15, 0.12, 0.15, 0.2); }
    g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(cx - 0.0056, cz + 0.0022, 0.0026, 0.003, 0.3, 0, 7); g.fill(); g.globalAlpha = 0.75; g.beginPath(); g.arc(cx + 0.0054, cz - 0.0062, 0.0014, 0, 7); g.fill(); g.globalAlpha = 1; g.restore();
    if (em) continue;
    // upper lid: heavy tapered line with an outer flick; lower lid thin
    g.fillStyle = '#090b12'; g.beginPath(); g.moveTo(inn[0] - q * 0.002, inn[1] - 0.0015); top(g, 0); g.lineTo(q * 0.1165, 0.2165); g.bezierCurveTo(q * 0.094, 0.2175 + up, q * 0.052, 0.2068 + up, inn[0] - q * 0.002, inn[1] - 0.0015); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(30,18,26,0.75)'; g.lineWidth = 0.0013; g.beginPath(); g.moveTo(q * 0.05, 0.1895); g.bezierCurveTo(q * 0.062, 0.183, q * 0.1, 0.188, out[0], out[1]); g.stroke();
    const by = 0.2355 + bz * 0.95 + 0.006 * open + as * (q > 0 ? 0.0125 : -0.004), tl = Math.tan(-br * 0.8 - 0.045 - (q > 0 ? as * 0.1 : 0)); const fw = c01((-br - 0.17) / 0.2); if (fw > 0.02) { g.strokeStyle = `rgba(86,50,54,${0.6 * fw})`; g.lineWidth = 0.0016; g.beginPath(); g.moveTo(q * 0.0095, by - 0.013); g.quadraticCurveTo(q * 0.0065, by - 0.002, q * 0.0105, by + 0.009); g.stroke(); } const P = (x: number, z: number): [number, number] => [q * x, by + z * 1.2 + (x - 0.08) * tl];
    g.fillStyle = '#0d0f16'; g.beginPath(); g.moveTo(...P(0.024, -0.0045)); g.quadraticCurveTo(...P(0.07, 0.0045), ...P(0.104, 0.0062)); g.quadraticCurveTo(...P(0.124, 0.0035), ...P(0.139, -0.005)); g.quadraticCurveTo(...P(0.112, 0.0008), ...P(0.09, -0.0008)); g.quadraticCurveTo(...P(0.055, -0.0045), ...P(0.026, -0.0125)); g.closePath(); g.fill();
  }
};
/** LIPS2: natural closed lips, lower one fuller, soft highlight */
const lips = (g: G2, z: number, w: number) => { g.fillStyle = 'rgba(176,98,94,0.5)'; g.beginPath(); g.moveTo(-w, z - 0.001); g.quadraticCurveTo(-w * 0.45, z + 0.0056, -w * 0.13, z + 0.006); g.quadraticCurveTo(0, z + 0.004, w * 0.13, z + 0.006); g.quadraticCurveTo(w * 0.45, z + 0.0056, w, z - 0.001); g.quadraticCurveTo(w * 0.5, z - 0.0098, 0, z - 0.0102); g.quadraticCurveTo(-w * 0.5, z - 0.0098, -w, z - 0.001); g.fill(); g.fillStyle = 'rgba(255,226,220,0.26)'; g.beginPath(); g.ellipse(0, z - 0.0056, w * 0.32, 0.0014, 0, 0, 7); g.fill(); };
/** exactly one mouth: closed line (optional one-sided smirk) or one open shape */
const drawMouth = (g: G2, k: number, open: number, sk: number) => {
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 0.11 * k, 0.07 * k); g.setTransform(k, 0, 0, -k, 0.055 * k, 0.125 * k); g.lineCap = 'round'; const z = 0.0935;
  g.fillStyle = 'rgba(120,64,62,0.30)'; g.beginPath(); g.ellipse(0, z - 0.0115 - 0.014 * open, 0.0125, 0.0024, 0, 0, 7); g.fill();
  if (open > 0.06) { const h = 0.006 + 0.0165 * Math.min(1, open), w = 0.0265 - 0.003 * open; g.fillStyle = '#23090f'; g.beginPath(); g.moveTo(-w, z); g.bezierCurveTo(-w * 0.45, z + 0.0055, w * 0.45, z + 0.0055, w, z); g.bezierCurveTo(w * 0.62, z - h * 1.25, -w * 0.62, z - h * 1.25, -w, z); g.fill(); g.save(); g.clip(); g.fillStyle = '#dfe3ea'; if (open > 0.3) g.fillRect(-w * 0.62, z + 0.0006, w * 1.24, 0.006); g.restore(); g.strokeStyle = 'rgba(70,24,30,0.9)'; g.lineWidth = 0.0013; g.stroke(); }
  else { lips(g, z, 0.0225); g.strokeStyle = '#4a1f24'; g.lineWidth = 0.0015; g.beginPath(); g.moveTo(-0.0245, z - 0.0024); g.bezierCurveTo(-0.01, z + 0.0014, 0.008, z + 0.0008, 0.0235, z - 0.0018 + 0.0085 * sk); if (sk > 0.05) g.lineTo(0.0275, z + 0.0135 * sk); g.stroke(); if (sk > 0.05) { g.strokeStyle = `rgba(110,60,60,${0.5 * sk})`; g.lineWidth = 0.0014; g.beginPath(); g.moveTo(0.0325, z + 0.016); g.quadraticCurveTo(0.0365, z + 0.006, 0.0335, z - 0.002); g.stroke(); } }
};
/** articulated mouth (tools/viseme.py): A wide, I/E spread with teeth, O/U round and pushed out, M/B/P pressed */
const drawViseme = (g: G2, k: number, v: { h: number; w: number; r: number; te: number; to: number }) => {
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 0.11 * k, 0.07 * k); g.setTransform(k, 0, 0, -k, 0.055 * k, 0.125 * k); g.lineCap = 'round'; const z = 0.0935;
  const w = 0.0268 * v.w, up = 0.0012 + 0.0075 * v.h, dn = 0.0012 + 0.0215 * v.h;
  g.fillStyle = 'rgba(120,64,62,0.30)'; g.beginPath(); g.ellipse(0, z - dn - 0.0085, 0.0125, 0.0022, 0, 0, 7); g.fill();
  if (v.h < 0.05) { lips(g, z, w * 0.9); g.strokeStyle = '#4a1f24'; g.lineWidth = 0.0016; g.beginPath(); g.moveTo(-w * 0.93, z - 0.0012); g.bezierCurveTo(-w * 0.35, z + 0.0012, w * 0.35, z + 0.0012, w * 0.93, z - 0.0012); g.stroke(); return; }
  const shape = (e: number) => { const W = w + e, U = up + e, L = dn + e, c = lerp(0.62, 0.56, v.r), y = z - 0.001 * v.r; g.beginPath(); g.moveTo(-W, y); g.bezierCurveTo(-W * lerp(0.75, 1, v.r), y + U * 1.33, W * lerp(0.75, 1, v.r), y + U * 1.33, W, y); g.bezierCurveTo(W * (c + 0.42 * v.r), y - L * 1.33, -W * (c + 0.42 * v.r), y - L * 1.33, -W, y); g.closePath(); };
  g.fillStyle = `rgba(150,82,82,${0.45 + 0.4 * v.r})`; shape(0.0022 + 0.0022 * v.r); g.fill(); g.fillStyle = '#23090f'; shape(0); g.fill(); g.save(); shape(0); g.clip();
  if (v.to > 0.2 && v.h > 0.2) { g.fillStyle = '#a8505a'; g.beginPath(); g.ellipse(0, z - dn * 1.02, w * 0.6, dn * 0.42 * v.to, 0, 0, 7); g.fill(); }
  if (v.te > 0.2) { g.fillStyle = '#dfe3ea'; const th = Math.min(0.0062, (up + dn) * 0.42) * Math.min(1, v.te * 1.4); g.fillRect(-w * 0.8, z + up - th * 0.95, w * 1.6, th); }
  g.restore(); g.strokeStyle = 'rgba(60,20,26,0.9)'; g.lineWidth = 0.0012; shape(0); g.stroke();
};
const useCanvas = (w: number, h: number) => useMemo(() => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; return { g: c.getContext('2d')!, t, k: '' }; }, []);

// hair: swept-back locks (tapered tubes over the skull) + scalp shell + one loose strand
const lockGeo = (pts: number[][], w: number, th: number, seg = 18) => {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]))); const P: number[] = [], I: number[] = [], N = 8; const O3 = new THREE.Vector3(0, 0, HC);
  for (let i = 0; i <= seg; i++) { const t = i / seg, p = c.getPoint(t), T = c.getTangent(t), n0 = p.clone().sub(O3).normalize(), s = T.clone().cross(n0).normalize(), n = s.clone().cross(T).normalize(); const k = Math.pow(Math.sin(Math.PI * Math.min(1, 0.03 + t * 0.95)), 0.55) + 0.02; for (let j = 0; j < N; j++) { const a = (j / N) * 6.2832; const q = p.clone().addScaledVector(s, Math.cos(a) * w * k).addScaledVector(n, Math.sin(a) * th * k); P.push(q.x, q.y, q.z); } }
  for (let i = 0; i < seg; i++) for (let j = 0; j < N; j++) { const a = i * N + j, b = i * N + ((j + 1) % N), d = a + N, e = b + N; I.push(a, d, b, b, d, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
};
const skull = (x: number, a: number, k: number) => { const r = Math.sqrt(Math.max(0, 1 - x * x)); return [HRX * x * k, -HRY * r * Math.sin(a) * k, HC + HRZ * r * Math.cos(a) * k]; }; // a: angle from the crown toward the face
const HAIRG = (() => {
  const A: THREE.BufferGeometry[] = [], B: THREE.BufferGeometry[] = [];
  // flat blade: starts as a point at the hairline, widest at 40 %, ends in a long point
  const blade = (pts: number[][], w: number, th: number, seg = 26) => { const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]))); const P: number[] = [], I: number[] = [], N = 8, O3 = new THREE.Vector3(0, 0.02, HC); for (let i = 0; i <= seg; i++) { const t = i / seg, p = c.getPoint(t), T = c.getTangent(t), n0 = p.clone().sub(O3).normalize(), sd = T.clone().cross(n0).normalize(), n = sd.clone().cross(T).normalize(); const k = Math.pow(Math.sin(Math.PI * Math.pow(t, 0.95)), 1.1) + 0.004; for (let j = 0; j < N; j++) { const a = (j / N) * 6.2832; const q = p.clone().addScaledVector(sd, Math.cos(a) * w * k).addScaledVector(n, Math.sin(a) * th * k); P.push(q.x, q.y, q.z); } } for (let i = 0; i < seg; i++) for (let j = 0; j < N; j++) { const a = i * N + j, b = i * N + ((j + 1) % N), d = a + N, e = b + N; I.push(a, d, b, b, d, e); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; };
  const vol = (a: number) => 1.045 + 0.17 * Math.exp(-(((a - 0.55) / 0.5) ** 2)) + 0.05 * Math.exp(-(((a + 0.7) / 0.8) ** 2)); // extra volume above the forehead
  const L = [[-0.68, 0.9, 0.034], [-0.52, 0.96, 0.03], [-0.36, 0.99, 0.036], [-0.2, 1.01, 0.028], [-0.04, 1.02, 0.036], [0.13, 1.02, 0.03], [0.3, 1.0, 0.036], [0.47, 0.97, 0.03], [0.64, 0.92, 0.034]];
  L.forEach(([x, e, w], i) => { const dx = 0.06 * (hr(i + 4) - 0.3), k = (a: number) => vol(a) * Math.sqrt(1 - 0.12 * x * x) + 0.004; (i % 2 ? B : A).push(blade([skull(x, e, 1.03), skull(x + dx, e - 0.2, k(e - 0.2)), skull(x + dx * 1.6, e - 0.7, k(e - 0.7)), skull(x + dx * 1.2, e - 1.4, k(e - 1.4)), skull(x * 0.9, e - 2.1, k(e - 2.1) - 0.01), skull(x * 0.7, e - 2.75, 1.09)], w * 0.8, 0.0045)); });
  for (const q of [-1, 1]) for (let i = 0; i < 4; i++) { const z0 = 0.31 - i * 0.034, y0 = i > 1 ? 0.05 : -0.1 + i * 0.02, d1 = i > 1 ? 0.035 : 0.05, d2 = i > 1 ? 0.08 : 0.13; const R = (y: number, z: number, k: number) => { const Z = (z - HC) / HRZ, Y = y / HRY; return [q * HRX * Math.sqrt(Math.max(0.02, 1 - Z * Z - Y * Y)) * k, y * k, z]; }; (i % 2 ? B : A).push(blade([R(y0, z0, 1.02), R(y0 + d1, z0 + 0.006, 1.065), R(y0 + d2, z0 - 0.008, 1.085), R(Math.min(0.17, y0 + 0.23), z0 - 0.035, 1.075), [q * 0.05, 0.212, z0 - 0.085]], 0.022, 0.007)); }
  // shell with a real hairline, volume and uv running along the strands
  const HL: number[][] = [[0, 1.0], [0.4, 1.0], [0.62, 0.98], [0.86, 1.24], [1.08, 1.5], [1.2, 1.72], [1.32, 1.75], [1.43, 1.6], [1.72, 1.47], [2.05, 1.98], [2.5, 2.28], [3.1416, 2.36]]; const ph = (a: number) => { const x = Math.abs(a); for (let i = 1; i < HL.length; i++) if (x <= HL[i][0]) { const t = c01((x - HL[i - 1][0]) / (HL[i][0] - HL[i - 1][0])); return lerp(HL[i - 1][1], HL[i][1], t); } return 2.36; };
  const P: number[] = [], U: number[] = [], I: number[] = [], SG = 144, RW = 30; for (let j = 0; j <= SG; j++) { const az = -Math.PI + (j / SG) * 2 * Math.PI, fr = Math.max(0, Math.cos(az)); for (let i = 0; i <= RW; i++) { const pp = (i / RW) * ph(az), ed = 1 - Math.pow(i / RW, 7); const a = pp * (Math.cos(az) >= 0 ? fr : Math.cos(az)); const x = Math.sin(pp) * Math.sin(az); const k = 1.012 + (vol(a) - 1.012) * ed * (0.55 + 0.45 * Math.sqrt(Math.max(0, 1 - x * x))); { const lk = Math.max(k, 1 + 0.03 * ss(c01(-Math.cos(pp) / 0.3)) * (1 - 0.6 * Math.pow(i / RW, 12))); P.push(...headPt(CHIN.A, lk * x, -lk * Math.sin(pp) * Math.cos(az), lk * Math.cos(pp))); } U.push(x * 0.5 + 0.5, a / 5 + 0.5); } } for (let j = 0; j < SG; j++) for (let i = 0; i < RW; i++) { const a = j * (RW + 1) + i, b = a + RW + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
  const shell = new THREE.BufferGeometry(); shell.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); shell.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); shell.setIndex(I); shell.computeVertexNormals();
  const loose = blade([skull(0.16, 0.55, 1.12), skull(0.2, 0.8, 1.09), ...[[0.04, 0.362], [0.055, 0.33], [0.062, 0.295], [0.06, 0.268], [0.053, 0.246]].map(([x, z], i) => [x, faceY(CHIN.A, x, z) - [0.012, 0.008, 0.0055, 0.0045, 0.004][i], z])], 0.0062, 0.0028, 34); // one deliberate strand, resting on the forehead
  return { A: mergeGeometries(A)!, B: mergeGeometries(B)!, shell, loose };
})();
const strandTex = () => ctex('austrand', 1024, 64, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); for (let i = 0; i < 520; i++) { const v = Math.floor(70 + 150 * hr(i)); g.fillStyle = `rgba(${v},${v},${v},0.55)`; g.fillRect(hr(i + 3) * w, 0, 1 + 3 * hr(i + 5), h); } });

const Head: React.FC<{ face: CharPose['face']; gz: number[]; f: number; chin?: string }> = ({ face, gz, f, chin = 'A' }) => {
  const G = faceOf(chin);
  const c = useCanvas((EX1 - EX0) * EK, (EZ1 - EZ0) * EK), e = useCanvas((EX1 - EX0) * EK / 2, (EZ1 - EZ0) * EK / 2), mo = useCanvas(0.11 * 8000, 0.07 * 8000); const r = (v: number, n = 200) => Math.round(v * n) / n;
  const op = r(Math.max(0, Math.min(1.1, face.eyes))), gx = r(gz[0] + (face.gaze?.[0] ?? 0) * 0.6), gy = r(gz[1] + (face.gaze?.[1] ?? 0) * 0.6), as = r(face.asym ?? 0, 100), ck = r(face.cheek ?? 0, 60), bz = r(face.browZ, 2000), br = r(face.browRot); const k1 = [op, gx, gy, bz, br, as, ck].join(); if (c.k !== k1) { drawEyes(c.g, EK, op, gx, gy, bz, br, false, as, ck); drawEyes(e.g, EK / 2, op, gx, gy, bz, br, true, as, ck); c.k = k1; c.t.needsUpdate = true; e.t.needsUpdate = true; }
  const V = face.vis; const mk = V ? [r(V.h, 80), r(V.w, 80), r(V.r, 40), r(V.te, 40), r(V.to, 40)] : [r(face.open, 60), r(face.skew ?? 0, 60)]; if (mo.k !== mk.join()) { if (V) drawViseme(mo.g, 8000, { h: mk[0], w: mk[1], r: mk[2], te: mk[3], to: mk[4] }); else drawMouth(mo.g, 8000, mk[0], mk[1]); mo.k = mk.join(); mo.t.needsUpdate = true; }
  const mE = useMemo(() => new THREE.MeshToonMaterial({ map: c.t, emissiveMap: e.t, emissive: '#ffffff', emissiveIntensity: 0.8, gradientMap: toonGradient(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), []), mM = useMemo(() => new THREE.MeshToonMaterial({ map: mo.t, gradientMap: toonGradient(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), []);
  return (
    <group>
      <mesh geometry={G.head} material={MX.skinF} castShadow receiveShadow morphTargetInfluences={[Math.min(1.1, V ? V.h : face.open)]} />
      {EARG.map((g, i) => <mesh key={i} geometry={g} material={EARM} castShadow receiveShadow />)}
      <mesh geometry={G.eyes} material={mE} renderOrder={3} /><mesh geometry={G.mouth} material={mM} renderOrder={3} />
      <mesh geometry={HAIRG.shell} castShadow receiveShadow><meshStandardMaterial color="#0b0f18" roughness={0.5} bumpMap={strandTex()} bumpScale={1.4} side={THREE.DoubleSide} /></mesh><mesh geometry={HAIRG.A} material={MX.hair} castShadow receiveShadow /><mesh geometry={HAIRG.B} material={MX.hair2} castShadow receiveShadow />
      <group rotation={[0, 0, 0.03 * Math.sin(f / 17)]}><mesh geometry={HAIRG.loose} material={MX.hair} /></group>
    </group>
  );
};

// ------------------------------------------------------------------ the coat
const sup = (th: number, a: number, b: number, n = 2.7) => { const s = Math.sin(th), c = Math.cos(th); return [a * Math.sign(s) * Math.pow(Math.abs(s), 2 / n), -b * Math.sign(c) * Math.pow(Math.abs(c), 2 / n)]; };
const PROF: number[][] = [[0.0, 0.182, 0.125, 0.12], [0.13, 0.152, 0.11, 0.1], [0.22, 0.17, 0.12, 0.17], [0.32, 0.208, 0.134, 0.34], [0.41, 0.232, 0.132, 0.44], [0.47, 0.215, 0.116, 0.52], [0.515, 0.15, 0.1, 0.66], [0.545, 0.095, 0.09, 0.95]]; // z, a, b, opening half-angle
const prof = (z: number) => { let i = 1; while (i < PROF.length - 1 && z > PROF[i][0]) i++; const A = PROF[i - 1], B = PROF[i], t = c01((z - A[0]) / (B[0] - A[0])); return A.map((v, k) => lerp(v, B[k], t)); };
const grid = (nu: number, nv: number, fn: (u: number, v: number) => number[]) => { const P: number[] = [], I: number[] = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(...fn(i / nu, j / nv)); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; I.push(a, a + 1, b, b, a + 1, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; };
const COAT_UP = grid(64, 26, (u, v) => { const [z, a, b, o] = prof(v * 0.545); const q = sup(lerp(o, 2 * Math.PI - o, u), a, b); return [q[0], q[1], z]; });
const KNIT = grid(40, 16, (u, v) => { const [z, a, b] = prof(v * 0.545); const q = sup(lerp(0, 2 * Math.PI, u), a * 0.93, b * 0.9); return [q[0], q[1], z]; });
const COLLAR = grid(48, 8, (u, v) => { const o = lerp(0.62, 0.86, v); const th = lerp(o, 2 * Math.PI - o, u); const bk = (1 - Math.cos(th)) / 2; const r = lerp(0.098, 0.158, Math.pow(v, 0.8)); const q = sup(th, r * 1.08, r * 0.98, 2.1); return [q[0], q[1] + 0.012, 0.51 + v * (0.055 + 0.06 * bk)]; });
const LAPEL = [1, -1].map((s) => grid(6, 18, (u, v) => { const z = lerp(0.115, 0.525, v); const [, a, b, o] = prof(z); const w = 0.62 * Math.sin(Math.PI * Math.min(1, 0.1 + v * 0.95)) * (v > 0.72 ? 0.72 + 0.28 * Math.sin((v - 0.72) * 20) : 1); const q = sup(o + w * u, a + 0.011 + 0.006 * Math.sin(Math.PI * u), b + 0.011 + 0.008 * Math.sin(Math.PI * u)); return [s * q[0], q[1], z]; }));
const NU = 60, NV = 18, CLEN = 0.66;
type M4 = THREE.Matrix4;
/** skirt of the coat in rig world space: every row follows the hips with its own delay (tails trail, swing and flare), legs push it out; `sit` wraps it over the thighs */
const skirt = (geo: THREE.BufferGeometry, pose: (f: number) => CharPose, f: number, sit: number, wind: number[], flap: number) => {
  const p0 = pose(f), l0 = fk(p0); const tor = worldOf(l0, 'breath'); const hip = (q: CharPose) => { const l = fk(q); return l.root.clone().multiply(l.hips); }; const H0 = hip(p0);
  const pt = (n: string) => new THREE.Vector3().setFromMatrixPosition(worldOf(l0, n)); const legs = (['L', 'R'] as const).map((s) => [pt(`hip${s}`), pt(`knee${s}`), pt(`ankle${s}`)]);
  const P = geo.attributes.position as THREE.BufferAttribute; const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3(); const o0 = PROF[0][3], cy = Math.cos(p0.yaw), sy = Math.sin(p0.yaw);
  for (let j = 0; j <= NV; j++) {
    const s = j / NV, lag = 8.5 * Math.pow(s, 1.25); const q0 = pose(f - lag), q = { ...q0, yaw: p0.yaw + Math.max(-0.75 * s, Math.min(0.75 * s, q0.yaw - p0.yaw)) }, M = hip(q), q2 = { yaw: q.yaw - (q0.yaw - pose(f - lag - 2).yaw) }; const om = Math.min(1, Math.abs(q.yaw - q2.yaw) * 4.2); const lead = Math.min(1, 0.13 / Math.max(0.001, Math.hypot(q.root[0] - p0.root[0], q.root[1] - p0.root[1])));
    const e = M.elements; e[12] = p0.root[0] + (q.root[0] - p0.root[0]) * lead; e[13] = p0.root[1] + (q.root[1] - p0.root[1]) * lead;
    const fl = 1 + s * (0.34 + 0.75 * om), a = 0.182 * fl, b = 0.125 * (1 + s * (1.05 + 0.7 * om)), o = lerp(o0, 0.2 + 0.25 * om, Math.min(1, s * 1.3)), wj = ss(s / 0.2);
    for (let i = 0; i <= NU; i++) {
      const u = 1 - i / NU, th = lerp(o, 2 * Math.PI - o, u); const fold = 1 + s * 0.075 * Math.sin(th * 7 + 0.6) * (1 - 0.4 * om); const w = flap * s * (0.035 * Math.sin(th * 2.3 + s * 4.2 - f * 0.21) + 0.02 * Math.sin(th * 4.1 - s * 3 - f * 0.34)); const xy = sup(th, (a + w) * fold, (b + w) * fold, lerp(2.7, 2.2, s));
      v1.set(xy[0], xy[1], 0.004 - s * CLEN + 0.5 * om * s * s * 0.22); v2.copy(v1); v1.applyMatrix4(tor); v2.applyMatrix4(M); v1.lerp(v2, wj); const bk = 0.3 + 0.7 * ss(0.5 - 0.6 * Math.cos(th)); v1.x += wind[0] * s * s * bk; v1.y += -wind[2] * s * s * bk; v1.z += wind[1] * s * s * bk;
      if (sit < 0.99) { const lx = (a: THREE.Vector3) => (a.x - p0.root[0]) * cy + (a.y - p0.root[1]) * sy, ly = (a: THREE.Vector3) => -(a.x - p0.root[0]) * sy + (a.y - p0.root[1]) * cy; let X = lx(v1), Y = ly(v1); for (const L of legs) { const z = v1.z, k = z > L[1].z ? 0 : 1, t = c01((L[k].z - z) / Math.max(0.03, L[k].z - L[k + 1].z)); c.copy(L[k]).lerp(L[k + 1], t); const cX = lx(c), cY = ly(c), w = (1 - ss((Math.abs(X - cX) - 0.095) / 0.12)) * ss(s / 0.25), R = 0.105; if (Math.cos(th) > 0) Y = lerp(Y, Math.min(Y, cY - R), w); else Y = lerp(Y, Math.max(Y, cY + R), w); } v1.x = p0.root[0] + X * cy - Y * sy; v1.y = p0.root[1] + X * sy + Y * cy; }
      if (sit > 0.01) { // seated: each half drapes over its own thigh, then hangs past the knee
        const sd = u < 0.5 ? 0 : 1, h = sd ? 1 - u : u, qh = h * 2, L = legs[sd], sg = sd ? -1 : 1; const D = s * CLEN, T = Math.min(1, D / 0.37), kn = ss((D - 0.29) / 0.16); d.copy(L[1]).sub(L[0]).normalize(); const sh = c.copy(L[2]).sub(L[1]).normalize().clone(); const base = L[0].clone().lerp(L[1], T); if (D > 0.37) base.addScaledVector(sh, D - 0.37);
        const lat = new THREE.Vector3(sg, 0, 0).transformDirection(H0), dir = d.clone().lerp(sh, kn).normalize(), nn = lat.clone().cross(dir).normalize(); if (nn.z < -0.2 || (kn > 0.5 && nn.dot(new THREE.Vector3(0, -1, 0).transformDirection(H0)) < 0)) nn.negate(); const ph = lerp(128, -58, qh) * DEG, R = 0.108 + 0.022 * s; const w3 = base.addScaledVector(lat, Math.cos(ph) * R).addScaledVector(nn, Math.sin(ph) * R); v1.lerp(w3, sit * ss(s / 0.12));
      }
      P.setXYZ(j * (NU + 1) + i, v1.x, v1.y, v1.z);
    }
  }
  // two light smoothing passes along the rows and columns (no kinks where a leg meets the cloth)
  const A = P.array as Float32Array, W1 = NU + 1; for (let it = 0; it < 3; it++) { const B = A.slice(); for (let j = 1; j < NV; j++) for (let i = 1; i < NU; i++) for (let k = 0; k < 3; k++) { const q = (j * W1 + i) * 3 + k; A[q] = B[q] * 0.4 + (B[q - 3] + B[q + 3] + B[q - W1 * 3] + B[q + W1 * 3]) * 0.15; } }
  P.needsUpdate = true; geo.computeVertexNormals();
};

const SNU = 20, SNV = 34;
/** sleeve + shoulder as ONE surface (rig world space): slopes from the collar over the shoulder, bends softly at the elbow, ends in a cuff */
const sleeve = (geo: THREE.BufferGeometry, l: Record<string, THREE.Matrix4>, sd: 'L' | 'R') => {
  const sx = sd === 'L' ? 1 : -1, ch = worldOf(l, 'chest'), el = worldOf(l, `el${sd}`); const V = (m: THREE.Matrix4, x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyMatrix4(m); const E = V(el, 0, 0, 0), S0 = V(ch, sx * 0.222, 0, -0.05), W0 = V(el, 0, 0, -0.238);
  const c = new THREE.CatmullRomCurve3([V(ch, sx * 0.045, 0.012, -0.03), V(ch, sx * 0.15, 0.008, -0.028), S0, S0.clone().lerp(E, 0.45), S0.clone().lerp(E, 0.86), E.clone().lerp(W0, 0.16), E.clone().lerp(W0, 0.6), W0], false, 'centripetal'); const R = [0.06, 0.069, 0.064, 0.0565, 0.052, 0.0515, 0.0475, 0.0475];
  const P = geo.attributes.position as THREE.BufferAttribute; let n = new THREE.Vector3(0, 0, 1).transformDirection(ch); const T0 = new THREE.Vector3();
  for (let j = 0; j <= SNV; j++) { const t = j / SNV, q = c.getPoint(t), T = c.getTangent(t); if (j) n.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(T0, T)); T0.copy(T); n.addScaledVector(T, -n.dot(T)).normalize(); const b = T.clone().cross(n); const k = t * 7, i0 = Math.min(6, Math.floor(k)); let r = lerp(R[i0], R[i0 + 1], ss(k - i0)); r *= 1 + 0.035 * Math.sin(t * 46) * Math.exp(-(((t - 0.62) / 0.12) ** 2)); if (t > 0.93) r *= 1.09; for (let i = 0; i <= SNU; i++) { const a = (i / SNU) * 6.28319, ex = Math.cos(a) * r * (t < 0.3 ? 0.86 : 1), ey = Math.sin(a) * r; P.setXYZ(j * (SNU + 1) + i, q.x + n.x * ex + b.x * ey, q.y + n.y * ex + b.y * ey, q.z + n.z * ex + b.z * ey); } }
  P.needsUpdate = true; geo.computeVertexNormals();
};
const COAT2 = (() => { const m = MX.coat.clone(); m.side = THREE.DoubleSide; return rimify(m, 0.62, 3.2); })();

// ------------------------------------------------------------------ gloved hand. h = [index, middle, ring, pinky curl 0..1, thumb curl, thumb opposition, roll deg, pitch deg, spread]
const caps = new Map<string, THREE.BufferGeometry>();
const cap = (r: number, l: number) => { const k = `${r}|${l}`; let g = caps.get(k); if (!g) { g = new THREE.CapsuleGeometry(r, l, 5, 12); g.rotateX(Math.PI / 2); g.translate(0, 0, -l / 2); caps.set(k, g); } return g; };
const PALM = (() => { const g = new THREE.SphereGeometry(1, 24, 16); const p = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const f = (v: number, e: number) => Math.sign(v) * Math.pow(Math.abs(v), e); p.setXYZ(i, f(p.getX(i), 0.6) * 0.041, f(p.getY(i), 0.7) * 0.0185, f(p.getZ(i), 0.65) * 0.049); } g.computeVertexNormals(); return g; })();
export const HAND0 = [0.4, 0.46, 0.52, 0.58, 0.4, 0.45, 80, 0, 0];
const Hand: React.FC<{ sx: number; h: number[]; children?: React.ReactNode }> = ({ sx, h, children }) => (
  <group rotation={[h[7] * DEG, 0, -sx * h[6] * DEG]}>
    <mesh geometry={cap(0.034, 0.03)} material={MX.glove} position={[0, 0, 0.03]} castShadow />
    <mesh material={MX.seam} position={[0, 0, 0.024]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.0365, 0.0365, 0.004, 20]} /></mesh>
    <mesh geometry={PALM} material={MX.glove} position={[0, 0, -0.047]} castShadow />
    {[0, 1, 2, 3].map((i) => { const c = h[i], L = [0.95, 1.06, 1, 0.8][i], r = [0.0115, 0.0118, 0.0114, 0.0102][i]; return (
      <group key={i} position={[-sx * (0.0295 - i * 0.0195), 0.001, -0.086 + 0.004 * Math.abs(i - 1.3)]} rotation={[0, sx * (1.4 - i) * 0.1 * h[8] * 3, 0]}><group rotation={[c * 1.45, 0, 0]}><mesh geometry={cap(r, 0.036 * L)} material={MX.glove} castShadow />
        <group position={[0, 0, -0.036 * L]} rotation={[c * 1.7, 0, 0]}><mesh geometry={cap(r * 0.96, 0.025 * L)} material={MX.glove} castShadow /><group position={[0, 0, -0.025 * L]} rotation={[c * 1.05, 0, 0]}><mesh geometry={cap(r * 0.9, 0.016 * L)} material={MX.glove} castShadow /></group></group></group></group>); })}
    <group position={[-sx * 0.033, 0.006, -0.026]} rotation={[h[5] * 1.05, sx * (0.75 - 0.55 * h[5]), 0]}><mesh geometry={cap(0.0145, 0.034)} material={MX.glove} castShadow /><group position={[0, 0, -0.034]} rotation={[h[4] * 0.9, -sx * h[4] * 0.35, 0]}><mesh geometry={cap(0.0125, 0.027)} material={MX.glove} castShadow /></group></group>
    {children}
  </group>
);

const N: React.FC<{ m: M4; children?: React.ReactNode }> = ({ m, children }) => <group matrixAutoUpdate={false} matrix={m}>{children}</group>;
const tube = (() => { const m = new Map<string, THREE.BufferGeometry>(); return (r0: number, r1: number, l: number) => { const k = `${r0}|${r1}|${l}`; let g = m.get(k); if (!g) { g = new THREE.CylinderGeometry(r0, r1, l, 24, 1); g.rotateX(Math.PI / 2); g.translate(0, 0, -l / 2); m.set(k, g); } return g; }; })();
const S1 = new THREE.SphereGeometry(1, 24, 16);
/** the narrator. o.hk = {L:[{at,h}],R:[...]} hand tracks, o.gz = [{at,g:[x,y]}] gaze, o.keys: sit 0..1, wind [x,y,z], flap; o.hold = things carried in a hand frame */
const Noir: React.FC<{ o: O; pose: (f: number) => CharPose; f: number }> = ({ o, pose, f }) => {
  const p = pose(f), l = fk(p); const sit = sample<number>(o.keys, 'sit', f, o.sit ?? 0), wind = sample<number[]>(o.keys, 'wind', f, o.wind ?? [0, 0, 0]), flap = sample<number>(o.keys, 'flap', f, o.flap ?? 0.35);
  const rm = o.rim ?? {}; RIM.rimC.value.set(rm.c ?? '#a8d4ff'); RIM.rimK.value = rm.k ?? 1; const rd = rm.d ?? [-0.8, 0.45, -0.1]; RIM.rimD.value.set(rd[0], rd[1], rd[2]);
  const sk = useMemo(() => grid(NU, NV, (u, v) => [u, 0, v]), []); skirt(sk, pose, f, sit, wind, flap); const slv = useMemo(() => [grid(SNU, SNV, (u, v) => [u, 0, v]), grid(SNU, SNV, (u, v) => [u, 0, v])], []); sleeve(slv[0], l, 'L'); sleeve(slv[1], l, 'R'); const gz = sample<number[]>(o.gz, 'g', f, [0, 0]);
  const fpAt = (s: 'L' | 'R') => { const a: number[] = o.fp[s], x = Math.max(0, Math.min(a.length - 1, f)), i = Math.floor(x); return lerp(a[i], a[Math.min(a.length - 1, i + 1)], x - i); }; // foot pitch, toe-up positive
  const arm = (s: 'L' | 'R') => { const sx = s === 'L' ? 1 : -1; const h = sample<number[]>(o.hk?.[s], 'h', f, HAND0); return (
    <N m={l[`sh${s}`]}><N m={l[`el${s}`]}>{[0, 1].map((k) => <mesh key={k} geometry={S1} material={MX.steel} scale={0.0065} position={[-sx * 0.05, 0.03, -0.2 - k * 0.02]} />)}
        <group position={[0, 0, -L2 + 0.018]}><Hand sx={sx} h={h}>{(o.hold ?? []).filter((q: any) => q.hand === s).map((q: any, i: number) => { if (sample<number>(q.keys, 'visible', f, 1) < 0.5) return null; return <group key={i} position={sample<number[]>(q.keys, 'pos', f, q.pos ?? [0, 0, 0]) as any} rotation={rad(sample<number[]>(q.keys, 'rot', f, q.rot ?? [0, 0, 0]))}><PropBody o={q} f={f} /></group>; })}</Hand></group>
      </N></N>); };
  return (
    <>
      <mesh geometry={sk} material={MX.coat} castShadow receiveShadow frustumCulled={false} /><mesh geometry={sk} material={MX.coatIn} frustumCulled={false} />{slv.map((g, i) => <mesh key={i} geometry={g} material={COAT2} castShadow receiveShadow frustumCulled={false} />)}
      <N m={l.root}><N m={l.hips}>
        <mesh geometry={S1} material={MX.pants} scale={[0.17, 0.112, 0.1]} castShadow />
        {(['L', 'R'] as const).map((s) => <N key={s} m={l[`hip${s}`]}><mesh geometry={tube(0.083, 0.066, 0.37)} material={MX.pants} castShadow receiveShadow /><N m={l[`knee${s}`]}><mesh geometry={S1} material={MX.pants} scale={0.066} /><mesh geometry={tube(0.065, 0.058, 0.335)} material={MX.pants} castShadow receiveShadow /><N m={l[`ankle${s}`]}><group rotation={[o.fp ? -(p.legs[s][0] + p.legs[s][1]) - fpAt(s) * DEG : -(p.legs[s][0] + p.legs[s][1]) * 0.85, 0, 0]}>
          <mesh geometry={S1} material={MX.shoe} position={[0, -0.022, -0.012]} scale={[0.052, 0.085, 0.046]} castShadow /><mesh geometry={S1} material={MX.shoe} position={[0, -0.095, -0.028]} scale={[0.049, 0.086, 0.031]} castShadow /><mesh geometry={S1} material={MX.seam} position={[0, -0.056, -0.052]} scale={[0.05, 0.122, 0.011]} castShadow /></group></N></N></N>)}
        <N m={l.spine}><N m={l.breath}>
          <mesh geometry={KNIT} material={MX.knit} receiveShadow /><mesh geometry={COAT_UP} material={MX.coat} castShadow receiveShadow /><mesh geometry={COAT_UP} material={MX.coatIn} /><mesh geometry={COLLAR} material={MX.collar} castShadow receiveShadow />{LAPEL.map((g, i) => <mesh key={i} geometry={g} material={MX.lapel} receiveShadow />)}
          {[[0.044, 0.155], [0.044, 0.1], [-0.044, 0.155], [-0.044, 0.1]].map(([x, z], i) => <mesh key={i} geometry={S1} material={MX.steel} position={[x, -0.119, z]} scale={[0.0105, 0.005, 0.0105]} />)}
          <mesh material={MX.lapel} position={[0, 0.113, 0.13]}><boxGeometry args={[0.18, 0.012, 0.034]} /></mesh>{[-1, 1].map((q) => <mesh key={q} geometry={S1} material={MX.steel} position={[q * 0.075, 0.12, 0.13]} scale={[0.01, 0.005, 0.01]} />)}
          <N m={l.chest}><N m={l.neck}><mesh geometry={tube(0.077, 0.086, 0.13)} material={MX.knit} position={[0, 0, 0.05]} /><mesh material={MX.knit} position={[0, 0, 0.044]}><torusGeometry args={[0.073, 0.0145, 10, 32]} /></mesh><mesh geometry={tube(0.064, 0.07, 0.2)} material={MX.skin} position={[0, 0.012, 0.2]} />
            <N m={l.head}><group position={[0, 0, 0.04 / HEAD_SCALE]} scale={(o.hs ?? 0.75) / HEAD_SCALE}><Head face={p.face} gz={gz} f={f} chin={o.chin} /></group></N></N>{arm('L')}{arm('R')}</N>
        </N></N>
      </N></N>
    </>
  );
};

const CONV = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
const AuCast: React.FC<{ o: O }> = ({ o }) => {
  const f = useCurrentFrame();
  const world = useMemo(() => new World({ id: o.id, frames: 99999, sets: { main: [0, 0, 0] }, actors: o.actors.map((a: any) => ({ ...a, set: 'main' })) as any, props: [], shots: [{ at: 0, set: 'main', keys: [{ at: 0, pos: [0, -3, 1.5], aim: [0, 0, 1] }] }] } as any), [o]);
  if (sample<number>(o.keys, 'visible', f, 1) < 0.5) return null; const s = o.sc ?? 1;
  return <group scale={[s, o.mirror ? -s : s, s]}><group matrixAutoUpdate={false} matrix={CONV}>{Object.entries(world.actors).map(([id, a]) => a.cfg.look === 'au_narator' ? <Noir key={id} o={o} pose={(x) => a.poseAt(x)} f={f} /> : <React.Fragment key={id}><Character id={id} look={a.look} pose={a.poseAt(f)} />{o.tear && <Tear pose={a.poseAt(f)} t={o.tear} f={f} />}</React.Fragment>)}</group></group>;
};
/** one tear hanging on the cheek (frozen with its actor) */
const Tear: React.FC<{ pose: CharPose; t: number[]; f: number }> = ({ pose, t, f }) => { const m = worldOf(fk(pose), 'head'); const u = c01((f - t[1]) / 22); if (u <= 0) return null; const z = lerp(0.168, 0.132, u), x = t[0] * 0.098; return <N m={m}><group position={[x, -0.2 * Math.sqrt(1 - (x / 0.21) ** 2 - ((z - 0.21) / 0.227) ** 2) - 0.004, z]}><mesh scale={[0.0062, 0.0055, 0.0092]}><sphereGeometry args={[1, 18, 14]} /><meshStandardMaterial color="#8fc8ee" emissive="#5fb0e8" emissiveIntensity={0.35} roughness={0.04} transparent opacity={0.85} /></mesh><mesh position={[-0.0018, -0.0046, 0.003]} scale={0.0016}><sphereGeometry args={[1, 10, 8]} /><meshBasicMaterial color="#ffffff" /></mesh></group></N>; };

// ------------------------------------------------------------------ instance pool for static set dressing (one draw call per shape)
class Pool { m: Record<string, THREE.Matrix4[]> = {}; c: Record<string, string[]> = {}; add(g: 'B' | 'C' | 'S' | 'T', x: number, y: number, z: number, sx: number, sy: number, sz: number, c: string, rx = 0, ry = 0, rz = 0) { (this.m[g] ??= []).push(TRS(x, y, z, rx * DEG, ry * DEG, rz * DEG, sx, sy, sz)); (this.c[g] ??= []).push(c); return this; } rod(a: number[], b: number[], r: number, c: string) { (this.m.C ??= []).push(bar(a, b, r)); (this.c.C ??= []).push(c); return this; } }
const GEO: Record<string, THREE.BufferGeometry> = { B: G_B, C: G_C, S: G_S, T: G_T };
const Pooled: React.FC<{ p: Pool; r?: number; m?: number; shadow?: boolean; glow?: boolean }> = ({ p, r = 0.8, m = 0, shadow = true, glow }) => { const mat = useMemo(() => (glow ? new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false }) : new THREE.MeshStandardMaterial({ color: '#fff', roughness: r, metalness: m })), []); return <>{Object.keys(p.m).map((g) => <Inst key={g} geo={GEO[g]} mats={p.m[g]} colors={p.c[g]} mat={mat} shadow={shadow && !glow} />)}</>; };
/** additive light shaft hanging from p (apex) */
const CONE_M = { v: 'varying vec3 vn; varying vec3 vv; varying float h; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vn = normalize(normalMatrix*normal); vv = normalize(-mv.xyz); h = position.y + 0.5; gl_Position = projectionMatrix*mv; }', f: 'uniform vec3 c; uniform float o; varying vec3 vn; varying vec3 vv; varying float h; void main(){ float e = pow(abs(dot(normalize(vn), normalize(vv))), 1.6); gl_FragColor = vec4(c * o * e * pow(h, 1.5), 1.0); }' };
const Shaft: React.FC<{ p: number[]; h: number; r0?: number; r1: number; c?: string; o?: number; rot?: number[] }> = ({ p, h, r0 = 0.08, r1, c = '#a8d4ff', o = 0.3, rot }) => { const m = useMemo(() => new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(c) }, o: { value: o } }, vertexShader: CONE_M.v, fragmentShader: CONE_M.f, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), []); m.uniforms.o.value = o; return o > 0.004 ? <group position={p as any} rotation={rot ? rad(rot) : undefined}><mesh position={[0, -h / 2, 0]} material={m} renderOrder={6}><cylinderGeometry args={[r0, r1, h, 40, 1, true]} /></mesh></group> : null; };
/** soft drifting fog cards: o.n, box, center, size, c, op, drift; keys part 0..1 pushes them away from x = 0 */
const fogTex = () => ctex('aufog', 256, 256, (g, w) => { g.clearRect(0, 0, w, w); for (let i = 0; i < 26; i++) { const a = hr(i) * 6.28, d = 62 * hr(i + 4), r = 30 + 42 * hr(i + 8), x = w / 2 + Math.cos(a) * d, y = w / 2 + Math.sin(a) * d * 0.7; const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,255,255,0.16)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); } });
const Fog: React.FC<{ o: O }> = ({ o }) => {
  const f = useCurrentFrame(), n = o.n ?? 14, [bx, by, bz] = o.box ?? [6, 1.2, 14], c = o.center ?? [0, 0.5, -4], S = o.size ?? 3, d = o.drift ?? [0.25, 0, 0.1], part = sample<number>(o.keys, 'part', f, 0), pz = sample<number>(o.keys, 'pz', f, 0), op = sample<number>(o.keys, 'op', f, o.op ?? 0.35);
  return <group>{Array.from({ length: n }, (_, k) => { const life = (hr(k + 5) + f * 0.0022 * (0.6 + hr(k + 2))) % 1; let x = c[0] + (((hr(k) + (d[0] * f) / 30 / bx) % 1 + 1) % 1 - 0.5) * bx, z = c[2] + (((hr(k + 1) + (d[2] * f) / 30 / bz) % 1 + 1) % 1 - 0.5) * bz; const near = Math.exp(-((z - pz) ** 2) / 3); const sg = x >= 0 ? 1 : -1; x += sg * part * near * 1.5; const s = S * (0.7 + 0.6 * hr(k + 3)); return <sprite key={k} position={[x, c[1] + (hr(k + 6) - 0.5) * by, z]} scale={[s * 1.5, s * 0.8, 1]} renderOrder={5}><spriteMaterial map={fogTex()} color={o.c ?? '#6f97c4'} transparent depthWrite={false} opacity={op * Math.sin(Math.PI * life)} rotation={hr(k) * 6} /></sprite>; })}</group>;
};

// ------------------------------------------------------------------ textures
const brickTex = () => ctex('aubrick', 512, 512, (g, w) => { g.fillStyle = '#2a303b'; g.fillRect(0, 0, w, w); const bh = 32, bw = 64; for (let j = 0; j < 16; j++) for (let i = -1; i < 9; i++) { const v = hr(i * 7.3 + j * 13.1), x = i * bw + (j % 2 ? 32 : 0); const b = 70 + 46 * v; g.fillStyle = `rgb(${b * 0.86},${b * 0.92},${b * 1.08})`; g.fillRect(x + 2, j * bh + 2, bw - 4, bh - 4); g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(x + 2, j * bh + 2, bw - 4, 3); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x + 2, j * bh + bh - 6, bw - 4, 4); } for (let i = 0; i < 26; i++) { const x = hr(i) * w, gr = g.createLinearGradient(0, 0, 0, w); gr.addColorStop(0, 'rgba(0,0,0,0.0)'); gr.addColorStop(0.5, 'rgba(6,10,18,0.35)'); gr.addColorStop(1, 'rgba(0,0,0,0.0)'); g.fillStyle = gr; g.fillRect(x, 0, 5 + 22 * hr(i + 3), w); } });
const wetCol = () => ctex('auwet', 512, 512, (g, w) => { g.fillStyle = '#1a212c'; g.fillRect(0, 0, w, w); for (let i = 0; i < 2600; i++) { const v = hr(i); g.fillStyle = v > 0.5 ? `rgba(150,180,215,${0.05 + 0.08 * hr(i + 1)})` : 'rgba(0,0,0,0.22)'; g.fillRect(hr(i + 2) * w, hr(i + 4) * w, 1 + 2 * hr(i + 5), 1 + 2 * hr(i + 6)); } });
/** ground opacity: puddles are more transparent (they show the mirrored set underneath) */
const wetAlpha = (lo: number) => ctex(`auwa${lo}`, 512, 512, (g, w) => { g.fillStyle = '#dedede'; g.fillRect(0, 0, w, w); const L = Math.round(lo * 255); for (let i = 0; i < 15; i++) for (const ox of [-w, 0, w]) for (const oy of [-w, 0, w]) { const x = hr(i + 20) * w + ox, y = hr(i + 31) * w + oy, r = 28 + 78 * hr(i + 7); g.save(); g.translate(x, y); g.scale(1.5, 0.75); const q = g.createRadialGradient(0, 0, r * 0.45, 0, 0, r); q.addColorStop(0, `rgba(${L},${L},${L},0.95)`); q.addColorStop(0.75, `rgba(${L},${L},${L},0.85)`); q.addColorStop(1, `rgba(${L},${L},${L},0)`); g.fillStyle = q; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.restore(); } });
const Wet: React.FC<{ s: number[]; p: number[]; rx?: number; ry?: number; lo?: number; c?: string; rough?: number }> = ({ s, p, rx = 3, ry = 12, lo = 0.4, c = '#ffffff', rough = 0.3 }) => { const [m, a] = useMemo(() => { const m = wetCol().clone(), a = wetAlpha(lo).clone(); for (const t of [m, a]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; } m.repeat.set(rx * 2, ry * 2); a.repeat.set(rx, ry); a.colorSpace = THREE.NoColorSpace; return [m, a]; }, []); return <mesh position={p as any} rotation={[-Math.PI / 2, 0, 0]} receiveShadow renderOrder={1}><planeGeometry args={s as any} /><meshStandardMaterial map={m} alphaMap={a} transparent color={c} roughness={rough} metalness={0.1} depthWrite /></mesh>; };

// ------------------------------------------------------------------ alley. o.off = frames at which lamp k dies, o.len
const LZ = (k: number) => 1.2 - k * 4;
const AlleyBody: React.FC<{ o: O; f: number; mir?: boolean }> = ({ o, f, mir }) => {
  const n = 9; const lv = (k: number) => { const t = o.off?.[k]; if (t === undefined || t === null) return 1; const d = f - t; return d < 0 ? 1 : d < 1 ? 0.2 : d < 3 ? 0.75 : d < 4 ? 0.1 : d < 5 ? 0.35 : 0; };
  const P = useMemo(() => { const p = new Pool(); for (const q of [-1, 1]) { const x = q * 2.28; p.add('B', x + q * 0.03, 0.18, -15, 0.12, 0.36, 44, '#161c27'); p.rod([x - q * 0.12, 3.0, 6], [x - q * 0.12, 3.0, -36], 0.06, '#39465a'); p.rod([x - q * 0.1, 3.2, 6], [x - q * 0.1, 3.2, -36], 0.035, '#2c3647'); if (q > 0) p.rod([x - 0.14, 2.72, 6], [x - 0.14, 2.72, -36], 0.045, '#4a3a34');
      for (let k = 0; k < 9; k++) { const z = 3.2 - k * 4.1 - (q > 0 ? 1.4 : 0); p.rod([x - q * 0.1, 0, z], [x - q * 0.1, 4.4, z], 0.055, '#33405a'); for (const y of [0.9, 2.3, 3.6]) p.add('C', x - q * 0.1, y, z, 0.075, 0.06, 0.075, '#56657e'); const t = (k + (q > 0 ? 1 : 0)) % 3; const zz = z - 2;
        if (t === 0) { p.add('B', x - q * 0.03, 1.12, zz, 0.12, 2.24, 1.1, '#28344a').add('B', x - q * 0.08, 1.1, zz, 0.06, 2.08, 0.94, q > 0 ? '#1d3b52' : '#31405c').add('S', x - q * 0.13, 1.05, zz + 0.36, 0.035, 0.035, 0.035, '#b8c8da'); p.add('B', x - q * 0.35, 2.42, zz, 0.75, 0.05, 1.5, '#2c3a50', 0, 0, q * 10); }
        if (t === 1) { p.add('B', x - q * 0.28, 2.2, zz, 0.46, 0.62, 0.9, '#8fa0b4'); for (let i = 0; i < 5; i++) p.add('B', x - q * 0.515, 1.98 + i * 0.11, zz, 0.02, 0.035, 0.76, '#46566c'); p.add('B', x - q * 0.26, 0.42, zz + 0.2, 0.5, 0.84, 0.62, '#24465a').add('B', x - q * 0.26, 0.87, zz + 0.2, 0.56, 0.08, 0.68, '#1b3444'); p.add('S', x - q * 0.45, 0.2, zz - 0.52, 0.26, 0.22, 0.24, '#12161f').add('S', x - q * 0.2, 0.18, zz - 0.7, 0.2, 0.2, 0.2, '#161c28'); }
        if (t === 2) { for (let i = 0; i < 9; i++) p.add('B', x - q * 0.05, 0.3 + i * 0.25, zz, 0.06, 0.22, 1.7, i % 2 ? '#41506a' : '#38465d'); p.add('B', x - q * 0.05, 2.55, zz, 0.2, 0.24, 1.9, '#2a3548'); p.add('B', x - q * 0.35, 0.16, zz + 0.6, 0.5, 0.32, 0.42, '#6a5a44').add('B', x - q * 0.35, 0.47, zz + 0.62, 0.44, 0.28, 0.38, '#7a6850', 0, 14); } } }
    for (let k = 0; k < 7; k++) p.rod([-2.2, 4.15 - 0.1 * (k % 3), 2 - k * 5.2], [2.2, 3.85 + 0.12 * (k % 2), 1 - k * 5.2], 0.012, '#0c1018'); for (let k = 0; k < n; k++) { p.rod([0, 4.4, LZ(k)], [0, 3.72, LZ(k)], 0.014, '#0c1018'); p.rod([-2.3, 4.4, LZ(k)], [2.3, 4.4, LZ(k)], 0.05, '#1c2432'); } return p; }, []);
  const bt = useMemo(() => { const t = brickTex().clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(26, 3); t.needsUpdate = true; return t; }, []);
  const neon = (p: number[], s: number[], c: string, k: number) => { const fl = 0.86 + 0.14 * Math.sin(f * 1.7 + k * 3) * Math.sin(f * 0.37 + k); return <group key={k}><mesh position={p as any}><boxGeometry args={s as any} /><meshBasicMaterial color={new THREE.Color(c).multiplyScalar(2.1 * fl)} toneMapped={false} /></mesh>{!mir && <Halo pos={[p[0] * 0.94, p[1], p[2]]} size={1.5} color={c} opacity={0.32 * fl} />}</group>; };
  return (
    <group>
      {[-1, 1].map((q) => <mesh key={q} position={[q * 2.34, 2.3, -15]} rotation={[0, -q * Math.PI / 2, 0]} receiveShadow><planeGeometry args={[44, 4.8]} /><meshStandardMaterial map={bt} roughness={0.55} color="#c4d2e6" /></mesh>)}
      <Pooled p={P} r={0.5} m={0.1} shadow={false} />
      {neon([-2.12, 2.0, -1.2], [0.035, 2.2, 0.035], '#3fb8ff', 1)}{neon([2.12, 1.75, -5.4], [0.035, 1.9, 0.035], '#5fd0ff', 2)}{neon([-2.12, 2.5, -10], [0.03, 0.03, 3.2], '#3a8cff', 3)}{neon([2.12, 2.4, -15], [0.03, 1.6, 0.03], '#3fb8ff', 4)}{neon([-2.12, 1.9, -20], [0.03, 2, 0.03], '#5fd0ff', 5)}
      {Array.from({ length: n }, (_, k) => { const v = lv(k), z = LZ(k); return <group key={k}><Cy r0={0.3} r1={0.07} h={0.2} p={[0, 3.66, z]} c="#26344a" r={0.4} m={0.4} open ds seg={28} sh={false} /><mesh position={[0, 3.6, z]} scale={[0.085, 0.07, 0.085]}><sphereGeometry args={[1, 16, 12]} /><meshBasicMaterial color={new THREE.Color('#cfe8ff').multiplyScalar(0.12 + 2.6 * v)} toneMapped={false} /></mesh>{!mir && v > 0.02 && <><Halo pos={[0, 3.56, z]} size={1.5} color="#9fd0ff" opacity={0.62 * v} /><Shaft p={[0, 3.6, z]} h={3.6} r0={0.2} r1={1.35} o={0.13 * v} /></>}</group>; })}
      <mesh position={[0, 2.4, -36.5]}><planeGeometry args={[9, 8]} /><meshBasicMaterial map={ctex('auend', 128, 256, (g, w, h) => { const r = g.createRadialGradient(w / 2, h * 0.6, 4, w / 2, h * 0.6, h * 0.62); r.addColorStop(0, '#e2f2ff'); r.addColorStop(0.3, '#7fb4e4'); r.addColorStop(1, '#12233c'); g.fillStyle = r; g.fillRect(0, 0, w, h); })} color={new THREE.Color(1, 1, 1).multiplyScalar(sample<number>(o.keys, 'back', f, o.back ?? 1))} fog={false} toneMapped={false} /></mesh>
    </group>
  );
};
const AuAlley: React.FC<{ o: O }> = ({ o }) => { const f = useCurrentFrame(); const lp = (o.lights ?? [0, 1, 2]) as number[]; const lvl = (k: number) => (o.off?.[k] === undefined || o.off?.[k] === null || f < o.off[k] ? 1 : 0); const back = sample<number>(o.keys, 'back', f, o.back ?? 1);
  return <group><AlleyBody o={o} f={f} /><group scale={[1, -1, 1]}><AlleyBody o={o} f={f} mir /></group><Wet s={[4.7, 46]} p={[0, 0, -15]} rx={1.6} ry={13} lo={0.04} />{lp.map((k) => <pointLight key={k} position={[0, 3.45, LZ(k)]} color="#b4d8ff" intensity={(o.li ?? 11) * lvl(k)} distance={7.5} decay={1.5} />)}<Halo pos={[0, 1.9, -33]} size={13 * back} color="#7fb8f0" opacity={0.55 * back} fog={false} />{(o.neonL ?? true) && <><pointLight position={[-1.8, 2, -1.2]} color="#3fb0ff" intensity={3.2} distance={4.5} decay={1.6} /><pointLight position={[1.8, 1.8, -5.4]} color="#5fd0ff" intensity={3} distance={4.5} decay={1.6} /></>}</group>; };

// ------------------------------------------------------------------ the narrator's room: chair at the origin facing +z (seat top 0.40), table at x 0.82, window behind
const bokehCity = () => ctex('aucity', 1024, 1024, (g, w) => { const s = g.createLinearGradient(0, 0, 0, w); s.addColorStop(0, '#081426'); s.addColorStop(0.6, '#12304f'); s.addColorStop(1, '#1d466c'); g.fillStyle = s; g.fillRect(0, 0, w, w); for (let i = 0; i < 16; i++) { const x = i * 66 + 20 * hr(i), h = 240 + 430 * hr(i + 2); g.fillStyle = `rgba(7,14,26,${0.6 + 0.3 * hr(i + 4)})`; g.fillRect(x, w - h, 58 + 26 * hr(i + 1), h); } for (let i = 0; i < 150; i++) { const x = hr(i) * w, y = 330 + hr(i + 3) * 690, r = 5 + 17 * hr(i + 5); const c = ['130,205,255', '180,225,255', '90,160,240', '255,196,120', '215,240,255'][i % 5]; const q = g.createRadialGradient(x, y, r * 0.2, x, y, r); q.addColorStop(0, `rgba(${c},${0.35 + 0.45 * hr(i + 7)})`); q.addColorStop(0.8, `rgba(${c},${0.25 + 0.3 * hr(i + 7)})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } });
/** window rain: drops crawling down the glass */
const GlassRain: React.FC<{ w: number; h: number; z: number; n?: number }> = ({ w, h, z, n = 90 }) => { const f = useCurrentFrame(); const mt = useMemo(() => new THREE.MeshBasicMaterial({ color: '#b8dcff', transparent: true, opacity: 0.5, depthWrite: false }), []); return <Inst geo={G_S} mat={mt} mats={Array.from({ length: n }, (_, k) => { const run = k % 4 === 0, sp = run ? 0.006 + 0.012 * hr(k + 2) : 0.0004; const y = h / 2 - ((hr(k) * h + f * sp + 0.06 * Math.sin(f / 9 + k) * (run ? 1 : 0) * 0.2) % h); const r = 0.006 + 0.009 * hr(k + 5); return TRS((hr(k + 1) - 0.5) * w + (run ? 0.012 * Math.sin(y * 9 + k) : 0), y, z, 0, 0, 0, r, run ? r * 3.6 : r * 1.2, 0.002); })} />; };
const AuRoom: React.FC<{ o: O }> = ({ o }) => {
  const f = useCurrentFrame(); const top = sample<number>(o.keys, 'top', f, o.top ?? 1);
  const P = useMemo(() => { const p = new Pool(); // shelves left/right, window mullions
    for (const q of [-1, 1]) { const X = q * 2.35; p.add('B', X, 1.5, -2.35, 1.3, 3.0, 0.06, '#0e131c'); for (const y of [0.05, 0.62, 1.18, 1.74, 2.3, 2.9]) p.add('B', X, y, -2.18, 1.3, 0.045, 0.38, '#1c2432'); for (const e of [-1, 1]) p.add('B', X + e * 0.64, 1.5, -2.18, 0.05, 3.0, 0.4, '#1c2432'); for (let s = 0; s < 5; s++) { let x = -0.58; let i = 0; while (x < 0.5) { const w = 0.035 + 0.035 * hr(s * 17 + i + q), h = 0.3 + 0.16 * hr(s * 7 + i * 3 + q); if (hr(i * 5 + s + q * 2) > 0.14) p.add('B', X + x + w / 2, 0.075 + s * 0.56 + h / 2, -2.16, w * 0.9, h, 0.24, ['#26374f', '#1b2a3e', '#34475f', '#3a3442', '#202c3a', '#47586e'][Math.floor(hr(i + s * 3) * 6)]); x += w; i++; } } }
    p.add('B', 0, 3.12, -2.3, 3.6, 0.5, 0.12, '#0c1119').add('B', 0, 0.24, -2.3, 3.5, 0.5, 0.16, '#121926'); for (const x of [-1.62, -0.54, 0.54, 1.62]) p.add('B', x, 1.7, -2.28, 0.06, 2.5, 0.08, '#0a0e16'); p.add('B', 0, 1.95, -2.28, 3.3, 0.045, 0.07, '#0a0e16'); return p; }, []);
  const leather = '#2b2024', L2_ = '#36282c';
  return (
    <group>
      <Pl s={[12, 9]} p={[0, 0, 1]} rot={[-90, 0, 0]} map={repTex(ctex('aufloor', 512, 512, (g, w) => { for (let i = 0; i < 8; i++) { const v = 26 + 14 * hr(i + 3); g.fillStyle = `rgb(${v},${v * 1.12},${v * 1.42})`; g.fillRect(i * 64, 0, 64, w); g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(i * 64, 0, 3, w); for (let j = 0; j < 12; j++) { g.fillStyle = `rgba(150,180,220,${0.03 * hr(i + j)})`; g.fillRect(i * 64 + 60 * hr(j + i * 3), 0, 2, w); } } }), 5, 3)} r={0.32} />
      <Cy r0={1.45} h={0.012} p={[0, 0.007, 0.35]} c="#1c2a40" r={0.95} seg={56} sh={false} /><Cy r0={1.3} h={0.014} p={[0, 0.008, 0.35]} c="#141f31" r={0.95} seg={56} sh={false} />
      <mesh position={[0, 1.7, -3.4]}><planeGeometry args={[6.4, 5.2]} /><meshBasicMaterial map={bokehCity()} color={new THREE.Color(1, 1, 1).multiplyScalar(o.city ?? 1.15)} toneMapped={false} fog={false} /></mesh><group position={[0, 1.7, -2.27]}><GlassRain w={3.2} h={2.5} z={0} /></group>
      <Pooled p={P} r={0.7} shadow={false} />{[-1, 1].map((q) => <Pl key={q} s={[8, 5]} p={[q * 3.1, 2, 1]} rot={[0, -q * 90, 0]} c="#141b28" />)}
      {/* armchair: seat top 0.40, wings, buttons */}
      {o.chair !== false && <group><Rb s={[0.62, 0.17, 0.62]} p={[0, 0.315, 0.02]} rd={0.07} c={L2_} r={0.36} /><Rb s={[0.86, 0.22, 0.74]} p={[0, 0.17, -0.02]} rd={0.05} c={leather} r={0.4} /><Rb s={[0.72, 0.98, 0.18]} p={[0, 0.78, -0.36]} rot={[-9, 0, 0]} rd={0.08} c={leather} r={0.36} />{[-1, 1].map((q) => <group key={q}><Rb s={[0.17, 0.32, 0.72]} p={[q * 0.4, 0.38, 0.0]} rd={0.07} c={leather} r={0.36} /><Cy r0={0.092} h={0.72} p={[q * 0.4, 0.56, 0.0]} rot={[90, 0, 0]} c={L2_} r={0.33} seg={24} /><Cy r0={0.07} h={0.012} p={[q * 0.4, 0.56, 0.363]} rot={[90, 0, 0]} c="#6a5648" r={0.3} m={0.5} /><Rb s={[0.13, 0.52, 0.3]} p={[q * 0.38, 0.98, -0.28]} rot={[-9, q * -10, 0]} rd={0.055} c={leather} r={0.36} />{[-0.3, 0.3].map((z) => <Cy key={z} r0={0.02} r1={0.032} h={0.08} p={[q * 0.36, 0.035, z]} c="#7a6448" m={0.5} r={0.35} />)}</group>)}{[[-0.2, 1.08], [0, 1.08], [0.2, 1.08], [-0.1, 0.92], [0.1, 0.92], [-0.2, 0.76], [0, 0.76], [0.2, 0.76]].map(([x, y], i) => <Sp key={i} s={0.013} p={[x, y, -0.27 - (y - 0.78) * 0.16]} c="#130d10" r={0.3} sh={false} />)}</group>}
      {/* side table (top y 0.56) */}
      {o.table !== false && <group position={o.table ?? [0.84, 0, 0.22]}><Cy r0={0.27} h={0.03} p={[0, 0.545, 0]} c="#3a2c26" r={0.25} seg={40} /><Cy r0={0.275} h={0.01} p={[0, 0.53, 0]} c="#8a7452" m={0.6} r={0.3} seg={40} /><Cy r0={0.024} h={0.5} p={[0, 0.27, 0]} c="#8a7452" m={0.6} r={0.3} /><Cy r0={0.17} r1={0.14} h={0.025} p={[0, 0.014, 0]} c="#6a5a42" m={0.6} r={0.35} seg={32} /></group>}
      <Shaft p={o.shaft ?? [0, 3.5, 0.3]} h={3.5} r0={0.1} r1={1.25} c="#a9d2ff" o={0.1 * top} /><Glows pts={Array.from({ length: 46 }, (_, k) => { const y = (hr(k) * 2.8 + f * 0.0018 * (0.4 + hr(k + 1))) % 2.8 + 0.2; return [(hr(k + 2) - 0.5) * 2 + 0.05 * Math.sin(f / 40 + k), y, 0.35 + (hr(k + 3) - 0.5) * 1.7, 0.014 + 0.012 * hr(k + 6)]; })} cols={Array.from({ length: 46 }, (_, k) => new THREE.Color('#bfe0ff').multiplyScalar(0.5 * top * (0.5 + 0.5 * Math.sin(f / 23 + k * 2))))} />
    </group>
  );
};

// ------------------------------------------------------------------ props (keyed pos / rot / scale / visible)
const coinTex = (face: boolean) => ctex(`aucoin${face}`, 1024, 1024, (g, w) => { const c = w / 2; const b = g.createRadialGradient(c * 0.7, c * 0.6, 20, c, c, c); b.addColorStop(0, '#f2f7fc'); b.addColorStop(0.5, '#a9b8c8'); b.addColorStop(1, '#5f6f82'); g.fillStyle = b; g.fillRect(0, 0, w, w); g.strokeStyle = '#46566a'; g.lineWidth = 16; g.beginPath(); g.arc(c, c, c * 0.88, 0, 7); g.stroke(); g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 7; g.beginPath(); g.arc(c, c, c * 0.905, 0, 7); g.stroke(); for (let i = 0; i < 60; i++) { const a = i * 0.10472; g.fillStyle = '#5a6a7e'; g.beginPath(); g.arc(c + Math.cos(a) * c * 0.81, c + Math.sin(a) * c * 0.81, 8, 0, 7); g.fill(); }
  if (face) { // a smiling man engraved: smooth face, closed happy eyes, too wide a smile
    g.save(); g.translate(c, c * 0.98); const sk = g.createRadialGradient(-60, -90, 20, 0, 0, 320); sk.addColorStop(0, '#f8fbff'); sk.addColorStop(0.6, '#c3cfdc'); sk.addColorStop(1, '#8494a6'); g.fillStyle = 'rgba(30,42,58,0.35)'; g.beginPath(); g.ellipse(14, 26, 226, 288, 0, 0, 7); g.fill(); g.fillStyle = sk; g.beginPath(); g.moveTo(-205, -70); g.bezierCurveTo(-215, 120, -130, 270, 0, 276); g.bezierCurveTo(130, 270, 215, 120, 205, -70); g.bezierCurveTo(200, -250, -200, -250, -205, -70); g.fill(); g.fillStyle = '#3c4a5c'; g.beginPath(); g.moveTo(-218, -40); g.bezierCurveTo(-250, -300, 40, -350, 160, -265); g.bezierCurveTo(240, -215, 232, -110, 216, -40); g.bezierCurveTo(200, -120, 170, -160, 90, -172); g.bezierCurveTo(-40, -185, -150, -170, -180, -120); g.closePath(); g.fill(); g.strokeStyle = '#26323f'; g.lineCap = 'round'; g.lineWidth = 17; for (const q of [-1, 1]) { g.beginPath(); g.arc(q * 88, -12, 42, Math.PI * 1.13, Math.PI * 1.87); g.stroke(); g.lineWidth = 13; g.beginPath(); g.moveTo(q * 38, -88); g.quadraticCurveTo(q * 90, -122, q * 142, -84); g.stroke(); g.lineWidth = 17; } g.lineWidth = 9; g.beginPath(); g.moveTo(6, -10); g.quadraticCurveTo(-22, 66, 12, 72); g.stroke(); g.fillStyle = '#26323f'; g.beginPath(); g.moveTo(-136, 98); g.quadraticCurveTo(0, 158, 136, 98); g.quadraticCurveTo(96, 232, 0, 232); g.quadraticCurveTo(-96, 232, -136, 98); g.fill(); g.fillStyle = '#f6fafe'; g.beginPath(); g.moveTo(-116, 114); g.quadraticCurveTo(0, 166, 116, 114); g.quadraticCurveTo(82, 186, 0, 188); g.quadraticCurveTo(-82, 186, -116, 114); g.fill(); g.strokeStyle = 'rgba(38,50,63,0.55)'; g.lineWidth = 5; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(i * 28, 128); g.lineTo(i * 25, 186); g.stroke(); } g.strokeStyle = 'rgba(38,50,63,0.7)'; g.lineWidth = 8; for (const q of [-1, 1]) { g.beginPath(); g.moveTo(q * 152, 78); g.quadraticCurveTo(q * 172, 102, q * 158, 134); g.stroke(); } g.restore(); }
  else { g.strokeStyle = '#3f4f63'; g.lineWidth = 16; g.beginPath(); g.moveTo(c * 0.38, c); g.quadraticCurveTo(c, c * 0.52, c * 1.62, c); g.quadraticCurveTo(c, c * 1.46, c * 0.38, c); g.stroke(); g.fillStyle = '#4a5a6e'; g.beginPath(); g.arc(c, c, c * 0.2, 0, 7); g.fill(); g.fillStyle = '#eaf2fa'; g.beginPath(); g.arc(c - 26, c - 26, 22, 0, 7); g.fill(); } });
/** coin: disc in the xy plane, face A (smiling man) toward +z, radius 0.03 */
const Coin: React.FC<{ glow?: number; r?: number }> = ({ glow = 0.12, r = 0.03 }) => <group scale={r / 0.03}><mesh rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.03, 0.03, 0.0048, 56, 1, true]} /><meshStandardMaterial color="#b9c8d8" roughness={0.22} metalness={0.85} /></mesh>{[1, -1].map((q) => <mesh key={q} position={[0, 0, q * 0.00242]} rotation={[0, q > 0 ? 0 : Math.PI, 0]}><circleGeometry args={[0.03, 56]} /><meshStandardMaterial map={coinTex(q > 0)} emissiveMap={coinTex(q > 0)} emissive="#ffffff" emissiveIntensity={glow} roughness={0.3} metalness={0.45} /></mesh>)}</group>;
/** the REAL book, 0.13 x 0.20 x 0.016 (x o.k): cover faces +z, spine at -x; open 0..1 swings the front cover */
const Book: React.FC<{ glow: number; open: number; k?: number }> = ({ glow, open, k = 1.7 }) => {
  const cov = useTexture(staticFile('episodes/af01/cover.jpg')); cov.colorSpace = THREE.SRGBColorSpace; cov.anisotropy = 16; const W = 0.13, H = 0.2, D = 0.016;
  const sp = ctex('auspine', 128, 1024, (g, w, h) => { g.fillStyle = '#101113'; g.fillRect(0, 0, w, h); g.save(); g.translate(w / 2, h * 0.52); g.rotate(Math.PI / 2); g.fillStyle = '#c9dfa8'; fitText(g, 'DARK PSYCHOLOGY', 40, 4, 560, 62, FONT); g.restore(); g.save(); g.translate(w / 2, h * 0.13); g.rotate(Math.PI / 2); g.fillStyle = '#d6e8aa'; fitText(g, 'Novita WD', 0, 4, 170, 40, FONT, 700); g.restore(); });
  const bk = ctex('auback', 650, 1000, (g, w, h) => { g.fillStyle = '#121315'; g.fillRect(0, 0, w, h); g.fillStyle = '#cfe2b4'; g.textAlign = 'left'; g.font = `900 48px ${FONT}`; g.fillText('DARK', 140, 150); g.fillText('PSYCHOLOGY', 140, 200); for (let i = 0; i < 17; i++) { g.fillStyle = 'rgba(225,228,232,0.6)'; g.fillRect(60, 270 + i * 31, i % 6 === 5 ? 300 : 500 + 28 * hr(i), 7); } g.fillStyle = '#f4f4f4'; g.fillRect(440, 870, 150, 80); for (let i = 0; i < 34; i++) { g.fillStyle = '#111'; g.fillRect(450 + i * 3.9, 878, 1 + 2 * hr(i), 52); } });
  const M = { map: cov, emissiveMap: cov } as any;
  return <group scale={k}><Bx s={[W - 0.004, H - 0.006, D - 0.002]} p={[0.0, 0, 0]} c="#e6e0d2" r={0.9} />{Array.from({ length: 6 }, (_, i) => <Bx key={i} s={[0.0004, H - 0.0055, 0.0006]} p={[W / 2 - 0.0018, 0, -0.006 + i * 0.0024]} c="#a89f8c" sh={false} />)}<Pl s={[W, H]} p={[0, 0, -D / 2 - 0.0004]} rot={[0, 180, 0]} map={bk} e="#ffffff" ei={glow * 0.6} r={0.5} /><Pl s={[D, H]} p={[-W / 2 - 0.0002, 0, 0]} rot={[0, -90, 0]} map={sp} e="#ffffff" ei={glow} r={0.45} /><Bx s={[0.0012, H, D]} p={[-W / 2 + 0.0008, 0, 0]} c="#101113" /><group position={[-W / 2, 0, D / 2]} rotation={[0, -open * 125 * DEG, 0]}><Bx s={[W, H, 0.0012]} p={[W / 2, 0, 0]} c="#131416" /><mesh position={[W / 2, 0, 0.0009]} receiveShadow><planeGeometry args={[W, H]} /><meshStandardMaterial {...M} emissive="#ffffff" emissiveIntensity={glow} roughness={0.42} /></mesh><Pl s={[W, H]} p={[W / 2, 0, -0.0009]} rot={[0, 180, 0]} c="#d8d2c4" /></group></group>;
};
const RING = { f: 'uniform float o; uniform vec3 c; varying vec2 q; void main(){ float d = length(q) * 2.0; if (d > 1.0) discard; float a = smoothstep(0.72, 0.97, d) * (1.0 - smoothstep(0.975, 1.0, d)); float b = 0.02 * (1.0 - smoothstep(0.0, 0.95, d)); gl_FragColor = vec4(c * (a + b) * o, 1.0); }', v: 'varying vec2 q; uniform float s; void main(){ q = position.xy; vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); mv.xy += position.xy * s; gl_Position = projectionMatrix * mv; }' };
/** shockwave of the finger snap: camera-facing rings growing from pos, starting at frame o.at0, final diameter o.R */
const Shock: React.FC<{ o: O; f: number }> = ({ o, f }) => {
  const ms = useMemo(() => [0, 1, 2].map(() => new THREE.ShaderMaterial({ uniforms: { o: { value: 0 }, s: { value: 1 }, c: { value: new THREE.Color('#9fd6ff') } }, vertexShader: RING.v, fragmentShader: RING.f, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending })), []); const t = f - o.at0; if (t < 0 || t > 26) return null; const sp = c01(t / 5);
  return <group>{ms.map((m, i) => { const u = c01((t - i * 2.2) / 20); if (u <= 0 || u >= 1) return null; m.uniforms.o.value = [1.5, 0.8, 0.45][i] * (1 - u) ** 1.4; m.uniforms.s.value = (o.R ?? 5) * (1 - (1 - u) ** 2.2); return <mesh key={i} material={m} renderOrder={20} frustumCulled={false}><planeGeometry args={[1, 1]} /></mesh>; })}{sp < 1 && <Halo pos={[0, 0, 0]} size={0.9 * (1 - sp) + 0.15} color="#dff2ff" opacity={1 - sp} fog={false} />}</group>;
};
function PropBody({ o, f }: { o: any; f: number }): React.ReactElement | null {
  const S = (k: string, d: number) => sample<number>(o.keys, k, f, o[k] ?? d);
  switch (o.kind) {
    case 'coin': return <Coin glow={S('glow', 0.12)} r={o.r} />;
    case 'book': return <Book glow={S('glow', 0.3)} open={S('open', 0)} k={o.k} />;
    case 'shock': return <Shock o={o} f={f} />;
    default: return PropB({ o, f, S });
  }
}
type PB = { o: any; f: number; S: (k: string, d: number) => number };
const rupiahTex = () => ctex('auchat', 512, 1024, (g, w, h) => { g.fillStyle = '#eef3f7'; g.fillRect(0, 0, w, h); g.fillStyle = '#24506e'; g.fillRect(0, 0, w, 150); g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = `800 50px ${FONT}`; g.fillText('Dimas', 130, 98); g.fillStyle = '#e3a15a'; g.beginPath(); g.arc(70, 80, 36, 0, 7); g.fill(); const b = (y: number, t: string, me: boolean, hh = 92) => { g.font = `600 36px ${FONT}`; const tw = Math.min(400, g.measureText(t).width + 50), x = me ? w - tw - 22 : 22; g.fillStyle = me ? '#bfe3f2' : '#ffffff'; g.beginPath(); g.roundRect(x, y, tw, hh, 24); g.fill(); g.fillStyle = '#1b2a38'; g.fillText(t, x + 25, y + 58); }; b(185, 'pinjem dulu ya', false); b(300, 'minggu depan', false); g.fillStyle = '#bfe3f2'; g.beginPath(); g.roundRect(60, 425, 430, 230, 28); g.fill(); g.fillStyle = '#35566c'; g.font = `700 36px ${FONT}`; g.fillText('Belum dibalikin', 90, 485); g.fillStyle = '#0c1c2a'; g.font = `900 74px ${FONT}`; g.fillText('2.300.000', 86, 590); b(690, 'udah 4 bulan...', true); b(805, 'sabar dong', false); });
const Cup: React.FC<{ full?: boolean; c?: string }> = ({ full = true, c = '#e9e4da' }) => <group><Cy r0={0.044} r1={0.032} h={0.07} p={[0, 0.035, 0]} c={c} r={0.3} open ds seg={28} /><Cy r0={0.031} h={0.004} p={[0, 0.003, 0]} c={c} r={0.3} seg={24} /><mesh position={[0.05, 0.037, 0]}><torusGeometry args={[0.018, 0.0055, 8, 18]} /><meshStandardMaterial color={c} roughness={0.3} /></mesh>{full && <Cy r0={0.041} h={0.004} p={[0, 0.058, 0]} c="#3a1f12" r={0.12} seg={24} />}</group>;
/** coffee thrown out of a knocked cup: connected tapered tongues (streamlines of the liquid leaving the moving cup) + stretched teardrops. Source-frame driven, so a Warp freezes it. o.at0, o.v, o.drift = how far the cup mouth travels */
const TS = 40, TR = 14;
const Splash: React.FC<{ o: any; f: number }> = ({ o, f }) => {
  const mt = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#5a2a10', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, emissive: '#4a200a', emissiveIntensity: 0.4, side: THREE.DoubleSide }), []); const geos = useMemo(() => [0, 1, 2].map(() => grid(TR, TS, (u, v) => [u, 0, v])), []);
  const v = o.v, dr = o.drift ?? [0.1, 0.04, 0.08], t = (f - (o.at0 ?? 0)) / 30; if (t <= 0.02) return null; const dur = Math.min(t, 0.62);
  const at = (q: number, k: number, x = 0): THREE.Vector3 => { const tau = dur * q, a = t - tau, e = 1 - 0.62 * q, sd = [0, 0.32, -0.26][k], w = 0.02 * Math.sin(q * 9 + k * 2) * a; const V = [v[0] + sd * 0.9, v[1] * [1, 0.86, 0.72][k], v[2] - Math.abs(sd) * 0.5]; const g = Math.min(1, tau / 0.54); return new THREE.Vector3(dr[0] * g + V[0] * e * a + w + x, dr[1] * g + V[1] * e * a - 4.9 * a * a, dr[2] * g + V[2] * e * a + w); };
  geos.forEach((geo, k) => { const P = geo.attributes.position as THREE.BufferAttribute; const lo = [0, 0.12, 0.2][k]; const n = new THREE.Vector3(1, 0, 0); for (let j = 0; j <= TS; j++) { const u = j / TS, q = lerp(lo, 1, u), c = at(q, k), T = at(Math.max(0, q - 0.01), k).sub(at(Math.min(1, q + 0.01), k)).normalize(); n.addScaledVector(T, -n.dot(T)).normalize(); const b = T.clone().cross(n); const head = Math.exp(-(((u - 0.1) / 0.09) ** 2)), r = [0.021, 0.013, 0.011][k] * (Math.sqrt(Math.min(1, u / 0.07)) * (0.36 + 0.66 * u + 0.12 * head + 0.10 * Math.sin(u * 8 + k * 2)) + 0.1 * Math.sin(u * 21 + k)) * ss(t / 0.1) * (o.rk ?? 1) * Math.sqrt(Math.max(0, 1 - Math.pow(c01((u - 0.9) / 0.1), 2)) * 0.96 + 0.0001); const fl = 1.6 - 0.35 * head; for (let i = 0; i <= TR; i++) { const a = (i / TR) * 6.28319, X = Math.cos(a) * r * fl, Y = (Math.sin(a) * r) / fl; P.setXYZ(j * (TR + 1) + i, c.x + n.x * X + b.x * Y, c.y + n.y * X + b.y * Y, c.z + n.z * X + b.z * Y); } } P.needsUpdate = true; geo.computeVertexNormals(); });
  const ms: THREE.Matrix4[] = []; for (let k = 0; k < 17; k++) { const h = hr(k + 2), a = Math.max(0, t - 0.03 * hr(k)), an = hr(k + 5) * 6.283, sp = 0.18 + 0.3 * hr(k + 8); const V = new THREE.Vector3(v[0] * (0.7 + 0.5 * h) + Math.cos(an) * sp, v[1] * (0.72 + 0.42 * hr(k + 3)), v[2] * (0.75 + 0.5 * h) + Math.sin(an) * sp * 0.7); const p = new THREE.Vector3(V.x * a, V.y * a - 4.9 * a * a, V.z * a); if (p.y < -0.03) continue; const d = new THREE.Vector3(V.x, V.y - 9.8 * a, V.z), L = 1.5 + 0.7 * Math.min(2, d.length()); const r = (0.0032 + 0.0085 * Math.pow(hr(k + 11), 1.8)) * (o.rk ?? 1) * ss(a / 0.22); if (r < 0.0008) continue; const m = new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(r, r * L, r)); ms.push(m); }
  return <group>{geos.map((g, i) => <mesh key={i} geometry={g} material={mt} castShadow frustumCulled={false} />)}<Inst geo={G_S} mat={mt} mats={ms} /></group>;
};
function PropB({ o, f, S }: PB): React.ReactElement | null {
  switch (o.kind) {
    case 'cup': return <Cup full={o.full} c={o.c} />;
    case 'table': return <group><Cy r0={0.36} h={0.035} p={[0, 0.602, 0]} c="#8a5c3a" r={0.32} seg={48} /><Cy r0={0.03} h={0.58} p={[0, 0.3, 0]} c="#2a201c" r={0.4} /><Cy r0={0.22} h={0.03} p={[0, 0.015, 0]} c="#2a201c" r={0.4} seg={32} /></group>;
    case 'chair': return <Chair p={[0, 0, 0]} ry={0} />;
    case 'saucer': return <group><Cy r0={0.07} r1={0.045} h={0.01} p={[0, 0.005, 0]} c="#e9e4da" r={0.3} seg={32} /></group>;
    case 'spoon': return <group><mesh material={MX.steel} scale={[0.012, 0.004, 0.018]} position={[0, 0, 0.055]}><sphereGeometry args={[1, 16, 12]} /></mesh><mesh material={MX.steel} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.0028, 0.0022, 0.1, 10]} /></mesh></group>;
    case 'splash': return <Splash o={o} f={f} />;
    case 'drop': return <mesh scale={[0.017, 0.02, 0.017]} castShadow><sphereGeometry args={[1, 20, 16]} /><meshStandardMaterial color={o.c ?? '#5a2c14'} roughness={0.05} emissive={o.e ?? '#6a3416'} emissiveIntensity={0.35} /></mesh>;
    case 'phone': return <group><Rb s={[0.078, 0.158, 0.009]} p={[0, 0, 0]} rd={0.004} c={o.c ?? '#1a2230'} r={0.3} />{o.chat ? <Pl s={[0.071, 0.142]} p={[0, 0, 0.0052]} map={rupiahTex()} e="#ffffff" ei={S('glow', 0.75)} r={0.4} /> : <Pl s={[0.071, 0.148]} p={[0, 0, 0.0052]} c="#0c2a44" e="#3f9ad8" ei={0.7} r={0.3} />}{[0, 1, 2].map((i) => <Cy key={i} r0={0.0085} h={0.004} p={[-0.02 + (i % 2) * 0.024, 0.055 - Math.floor(i / 2) * 0.024, -0.006]} rot={[90, 0, 0]} c="#0a0e14" r={0.1} seg={18} />)}</group>;
    case 'wallet': return <group>{[-1, 1].map((q) => <group key={q} rotation={[0, 0, q * 0.5]}><Rb s={[0.095, 0.007, 0.085]} p={[q * 0.047, 0, 0]} rd={0.003} c="#5a3a26" r={0.6} /><Bx s={[0.08, 0.002, 0.072]} p={[q * 0.046, 0.005, 0]} c="#2a1a12" /></group>)}</group>;
    case 'steam': return <group>{Array.from({ length: 5 }, (_, k) => { const u = (hr(k) + f * 0.012) % 1; return <sprite key={k} position={[0.012 * Math.sin(u * 7 + k * 2), u * 0.2, 0]} scale={[0.05 + 0.06 * u, 0.09 + 0.05 * u, 1]}><spriteMaterial map={fogTex()} transparent depthWrite={false} opacity={0.5 * Math.sin(Math.PI * u)} color="#ffeedd" /></sprite>; })}</group>;
    case 'moth': { const w = Math.sin(f * 1.9) * 55; return <group>{[-1, 1].map((q) => <mesh key={q} rotation={[-Math.PI / 2, 0, q * w * DEG]} position={[q * 0.012, 0, 0]}><circleGeometry args={[0.018, 12]} /><meshStandardMaterial color="#c9b48f" side={THREE.DoubleSide} emissive="#6a5230" emissiveIntensity={0.4} /></mesh>)}<Sp s={0.006} p={[0, 0, 0]} c="#6a5236" /></group>; }
    default: return null;
  }
}
const AuProp: React.FC<{ o: O }> = ({ o }) => { const f = useCurrentFrame(); if (sample<number>(o.keys, 'visible', f, 1) < 0.5) return null; return <group position={sample<number[]>(o.keys, 'pos', f, o.pos ?? [0, 0, 0]) as any} rotation={rad(sample<number[]>(o.keys, 'rot', f, o.rot ?? [0, 0, 0]))} scale={sample<number>(o.keys, 'scale', f, o.scale ?? 1)}><PropBody o={o} f={f} /></group>; };

// ------------------------------------------------------------------ red threads. o.th = [{a, b, sag, t0, dur, cut, w}] ; a/b = point or [[frame, x, y, z], ...]; keys: glow, pulse
const at3 = (p: any, f: number): number[] => { if (typeof p[0] === 'number') return p; if (f <= p[0][0]) return p[0].slice(1); for (let i = 0; i < p.length - 1; i++) if (f < p[i + 1][0]) { const u = (f - p[i][0]) / (p[i + 1][0] - p[i][0]); return [1, 2, 3].map((k) => lerp(p[i][k], p[i + 1][k], u)); } return p[p.length - 1].slice(1); };
const RED = new THREE.Color('#ff1a24');
const AuThread: React.FC<{ o: O }> = ({ o }) => {
  const f = useCurrentFrame(); const gl = sample<number>(o.keys, 'glow', f, 1), pu = sample<number>(o.keys, 'pulse', f, 1); const ms: THREE.Matrix4[] = [], cs: string[] = [], gp: number[][] = [], gc: THREE.Color[] = []; const mt = useMemo(() => new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false, fog: false }), []); const SEG = o.seg ?? 26; mt.color.setScalar(2.4 * gl);
  (o.th as any[]).forEach((q, k) => {
    const t0 = q.t0 ?? 0, u = ss((f - t0) / (q.dur ?? 16)); if (u <= 0 || gl <= 0.01) return; const a = at3(q.a, f), b = at3(q.b, f), L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const tr = 0.006 * L * Math.sin(f * 0.9 + k) * Math.exp(-(f - t0) / 26); const cut = q.cut !== undefined ? (f - q.cut) / 30 : -1; const w = (q.w ?? 0.0055) * (o.wk ?? 1);
    const base = (s: number) => { const e = 4 * s * (1 - s); return [lerp(a[0], b[0], s), lerp(a[1], b[1], s) - (q.sag ?? 0.06) * L * e + (o.wob ?? 1) * tr * Math.sin(Math.PI * s * 3) + (o.wob ?? 1) * 0.004 * Math.sin(f / 13 + k * 2 + s * 9), lerp(a[2], b[2], s) + (q.bow ?? 0) * L * e]; };
    // cut thread: each half whips back toward its own end, curling and falling
    const P = (s: number) => { if (cut <= 0) return base(s); const c = q.cs ?? 0.5, h = s >= c, m = h ? (1 - s) / (1 - c) : s / c, mm = m * (1 - Math.min(0.75, cut * 1.7)); const p = base(h ? 1 - mm * (1 - c) : mm * c); const w0 = cut * m * m; p[0] += 0.5 * (o.ck ?? 1) * w0 * Math.sin(m * 16 + f * 0.35 + k); p[1] += 0.42 * (o.ck ?? 1) * w0 * Math.cos(m * 14 + f * 0.31) - 1.3 * cut * cut * m; p[2] += 0.35 * w0 * Math.sin(m * 12 + k * 2); return p; };
    const fade = cut > 0 ? c01(1 - cut * 1.5) : 1; if (fade <= 0.01) return; const n = Math.max(2, Math.ceil(SEG * u)); let p0 = P(0); for (let i = 1; i <= n; i++) { const s = Math.min(u, i / SEG), p1 = P(s); const cx = q.cs ?? 0.5; if (!(cut > 0 && (i - 1) / SEG < cx && i / SEG >= cx)) { ms.push(bar(p0, p1, w * fade)); const v = 0.55 + 0.45 * Math.pow(Math.max(0, Math.sin(s * 5 - f * 0.16 + k * 1.7)), 6) * pu; cs.push('#' + RED.clone().multiplyScalar(v * fade).getHexString()); } p0 = p1; }
    if (cut <= 0) { for (let j = 0; j < 2; j++) { const s = (f * 0.022 * (q.sp ?? 1) + j * 0.5 + hr(k)) % 1; if (s < u && pu > 0.02) { const p = P(s); gp.push([...p, 0.17 * (o.gk ?? 1)]); gc.push(new THREE.Color('#ff5a48').multiplyScalar(1.5 * pu * gl * Math.sin(Math.PI * s))); } } const e = P(u); gp.push([...e, 0.24 * (o.gk ?? 1)]); gc.push(new THREE.Color('#ff3a34').multiplyScalar((u < 1 ? 1.5 : 0.55) * gl)); gp.push([...a, 0.2 * (o.gk ?? 1)]); gc.push(new THREE.Color('#ff3a34').multiplyScalar(0.55 * gl)); }
    else { for (let j = 0; j < 9; j++) { const T = cut, c = P(Math.max(0, Math.min(1, (q.cs ?? 0.5) + (hr(j + k) - 0.5) * 0.5))); const an = hr(j * 3 + k) * 6.28, v = 0.5 + 0.9 * hr(j + 4); gp.push([c[0] + Math.cos(an) * v * T, c[1] + Math.sin(an) * v * T - 1.1 * T * T, c[2] + (hr(j + 7) - 0.5) * T, 0.09 * (o.gk ?? 1)]); gc.push(new THREE.Color(j % 3 ? '#ff4a30' : '#ffc0a0').multiplyScalar(2 * c01(1 - T * 1.15))); } }
  });
  return <group><Inst geo={G_C} mats={ms} colors={cs} mat={mt} /><Glows pts={gp} cols={gc} /></group>;
};


// ------------------------------------------------------------------ cafe: couple table at the origin (top y 0.62), window wall z -3.2, counter back left
const Chair: React.FC<{ p: number[]; ry: number; c?: string }> = ({ p, ry, c = '#5a3a26' }) => <group position={p as any} rotation={[0, ry * DEG, 0]}><Rb s={[0.4, 0.05, 0.4]} p={[0, 0.415, 0]} rd={0.018} c={c} r={0.55} />{[-1, 1].map((x) => [-1, 1].map((z) => <Rod key={`${x}${z}`} a={[x * 0.16, 0.4, z * 0.16]} b={[x * 0.19, 0, z * 0.19]} r={0.016} c="#33221a" />))}{[-1, 1].map((x) => <Rod key={x} a={[x * 0.17, 0.42, -0.18]} b={[x * 0.18, 0.86, -0.24]} r={0.015} c="#33221a" />)}<Rb s={[0.4, 0.17, 0.035]} p={[0, 0.79, -0.235]} rot={[-8, 0, 0]} rd={0.014} c={c} r={0.55} /></group>;
const AuCafe: React.FC<{ o: O }> = ({ o }) => {
  const f = useCurrentFrame(); const P = useMemo(() => { const p = new Pool();
    p.add('B', 0, 0.3, -3.2, 9, 0.6, 0.16, '#4a3226').add('B', 0, 3.0, -3.2, 9, 0.5, 0.16, '#3a281f'); for (let i = 0; i < 7; i++) p.add('B', -4.2 + i * 1.4, 1.7, -3.2, 0.09, 2.3, 0.12, '#2c1d17'); p.add('B', 0, 2.05, -3.2, 9, 0.05, 0.1, '#2c1d17').add('B', 0, 0.63, -3.08, 9, 0.05, 0.34, '#6a4830');
    for (const q of [-1, 1]) p.add('B', q * 4.3, 1.6, 0, 0.12, 3.3, 7, '#5a4034'); p.add('B', -3.1, 0.5, -1.7, 1.7, 1.0, 0.55, '#5e4030').add('B', -3.1, 1.02, -1.7, 1.84, 0.06, 0.66, '#8a6242'); for (let i = 0; i < 6; i++) p.add('B', -3.8 + i * 0.28, 0.5, -1.41, 0.025, 0.86, 0.02, '#3c281e'); p.add('B', -3.5, 1.24, -1.75, 0.44, 0.38, 0.36, '#9aa6b0').add('B', -3.5, 1.3, -1.56, 0.36, 0.1, 0.03, '#2a3038').add('C', -3.6, 1.12, -1.5, 0.018, 0.1, 0.018, '#2a3038').add('C', -3.4, 1.12, -1.5, 0.018, 0.1, 0.018, '#2a3038');
    for (let i = 0; i < 5; i++) p.add('C', -2.9 + i * 0.12, 1.09, -1.62, 0.036, 0.08, 0.036, ['#e9e4da', '#c98a5a', '#e9e4da', '#8aa0a8', '#e9e4da'][i]);
    for (const [x, z] of [[2.35, -1.75], [2.6, 0.5], [-2.35, 0.55], [0.3, -2.15]]) { p.add('C', x, 0.6, z, 0.34, 0.035, 0.34, '#7a5236').add('C', x, 0.3, z, 0.025, 0.58, 0.025, '#2a201c').add('C', x, 0.015, z, 0.2, 0.025, 0.2, '#2a201c').add('C', x + 0.09, 0.655, z, 0.036, 0.07, 0.036, '#e9e4da'); }
    for (const q of [-1, 1]) for (let s = 0; s < 3; s++) { p.add('B', q * 4.12, 1.3 + s * 0.45, -1.2, 0.24, 0.035, 1.6, '#7a5236'); for (let i = 0; i < 9; i++) p.add(i % 3 ? 'C' : 'S', q * 4.12, 1.39 + s * 0.45, -1.88 + i * 0.17, 0.045, i % 3 ? 0.14 : 0.06, 0.045, ['#4f7a5a', '#c98a5a', '#d9c9a8', '#7a4a3a'][i % 4]); }
    return p; }, []);
  const lamps = [[0, 0], [2.35, -1.75], [-2.35, 0.55], [2.6, 0.5], [-3.1, -1.6], [0.3, -2.15]]; const L = sample<number>(o.keys, 'lamp', f, 1);
  return <group>
    <Pl s={[9, 8]} p={[0, 0, 0]} rot={[-90, 0, 0]} map={repTex(ctex('aucff', 512, 512, (g, w) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { const v = hr(i * 3 + j * 7); g.fillStyle = `rgb(${92 + 30 * v},${60 + 20 * v},${42 + 14 * v})`; g.fillRect(i * 64, j * 128 + (i % 2) * 64 - 64, 62, 126); g.fillRect(i * 64, j * 128 + (i % 2) * 64 + 448, 62, 126); } }), 5, 4)} r={0.4} />
    <Pl s={[9, 8]} p={[0, 3.25, 0]} rot={[90, 0, 0]} c="#2a1c16" /><mesh position={[0, 1.9, -4.6]}><planeGeometry args={[11, 6]} /><meshBasicMaterial map={bokehCity()} color={new THREE.Color(1.25, 1.25, 1.25)} toneMapped={false} fog={false} /></mesh><group position={[0, 1.75, -3.13]}><GlassRain w={8.4} h={2.2} z={0} n={190} /></group><Pooled p={P} r={0.65} shadow={false} />
    <Cy r0={0.36} h={0.035} p={[0, 0.602, 0]} c="#8a5c3a" r={0.32} seg={48} /><Cy r0={0.03} h={0.58} p={[0, 0.3, 0]} c="#2a201c" r={0.4} m={0.4} /><Cy r0={0.22} h={0.03} p={[0, 0.015, 0]} c="#2a201c" r={0.4} m={0.4} seg={32} />
    {(o.chairs ?? []).map((c: number[], i: number) => <Chair key={i} p={[c[0], 0, c[1]]} ry={c[2]} />)}
    {lamps.map(([x, z], i) => <group key={i}><Rod a={[x, 3.25, z]} b={[x, 2.06, z]} r={0.006} c="#1a1210" /><Cy r0={0.17} r1={0.05} h={0.14} p={[x, 2.0, z]} c="#7a4a22" r={0.4} m={0.4} open ds seg={28} sh={false} /><mesh position={[x, 1.95, z]} scale={0.045}><sphereGeometry args={[1, 16, 12]} /><meshBasicMaterial color={new THREE.Color('#ffc27a').multiplyScalar(2.4 * L)} toneMapped={false} /></mesh><Halo pos={[x, 1.93, z]} size={0.9} color="#ffab5c" opacity={0.5 * L} /></group>)}
  </group>;
};

// ------------------------------------------------------------------ roadside warung: awning over x -1.9..1.2, z -1.9; curb z 1.0; road beyond the camera
const AuRoad: React.FC<{ o: O }> = ({ o }) => {
  const f = useCurrentFrame(); const cx = sample<number>(o.keys, 'car', f, -30);
  const P = useMemo(() => { const p = new Pool(); p.add('B', 0, 1.7, -3.4, 14, 3.4, 0.2, '#3a4252'); for (let i = 0; i < 8; i++) { const x = -5.6 + i * 1.6; p.add('B', x, 1.05, -3.27, 1.3, 2.1, 0.08, i % 2 ? '#46566c' : '#5a4a44'); for (let k = 0; k < 7; k++) p.add('B', x, 0.25 + k * 0.28, -3.22, 1.26, 0.03, 0.03, '#2a3342'); } p.add('B', 0, 2.45, -3.2, 14, 0.24, 0.3, '#2c3444');
    p.add('B', -0.4, 0.45, -1.75, 2.5, 0.9, 0.62, '#2f6a70').add('B', -0.4, 0.93, -1.75, 2.66, 0.06, 0.74, '#c9b48a'); for (let i = 0; i < 9; i++) p.add('B', -1.52 + i * 0.28, 0.45, -1.43, 0.13, 0.86, 0.012, '#d9d0b8'); for (const x of [-1.6, 0.8]) for (const z of [-2.05, -1.2]) p.rod([x, 0, z], [x, 2.25, z], 0.022, '#7a8696'); for (let i = 0; i < 7; i++) p.add('C', -1.45 + i * 0.2, 1.06, -1.85, 0.05, 0.2, 0.05, ['#d98a3a', '#7ab06a', '#c9503a', '#e2c460'][i % 4]); p.add('B', 0.45, 1.13, -1.8, 0.6, 0.36, 0.42, '#a8c4cc').add('S', 0.35, 1.05, -1.78, 0.08, 0.06, 0.08, '#c98a4a').add('S', 0.52, 1.05, -1.74, 0.08, 0.06, 0.08, '#c98a4a');
    for (let i = 0; i < 5; i++) p.add('B', -1.4 + i * 0.3, 1.85, -2.0, 0.14, 0.24, 0.02, ['#c9503a', '#e2c460', '#4f8a9a', '#e0dccf', '#7ab06a'][i]); p.add('B', 2.3, 0.2, -1.6, 0.34, 0.4, 0.34, '#b8443a').add('B', 1.75, 0.2, -1.95, 0.34, 0.4, 0.34, '#3a6ab0'); p.rod([2.75, 0, -2.4], [2.75, 4.4, -2.4], 0.05, '#4a5668').rod([2.75, 4.35, -2.4], [1.9, 4.5, -1.7], 0.035, '#4a5668'); return p; }, []);
  const aw = ctex('auawn', 512, 64, (g, w, h) => { for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#e8dcc0' : '#b8443a'; g.fillRect(i * 32, 0, 32, h); } });
  return <group>
    <Pl s={[16, 9]} p={[0, -0.012, 0]} rot={[-90, 0, 0]} c="#0a0f18" /><Wet s={[16, 9]} p={[0, 0, 0]} rx={4} ry={2.4} lo={0.55} c="#a8b8cc" rough={0.18} /><Pooled p={P} r={0.6} shadow={false} />
    <mesh position={[-0.4, 2.2, -1.35]} rotation={[-1.28, 0, 0]} castShadow><planeGeometry args={[2.9, 1.75]} /><meshStandardMaterial map={aw} side={THREE.DoubleSide} roughness={0.7} /></mesh><mesh position={[-0.4, 1.9, -0.52]}><planeGeometry args={[2.9, 0.2]} /><meshStandardMaterial map={aw} side={THREE.DoubleSide} roughness={0.7} /></mesh>
    {[-1.2, -0.4, 0.4].map((x) => <group key={x}><Rod a={[x, 2.2, -1.3]} b={[x, 1.86, -1.3]} r={0.005} c="#111" /><mesh position={[x, 1.82, -1.3]} scale={0.045}><sphereGeometry args={[1, 14, 10]} /><meshBasicMaterial color={new THREE.Color('#ffc884').multiplyScalar(2.3)} toneMapped={false} /></mesh><Halo pos={[x, 1.82, -1.3]} size={0.95} color="#ffb060" opacity={0.5} /></group>)}
    <mesh position={[1.88, 4.46, -1.68]} scale={[0.14, 0.05, 0.1]}><sphereGeometry args={[1, 14, 10]} /><meshBasicMaterial color={new THREE.Color('#cfe4ff').multiplyScalar(2.6)} toneMapped={false} /></mesh><Shaft p={[1.88, 4.44, -1.68]} h={4.4} r0={0.14} r1={1.7} o={0.12} />
    {cx > -20 && <group position={[cx, 0, -2.75]}><Rb s={[2.1, 0.5, 0.05]} p={[0, 0.55, 0]} rd={0.02} c="#1c2636" />{[0, 1].map((k) => <mesh key={k} position={[1.7, 0.5 + 0.02 * k, 0.1 + k * 0.05]}><planeGeometry args={[3.4, 0.05]} /><meshBasicMaterial color={new THREE.Color('#ffe2b0').multiplyScalar(1.6)} transparent opacity={0.75} toneMapped={false} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>)}<Halo pos={[1.05, 0.52, 0.15]} size={1.3} color="#ffe6c0" opacity={0.8} /></group>}
  </group>;
};
/** rain. o.wf = source frame per real frame (slow motion / freeze); streaks shrink to hanging beads as the rate drops. o.path = [[frame, x, y, z]] clears a tunnel (radius o.pr) behind a walker; o.dry = [x0,x1,z0,z1] roof */
const AuRain: React.FC<{ o: O }> = ({ o }) => {
  const f = useCurrentFrame(); const wf = o.wf as number[] | undefined; const at = (x: number) => (wf ? wf[Math.max(0, Math.min(wf.length - 1, Math.round(x)))] : x) + (o.f0 ?? 0); const u = at(f), rate = wf ? Math.max(0, Math.min(1, at(f + 1) - at(f))) : 1; const n = o.n ?? 900, [bx, by, bz] = o.box ?? [7, 4, 6], c = o.center ?? [0, 2, 0]; const mt = useMemo(() => new THREE.MeshStandardMaterial({ color: '#cfe6ff', emissive: '#8fc4f0', emissiveIntensity: 0.55, roughness: 0.05, transparent: true, opacity: 0.8, depthWrite: false }), []); mt.opacity = 0.42 + 0.48 * (1 - rate);
  const path = ((o.path ?? []) as number[][]).filter((q) => q[0] <= f); const ms: THREE.Matrix4[] = [], hl: THREE.Matrix4[] = [];
  for (let k = 0; k < n; k++) { const x = c[0] + (hr(k) - 0.5) * bx, z = c[2] + (hr(k + 1) - 0.5) * bz; if (o.dry && x > o.dry[0] && x < o.dry[1] && z > o.dry[2] && z < o.dry[3]) continue; const y = c[1] + by / 2 - ((hr(k + 2) * by + u * (0.2 + 0.05 * hr(k + 3))) % by); let hit = false; for (const q of path) if ((x - q[1]) ** 2 + (z - q[3]) ** 2 < (o.pr ?? 0.34) ** 2 && y < q[2] + 0.12) { hit = true; break; } if (hit) continue; if (o.clear && (o.clear as number[][]).some((g) => { const dx = g[3] - g[0], dy = g[4] - g[1], dz = g[5] - g[2], t = c01(((x - g[0]) * dx + (y - g[1]) * dy + (z - g[2]) * dz) / (dx * dx + dy * dy + dz * dz)); return Math.hypot(x - g[0] - dx * t, y - g[1] - dy * t, z - g[2] - dz * t) < lerp(0.05, g[6], t); })) continue; const r = 0.0026 + 0.0024 * (1 - rate) * hr(k + 5), l = lerp(0.02 + 0.026 * hr(k + 6), 0.085, rate); if (rate < 0.5) hl.push(TRS(x - r * 0.35, y + l * 0.35, z + r * 0.7, 0, 0, 0.03, r * 0.4, l * 0.3, r * 0.4)); ms.push(TRS(x, y, z, 0, 0, 0.03, r, l, r)); }
  const mh = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffffff' }), []); mt.emissiveIntensity = 0.16 + 0.4 * rate; return ms.length ? <group><Inst geo={G_S} mat={mt} mats={ms} shadow={false} />{hl.length > 0 && <Inst geo={G_S} mat={mh} mats={hl} shadow={false} />}</group> : null;
};
/** black void: mirror-dark floor, faint light pools o.pools = [[x, z, r]], drifting red dust */
const AuVoid: React.FC<{ o: O }> = ({ o }) => { const f = useCurrentFrame(); return <group><Pl s={[60, 60]} p={[0, -0.004, -8]} rot={[-90, 0, 0]} c="#05070c" r={0.22} m={0.3} />{(o.pools ?? []).map((q: number[], i: number) => <group key={i}><Cy r0={q[2]} h={0.03} p={[q[0], -0.014, q[1]]} c="#1a2434" r={0.35} seg={64} sh={false} /><mesh position={[q[0], 0.004, q[1]]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[q[2] * 0.985, q[2], 72]} /><meshBasicMaterial color={new THREE.Color('#6fb4ea').multiplyScalar(0.8)} toneMapped={false} /></mesh><Shaft p={[q[0], 5, q[1]]} h={5} r0={0.25} r1={q[2] * 1.02} o={0.12} /></group>)}<Glows pts={Array.from({ length: 90 }, (_, k) => [(hr(k) - 0.5) * 14, (hr(k + 1) * 6 + f * 0.003 * hr(k + 4)) % 6, (hr(k + 2) - 0.6) * 12, 0.02 + 0.03 * hr(k + 3)])} cols={Array.from({ length: 90 }, (_, k) => new THREE.Color(k % 3 ? '#6fa8d8' : '#ff3a34').multiplyScalar(0.5 * (0.6 + 0.4 * Math.sin(f / 19 + k))))} /></group>; };

export const AURA_TYPES = ['aucast', 'aualley', 'auroom', 'auprop', 'authread', 'aufog', 'aucafe', 'auroad', 'aurain', 'auvoid'];
const MAP: Record<string, React.FC<{ o: O }>> = { aucast: AuCast, aualley: AuAlley, auroom: AuRoom, auprop: AuProp, authread: AuThread, aufog: Fog, aucafe: AuCafe, auroad: AuRoad, aurain: AuRain, auvoid: AuVoid };
/** `vis` = [[f0, f1), ...] frame windows in which the object exists (hard cuts between sets inside one scene; real frames) */
export const AuraObject: React.FC<{ o: any }> = ({ o }) => { const f = useCurrentFrame(); const C = MAP[o.type]; if (o.vis && !(o.vis as number[][]).some(([a, b]) => f >= a && f < b)) return null; return C ? <C o={o} /> : null; };
