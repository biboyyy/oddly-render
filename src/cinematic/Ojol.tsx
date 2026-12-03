// sw19 "Ojek Terakhir Malam Itu" props (brand-free):
//   matic   - procedural small step-through automatic scooter. Local frame: nose +z, origin on the ground between the wheels.
//             keys: pos, rot (deg, yaw), head (0..1 headlight), tail (0..1 tail light), steer (deg). Wheels spin from the
//             distance actually travelled (summed per frame), so eased arrivals/departures roll correctly.
//             `scale` (default 0.9, sized to the toon cast): floorboard top 0.39, seat top ~0.69 -> driver rig seat ~0.79.
//   ojolapp - phone with a generic green ride-hailing UI drawn on a canvas. mode 'order' (map + route + driver card, keyed
//             `prog` 0..1 moves the bike icon, `arrived` frame swaps the card text) or 'driver' (mitra dashboard: `lines`
//             [{text, sub?, big?, t}] appear at local frames t). `cracked: true` draws a shattered-glass overlay.
//   resep   - folded prescription paper (canvas): clinic header, R/ lines, price, handwritten note + red stamp.
import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useCurrentFrame } from 'remotion';
import { DEG, Key, sample } from './tracks';

export const OJOL_TYPES = ['matic', 'ojolapp', 'resep'];

const mat = (color: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.05, ...o });

type V = [number, number, number];
const Part: React.FC<{ g: 'sphere' | 'box' | 'cyl' | 'torus' | 'capsule'; p: V; s: V; r?: V; m: THREE.Material; shadow?: boolean }> = ({ g, p, s, r, m, shadow = true }) => (
  <mesh position={p} rotation={r ? [r[0] * DEG, r[1] * DEG, r[2] * DEG] : undefined} scale={s} material={m} castShadow={shadow} receiveShadow>
    {g === 'sphere' && <sphereGeometry args={[1, 28, 18]} />}
    {g === 'box' && <boxGeometry args={[1, 1, 1]} />}
    {g === 'cyl' && <cylinderGeometry args={[1, 1, 1, 24]} />}
    {g === 'capsule' && <capsuleGeometry args={[0.5, 1, 6, 16]} />}
    {g === 'torus' && <torusGeometry args={[1, 0.22, 12, 32]} />}
  </mesh>
);

const Wheel: React.FC<{ z: number; R: number; spin: number; m: Record<string, THREE.Material>; front?: boolean }> = ({ z, R, spin, m, front }) => (
  <group position={[0, R, z]} rotation={[spin, 0, 0]}>
    {/* tyre: torus around the x axle */}
    <mesh rotation={[0, Math.PI / 2, 0]} scale={[R * 0.8, R * 0.8, R * 0.8 * 1.0]} material={m.tyre} castShadow receiveShadow>
      <torusGeometry args={[1, 0.25, 14, 40]} />
    </mesh>
    {/* rim disc + hub */}
    <mesh rotation={[0, 0, Math.PI / 2]} scale={[R * 0.62, 0.05, R * 0.62]} material={m.rim} castShadow><cylinderGeometry args={[1, 1, 1, 28]} /></mesh>
    <mesh rotation={[0, 0, Math.PI / 2]} scale={[R * 0.2, 0.075, R * 0.2]} material={m.steel}><cylinderGeometry args={[1, 1, 1, 16]} /></mesh>
    {/* 5 cast spokes (dark) so the spin reads */}
    {[0, 1, 2, 3, 4].map((k) => (
      <mesh key={k} rotation={[(k * 72) * DEG, 0, 0]} position={[0, 0, 0]} material={m.spoke}>
        <boxGeometry args={[0.058, R * 0.5, 0.03]} />
      </mesh>
    ))}
    {front && <mesh rotation={[0, 0, Math.PI / 2]} position={[-0.035, 0, 0]} scale={[R * 0.42, 0.006, R * 0.42]} material={m.steel}><cylinderGeometry args={[1, 1, 1, 24]} /></mesh>}
  </group>
);

