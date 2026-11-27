// Entrada: teclado, joystick virtual (toque/mouse) e gamepad.
// Tudo é combinado num vetor analógico 2D -> movimento 360° suave.
import { settings } from './settings.js';

export class Input {
  constructor() {
    this.keys = new Set();
    this.joy = { x: 0, y: 0, active: false, id: null, cx: 0, cy: 0 };
    this.camDelta = 0; this.zoomDelta = 0;
    this.actions = new Set(); // ações disparadas neste quadro
    this.runHeld = false;
    this.enabled = true;
    this.buildMode = false;
    this.touchSeen = matchMedia('(pointer: coarse)').matches;

    addEventListener('keydown', e => {
      if (isTyping(e)) return;
      const k = e.key.toLowerCase();
      if (!this.keys.has(k)) this.actions.add('key:' + k);
      this.keys.add(k);
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    });
    addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase()));
    addEventListener('blur', () => this.keys.clear());
    addEventListener('pointerdown', e => { if (e.pointerType === 'touch') { this.touchSeen = true; this.layoutJoystick(); } }, true);

    this.zone = document.getElementById('joyzone');
    this.base = document.getElementById('joybase');
    this.knob = document.getElementById('joyknob');
    const start = e => {
      if (this.joy.active) return;
      const floating = settings.joystickFloating && !this.buildMode;
      if (e.currentTarget === this.zone && !floating) return;
      e.preventDefault();
      e.stopPropagation();
      this.joy.active = true; this.joy.id = e.pointerId;
      const r = this.base.getBoundingClientRect();
      if (floating && e.currentTarget === this.zone) {
        this.joy.cx = e.clientX; this.joy.cy = e.clientY;
        this.base.style.left = (e.clientX - r.width / 2) + 'px';
        this.base.style.top = (e.clientY - r.height / 2) + 'px';
        this.base.style.bottom = 'auto'; this.base.style.right = 'auto';
      } else { this.joy.cx = r.left + r.width / 2; this.joy.cy = r.top + r.height / 2; }
      this.base.classList.add('active');
      (e.currentTarget).setPointerCapture?.(e.pointerId);
      move(e);
    };
    const move = e => {
      if (!this.joy.active || e.pointerId !== this.joy.id) return;
      const R = settings.joystickSize / 2;
      let dx = (e.clientX - this.joy.cx) / R, dy = (e.clientY - this.joy.cy) / R;
      const m = Math.hypot(dx, dy);
      if (m > 1) { dx /= m; dy /= m; }
      this.joy.x = dx; this.joy.y = dy;
      this.knob.style.transform = `translate(${dx * R * 0.6}px, ${dy * R * 0.6}px)`;
    };
    const end = e => {
      if (e.pointerId !== this.joy.id) return;
      this.joy.active = false; this.joy.x = this.joy.y = 0; this.joy.id = null;
      this.knob.style.transform = '';
      this.base.classList.remove('active');
      this.layoutJoystick();
    };
    for (const el of [this.zone, this.base]) {
      el.addEventListener('pointerdown', start);
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', end);
      el.addEventListener('pointercancel', end);
    }
    this.layoutJoystick();
  }

  layoutJoystick() {
    const s = settings.joystickSize;
    const show = settings.joystickMode === 'always' || (settings.joystickMode === 'auto' && this.touchSeen);
    this.base.style.display = show ? '' : 'none';
    this.zone.style.display = show ? '' : 'none';
    this.zone.classList.toggle('right', settings.joystickSide === 'right');
    this.zone.style.pointerEvents = settings.joystickFloating && !this.buildMode ? 'auto' : 'none';
    document.body.classList.toggle('touch', show);
    this.base.style.width = this.base.style.height = s + 'px';
    this.knob.style.width = this.knob.style.height = (s * 0.45) + 'px';
    if (!this.joy.active) {
      this.base.style.top = 'auto';
      this.base.style.bottom = '28px';
      if (settings.joystickSide === 'right') { this.base.style.left = 'auto'; this.base.style.right = '28px'; }
      else { this.base.style.right = 'auto'; this.base.style.left = '28px'; }
    }
  }

  setBuildMode(on) { this.buildMode = on; this.layoutJoystick(); }

  // Vetor de movimento no espaço da tela: x = direita, y = para frente (cima).
  getMove() {
    let x = 0, y = 0, run = this.keys.has('shift') || this.runHeld;
    if (!this.enabled) return { x: 0, y: 0, mag: 0, run: false };
    const k = this.keys;
    if (k.has('w') || k.has('arrowup')) y += 1;
    if (k.has('s') || k.has('arrowdown')) y -= 1;
    if (k.has('a') || k.has('arrowleft')) x -= 1;
    if (k.has('d') || k.has('arrowright')) x += 1;
    let m = Math.hypot(x, y);
    if (m > 1) { x /= m; y /= m; m = 1; }

    // joystick virtual (analógico)
    if (this.joy.active) {
      const jm = Math.hypot(this.joy.x, this.joy.y);
      const dz = settings.joystickDeadzone;
      if (jm > dz) {
        const s = Math.min(1, (jm - dz) / (1 - dz)) / jm;
        x = this.joy.x * s; y = -this.joy.y * s; m = Math.hypot(x, y);
        if (settings.autoRunStick && jm > 0.97) run = true;
      }
    }
    // gamepad
    const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(g => g && g.connected) : null;
    if (gp) {
      const gx = gp.axes[0] || 0, gy = gp.axes[1] || 0;
      const gm = Math.hypot(gx, gy), dz = Math.max(0.15, settings.joystickDeadzone);
      if (gm > dz) {
        const s = Math.min(1, (gm - dz) / (1 - dz)) / gm;
        x = gx * s; y = -gy * s; m = Math.hypot(x, y);
      }
      if (gp.buttons[1]?.pressed || gp.buttons[2]?.pressed) run = true;
      const rx = gp.axes[2] || 0;
      if (Math.abs(rx) > 0.2) this.camDelta += rx * 0.04;
      if (gp.buttons[0]?.pressed && !this._gpA) this.actions.add('action');
      this._gpA = gp.buttons[0]?.pressed;
    }
    return { x, y, mag: Math.min(1, m), run };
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
