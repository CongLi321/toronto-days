import * as THREE from 'three';
import { unpackLook } from './lookCode';
import { bitBounds, gearBits, HEADS } from './lookGear';

// HEADS and the wearable models use metres at Person's default scale.
// Both GLB rigs have 40 head-bone units of world scale at that size.
const RIG_SCALE = 40;

export function framePortrait(camera: THREE.OrthographicCamera, head: THREE.Object3D, look: number) {
  const features = HEADS[unpackLook(look).sex];
  const faceY = features.eye[1] - .015;
  const focus = head.localToWorld(new THREE.Vector3(0, faceY, features.eye[2]).divideScalar(RIG_SCALE));
  const scale = head.getWorldScale(new THREE.Vector3()).divideScalar(RIG_SCALE);
  const forward = new THREE.Vector3(0, 0, 1).transformDirection(head.matrixWorld);
  camera.up.set(0, 1, 0).transformDirection(head.matrixWorld);
  camera.position.copy(focus).addScaledVector(forward, 2);
  camera.lookAt(focus);

  // Keep the face centred. Pull back for the silhouette of a bun or hat,
  // including its corners inside the circular mask on the exported card.
  let radius = Math.max((features.top - faceY) * scale.y / .76, features.halfW * scale.x / .66);
  for (const bit of gearBits(look)) {
    const { lo, hi } = bitBounds(bit);
    const dx = Math.max(Math.abs(lo[0]), Math.abs(hi[0])) * scale.x;
    const dy = Math.max(Math.abs(lo[1] - faceY), Math.abs(hi[1] - faceY)) * scale.y;
    radius = Math.max(radius, Math.hypot(dx, dy) / .92);
  }
  camera.left = camera.bottom = -radius;
  camera.right = camera.top = radius;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
