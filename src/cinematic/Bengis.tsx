// Si Bengis dari Timur (bg01+): reusable sets and props for the cinematic engine.
//   bgarena  dark fight arena: glossy reflecting floor, ring (apron, canvas, posts, ropes, steps), lighting-truss arch,
//            LED walkway, barricades, crowd silhouettes on tribunes, lamp heads that snap on
//   bgbeam   volumetric light beam between two points + optional real spot light (keys: i)
//   bghaze   soft drifting haze sprites (`t0` = frame offset, so two scenes of one take stay continuous)
//   bgtext   extruded 3D letters (Montserrat Black), keyed pos/rot/scale, optional `shatter` into real glyph fragments
//   bgblock  heavy block with extruded number + label, optional skull
//   bgdust   ground impact dust ring
//   bgpad    free-standing kick pad (pole stays, pad is keyed on its own)
//   bgstreet street corner with brick wall, rolling door, posters; bglocker locker room with swinging lamp;
//   bgpress  press-conference room; bgbooth small recording booth; bgpages script pages falling out of a hand
// three.js coordinates (Y up, metres), rot in degrees, all times scene-local frames. Pure functions of the frame.
import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { MeshReflectorMaterial } from '@react-three/drei';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { useCurrentFrame } from 'remotion';
import { DEG, Key, sample } from './tracks';
import { Halo, glowTex } from './Electric';
import { GLYPHS } from './bgglyphs';

type O = { id: string; keys?: Key[]; [k: string]: any };
const hr = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const c01 = (x: number) => Math.max(0, Math.min(1, x));
const rad = (r: number[]) => r.map((v) => v * DEG) as [number, number, number];

