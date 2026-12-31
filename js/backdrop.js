import * as THREE from 'three';

// Static backdrop: sky dome, distant hills, ground, contact shadow.
export function buildBackdrop(scene, S) {
  // Sky dome (gradient shader, unaffected by fog)
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(S.sky.radius, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        top: { value: new THREE.Color(S.sky.top) },
        horizon: { value: new THREE.Color(S.sky.horizon) },
      },
      vertexShader: `
        varying vec3 vPos;
        void main() {
          vPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 top;
        uniform vec3 horizon;
        varying vec3 vPos;
        void main() {
          float h = clamp(normalize(vPos).y, 0.0, 1.0);
          gl_FragColor = vec4(mix(horizon, top, pow(h, 0.6)), 1.0);
        }`,
    })
  );
  scene.add(sky);

  // Distant hills silhouettes (explicit placement from scene.json)
  const hillMat = new THREE.MeshStandardMaterial({ color: S.hills.material, roughness: 1 });
  for (const h of S.hills.items) {
    const hill = new THREE.Mesh(new THREE.SphereGeometry(h.radius, 16, 12), hillMat);
    hill.scale.y = h.scaleY;
    hill.position.set(...h.position);
    scene.add(hill);
  }

  // Ground plane that receives the cast shadow
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(S.ground.radius, 64),
    new THREE.MeshStandardMaterial({ color: S.ground.color, roughness: 1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Soft contact shadow around the capybara
  const contact = new THREE.Mesh(
    new THREE.CircleGeometry(S.contact.radius, 32),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: S.contact.opacity })
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = 0.002;
  scene.add(contact);
}