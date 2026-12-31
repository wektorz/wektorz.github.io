import * as THREE from 'three';

// Grass: instanced tapered blades in tufts, swayed by a traveling wind field.
// Custom shader: base-to-tip gradient, ambient occlusion at the base,
// backlit translucency, distance fade into the fog.

// Blade tuft: blades fanned around a center, tapered to a point
function buildTuftGeometry(S) {
  const BLADES = S.grass.blades, H = S.grass.height;
  const posArr = [], norArr = [], uvArr = [], idxArr = [];
  let base = 0;
  for (let b = 0; b < BLADES; b++) {
    const ang = (b / BLADES) * Math.PI * 2 + b * 0.7;
    const lean = 0.05 + (b % 3) * 0.03;
    const h = H * (0.75 + (b % 3) * 0.15);
    const w = S.grass.width;
    const cx = Math.cos(ang), cz = Math.sin(ang);
    const px = -cz, pz = cx; // perpendicular
    // 4 segments so the blade can bend smoothly
    for (let s = 0; s <= 4; s++) {
      const t = s / 4;
      const y = h * t;
      const width = w * (1 - t * 0.9);
      const off = lean * t * t;
      const bx = cx * off, bz = cz * off;
      posArr.push(bx - px * width, y, bz - pz * width, bx + px * width, y, bz + pz * width);
      // Normal: mostly up, leaning outward so light catches the blade faces
      const nx = cx * 0.4, nz = cz * 0.4, ny = 0.9;
      const nl = Math.hypot(nx, ny, nz);
      norArr.push(nx / nl, ny / nl, nz / nl, nx / nl, ny / nl, nz / nl);
      uvArr.push(0, t, 1, t);
    }
    for (let s = 0; s < 4; s++) {
      const a = base + s * 2;
      idxArr.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    base += 10;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norArr, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));
  geo.setIndex(idxArr);
  return geo;
}

export function buildGrass(scene, S, wind) {
  const grassGeo = buildTuftGeometry(S);
  const grassMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uTime: wind.uTime,
      uBase: { value: new THREE.Color(S.grass.base) },   // shaded root
      uTip: { value: new THREE.Color(S.grass.tip) },     // sunlit green tip
      uFog: { value: new THREE.Color(S.fog.color) },
      uFogNear: { value: S.fog.near },
      uFogFar: { value: S.fog.far },
      uLightDir: { value: new THREE.Vector3(...S.key.position).normalize() },
      uLightColor: { value: new THREE.Color(S.key.color) },
      uSwayX: { value: S.grass.swayX },
      uSwayZ: { value: S.grass.swayZ },
      uWarmTint: { value: S.grass.warmTint },
      uHeight: { value: S.grass.height },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uSwayX;
      uniform float uSwayZ;
      uniform float uHeight;
      varying float vH;
      varying vec3 vWorld;
      varying vec3 vNormal;
      void main() {
        vec3 p = position;
        // Per-instance phase from the instance translation column
        float phase = instanceMatrix[3][0] * 2.3 + instanceMatrix[3][2] * 3.1;
        // Traveling wind: gusts roll across the field
        float gust = 0.6 + 0.4 * sin(uTime * 0.5 + instanceMatrix[3][0] * 0.35 + instanceMatrix[3][2] * 0.2);
        float sway = sin(uTime * 1.7 + phase) + 0.45 * sin(uTime * 3.3 + phase * 1.9);
        float bend = pow(clamp(p.y / uHeight, 0.0, 1.0), 1.5);
        p.x += sway * uSwayX * gust * bend;
        p.z += sway * uSwayZ * gust * bend;
        vH = uv.y;
        vec4 wp = modelMatrix * instanceMatrix * vec4(p, 1.0);
        vWorld = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform vec3 uBase;
      uniform vec3 uTip;
      uniform vec3 uFog;
      uniform float uFogNear;
      uniform float uFogFar;
      uniform vec3 uLightDir;
      uniform vec3 uLightColor;
      uniform float uWarmTint;
      varying float vH;
      varying vec3 vWorld;
      varying vec3 vNormal;
      void main() {
        vec3 col = mix(uBase, uTip, vH);
        col *= mix(0.65, 1.0, vH); // ambient occlusion near the ground
        float diff = max(dot(normalize(vNormal), uLightDir), 0.0);
        col *= 0.62 + 0.55 * diff;
        col *= mix(vec3(1.0), uLightColor, uWarmTint); // gentle warm key, keeps grass green
        // Backlit translucency: blades glow when seen against the light
        vec3 viewDir = normalize(cameraPosition - vWorld);
        float back = pow(max(dot(viewDir, -uLightDir), 0.0), 3.0) * vH;
        col += vec3(0.42, 0.5, 0.18) * back * 0.7;
        float fogF = smoothstep(uFogNear, uFogFar, length(cameraPosition - vWorld));
        col = mix(col, uFog, fogF);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const grass = new THREE.InstancedMesh(grassGeo, grassMat, S.grass.count);
  grass.frustumCulled = false; // instance spread exceeds the base geometry's bounds
  {
    const dummy = new THREE.Object3D();
    for (let i = 0; i < S.grass.count; i++) {
      // Dense ring around the capybara, thinning out toward the fog
      const r = Math.sqrt(S.grass.inner ** 2 + Math.random() * (S.grass.outer ** 2 - S.grass.inner ** 2));
      const a = Math.random() * Math.PI * 2;
      dummy.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      dummy.rotation.y = Math.random() * Math.PI * 2;
      dummy.scale.setScalar(0.6 + Math.random() * 0.9);
      dummy.updateMatrix();
      grass.setMatrixAt(i, dummy.matrix);
    }
  }
  scene.add(grass);
  return grass;
}