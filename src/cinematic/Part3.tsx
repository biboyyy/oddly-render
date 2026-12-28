// af03 part 3 (t01-t07): frozen rain, frozen splash, frozen lightning, flying coats and the open bus door. New file on purpose, nothing shared is edited.
//   p3drops   hanging drops. o.n, center, box, r [min, max], path [[frame, x, z]] + pr (he pushes drops aside while walking), clear [[ax,ay,az,bx,by,bz,r0,r1]] free corridors, near [[x,y,z,r], ...] hand placed drops, k brightness
//   p3splash  water crown standing still around o.pos: o.R radius, o.h height, o.n tongues, o.seed, o.drops
//   p3bolt    lightning that hangs in the sky: o.a -> o.b, o.w width, o.k brightness, key k
//   p3cloth   an empty coat in the air: o.coat 'jas' | 'mantel', keys pos / rot / open 0..1 (tails), o.k scale
//   p3wipe    cloth across the whole lens (coat swap): o.coat 'jas' | 'mantel', o.ang direction in degrees (0 = to the right, 90 = up), keys a = leading edge, b = trailing edge along that direction (0..1 = the frame), covered where b < s < a
//   p3door    warm light inside the open bus door (o.pos, w, h, key k)
//   p3keep    materials of the listed colours keep their colour while the rest of the world is drained (writes alpha 0, same trick as the narrator's `keep`)
import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useCurrentFrame } from 'remotion';
import { DEG, Key, sample } from './tracks';
import { ADDA, Halo } from './Electric';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { outlineMat, toonGradient } from '../three/toon';
import { fk, worldOf } from '../three/rig';
import { World } from '../three/world';
import { Raincoat } from './Halte';

type O = { id: string; keys?: Key[]; [k: string]: any };
const V3 = THREE.Vector3, TAU = Math.PI * 2;
const hr = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const c01 = (x: number) => Math.max(0, Math.min(1, x));
const ss = (x: number) => { const t = c01(x); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// ------------------------------------------------------------------ water: dark clear body, bright edge, one hard highlight, light gathered at the bottom. Writes depth so near drops go out of focus
const WV = 'varying vec3 vn; varying vec3 vv; varying float vd; void main(){ vec4 p = vec4(position, 1.0); vec3 n = normal;\n#ifdef USE_INSTANCING\n p = instanceMatrix * p; n = mat3(instanceMatrix) * n;\n#endif\n vec4 mv = modelViewMatrix * p; vn = normalize(normalMatrix * n); vv = normalize(-mv.xyz); vd = -mv.z; gl_Position = projectionMatrix * mv; }';
const WF = 'uniform float k; uniform vec3 c; varying vec3 vn; varying vec3 vv; varying float vd; void main(){ vec3 n = normalize(vn); float nv = abs(dot(n, normalize(vv))); float rim = pow(1.0 - nv, 2.2); float hl = smoothstep(0.90, 0.965, dot(n, normalize(vec3(-0.45, 0.62, 0.64)))); float bt = smoothstep(0.25, 0.95, dot(n, normalize(vec3(0.35, -0.75, 0.45)))); float fade = smoothstep(0.28, 0.6, vd); vec3 col = c * (0.10 + 1.15 * rim + 0.55 * bt) * k + vec3(1.0, 1.0, 1.05) * hl * 1.5 * k; gl_FragColor = vec4(col, clamp(0.16 + 0.8 * rim + 0.45 * bt + hl, 0.0, 1.0) * fade); }';
const water = (c: string, k: number, side: THREE.Side = THREE.FrontSide) => new THREE.ShaderMaterial({ uniforms: { k: { value: k }, c: { value: new THREE.Color(c) } }, vertexShader: WV, fragmentShader: WF, transparent: true, depthWrite: true, side, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
/** teardrop, unit radius, point up */
const TEAR = (() => { const g = new THREE.SphereGeometry(1, 20, 16), p = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = y > 0 ? 1 - 0.55 * y * y : 1; p.setXYZ(i, p.getX(i) * k, y > 0 ? y * 1.75 : y, p.getZ(i) * k); } g.computeVertexNormals(); return g; })();
const M4 = (x: number, y: number, z: number, sx: number, sy: number, sz: number, rz = 0) => new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, rz)), new V3(sx, sy, sz));
const Insts: React.FC<{ geo: THREE.BufferGeometry; mat: THREE.Material; ms: THREE.Matrix4[]; ro?: number }> = ({ geo, mat, ms, ro = 7 }) => { const ref = useRef<THREE.InstancedMesh>(null); useLayoutEffect(() => { const m = ref.current; if (!m) return; ms.forEach((q, i) => m.setMatrixAt(i, q)); m.count = ms.length; m.instanceMatrix.needsUpdate = true; }); const cap = useMemo(() => Math.max(1, ms.length + 800), []); return <instancedMesh ref={ref} args={[geo, mat, cap]} frustumCulled={false} renderOrder={ro} />; };

