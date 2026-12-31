// Adaptive quality: watches frame time and degrades in tiers when the
// device can't hold the target FPS. Tiers only ever go down (no oscillation
// from flapping around a threshold); a single sustained-slow window steps
// one tier lower.
//
//   tier 0: full quality
//   tier 1: pixel ratio capped at 1
//   tier 2: grass density halved
//   tier 3: shadows off
export function createQualitySystem(renderer, grass, S, onTier) {
  const Q = S.quality;
  let tier = 0;
  let frames = 0;
  let slowFrames = 0;
  let last = performance.now();
  const thresholdMs = 1000 / Q.targetFps;

  function applyTier(t) {
    tier = t;
    if (t >= 1) renderer.setPixelRatio(1);
    if (t >= 2 && grass) grass.count = Math.floor(S.grass.count * Q.grassScaleDown);
    if (t >= 3) renderer.shadowMap.enabled = false;
    onTier(t);
  }

  // Called once per rendered frame; measures real frame time, not sim time.
  return function qualitySystem() {
    const now = performance.now();
    const dt = now - last;
    last = now;
    if (dt <= 0 || dt > 500) return; // tab was hidden or a huge hitch: ignore
    frames++;
    if (dt > thresholdMs * Q.slowFactor) slowFrames++;
    if (frames >= Q.window) {
      const slowRatio = slowFrames / frames;
      if (slowRatio >= Q.slowRatio && tier < Q.maxTier) applyTier(tier + 1);
      frames = 0;
      slowFrames = 0;
    }
  };
}