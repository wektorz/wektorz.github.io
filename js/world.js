import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// Scene, fog, camera and orbit controls.
export function createWorld(P) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(P.fog.color, P.fog.near, P.fog.far);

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
export function setupEnvironment(renderer, scene, P) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = P.envIntensity; // low: the world is dusk-lit, not a studio
  pmrem.dispose();
}