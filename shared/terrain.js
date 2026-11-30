// Estruturas sobre o mundo plano (verticalidade): cada célula pode ter uma parede de N níveis
// (bloco simples), ser uma rampa (sobe um nível na direção indicada) e ter uma plataforma
// (laje fina no nível P, por onde se anda em cima e se passa por baixo). Com paredes e uma
// plataforma em cima se montam casas, cavernas e montanhas. Usado pelo cliente e pelo servidor.
// wm/pm: material da parede e da plataforma (0 = padrão do tipo de sala).

// direções da rampa: 1 = sobe para o norte (−z), 2 = leste (+x), 3 = sul (+z), 4 = oeste (−x)
export const RAMP_DIRS = { 1: [0, -1], 2: [1, 0], 3: [0, 1], 4: [-1, 0] };
export const MAX_LV = 16;
export const WALL_MATS = { 1: 'Pedra', 2: 'Madeira', 3: 'Rocha', 4: 'Arenito', 5: 'Casa', 6: 'Telhado', 7: 'Casa com janela', 8: 'Madeira com janela', 9: 'Pedra com janela', 10: 'Casa com janelão', 11: 'Madeira com janelão', 12: 'Pedra com janelão' };
// conjuntos de sprites do tileset para cada material: folha da parede, topo de áreas largas, laje e rampa
// (ids de entradas 'struct' ou de chão do tileset)
export const STRUCT_SETS = {
  1: { wall: 'sw_stone', top: 'sp_stone', plat: 'sp_stone', ramp: 'sr_stone' },
  2: { wall: 'sw_wood', top: 'wood', plat: 'sp_wood', ramp: 'sr_wood' },
  3: { wall: 'sw_rock', top: 'grass', topCave: 'rock', plat: 'sp_stone', ramp: 'grass', rampCave: 'rock' },
  4: { wall: 'sw_sand', top: 'sand', plat: 'sp_wood', ramp: 'sand' },
  5: { wall: 'sw_plaster', top: 'sp_stone', plat: 'sp_stone', ramp: 'sr_stone' },
  6: { wall: 'sw_plaster', top: 'sp_roof', plat: 'sp_roof', ramp: 'sp_roof' },
  // janelas só no primeiro nível; acima, a parede lisa
  7: { wall: 'sw_plaster_win', wallUp: 'sw_plaster', top: 'sp_stone', plat: 'sp_stone', ramp: 'sr_stone' },
  8: { wall: 'sw_wood_win', wallUp: 'sw_wood', top: 'wood', plat: 'sp_wood', ramp: 'sr_wood' },
  9: { wall: 'sw_stone_win', wallUp: 'sw_stone', top: 'sp_stone', plat: 'sp_stone', ramp: 'sr_stone' },
  // janelão: ocupa os dois primeiros níveis (wall = metade de baixo, wall2 = metade de cima); acima, a parede lisa
  10: { wall: 'sw_plaster_big0', wall2: 'sw_plaster_big1', wallUp: 'sw_plaster', top: 'sp_stone', plat: 'sp_stone', ramp: 'sr_stone' },
  11: { wall: 'sw_wood_big0', wall2: 'sw_wood_big1', wallUp: 'sw_wood', top: 'wood', plat: 'sp_wood', ramp: 'sr_wood' },
  12: { wall: 'sw_stone_big0', wall2: 'sw_stone_big1', wallUp: 'sw_stone', top: 'sp_stone', plat: 'sp_stone', ramp: 'sr_stone' },
};
export const defWallMat = r => r.kind === 'cave' ? 3 : r.kind === 'indoor' ? 2 : 1;
export const defPlatMat = r => r.kind === 'cave' ? 1 : 2;
export const N_MATS = 12;