const Drops: React.FC<{ o: O }> = ({ o }) => {
  const f = useCurrentFrame(), n = o.n ?? 1800, [bx, by, bz] = o.box ?? [8, 4, 8], c = o.center ?? [0, 2, 0], [r0, r1] = o.r ?? [0.0035, 0.0105], k = sample<number>(o.keys, 'k', f, o.k ?? 1);
  const mat = useMemo(() => water(o.c ?? '#a9d2ff', 1), []); mat.uniforms.k.value = k;
  const path = ((o.path ?? []) as number[][]).filter((q) => q[0] <= f), R = o.pr ?? 0.42, cl = (o.clear ?? []) as number[][], ms: THREE.Matrix4[] = [];
  const free = (x: number, y: number, z: number) => !cl.some((g) => { const dx = g[3] - g[0], dy = g[4] - g[1], dz = g[5] - g[2], t = c01(((x - g[0]) * dx + (y - g[1]) * dy + (z - g[2]) * dz) / (dx * dx + dy * dy + dz * dz)); return Math.hypot(x - g[0] - dx * t, y - g[1] - dy * t, z - g[2] - dz * t) < lerp(g[6], g[7], t); });
  for (let i = 0; i < n; i++) {
    let x = c[0] + (hr(i) - 0.5) * bx, z = c[2] + (hr(i + 0.37) - 0.5) * bz; const y = c[1] + (hr(i + 0.71) - 0.5) * by; if (y < 0.03) continue;
    let ps = 0; for (const q of path) { const dx = x - q[1], dz = z - q[2], d = Math.hypot(dx, dz), rr = R * (0.8 + 0.35 * hr(i + 5.5)); if (d < rr && y < 2.35) { const s = rr / Math.max(d, 0.02); x = q[1] + dx * s; z = q[2] + dz * s; ps = 1; } } // pushed aside, they stay where he left them
    if (!free(x, y, z)) continue;
    const r = lerp(r0, r1, Math.pow(hr(i + 2.2), 2.6)), l = r * lerp(1.0, 3.2, Math.pow(hr(i + 3.3), 2)); ms.push(M4(x, y, z, r, l, r, 0.06 + 0.12 * (hr(i + 4.4) - 0.5) + ps * 0.5 * (hr(i + 6.1) - 0.5)));
  }
  for (const [x, y, z, r] of (o.near ?? []) as number[][]) ms.push(M4(x, y, z, r, r * 1.25, r, 0.05));
  return <Insts geo={TEAR} mat={mat} ms={ms} />;
};

