// Modelo do mundo compartilhado entre cliente e servidor.
// O mundo é uma coleção de cômodos (rooms). O cômodo "main" é a ilha externa;
// os demais são interiores (casas, lojas, cavernas...). Toda alteração é feita
// via operações (applyOp) para que possam ser replicadas na rede.

import { DEFAULT_TILESET, TILESET_VERSION, RETIRED_IDS, GROUND_REMAP, tilesetMap } from './tileset.js';
import { sanitizeTerrain, resizeTerrain, applyTerrainOp, applyDecalOp, plateau, bridge, ensureTerrain } from './terrain.js';

export const WORLD_VERSION = 6;

export function makeId(prefix = '') {
  // crypto.randomUUID não existe em contextos http (LAN), então usamos Math.random
  return prefix + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 9);
}

export function clone(o) { return JSON.parse(JSON.stringify(o)); }

export function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// kind: 'outdoor' (área externa), 'indoor' (interior), 'cave' (caverna — config própria)
export const ROOM_KINDS = [['indoor', 'Interior'], ['cave', 'Caverna'], ['outdoor', 'Área externa']];
export function createRoom({ id = makeId('r'), name = 'Cômodo', w = 10, h = 8, floor = 'wood', wall = 'wallpaper', outdoor = false, kind } = {}) {
  w = clampInt(w, 4, 256); h = clampInt(h, 4, 256);
  if (!ROOM_KINDS.some(k => k[0] === kind)) kind = outdoor ? 'outdoor' : 'indoor';
  outdoor = kind === 'outdoor';
  return {
    id, name, w, h, outdoor, kind, floor, wall: outdoor ? null : wall,
    ground: new Array(w * h).fill(floor),
    objects: {},
    npcs: {},
    spawn: { x: w / 2, z: h / 2 },
  };
}

// ---------- NPCs ----------
export const NPC_BEHAVIORS = [['idle', 'Parado'], ['wander', 'Passear'], ['follow', 'Seguir jogador']];
// estilo de combate dos hostis (inspirado em action RPGs)
export const NPC_AI = [['melee', 'Corpo a corpo (avisa e avança)'], ['charger', 'Investida em linha'], ['ranged', 'Atirador (mantém distância)'], ['boss', 'Chefe (fases, área e projéteis)']];
export function sanitizeNpc(n) {
  if (!n || !n.id) return null;
  const num = (v, d, a, b) => { v = Number(v); return Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d; };
  const out = {
    id: String(n.id), name: String(n.name ?? 'NPC').slice(0, 30),
    x: num(n.x, 1, -1e4, 1e4), z: num(n.z, 1, -1e4, 1e4),
    sprite: typeof n.sprite === 'string' ? n.sprite.slice(0, 48) : 'person',
    behavior: NPC_BEHAVIORS.some(b => b[0] === n.behavior) ? n.behavior : 'wander',
    speed: num(n.speed, 1.4, 0, 12), radius: num(n.radius, 3, 0, 50),
    dummy: !!n.dummy, stress: !!n.stress,
    ai: NPC_AI.some(a => a[0] === n.ai) ? n.ai : 'melee',
    boss: !!n.boss || n.ai === 'boss',
    reach: num(n.reach, 0.9, 0.3, 4), windup: num(n.windup, 0.45, 0.05, 3),
    projSpeed: num(n.projSpeed, 6, 1, 30), projDamage: num(n.projDamage, 1, 0, 99), fireRate: num(n.fireRate, 1.8, 0.2, 20),
    hostile: !!n.hostile, attackable: n.attackable === undefined ? !!n.hostile : !!n.attackable,
    hp: num(n.hp, 3, 1, 999), damage: num(n.damage, 1, 0, 99), aggro: num(n.aggro, 5, 0, 50),
    drop: typeof n.drop === 'string' ? n.drop.slice(0, 32) : '', dropChance: num(n.dropChance, 0.7, 0, 1),
    respawn: num(n.respawn, 20, 0, 3600),
    hue: num(n.hue, 0, -180, 180),
    chargeDist: num(n.chargeDist, 0, 0, 30),
    role: ['vendor', 'smith', 'quest', 'net'].includes(n.role) ? n.role : '',
    mission: typeof n.mission === 'string' ? n.mission.slice(0, 24) : '',
    dialog: Array.isArray(n.dialog) ? n.dialog.map(l => String(l).slice(0, 200)).filter(Boolean).slice(0, 30) : [],
  };
  if (n.look && typeof n.look === 'object') out.look = { ...n.look };
  return out;
}

function clampInt(v, a, b) { v = Math.round(Number(v) || 0); return Math.max(a, Math.min(b, v)); }

// ---------- Geometria dos objetos ----------
export function footprint(entry) {
  return { fw: Math.max(1, entry?.fw | 0 || 1), fd: Math.max(1, entry?.fd | 0 || 1) };
}

// Células ocupadas: (x..x+fw-1, z-fd+1..z). (x,z) é a célula frontal-esquerda.
export function objCells(obj, entry) {
  const { fw, fd } = footprint(entry);
  const cells = [];
  for (let i = 0; i < fw; i++) for (let j = 0; j < fd; j++) cells.push([obj.x + i, obj.z - j]);
  return cells;
}

export function objCenter(obj, entry) {
  const { fw, fd } = footprint(entry);
  return { x: obj.x + fw / 2, z: obj.z + 1 - fd / 2 };
}

// Ponto de ativação de um portal (porta). Sólidos: logo à frente; não sólidos: centro.
export function portalPoint(obj, entry) {
  const { fw } = footprint(entry);
  if (entry?.solid) return { x: obj.x + fw / 2, z: obj.z + 1.15 };
  return { x: obj.x + fw / 2, z: obj.z + 0.5 };
}

export function buildOccupancy(room, tsMap) {
  const occ = new Map();
  for (const o of Object.values(room.objects)) {
    const e = tsMap.get(o.t);
    for (const [x, z] of objCells(o, e)) occ.set(x + ',' + z, o.id);
  }
  return occ;
}

export function canPlace(room, obj, tsMap, occ = buildOccupancy(room, tsMap)) {
  const e = tsMap.get(obj.t);
  if (!e) return false;
  for (const [x, z] of objCells(obj, e)) {
    if (x < 0 || z < 0 || x >= room.w || z >= room.h) return false;
    const other = occ.get(x + ',' + z);
    if (other && other !== obj.id) return false;
  }
  return true;
}

// ---------- Criação de cômodos a partir de um portal ----------
// Retorna as operações para criar um cômodo interior ligado a um portal.
export function portalRoomOps(world, srcRoomId, portalObj, opts = {}) {
  const ts = tilesetMap(world.tileset);
  const pe = ts.get(portalObj.t);
  const room = createRoom({
    name: opts.name || nextRoomName(world, pe?.name || 'Cômodo'),
    w: opts.w || 10, h: opts.h || 8,
    floor: opts.floor || 'wood', wall: 'wall' in opts ? opts.wall : 'wallpaper', outdoor: !!opts.outdoor, kind: opts.kind,
  });
  const p = portalPoint(portalObj, pe);
  const ex = Math.floor(room.w / 2);
  const exit = { id: makeId('o'), t: 'exitmat', x: ex, z: room.h - 1, link: { room: srcRoomId, x: p.x, z: p.z + 0.9 } };
  room.objects[exit.id] = exit;
  room.spawn = { x: ex + 0.5, z: room.h - 2.2 };
  const portal = { ...portalObj, link: { room: room.id, x: room.spawn.x, z: room.spawn.z } };
  return [
    { type: 'roomCreate', room },
    { type: 'place', room: srcRoomId, obj: portal },
  ];
}

