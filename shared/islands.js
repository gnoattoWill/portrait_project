// Ilhas das missões (grandes, com montanhas e cavernas feitas de paredes) e a vila da ilha principal.
// Recebe as funções do modelo do mundo (H) para não criar dependência circular com world.js.
import { ensureTerrain, house, lvAt, rampAt } from './terrain.js';

// ---------- biomas ----------
// inner(n, n2): chão do interior (n, n2 = ruídos 0..1); objs: [id, peso]; wall: material das montanhas
const BIOMES = {
  teste: { path: 'wood', inner: () => 'checker', ponds: true, objs: [['tree', 3], ['bush', 1]], water: [], wall: 1, density: 0.006 },
  praia: { path: 'sand', inner: (n) => n > 0.42 ? 'grass' : 'sand', objs: [['tree', 4], ['fruittree', 1], ['bush', 3], ['rock', 2]], wall: 3, density: 0.03 },
  amazon: { path: 'redearth', inner: (n, n2) => n2 > 0.8 ? 'grass' : 'jungle', river: true, objs: [['jtree', 6], ['samauma', 1], ['fern', 5], ['bromelia', 3], ['bush', 1]], water: ['vitoria'], wall: 3, density: 0.075 },
  caatinga: { path: 'sand', inner: (n) => n > 0.62 ? 'sand' : 'dryearth', objs: [['mandacaru', 4], ['xiquexique', 4], ['drybush', 4], ['juazeiro', 1], ['rock', 3]], wall: 4, density: 0.04 },
  pantanal: { path: 'sand', inner: (n) => n > 0.5 ? 'grass' : 'marsh', ponds: true, objs: [['caranda', 4], ['cupim', 1], ['tuiuiu', 2], ['bush', 2]], water: ['aguape', 'vitoria'], wall: 3, density: 0.035 },
  cerrado: { path: 'redearth', inner: (n, n2) => n2 > 0.66 ? 'redearth' : 'cerrado', objs: [['pequi', 4], ['ipe', 1], ['buriti', 1], ['cupim', 3], ['drybush', 2]], wall: 4, density: 0.035 },
};

function noise(seed) {
  return (x, z) => {
    const v = Math.sin(x * 0.21 + seed) * Math.cos(z * 0.17 + seed * 1.3) + Math.sin((x + z) * 0.11 + seed * 0.7) * 0.6 + Math.sin(x * 0.05 - z * 0.07 + seed * 2.1) * 0.5;
    return Math.max(0, Math.min(1, v / 4.2 + 0.5));
  };
}

// montanha em terraços (níveis 1..levels), sem partes finas, com rampas subindo pelo sul
export function mountain(r, cx, cz, rx, rz, levels, mat, seed = 1, ramps = true) {
  ensureTerrain(r);
  const W = r.w, n = noise(seed);
  for (let L = 1; L <= levels; L++) {
    const k = 1 - (L - 1) * 0.3, ax = rx * k, az = rz * k;
    for (let z = Math.floor(cz - az - 2); z <= cz + az + 2; z++) for (let x = Math.floor(cx - ax - 2); x <= cx + ax + 2; x++) {
      if (x < 2 || z < 2 || x >= W - 2 || z >= r.h - 2) continue;
      const d = ((x + 0.5 - cx) / ax) ** 2 + ((z + 0.5 - cz) / az) ** 2 + (n(x, z) - 0.5) * 0.5;
      if (d <= 1) { const i = z * W + x; if (r.lv[i] < L) { r.lv[i] = L; r.wm[i] = mat; r.ramp[i] = 0; } }
    }
  }
  // tira partes finas (as montanhas são áreas largas, não muros)
  const wallAt = (x, z, L) => lvAt(r, x, z) >= L;
  for (let pass = 0; pass < 6; pass++) {
    let changed = false;
    for (let z = 0; z < r.h; z++) for (let x = 0; x < W; x++) {
      const i = z * W + x, L = r.lv[i];
      if (!L || r.wm[i] !== mat) continue;
      const N = wallAt(x, z - 1, L), E = wallAt(x + 1, z, L), S = wallAt(x, z + 1, L), Wt = wallAt(x - 1, z, L);
      const thick = (N && E && wallAt(x + 1, z - 1, L)) || (E && S && wallAt(x + 1, z + 1, L)) || (S && Wt && wallAt(x - 1, z + 1, L)) || (Wt && N && wallAt(x - 1, z - 1, L));
      if (!thick) { r.lv[i] = L - 1; if (!r.lv[i]) r.wm[i] = 0; changed = true; }
    }
    if (!changed) break;
  }
  // rampas: uma por nível, na face sul, alternando os lados (montanhas das missões: só escalando)
  if (ramps) for (let L = 1; L <= levels; L++) {
    let best = null;
    const want = cx + (L % 2 ? -1 : 1) * rx * 0.25;
    for (let z = 2; z < r.h - 2; z++) for (let x = 2; x < W - 2; x++) {
      const i = z * W + x;
      if (r.lv[i] !== L - 1 || r.ramp[i]) continue;
      if (lvAt(r, x, z - 1) !== L || rampAt(r, x, z - 1)) continue;
      if (lvAt(r, x - 1, z) !== L - 1 || lvAt(r, x + 1, z) !== L - 1 || lvAt(r, x, z + 1) > L - 1 || rampAt(r, x - 1, z) || rampAt(r, x + 1, z)) continue;
      if (Math.abs(x - cx) > rx) continue;
      const score = Math.abs(x - want) + Math.abs(z - cz) * 0.1;
      if (!best || score < best.score) best = { x, z, score };
    }
    if (best) { const i = best.z * W + best.x; r.ramp[i] = 1; r.wm[i] = mat; }
  }
}

