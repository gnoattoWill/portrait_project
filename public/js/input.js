// Entrada por zonas de tela:
//  • parte de baixo (moveZone): joystick transparente que nasce onde tocar;
//    um toque rápido (sem arrastar) ataca.
//  • parte de cima: toque para interagir / travar a mira num inimigo.
// Também aceita teclado (WASD/setas, Shift corre, F/Espaço ataca) e gamepad.
import { settings } from './settings.js';

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.joy = { x: 0, y: 0, active: false, id: null, cx: 0, cy: 0 };
    this.actions = new Set();
    this.enabled = true;
    this.buildMode = false;
    this.handlers = {};
    this.pointers = new Map(); // id -> {zone, x0, y0, t0, moved}

    addEventListener('keydown', e => {
      if (isTyping(e)) return;
      const k = e.key.toLowerCase();
      if (!this.keys.has(k)) this.actions.add('key:' + k);
      this.keys.add(k);
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    });
    addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase()));
    addEventListener('blur', () => { this.keys.clear(); this.endJoy(); });

    this.base = document.getElementById('joybase');
    this.knob = document.getElementById('joyknob');
    this.line = document.getElementById('zoneline');

    canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('pointerdown', e => this.down(e));
    canvas.addEventListener('pointermove', e => this.move(e));
    canvas.addEventListener('pointerup', e => this.up(e));
    canvas.addEventListener('pointercancel', e => this.up(e, true));
    addEventListener('resize', () => this.layout());
    this.layout();
  }

  on(name, f) { this.handlers[name] = f; }
  fire(name, e) { this.handlers[name]?.(e); }

  // modo "tela inteira": qualquer lugar é joystick; ações viram gestos (configuráveis)
  // só existe o controle de tela inteira, também no modo construção:
  // arrastar anda, tocar constrói na célula tocada, segurar e arrastar pinta
  get fullMode() { return true; }
  zoneOf() { return 'full'; }

  layout() {
    const s = settings.joystickSize;
    this.base.style.width = this.base.style.height = s + 'px';
    this.knob.style.width = this.knob.style.height = (s * 0.42) + 'px';
    this.base.style.setProperty('--joy-op', settings.joystickOpacity);
    this.line.style.top = ((1 - settings.moveZone) * 100) + '%';
    document.documentElement.style.setProperty('--mz', (settings.moveZone * 100) + '%');
    this.line.hidden = true;
  }
  layoutJoystick() { this.layout(); }
  setBuildMode(on) { this.buildMode = on; this.layout(); }

  down(e) {
    if (e.button === 2) return;
    this.canvas.setPointerCapture?.(e.pointerId);
    const zone = this.zoneOf(e.clientY);
    const p = { zone, x0: e.clientX, y0: e.clientY, cx: e.clientX, cy: e.clientY, t0: e.timeStamp || performance.now(), moved: 0, gesture: null };
    // pinça: dois dedos na tela ao mesmo tempo podem dar zoom
    const others = [...this.pointers.entries()];
    if (settings.pinchZoom && others.length === 1) {
      const [oid, o] = others[0];
      this.pinch = { a: oid, b: e.pointerId, d0: Math.hypot(e.clientX - o.cx, e.clientY - o.cy), on: false };
      this.pinch.dPrev = this.pinch.d0;
    }
    // inventário: um gesto por vez — um segundo dedo na parte de cima é ignorado
    if (zone === 'act' && !this.buildMode && [...this.pointers.values()].some(q => q.zone === 'act' && !q.ignore)) p.ignore = true;
    if (zone === 'full') {
      // segundo dedo: candidato a "toque com dois dedos"; o primeiro deixa de valer como gesto
      const other = [...this.pointers.values()].find(q => q.zone === 'full' && !q.second);
      if (other) { other.used = true; p.second = true; this.pointers.set(e.pointerId, p); return; }
      // segurar parado = "toque longo"
      p.lpTimer = setTimeout(() => {
        if (this.pointers.get(e.pointerId) !== p || p.moved >= 18 || p.used) return;
        p.used = true;
        // construção: segurar começa a pintar (arrastando)
        if (this.buildMode) { p.painting = true; if (this.joy.active && this.joy.id === e.pointerId) this.endJoy(); this.fire('buildDown', { clientX: p.cx, clientY: p.cy }); }
        else this.gesture('long');
      }, (this.buildMode ? 0.35 : settings.longPressTime) * 1000);
    }
    this.pointers.set(e.pointerId, p);
    if ((zone === 'move' || zone === 'full') && !this.joy.active) {
      this.joy.active = true; this.joy.id = e.pointerId;
      this.joy.cx = e.clientX; this.joy.cy = e.clientY; this.joy.x = this.joy.y = 0;
      const s = settings.joystickSize;
      this.base.style.left = (e.clientX - s / 2) + 'px';
      this.base.style.top = (e.clientY - s / 2) + 'px';
      this.base.hidden = false;
      this.knob.style.transform = '';
    }
    if (zone === 'act' && this.buildMode) this.fire('buildDown', e);
  }

  move(e) {
    const p = this.pointers.get(e.pointerId);
    if (!p) { if (e.pointerType === 'mouse') this.fire('hover', e); return; }
    p.moved = Math.max(p.moved, Math.hypot(e.clientX - p.x0, e.clientY - p.y0));
    p.cx = e.clientX; p.cy = e.clientY;
    if (p.painting) { this.fire('buildMove', e); return; }
    const pin = this.pinch;
    if (pin && (e.pointerId === pin.a || e.pointerId === pin.b)) {
      const A = this.pointers.get(pin.a), B = this.pointers.get(pin.b);
      if (A && B) {
        const d = Math.hypot(A.cx - B.cx, A.cy - B.cy);
        if (!pin.on && Math.abs(d - pin.d0) > 24) {
          // virou pinça: os dois dedos deixam de valer como toque/gesto/joystick
          pin.on = true; pin.dPrev = d;
          for (const q of [A, B]) { q.used = true; q.ignore = true; q.gesture = 'pinch'; q.pinched = true; }
          if (this.joy.active) this.endJoy();
        }
        if (pin.on) { this.fire('pinch', pin.dPrev / Math.max(10, d)); pin.dPrev = d; return; }
      }
    }
    if (this.joy.active && e.pointerId === this.joy.id) {
      // tela inteira: o joystick só "pega" depois de um instante — um deslize rápido é gesto, não passo
      if (p.zone === 'full' && (e.timeStamp - p.t0) < settings.swipeMaxTime * 1000 * 0.6 && !p.joyOn) { this.joy.x = this.joy.y = 0; return; }
      p.joyOn = true;
      const R = settings.joystickSize / 2;
      let dx = (e.clientX - this.joy.cx) / R, dy = (e.clientY - this.joy.cy) / R;
      const m = Math.hypot(dx, dy);
      if (m > 1) { dx /= m; dy /= m; }
      this.joy.x = dx; this.joy.y = dy;
      this.knob.style.transform = `translate(${dx * R * 0.6}px, ${dy * R * 0.6}px)`;
    } else if (p.zone === 'act' && this.buildMode) this.fire('buildMove', e);
    else if (p.zone === 'act' && !p.ignore && !p.gesture) {
      // inventário: cada toque faz UM gesto só. O primeiro movimento claro decide:
      // vertical = anda 1 item na lista; horizontal = usar/jogar fora (ao soltar)
      const dx = e.clientX - p.x0, dy = e.clientY - p.y0;
      if (Math.abs(dy) > 40 && Math.abs(dy) > Math.abs(dx) * 1.2) { p.gesture = 'step'; this.fire('invStep', dy > 0 ? 1 : -1); }
      else if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) p.gesture = 'horiz';
    }
    if (e.pointerType === 'mouse') this.fire('hover', e);
  }

  up(e, cancel = false) {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    this.pointers.delete(e.pointerId);
    if (this.pinch && (e.pointerId === this.pinch.a || e.pointerId === this.pinch.b)) { if (this.pinch.on) this.fire('pinchEnd'); this.pinch = null; }
    if (p.pinched) { clearTimeout(p.lpTimer); if (this.joy.active && e.pointerId === this.joy.id) this.endJoy(); return; }
    if (p.painting) { this.fire('buildUp', e); return; }
    // usa o horário do próprio evento: com FPS baixo o processamento atrasa e o toque pareceria longo
    const quick = ((e.timeStamp || performance.now()) - p.t0) < settings.tapTime * 1000 && p.moved < 24;
    if (this.joy.active && e.pointerId === this.joy.id) this.endJoy();
    if (p.zone === 'full') { clearTimeout(p.lpTimer); if (!cancel) this.fullUp(e, p); return; }
    if (p.zone === 'act' && this.buildMode) { this.fire('buildUp', e); return; }
    if (cancel && !(p.zone === 'move' && quick)) return;
    if (p.zone === 'move' && quick) { this.fire(this.buildMode ? 'buildTap' : 'attackTap', e); return; }
    if (p.zone !== 'act' || p.ignore) return;
    const dx = e.clientX - p.x0, dy = e.clientY - p.y0;
    // 2/3 de cima: ← usa o item ativo, → joga fora, ↑↓ percorre, toque interage/mira
    if (p.gesture === 'step') return;
    if (p.gesture === 'horiz') { if (Math.abs(dx) > 55) this.fire(dx < 0 ? 'invUse' : 'invDrop', e); return; }
    if (p.moved < 30) this.fire('interactTap', e);
  }

  // classifica o gesto ao soltar (modo tela inteira)
  fullUp(e, p) {
    const dt = (e.timeStamp || performance.now()) - p.t0;
    if (this.buildMode) { if (!p.second && !p.used && dt < settings.tapTime * 1000 && p.moved < 24) this.fire('buildTap', e); return; }
    if (p.second) { if (dt < settings.tapTime * 1000 && p.moved < 30) this.gesture('two'); return; }
    if (p.used) return;
    const dx = e.clientX - p.x0, dy = e.clientY - p.y0, d = Math.hypot(dx, dy);
    if (d >= settings.swipeMinDist && dt <= settings.swipeMaxTime * 1000) {
      const g = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
      return this.gesture(g);
    }
    if (dt < settings.tapTime * 1000 && p.moved < 24) {
      // toque duplo só atrasa o toque simples se estiver configurado para algo
      const now = e.timeStamp || performance.now();
      const dbl = settings.gest_double && settings.gest_double !== 'none';
      if (dbl && this._lastTap && now - this._lastTap.t < settings.doubleTapTime * 1000 && Math.hypot(e.clientX - this._lastTap.x, e.clientY - this._lastTap.y) < 60) {
        clearTimeout(this._tapTimer); this._lastTap = null; return this.gesture('double');
      }
      this._lastTap = { t: now, x: e.clientX, y: e.clientY };
      if (dbl) this._tapTimer = setTimeout(() => this.gesture('tap'), settings.doubleTapTime * 1000);
      else this.gesture('tap');
    }
  }
  gesture(name) { this.fire('gesture', name); }

  endJoy() {
    this.joy.active = false; this.joy.x = this.joy.y = 0; this.joy.id = null;
    this.knob.style.transform = '';
    this.base.hidden = true;
  }

  // Vetor de movimento no espaço da tela: x = direita, y = para frente (cima).
  getMove() {
    let x = 0, y = 0;
    if (!this.enabled) return { x: 0, y: 0, mag: 0 };
    const k = this.keys;
    if (k.has('w') || k.has('arrowup')) y += 1;
    if (k.has('s') || k.has('arrowdown')) y -= 1;
    if (k.has('a') || k.has('arrowleft')) x -= 1;
    if (k.has('d') || k.has('arrowright')) x += 1;
    let m = Math.hypot(x, y);
    if (m > 1) { x /= m; y /= m; m = 1; }
    if (this.joy.active) {
      const jm = Math.hypot(this.joy.x, this.joy.y);
      const dz = settings.joystickDeadzone;
      if (jm > dz) {
        const s = Math.min(1, (jm - dz) / (1 - dz)) / jm;
        x = this.joy.x * s; y = -this.joy.y * s; m = Math.hypot(x, y);
      }
    }
    const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(g => g && g.connected) : null;
    if (gp) {
      const gx = gp.axes[0] || 0, gy = gp.axes[1] || 0;
      const gm = Math.hypot(gx, gy), dz = Math.max(0.15, settings.joystickDeadzone);
      if (gm > dz) {
        const s = Math.min(1, (gm - dz) / (1 - dz)) / gm;
        x = gx * s; y = -gy * s; m = Math.hypot(x, y);
      }
      if (gp.buttons[0]?.pressed && !this._gpA) this.actions.add('attack');
      this._gpA = gp.buttons[0]?.pressed;
    }
    return { x, y, mag: Math.min(1, m) };
  }

  consume(name) {
    if (this.actions.has(name)) { this.actions.delete(name); return true; }
    return false;
  }
  endFrame() { this.actions.clear(); }
}

export function isTyping(e) {
  const t = e.target;
  return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
}