export function nextRoomName(world, base) {
  const names = new Set(Object.values(world.rooms).map(r => r.name));
  if (!names.has(base)) return base;
  for (let i = 2; ; i++) if (!names.has(`${base} ${i}`)) return `${base} ${i}`;
}

// ---------- Operações ----------
// Retorna true se a operação alterou o mundo.
export function applyOp(world, op) {
  if (!op || typeof op !== 'object') return false;
  const room = op.room && world.rooms[op.room];
  switch (op.type) {
    case 'ground': {
      if (!room || !Array.isArray(op.cells)) return false;
      let changed = false;
      for (const [x, z, t] of op.cells) {
        if (x < 0 || z < 0 || x >= room.w || z >= room.h || typeof t !== 'string') continue;
        const i = z * room.w + x;
        if (room.ground[i] !== t) { room.ground[i] = t; changed = true; }
      }
      return changed;
    }
    case 'terrain': return applyTerrainOp(room, op);
    case 'decals': return applyDecalOp(room, op);
    case 'place': {
      if (!room || !op.obj || !op.obj.id) return false;
      const ts = tilesetMap(world.tileset);
      const o = sanitizeObj(op.obj);
      if (!canPlace(room, o, ts)) return false;
      room.objects[o.id] = o;
      return true;
    }
    case 'remove': {
      if (!room || !room.objects[op.id]) return false;
      delete room.objects[op.id];
      return true;
    }
    case 'updateObj': {
      if (!room || !room.objects[op.id]) return false;
      const o = room.objects[op.id];
      const patch = op.patch || {};
      if ('flip' in patch) o.flip = !!patch.flip;
      if ('link' in patch) o.link = patch.link ? { room: String(patch.link.room), x: +patch.link.x, z: +patch.link.z } : undefined;
      if ('label' in patch) o.label = String(patch.label || '').slice(0, 200);
      if ('items' in patch) o.items = sanitizeItems(patch.items);
      return true;
    }
    case 'npcAdd': {
      if (!room) return false;
      const n = sanitizeNpc(op.npc);
      if (!n || room.npcs[n.id]) return false;
      room.npcs[n.id] = n;
      return true;
    }
    case 'npcUpdate': {
      if (!room || !room.npcs[op.id]) return false;
      const n = sanitizeNpc({ ...room.npcs[op.id], ...(op.patch || {}), id: op.id });
      room.npcs[op.id] = n;
      return true;
    }
    case 'npcRemove': {
      if (!room || !room.npcs[op.id]) return false;
      delete room.npcs[op.id];
      return true;
    }
    case 'roomCreate': {
      if (!op.room || !op.room.id || world.rooms[op.room.id]) return false;
      world.rooms[op.room.id] = normalizeRoom(op.room);
      return true;
    }
    case 'roomUpdate': {
      const r = world.rooms[op.id];
      if (!r) return false;
      const p = op.patch || {};
      if (typeof p.name === 'string') r.name = p.name.slice(0, 40) || r.name;
      if (typeof p.wall === 'string' || p.wall === null) r.wall = r.outdoor ? null : p.wall;
      if (typeof p.floor === 'string') {
        const old = r.floor;
        r.floor = p.floor;
        if (p.repaint) r.ground = r.ground.map(t => (t === old ? p.floor : t));
      }
      if (p.w || p.h) resizeRoom(r, p.w || r.w, p.h || r.h);
      if (p.spawn) r.spawn = { x: +p.spawn.x, z: +p.spawn.z };
      if (p.kind && ROOM_KINDS.some(k => k[0] === p.kind) && op.id !== 'main') { r.kind = p.kind; r.outdoor = p.kind === 'outdoor'; if (r.outdoor) r.wall = null; }
      return true;
    }
    case 'roomDelete': {
      if (op.id === 'main' || !world.rooms[op.id]) return false;
      delete world.rooms[op.id];
      // desfaz links que apontavam para o cômodo removido
      for (const r of Object.values(world.rooms))
        for (const o of Object.values(r.objects)) if (o.link && o.link.room === op.id) delete o.link;
      return true;
    }
    case 'tileAdd': {
      const e = sanitizeEntry(op.entry);
      if (!e) return false;
      const i = world.tileset.findIndex(t => t.id === e.id);
      if (i >= 0) world.tileset[i] = e; else world.tileset.push(e);
      return true;
    }
    case 'tileRemove': {
      const i = world.tileset.findIndex(t => t.id === op.id);
      if (i < 0) return false;
      world.tileset.splice(i, 1);
      return true;
    }
    case 'tilesetReplace': {
      if (!Array.isArray(op.entries)) return false;
      world.tileset = op.entries.map(sanitizeEntry).filter(Boolean);
      if (op.sheets && typeof op.sheets === 'object') world.sheets = { ...op.sheets };
      return true;
    }
    case 'sheetAdd': {
      if (!op.id || typeof op.data !== 'string') return false;
      world.sheets = world.sheets || {};
      world.sheets[op.id] = op.data;
      return true;
    }
    case 'worldReplace': {
      const w = normalizeWorld(op.world);
      for (const k of Object.keys(world)) delete world[k];
      Object.assign(world, w);
      return true;
    }
  }
  return false;
}

function resizeRoom(r, w, h) {
  w = clampInt(w, 4, 256); h = clampInt(h, 4, 256);
  resizeTerrain(r, r.w, r.h, w, h);
  const g = new Array(w * h).fill(r.floor);
  for (let z = 0; z < Math.min(h, r.h); z++)
    for (let x = 0; x < Math.min(w, r.w); x++) g[z * w + x] = r.ground[z * r.w + x];
  // objetos do capacho de saída acompanham a parede sul
  for (const o of Object.values(r.objects)) {
    if (o.t === 'exitmat' && o.z === r.h - 1) { o.z = h - 1; o.x = Math.min(o.x, w - 1); }
    if (o.x >= w || o.z >= h) delete r.objects[o.id];
  }
  r.w = w; r.h = h; r.ground = g;
  r.spawn = { x: Math.min(r.spawn.x, w - 0.5), z: Math.min(r.spawn.z, h - 0.5) };
}

// conteúdo de baús: [{id, n}]
export function sanitizeItems(list) {
  if (!Array.isArray(list)) return [];
  return list.filter(i => i && typeof i.id === 'string' && (i.n | 0) > 0).slice(0, 40).map(i => ({ id: i.id.slice(0, 32), n: Math.min(999, i.n | 0) }));
}

function sanitizeObj(o) {
  const r = { id: String(o.id), t: String(o.t), x: Math.round(+o.x || 0), z: Math.round(+o.z || 0) };
  if (o.flip) r.flip = true;
  if (o.label) r.label = String(o.label).slice(0, 200);
  if (o.stress) r.stress = true;
  if (o.link && o.link.room) r.link = { room: String(o.link.room), x: +o.link.x || 0, z: +o.link.z || 0 };
  if (Array.isArray(o.items)) r.items = sanitizeItems(o.items);
  return r;
}