// ------------------------------------------------------------------ small mesh helpers
type M = { c?: string; r?: number; m?: number; e?: string; ei?: number; map?: THREE.Texture; op?: number; ds?: boolean };
const Mat: React.FC<M> = ({ c = '#888', r = 0.8, m = 0, e, ei = 1, map, op = 1, ds }) => (
  <meshStandardMaterial color={map ? '#ffffff' : c} map={map} roughness={r} metalness={m} emissive={e ?? '#000'} emissiveIntensity={e ? ei : 0} emissiveMap={e && map ? map : null}
    transparent={op < 1} opacity={op} depthWrite={op >= 1} side={ds ? THREE.DoubleSide : THREE.FrontSide} />
);
const Bx: React.FC<{ s: number[]; p: number[]; rot?: number[]; sh?: boolean } & M> = ({ s, p, rot, sh = true, ...m }) => (
  <mesh position={p as any} rotation={rot ? rad(rot) : undefined} castShadow={sh} receiveShadow><boxGeometry args={s as any} /><Mat {...m} /></mesh>
);
const Cy: React.FC<{ r0: number; r1?: number; h: number; p: number[]; rot?: number[]; seg?: number; sh?: boolean } & M> = ({ r0, r1, h, p, rot, seg = 20, sh = true, ...m }) => (
  <mesh position={p as any} rotation={rot ? rad(rot) : undefined} castShadow={sh} receiveShadow><cylinderGeometry args={[r1 ?? r0, r0, h, seg]} /><Mat {...m} /></mesh>
);
const Sp: React.FC<{ s: number | number[]; p: number[]; sh?: boolean } & M> = ({ s, p, sh = true, ...m }) => (
  <mesh position={p as any} scale={s as any} castShadow={sh} receiveShadow><sphereGeometry args={[1, 24, 16]} /><Mat {...m} /></mesh>
);
const Pl: React.FC<{ s: number[]; p: number[]; rot?: number[] } & M> = ({ s, p, rot, ...m }) => (
  <mesh position={p as any} rotation={rot ? rad(rot) : undefined} receiveShadow><planeGeometry args={s as any} /><Mat {...m} /></mesh>
);
/** round bar between two points */
const Rod: React.FC<{ a: number[]; b: number[]; r?: number } & M> = ({ a, b, r = 0.02, ...m }) => {
  const A = new THREE.Vector3(...(a as any)), B = new THREE.Vector3(...(b as any)), d = B.clone().sub(A);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  return <mesh position={A.add(B).multiplyScalar(0.5)} quaternion={q} castShadow><cylinderGeometry args={[r, r, d.length(), 10]} /><Mat {...m} /></mesh>;
};
const tcache = new Map<string, THREE.CanvasTexture>();
const ctex = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) => {
  const hit = tcache.get(key); if (hit) return hit;
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; tcache.set(key, t); return t;
};
const fitText = (g: CanvasRenderingContext2D, txt: string, x: number, y: number, maxW: number, fs: number) => {
  g.font = `900 ${fs}px Montserrat, sans-serif`; const w = g.measureText(txt).width;
  if (w > maxW) g.font = `900 ${Math.floor(fs * maxW / w)}px Montserrat, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, x, y);
};
/** instanced mesh from a matrix list */
const Inst: React.FC<{ geo: THREE.BufferGeometry; mats: THREE.Matrix4[]; shadow?: boolean; children: React.ReactNode; colors?: string[] }> = ({ geo, mats, shadow, children, colors }) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current!; mats.forEach((x, i) => { m.setMatrixAt(i, x); if (colors) m.setColorAt(i, new THREE.Color(colors[i])); });
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [mats, colors]);
  return <instancedMesh ref={ref} args={[geo, undefined as any, mats.length]} frustumCulled={false} castShadow={!!shadow} receiveShadow={!!shadow}>{children}</instancedMesh>;
};
const TRS = (p: number[], r: number[] = [0, 0, 0], s: number[] | number = 1) => new THREE.Matrix4().compose(
  new THREE.Vector3(p[0], p[1], p[2]), new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2])), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(s[0], s[1], s[2]));
const G_BOX = new THREE.BoxGeometry(1, 1, 1), G_SPH = new THREE.SphereGeometry(1, 14, 10), G_CAP = new THREE.CapsuleGeometry(1, 1.2, 4, 10);

// ------------------------------------------------------------------ arena
const Crowd: React.FC<{ banks: Array<{ x0: number; x1: number; z0: number; z1: number; rows: number; per: number; rise: number; y?: number; axis: 'x' | 'z' }>; seed?: number; t0: number }> = ({ banks, seed = 1, t0 }) => {
  const f = Math.floor((useCurrentFrame() + t0) / 2) * 2;
  const { body, head, arm, steps, phones, cols } = useMemo(() => {
    const body: any[] = [], head: any[] = [], arm: any[] = [], steps: THREE.Matrix4[] = [], phones: any[] = [], cols: string[] = [];
    let k = seed * 100;
    banks.forEach((b) => {
      for (let r = 0; r < b.rows; r++) {
        const u = b.rows > 1 ? r / (b.rows - 1) : 0; const y = (b.y ?? 0) + r * b.rise;
        // axis 'z': the row runs along z (side tribunes), rows step outward in x; axis 'x': the row runs along x, rows step back in z
        const cx = b.axis === 'z' ? b.x0 + (b.x1 - b.x0) * u : (b.x0 + b.x1) / 2, cz = b.axis === 'x' ? b.z0 + (b.z1 - b.z0) * u : (b.z0 + b.z1) / 2;
        const L = b.axis === 'z' ? Math.abs(b.z1 - b.z0) : Math.abs(b.x1 - b.x0);
        const dp = Math.abs(b.axis === 'z' ? b.x1 - b.x0 : b.z1 - b.z0) / Math.max(1, b.rows - 1);
        if (y > 0.02) steps.push(TRS([cx, y / 2, cz], [0, 0, 0], b.axis === 'z' ? [dp, y, L] : [L, y, dp]));
        for (let i = 0; i < b.per; i++) {
          k++; const v = (i + 0.5 + (hr(k) - 0.5) * 0.35 + (r % 2 ? 0.5 : 0)) / (b.per + 0.5) - 0.5;
          const x = b.axis === 'z' ? cx : cx + v * L, z = b.axis === 'z' ? cz + v * L : cz; const h = 0.95 + hr(k + 3) * 0.22;
          body.push([x, y, z, h, k]); head.push([x, y, z, h, k]); cols.push(['#1c2746', '#22305a', '#2a2346', '#182238', '#2c3658'][Math.floor(hr(k + 9) * 5)]);
          if (hr(k + 5) > 0.72) arm.push([x, y, z, h, k]);
          if (hr(k + 6) > 0.9) phones.push([x, y, z, h, k]);
        }
      }
    });
    return { body, head, arm, steps, phones, cols };
  }, [banks, seed]);
  const bob = (k: number) => 0.022 * Math.sin(f / 9 + k * 1.7) * hr(k + 11);
  const mb = body.map(([x, y, z, h, k]: number[]) => TRS([x, y + h * 0.62 + bob(k), z], [0, 0, 0], [0.2, h * 0.36, 0.14]));
  const mh = head.map(([x, y, z, h, k]: number[]) => TRS([x, y + h * 1.33 + bob(k), z], [0, 0, 0], [0.155, 0.17, 0.155]));
  const ma = arm.map(([x, y, z, h, k]: number[]) => TRS([x + 0.2 * (hr(k + 2) > 0.5 ? 1 : -1), y + h * 1.32 + bob(k) * 2, z], [0, 0, 0.18 * Math.sin(f / 7 + k)], [0.05, 0.2, 0.05]));
  return (
    <group>
      <Inst geo={G_BOX} mats={steps}><meshStandardMaterial color="#0d1428" roughness={0.9} /></Inst>
      <Inst geo={G_CAP} mats={mb} colors={cols}><meshStandardMaterial color="#ffffff" roughness={0.95} /></Inst>
      <Inst geo={G_SPH} mats={mh} colors={cols}><meshStandardMaterial color="#ffffff" roughness={0.95} /></Inst>
      <Inst geo={G_CAP} mats={ma}><meshStandardMaterial color="#1c2746" roughness={0.95} /></Inst>
      {phones.map(([x, y, z, h, k]: number[]) => <Halo key={k} pos={[x + 0.1, y + h * 1.25, z + 0.18]} size={0.2 + 0.1 * hr(k)} color="#bfe0ff" opacity={0.55 + 0.35 * Math.sin(f / 13 + k)} />)}
    </group>
  );
};

const apronTex = () => ctex('bgapron', 1024, 160, (g, w, h) => {
  g.fillStyle = '#101a3a'; g.fillRect(0, 0, w, h); g.fillStyle = '#E0B23A'; g.fillRect(0, 0, w, 8); g.fillRect(0, h - 8, w, 8);
  g.fillStyle = '#F4E6B8'; fitText(g, 'BENGIS', w * 0.31, h / 2 + 4, w * 0.2, 84); fitText(g, 'DARI TIMUR', w * 0.695, h / 2 + 4, w * 0.21, 84);
});
const canvasFloorTex = () => ctex('bgcanvas', 1024, 1024, (g, w, h) => {
  g.fillStyle = '#2b3f7a'; g.fillRect(0, 0, w, h); g.fillStyle = '#3a55a0'; g.fillRect(40, 40, w - 80, h - 80);
  g.strokeStyle = '#E0B23A'; g.lineWidth = 12; g.beginPath(); g.arc(w / 2, h / 2, 250, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(w / 2, h / 2, 222, 0, Math.PI * 2); g.lineWidth = 4; g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.9)'; fitText(g, 'DARI TIMUR', w / 2, h * 0.5, 400, 90);
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${hr(i) > 0.5 ? '255,255,255' : '10,16,40'},0.035)`; g.beginPath(); g.ellipse(hr(i + 1) * w, hr(i + 2) * h, 20 + hr(i + 3) * 50, 8 + hr(i + 4) * 20, hr(i + 5) * 3, 0, 7); g.fill(); }
});
/** ring centred on its group, canvas top at y = 0, apron going down by h */
const Ring: React.FC<{ size: number; h: number; steps?: boolean; frontRopes?: boolean }> = ({ size: S, h, steps = true, frontRopes = true }) => {
  const e = S / 2, q = e - 0.22; const RC = ['#D8262E', '#F2F2EE', '#2E62D9'];
  const sides: Array<[number[], number[]]> = [[[-q, 0, -q], [q, 0, -q]], [[-q, 0, -q], [-q, 0, q]], [[q, 0, -q], [q, 0, q]]];
  if (frontRopes) sides.push([[-q, 0, q], [q, 0, q]]);
  return (
    <group>
      <Bx s={[S, h, S]} p={[0, -h / 2 - 0.012, 0]} c="#0f1836" r={0.9} />
      <Pl s={[S, S]} p={[0, 0, 0]} rot={[-90, 0, 0]} map={canvasFloorTex()} r={0.85} />
      <Pl s={[S, h * 0.94]} p={[0, -h / 2, e + 0.004]} map={apronTex()} r={0.7} e="#ffffff" ei={0.12} />
      {[[-q, -q], [q, -q], [-q, q], [q, q]].map(([x, z], i) => (!frontRopes && z > 0 ? null : (
        <group key={i} position={[x, 0, z]}>
          <Cy r0={0.055} h={1.42} p={[0, 0.71, 0]} c="#c9ced8" r={0.35} m={0.7} />
          <Sp s={0.07} p={[0, 1.44, 0]} c="#E0B23A" r={0.4} m={0.4} />
          <Bx s={[0.17, 0.98, 0.17]} p={[-Math.sign(x) * 0.07, 0.82, -Math.sign(z) * 0.07]} rot={[0, 45, 0]} c={i === 0 || i === 3 ? '#C21A24' : '#1F4FD8'} r={0.6} />
        </group>
      )))}
      {sides.map(([a, b], i) => RC.map((c, k) => <Rod key={`${i}${k}`} a={[a[0], 0.46 + k * 0.36, a[2]]} b={[b[0], 0.46 + k * 0.36, b[2]]} r={0.026} c={c} e={c} ei={0.16} />))}
      {steps && [0, 1, 2].map((k) => <Bx key={k} s={[0.95, h * (k + 1) / 4, 0.26]} p={[0, -h + h * (k + 1) / 8, e + 0.74 - k * 0.26]} c="#39435e" r={0.5} m={0.4} />)}
    </group>
  );
};
/** square lighting truss between two points (4 chords + diagonals) */
const Truss: React.FC<{ a: number[]; b: number[]; w?: number }> = ({ a, b, w = 0.2 }) => {
  const mats = useMemo(() => {
    const A = new THREE.Vector3(...(a as any)), B = new THREE.Vector3(...(b as any)), d = B.clone().sub(A), L = d.length(); d.normalize();
    const u = Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0); const v = d.clone().cross(u).normalize();
    const bar = (p: THREE.Vector3, q: THREE.Vector3, r: number) => { const e = q.clone().sub(p); return new THREE.Matrix4().compose(p.clone().add(q).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), e.clone().normalize()), new THREE.Vector3(r, e.length(), r)); };
    const P = (t: number, i: number) => A.clone().addScaledVector(d, t).addScaledVector(u, (i % 2 ? 1 : -1) * w / 2).addScaledVector(v, (i > 1 ? 1 : -1) * w / 2);
    const out: THREE.Matrix4[] = []; for (let i = 0; i < 4; i++) out.push(bar(P(0, i), P(L, i), 0.017));
    const n = Math.max(2, Math.round(L / (w * 1.3))); const E: Array<[number, number]> = [[0, 1], [2, 3], [0, 2], [1, 3]];
    for (let k = 0; k < n; k++) for (const [i, j] of E) out.push(bar(P(L * k / n, k % 2 ? i : j), P(L * (k + 1) / n, k % 2 ? j : i), 0.009));
    return out;
  }, [a.join(), b.join(), w]);
  const geo = useMemo(() => new THREE.CylinderGeometry(1, 1, 1, 7), []);
  return <Inst geo={geo} mats={mats} shadow><meshStandardMaterial color="#8d97ad" metalness={0.75} roughness={0.35} /></Inst>;
};
const DEFAULT_BANKS = [
  { x0: -2.35, x1: -6.2, z0: 1.5, z1: -14, rows: 8, per: 24, rise: 0.3, axis: 'z' as const }, { x0: 2.35, x1: 6.2, z0: 1.5, z1: -14, rows: 8, per: 24, rise: 0.3, axis: 'z' as const },
  { x0: -9, x1: 9, z0: -15.5, z1: -21, rows: 11, per: 26, rise: 0.42, y: 0.4, axis: 'x' as const },
];
const ReflectFloor: React.FC<{ y: number; color: string; strength: number; res: number }> = ({ y, color, strength, res }) => {
  const camera = useThree((s) => s.camera);
  useFrame(() => { camera.updateMatrixWorld(); }, -2); // the reflector reads camera.matrixWorld, CameraRig only sets position/lookAt
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y, 0]} receiveShadow>
      <planeGeometry args={[60, 60]} />
      <MeshReflectorMaterial resolution={res} mirror={0.55} blur={[90, 34]} mixBlur={0.45} mixStrength={strength} color={color} roughness={0.42} metalness={0.2} />
    </mesh>
  );
};
export const BgArena: React.FC<{ o: O }> = ({ o }) => {
  const f = useCurrentFrame(); const t0 = o.t0 ?? 0;
  const fy = o.floorY ?? 0;
  const ring = o.ring === undefined ? { pos: [0, 0.9, -10.5], size: 5.6, h: 0.9 } : o.ring;
  const arch = o.arch === undefined ? { z: -2.4, w: 3.3, h: 2.35 } : o.arch;
  const banks = useMemo(() => o.banks ?? DEFAULT_BANKS, [o.banks]);
  const strips = o.strips !== false; const led = sample<number>(o.keys, 'led', f, 1);
  return (
    <group>
      {o.reflect === false ? <Pl s={[60, 60]} p={[0, fy, 0]} rot={[-90, 0, 0]} c="#141b30" r={0.45} m={0.2} />
        : <ReflectFloor y={fy} color={o.floor ?? '#26335c'} strength={o.reflectStrength ?? 26} res={o.reflectRes ?? 1024} />}
      <group position={[0, fy, 0]}><Crowd banks={banks} t0={t0} seed={o.seed ?? 1} /></group>
      {ring && <group position={ring.pos}><Ring size={ring.size} h={ring.h} steps={ring.steps !== false} frontRopes={ring.frontRopes !== false} /></group>}
      {arch && (
        <group>
          <Truss a={[-arch.w / 2, fy, arch.z]} b={[-arch.w / 2, arch.h, arch.z]} /><Truss a={[arch.w / 2, fy, arch.z]} b={[arch.w / 2, arch.h, arch.z]} />
          <Truss a={[-arch.w / 2 - 0.1, arch.h, arch.z]} b={[arch.w / 2 + 0.1, arch.h, arch.z]} />
          {[-1, 1].map((s) => <Bx key={s} s={[0.5, 0.06, 0.5]} p={[s * arch.w / 2, fy + 0.03, arch.z]} c="#2a3350" r={0.5} m={0.5} />)}
          {[-1, 1].map((s) => <Bx key={`l${s}`} s={[0.035, arch.h - 0.3, 0.02]} p={[s * (arch.w / 2 - 0.14), arch.h / 2, arch.z + 0.12]} c="#0a1020" e="#ffb84a" ei={1.5 * led} sh={false} />)}
        </group>
      )}
      {strips && [-1, 1].map((s) => (
        <group key={s}>
          <Bx s={[0.05, 0.024, 15]} p={[s * 1.42, fy + 0.012, -5.2]} c="#0a1020" e={o.strip ?? '#3f7bff'} ei={1.7 * led} sh={false} />
          {/* barricade between the walkway and the crowd */}
          {Array.from({ length: 9 }, (_, k) => (
            <group key={k} position={[s * 1.86, fy, 1.2 - k * 1.6]}>
              <Bx s={[0.05, 0.8, 1.5]} p={[0, 0.42, 0]} c="#1a2340" r={0.55} m={0.35} />
              <Bx s={[0.07, 0.04, 1.54]} p={[0, 0.84, 0]} c="#7f8bab" r={0.35} m={0.7} />
            </group>
          ))}
        </group>
      ))}
      {(o.lamps ?? []).map((l: any, i: number) => {
        // lamp head: housing + lens; `on` = frame it snaps on (undefined = always on)
        const on = l.on === undefined || f >= l.on ? 1 : 0; const k = on * (l.on !== undefined && f - l.on < 4 ? 1.6 : 1);
        return (
          <group key={i} position={l.pos}>
            <mesh rotation={rad(l.rot ?? [0, 0, 0])} castShadow><cylinderGeometry args={[0.09, 0.13, 0.26, 18]} /><Mat c="#1a2032" r={0.4} m={0.6} /></mesh>
            {on > 0 && <Halo pos={[0, -0.14, 0.05]} size={(l.size ?? 0.9) * k} color={l.color ?? '#dbe8ff'} opacity={0.95} fog={false} />}
          </group>
        );
      })}
    </group>
  );
};

