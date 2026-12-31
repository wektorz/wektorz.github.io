// Fixed-timestep simulation loop.
//
// Systems receive a constant simDt (1/simHz) regardless of the display
// refresh rate, so simulation is deterministic per step. An accumulator
// runs as many steps as needed to keep up, capped at maxFrame to avoid a
// catch-up spiral after a paused tab. Rendering happens once per frame
// with the latest simulation state.
export function createLoop({ simHz = 60, maxFrame = 0.25 } = {}) {
  const simDt = 1 / simHz;
  const systems = [];
  let render = () => {};
  let acc = 0;
  let last = null;
  let running = false;

  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    if (last === null) { last = now; return; }
    acc += Math.min((now - last) / 1000, maxFrame);
    last = now;
    while (acc >= simDt) {
      for (const system of systems) system(simDt);
      acc -= simDt;
    }
    render();
  }

  return {
    add(system) { systems.push(system); },
    onRender(fn) { render = fn; },
    start() {
      if (running) return;
      running = true;
      last = null;
      acc = 0;
      requestAnimationFrame(frame);
    },
    stop() { running = false; },
  };
}