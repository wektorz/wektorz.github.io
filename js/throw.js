import * as THREE from 'three';

// Throw interaction: right-drag (or Shift + left-drag) aims a throw; the
// drag vector sets direction (drag away from the press point) and distance
// sets power. Releasing launches the ball from just in front of the camera.
// Left-drag stays with OrbitControls for camera orbiting.
export function createThrowSystem(canvas, camera, controls, physics, S) {
  const T = S.physics.throw;
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const origin = new THREE.Vector3();
  const baseDir = new THREE.Vector3();
  const dragVec = new THREE.Vector3();
  const aim = new THREE.Vector3();

  let dragging = false;
  let pointerId = null;
  let startX = 0;
  let startY = 0;

  // Screen-space aim: the drag vector (release - press) is added to the
  // camera's view direction at the press point, so dragging right throws
  // right, dragging up throws up. powerRange px of drag = full power.
  function aimDirection(e) {
    ndc.set((startX / window.innerWidth) * 2 - 1, -(startY / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    baseDir.copy(raycaster.ray.direction);
    const dx = (e.clientX - startX) / window.innerWidth * 2;
    const dy = -(e.clientY - startY) / window.innerHeight * 2;
    // Build the screen-plane basis at the press point.
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    dragVec.set(0, 0, 0).addScaledVector(right, dx).addScaledVector(up, dy);
    const power = Math.min(1, Math.hypot(e.clientX - startX, e.clientY - startY) / T.powerRange) * T.powerGain;
    aim.copy(baseDir).addScaledVector(dragVec.normalize(), Math.hypot(dx, dy) * T.aimSpread * power);
    aim.normalize();
    return { aim, power };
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
    // Launch from just in front of the camera, aimed by the drag vector.
    const { aim: a, power } = aimDirection(e);
    origin.copy(camera.position).addScaledVector(a, T.spawnAhead);
    physics.throwBall(origin, a, T.speed * Math.max(T.minScale, power));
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