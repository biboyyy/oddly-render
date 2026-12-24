// nt02 (Santa Wajib Lapor): costume layers for the toon rig, switched on by `look.nt2` only. Authoring space = rig (Z-up, front = -y).
import React from 'react';
import * as THREE from 'three';
import { useCurrentFrame } from 'remotion';
import { Prim } from './prims';
import { toonGradient } from './toon';
import type { V3 } from './math';

export type Nt2 = {
  santa?: boolean; hat?: boolean; vest?: string; vestText?: string; towel?: boolean; whistle?: 'chest' | 'mouth'; peci?: string; shades?: boolean;
  curlers?: boolean; drape?: string; drapeLight?: string; wink?: boolean; singlet?: boolean; sleeves?: string;
};
const RX = 0.21, RY = 0.2, RZ = 0.227;
const faceY = (x: number, z: number) => -RY * Math.sqrt(Math.max(0, 1 - (x / RX) ** 2 - ((z - 0.21) / RZ) ** 2));
const W = '#F7F3EA', RED = '#D21F2B';
const cache = new Map<string, THREE.Material>();
const textMat = (t: string, fg: string) => {
  const k = `${t}|${fg}`; const hit = cache.get(k); if (hit) return hit;
  const c = document.createElement('canvas'); c.width = 512; c.height = 160; const g = c.getContext('2d')!;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 120px Montserrat, sans-serif'; const w = g.measureText(t).width; if (w > 490) g.font = `900 ${Math.floor((120 * 490) / w)}px Montserrat, sans-serif`;
  g.fillStyle = fg; g.fillText(t, 256, 86); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
  const m = new THREE.MeshToonMaterial({ map: tx, gradientMap: toonGradient(), transparent: true, alphaTest: 0.3 }); cache.set(k, m); return m;
};
const DECAL = (() => { const g = new THREE.PlaneGeometry(2, 2); g.rotateX(Math.PI / 2); return g; })();

/** THE WHISTLE (same model on the chest, in the mouth, in the gift box). Profile faces -y, mouthpiece toward -x, about 0.15 long */
export const Whistle: React.FC<{ s?: number; ring?: boolean; shine?: number }> = ({ s = 1, ring = true }) => (
  <group scale={s}>
    <Prim kind="cyl" color="#E9EEF3" rot={[Math.PI / 2, 0, 0]} scale={[0.046, 0.046, 0.046]} args={{ seg: 28 }} outline={0.005} />
    <Prim kind="cyl" color="#B4BECA" rot={[Math.PI / 2, 0, 0]} scale={[0.031, 0.031, 0.05]} args={{ seg: 28 }} outline={false} />
    <Prim kind="cyl" color="#D8322E" rot={[Math.PI / 2, 0, 0]} scale={[0.02, 0.02, 0.053]} args={{ seg: 24 }} outline={false} />
    <Prim kind="box" color="#E9EEF3" pos={[-0.062, 0, 0.024]} scale={[0.05, 0.02, 0.0205]} args={{ round: 0.1 }} outline={0.005} />
    <Prim kind="box" color="#1B2230" pos={[-0.034, 0, 0.0455]} scale={[0.011, 0.0175, 0.003]} outline={false} />
    {ring && <Prim kind="torus" color="#C9A23A" pos={[0.046, 0, 0.03]} rot={[Math.PI / 2, 0, 0]} scale={[0.017, 0.017, 0.02]} args={{ tube: 0.25, seg: 18 }} outline={0.002} />}
  </group>
);

