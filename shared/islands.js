// Ilhas das missões (grandes, com montanhas e cavernas feitas de paredes) e a vila da ilha principal.
// Recebe as funções do modelo do mundo (H) para não criar dependência circular com world.js.
import { ensureTerrain, house, lvAt, rampAt } from './terrain.js';

// ---------- biomas ----------
// inner(n, n2): chão do interior (n, n2 = ruídos 0..1); objs: [id, peso]; wall: material das montanhas
const BIOMES = {
  praia: { inner: (n) => n > 0.42 ? 'grass' : 'sand', objs: [['tree', 4], ['fruittree', 1], ['bush', 3], ['rock', 2]], wall: 3, density: 0.03 },
  amazon: { inner: (n, n2) => n2 > 0.8 ? 'grass' : 'jungle', river: true, objs: [['jtree', 6], ['samauma', 1], ['fern', 5], ['bromelia', 3], ['bush', 1]], water: ['vitoria'], wall: 3, density: 0.075 },
  caatinga: { inner: (n) => n > 0.62 ? 'sand' : 'dryearth', objs: [['mandacaru', 4], ['xiquexique', 4], ['drybush', 4], ['juazeiro', 1], ['rock', 3]], wall: 4, density: 0.04 },
  pantanal: { inner: (n) => n > 0.5 ? 'grass' : 'marsh', ponds: true, objs: [['caranda', 4], ['cupim', 1], ['tuiuiu', 2], ['bush', 2]], water: ['aguape', 'vitoria'], wall: 3, density: 0.035 },
  cerrado: { inner: (n, n2) => n2 > 0.66 ? 'redearth' : 'cerrado', objs: [['pequi', 4], ['ipe', 1], ['buriti', 1], ['cupim', 3], ['drybush', 2]], wall: 4, density: 0.035 },
};

function noise(seed) {
  return (x, z) => {
    const v = Math.sin(x * 0.21 + seed) * Math.cos(z * 0.17 + seed * 1.3) + Math.sin((x + z) * 0.11 + seed * 0.7) * 0.6 + Math.sin(x * 0.05 - z * 0.07 + seed * 2.1) * 0.5;
    return Math.max(0, Math.min(1, v / 4.2 + 0.5));
  };
}

