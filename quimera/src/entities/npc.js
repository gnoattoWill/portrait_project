// NPC do HUB. Fica no lugar, vira para o jogador quando ele chega perto e mexe a boca ao falar.
import { NPC_LOOK } from '../art/character.js';
import { makeBody } from '../world/physics.js';
import { dirIndex, angOf, angDiff } from '../core/util.js';

export const NPC_LINES = [
  'Olá! Eu sou a Nara, guardiã deste vilarejo.',
  'Os bichos lá fora andam agitados... e o Javali-Rocha acordou.',
  'Escolha uma missão na pasta Teste quando estiver pronto.',
  'Dica: segure o toque para empunhar a espada. Toque três vezes para golpear!',
  'Deslize o dedo para rolar e fugir dos golpes. Boa sorte!',
];

export class Npc {
  constructor(x, z) {
    this.id = 'npc'; this.name = 'Nara'; this.look = NPC_LOOK;
    this.body = makeBody(x, z, 0.35, 1); this.body.fixed = true;
    this.homeAng = 0; this.ang = 0; this.t = 0; this.talking = 0;
  }
  get x() { return this.body.x; } get z() { return this.body.z; }
  update(dt, game) {
    this.t += dt; this.talking = Math.max(0, this.talking - dt);
    const p = game.player, dx = p.x - this.x, dz = p.z - this.z;
    const target = Math.hypot(dx, dz) < 4 ? angOf(dx, dz) : this.homeAng;
    this.ang += angDiff(this.ang, target) * Math.min(1, dt * 5);
  }
  draw(game) {
    const R = game.renderer, b = this.body, dir = dirIndex(this.ang);
    const talk = this.talking > 0 && Math.floor(this.t * 8) % 2 === 0;
    const e = talk ? game.sprites.charTalk('npc', this.look, dir) : game.sprites.char('npc', this.look, dir, 0, 'none', true);
    const o = this._o || (this._o = {});
    o.x = b.x; o.z = b.z; o.y = Math.sin(this.t * 2) * 0.012; o.sy = 1 + Math.sin(this.t * 2) * 0.012;
    R.shadow(b.x, b.z, 0.36);
    R.sprite(e, o);
  }
}