const ScooterBody: React.FC<{ paint: string; accent: string; head: number; tail: number; steer: number; spinF: number; spinR: number; stand: boolean; worn: number }> = ({ paint, accent, head, tail, steer, spinF, spinR, stand, worn }) => {
  const m = useMemo(() => ({
    paint: mat(paint, { roughness: 0.38 - 0.1 * 0, metalness: 0.15 }),
    paintDk: mat(new THREE.Color(paint).multiplyScalar(0.62).getStyle(), { roughness: 0.5 }),
    accent: mat(accent, { roughness: 0.4 }),
    black: mat('#17181c', { roughness: 0.7 }),
    seat: mat('#1c1b1f', { roughness: 0.62 }),
    tyre: mat('#141416', { roughness: 0.92 }),
    rim: mat('#9aa0aa', { roughness: 0.32, metalness: 0.85 }),
    spoke: mat('#2a2c31', { roughness: 0.5, metalness: 0.4 }),
    steel: mat('#b9bec7', { roughness: 0.3, metalness: 0.9 }),
    mat: mat('#2b2c30', { roughness: 0.95 }),
    case: mat('#5d6068', { roughness: 0.55, metalness: 0.5 }),
    plate: mat('#101114', { roughness: 0.6 }),
    plateW: mat('#d9dde3', { roughness: 0.5 }),
    headL: new THREE.MeshStandardMaterial({ color: '#fff6dd', emissive: '#fff1cc', emissiveIntensity: 0, roughness: 0.2 }),
    tailL: new THREE.MeshStandardMaterial({ color: '#7a0d0d', emissive: '#ff2a1a', emissiveIntensity: 0, roughness: 0.3 }),
    amber: new THREE.MeshStandardMaterial({ color: '#d9822b', emissive: '#ff9a2e', emissiveIntensity: 0.15, roughness: 0.3 }),
    scuff: mat('#a7a39b', { roughness: 0.9 }),
  }), [paint, accent]);
  (m.headL as THREE.MeshStandardMaterial).emissiveIntensity = 0.15 + 2.2 * head;
  (m.tailL as THREE.MeshStandardMaterial).emissiveIntensity = 0.2 + 2.4 * tail;
  const R = 0.25, zF = 0.62, zR = -0.6;
  return (
    <group>
      <Wheel z={zR} R={R} spin={spinR} m={m} />
      {/* front assembly steers around the head-tube axis */}
      <group position={[0, 0, zF - 0.12]} rotation={[0, steer * DEG, 0]}>
        <group position={[0, 0, 0.12]}>
          <Wheel z={0} R={R} spin={spinF} m={m} front />
          {/* fork legs + front fender */}
          {[-1, 1].map((sx) => <Part key={sx} g="cyl" p={[sx * 0.075, 0.42, -0.04]} s={[0.022, 0.42, 0.022]} r={[-14, 0, 0]} m={m.steel} />)}
          <Part g="sphere" p={[0, 0.5, 0.0]} s={[0.12, 0.05, 0.27]} m={m.paint} />
        </group>
        {/* steering column up to the handlebar head */}
        <Part g="cyl" p={[0, 0.78, -0.02]} s={[0.03, 0.5, 0.03]} r={[-18, 0, 0]} m={m.black} />
        {/* handlebar head cover with the headlight (step-through matic style) */}
        <group position={[0, 1.0, -0.12]}>
          <Part g="sphere" p={[0, 0, 0]} s={[0.17, 0.075, 0.13]} m={m.paint} />
          <Part g="sphere" p={[0, 0.005, 0.105]} s={[0.115, 0.05, 0.04]} m={m.headL} shadow={false} />
          <Part g="sphere" p={[0, 0.06, -0.03]} s={[0.075, 0.025, 0.06]} m={m.black} />
          <Part g="cyl" p={[0, -0.005, -0.02]} s={[0.014, 0.68, 0.014]} r={[0, 0, 90]} m={m.black} />
          {[-1, 1].map((sx) => <React.Fragment key={sx}>
            <Part g="cyl" p={[sx * 0.3, -0.005, -0.02]} s={[0.024, 0.12, 0.024]} r={[0, 0, 90]} m={m.black} />
            <Part g="sphere" p={[sx * 0.17, 0.0, 0.1]} s={[0.035, 0.022, 0.02]} m={m.amber} shadow={false} />
            <Part g="cyl" p={[sx * 0.2, 0.1, -0.03]} s={[0.008, 0.2, 0.008]} r={[0, 0, sx * -12]} m={m.black} />
            <Part g="sphere" p={[sx * 0.225, 0.21, -0.03]} s={[0.055, 0.035, 0.012]} m={m.black} />
          </React.Fragment>)}
        </group>
      </group>
      {/* leg shield / front body */}
      <Part g="sphere" p={[0, 0.66, 0.43]} s={[0.19, 0.33, 0.09]} r={[-16, 0, 0]} m={m.paint} />
      <Part g="sphere" p={[0, 0.66, 0.37]} s={[0.17, 0.3, 0.06]} r={[-16, 0, 0]} m={m.paintDk} />
      <Part g="sphere" p={[0, 0.4, 0.52]} s={[0.15, 0.16, 0.16]} m={m.paint} />
      {/* floorboard + rubber mat */}
      <Part g="box" p={[0, 0.355, 0.12]} s={[0.34, 0.15, 0.5]} m={m.paintDk} />
      <Part g="box" p={[0, 0.432, 0.12]} s={[0.3, 0.012, 0.44]} m={m.mat} />
      {/* rear body (cowl), side accent stripe, seat, grab rail */}
      <Part g="sphere" p={[0, 0.54, -0.36]} s={[0.19, 0.2, 0.52]} m={m.paint} />
      <Part g="sphere" p={[0, 0.43, -0.2]} s={[0.17, 0.15, 0.42]} m={m.paint} />
      {[-1, 1].map((sx) => <Part key={sx} g="box" p={[sx * 0.175, 0.56, -0.38]} s={[0.012, 0.03, 0.62]} r={[-6, 0, 0]} m={m.accent} shadow={false} />)}
      <Part g="sphere" p={[0, 0.72, -0.3]} s={[0.155, 0.05, 0.44]} m={m.seat} />
      <Part g="box" p={[0, 0.735, -0.79]} s={[0.24, 0.025, 0.06]} m={m.black} />
      {[-1, 1].map((sx) => <Part key={sx} g="box" p={[sx * 0.12, 0.72, -0.7]} s={[0.025, 0.03, 0.2]} m={m.black} />)}
      {/* engine / CVT case (left) + muffler (right) + rear fender */}
      <Part g="capsule" p={[-0.11, 0.3, -0.45]} s={[0.13, 0.32, 0.18]} r={[90, 0, 0]} m={m.case} />
      <Part g="capsule" p={[0.15, 0.3, -0.58]} s={[0.085, 0.36, 0.085]} r={[96, 0, 0]} m={m.black} />
      <Part g="box" p={[0.15, 0.33, -0.6]} s={[0.02, 0.06, 0.22]} m={m.steel} />
      <Part g="box" p={[0, 0.5, -0.86]} s={[0.12, 0.12, 0.1]} m={m.black} />
      {/* tail light + plate */}
      <Part g="sphere" p={[0, 0.62, -0.87]} s={[0.1, 0.035, 0.03]} m={m.tailL} shadow={false} />
      <Part g="box" p={[0, 0.43, -0.915]} s={[0.21, 0.1, 0.008]} m={m.plate} />
      <Part g="box" p={[0, 0.43, -0.92]} s={[0.17, 0.012, 0.004]} m={m.plateW} shadow={false} />
      {/* center stand (parked) */}
      {stand && <Part g="box" p={[0, 0.1, -0.28]} s={[0.22, 0.2, 0.03]} m={m.black} />}
      {/* worn: scratches/scuffs on the side panels */}
      {worn > 0 && [-1, 1].map((sx) => [0, 1, 2].map((k) => (
        <Part key={`${sx}${k}`} g="box" p={[sx * 0.188, 0.48 + k * 0.05, -0.25 - k * 0.13]} s={[0.004, 0.006, 0.06 + k * 0.02]} r={[k * 9 - 8, 0, 0]} m={m.scuff} shadow={false} />
      )))}
    </group>
  );
};

