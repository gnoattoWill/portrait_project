// Game loop: requestAnimationFrame + lógica em passo fixo (acumulador).
// update(dt) recebe sempre o mesmo dt (1/stepHz); render(alpha, frameDt) desenha.
// Com limite de FPS, quadros são pulados para economizar bateria em celulares fracos.
import { CFG } from './config.js';

export const stats = { fps: 0, updMs: 0, renMs: 0, steps: 0, frames: 0, hist: new Float32Array(90), hi: 0 };

export function createLoop(update, render) {
  let acc = 0, last = 0, lastRender = 0, running = false, raf = 0, fpsT = 0, fpsN = 0;
  let paused = false, stepOnce = false;
  const frame = now => {
    raf = requestAnimationFrame(frame);
    const L = CFG.loop;
    const minGap = 1000 / L.fpsCap - 2;
    if (now - lastRender < minGap) return;
    let dt = (now - last) / 1000; last = now; lastRender = now;
    if (dt > 0.25) dt = 0.25; // voltou de segundo plano: não tenta recuperar tudo
    const STEP = 1 / L.stepHz;
    const t0 = performance.now();
    let n = 0;
    if (!paused || stepOnce) {
      acc += stepOnce ? STEP : dt; stepOnce = false;
      while (acc >= STEP && n < L.maxSteps) { update(STEP); acc -= STEP; n++; }
      if (n === L.maxSteps) acc = 0;
    }
    const t1 = performance.now();
    render(paused ? 1 : acc / STEP, dt);
    const t2 = performance.now();
    stats.updMs = stats.updMs * 0.9 + (t1 - t0) * 0.1;
    stats.renMs = stats.renMs * 0.9 + (t2 - t1) * 0.1;
    stats.steps = n; stats.frames++;
    stats.hist[stats.hi = (stats.hi + 1) % stats.hist.length] = dt * 1000;
    fpsN++; if (now - fpsT > 500) { stats.fps = Math.round(fpsN * 1000 / (now - fpsT)); fpsN = 0; fpsT = now; }
  };
  return {
    start() { if (running) return; running = true; last = lastRender = performance.now(); acc = 0; raf = requestAnimationFrame(frame); },
    stop() { running = false; cancelAnimationFrame(raf); },
    get running() { return running; },
    get paused() { return paused; },
    setPaused(p) { paused = p; },
    step() { stepOnce = true; },
  };
}