const CATS = ['ground', 'object', 'portal', 'wall', 'creature', 'decal'];
export function sanitizeEntry(e) {
  if (!e || typeof e !== 'object' || !e.id) return null;
  const out = {
    id: String(e.id).replace(/[^\w\-]/g, '_').slice(0, 48),
    name: String(e.name || e.id).slice(0, 48),
    cat: CATS.includes(e.cat) ? e.cat : 'object',
  };
  if (typeof e.svg === 'string') out.svg = e.svg.slice(0, 400000);
  if (e.sheet && typeof e.sheet === 'object') {
    out.sheet = { id: String(e.sheet.id), x: +e.sheet.x || 0, y: +e.sheet.y || 0, w: +e.sheet.w || 1, h: +e.sheet.h || 1 };
  }
  if (!out.svg && !out.sheet) return null;
  if (out.cat === 'ground') {
    out.walk = e.walk !== false;
    out.height = 0; // mapa sempre plano
    out.side = typeof e.side === 'string' ? e.side : '#7a5a3a';
  } else if (out.cat !== 'wall') {
    out.w = Math.max(0.1, Math.min(20, +e.w || 1));
    out.h = Math.max(0.1, Math.min(20, +e.h || 1));
    out.solid = !!e.solid;
    if (e.flat) out.flat = true;
    if ((e.fw | 0) > 1) out.fw = Math.min(16, e.fw | 0);
    if ((e.fd | 0) > 1) out.fd = Math.min(16, e.fd | 0);
  }
  return out;
}

function normalizeRoom(r) {
  const room = createRoom({ id: r.id, name: r.name, w: r.w, h: r.h, floor: r.floor || 'grass', wall: r.wall, outdoor: !!r.outdoor, kind: r.kind || (r.outdoor ? 'outdoor' : (r.floor === 'rock' && r.wall === 'cavewall' ? 'cave' : 'indoor')) });
  if (!r.outdoor && r.wall === null) room.wall = null;
  if (Array.isArray(r.ground) && r.ground.length === room.w * room.h) room.ground = r.ground.map(String);
  if (r.objects) for (const o of Object.values(r.objects)) if (o && o.id) room.objects[o.id] = sanitizeObj(o);
  if (r.spawn) room.spawn = { x: +r.spawn.x || room.w / 2, z: +r.spawn.z || room.h / 2 };
  if (r.npcs) for (const n of Object.values(r.npcs)) { const s = sanitizeNpc(n); if (s) room.npcs[s.id] = s; }
  sanitizeTerrain(room, r); // níveis, rampas, plataformas e detalhes
  return room;
}

export function normalizeWorld(w) {
  if (!w || typeof w !== 'object' || !w.rooms || !w.rooms.main) return createDefaultWorld();
  let ts = Array.isArray(w.tileset) ? w.tileset : clone(DEFAULT_TILESET);
  const migrate = (w.tilesetVersion || 1) < TILESET_VERSION;
  if (migrate) {
    // atualiza a arte dos itens padrão, remove os aposentados e mantém os personalizados
    const defs = new Map(DEFAULT_TILESET.map(e => [e.id, e]));
    ts = ts.filter(e => !RETIRED_IDS.includes(e.id)).map(e => defs.has(e.id) ? clone(defs.get(e.id)) : e);
    for (const e of DEFAULT_TILESET) if (!ts.some(t => t.id === e.id)) ts.push(clone(e));
  }
  const out = {
    version: WORLD_VERSION,
    tilesetVersion: TILESET_VERSION,
    name: String(w.name || 'Mundo'),
    tileset: ts.map(sanitizeEntry).filter(Boolean),
    sheets: w.sheets && typeof w.sheets === 'object' ? { ...w.sheets } : {},
    rooms: {},
  };
  for (const [id, r] of Object.entries(w.rooms)) out.rooms[id] = normalizeRoom({ ...r, id });
  if (migrate) {
    const ids = new Set(out.tileset.map(e => e.id));
    for (const r of Object.values(out.rooms)) {
      r.ground = r.ground.map(t => ids.has(t) ? t : (GROUND_REMAP[t] || (r.outdoor ? 'sand' : 'wood')));
      if (!ids.has(r.floor)) r.floor = r.outdoor ? 'sand' : 'wood';
      if (r.wall && !ids.has(r.wall)) r.wall = 'wallpaper';
      for (const o of Object.values(r.objects)) if (!ids.has(o.t)) delete r.objects[o.id];
      for (const n of Object.values(r.npcs)) if (n.sprite !== 'person' && !ids.has(n.sprite)) n.sprite = 'person';
    }
  }
  delete out.rooms.testroom; // sala de testes removida
  if ((w.version || 1) < 2) ensureHub(out); // saves antigos ganham o hub e as ilhas de missão
  if ((w.version || 1) < 3) compactHub(out); // hub menor, só com os NPCs novos
  if ((w.version || 1) < 5) ensureHub(out); // ilha das ervas e NPC da rede
  if ((w.version || 1) < 6) addVerticality(out); // zonas de missão com morros, rampas e pontes; cavernas com níveis
  out.rooms.main.outdoor = true;
  out.rooms.main.wall = null;
  return out;
}

// ---------- Hub e missões ----------
// Missões: ir a outra ilha (ou à caverna) e derrotar o chefe. Repetíveis.
export const MISSIONS = [
  { id: 'crabs', folder: 'easy', name: 'Ilha dos Caranguejos', desc: 'Caranguejos e siris dominaram a ilha. Derrote o Caranguejo-rei.', room: 'isl_crabs', reward: 30 },
  { id: 'reef', folder: 'medium', name: 'Recife dos Polvos', desc: 'Polvos, ouriços e gaivotas protegem o recife. Derrote o Polvo Ancião.', room: 'isl_reef', reward: 45 },
  { id: 'herbs', folder: 'supply', type: 'gather', item: 'herb', name: 'Bosque das Ervas', desc: 'Colete ervas medicinais no bosque. A Marta faz poções com elas.', room: 'isl_herbs', reward: 20 },
  { id: 'cave', folder: 'hard', name: 'Caverna do Polvo Gigante', desc: 'Desça até o fundo da caverna e derrote o Polvo Gigante.', room: 'cave', reward: 70 },
];

// pastas de missões (por dificuldade + suprimentos)
export const MISSION_FOLDERS = [
  { id: 'easy', name: 'Missões fáceis', icon: '🟢' },
  { id: 'medium', name: 'Missões médias', icon: '🟡' },
  { id: 'hard', name: 'Missões difíceis', icon: '🔴' },
  { id: 'supply', name: 'Missões de suprimentos', icon: '🌿' },
];

// ilha simples: mar em volta, areia, um pouco de grama e coqueiros
function makeIsland(world, id, name, W, H, seed) {
  const r = createRoom({ id, name, w: W, h: H, floor: 'sand', outdoor: true });
  const rnd = mulberry32(seed), ts = tilesetMap(world.tileset);
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    const d = Math.min(x, z, W - 1 - x, H - 1 - z) + Math.sin(x * 0.5 + z * 0.3) * 1.1;
    r.ground[z * W + x] = d < 2.5 ? 'deepwater' : d < 4 ? 'water' : d < 8 ? 'sand' : 'grass';
  }
  for (let i = 0; i < 60; i++) {
    const x = 4 + Math.floor(rnd() * (W - 8)), z = 4 + Math.floor(rnd() * (H - 8));
    if (Math.abs(x - W / 2) < 4 && z > H - 12) continue; // chegada livre
    const t = rnd() < 0.5 ? 'tree' : rnd() < 0.5 ? 'rock' : 'bush';
    const o = { id: makeId('o'), t, x, z };
    if (canPlace(r, o, ts)) r.objects[o.id] = o;
  }
  r.spawn = { x: W / 2, z: H - 6.5 };
  world.rooms[id] = r;
  return r;
}