export const Matic: React.FC<{ o: any }> = ({ o }) => {
  const frame = useCurrentFrame();
  const pos = sample<number[]>(o.keys, 'pos', frame, [0, 0, 0]);
  const rot = sample<number[]>(o.keys, 'rot', frame, [0, 0, 0]);
  const head = sample<number>(o.keys, 'head', frame, o.head ?? 1);
  const tail = sample<number>(o.keys, 'tail', frame, o.tail ?? 1);
  const steer = sample<number>(o.keys, 'steer', frame, 0);
  // travelled distance along the nose direction -> wheel angle
  let d = 0;
  for (let f = 1; f <= frame; f++) {
    const a = sample<number[]>(o.keys, 'pos', f - 1, [0, 0, 0]), b = sample<number[]>(o.keys, 'pos', f, [0, 0, 0]);
    const y = sample<number[]>(o.keys, 'rot', f, [0, 0, 0])[1] * DEG;
    d += (b[0] - a[0]) * Math.sin(y) + (b[2] - a[2]) * Math.cos(y);
  }
  const S = o.scale ?? 0.9;
  const spin = d / (0.25 * S) + (o.spin0 ?? 0);
  const yaw = rot[1] * DEG;
  return (
    <group position={pos as any} rotation={[rot[0] * DEG, yaw, rot[2] * DEG]} scale={S}>
      <ScooterBody paint={o.paint ?? '#22272f'} accent={o.accent ?? '#9aa3ad'} head={head} tail={tail} steer={steer} spinF={spin} spinR={spin} stand={!!o.stand} worn={o.worn ?? 1} />
      {(o.beam ?? 0) > 0 && head > 0.05 && <BeamLight intensity={o.beam * head} />}
      {(o.tailLight ?? 0) > 0 && tail > 0.05 && <pointLight position={[0, 0.62, -1.0]} color="#ff3020" intensity={o.tailLight * tail} distance={2.5} decay={2} />}
    </group>
  );
};

