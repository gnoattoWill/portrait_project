// Chefe: Javali-Rocha. Golpes telegrafados (marcas vermelhas no chão antes de cada golpe) e previsíveis.
// Se acertam, empurram o jogador para longe e cancelam o golpe que ele estava carregando.
//   chegada (ruge) → perseguindo → escolhe um golpe:
//     pancada (círculo na frente) · investida (faixa reta) · presas no chão (fica PRESO e vulnerável)
//     chamar mobs (ruge e aparecem Pompons) · fugir (com pouca vida, corre para longe e volta)
import { CFG } from '../core/config.js';
import { rand, dirIndex, angOf, angDiff, lerp } from '../core/util.js';
import { makeBody } from '../world/physics.js';

export const BOSS_STATES = {
  intro: { label: 'Chegada (ruge)', to: ['chase'] },
  chase: { label: 'Perseguindo', to: ['tele', 'summon', 'flee'] },
  tele: { label: 'Aviso do golpe', to: ['slam', 'charge', 'stuck'] },
  slam: { label: 'Pancada', to: ['recover'] },
  charge: { label: 'Investida', to: ['recover'] },
  stuck: { label: 'Presas no chão (vulnerável)', to: ['recover'] },
  summon: { label: 'Chamando mobs', to: ['chase'] },
  flee: { label: 'Fugindo', to: ['chase'] },
  recover: { label: 'Recuperando', to: ['chase'] },
  dead: { label: 'Derrotado', to: [] },
};

export class Boss {
  constructor(x, z) {
    this.id = 'boss';
    this.body = makeBody(x, z, CFG.fisica.bossRadius, 25);
    this.maxHp = CFG.logica.bossHp; this.hp = this.maxHp;
    this.ang = 0; this.state = 'intro'; this.t = 1.6; this.st = 0;
    this.cd = 1.2; this.summonCd = 6; this.fleeMarks = 0;
    this.attack = null; this.tele = null; this.flash = 0; this.walk = 0;
    this.dead = false; this.deadT = 0; this.path = null; this.pathT = 0; this.hitPlayer = false;
    this.home = { x, z };
  }
  get x() { return this.body.x; } get z() { return this.body.z; }
  set(state, t = 0) { this.state = state; this.t = t; this.st = 0; }
  get vulnerable() { return this.state === 'stuck'; }

  damage(game, dmg) {
    if (this.dead || this.state === 'intro') return;
    const k = this.vulnerable ? CFG.logica.stuckDmgMul : 1;
    this.hp -= dmg * k; this.flash = 1;
    game.fxText(this.x, 2.8, this.z, this.vulnerable ? 'CRÍTICO!' : '', '#ffd84a');
    if (this.hp <= 0) { this.hp = 0; this.dead = true; this.set('dead'); this.body.solid = false; this.clearTele(game); game.onBossKilled(this); }
  }
  clearTele(game) { if (this.tele) { game.removeTele(this.tele); this.tele = null; } }

