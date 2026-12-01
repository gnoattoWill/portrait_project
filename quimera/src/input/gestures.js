// Reconhecedor de gestos: joystick flutuante (em qualquer canto da tela), toque, segurar, deslizar e pinça.
// Também traduz o teclado (para testar no computador). Os limites vêm de CFG.input.
import { CFG } from '../core/config.js';

export class Gestures {
  constructor(el, h = {}) {
    this.el = el; this.h = h;
    this.ptrs = new Map();
    this.joy = { active: false, id: -1, bx: 0, by: 0, kx: 0, ky: 0, vx: 0, vy: 0 };
    this.keys = new Set(); this.kbx = 0; this.kby = 0;
    this.enabled = true; this.joystick = true;
    this.last = '—'; this.lastT = 0; this.log = [];
    this.pinch = null;
    const opt = { passive: false };
    el.addEventListener('pointerdown', e => this.down(e), opt);
    el.addEventListener('pointermove', e => this.move(e), opt);
    el.addEventListener('pointerup', e => this.up(e), opt);
    el.addEventListener('pointercancel', e => this.up(e, true), opt);
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('wheel', e => { e.preventDefault(); this.emit('pinch', e.deltaY < 0 ? 1.08 : 1 / 1.08); }, opt);
    addEventListener('blur', () => this.reset());
  }
  emit(name, ...a) {
    if (name !== 'pinch') { this.last = name; this.lastT = performance.now(); this.log.unshift(name); this.log.length = Math.min(this.log.length, 8); }
    const fn = this.h['on' + name[0].toUpperCase() + name.slice(1)];
    if (fn && this.enabled) fn(...a);
  }
  reset() { this.ptrs.clear(); this.endJoy(); this.pinch = null; this.keys.clear(); this.kbx = this.kby = 0; }
  endJoy() { const j = this.joy; j.active = false; j.id = -1; j.kx = j.ky = j.vx = j.vy = 0; }

