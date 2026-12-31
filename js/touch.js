import * as THREE from 'three';

// Touch controls: phone detection plus the touch mapping for ball play.
//   tap                    -> drop a ball at the tapped world point
//   long-press then drag   -> slingshot: ball held at the finger, released
//                             with the drag velocity (flick to throw)
//   pinch                  -> zoom (handled by OrbitControls)
// Desktop input (mouse right-drag, Space) is untouched.
export function isTouchDevice() {
  return (navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches)
    || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
}

export function createTouchSystem(canvas, camera, physics, S) {
  const T = S.physics.throw;
  const HOLD_MS = 350; // press-and-hold before a drag becomes a slingshot
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const point = new THREE.Vector3();
  const prev = new THREE.Vector3();
  const vel = new THREE.Vector3();

  let holding = false; // finger down, deciding tap vs slingshot
  let held = false; // slingshot ball spawned, dragging
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastY = 0;
  let lastT = 0;
  let holdTimer = 0;

  // World point under the finger at a fixed depth in front of the camera.
  function cursorPoint(cx, cy, out) {
    ndc.set((cx / window.innerWidth) * 2 - 1, -(cy / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    out.copy(raycaster.ray.direction).multiplyScalar(T.holdDepth).add(camera.position);
    return out;
  }

  function onTouchStart(e) {
    // Two fingers = pinch zoom; leave it to OrbitControls and drop any
    // pending tap or slingshot from the first finger.
    if (e.touches.length !== 1) {
      clearTimeout(holdTimer);
      if (held) physics.discardHeld();
      holding = false;
      held = false;
      return;
    }
    const t = e.touches[0];
    holding = true;
    held = false;
    startX = lastX = t.clientX;
    startY = lastY = t.clientY;
    lastT = performance.now();
    // After HOLD_MS without movement, the press becomes a slingshot:
    // spawn the ball at the finger.
    holdTimer = setTimeout(() => {
      if (!holding) return;
      cursorPoint(startX, startY, point);
      physics.holdBall(point.x, point.y, point.z);
      held = true;
    }, HOLD_MS);
  }

  function onTouchMove(e) {
    if (!holding || e.touches.length !== 1) return;
    const t = e.touches[0];
    const moved = Math.hypot(t.clientX - startX, t.clientY - startY);
    // Small moves before the hold threshold are taps, not drags.
    if (!held && moved > 10) {
      clearTimeout(holdTimer);
      holding = false;
      return;
    }
    if (held) {
      cursorPoint(t.clientX, t.clientY, point);
      physics.moveHeld(point.x, point.y, point.z);
    }
    lastX = t.clientX;
    lastY = t.clientY;
    lastT = performance.now();
  }

  function onTouchEnd(e) {
    clearTimeout(holdTimer);
    if (!holding) return;
    holding = false;
    if (held) {
      // Slingshot release: drag velocity, or forward at min speed for a tap.
      const dt = Math.max(8, performance.now() - lastT) / 1000;
      cursorPoint(lastX, lastY, point);
      raycaster.setFromCamera(
        new THREE.Vector2((lastX / window.innerWidth) * 2 - 1, -(lastY / window.innerHeight) * 2 + 1),
        camera
      );
      prev.copy(raycaster.ray.direction).multiplyScalar(T.holdDepth).add(camera.position);
      vel.copy(point).sub(prev).divideScalar(dt);
      const dir = new THREE.Vector3();
      if (vel.length() > 0.5) {
        dir.copy(vel).normalize();
      } else {
        raycaster.setFromCamera(ndc.set((lastX / window.innerWidth) * 2 - 1, -(lastY / window.innerHeight) * 2 + 1), camera);
        dir.copy(raycaster.ray.direction);
      }
      const power = Math.min(1, Math.hypot(lastX - startX, lastY - startY) / T.powerRange) * T.powerGain;
      const total = T.speed * Math.max(T.minScale, power);
      physics.releaseHeld(dir.x * total, dir.y * total, dir.z * total);
    } else {
      // Tap: drop a ball at the tapped world point.
      const t = e.changedTouches[0];
      cursorPoint(t.clientX, t.clientY, point);
      physics.dropAt(point.x, point.y, point.z);
    }
  }

  canvas.addEventListener('touchstart', onTouchStart, { passive: true });
  canvas.addEventListener('touchmove', onTouchMove, { passive: true });
  canvas.addEventListener('touchend', onTouchEnd);
  canvas.addEventListener('touchcancel', () => {
    clearTimeout(holdTimer);
    if (held) physics.discardHeld();
    holding = false;
    held = false;
  });

  return function touchSystem() { /* input-driven; no per-frame work */ };
}