const BeamLight: React.FC<{ intensity: number }> = ({ intensity }) => {
  const target = useMemo(() => { const t = new THREE.Object3D(); t.position.set(0, 0, 6); return t; }, []);
  return <><primitive object={target} /><spotLight position={[0, 1.0, 0.62]} target={target} color="#ffe9c4" intensity={intensity} distance={14} angle={0.42} penumbra={0.6} decay={1.6} castShadow={false} /></>;
};

// ------------------------------------------------------------------ phone with a generic ride-hailing UI
const W = 540, H = 1140;
const GREEN = '#1E9E5A', GREEN_DK = '#157545';
const rr = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
const rnd = (s: number) => () => ((s = (s * 16807) % 2147483647) / 2147483647);

function drawStatus(g: CanvasRenderingContext2D, time: string, dark = false) {
  g.fillStyle = dark ? '#0f1512' : '#ffffff'; g.fillRect(0, 0, W, 44);
  g.fillStyle = dark ? '#e8efe9' : '#1a1f1c'; g.font = '700 24px Montserrat, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left';
  g.fillText(time, 28, 23); g.textAlign = 'right'; g.fillText('4G  ▮▮▮  23%', W - 24, 23);
}

function drawOrder(g: CanvasRenderingContext2D, o: any, prog: number, arrived: boolean) {
  // map
  g.fillStyle = '#E9EDE6'; g.fillRect(0, 44, W, H);
  const r = rnd(11);
  g.fillStyle = '#D5E8C9'; for (let i = 0; i < 9; i++) { rr(g, r() * W, 60 + r() * 700, 60 + r() * 120, 40 + r() * 110, 12); g.fill(); }
  g.strokeStyle = '#FFFFFF'; g.lineCap = 'round';
  for (let i = 0; i < 7; i++) { g.lineWidth = 14 + (i % 3) * 6; g.beginPath(); g.moveTo(-20, 90 + i * 115); g.lineTo(W + 20, 60 + i * 120 + (i % 2) * 40); g.stroke(); }
  for (let i = 0; i < 5; i++) { g.lineWidth = 12 + (i % 2) * 8; g.beginPath(); g.moveTo(40 + i * 120, 44); g.lineTo(80 + i * 110, 860); g.stroke(); }
  // route polyline (driver -> pickup)
  const pts: [number, number][] = [[95, 170], [190, 230], [215, 410], [330, 470], [355, 640], [300, 700]];
  g.strokeStyle = GREEN; g.lineWidth = 10; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
  // pickup pin
  const [px, py] = pts[pts.length - 1];
  g.fillStyle = '#E2453C'; g.beginPath(); g.arc(px, py - 34, 22, 0, Math.PI * 2); g.fill(); g.beginPath(); g.moveTo(px - 14, py - 24); g.lineTo(px, py); g.lineTo(px + 14, py - 24); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(px, py - 34, 8, 0, Math.PI * 2); g.fill();
  // driver bike icon along the route
  const seg = pts.length - 1, u = Math.min(0.999, Math.max(0, prog)) * seg, k = Math.floor(u), f = u - k;
  const bx = pts[k][0] + (pts[k + 1][0] - pts[k][0]) * f, by = pts[k][1] + (pts[k + 1][1] - pts[k][1]) * f;
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(bx, by, 26, 0, Math.PI * 2); g.fill();
  g.fillStyle = GREEN; g.beginPath(); g.arc(bx, by, 21, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff'; g.font = '900 22px Montserrat, sans-serif'; g.textAlign = 'center'; g.fillText('▸', bx + 1, by + 1);
  // app bar
  g.fillStyle = GREEN; g.fillRect(0, 44, W, 92);
  g.fillStyle = '#fff'; g.font = '900 50px Montserrat, sans-serif'; g.textAlign = 'left'; g.fillText(o.app ?? 'OJEK', 30, 92);
  g.font = '600 22px Montserrat, sans-serif'; g.textAlign = 'right'; g.fillText(o.place ?? 'Bandara · Pintu Kedatangan', W - 26, 92);
  // bottom sheet
  const sy = 740; g.fillStyle = '#ffffff'; rr(g, 0, sy, W, H - sy + 40, 34); g.fill();
  g.fillStyle = '#D0D4D2'; rr(g, W / 2 - 40, sy + 14, 80, 8, 4); g.fill();
  g.textAlign = 'left'; g.fillStyle = '#121614'; g.font = '800 42px Montserrat, sans-serif';
  g.fillText(arrived ? 'Driver sudah tiba' : 'Driver menuju lokasimu', 30, sy + 70);
  g.fillStyle = arrived ? GREEN_DK : '#2f8a55'; g.font = '800 36px Montserrat, sans-serif';
  g.fillText(arrived ? 'Temui driver di titik jemput' : `Tiba dalam ${o.eta ?? 5} menit`, 30, sy + 116);
  // driver row (no name/photo: helmet avatar)
  g.fillStyle = '#E8F5EE'; g.beginPath(); g.arc(70, sy + 205, 42, 0, Math.PI * 2); g.fill();
  g.fillStyle = GREEN; g.beginPath(); g.arc(70, sy + 200, 24, Math.PI, 0); g.fill(); g.fillRect(46, sy + 198, 48, 8);
  g.fillStyle = '#121614'; g.font = '800 28px Montserrat, sans-serif'; g.fillText(o.driver ?? 'Mitra Driver', 130, sy + 190);
  g.fillStyle = '#5d6662'; g.font = '600 22px Montserrat, sans-serif'; g.fillText(o.vehicle ?? 'Motor matic hitam · ★ 4.9', 130, sy + 226);
  g.fillStyle = '#121614'; g.font = '800 26px Montserrat, sans-serif'; g.textAlign = 'right'; g.fillText(o.plate ?? 'KT 4172 PR', W - 30, sy + 190);
  g.fillStyle = GREEN; rr(g, 30, sy + 272, W - 60, 74, 37); g.fill();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '800 28px Montserrat, sans-serif'; g.fillText(o.fare ?? 'Tunai · Rp18.000', W / 2, sy + 310);
}

function drawDriver(g: CanvasRenderingContext2D, o: any, frame: number) {
  g.fillStyle = '#F3F5F4'; g.fillRect(0, 44, W, H);
  g.fillStyle = GREEN; g.fillRect(0, 44, W, 170);
  g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = '900 48px Montserrat, sans-serif'; g.fillText(o.app ?? 'OJEK', 30, 104);
  g.font = '600 26px Montserrat, sans-serif'; g.fillText('Aplikasi Mitra', 30, 160);
  // online toggle
  g.fillStyle = '#ffffff'; rr(g, W - 200, 84, 172, 60, 30); g.fill();
  g.fillStyle = GREEN; g.beginPath(); g.arc(W - 60, 114, 22, 0, Math.PI * 2); g.fill();
  g.fillStyle = GREEN_DK; g.font = '800 24px Montserrat, sans-serif'; g.fillText('ONLINE', W - 186, 115);
  let y = 250;
  for (const l of o.lines ?? []) {
    const h = l.big ? 300 : 140;
    const a = Math.min(1, Math.max(0, (frame - (l.t ?? 0)) / 6));
    if (frame >= (l.t ?? 0)) {
      g.globalAlpha = a;
      g.fillStyle = '#ffffff'; rr(g, 20, y, W - 40, h, 24); g.fill();
      g.fillStyle = '#4d5652'; g.font = '700 38px Montserrat, sans-serif'; g.textAlign = 'left';
      g.fillText(l.text, 46, y + 58);
      if (l.big && frame >= (l.tBig ?? l.t ?? 0)) { g.globalAlpha = Math.min(1, Math.max(0, (frame - (l.tBig ?? l.t ?? 0)) / 5)); g.fillStyle = '#121614'; g.font = '900 100px Montserrat, sans-serif'; g.fillText(l.big, 40, y + 178); g.globalAlpha = a; }
      if (l.sub) { g.fillStyle = '#8a928f'; g.font = '600 28px Montserrat, sans-serif'; g.fillText(l.sub, 46, y + 262); }
      g.globalAlpha = 1;
    }
    y += h + 28;
  }
}

function drawCracks(g: CanvasRenderingContext2D) {
  const r = rnd(5); const ox = W * 0.12, oy = H * 0.955;
  const paths: [number, number][][] = [];
  for (let i = 0; i < 13; i++) {
    let x = ox, y = oy; const a0 = Math.PI * (1.35 + r() * 0.75); const pts: [number, number][] = [[x, y]];
    for (let s = 0; s < 7; s++) { const a = a0 + (r() - 0.5) * 0.7; const L = 18 + r() * 46; x += Math.cos(a) * L; y += Math.sin(a) * L; pts.push([x, y]); }
    paths.push(pts);
  }
  // dark hairline + bright edge so the cracks read on white AND green parts of the UI
  for (const [col, lw, dx] of [['rgba(30,35,40,0.55)', 3.2, 1.2], ['rgba(255,255,255,0.9)', 1.6, 0]] as [string, number, number][]) {
    g.strokeStyle = col; g.lineWidth = lw;
    for (const pts of paths) { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x + dx, y + dx) : g.moveTo(x + dx, y + dx))); g.stroke(); }
  }
  g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 1.4;
  for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(ox, oy, 28 + i * 34, Math.PI * 0.9, Math.PI * 1.75); g.stroke(); }
  g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.arc(ox, oy, 22, 0, Math.PI * 2); g.fill();
}

