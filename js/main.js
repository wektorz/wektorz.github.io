import { loadScene } from './scene.js';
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
import { createThrowSystem } from './throw.js';
import { createTouchSystem, isTouchDevice } from './touch.js';
import { createQualitySystem } from './quality.js';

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

async function boot() {
  let S;
  try {
    S = await loadScene();
  } catch (err) {
    fail(`Scene failed to load: ${err.message}`);
    console.error(err);
    return;
  }

  const renderer = createRenderer(canvas, fail);
  const { scene, camera } = createWorld(S);
  setupEnvironment(renderer, scene, S);
  const controls = createControls(camera, canvas);
  setupLighting(scene, S);
  buildBackdrop(scene, S);

  // Wind time is shared between the grass shader and the dust drift.
  const wind = { uTime: { value: 0 } };
  buildGrass(scene, S, wind);
  const { dustGeo } = buildDust(scene, S);

  // Physics waits for the model so the collider can hull its surface.
  const pivotPromise = loadCapybara(scene, status, statusBar, fail);

  // Simulation: fixed-timestep systems; render reads the latest state.
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const loop = createLoop({ simHz: 60 });
  loop.add(createWindSystem(wind, dustGeo, S, updateDust, reducedMotion));
  // Spin starts once the model resolves; the pivot group exists immediately,
  // so rotation applies as soon as the model is inside it.
  pivotPromise.then((pivot) => loop.add(createSpinSystem(pivot, reducedMotion, S)));

  // Physics loads its WASM async and awaits the model; registers when ready.
  // Throws and the easter egg ride on the physics system once it exists.
  createPhysicsSystem(scene, pivotPromise, reducedMotion, S, camera, loop.onRender).then((physics) => {
    loop.add(physics);
    loop.add(createThrowSystem(canvas, camera, controls, physics, S));
    if (isTouchDevice()) loop.add(createTouchSystem(canvas, camera, physics, S));
  });

  // Adaptive quality: degrade pixel ratio, grass density, shadows under load.
  const grass = scene.children.find((o) => o.isInstancedMesh);
  const quality = createQualitySystem(renderer, grass, S, () => {
    renderer.shadowMap.needsUpdate = true;
  });

  let visible = true;
  document.addEventListener('visibilitychange', () => {
    visible = !document.hidden;
    if (visible) loop.start(); else loop.stop();
  });

  loop.onRender(() => {
    quality();
    controls.update();
    renderer.render(scene, camera);
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  loop.start();
}

boot();