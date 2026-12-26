// Narrator from a ready-made pixiv VRoid model (public/models/narator.vrm) with the swept-back hair of the first af01 narrator.
// o.hair: 'lama' = af01 hair, 'asli' = the hair of the model. o.shape = {A: 0..1, Blink: ...} raw morphs by suffix. Model units = metres.
import React, { useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { useGLTF } from '@react-three/drei';
import { staticFile } from 'remotion';
import { toonGradient } from '../three/toon';
import { c01, ctex, hr, ss } from './Natal';
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const HRX = 0.176, HRY = 0.196, HRZ = 0.224, HC = 0.21;
const skull = (x: number, a: number, k: number) => { const r = Math.sqrt(Math.max(0, 1 - x * x)); return [HRX * x * k, -HRY * r * Math.sin(a) * k, HC + HRZ * r * Math.cos(a) * k]; }; // a: angle from the crown toward the face
const HAIRG = (() => {
  const A: THREE.BufferGeometry[] = [], B: THREE.BufferGeometry[] = [];
  // flat blade: starts as a point at the hairline, widest at 40 %, ends in a long point
  const blade = (pts: number[][], w: number, th: number, seg = 26) => { const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]))); const P: number[] = [], I: number[] = [], N = 8, O3 = new THREE.Vector3(0, 0.02, HC); for (let i = 0; i <= seg; i++) { const t = i / seg, p = c.getPoint(t), T = c.getTangent(t), n0 = p.clone().sub(O3).normalize(), sd = T.clone().cross(n0).normalize(), n = sd.clone().cross(T).normalize(); const k = Math.pow(Math.sin(Math.PI * Math.pow(t, 0.95)), 1.1) + 0.004; for (let j = 0; j < N; j++) { const a = (j / N) * 6.2832; const q = p.clone().addScaledVector(sd, Math.cos(a) * w * k).addScaledVector(n, Math.sin(a) * th * k); P.push(q.x, q.y, q.z); } } for (let i = 0; i < seg; i++) for (let j = 0; j < N; j++) { const a = i * N + j, b = i * N + ((j + 1) % N), d = a + N, e = b + N; I.push(a, d, b, b, d, e); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; };
  const vol = (a: number) => 1.045 + 0.17 * Math.exp(-(((a - 0.55) / 0.5) ** 2)) + 0.05 * Math.exp(-(((a + 0.7) / 0.8) ** 2)); // extra volume above the forehead
  const L = [[-0.68, 0.9, 0.034], [-0.52, 0.96, 0.03], [-0.36, 0.99, 0.036], [-0.2, 1.01, 0.028], [-0.04, 1.02, 0.036], [0.13, 1.02, 0.03], [0.3, 1.0, 0.036], [0.47, 0.97, 0.03], [0.64, 0.92, 0.034]];
  L.forEach(([x, e, w], i) => { const dx = 0.06 * (hr(i + 4) - 0.3), k = (a: number) => vol(a) * Math.sqrt(1 - 0.12 * x * x) + 0.004; (i % 2 ? B : A).push(blade([skull(x, e, 1.03), skull(x + dx, e - 0.2, k(e - 0.2)), skull(x + dx * 1.6, e - 0.7, k(e - 0.7)), skull(x + dx * 1.2, e - 1.4, k(e - 1.4)), skull(x * 0.9, e - 2.1, k(e - 2.1) - 0.01), skull(x * 0.7, e - 2.75, 1.09)], w * 0.8, 0.0045)); });
  for (const q of [-1, 1]) for (let i = 0; i < 4; i++) { const z0 = 0.31 - i * 0.034, y0 = -0.1 + i * 0.02; const R = (y: number, z: number, k: number) => { const Z = (z - HC) / HRZ, Y = y / HRY; return [q * HRX * Math.sqrt(Math.max(0.02, 1 - Z * Z - Y * Y)) * k, y * k, z]; }; (i % 2 ? B : A).push(blade([R(y0, z0, 1.02), R(y0 + 0.05, z0 + 0.006, 1.065), R(y0 + 0.13, z0 - 0.008, 1.085), R(Math.min(0.17, y0 + 0.23), z0 - 0.035, 1.075), [q * 0.05, 0.212, z0 - 0.085]], 0.022, 0.007)); }
  // shell with a real hairline, volume and uv running along the strands
  const HL: number[][] = [[0, 1.0], [0.4, 1.0], [0.62, 0.98], [0.86, 1.24], [1.08, 1.5], [1.28, 1.8], [1.45, 1.74], [1.7, 1.62], [2.2, 1.85], [2.7, 2.05], [3.1416, 2.1]]; const ph = (a: number) => { const x = Math.abs(a); for (let i = 1; i < HL.length; i++) if (x <= HL[i][0]) { const t = ss((x - HL[i - 1][0]) / (HL[i][0] - HL[i - 1][0])); return lerp(HL[i - 1][1], HL[i][1], t); } return 2.1; };
  const P: number[] = [], U: number[] = [], I: number[] = [], SG = 144, RW = 30; for (let j = 0; j <= SG; j++) { const az = -Math.PI + (j / SG) * 2 * Math.PI, fr = Math.max(0, Math.cos(az)); for (let i = 0; i <= RW; i++) { const pp = (i / RW) * ph(az), ed = 1 - Math.pow(i / RW, 7); const a = pp * (Math.cos(az) >= 0 ? fr : Math.cos(az)); const x = Math.sin(pp) * Math.sin(az); const k = 1.012 + (vol(a) - 1.012) * ed * (0.55 + 0.45 * Math.sqrt(Math.max(0, 1 - x * x))); P.push(HRX * k * x, -HRY * k * Math.sin(pp) * Math.cos(az), HC + HRZ * k * Math.cos(pp)); U.push(x * 0.5 + 0.5, a / 5 + 0.5); } } for (let j = 0; j < SG; j++) for (let i = 0; i < RW; i++) { const a = j * (RW + 1) + i, b = a + RW + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
  const shell = new THREE.BufferGeometry(); shell.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); shell.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); shell.setIndex(I); shell.computeVertexNormals();
  const loose = mergeGeometries([blade([skull(0.2, 0.98, 1.05), [0.052, -0.226, 0.372], [0.078, -0.232, 0.318], [0.08, -0.218, 0.268], [0.066, -0.21, 0.236]], 0.0042, 0.0026, 26), blade([skull(0.27, 0.97, 1.05), [0.072, -0.216, 0.36], [0.098, -0.208, 0.318], [0.104, -0.194, 0.288]], 0.0028, 0.002, 20)])!;
  return { A: mergeGeometries(A)!, B: mergeGeometries(B)!, shell, loose };
})();
const strandTex = () => ctex('austrand', 1024, 64, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); for (let i = 0; i < 520; i++) { const v = Math.floor(70 + 150 * hr(i)); g.fillStyle = `rgba(${v},${v},${v},0.55)`; g.fillRect(hr(i + 3) * w, 0, 1 + 3 * hr(i + 5), h); } });

