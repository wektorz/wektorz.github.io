import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// Scene, fog, camera and orbit controls.
export function createWorld(S) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(S.fog.color, S.fog.near, S.fog.far);

  const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 1.6, 5);

  return { scene, camera };
}

export function createControls(camera, canvas) {
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 0.8, 0);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 2;
  controls.maxDistance = 12;
  return controls;
}

// Environment (image-based lighting): bake a room into a PMREM texture.
export function setupEnvironment(renderer, scene, S) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = S.envIntensity; // low: the world is dusk-lit, not a studio
  pmrem.dispose();
}