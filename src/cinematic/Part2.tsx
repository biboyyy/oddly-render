// af03 "Jangan Nengok", part 2 (k01-j03): only what Stop.tsx / Aura.tsx do not have.
//   p2bolt    forked lightning in the sky. hits = [{f, x, z, h, seed, k}] (f = frame), brightness = the same flicker as the light keys in part2/build_part2.py
//   p2splash  body or shoe hits a puddle. hits = [{f, p:[x,y,z], k}]  crown of drops, low spray, rings
//   p2rot     an aura object (auaura, auflame, auspot ...) in a turned frame: pos, ry, o. The aura kit is drawn for a camera on +z, here he is seen along the street
//   p2eyes    glow on both pupils: who = actor data of the narrator's aucast, key k
//   p2terror  terrified eyes and sweat of the stalker while he speaks: who = his actor data
//   p2cabin   inside the bus: window side = +x, driving to +z, floor y 0, seat top 0.41 at the origin. keys: none (street lights run past)
import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { useCurrentFrame } from 'remotion';
import { DEG, Key, sample } from './tracks';
import { fk, HEAD_SCALE, worldOf } from '../three/rig';
import { World } from '../three/world';
import { Prim } from '../three/prims';
import { AuraObject } from './Aura';
import { ADDA, Halo } from './Electric';
import { bar, Bx, c01, ctex, Glows, G_B, G_C, G_S, hr, Inst, Pl, Rb, Rod, TRS } from './Natal';

type O = { id: string; keys?: Key[]; [k: string]: any };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** u = frames since the strike: hit, dip, second flash, fade (same numbers as bolts() in the builder) */
const FL = [[0, 1], [2.4, 0.2], [4.2, 0.85], [15, 0]];
const flash = (u: number) => { if (u < 0 || u >= 15) return 0; let i = 0; while (u >= FL[i + 1][0]) i++; return lerp(FL[i][1], FL[i + 1][1], (u - FL[i][0]) / (FL[i + 1][0] - FL[i][0])); };

const strike = (h: any) => {
  const M: THREE.Matrix4[] = [], S = h.seed ?? 1, H = h.h ?? 44; let q = [h.x, H, h.z]; const n = 26;
  const arm = (p: number[], dz: number, len: number, r: number, s: number) => { let a = p; for (let i = 0; i < 9; i++) { const b = [a[0] + (hr(s + i) - 0.5) * 0.8, a[1] - len * (0.6 + 0.8 * hr(s + i + 0.3)), a[2] + dz * (0.5 + hr(s + i + 0.6)) + (hr(s + i + 0.8) - 0.5) * 1.6]; M.push(bar(a, b, r * (1 - i / 11))); a = b; } };
  for (let i = 0; i < n; i++) { const b = [q[0] + (hr(S * 7 + i) - 0.5), H * (1 - (i + 1) / n), q[2] + (hr(S * 13 + i * 1.7) - 0.5) * 4.6 + (h.lean ?? 0) / n]; M.push(bar(q, b, 0.30 * (1 - 0.35 * (i / n)))); if (i > 2 && hr(S * 3 + i * 2.3) > 0.7) arm(q, hr(S + i) > 0.5 ? 1.1 : -1.1, 1.1, 0.13, S * 31 + i * 5); q = b; }
  return M;
};
const Strike: React.FC<{ h: any; v: number }> = ({ h, v }) => {
  const M = useMemo(() => strike(h), [h]), core = useMemo(() => new THREE.MeshBasicMaterial({ toneMapped: false, fog: false }), []), glow = useMemo(() => new THREE.MeshBasicMaterial({ toneMapped: false, fog: false, transparent: true, depthWrite: false, ...ADDA }), []);
  const W = useMemo(() => M.map((m) => m.clone().scale(new THREE.Vector3(4.2, 1.02, 4.2))), [M]);
  core.color.set('#dfeaff').multiplyScalar(0.3 + 26 * v * (h.k ?? 1)); glow.color.set('#5c8dff').multiplyScalar(1.6 * v * (h.k ?? 1));
  return <group><Inst geo={G_C} mats={M} mat={core} /><Inst geo={G_C} mats={W} mat={glow} /><Halo pos={[h.x + 1, (h.h ?? 44) * 0.75, h.z]} size={46} color="#7ba2ff" opacity={0.75 * v * (h.k ?? 1)} fog={false} /></group>;
};
const Bolt: React.FC<{ o: O }> = ({ o }) => { const f = useCurrentFrame(); return <>{(o.hits as any[]).map((h, i) => { const v = flash(f - h.f); return v > 0.02 ? <Strike key={i} h={h} v={v} /> : null; })}</>; };

