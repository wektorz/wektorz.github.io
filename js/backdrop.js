import * as THREE from 'three';

// Static backdrop: sky dome, distant hills, ground, contact shadow.
export function buildBackdrop(scene, P) {
  // Sky dome (gradient shader, unaffected by fog)
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(P.sky.radius, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        top: { value: new THREE.Color(P.sky.top) },
        horizon: { value: new THREE.Color(P.sky.horizon) },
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

  // Distant hills silhouettes
  const hillMat = new THREE.MeshStandardMaterial({ color: P.hills.mat, roughness: 1 });
  for (let i = 0; i < P.hills.count; i++) {
    const angle = (i / P.hills.count) * Math.PI * 2 + 0.4;
    const radius = 18 + (i % 3) * 5;
    const hill = new THREE.Mesh(new THREE.SphereGeometry(3 + (i % 4) * 1.5, 16, 12), hillMat);
    hill.scale.y = 0.3 + (i % 3) * 0.1;
    hill.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
    scene.add(hill);
  }

  // Ground plane that receives the cast shadow
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(P.ground.radius, 64),
    new THREE.MeshStandardMaterial({ color: P.ground.color, roughness: 1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Soft contact shadow around the capybara
  const contact = new THREE.Mesh(
    new THREE.CircleGeometry(P.contact.radius, 32),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: P.contact.opacity })
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = 0.002;
  scene.add(contact);
}