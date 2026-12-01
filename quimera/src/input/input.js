// Input unificado: toque (joystick que aparece sob o dedo + toque rápido), teclado e botão "voltar".
// Tudo vira estado simples lido pelo jogo a cada passo; nada é alocado durante o jogo.
const TAP_MAX_MS = 280, DRAG_PX = 12, JOY_RADIUS = 56;

export class Input {
  constructor(el) {
    this.el = el;
    this.moveX = 0; this.moveY = 0;           // vetor de movimento (comprimento ≤ 1)
    this.joy = { active: false, id: -1, bx: 0, by: 0, kx: 0, ky: 0 };
    this.taps = Array.from({ length: 8 }, () => ({ x: 0, y: 0 })); this.tapN = 0; // toques rápidos (px CSS)
    this.keys = new Set();
    this.flags = { attack: false, interact: false, potion: false, back: false, pause: false };
    this.ptr = new Map(); // ponteiros ativos: id -> { x0, y0, t0, moved }
    this.enabled = true;

    el.addEventListener('pointerdown', e => this.down(e), { passive: false });
    el.addEventListener('pointermove', e => this.move(e), { passive: false });
    el.addEventListener('pointerup', e => this.up(e));
    el.addEventListener('pointercancel', e => this.up(e, true));
    el.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('keydown', e => this.key(e, true));
    addEventListener('keyup', e => this.key(e, false));
    addEventListener('blur', () => this.reset());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.reset(); });
    // botão voltar do Android (Capacitor). No navegador: Esc.
    const app = window.Capacitor?.Plugins?.App;
    if (app?.addListener) app.addListener('backButton', () => { this.flags.back = true; });
  }

  reset() { this.keys.clear(); this.ptr.clear(); this.joy.active = false; this.joy.id = -1; this.tapN = 0; this.updateMove(); }

  down(e) {
    if (!this.enabled) return;
    e.preventDefault();
    this.el.setPointerCapture?.(e.pointerId);
    const p = this.ptr.get(e.pointerId) || {};
    p.x0 = e.clientX; p.y0 = e.clientY; p.t0 = performance.now(); p.moved = false;
    this.ptr.set(e.pointerId, p);
  }
  move(e) {
    const p = this.ptr.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x0, dy = e.clientY - p.y0;
    if (!p.moved && dx * dx + dy * dy > DRAG_PX * DRAG_PX && !this.joy.active) {
      p.moved = true; // este dedo vira o joystick, com a base onde ele encostou
      const j = this.joy; j.active = true; j.id = e.pointerId; j.bx = p.x0; j.by = p.y0;
    }
    if (this.joy.active && this.joy.id === e.pointerId) {
      const j = this.joy, len = Math.hypot(dx, dy), k = len > JOY_RADIUS ? JOY_RADIUS / len : 1;
      j.kx = dx * k; j.ky = dy * k;
      // a base acompanha o dedo quando ele passa do raio (joystick "flutuante")
      if (len > JOY_RADIUS * 1.6) { j.bx = e.clientX - dx * k; j.by = e.clientY - dy * k; p.x0 = j.bx; p.y0 = j.by; }
      this.updateMove();
    }
  }
  up(e, cancel) {
    const p = this.ptr.get(e.pointerId);
    if (!p) return;
    this.ptr.delete(e.pointerId);
    if (this.joy.active && this.joy.id === e.pointerId) { this.joy.active = false; this.joy.id = -1; this.joy.kx = this.joy.ky = 0; this.updateMove(); return; }
    if (!cancel && !p.moved && performance.now() - p.t0 < TAP_MAX_MS && this.tapN < this.taps.length) {
      const t = this.taps[this.tapN++]; t.x = e.clientX; t.y = e.clientY;
    }
  }

  key(e, on) {
    const k = e.key.toLowerCase();
    if (on && !e.repeat) {
      if (k === ' ' || k === 'j' || k === 'f') this.flags.attack = true;
      if (k === 'e' || k === 'enter') this.flags.interact = true;
      if (k === 'q' || k === '1') this.flags.potion = true;
      if (k === 'escape' || k === 'backspace') this.flags.back = true;
      if (k === 'p') this.flags.pause = true;
    }
    if (on) this.keys.add(k); else this.keys.delete(k);
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    this.updateMove();
  }

  updateMove() {
    const K = this.keys;
    let x = (K.has('d') || K.has('arrowright') ? 1 : 0) - (K.has('a') || K.has('arrowleft') ? 1 : 0);
    let y = (K.has('s') || K.has('arrowdown') ? 1 : 0) - (K.has('w') || K.has('arrowup') ? 1 : 0);
    if (this.joy.active) { x = this.joy.kx / JOY_RADIUS; y = this.joy.ky / JOY_RADIUS; if (Math.hypot(x, y) < 0.15) x = y = 0; }
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    this.moveX = x; this.moveY = y;
  }

  consume(flag) { const v = this.flags[flag]; this.flags[flag] = false; return v; }
  // percorre os toques rápidos deste passo e zera a fila
  eachTap(fn) { for (let i = 0; i < this.tapN; i++) fn(this.taps[i].x, this.taps[i].y); this.tapN = 0; }
  clearAll() { this.tapN = 0; for (const k in this.flags) this.flags[k] = false; }
}
export { JOY_RADIUS };