const useAppTexture = (o: any, frame: number) => {
  const prog = sample<number>(o.keys, 'prog', frame, 0);
  const arrived = o.arrived != null && frame >= o.arrived;
  const visKey = o.mode === 'driver' ? (o.lines ?? []).map((l: any) => Math.min(6, Math.max(-1, frame - (l.t ?? 0))) + ':' + Math.min(6, Math.max(-1, frame - (l.tBig ?? l.t ?? 0)))).join(',') : `${Math.round(prog * 200)}|${arrived}`;
  const canvas = useMemo(() => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }, []);
  const tex = useMemo(() => { const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }, [canvas]);
  useMemo(() => {
    const g = canvas.getContext('2d')!;
    if (o.mode === 'driver') drawDriver(g, o, frame); else drawOrder(g, o, prog, arrived);
    drawStatus(g, o.time ?? '23.14');
    if (o.cracked) drawCracks(g);
    tex.needsUpdate = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visKey, o.mode, o.cracked]);
  return tex;
};

export const OjolApp: React.FC<{ o: any }> = ({ o }) => {
  const frame = useCurrentFrame();
  const tex = useAppTexture(o, frame);
  const w = o.size ?? 0.075, h = w * (H / W);
  const pos = sample<number[]>(o.keys, 'pos', frame, [0, 0, 0]);
  const rot = sample<number[]>(o.keys, 'rot', frame, [0, 0, 0]);
  const vis = sample<number>(o.keys, 'visible', frame, 1);
  if (vis < 0.5) return null;
  return (
    <group position={pos as any} rotation={[rot[0] * DEG, rot[1] * DEG, rot[2] * DEG]}>
      <mesh castShadow><boxGeometry args={[w * 1.08, h * 1.05, w * 0.1]} /><meshStandardMaterial color="#121317" roughness={0.35} metalness={0.4} /></mesh>
      <mesh position={[0, 0, w * 0.051]}><planeGeometry args={[w, h]} /><meshStandardMaterial map={tex} emissiveMap={tex} emissive="#ffffff" emissiveIntensity={o.glow ?? 0.9} roughness={0.25} toneMapped={false} /></mesh>
      {(o.light ?? 0) > 0 && <pointLight position={[0, 0, w * 3]} color="#dff5e8" intensity={o.light} distance={w * 14} decay={2} />}
    </group>
  );
};