// transforma a ilha principal em hub: sem inimigos, com vendedor, ferreiro e missões;
// cria as ilhas das missões e põe o arsenal na cabana
export function ensureHub(world) {
  const main = world.rooms.main;
  if (!main) return;
  const ts = tilesetMap(world.tileset);
  const add = (room, n) => { const s = sanitizeNpc({ id: makeId('n'), behavior: 'idle', ...n }); room.npcs[s.id] = s; return s; };
  const put = (room, t, x, z) => { if (!ts.has(t)) return; const o = { id: makeId('o'), t, x, z }; if (canPlace(room, o, ts)) room.objects[o.id] = o; };
  // 1) sem hostis na ilha principal
  for (const n of Object.values(main.npcs)) if (n.hostile) delete main.npcs[n.id];
  // 2) NPCs do hub
  const has = role => Object.values(main.npcs).some(n => n.role === role);
  if (!has('vendor')) { add(main, { name: 'Marta', role: 'vendor', x: 21.5, z: 30.5, look: { skin: '#e0b48e', hair: 'long', hairColor: '#5a3a28', shirt: 'tee', shirtColor: '#e0a83a', pantsColor: '#24323a', hat: 'straw' }, dialog: ['Poções fresquinhas!'] }); put(main, 'stall', 20, 28); }
  if (!has('smith')) { add(main, { name: 'Bruno', role: 'smith', x: 34.5, z: 30.5, look: { skin: '#8a5a3c', hair: 'short', hairColor: '#1e1a18', shirt: 'tank', shirtColor: '#5e6a74', pantsColor: '#3a2a20', hat: 'none' }, dialog: ['Forjo armas e armaduras.'] }); put(main, 'anvil', 35, 29); }
  if (!has('net')) add(main, { name: 'Lia', role: 'net', x: 13.5, z: 23.5, look: { skin: '#e8c4a0', hair: 'short', hairColor: '#3a5a8a', shirt: 'tee', shirtColor: '#7e4a80', pantsColor: '#24323a', hat: 'none' }, dialog: ['Os pássaros trazem seus amigos da rede local até aqui!'] });
  if (!has('quest')) add(main, { name: 'Capitã Iara', role: 'quest', x: 27.5, z: 36.5, look: { skin: '#c99872', hair: 'tied', hairColor: '#2a1e18', shirt: 'open', shirtColor: '#3f8fa0', pantsColor: '#24323a', hat: 'cap', hatColor: '#24323a' }, dialog: ['Precisa de um barco? Tenho missões.'] });
  // 3) arsenal na cabana
  const home = Object.values(world.rooms).find(r => r.name === 'Cabana');
  if (home && !Object.values(home.objects).some(o => o.t === 'weaponrack')) { for (const [x, z] of [[7, 1], [5, 0], [2, 4], [7, 4]]) { const before = Object.keys(home.objects).length; put(home, 'weaponrack', x, z); if (Object.keys(home.objects).length > before) break; } }
  // 4) ilhas das missões
  const foe = (room, n) => add(room, { behavior: 'wander', hostile: true, attackable: true, ...n });
  if (!world.rooms.isl_crabs) {
    const r = makeIsland(world, 'isl_crabs', 'Ilha dos Caranguejos', 36, 36, 11);
    foe(r, { name: 'Caranguejo', sprite: 'slime', x: 10.5, z: 12.5, radius: 3, speed: 1.5, ai: 'melee', hp: 3, damage: 1, drop: 'shell', dropChance: 0.5, respawn: 0 });
    foe(r, { name: 'Caranguejo', sprite: 'slime', x: 25.5, z: 14.5, radius: 3, speed: 1.5, ai: 'melee', hp: 3, damage: 1, drop: 'arrow', dropChance: 0.5, respawn: 0 });
    foe(r, { name: 'Siri-corredor', sprite: 'slime', x: 8.5, z: 22.5, radius: 3, speed: 1.8, ai: 'charger', hp: 3, damage: 1, windup: 0.6, drop: 'shell', dropChance: 0.5, respawn: 0 });
    foe(r, { name: 'Siri-corredor', sprite: 'slime', x: 27.5, z: 23.5, radius: 3, speed: 1.8, ai: 'charger', hp: 3, damage: 1, windup: 0.6, drop: 'arrow', dropChance: 0.5, respawn: 0 });
    foe(r, { name: 'Caranguejo-rei', sprite: 'slime_blue', x: 18, z: 9.5, behavior: 'idle', radius: 3, speed: 1.4, ai: 'boss', boss: true, mission: 'crabs', hp: 25, damage: 2, aggro: 8, reach: 1.8, windup: 0.7, projSpeed: 6, projDamage: 1, fireRate: 2.4, drop: 'fruit', dropChance: 1, respawn: 0 });
  }
  if (!world.rooms.isl_reef) {
    const r = makeIsland(world, 'isl_reef', 'Recife dos Polvos', 40, 38, 23);
    foe(r, { name: 'Polvo', sprite: 'octopus', x: 9.5, z: 14.5, radius: 2, speed: 1.2, ai: 'ranged', hp: 4, damage: 1, aggro: 8, projSpeed: 6, projDamage: 1, fireRate: 2, drop: 'arrow', dropChance: 0.6, respawn: 0 });
    foe(r, { name: 'Polvo', sprite: 'octopus', x: 30.5, z: 15.5, radius: 2, speed: 1.2, ai: 'ranged', hp: 4, damage: 1, aggro: 8, projSpeed: 6, projDamage: 1, fireRate: 2, drop: 'fruit', dropChance: 0.5, respawn: 0 });
    foe(r, { name: 'Ouriço', sprite: 'urchin', x: 14.5, z: 24.5, behavior: 'idle', radius: 0, speed: 0, ai: 'ranged', hp: 2, damage: 1, aggro: 6, projSpeed: 5, fireRate: 2.6, drop: 'shell', dropChance: 0.5, respawn: 0 });
    foe(r, { name: 'Ouriço', sprite: 'urchin', x: 26.5, z: 25.5, behavior: 'idle', radius: 0, speed: 0, ai: 'ranged', hp: 2, damage: 1, aggro: 6, projSpeed: 5, fireRate: 2.6, drop: 'shell', dropChance: 0.5, respawn: 0 });
    foe(r, { name: 'Gaivota', sprite: 'bat', x: 20.5, z: 18.5, radius: 5, speed: 2.4, ai: 'melee', hp: 2, damage: 1, windup: 0.3, drop: 'shell', dropChance: 0.5, respawn: 0 });
    foe(r, { name: 'Polvo Ancião', sprite: 'octopus', x: 20, z: 9.5, behavior: 'idle', radius: 3, speed: 1.2, ai: 'boss', boss: true, mission: 'reef', hp: 32, damage: 2, aggro: 9, reach: 2, windup: 0.8, projSpeed: 6, projDamage: 1, fireRate: 2, drop: 'fruit', dropChance: 1, respawn: 0, hue: -60 });
  }
  if (!world.rooms.isl_herbs) {
    const r = makeIsland(world, 'isl_herbs', 'Bosque das Ervas', 34, 34, 37);
    // ervas espalhadas pela grama (só dão para colher na missão; renascem a cada missão)
    const rnd = mulberry32(5);
    for (let i = 0, n = 0; i < 200 && n < 14; i++) {
      const x = 6 + Math.floor(rnd() * 22), z = 6 + Math.floor(rnd() * 20);
      const o = { id: makeId('o'), t: 'herbplant', x, z };
      if (ts.has('herbplant') && canPlace(r, o, ts)) { r.objects[o.id] = o; n++; }
    }
    foe(r, { name: 'Gaivota', sprite: 'bat', x: 10.5, z: 10.5, radius: 5, speed: 2.2, ai: 'melee', hp: 2, damage: 1, windup: 0.35, respawn: 0 });
    foe(r, { name: 'Caranguejo', sprite: 'slime', x: 24.5, z: 14.5, radius: 3, speed: 1.4, ai: 'melee', hp: 3, damage: 1, respawn: 0 });
  }
  // chefe da caverna vira missão
  for (const r of Object.values(world.rooms)) for (const n of Object.values(r.npcs)) if (n.name === 'Polvo Gigante' && n.boss && !n.mission) n.mission = 'cave';
}

