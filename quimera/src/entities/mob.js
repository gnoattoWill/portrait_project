// Mob fraco (Pompom): máquina de estados simples.
//   parado → passeando ⇄ parado;  vê o jogador → perseguindo (A*) → preparando (treme) → bote → descanso → perseguindo
//   levou golpe → atordoado → perseguindo;  vida 0 → morto
import { CFG } from '../core/config.js';
import { rand, dirIndex, angOf, angDiff, lerp } from '../core/util.js';
import { makeBody } from '../world/physics.js';

export const MOB_STATES = {
  idle: { label: 'Parado', to: ['wander', 'chase'] },
  wander: { label: 'Passeando', to: ['idle', 'chase'] },
  chase: { label: 'Perseguindo', to: ['windup', 'wander'] },
  windup: { label: 'Preparando bote', to: ['lunge'] },
  lunge: { label: 'Bote', to: ['recover'] },
  recover: { label: 'Descansando', to: ['chase'] },
  hurt: { label: 'Atordoado', to: ['chase', 'dead'] },
  dead: { label: 'Morto', to: [] },
};

let nextId = 1;
export class Mob {
  constructor(x, z) {
    this.id = 'mob' + nextId++;
    this.body = makeBody(x, z, CFG.fisica.mobRadius, 0.8);
    this.hp = CFG.logica.mobHp; this.ang = Math.random() * 6.28;
    this.state = 'idle'; this.t = rand(0.5, 2); this.st = 0;
    this.path = null; this.pathT = 0; this.wx = x; this.wz = z;
    this.hop = 0; this.flash = 0; this.dead = false; this.remove = false; this.deadT = 0;
    this.home = { x, z }; this.hitPlayer = false;
  }
  get x() { return this.body.x; } get z() { return this.body.z; }
  set(state, t = 0) { this.state = state; this.t = t; this.st = 0; }

  damage(game, dmg, fromX, fromZ) {
    if (this.dead) return;
    this.hp -= dmg; this.flash = 1;
    const dx = this.x - fromX, dz = this.z - fromZ, l = Math.hypot(dx, dz) || 1;
    game.physics.impulse(this.body, dx / l, dz / l, 6, 3);
    if (this.hp <= 0) { this.dead = true; this.set('dead'); this.body.solid = false; game.onMobKilled(this); }
    else this.set('hurt', 0.35);
  }

  update(dt, game) {
    const I = CFG.ia, b = this.body, p = game.player;
    this.st += dt; this.flash = Math.max(0, this.flash - dt * 5);
    b.mx = 0; b.mz = 0;
    if (this.dead) { this.deadT += dt; if (this.deadT > 0.6) this.remove = true; return; }
    const dx = p.x - this.x, dz = p.z - this.z, d = Math.hypot(dx, dz);
    const sees = !p.dead && d < I.sight && (d < 2 || game.path.los(this.x, this.z, p.x, p.z));
    const moveTo = (tx, tz, sp) => {
      const ex = tx - this.x, ez = tz - this.z, l = Math.hypot(ex, ez);
      if (l < 0.05) return true;
      b.mx = ex / l * sp; b.mz = ez / l * sp;
      this.ang += angDiff(this.ang, angOf(ex, ez)) * Math.min(1, dt * 10);
      this.hop += dt * sp * 3.2;
      return l < 0.3;
    };
    switch (this.state) {
      case 'idle':
        if (sees) { this.set('chase'); game.fxMark(this, '!'); break; }
        this.t -= dt;
        if (this.t <= 0) {
          const a = Math.random() * 6.28, r = rand(1, 3);
          this.wx = this.home.x + Math.cos(a) * r; this.wz = this.home.z + Math.sin(a) * r;
          this.set('wander', 3);
        }
        break;
      case 'wander':
        if (sees) { this.set('chase'); game.fxMark(this, '!'); break; }
        this.t -= dt;
        if (moveTo(this.wx, this.wz, I.wanderSpeed) || this.t <= 0 || b.hitWall) this.set('idle', rand(0.8, 2.2));
        break;
      case 'chase': {
        if (p.dead || d > I.sight * 1.6) { this.set('wander', 2); this.wx = this.home.x; this.wz = this.home.z; break; }
        if (d < I.attackRange) { this.set('windup', I.windup); this.ang = angOf(dx, dz); game.audio.play('telegraph'); break; }
        this.pathT -= dt;
        if (game.path.los(this.x, this.z, p.x, p.z)) { this.path = null; moveTo(p.x, p.z, I.chaseSpeed); }
        else {
          if (this.pathT <= 0 || !this.path) { this.path = game.path.find(this.x, this.z, p.x, p.z, 900); this.pathT = I.pathEvery; }
          if (this.path && this.path.length) { const w = this.path[0]; if (moveTo(w.x, w.z, I.chaseSpeed)) this.path.shift(); }
          else moveTo(p.x, p.z, I.chaseSpeed);
        }
        break;
      }
      case 'windup':
        this.t -= dt;
        if (this.t <= 0) { this.set('lunge', 0.28); this.hitPlayer = false; }
        break;
      case 'lunge': {
        this.t -= dt;
        b.mx = Math.sin(this.ang) * I.lungeSpeed; b.mz = Math.cos(this.ang) * I.lungeSpeed;
        this.hop += dt * 12;
        if (!this.hitPlayer && d < this.body.r + p.body.r + 0.15) {
          this.hitPlayer = true;
          p.hurt(game, CFG.logica.mobDmg, this.x, this.z, 4, 2);
        }
        if (this.t <= 0) this.set('recover', I.cooldown);
        break;
      }
      case 'recover':
        this.t -= dt; if (this.t <= 0) this.set('chase');
        break;
      case 'hurt':
        this.t -= dt; if (this.t <= 0) this.set('chase');
        break;
    }
  }
  draw(game, a) {
    const R = game.renderer, b = this.body;
    const x = lerp(b.px, b.x, a), z = lerp(b.pz, b.z, a), y = lerp(b.py, b.y, a);
    let frame = this.state === 'windup' ? 2 : (Math.sin(this.hop) > 0 ? 1 : 0);
    const o = this._o || (this._o = {});
    o.x = x; o.z = z; o.y = y + (this.state === 'lunge' || this.state === 'wander' || this.state === 'chase' ? Math.abs(Math.sin(this.hop)) * 0.12 : 0);
    o.flash = this.flash; o.alpha = this.dead ? Math.max(0, 1 - this.deadT * 2) : 1;
    o.sx = this.dead ? 1 + this.deadT : 1; o.sy = this.dead ? 1 - this.deadT * 1.4 : 1;
    if (this.state === 'windup') { o.x += (Math.random() - 0.5) * 0.06; frame = 2; }
    R.shadow(x, z, 0.4, 0.22);
    R.sprite(game.sprites.mob(dirIndex(this.ang), frame), o);
  }
}
