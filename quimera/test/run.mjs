// Testes rápidos de lógica (sem navegador): node test/run.mjs
import { Pool } from '../src/core/pool.js';
import { rng, angDiff } from '../src/core/math.js';
import { GameMap, T } from '../src/world/map.js';
import { moveCircle, circleHitsMap } from '../src/world/collision.js';
import { SpatialHash } from '../src/world/spatial.js';
import { buildIsland } from '../src/world/island.js';
import { buildVillage } from '../src/world/village.js';
import { MISSIONS, isUnlocked } from '../src/data/missions.js';
import { Inventory } from '../src/systems/inventory.js';
import { makeSave, validSave } from '../src/save/save.js';

let fails = 0, n = 0;
const ok = (cond, name) => { n++; if (!cond) { fails++; console.log('FALHOU:', name); } };

// pool: reaproveita objetos, não cresce além do tamanho
{ const p = new Pool(() => ({}), 3); const a = p.spawn(), b = p.spawn(); p.spawn(); ok(p.count() === 3, 'pool conta'); a.alive = false; ok(p.spawn() === a, 'pool reaproveita'); ok(p.items.length === 3 || p.spawn() !== b, 'pool limitado'); p.clear(); ok(p.count() === 0, 'pool limpa'); }
// rng determinista e angDiff
{ const a = rng(5), b = rng(5); ok(a() === b() && a() === b(), 'rng determinista'); ok(Math.abs(angDiff(3, -3) - (2 * Math.PI - 6)) < 1e-9, 'angDiff passa por PI'); }
// colisão: não atravessa parede, desliza ao longo dela
{ const m = new GameMap(10, 10, 't'); m.fill(T.grass); for (let j = 0; j < 10; j++) m.setTile(5, j, T.rock);
  const e = { x: 4, y: 4, r: 0.3 }; for (let i = 0; i < 60; i++) moveCircle(m, e, 0.2, 0.05);
  ok(e.x < 5 - 0.29 && e.x > 4.6, 'não atravessa a parede'); ok(e.y > 6, 'desliza na parede'); ok(!circleHitsMap(m, e.x, e.y, e.r), 'fora da parede'); }
// spatial hash encontra só os próximos
{ const h = new SpatialHash(20, 20, 2), out = []; const a = { x: 1, y: 1 }, b = { x: 15, y: 15 }; h.insert(a); h.insert(b); const r = h.query(1.5, 1.5, 1, out); ok(r.includes(a) && !r.includes(b), 'spatial hash'); }
// ilhas: todas as arenas ligadas à chegada (BFS em tiles livres) e inimigos cabem
for (const m of MISSIONS) {
  const isl = buildIsland(m), map = isl.map, seen = new Uint8Array(map.w * map.h), q = [[Math.floor(map.spawn.x), Math.floor(map.spawn.y)]];
  seen[q[0][1] * map.w + q[0][0]] = 1;
  while (q.length) { const [i, j] = q.pop(); for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + di, y = j + dj; if (x < 0 || y < 0 || x >= map.w || y >= map.h || seen[y * map.w + x] || !map.isFree(x, y)) continue; seen[y * map.w + x] = 1; q.push([x, y]); } }
  ok(isl.arenas.every(a => seen[Math.floor(a.y) * map.w + Math.floor(a.x)]), `ilha ${m.id}: arenas alcançáveis`);
  ok(isl.lairArena !== isl.spawnArena, `ilha ${m.id}: covil longe da chegada`);
}
// vila: NPCs e chegada em chão livre
{ const v = buildVillage(); ok(v.map.isFree(Math.floor(v.map.spawn.x), Math.floor(v.map.spawn.y)), 'vila: chegada livre'); ok(v.npcs.every(p => v.map.isFree(Math.floor(p.x), Math.floor(p.y))), 'vila: NPCs em chão livre'); }
// missões em sequência
{ ok(isUnlocked(MISSIONS[0], {}), 'primeira missão aberta'); ok(!isUnlocked(MISSIONS[1], {}), 'segunda trancada'); ok(isUnlocked(MISSIONS[1], { [MISSIONS[0].id]: 1 }), 'segunda abre'); }
// inventário
{ const inv = new Inventory(2); ok(inv.add('potion', 2) && inv.add('herb'), 'adiciona'); ok(!inv.add('x'), 'cheio'); ok(inv.add('potion'), 'empilha cheio'); ok(inv.remove('herb') && inv.count('herb') === 0 && inv.slots.length === 1, 'remove libera'); ok(!inv.remove('potion', 9), 'não remove a mais'); }
// save: ida e volta
{ const inv = new Inventory(6); inv.add('potion', 3); const s = JSON.parse(JSON.stringify(makeSave({ look: 'p1', coins: 42, inventory: inv, done: { praia: 1 } })));
  ok(validSave(s), 'save válido'); ok(!validSave({ v: 2 }) && !validSave(null), 'save inválido recusado');
  const inv2 = new Inventory(6); inv2.load(s.inv); ok(inv2.count('potion') === 3 && s.coins === 42 && s.done.praia === 1, 'save ida e volta'); }

console.log(`${n - fails}/${n} testes ok`);
process.exit(fails ? 1 : 0);