const mistTex = () => ctex('p2mist', 128, 128, (g, w) => { const q = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); q.addColorStop(0, 'rgba(255,255,255,0.55)'); q.addColorStop(0.5, 'rgba(255,255,255,0.2)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); });
const Splash: React.FC<{ o: O }> = ({ o }) => {
  const f = useCurrentFrame(), pts: number[][] = [], cs: THREE.Color[] = [], ex: React.ReactNode[] = [], D: THREE.Matrix4[] = [];
  (o.hits as any[]).forEach((h, j) => {
    const t = (f - h.f) / 30, k = h.k ?? 1; if (t < 0 || t > 1.5) return; const [x, y, z] = h.p, n = Math.round(230 * Math.min(1.2, k));
    for (let i = 0; i < n; i++) {
      const a = 6.283 * hr(i + j * 50), sp = (0.8 + 2.0 * hr(i + 0.2)) * Math.sqrt(k), up = (1.4 + 3.1 * hr(i + 0.4)) * Math.sqrt(k), r0 = 0.24 * k, X = x + Math.cos(a) * (r0 + sp * t), Z = z + Math.sin(a) * (r0 + sp * t), Y = y + 0.03 + up * t - 4.9 * t * t; if (Y < 0.01) continue;
      const s = (0.004 + 0.007 * hr(i + 0.6)) * Math.sqrt(k), vy = up - 9.8 * t, q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(a) * sp, vy, Math.sin(a) * sp).normalize());
      D.push(new THREE.Matrix4().compose(new THREE.Vector3(X, Y, Z), q, new THREE.Vector3(s * 0.8, s * (1.3 + 0.35 * Math.hypot(sp, vy)), s * 0.8))); if (i % 2) { pts.push([X, Y, Z, s * 5]); cs.push(new THREE.Color('#bfdcff').multiplyScalar(0.28)); }
    }
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283 + hr(i), u = Math.min(1, t / 0.55), R = (0.22 + 0.62 * u) * k, op = 0.5 * Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.88)); if (u < 1) ex.push(<sprite key={`${j}s${i}`} position={[x + Math.cos(a) * R, y + (0.1 + 0.42 * Math.sin(u * 2.4) * (0.6 + 0.6 * hr(i + 3))) * k, z + Math.sin(a) * R]} scale={[(0.35 + 0.4 * u) * k, (0.5 + 0.4 * u) * k, 1]} renderOrder={8}><spriteMaterial map={mistTex()} color="#b7cfea" transparent depthWrite={false} opacity={op} /></sprite>); }
    [0, 0.14, 0.3].forEach((d, i) => { const u = (t - d) / 1.0; if (u > 0 && u < 1) { const R = (0.25 + 1.5 * (1 - (1 - u) ** 2)) * k; ex.push(<mesh key={`${j}r${i}`} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.014 + 0.001 * i, z]} renderOrder={5}><ringGeometry args={[R * 0.955, R, 80]} /><meshBasicMaterial color={new THREE.Color('#a9c8ee').multiplyScalar(0.55 * (1 - u))} transparent depthWrite={false} {...ADDA} /></mesh>); } });
  });
  const m = useMemo(() => new THREE.MeshStandardMaterial({ color: '#9dbbe0', roughness: 0.05, metalness: 0.1, emissive: '#5f86b8', emissiveIntensity: 0.2, transparent: true, opacity: 0.6 }), []);
  return <group><Inst geo={G_S} mats={D} mat={m} />{ex}<Glows pts={pts} cols={cs} /></group>;
};

