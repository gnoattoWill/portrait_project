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

  zoneOf(y) { return y > innerHeight * (1 - settings.moveZone) ? 'move' : 'act'; }

  layout() {
    const s = settings.joystickSize;
    this.base.style.width = this.base.style.height = s + 'px';
    this.knob.style.width = this.knob.style.height = (s * 0.42) + 'px';
    this.base.style.setProperty('--joy-op', settings.joystickOpacity);
    this.line.style.top = ((1 - settings.moveZone) * 100) + '%';
    document.documentElement.style.setProperty('--mz', (settings.moveZone * 100) + '%');
    this.line.hidden = !settings.showZoneLine;
  }
  layoutJoystick() { this.layout(); }
  setBuildMode(on) { this.buildMode = on; }

  down(e) {
    if (e.button === 2) return;
    this.canvas.setPointerCapture?.(e.pointerId);
    const zone = this.zoneOf(e.clientY);
    const p = { zone, x0: e.clientX, y0: e.clientY, t0: e.timeStamp || performance.now(), moved: 0, lastY: e.clientY, stepped: false };
    this.pointers.set(e.pointerId, p);
    if (zone === 'move' && !this.joy.active) {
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
    if (this.joy.active && e.pointerId === this.joy.id) {
      const R = settings.joystickSize / 2;
      let dx = (e.clientX - this.joy.cx) / R, dy = (e.clientY - this.joy.cy) / R;
      const m = Math.hypot(dx, dy);
      if (m > 1) { dx /= m; dy /= m; }
      this.joy.x = dx; this.joy.y = dy;
      this.knob.style.transform = `translate(${dx * R * 0.6}px, ${dy * R * 0.6}px)`;
    } else if (p.zone === 'act' && this.buildMode) this.fire('buildMove', e);
    else if (p.zone === 'act' && this.contOpen) {
      // container: deslizar ↑↓ percorre a lista ativa
      const STEP = 46;
      while (e.clientY - p.lastY > STEP) { p.lastY += STEP; p.stepped = true; this.fire('contStep', 1); }
      while (e.clientY - p.lastY < -STEP) { p.lastY -= STEP; p.stepped = true; this.fire('contStep', -1); }
    }
    else if (p.zone === 'act' && this.invOpen && !this.contOpen) {
      // deslizar para cima/baixo percorre a lista do inventário
      const STEP = 46;
      const side = p.x0 < innerWidth / 2 ? 'left' : 'right';
      while (e.clientY - p.lastY > STEP) { p.lastY += STEP; p.stepped = true; this.fire('panelStep', { d: 1, side }); }
      while (e.clientY - p.lastY < -STEP) { p.lastY -= STEP; p.stepped = true; this.fire('panelStep', { d: -1, side }); }
    }
    if (e.pointerType === 'mouse') this.fire('hover', e);
  }

  up(e, cancel = false) {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    this.pointers.delete(e.pointerId);
    // usa o horário do próprio evento: com FPS baixo o processamento atrasa e o toque pareceria longo
    const quick = ((e.timeStamp || performance.now()) - p.t0) < settings.tapTime * 1000 && p.moved < 24;
    if (this.joy.active && e.pointerId === this.joy.id) this.endJoy();
    if (p.zone === 'act' && this.buildMode) { this.fire('buildUp', e); return; }
    if (cancel && !(p.zone === 'move' && quick)) return;
    if (p.zone === 'move' && quick) { this.fire(this.buildMode ? 'buildTap' : 'attackTap', e); return; }
    if (p.zone !== 'act') return;
    const dx = e.clientX - p.x0, dy = e.clientY - p.y0;
    const horiz = Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.3;
    if (this.contOpen) {
      // container aberto: ↑↓ escolhe o item, ← → troca de lista (para fora fecha), toque passa o item
      if (horiz) this.fire('contSide', dx < 0 ? 'left' : 'right');
      else if (p.moved < 30) this.fire('contTap');
      else if (!p.stepped && Math.abs(dy) > 25) this.fire('contStep', dy > 0 ? 1 : -1);
      return;
    }
    if (this.invOpen) {
      // algum painel aberto (inventário à direita, baú/saque à esquerda)
      const side = p.x0 < innerWidth / 2 ? 'left' : 'right';
      if (horiz) this.fire('panelSwipe', { dir: dx > 0 ? 'right' : 'left' });
      else if (p.moved < 30) this.fire('panelTap', { side });
      else if (!p.stepped && Math.abs(dy) > 25) this.fire('panelStep', { d: dy > 0 ? 1 : -1, side });
    } else {
      const vert = Math.abs(dy) > 50 && Math.abs(dy) > Math.abs(dx) * 1.3;
      if (horiz && dx < 0) this.fire('invOpen', e); // deslizar ← abre o inventário (vem da direita)
      else if (vert) this.fire('swipeV', dy > 0 ? 1 : -1);
      else if (p.moved < 30 || (!horiz && Math.abs(dy) < 40)) this.fire('interactTap', e);
    }
  }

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