// ------------------------------------------------------------------ prescription paper
const useResepTexture = (o: any) => useMemo(() => {
  const c = document.createElement('canvas'); c.width = 768; c.height = 1024; const g = c.getContext('2d')!;
  g.fillStyle = '#F7F3E8'; g.fillRect(0, 0, 768, 1024);
  g.fillStyle = 'rgba(120,100,70,0.08)'; g.fillRect(0, 505, 768, 14); g.fillRect(380, 0, 10, 1024);   // fold creases
  g.fillStyle = '#1F5E8C'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '800 40px Montserrat, sans-serif'; g.fillText(o.clinic ?? 'KLINIK PRATAMA SEHAT', 384, 70);
  g.font = '600 22px Montserrat, sans-serif'; g.fillText(o.addr ?? 'Jl. Merdeka No. 12 · Telp. (0542) 731 220', 384, 112);
  g.fillRect(40, 140, 688, 4);
  g.font = '900 64px Montserrat, sans-serif'; g.fillStyle = '#1F5E8C'; g.fillText('RESEP', 384, 200);
  g.textAlign = 'left'; g.fillStyle = '#26303a'; g.font = '600 26px Montserrat, sans-serif';
  g.fillText(o.pro ?? 'Pro : Bapak  (58 th)', 60, 262); g.fillText(o.date ?? 'Tgl : 28-11-2026', 470, 262);
  g.fillStyle = '#1d2a6b'; g.font = `700 54px Caveat, cursive`;
  g.fillText('R/', 60, 340);
  const lines: string[] = o.lines ?? ['Amlodipin 10 mg  No. XXX', '  S 1 dd 1', 'Salbutamol 4 mg  No. XX', '  S 3 dd 1', 'Ambroxol syr  No. I', '  S 3 dd cth I'];
  g.font = `600 44px Caveat, cursive`;
  lines.forEach((l, i) => g.fillText(l, 130, 340 + i * 56));
  g.strokeStyle = '#1d2a6b'; g.lineWidth = 3; g.beginPath(); g.moveTo(470, 720); g.bezierCurveTo(520, 680, 560, 760, 620, 700); g.bezierCurveTo(650, 680, 680, 720, 700, 705); g.stroke();
  g.fillStyle = '#26303a'; g.font = '600 22px Montserrat, sans-serif'; g.fillText('dr. Ratna', 520, 750);
  g.fillStyle = '#26303a'; g.font = '700 30px Montserrat, sans-serif'; g.fillText(o.price ?? 'Total di apotek: Rp186.000', 60, 820);
  // handwritten pencil note (Bapak)
  g.fillStyle = '#4a4a4a'; g.font = `700 50px Caveat, cursive`; g.fillText(o.note ?? 'nunggu narik dulu', 80, 905);
  // red stamp
  g.save(); g.translate(500, 930); g.rotate(-0.16);
  g.strokeStyle = 'rgba(200,30,40,0.85)'; g.lineWidth = 8; rr(g, -190, -52, 380, 104, 12); g.stroke();
  g.fillStyle = 'rgba(200,30,40,0.85)'; g.font = '900 46px Montserrat, sans-serif'; g.textAlign = 'center'; g.fillText(o.stamp ?? 'BELUM DITEBUS', 0, 4);
  g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [o.id]);

export const Resep: React.FC<{ o: any }> = ({ o }) => {
  const frame = useCurrentFrame();
  const tex = useResepTexture(o);
  const w = o.size ?? 0.15, h = w * (1024 / 768);
  const pos = sample<number[]>(o.keys, 'pos', frame, [0, 0, 0]);
  const rot = sample<number[]>(o.keys, 'rot', frame, [0, 0, 0]);
  const fold = sample<number>(o.keys, 'fold', frame, o.fold ?? 0); // 0 = flat, 1 = folded in half (top half hinged back)
  const vis = sample<number>(o.keys, 'visible', frame, 1);
  const top = useMemo(() => { const t = tex.clone(); t.offset.set(0, 0.5); t.repeat.set(1, 0.5); t.needsUpdate = true; return t; }, [tex]);
  const bot = useMemo(() => { const t = tex.clone(); t.offset.set(0, 0); t.repeat.set(1, 0.5); t.needsUpdate = true; return t; }, [tex]);
  if (vis < 0.5) return null;
  return (
    <group position={pos as any} rotation={[rot[0] * DEG, rot[1] * DEG, rot[2] * DEG]}>
      <mesh position={[0, -h / 4, 0]} receiveShadow castShadow><planeGeometry args={[w, h / 2]} /><meshStandardMaterial map={bot} roughness={0.85} side={THREE.DoubleSide} emissiveMap={bot} emissive="#ffffff" emissiveIntensity={o.glow ?? 0.12} /></mesh>
      <group rotation={[-fold * 170 * DEG, 0, 0]}>
        <mesh position={[0, h / 4, 0.0005]} receiveShadow castShadow><planeGeometry args={[w, h / 2]} /><meshStandardMaterial map={top} roughness={0.85} side={THREE.DoubleSide} emissiveMap={top} emissive="#ffffff" emissiveIntensity={o.glow ?? 0.12} /></mesh>
      </group>
    </group>
  );
};

export const OjolObject: React.FC<{ o: any }> = ({ o }) => {
  switch (o.type) {
    case 'matic': return <Matic o={o} />;
    case 'ojolapp': return <OjolApp o={o} />;
    case 'resep': return <Resep o={o} />;
    default: return null;
  }
};