const Rot: React.FC<{ o: O }> = ({ o }) => <group position={o.pos} rotation={[0, (o.ry ?? 0) * DEG, 0]}><AuraObject o={o.o} /></group>;

const streakTex = () => ctex('p2streak', 512, 64, (g, w, h) => { const im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = (x / (w - 1)) * 2 - 1, v = (y / (h - 1)) * 2 - 1, a = Math.pow(1 - Math.abs(u), 2.2) * Math.exp(-((v * (2.4 + 9 * Math.abs(u))) ** 2)), i = (y * w + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = 255 * a; } g.putImageData(im, 0, 0); });
/** same actor data as the aucast -> head matrix in the world, face state */
const CONV2 = new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1);
const useHead = (o: O, f: number) => { const w = useMemo(() => new World({ id: o.id, frames: 99999, sets: { main: [0, 0, 0] }, actors: o.who.actors.map((a: any) => ({ ...a, set: 'main' })), props: [], shots: [{ at: 0, set: 'main', keys: [{ at: 0, pos: [0, -3, 1.5], aim: [0, 0, 1] }] }] } as any), [o]), p = Object.values(w.actors)[0].poseAt(f), s = o.who.sc ?? 1; return { p, m: new THREE.Matrix4().makeScale(s, s, s).multiply(CONV2).multiply(worldOf(fk(p), 'head')) }; };
/** front surface of the narrator's face at the height of the eyes (Aura.tsx faceY, chin A, upper half) */
const gs = (v: number, s: number) => Math.exp(-((v / s) ** 2));
const narY = (x: number, z: number) => { const EW = 0.88, a = Math.abs(x) / EW, Z = Math.max(0, (z - 0.21) / 0.224), jw = 1 + 0.085 * gs(z - 0.064, 0.032), Y = -Math.sqrt(Math.max(0, 1 - (x / (0.146 * jw)) ** 2 - Z * Z)), sm = (t: number) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };
  const rel = -0.017 * gs(a - 0.074, 0.036) * gs(z - 0.205, 0.021) + 0.005 * gs(a - 0.074, 0.025) * gs(z - 0.204, 0.012) + 0.17 * Math.max(0, Math.min(a, 0.112) - 0.036) * (1 - sm((a - 0.108) / 0.045)) * gs(z - 0.208, 0.036) + 0.006 * gs(a - 0.062, 0.045) * gs(z - 0.24, 0.013) + 0.004 * gs(a - 0.095, 0.03) * gs(z - 0.168, 0.018); return 0.196 * Y - rel * sm(-Y / 0.35); };
