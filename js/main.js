import * as THREE from 'three';
import { P } from './params.js';
import { createRenderer } from './renderer.js';
import { createWorld, createControls, setupEnvironment } from './world.js';
import { setupLighting } from './lighting.js';
import { buildBackdrop } from './backdrop.js';
import { buildGrass } from './grass.js';
import { buildDust, updateDust } from './dust.js';
import { loadCapybara } from './capybara.js';

const canvas = document.getElementById('scene');
const status = document.getElementById('status');
const statusMsg = document.getElementById('status-msg');
const statusBar = document.getElementById('status-bar');

function fail(msg) {
  status.classList.add('failed');
  statusBar.remove();
  statusMsg.textContent = msg;
  const btn = document.createElement('button');
  btn.textContent = 'Retry';
  btn.addEventListener('click', () => location.reload());
  statusMsg.after(btn);
}

const renderer = createRenderer(canvas, fail);
const { scene, camera } = createWorld(P);
setupEnvironment(renderer, scene, P);
const controls = createControls(camera, canvas);
setupLighting(scene, P);
buildBackdrop(scene, P);

// Wind time is shared between the grass shader and the dust drift.
const wind = { uTime: { value: 0 } };
buildGrass(scene, P, wind);
const { dustGeo } = buildDust(scene, P);

const pivot = loadCapybara(scene, status, statusBar, fail);

// Spin
const clock = new THREE.Clock();
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let spinSpeed = reducedMotion.matches ? 0 : P.spin.speed; // rad/s

window.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') spinSpeed = Math.max(spinSpeed - P.spin.step, -P.spin.max);
  if (e.key === 'ArrowRight') spinSpeed = Math.min(spinSpeed + P.spin.step, P.spin.max);
});

let visible = true;
document.addEventListener('visibilitychange', () => {
  visible = !document.hidden;
  if (visible) clock.getDelta(); // swallow the paused gap
});

renderer.setAnimationLoop(() => {
  if (!visible) return;
  const dt = Math.min(clock.getDelta(), 0.05);
  const windScale = reducedMotion.matches ? 0 : 1; // respect prefers-reduced-motion
  wind.uTime.value += dt * windScale;
  if (windScale) updateDust(dustGeo, P, dt);
  pivot.rotation.y += spinSpeed * dt;
  controls.update();
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});