// af03 "Jangan Nengok", part 4 (p01-e04): blast, police post at the end of the street, crash into its glass door, raincoat torn off, Fitri in the bus.
// Own file of part 4; the street, rain and book come from Stop.tsx, all people from Aura.tsx / Halte.tsx.
//   p4post    small police post. Local frame: front wall = plane z 0, street on +z, room on -z (x -2.4..1.7, floor 0.06, ceiling 2.9). o.pos, o.yaw place it.
//             door x 0.1..1.2 (glass y 0.72..2.2), open hatch x -1.9..-0.35. keys: sign 0..1 (lit letters), lamp 0..1 (room), crack 0..1, shut. o.back = false hides the back wall, o.room = false hides furniture
//   p4polisi  aucast of the officer (look p4_polisi) + uniform pieces without real insignia
//   p4flat    any aucast pressed flat against the plane z = o.plane in the frame (o.pos, o.yaw): keys sq 0..1, dy (slides down)
//   p4prints  what a face and two hands look like from the other side of the glass: keys k 0..1, dy, smear 0..1
//   p4coat    the raincoat as one loose cloth: keys pos (collar), ang (0 = hangs, 90 = trails sideways), yaw, amp, scale, visible
//   p4bolt    lightning: keys b 0..1.   p4wave  ring of water and mist running over the ground from o.pos, o.at0 = frame
//   p4mug     coffee mug with spoon (keys pos, stir 0..1) and steam.
import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useCurrentFrame } from 'remotion';
import { DEG, Key, sample } from './tracks';
import { ADDA, Halo } from './Electric';
import { AuraObject } from './Aura';
import { Bx, c01, ctex, Cy, fitText, Glows, hr, Pl, Rb, Rod, Sp } from './Natal';
import { FORM, FORM_BODY, FORM_HEAD, outlineMat, toon, toonGradient } from '../three/toon';
import { Prim } from '../three/prims';
import { fk, LOOKS, worldOf } from '../three/rig';
import { World } from '../three/world';

type O = { id: string; keys?: Key[]; [k: string]: any };
const FONT = 'Montserrat, sans-serif';
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const S = (o: O, k: string, f: number, d: number) => sample<number>(o.keys, k, f, o[k] ?? d);

Object.assign(LOOKS, {
  p4_polisi: { skin: '#D8A279', hair: '#1f1815', hairStyle: 'side', outfit: 'tee', top: '#A98B62', topDark: '#A98B62', legs: '#4b3626', shoe: '#17181c', sole: '#0d0e11', iris: '#3f281a', brow: '#4c362b', shortHair: true, hairFade: '#2c221d', mustache: '#241a16', au2: { sleeve: 1, collar: 1 } },
} as any);

