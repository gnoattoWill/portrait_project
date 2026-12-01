// Vila (hub) fixa: praia com caminho até o cais, a barraca da Marta (loja) e o quadro da Capitã Iara (missões).
import { GameMap, T } from './map.js';
import { rng } from '../core/math.js';

export const VILLAGE_W = 26, VILLAGE_H = 30;

export function buildVillage() {
  const W = VILLAGE_W, H = VILLAGE_H, m = new GameMap(W, H, 'Vila');
  const r = rng(1234);
  // mar em volta, faixa de areia e grama no meio
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const d = Math.min(i, j, W - 1 - i, H - 1 - j) + Math.sin(i * 0.7 + j * 0.3) * 0.5;
    m.setTile(i, j, d < 1.5 ? T.deepwater : d < 2.4 ? T.water : d < 4.2 ? T.sand : T.grass);
  }
  // caminhos: praça no meio, rua até o cais (embaixo)
  for (let j = 7; j < H - 3; j++) for (let i = 12; i <= 13; i++) m.setTile(i, j, T.dryearth);
  for (let i = 6; i <= 19; i++) for (let j = 12; j <= 13; j++) m.setTile(i, j, T.dryearth);
  for (let j = H - 4; j < H; j++) for (let i = 12; i <= 13; i++) m.setTile(i, j, T.wood); // cais
  // barraca da Marta (esquerda) e quadro de missões da Iara (direita)
  m.addObject('stall', 7, 11); m.addObject('barrel', 5.5, 11); m.addObject('crate', 9.4, 10.6);
  m.addObject('sign', 18.5, 11); m.addObject('counter', 20, 10.6);
  // cerca e decoração (deterministas)
  for (let i = 5; i <= 8; i++) m.addObject('fence', i + 0.5, 6.6);
  m.addObject('lamp', 16.5, 16.5);
  const spots = [];
  for (let n = 0; n < 220 && spots.length < 34; n++) {
    const i = 4 + Math.floor(r() * (W - 8)), j = 4 + Math.floor(r() * (H - 9));
    const t = m.tile(i, j);
    if (t === T.dryearth || !m.isFree(i, j)) continue;
    if (Math.abs(i - 12.5) < 3 && j > 9) continue; // longe da rua
    if (j >= 9 && j <= 15 && i >= 4 && i <= 21) continue; // praça livre
    if (spots.some(([a, b]) => Math.abs(a - i) < 2 && Math.abs(b - j) < 2)) continue;
    spots.push([i, j]);
    const kind = t === T.sand ? (r() < 0.6 ? 'tree' : 'rock') : ['tree', 'fruittree', 'bush', 'bush', 'rock'][Math.floor(r() * 5)];
    m.addObject(kind, i + 0.5, j + 0.9);
  }
  m.spawn = { x: 12.9, y: 18 };
  const npcs = [
    { id: 'marta', name: 'Marta', sprite: 'marta', role: 'shop', x: 7.0, y: 12.4,
      lines: ['Poções fresquinhas! Cada uma cura um bocado.', 'Volte sempre que precisar.'] },
    { id: 'iara', name: 'Capitã Iara', sprite: 'iara', role: 'missions', x: 18.6, y: 12.4,
      lines: ['Preciso de alguém corajoso. Meu barco leva você até as ilhas.', 'Escolha uma missão no quadro.'] },
  ];
  return { map: m, npcs };
}
