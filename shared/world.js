// Modelo do mundo compartilhado entre cliente e servidor.
// O mundo é uma coleção de cômodos (rooms). O cômodo "main" é a ilha externa;
// os demais são interiores (casas, lojas, cavernas...). Toda alteração é feita
// via operações (applyOp) para que possam ser replicadas na rede.

import { DEFAULT_TILESET, TILESET_VERSION, RETIRED_IDS, GROUND_REMAP, tilesetMap } from './tileset.js';

export const WORLD_VERSION = 1;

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
export const ROOM_KINDS = [['indoor', 'Interior'], ['cave', 'Caverna'], ['outdoor', 'Área externa'], ['test', 'Sala de testes']];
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
      if ('label' in patch) o.label = String(patch.label || '').slice(0, 60);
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
  if (o.label) r.label = String(o.label).slice(0, 60);
  if (o.stress) r.stress = true;
  if (o.link && o.link.room) r.link = { room: String(o.link.room), x: +o.link.x || 0, z: +o.link.z || 0 };
  if (Array.isArray(o.items)) r.items = sanitizeItems(o.items);
  return r;
}

const CATS = ['ground', 'object', 'portal', 'wall', 'creature'];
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
  out.rooms.main.outdoor = true;
  out.rooms.main.wall = null;
  return out;
}

// ---------- Sala de testes (branca e quadriculada) ----------
// Cria as operações para a sala: bonecos, um inimigo de cada tipo, o chefe e um baú de equipamentos.
export function testRoomOps(world, back = { room: 'main', x: 28, z: 31 }) {
  const room = createRoom({ id: 'testroom', name: 'Sala de testes', w: 22, h: 20, floor: 'testgrid', wall: 'testwall', kind: 'test' });
  const ex = Math.floor(room.w / 2);
  const exit = { id: makeId('o'), t: 'exitmat', x: ex, z: room.h - 1, link: back };
  room.objects[exit.id] = exit;
  room.spawn = { x: ex + 0.5, z: room.h - 2.5 };
  const ts = tilesetMap(world.tileset);
  const chest = { id: makeId('o'), t: 'chest', x: 2, z: room.h - 3, items: [{ id: 'sword_wood', n: 1 }, { id: 'sword_iron', n: 1 }, { id: 'bow', n: 1 }, { id: 'arrow', n: 99 }, { id: 'fruit', n: 20 }] };
  if (canPlace(room, chest, ts)) room.objects[chest.id] = chest;
  const add = n => { const s = sanitizeNpc({ id: makeId('n'), respawn: 5, ...n }); room.npcs[s.id] = s; };
  add({ name: 'Boneco de treino', sprite: 'dummy', x: 7.5, z: 12.5, behavior: 'idle', speed: 0, dummy: true, attackable: true, hp: 30, damage: 0, drop: '', respawn: 3, dialog: [] });
  add({ name: 'Boneco móvel', sprite: 'dummy', x: 14.5, z: 12.5, behavior: 'wander', radius: 2, speed: 0.9, dummy: true, attackable: true, hp: 30, damage: 0, drop: '', respawn: 3, dialog: [] });
  const foe = n => add({ behavior: 'idle', radius: 1.5, hostile: true, attackable: true, aggro: 4, drop: 'arrow', dropChance: 0.5, ...n });
  foe({ name: 'Corpo a corpo', sprite: 'slime', x: 3.5, z: 5.5, speed: 1.5, ai: 'melee', hp: 3, damage: 1 });
  foe({ name: 'Investida', sprite: 'slime', x: 7.5, z: 3.5, speed: 1.8, ai: 'charger', hp: 3, damage: 1, windup: 0.6 });
  foe({ name: 'Atirador', sprite: 'octopus', x: 13.5, z: 3.5, speed: 1.2, ai: 'ranged', hp: 4, damage: 1, aggro: 5, fireRate: 2 });
  foe({ name: 'Torre', sprite: 'urchin', x: 19.5, z: 7.5, speed: 0, ai: 'ranged', hp: 2, damage: 1, aggro: 5, fireRate: 2.6 });
  foe({ name: 'Chefe de teste', sprite: 'kraken', x: 17.5, z: 2.5, speed: 1.3, ai: 'boss', boss: true, hp: 45, damage: 2, aggro: 5, reach: 2.4, windup: 0.8, fireRate: 2.2, drop: 'sword_iron', dropChance: 1, respawn: 15 });
  return [{ type: 'roomCreate', room }];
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
    const c = { id: makeId('o'), t: 'chest', x: 6, z: 0, items: [{ id: 'bow', n: 1 }, { id: 'arrow', n: 15 }, { id: 'straw_hat', n: 1 }, { id: 'fruit', n: 2 }] };
    if (canPlace(home, c, ts)) home.objects[c.id] = c;
  }
  place('chest', 41, 30, { items: [{ id: 'arrow', n: 10 }, { id: 'shell', n: 2 }, { id: 'fruit', n: 1 }] });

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
    const ch = { id: makeId('o'), t: 'chest', x: 13, z: 1, items: [{ id: 'fruit', n: 3 }, { id: 'shell', n: 4 }] };
    if (canPlace(deep, ch, ts)) deep.objects[ch.id] = ch;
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
  for (const op of testRoomOps(world)) applyOp(world, op);

  const npc = (room, n) => { const s = sanitizeNpc({ id: makeId('n'), ...n }); room.npcs[s.id] = s; };
  npc(main, { name: 'Nina', x: 24.5, z: 27.5, behavior: 'idle', look: { skin: '#c99872', hair: 'tied', hairColor: '#2a1e18', shirt: 'tank', shirtColor: '#d0614a', pantsColor: '#24323a', hat: 'cap', hatColor: '#d0614a' },
    dialog: ['Oi. Sou a salva-vidas daqui.', 'Arraste na parte de baixo da tela para andar. Um toque rápido lá embaixo ataca.', 'Toque em qualquer parte de cima para interagir com o que está perto ou travar a mira.', 'Cuidado com os caranguejos nas pontas da praia. Eles beliscam.'] });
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
  const shopRoom = Object.values(world.rooms).find(r => r.name === 'Quiosque');
  if (shopRoom) npc(shopRoom, { name: 'Dona Rosa', x: 5.5, z: 2.5, behavior: 'idle', look: { skin: '#e0b48e', hair: 'tied', hairColor: '#8a8a88', shirt: 'tee', shirtColor: '#f2ede2', pantsColor: '#3f8fa0', hat: 'straw' },
    dialog: ['Bem-vinda ao quiosque.', 'Água de coco geladinha... quando o gerador funcionar.', 'Volte mais tarde.'] });
  return world;
}
