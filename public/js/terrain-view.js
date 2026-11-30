// Estruturas sobre o mundo plano: o chão é sempre plano (tiles) e por cima dele ficam
// polígonos simples — paredes (blocos de N níveis), rampas (cunhas) e plataformas (lajes
// com pilares). Paredes + plataforma por cima formam casas, cavernas e montanhas.
import * as THREE from 'three';
import { curved } from './curve.js';
import { lvAt, rampAt, platAt, cornerLevels, groundLevel, STRUCT_SETS, defWallMat, defPlatMat } from '/shared/terrain.js';
import { drawEntry, canvasTexture } from './textures.js';
const col = k => ({ r: k, g: k, b: k });
import { settings } from './settings.js';

export const PLAT_T = 0.18; // espessura das plataformas
const LH = () => +settings.levelHeight || 1;

// paredes finas (1 célula de largura) viram uma folha no meio da célula; áreas largas
// (montanhas, plataformas de pedra) viram folhas nas bordas + uma folha de topo.
export const THIN = 0.1; // meia espessura da colisão das folhas
const thinCache = new WeakMap();
const isWall = (r, x, z, L) => lvAt(r, x, z) >= L && !rampAt(r, x, z);
// máscara por célula: 0 = não é parede fina; senão 16 | bits das meias-folhas N=1 L=2 S=4 O=8
export function computeThin(r) {
  const n = r.w * r.h, t = new Uint8Array(n);
  if (r.lv) for (let z = 0; z < r.h; z++) for (let x = 0; x < r.w; x++) {
    const L = lvAt(r, x, z);
    if (!L || rampAt(r, x, z)) continue;
    const N = isWall(r, x, z - 1, L), E = isWall(r, x + 1, z, L), S = isWall(r, x, z + 1, L), W = isWall(r, x - 1, z, L);
    const thick = (N && E && isWall(r, x + 1, z - 1, L)) || (E && S && isWall(r, x + 1, z + 1, L)) || (S && W && isWall(r, x - 1, z + 1, L)) || (W && N && isWall(r, x - 1, z - 1, L));
    if (thick) continue;
    let m = (N ? 1 : 0) | (E ? 2 : 0) | (S ? 4 : 0) | (W ? 8 : 0);
    if (!m) m = 15; // poste isolado: folhas em cruz
    else if (m === 1 || m === 4) m = 5; else if (m === 2 || m === 8) m = 10; // ponta de muro: folha inteira
    t[z * r.w + x] = 16 | m;
  }
  thinCache.set(r, { lv: r.lv, t });
  return t;
}
export function thinMask(r) {
  const c = thinCache.get(r);
  return c && c.lv === r.lv ? c.t : computeThin(r);
}
// caixas de colisão das meias-folhas de uma célula fina
export function thinBoxes(cx, cz, m) {
  const T = THIN, c = 0.5, out = [];
  if (m & 1) out.push([cx + c - T, cz, cx + c + T, cz + c + T]);
  if (m & 4) out.push([cx + c - T, cz + c - T, cx + c + T, cz + 1]);
  if (m & 2) out.push([cx + c - T, cz + c - T, cx + 1, cz + c + T]);
  if (m & 8) out.push([cx, cz + c - T, cx + c + T, cz + c + T]);
  return out;
}
const inBoxes = (bx, x, z, e = 0.02) => bx.some(b => x >= b[0] - e && x <= b[2] + e && z >= b[1] - e && z <= b[3] + e);

