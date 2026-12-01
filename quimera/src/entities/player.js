// Jogador: movimento 360° (joystick), 8 direções de sprite, arma guardada nas costas ou empunhada,
// barra de carga do golpe (toques), rolagem (deslizar), empurrão/atordoamento.
// Os braços são um esqueleto de 2 ossos (braço + antebraço) resolvido com cinemática inversa a cada quadro.
import { CFG } from '../core/config.js';
import { clamp, lerp, dirIndex, angDiff, angOf } from '../core/util.js';
import { makeBody } from '../world/physics.js';
import { armColors, OUT } from '../art/character.js';

const tmpA = { x: 0, y: 0, s: 0, d: 0 }, tmpB = { x: 0, y: 0, s: 0, d: 0 }, tmpC = { x: 0, y: 0, s: 0, d: 0 };
// projeção no "espaço do billboard": ponto no chão projetado + altura × escala (como o sprite em pé)
const projB = (cam, x, hgt, z, o) => { if (!cam.project(x, 0, z, o)) return false; o.y -= hgt * o.s; return true; };

export class Player {
  constructor(look, x, z, id = 'player') {
    this.id = id; this.look = look; this.colors = armColors(look);
    this.body = makeBody(x, z, CFG.fisica.playerRadius, 1);
    this.ang = 0; this.walkT = 0; this.moving = 0; this.speed = 0;
    this.drawn = false; this.drawBlend = 0;
    this.charge = 0; this.lastTap = -9; this.swingT = -1; this.swingAng = 0; this.hitDone = false;
    this.rollT = -1; this.rollCd = 0; this.rollX = 0; this.rollZ = 0;
    this.stunT = 0; this.iframes = 0; this.flash = 0;
    this.hp = CFG.logica.playerHp; this.maxHp = this.hp;
    this.alpha = 1; this.targetAlpha = 1;
    this.time = 0; this.squash = 0; this.dead = false; this.lock = false;
    this.armL = null; this.armR = null; // últimas poses (mistura)
  }
  get x() { return this.body.x; } get z() { return this.body.z; }

  setDrawn(v) { this.drawn = v; this.charge = 0; }
  // toque com a arma empunhada: enche a barra; cheia → golpe
  tapCharge(game) {
    if (!this.drawn || this.stunT > 0 || this.rollT >= 0 || this.swingT >= 0 || this.dead) return false;
    const L = CFG.logica, step = 1 / L.tapsPerAttack;
    this.charge = Math.min(1, this.charge + step + 1e-6); this.lastTap = this.time;
    const n = Math.round(this.charge / step);
    game.audio.play(n >= L.tapsPerAttack ? 'charge3' : n === 1 ? 'charge1' : 'charge2');
    if (this.charge >= 0.999) this.startSwing(game);
    return true;
  }
  startSwing(game) {
    this.swingT = 0; this.swingAng = this.ang; this.hitDone = false; this.charge = 0; this.squash = 1;
    game.audio.play('swing');
  }
  roll(dx, dz, game) {
    if (!this.drawn || this.rollCd > 0 || this.stunT > 0 || this.dead || this.swingT >= 0) return false;
    const l = Math.hypot(dx, dz) || 1;
    this.rollX = dx / l; this.rollZ = dz / l; this.ang = angOf(this.rollX, this.rollZ);
    this.rollT = 0; this.charge = 0; game.audio.play('roll');
    return true;
  }
  // levou um golpe: empurra para longe e cancela o golpe que estava carregando
  hurt(game, dmg, fromX, fromZ, force, up) {
    if (this.iframes > 0 || this.rollT >= 0 || this.dead) return false;
    this.hp = Math.max(0, this.hp - dmg);
    this.iframes = CFG.logica.iframes; this.flash = 1;
    const dx = this.x - fromX, dz = this.z - fromZ, l = Math.hypot(dx, dz) || 1;
    game.physics.impulse(this.body, dx / l, dz / l, force, up);
    if (force >= CFG.fisica.knockback * 0.5) { this.stunT = CFG.logica.stunTime; this.charge = 0; this.swingT = -1; }
    game.audio.play('hurt'); game.renderer.cam.shake = Math.min(1, game.renderer.cam.shake + 0.6);
    if (this.hp <= 0) this.dead = true;
    return true;
  }

