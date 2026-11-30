// Malhas do terreno com verticalidade: topo dos níveis, paredes dos penhascos, rampas,
// plataformas (pontes/lajes), bordas automáticas entre tipos de chão e detalhes espalhados.
import * as THREE from 'three';
import { curved } from './curve.js';
import { drawEntry, canvasTexture } from './textures.js';
import { lvAt, rampAt, platAt, cornerLevels, groundLevel } from '/shared/terrain.js';
import { settings } from './settings.js';

export const PLAT_T = 0.18; // espessura das plataformas
// quem "invade" quem nas bordas: o de prioridade maior desenha a borda por cima do vizinho
const PRIO = { deepwater: 0, water: 1, sand: 2, rock: 3, wood: 3, path: 4, grass: 5 };

const LH = () => +settings.levelHeight || 1;

// ---------- alturas (usadas pela física, objetos e câmera) ----------
export function groundHeight(r, x, z) { return groundLevel(r, x, z) * LH(); }
export function platHeight(r, cx, cz) { const P = platAt(r, cx, cz); return P ? P * LH() : 0; }
// superfície onde algo na altura y fica em pé: a plataforma se estiver em cima dela, senão o chão
export function surfaceAt(r, x, z, y) {
  const g = groundHeight(r, x, z);
  const P = platHeight(r, Math.floor(x), Math.floor(z));
  if (P > g + 0.01 && y != null && y >= P - (+settings.stepHeight || 0.35) - 0.02) return P;
  return g;
}