// ---------- alturas (usadas pela física, objetos e câmera) ----------
export function groundHeight(r, x, z) {
  if (r.lv) {
    const cx = Math.floor(x), cz = Math.floor(z);
    if (cx >= 0 && cz >= 0 && cx < r.w && cz < r.h) {
      const m = thinMask(r)[cz * r.w + cx];
      if (m && !inBoxes(thinBoxes(cx, cz, m), x, z)) return 0; // ao lado da folha fina: chão
    }
  }
  return groundLevel(r, x, z) * LH();
}
export function platHeight(r, cx, cz) { const P = platAt(r, cx, cz); return P ? P * LH() : 0; }
// superfície onde algo na altura y fica em pé: a plataforma se estiver em cima dela, senão o chão/parede
// altura da laje num ponto, incluindo a meia célula em que o teto encosta numa parede fina
export function platHeightAt(r, x, z) {
  if (!r.plat) return 0;
  const cx = Math.floor(x), cz = Math.floor(z);
  if (cx < 0 || cz < 0 || cx >= r.w || cz >= r.h) return 0;
  let P = platAt(r, cx, cz);
  if (!P && r.lv) {
    const m = thinMask(r)[cz * r.w + cx];
    if (m) {
      const L = lvAt(r, cx, cz), fx = x - cx, fz = z - cz;
      const dx = fx > 0.5 ? 1 : -1, dz = fz > 0.5 ? 1 : -1;
      for (const [ax, az] of [[dx, 0], [0, dz], [dx, dz]]) { const q = platAt(r, cx + ax, cz + az); if (q && q <= L) P = Math.max(P, q); }
    }
  }
  return P ? P * LH() : 0;
}
export function surfaceAt(r, x, z, y) {
  const g = groundHeight(r, x, z);
  const P = platHeightAt(r, x, z);
  if (P > g + 0.01 && y != null && y >= P - (+settings.stepHeight || 0.35) - 0.02) return P;
  return g;
}

class Geo {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.idx = []; }
  quad(p, n, u) {
    const b = this.pos.length / 3;
    for (const v of p) this.pos.push(v[0], v[1], v[2]);
    for (let i = 0; i < 4; i++) this.nor.push(n[0], n[1], n[2]);
    this.uv.push(u.u0, u.v0, u.u1, u.v0, u.u1, u.v1, u.u0, u.v1);
    this.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  // quad colorido (cor por vértice)
  cquad(p, n, cols) {
    const b = this.pos.length / 3;
    for (const v of p) this.pos.push(v[0], v[1], v[2]);
    for (let i = 0; i < 4; i++) { this.nor.push(n[0], n[1], n[2]); this.uv.push(0, 0); const c = cols[i] || cols[0]; this.col.push(c.r, c.g, c.b); }
    this.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  // quad com textura e cor por vértice (sombra das folhas)
  quadC(p, n, u, c) {
    this.quad(p, n, u);
    for (let i = 0; i < 4; i++) this.col.push(c.r, c.g, c.b);
  }
  mesh(mat) {
    if (!this.idx.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    if (this.col.length) g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false;
    return m;
  }
}

// ---------- atlas dos sprites das estruturas (entradas 'struct' + chãos usados como topo) ----------
let structAtlas = null, structKey = '';
const TOP_GROUNDS = ['grass', 'sand', 'wood', 'rock'];
export async function buildStructAtlas(world) {
  const list = world.tileset.filter(e => e.cat === 'struct' || (e.cat === 'ground' && TOP_GROUNDS.includes(e.id)));
  const key = list.map(e => e.id + ':' + (e.svg || '').length + ':' + JSON.stringify(e.sheet || 0)).join(',') + settings.spriteRes;
  if (structAtlas && structKey === key) return structAtlas;
  const cell = Math.min(256, +settings.spriteRes || 128), cols = 4, rows = Math.max(1, Math.ceil(list.length / cols));
  const c = document.createElement('canvas'); c.width = cell * cols; c.height = cell * rows;
  const ctx = c.getContext('2d'), uv = new Map();
  await Promise.all(list.map(async (e, k) => {
    const img = await drawEntry(e, world.sheets, cell, cell);
    const x = (k % cols) * cell, y = Math.floor(k / cols) * cell;
    ctx.drawImage(img, x, y);
    uv.set(e.id, { u0: (x + 1) / c.width, u1: (x + cell - 1) / c.width, v0: 1 - (y + cell - 1) / c.height, v1: 1 - (y + 1) / c.height });
  }));
  if (structAtlas) { structAtlas.mat.map.dispose(); structAtlas.mat.dispose(); }
  const tex = canvasTexture(c);
  // folhas finas, sem luz (como os outros sprites); ficam transparentes quando escondem o jogador
  const mat = curved(new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.3 }), { front: true, cut: true, struct: true });
  // vidro das janelas: azul translúcido nos buracos das folhas de janela
  const glass = curved(new THREE.MeshBasicMaterial({ map: tex, color: settings.windowColor || '#8fc8e8', transparent: true, opacity: (settings.windowOpacity ?? 40) / 100, depthWrite: false, side: THREE.DoubleSide }), { front: true, cut: true, struct: true, glass: true });
  structAtlas = { uv, mat, glass }; structKey = key;
  return structAtlas;
}

