import * as THREE from 'three';

// Throw interaction: right-drag (or Shift + left-drag) charges a throw;
// releasing launches a ball from the camera through the pointer. Left-drag
// stays with OrbitControls for camera orbiting.
export function createThrowSystem(canvas, camera, controls, physics, S) {
  const T = S.physics.throw;
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const origin = new THREE.Vector3();
  const dir = new THREE.Vector3();

  let dragging = false;
  let pointerId = null;
  let startX = 0;
  let startY = 0;

  function pointerNDC(e) {
    ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  }

  // Pointer capture keeps the drag alive outside the canvas; some synthetic
  // or edge-case events have no active pointer, so never let it break input.
  function capture(e) {
    try { canvas.setPointerCapture(e.pointerId); } catch { /* no active pointer */ }
  }
  function release(e) {
    try { canvas.releasePointerCapture(e.pointerId); } catch { /* not captured */ }
  }

  function beginThrow(e) {
    dragging = true;
    pointerId = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    capture(e);
    // Suppress orbiting while throwing.
    controls.enabled = false;
  }

  function endThrow(e) {
    if (!dragging || e.pointerId !== pointerId) return;
    dragging = false;
    pointerId = null;
    release(e);
    controls.enabled = true;
    // Launch from just in front of the camera along the pointer ray; drag
    // distance scales the power (a long flick throws harder than a tap).
    pointerNDC(e);
    raycaster.setFromCamera(ndc, camera);
    origin.copy(camera.position).addScaledVector(raycaster.ray.direction, T.spawnAhead);
    dir.copy(raycaster.ray.direction);
    const dragPx = Math.hypot(e.clientX - startX, e.clientY - startY);
    const power = Math.min(1, dragPx / T.powerRange) * T.powerGain;
    physics.throwBall(origin, dir, T.speed * Math.max(T.minScale, power));
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button === 2 || (e.button === 0 && e.shiftKey)) beginThrow(e);
  });
  canvas.addEventListener('pointerup', endThrow);
  canvas.addEventListener('pointercancel', (e) => {
    if (dragging && e.pointerId === pointerId) {
      dragging = false;
      pointerId = null;
      controls.enabled = true;
    }
  });
  // Right-drag must not open the context menu.
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return function throwSystem() { /* input-driven; no per-frame work */ };
}