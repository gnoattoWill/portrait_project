// Inimigos e chefe. IA por estados: parado/andando → perseguindo → preparando (pisca) → atacando → recuperando.
import { ENEMIES } from '../data/enemies.js';
import { moveCircle, lineFree } from '../world/collision.js';

export class Enemy {
  constructor(type, x, y) {
    const d = ENEMIES[type];
    this.type = type; this.def = d; this.r = d.radius;
    this.x = this.px = x; this.y = this.py = y; this.homeX = x; this.homeY = y;
    this.vx = this.vy = 0; this.kx = this.ky = 0;
    this.hp = this.maxHp = d.hp; this.state = 'idle'; this.t = Math.random() * 2; this.cd = 0;
    this.faceRight = true; this.flash = 0; this.dead = false; this.deadT = 0;
    this.dirX = 0; this.dirY = 1; this.lastSwing = -1; this.hitDone = false;
    this.phase2 = false; this.boss = !!d.boss; this.wanderX = x; this.wanderY = y;
  }

  // world: { map, player, near(x, y, r, out), shoot(x, y, vx, vy, dmg), hitPlayer(dmg, x, y), slam(x, y, r, dmg) }
  update(dt, world, neighbors) {
    this.px = this.x; this.py = this.y;
    this.flash -= dt;
    if (this.dead) { this.deadT += dt; return; }
    const d = this.def, p = world.player;
    const dx = p.x - this.x, dy = p.y - this.y, dist = Math.hypot(dx, dy) || 0.001;
    const sees = !p.dead && dist < d.aggro && lineFree(world.map, this.x, this.y, p.x, p.y);
    const speed = d.speed * (this.phase2 ? 1.3 : 1);
    let mx = 0, my = 0;
    this.t -= dt; this.cd -= dt;

    switch (this.state) {
      case 'idle': // passeia perto de casa
        if (sees) { this.state = 'chase'; break; }
        if (this.t <= 0) { this.t = 1.5 + Math.random() * 2; this.wanderX = this.homeX + (Math.random() - 0.5) * 4; this.wanderY = this.homeY + (Math.random() - 0.5) * 4; }
        { const wx = this.wanderX - this.x, wy = this.wanderY - this.y, wl = Math.hypot(wx, wy); if (wl > 0.3) { mx = wx / wl * speed * 0.4; my = wy / wl * speed * 0.4; } }
        break;
      case 'chase': {
        if (!sees && dist > d.aggro * 1.6) { this.state = 'idle'; this.t = 0; break; }
        const ux = dx / dist, uy = dy / dist;
        if (d.ai === 'ranged') {
          // mantém distância e cospe
          const want = d.keep, s = dist < want - 0.6 ? -1 : dist > want + 0.6 ? 1 : 0;
          mx = ux * speed * s; my = uy * speed * s;
          if (dist < d.reach && this.cd <= 0 && sees) this.begin('windup', d.windup, ux, uy);
        } else if (d.ai === 'charger') {
          mx = ux * speed; my = uy * speed;
          if (dist < d.reach && this.cd <= 0 && sees) this.begin('windup', d.windup, ux, uy);
        } else if (d.ai === 'boss') {
          mx = ux * speed; my = uy * speed;
          if (this.cd <= 0) {
            if (dist < d.slamRadius * 0.9) this.begin('slamUp', d.windup * (this.phase2 ? 0.75 : 1), ux, uy);
            else if (dist < 7 && sees) this.begin('windup', d.windup * (this.phase2 ? 0.7 : 1), ux, uy);
          }
        } else { // melee
          if (dist > d.reach * 0.8) { mx = ux * speed; my = uy * speed; }
          if (dist < d.reach + 0.2 && this.cd <= 0) this.begin('windup', d.windup, ux, uy);
        }
        break;
      }
      case 'windup': // parado, piscando; o ranged e o charger miram no jogador
        if (d.ai === 'ranged' || d.ai === 'charger' || d.ai === 'boss') { this.dirX = dx / dist; this.dirY = dy / dist; }
        if (this.t <= 0) {
          if (d.ai === 'ranged') { world.shoot(this.x, this.y - 0.3, this.dirX * d.shot, this.dirY * d.shot, d.damage); this.end(d.cooldown); }
          else if (d.ai === 'charger' || d.ai === 'boss') { this.state = 'dash'; this.t = d.ai === 'boss' ? 0.6 : 0.45; this.hitDone = false; }
          else { if (dist < d.reach + p.r + 0.2) world.hitPlayer(d.damage, this.x, this.y); this.state = 'recover'; this.t = 0.35; this.cd = d.cooldown; }
        }
        break;
      case 'dash': // investida em linha reta (só acerta uma vez)
        mx = this.dirX * d.dash; my = this.dirY * d.dash;
        if (!this.hitDone && dist < this.r + p.r + 0.2) { this.hitDone = world.hitPlayer(d.damage, this.x, this.y) || true; }
        if (this.t <= 0) this.end(d.cooldown);
        break;
      case 'slamUp': // chefe: aviso no chão e pisão em área
        if (this.t <= 0) { world.slam(this.x, this.y, d.slamRadius, d.damage); this.end(d.cooldown * 1.2); }
        break;
      case 'recover':
        if (this.t <= 0) this.state = 'chase';
        break;
    }

    // separação: não se empilham (vizinhos da grade espacial, não todos contra todos)
    for (let i = 0; i < neighbors.length; i++) {
      const o = neighbors[i];
      if (o === this || o.dead) continue;
      const ox = this.x - o.x, oy = this.y - o.y, min = this.r + o.r, d2 = ox * ox + oy * oy;
      if (d2 > 0.0001 && d2 < min * min) { const dd = Math.sqrt(d2); mx += ox / dd * (min - dd) * 8; my += oy / dd * (min - dd) * 8; }
    }
    const k = Math.min(1, dt * 10);
    this.vx += (mx - this.vx) * k; this.vy += (my - this.vy) * k;
    if (this.state === 'dash') { this.vx = mx; this.vy = my; }
    const hit = moveCircle(world.map, this, (this.vx + this.kx) * dt, (this.vy + this.ky) * dt);
    if (hit && this.state === 'dash') this.end(this.def.cooldown); // bateu na parede: para
    this.kx *= Math.exp(-9 * dt); this.ky *= Math.exp(-9 * dt);
    if (Math.abs(this.vx) > 0.2) this.faceRight = this.vx > 0;
    if (this.state === 'windup' || this.state === 'slamUp') this.faceRight = dx > 0;
  }
  begin(state, t, ux, uy) { this.state = state; this.t = t; this.dirX = ux; this.dirY = uy; this.vx *= 0.2; this.vy *= 0.2; }
  end(cd) { this.state = 'recover'; this.t = 0.5; this.cd = cd; }

  hurt(dmg, fromX, fromY, knock) {
    if (this.dead) return false;
    this.hp -= dmg; this.flash = 0.12;
    const dx = this.x - fromX, dy = this.y - fromY, l = Math.hypot(dx, dy) || 1, kb = knock / (this.boss ? 4 : 1);
    this.kx += dx / l * kb; this.ky += dy / l * kb;
    if (this.state === 'idle') this.state = 'chase';
    if (this.boss && !this.phase2 && this.hp < this.maxHp * 0.5) this.phase2 = true;
    if (this.hp <= 0) { this.dead = true; this.deadT = 0; this.state = 'dead'; }
    return true;
  }
  get telegraph() { return this.state === 'windup' || this.state === 'slamUp'; }
}
