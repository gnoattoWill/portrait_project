// Terreno com níveis (verticalidade): cada célula tem um nível (0 = chão), pode ser rampa
// (sobe um nível na direção indicada) e pode ter uma plataforma (laje fina no nível P,
// por onde se anda em cima e se passa por baixo). Usado pelo cliente e pelo servidor.

// direções da rampa: 1 = sobe para o norte (−z), 2 = leste (+x), 3 = sul (+z), 4 = oeste (−x)
export const RAMP_DIRS = { 1: [0, -1], 2: [1, 0], 3: [0, 1], 4: [-1, 0] };
export const MAX_LV = 6;

export function hasTerrain(r) { return !!(r && (r.lv || r.plat || r.ramp)); }
export function ensureTerrain(r) {
  const n = r.w * r.h;
  if (!Array.isArray(r.lv) || r.lv.length !== n) r.lv = new Array(n).fill(0);
  if (!Array.isArray(r.ramp) || r.ramp.length !== n) r.ramp = new Array(n).fill(0);
  if (!Array.isArray(r.plat) || r.plat.length !== n) r.plat = new Array(n).fill(0);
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
  if (Array.isArray(src.decals)) room.decals = sanitizeDecals(src.decals, room);
}
export function sanitizeDecals(list, room) {
  return list.filter(d => d && typeof d.t === 'string').slice(0, 4000).map(d => ({
    t: d.t.slice(0, 48), x: Math.max(0, Math.min(room.w, +d.x || 0)), z: Math.max(0, Math.min(room.h, +d.z || 0)),
    r: +(+d.r || 0).toFixed(2), s: Math.max(0.3, Math.min(3, +d.s || 1)) }));
}
export function resizeTerrain(r, oldW, oldH, w, h) {
  for (const k of ['lv', 'ramp', 'plat']) {
    if (!Array.isArray(r[k])) continue;
    const g = new Array(w * h).fill(0);
    for (let z = 0; z < Math.min(h, oldH); z++) for (let x = 0; x < Math.min(w, oldW); x++) g[z * w + x] = r[k][z * oldW + x];
    r[k] = g;
  }
  if (r.decals) r.decals = r.decals.filter(d => d.x < w && d.z < h);
}

// operação 'terrain': cells [[x,z]] com set {lv, dlv, ramp, plat}
export function applyTerrainOp(room, op) {
  if (!room || !Array.isArray(op.cells)) return false;
  ensureTerrain(room);
  const s = op.set || {};
  let changed = false;
  for (const [x, z] of op.cells) {
    if (x < 0 || z < 0 || x >= room.w || z >= room.h) continue;
    const i = z * room.w + x;
    const before = room.lv[i] + ',' + room.ramp[i] + ',' + room.plat[i];
    if (s.dlv) room.lv[i] = Math.max(0, Math.min(MAX_LV, room.lv[i] + (s.dlv | 0)));
    if (s.lv != null) room.lv[i] = Math.max(0, Math.min(MAX_LV, s.lv | 0));
    if (s.ramp != null) room.ramp[i] = Math.max(0, Math.min(4, s.ramp | 0));
    if (s.plat != null) room.plat[i] = Math.max(0, Math.min(MAX_LV + 1, s.plat | 0));
    if (before !== room.lv[i] + ',' + room.ramp[i] + ',' + room.plat[i]) changed = true;
  }
  return changed;
}
// operação 'decals': add [{t,x,z,r,s}] e/ou remove {x,z,radius}
export function applyDecalOp(room, op) {
  if (!room) return false;
  room.decals = room.decals || [];
  const before = room.decals.length;
  if (op.remove && op.remove.radius < 0) room.decals = [];
  else if (op.remove) { const { x, z, radius } = op.remove; room.decals = room.decals.filter(d => Math.hypot(d.x - x, d.z - z) > (+radius || 0.8)); }
  if (Array.isArray(op.add)) room.decals.push(...sanitizeDecals(op.add, room));
  if (room.decals.length > 4000) room.decals.splice(0, room.decals.length - 4000);
  return room.decals.length !== before || !!(op.add && op.add.length);
}

// ---------- geradores (morros, cavernas) ----------
// planalto retangular no nível L com uma rampa no lado indicado (cx,cz = canto, w,h tamanho)
export function plateau(r, x0, z0, w, h, L, rampSide = 3, rampAt0 = null) {
  ensureTerrain(r);
  for (let z = z0; z < z0 + h; z++) for (let x = x0; x < x0 + w; x++) if (x >= 0 && z >= 0 && x < r.w && z < r.h) { const i = z * r.w + x; r.lv[i] = Math.max(r.lv[i], L); r.ramp[i] = 0; }
  // rampa para subir até o planalto (uma célula fora, no nível L-1)
  if (rampSide) {
    const [dx, dz] = RAMP_DIRS[rampSide];
    const along = rampAt0 ?? (dx ? Math.floor(z0 + h / 2) : Math.floor(x0 + w / 2));
    let rx, rz;
    if (dz === 1) { rx = along; rz = z0 - 1; } else if (dz === -1) { rx = along; rz = z0 + h; } else if (dx === 1) { rx = x0 - 1; rz = along; } else { rx = x0 + w; rz = along; }
    if (rx >= 0 && rz >= 0 && rx < r.w && rz < r.h) { const i = rz * r.w + rx; r.lv[i] = L - 1; r.ramp[i] = rampSide; }
  }
}
// ponte/plataforma no nível P sobre as células dadas
export function bridge(r, cells, P) { ensureTerrain(r); for (const [x, z] of cells) if (x >= 0 && z >= 0 && x < r.w && z < r.h) r.plat[z * r.w + x] = P; }
