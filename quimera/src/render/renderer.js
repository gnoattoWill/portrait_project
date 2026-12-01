// Motor de renderização "rolling log" em Canvas 2D puro.
// O mundo é plano na lógica (x, z) e é "enrolado" num cilindro deitado na hora de projetar:
// quanto mais longe (z menor), mais o chão desce e some no horizonte, como em Animal Crossing.
// O chão é uma textura pré-desenhada, desenhada em faixas horizontais finas (cada faixa = uma fatia de z
// com escala própria). Sprites são billboards (bitmaps de SVG) ordenados por profundidade.
import { CFG } from '../core/config.js';
import { clamp, lerp } from '../core/util.js';

export class Camera {
  constructor() {
    this.x = 0; this.z = 0; this.tx = 0; this.tz = 0;
    this.zoom = 1; this.userZoom = 1; this.extraZoom = 1;
    this.offX = 0; this.offY = 0; this.tOffX = 0; this.tOffY = 0;
    this.shake = 0; this.W = 1; this.H = 1;
  }
  snap() { this.x = this.tx; this.z = this.tz; this.offX = this.tOffX; this.offY = this.tOffY; }
  update(dt) {
    const k = 1 - Math.exp(-CFG.cena.camLerp * dt);
    this.x = lerp(this.x, this.tx, k); this.z = lerp(this.z, this.tz, k);
    this.offX = lerp(this.offX, this.tOffX, k); this.offY = lerp(this.offY, this.tOffY, k);
    const z = this.userZoom * this.extraZoom;
    this.zoom = lerp(this.zoom, z, 1 - Math.exp(-6 * dt));
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.5);
  }
  // prepara constantes da projeção para este quadro
  prepare(W, H) {
    const C = CFG.cena;
    this.W = W; this.H = H;
    this.R = C.curveRadius;
    const ph = C.camPitch * Math.PI / 180;
    this.sp = Math.sin(ph); this.cp = Math.cos(ph);
    this.D = C.camDist; this.camY = this.D * this.sp; this.camZ = this.D * this.cp;
    // pixels por unidade no alvo = largura / tiles visíveis
    this.f = (W / C.tilesWide) * this.zoom * this.D;
    const sh = this.shake * this.shake * 14;
    this.cx = W / 2 + this.offX + (sh ? (Math.random() - 0.5) * sh : 0);
    this.cy = H * CFG.cena.focusY + this.offY + (sh ? (Math.random() - 0.5) * sh : 0);
  }
  // mundo → tela. Devolve false se o ponto está atrás da câmera.
  project(wx, wy, wz, o) {
    const dz = wz - this.z, th = dz / this.R, r = this.R + wy;
    const cy = r * Math.cos(th) - this.R, cz = r * Math.sin(th);
    const vy = cy - this.camY, vz = cz - this.camZ;
    const depth = -vy * this.sp - vz * this.cp;
    if (depth < 0.05) { o.s = 0; return false; }
    const up = vy * this.cp - vz * this.sp;
    const s = this.f / depth;
    o.x = this.cx + (wx - this.x) * s; o.y = this.cy - up * s; o.s = s; o.d = depth;
    return true;
  }
}