const Eyes: React.FC<{ o: O }> = ({ o }) => {
  const f = useCurrentFrame(), cam = useThree((s) => s.camera), k = sample<number>(o.keys, 'k', f, o.k ?? 1), { p, m } = useHead(o, f); if (k < 0.01) return null;
  const gz = sample<number[]>(o.who.gz, 'g', f, [0, 0]), gx = gz[0] + (p.face.gaze?.[0] ?? 0) * 0.6, gy = gz[1] + (p.face.gaze?.[1] ?? 0) * 0.6, hs = (o.who.hs ?? 0.75) / HEAD_SCALE, fk2 = 0.95 + 0.05 * Math.sin(f * 1.3);
  const E = [-1, 1].map((q) => { const x = 0.88 * (q * 0.0775 + gx * 0.013), z = 0.2035 + gy * 0.007; return new THREE.Vector3(x * hs, (narY(x, z) - 0.001) * hs, 0.015 / HEAD_SCALE + z * hs).applyMatrix4(m); });
  cam.updateMatrixWorld(); const A = E.map((e) => e.clone().applyMatrix4(cam.matrixWorldInverse)), roll = Math.atan((A[1].y / -A[1].z - A[0].y / -A[0].z) / ((A[1].x / -A[1].z - A[0].x / -A[0].z) || 1e-6));
  return <>{E.map((e, i) => { const P = e.clone().addScaledVector(cam.position.clone().sub(e).normalize(), 0.11); /* along the line pupil -> camera: clear of nose and brow, projected place unchanged */
    return <group key={i} position={P}><Halo pos={[0, 0, 0]} size={0.085 * (0.7 + 0.3 * k)} color="#2f8dff" opacity={Math.min(1, 0.7 * k * fk2)} fog={false} /><sprite scale={[0.098, 0.011, 1]} renderOrder={12}><spriteMaterial map={streakTex()} rotation={roll} color={new THREE.Color('#7fc4ff').multiplyScalar(1.3)} transparent depthWrite={false} {...ADDA} toneMapped={false} opacity={Math.min(1, 0.6 * k * fk2)} fog={false} /></sprite></group>; })}</>;
};
/** the stalker's terrified eyes and sweat while he SPEAKS: Halte.tsx draws them only when no viseme is running. Same numbers as there */
const npcY = (x: number, z: number) => -0.2 * Math.sqrt(Math.max(0, 1 - (x / 0.21) ** 2 - ((z - 0.21) / 0.227) ** 2));
const Terror: React.FC<{ o: O }> = ({ o }) => {
  const f = useCurrentFrame(), { p, m } = useHead(o, f), F = p.face; if (!F.vis || F.frown <= 0.5) return null; const u = Math.max(0, Math.min(1, (F.eyes - 1.12) / 0.2)), tr = u * u * (3 - 2 * u); if (tr < 0.02) return null; const [ox, oz] = F.eyeOff;
  return <group matrixAutoUpdate={false} matrix={m}>{[1, -1].map((s) => <group key={s} position={[s * 0.078 + ox * 0.4, npcY(0.078, 0.215) - 0.002, 0.215 + oz * 0.4]} rotation={[0, 0, s * 0.3]} scale={[tr, 1, tr]}><Prim kind="sphere" color="#F4EFDC" scale={[0.0368, 0.017, 0.034]} outline={0.0045} shadow={false} receive={false} /><Prim kind="sphere" color="#141824" pos={[-s * 0.004, -0.0155, -0.001]} scale={[0.0078, 0.004, 0.0084]} outline={false} shadow={false} /></group>)}
    {tr > 0.5 && [[-0.135, 0.3, 1.15], [0.125, 0.315, 0.95], [0.158, 0.172, 1.05], [-0.172, 0.185, 0.85]].map(([x, z, k], i) => <group key={`d${i}`} position={[x, npcY(x, z) - 0.004, z - 0.004 + 0.006 * Math.sin(f / 9 + i * 2)]} scale={k}><Prim kind="sphere" color="#8FD4FF" scale={[0.0105, 0.0085, 0.0165]} outline={0.0035} shadow={false} /><Prim kind="sphere" color="#ffffff" pos={[-0.004, -0.0085, -0.003]} scale={[0.0032, 0.002, 0.0045]} outline={false} shadow={false} /></group>)}</group>;
};

