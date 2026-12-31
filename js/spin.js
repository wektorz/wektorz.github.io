// Spin system: the capybara pivot rotates at spin.speed rad/s.
// Arrow keys nudge the speed; prefers-reduced-motion freezes it.
export function createSpinSystem(pivot, reducedMotion, S) {
  let spinSpeed = reducedMotion.matches ? 0 : S.spin.speed;

  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') spinSpeed = Math.max(spinSpeed - S.spin.step, -S.spin.max);
    if (e.key === 'ArrowRight') spinSpeed = Math.min(spinSpeed + S.spin.step, S.spin.max);
  });

  return function spinSystem(simDt) {
    if (reducedMotion.matches) return;
    pivot.rotation.y += spinSpeed * simDt;
  };
}