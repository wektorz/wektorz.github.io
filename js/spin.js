import { P } from './params.js';

// Spin system: the capybara pivot rotates at spinSpeed rad/s.
// Arrow keys nudge the speed; prefers-reduced-motion freezes it.
export function createSpinSystem(pivot, reducedMotion) {
  let spinSpeed = reducedMotion.matches ? 0 : P.spin.speed;

  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') spinSpeed = Math.max(spinSpeed - P.spin.step, -P.spin.max);
    if (e.key === 'ArrowRight') spinSpeed = Math.min(spinSpeed + P.spin.step, P.spin.max);
  });

  return function spinSystem(simDt) {
    if (reducedMotion.matches) return;
    pivot.rotation.y += spinSpeed * simDt;
  };
}