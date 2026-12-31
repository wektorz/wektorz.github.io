// Wind system: one shared time value drives the grass shader and the
// dust drift. Frozen under prefers-reduced-motion.
export function createWindSystem(wind, dustGeo, S, updateDust, reducedMotion) {
  return function windSystem(simDt) {
    if (reducedMotion.matches) return;
    wind.uTime.value += simDt;
    updateDust(dustGeo, S, wind.uTime.value);
  };
}