export const Nt2Body: React.FC<{ n: Nt2; top: string }> = ({ n, top }) => {
  const cord: V3[] = [];
  if (n.whistle) {
    for (let i = 0; i <= 30; i++) { const u = i / 30, a = -1.45 + 2.9 * u; cord.push([0.088 * Math.sin(a), -0.13 - 0.012 * Math.cos(a), 0.53 - (n.whistle === 'chest' ? 0.16 : 0.1) * Math.cos(a)]); }
  }
  return (
    <>
      {n.santa && (
        <>
          <Prim kind="box" color={RED} pos={[0, 0.004, 0.42]} scale={[0.258, 0.146, 0.105]} args={{ round: 0.12 }} outline={0.008} />
          <Prim kind="sphere" color={RED} pos={[0, -0.03, 0.16]} scale={[0.292, 0.218, 0.265]} args={{ seg: 40 }} outline={0.008} />
          <Prim kind="sphere" color={W} pos={[0, -0.036, 0.165]} scale={[0.042, 0.224, 0.27]} args={{ seg: 32 }} outline={false} />
          <Prim kind="box" color={W} pos={[0, -0.142, 0.42]} scale={[0.036, 0.01, 0.1]} outline={0.003} />
          <Prim kind="cyl" color="#17171B" pos={[0, -0.03, 0.075]} scale={[0.29, 0.216, 0.07]} args={{ seg: 40 }} outline={0.005} />
          <Prim kind="box" color="#F0BE3A" pos={[0, -0.25, 0.075]} scale={[0.05, 0.01, 0.043]} args={{ round: 0.15 }} outline={0.005} />
          <Prim kind="box" color="#17171B" pos={[0, -0.26, 0.075]} scale={[0.029, 0.004, 0.024]} outline={false} />
          <Prim kind="cyl" color={RED} pos={[0, -0.02, -0.045]} scale={[0.29, 0.212, 0.18]} args={{ seg: 36, r2: 0.93 }} outline={0.007} />
          <Prim kind="cyl" color={W} pos={[0, -0.02, -0.135]} scale={[0.3, 0.222, 0.06]} args={{ seg: 36 }} outline={0.006} />
          <Prim kind="torus" color={W} pos={[0, 0, 0.53]} scale={[0.15, 0.13, 0.17]} args={{ tube: 0.32, seg: 32 }} outline={0.006} />
        </>
      )}
      {n.vest && (
        <>
          <Prim kind="box" color={n.vest} pos={[0, 0.014, 0.24]} scale={[0.222, 0.127, 0.29]} args={{ round: 0.1 }} outline={0.008} />
          {[-1, 1].map((q) => (
            <group key={q}>
              <Prim kind="box" color={n.vest} pos={[q * 0.148, -0.121, 0.235]} scale={[0.077, 0.018, 0.285]} args={{ round: 0.2 }} outline={0.006} />
              <Prim kind="box" color={n.vest} pos={[q * 0.155, 0.0, 0.512]} scale={[0.075, 0.132, 0.02]} args={{ round: 0.3 }} outline={0.006} />
              {[0.33, 0.12].map((z) => <Prim key={z} kind="box" color="#EEF6D0" pos={[q * 0.148, -0.123, z]} scale={[0.079, 0.0185, 0.021]} outline={false} />)}
            </group>
          ))}
          <Prim kind="box" color={top} pos={[0, -0.112, 0.25]} scale={[0.072, 0.018, 0.27]} args={{ round: 0.1 }} outline={0.003} />
          {[0.33, 0.12].map((z) => <Prim key={z} kind="box" color="#EEF6D0" pos={[0, 0.014, z]} scale={[0.2245, 0.129, 0.021]} args={{ round: 0.1 }} outline={false} />)}
          {n.vestText && <mesh geometry={DECAL} material={textMat(n.vestText, '#FFFFFF')} position={[0, 0.146, 0.232]} rotation={[0, 0, Math.PI]} scale={[0.17, 1, 0.055]} />}
        </>
      )}
      {n.towel && (
        <>
          <Prim kind="torus" color="#F4F6FA" pos={[0, 0.004, 0.535]} scale={[0.135, 0.125, 0.13]} args={{ tube: 0.27, seg: 28 }} outline={0.005} />
          {[-1, 1].map((q) => <group key={q}><Prim kind="box" color="#F4F6FA" pos={[q * 0.118, -0.152, 0.45]} scale={[0.036, 0.013, q > 0 ? 0.105 : 0.085]} rot={[0.06, q * 0.05, 0]} args={{ round: 0.25 }} outline={0.005} /><Prim kind="box" color="#3F7FD0" pos={[q * 0.12, -0.16, q > 0 ? 0.375 : 0.395]} scale={[0.036, 0.0095, 0.008]} outline={false} /></group>)}
        </>
      )}
      {n.singlet && [-1, 1].map((q) => <Prim key={q} kind="box" color={top} pos={[q * 0.1, 0, 0.515]} scale={[0.03, 0.115, 0.012]} outline={0.003} />)}
      {cord.map((p, i) => <Prim key={i} kind="sphere" color="#C8202C" pos={p} scale={0.0085} args={{ seg: 8 }} outline={0.002} shadow={false} />)}
      {n.whistle === 'chest' && <group position={[0.012, -0.172, 0.335]} rotation={[0, 0.18, 0]}><Whistle s={1.12} /></group>}
      {n.drape && (
        <group rotation={[0, 0.72, 0]} position={[0, n.santa ? -0.02 : 0, 0.25]}>
          <Prim kind="torus" color={n.drape} scale={n.santa ? [0.37, 0.25, 0.42] : [0.31, 0.175, 0.36]} args={{ tube: 0.17, seg: 44 }} outline={0.006} />
          <Prim kind="torus" color={n.drapeLight ?? '#E8D9B0'} scale={n.santa ? [0.39, 0.268, 0.12] : [0.327, 0.189, 0.1]} args={{ tube: 0.14, seg: 44 }} outline={false} />
        </group>
      )}
    </>
  );
};