/** tapered water tongue along a curve, round blob at the tip */
const tongue = (P: number[][], r: (t: number) => number) => { const cv = new THREE.CatmullRomCurve3(P.map((p) => new V3(p[0], p[1], p[2]))), N = 26, fr = cv.computeFrenetFrames(N), V: number[] = [], I: number[] = [], S = 12; for (let j = 0; j <= N; j++) { const p = cv.getPoint(j / N), w = r(j / N); for (let i = 0; i <= S; i++) { const a = (i / S) * TAU, u = fr.normals[j], v = fr.binormals[j]; V.push(p.x + (u.x * Math.cos(a) + v.x * Math.sin(a)) * w, p.y + (u.y * Math.cos(a) + v.y * Math.sin(a)) * w, p.z + (u.z * Math.cos(a) + v.z * Math.sin(a)) * w); if (j < N && i < S) { const q = j * (S + 1) + i, b = q + S + 1; I.push(q, q + 1, b, b, q + 1, b + 1); } } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setIndex(I); g.computeVertexNormals(); return g; };
const Splash: React.FC<{ o: O }> = ({ o }) => {
  const { geo, sheet, ms } = useMemo(() => {
    const R = o.R ?? 0.5, H = o.h ?? 0.5, n = o.n ?? 15, sd = o.seed ?? 1, G: THREE.BufferGeometry[] = [], ms: THREE.Matrix4[] = [], [ex, ez] = o.ell ?? [1, 1];
    const at = (a: number, r: number, y: number) => [Math.cos(a) * r * ex, y, Math.sin(a) * r * ez];
    for (let i = 0; i < n; i++) { const a = ((i + 0.7 * hr(i + sd)) / n) * TAU, h = H * (0.45 + 0.75 * hr(i + sd + 2)), out = 0.16 + 0.32 * hr(i + sd + 4), w = 0.008 + 0.007 * hr(i + sd + 6), da = 0.25 * (hr(i + sd + 8) - 0.5);
      G.push(tongue([at(a, R, 0), at(a + da * 0.3, R + out * 0.25, h * 0.5), at(a + da * 0.7, R + out * 0.62, h * 0.88), at(a + da, R + out, h)], (t) => (t > 0.985 ? 0.0004 : lerp(w * 1.7, w * 0.38, Math.pow(t, 0.6)) + w * 0.45 * Math.exp(-(((t - 0.93) / 0.055) ** 2)))));
      for (let q = 0; q < 4; q++) { const u = 1.12 + 0.22 * q + 0.1 * hr(i * 3 + q), rr = (0.013 - 0.0024 * q) * (0.6 + 0.7 * hr(i * 7 + q)), p = at(a + da + 0.16 * (hr(i + q * 5) - 0.5), R + out * u, h * (1.04 + 0.22 * q - 0.05 * q * q)); ms.push(M4(p[0], p[1], p[2], rr, rr * 1.15, rr, 0.6 * (hr(i + q) - 0.5))); } }
    for (let i = 0; i < (o.drops ?? 90); i++) { const a = hr(i + sd + 20) * TAU, r = R * (0.75 + 1.5 * hr(i + sd + 21)), y = H * 1.7 * Math.pow(hr(i + sd + 22), 1.4) * (1.35 - 0.35 * (r / R)) + 0.03, s = 0.004 + 0.011 * Math.pow(hr(i + sd + 23), 2), p = at(a, r, Math.max(0.02, y)); ms.push(M4(p[0], p[1], p[2], s, s * 1.2, s, 0)); }
    // the low wall of the crown between the tongues
    const S = 220, K = 10, V: number[] = [], I: number[] = []; for (let j = 0; j <= K; j++) for (let i = 0; i <= S; i++) { const a = (i / S) * TAU, u = j / K, h = H * (0.22 + 0.10 * Math.sin(a * n) + 0.06 * Math.sin(a * 5 + sd)), p = at(a, R + 0.10 * u * u + 0.012 * Math.sin(a * n * 2 + 1), h * u); V.push(...p); if (j < K && i < S) { const q = j * (S + 1) + i, b = q + S + 1; I.push(q, b, q + 1, b, b + 1, q + 1); } }
    const sheet = new THREE.BufferGeometry(); sheet.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); sheet.setIndex(I); sheet.computeVertexNormals();
    return { geo: mergeGeometries(G)!, sheet, ms };
  }, []);
  const m = useMemo(() => water('#b4d9ff', o.k ?? 1), []), m2 = useMemo(() => { const q = water('#8fc0f0', (o.k ?? 1) * 0.55, THREE.DoubleSide); q.depthWrite = false; return q; }, []);
  return <group position={o.pos ?? [0, 0, 0]}><mesh geometry={sheet} material={m2} renderOrder={6} frustumCulled={false} /><mesh geometry={geo} material={m} renderOrder={7} frustumCulled={false} /><Insts geo={TEAR} mat={m} ms={ms} ro={8} /></group>;
};