// ------------------------------------------------------------------ beam + haze + dust
export const BgBeam: React.FC<{ o: O }> = ({ o }) => {
  const f = useCurrentFrame();
  const from = sample<number[]>(o.keys, 'from', f, o.from), to = sample<number[]>(o.keys, 'to', f, o.to);
  const i = sample<number>(o.keys, 'i', f, 1);
  const mat = useMemo(() => new THREE.ShaderMaterial({
    uniforms: { col: { value: new THREE.Color(o.color ?? '#dbe8ff') }, op: { value: 0.3 } },
    vertexShader: 'varying float vy; varying vec3 vn; varying vec3 vv; void main(){ vy = uv.y; vec4 mv = modelViewMatrix*vec4(position,1.); vn = normalize(normalMatrix*normal); vv = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
    fragmentShader: 'uniform vec3 col; uniform float op; varying float vy; varying vec3 vn; varying vec3 vv; void main(){ float e = pow(abs(dot(vn, vv)), 2.2); gl_FragColor = vec4(col, op * e * smoothstep(0.0, 0.35, vy) * (0.12 + 0.88*vy*vy)); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  }), [o.color]);
  const target = useMemo(() => new THREE.Object3D(), []);
  const A = new THREE.Vector3(...(from as [number, number, number])), B = new THREE.Vector3(...(to as [number, number, number])); const d = A.clone().sub(B); const H = d.length();
  mat.uniforms.op.value = (o.opacity ?? 0.3) * i;
  target.position.copy(B);
  if (i <= 0.002) return null;
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()); const R = o.radius ?? 0.9;
  return (
    <group>
      <mesh position={A.clone().add(B).multiplyScalar(0.5)} quaternion={q} material={mat} renderOrder={12}><cylinderGeometry args={[o.r0 ?? 0.09, R, H, 44, 1, true]} /></mesh>
      {o.light ? <><primitive object={target} /><spotLight position={A} target={target} color={o.color ?? '#dbe8ff'} intensity={o.light * i} angle={Math.atan((R * (o.spread ?? 1.05)) / H)} penumbra={o.penumbra ?? 0.45} decay={2} distance={0} castShadow={!!o.shadow} shadow-mapSize={[1024, 1024]} shadow-bias={-0.0006} shadow-normalBias={0.02} /></> : null}
    </group>
  );
};
export const BgHaze: React.FC<{ o: O }> = ({ o }) => {
  const fr = useCurrentFrame() + (o.t0 ?? 0); const t = fr / 30; const amt = sample<number>(o.keys, 'i', useCurrentFrame(), 1);
  const [bx, by, bz] = o.box ?? [8, 1.2, 8], c = o.center ?? [0, 0, 0], n = o.count ?? 26, dr = o.drift ?? 0.12;
  const tex = glowTex();
  return (
    <group>
      {Array.from({ length: n }, (_, k) => {
        const u = (((hr(k) + (t * dr) / bx) % 1) + 1) % 1; const edge = Math.sin(Math.PI * u);
        const sz = (o.size ?? 2.4) * (0.65 + 0.7 * hr(k + 3));
        return <sprite key={k} renderOrder={11} position={[c[0] + (u - 0.5) * bx, c[1] + hr(k + 1) * by + 0.08 * Math.sin(t * 0.6 + k), c[2] + (hr(k + 2) - 0.5) * bz]} scale={[sz, sz * 0.62, 1]}>
          <spriteMaterial map={tex} color={o.color ?? '#7f9be0'} transparent depthWrite={false} opacity={(o.opacity ?? 0.16) * edge * amt} fog={false} rotation={hr(k + 4) * 6} blending={o.additive === false ? THREE.NormalBlending : THREE.AdditiveBlending} />
        </sprite>;
      })}
    </group>
  );
};
export const BgDust: React.FC<{ o: O }> = ({ o }) => {
  const t = (useCurrentFrame() - (o.at ?? 0)) / 30; const D = o.dur ?? 1.3; if (t < 0 || t > D) return null;
  const n = o.count ?? 26, S = o.size ?? 0.5, R = o.radius ?? 1.4, [w, d] = o.base ?? [1.4, 0.4]; const e = 1 - Math.pow(1 - t / D, 3); const tex = glowTex();
  return (
    <group position={o.pos}>
      {Array.from({ length: n }, (_, k) => {
        const a = ((k + hr(k)) / n) * Math.PI * 2; const v = 0.55 + 0.6 * hr(k + 5);
        const x = Math.cos(a) * (w / 2 + R * e * v), z = Math.sin(a) * (d / 2 + R * 0.7 * e * v); const s = S * (0.4 + 1.1 * e) * (0.7 + 0.6 * hr(k + 2));
        return <sprite key={k} position={[x, 0.06 + s * 0.28 + 0.18 * e * hr(k + 7), z]} scale={[s, s * 0.8, 1]}><spriteMaterial map={tex} color={o.color ?? '#aebbe0'} transparent depthWrite={false} opacity={(o.opacity ?? 0.5) * Math.pow(1 - t / D, 1.4)} /></sprite>;
      })}
      {Array.from({ length: o.chips ?? 10 }, (_, k) => {
        const a = hr(k + 31) * 6.283, v = 1.2 + 2.2 * hr(k + 32), vy = 1.6 + 2.0 * hr(k + 33); const y = Math.max(0.02, vy * t - 4.9 * t * t);
        const h = Math.min(t, vy / 4.9); return <mesh key={`c${k}`} position={[Math.cos(a) * (w / 2 + v * h), y, Math.sin(a) * (d / 2 + v * h * 0.6)]} rotation={[h * 9 * hr(k), h * 7, k]} castShadow><boxGeometry args={[0.035, 0.022, 0.028]} /><Mat c="#8390b4" /></mesh>;
      })}
    </group>
  );
};

// ------------------------------------------------------------------ 3D text
type GShape = { shape: THREE.Shape; x: number };
const area = (c: number[]) => { let a = 0; for (let i = 0; i < c.length; i += 2) { const j = (i + 2) % c.length; a += c[i] * c[j + 1] - c[j] * c[i + 1]; } return a / 2; };
const inside = (x: number, y: number, c: number[]) => { let r = false; for (let i = 0, j = c.length - 2; i < c.length; j = i, i += 2) if ((c[i + 1] > y) !== (c[j + 1] > y) && x < ((c[j] - c[i]) * (y - c[i + 1])) / (c[j + 1] - c[i + 1]) + c[i]) r = !r; return r; };
/** glyph shapes for one centred line, cap height = size, baseline y = 0 */
function lineShapes(text: string, size: number, track = 0.03): { shapes: GShape[]; width: number } {
  let x = 0; const out: GShape[] = [];
  for (const ch of text.toUpperCase()) {
    if (ch === ' ') { x += 0.42; continue; }
    const g = GLYPHS[ch]; if (!g) continue;
    const outer = g[1].filter((c) => area(c) < 0), holes = g[1].filter((c) => area(c) > 0);
    for (const c of outer) {
      const s = new THREE.Shape(); for (let i = 0; i < c.length; i += 2) (i ? s.lineTo : s.moveTo).call(s, (c[i] + x) * size, c[i + 1] * size); s.closePath();
      for (const h of holes) if (inside(h[0], h[1], c)) { const p = new THREE.Path(); for (let i = 0; i < h.length; i += 2) (i ? p.lineTo : p.moveTo).call(p, (h[i] + x) * size, h[i + 1] * size); p.closePath(); s.holes.push(p); }
      out.push({ shape: s, x: (x + g[0] / 2) * size });
    }
    x += g[0] + track;
  }
  return { shapes: out, width: (x - track) * size };
}
const textGeo = (text: string, size: number, depth: number) => {
  const { shapes, width } = lineShapes(text, size);
  const b = Math.min(0.02, size * 0.035);
  const g = new THREE.ExtrudeGeometry(shapes.map((s) => s.shape), { depth, bevelEnabled: true, bevelThickness: b, bevelSize: b * 0.7, bevelSegments: 2, curveSegments: 4 });
  g.translate(-width / 2, 0, -depth / 2); return { g, width };
};
/** clip a convex polygon by a convex cell (both CCW) */
const clip = (poly: number[][], cell: number[][]) => {
  let out = poly;
  for (let i = 0; i < cell.length && out.length; i++) {
    const a = cell[i], b = cell[(i + 1) % cell.length]; const S = (p: number[]) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]); const inp = out; out = [];
    for (let k = 0; k < inp.length; k++) { const p = inp[k], q = inp[(k + 1) % inp.length], sp = S(p), sq = S(q); if (sp >= 0) out.push(p); if (sp >= 0 !== sq >= 0) { const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } }
  }
  return out;
};
/** break the text into jagged convex-cell fragments (real glyph pieces) */
const shards = (text: string, size: number, depth: number, cell: number) => {
  const { shapes, width } = lineShapes(text, size); const tris: number[][][] = [];
  for (const { shape } of shapes) {
    const e = shape.extractPoints(3); const ct = e.shape, hs = e.holes;
    if (THREE.ShapeUtils.isClockWise(ct)) ct.reverse(); hs.forEach((h) => { if (!THREE.ShapeUtils.isClockWise(h)) h.reverse(); });
    const vs = [...ct, ...hs.flat()];
    for (const t of THREE.ShapeUtils.triangulateShape(ct, hs)) { const p = t.map((i) => [vs[i].x - width / 2, vs[i].y]); const A = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[1][1] - p[0][1]) * (p[2][0] - p[0][0]); tris.push(A < 0 ? [p[0], p[2], p[1]] : p); }
  }
  const nx = Math.ceil(width / cell) + 1, ny = Math.ceil(size / cell) + 1;
  const V = (i: number, j: number) => [-width / 2 - cell * 0.3 + (i + (hr(i * 13 + j * 7) - 0.5) * 0.7) * cell, -cell * 0.3 + (j + (hr(i * 5 + j * 17 + 3) - 0.5) * 0.7) * cell];
  const out: Array<{ g: THREE.BufferGeometry; c: number[] }> = [];
  for (let i = -1; i < nx + 1; i++) for (let j = -1; j < ny + 1; j++) {
    const q = [V(i, j), V(i + 1, j), V(i + 1, j + 1), V(i, j + 1)]; const cells = hr(i * 3 + j) > 0.5 ? [[q[0], q[1], q[2]], [q[0], q[2], q[3]]] : [[q[0], q[1], q[3]], [q[1], q[2], q[3]]];
    for (const cl of cells) {
      const pos: number[] = []; let cx = 0, cy = 0, n = 0;
      for (const t of tris) {
        const p = clip(t, cl); if (p.length < 3) continue;
        const z0 = -depth / 2, z1 = depth / 2;
        for (let k = 1; k < p.length - 1; k++) { pos.push(...p[0], z1, ...p[k], z1, ...p[k + 1], z1, ...p[0], z0, ...p[k + 1], z0, ...p[k], z0); }
        for (let k = 0; k < p.length; k++) { const a = p[k], b = p[(k + 1) % p.length]; pos.push(...a, z0, ...b, z0, ...b, z1, ...a, z0, ...b, z1, ...a, z1); cx += a[0]; cy += a[1]; n++; }
      }
      if (!n) continue; cx /= n; cy /= n;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.translate(-cx, -cy, 0); g.computeVertexNormals(); out.push({ g, c: [cx, cy] });
    }
  }
  return out;
};
export const BgText: React.FC<{ o: O }> = ({ o }) => {
  const f = useCurrentFrame(); const size = o.size ?? 0.5, depth = o.depth ?? 0.16;
  const geo = useMemo(() => textGeo(o.text, size, depth), [o.text, size, depth]);
  const sh = o.shatter as { at: number; hit: number[]; power?: number; floor?: number; cell?: number; dir?: number[] } | undefined;
  const parts = useMemo(() => (sh ? shards(o.text, size, depth, sh.cell ?? size * 0.42) : []), [o.text, size, depth, !!sh]);
  const face = useMemo(() => new THREE.MeshStandardMaterial({ color: o.color ?? '#FFD447', roughness: 0.42, metalness: 0.15, emissive: new THREE.Color(o.color ?? '#FFD447'), emissiveIntensity: o.glow ?? 0.22, side: THREE.DoubleSide }), [o.color, o.glow]);
  const side = useMemo(() => new THREE.MeshStandardMaterial({ color: o.side ?? '#9A5B12', roughness: 0.5, metalness: 0.2, emissive: new THREE.Color(o.side ?? '#9A5B12'), emissiveIntensity: 0.12 }), [o.side]);
  const pos = sample<number[]>(o.keys, 'pos', f, [0, 0, 0]), rot = sample<number[]>(o.keys, 'rot', f, [0, 0, 0]), sc = sample<number>(o.keys, 'scale', f, 1);
  if (sample<number>(o.keys, 'visible', f, 1) < 0.5) return null;
  const t = sh ? (f - sh.at) / 30 : -1;
  return (
    <group position={pos as any} rotation={rad(rot)} scale={sc}>
      {t < 0 ? (
        <>
          <mesh geometry={geo.g} material={[face, side]} castShadow receiveShadow />
          {(o.chains ?? []).map((x: number, i: number) => <Rod key={i} a={[x, size * 0.98, 0]} b={[x, size + (o.chainLen ?? 1.2), 0]} r={0.012} c="#9aa4ba" m={0.7} />)}
        </>
      ) : parts.map(({ g, c }, k) => {
        // hit = impact point in text space [x, y]; pieces near it leave faster; ballistic, then rest on `floor`
        const dx = c[0] - sh!.hit[0], dy = c[1] - sh!.hit[1], r = Math.hypot(dx, dy) + 0.08; const P = (sh!.power ?? 3) / (0.45 + r); const D = sh!.dir ?? [0, 0.3, -1];
        const vx = (dx / r) * P * (0.5 + 0.6 * hr(k)) + D[0] * P * 0.6, vy = (dy / r) * P * 0.5 + (0.6 + 1.6 * hr(k + 1)) + D[1] * P, vz = D[2] * P * (0.3 + 0.8 * hr(k + 2)) + (hr(k + 3) - 0.35) * 2.0;
        const fl = (sh!.floor ?? -9) + 0.04; const y0 = c[1]; const g0 = 7.5; const tl = (vy + Math.sqrt(Math.max(0, vy * vy + 2 * g0 * (y0 - fl)))) / g0;
        const ta = Math.min(t, tl), sl = t > tl ? (1 - Math.exp(-4 * (t - tl))) * 0.12 : 0; const w = [6 * (hr(k + 4) - 0.5), 8 * (hr(k + 5) - 0.5), 9 * (hr(k + 6) - 0.5)];
        return <mesh key={k} geometry={g} material={hr(k + 9) > 0.18 ? face : side} position={[c[0] + vx * (ta + sl), y0 + vy * ta - 0.5 * g0 * ta * ta, vz * (ta + sl)]} rotation={[w[0] * ta, w[1] * ta, w[2] * ta]} castShadow />;
      })}
    </group>
  );
};