export const Nt2Head: React.FC<{ n: Nt2; neckYaw?: number }> = ({ n, neckYaw = 0 }) => {
  const f = useCurrentFrame();
  const sw = 0.05 * Math.sin(f / 7.3) + 0.03 * Math.sin(f / 3.9 + 1) - 0.35 * neckYaw; // floppy tip lags behind the head
  const tip: V3[] = Array.from({ length: 11 }, (_, i) => { const u = i / 10; return [0.03 + 0.27 * Math.pow(u, 1.5) + sw * u * u, 0.05 + 0.06 * u, 0.44 + 0.2 * Math.sin(u * 2.5) - 0.1 * u * u]; });
  return (
    <>
      {n.santa && (
        <>
          {/* beard: lobes that leave the mouth area (z 0.085..0.14 at the front) free */}
          <Prim kind="sphere" color={W} pos={[0, -0.115, -0.03]} scale={[0.185, 0.125, 0.112]} outline={0.007} />
          <Prim kind="sphere" color={W} pos={[0, -0.135, -0.105]} scale={[0.12, 0.1, 0.1]} outline={0.007} />
          {[-1, 1].map((q) => (
            <group key={q}>
              <Prim kind="sphere" color={W} pos={[q * 0.148, -0.085, 0.045]} scale={[0.075, 0.095, 0.1]} outline={0.007} />
              <Prim kind="sphere" color={W} pos={[q * 0.186, -0.03, 0.135]} scale={[0.046, 0.07, 0.115]} outline={0.006} />
              <Prim kind="sphere" color={W} pos={[q * 0.2, 0.03, 0.24]} scale={[0.036, 0.06, 0.08]} outline={0.005} />
              <Prim kind="sphere" color="#FFFFFF" pos={[q * 0.052, faceY(0.05, 0.155) - 0.016, 0.153]} scale={[0.06, 0.026, 0.021]} rot={[0, q * 0.32, 0]} outline={0.005} />
            </group>
          ))}
          <Prim kind="sphere" color={W} pos={[0, 0.1, 0.14]} scale={[0.185, 0.12, 0.15]} outline={0.006} />
          <Prim kind="sphere" color="#F0997E" pos={[0, -0.213, 0.182]} scale={[0.031, 0.028, 0.028]} outline={0.004} />
        </>
      )}
      {(n.santa || n.hat) && (
        <group rotation={[-0.1, 0, 0]} position={[0, 0.0, 0.0]}>
          <Prim kind="sphere" color={RED} pos={[0, 0.03, 0.355]} scale={[0.215, 0.212, 0.15]} args={{ seg: 32 }} outline={0.008} />
          {tip.map((p, i) => <Prim key={i} kind="sphere" color={RED} pos={p} scale={0.125 - 0.0085 * i} args={{ seg: 18 }} outline={0.007} />)}
          <Prim kind="sphere" color="#FFFFFF" pos={[tip[10][0] + 0.02 + sw * 0.4, tip[10][1], tip[10][2] - 0.045]} scale={0.062} args={{ seg: 20 }} outline={0.007} />
          <Prim kind="torus" color={W} pos={[0, 0.022, 0.342]} scale={[0.205, 0.2, 0.2]} args={{ tube: 0.21, seg: 40 }} outline={0.007} />
        </group>
      )}
      {n.whistle === 'mouth' && <group position={[0, faceY(0, 0.115) - 0.105, 0.112]} rotation={[0, 0, Math.PI / 2 + 0.35]}><Whistle s={1.05} /></group>}
      {n.peci && (
        <group position={[0, 0.012, 0.39]} rotation={[-0.12, 0, 0]}>
          <Prim kind="cyl" color={n.peci} scale={[0.222, 0.215, 0.17]} args={{ seg: 40, r2: 0.95 }} outline={0.008} />
          <Prim kind="cyl" color="#2F2F3A" pos={[0, 0, 0.087]} scale={[0.2, 0.193, 0.012]} args={{ seg: 40 }} outline={0.004} />
        </group>
      )}
      {n.shades && (
        <>
          {[-1, 1].map((q) => <group key={q}><Prim kind="box" color="#101116" pos={[q * 0.08, faceY(0.08, 0.22) - 0.022, 0.22]} rot={[0, 0, q * 0.3]} scale={[0.062, 0.01, 0.044]} args={{ round: 0.4 }} outline={0.005} /><Prim kind="box" color="#7F94B8" pos={[q * 0.08 - 0.018, faceY(0.08, 0.22) - 0.034, 0.236]} rot={[0, 0.6, q * 0.3]} scale={[0.02, 0.002, 0.005]} outline={false} shadow={false} /><Prim kind="box" color="#101116" pos={[q * 0.182, -0.07, 0.228]} rot={[0, 0, q * -0.3]} scale={[0.006, 0.08, 0.008]} outline={false} /></group>)}
          <Prim kind="box" color="#101116" pos={[0, faceY(0, 0.23) - 0.02, 0.232]} scale={[0.022, 0.006, 0.007]} outline={false} />
        </>
      )}
      {n.curlers && [[-0.12, -0.09, 0.42], [0, -0.12, 0.45], [0.12, -0.09, 0.42], [-0.17, 0.03, 0.38], [0.17, 0.03, 0.38], [-0.06, 0.03, 0.485], [0.07, 0.03, 0.485]].map((p, i) => <Prim key={i} kind="cyl" color={i % 2 ? '#FF7FB0' : '#6FD0E0'} pos={p as V3} rot={[0, Math.PI / 2, 0]} scale={[0.044, 0.044, 0.1]} args={{ seg: 16 }} outline={0.005} />)}
    </>
  );
};
/** boots with a white fur cuff, in the knee frame */
export const Nt2Boot: React.FC = () => (
  <>
    <Prim kind="cyl" color="#17171B" pos={[0, 0, -0.25]} scale={[0.09, 0.092, 0.17]} args={{ seg: 24, r2: 1.02 }} outline={0.007} />
    <Prim kind="cyl" color={W} pos={[0, 0, -0.165]} scale={[0.102, 0.102, 0.045]} args={{ seg: 24 }} outline={0.006} />
  </>
);