// hub compacto: ilha menor com praça, só vendedora, ferreiro e capitã;
// as portas (cabana, quiosque, caverna...) são recolocadas em volta da praça
export function compactHub(world, W = 34, H = 34) {
  const old = world.rooms.main;
  if (!old) return;
  const ts = tilesetMap(world.tileset);
  const main = createRoom({ id: 'main', name: old.name || 'Praia', w: W, h: H, floor: 'sand', outdoor: true });
  const set = (x, z, t) => { if (x >= 0 && z >= 0 && x < W && z < H) main.ground[z * W + x] = t; };
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    const d = Math.min(x, z, W - 1 - x, H - 1 - z) + Math.sin(x * 0.4 + z * 0.2) * 1;
    set(x, z, d < 2.5 ? 'deepwater' : d < 4 ? 'water' : d < 8 ? 'sand' : 'grass');
  }
  for (let z = 16; z <= 23; z++) for (let x = 10; x <= 23; x++) set(x, z, 'path'); // praça
  for (let z = 24; z < H - 2; z++) { set(16, z, 'path'); set(17, z, 'path'); }  // deque
  const fits = o => canPlace(main, o, ts) && !(o.x >= 9 && o.x <= 24 && o.z >= 15 && o.z <= 24);
  const near = (t, x0, z0, extra = {}) => {
    for (let r = 0; r < 8; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
      const o = { id: extra.id || makeId('o'), t, x: x0 + dx, z: z0 + dz, ...extra };
      if (ts.has(t) && fits(o)) { main.objects[o.id] = o; return o; }
    }
    return null;
  };
  // portas que levam a outros cômodos
  const slots = [[8, 9], [18, 9], [25, 12], [5, 16], [26, 18], [12, 6], [22, 5]];
  let si = 0;
  for (const o of Object.values(old.objects)) {
    if (!o.link || !ts.has(o.t)) continue;
    const [sx, sz] = slots[si++ % slots.length];
    const n = near(o.t, sx, sz, { id: o.id, link: o.link, flip: o.flip });
    if (!n) continue;
    const back = world.rooms[o.link.room];
    const p = portalPoint(n, ts.get(n.t));
    if (back) for (const e of Object.values(back.objects)) if (e.link?.room === 'main') e.link = { room: 'main', x: p.x, z: p.z + 0.9 };
  }
  // cômodos que voltavam para um lugar da ilha antiga sem porta: chegam na praça
  for (const r of Object.values(world.rooms)) for (const e of Object.values(r.objects))
    if (e.link?.room === 'main' && !Object.values(main.objects).some(o => o.link?.room === r.id)) e.link = { room: 'main', x: 16.5, z: 21.5 };
  // placa com mensagem (a primeira) fica na praça
  const sign = Object.values(old.objects).find(o => o.t === 'sign');
  if (sign) { const o = { id: sign.id, t: 'sign', x: 14, z: 23, label: sign.label }; if (canPlace(main, o, ts)) main.objects[o.id] = o; }
  // NPCs: só os do hub
  const role = r => Object.values(old.npcs).find(n => n.role === r);
  const keep = (r, x, z) => { const n = role(r); if (n) main.npcs[n.id] = { ...n, x, z, behavior: 'idle' }; };
  keep('vendor', 11.5, 19.5); keep('smith', 22.5, 19.5); keep('quest', 16.5, 25.5); keep('net', 13.5, 23.5);
  const put = (t, x, z) => { const o = { id: makeId('o'), t, x, z }; if (ts.has(t) && canPlace(main, o, ts)) main.objects[o.id] = o; };
  put('stall', 10, 16); put('anvil', 22, 17); put('lamp', 10, 23); put('lamp', 23, 23);
  // coqueiros na areia
  const rnd = mulberry32(99);
  for (let i = 0; i < 70; i++) {
    const x = 3 + Math.floor(rnd() * (W - 6)), z = 3 + Math.floor(rnd() * (H - 6)), g = main.ground[z * W + x];
    if (g !== 'sand' && g !== 'grass') continue;
    const o = { id: makeId('o'), t: rnd() < 0.7 ? 'tree' : 'bush', x, z };
    if (fits(o) && !(x >= 14 && x <= 19 && z >= 22)) main.objects[o.id] = o;
  }
  main.spawn = { x: 16.5, z: 21.5 };
  world.rooms.main = main;
}

// ---------- verticalidade: zonas de missão, morros, cavernas ----------
const ZONES = {
  crabs: { name: 'Ilha dos Caranguejos', seed: 11 },
  reef: { name: 'Recife dos Polvos', seed: 23 },
  herbs: { name: 'Bosque das Ervas', seed: 37 },
};
// espalha detalhes (decals) sobre um tipo de chão
function scatter(room, rnd, perCell, pick) {
  room.decals = room.decals || [];
  for (let z = 0; z < room.h; z++) for (let x = 0; x < room.w; x++) {
    const g = room.ground[z * room.w + x], t = pick(g);
    if (!t || rnd() > perCell) continue;
    room.decals.push({ t, x: x + 0.2 + rnd() * 0.6, z: z + 0.2 + rnd() * 0.6, r: +(rnd() * 6.28).toFixed(2), s: +(0.8 + rnd() * 0.5).toFixed(2) });
  }
}
const decalFor = rnd => g => g === 'grass' ? (rnd() < 0.5 ? 'd_tuft' : rnd() < 0.6 ? 'd_flowers' : 'd_leaves') : g === 'sand' ? (rnd() < 0.5 ? 'd_shells' : rnd() < 0.5 ? 'd_pebbles' : 'd_seaweed') : g === 'rock' ? (rnd() < 0.6 ? 'd_crack' : 'd_pebbles') : null;