// Monta o chão plano e as estruturas (folhas finas). Devolve um grupo.
export function buildTerrainGroup(view) {
  const r = view.room, uv = view.atlas.uv, H = LH();
  const fallback = uv.values().next().value;
  const base = new Geo(), st = new Geo(), gl = new Geo();
  const group = new THREE.Group();
  for (let z = 0; z < r.h; z++) for (let x = 0; x < r.w; x++) {
    const t = uv.get(r.ground[z * r.w + x]) || fallback;
    base.quad([[x, 0, z + 1], [x + 1, 0, z + 1], [x + 1, 0, z], [x, 0, z]], [0, 1, 0], t.top);
  }
  const A = view.structAtlas;
  if ((r.lv || r.plat) && A) {
    const cave = r.kind === 'cave';
    const set = (m, def) => STRUCT_SETS[m || def] || STRUCT_SETS[1];
    const wset = (x, z) => set(r.wm && r.wm[z * r.w + x], defWallMat(r));
    const pset = (x, z) => set(r.pm && r.pm[z * r.w + x], defPlatMat(r));
    const tex = id => A.uv.get(id) || A.uv.values().next().value;
    const thin = computeThin(r);
    const shade = k => col(k);
    const sideC = shade(0.86), topC = shade(1), rampC = shade(0.95), underC = shade(0.72);
    // folha em pé de (ax,az) a (bx,bz), do chão y0 até y1, em faixas de 1 nível; u0..u1 = parte da textura
    // folhas com janela (vidro azul por cima dos buracos)
    const winT = new Set(['sw_plaster_win', 'sw_wood_win', 'sw_stone_win', 'sw_plaster_big0', 'sw_plaster_big1', 'sw_wood_big0', 'sw_wood_big1', 'sw_stone_big0', 'sw_stone_big1'].map(id => A.uv.get(id)).filter(Boolean));
    const sheet = (ax, az, bx, bz, y0, y1, t0, uA = 0, uB = 1, tUp = t0, t1 = tUp) => {
      const N = [bz - az, 0, ax - bx];
      for (let y = y0; y < y1 - 0.001; y += H) {
        const lvl = Math.round(y / H), t = lvl === 0 ? t0 : lvl === 1 ? t1 : tUp; // janela no 1º nível; janelão no 1º e no 2º
        const ya = y, yb = Math.min(y1, y + H), f = (yb - ya) / H;
        const u = { u0: t.u0 + (t.u1 - t.u0) * uA, u1: t.u0 + (t.u1 - t.u0) * uB, v0: t.v1 - (t.v1 - t.v0) * f, v1: t.v1 };
        st.quadC([[ax, ya, az], [bx, ya, bz], [bx, yb, bz], [ax, yb, az]], N, u, sideC);
        if (winT.has(t) && settings.windowGlass !== false) gl.quad([[ax, ya, az], [bx, ya, bz], [bx, yb, bz], [ax, yb, az]], N, u);
      }
    };
    for (let z = 0; z < r.h; z++) for (let x = 0; x < r.w; x++) {
      const i = z * r.w + x, L = lvAt(r, x, z), d = rampAt(r, x, z);
      if (d) { // rampa: uma folha inclinada
        const c = cornerLevels(r, x, z).map(v => v * H), s = wset(x, z), t = tex((cave && s.rampCave) || s.ramp);
        // orienta a textura para os degraus ficarem atravessados à subida
        const q = [[x, c[3], z + 1], [x + 1, c[2], z + 1], [x + 1, c[1], z], [x, c[0], z]];
        const rot = d === 1 ? 0 : d === 2 ? 1 : d === 3 ? 2 : 3;
        const qq = q.slice(rot).concat(q.slice(0, rot));
        st.quadC(qq, [0, 1, 0], t, rampC);
      } else if (L) {
        const s = wset(x, z), tw = tex(s.wall), tu = tex(s.wallUp || s.wall), t2 = tex(s.wall2 || s.wallUp || s.wall), m = thin[i];
        if (m) { // parede fina: meias-folhas a partir do centro
          const cx = x + 0.5, cz = z + 0.5, top = L * H;
          if (m & 1) sheet(cx, z, cx, cz, 0, top, tw, 0, 0.5, tu, t2);
          if (m & 4) sheet(cx, cz, cx, z + 1, 0, top, tw, 0.5, 1, tu, t2);
          if (m & 8) sheet(x, cz, cx, cz, 0, top, tw, 0, 0.5, tu, t2);
          if (m & 2) sheet(cx, cz, x + 1, cz, 0, top, tw, 0.5, 1, tu, t2);
        } else { // área larga: folhas nas bordas viradas para baixo + topo
          const top = L * H;
          for (const [dx, dz, ax, az, bx, bz] of [[0, -1, x + 1, z, x, z], [1, 0, x + 1, z + 1, x + 1, z], [0, 1, x, z + 1, x + 1, z + 1], [-1, 0, x, z, x, z + 1]]) {
            const nl = lvAt(r, x + dx, z + dz), nthin = thin[(z + dz) * r.w + x + dx];
            if (nl >= L && !nthin && !rampAt(r, x + dx, z + dz)) continue;
            const from = nthin || rampAt(r, x + dx, z + dz) ? 0 : Math.min(nl, L) * H;
            sheet(ax, az, bx, bz, from, top, tw, 0, 1, tu, t2);
          }
          st.quadC([[x, top, z + 1], [x + 1, top, z + 1], [x + 1, top, z], [x, top, z]], [0, 1, 0], tex((cave && s.topCave) || s.top), topC);
        }
      }
      // laje: uma folha deitada no nível P (vista dos dois lados)
      const Pl = platAt(r, x, z);
      if (Pl) {
        const py = Pl * H;
        if (py > L * H + 0.01) {
          const s = pset(x, z);
          // encosta na folha das paredes finas vizinhas (que ficam no meio da célula)
          const ext = (dx, dz) => { const xx = x + dx, zz = z + dz; return xx >= 0 && zz >= 0 && xx < r.w && zz < r.h && thin[zz * r.w + xx] && lvAt(r, xx, zz) >= Pl ? 0.5 : 0; };
          const x0 = x - ext(-1, 0), x1 = x + 1 + ext(1, 0), z0 = z - ext(0, -1), z1 = z + 1 + ext(0, 1);
          st.quadC([[x0, py, z1], [x1, py, z1], [x1, py, z0], [x0, py, z0]], [0, 1, 0], tex(s.plat), topC);
          // poste fino nas pontas soltas das pontes
          const hasP = (xx, zz) => platAt(r, xx, zz) === Pl;
          const wallNear = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => lvAt(r, x + dx, z + dz) >= Pl);
          const corner = (!hasP(x - 1, z) || !hasP(x + 1, z)) && (!hasP(x, z - 1) || !hasP(x, z + 1));
          if (corner && !wallNear && py > 0.6) {
            const tw = tex(STRUCT_SETS[2].wall), c = 0.5, w = 0.09;
            sheet(x + c - w, z + c, x + c + w, z + c, 0, py, tw, 0.4, 0.6);
            sheet(x + c, z + c - w, x + c, z + c + w, 0, py, tw, 0.4, 0.6);
          }
        }
      }
    }
  }
  const add = m => { if (m) group.add(m); return m; };
  view.groundMesh0 = add(base.mesh(view.groundMat));
  if (A) add(st.mesh(A.mat));
  if (A?.glass) { A.glass.color.set(settings.windowColor || '#8fc8e8'); A.glass.opacity = (settings.windowOpacity ?? 40) / 100; const m = add(gl.mesh(A.glass)); if (m) m.renderOrder = 2; }
  return group;
}

// consulta de colisão com altura: devolve null (livre) ou {cliff, top} quando bloqueia
export function terrainBlock(r, cx, cz, y, px, pz) {
  if (y == null || !r.lv) return null;
  if (cx < 0 || cz < 0 || cx >= r.w || cz >= r.h) return null;
  const step = (+settings.stepHeight || 0.35);
  const P = platHeight(r, cx, cz);
  if (P && y >= P - step - 0.02) return null; // em cima da plataforma
  const gx = px == null ? cx + 0.5 : Math.max(cx + 0.001, Math.min(cx + 0.999, px));
  const gz = pz == null ? cz + 0.5 : Math.max(cz + 0.001, Math.min(cz + 0.999, pz));
  const top = rampAt(r, cx, cz) ? groundLevel(r, gx, gz) * LH() : lvAt(r, cx, cz) * LH();
  if (top > y + step) return { cliff: true, top: rampAt(r, cx, cz) ? (lvAt(r, cx, cz) + 1) * LH() : top };
  return null;
}