  update(dt, game, mx, my) {
    const L = CFG.logica, b = this.body;
    this.time += dt;
    this.rollCd = Math.max(0, this.rollCd - dt); this.iframes = Math.max(0, this.iframes - dt);
    this.stunT = Math.max(0, this.stunT - dt); this.flash = Math.max(0, this.flash - dt * 4);
    this.squash = Math.max(0, this.squash - dt * 5);
    this.drawBlend = lerp(this.drawBlend, this.drawn ? 1 : 0, 1 - Math.exp(-dt / Math.max(0.01, CFG.animacao.blendTime)));
    this.alpha = lerp(this.alpha, this.targetAlpha, 1 - Math.exp(-8 * dt));
    // barra baixa sozinha quando você para de tocar
    if (this.charge > 0 && this.time - this.lastTap > L.chargeGrace) this.charge = Math.max(0, this.charge - L.chargeDecay * dt);
    b.mx = 0; b.mz = 0;
    if (this.dead || this.lock) { this.moving = 0; return; }
    if (this.rollT >= 0) {
      this.rollT += dt;
      const sp = L.rollDist / L.rollTime;
      b.mx = this.rollX * sp; b.mz = this.rollZ * sp;
      if (this.rollT >= L.rollTime) { this.rollT = -1; this.rollCd = L.rollCd; }
      this.moving = 1; this.walkT += dt * CFG.animacao.walkAnim * 1.5;
      return;
    }
    if (this.swingT >= 0) {
      this.swingT += dt;
      if (!this.hitDone && this.swingT >= L.swingTime * 0.45) { this.hitDone = true; game.swordHit(this); }
      if (this.swingT >= L.swingTime) this.swingT = -1;
    }
    const m = Math.min(1, Math.hypot(mx, my));
    if (this.stunT > 0) { this.moving = 0; return; }
    if (m > 0.05) {
      let sp = L.walkSpeed * m * (this.drawn ? L.drawnSpeedMul : 1);
      if (this.swingT >= 0) sp *= 0.3;
      b.mx = mx / m * sp * m; b.mz = my / m * sp * m;
      const target = angOf(mx, my);
      if (this.swingT < 0) this.ang += angDiff(this.ang, target) * Math.min(1, dt * 18);
      this.walkT += dt * CFG.animacao.walkAnim * (0.5 + m * 0.6);
      this.moving = m; this.speed = sp;
      if (Math.floor(this.walkT / Math.PI) !== Math.floor((this.walkT - dt * CFG.animacao.walkAnim) / Math.PI) && Math.random() < 0.6) game.audio.play('step');
    } else { this.moving = 0; this.walkT = 0; }
  }

  frame() { if (!this.moving || this.rollT >= 0) return 0; const p = Math.sin(this.walkT); return p > 0.35 ? 1 : p < -0.35 ? 2 : 0; }

  draw(game, alphaInterp) {
    const R = game.renderer, S = game.sprites, b = this.body;
    const x = lerp(b.px, b.x, alphaInterp), z = lerp(b.pz, b.z, alphaInterp), y = lerp(b.py, b.y, alphaInterp);
    const dir = dirIndex(this.ang);
    const gear = this.drawBlend > 0.5 ? 'none' : 'back';
    const e = S.char(this.id, this.look, dir, this.frame(), gear);
    const A = CFG.animacao;
    const bob = this.moving ? Math.abs(Math.sin(this.walkT)) * A.bobAmp : Math.sin(this.time * 2.2) * A.bobAmp * 0.25;
    const sq = this.squash * A.squash;
    const blink = this.iframes > 0 && Math.floor(this.time * 16) % 2 === 0;
    const o = this._o || (this._o = {});
    o.x = x; o.z = z; o.y = y + bob; o.alpha = this.alpha * (blink ? 0.45 : 1); o.flash = this.flash * 0.6;
    o.sx = 1 + sq; o.sy = 1 - sq; o.rot = 0; o.flip = false;
    if (this.rollT >= 0) {
      const t = this.rollT / CFG.logica.rollTime;
      o.rot = t * Math.PI * 2 * A.rollSpin * (Math.sin(this.ang) >= 0 ? 1 : -1); o.sy = 0.85; o.y = y + Math.sin(t * Math.PI) * 0.25;
    }
    R.shadow(x, z, 0.36, 0.25 * this.alpha);
    R.sprite(e, o);
    if (this.rollT < 0) this.drawArms(game, x, y + bob, z);
  }