  update(dt, game) {
    const I = CFG.ia, b = this.body, p = game.player;
    this.st += dt; this.flash = Math.max(0, this.flash - dt * 5);
    b.mx = 0; b.mz = 0;
    if (this.dead) { this.deadT += dt; return; }
    const dx = p.x - this.x, dz = p.z - this.z, d = Math.hypot(dx, dz);
    const face = (tx, tz, k = 6) => { this.ang += angDiff(this.ang, angOf(tx, tz)) * Math.min(1, dt * k); };
    const moveTo = (tx, tz, sp) => {
      const ex = tx - this.x, ez = tz - this.z, l = Math.hypot(ex, ez);
      if (l < 0.1) return true;
      b.mx = ex / l * sp; b.mz = ez / l * sp; face(ex, ez, 5); this.walk += dt * sp * 1.5;
      return l < 0.6;
    };
    const chaseTo = (tx, tz, sp) => {
      if (game.path.los(this.x, this.z, tx, tz)) return moveTo(tx, tz, sp);
      this.pathT -= dt;
      if (this.pathT <= 0 || !this.path) { this.path = game.path.find(this.x, this.z, tx, tz, 1500); this.pathT = I.pathEvery * 1.5; }
      if (this.path && this.path.length) { const w = this.path[0]; if (moveTo(w.x, w.z, sp)) this.path.shift(); return false; }
      return moveTo(tx, tz, sp);
    };
    this.cd -= dt; this.summonCd -= dt;
    switch (this.state) {
      case 'intro':
        face(dx, dz); this.t -= dt;
        if (this.st < dt * 1.5) { game.audio.play('roar'); game.renderer.cam.shake = 0.8; }
        if (this.t <= 0) this.set('chase');
        break;
      case 'chase': {
        if (p.dead) { face(dx, dz); break; }
        const hpF = this.hp / this.maxHp;
        if (this.fleeMarks === 0 && hpF < I.bossFleeAt || this.fleeMarks === 1 && hpF < I.bossFleeAt / 2) {
          this.fleeMarks++; this.startFlee(game); break;
        }
        if (this.summonCd <= 0 && I.bossSummon > 0 && game.aliveMobs() < I.bossSummon && Math.random() < 0.5) {
          this.set('summon', 1.2); this.summonCd = 9; game.audio.play('roar'); break;
        }
        if (this.cd <= 0) {
          if (d < 3.2) { this.startTele(game, Math.random() < 0.55 ? 'slam' : 'stuck', dx, dz); break; }
          if (d < 9 && Math.random() < 0.6) { this.startTele(game, 'charge', dx, dz); break; }
        }
        if (d > 2.2) chaseTo(p.x, p.z, I.bossSpeed); else face(dx, dz);
        break;
      }
      case 'tele': {
        this.t -= dt;
        if (this.attack === 'charge') face(p.x - this.x, p.z - this.z, 1.2), this.updateChargeTele();
        if (this.t <= 0) {
          this.clearTele(game);
          if (this.attack === 'charge') { this.set('charge', this.chargeLen / I.bossChargeSpeed); this.hitPlayer = false; game.audio.play('roar'); }
          else this.impact(game);
        }
        break;
      }
      case 'charge': {
        this.t -= dt;
        b.mx = Math.sin(this.ang) * I.bossChargeSpeed; b.mz = Math.cos(this.ang) * I.bossChargeSpeed; this.walk += dt * 14;
        if (!this.hitPlayer && d < b.r + p.body.r + 0.4) {
          this.hitPlayer = true;
          // empurra para o lado da investida
          const sx = Math.cos(this.ang), sz = -Math.sin(this.ang), side = (dx * sx + dz * sz) >= 0 ? 1 : -1;
          p.hurt(game, CFG.logica.bossDmg, this.x - sx * side * 3, this.z - sz * side * 3, CFG.fisica.knockback, CFG.fisica.knockUp);
        }
        if (this.t <= 0 || (b.hitWall && this.st > 0.15)) { if (b.hitWall) { game.renderer.cam.shake = 0.6; game.audio.play('slam'); } this.set('recover', b.hitWall ? 1.2 : 0.7); }
        break;
      }
      case 'slam': this.t -= dt; if (this.t <= 0) this.set('recover', 0.6); break;
      case 'stuck':
        this.t -= dt;
        if (Math.random() < dt * 3) game.fxText(this.x + rand(-0.6, 0.6), 1.8, this.z + 0.8, '★', '#ffd84a');
        if (this.t <= 0) { this.set('recover', 0.8); game.audio.play('roar'); }
        break;
      case 'summon':
        this.t -= dt;
        if (this.st >= 0.5 && !this.summoned) { this.summoned = true; game.audio.play('summon'); for (let i = 0; i < CFG.ia.bossSummon; i++) { const a = i / CFG.ia.bossSummon * 6.28 + rand(0, 1); game.spawnMob(this.x + Math.cos(a) * 2.4, this.z + Math.sin(a) * 2.4, true); } }
        if (this.t <= 0) { this.summoned = false; this.set('chase'); this.cd = 1; }
        break;
      case 'flee':
        this.t -= dt;
        if (chaseTo(this.fx, this.fz, I.bossSpeed * 1.5) || this.t <= 0) { this.set('chase'); this.cd = 0.5; }
        break;
      case 'recover': this.t -= dt; if (this.t <= 0) { this.set('chase'); this.cd = rand(0.6, 1.4); } break;
    }
  }
  startFlee(game) {
    // corre para o ponto mais longe do jogador entre alguns candidatos
    const p = game.player; let best = null, bd = -1;
    for (const c of game.fleePoints()) { const dd = Math.hypot(c.x - p.x, c.z - p.z); if (dd > bd) { bd = dd; best = c; } }
    this.fx = best.x; this.fz = best.z; this.path = null;
    this.set('flee', CFG.ia.bossFleeTime); game.fxText(this.x, 3, this.z, 'foge!', '#fff');
  }
  startTele(game, kind, dx, dz) {
    const I = CFG.ia;
    this.attack = kind; this.ang = angOf(dx, dz);
    const fx = Math.sin(this.ang), fz = Math.cos(this.ang);
    if (kind === 'charge') {
      this.chargeLen = 9;
      this.tele = game.addTele({ kind: 'rect', x: this.x, z: this.z, ang: this.ang, len: this.chargeLen, w: this.body.r * 2, T: I.bossTelegraph });
      this.set('tele', I.bossTelegraph);
    } else {
      const far = kind === 'stuck' ? 2.1 : 1.7, r = kind === 'stuck' ? 1.4 : 1.9;
      this.tx = this.x + fx * far; this.tz = this.z + fz * far; this.tr = r;
      const T = I.bossTelegraph * (kind === 'stuck' ? 1.25 : 1);
      this.tele = game.addTele({ kind: 'circle', x: this.tx, z: this.tz, r, T });
      this.set('tele', T);
    }
    game.audio.play('telegraph');
  }
  updateChargeTele() { if (this.tele) { this.tele.x = this.x; this.tele.z = this.z; this.tele.ang = this.ang; } }
  impact(game) {
    const p = game.player, F = CFG.fisica;
    game.audio.play('slam'); game.renderer.cam.shake = 0.9;
    game.fxRing(this.tx, this.tz, this.tr);
    if (Math.hypot(p.x - this.tx, p.z - this.tz) < this.tr + p.body.r * 0.5) p.hurt(game, CFG.logica.bossDmg, this.x, this.z, F.knockback, F.knockUp);
    if (this.attack === 'stuck') { this.set('stuck', CFG.ia.bossStuck); game.audio.play('stuck'); game.fxText(this.x, 3, this.z, 'Preso!', '#ffd84a'); }
    else this.set('slam', 0.35);
  }
  frame() {
    if (this.state === 'stuck' || (this.state === 'slam' && this.attack === 'stuck')) return 2;
    if (this.state === 'intro' || this.state === 'summon' || (this.state === 'tele' && this.attack !== 'charge')) return 3;
    return Math.sin(this.walk) > 0 ? 1 : 0;
  }
  draw(game, a) {
    const R = game.renderer, b = this.body;
    const x = lerp(b.px, b.x, a), z = lerp(b.pz, b.z, a);
    const o = this._o || (this._o = {});
    o.x = x; o.z = z; o.y = 0; o.flash = this.flash; o.alpha = this.dead ? Math.max(0, 1 - this.deadT * 0.6) : 1;
    o.sx = 1; o.sy = 1; o.rot = this.dead ? Math.min(1.4, this.deadT * 2) : 0;
    if (this.state === 'tele') { o.x += (Math.random() - 0.5) * 0.08 * Math.min(1, this.st * 2); }
    if (this.state === 'stuck') o.x += Math.sin(this.st * 30) * 0.03;
    R.shadow(x, z, 1.3, 0.25);
    R.sprite(game.sprites.boss(dirIndex(this.ang), this.frame()), o);
  }
}
