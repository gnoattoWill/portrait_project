// Estruturas sobre o mundo plano: o chão é sempre plano (tiles) e por cima dele ficam
// polígonos simples — paredes (blocos de N níveis), rampas (cunhas) e plataformas (lajes
// com pilares). Paredes + plataforma por cima formam casas, cavernas e montanhas.
import * as THREE from 'three';
import { curved } from './curve.js';
import { lvAt, rampAt, platAt, cornerLevels, groundLevel } from '/shared/terrain.js';
import { settings } from './settings.js';

export const PLAT_T = 0.18; // espessura das plataformas
const LH = () => +settings.levelHeight || 1;

// cores dos materiais: [topo, lateral]
export const MAT_COLORS = {
  1: ['#c4bdb0', '#9a9284'], // pedra
  2: ['#b88452', '#87593a'], // madeira
  3: ['#8f7d68', '#6c5c4a'], // rocha (montanha/caverna)
  4: ['#e3cc96', '#bf9f68'], // arenito
  5: ['#ece4d4', '#d2c6b0'], // reboco (casa)
  6: ['#c0604e', '#93463a'], // telhado
};
const defWall = r => r.kind === 'cave' ? 3 : r.kind === 'indoor' ? 2 : 1;
const defPlat = r => r.kind === 'cave' ? 3 : 2;