  // ---- esqueleto dos braços (IK de 2 ossos) ----
  drawArms(game, x, y, z) {
    const R = game.renderer, A = CFG.animacao;
    const a = this.ang, fx = Math.sin(a), fz = Math.cos(a), rx = -Math.cos(a), rz = Math.sin(a);
    const dB = this.drawBlend, c = this.charge, alpha = this.alpha;
    const swing = this.swingT >= 0 ? clamp(this.swingT / CFG.logica.swingTime, 0, 1) : -1;
    const sw = Math.sin(this.walkT) * 0.13 * A.armSwing * Math.min(1, this.moving * 2);
    const sh = 0.58, side = 0.19;
    for (const s of [1, -1]) { // 1 = braço direito (espada), -1 = esquerdo (escudo)
      const shx = x + rx * side * s, shz = z + rz * side * s;
      // alvo da mão: guardado (balança ao andar) × empunhado (espada/escudo)
      let hx0 = shx + fx * sw * s + rx * 0.04 * s, hz0 = shz + fz * sw * s + rz * 0.04 * s, hy0 = y + 0.3;
      let hx1, hz1, hy1;
      if (s === 1) {
        if (swing >= 0) {
          const arc = A.swingArc * Math.PI / 180, th = arc / 2 - arc * swing;
          const dx = fx * Math.cos(th) + rx * Math.sin(th), dz = fz * Math.cos(th) + rz * Math.sin(th);
          hx1 = x + dx * 0.4; hz1 = z + dz * 0.4; hy1 = y + 0.5 - 0.12 * swing;
        } else {
          hx1 = x + fx * (0.22 - 0.36 * c) + rx * (0.22 + 0.04 * c); hz1 = z + fz * (0.22 - 0.36 * c) + rz * (0.22 + 0.04 * c); hy1 = y + 0.4 + A.chargeRaise * c * 0.6;
        }
      } else { hx1 = x + fx * 0.24 - rx * 0.2; hz1 = z + fz * 0.24 - rz * 0.2; hy1 = y + 0.42; }
      const hx = lerp(hx0, hx1, dB), hz = lerp(hz0, hz1, dB), hy = lerp(hy0, hy1, dB);
      // profundidade do braço: lado + um pouco para a frente
      const dzx = x + rx * 0.25 * s + fx * 0.12, dzz = z + rz * 0.25 * s + fz * 0.12;
      const self = this;
      R.custom(dzx, 0, dzz, (ctx, cam) => {
        if (!projB(cam, shx, y + sh, shz, tmpA) || !projB(cam, hx, hy, hz, tmpB)) return;
        projB(cam, x, y + sh, z, tmpC);
        const k = tmpA.s;
        const L1 = A.upperArm * k, L2 = A.foreArm * k;
        let dx = tmpB.x - tmpA.x, dy = tmpB.y - tmpA.y, d = Math.hypot(dx, dy) || 0.001;
        const reach = (L1 + L2) * 0.999;
        if (d > reach) { tmpB.x = tmpA.x + dx / d * reach; tmpB.y = tmpA.y + dy / d * reach; dx = tmpB.x - tmpA.x; dy = tmpB.y - tmpA.y; d = reach; }
        const cosA = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1), ang = Math.acos(cosA), base = Math.atan2(dy, dx);
        // escolhe o cotovelo para fora do corpo
        const e1x = tmpA.x + Math.cos(base + ang) * L1, e1y = tmpA.y + Math.sin(base + ang) * L1;
        const e2x = tmpA.x + Math.cos(base - ang) * L1, e2y = tmpA.y + Math.sin(base - ang) * L1;
        const out1 = e1y + Math.abs(e1x - tmpC.x) * 0.25, out2 = e2y + Math.abs(e2x - tmpC.x) * 0.25; // cotovelo para baixo
        const ex = out1 > out2 ? e1x : e2x, ey = out1 > out2 ? e1y : e2y;
        ctx.globalAlpha = alpha;
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        const w = 0.085 * k, ow = (CFG.sprites.outline / 100) * k * 1.6 + 1;
        // sombra/contorno
        ctx.strokeStyle = OUT; ctx.lineWidth = w + ow * 2;
        ctx.beginPath(); ctx.moveTo(tmpA.x, tmpA.y); ctx.lineTo(ex, ey); ctx.lineTo(tmpB.x, tmpB.y); ctx.stroke();
        ctx.strokeStyle = self.colors.sleeve; ctx.lineWidth = w;
        ctx.beginPath(); ctx.moveTo(tmpA.x, tmpA.y); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.strokeStyle = self.colors.skin;
        ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(tmpB.x, tmpB.y); ctx.stroke();
        ctx.fillStyle = self.colors.skin; ctx.strokeStyle = OUT; ctx.lineWidth = ow;
        ctx.beginPath(); ctx.arc(tmpB.x, tmpB.y, w * 0.75, 0, 7); ctx.fill(); ctx.stroke();
        if (dB > 0.5) {
          if (s === 1) self.drawSword(ctx, cam, hx, hy, hz, swing, fx, fz, rx, rz, k, ow);
          else self.drawShield(ctx, tmpB.x, tmpB.y, k, ow, fz);
        }
        ctx.globalAlpha = 1;
      });
    }
  }
  drawSword(ctx, cam, hx, hy, hz, swing, fx, fz, rx, rz, k, ow) {
    const A = CFG.animacao, c = this.charge;
    let dx, dy, dz;
    if (swing >= 0) {
      const arc = A.swingArc * Math.PI / 180, th = arc / 2 - arc * swing;
      dx = fx * Math.cos(th) + rx * Math.sin(th); dz = fz * Math.cos(th) + rz * Math.sin(th); dy = 0.1;
    } else {
      dx = lerp(fx * 0.55, -fx * 0.5 + rx * 0.2, c); dz = lerp(fz * 0.55, -fz * 0.5 + rz * 0.2, c); dy = lerp(0.6, 0.85, c);
    }
    const l = Math.hypot(dx, dy, dz) || 1, len = 0.8;
    if (!projB(cam, hx + dx / l * len, hy + dy / l * len, hz + dz / l * len, tmpC)) return;
    const bx = tmpB.x, by = tmpB.y;
    const w = 0.07 * k;
    ctx.lineCap = 'round';
    ctx.strokeStyle = OUT; ctx.lineWidth = w + ow * 2; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(tmpC.x, tmpC.y); ctx.stroke();
    ctx.strokeStyle = '#e4ecf4'; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(tmpC.x, tmpC.y); ctx.stroke();
    // guarda da espada
    const gx = -(tmpC.y - by), gy = tmpC.x - bx, gl = Math.hypot(gx, gy) || 1, gs = 0.1 * k;
    ctx.strokeStyle = OUT; ctx.lineWidth = w * 0.9 + ow * 2;
    ctx.beginPath(); ctx.moveTo(bx - gx / gl * gs, by - gy / gl * gs); ctx.lineTo(bx + gx / gl * gs, by + gy / gl * gs); ctx.stroke();
    ctx.strokeStyle = '#c89a3a'; ctx.lineWidth = w * 0.9;
    ctx.beginPath(); ctx.moveTo(bx - gx / gl * gs, by - gy / gl * gs); ctx.lineTo(bx + gx / gl * gs, by + gy / gl * gs); ctx.stroke();
    // rastro do golpe
    if (swing >= 0 && swing < 0.9) {
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = w * 2.5;
      ctx.beginPath(); ctx.moveTo(tmpC.x, tmpC.y); ctx.lineTo(tmpC.x - (tmpC.x - bx) * 0.15 + (Math.random() - 0.5) * 2, tmpC.y - (tmpC.y - by) * 0.15); ctx.stroke();
    }
  }
  drawShield(ctx, x, y, k, ow, fz) {
    const r = 0.17 * k, sq = 0.45 + 0.55 * Math.abs(fz);
    ctx.fillStyle = '#b8553a'; ctx.strokeStyle = OUT; ctx.lineWidth = ow;
    ctx.beginPath(); ctx.ellipse(x, y, r * sq, r * 1.1, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f2c64a'; ctx.beginPath(); ctx.ellipse(x, y, r * 0.45 * sq, r * 0.5, 0, 0, 7); ctx.fill(); ctx.stroke();
  }
}