export function hasTerrain(r) { return !!(r && (r.lv || r.plat || r.ramp)); }
export function ensureTerrain(r) {
  const n = r.w * r.h;
  if (!Array.isArray(r.lv) || r.lv.length !== n) r.lv = new Array(n).fill(0);
  if (!Array.isArray(r.ramp) || r.ramp.length !== n) r.ramp = new Array(n).fill(0);
  if (!Array.isArray(r.plat) || r.plat.length !== n) r.plat = new Array(n).fill(0);
  if (!Array.isArray(r.wm) || r.wm.length !== n) r.wm = new Array(n).fill(0);
  if (!Array.isArray(r.pm) || r.pm.length !== n) r.pm = new Array(n).fill(0);
  return r;
}
export const lvAt = (r, x, z) => (r.lv && x >= 0 && z >= 0 && x < r.w && z < r.h) ? r.lv[z * r.w + x] | 0 : 0;
export const rampAt = (r, x, z) => (r.ramp && x >= 0 && z >= 0 && x < r.w && z < r.h) ? r.ramp[z * r.w + x] | 0 : 0;
export const platAt = (r, x, z) => (r.plat && x >= 0 && z >= 0 && x < r.w && z < r.h) ? r.plat[z * r.w + x] | 0 : 0;

// altura do chão (em níveis, contínua nas rampas) num ponto
export function groundLevel(r, x, z) {
  const cx = Math.floor(x), cz = Math.floor(z), L = lvAt(r, cx, cz), d = rampAt(r, cx, cz);
  if (!d) return L;
  const fx = x - cx, fz = z - cz;
  const t = d === 1 ? 1 - fz : d === 2 ? fx : d === 3 ? fz : 1 - fx;
  return L + Math.max(0, Math.min(1, t));
}
// altura (em níveis) dos 4 cantos de uma célula: [x0z0, x1z0, x1z1, x0z1]
export function cornerLevels(r, x, z) {
  const L = lvAt(r, x, z), d = rampAt(r, x, z);
  if (!d) return [L, L, L, L];
  if (d === 1) return [L + 1, L + 1, L, L];
  if (d === 2) return [L, L + 1, L + 1, L];
  if (d === 3) return [L, L, L + 1, L + 1];
  return [L + 1, L, L, L + 1];
}

export function sanitizeTerrain(room, src) {
  const n = room.w * room.h, num = (v, a, b) => Math.max(a, Math.min(b, v | 0));
  if (Array.isArray(src.lv) && src.lv.length === n && src.lv.some(v => v)) room.lv = src.lv.map(v => num(v, 0, MAX_LV));
  if (Array.isArray(src.ramp) && src.ramp.length === n && src.ramp.some(v => v)) room.ramp = src.ramp.map(v => num(v, 0, 4));
  if (Array.isArray(src.plat) && src.plat.length === n && src.plat.some(v => v)) room.plat = src.plat.map(v => num(v, 0, MAX_LV + 1));
  for (const k of ['wm', 'pm']) if (Array.isArray(src[k]) && src[k].length === n && src[k].some(v => v)) room[k] = src[k].map(v => num(v, 0, N_MATS));
}
export function resizeTerrain(r, oldW, oldH, w, h) {
  for (const k of ['lv', 'ramp', 'plat', 'wm', 'pm']) {
    if (!Array.isArray(r[k])) continue;
    const g = new Array(w * h).fill(0);
    for (let z = 0; z < Math.min(h, oldH); z++) for (let x = 0; x < Math.min(w, oldW); x++) g[z * w + x] = r[k][z * oldW + x];
    r[k] = g;
  }
}

