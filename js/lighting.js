import * as THREE from 'three';

// Lighting — tuned to the scene's dusk palette so the capybara sits
// in the same light as the ground, hills and grass.
export function setupLighting(scene, P) {
  scene.add(new THREE.HemisphereLight(P.hemi.sky, P.hemi.ground, P.hemi.intensity));

  const key = new THREE.DirectionalLight(P.key.color, P.key.intensity); // warm late sun
  key.position.set(...P.key.pos);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = key.shadow.camera.bottom = -2.5;
  key.shadow.camera.right = key.shadow.camera.top = 2.5;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 15;
  key.shadow.radius = 6;
  key.shadow.bias = -0.0005;
  scene.add(key);

  const rim = new THREE.DirectionalLight(P.rim.color, P.rim.intensity); // dim sky bounce
  rim.position.set(...P.rim.pos);
  scene.add(rim);
}