// liga duas zonas com trilhas (portais deitados) em cada ponta
function linkZones(world, a, b, ax, az, bx, bz) {
  const ts = tilesetMap(world.tileset);
  const pa = { id: makeId('o'), t: 'trail', x: ax, z: az, link: { room: b.id, x: bx + 0.7, z: bz - 1.2 } };
  const pb = { id: makeId('o'), t: 'trail', x: bx, z: bz, link: { room: a.id, x: ax + 0.7, z: az + 1.6 } };
  // chão firme em volta das trilhas (nunca água)
  for (const [r, x0, z0] of [[a, ax, az], [b, bx, bz]]) for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 3; dx++) {
    const x = x0 + dx, z = z0 + dz; if (x < 0 || z < 0 || x >= r.w || z >= r.h) continue;
    const i = z * r.w + x; if (r.ground[i] === 'water' || r.ground[i] === 'deepwater') r.ground[i] = 'sand';
  }
  for (const [r, o] of [[a, pa], [b, pb]]) { for (const k of Object.keys(r.objects)) { const q = r.objects[k], e = ts.get(q.t); if (e && Math.abs(q.x - o.x) < 2 && Math.abs(q.z - o.z) < 2) delete r.objects[k]; } r.objects[o.id] = o; }
}
// zona com morros: planaltos de 1 e 2 níveis com rampas e uma ponte (plataforma) entre eles
function hillZone(world, id, name, W, H, seed, layout = 'hills') {
  const r = createRoom({ id, name, w: W, h: H, floor: 'sand', outdoor: true });
  const rnd = mulberry32(seed), ts = tilesetMap(world.tileset);
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    const d = Math.min(x, z, W - 1 - x, H - 1 - z) + Math.sin(x * 0.5 + z * 0.3 + seed) * 1.1;
    r.ground[z * W + x] = d < 2.5 ? 'deepwater' : d < 4 ? 'water' : d < 7 ? 'sand' : 'grass';
  }
  if (layout === 'hills') {
    plateau(r, 6, 7, 8, 7, 1, 1);           // morro esquerdo (sobe pelo sul)
    plateau(r, 8, 8, 4, 3, 2, 4);           // topo do morro esquerdo (sobe pelo leste)
    plateau(r, W - 14, 9, 8, 7, 1, 1);      // morro direito
    const zb = 10; bridge(r, Array.from({ length: W - 28 }, (_, i) => [14 + i, zb]), 1); // ponte entre os morros
  } else if (layout === 'arena') {
    // arena do chefe: anel de saliências em volta, centro plano
    plateau(r, 5, 5, W - 10, 3, 1, 0); plateau(r, 5, 5, 3, H - 12, 1, 0); plateau(r, W - 8, 5, 3, H - 12, 1, 0);
    plateau(r, 9, 8, 2, 1, 1, 3); plateau(r, W - 11, 8, 2, 1, 1, 3); // rampas descem para a arena
    ensureTerrain(r); r.lv[8 * W + 9] = 0; r.ramp[8 * W + 9] = 1; r.lv[8 * W + (W - 10)] = 0; r.ramp[8 * W + (W - 10)] = 1;
  } else if (layout === 'beach') {
    plateau(r, W - 13, 6, 7, 5, 1, 4);      // duna alta com rampa
    bridge(r, [[W - 16, 8], [W - 15, 8], [W - 14, 8]], 1);
  }
  // vegetação fora das áreas altas e longe da chegada
  for (let i = 0; i < 50; i++) {
    const x = 4 + Math.floor(rnd() * (W - 8)), z = 4 + Math.floor(rnd() * (H - 8));
    if (Math.abs(x - W / 2) < 4 && z > H - 12) continue;
    if (r.lv && r.lv[z * W + x]) continue;
    if (r.plat && r.plat[z * W + x]) continue;
    const o = { id: makeId('o'), t: rnd() < 0.5 ? 'tree' : rnd() < 0.5 ? 'rock' : 'bush', x, z };
    if (canPlace(r, o, ts)) r.objects[o.id] = o;
  }
  scatter(r, rnd, 0.22, decalFor(rnd));
  r.spawn = { x: W / 2, z: H - 6.5 };
  world.rooms[id] = r;
  return r;
}
// recria as ilhas de missão em 2 ou 3 zonas ligadas por trilhas; o chefe fica na última
function missionZones(world) {
  const foe = (room, n) => { const s = sanitizeNpc({ id: makeId('n'), behavior: 'wander', hostile: true, attackable: true, ...n }); room.npcs[s.id] = s; };
  const old = { crabs: world.rooms.isl_crabs, reef: world.rooms.isl_reef, herbs: world.rooms.isl_herbs };
  const moveFoes = (from, to, filter) => { if (!from) return; for (const n of Object.values(from.npcs)) if (filter(n)) to.npcs[n.id] = { ...n }; };
  // caranguejos: praia → morros → arena do chefe
  {
    const a = hillZone(world, 'isl_crabs', 'Ilha dos Caranguejos — praia', 34, 32, 11, 'beach');
    const b = hillZone(world, 'isl_crabs_b', 'Ilha dos Caranguejos — morros', 40, 30, 12, 'hills');
    const c = hillZone(world, 'isl_crabs_c', 'Ilha dos Caranguejos — toca do rei', 32, 28, 13, 'arena');
    foe(a, { name: 'Caranguejo', sprite: 'slime', x: 10.5, z: 12.5, radius: 3, speed: 1.5, ai: 'melee', hp: 3, damage: 1, respawn: 0 });
    foe(a, { name: 'Siri-corredor', sprite: 'slime', x: 20.5, z: 18.5, radius: 3, speed: 1.8, ai: 'charger', hp: 3, damage: 1, windup: 0.6, respawn: 0 });
    foe(b, { name: 'Caranguejo', sprite: 'slime', x: 9.5, z: 9.5, radius: 2, speed: 1.5, ai: 'melee', hp: 3, damage: 1, respawn: 0 });
    foe(b, { name: 'Caranguejo', sprite: 'slime', x: 29.5, z: 11.5, radius: 2, speed: 1.5, ai: 'melee', hp: 3, damage: 1, respawn: 0 });
    foe(b, { name: 'Siri-corredor', sprite: 'slime', x: 20.5, z: 20.5, radius: 3, speed: 1.8, ai: 'charger', hp: 3, damage: 1, windup: 0.6, respawn: 0 });
    const boss = old.crabs && Object.values(old.crabs.npcs).find(n => n.mission === 'crabs');
    foe(c, { name: 'Caranguejo-rei', sprite: 'slime_blue', ...(boss || {}), id: makeId('n'), x: 16, z: 11.5, behavior: 'idle', radius: 3, speed: 1.4, ai: 'boss', boss: true, mission: 'crabs', hp: boss?.hp || 25, damage: boss?.damage || 2, aggro: 8, reach: 1.8, windup: 0.7, projSpeed: 6, projDamage: 1, fireRate: 2.4, respawn: 0 });
    linkZones(world, a, b, 16, 6, 19, 25); linkZones(world, b, c, 19, 5, 15, 23);
  }
  // recife: praia → morros (chefe no topo do morro)
  {
    const a = hillZone(world, 'isl_reef', 'Recife dos Polvos — praia', 36, 32, 23, 'beach');
    const b = hillZone(world, 'isl_reef_b', 'Recife dos Polvos — penhascos', 40, 30, 24, 'hills');
    foe(a, { name: 'Polvo', sprite: 'octopus', x: 10.5, z: 12.5, radius: 2, speed: 1.2, ai: 'ranged', hp: 4, damage: 1, aggro: 8, projSpeed: 6, projDamage: 1, fireRate: 2, respawn: 0 });
    foe(a, { name: 'Ouriço', sprite: 'urchin', x: 22.5, z: 18.5, behavior: 'idle', radius: 0, speed: 0, ai: 'ranged', hp: 2, damage: 1, aggro: 6, projSpeed: 5, fireRate: 2.6, respawn: 0 });
    foe(b, { name: 'Gaivota', sprite: 'bat', x: 20.5, z: 16.5, radius: 5, speed: 2.4, ai: 'melee', hp: 2, damage: 1, windup: 0.3, respawn: 0 });
    foe(b, { name: 'Polvo', sprite: 'octopus', x: 9.5, z: 9.5, radius: 1, speed: 1.2, ai: 'ranged', hp: 4, damage: 1, aggro: 8, projSpeed: 6, projDamage: 1, fireRate: 2, respawn: 0 });
    foe(b, { name: 'Ouriço', sprite: 'urchin', x: 29.5, z: 12.5, behavior: 'idle', radius: 0, speed: 0, ai: 'ranged', hp: 2, damage: 1, aggro: 6, projSpeed: 5, fireRate: 2.6, respawn: 0 });
    const boss = old.reef && Object.values(old.reef.npcs).find(n => n.mission === 'reef');
    foe(b, { name: 'Polvo Ancião', sprite: 'octopus', ...(boss || {}), id: makeId('n'), x: 29.5, z: 12, behavior: 'idle', radius: 2, speed: 1.2, ai: 'boss', boss: true, mission: 'reef', hp: boss?.hp || 32, damage: boss?.damage || 2, hue: boss?.hue ?? -60, aggro: 9, reach: 2, windup: 0.8, projSpeed: 6, projDamage: 1, fireRate: 2, respawn: 0 });
    linkZones(world, a, b, 17, 6, 19, 25);
  }
  // bosque das ervas: duas zonas com ervas espalhadas, inclusive em cima dos morros e das pontes
  {
    const a = hillZone(world, 'isl_herbs', 'Bosque das Ervas — clareira', 34, 32, 37, 'beach');
    const b = hillZone(world, 'isl_herbs_b', 'Bosque das Ervas — colinas', 40, 30, 38, 'hills');
    const ts = tilesetMap(world.tileset), rnd = mulberry32(5);
    for (const r of [a, b]) for (let i = 0, n = 0; i < 300 && n < 8; i++) {
      const x = 5 + Math.floor(rnd() * (r.w - 10)), z = 5 + Math.floor(rnd() * (r.h - 10));
      const o = { id: makeId('o'), t: 'herbplant', x, z };
      if (ts.has('herbplant') && canPlace(r, o, ts)) { r.objects[o.id] = o; n++; }
    }
    foe(a, { name: 'Gaivota', sprite: 'bat', x: 10.5, z: 10.5, radius: 5, speed: 2.2, ai: 'melee', hp: 2, damage: 1, windup: 0.35, respawn: 0 });
    foe(b, { name: 'Caranguejo', sprite: 'slime', x: 24.5, z: 18.5, radius: 3, speed: 1.4, ai: 'melee', hp: 3, damage: 1, respawn: 0 });
    linkZones(world, a, b, 16, 6, 19, 25);
  }
}
// cavernas com saliências e o hub com um morrinho de mirante
export function addVerticality(world) {
  missionZones(world);
  for (const r of Object.values(world.rooms)) {
    if (r.kind !== 'cave' || r.lv) continue;
    if (r.w >= 14 && r.h >= 10) {
      plateau(r, 1, 1, 4, 3, 1, 3);                     // saliência no canto com rampa
      plateau(r, r.w - 5, 1, 4, 3, 1, 3);
      if (r.w >= 16) bridge(r, Array.from({ length: r.w - 10 }, (_, i) => [5 + i, 2]), 1); // ponte de pedra entre as saliências
      scatter(r, mulberry32(r.w * 7 + r.h), 0.18, g => g === 'rock' ? (Math.random() < 0.6 ? 'd_crack' : 'd_puddle') : null);
    }
  }
  const main = world.rooms.main;
  if (main && !main.lv) {
    plateau(main, 4, 25, 5, 4, 1, 4);   // morrinho no canto sudoeste (rampa do lado leste)
    plateau(main, 5, 26, 2, 2, 2, 4);   // mirante no topo (rampa do lado leste)
    if (!main.decals) scatter(main, mulberry32(42), 0.12, decalFor(mulberry32(43)));
    // tira objetos que ficaram dentro do morro
    const ts = tilesetMap(world.tileset);
    for (const [k, o] of Object.entries(main.objects)) if (!o.link && o.x >= 3 && o.x <= 9 && o.z >= 24 && o.z <= 29 && ts.get(o.t)?.cat !== 'portal') delete main.objects[k];
  }
}