const Bolt: React.FC<{ o: O }> = ({ o }) => {
  const f = useCurrentFrame(), k = sample<number>(o.keys, 'k', f, o.k ?? 1), cam = useThree((s) => s.camera);
  const seg = useMemo(() => { const L: [THREE.Vector3, THREE.Vector3, number][] = []; let s = o.seed ?? 1; const rnd = () => hr((s += 1.7));
    const run = (a: THREE.Vector3, b: THREE.Vector3, w: number, dep: number) => { const n = Math.max(4, Math.round(a.distanceTo(b) / (o.st ?? 2.2))), d = b.clone().sub(a), sd = new V3(-d.z, 0, d.x).normalize(); if (sd.length() < 0.1) sd.set(0, 0, 1); let p = a.clone(); for (let i = 1; i <= n; i++) { const t = i / n, amp = a.distanceTo(b) * 0.055 * (i === n ? 0 : 1), q = a.clone().addScaledVector(d, t).addScaledVector(sd, (rnd() - 0.5) * 2 * amp).add(new V3(0, (rnd() - 0.5) * amp * 0.7, 0)); L.push([p, q, w * (dep ? 1 - 0.75 * t : 1 - 0.25 * t)]); if (dep < 2 && i < n - 1 && rnd() < (dep ? 0.16 : 0.42)) { const l = a.distanceTo(b) * (0.18 + 0.22 * rnd()), e = q.clone().add(d.clone().normalize().multiplyScalar(l * 0.75)).addScaledVector(sd, (rnd() > 0.5 ? 1 : -1) * l * (0.5 + 0.5 * rnd())); run(q, e, w * 0.5, dep + 1); } p = q; } };
    run(new V3(...(o.a as [number, number, number])), new V3(...(o.b as [number, number, number])), o.w ?? 0.16, 0); return L; }, []);
  const core = useMemo(() => new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false, fog: false }), []), ms = useMemo(() => seg.map(([a, b, w]) => { const d = b.clone().sub(a); return new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.clone().normalize()), new V3(w, d.length() * 1.04, w)); }), [seg]), cyl = useMemo(() => new THREE.CylinderGeometry(0.5, 0.5, 1, 8), []);
  void cam; core.color.set('#7fb0ff').multiplyScalar(2.4 * k); if (k < 0.01) return null; const A = o.a as number[], B = o.b as number[], len = Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]);
  return <group><Insts geo={cyl} mat={core} ms={ms} ro={-5} />{[0.02, 0.2, 0.4, 0.6, 0.8, 0.98].map((t) => <Halo key={t} pos={[lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)]} size={len * (0.42 + 0.35 * (1 - t))} color="#6fa8ff" opacity={0.30 * k} fog={false} />)}</group>;
};