// caverna: paredes de rocha com teto de pedra, chão de rocha e entrada ao sul
export function caveRoom(r, x0, z0, w, h, mat = 3) {
  house(r, x0, z0, w, h, 2, [x0 + Math.floor(w / 2), z0 + h - 1], mat, 1);
  // entrada larga (3 células) para os chefes passarem
  if (w >= 9) for (const dx of [-1, 1]) { const i = (z0 + h - 1) * r.w + x0 + Math.floor(w / 2) + dx; r.lv[i] = 0; r.wm[i] = 0; r.plat[i] = 2; r.pm[i] = 1; }
  for (let z = z0; z < z0 + h; z++) for (let x = x0; x < x0 + w; x++) if (x >= 0 && z >= 0 && x < r.w && z < r.h) r.ground[z * r.w + x] = 'rock';
  // chão de rocha também na frente da entrada
  const dx = x0 + Math.floor(w / 2);
  for (let z = z0 + h; z < z0 + h + 2 && z < r.h; z++) for (let x = dx - 1; x <= dx + 1; x++) r.ground[z * r.w + x] = 'rock';
  return { door: [dx, z0 + h - 1], inner: [x0 + 1, z0 + 1, x0 + w - 2, z0 + h - 2] };
}

// zona grande: contorno de ilha, chão do bioma, rio/lagoas, montanhas, caverna e vegetação
export function bigZone(H, world, id, name, { W = 60, Hh = 50, seed = 1, biome = 'praia', layout = 'a', caveSize = [9, 7] } = {}) {
  let towers = [];
  const B = BIOMES[biome] || BIOMES.praia;
  const r = H.createRoom({ id, name, w: W, h: Hh, floor: 'sand', outdoor: true });
  const rnd = H.mulberry32(seed), n = noise(seed), n2 = noise(seed * 3 + 7), ts = H.tilesetMap(world.tileset);
  const mid = Math.floor(W / 2);
  for (let z = 0; z < Hh; z++) for (let x = 0; x < W; x++) {
    const d = Math.min(x, z, W - 1 - x, Hh - 1 - z) + (n(x * 1.7, z * 1.7) - 0.5) * 4;
    let t = d < 3 ? 'deepwater' : d < 5 ? 'water' : d < 8 ? 'sand' : B.inner(n(x, z), n2(x, z));
    const corridor = Math.abs(x - mid) <= 2;
    if (d >= 8 && B.river) { const rv = Math.abs(Math.sin(x * 0.13 + seed) * 5 + (z - Hh * 0.42)); if (rv < 1.6) t = corridor ? 'path' : 'water'; }
    if (d >= 9 && B.ponds && n2(x * 1.3, z * 1.3) > 0.62 && !corridor && z < Hh - 12) t = 'water';
    r.ground[z * W + x] = t;
  }
  ensureTerrain(r);
  const mat = B.wall;
  let cave = null;
  if (layout === 'a') {
    mountain(r, W * 0.22, Hh * 0.33, W * 0.15, Hh * 0.2, 3, mat, seed);
    mountain(r, W * 0.8, Hh * 0.28, W * 0.12, Hh * 0.16, 2, mat, seed + 5);
    cave = caveRoom(r, Math.floor(W * 0.62), Math.floor(Hh * 0.52), caveSize[0], caveSize[1]);
  } else if (layout === 'big') {
    // ilha única e grande: montanhas altas só escaláveis, torres de pedra e a toca do chefe ao norte
    mountain(r, W * 0.2, Hh * 0.42, W * 0.15, Hh * 0.24, 4, mat, seed, false);
    mountain(r, W * 0.8, Hh * 0.4, W * 0.14, Hh * 0.22, 4, mat, seed + 9, false);
    mountain(r, W * 0.3, Hh * 0.78, W * 0.1, Hh * 0.1, 2, mat, seed + 4, false);
    mountain(r, W * 0.72, Hh * 0.74, W * 0.1, Hh * 0.1, 3, mat, seed + 6, false);
    cave = caveRoom(r, mid - 8, 5, 17, 12);
    caveRoom(r, Math.floor(W * 0.08), Math.floor(Hh * 0.64), 8, 6);
    for (const [tx, tz, L] of [[0.42, 0.42, 2], [0.58, 0.5, 3], [0.12, 0.85, 2], [0.88, 0.86, 2], [0.5, 0.66, 2], [0.62, 0.28, 3]]) {
      const x0 = Math.floor(W * tx) - 1, z0 = Math.floor(Hh * tz) - 1;
      if (Math.abs(x0 + 1 - mid) < 4) continue;
      for (let z = z0; z < z0 + 3; z++) for (let x = x0; x < x0 + 3; x++) { const i = z * W + x; r.lv[i] = Math.max(r.lv[i], L); r.wm[i] = mat; r.ramp[i] = 0; }
      towers.push([x0 + 1, z0 + 1]);
    }
  } else {
    mountain(r, W * 0.2, Hh * 0.5, W * 0.13, Hh * 0.26, 4, mat, seed);
    mountain(r, W * 0.83, Hh * 0.55, W * 0.11, Hh * 0.22, 3, mat, seed + 9);
    // toca do chefe: caverna grande no meio, ao norte
    cave = caveRoom(r, mid - 7, 6, 15, 11);
  }
  // corredor livre da chegada até a trilha
  for (let z = 3; z < Hh - 3; z++) for (let x = mid - 2; x <= mid + 2; x++) {
    const i = z * W + x;
    if (cave && x >= cave.inner[0] - 1 && x <= cave.inner[2] + 1 && z >= cave.inner[1] - 1 && z <= cave.inner[3] + 2) continue;
    r.lv[i] = 0; r.ramp[i] = 0; r.plat[i] = 0;
    if (r.ground[i] === 'water' || r.ground[i] === 'deepwater') r.ground[i] = z < 5 || z > Hh - 6 ? 'sand' : 'path';
  }
  // vegetação (não em cima de estruturas, longe da chegada e do corredor)
  const pick = list => { const tot = list.reduce((a, [, w]) => a + w, 0); let k = rnd() * tot; for (const [t, w] of list) { if ((k -= w) <= 0) return t; } return list[0][0]; };
  const free = (x, z) => !r.lv[z * W + x] && !r.plat[z * W + x] && !r.ramp[z * W + x];
  const count = Math.round(W * Hh * B.density);
  for (let i = 0; i < count * 3 && Object.keys(r.objects).length < count; i++) {
    const x = 3 + Math.floor(rnd() * (W - 6)), z = 3 + Math.floor(rnd() * (Hh - 6));
    if (Math.abs(x - mid) < 4 || !free(x, z)) continue;
    const g = r.ground[z * W + x];
    if (g === 'water' || g === 'deepwater') continue;
    const t = pick(B.objs);
    if (!ts.has(t)) continue;
    const e = ts.get(t), fw = e.fw || 1;
    let ok = true;
    for (let k = 0; k < fw; k++) if (x + k >= W || !free(x + k, z) || ['water', 'deepwater'].includes(r.ground[z * W + x + k])) ok = false;
    if (!ok) continue;
    const o = { id: H.makeId('o'), t, x, z };
    if (H.canPlace(r, o, ts)) r.objects[o.id] = o;
  }
  // plantas na água (vitória-régia, aguapé)
  if (B.water) for (let i = 0; i < 400; i++) {
    const x = 6 + Math.floor(rnd() * (W - 12)), z = 6 + Math.floor(rnd() * (Hh - 12));
    if (r.ground[z * W + x] !== 'water' || rnd() > 0.35) continue;
    const t = B.water[Math.floor(rnd() * B.water.length)];
    const o = { id: H.makeId('o'), t, x, z };
    if (ts.has(t) && H.canPlace(r, o, ts)) r.objects[o.id] = o;
  }
  r.spawn = { x: mid + 0.5, z: Hh - 6.5 };
  world.rooms[id] = r;
  return { r, cave, towers };
}