// ------------------------------------------------------------------ bus cabin
const WX = 0.66, FX = -2.05, CY = 2.32, ZB = -7.2, ZF = 3.2, SILL = 0.98, HEADR = 1.98;
const dropTex = () => ctex('p2drops', 512, 512, (g, w) => { g.clearRect(0, 0, w, w); g.fillStyle = 'rgba(150,185,225,0.05)'; g.fillRect(0, 0, w, w); for (let i = 0; i < 520; i++) { const x = hr(i) * w, y = hr(i + 0.3) * w, r = 1.2 + 4.2 * hr(i + 0.6) ** 3; const q = g.createRadialGradient(x - r * 0.3, y + r * 0.35, 0, x, y, r); q.addColorStop(0, 'rgba(225,238,255,0.75)'); q.addColorStop(0.6, 'rgba(140,170,210,0.28)'); q.addColorStop(1, 'rgba(20,30,50,0.05)'); g.fillStyle = q; g.beginPath(); g.ellipse(x, y, r, r * 1.2, 0, 0, 7); g.fill(); } for (let i = 0; i < 26; i++) { let x = hr(i + 900) * w, y = hr(i + 901) * w * 0.6; for (let j = 0; j < 60; j++) { g.fillStyle = `rgba(190,214,245,${0.16 * (1 - j / 70)})`; g.beginPath(); g.arc(x, y, 1.7, 0, 7); g.fill(); x += 2.1 + (hr(i * 9 + j) - 0.5) * 2; y += 3.1; } } });
const Seat: React.FC<{ x: number; z: number; w?: number }> = ({ x, z, w = 1.02 }) => <group position={[x, 0, z]}><Rb s={[w, 0.13, 0.5]} p={[0, 0.345, 0]} rd={0.05} c="#2c5f73" r={0.8} /><Rb s={[w, 0.72, 0.1]} p={[0, 0.72, -0.29]} rot={[-7, 0, 0]} rd={0.045} c="#2c5f73" r={0.8} /><Rb s={[w * 0.9, 0.17, 0.09]} p={[0, 1.08, -0.325]} rot={[-7, 0, 0]} rd={0.04} c="#d9a441" r={0.75} />{[-1, 1].map((q) => <Bx key={q} s={[0.05, 0.3, 0.38]} p={[q * w * 0.4, 0.15, 0]} c="#394048" />)}<Rod a={[-w * 0.46, 1.17, -0.34]} b={[w * 0.46, 1.17, -0.34]} r={0.018} c="#d7b14c" /></group>;
const Cabin: React.FC<{ o: O }> = ({ o }) => {
  const f = useCurrentFrame(), bob = 0.004 * Math.sin(f * 0.9) + 0.003 * Math.sin(f * 1.7 + 1), L = ZF - ZB, zc = (ZF + ZB) / 2;
  const P = useMemo(() => { const B: THREE.Matrix4[] = [], C: string[] = [], R: THREE.Matrix4[] = [], K: string[] = []; const b = (x: number, y: number, z: number, sx: number, sy: number, sz: number, c: string) => { B.push(TRS(x, y, z, 0, 0, 0, sx, sy, sz)); C.push(c); }, r = (a: number[], q: number[], t: number, c: string) => { R.push(bar(a, q, t)); K.push(c); };
    b((WX + FX) / 2, -0.03, zc, WX - FX, 0.06, L, '#4b4f55'); b((WX + FX) / 2, CY + 0.03, zc, WX - FX, 0.06, L, '#d8d2c2');
    for (const x of [WX + 0.04, FX - 0.04]) { b(x, SILL / 2, zc, 0.08, SILL, L, '#cfc8b4'); b(x, (HEADR + CY) / 2, zc, 0.08, CY - HEADR, L, '#cfc8b4'); b(x - Math.sign(x) * 0.05, SILL + 0.012, zc, 0.05, 0.035, L, '#2a2f36'); for (let z = ZB + 0.6; z <= ZF; z += 1.3) b(x, (SILL + HEADR) / 2, z, 0.1, HEADR - SILL, 0.09, '#23282f'); }
    b((WX + FX) / 2, 0.6, ZB, WX - FX, 1.2, 0.1, '#cfc8b4'); b((WX + FX) / 2, 2.16, ZB, WX - FX, 0.34, 0.1, '#cfc8b4');
    for (const x of [-0.42, -1.12]) { r([x, 2.08, ZB], [x, 2.08, ZF], 0.016, '#d7b14c'); for (let z = ZB + 1; z < ZF; z += 2.0) r([x, 0, z], [x, CY, z], 0.019, '#d7b14c'); }
    return { B, C, R, K }; }, []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.65 }), []), metal = useMemo(() => new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.3, metalness: 0.4 }), []);
  const run = Array.from({ length: 80 }, (_, i) => { const far = 1.0 + 6 * hr(i), v = 0.20 + 0.03 * hr(i + 5), z = ZF + 3 - ((hr(i + 1) * 26 + f * v) % 26); return { x: WX + far, y: 0.7 + 1.5 * hr(i + 2) * (0.6 + far * 0.14), z, s: 0.3 + 0.8 * hr(i + 3), c: ['#ffc27a', '#ffd9a8', '#8fb8ff', '#ff6a4a', '#7fe0c8'][Math.floor(hr(i + 4) * 5)], q: i }; });
  const drops = Array.from({ length: 30 }, (_, i) => { const u = (hr(i + 70) + f * 0.013 * (0.5 + hr(i + 71))) % 1; return [WX - 0.015, HEADR - u * (HEADR - SILL), ZB + 1 + hr(i + 72) * (L - 1.5) - u * 0.5, 0.02]; });
  return <group position={[0, bob, 0]}><Inst geo={G_B} mats={P.B} colors={P.C} mat={mat} shadow /><Inst geo={G_C} mats={P.R} colors={P.K} mat={metal} />
    {[WX + 0.02, FX - 0.02].map((x) => <group key={x}><mesh position={[x + Math.sign(x) * 10, 1.5, zc]} rotation={[0, x > 0 ? -Math.PI / 2 : Math.PI / 2, 0]}><planeGeometry args={[60, 14]} /><meshBasicMaterial color="#070c16" fog={false} /></mesh><mesh position={[x, (SILL + HEADR) / 2, zc]} rotation={[0, x > 0 ? -Math.PI / 2 : Math.PI / 2, 0]} renderOrder={6}><planeGeometry args={[L, HEADR - SILL]} /><meshBasicMaterial map={(() => { const t = dropTex(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(8, 0.9); return t; })()} transparent depthWrite={false} color="#a9c4e6" opacity={0.85} toneMapped={false} /></mesh></group>)}
    <Pl s={[2.2, 0.74]} p={[(WX + FX) / 2, 1.6, ZB + 0.06]} c="#0a111c" r={0.2} />
    {run.map((q) => <Halo key={q.q} pos={[q.x, q.y, q.z]} size={q.s} color={q.c} opacity={1} fog={false} />)}
    {[-0.12, -1.42].map((x) => <mesh key={x} position={[x, CY - 0.012, zc]}><boxGeometry args={[0.14, 0.024, L - 0.8]} /><meshBasicMaterial color={new THREE.Color('#fff0cf').multiplyScalar(1.5)} toneMapped={false} /></mesh>)}
    {[0, -1.15, -2.3, -3.45, -4.6].map((z) => <React.Fragment key={z}><Seat x={0.08} z={z} /><Seat x={-1.52} z={z} w={0.94} /></React.Fragment>)}
    {Array.from({ length: 10 }, (_, i) => { const x = i % 2 ? -0.42 : -1.12, z = 1.2 - i * 0.62, a = 4 * Math.sin(f * 0.11 + i) * DEG; return <group key={i} position={[x, 2.07, z]} rotation={[a, 0, 0]}><Rod a={[0, 0, 0]} b={[0, -0.17, 0]} r={0.008} c="#23272d" /><mesh position={[0, -0.225, 0]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.055, 0.011, 10, 24]} /><meshStandardMaterial color="#e6e0d0" roughness={0.5} /></mesh></group>; })}
    <Glows pts={drops} cols={drops.map(() => new THREE.Color('#cfe4ff').multiplyScalar(0.5))} /></group>;
};

export const PART2_TYPES = ['p2bolt', 'p2splash', 'p2rot', 'p2eyes', 'p2terror', 'p2cabin'];
const MAP: Record<string, React.FC<{ o: O }>> = { p2bolt: Bolt, p2splash: Splash, p2rot: Rot, p2eyes: Eyes, p2terror: Terror, p2cabin: Cabin };
/** `vis` = [[f0, f1), ...] windows in which the object exists */
export const Part2Object: React.FC<{ o: any }> = ({ o }) => { const f = useCurrentFrame(), C = MAP[o.type]; if (o.vis && !(o.vis as number[][]).some(([a, b]) => f >= a && f < b)) return null; return C ? <C o={o} /> : null; };
void c01;