// ---------- máscaras das bordas (cinza no canal verde, lido como alphaMap) ----------
let maskTex = null, maskKey = '';
const MASK_CELL = 64;
function edgeMasks() {
  const key = settings.edgeSize;
  if (maskTex && maskKey === key) return maskTex;
  const W = MASK_CELL * 4, H = MASK_CELL * 2;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d'), img = ctx.createImageData(W, H);
  const E = Math.max(0.1, Math.min(0.6, (+settings.edgeSize || 34) / 100));
  const wav = a => 1 + 0.22 * Math.sin(a * Math.PI * 4) + 0.12 * Math.sin(a * Math.PI * 6 + 1.3);
  const sm = (a, b, t) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
  for (let m = 0; m < 8; m++) {
    const ox = (m % 4) * MASK_CELL, oy = Math.floor(m / 4) * MASK_CELL;
    for (let py = 0; py < MASK_CELL; py++) for (let px = 0; px < MASK_CELL; px++) {
      const u = (px + 0.5) / MASK_CELL, v = (py + 0.5) / MASK_CELL; // u: oeste→leste, v: norte→sul
      let t, along;
      if (m === 0) { t = v; along = u; }            // N
      else if (m === 1) { t = 1 - u; along = v; }   // L
      else if (m === 2) { t = 1 - v; along = u; }   // S
      else if (m === 3) { t = u; along = v; }       // O
      else { // cantos: NE, SE, SO, NO
        const cx = m === 4 || m === 5 ? 1 : 0, cy = m === 5 || m === 6 ? 1 : 0;
        t = Math.hypot(u - cx, v - cy); along = Math.atan2(v - cy, u - cx) / (Math.PI / 2);
      }
      const w = E * wav(along);
      const a = 1 - sm(w * 0.45, w, t);
      const i = ((oy + py) * W + ox + px) * 4;
      const g = Math.round(a * 255);
      img.data[i] = g; img.data[i + 1] = g; img.data[i + 2] = g; img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  if (maskTex) maskTex.dispose();
  maskTex = canvasTexture(c); maskTex.channel = 1; maskKey = key;
  return maskTex;
}
function maskUV(m) {
  const pad = 1 / (MASK_CELL * 4);
  const u0 = (m % 4) / 4 + pad, u1 = (m % 4 + 1) / 4 - pad;
  const v1 = 1 - Math.floor(m / 4) / 2 - pad * 2, v0 = 1 - (Math.floor(m / 4) + 1) / 2 + pad * 2;
  return { u0, v0, u1, v1 };
}

// ---------- atlas dos detalhes ----------
let decalAtlas = null, decalKey = '';
async function buildDecalAtlas(view) {
  const list = view.world.tileset.filter(e => e.cat === 'decal');
  const key = list.map(e => e.id + ':' + e.svg.length).join(',') + settings.spriteRes;
  if (decalAtlas && decalKey === key) return decalAtlas;
  const cell = 96, cols = 4, rows = Math.max(1, Math.ceil(list.length / cols));
  const c = document.createElement('canvas'); c.width = cell * cols; c.height = cell * rows;
  const ctx = c.getContext('2d'), uv = new Map();
  await Promise.all(list.map(async (e, k) => {
    const img = await drawEntry(e, view.world.sheets, cell, cell);
    const x = (k % cols) * cell, y = Math.floor(k / cols) * cell;
    ctx.drawImage(img, x, y);
    uv.set(e.id, { u0: (x + 1) / c.width, u1: (x + cell - 1) / c.width, v0: 1 - (y + cell - 1) / c.height, v1: 1 - (y + 1) / c.height, e });
  }));
  if (decalAtlas) decalAtlas.mat.map.dispose();
  const tex = canvasTexture(c);
  const mat = curved(new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.35, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), { cut: true });
  decalAtlas = { uv, mat }; decalKey = key;
  return decalAtlas;
}

class Geo {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.uv1 = null; this.idx = []; }
  quad(p, n, u, u1) {
    const b = this.pos.length / 3;
    for (const v of p) this.pos.push(v[0], v[1], v[2]);
    for (let i = 0; i < 4; i++) this.nor.push(n[0], n[1], n[2]);
    this.uv.push(u.u0, u.v0, u.u1, u.v0, u.u1, u.v1, u.u0, u.v1);
    if (u1) { this.uv1 = this.uv1 || []; this.uv1.push(u1.u0, u1.v0, u1.u1, u1.v0, u1.u1, u1.v1, u1.u0, u1.v1); }
    this.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  // quad com uv livre por vértice
  quadUV(p, n, uvs) {
    const b = this.pos.length / 3;
    for (const v of p) this.pos.push(v[0], v[1], v[2]);
    for (let i = 0; i < 4; i++) this.nor.push(n[0], n[1], n[2]);
    this.uv.push(...uvs);
    this.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  mesh(mat) {
    if (!this.idx.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    if (this.uv1) g.setAttribute('uv1', new THREE.Float32BufferAttribute(this.uv1, 2));
    g.setIndex(this.idx);
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false;
    return m;
  }
}

// Monta todas as malhas do chão. Devolve um grupo.
export function buildTerrainGroup(view) {
  const r = view.room, uv = view.atlas.uv, ts = view.ts, H = LH();
  const fallback = uv.values().next().value;
  const base = new Geo(), high = new Geo(), plats = new Geo(), edges = new Geo();
  const group = new THREE.Group();
  const bottom = r.outdoor ? -1.5 : -0.6;
  const tileAt = (x, z) => (x < 0 || z < 0 || x >= r.w || z >= r.h) ? null : r.ground[z * r.w + x];
  const sideUV = (t, y0, y1) => ({ u0: t.side.u0, u1: t.side.u1, v0: t.side.v1 - (t.side.v1 - t.side.v0) * Math.min(1, (y1 - y0) / H), v1: t.side.v1 });
  // altura dos 2 cantos de uma borda da célula: lado 0=N(z), 1=L(x+1), 2=S(z+1), 3=O(x)
  const edgeH = (x, z, side) => {
    if (x < 0 || z < 0 || x >= r.w || z >= r.h) return null;
    const c = cornerLevels(r, x, z).map(v => v * H); // [x0z0, x1z0, x1z1, x0z1]
    return side === 0 ? [c[0], c[1]] : side === 1 ? [c[1], c[2]] : side === 2 ? [c[3], c[2]] : [c[0], c[3]];
  };
  for (let z = 0; z < r.h; z++) for (let x = 0; x < r.w; x++) {
    const id = r.ground[z * r.w + x];
    const t = uv.get(id) || fallback;
    const c = cornerLevels(r, x, z).map(v => v * H);
    const isHigh = c.some(v => v > 0.001);
    const top = isHigh ? high : base;
    // topo: (x,z+1) (x+1,z+1) (x+1,z) (x,z)
    const d = rampAt(r, x, z);
    const n = d === 1 ? [0, 1, -0.7] : d === 2 ? [0.7, 1, 0] : d === 3 ? [0, 1, 0.7] : d === 4 ? [-0.7, 1, 0] : [0, 1, 0];
    top.quad([[x, c[3], z + 1], [x + 1, c[2], z + 1], [x + 1, c[1], z], [x, c[0], z]], n, t.top);
    // paredes dos penhascos onde o vizinho é mais baixo
    for (let s = 0; s < 4; s++) {
      const [dx, dz] = [[0, -1], [1, 0], [0, 1], [-1, 0]][s];
      const mine = edgeH(x, z, s);
      const nb = edgeH(x + dx, z + dz, (s + 2) % 4);
      const lo = nb || (mine[0] > 0.001 || mine[1] > 0.001 ? [bottom, bottom] : null);
      if (!lo) continue;
      if (mine[0] <= lo[0] + 0.001 && mine[1] <= lo[1] + 0.001) continue;
      const l0 = Math.min(lo[0], mine[0]), l1 = Math.min(lo[1], mine[1]);
      const yMin = Math.min(l0, l1), yMax = Math.max(mine[0], mine[1]);
      const cl = (v, a, b) => Math.max(a, Math.min(b, v));
      const su = sideUV(t, 0, H);
      // corta em faixas de 1 nível para a textura lateral não esticar
      for (let y0 = yMin; y0 < yMax - 0.001; y0 += H) {
        const y1 = Math.min(yMax, y0 + H);
        const b0 = cl(y0, l0, mine[0]), b1 = cl(y0, l1, mine[1]), t0 = cl(y1, l0, mine[0]), t1 = cl(y1, l1, mine[1]);
        if (t0 - b0 < 0.001 && t1 - b1 < 0.001) continue;
        // pontas da borda: e0 (canto 0) e e1 (canto 1); visto de fora: e1 à esquerda nos lados N/O invertidos
        const e = s === 0 ? [[x, z], [x + 1, z]] : s === 1 ? [[x + 1, z], [x + 1, z + 1]] : s === 2 ? [[x, z + 1], [x + 1, z + 1]] : [[x, z], [x, z + 1]];
        const N = s === 0 ? [0, 0, -1] : s === 1 ? [1, 0, 0] : s === 2 ? [0, 0, 1] : [-1, 0, 0];
        const flip = s === 0 || s === 3; // mantém a face virada para fora
        const vv = yy => su.v1 - (su.v1 - su.v0) * Math.min(1, (y0 + H - yy) / H);
        const A = [e[0][0], b0, e[0][1]], B = [e[1][0], b1, e[1][1]], C = [e[1][0], t1, e[1][1]], D = [e[0][0], t0, e[0][1]];
        if (!flip) high.quadUV([A, B, C, D], N, [su.u0, vv(b0), su.u1, vv(b1), su.u1, vv(t1), su.u0, vv(t0)]);
        else high.quadUV([B, A, D, C], N, [su.u0, vv(b1), su.u1, vv(b0), su.u1, vv(t0), su.u0, vv(t1)]);
      }
    }
    // plataformas
    const Pl = platAt(r, x, z);
    if (Pl) {
      const py = Pl * H, g = Math.max(...c);
      if (py > g + 0.01) {
        const pt = uv.get('wood') || uv.get('path') || t, y0 = py - PLAT_T;
        plats.quad([[x, py, z + 1], [x + 1, py, z + 1], [x + 1, py, z], [x, py, z]], [0, 1, 0], pt.top);
        plats.quad([[x, y0, z], [x + 1, y0, z], [x + 1, y0, z + 1], [x, y0, z + 1]], [0, -1, 0], pt.top);
        const su = { u0: pt.side.u0, u1: pt.side.u1, v0: pt.side.v1 - (pt.side.v1 - pt.side.v0) * 0.3, v1: pt.side.v1 };
        const hasP = (xx, zz) => platAt(r, xx, zz) === Pl;
        if (!hasP(x, z - 1)) plats.quad([[x + 1, y0, z], [x, y0, z], [x, py, z], [x + 1, py, z]], [0, 0, -1], su);
        if (!hasP(x, z + 1)) plats.quad([[x, y0, z + 1], [x + 1, y0, z + 1], [x + 1, py, z + 1], [x, py, z + 1]], [0, 0, 1], su);
        if (!hasP(x - 1, z)) plats.quad([[x, y0, z], [x, y0, z + 1], [x, py, z + 1], [x, py, z]], [-1, 0, 0], su);
        if (!hasP(x + 1, z)) plats.quad([[x + 1, y0, z + 1], [x + 1, y0, z], [x + 1, py, z], [x + 1, py, z + 1]], [1, 0, 0], su);
        // pilar de apoio em cantos de pontes sobre o chão
        const corner = (!hasP(x - 1, z) || !hasP(x + 1, z)) && (!hasP(x, z - 1) || !hasP(x, z + 1));
        if (corner && py - g > 0.6) {
          const px = x + 0.5 - 0.09, pz = z + 0.5 - 0.09, w = 0.18;
          for (const [P, N] of [
            [[[px, g, pz + w], [px + w, g, pz + w], [px + w, y0, pz + w], [px, y0, pz + w]], [0, 0, 1]],
            [[[px + w, g, pz], [px, g, pz], [px, y0, pz], [px + w, y0, pz]], [0, 0, -1]],
            [[[px, g, pz], [px, g, pz + w], [px, y0, pz + w], [px, y0, pz]], [-1, 0, 0]],
            [[[px + w, g, pz + w], [px + w, g, pz], [px + w, y0, pz], [px + w, y0, pz + w]], [1, 0, 0]],
          ]) plats.quad(P, N, su);
        }
      }
    }
    // bordas e cantos automáticos: o vizinho de prioridade maior "invade" esta célula
    if (settings.autoEdges !== false) {
      const pA = PRIO[id] ?? 2, L = lvAt(r, x, z), same = (xx, zz) => lvAt(r, xx, zz) === L && !rampAt(r, xx, zz) && !d;
      const sides = [[0, -1, 0], [1, 0, 1], [0, 1, 2], [-1, 0, 3]];
      const found = new Map(); // tile -> {sides:Set, }
      for (const [dx, dz, m] of sides) {
        const b = tileAt(x + dx, z + dz);
        if (!b || b === id || (PRIO[b] ?? 2) <= pA || !same(x + dx, z + dz)) continue;
        if (!found.has(b)) found.set(b, new Set());
        found.get(b).add(m);
      }
      const diag = [[1, -1, 4, 0, 1], [1, 1, 5, 2, 1], [-1, 1, 6, 2, 3], [-1, -1, 7, 0, 3]];
      for (const [dx, dz, m, s1, s2] of diag) {
        const b = tileAt(x + dx, z + dz);
        if (!b || b === id || (PRIO[b] ?? 2) <= pA || !same(x + dx, z + dz)) continue;
        const f = found.get(b);
        if (f && (f.has(s1) || f.has(s2))) continue;
        if (!found.has(b)) found.set(b, new Set());
        found.get(b).add(m);
      }
      for (const [b, ms] of found) {
        const bt = uv.get(b);
        if (!bt) continue;
        const y = c[0] + 0.004;
        for (const m of ms) edges.quad([[x, y, z + 1], [x + 1, y, z + 1], [x + 1, y, z], [x, y, z]], [0, 1, 0], bt.top, maskUV(m));
      }
    }
  }
  const add = m => { if (m) group.add(m); return m; };
  view.groundMesh0 = add(base.mesh(view.groundMat));
  add(high.mesh(view.groundFadeMat));
  add(plats.mesh(view.groundFadeMat));
  if (edges.idx.length) {
    const mat = view.edgeMat || (view.edgeMat = curved(new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), { cut: true }));
    mat.map = view.atlas.tex; mat.alphaMap = edgeMasks(); mat.needsUpdate = true;
    const m = add(edges.mesh(mat)); if (m) m.renderOrder = 1;
  }
  return group;
}

// detalhes espalhados (decals): um único mesh por sala
export async function buildDecals(view, group, version) {
  const r = view.room;
  if (!r.decals?.length || settings.showDecals === false) return;
  const atlas = await buildDecalAtlas(view);
  if (version !== view.version || view.room !== r) return;
  const g = new Geo(), H = LH();
  for (const dc of r.decals) {
    const a = atlas.uv.get(dc.t);
    if (!a) continue;
    const s = (a.e.w || 0.6) * (dc.s || 1) / 2, cs = Math.cos(dc.r || 0) * s, sn = Math.sin(dc.r || 0) * s;
    const cx = Math.floor(dc.x), cz = Math.floor(dc.z);
    const P = platAt(r, cx, cz);
    const y = (P && P * H > groundLevel(r, dc.x, dc.z) * H ? P * H : groundLevel(r, dc.x, dc.z) * H) + 0.012;
    const pt = (u, v) => [dc.x + u * cs - v * sn, y, dc.z + u * sn + v * cs];
    g.quad([pt(-1, 1), pt(1, 1), pt(1, -1), pt(-1, -1)], [0, 1, 0], a);
  }
  const m = g.mesh(atlas.mat);
  if (m) { m.renderOrder = 2; group.add(m); }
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
