'use client';
import { useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { isLite } from './lite';

const size = new THREE.Vector3();

/**
 * 真实影子：给一棵场景树里的网格打开“投影”和“受影”。
 * 场景里的东西是陆续挂上来的（路人、别的玩家、新摆的家具），所以隔一会儿扫一遍，只处理新来的。
 * - 半透明的（光晕、假影子）和不受光的（招牌、文字）不参与。
 * - 高过 maxCast 的东西只受影、不投影：街上是为了不让楼把整条街罩在影子里（试过，画面发灰）；屋里是为了不让墙投影。
 * 省电模式不做（画布也没开阴影）。
 */
export function useShadowFlags(root: RefObject<THREE.Object3D | null>, maxCast: number) {
  const tick = useRef(0);
  useFrame(() => {
    if (isLite() || tick.current++ % 40) return;
    root.current?.traverse((o) => {
      const mesh = o as THREE.Mesh; if (!mesh.isMesh || mesh.userData.sh) return; mesh.userData.sh = 1;
      const mat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as (THREE.Material & { isMeshBasicMaterial?: boolean }) | undefined;
      const skip = !mat || mat.transparent || !!mat.isMeshBasicMaterial;
      let tall = false;
      if (!skip && !(mesh as THREE.SkinnedMesh).isSkinnedMesh && !(mesh as THREE.InstancedMesh).isInstancedMesh) {
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        const bb = mesh.geometry.boundingBox!; tall = (bb.max.y - bb.min.y) * mesh.getWorldScale(size).y > maxCast;
      }
      mesh.castShadow = !skip && !tall; mesh.receiveShadow = !skip;
    });
  });
}