// sala onde a missão começa (ilha ou entrada da caverna)
export function missionStart(world, m) {
  if (m.room === 'cave') return Object.values(world.rooms).find(r => r.kind === 'cave' && r.name === 'Caverna') || Object.values(world.rooms).find(r => Object.values(r.npcs).some(n => n.mission === 'cave'));
  return world.rooms[m.room];
}

// ---------- Mundo padrão: ilha de praia ----------
export function createDefaultWorld(seed = 1234, W = 56, H = 56) {
  const rnd = mulberry32(seed);
  const world = { version: WORLD_VERSION, tilesetVersion: TILESET_VERSION, name: 'Praia', tileset: clone(DEFAULT_TILESET), sheets: {}, rooms: {} };
  const main = createRoom({ id: 'main', name: 'Praia', w: W, h: H, floor: 'sand', outdoor: true });
  world.rooms.main = main;
  const set = (x, z, t) => { if (x >= 0 && z >= 0 && x < W && z < H) main.ground[z * W + x] = t; };
  const get = (x, z) => main.ground[z * W + x];

  // mar ao redor, faixa de água rasa, areia larga e grama no miolo
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    const d = Math.min(x, z, W - 1 - x, H - 1 - z) + Math.sin(x * 0.35 + z * 0.15) * 1.2;
    set(x, z, d < 3 ? 'deepwater' : d < 4.6 ? 'water' : d < 11 ? 'sand' : 'grass');
  }
  // deque até a água no sul
  for (let z = 30; z < H - 2; z++) { set(27, z, 'path'); set(28, z, 'path'); }
  for (let z = 24; z <= 29; z++) for (let x = 22; x <= 33; x++) set(x, z, 'path');

  const ts = tilesetMap(world.tileset);
  const place = (t, x, z, extra = {}) => {
    const o = { id: makeId('o'), t, x, z, ...extra };
    if (canPlace(main, o, ts)) { main.objects[o.id] = o; return o; }
    return null;
  };
  const house = place('house_red', 18, 22);
  const shop = place('shop', 30, 21);
  for (const [src, opts] of [[house, { name: 'Cabana', w: 9, h: 7, floor: 'wood', wall: 'wallpaper' }], [shop, { name: 'Quiosque', w: 10, h: 7, floor: 'wood', wall: 'mint' }]]) {
    if (!src) continue;
    delete main.objects[src.id];
    for (const op of portalRoomOps(world, 'main', src, opts)) applyOp(world, op);
  }
  const home = Object.values(world.rooms).find(r => r.name === 'Cabana');
  if (home) {
    const hp = (t, x, z) => { const o = { id: makeId('o'), t, x, z }; if (canPlace(home, o, ts)) home.objects[o.id] = o; };
    hp('bed', 1, 1); hp('plant', 8, 0); hp('table', 4, 3); hp('chair', 6, 3);
  }

  // caverna: entrada -> salão -> câmara da escada -> nível 2
  const rockRoom = { floor: 'rock', wall: 'cavewall', kind: 'cave' };
  const caveDoor = place('cave', 38, 14);
  if (caveDoor) {
    delete main.objects[caveDoor.id];
    const [c1, p1] = portalRoomOps(world, 'main', caveDoor, { name: 'Caverna', w: 14, h: 10, ...rockRoom });
    applyOp(world, c1); applyOp(world, p1);
    const cave = world.rooms[c1.room.id];
    const passage = { id: makeId('o'), t: 'passage', x: 11, z: 1 };
    const [c2, p2] = portalRoomOps(world, cave.id, passage, { name: 'Câmara da escada', w: 8, h: 7, ...rockRoom });
    applyOp(world, c2); applyOp(world, p2);
    const chamber = world.rooms[c2.room.id];
    const stairs = { id: makeId('o'), t: 'stairs', x: 3, z: 2 };
    const [c3, p3] = portalRoomOps(world, chamber.id, stairs, { name: 'Caverna — nível 2', w: 16, h: 12, ...rockRoom });
    applyOp(world, c3); applyOp(world, p3);
    const deep = world.rooms[c3.room.id];
    for (const [x, z] of [[3, 3], [11, 5], [6, 7]]) { const r = { id: makeId('o'), t: 'rock', x, z }; if (canPlace(deep, r, ts)) deep.objects[r.id] = r; }
    const boss = sanitizeNpc({ id: makeId('n'), name: 'Polvo Gigante', sprite: 'kraken', x: 8, z: 4.5, behavior: 'idle', radius: 3, speed: 1.3, hostile: true, attackable: true, ai: 'boss', boss: true, hp: 45, damage: 2, aggro: 9, reach: 2.4, windup: 0.8, projSpeed: 6, projDamage: 1, fireRate: 2.2, drop: 'sword_iron', dropChance: 1, respawn: 180 });
    deep.npcs[boss.id] = boss;
    for (const [x, z] of [[2, 1], [9, 6]]) { const r = { id: makeId('o'), t: 'rock', x, z }; if (canPlace(cave, r, ts)) cave.objects[r.id] = r; }
  }
  place('sign', 25, 30); place('lamp', 20, 36); place('chair', 22, 37); place('lamp', 34, 38); place('chair', 36, 39);
  for (let x = 12; x <= 16; x++) place('fence', x, 33);

  // vegetação (pouca): coqueiros na areia, arbustos e pedras na grama
  const occ = buildOccupancy(main, ts);
  for (let i = 0; i < 160; i++) {
    const x = 4 + Math.floor(rnd() * (W - 8)), z = 4 + Math.floor(rnd() * (H - 8));
    const gt = get(x, z);
    if (gt !== 'sand' && gt !== 'grass') continue;
    if (x >= 16 && x <= 36 && z >= 18 && z <= 42) continue; // área central livre
    if (occ.has(x + ',' + z)) continue;
    const r = rnd();
    const t = gt === 'sand' ? (r < 0.22 ? 'tree' : r < 0.32 ? 'fruittree' : r < 0.38 ? 'rock' : null)
      : (r < 0.12 ? 'tree' : r < 0.2 ? 'fruittree' : r < 0.32 ? 'bush' : r < 0.38 ? 'rock' : null);
    if (!t) continue;
    const o = place(t, x, z);
    if (o) for (const [cx, cz] of objCells(o, ts.get(t))) occ.set(cx + ',' + cz, o.id);
  }
  main.spawn = { x: 27.5, z: 31.5 };

  const npc = (room, n) => { const s = sanitizeNpc({ id: makeId('n'), ...n }); room.npcs[s.id] = s; };
  npc(main, { name: 'Nina', x: 24.5, z: 27.5, behavior: 'idle', look: { skin: '#c99872', hair: 'tied', hairColor: '#2a1e18', shirt: 'tank', shirtColor: '#d0614a', pantsColor: '#24323a', hat: 'cap', hatColor: '#d0614a' },
    dialog: ['Oi. Sou a salva-vidas daqui.', 'Arraste na parte de baixo da tela para andar. Um toque rápido lá embaixo ataca.', 'Toque em qualquer parte de cima para interagir com o que está perto ou travar a mira.', 'A Marta vende poções, o Bruno forja armas e a Capitã Iara leva você para as missões.', 'Troque de arma no arsenal da sua cabana.'] });
  npc(main, { name: 'Téo', x: 30.5, z: 33.5, behavior: 'wander', radius: 4, look: { skin: '#8a5a3c', hair: 'long', hairColor: '#d6b26a', shirt: 'open', shirtColor: '#3f8fa0', pantsColor: '#d0614a', hat: 'none' },
    dialog: ['O mar tá bom hoje.', 'Os coqueiros com cocos às vezes deixam cair um. Vai lá olhar.'] });
  npc(main, { name: 'Boneco de treino', sprite: 'dummy', x: 32.5, z: 27.5, behavior: 'idle', speed: 0, dummy: true, attackable: true, hostile: false, hp: 30, damage: 0, drop: '', respawn: 3, dialog: [] });
  npc(main, { name: 'Boneco móvel', sprite: 'dummy', x: 34.5, z: 33.5, behavior: 'wander', radius: 3, speed: 0.9, dummy: true, attackable: true, hostile: false, hp: 30, damage: 0, drop: '', respawn: 4, dialog: [] });
  npc(main, { name: 'Tartaruga', sprite: 'bunny', x: 40.5, z: 44.5, behavior: 'wander', radius: 4, speed: 0.6, dialog: ['...'] });
  const foe = n => npc(main, { behavior: 'wander', hostile: true, attackable: true, ...n });
  foe({ name: 'Caranguejo', sprite: 'slime', x: 8.5, z: 14.5, radius: 3, speed: 1.5, ai: 'melee', hp: 3, damage: 1, drop: 'shell', dropChance: 0.7, respawn: 25 });
  foe({ name: 'Caranguejo', sprite: 'slime', x: 9.5, z: 44.5, radius: 3, speed: 1.5, ai: 'melee', hp: 3, damage: 1, drop: 'arrow', dropChance: 0.6, respawn: 25 });
  foe({ name: 'Siri-corredor', sprite: 'slime', x: 46.5, z: 12.5, radius: 3, speed: 1.8, ai: 'charger', hp: 3, damage: 1, windup: 0.6, drop: 'shell', dropChance: 0.6, respawn: 30 });
  foe({ name: 'Siri-corredor', sprite: 'slime', x: 47.5, z: 42.5, radius: 3, speed: 1.8, ai: 'charger', hp: 3, damage: 1, windup: 0.6, drop: 'arrow', dropChance: 0.6, respawn: 30 });
  foe({ name: 'Polvo', sprite: 'octopus', x: 44.5, z: 26.5, radius: 2, speed: 1.2, ai: 'ranged', hp: 4, damage: 1, aggro: 8, projSpeed: 6, projDamage: 1, fireRate: 2, drop: 'arrow', dropChance: 0.8, respawn: 35 });
  foe({ name: 'Polvo', sprite: 'octopus', x: 10.5, z: 28.5, radius: 2, speed: 1.2, ai: 'ranged', hp: 4, damage: 1, aggro: 8, projSpeed: 6, projDamage: 1, fireRate: 2, drop: 'fruit', dropChance: 0.6, respawn: 35 });
  foe({ name: 'Ouriço', sprite: 'urchin', x: 20.5, z: 46.5, behavior: 'idle', radius: 0, speed: 0, ai: 'ranged', hp: 2, damage: 1, aggro: 6, projSpeed: 5, fireRate: 2.6, drop: 'shell', dropChance: 0.5, respawn: 30 });
  foe({ name: 'Gaivota', sprite: 'bat', x: 12.5, z: 8.5, radius: 5, speed: 2.4, ai: 'melee', hp: 2, damage: 1, windup: 0.3, drop: 'shell', dropChance: 0.5, respawn: 30 });
  ensureHub(world);
  compactHub(world);
  addVerticality(world);
  const shopRoom = Object.values(world.rooms).find(r => r.name === 'Quiosque');
  if (shopRoom) npc(shopRoom, { name: 'Dona Rosa', x: 5.5, z: 2.5, behavior: 'idle', look: { skin: '#e0b48e', hair: 'tied', hairColor: '#8a8a88', shirt: 'tee', shirtColor: '#f2ede2', pantsColor: '#3f8fa0', hat: 'straw' },
    dialog: ['Bem-vinda ao quiosque.', 'Água de coco geladinha... quando o gerador funcionar.', 'Volte mais tarde.'] });
  return world;
}