// lugar livre para um inimigo (chão andável, sem estrutura, longe da chegada)
function foeSpot(r, rnd, area = null, high = false) {
  for (let i = 0; i < 300; i++) {
    const x = area ? area[0] + Math.floor(rnd() * (area[2] - area[0] + 1)) : 4 + Math.floor(rnd() * (r.w - 8));
    const z = area ? area[1] + Math.floor(rnd() * (area[3] - area[1] + 1)) : 4 + Math.floor(rnd() * (r.h - 12));
    const k = z * r.w + x, g = r.ground[k];
    if (g === 'water' || g === 'deepwater' || r.ramp?.[k]) continue;
    if (high ? (r.lv?.[k] || 0) < 2 : r.lv?.[k]) continue; // high: em cima das montanhas
    if (!area && Math.hypot(x - r.spawn.x, z - r.spawn.z) < 10) continue;
    if (Object.values(r.objects).some(o => o.x === x && o.z === z)) continue;
    return [x + 0.5, z + 0.5];
  }
  return [r.spawn.x, r.spawn.z - 8];
}

// ---------- missões ----------
export const F = {
  crab: { name: 'Caranguejo', sprite: 'slime', speed: 1.5, ai: 'melee', hp: 3, damage: 1 },
  siri: { name: 'Siri-corredor', sprite: 'slime', speed: 1.8, ai: 'charger', hp: 3, damage: 1, windup: 0.6 },
  octo: { name: 'Polvo', sprite: 'octopus', speed: 1.2, ai: 'ranged', hp: 4, damage: 1, aggro: 8, projSpeed: 6, projDamage: 1, fireRate: 2 },
  urchin: { name: 'Ouriço', sprite: 'urchin', behavior: 'idle', radius: 0, speed: 0, ai: 'ranged', hp: 2, damage: 1, aggro: 6, projSpeed: 5, fireRate: 2.6 },
  gull: { name: 'Gaivota', sprite: 'bat', radius: 5, speed: 2.4, ai: 'melee', hp: 2, damage: 1, windup: 0.3 },
  snake: { name: 'Jararaca', sprite: 'snake', speed: 1.6, ai: 'charger', hp: 3, damage: 1, windup: 0.5, status: 'poison' },
  jaguar: { name: 'Onça jovem', sprite: 'jaguar', speed: 2.2, ai: 'melee', hp: 5, damage: 1, scale: 0.75 },
  lizard: { name: 'Calango', sprite: 'lizard', speed: 2.6, ai: 'melee', hp: 2, damage: 1, windup: 0.3 },
  scorpion: { name: 'Escorpião', sprite: 'scorpion', speed: 1.3, ai: 'melee', hp: 4, damage: 1, reach: 1.1, status: 'poison' },
  caiman: { name: 'Jacaré', sprite: 'caiman', speed: 1.1, ai: 'charger', hp: 6, damage: 2, windup: 0.8 },
  wolf: { name: 'Lobo-guará', sprite: 'wolf', speed: 2.4, ai: 'melee', hp: 4, damage: 1 },
  frogling: { name: 'Sapinho', sprite: 'frog', speed: 1.6, ai: 'ranged', hp: 3, damage: 1, aggro: 7, projSpeed: 5, projDamage: 1, fireRate: 2.4, scale: 0.6, status: 'poison' },
  armadillo: { name: 'Tatu-bola', sprite: 'armadillo', speed: 2.2, ai: 'charger', hp: 5, damage: 1, windup: 0.6, scale: 0.7 },
  monkey: { name: 'Macaco', sprite: 'monkey', speed: 2.6, ai: 'melee', hp: 3, damage: 1, windup: 0.3, scale: 0.75 },
};
export const BOSS = { behavior: 'idle', radius: 2, ai: 'boss', boss: true, aggro: 9, reach: 1.9, windup: 0.75, projSpeed: 6, projDamage: 1, fireRate: 2.2 };
// gera a ilha de uma missão (na hora; não fica no save). tier escala vida, dano e quantidade.
// ---------- mapa das missões: 16 quadrantes (4×4) com arenas ligadas por caminhos ----------
// Entre os caminhos e arenas, montanhas que começam com 6 níveis e sobem até 12. Um caminho pode
// bifurcar para duas arenas, e uma arena pode ocupar dois quadrantes.
export const BIOME_NAMES = { praia: 'Praia', amazon: 'Amazônia', caatinga: 'Caatinga', pantanal: 'Pantanal', cerrado: 'Cerrado', teste: 'Teste (quadriculado)' };
// N: arenas por lado (N×N); mtMin/mtMax: altura das montanhas na beira e no máximo; veg: vegetação (1 = normal)
export function arenaMap(H, world, id, name, { W = 100, Hh = 100, seed = 1, biome = 'praia', N = 4, mtMin = 6, mtMax = 12, veg = 1 } = {}) {
  const B = BIOMES[biome] || BIOMES.praia;
  const r = H.createRoom({ id, name, w: W, h: Hh, floor: 'sand', outdoor: true });
  const rnd = H.mulberry32(seed), n = noise(seed), n2 = noise(seed * 3 + 7), ts = H.tilesetMap(world.tileset);
  ensureTerrain(r);
  const QW = W / N, QH = Hh / N, open = new Uint8Array(W * Hh); // 1 arena, 2 caminho
  const center = q => [Math.round((q % N + 0.5) * QW + (rnd() - 0.5) * QW * 0.18), Math.round((Math.floor(q / N) + 0.5) * QH + (rnd() - 0.5) * QH * 0.18)];
  const C = Array.from({ length: N * N }, (_, q) => center(q));
  const setOpen = (x, z, v) => { x = Math.round(x); z = Math.round(z); if (x >= 4 && z >= 4 && x < W - 4 && z < Hh - 4) open[z * W + x] = Math.max(open[z * W + x], v); };
  // arenas (elipses irregulares); algumas juntam dois quadrantes vizinhos
  const merged = new Set();
  for (let k = 0; k < 2; k++) {
    const q = Math.floor(rnd() * N * N), right = rnd() < 0.5, q2 = right ? q + 1 : q + N;
    if ((right && q % N === N - 1) || q2 >= N * N || merged.has(q) || merged.has(q2)) continue;
    merged.add(q); merged.add(q2);
    const [ax, az] = C[q], [bx, bz] = C[q2];
    for (let t = 0; t <= 1; t += 0.05) { const x = ax + (bx - ax) * t, z = az + (bz - az) * t; for (let dz = -6; dz <= 6; dz++) for (let dx = -6; dx <= 6; dx++) if (dx * dx + dz * dz < 30) setOpen(x + dx, z + dz, 1); }
  }
  for (let q = 0; q < N * N; q++) {
    const [cx, cz] = C[q], rx = QW * (0.26 + rnd() * 0.1), rz = QH * (0.26 + rnd() * 0.1);
    for (let z = Math.floor(cz - rz - 2); z <= cz + rz + 2; z++) for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++)
      if (((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2 + (n(x * 2, z * 2) - 0.5) * 0.6 < 1) setOpen(x, z, 1);
  }
  // caminhos: árvore aleatória entre quadrantes vizinhos (+ algumas ligações extras)
  const spawnQ = N * (N - 1) + 1 + Math.floor(rnd() * 2);
  const nb = q => [q - N, q + N, q % N ? q - 1 : -1, q % N < N - 1 ? q + 1 : -1].filter(x => x >= 0 && x < N * N);
  const edges = [], seen = new Set([spawnQ]), stack = [spawnQ], adj = Array.from({ length: N * N }, () => []);
  while (stack.length) {
    const q = stack[stack.length - 1], opts = nb(q).filter(x => !seen.has(x));
    if (!opts.length) { stack.pop(); continue; }
    const nq = opts[Math.floor(rnd() * opts.length)];
    seen.add(nq); edges.push([q, nq]); adj[q].push(nq); adj[nq].push(q); stack.push(nq);
  }
  for (let k = 0; k < 3; k++) { const q = Math.floor(rnd() * N * N), o = nb(q)[Math.floor(rnd() * nb(q).length)]; if (o != null && !adj[q].includes(o)) { edges.push([q, o]); adj[q].push(o); adj[o].push(q); } }
  const carve = (ax, az, bx, bz, w = 1.6) => {
    const mx = (ax + bx) / 2 + (rnd() - 0.5) * 6, mz = (az + bz) / 2 + (rnd() - 0.5) * 6;
    for (let t = 0; t <= 1; t += 0.01) {
      const x = (1 - t) ** 2 * ax + 2 * (1 - t) * t * mx + t * t * bx, z = (1 - t) ** 2 * az + 2 * (1 - t) * t * mz + t * t * bz;
      for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) if (Math.hypot(dx, dz) <= w) setOpen(x + dx, z + dz, 2);
    }
  };
  // bifurcação: de uma arena sai um caminho que se divide para duas arenas vizinhas
  let forks = 0;
  for (let q = 0; q < N * N && forks < 2; q++) {
    const vert = adj[q].filter(o => Math.abs(o - q) === N), hori = adj[q].filter(o => Math.abs(o - q) === 1);
    if (!vert.length || !hori.length || rnd() < 0.4) continue;
    const a = vert[0], b = hori[0], jx = (C[a][0] + C[b][0]) / 2 * 0.6 + C[q][0] * 0.4, jz = (C[a][1] + C[b][1]) / 2 * 0.6 + C[q][1] * 0.4;
    carve(C[q][0], C[q][1], jx, jz); carve(jx, jz, C[a][0], C[a][1]); carve(jx, jz, C[b][0], C[b][1]);
    for (let e = edges.length - 1; e >= 0; e--) { const [x, y] = edges[e]; if ((x === q && (y === a || y === b)) || (y === q && (x === a || x === b))) edges.splice(e, 1); }
    forks++;
  }
  for (const [a, b] of edges) carve(C[a][0], C[a][1], C[b][0], C[b][1]);
  // montanhas: distância até o aberto → 6 na beira, subindo 1 por célula até 12
  const dist = new Int16Array(W * Hh).fill(-1), q0 = [];
  for (let k = 0; k < W * Hh; k++) if (open[k]) { dist[k] = 0; q0.push(k); }
  for (let qi = 0; qi < q0.length; qi++) {
    const k = q0[qi], x = k % W, z = (k / W) | 0;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, nz = z + dz, nk = nz * W + nx; if (nx < 0 || nz < 0 || nx >= W || nz >= Hh || dist[nk] >= 0) continue; dist[nk] = dist[k] + 1; q0.push(nk); }
  }
  for (let z = 0; z < Hh; z++) for (let x = 0; x < W; x++) {
    const k = z * W + x, edge = Math.min(x, z, W - 1 - x, Hh - 1 - z);
    const nn = n(x, z), nn2 = n2(x, z);
    if (open[k]) {
      let t = open[k] === 2 ? (B.path || 'sand') : B.inner(nn, nn2);
      if (open[k] === 1 && B.river && Math.abs(Math.sin(x * 0.13 + seed) * 5 + (z % QH) - QH * 0.5) < 1.2) t = 'water';
      if (open[k] === 1 && B.ponds && nn2 > 0.66) t = 'water';
      r.ground[k] = t;
    } else if (edge < 2) r.ground[k] = 'deepwater';
    else {
      r.ground[k] = B.inner(nn, nn2) === 'grass' || B.inner(nn, nn2) === 'jungle' ? B.inner(nn, nn2) : 'rock';
      r.lv[k] = Math.max(1, Math.min(16, Math.max(mtMin, mtMax) , mtMin - 1 + dist[k])); r.wm[k] = B.wall;
    }
  }
  // vegetação nas arenas (fora dos caminhos)
  const pick = list => { const tot = list.reduce((a, [, w]) => a + w, 0); let k = rnd() * tot; for (const [t, w] of list) { if ((k -= w) <= 0) return t; } return list[0][0]; };
  const count = Math.round(W * Hh * B.density * 0.55 * veg);
  for (let i = 0; i < count * 4 && Object.keys(r.objects).length < count; i++) {
    const x = 4 + Math.floor(rnd() * (W - 8)), z = 4 + Math.floor(rnd() * (Hh - 8)), k = z * W + x;
    if (open[k] !== 1 || r.ground[k] === 'water') continue;
    const t = pick(B.objs), e = ts.get(t);
    if (!e) continue;
    let ok = true;
    for (let j = 0; j < (e.fw || 1); j++) if (open[k + j] !== 1) ok = false;
    if (!ok) continue;
    const o = { id: H.makeId('o'), t, x, z };
    if (H.canPlace(r, o, ts)) r.objects[o.id] = o;
  }
  if (B.water) for (let i = 0; i < 500; i++) {
    const x = 6 + Math.floor(rnd() * (W - 12)), z = 6 + Math.floor(rnd() * (Hh - 12));
    if (r.ground[z * W + x] !== 'water' || rnd() > 0.3) continue;
    const t = B.water[Math.floor(rnd() * B.water.length)], o = { id: H.makeId('o'), t, x, z };
    if (ts.has(t) && H.canPlace(r, o, ts)) r.objects[o.id] = o;
  }
  // arenas: centro andável de cada quadrante; o covil do chefe é a arena mais longe da chegada
  const free = (x, z) => { const k = z * W + x; return open[k] && r.ground[k] !== 'water' && !Object.values(r.objects).some(o => o.x === x && o.z === z); };
  r.quads = C.map(([cx, cz]) => { for (let d = 0; d < 10; d++) for (let dz = -d; dz <= d; dz++) for (let dx = -d; dx <= d; dx++) if (free(cx + dx, cz + dz)) return [cx + dx + 0.5, cz + dz + 0.5]; return [cx + 0.5, cz + 0.5]; });
  const gd = new Array(N * N).fill(-1); gd[spawnQ] = 0;
  const gq = [spawnQ];
  for (let i = 0; i < gq.length; i++) for (const o of adj[gq[i]]) if (gd[o] < 0) { gd[o] = gd[gq[i]] + 1; gq.push(o); }
  const lairQ = gd.indexOf(Math.max(...gd));
  r.spawn = { x: r.quads[spawnQ][0], z: r.quads[spawnQ][1] };
  r.lairQ = lairQ; r.spawnQ = spawnQ;
  world.rooms[id] = r;
  return { r, open, spawnQ, lairQ, C };
}

