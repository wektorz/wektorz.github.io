import * as THREE from 'three';

// Drifting dust makes the wind visible.
export function buildDust(scene, P) {
  const dustGeo = new THREE.BufferGeometry();
  {
    const p = new Float32Array(P.dust.count * 3);
    for (let i = 0; i < P.dust.count; i++) {
      p[i * 3] = (Math.random() - 0.5) * P.dust.span;
      p[i * 3 + 1] = 0.2 + Math.random() * 3;
      p[i * 3 + 2] = (Math.random() - 0.5) * P.dust.span;
    }
    dustGeo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  }
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    color: P.dust.color, size: P.dust.size, transparent: true, opacity: P.dust.opacity,
    depthWrite: false, sizeAttenuation: true,
  }));
  scene.add(dust);
  return { dust, dustGeo };
}

// Advance dust positions with the wind clock; wraps around the field span.
export function updateDust(dustGeo, P, t) {
  const dp = dustGeo.attributes.position;
  const half = P.dust.span / 2;
  for (let i = 0; i < P.dust.count; i++) {
    let x = dp.getX(i) + (0.4 + (i % 5) * 0.15) * t;
    if (x > half) x -= P.dust.span;
    dp.setX(i, x);
  }
  dp.needsUpdate = true;
}