// operação 'terrain': cells [[x,z]] com set {lv, dlv, ramp, plat, wm, pm}
export function applyTerrainOp(room, op) {
  if (!room || !Array.isArray(op.cells)) return false;
  ensureTerrain(room);
  const s = op.set || {};
  let changed = false;
  for (const [x, z] of op.cells) {
    if (x < 0 || z < 0 || x >= room.w || z >= room.h) continue;
    const i = z * room.w + x;
    const before = room.lv[i] + ',' + room.ramp[i] + ',' + room.plat[i] + ',' + room.wm[i] + ',' + room.pm[i];
    if (s.dlv) room.lv[i] = Math.max(0, Math.min(MAX_LV, room.lv[i] + (s.dlv | 0)));
    if (s.lv != null) room.lv[i] = Math.max(0, Math.min(MAX_LV, s.lv | 0));
    if (s.ramp != null) room.ramp[i] = Math.max(0, Math.min(4, s.ramp | 0));
    if (s.plat != null) room.plat[i] = Math.max(0, Math.min(MAX_LV + 1, s.plat | 0));
    if (s.wm != null) room.wm[i] = Math.max(0, Math.min(N_MATS, s.wm | 0));
    if (s.pm != null) room.pm[i] = Math.max(0, Math.min(N_MATS, s.pm | 0));
    if (before !== room.lv[i] + ',' + room.ramp[i] + ',' + room.plat[i] + ',' + room.wm[i] + ',' + room.pm[i]) changed = true;
  }
  return changed;
}
// ---------- geradores (morros, cavernas) ----------
// planalto retangular no nível L com uma rampa no lado indicado (cx,cz = canto, w,h tamanho)
export function plateau(r, x0, z0, w, h, L, rampSide = 3, rampAt0 = null, mat = 0) {
  ensureTerrain(r);
  for (let z = z0; z < z0 + h; z++) for (let x = x0; x < x0 + w; x++) if (x >= 0 && z >= 0 && x < r.w && z < r.h) { const i = z * r.w + x; r.lv[i] = Math.max(r.lv[i], L); r.ramp[i] = 0; if (mat) r.wm[i] = mat; }
  // rampa para subir até o planalto (uma célula fora, no nível L-1)
  if (rampSide) {
    const [dx, dz] = RAMP_DIRS[rampSide];
    const along = rampAt0 ?? (dx ? Math.floor(z0 + h / 2) : Math.floor(x0 + w / 2));
    let rx, rz;
    if (dz === 1) { rx = along; rz = z0 - 1; } else if (dz === -1) { rx = along; rz = z0 + h; } else if (dx === 1) { rx = x0 - 1; rz = along; } else { rx = x0 + w; rz = along; }
    if (rx >= 0 && rz >= 0 && rx < r.w && rz < r.h) { const i = rz * r.w + rx; r.lv[i] = L - 1; r.ramp[i] = rampSide; if (mat) r.wm[i] = mat; }
  }
}
// ponte/plataforma no nível P sobre as células dadas
export function bridge(r, cells, P, mat = 0) { ensureTerrain(r); for (const [x, z] of cells) if (x >= 0 && z >= 0 && x < r.w && z < r.h) { r.plat[z * r.w + x] = P; if (mat) r.pm[z * r.w + x] = mat; } }
// casa: paredes de altura L em volta do retângulo, uma porta e uma plataforma (teto) por cima
export function house(r, x0, z0, w, h, L = 2, door = [x0 + w - 1, z0 + Math.floor(h / 2)], wallMat = 5, roofMat = 6) {
  ensureTerrain(r);
  for (let z = z0 - 1; z <= z0 + h; z++) for (let x = x0 - 1; x <= x0 + w; x++) if (x >= 0 && z >= 0 && x < r.w && z < r.h) { const i = z * r.w + x; r.lv[i] = 0; r.ramp[i] = 0; r.plat[i] = 0; r.wm[i] = 0; r.pm[i] = 0; }
  for (let z = z0; z < z0 + h; z++) for (let x = x0; x < x0 + w; x++) {
    if (x < 0 || z < 0 || x >= r.w || z >= r.h) continue;
    const i = z * r.w + x, edge = x === x0 || z === z0 || x === x0 + w - 1 || z === z0 + h - 1;
    if (edge && !(x === door[0] && z === door[1])) { r.lv[i] = L; r.wm[i] = wallMat; }
    else { r.plat[i] = L; r.pm[i] = roofMat; }
  }
}
