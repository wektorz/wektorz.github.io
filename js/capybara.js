import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

// Capybara: load the Draco-compressed GLB, normalize it onto the ground
// inside a spin pivot. Resolves with the pivot; the pivot's child mesh
// carries sampled surface points used to build the physics collider.
export function loadCapybara(scene, status, statusBar, fail) {
  const pivot = new THREE.Group();
  scene.add(pivot);

  const draco = new DRACOLoader();
  draco.setDecoderPath('vendor/three/examples/jsm/libs/draco/gltf/');
  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);

  return new Promise((resolve, reject) => {
    loader.load('assets/capybara.glb', (gltf) => {
      const model = gltf.scene;
      model.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

      // Normalize: sit on y=0, center X/Z, scale to ~2 units wide
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const scale = 2.0 / Math.max(size.x, size.y, size.z);
      model.scale.setScalar(scale);
      model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

      pivot.add(model);
      pivot.userData.collisionPoints = sampleSurfacePoints(model, 4000);
      status.style.display = 'none';
      resolve(pivot);
    }, (e) => {
      if (e.total) statusBar.value = e.loaded / e.total;
    }, (err) => {
      reject(new Error('model load failed'));
    });
  });
}

// Sample mesh surface points in the pivot's local frame (pivot is at the
// origin, so local == world here). Rapier hulls these into the collider.
function sampleSurfacePoints(model, maxPoints) {
  const pts = [];
  const v = new THREE.Vector3();
  model.updateWorldMatrix(true, true);
  model.traverse((o) => {
    if (!o.isMesh) return;
    const pos = o.geometry.attributes.position;
    const step = Math.max(1, Math.floor(pos.count / maxPoints));
    for (let i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      pts.push(v.x, v.y, v.z);
    }
  });
  return pts;
}