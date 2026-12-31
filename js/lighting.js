import * as THREE from 'three';

// Lighting — tuned to the scene's dusk palette so the capybara sits
// in the same light as the ground, hills and grass.
export function setupLighting(scene, S) {
  scene.add(new THREE.HemisphereLight(S.hemi.sky, S.hemi.ground, S.hemi.intensity));

  const key = new THREE.DirectionalLight(S.key.color, S.key.intensity); // warm late sun
  key.position.set(...S.key.position);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = key.shadow.camera.bottom = -2.5;
  key.shadow.camera.right = key.shadow.camera.top = 2.5;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 15;
  key.shadow.radius = 6;
  key.shadow.bias = -0.0005;
  scene.add(key);

  const rim = new THREE.DirectionalLight(S.rim.color, S.rim.intensity); // dim sky bounce
  rim.position.set(...S.rim.position);
  scene.add(rim);
}