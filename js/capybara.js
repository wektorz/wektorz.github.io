import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

// Capybara: load the Draco-compressed GLB, normalize it onto the ground
// inside a spin pivot.
export function loadCapybara(scene, status, statusBar, fail) {
  const pivot = new THREE.Group();
  scene.add(pivot);

  const draco = new DRACOLoader();
  draco.setDecoderPath('vendor/three/examples/jsm/libs/draco/gltf/');
  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);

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
    status.style.display = 'none';
  }, (e) => {
    if (e.total) statusBar.value = e.loaded / e.total;
  }, () => {
    fail('Failed to load model 😢');
  });

  return pivot;
}