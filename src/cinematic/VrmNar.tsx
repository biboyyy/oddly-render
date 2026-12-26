// Narrator = pixiv VRoid model no. 2 (HairSample_Male, CC0, public/models/narator.vrm) with its OWN hair and its original MToon materials (@pixiv/three-vrm).
// o.shape = VRM expressions {aa, ih, ou, ee, oh, blink, angry, happy, sad, relaxed: 0..1}. Model units = metres.
import React, { useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import { VRM, VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import { staticFile } from 'remotion';

export const VrmNar: React.FC<{ o: any }> = ({ o }) => {
  const gltf = useGLTF(staticFile(o.src ?? 'models/narator.vrm'), false, false, (l: any) => { l.register((p: any) => new VRMLoaderPlugin(p)); }) as any;
  const vrm = gltf.userData.vrm as VRM;
  useMemo(() => {
    if (!vrm.scene.userData.ready) {
      VRMUtils.rotateVRM0(vrm); // face +z
      vrm.scene.traverse((m: any) => { if (m.isMesh) { m.frustumCulled = false; m.castShadow = true; } });
      vrm.scene.userData.ready = true;
    }
    for (const [n, s] of [['leftUpperArm', 1], ['rightUpperArm', -1]] as const) { const b = vrm.humanoid.getNormalizedBoneNode(n); if (b) b.rotation.z = s * 1.25; }
    vrm.expressionManager?.resetValues();
    for (const [k, v] of Object.entries(o.shape ?? {})) vrm.expressionManager?.setValue(k, v as number);
    vrm.update(0);
  }, [vrm, JSON.stringify(o.shape)]);
  return <group position={o.pos ?? [0, 0, 0]} scale={o.scale ?? 1}><primitive object={vrm.scene} /></group>;
};