// ------------------------------------------------------------------ an empty coat in the air. Local frame: collar at the origin, hem down -y, front = +z
const TM = (c: string, e = 0) => new THREE.MeshToonMaterial({ color: c, gradientMap: toonGradient(), side: THREE.DoubleSide, emissive: c, emissiveIntensity: e });
const Cloth: React.FC<{ o: O }> = ({ o }) => {
  const f = useCurrentFrame(), pos = sample<number[]>(o.keys, 'pos', f, [0, 1, 0]), rot = sample<number[]>(o.keys, 'rot', f, [0, 0, 0]), op = sample<number>(o.keys, 'open', f, 0.3), jas = o.coat === 'jas', L = jas ? 1.02 : 1.42, U = 72, Vn = 40, SU = 24, SV = 20;
  const G = useMemo(() => { const mk = (u: number, v: number) => { const g = new THREE.BufferGeometry(), I: number[] = []; for (let j = 0; j < v; j++) for (let i = 0; i < u; i++) { const a = j * (u + 1) + i, b = a + u + 1; I.push(a, b, a + 1, b, b + 1, a + 1); } g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((u + 1) * (v + 1) * 3), 3)); g.setIndex(I); return g; }; return { body: mk(U, Vn), l: mk(SU, SV), r: mk(SU, SV), hood: mk(36, 20) }; }, []);
  const M = useMemo(() => ({ a: TM(jas ? '#FFC21A' : '#22262f'), b: TM(jas ? '#E39A0A' : '#14161b'), fur: new THREE.MeshLambertMaterial({ color: '#6f757f' }), furd: new THREE.MeshLambertMaterial({ color: '#17191e' }) }), []);
  const ph = f * 0.55, gap = lerp(0.12, 0.85, op);
  /** body of the coat, open at the front; hem swings and flares */
  const S = (u: number, v: number): number[] => { const th = lerp(gap * (0.35 + 0.65 * v), TAU - gap * (0.35 + 0.65 * v), u), sh = ss(v / 0.12), a = lerp(0.12, lerp(0.255, 0.33 + 0.26 * op, Math.pow(v, 1.2)), sh), b = lerp(0.08, lerp(0.13, 0.17 + 0.20 * op, v), sh), w = v * v, fo = 1 + 0.10 * v * Math.sin(th * 6 + ph * 0.8); return [Math.sin(th) * a * fo + 0.10 * w * Math.sin(ph + v * 2), -v * L + 0.10 * op * w * (1 + Math.sin(th * 2 + ph)), Math.cos(th) * b * fo + 0.09 * w * Math.sin(ph * 0.8 + v * 3 + 1)]; };
  const fill = (g: THREE.BufferGeometry, u: number, v: number, fn: (u: number, v: number) => number[]) => { const p = g.attributes.position as THREE.BufferAttribute; for (let j = 0; j <= v; j++) for (let i = 0; i <= u; i++) { const q = fn(i / u, j / v); p.setXYZ(j * (u + 1) + i, q[0], q[1], q[2]); } p.needsUpdate = true; g.computeVertexNormals(); };
  fill(G.body, U, Vn, S);
  for (const [g, s] of [[G.l, 1], [G.r, -1]] as const) { const sw = 0.28 + 0.24 * op + 0.12 * Math.sin(ph + s), A = new V3(s * 0.20, -0.10, 0), B = A.clone().add(new V3(s * Math.sin(sw) * 0.30, -Math.cos(sw) * 0.30, 0.03)), C = B.clone().add(new V3(s * Math.sin(sw + 0.5 * Math.sin(ph * 1.2 + s)) * 0.3, -Math.cos(sw) * 0.28, 0.05 * Math.sin(ph))), cv = new THREE.CatmullRomCurve3([A, B, C]), fr = cv.computeFrenetFrames(SV); fill(g, SU, SV, (u, v) => { const j = Math.round(v * SV), p = cv.getPoint(v), r = lerp(0.10, 0.086, v), a = u * TAU, n = fr.normals[j], b = fr.binormals[j]; return [p.x + (n.x * Math.cos(a) + b.x * Math.sin(a) * 0.8) * r, p.y + (n.y * Math.cos(a) + b.y * Math.sin(a) * 0.8) * r, p.z + (n.z * Math.cos(a) + b.z * Math.sin(a) * 0.8) * r]; }); }
  fill(G.hood, 36, 20, (u, v) => { const a = u * TAU, p = v * Math.PI, z = 1 - 0.35 * Math.sin(p); return [Math.sin(p) * Math.sin(a) * 0.19, 0.02 + Math.cos(p) * 0.14 * z, -0.11 + Math.sin(p) * Math.cos(a) * 0.13]; });
  // fur along both front edges and round the collar: short grey-tipped cones
  const fur = useMemo(() => new THREE.ConeGeometry(0.0085, 0.085, 5), []), fm: THREE.Matrix4[] = [], fd: THREE.Matrix4[] = []; if (!jas) for (let i = 0; i < 520; i++) { const e = i % 2, v = 0.02 + 0.95 * hr(i), p = S(e ? 0.985 - 0.05 * hr(i + 1) : 0.015 + 0.05 * hr(i + 1), v), d = new V3((e ? -1 : 1) * (0.2 + 0.9 * (hr(i + 2) - 0.3)), -0.55 + 0.8 * (hr(i + 3) - 0.5), 0.8).normalize(); (i % 3 ? fm : fd).push(new THREE.Matrix4().compose(new V3(p[0], p[1], p[2]).addScaledVector(d, 0.03), new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d), new V3(1.5, 0.7 + 0.8 * hr(i + 4), 1.5))); }
  const out = outlineMat(0.008);
  return <group position={pos as any} rotation={rot.map((x) => x * DEG) as any} scale={o.k ?? 1}>{[G.body, G.l, G.r, G.hood].map((g, i) => <React.Fragment key={i}><mesh geometry={g} material={i === 3 && !jas ? M.b : M.a} castShadow frustumCulled={false} />{i > 0 && <mesh geometry={g} material={out} frustumCulled={false} />}</React.Fragment>)}{!jas && <><Insts geo={fur} mat={M.fur} ms={fm} ro={0} /><Insts geo={fur} mat={M.furd} ms={fd} ro={0} /></>}
    {jas && [0.16, 0.34, 0.52, 0.70].map((v) => { const p = S(0.012, v); return <mesh key={v} position={[p[0], p[1], p[2] + 0.01]} scale={0.014}><sphereGeometry args={[1, 12, 10]} /><meshBasicMaterial color="#fff6dc" /></mesh>; })}</group>;
};