// ------------------------------------------------------------------ the post
const signTex = () => ctex('p4sign', 2048, 460, (g, w, h) => { g.fillStyle = '#0f3f86'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ffffff'; g.lineWidth = 16; g.strokeRect(26, 26, w - 52, h - 52); g.fillStyle = '#ffffff'; fitText(g, 'POS POLISI', w / 2, h / 2 + 12, w - 210, 330, FONT); });
const paper = (k: string, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) => ctex(k, 512, 720, (g, w, h) => { g.fillStyle = '#efe9da'; g.fillRect(0, 0, w, h); draw(g, w, h); });
const ruleTex = () => paper('p4rule', (g, w) => { g.fillStyle = '#a3271f'; g.fillRect(0, 0, w, 190); g.fillStyle = '#fff'; fitText(g, 'WAJIB LAPOR', w / 2, 100, w - 60, 90, FONT); g.fillStyle = '#23262d'; fitText(g, '1 X 24', w / 2, 330, w - 80, 190, FONT); fitText(g, 'JAM', w / 2, 520, w - 160, 170, FONT); });
const listTex = (k: number) => paper(`p4list${k}`, (g, w, h) => { g.fillStyle = ['#24508c', '#2f6b4c', '#7a5a24'][k % 3]; g.fillRect(36, 40, w - 72, 60); g.fillStyle = 'rgba(40,44,52,0.6)'; for (let i = 0; i < 12; i++) g.fillRect(44, 150 + i * 42, (w - 88) * (0.55 + 0.45 * hr(i + k * 20)), 13); });
const mapTex = () => ctex('p4map', 1024, 720, (g, w, h) => { g.fillStyle = '#d9dfd3'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f7f4ea'; for (let i = 0; i < 16; i++) { g.lineWidth = 10 + 16 * hr(i); g.beginPath(); const v = i % 2; g.moveTo(v ? hr(i + 3) * w : 0, v ? 0 : hr(i + 3) * h); g.lineTo(v ? hr(i + 7) * w : w, v ? h : hr(i + 7) * h); g.stroke(); } g.strokeStyle = '#6fa7c4'; g.lineWidth = 34; g.beginPath(); g.moveTo(0, h * 0.8); g.bezierCurveTo(w * 0.3, h * 0.4, w * 0.6, h, w, h * 0.55); g.stroke(); g.fillStyle = '#c43a2c'; for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(80 + hr(i + 30) * (w - 160), 80 + hr(i + 40) * (h - 160), 15, 0, 7); g.fill(); } });
const dialTex = () => ctex('p4dial', 512, 512, (g, w) => { const c = w / 2; g.fillStyle = '#f6f4ec'; g.fillRect(0, 0, w, w); g.fillStyle = '#1a1d24'; for (let i = 0; i < 60; i++) { g.save(); g.translate(c, c); g.rotate((i / 60) * Math.PI * 2); g.fillRect(i % 5 ? -2 : -5, -c + 26, i % 5 ? 4 : 10, i % 5 ? 14 : 30); g.restore(); } g.font = `800 62px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 1; i <= 12; i++) { const a = (i / 12) * Math.PI * 2; g.fillText(String(i), c + Math.sin(a) * (c - 92), c - Math.cos(a) * (c - 92)); } });
const crackTex = () => ctex('p4crack', 1024, 1024, (g, w) => { g.clearRect(0, 0, w, w); const c = w / 2; g.lineCap = 'round'; for (let i = 0; i < 17; i++) { let a = (i / 17) * 6.283 + (hr(i) - 0.5) * 0.3, x = c, y = c, L = 130 + 360 * hr(i + 4); g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 7; j++) { a += (hr(i * 7 + j) - 0.5) * 0.35; x += (Math.cos(a) * L) / 7; y += (Math.sin(a) * L) / 7; g.lineTo(x, y); } g.strokeStyle = 'rgba(8,16,30,0.45)'; g.lineWidth = 7; g.stroke(); g.strokeStyle = 'rgba(235,246,255,0.95)'; g.lineWidth = 3.2; g.stroke(); } for (const r of [70, 128, 205]) for (let i = 0; i < 12; i++) { if (hr(i + r) < 0.35) continue; const a0 = (i / 12) * 6.283; g.strokeStyle = 'rgba(235,246,255,0.75)'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(c + Math.cos(a0) * r, c + Math.sin(a0) * r); g.lineTo(c + Math.cos(a0 + 0.5) * r * (0.9 + 0.2 * hr(i)), c + Math.sin(a0 + 0.5) * r * (0.9 + 0.2 * hr(i))); g.stroke(); } });
const dropTex = () => ctex('p4drops', 512, 1024, (g, w, h) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 190; i++) { const x = hr(i) * w, y = hr(i + 5) * h, r = 1.5 + 4 * hr(i + 9) ** 2; const q = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r); q.addColorStop(0, 'rgba(240,250,255,0.9)'); q.addColorStop(0.6, 'rgba(150,185,215,0.35)'); q.addColorStop(1, 'rgba(150,185,215,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); } for (let i = 0; i < 20; i++) { let x = hr(i + 60) * w, y = hr(i + 70) * h * 0.6; const L = 60 + 260 * hr(i + 80); for (let j = 0; j < L; j += 3) { g.fillStyle = `rgba(190,215,238,${0.22 * (j / L)})`; g.fillRect(x, y + j, 3, 4); x += (hr(i * 9 + j) - 0.5) * 1.6; } } });
const DX = [0.1, 1.2], WX = [-1.9, -0.35], WY = [1.0, 2.35], CEIL = 2.9;
const CREAM0 = '#cfc8b4', BLUE = '#1c4f8f', BLUE2 = '#143a69';
const Clock: React.FC<{ f: number; p: number[] }> = ({ f, p }) => { const s = Math.floor((f - 10.5) / 24) + 40, a = s * 6, arm = (deg: number, L: number, w: number, c: string, z: number) => <group rotation={[0, 0, -deg * DEG]}><Bx s={[w, L, 0.006]} p={[0, L / 2 - 0.02, z]} c={c} sh={false} /></group>; return <group position={p as any} rotation={[0, Math.PI, 0]}><Cy r0={0.235} h={0.05} p={[0, 0, 0]} rot={[90, 0, 0]} c="#23272f" seg={48} sh={false} /><mesh position={[0, 0, 0.027]}><circleGeometry args={[0.212, 48]} /><meshStandardMaterial map={dialTex()} emissive="#ffffff" emissiveMap={dialTex()} emissiveIntensity={0.16} roughness={0.6} /></mesh>{arm(353, 0.115, 0.016, '#15181e', 0.033)}{arm(282, 0.17, 0.011, '#15181e', 0.038)}{arm(a, 0.18, 0.006, '#c4342a', 0.043)}<Sp s={0.012} p={[0, 0, 0.044]} c="#c4342a" sh={false} /></group>; };
const Post: React.FC<{ o: O }> = ({ o }) => {
  const f = useCurrentFrame(), sign = S(o, 'sign', f, 1), lamp = S(o, 'lamp', f, 1), crack = S(o, 'crack', f, 0), wob = S(o, 'wob', f, 0) * Math.sin(f * 2.6), CREAM = `#${new THREE.Color(CREAM0).multiplyScalar(S(o, 'dim', f, 1)).getHexString()}`, wall = (x0: number, x1: number, y0: number, y1: number, k: string) => <Bx key={k} s={[x1 - x0, y1 - y0, 0.14]} p={[(x0 + x1) / 2, (y0 + y1) / 2, -0.07]} c={CREAM} r={0.85} />, back = o.back !== false, room = o.room !== false;
  const band = (x0: number, x1: number, k: string) => <Bx key={k} s={[x1 - x0, 0.42, 0.02]} p={[(x0 + x1) / 2, 0.36, 0.01]} c={BLUE} r={0.6} sh={false} />;
  return <group position={(o.pos ?? [0, 0, 0]) as any} rotation={[0, (o.yaw ?? 0) * DEG, 0]}>
    {/* plinth, step, floor tiles */}<Bx s={[4.5, 0.06, 4.3]} p={[-0.35, 0.03, -1.6]} c="#77736a" r={0.7} /><Bx s={[1.5, 0.05, 0.5]} p={[0.65, 0.025, 0.72]} c="#6a675f" r={0.6} /><Rb s={[1.0, 0.025, 0.42]} p={[0.65, 0.066, 0.66]} rd={0.01} c="#4a2a22" r={1} sh={false} /><Pl s={[4.1, 3.5]} p={[-0.35, 0.063, -1.8]} rot={[-90, 0, 0]} c="#8a8375" r={0.35} />{Array.from({ length: 8 }, (_, i) => <Bx key={i} s={[0.012, 0.002, 3.5]} p={[-2.2 + i * 0.52, 0.064, -1.8]} c="#5f5a50" sh={false} />)}{Array.from({ length: 7 }, (_, i) => <Bx key={i} s={[4.1, 0.002, 0.012]} p={[-0.35, 0.064, -0.2 - i * 0.52]} c="#5f5a50" sh={false} />)}
    {/* front wall with door and hatch */}{wall(-2.4, WX[0], 0.06, CEIL, 'a')}{wall(WX[0], WX[1], 0.06, WY[0], 'b')}{wall(WX[0], WX[1], WY[1], CEIL, 'c')}{wall(WX[1], DX[0], 0.06, CEIL, 'd')}{wall(DX[0], DX[1], 2.3, CEIL, 'e')}{wall(DX[1], 1.7, 0.06, CEIL, 'f')}{band(-2.4, DX[0], 'g')}{band(DX[1], 1.7, 'h')}
    <Bx s={[WX[1] - WX[0] + 0.16, 0.06, 0.34]} p={[(WX[0] + WX[1]) / 2, WY[0], 0.02]} c={BLUE2} r={0.5} />{[WX[0], WX[1]].map((x) => <Bx key={x} s={[0.07, WY[1] - WY[0], 0.18]} p={[x, (WY[0] + WY[1]) / 2, -0.07]} c={BLUE} r={0.5} />)}<Bx s={[WX[1] - WX[0] + 0.07, 0.07, 0.18]} p={[(WX[0] + WX[1]) / 2, WY[1], -0.07]} c={BLUE} r={0.5} />
    {/* side walls, back wall, ceiling, roof */}<Bx s={[0.14, CEIL, 3.6]} p={[-2.47, CEIL / 2, -1.8]} c={CREAM} r={0.85} /><Bx s={[0.14, CEIL, 3.6]} p={[1.77, CEIL / 2, -1.8]} c={CREAM} r={0.85} />{back && <Bx s={[4.4, CEIL, 0.14]} p={[-0.35, CEIL / 2, -3.67]} c={CREAM} r={0.85} />}<Bx s={[4.4, 0.05, back ? 3.7 : 5.4]} p={[-0.35, CEIL + 0.03, back ? -1.8 : -2.65]} c="#a9a598" r={0.9} sh={false} /><Bx s={[5.0, 0.16, 5.1]} p={[-0.35, CEIL + 0.14, -1.35]} c="#2b3e58" r={0.5} />
    {!back && <><Bx s={[4.4, 0.05, 3]} p={[-0.35, 0.03, -5]} c="#6f695d" r={0.5} sh={false} />{[-2.47, 1.77].map((x) => <Bx key={x} s={[0.14, CEIL, 2]} p={[x, CEIL / 2, -4.6]} c={CREAM} sh={false} />)}</>}
    {/* two thin posts under the roof edge */}{(o.posts === false ? [-2.6] : [-2.6, 1.9]).map((x) => <Rod key={x} a={[x, 0, 1.0]} b={[x, CEIL + 0.06, 1.0]} r={0.045} c="#dfe4ea" />)}
    {/* the sign: a light box on the roof edge */}<group position={[-0.35, CEIL + 0.56, 1.14]}><Rb s={[3.1, 0.74, 0.16]} p={[0, 0, 0]} rd={0.03} c="#c9d2dc" r={0.4} sh={false} /><mesh position={[0, 0, 0.084]}><planeGeometry args={[3.0, 0.67]} /><meshBasicMaterial map={signTex()} color={new THREE.Color(1, 1, 1).multiplyScalar(0.10 + 0.98 * sign)} toneMapped={false} fog={false} /></mesh>{sign > 0.02 && <><Halo pos={[-0.8, 0, 0.05]} size={1.9} color="#4f97ff" opacity={0.20 * sign} fog={false} /><Halo pos={[0.8, 0, 0.05]} size={1.9} color="#4f97ff" opacity={0.20 * sign} fog={false} /></>}<pointLight position={[0, -0.25, 0.7]} color="#8fbaff" intensity={2.6 * sign} distance={4.5} decay={1.5} /></group>
    {/* blue-red lamp on the roof, off */}<Rb s={[0.62, 0.14, 0.2]} p={[-0.35, CEIL + 1.03, 1.12]} rd={0.05} c="#26408a" r={0.2} sh={false} />
    {/* door: blue frame, wooden lower panel, glass. It shakes when he hits it */}<group position={[0, 0, wob * 0.012]}>{[DX[0] + 0.05, DX[1] - 0.05].map((x) => <Bx key={x} s={[0.1, 2.24, 0.08]} p={[x, 1.18, -0.07]} c={BLUE} r={0.4} />)}<Bx s={[1.1, 0.1, 0.08]} p={[0.65, 2.25, -0.07]} c={BLUE} r={0.4} /><Bx s={[0.92, 0.64, 0.06]} p={[0.65, 0.4, -0.07]} c="#7b4d2e" r={0.6} /><Bx s={[0.92, 0.07, 0.085]} p={[0.65, 0.73, -0.07]} c={BLUE} r={0.4} />{[0.26, 0.55].map((y) => <Bx key={y} s={[0.78, 0.02, 0.066]} p={[0.65, y, -0.07]} c="#5e3921" sh={false} />)}
      <mesh position={[0.65, 1.48, -0.075]} renderOrder={3}><planeGeometry args={[0.92, 1.46]} /><meshStandardMaterial color="#a8c8dc" transparent opacity={0.10} roughness={0.05} metalness={0.1} depthWrite={false} side={THREE.DoubleSide} /></mesh><mesh position={[0.65, 1.48, -0.045]} renderOrder={5}><planeGeometry args={[0.92, 1.46]} /><meshBasicMaterial map={dropTex()} transparent opacity={0.42} depthWrite={false} toneMapped={false} side={THREE.DoubleSide} /></mesh>
      <Rod a={[DX[0] + 0.16, 1.02, -0.13]} b={[DX[0] + 0.16, 1.36, -0.13]} r={0.016} c="#c9ced6" m={0.6} />{crack > 0.01 && <mesh position={[0.62 + (o.cx ?? 0), o.cy ?? 1.42, -0.082]} rotation={[0, Math.PI, 0]} renderOrder={7} scale={0.35 + 0.65 * crack}><planeGeometry args={[1.0, 1.0]} /><meshBasicMaterial map={crackTex()} transparent opacity={0.85 * Math.min(1, crack * 2)} depthWrite={false} toneMapped={false} /></mesh>}</group>
    {/* room light: tube on the ceiling */}<Bx s={[1.3, 0.05, 0.13]} p={[-0.5, CEIL - 0.05, -1.5]} c="#e4e7e6" sh={false} /><mesh position={[-0.5, CEIL - 0.09, -1.5]}><boxGeometry args={[1.2, 0.035, 0.05]} /><meshBasicMaterial color={new THREE.Color('#fff1d6').multiplyScalar(0.2 + 2.2 * lamp)} toneMapped={false} /></mesh><Halo pos={[-0.5, CEIL - 0.12, -1.5]} size={1.1} color="#ffe6b8" opacity={0.30 * lamp} fog={false} /><pointLight position={[-0.4, 2.45, -1.7]} color="#ffe3b6" intensity={(o.li ?? 7) * lamp} distance={6.5} decay={1.4} />
    <Clock f={f} p={[-0.12, 2.6, -0.16]} />
    {room && <>
      {/* desk with ledger, radio, phone, cap */}<Rb s={[0.62, 0.05, 1.5]} p={[-0.56, 0.785, -1.35]} rd={0.015} c="#7a4e2e" r={0.45} /><Bx s={[0.04, 0.7, 1.4]} p={[-0.3, 0.41, -1.35]} c="#61391f" r={0.6} />{[-2.05, -0.65].map((z) => <Bx key={z} s={[0.55, 0.7, 0.05]} p={[-0.56, 0.41, z]} c="#61391f" r={0.6} />)}
      <Rb s={[0.27, 0.028, 0.38]} p={[-0.54, 0.826, -1.56]} rot={[0, 8, 0]} rd={0.008} c="#23406e" r={0.7} /><Bx s={[0.25, 0.014, 0.36]} p={[-0.54, 0.845, -1.56]} rot={[0, 8, 0]} c="#ece6d6" sh={false} />
      <group position={[-0.36, 0.812, -1.70]}><Rb s={[0.12, 0.2, 0.075]} p={[0, 0.1, 0]} rd={0.015} c="#17191e" r={0.5} /><Rod a={[0.035, 0.2, 0]} b={[0.035, 0.36, 0]} r={0.008} c="#101215" /><Bx s={[0.07, 0.045, 0.004]} p={[0, 0.14, -0.04]} c="#5f8f6c" sh={false} /></group>
      <group position={[-0.58, 0.812, -1.93]} rotation={[0, 200 * DEG, 0]}><Cy r0={0.115} r1={0.15} h={0.07} p={[0, 0.05, 0]} c="#4b3626" r={0.8} seg={32} /><Cy r0={0.15} r1={0.146} h={0.018} p={[0, 0.094, 0]} c="#5a4230" r={0.8} seg={32} /><Cy r0={0.118} h={0.024} p={[0, 0.024, 0]} c="#17181c" r={0.4} seg={32} /><Bx s={[0.17, 0.012, 0.09]} p={[0, 0.012, 0.13]} rot={[14, 0, 0]} c="#101114" r={0.25} /><Sp s={[0.022, 0.024, 0.01]} p={[0, 0.056, 0.128]} c="#d8b04a" m={0.6} r={0.3} sh={false} /></group>
      {/* chair */}<Rb s={[0.46, 0.06, 0.46]} p={[-1.25, 0.47, -1.3]} rd={0.02} c="#2b3036" r={0.7} /><Rb s={[0.06, 0.5, 0.44]} p={[-1.5, 0.85, -1.3]} rd={0.025} c="#2b3036" r={0.7} /><Cy r0={0.03} h={0.4} p={[-1.25, 0.26, -1.3]} c="#7d858f" m={0.5} /><Cy r0={0.22} h={0.03} p={[-1.25, 0.08, -1.3]} c="#3b4148" />
      {/* left wall: notice board and map; right wall: cabinet and rule */}<group position={[-2.39, 1.75, -1.5]} rotation={[0, Math.PI / 2, 0]}><Bx s={[1.7, 1.0, 0.03]} p={[0, 0, 0]} c="#5b3b24" sh={false} /><Pl s={[1.6, 0.9]} p={[0, 0, 0.018]} c="#8a6a45" r={1} /><Pl s={[0.8, 0.56]} p={[-0.32, 0.08, 0.024]} map={mapTex()} r={0.9} />{[0, 1, 2].map((k) => <Pl key={k} s={[0.22, 0.31]} p={[0.28 + 0.24 * k - (k === 2 ? 0.24 : 0), k === 2 ? -0.24 : 0.16, 0.024 + 0.002 * k]} rot={[0, 0, (hr(k) - 0.5) * 9]} map={listTex(k)} r={0.95} />)}</group>
      <Pl s={[0.5, 0.7]} p={[1.695, 1.75, -0.85]} rot={[0, -90, 0]} map={ruleTex()} r={0.9} /><Bx s={[0.42, 1.5, 0.9]} p={[1.48, 0.81, -2.4]} c="#6f7a86" r={0.5} m={0.2} />{[0, 1, 2].map((k) => <Bx key={k} s={[0.012, 0.03, 0.2]} p={[1.262, 0.42 + 0.46 * k, -2.4]} c="#cfd6de" sh={false} />)}
      <Bx s={[0.42, 0.62, 0.03]} p={[-0.12, 1.65, -0.155]} c="#5b3b24" sh={false} /><Pl s={[0.37, 0.56]} p={[-0.12, 1.65, -0.172]} rot={[0, 180, 0]} map={ruleTex()} r={0.9} />
    </>}
    {/* dark blocks that close the street behind the post */}{o.end !== false && <>{[[-6.2, 5.6, 4.2, 6], [5.4, 6.6, 4.6, 6], [-0.4, 6.4, 8, 5]].map(([x, h, w, d], i) => <Bx key={i} s={[w, h, d]} p={[x, h / 2, -7.4 - (i === 2 ? 1.5 : 0)]} c={['#343b48', '#3a3840', '#2c333f'][i]} r={0.95} sh={false} />)}{Array.from({ length: 9 }, (_, i) => <Pl key={i} s={[0.55, 0.7]} p={[-7.4 + i * 1.75, 3.4 + 1.5 * (i % 2), -4.36]} c="#171d28" />)}</>}
  </group>;
};

// ------------------------------------------------------------------ the officer
const useWorld = (o: O) => useMemo(() => new World({ id: `${o.id}w`, frames: 99999, sets: { main: [0, 0, 0] }, actors: o.actors.map((a: any) => ({ ...a, set: 'main' })) as any, props: [], shots: [{ at: 0, set: 'main', keys: [{ at: 0, pos: [0, -3, 1.5], aim: [0, 0, 1] }] }] } as any), [o]);
const CONV = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
const N: React.FC<{ m: THREE.Matrix4; children?: React.ReactNode }> = ({ m, children }) => <group matrixAutoUpdate={false} matrix={m}>{children}</group>;
const Polisi: React.FC<{ o: O }> = ({ o }) => {
  const f = useCurrentFrame(), w = useWorld(o), a: any = Object.values(w.actors)[0], l = fk(a.poseAt(f)), W = (n: string) => worldOf(l, n), sh = '#A98B62', dk = '#8b7049';
  return <><AuraObject o={{ ...o, type: 'aucast', sugar: 0 }} /><group scale={o.sc ?? 1}><group matrixAutoUpdate={false} matrix={CONV}>
    <N m={W('breath')}>
      {[1, -1].map((s) => <React.Fragment key={s}>
        <Prim kind="box" color={sh} pos={[s * 0.115, -0.147, 0.335]} scale={[0.054, 0.008, 0.056]} args={{ round: 0.25 }} outline={0.005} /><Prim kind="box" color={dk} pos={[s * 0.115, -0.156, 0.378]} scale={[0.057, 0.006, 0.02]} args={{ round: 0.3 }} outline={0.004} /><Prim kind="sphere" color="#d8b04a" pos={[s * 0.115, -0.163, 0.374]} scale={0.0075} outline={false} />
        <Prim kind="box" color="#4b3626" pos={[s * 0.178, -0.005, 0.548]} scale={[0.07, 0.036, 0.009]} rot={[0, s * 0.16, 0]} args={{ round: 0.35 }} outline={0.005} /><Prim kind="sphere" color="#d8b04a" pos={[s * 0.128, -0.005, 0.566]} scale={[0.009, 0.009, 0.006]} outline={false} />
      </React.Fragment>)}
      <Prim kind="box" color="#20242c" pos={[-0.115, -0.152, 0.418]} scale={[0.05, 0.005, 0.0125]} args={{ round: 0.3 }} outline={0.003} />
      <Prim kind="box" color="#4b3626" pos={[0, -0.158, 0.4]} scale={[0.024, 0.006, 0.105]} args={{ round: 0.3 }} outline={0.005} /><Prim kind="box" color="#3d2c1f" pos={[0, -0.16, 0.497]} scale={[0.022, 0.011, 0.018]} args={{ round: 0.4 }} outline={0.004} />
      <Prim kind="box" color="#17181c" pos={[0, 0.0, 0.0]} scale={[0.232, 0.146, 0.021]} args={{ round: 0.5 }} outline={0.006} /><Prim kind="box" color="#d8b04a" pos={[0, -0.149, 0.0]} scale={[0.03, 0.007, 0.019]} args={{ round: 0.25 }} outline={0.004} />
    </N>
  </group></group></>;
};

// ------------------------------------------------------------------ pressed flat against the glass
/** o.o = aucast in WORLD coordinates; everything is squeezed along the normal of the plane that lies `plane` in front of o.pos (yaw = normal) */
const Flat: React.FC<{ o: O }> = ({ o }) => {
  const f = useCurrentFrame(), k = S(o, 'sq', f, 0), dy = S(o, 'dy', f, 0), vis = S(o, 'visible', f, 1); if (vis < 0.5) return null;
  const p = o.pos as number[], y = (o.yaw ?? 0) * DEG;
  return <group position={[p[0], p[1] + dy, p[2]]} rotation={[0, y, 0]}><group scale={[1 + 0.16 * k, 1 - 0.05 * k, 1 - 0.7 * k]}><group rotation={[0, -y, 0]}><group position={[-p[0], -p[1], -p[2]]}><AuraObject o={{ ...o.o, type: 'aucast' }} /></group></group></group></group>;
};
const blob = (g: CanvasRenderingContext2D, x: number, y: number, a: number, b: number, c: string, e = 'rgba(120,70,50,0.55)', lw = 5) => { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fillStyle = c; g.fill(); if (lw) { g.strokeStyle = e; g.lineWidth = lw; g.stroke(); } };
/** face contact: nose, both cheeks, lips and teeth pressed white against the pane */
const pressTex = () => ctex('p4press4', 1024, 1024, (g, w) => { g.clearRect(0, 0, w, w); const c = w / 2; const soft = (x: number, y: number, r: number, q: number) => { g.save(); g.translate(x, y); g.scale(1, q); const e = g.createRadialGradient(0, 0, 0, 0, 0, r); e.addColorStop(0, 'rgba(255,232,206,0.95)'); e.addColorStop(0.72, 'rgba(255,228,200,0.8)'); e.addColorStop(1, 'rgba(255,224,194,0)'); g.fillStyle = e; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.restore(); }; for (const s of [-1, 1]) soft(c + s * 268, 600, 168, 1.05); soft(c, 905, 190, 0.36);
  g.beginPath(); g.moveTo(c - 215, 742); g.bezierCurveTo(c - 200, 628, c - 70, 640, c, 668); g.bezierCurveTo(c + 70, 640, c + 205, 612, c + 222, 720); g.bezierCurveTo(c + 226, 846, c + 70, 852, c, 838); g.bezierCurveTo(c - 80, 858, c - 214, 850, c - 215, 742); g.closePath(); g.fillStyle = '#d98d7c'; g.fill(); g.strokeStyle = '#4a2220'; g.lineWidth = 11; g.stroke();
  g.beginPath(); g.ellipse(c + 4, 744, 152, 56, 0.02, 0, 7); g.fillStyle = '#4a1720'; g.fill(); g.fillStyle = '#e9cf62'; g.strokeStyle = '#4a2220'; g.lineWidth = 6; for (const [x, a, h] of [[-62, 60, 62], [14, 52, 52]]) { g.beginPath(); g.roundRect(c + x, 696, a, h, 12); g.fill(); g.stroke(); } blob(g, c + 26, 776, 78, 22, '#c96a6e', '', 0);
  blob(g, c, 470, 128, 108, '#f4d0ab', 'rgba(110,60,42,0.85)', 9); blob(g, c - 40, 508, 24, 17, '#7a4a38', '', 0); blob(g, c + 40, 508, 24, 17, '#7a4a38', '', 0); g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.ellipse(c - 38, 420, 34, 16, -0.5, 0, 7); g.fill(); });
const palmTex = () => ctex('p4palm', 512, 512, (g, w) => { g.clearRect(0, 0, w, w); blob(g, 256, 262, 178, 186, '#efc7a2', 'rgba(110,60,42,0.8)', 12); blob(g, 256, 262, 116, 122, '#f6d8b8', '', 0); g.strokeStyle = 'rgba(150,95,70,0.55)'; g.lineWidth = 8; for (const s of [0, 1, 2]) { g.beginPath(); g.moveTo(200 + s * 56, 96); g.lineTo(204 + s * 52, 168); g.stroke(); } });
const smearTex = () => ctex('p4smear', 512, 512, (g, w) => { g.clearRect(0, 0, w, w); for (let i = 0; i < 46; i++) { const x = 60 + hr(i) * 392, a = 0.05 + 0.13 * hr(i + 3); const q = g.createLinearGradient(0, 0, 0, w); q.addColorStop(0, 'rgba(225,238,246,0)'); q.addColorStop(0.2, `rgba(225,238,246,${a})`); q.addColorStop(1, `rgba(225,238,246,${a * 1.2})`); g.fillStyle = q; g.fillRect(x, 20 * hr(i + 6), 4 + 16 * hr(i + 9), w); } });
/** local frame of the pane (o.pos on the glass at face height, o.yaw = direction the viewer looks from) */
const Prints: React.FC<{ o: O }> = ({ o }) => {
  const f = useCurrentFrame(), k = S(o, 'k', f, 1), dy = S(o, 'dy', f, 0), sm = S(o, 'smear', f, 0), rl = S(o, 'roll', f, 0); if (k < 0.02) return null; const w = o.w ?? 0.4, hx = (o.hands ?? [[-0.3, 0.02], [0.3, 0.1]]) as number[][];
  const M = (t: THREE.Texture, s: number[], p: number[], r = 0, op = 1) => <mesh position={p as any} rotation={[0, 0, r * DEG]} renderOrder={6}><planeGeometry args={s as any} /><meshBasicMaterial map={t} color={new THREE.Color('#ffffff').multiplyScalar(o.lum ?? 0.86)} transparent opacity={op} depthWrite={false} toneMapped fog={false} /></mesh>;
  return <group position={(o.pos ?? [0, 0, 0]) as any} rotation={[0, (o.yaw ?? 0) * DEG, 0]}>{sm > 0.01 && dy < -0.01 && M(smearTex(), [w * 1.02, -dy + 0.1], [0, dy / 2 + 0.05, 0.001], 0, 0.9 * sm)}<group position={[0, dy, 0.003]} rotation={[0, 0, rl * DEG]} scale={0.7 + 0.3 * k}>{M(pressTex(), [w, w], [0, 0, 0])}</group>{hx.map(([x, y], i) => <React.Fragment key={i}>{M(palmTex(), [0.19, 0.19], [x, y + dy * 0.92, 0.002], i ? 14 : -14, k)}</React.Fragment>)}</group>;
};

// ------------------------------------------------------------------ the raincoat in the air
type Part = { nu: number; nv: number; fn: (u: number, v: number) => [number, number, number]; c: string; vc?: boolean; ol?: number };
// same colours and the same matte wet rubber as the worn raincoat (Halte.tsx: YEL, YEL2, seam, RUB; not exported there, so the recipe is repeated)
const YEL = '#FFC21A', SEAM = '#8f5c06', rubC = new Map<string, THREE.MeshToonMaterial>();
const RUB = (color: string, vc = false, gl = 0.055) => {
  const k = `${color}|${vc}|${gl}`; let m = rubC.get(k); if (m) return m; m = new THREE.MeshToonMaterial({ color, side: THREE.DoubleSide, vertexColors: vc, gradientMap: toonGradient() });
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, FORM); sh.fragmentShader = FORM_HEAD + sh.fragmentShader.replace('#include <opaque_fragment>', `${FORM_BODY}{ vec3 Nj = normalize(normal), Vj = normalize(vViewPosition); float rj = 1.0 - clamp(dot(Nj, Vj), 0.0, 1.0), hj = max(0.0, dot(Nj, normalize(Vj + normalize(vec3(-0.55, 0.75, 0.4))))); outgoingLight += (smoothstep(0.7, 0.86, rj) * 0.09 * vec3(0.8, 0.88, 1.0) + smoothstep(0.988, 0.996, hj) * ${gl.toFixed(3)} * clamp(outgoingLight.r * 1.6, 0.0, 1.0) * vec3(1.0, 0.96, 0.82)); outgoingLight.r = max(outgoingLight.r, outgoingLight.g * 1.38); }\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => `p4jas-${vc}-${gl}`; rubC.set(k, m); return m;
};
/** long folds of the body: they start under the shoulders and open to the hem */
const fold = (x: number, s: number) => { const v = c01(s / 1.12); return Math.pow(v, 0.7) * (0.62 * Math.sin(x * 21 / (0.72 + 0.4 * v) + 0.7) + 0.38 * Math.sin(x * 37 / (0.72 + 0.4 * v) + 2.1 + v)); };
const halfW = (v: number) => { const sh = 0.30 * Math.min(1, 0.40 + v * 8.5); return Math.max(sh, lerp(0.285, 0.43, Math.pow(c01((v - 0.08) / 0.92), 0.9))) * (v < 0.075 ? Math.min(1, sh / 0.29) : 1); };
const onB = (x: number, s: number, d: number): [number, number, number] => [x, s, 0.02 * fold(x, s) + d];
const line = (x0: number, s0: number, x1: number, s1: number, w = 0.0022): Part => ({ nu: 1, nv: 24, c: SEAM, ol: 0, fn: (u, v) => { const L = Math.hypot(x1 - x0, s1 - s0), nx = -(s1 - s0) / L, ny = (x1 - x0) / L; return onB(lerp(x0, x1, v) + nx * (u - 0.5) * 2 * w, lerp(s0, s1, v) + ny * (u - 0.5) * 2 * w, 0.0115); } });
const sleeve = (q: number, u: number, v: number, k = 1, d = 0): [number, number, number] => { const a = (38 - 14 * v) * DEG, L = 0.62 * v, w = lerp(0.118, 0.092, v) * k, cx = q * (0.225 + Math.sin(a) * L), cy = 0.095 + Math.cos(a) * L, t = (u - 0.5) * 2 * w; return [cx + q * Math.cos(a) * t, cy - Math.sin(a) * t, -0.012 * q + 0.012 * Math.sin(v * 24 + u * 4) * Math.sin(Math.PI * v) + d]; };
const PK = [0.17, 0.66, 0.085, 0.052]; // flap pocket: centre x, top, half width, height
const COAT: Part[] = [ // flat pattern: x across, s down from the collar, d = small depth offset
  { nu: 72, nv: 80, c: YEL, vc: true, fn: (u, v) => { const x = (u - 0.5) * 2 * halfW(v); return onB(x, v * 1.12, 0); } },
  { nu: 5, nv: 70, c: YEL, ol: 0, fn: (u, v) => onB(0.02 + (u - 0.5) * 0.075, 0.02 + v * 1.09, 0.007) },
  line(-0.0175, 0.03, -0.0175, 1.10), line(0.0575, 0.03, 0.0575, 1.10),
  { nu: 72, nv: 1, c: SEAM, ol: 0, fn: (u, v) => onB((u - 0.5) * 2 * 0.418, 1.08 + v * 0.0045, 0.009) },
  ...[1, -1].flatMap((q): Part[] => [{ nu: 14, nv: 8, c: YEL, ol: 0.004, fn: (u, v) => onB(q * PK[0] + (u - 0.5) * 2 * PK[2], PK[1] + v * PK[3], 0.012 + 0.008 * v) }, line(q * PK[0] - PK[2], PK[1] + PK[3], q * PK[0] - PK[2], PK[1] + 0.17), line(q * PK[0] + PK[2], PK[1] + PK[3], q * PK[0] + PK[2], PK[1] + 0.17), line(q * PK[0] - PK[2], PK[1] + 0.17, q * PK[0] + PK[2], PK[1] + 0.17)]),
  ...[1, -1].map((q): Part => ({ nu: 18, nv: 40, c: YEL, fn: (u, v) => sleeve(q, u, v) })),
  ...[1, -1].map((q): Part => ({ nu: 18, nv: 1, c: SEAM, ol: 0, fn: (u, v) => sleeve(q, u, 0.92 + v * 0.007, 1, 0.008) })),
  // soft hood: a rumpled bag from the collar, seam in the middle
  { nu: 44, nv: 30, c: YEL, vc: true, fn: (u, v) => { const x = (u - 0.5) * 2, w = 0.125 + 0.075 * Math.sin(Math.PI * Math.min(1, v * 0.62 + 0.12)), e = Math.sqrt(Math.max(0, 1 - Math.pow(v, 3.2))); return [x * w * Math.max(0.05, e), 0.07 - 0.36 * v + 0.045 * x * x * v, 0.05 * Math.sin(Math.PI * v) * (1 - x * x) + 0.010 * Math.sin(v * 19 - Math.abs(x) * 3.2) * Math.sin(Math.PI * v) + 0.004]; } },
  { nu: 1, nv: 24, c: SEAM, ol: 0, fn: (u, v) => [(u - 0.5) * 0.005, 0.06 - 0.34 * v, 0.05 * Math.sin(Math.PI * v) + 0.010 * Math.sin(v * 19) * Math.sin(Math.PI * v) + 0.0075] },
];
const BTN = Array.from({ length: 6 }, (_, i) => onB(0.02, 0.11 + i * 0.165, 0.016));
const shadeOf = (k: number, u: number, v: number) => (k === 0 ? 1 - 0.38 * c01(-fold((u - 0.5) * 2 * halfW(v), v * 1.12) * 1.3) : 1 - 0.3 * c01(-Math.sin(v * 19 - Math.abs(u - 0.5) * 6.4)) * Math.sin(Math.PI * v));
const newGeo = (nu: number, nv: number) => { const g = new THREE.BufferGeometry(), I: number[] = []; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; I.push(a, b, a + 1, b, b + 1, a + 1); } g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((nu + 1) * (nv + 1) * 3), 3)); g.setIndex(I); return g; };
const Coat: React.FC<{ o: O }> = ({ o }) => {
  const f = useCurrentFrame(), geos = useMemo(() => COAT.map((p, k) => { const g = newGeo(p.nu, p.nv); if (p.vc) { const C = new Float32Array((p.nu + 1) * (p.nv + 1) * 3); for (let j = 0; j <= p.nv; j++) for (let i = 0; i <= p.nu; i++) C.fill(shadeOf(k, i / p.nu, j / p.nv), (j * (p.nu + 1) + i) * 3, (j * (p.nu + 1) + i) * 3 + 3); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); } return g; }), []); const vis = S(o, 'visible', f, 1); if (vis < 0.5) return null;
  const pos = sample<number[]>(o.keys, 'pos', f, [0, 0, 0]), ang = S(o, 'ang', f, 0), yaw = S(o, 'yaw', f, 0), amp = S(o, 'amp', f, 1), bend = S(o, 'bend', f, 0), sc = S(o, 'scale', f, 1), t = S(o, 'tt', f, f / 30), roll = S(o, 'roll', f, 0);
  // chain in the picture plane: direction turns by `bend` along the cloth, a wave runs through it
  const CH = useMemo(() => new Float32Array(3 * 71), []), n = 70, ds = 1.5 / n; { let x = 0, y = 0; for (let i = 0; i <= n; i++) { const s = i * ds, th = (ang + bend * s) * DEG + amp * 0.34 * Math.sin(s * 5.2 - t * 9) * Math.min(1, s * 2); CH.set([x, y, th], i * 3); x += Math.sin(th) * ds; y -= Math.cos(th) * ds; } }
  const at = (x: number, s: number, d: number) => { const q = Math.max(0, Math.min(n - 1e-3, s / ds)), i = Math.floor(q), u = q - i, X = lerp(CH[i * 3], CH[i * 3 + 3], u), Y = lerp(CH[i * 3 + 1], CH[i * 3 + 4], u), th = lerp(CH[i * 3 + 2], CH[i * 3 + 5], u), z = amp * (0.085 * Math.sin(x * 9 + s * 4 - t * 7) * Math.min(1, 0.25 + s) + 0.05 * Math.sin(x * 17 - s * 7 + t * 5) * s) + d, up = s < 0 ? -s : 0; return [X + Math.cos(th) * x - Math.sin(th) * up, Y + Math.sin(th) * x + Math.cos(th) * up, z]; };
  return <group position={pos as any} rotation={[0, yaw * DEG, roll * DEG]} scale={sc}>{COAT.map((p, k) => { const g = geos[k], A = g.attributes.position as THREE.BufferAttribute; for (let j = 0; j <= p.nv; j++) for (let i = 0; i <= p.nu; i++) { const q = p.fn(i / p.nu, j / p.nv), w = at(q[0], q[1], q[2]); A.setXYZ(j * (p.nu + 1) + i, w[0], w[1], w[2]); } A.needsUpdate = true; g.computeVertexNormals(); return <React.Fragment key={k}><mesh geometry={g} material={RUB(p.c, !!p.vc, p.c === SEAM ? 0 : 0.055)} castShadow frustumCulled={false} />{p.ol !== 0 && <mesh geometry={g} material={outlineMat(p.ol ?? 0.008)} frustumCulled={false} />}</React.Fragment>; })}{BTN.map((b, i) => <mesh key={i} position={at(b[0], b[1], b[2]) as any} material={toon('#FFF6DC')}><sphereGeometry args={[0.013, 14, 10]} /></mesh>)}</group>;
};

// ------------------------------------------------------------------ lightning, ground wave
const Bolt: React.FC<{ o: O }> = ({ o }) => {
  const f = useCurrentFrame(), b = S(o, 'b', f, 0), L = useMemo(() => { const out: [number[], number[], number][] = [], go = (x: number, y: number, y1: number, r: number, seed: number, dep: number, dr: number) => { const n = Math.max(4, Math.round((y - y1) / 1.6)); let p = [x, y]; for (let i = 0; i < n; i++) { const q = [p[0] + (hr(seed + i * 3.1) - 0.5) * 2.1 + dr, p[1] - (y - y1) / n]; out.push([[p[0], p[1], 0], [q[0], q[1], 0], r * (1 - 0.5 * (i / n))]); if (dep < 2 && hr(seed + i * 5.7) > 0.66) go(q[0], q[1], Math.max(y1 + 1, q[1] - 7 * (0.5 + hr(seed + i))), r * 0.45, seed + 31 + i, dep + 1, (hr(seed + i * 2.2) - 0.5) * 2.4); p = q; } }; go(0, o.h ?? 30, 0, 0.13, o.seed ?? 3, 0, 0); return out; }, []);
  if (b < 0.02) return null; const c = new THREE.Color('#dcebff').multiplyScalar(4 * b);
  return <group position={(o.pos ?? [0, 0, 0]) as any} rotation={[0, (o.yaw ?? 0) * DEG, 0]}>{L.map(([p, q, r], i) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); return <mesh key={i} position={[(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0]} rotation={[0, 0, Math.atan2(q[1] - p[1], q[0] - p[0]) - Math.PI / 2]}><cylinderGeometry args={[r, r, d * 1.06, 8]} /><meshBasicMaterial color={c} toneMapped={false} fog={false} /></mesh>; })}<Halo pos={[0, 14, 0.5]} size={34} color="#a9c8ff" opacity={0.42 * b} fog={false} /></group>;
};
const RINGV = 'varying vec2 q; void main(){ q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const RINGF = 'varying vec2 q; uniform float R; uniform float o; void main(){ float d = length(q), a = atan(q.y, q.x); float n = 0.65 + 0.35 * sin(a * 23.0 + d * 3.0) * sin(a * 41.0 - d * 5.0); float e = exp(-pow((d - R) / 0.22, 2.0)) + 0.35 * exp(-pow((d - R + 0.5) / 0.5, 2.0)); gl_FragColor = vec4(vec3(0.70, 0.86, 1.0) * e * n * o, 1.0); }';
const Wave: React.FC<{ o: O }> = ({ o }) => {
  const f = useCurrentFrame(), t = f - (o.at0 ?? 0), m = useMemo(() => new THREE.ShaderMaterial({ uniforms: { R: { value: 0 }, o: { value: 0 } }, vertexShader: RINGV, fragmentShader: RINGF, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...ADDA }), []); if (t < 0 || t > 30) return null;
  const u = t / 26, R = (o.R ?? 15) * (1 - Math.pow(1 - c01(u), 2.0)), fade = Math.pow(1 - c01(t / 30), 1.4), p = (o.pos ?? [0, 0, 0]) as number[]; m.uniforms.R.value = R; m.uniforms.o.value = 1.5 * fade;
  const pts: number[][] = [], cs: THREE.Color[] = []; for (let i = 0; i < 420; i++) { const t0 = 16 * hr(i) * hr(i + 0.5), v = t - t0; if (v < 0 || v > 15) continue; const a = hr(i + 2) * 6.283, r0 = (o.R ?? 15) * (1 - Math.pow(1 - t0 / 26, 2.0)) + 0.3, w = v / 15, h = (0.5 + 1.1 * hr(i + 4)) * 4 * w * (1 - w); pts.push([p[0] + Math.cos(a) * (r0 + v * 0.09), 0.03 + h, p[2] + Math.sin(a) * (r0 + v * 0.09), 0.03 + 0.05 * hr(i + 6)]); cs.push(new THREE.Color('#cfe6ff').multiplyScalar(1.0 * (1 - w))); }
  return <group><mesh material={m} position={[p[0], 0.03, p[2]]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={8} frustumCulled={false}><planeGeometry args={[40, 40]} /></mesh><Glows pts={pts} cols={cs} /></group>;
};

// ------------------------------------------------------------------ mug
const Mug: React.FC<{ o: O }> = ({ o }) => {
  const f = useCurrentFrame(), pos = sample<number[]>(o.keys, 'pos', f, o.pos ?? [0, 0, 0]), st = S(o, 'stir', f, 0), a = f * 0.42 * (o.sp ?? 1), k = o.k ?? 1.25, yaw = o.yaw ?? 0, sp = S(o, 'spoon', f, 1), r = 0.02 * st;
  return <group position={pos as any} rotation={[0, yaw * DEG, 0]} scale={k}><Cy r0={0.044} r1={0.05} h={0.1} p={[0, 0.05, 0]} c="#e8ecef" r={0.25} seg={36} /><Cy r0={0.0505} h={0.012} p={[0, 0.078, 0]} c="#2a5ea8" r={0.3} seg={36} sh={false} /><Cy r0={0.043} h={0.004} p={[0, 0.1, 0]} c="#2a160c" r={0.15} seg={30} sh={false} /><mesh position={[0.055, 0.052, 0]} castShadow><torusGeometry args={[0.028, 0.0075, 10, 24]} /><meshStandardMaterial color="#e8ecef" roughness={0.25} /></mesh>
    {sp > 0.5 && <Rod a={[Math.cos(a) * r, 0.04, Math.sin(a) * r]} b={[Math.cos(a) * r * 1.6 - 0.035, 0.2, Math.sin(a) * r * 1.6 + 0.01]} r={0.0048} c="#cfd6de" m={0.7} />}
    {Array.from({ length: 5 }, (_, i) => { const u = (i / 5 + f * 0.012) % 1; return <Halo key={i} pos={[0.012 * Math.sin(f / 13 + i * 2), 0.11 + u * 0.2, 0]} size={0.05 + 0.07 * u} color="#dfe6ee" opacity={0.16 * Math.sin(Math.PI * u)} fog={false} />; })}</group>;
};

export const PART4_TYPES = ['p4post', 'p4polisi', 'p4flat', 'p4prints', 'p4coat', 'p4bolt', 'p4wave', 'p4mug'];
const MAP: Record<string, React.FC<{ o: O }>> = { p4post: Post, p4polisi: Polisi, p4flat: Flat, p4prints: Prints, p4coat: Coat, p4bolt: Bolt, p4wave: Wave, p4mug: Mug };
/** `vis` = [[f0, f1), ...] windows in which the object exists */
export const Part4Object: React.FC<{ o: any }> = ({ o }) => { const f = useCurrentFrame(), C = MAP[o.type]; if (o.vis && !(o.vis as number[][]).some(([a, b]) => f >= a && f < b)) return null; return C ? <C o={o} /> : null; };
