import { P } from './params.js';
import { createRenderer } from './renderer.js';
import { createWorld, createControls, setupEnvironment } from './world.js';
import { setupLighting } from './lighting.js';
import { buildBackdrop } from './backdrop.js';
import { buildGrass } from './grass.js';
import { buildDust, updateDust } from './dust.js';
import { loadCapybara } from './capybara.js';
import { createLoop } from './loop.js';
import { createSpinSystem } from './spin.js';
import { createWindSystem } from './wind.js';
import { createPhysicsSystem } from './physics.js';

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

// Simulation: fixed-timestep systems; render reads the latest state.
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const loop = createLoop({ simHz: 60 });
loop.add(createSpinSystem(pivot, reducedMotion));
loop.add(createWindSystem(wind, (t) => updateDust(dustGeo, P, t), dustGeo, reducedMotion));

// Physics loads its WASM async; the system registers when ready.
createPhysicsSystem(scene, pivot, reducedMotion).then((physics) => loop.add(physics));

let visible = true;
document.addEventListener('visibilitychange', () => {
  visible = !document.hidden;
  if (visible) loop.start(); else loop.stop();
});

loop.onRender(() => {
  controls.update();
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

loop.start();