/** the real raincoat of Halte.tsx, empty: worn by an invisible neutral pose whose legs swing, so the skirt billows. Collar at the origin, hem down -y, front +z */
const CONV3 = new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1);
const JasFly: React.FC<{ o: O }> = ({ o }) => {
  const f = useCurrentFrame(), pos = sample<number[]>(o.keys, 'pos', f, [0, 1, 0]), rot = sample<number[]>(o.keys, 'rot', f, [0, 0, 0]), op = sample<number>(o.keys, 'open', f, 0.3), ph = f * 0.55;
  const base = useMemo(() => Object.values(new World({ id: o.id, frames: 99, sets: { main: [0, 0, 0] }, actors: [{ id: 'jas', look: 'au_narator', pos: [0, 0], facing: 0, set: 'main', timeline: [] }], props: [], shots: [{ at: 0, set: 'main', keys: [{ at: 0, pos: [0, -3, 1.5], aim: [0, 0, 1] }] }] } as any).actors)[0].poseAt(0), [o.id]);
  const p: any = { ...base, legs: { L: [-0.10 - 0.42 * op + 0.16 * Math.sin(ph), 0.2 + 0.3 * op], R: [0.10 + 0.30 * op + 0.16 * Math.sin(ph + 2), 0.1] } }, l = fk(p), m = new THREE.Matrix4().multiplyMatrices(CONV3, new THREE.Matrix4()), c = new V3(0, 0, 0.52).applyMatrix4(worldOf(l, 'breath'));
  m.multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z));
  return <group position={pos as any} rotation={rot.map((x) => x * DEG) as any} scale={o.k ?? 1}><group matrixAutoUpdate={false} matrix={m}><Raincoat l={l} q={{ who: 'nar', hood: 0, open: 0.25 + 0.6 * op }} /></group></group>;
};