// ------------------------------------------------------------------ number block
export const Skull: React.FC<{ s?: number }> = ({ s = 1 }) => (
  <group scale={s}>
    <Sp s={[0.5, 0.46, 0.3]} p={[0, 0.16, 0]} c="#F6F1E4" r={0.6} e="#F6F1E4" ei={0.18} />
    <Bx s={[0.5, 0.34, 0.3]} p={[0, -0.28, 0.02]} c="#F6F1E4" r={0.6} e="#F6F1E4" ei={0.18} />
    {[-1, 1].map((q) => <Sp key={q} s={[0.14, 0.155, 0.08]} p={[q * 0.2, 0.1, 0.25]} c="#17070a" r={0.9} />)}
    <Sp s={[0.05, 0.08, 0.05]} p={[0, -0.09, 0.29]} c="#17070a" />
    {[-0.12, 0, 0.12].map((x) => <Bx key={x} s={[0.022, 0.2, 0.02]} p={[x, -0.36, 0.175]} c="#17070a" />)}
  </group>
);
export const BgBlock: React.FC<{ o: O }> = ({ o }) => {
  const f = useCurrentFrame(); const [w, h, d] = o.size;
  const base = useMemo(() => new RoundedBoxGeometry(w, h, d, 4, Math.min(w, h, d) * 0.09), [w, h, d]);
  const big = o.big ?? h * 0.46, sm = o.small ?? h * 0.2;
  const T1 = useMemo(() => textGeo(o.num, big, 0.05), [o.num, big]), T2 = useMemo(() => textGeo(o.label, sm, 0.04), [o.label, sm]);
  const pos = sample<number[]>(o.keys, 'pos', f, [0, 0, 0]), rot = sample<number[]>(o.keys, 'rot', f, [0, 0, 0]), sc = sample<number>(o.keys, 'scale', f, 1);
  if (sample<number>(o.keys, 'visible', f, 1) < 0.5 || sc < 0.001) return null;
  const tot = big + sm + h * 0.1, y1 = tot / 2 - big, y2 = -tot / 2; const sx = (o.skull ? w * 0.13 : 0) + (o.tx ?? 0);
  const txt = <meshStandardMaterial color={o.fg ?? '#FFF6DA'} emissive={o.fg ?? '#FFF6DA'} emissiveIntensity={0.55} roughness={0.5} />;
  return (
    <group position={pos as any} rotation={rad(rot)} scale={sc}>
      <mesh geometry={base} castShadow receiveShadow><meshStandardMaterial color={o.color ?? '#23407F'} roughness={0.55} metalness={0.12} /></mesh>
      <mesh scale={[1.012, 1.018, 1.018]} geometry={base}><meshBasicMaterial color="#070b18" side={THREE.BackSide} /></mesh>
      {/* front frame lines */}
      {[h / 2 - 0.045, -h / 2 + 0.045].map((y, i) => <Bx key={i} s={[w * 0.9, 0.016, 0.012]} p={[0, y, d / 2]} c={o.trim ?? '#E0B23A'} r={0.4} m={0.4} />)}
      <mesh geometry={T1.g} position={[sx, y1, d / 2 + 0.015]} castShadow>{txt}</mesh>
      <mesh geometry={T2.g} position={[sx, y2, d / 2 + 0.012]} castShadow>{txt}</mesh>
      {o.skull && <group position={[-w * 0.33, 0.0, d / 2 + 0.0]}><Skull s={h * 0.4} /></group>}
    </group>
  );
};