  down(e) {
    if (!this.enabled) return;
    e.preventDefault();
    try { this.el.setPointerCapture(e.pointerId); } catch { /* */ }
    const p = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t0: performance.now(), mode: 'pending' };
    this.ptrs.set(e.pointerId, p);
    if (this.ptrs.size === 2) {
      const [a, b] = [...this.ptrs.values()];
      const other = a === p ? b : a;
      // dois dedos parados = pinça; se um deles já é o joystick, o segundo só vale como toque
      if (other.mode !== 'joy') {
        other.mode = 'pinch'; p.mode = 'pinch';
        this.pinch = { a: other, b: p, d: Math.hypot(other.x - p.x, other.y - p.y) || 1 };
      }
    }
  }
  move(e) {
    const p = this.ptrs.get(e.pointerId); if (!p) return;
    e.preventDefault();
    p.x = e.clientX; p.y = e.clientY;
    const I = CFG.input;
    if (p.mode === 'pinch' && this.pinch) {
      const { a, b } = this.pinch, d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      const k = Math.pow(d / this.pinch.d, I.pinchSens);
      if (Math.abs(k - 1) > 0.005) { this.emit('pinch', k); this.pinch.d = d; }
      return;
    }
    const dx = p.x - p.x0, dy = p.y - p.y0;
    if (p.mode === 'pending' && dx * dx + dy * dy > I.moveTol * I.moveTol) {
      if (this.joystick && !this.joy.active) { p.mode = 'joy'; const j = this.joy; j.active = true; j.id = p.id; j.bx = p.x0; j.by = p.y0; }
      else p.mode = 'drag';
    }
    if (p.mode === 'joy') this.updJoy(p);
  }
  updJoy(p) {
    const j = this.joy, R = CFG.input.joyRadius, dx = p.x - j.bx, dy = p.y - j.by, len = Math.hypot(dx, dy);
    // a base segue o dedo quando ele passa muito do raio
    if (len > R * 1.5) { const k = (len - R * 1.5) / len; j.bx += dx * k; j.by += dy * k; }
    const ddx = p.x - j.bx, ddy = p.y - j.by, l2 = Math.hypot(ddx, ddy), kk = l2 > R ? R / l2 : 1;
    j.kx = ddx * kk; j.ky = ddy * kk;
    const dead = CFG.input.joyDead, m = Math.max(0, Math.min(1, (Math.min(l2, R) - dead) / (R - dead)));
    j.vx = l2 > 0 ? (ddx / l2) * m : 0; j.vy = l2 > 0 ? (ddy / l2) * m : 0;
  }
  up(e, cancel) {
    const p = this.ptrs.get(e.pointerId); if (!p) return;
    this.ptrs.delete(e.pointerId);
    const I = CFG.input, dur = performance.now() - p.t0, dx = p.x - p.x0, dy = p.y - p.y0, d = Math.hypot(dx, dy);
    if (p.mode === 'pinch') {
      if (this.pinch) { const o = this.pinch.a === p ? this.pinch.b : this.pinch.a; o.mode = 'ignored'; this.pinch = null; }
      return;
    }
    if (cancel) { if (this.joy.id === p.id) this.endJoy(); return; }
    if (p.mode === 'pending' && dur <= I.tapMs) this.emit('tap', p.x, p.y);
    else if (p.mode === 'held') this.emit('holdEnd');
    else if ((p.mode === 'joy' || p.mode === 'drag') && dur <= I.swipeMs && d >= I.swipePx) this.emit('swipe', dx / d, dy / d);
    if (this.joy.id === p.id) this.endJoy();
  }
  // chamado a cada passo: detecta o "segurar"
  update() {
    const now = performance.now(), I = CFG.input;
    for (const p of this.ptrs.values()) if (p.mode === 'pending' && now - p.t0 >= I.holdMs) { p.mode = 'held'; this.emit('hold', p.x, p.y); }
  }
  // vetor de movimento final (joystick ou teclado), com comprimento ≤ 1, em coordenadas de tela
  get mx() { return this.joy.active ? this.joy.vx : this.kbx; }
  get my() { return this.joy.active ? this.joy.vy : this.kby; }
  get holding() { for (const p of this.ptrs.values()) if (p.mode === 'held' || p.mode === 'pending') return true; return this.keys.has('touch'); }

  key(e, down) {
    const k = e.key.toLowerCase();
    if (down && e.repeat) return;
    if (down) this.keys.add(k); else this.keys.delete(k);
    const has = (...a) => a.some(x => this.keys.has(x));
    let x = (has('d', 'arrowright') ? 1 : 0) - (has('a', 'arrowleft') ? 1 : 0), y = (has('s', 'arrowdown') ? 1 : 0) - (has('w', 'arrowup') ? 1 : 0);
    const l = Math.hypot(x, y) || 1; this.kbx = x / l; this.kby = y / l;
    if (!down) { if (k === 'e') this.emit('holdEnd'); return; }
    if (k === ' ' || k === 'enter') this.emit('tap', innerWidth / 2, innerHeight / 2);
    else if (k === 'e') this.emit('hold', innerWidth / 2, innerHeight / 2);
    else if (k === 'q' || k === 'shift') { const lx = this.kbx || 0, ly = this.kby || 0; this.emit('swipe', lx, ly); }
    else if (k === '=' || k === '+') this.emit('pinch', 1.1);
    else if (k === '-') this.emit('pinch', 1 / 1.1);
  }
}

// Deslizar simples para menus (esquerda/direita) sobre um elemento DOM
export function swipeLR(el, onLeft, onRight, onTap) {
  let x0 = 0, y0 = 0, t0 = 0, id = -1;
  el.addEventListener('pointerdown', e => { id = e.pointerId; x0 = e.clientX; y0 = e.clientY; t0 = performance.now(); });
  el.addEventListener('pointerup', e => {
    if (e.pointerId !== id) return; id = -1;
    const dx = e.clientX - x0, dy = e.clientY - y0, dt = performance.now() - t0;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2 && dt < 600) (dx < 0 ? onLeft : onRight)();
    else if (Math.hypot(dx, dy) < 10 && dt < 350 && onTap) onTap(e);
  });
}