const WPV = 'uniform float dist; varying vec2 vu; void main(){ vu = uv; vec4 q = projectionMatrix * vec4(0.0, 0.0, -dist, 1.0); gl_Position = vec4(position.xy, q.z / q.w, 1.0); }';
const WPF = `uniform float a, b, va, vb, ang, sd, fur; uniform vec3 c0, c1, c2; varying vec2 vu;
float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
float hgt(vec2 p){ float w = p.y * 13.0 + 1.5 * sin(p.x * 2.6 + sd) + 0.8 * sin(p.x * 5.3 + p.y * 4.0 + sd * 2.0); return 0.60 * pow(0.5 + 0.5 * sin(w), 0.7) + 0.26 * sin(w * 0.47 + p.x * 3.0) + 0.10 * sin(w * 2.1 + p.x * 7.0); }
vec3 cloth(vec2 p){ float e = 0.004, h = hgt(p); vec3 n = normalize(vec3((h - hgt(p + vec2(e, 0))) / e * 0.10, (h - hgt(p + vec2(0, e))) / e * 0.10, 1.0)); vec3 l = normalize(vec3(-0.35, 0.65, 0.65)); float d = clamp(dot(n, l), 0.0, 1.0), sp = pow(clamp(dot(n, normalize(l + vec3(0, 0, 1))), 0.0, 1.0), 40.0); vec3 c = mix(c1, c0, smoothstep(0.15, 0.80, d) * (0.45 + 0.55 * smoothstep(-0.1, 0.6, h))); return c + c2 * sp * 0.30; }
vec3 furc(vec2 p){ float k = 0.0; vec2 q = p + 0.02 * vec2(vn(p * 9.0), vn(p * 9.0 + 7.0)); for (int i = 0; i < 4; i++) { float f = float(i), g = 0.35 * sin(f * 2.1 + 3.0 * vn(q * 3.0 + f)); vec2 r = vec2(q.x * cos(g) - q.y * sin(g), q.x * sin(g) + q.y * cos(g)); float s = vn(vec2(r.x * (9.0 + 3.0 * f) + f * 13.0, r.y * (120.0 + 45.0 * f))); k += pow(s, 3.0) * (0.6 - 0.09 * f); } float cl = vn(q * vec2(5.0, 14.0)); return mix(vec3(0.004, 0.005, 0.007), c2 * 0.62, clamp(1.35 * k * (0.35 + 0.9 * cl), 0.0, 1.0)); }
void main(){ vec2 p = (vu - 0.5) * vec2(0.5625, 1.0), d = vec2(cos(ang), sin(ang)); float L = abs(d.x) * 0.5625 + abs(d.y), s = dot(p, d) / L + 0.5, t = dot(p, vec2(-d.y, d.x)); float w = 0.05 * sin(t * 6.0 + sd) + 0.02 * sin(t * 15.0 + sd * 3.0);
  float ba = 0.012 + va, bb = 0.012 + vb, cv = (1.0 - smoothstep(a - ba, a + ba, s + w)) * smoothstep(b - bb, b + bb, s + w); if (cv < 0.01) discard;
  vec3 c = vec3(0.0); float bl = max(va, vb) * L; for (int i = 0; i < 9; i++) { float o = (float(i) / 8.0 - 0.5) * bl; vec2 q = vec2((s - a) * L + o, t); vec3 k = cloth(q); float m = (s + w - a); if (fur > 0.5) { float e = max(smoothstep(-0.62, -0.50, m + 0.03 * vn(vec2(t * 30.0, m * 8.0))), 1.0 - smoothstep(0.16, 0.24, s + w - b)); k = mix(k, furc(q), e); } else { k *= 1.0 - 0.45 * (1.0 - smoothstep(0.003, 0.006, abs(m + 0.09))); } c += k / 9.0; }
  gl_FragColor = vec4(c, cv); }`;
const WCOL: Record<string, string[]> = { jas: ['#FFC21A', '#B87708', '#fff2cc'], mantel: ['#3a414f', '#0d1016', '#d6e0f0'] };
const Wipe: React.FC<{ o: O }> = ({ o }) => {
  const f = useCurrentFrame(), S = (k: string, x: number) => sample<number>(o.keys, k, x, -1), a = S('a', f), b = S('b', f), C = WCOL[o.coat];
  const m = useMemo(() => new THREE.ShaderMaterial({ uniforms: { a: { value: 0 }, b: { value: 0 }, va: { value: 0 }, vb: { value: 0 }, ang: { value: (o.ang ?? 0) * DEG }, sd: { value: o.seed ?? 1 }, fur: { value: o.coat === 'mantel' ? 1 : 0 }, dist: { value: o.dist ?? 2.2 }, c0: { value: new THREE.Color(C[0]) }, c1: { value: new THREE.Color(C[1]) }, c2: { value: new THREE.Color(C[2]) } }, vertexShader: WPV, fragmentShader: WPF, transparent: true, depthTest: false, depthWrite: true }), []);
  const u = m.uniforms; u.a.value = a; u.b.value = b; u.va.value = Math.abs(S('a', f + 0.5) - S('a', f - 0.5)) * 0.18; u.vb.value = Math.abs(S('b', f + 0.5) - S('b', f - 0.5)) * 0.18;
  if (a < -0.3 || b > 1.3) return null; return <mesh material={m} frustumCulled={false} renderOrder={60}><planeGeometry args={[2, 2]} /></mesh>;
};