// ---------- alturas (usadas pela física, objetos e câmera) ----------
export function groundHeight(r, x, z) { return groundLevel(r, x, z) * LH(); }
export function platHeight(r, cx, cz) { const P = platAt(r, cx, cz); return P ? P * LH() : 0; }
// superfície onde algo na altura y fica em pé: a plataforma se estiver em cima dela, senão o chão/parede
export function surfaceAt(r, x, z, y) {
  const g = groundHeight(r, x, z);
  const P = platHeight(r, Math.floor(x), Math.floor(z));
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

let structMat = null;
function structMaterial() {
  // polígonos simples de cor chapada; ficam transparentes quando escondem o jogador
  return structMat || (structMat = curved(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { front: true, cut: true }));
}
const colCache = new Map();
function col(hex, k = 1) {
  const key = hex + k;
  if (!colCache.has(key)) { const c = new THREE.Color(hex); c.multiplyScalar(k); colCache.set(key, c); }
  return colCache.get(key);
}

// Monta o chão plano e as estruturas. Devolve um grupo.
export function buildTerrainGroup(view) {
  const r = view.room, uv = view.atlas.uv, H = LH();
  const fallback = uv.values().next().value;
  const base = new Geo(), st = new Geo();
  const group = new THREE.Group();
  // chão: sempre plano
  for (let z = 0; z < r.h; z++) for (let x = 0; x < r.w; x++) {
    const t = uv.get(r.ground[z * r.w + x]) || fallback;
    base.quad([[x, 0, z + 1], [x + 1, 0, z + 1], [x + 1, 0, z], [x, 0, z]], [0, 1, 0], t.top);
  }
  if (r.lv || r.plat) {
    const wmat = (x, z) => MAT_COLORS[(r.wm && r.wm[z * r.w + x]) || defWall(r)] || MAT_COLORS[1];
    const pmat = (x, z) => MAT_COLORS[(r.pm && r.pm[z * r.w + x]) || defPlat(r)] || MAT_COLORS[2];
    // altura dos 2 cantos de uma borda: lado 0=N(z), 1=L(x+1), 2=S(z+1), 3=O(x)
    const edgeH = (x, z, side) => {
      if (x < 0 || z < 0 || x >= r.w || z >= r.h) return [0, 0];
      const c = cornerLevels(r, x, z).map(v => v * H);
      return side === 0 ? [c[0], c[1]] : side === 1 ? [c[1], c[2]] : side === 2 ? [c[3], c[2]] : [c[0], c[3]];
    };
    // lateral com sombreado: mais escura embaixo
    const sideCols = (hex, y) => col(hex, 0.78 + 0.22 * Math.min(1, y / (H * 2)));
    for (let z = 0; z < r.h; z++) for (let x = 0; x < r.w; x++) {
      const c = cornerLevels(r, x, z).map(v => v * H);
      if (c.some(v => v > 0.001)) {
        const [top, side] = wmat(x, z), d = rampAt(r, x, z);
        const n = d === 1 ? [0, 1, -0.7] : d === 2 ? [0.7, 1, 0] : d === 3 ? [0, 1, 0.7] : d === 4 ? [-0.7, 1, 0] : [0, 1, 0];
        const tc = col(top);
        st.cquad([[x, c[3], z + 1], [x + 1, c[2], z + 1], [x + 1, c[1], z], [x, c[0], z]], n, [tc]);
        // faces laterais onde o vizinho é mais baixo
        for (let s = 0; s < 4; s++) {
          const [dx, dz] = [[0, -1], [1, 0], [0, 1], [-1, 0]][s];
          const mine = edgeH(x, z, s), lo = edgeH(x + dx, z + dz, (s + 2) % 4);
          if (mine[0] <= lo[0] + 0.001 && mine[1] <= lo[1] + 0.001) continue;
          const b0 = Math.min(lo[0], mine[0]), b1 = Math.min(lo[1], mine[1]);
          const e = s === 0 ? [[x, z], [x + 1, z]] : s === 1 ? [[x + 1, z], [x + 1, z + 1]] : s === 2 ? [[x, z + 1], [x + 1, z + 1]] : [[x, z], [x, z + 1]];
          const N = s === 0 ? [0, 0, -1] : s === 1 ? [1, 0, 0] : s === 2 ? [0, 0, 1] : [-1, 0, 0];
          const A = [e[0][0], b0, e[0][1]], B = [e[1][0], b1, e[1][1]], C = [e[1][0], mine[1], e[1][1]], D = [e[0][0], mine[0], e[0][1]];
          st.cquad([A, B, C, D], N, [sideCols(side, b0), sideCols(side, b1), sideCols(side, mine[1]), sideCols(side, mine[0])]);
        }
      }
      // plataformas: laje com pilares nos cantos
      const Pl = platAt(r, x, z);
      if (Pl) {
        const py = Pl * H, g = Math.max(...c);
        if (py > g + 0.01) {
          const [top, side] = pmat(x, z), y0 = py - PLAT_T, tc = col(top), sc = col(side), bc = col(side, 0.8);
          st.cquad([[x, py, z + 1], [x + 1, py, z + 1], [x + 1, py, z], [x, py, z]], [0, 1, 0], [tc]);
          st.cquad([[x, y0, z], [x + 1, y0, z], [x + 1, y0, z + 1], [x, y0, z + 1]], [0, -1, 0], [bc]);
          const hasP = (xx, zz) => platAt(r, xx, zz) === Pl && lvAt(r, xx, zz) < Pl;
          if (!hasP(x, z - 1)) st.cquad([[x + 1, y0, z], [x, y0, z], [x, py, z], [x + 1, py, z]], [0, 0, -1], [sc]);
          if (!hasP(x, z + 1)) st.cquad([[x, y0, z + 1], [x + 1, y0, z + 1], [x + 1, py, z + 1], [x, py, z + 1]], [0, 0, 1], [sc]);
          if (!hasP(x - 1, z)) st.cquad([[x, y0, z], [x, y0, z + 1], [x, py, z + 1], [x, py, z]], [-1, 0, 0], [sc]);
          if (!hasP(x + 1, z)) st.cquad([[x + 1, y0, z + 1], [x + 1, y0, z], [x + 1, py, z], [x + 1, py, z + 1]], [1, 0, 0], [sc]);
          // pilar onde a laje não encosta em parede nenhuma (pontas das pontes)
          const wallNear = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => lvAt(r, x + dx, z + dz) * H >= y0 - 0.01);
          const corner = (!hasP(x - 1, z) || !hasP(x + 1, z)) && (!hasP(x, z - 1) || !hasP(x, z + 1));
          if (corner && !wallNear && py - g > 0.6) {
            const px = x + 0.41, pz = z + 0.41, w = 0.18;
            for (const [P, N] of [
              [[[px, g, pz + w], [px + w, g, pz + w], [px + w, y0, pz + w], [px, y0, pz + w]], [0, 0, 1]],
              [[[px + w, g, pz], [px, g, pz], [px, y0, pz], [px + w, y0, pz]], [0, 0, -1]],
              [[[px, g, pz], [px, g, pz + w], [px, y0, pz + w], [px, y0, pz]], [-1, 0, 0]],
              [[[px + w, g, pz + w], [px + w, g, pz], [px + w, y0, pz], [px + w, y0, pz + w]], [1, 0, 0]],
            ]) st.cquad(P, N, [bc]);
          }
        }
      }
    }
  }
  const add = m => { if (m) group.add(m); return m; };
  view.groundMesh0 = add(base.mesh(view.groundMat));
  add(st.mesh(structMaterial()));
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
