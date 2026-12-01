// Jogador: movimento com aceleração, 8 direções (5 desenhos espelhados), ataque em arco, stamina e invencibilidade.
import { CFG } from '../data/config.js';
import { moveCircle } from '../world/collision.js';

const P = CFG.player;
export const CHAR_W = 0.95, CHAR_H = 1.42; // tamanho do desenho do personagem (tiles)

export class Player {
  constructor(look = 'p0') {
    this.look = look; this.r = P.radius;
    this.reset(0, 0);
  }
  reset(x, y) {
    this.x = this.px = x; this.y = this.py = y; this.vx = this.vy = 0;
    this.maxHp = P.maxHp; this.hp = P.maxHp; this.stamina = P.stamina; this.stDelay = 0;
    this.face = 0;          // ângulo para onde olha (0 = sul/para a câmera, como atan2(dx, dy))
    this.attackT = 0; this.attackCd = 0; this.swingDir = 0; this.swingHit = false; this.swingId = 0;
    this.invuln = 0; this.hurtT = 0; this.walkT = 0; this.dead = false; this.kx = this.ky = 0;
  }

  // ax, ay: direção de movimento (comprimento ≤ 1)
  update(dt, ax, ay, map) {
    this.px = this.x; this.py = this.y;
    if (this.dead) return;
    const slow = this.attackT > 0 ? 0.45 : 1;
    const tx = ax * P.speed * slow, ty = ay * P.speed * slow, k = Math.min(1, P.accel * dt);
    this.vx += (tx - this.vx) * k; this.vy += (ty - this.vy) * k;
    if ((ax || ay) && this.attackT <= 0) this.face = Math.atan2(ax, ay);
    moveCircle(map, this, (this.vx + this.kx) * dt, (this.vy + this.ky) * dt);
    this.kx *= Math.exp(-10 * dt); this.ky *= Math.exp(-10 * dt);
    const sp = Math.hypot(this.vx, this.vy);
    this.walkT += dt * (1.5 + sp * 1.1);
    this.attackT = Math.max(0, this.attackT - dt); this.attackCd -= dt;
    this.invuln -= dt; this.hurtT -= dt;
    if ((this.stDelay -= dt) <= 0) this.stamina = Math.min(P.stamina, this.stamina + P.staminaRegen * dt);
  }

  // começa um golpe para `dir` (ângulo). Devolve false se ainda não pode atacar.
  attack(dir) {
    if (this.dead || this.attackCd > 0) return false;
    if (this.stamina < P.attackCost * 0.5) return false;
    this.stamina = Math.max(0, this.stamina - P.attackCost); this.stDelay = P.staminaDelay;
    this.face = this.swingDir = dir; this.attackT = P.swing; this.attackCd = P.attackCd; this.swingHit = false; this.swingId++;
    // avanço curto na direção do golpe
    this.kx += Math.sin(dir) * P.lunge; this.ky += Math.cos(dir) * P.lunge;
    return true;
  }
  get swinging() { return this.attackT > 0; }
  swingProgress() { return 1 - this.attackT / P.swing; }

  hurt(dmg, fromX, fromY) {
    if (this.dead || this.invuln > 0) return false;
    this.hp = Math.max(0, this.hp - dmg); this.invuln = P.invuln; this.hurtT = 0.25;
    const dx = this.x - fromX, dy = this.y - fromY, d = Math.hypot(dx, dy) || 1;
    this.kx += dx / d * 6; this.ky += dy / d * 6;
    if (this.hp <= 0) this.dead = true;
    return true;
  }

  // nome do quadro do atlas + espelhar (5 desenhos → 8 direções)
  frame() {
    const dx = Math.sin(this.face), dy = Math.cos(this.face);
    const a = Math.atan2(Math.abs(dx), dy) * 180 / Math.PI; // 0 = frente (sul), 180 = costas (norte)
    const d = a < 22.5 ? 0 : a < 67.5 ? 1 : a < 112.5 ? 2 : a < 157.5 ? 3 : 4;
    // desenhos 1 e 2 olham para a direita, o 3 olha para a esquerda
    const flip = d === 3 ? dx > 0.05 : dx < -0.05;
    const moving = Math.hypot(this.vx, this.vy) > 0.4 && this.attackT <= 0;
    const f = moving ? (Math.floor(this.walkT * 2) % 2 ? 1 : 2) : 0;
    return { name: `c_${this.look}_${d}_${f}`, flip, back: d >= 3 };
  }
}