const doorTex = (() => { let t: THREE.CanvasTexture | null = null; return () => { if (t) return t; const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d')!, q = g.createLinearGradient(0, 0, 0, 512); q.addColorStop(0, '#fff0cc'); q.addColorStop(0.45, '#e6b26a'); q.addColorStop(1, '#5a3a1e'); g.fillStyle = q; g.fillRect(0, 0, 256, 512); g.fillStyle = 'rgba(60,34,16,0.55)'; g.fillRect(150, 90, 86, 200); g.fillStyle = 'rgba(255,240,205,0.5)'; g.fillRect(158, 98, 70, 90); g.fillStyle = '#d9b04a'; g.fillRect(34, 60, 9, 380); g.fillStyle = '#3a2a1c'; g.fillRect(0, 428, 256, 84); g.fillStyle = '#7a5a36'; g.fillRect(0, 428, 256, 8); g.fillStyle = '#c99a4a'; g.fillRect(0, 470, 256, 6); t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }; })();
const Door: React.FC<{ o: O }> = ({ o }) => { const f = useCurrentFrame(), k = sample<number>(o.keys, 'k', f, o.k ?? 1), w = sample<number>(o.keys, 'w', f, o.w ?? 1); return w < 0.02 ? null : <mesh position={o.pos} rotation={[0, Math.PI, 0]} scale={[w, 1, 1]}><planeGeometry args={[1, o.h ?? 2.3]} /><meshBasicMaterial map={doorTex()} color={new THREE.Color(1, 1, 1).multiplyScalar(1.25 * k)} toneMapped={false} /></mesh>; };

// one uniform per page: 1 = normal, 0 = these colours keep their colour in the drained picture
const KEEP = { p3keepA: { value: 1 } };
const Keep: React.FC<{ o: O }> = ({ o }) => {
  const C = useMemo(() => new Set((o.c as string[]).map((x) => new THREE.Color(x).getHex())), []);
  useEffect(() => () => { KEEP.p3keepA.value = 1; }, []);
  useFrame(({ scene }) => {
    KEEP.p3keepA.value = 0;
    scene.traverse((q: any) => { const m = q.material;
      // eyes and mouth are transparent decals on the narrator's face: they must not write alpha, else the drain turns the open mouth blue-black
      if (m && q.renderOrder === 3 && m.isMeshToonMaterial && m.transparent && m.map && !m.userData.p3d) { m.userData.p3d = true; m.blending = THREE.CustomBlending; m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; m.needsUpdate = true; }
      if (!m || !m.isMeshToonMaterial || m.userData.p3 || !C.has(m.color.getHex())) return;
      const was = m.onBeforeCompile, key = m.customProgramCacheKey?.bind(m); m.userData.p3 = true;
      m.onBeforeCompile = (sh: any, r: any) => { was?.call(m, sh, r); Object.assign(sh.uniforms, KEEP); sh.fragmentShader = 'uniform float p3keepA;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a *= p3keepA;'); };
      m.customProgramCacheKey = () => `${key ? key() : ''}|p3keep`; m.needsUpdate = true; });
  }, -4);
  return null;
};

export const PART3_TYPES = ['p3drops', 'p3splash', 'p3bolt', 'p3cloth', 'p3wipe', 'p3door', 'p3keep'];
const MAP: Record<string, React.FC<{ o: O }>> = { p3drops: Drops, p3splash: Splash, p3bolt: Bolt, p3cloth: ({ o }) => (o.coat === 'jas' ? <JasFly o={o} /> : <Cloth o={o} />), p3wipe: Wipe, p3door: Door, p3keep: Keep };
/** `vis` = [[f0, f1), ...] windows in which the object exists */
export const Part3Object: React.FC<{ o: any }> = ({ o }) => { const f = useCurrentFrame(), C = MAP[o.type]; if (o.vis && !(o.vis as number[][]).some(([a, b]) => f >= a && f < b)) return null; return C ? <C o={o} /> : null; };