// gera a ilha de uma missão (na hora; não fica no save). tier escala vida, dano e quantidade.
export function buildMissionRoom(H, world, m, tier = 1, opt = {}) {
  const foe = (room, def, extra = {}) => { const s = H.sanitizeNpc({ id: H.makeId('n'), behavior: 'wander', radius: 3, hostile: true, attackable: true, respawn: 0, ...def, ...extra }); if (def.status) s.status = def.status; room.npcs[s.id] = s; return s; };
  const ts = H.tilesetMap(world.tileset);
  const hpMul = 1 + (tier - 1) * (opt.tierHp ?? 0.35), dmgAdd = Math.floor((tier - 1) * (opt.tierDmg ?? 0.5));
  const scaled = d => ({ ...d, hp: Math.round(d.hp * hpMul), damage: d.damage + dmgAdd });
  // opt.island: ilha personalizada (Configurações → Ilhas); opt.visit: só visitar, sem missão
  const I = opt.island || {}, seed = I.seed || m.seed, size = I.size || opt.size || 100;
  const A = arenaMap(H, world, 'isl_' + m.id, m.name, { W: size, Hh: size, seed, biome: I.biome || m.biome, N: I.grid || 4, mtMin: I.mtMin ?? 6, mtMax: I.mtMax ?? 12, veg: I.veg ?? 1 });
  const r = A.r, rnd = H.mulberry32(seed * 13);
  r.mission = m.id; r.temp = true;
  if (opt.visit) r.visit = true;
  const foeMul = I.foes ?? 1;
  // inimigos espalhados pelas arenas (menos a da chegada) e alguns no alto das montanhas
  const arenaSpot = (q) => { const [cx, cz] = r.quads[q]; for (let i = 0; i < 60; i++) { const x = Math.floor(cx + (rnd() - 0.5) * 14), z = Math.floor(cz + (rnd() - 0.5) * 14), k = z * r.w + x; if (A.open[k] === 1 && r.ground[k] !== 'water' && !r.lv[k]) return [x + 0.5, z + 0.5]; } return [cx, cz]; };
  const others = r.quads.map((_, i) => i).filter(i => i !== A.spawnQ);
  const foes = m.foes || [];
  let fi = 0;
  for (const [k, n0] of foes) for (let i = 0, n = Math.round(n0 * foeMul); i < n; i++) { const q = others[(fi++ * 7) % others.length]; const [x, z] = arenaSpot(q); foe(r, scaled(F[k] || F.crab), { x, z }); }
  for (const [k, n0] of m.high || []) for (let i = 0, n = Math.round(n0 * foeMul); i < n; i++) { const [x, z] = foeSpot(r, rnd, null, true); foe(r, scaled(F[k] || F.crab), { x, z, radius: 1.5 }); }
  if (m.boss && I.boss !== false) {
    const b = { ...m.boss, ...(opt.bossOverride || {}) }, [bx, bz] = r.quads[A.lairQ];
    const boss = foe(r, { ...BOSS, ...b, hp: Math.round(b.hp * hpMul), damage: b.damage + dmgAdd }, { x: bx, z: bz, mission: m.id, respawn: 0, radius: 99 });
    Object.assign(boss, { tierMul: hpMul, hpMul: b.hpMul || 1, special: b.special || '', hazard: b.hazard || '', status: b.status || '', shell: b.shell || '', partShape: b.part?.shape || '', partId: 'p_' + m.id });
  }
  // missão de coleta: muitos itens para pegar pelas arenas
  const gatherObj = m.type === 'gather' ? (m.obj || 'herbplant') : 'herbplant', gatherN = m.type === 'gather' ? Math.ceil((m.count || 10) * 1.6) : 8;
  if (ts.has(gatherObj)) for (let i = 0, n = 0; i < 2000 && n < gatherN; i++) {
    const [x, z] = arenaSpot(others[i % others.length]);
    const o = { id: H.makeId('o'), t: gatherObj, x: Math.floor(x), z: Math.floor(z) };
    if (H.canPlace(r, o, ts)) { r.objects[o.id] = o; n++; }
  }
  return r;
}

