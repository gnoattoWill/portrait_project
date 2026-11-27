// Linhas de "tinta" grossas e angulares no chão (estilo desenhado à mão, que
// "fervem" levemente — redesenhadas com um tremor novo algumas vezes por segundo).
// Usado para linhas de interação, mira travada, arco de ataque e marcas de colisão.
import * as THREE from 'three';
import { curved } from './curve.js';

export const INK = '#141018';

export class InkLayer {
  constructor(scene) {
    this.geo = new THREE.BufferGeometry();
    this.mat = curved(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, side: THREE.DoubleSide }));
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
    scene.add(this.mesh);
    this.pos = []; this.col = []; this.idx = [];
    this.seed = 1; this.boil = 0;
    this.c = new THREE.Color();
  }

  begin(time) {
    this.pos.length = 0; this.col.length = 0; this.idx.length = 0;
    this.boil = Math.floor(time * 8); // 8 "quadros de tinta" por segundo
  }

  rnd(k) { // pseudo-aleatório estável dentro do mesmo quadro de tinta
    const x = Math.sin((k + this.boil * 7.31) * 12.9898) * 43758.5453;
    return x - Math.floor(x);
  }

  quad(a, b, w0, w1, color, alpha, y) {
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    const nx = -dz / l, nz = dx / l;
    const k = this.pos.length / 3;
    this.pos.push(a[0] + nx * w0, y, a[1] + nz * w0, a[0] - nx * w0, y, a[1] - nz * w0, b[0] - nx * w1, y, b[1] - nz * w1, b[0] + nx * w1, y, b[1] + nz * w1);
    this.c.set(color);
    for (let i = 0; i < 4; i++) this.col.push(this.c.r, this.c.g, this.c.b, alpha);
    this.idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }

  // polilinha angular: pontos tremidos, segmentos com leve afinamento nas pontas
  line(pts, { width = 0.07, color = INK, alpha = 1, closed = false, jitter = 0.03, outline = true, dash = 0, y = 0.035, seed = 0 } = {}) {
    if (pts.length < 2) return;
    let P = pts.map((p, i) => [p[0] + (this.rnd(seed + i * 3.1) - 0.5) * jitter * 2, p[1] + (this.rnd(seed + i * 5.7 + 1) - 0.5) * jitter * 2]);
    if (closed) P.push(P[0]);
    // subdivide trechos longos: a curvatura do mundo dobra os vértices, e um
    // segmento comprido "afundaria" no chão no meio
    const Q = [P[0]];
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], b = P[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.5));
      for (let k = 1; k <= n; k++) Q.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
    }
    P = Q;
    if (!jitter && !dash) return this.strip(P, width, color, alpha, y + 0.002, closed);
    const segs = [];
    for (let i = 0; i < P.length - 1; i++) {
      if (dash) {
        const a = P[i], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const n = Math.max(1, Math.round(l / dash));
        for (let j = 0; j < n; j += 2) {
          const t0 = j / n, t1 = Math.min(1, (j + 1) / n);
          segs.push([[a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0], [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1]]);
        }
      } else segs.push([P[i], P[i + 1]]);
    }
    segs.forEach(([a, b], i) => {
      const w = jitter ? width * (0.8 + this.rnd(seed + i * 9.3) * 0.4) : width;
      // estende um pouco cada segmento para cantos "vazados" e angulosos
      // traço "desenhado" (com tremor): pontas estendidas e afinadas. Traço limpo (sem tremor):
      // largura constante e sem sobreposição — senão as emendas translúcidas viram pontilhado
      const clean = !jitter;
      const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, e = clean ? 0 : w * 0.6;
      const a2 = [a[0] - dx / l * e, a[1] - dz / l * e], b2 = [b[0] + dx / l * e, b[1] + dz / l * e];
      if (outline && color !== INK) this.quad(a2, b2, w * 1.9, clean ? w * 1.9 : w * 1.6, INK, alpha, y);
      this.quad(a2, b2, w, clean ? w : w * 0.75, color, alpha, y + 0.002);
    });
  }

  // faixa contínua com emendas em meia-esquadria: linha limpa, sem falhas nem pontos escuros
  strip(P, w, color, alpha, y, closed) {
    if (closed && P.length > 2) P = P.slice(0, -1); // o último repete o primeiro
    const n = P.length, k0 = this.pos.length / 3;
    this.c.set(color);
    for (let i = 0; i < n; i++) {
      const prev = P[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], next = P[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
      let tx = next[0] - prev[0], tz = next[1] - prev[1]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      // normal da meia-esquadria, limitada para cantos muito agudos
      let nx = -tz, nz = tx, m = w;
      if (i > 0 || closed) { const ax = P[i][0] - prev[0], az = P[i][1] - prev[1], al = Math.hypot(ax, az) || 1; const dot = (-az / al) * nx + (ax / al) * nz; m = w / Math.max(0.35, dot); }
      this.pos.push(P[i][0] + nx * m, y, P[i][1] + nz * m, P[i][0] - nx * m, y, P[i][1] - nz * m);
      for (let j = 0; j < 2; j++) this.col.push(this.c.r, this.c.g, this.c.b, alpha);
    }
    const segs = closed ? n : n - 1;
    for (let i = 0; i < segs; i++) { const a = k0 + i * 2, b = k0 + ((i + 1) % n) * 2; this.idx.push(a, a + 1, b + 1, a, b + 1, b); }
  }

  poly(cx, cz, r, sides, opts = {}) {
    const rot = opts.rot ?? 0.3, pts = [];
    for (let i = 0; i < sides; i++) { const a = rot + i / sides * Math.PI * 2; pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); }
    this.line(pts, { ...opts, closed: true });
  }

  cross(cx, cz, s, opts = {}) {
    this.line([[cx - s, cz - s], [cx + s, cz + s]], opts);
    this.line([[cx + s, cz - s], [cx - s, cz + s]], { ...opts, seed: (opts.seed || 0) + 11 });
  }

  // setor (arco de ataque)
  sector(cx, cz, rot, arc, r, opts = {}) {
    const pts = [[cx, cz]];
    const n = 6;
    for (let i = 0; i <= n; i++) { const a = rot - arc / 2 + arc * i / n; pts.push([cx + Math.sin(a) * r, cz + Math.cos(a) * r]); }
    this.line(pts, { ...opts, closed: true });
  }

  // reaproveita os buffers da GPU (só cresce quando precisa): evita alocar a cada quadro
  end() {
    const nv = this.pos.length / 3, ni = this.idx.length;
    if (!this.cap || nv > this.cap.v || ni > this.cap.i) {
      const v = Math.max(256, nv * 2), i = Math.max(384, ni * 2);
      this.cap = { v, i };
      this.pa = new THREE.BufferAttribute(new Float32Array(v * 3), 3); this.pa.setUsage(THREE.DynamicDrawUsage);
      this.ca = new THREE.BufferAttribute(new Float32Array(v * 4), 4); this.ca.setUsage(THREE.DynamicDrawUsage);
      this.ia = new THREE.BufferAttribute(new Uint32Array(i), 1); this.ia.setUsage(THREE.DynamicDrawUsage);
      this.geo.setAttribute('position', this.pa); this.geo.setAttribute('color', this.ca); this.geo.setIndex(this.ia);
    }
    this.pa.array.set(this.pos); this.ca.array.set(this.col); this.ia.array.set(this.idx);
    this.pa.needsUpdate = this.ca.needsUpdate = this.ia.needsUpdate = true;
    this.geo.setDrawRange(0, ni);
    this.mesh.visible = ni > 0;
  }
}
