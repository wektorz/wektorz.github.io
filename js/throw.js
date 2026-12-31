import * as THREE from 'three';

// Slingshot interaction: right-drag (or Shift + left-drag) spawns a ball
// frozen at the cursor's world point; dragging moves it, and lifting the
// button releases it with the drag velocity. Drag distance sets power,
// drag direction steers the throw. Left-drag stays with OrbitControls.
export function createThrowSystem(canvas, camera, controls, physics, S) {
  const T = S.physics.throw;
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const point = new THREE.Vector3();
  const prev = new THREE.Vector3();
  const vel = new THREE.Vector3();

  let dragging = false;
  let pointerId = null;
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastY = 0;
  let lastT = 0;

  // World point under the pointer at a fixed depth in front of the camera.
  function cursorPoint(cx, cy, out) {
    ndc.set((cx / window.innerWidth) * 2 - 1, -(cy / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    out.copy(raycaster.ray.direction).multiplyScalar(T.holdDepth).add(camera.position);
    return out;
  }

  // Pointer capture keeps the drag alive outside the canvas; some synthetic
  // or edge-case events have no active pointer, so never let it break input.
  function capture(e) {
    try { canvas.setPointerCapture(e.pointerId); } catch { /* no active pointer */ }
  }
  function release(e) {
    try { canvas.releasePointerCapture(e.pointerId); } catch { /* not captured */ }
  }

  function beginHold(e) {
    dragging = true;
    pointerId = e.pointerId;
    startX = lastX = e.clientX;
    startY = lastY = e.clientY;
    lastT = performance.now();
    capture(e);
    // Suppress orbiting while throwing.
    controls.enabled = false;
    // Spawn the ball at the cursor's world point, frozen mid-air.
    cursorPoint(e.clientX, e.clientY, point);
    physics.holdBall(point.x, point.y, point.z);
  }

  function moveHold(e) {
    if (!dragging || e.pointerId !== pointerId) return;
    cursorPoint(e.clientX, e.clientY, point);
    physics.moveHeld(point.x, point.y, point.z);
  }

  function endHold(e) {
    if (!dragging || e.pointerId !== pointerId) return;
    dragging = false;
    pointerId = null;
    release(e);
    controls.enabled = true;
    // Release velocity: world-space drag velocity from the last pointer
    // move (flick fast = hard throw); a tap falls back to the view
    // direction so the ball still leaves the cursor forward.
    const dt = Math.max(8, performance.now() - lastT) / 1000;
    cursorPoint(e.clientX, e.clientY, point);
    raycaster.setFromCamera(
      new THREE.Vector2((lastX / window.innerWidth) * 2 - 1, -(lastY / window.innerHeight) * 2 + 1),
      camera
    );
    prev.copy(raycaster.ray.direction).multiplyScalar(T.holdDepth).add(camera.position);
    vel.copy(point).sub(prev).divideScalar(dt);
    const power = Math.min(1, Math.hypot(e.clientX - startX, e.clientY - startY) / T.powerRange) * T.powerGain;
    const total = T.speed * Math.max(T.minScale, power);
    const dir = new THREE.Vector3();
    if (vel.length() > 0.5) {
      dir.copy(vel).normalize();
    } else {
      raycaster.setFromCamera(ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1), camera);
      dir.copy(raycaster.ray.direction);
    }
    physics.releaseHeld(dir.x * total, dir.y * total, dir.z * total);
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button === 2 || (e.button === 0 && e.shiftKey)) beginHold(e);
  });
  canvas.addEventListener('pointermove', moveHold);
  canvas.addEventListener('pointerup', endHold);
  canvas.addEventListener('pointercancel', (e) => {
    if (dragging && e.pointerId === pointerId) {
      dragging = false;
      pointerId = null;
      controls.enabled = true;
      physics.discardHeld();
    }
  });
  // Right-drag must not open the context menu.
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return function throwSystem() { /* input-driven; no per-frame work */ };
}