// ---------- ilha principal: pequena, com uma vila orgânica ----------
// casas espalhadas em volta de uma pracinha de areia, caminhos curvos até cada porta,
// cada NPC de trabalho na frente da sua casa e a casa do jogador com o arsenal.
export function buildVillage(H, world) {
  const W = 38, Hh = 34, old = world.rooms.main;
  const r = H.createRoom({ id: 'main', name: old?.name || 'Ilha principal', w: W, h: Hh, floor: 'grass', outdoor: true });
  const n = noise(17), n2 = noise(29), rnd = H.mulberry32(99), ts = H.tilesetMap(world.tileset);
  for (let z = 0; z < Hh; z++) for (let x = 0; x < W; x++) {
    const d = Math.min(x, z, W - 1 - x, Hh - 1 - z) + (n(x * 2, z * 2) - 0.5) * 4;
    r.ground[z * W + x] = d < 2.5 ? 'deepwater' : d < 4.5 ? 'water' : d < 7 ? 'sand' : n2(x * 2.2, z * 2.2) > 0.72 ? 'sand' : 'grass';
  }
  ensureTerrain(r);
  const set = (x, z, t) => { if (x >= 0 && z >= 0 && x < W && z < Hh && r.ground[z * W + x] !== 'deepwater' && !r.lv[z * W + x]) r.ground[z * W + x] = t; };
  // pracinha redonda de areia
  const pc = [19, 20];
  for (let z = -4; z <= 4; z++) for (let x = -4; x <= 4; x++) if (Math.hypot(x, z) + (n(x + 50, z + 50) - 0.5) * 1.2 < 3.6) set(pc[0] + x, pc[1] + z, 'sand');
  // caminho curvo (bezier) com largura irregular
  const path = (ax, az, bx, bz, bend) => {
    const mx = (ax + bx) / 2 + (bz - az) * bend, mz = (az + bz) / 2 - (bx - ax) * bend;
    for (let t = 0; t <= 1; t += 0.02) {
      const x = (1 - t) ** 2 * ax + 2 * (1 - t) * t * mx + t * t * bx, z = (1 - t) ** 2 * az + 2 * (1 - t) * t * mz + t * t * bz;
      const w = 0.6 + n(x * 3, z * 3) * 0.6;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (Math.hypot(dx, dz) <= w) set(Math.floor(x + dx), Math.floor(z + dz), 'sand');
    }
  };
  // casas: [x0, z0, w, h, lado da porta, material, papel]
  const homes = [
    [8, 9, 5, 4, 'S', 7, 'vendor'], [17, 7, 4, 4, 'S', 8, 'smith'], [25, 9, 5, 4, 'S', 9, 'quest'],
    [6, 17, 4, 5, 'E', 8, 'player'], [29, 16, 4, 5, 'W', 7, 'net'],
  ];
  const labels = { vendor: 'Loja da Marta', smith: 'Ferraria do Bruno', quest: 'Posto da Capitã Iara', net: 'Rede da Lia', player: 'Sua casa (arsenal)' };
  const fronts = {};
  for (const [x0, z0, w, h, side, mat, role] of homes) {
    const door = side === 'S' ? [x0 + Math.floor(w / 2), z0 + h - 1] : side === 'E' ? [x0 + w - 1, z0 + Math.floor(h / 2)] : [x0, z0 + Math.floor(h / 2)];
    house(r, x0, z0, w, h, 2, door, mat === 9 ? 1 : mat === 8 ? 2 : 5, 6);
    // janelas só na parede da frente
    for (let x = x0 + 1; x < x0 + w - 1; x++) { const i = (z0 + h - 1) * W + x; if (r.lv[i] && x !== door[0]) r.wm[i] = mat + 3; } // janelão de dois níveis (dá para ver os móveis de fora)
    for (let z = z0; z < z0 + h; z++) for (let x = x0; x < x0 + w; x++) r.ground[z * W + x] = 'wood';
    const f = side === 'S' ? [door[0] + 0.5, door[1] + 1.75] : side === 'E' ? [door[0] + 1.75, door[1] + 0.5] : [door[0] - 0.75, door[1] + 0.5];
    fronts[role] = { f, door, x0, z0, w, h, side };
    path(f[0], f[1], pc[0] + 0.5, pc[1] + 0.5, (rnd() - 0.5) * 0.5);
  }
  // caminho da praia (chegada do pássaro) até a praça
  path(pc[0] + 0.5, pc[1] + 0.5, 18.5, Hh - 5, 0.18);
  // objetos e NPCs
  const put = (t, x, z, extra = {}) => { if (!ts.has(t)) return null; const o = { id: H.makeId('o'), t, x, z, ...extra }; if (H.canPlace(r, o, ts)) { r.objects[o.id] = o; return o; } return null; };
  for (const [role, fr] of Object.entries(fronts)) {
    const sx = fr.side === 'S' ? fr.x0 + fr.w - 1 : fr.side === 'E' ? fr.x0 + fr.w : fr.x0 - 1;
    const sz = fr.side === 'S' ? fr.z0 + fr.h : fr.z0 + fr.h;
    put('sign', sx, sz, { label: labels[role] });
  }
  // postos de trabalho na frente das casas (bem à vista): balcão da Marta, bigorna do Bruno, mesa da Capitã
  if (fronts.vendor) { const f = fronts.vendor; put('counter', f.door[0], f.door[1] + 3); put('barrel', f.x0 - 1, f.door[1] + 2); put('crate', f.x0 + f.w, f.door[1] + 2); }
  if (fronts.smith) { const f = fronts.smith; put('anvil', f.door[0] + 1, f.door[1] + 2); put('barrel', f.x0 + f.w, f.door[1] + 1); }
  if (fronts.quest) { const f = fronts.quest; put('table', f.door[0], f.door[1] + 3); put('shelf', f.x0 + f.w, f.door[1] + 1); }
  // por dentro: móveis em cada casa; a sua tem cama e o arsenal
  for (const [x0, z0, w, h, side, mat, role] of homes) {
    const ix = x0 + 1, iz = z0 + 1, iw = w - 2, ih = h - 2;
    if (role === 'player') { put('weaponrack', ix, iz); put('bed', ix + iw - 2 >= ix ? ix : ix, iz + ih - 1); put('stool', ix + iw - 1, iz); }
    else { put('shelf', ix, iz); if (iw > 1) put(role === 'smith' ? 'stove' : 'barrel', ix + iw - 1, iz); put('rug', ix, iz + ih - 1); if (iw > 2) put('wchair', ix + iw - 1, iz + ih - 1); }
  }
  put('lamp', pc[0] + 3, pc[1] + 2);
  // árvores e arbustos em volta, longe dos caminhos e das casas
  const nearHouse = (x, z) => homes.some(([x0, z0, w, h]) => x >= x0 - 2 && x <= x0 + w + 1 && z >= z0 - 2 && z <= z0 + h + 2);
  for (let i = 0; i < 400; i++) {
    const x = 2 + Math.floor(rnd() * (W - 4)), z = 2 + Math.floor(rnd() * (Hh - 4));
    const g = r.ground[z * W + x];
    if (g !== 'grass' && !(g === 'sand' && rnd() < 0.2 && Math.hypot(x - pc[0], z - pc[1]) > 7)) continue;
    if (nearHouse(x, z) || Math.hypot(x - pc[0], z - pc[1]) < 5 || n2(x, z) < 0.35) continue;
    const t = g === 'sand' ? 'tree' : ['tree', 'fruittree', 'bush', 'bush', 'rock'][Math.floor(rnd() * 5)];
    put(t, x, z);
  }
  // NPCs: os de trabalho na frente da casa; bonecos de treino na praça
  const npcs = old ? Object.values(old.npcs) : [];
  for (const nd of npcs) {
    const fr = nd.role && fronts[nd.role];
    if (fr) { nd.x = fr.f[0]; nd.z = fr.f[1] + (nd.role === 'smith' ? 0.6 : nd.role === 'quest' || nd.role === 'vendor' ? 0.5 : 0); nd.behavior = 'idle'; nd.work = { vendor: 'counter', smith: 'hammer', quest: 'write' }[nd.role] || ''; if (nd.work) nd.speed = 0; }
    else if (nd.dummy || nd.sprite === 'dummy') { nd.x = pc[0] - 1 + rnd() * 3; nd.z = pc[1] - 1.5 + rnd() * 2; }
    else continue;
    r.npcs[nd.id] = nd;
  }
  r.spawn = { x: pc[0] + 0.5, z: pc[1] + 5.5 };
  world.rooms.main = r;
  addTraining(H, world);
  // salas antigas (cabana, quiosque, cavernas) ficam sem porta: saem
  for (const k of Object.keys(world.rooms)) if (k !== 'main' && !k.startsWith('isl_')) delete world.rooms[k];
}

