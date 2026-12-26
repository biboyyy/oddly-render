// Narrator = face of pixiv VRoid model no. 2 (HairSample_Male, blue eyes, CC0, public/models/narator.vrm, original MToon materials)
// + ready-made slicked-back hair (mint.gg "Men's Slicked Back Hairstyle", CC0, public/models/slickback.glb, mesh "Hair").
// o.shape = VRM expressions {aa, ih, ou, ee, oh, blink, angry, happy, sad, relaxed: 0..1}. o.hs / o.hp = hair scale / position. Model units = metres, face +z.
import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { VRM, VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import { staticFile } from 'remotion';
import { STRANDS } from './narStrands';

const STRAND_GEO = (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(STRANDS.p, 3)); g.setIndex(STRANDS.i); g.computeVertexNormals(); return g; })();

export const VrmNar: React.FC<{ o: any }> = ({ o }) => {
  const gltf = useGLTF(staticFile('models/narator.vrm'), false, false, (l: any) => { l.register((p: any) => new VRMLoaderPlugin(p)); }) as any;
  const slick = useGLTF(staticFile('models/slickback_fit.glb')) as any;
  const vrm = gltf.userData.vrm as VRM;
  const hair = useMemo(() => {
    const src = slick.scene.getObjectByName('Hair') as THREE.Mesh; const g = src.geometry.clone(), P = g.attributes.position, N = g.attributes.normal.clone() as THREE.BufferAttribute, q = new THREE.Vector3(), r = new THREE.Vector3(); /* soft normals: head-shaped shading, no white flecks */ for (let i = 0; i < P.count; i++) { r.set(P.getX(i), P.getY(i) - 1.64, P.getZ(i)).normalize(); q.fromBufferAttribute(N, i); if (q.dot(r) < 0) q.negate(); q.multiplyScalar(0.25).add(r).normalize(); N.setXYZ(i, q.x, q.y, q.z); } g.setAttribute('normal', N); /* every triangle faces outward, else DoubleSide flips its normal and it turns dark */ const X = g.index!, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); for (let i = 0; i < X.count; i += 3) { const j = X.getX(i + 1), k = X.getX(i + 2); a.fromBufferAttribute(P as THREE.BufferAttribute, X.getX(i)); b.fromBufferAttribute(P as THREE.BufferAttribute, j).sub(a); c.fromBufferAttribute(P as THREE.BufferAttribute, k).sub(a); r.set(a.x, a.y - 1.64, a.z); if (b.cross(c).dot(r) < 0) { X.setX(i + 1, k); X.setX(i + 2, j); } } const m = new THREE.Mesh(g, (src.material as THREE.MeshStandardMaterial).clone());
    const mt = m.material as THREE.MeshStandardMaterial; mt.color.set(o.hc ?? '#8f8aa8'); mt.roughness = 0.58; mt.normalScale.set(0.35, 0.35); mt.side = THREE.DoubleSide; m.castShadow = true; m.frustumCulled = false; return m;
  }, [slick]);
  useMemo(() => {
    if (!vrm.scene.userData.ready) {
      VRMUtils.rotateVRM0(vrm); // face +z
      vrm.scene.traverse((m: any) => { if (m.isMesh) { m.frustumCulled = false; m.castShadow = true; } if (/^Hair/.test(m.name) && !m.isBone) m.visible = false; });
      vrm.scene.userData.ready = true;
    }
    for (const [n, s] of [['leftUpperArm', 1], ['rightUpperArm', -1]] as const) { const b = vrm.humanoid.getNormalizedBoneNode(n); if (b) b.rotation.z = s * 1.25; }
    vrm.scene.traverse((m: any) => { if (m.isMesh) for (const q of Array.isArray(m.material) ? m.material : [m.material]) if (/Tops/.test(q.name)) q.visible = !o.notop; });
    vrm.expressionManager?.resetValues();
    for (const [k, v] of Object.entries(o.shape ?? {})) vrm.expressionManager?.setValue(k, v as number);
    vrm.update(0);
  }, [vrm, JSON.stringify(o.shape), o.notop]);
  return (
    <group position={o.pos ?? [0, 0, 0]} scale={o.scale ?? 1}>
      <primitive object={vrm.scene} />
      <group position={o.hp ?? [0, 0, 0]}><primitive object={hair} />{o.strands !== false && <mesh geometry={STRAND_GEO} castShadow frustumCulled={false}><meshStandardMaterial color="#14131c" roughness={0.42} side={THREE.DoubleSide} /></mesh>}</group>
    </group>
  );
};