// montanha em terraços (níveis 1..levels), sem partes finas, com rampas subindo pelo sul
export function mountain(r, cx, cz, rx, rz, levels, mat, seed = 1) {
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
  // rampas: uma por nível, na face sul, alternando os lados
  for (let L = 1; L <= levels; L++) {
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
  for (let z = z0; z < z0 + h; z++) for (let x = x0; x < x0 + w; x++) if (x >= 0 && z >= 0 && x < r.w && z < r.h) r.ground[z * r.w + x] = 'rock';
  // chão de rocha também na frente da entrada
  const dx = x0 + Math.floor(w / 2);
  for (let z = z0 + h; z < z0 + h + 2 && z < r.h; z++) for (let x = dx - 1; x <= dx + 1; x++) r.ground[z * r.w + x] = 'rock';
  return { door: [dx, z0 + h - 1], inner: [x0 + 1, z0 + 1, x0 + w - 2, z0 + h - 2] };
}

// zona grande: contorno de ilha, chão do bioma, rio/lagoas, montanhas, caverna e vegetação
export function bigZone(H, world, id, name, { W = 60, Hh = 50, seed = 1, biome = 'praia', layout = 'a', caveSize = [9, 7] } = {}) {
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
  return { r, cave };
}

// lugar livre para um inimigo (chão andável, sem estrutura, longe da chegada)
function foeSpot(r, rnd, area = null) {
  for (let i = 0; i < 300; i++) {
    const x = area ? area[0] + Math.floor(rnd() * (area[2] - area[0] + 1)) : 4 + Math.floor(rnd() * (r.w - 8));
    const z = area ? area[1] + Math.floor(rnd() * (area[3] - area[1] + 1)) : 4 + Math.floor(rnd() * (r.h - 12));
    const k = z * r.w + x, g = r.ground[k];
    if (g === 'water' || g === 'deepwater' || r.lv?.[k] || r.ramp?.[k]) continue;
    if (!area && Math.hypot(x - r.spawn.x, z - r.spawn.z) < 10) continue;
    if (Object.values(r.objects).some(o => o.x === x && o.z === z)) continue;
    return [x + 0.5, z + 0.5];
  }
  return [r.spawn.x, r.spawn.z - 8];
}

// ---------- missões ----------
const F = {
  crab: { name: 'Caranguejo', sprite: 'slime', speed: 1.5, ai: 'melee', hp: 3, damage: 1 },
  siri: { name: 'Siri-corredor', sprite: 'slime', speed: 1.8, ai: 'charger', hp: 3, damage: 1, windup: 0.6 },
  octo: { name: 'Polvo', sprite: 'octopus', speed: 1.2, ai: 'ranged', hp: 4, damage: 1, aggro: 8, projSpeed: 6, projDamage: 1, fireRate: 2 },
  urchin: { name: 'Ouriço', sprite: 'urchin', behavior: 'idle', radius: 0, speed: 0, ai: 'ranged', hp: 2, damage: 1, aggro: 6, projSpeed: 5, fireRate: 2.6 },
  gull: { name: 'Gaivota', sprite: 'bat', radius: 5, speed: 2.4, ai: 'melee', hp: 2, damage: 1, windup: 0.3 },
  snake: { name: 'Jararaca', sprite: 'snake', speed: 1.6, ai: 'charger', hp: 3, damage: 1, windup: 0.5 },
  jaguar: { name: 'Onça jovem', sprite: 'jaguar', speed: 2.2, ai: 'melee', hp: 5, damage: 1, scale: 0.75 },
  lizard: { name: 'Calango', sprite: 'lizard', speed: 2.6, ai: 'melee', hp: 2, damage: 1, windup: 0.3 },
  scorpion: { name: 'Escorpião', sprite: 'scorpion', speed: 1.3, ai: 'melee', hp: 4, damage: 1, reach: 1.1 },
  caiman: { name: 'Jacaré', sprite: 'caiman', speed: 1.1, ai: 'charger', hp: 6, damage: 2, windup: 0.8 },
  wolf: { name: 'Lobo-guará', sprite: 'wolf', speed: 2.4, ai: 'melee', hp: 4, damage: 1 },
};
const BOSS = { behavior: 'idle', radius: 2, ai: 'boss', boss: true, aggro: 9, reach: 1.9, windup: 0.75, projSpeed: 6, projDamage: 1, fireRate: 2.2 };
export const ISLAND_SPECS = [
  { id: 'crabs', room: 'isl_crabs', name: 'Ilha dos Caranguejos', biome: 'praia', seed: 11, foes: [['crab', 5], ['siri', 3]], foesB: [['crab', 4], ['siri', 3], ['gull', 2]],
    boss: { name: 'Caranguejo-rei', sprite: 'slime_blue', hp: 25, damage: 2, speed: 1.4 } },
  { id: 'reef', room: 'isl_reef', name: 'Recife dos Polvos', biome: 'praia', seed: 23, foes: [['octo', 4], ['urchin', 3]], foesB: [['octo', 3], ['urchin', 3], ['gull', 3]],
    boss: { name: 'Polvo Ancião', sprite: 'octopus', hp: 32, damage: 2, hue: -60, speed: 1.2, scale: 1.8 } },
  { id: 'herbs', room: 'isl_herbs', name: 'Bosque das Ervas', biome: 'praia', seed: 37, gather: true, foes: [['gull', 2]], foesB: [['crab', 2]] },
  { id: 'amazon', room: 'isl_amazon', name: 'Selva Amazônica', biome: 'amazon', seed: 41, foes: [['snake', 5], ['jaguar', 2]], foesB: [['snake', 4], ['jaguar', 3]],
    boss: { name: 'Onça-pintada', sprite: 'jaguar', hp: 40, damage: 2, speed: 2, scale: 1.5 } },
  { id: 'caatinga', room: 'isl_caatinga', name: 'Sertão da Caatinga', biome: 'caatinga', seed: 53, foes: [['lizard', 5], ['scorpion', 3]], foesB: [['lizard', 4], ['scorpion', 4]],
    boss: { name: 'Escorpião-rei', sprite: 'scorpion', hp: 30, damage: 2, hue: 30, speed: 1.3, scale: 2.2 } },
  { id: 'pantanal', room: 'isl_pantanal', name: 'Pantanal', biome: 'pantanal', seed: 67, foes: [['caiman', 4], ['snake', 2]], foesB: [['caiman', 4], ['gull', 3]],
    boss: { name: 'Jacaré-açu', sprite: 'caiman', hp: 45, damage: 3, hue: -20, speed: 1.1, scale: 1.8 } },
  { id: 'cerrado', room: 'isl_cerrado', name: 'Cerrado', biome: 'cerrado', seed: 79, foes: [['wolf', 4], ['lizard', 3]], foesB: [['wolf', 4], ['lizard', 3], ['snake', 2]],
    boss: { name: 'Tamanduá-bandeira', sprite: 'anteater', hp: 42, damage: 3, speed: 1.4, scale: 1.4 } },
];

export function buildMissionIslands(H, world) {
  const foe = (room, def, extra = {}) => { const s = H.sanitizeNpc({ id: H.makeId('n'), behavior: 'wander', radius: 3, hostile: true, attackable: true, respawn: 0, ...def, ...extra }); room.npcs[s.id] = s; };
  const ts = H.tilesetMap(world.tileset);
  for (const sp of ISLAND_SPECS) {
    const old = world.rooms[sp.room], oldBoss = old && Object.values(old.npcs).find(n => n.mission === sp.id && n.boss);
    for (const k of Object.keys(world.rooms)) if (k === sp.room || k.startsWith(sp.room + '_')) delete world.rooms[k];
    const A = bigZone(H, world, sp.room, sp.name + ' — chegada', { seed: sp.seed, biome: sp.biome, layout: 'a' });
    const Bz = bigZone(H, world, sp.room + '_b', sp.name + (sp.gather ? ' — clareira' : ' — toca do chefe'), { seed: sp.seed + 1, biome: sp.biome, layout: 'b' });
    const rnd = H.mulberry32(sp.seed * 13);
    for (const [k, n] of sp.foes) for (let i = 0; i < n; i++) { const [x, z] = foeSpot(A.r, rnd); foe(A.r, F[k], { x, z }); }
    // alguns na caverna da primeira zona
    if (A.cave && sp.foes.length) for (let i = 0; i < 2; i++) { const [x, z] = foeSpot(A.r, rnd, A.cave.inner); foe(A.r, F[sp.foes[0][0]], { x, z, radius: 1 }); }
    for (const [k, n] of sp.foesB) for (let i = 0; i < n; i++) { const [x, z] = foeSpot(Bz.r, rnd); foe(Bz.r, F[k], { x, z }); }
    if (sp.boss) {
      const c = Bz.cave.inner, bx = (c[0] + c[2]) / 2 + 0.5, bz = c[1] + 2.5;
      foe(Bz.r, { ...BOSS, ...sp.boss, ...(oldBoss ? { hp: oldBoss.hp, damage: oldBoss.damage } : {}) }, { x: bx, z: bz, mission: sp.id, respawn: 0 });
    }
    if (sp.gather && ts.has('herbplant')) for (const Z of [A, Bz]) for (let i = 0, n = 0; i < 600 && n < 10; i++) {
      const [x, z] = foeSpot(Z.r, rnd);
      const o = { id: H.makeId('o'), t: 'herbplant', x: Math.floor(x), z: Math.floor(z) };
      if (H.canPlace(Z.r, o, ts)) { Z.r.objects[o.id] = o; n++; }
    }
    const mid = Math.floor(A.r.w / 2);
    H.linkZones(world, A.r, Bz.r, mid, 4, mid, Bz.r.h - 5);
  }
}

// ---------- ilha principal: maior, com uma vila ao norte ----------
export function growMain(H, world, W = 60, Hh = 54, ox = 13, oz = 16) {
  const r = world.rooms.main;
  if (!r || r.w >= W) return;
  const oW = r.w, oH = r.h, n = noise(5);
  const ground = new Array(W * Hh);
  for (let z = 0; z < Hh; z++) for (let x = 0; x < W; x++) {
    const d = Math.min(x, z, W - 1 - x, Hh - 1 - z) + (n(x * 1.7, z * 1.7) - 0.5) * 4;
    const gen = d < 3 ? 'deepwater' : d < 5 ? 'water' : d < 9 ? 'sand' : 'grass';
    const qx = x - ox, qz = z - oz;
    if (qx >= 0 && qz >= 0 && qx < oW && qz < oH) {
      const old = r.ground[qz * oW + qx];
      ground[z * W + x] = (old === 'water' || old === 'deepwater') && d >= 5 ? gen : old;
    } else ground[z * W + x] = gen;
  }
  const move = arr => { if (!Array.isArray(arr)) return arr; const g = new Array(W * Hh).fill(0); for (let z = 0; z < oH; z++) for (let x = 0; x < oW; x++) g[(z + oz) * W + x + ox] = arr[z * oW + x]; return g; };
  for (const k of ['lv', 'ramp', 'plat', 'wm', 'pm']) if (r[k]) r[k] = move(r[k]);
  r.ground = ground; r.w = W; r.h = Hh;
  for (const o of Object.values(r.objects)) { o.x += ox; o.z += oz; }
  for (const npc of Object.values(r.npcs)) { npc.x += ox; npc.z += oz; }
  r.spawn = { x: r.spawn.x + ox, z: r.spawn.z + oz };
  // portais de outras salas que levam à ilha principal
  for (const room of Object.values(world.rooms)) for (const o of Object.values(room.objects)) if (o.link?.room === 'main') { o.link.x += ox; o.link.z += oz; }
  village(H, world, ox, oz, oW);
}

// vila: casinhas com janela e telhado, cada NPC de trabalho na frente da sua porta (bem à vista)
function village(H, world, ox, oz, oW) {
  const r = world.rooms.main, W = r.w;
  ensureTerrain(r);
  const z0 = oz - 9, hw = 5, hh = 4;
  const xs = [ox, ox + 7, ox + oW - 13, ox + oW - 6];
  const roles = ['vendor', 'smith', 'quest', 'net'];
  const signs = { vendor: 'Loja da Marta', smith: 'Ferraria do Bruno', quest: 'Posto da Capitã Iara', net: 'Rede da Lia' };
  // rua de deque na frente das casas e caminho até a praça
  for (let x = xs[0] - 1; x <= xs[3] + hw; x++) for (let z = z0 + hh + 1; z <= z0 + hh + 2; z++) if (x >= 0 && x < W) r.ground[z * W + x] = 'path';
  const midX = Math.floor(ox + oW / 2) - 1;
  for (let z = z0 + hh + 1; z <= oz + 6; z++) for (const x of [midX, midX + 1]) r.ground[z * W + x] = 'path';
  const ts = H.tilesetMap(world.tileset);
  xs.forEach((x0, k) => {
    const door = [x0 + 2, z0 + hh - 1];
    house(r, x0, z0, hw, hh, 2, door, k % 2 ? 2 : 5, 6);
    // janelas na parede da frente (sul)
    for (let x = x0 + 1; x < x0 + hw - 1; x++) if (x !== door[0]) r.wm[(z0 + hh - 1) * W + x] = k % 2 ? 8 : 7;
    for (let z = z0; z < z0 + hh; z++) for (let x = x0; x < x0 + hw; x++) r.ground[z * W + x] = 'wood';
    // tira objetos que ficaram dentro ou na frente da casa
    for (const [id, o] of Object.entries(r.objects)) if (o.x >= x0 - 1 && o.x <= x0 + hw && o.z >= z0 - 1 && o.z <= z0 + hh + 2) delete r.objects[id];
    const npc = Object.values(r.npcs).find(n => n.role === roles[k]);
    if (npc) { npc.x = door[0] + 0.5; npc.z = z0 + hh + 0.75; npc.behavior = 'idle'; }
    // placa ao lado da porta
    if (ts.has('sign')) { const o = { id: H.makeId('o'), t: 'sign', x: x0 + hw - 1, z: z0 + hh + 1, label: signs[roles[k]] }; if (H.canPlace(r, o, ts)) r.objects[o.id] = o; }
  });
}