// sala de testes: chão branco quadriculado, no molde de uma sala de missão (montanhas, água, árvores)
export function buildTestRoom(H, world) {
  // mesmo molde das ilhas das missões: 16 quadrantes de arena ligados por quadrantes de caminho,
  // com montanhas entre eles — chão branco quadriculado nas arenas e deque nos caminhos
  const A = arenaMap(H, world, 'sala_testes', 'Sala de testes', { W: 64, Hh: 64, seed: 7, biome: 'teste' });
  const r = A.r;
  r.temp = true;
  return r;
}

// quadrado de treino no meio da vila: piso de deque com cerquinha nos cantos e os bonecos dentro
export function addTraining(H, world, size = 7) {
  const r = world.rooms.main;
  if (!r) return;
  ensureTerrain(r); // saves salvos guardam só as camadas não vazias (rampas/lajes podem faltar)
  const ts = H.tilesetMap(world.tileset), W = r.w;
  const cx = Math.floor(r.w / 2), cz = Math.floor(r.h / 2) + 1, h = Math.floor(size / 2);
  const x0 = cx - h, z0 = cz - h, x1 = cx + h, z1 = cz + h;
  for (const [id, o] of Object.entries(r.objects)) if (o.x >= x0 - 1 && o.x <= x1 + 1 && o.z >= z0 - 1 && o.z <= z1 + 1 && !o.link) delete r.objects[id];
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const k = z * W + x; r.ground[k] = (x + z) % 2 ? 'path' : 'wood'; r.lv[k] = 0; r.plat[k] = 0; r.ramp[k] = 0; }
  for (const [x, z] of [[x0 - 1, z0 - 1], [x1 + 1, z0 - 1], [x0 - 1, z1 + 1], [x1 + 1, z1 + 1]]) { const o = { id: H.makeId('o'), t: 'fence', x, z }; if (ts.has('fence') && H.canPlace(r, o, ts)) r.objects[o.id] = o; }
  const sign = { id: H.makeId('o'), t: 'sign', x: x1 + 1, z: z1 + 2, label: 'Quadrado de treino: aqui você pega a arma e pode lutar.' };
  if (ts.has('sign') && H.canPlace(r, sign, ts)) r.objects[sign.id] = sign;
  let k = 0;
  for (const n of Object.values(r.npcs)) if (n.dummy || n.sprite === 'dummy') { n.x = cx - 1.5 + (k % 3) * 1.5; n.z = cz - 1 + Math.floor(k / 3) * 1.5; k++; }
  r.training = { x0, z0, x1: x1 + 1, z1: z1 + 1 };
  if (r.spawn.x >= x0 && r.spawn.x <= x1 + 1 && r.spawn.z >= z0 && r.spawn.z <= z1 + 1) r.spawn = { x: cx + 0.5, z: z1 + 3.5 };
}