/** af01 head space (x, -y = front, z up) -> model space (front = -z): fitted to the measured skull (half width .087, depth -.115 .. .096, top 1.743) */
const FIT = new THREE.Matrix4().set(0.52, 0, 0, 0.0005, 0, 0, 0.6, 1.747 - 0.434 * 0.6, 0, 0.56, 0, -0.01, 0, 0, 0, 1);
const H1 = new THREE.MeshStandardMaterial({ color: '#0b0f18', roughness: 0.55, side: THREE.DoubleSide }), H2 = new THREE.MeshStandardMaterial({ color: '#121826', roughness: 0.5, side: THREE.DoubleSide });
export const VrmNar: React.FC<{ o: any }> = ({ o }) => {
  const gltf = useGLTF(staticFile(o.src ?? 'models/narator.vrm')) as unknown as { scene: THREE.Object3D };
  const root = useMemo(() => {
    const r = skeletonClone(gltf.scene);
    r.traverse((m: any) => {
      if (/UpperArm/.test(m.name) && m.isBone) m.rotation.z += (/_L_/.test(m.name) ? 1 : -1) * 1.25;
      if (!m.isMesh) return;
      m.frustumCulled = false; m.castShadow = true; m.receiveShadow = false; let p: any = m, isHair = false; while (p) { if (/^Hair/.test(p.name)) isHair = true; p = p.parent; }
      if (isHair && o.hair !== 'asli') { m.visible = false; return; }
      const s = m.material; const face = /FACE|EYE/.test(s.name);
      m.material = new THREE.MeshToonMaterial({ name: s.name, map: s.map, color: s.color, gradientMap: toonGradient(), transparent: s.transparent, alphaTest: s.alphaTest, side: THREE.DoubleSide, depthWrite: !s.transparent, polygonOffset: face, polygonOffsetFactor: -1 });
      if (/EyeIris|EyeHighlight/.test(s.name)) { m.material.emissive.set('#ffffff'); m.material.emissiveMap = s.map; m.material.emissiveIntensity = 0.45; }
      if (s.transparent) m.renderOrder = /Highlight/.test(s.name) ? 4 : 3;
      for (const [k, i] of Object.entries(m.morphTargetDictionary ?? {})) for (const [q, v] of Object.entries(o.shape ?? {})) if (k.endsWith(q)) m.morphTargetInfluences[i as number] = v as number;
    });
    return r;
  }, [gltf, JSON.stringify(o.shape), o.hair]);
  return (
    <group rotation={[0, Math.PI, 0]} position={o.pos ?? [0, 0, 0]} scale={o.scale ?? 1}>
      <primitive object={root} />
      {o.hair !== 'asli' && <group matrixAutoUpdate={false} matrix={FIT}>
        <mesh geometry={HAIRG.shell} castShadow><meshStandardMaterial color="#0b0f18" roughness={0.5} bumpMap={strandTex()} bumpScale={1.2} side={THREE.DoubleSide} /></mesh>
        <mesh geometry={HAIRG.A} material={H1} castShadow /><mesh geometry={HAIRG.B} material={H2} castShadow /><mesh geometry={HAIRG.loose} material={H1} />
      </group>}
    </group>
  );
};