// ------------------------------------------------------------------ kick pad
export const BgPad: React.FC<{ o: O }> = ({ o }) => {
  const f = useCurrentFrame(); const base = o.pos as number[]; const h = o.h ?? 1.0;
  const bend = sample<number>(o.keys, 'bend', f, 0); const p = sample<number[]>(o.keys, 'pad', f, [base[0], base[1] + h, base[2]]), r = sample<number[]>(o.keys, 'padRot', f, [0, o.yaw ?? 0, 0]);
  const vis = sample<number>(o.keys, 'visible', f, 1);
  const g = useMemo(() => new RoundedBoxGeometry(0.34, 0.62, 0.16, 4, 0.06), []);
  if (vis < 0.5) return null; // pad + stand hidden together (before the cut to the wide shot)
  return (
    <group>
      <group position={base as any}>
        <Cy r0={0.3} r1={0.25} h={0.12} p={[0, 0.06, 0]} c="#20283f" r={0.5} />
        <group rotation={[0, (o.yaw ?? 0) * DEG, 0]}><group rotation={[bend * DEG, 0, 0]}><Cy r0={0.035} h={h - 0.1} p={[0, h / 2, -0.06]} c="#aeb6c8" r={0.3} m={0.8} /><Bx s={[0.2, 0.05, 0.05]} p={[0, h - 0.08, -0.06]} c="#39435e" /></group></group>
      </group>
      {vis > 0.5 && (
        <group position={p as any} rotation={rad(r)}>
          <mesh geometry={g} castShadow receiveShadow><Mat c="#1b1d28" r={0.5} /></mesh>
          <Bx s={[0.27, 0.54, 0.02]} p={[0, 0, 0.08]} c="#D8262E" r={0.45} />
          <Cy r0={0.09} h={0.012} p={[0, 0, 0.092]} rot={[90, 0, 0]} c="#F6F1E4" r={0.5} /><Cy r0={0.055} h={0.014} p={[0, 0, 0.094]} rot={[90, 0, 0]} c="#D8262E" r={0.5} />
          {[-0.18, 0.18].map((y) => <Bx key={y} s={[0.36, 0.05, 0.175]} p={[0, y, 0]} c="#3b4157" r={0.7} />)}
        </group>
      )}
    </group>
  );
};

// ------------------------------------------------------------------ street corner (look bengis_street)
const brickTex = () => ctex('bgbrick', 1024, 1024, (g, w, h) => {
  g.fillStyle = '#5b3a34'; g.fillRect(0, 0, w, h); const bw = 128, bh = 46;
  for (let r = 0; r * bh < h; r++) for (let c = -1; c * bw < w; c++) { const k = r * 31 + c; const v = hr(k); g.fillStyle = `rgb(${150 + v * 38},${78 + v * 26},${58 + v * 22})`; g.fillRect(c * bw + (r % 2 ? bw / 2 : 0) + 4, r * bh + 4, bw - 8, bh - 8); g.fillStyle = 'rgba(255,220,180,0.10)'; g.fillRect(c * bw + (r % 2 ? bw / 2 : 0) + 4, r * bh + 4, bw - 8, 6); }
});
const shutterTex = () => ctex('bgshutter', 512, 512, (g, w, h) => { for (let y = 0; y < h; y += 32) { const gr = g.createLinearGradient(0, y, 0, y + 32); gr.addColorStop(0, '#4fa39c'); gr.addColorStop(0.6, '#33807a'); gr.addColorStop(1, '#1f5450'); g.fillStyle = gr; g.fillRect(0, y, w, 32); } });
const posterTex = (k: string, a: string, b: string, bg: string, fg: string) => ctex(`bgposter${k}`, 384, 540, (g, w, h) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 10; g.strokeRect(16, 16, w - 32, h - 32); g.fillStyle = fg;
  fitText(g, a, w / 2, h * 0.17, w * 0.8, 70); fitText(g, b, w / 2, h * 0.86, w * 0.8, 58);
  // generic boxing-glove shape
  g.beginPath(); g.ellipse(w * 0.5, h * 0.46, w * 0.23, h * 0.16, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(w * 0.29, h * 0.5, w * 0.08, h * 0.08, 0.3, 0, 7); g.fill(); g.fillRect(w * 0.35, h * 0.58, w * 0.3, h * 0.12);
  g.fillStyle = bg; g.fillRect(w * 0.35, h * 0.61, w * 0.3, 8);
});
export const BgStreet: React.FC<{ o: O }> = () => {
  const f = useCurrentFrame(); const br = brickTex(); br.wrapS = br.wrapT = THREE.RepeatWrapping; br.repeat.set(2.6, 1.3); const W = -1.7;
  return (
    <group>
      {/* asphalt, curb, pavement */}
      <Bx s={[16, 0.1, 6]} p={[0, -0.2, 4.2]} c="#3a3d4a" r={0.95} /><Bx s={[16, 0.18, 0.18]} p={[0, -0.09, 1.25]} c="#c9c4b6" r={0.9} />
      <Bx s={[16, 0.18, 3.1]} p={[0, -0.095, -0.35]} c="#a79d90" r={0.95} />
      {Array.from({ length: 12 }, (_, k) => <Bx key={k} s={[0.012, 0.004, 3]} p={[-5.5 + k, -0.002, -0.35]} c="#7d7468" sh={false} />)}
      {[-1.1, -0.1, 0.9].map((z) => <Bx key={z} s={[16, 0.004, 0.012]} p={[0, -0.002, z]} c="#7d7468" sh={false} />)}
      {/* wall */}
      <mesh position={[0, 1.75, W - 0.1]} receiveShadow><boxGeometry args={[14, 3.6, 0.2]} /><meshStandardMaterial map={br} roughness={0.95} /></mesh>
      <Bx s={[14, 0.35, 0.24]} p={[0, 0.17, W - 0.08]} c="#4a4550" /><Bx s={[14.2, 0.12, 0.36]} p={[0, 3.58, W - 0.06]} c="#d8c8a8" />
      {/* rolling door + awning */}
      <Pl s={[2.1, 2.25]} p={[-0.95, 1.12, W + 0.02]} map={shutterTex()} r={0.55} m={0.2} /><Bx s={[2.26, 0.2, 0.12]} p={[-0.95, 2.32, W + 0.05]} c="#1f5450" />
      {[-2.05, 0.15].map((x) => <Bx key={x} s={[0.08, 2.3, 0.08]} p={[x, 1.14, W + 0.04]} c="#1f5450" />)}
      {Array.from({ length: 9 }, (_, k) => <Bx key={k} s={[0.27, 0.03, 0.8]} p={[-2.03 + k * 0.27, 2.62, W + 0.42]} rot={[18, 0, 0]} c={k % 2 ? '#F4E8D0' : '#E8602E'} r={0.8} />)}
      {Array.from({ length: 9 }, (_, k) => <Bx key={`v${k}`} s={[0.27, 0.16, 0.02]} p={[-2.03 + k * 0.27, 2.43, W + 0.8]} c={k % 2 ? '#F4E8D0' : '#E8602E'} r={0.8} />)}
      {/* posters */}
      <Pl s={[0.62, 0.87]} p={[0.78, 1.7, W + 0.012]} rot={[0, 0, 2]} map={posterTex('a', 'MALAM INI', 'DARI TIMUR', '#F0B52E', '#1b1626')} r={0.9} />
      <Pl s={[0.62, 0.87]} p={[1.47, 1.62, W + 0.012]} rot={[0, 0, -3]} map={posterTex('b', 'BENGIS', 'JUMAT MALAM', '#C2322B', '#FBEFD2')} r={0.9} />
      <Pl s={[0.62, 0.87]} p={[2.2, 1.7, W + 0.012]} rot={[0, 0, 1]} map={posterTex('a', 'MALAM INI', 'DARI TIMUR', '#F0B52E', '#1b1626')} r={0.9} />
      {/* wall lamp */}
      <Rod a={[0.45, 2.75, W]} b={[0.45, 2.85, W + 0.45]} r={0.018} c="#22242e" m={0.6} /><mesh position={[0.45, 2.78, W + 0.45]}><coneGeometry args={[0.16, 0.16, 20, 1, true]} /><Mat c="#22242e" ds /></mesh>
      <Sp s={0.06} p={[0.45, 2.72, W + 0.45]} c="#fff" e="#ffd99a" ei={2} sh={false} /><Halo pos={[0.45, 2.7, W + 0.5]} size={1.1} color="#ffc070" opacity={0.6} />
      {/* bunting */}
      {Array.from({ length: 19 }, (_, k) => { const x = -4 + k * 0.45, y = 3.2 - 0.35 * Math.sin((((x + 4) % 4) / 4) * Math.PI); return <mesh key={k} position={[x, y - 0.12, 0.2]} rotation={[0.12 * Math.sin(f / 14 + k), 0, Math.PI]}><coneGeometry args={[0.11, 0.24, 3]} /><Mat c={['#E5484D', '#F2C94C', '#2E9E8F', '#F4E8D0'][k % 4]} r={0.9} /></mesh>; })}
      {/* crates + pot */}
      {[[1.55, 0], [1.55, 0.3], [2.05, 0]].map(([x, y], k) => <group key={k} position={[x, y, -1.25]}><Bx s={[0.46, 0.28, 0.34]} p={[0, 0.145, 0]} c={k === 1 ? '#D9A13A' : '#B3402E'} r={0.7} />{[-0.06, 0.06].map((q) => <Bx key={q} s={[0.36, 0.05, 0.35]} p={[0, 0.145 + q, 0]} c="#5a2a20" />)}</group>)}
    </group>
  );
};

