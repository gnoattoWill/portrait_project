// Único laço do jogo: requestAnimationFrame + passo fixo (acumulador).
// update(dt) sempre recebe o mesmo dt (STEP); render(alpha) recebe a fração entre dois passos
// para interpolar posições. Um quadro lento roda no máximo MAX_STEPS passos (não "explode").
export const STEP = 1 / 60;
const MAX_STEPS = 4;

export function createLoop(update, render) {
  let acc = 0, last = 0, running = false, raf = 0;
  const frame = now => {
    raf = requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25; // voltou de segundo plano: não tenta recuperar tudo
    acc += dt;
    let n = 0;
    while (acc >= STEP && n < MAX_STEPS) { update(STEP); acc -= STEP; n++; }
    if (n === MAX_STEPS) acc = 0;
    render(acc / STEP);
  };
  return {
    start() { if (running) return; running = true; last = performance.now(); acc = 0; raf = requestAnimationFrame(frame); },
    stop() { running = false; cancelAnimationFrame(raf); },
    get running() { return running; },
  };
}

// versão sem navegador (testes): roda n passos
export function stepN(update, n) { for (let i = 0; i < n; i++) update(STEP); }
