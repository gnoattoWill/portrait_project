// Gerador da ilha de uma missão: 4 arenas (2×2) ligadas por caminhos, paredões de pedra entre elas,
// mar em volta. A chegada é a arena de baixo à esquerda; o covil do chefe é a mais longe pelo caminho.
import { GameMap, T } from './map.js';
import { rng, noise2 } from '../core/math.js';

const BIOMES = {
  praia: { inner: n => (n > 0.55 ? T.grass : T.sand), path: T.sand, decor: ['tree', 'fruittree', 'bush', 'rock', 'caranda'] },
  pantanal: { inner: n => (n > 0.5 ? T.grass : T.marsh), path: T.sand, decor: ['caranda', 'buriti', 'fern', 'cupim', 'bush'], water: ['aguape', 'vitoria'] },
};
export const ISLAND = 44;

export function buildIsland(mission) {
  const S = ISLAND, m = new GameMap(S, S, mission.name), r = rng(mission.seed || 1), B = BIOMES[mission.biome] || BIOMES.praia, nz = noise2(mission.seed || 1, 4.5);
  const open = new Uint8Array(S * S); // 1 arena, 2 caminho
  const C = [[11, 11], [33, 11], [11, 33], [33, 33]].map(([x, y]) => [x + Math.round((r() - 0.5) * 4), y + Math.round((r() - 0.5) * 4)]);
  for (const [cx, cy] of C) {
    const rx = 6 + r() * 1.5, ry = 6 + r() * 1.5;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) if (((i - cx) / rx) ** 2 + ((j - cy) / ry) ** 2 + (r() - 0.5) * 0.15 < 1) open[j * S + i] = 1;
  }
  // caminhos em "U" (0–2, 0–1, 1–3) + às vezes 2–3
  const edges = [[2, 0], [0, 1], [1, 3]];
  if (r() < 0.5) edges.push([2, 3]);
  for (const [a, b] of edges) {
    const [ax, ay] = C[a], [bx, by] = C[b], mx = (ax + bx) / 2 + (r() - 0.5) * 6, my = (ay + by) / 2 + (r() - 0.5) * 6;
    for (let t = 0; t <= 1; t += 0.01) {
      const x = (1 - t) ** 2 * ax + 2 * (1 - t) * t * mx + t * t * bx, y = (1 - t) ** 2 * ay + 2 * (1 - t) * t * my + t * t * by;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const i = Math.round(x + dx), j = Math.round(y + dy); if (i > 2 && j > 2 && i < S - 3 && j < S - 3 && !open[j * S + i]) open[j * S + i] = 2; }
    }
  }
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const k = j * S + i, edge = Math.min(i, j, S - 1 - i, S - 1 - j);
    if (edge < 2) m.setTile(i, j, T.deepwater);
    else if (!open[k]) m.setTile(i, j, T.rock);
    else m.setTile(i, j, open[k] === 2 ? B.path : B.inner(nz(i, j)));
  }
  // decoração nas arenas, longe do centro e dos caminhos
  for (let n = 0; n < 400; n++) {
    const i = 3 + Math.floor(r() * (S - 6)), j = 3 + Math.floor(r() * (S - 6)), k = j * S + i;
    if (open[k] !== 1 || !m.isFree(i, j)) continue;
    if (C.some(([cx, cy]) => Math.hypot(cx - i, cy - j) < 3.5)) continue;
    let nearRock = false; for (let d = -1; d <= 1 && !nearRock; d++) for (let e = -1; e <= 1; e++) if (open[(j + d) * S + i + e] === 0) { nearRock = true; break; }
    if (!nearRock && r() > 0.12) continue; // mais coisas encostadas nos paredões
    m.addObject(B.decor[Math.floor(r() * B.decor.length)], i + 0.5, j + 0.9);
  }
  // distância pelos caminhos (BFS por arena) para achar o covil do chefe
  const order = farthestFrom(edges, 2);
  m.spawn = { x: C[2][0] + 0.5, y: C[2][1] + 0.5 };
  const arenas = C.map(([x, y]) => ({ x: x + 0.5, y: y + 0.5 }));
  return { map: m, arenas, spawnArena: 2, lairArena: order[order.length - 1] };
}

// arenas em ordem de distância (em ligações) a partir de `from`
function farthestFrom(edges, from) {
  const d = [-1, -1, -1, -1]; d[from] = 0; const q = [from];
  while (q.length) { const a = q.shift(); for (const [x, y] of edges) for (const [p, o] of [[x, y], [y, x]]) if (p === a && d[o] < 0) { d[o] = d[a] + 1; q.push(o); } }
  return [0, 1, 2, 3].sort((a, b) => d[a] - d[b]);
}

// lugar livre perto de um ponto (para pôr inimigos)
export function freeSpotNear(map, x, y, rnd, radius = 4) {
  for (let n = 0; n < 60; n++) {
    const a = rnd() * Math.PI * 2, d = rnd() * radius, i = Math.floor(x + Math.cos(a) * d), j = Math.floor(y + Math.sin(a) * d);
    if (map.isFree(i, j) && map.isFree(i + 1, j) && map.isFree(i - 1, j)) return { x: i + 0.5, y: j + 0.5 };
  }
  return { x, y };
}