// ------------------------------------------------------------------ locker room with a swinging lamp
const tileTex = (a: string, b: string, k: string) => ctex(`bgtile${k}`, 512, 512, (g, w) => { g.fillStyle = b; g.fillRect(0, 0, w, w); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = a; g.globalAlpha = 0.86 + 0.14 * hr(i * 7 + j); g.fillRect(i * 128 + 3, j * 128 + 3, 122, 122); } g.globalAlpha = 1; });
export const BgLocker: React.FC<{ o: O }> = ({ o }) => {
  const f = useCurrentFrame(); const sw = sample<number>(o.keys, 'swing', f, 0); // amplitude in deg
  const a = sw * Math.sin(((f + (o.t0 ?? 0)) / 30) * 3.1) * DEG; const lx = 0.05, lz = o.lampZ ?? -2.2, L = 0.75, top = 3.0;
  const lp = [lx + Math.sin(a) * L, top - Math.cos(a) * L, lz];
  const ft = tileTex('#6f8792', '#4c5f68', 'f'); ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(3, 6);
  const wt = tileTex('#a9c4c2', '#7d9896', 'w'); wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.repeat.set(3, 2);
  return (
    <group>
      <Pl s={[4.4, 11]} p={[0, 0, -1.5]} rot={[-90, 0, 0]} map={ft} r={0.35} m={0.05} />
      <Pl s={[4.4, 3]} p={[0, 1.5, -4.6]} map={wt} r={0.5} /><Pl s={[4.4, 11]} p={[0, 3, -1.5]} rot={[90, 0, 0]} c="#46555c" />
      {[-1, 1].map((s) => <Pl key={s} s={[11, 3]} p={[s * 2.2, 1.5, -1.5]} rot={[0, -s * 90, 0]} c="#6f8a8b" />)}
      {/* door + exit sign at the back */}
      <Bx s={[1.0, 2.15, 0.06]} p={[0.3, 1.07, -4.56]} c="#8a4632" r={0.7} /><Bx s={[1.14, 0.08, 0.1]} p={[0.3, 2.19, -4.55]} c="#3a2a26" /><Sp s={0.04} p={[-0.08, 1.05, -4.5]} c="#d9b45a" m={0.7} r={0.3} />
      <Pl s={[0.6, 0.2]} p={[0.3, 2.42, -4.55]} map={ctex('bgexit', 384, 128, (g, w, h) => { g.fillStyle = '#0c5a34'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8fff0'; fitText(g, 'KELUAR', w / 2, h / 2 + 4, w * 0.8, 80); })} e="#ffffff" ei={0.8} />
      {/* lockers left + right */}
      {[-1, 1].map((s) => Array.from({ length: s < 0 ? 8 : 6 }, (_, k) => (
        <group key={`${s}${k}`} position={[s * 1.2, 0, -4.2 + k * 0.62]}>
          <Bx s={[0.6, 2.05, 0.58]} p={[0, 1.1, 0]} c={k % 3 === 1 ? '#2f6f93' : '#285a7c'} r={0.45} m={0.35} />
          {[0, 1, 2].map((q) => <Bx key={q} s={[0.012, 0.016, 0.26]} p={[-s * 0.304, 1.86 - q * 0.06, 0]} c="#12304a" sh={false} />)}
          <Bx s={[0.03, 0.14, 0.03]} p={[-s * 0.31, 1.12, 0.2]} c="#cfd6dd" m={0.7} r={0.3} /><Bx s={[0.62, 0.08, 0.6]} p={[0, 0.04, 0]} c="#17242f" />
        </group>
      )))}
      {/* bench with towel and gloves */}
      <Bx s={[0.34, 0.05, 1.7]} p={[-0.68, 0.46, -3.0]} c="#b98350" r={0.7} />{[-3.6, -2.2].map((z) => <Bx key={z} s={[0.3, 0.44, 0.05]} p={[-0.68, 0.22, z]} c="#3a4450" m={0.5} r={0.4} />)}
      <Bx s={[0.4, 0.02, 0.42]} p={[-0.68, 0.495, -2.6]} c="#f0ece0" /><Bx s={[0.02, 0.24, 0.42]} p={[-0.5, 0.39, -2.6]} c="#f0ece0" />
      {[0, 0.2].map((q) => <Sp key={q} s={[0.085, 0.08, 0.11]} p={[-0.68, 0.56, -3.15 - q]} c="#C8161E" r={0.4} />)}
      {/* heavy bag in the foreground (right) */}
      {o.bag !== false && <group position={o.bag ?? [0.95, 0, 0.9]}><Cy r0={0.23} h={1.25} p={[0, 1.42, 0]} c="#7c1f22" r={0.5} seg={32} />{[0.95, 1.9].map((y) => <Cy key={y} r0={0.234} h={0.05} p={[0, y, 0]} c="#1b1d24" seg={32} />)}{[0, 1, 2, 3].map((q) => <Rod key={q} a={[0.2 * Math.cos(q * 1.571), 2.04, 0.2 * Math.sin(q * 1.571)]} b={[0, 2.5, 0]} r={0.01} c="#b8bec8" m={0.7} />)}<Rod a={[0, 2.5, 0]} b={[0, 3, 0]} r={0.015} c="#b8bec8" m={0.7} /></group>}
      {/* swinging lamp */}
      <Rod a={[lx, top, lz]} b={lp} r={0.01} c="#1a1c22" />
      <group position={lp as any} rotation={[0, 0, a]}><mesh position={[0, -0.02, 0]} castShadow><cylinderGeometry args={[0.05, 0.24, 0.17, 26, 1, true]} /><Mat c="#2c5b4d" ds r={0.4} /></mesh><Sp s={0.065} p={[0, -0.09, 0]} c="#fff" e="#ffe2a8" ei={2.4} sh={false} /></group>
      <Halo pos={[lp[0], lp[1] - 0.1, lp[2]]} size={1.5} color="#ffd089" opacity={0.65} />
      <pointLight position={[lp[0], lp[1] - 0.16, lp[2]]} color="#ffd8a0" intensity={o.light ?? 9} distance={12} decay={1.7} castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.003} />
    </group>
  );
};

// ------------------------------------------------------------------ press conference
const backdropTex = () => ctex('bgbackdrop', 1400, 1000, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#15224a'); gr.addColorStop(1, '#0c1430'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) { const x = (c + (r % 2 ? 0.5 : 0)) * 300 + 60, y = r * 146 + 74; const k = (r + c) % 3; g.fillStyle = k === 0 ? '#E0B23A' : k === 1 ? 'rgba(255,255,255,0.88)' : '#5f86e8'; fitText(g, k === 0 ? 'BENGIS' : k === 1 ? 'DARI TIMUR' : 'KELAS 57', x, y, 220, 50); }
});
const Reporter: React.FC<{ p: number[]; k: number; cam?: 'phone' | 'camera' | 'mic' }> = ({ p, k, cam }) => {
  const f = useCurrentFrame(); const y = 0.012 * Math.sin(f / 15 + k * 2);
  const c = ['#1a2036', '#231c30', '#1c2a34', '#20243a'][k % 4];
  return (
    <group position={[p[0], p[1] + y, p[2]]}>
      <Sp s={[0.2, 0.215, 0.2]} p={[0, 0, 0]} c="#17131a" r={0.95} /><mesh position={[0, -0.47, 0]} scale={[0.31, 0.24, 0.2]} geometry={G_CAP}><Mat c={c} r={0.95} /></mesh>
      {cam === 'phone' && <group position={[0.3, 0.2, -0.1]} rotation={[0.1, 0, 0.06]}><Bx s={[0.15, 0.28, 0.016]} p={[0, 0, 0]} c="#0e1016" /><Pl s={[0.13, 0.25]} p={[0, 0, 0.0095]} c="#28406e" e="#3b5fae" ei={0.7} /><Cy r0={0.05} h={0.4} p={[0.02, -0.33, 0.03]} c={c} /></group>}
      {cam === 'camera' && <group position={[-0.24, 0.12, -0.16]}><Bx s={[0.26, 0.17, 0.12]} p={[0, 0, 0]} c="#14161e" r={0.5} /><Cy r0={0.07} h={0.16} p={[0, 0, -0.13]} rot={[90, 0, 0]} c="#0c0d12" r={0.3} /><Bx s={[0.1, 0.07, 0.08]} p={[0, 0.12, 0]} c="#22252f" /></group>}
    </group>
  );
};
export const BgPress: React.FC<{ o: O }> = ({ o }) => {
  const f = useCurrentFrame(); const mics = [-0.44, -0.27, 0.34, 0.52];
  const flashes = (o.flash ?? []) as Array<[number, number, number, number]>; // [frame, x, y, z]
  return (
    <group>
      <Pl s={[9, 8]} p={[0, 0, 0]} rot={[-90, 0, 0]} c="#3a2432" r={0.95} /><Pl s={[9, 4]} p={[0, 2, -1.75]} c="#28324e" />
      <Pl s={[3.5, 2.5]} p={[0, 1.4, -1.5]} map={backdropTex()} r={0.7} e="#ffffff" ei={0.14} />
      {[[-1.77, 1.4, 0.04, 2.58], [1.77, 1.4, 0.04, 2.58]].map(([x, y, w, h], i) => <Bx key={i} s={[w, h, 0.05]} p={[x, y, -1.49]} c="#c9ced8" m={0.6} r={0.35} />)}<Bx s={[3.58, 0.04, 0.05]} p={[0, 2.67, -1.49]} c="#c9ced8" m={0.6} r={0.35} />
      {[-1, 1].map((s) => <group key={s} position={[s * 1.38, 0, -1.1]}><Cy r0={0.16} r1={0.2} h={0.34} p={[0, 0.17, 0]} c="#d9d4c8" />{Array.from({ length: 11 }, (_, k) => { const a = k * 2.4, t = 0.35 + 0.3 * hr(k); return <mesh key={k} position={[Math.cos(a) * 0.13, 0.62 + 0.22 * hr(k + 4), Math.sin(a) * 0.1]} rotation={[Math.sin(a) * t, 0, -Math.cos(a) * t]} scale={[0.075, 0.34, 0.03]} castShadow><sphereGeometry args={[1, 10, 8]} /><Mat c={k % 2 ? '#2f7d4c' : '#3f9a5c'} r={0.7} /></mesh>; })}</group>)}
      {/* table */}
      <Bx s={[2.3, 0.05, 0.74]} p={[0, 0.8, 0.5]} c="#7a1420" r={0.8} /><Bx s={[2.3, 0.79, 0.03]} p={[0, 0.4, 0.86]} c="#6a101b" r={0.9} />{Array.from({ length: 16 }, (_, k) => <Bx key={k} s={[0.022, 0.76, 0.014]} p={[-1.08 + k * 0.144, 0.39, 0.878]} c="#560c16" sh={false} />)}
      <Bx s={[2.32, 0.05, 0.02]} p={[0, 0.79, 0.875]} c="#E0B23A" r={0.5} />
      <group position={[0, 0.825, 0.76]} rotation={[-0.28, 0, 0]}><Bx s={[0.56, 0.15, 0.014]} p={[0, 0.075, 0]} c="#0f1424" /><Pl s={[0.54, 0.135]} p={[0, 0.075, 0.009]} map={ctex('bgname', 720, 180, (g, w, h) => { g.fillStyle = '#F6F1E2'; g.fillRect(0, 0, w, h); g.fillStyle = '#16204a'; fitText(g, 'SI BENGIS', w / 2, h / 2 + 6, w * 0.86, 120); })} e="#ffffff" ei={0.2} /></group>
      {mics.map((x, k) => <group key={x} position={[x, 0.825, 0.62]}><Cy r0={0.05} h={0.02} p={[0, 0.01, 0]} c="#14161e" /><Rod a={[0, 0.02, 0]} b={[-x * 0.22, 0.24, -0.12]} r={0.008} c="#2a2d38" m={0.5} /><Sp s={[0.032, 0.036, 0.032]} p={[-x * 0.22, 0.255, -0.128]} c={['#d24a2e', '#2f6fd0', '#e0b23a', '#3b3f4a'][k]} r={0.9} /></group>)}
      {[-0.78, 0.8].map((x) => <group key={x} position={[x, 0.825, 0.5]}><Cy r0={0.034} h={0.17} p={[0, 0.085, 0]} c="#bfe2f2" op={0.6} r={0.1} /><Cy r0={0.016} h={0.03} p={[0, 0.19, 0]} c="#2f6fd0" /></group>)}
      {(o.reporters ?? [[-0.62, 1.12, 2.35, 'phone'], [0.72, 1.06, 2.2, 'camera'], [1.35, 1.2, 1.9, 'phone'], [-1.35, 1.16, 1.95, 'camera']]).map((r: any, k: number) => <Reporter key={k} k={k} p={[r[0], r[1], r[2]]} cam={r[3]} />)}
      {flashes.map(([at, x, y, z], k) => { const t = f - at; const q = t < 0 || t > 5 ? 0 : 1 - t / 5; return q > 0 ? <group key={k}><Halo pos={[x, y, z]} size={1.3 * (0.6 + q)} color="#ffffff" opacity={q} fog={false} /><pointLight position={[x, y, z - 0.2]} color="#eaf2ff" intensity={14 * q} distance={7} decay={1.6} /></group> : null; })}
    </group>
  );
};

// ------------------------------------------------------------------ recording booth
const foamGeo = (() => { const g = new THREE.ConeGeometry(0.7071, 1, 4, 1); g.rotateY(Math.PI / 4); g.rotateX(Math.PI / 2); return g; })();
const pageTex = () => ctex('bgpage', 360, 500, (g, w, h) => { g.fillStyle = '#FBF8EE'; g.fillRect(0, 0, w, h); g.fillStyle = '#1b2440'; g.font = '900 40px Montserrat, sans-serif'; g.fillText('SI BENGIS', 40, 78); for (let i = 0; i < 10; i++) { g.fillStyle = i === 5 ? '#c8262e' : '#77809a'; g.fillRect(40, 120 + i * 34, 180 + hr(i) * 100, 11); } });
/** o.door = [x, width]: glass door opening in the back wall; o.wallZ */
export const BgBooth: React.FC<{ o: O }> = ({ o }) => {
  const f = useCurrentFrame(); const Z = o.wallZ ?? -1.15, [dx, dw] = o.door ?? [0.5, 0.95], H = 2.5, xl = -1.35, xr = 1.35, dh = 2.12;
  const knock = (o.knock ?? []) as number[]; const kn = knock.reduce((a, k) => a + (f >= k && f < k + 5 ? (1 - (f - k) / 5) * (f % 2 ? 1 : -1) : 0), 0);
  const foam = useMemo(() => {
    const m: THREE.Matrix4[] = [], c: string[] = []; const s = 0.15;
    const add = (x: number, y: number, k: number) => { m.push(TRS([x, y, Z + 0.075], [0, 0, 0], [s, s, 0.07])); c.push((Math.floor(k / 4) % 2) ? '#5a3f8c' : '#3d3560'); };
    for (let j = 0; j < 13; j++) for (let i = 0; i < 18; i++) { const x = xl + 0.075 + i * s, y = 0.62 + j * s; if (x > dx - dw / 2 - 0.16 && x < dx + dw / 2 + 0.16 && y < dh + 0.17) continue; if (y > H) continue; add(x, y, Math.floor(i / 4) * 4 + Math.floor(j / 4) * 4); }
    for (const sd of [-1, 1]) for (let j = 0; j < 13; j++) for (let i = 0; i < 14; i++) { m.push(TRS([sd * (1.35 - 0.035), 0.62 + j * s, Z + 0.1 + i * s], [0, -sd * Math.PI / 2, 0], [s, s, 0.07])); c.push((Math.floor(i / 4) + Math.floor(j / 4)) % 2 ? '#5a3f8c' : '#3d3560'); }
    return { m, c };
  }, [Z, dx, dw]);
  const on = 0.85 + 0.15 * Math.sin(f / 6);
  return (
    <group>
      <Pl s={[2.7, 4]} p={[0, 0, 0.8]} rot={[-90, 0, 0]} c="#54424c" r={0.95} /><Pl s={[2.7, 4]} p={[0, H, 0.8]} rot={[90, 0, 0]} c="#2a2436" />
      {[-1, 1].map((s) => <Pl key={s} s={[4, H]} p={[s * 1.35, H / 2, 0.8]} rot={[0, -s * 90, 0]} c="#4a4160" />)}
      {/* back wall in segments around the door opening */}
      <Bx s={[dx - dw / 2 - xl, H, 0.1]} p={[(xl + dx - dw / 2) / 2, H / 2, Z]} c="#4a4160" /><Bx s={[xr - dx - dw / 2, H, 0.1]} p={[(xr + dx + dw / 2) / 2, H / 2, Z]} c="#4a4160" /><Bx s={[dw, H - dh, 0.1]} p={[dx, (H + dh) / 2, Z]} c="#4a4160" />
      <Inst geo={foamGeo} mats={foam.m} colors={foam.c} shadow><meshStandardMaterial color="#ffffff" roughness={0.95} flatShading /></Inst>
      {/* glass door */}
      <group position={[kn * 0.006, 0, kn * 0.008]}>
        {[-1, 1].map((s) => <Bx key={s} s={[0.09, dh, 0.09]} p={[dx + s * (dw / 2 - 0.045), dh / 2, Z + 0.02]} c="#c98a4a" r={0.6} />)}
        <Bx s={[dw, 0.09, 0.09]} p={[dx, dh - 0.045, Z + 0.02]} c="#c98a4a" r={0.6} /><Bx s={[dw - 0.18, 0.55, 0.07]} p={[dx, 0.275, Z + 0.02]} c="#b87838" r={0.6} />
        <Pl s={[dw - 0.18, dh - 0.64]} p={[dx, 0.55 + (dh - 0.64) / 2, Z + 0.03]} c="#bfe0f0" op={0.1} r={0.1} />
        {[-0.16, 0.05].map((q, i) => <Pl key={i} s={[i ? 0.03 : 0.075, 1.35]} p={[dx + q, 1.27, Z + 0.036]} rot={[0, 0, -16]} c="#ffffff" op={0.1} />)}
        <Rod a={[dx - dw / 2 + 0.13, 0.86, Z + 0.1]} b={[dx - dw / 2 + 0.13, 1.16, Z + 0.1]} r={0.014} c="#d8dde6" m={0.8} />
      </group>
      {/* corridor behind the glass */}
      <Pl s={[4, 3]} p={[dx, 1.4, Z - 2.1]} c="#7a5c48" e="#7a5c48" ei={0.18} /><Pl s={[4, 2.2]} p={[dx, 0.001, Z - 1.1]} rot={[-90, 0, 0]} c="#6b5648" /><Bx s={[4, 0.12, 0.04]} p={[dx, 0.9, Z - 2.07]} c="#4c372c" />
      <Bx s={[0.9, 0.05, 0.2]} p={[dx, 2.6, Z - 1.2]} c="#fff" e="#fff0d0" ei={1.6} sh={false} /><pointLight position={[dx, 2.3, Z - 0.35]} color="#ffe2b8" intensity={o.hall ?? 4.5} distance={4} decay={1.6} />
      {/* on-air sign */}
      <group position={[-0.4, 2.12, Z + 0.17]}><Bx s={[0.66, 0.24, 0.08]} p={[0, 0, 0]} c="#1b1420" /><Pl s={[0.6, 0.18]} p={[0, 0, 0.043]} map={ctex('bgonair', 480, 144, (g, w, h) => { g.fillStyle = '#c4121e'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; fitText(g, 'REKAMAN', w / 2, h / 2 + 5, w * 0.84, 96); })} e="#ffffff" ei={0.75 * on} /></group><Halo pos={[-0.4, 2.12, Z + 0.24]} size={1.1} color="#ff3040" opacity={0.28 * on} />
      {/* desk */}
      <Bx s={[1.9, 0.05, 0.62]} p={[-0.1, 0.71, 0.62]} c="#a8713c" r={0.55} />{[-0.98, 0.78].map((x) => <Bx key={x} s={[0.05, 0.7, 0.55]} p={[x, 0.35, 0.62]} c="#7c4f28" />)}<Bx s={[1.76, 0.32, 0.03]} p={[-0.1, 0.52, 0.9]} c="#8f5e30" />
      {/* boom arm + microphone + pop filter, clear of the face on the left */}
      {(() => { const mx = o.mic ?? [-0.02, 1.05, 0.5]; const b = [0.72, 0.735, 0.6], e = [0.66, 1.3, 0.55]; return (
        <group>
          <Cy r0={0.05} h={0.05} p={[b[0], b[1] + 0.02, b[2]]} c="#22252f" /><Rod a={b} b={e} r={0.014} c="#3a3f4d" m={0.6} /><Rod a={e} b={[mx[0] + 0.03, mx[1] - 0.03, mx[2]]} r={0.012} c="#3a3f4d" m={0.6} /><Sp s={0.026} p={e} c="#22252f" />
          <group position={mx as any} rotation={[0.1, 0, 0]}><Cy r0={0.045} h={0.15} p={[0, 0, 0]} c="#2b2f3b" r={0.35} m={0.5} seg={28} /><Sp s={[0.045, 0.05, 0.045]} p={[0, 0.08, 0]} c="#aeb4c0" r={0.4} m={0.6} /><Cy r0={0.0465} h={0.014} p={[0, 0.045, 0]} c="#E0B23A" m={0.5} r={0.3} seg={28} />
            <mesh position={[-0.02, 0.05, -0.12]} rotation={[0, 0.2, 0]}><torusGeometry args={[0.075, 0.007, 8, 32]} /><Mat c="#14161e" /></mesh><mesh position={[-0.02, 0.05, -0.12]} rotation={[0, 0.2, 0]}><circleGeometry args={[0.073, 28]} /><Mat c="#0d0f16" op={0.45} ds /></mesh></group>
        </group>); })()}
      {/* lamp */}
      <group position={[-0.86, 0.735, 0.52]}><Cy r0={0.09} h={0.025} p={[0, 0.012, 0]} c="#c8452e" /><Rod a={[0, 0.02, 0]} b={[-0.06, 0.32, -0.02]} r={0.011} c="#c8452e" /><Rod a={[-0.06, 0.32, -0.02]} b={[0.1, 0.52, 0]} r={0.011} c="#c8452e" /><mesh position={[0.15, 0.49, 0.01]} rotation={[0, 0, 0.7]} castShadow><coneGeometry args={[0.1, 0.13, 24, 1, true]} /><Mat c="#c8452e" ds /></mesh><Sp s={0.034} p={[0.17, 0.465, 0.01]} c="#fff" e="#ffe0a0" ei={2.4} sh={false} /></group>
      <Halo pos={[-0.69, 1.2, 0.56]} size={0.5} color="#ffd08a" opacity={0.6} /><pointLight position={[-0.62, 1.12, 0.7]} color="#ffd39a" intensity={o.lamp ?? 1.5} distance={3} decay={1.6} />
      {/* page stack + mug on the desk */}
      {[0, 1, 2].map((k) => <Pl key={k} s={[0.21, 0.29]} p={[-0.5 + k * 0.014, 0.738 + k * 0.002, 0.72]} rot={[-90, 0, 8 - k * 9]} map={pageTex()} r={0.9} />)}
      <Cy r0={0.042} h={0.09} p={[0.34, 0.78, 0.78]} c="#F2C94C" r={0.4} />
    </group>
  );
};
export const BgPages: React.FC<{ o: O }> = ({ o }) => {
  const f = useCurrentFrame(); const n = o.count ?? 7; const p0 = sample<number[]>(o.keys, 'pos', f, o.pos); const pd = sample<number[]>(o.keys, 'pos', o.at, o.pos);
  const fl = o.floor ?? 0.02;
  return (
    <group>
      {Array.from({ length: n }, (_, k) => {
        const t = (f - (o.at ?? 1e9) - k * 2.2) / 30; const s = o.size ?? 1;
        if (t <= 0) return <group key={k} position={[p0[0] + k * 0.004, p0[1] + k * 0.003, p0[2] + k * 0.003]} rotation={rad([o.tilt ?? -20, o.yaw ?? 0, (k - n / 2) * 3])}><Pl s={[0.21 * s, 0.29 * s]} p={[0, 0, 0]} map={pageTex()} r={0.9} ds e="#ffffff" ei={0.12} /></group>;
        const v = 0.75 + 0.35 * hr(k), up = 0.55 * hr(k + 8); const y = Math.max(fl + k * 0.002, pd[1] + up * t * Math.exp(-2 * t) * 2 - v * t * Math.min(1, t * 2.2)); const land = y <= fl + k * 0.002 + 0.001; const w = land ? 0 : 1;
        const x = pd[0] + (hr(k + 1) - 0.5) * 1.5 * Math.min(t, 1.2) + 0.09 * Math.sin(t * 5 + k) * w, z = pd[2] + (0.05 + 0.4 * hr(k + 2)) * Math.min(t, 1.2);
        return <group key={k} position={[x, y, z]} rotation={land ? [-Math.PI / 2, 0, k * 1.3] : [-0.5 + 0.8 * Math.sin(t * 4.2 + k), 0.5 * Math.sin(t * 3 + k * 2), 0.6 * Math.cos(t * 3.4 + k)]}><Pl s={[0.21 * s, 0.29 * s]} p={[0, 0, 0]} map={pageTex()} r={0.9} ds e="#ffffff" ei={0.12} /></group>;
      })}
    </group>
  );
};

export const BENGIS_TYPES = ['bgarena', 'bgbeam', 'bghaze', 'bgdust', 'bgtext', 'bgblock', 'bgpad', 'bgstreet', 'bglocker', 'bgpress', 'bgbooth', 'bgpages'];
const MAP: Record<string, React.FC<{ o: O }>> = { bgarena: BgArena, bgbeam: BgBeam, bghaze: BgHaze, bgdust: BgDust, bgtext: BgText, bgblock: BgBlock, bgpad: BgPad, bgstreet: BgStreet, bglocker: BgLocker, bgpress: BgPress, bgbooth: BgBooth, bgpages: BgPages };
export const BengisObject: React.FC<{ o: any }> = ({ o }) => { const C = MAP[o.type]; return C ? <C o={o} /> : null; };