const tmp = { x: 0, y: 0, s: 0, d: 0 }, tmp2 = { x: 0, y: 0, s: 0, d: 0 };

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.cam = new Camera();
    this.items = []; this.nItems = 0; // lista de desenho reaproveitada
    this.strips = new Float32Array(4 * 600); this.nStrips = 0;
    this.horizonY = 0; this.horizonDz = -1e9;
    this.stats = { strips: 0, sprites: 0 };
    this.resize();
    addEventListener('resize', () => this.resize());
  }
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, CFG.loop.renderScale, this.qualityCap || 9);
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight);
    this.dpr = dpr; this.cssW = w; this.cssH = h;
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    this.W = this.canvas.width; this.H = this.canvas.height;
    this.ctx.imageSmoothingEnabled = true;
  }

  // ---------- céu e chão ----------
  drawWorld(scene) {
    const ctx = this.ctx, cam = this.cam, W = this.W, H = this.H;
    if (Math.round(Math.min(window.devicePixelRatio || 1, CFG.loop.renderScale, this.qualityCap || 9) * 100) !== Math.round(this.dpr * 100)) this.resize();
    cam.prepare(W, H);
    const map = scene.map, tex = map.tex, tp = map.tp, M = map.M;
    // faixas: de perto para longe até o horizonte (onde o chão começa a "voltar")
    let n = 0, z = cam.z + 14, horizonY = H, horizonDz = -1e9;
    cam.project(cam.x, 0, z, tmp);
    let y0 = tmp.y;
    // começa abaixo da tela
    while (y0 < H + 4 && z < cam.z + 40) { z += 1; cam.project(cam.x, 0, z, tmp); y0 = tmp.y; }
    const zEnd = cam.z - cam.R * 1.55, px = 3 * this.dpr;
    let step = 0.1;
    while (z > zEnd && n < 600) {
      const z1 = z - step;
      if (!cam.project(cam.x, 0, z1, tmp2)) break;
      if (tmp2.y >= y0 - 0.01) { horizonY = y0; horizonDz = z - cam.z; break; }
      const i = n * 4;
      this.strips[i] = z1; this.strips[i + 1] = z; this.strips[i + 2] = tmp2.y; this.strips[i + 3] = y0;
      n++;
      const ratio = (y0 - tmp2.y) / step; // pixels de tela por unidade de z nesta altura
      step = clamp(px / Math.max(ratio, 0.5), 0.03, 1.5);
      y0 = tmp2.y; z = z1; horizonY = y0; horizonDz = z - cam.z;
    }
    this.nStrips = n; this.horizonY = horizonY; this.horizonDz = horizonDz;
    // céu
    const sky = scene.sky || ['#8fd3f4', '#d8f1fb'];
    if (!this.skyGrad || this.skyKey !== sky[0] + sky[1] + H) {
      this.skyGrad = ctx.createLinearGradient(0, 0, 0, H * 0.6); this.skyGrad.addColorStop(0, sky[0]); this.skyGrad.addColorStop(1, sky[1]);
      this.skyKey = sky[0] + sky[1] + H;
    }
    ctx.fillStyle = this.skyGrad; ctx.fillRect(0, 0, W, Math.ceil(horizonY) + 2);
    ctx.fillStyle = map.outerColor; ctx.fillRect(0, Math.floor(horizonY), W, H - Math.floor(horizonY));
    // nuvens simples no céu
    if (scene.clouds) this.drawClouds(scene, horizonY);
    // chão
    const texW = tex.width, texH = tex.height;
    for (let k = 0; k < n; k++) {
      const i = k * 4, za = this.strips[i], zb = this.strips[i + 1], ya = this.strips[i + 2], yb = this.strips[i + 3];
      cam.project(cam.x, 0, (za + zb) / 2, tmp);
      const s = tmp.s;
      const wx0 = cam.x - cam.cx / s, wx1 = cam.x + (W - cam.cx) / s;
      let sx0 = (wx0 + M) * tp, sx1 = (wx1 + M) * tp;
      let sy0 = (za + M) * tp, sy1 = (zb + M) * tp;
      if (sy1 <= 0 || sy0 >= texH) continue;
      if (sy0 < 0) sy0 = 0; if (sy1 > texH) sy1 = texH;
      let dx0 = 0, dx1 = W;
      if (sx0 < 0) { dx0 = cam.cx + (-M - cam.x) * s; sx0 = 0; }
      if (sx1 > texW) { dx1 = cam.cx + (texW / tp - M - cam.x) * s; sx1 = texW; }
      if (sx1 - sx0 < 1 || dx1 - dx0 < 1) continue;
      ctx.drawImage(tex, sx0, sy0, sx1 - sx0, Math.max(0.5, sy1 - sy0), dx0, ya, dx1 - dx0, yb - ya + 0.8);
    }
    this.stats.strips = n;
  }
  drawClouds(scene, hy) {
    const ctx = this.ctx, t = performance.now() / 1000, W = this.W;
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    for (let i = 0; i < 4; i++) {
      const x = ((i * 0.31 + t * 0.006 * (1 + i * 0.3)) % 1.3 - 0.15) * W, y = hy - (30 + i * 22) * this.dpr;
      const r = (16 + i * 5) * this.dpr;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.arc(x + r, y + 4 * this.dpr, r * 0.8, 0, 7); ctx.arc(x - r, y + 5 * this.dpr, r * 0.7, 0, 7); ctx.fill();
    }
  }

  // ---------- formas no chão (sombras, avisos de golpe) ----------
  groundEllipse(x, z, rx, rz, fill, stroke, lw) {
    const ctx = this.ctx, cam = this.cam;
    ctx.beginPath();
    let ok = false;
    for (let i = 0; i <= 20; i++) {
      const a = i / 20 * Math.PI * 2;
      if (!cam.project(x + Math.cos(a) * rx, 0.01, z + Math.sin(a) * rz, tmp)) continue;
      if (!ok) { ctx.moveTo(tmp.x, tmp.y); ok = true; } else ctx.lineTo(tmp.x, tmp.y);
    }
    if (!ok) return;
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw * this.dpr; ctx.stroke(); }
  }
  groundPoly(pts, fill, stroke, lw) { // pts = [x0,z0,x1,z1,...]
    const ctx = this.ctx, cam = this.cam;
    ctx.beginPath();
    for (let i = 0; i < pts.length; i += 2) { cam.project(pts[i], 0.01, pts[i + 1], tmp); i ? ctx.lineTo(tmp.x, tmp.y) : ctx.moveTo(tmp.x, tmp.y); }
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw * this.dpr; ctx.stroke(); }
  }
  shadow(x, z, r, a = 0.22) {
    const cam = this.cam;
    if (!cam.project(x, 0, z, tmp)) return;
    const ctx = this.ctx;
    ctx.fillStyle = `rgba(30,40,30,${a})`;
    ctx.beginPath(); ctx.ellipse(tmp.x, tmp.y, r * tmp.s, r * tmp.s * 0.42 * (0.6 + cam.sp), 0, 0, Math.PI * 2); ctx.fill();
  }

  // ---------- lista de desenho ordenada por profundidade ----------
  begin() { this.nItems = 0; }
  // sprite: entrada do SpriteCache; o = { x, y, z, alpha, flip, sx, sy, rot, tint }
  push(depth, kind, a, b) {
    let it = this.items[this.nItems];
    if (!it) it = this.items[this.nItems] = { d: 0, kind: 0, a: null, b: null };
    it.d = depth; it.kind = kind; it.a = a; it.b = b; this.nItems++;
    return it;
  }
  sprite(entry, o) {
    if (!entry || !this.cam.project(o.x, o.y || 0, o.z, tmp)) return;
    return this.push(tmp.d - (o.bias || 0), 0, entry, o);
  }
  custom(x, y, z, fn, bias = 0) {
    if (!this.cam.project(x, y, z, tmp)) return;
    return this.push(tmp.d - bias, 1, fn, null);
  }
  flush() {
    const items = this.items, n = this.nItems;
    // ordenação por inserção (a ordem muda pouco de um quadro para o outro)
    for (let i = 1; i < n; i++) { const it = items[i]; let j = i - 1; while (j >= 0 && items[j].d < it.d) { items[j + 1] = items[j]; j--; } items[j + 1] = it; }
    const ctx = this.ctx, cam = this.cam;
    for (let i = 0; i < n; i++) {
      const it = items[i];
      if (it.kind === 1) { it.a(ctx, cam, this); continue; }
      const e = it.a, o = it.b;
      if (!e.canvas) continue;
      cam.project(o.x, o.y || 0, o.z, tmp);
      const s = tmp.s * e.worldH / e.h * (o.scale || 1);
      const w = e.w * s * (o.sx || 1), hh = e.h * s * (o.sy || 1);
      const clip = (o.z - cam.z) < this.horizonDz - 0.01;
      if (clip) { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, this.W, this.horizonY + 1); ctx.clip(); }
      if (o.alpha != null && o.alpha < 1) ctx.globalAlpha = o.alpha;
      if (o.flip || o.rot) {
        ctx.save(); ctx.translate(tmp.x, tmp.y - (o.rot ? hh * 0.45 : 0));
        if (o.rot) ctx.rotate(o.rot);
        if (o.flip) ctx.scale(-1, 1);
        ctx.drawImage(e.canvas, -w * e.ax, -hh * e.ay + (o.rot ? hh * 0.45 : 0), w, hh);
        ctx.restore();
      } else ctx.drawImage(e.canvas, tmp.x - w * e.ax, tmp.y - hh * e.ay, w, hh);
      if (o.flash) { // clarão branco ao levar dano
        ctx.globalAlpha = o.flash; ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(e.canvas, tmp.x - w * e.ax, tmp.y - hh * e.ay, w, hh);
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.globalAlpha = 1;
      if (clip) ctx.restore();
    }
    this.stats.sprites = n;
  }
  // utilitário: projeta para uso externo
  proj(x, y, z, o = tmp) { return this.cam.project(x, y, z, o) ? o : null; }
}
