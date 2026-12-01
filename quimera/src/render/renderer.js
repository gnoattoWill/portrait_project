// Renderizador Canvas 2D: câmera, chão pré-desenhado em pedaços (chunks) e sprites ordenados por profundidade.
// Sem shadowBlur, sem filtros, sem getImageData. O chão estático só é redesenhado quando o mapa ou a tela mudam.
import { CFG, QUALITY_DPR } from '../data/config.js';
import { TILES, T } from '../world/map.js';

const TILE_BG = { rock: '#7d7466', water: '#4fb6c2', deepwater: '#2b7c98' };
const CH = CFG.chunk;
const CHUNK_TP = 48; // resolução máxima do chão pré-desenhado (px por tile): ~2,3 MB por pedaço

export class Renderer {
  constructor(canvas, atlas) {
    this.canvas = canvas; this.atlas = atlas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.quality = 'medium';
    this.cam = { x: 0, y: 0 };
    this.chunks = new Map(); this.chunkKey = '';
    this.drawList = []; // reaproveitada a cada quadro
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  setQuality(q) { this.quality = q; this.resize(); }
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, QUALITY_DPR[this.quality] || 1.5);
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight);
    this.dpr = dpr; this.cssW = w; this.cssH = h;
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    // pixels de tela por tile (inteiro: os pedaços do chão encaixam sem frestas)
    this.tp = Math.max(16, Math.round(this.canvas.width / CFG.view.tilesWide));
    this.ctx.imageSmoothingEnabled = true;
    this.chunkKey = ''; // refaz os pedaços na próxima vez
  }

  // mundo → tela (px do canvas)
  sx(x) { return Math.round((x - this.cam.x) * this.tp + this.canvas.width / 2); }
  sy(y) { return Math.round((y - this.cam.y) * this.tp + this.canvas.height * 0.55); }
  // tela (px CSS) → mundo
  worldX(cssX) { return (cssX * this.dpr - this.canvas.width / 2) / this.tp + this.cam.x; }
  worldY(cssY) { return (cssY * this.dpr - this.canvas.height * 0.55) / this.tp + this.cam.y; }

  // ---------- chão pré-desenhado ----------
  ensureChunks(map) {
    const key = map.name + map.version + ':' + this.tp + ':' + map.w + 'x' + map.h;
    if (key === this.chunkKey) return;
    this.chunkKey = key;
    for (const c of this.chunks.values()) { c.width = c.height = 0; } // libera a memória dos antigos
    this.chunks.clear();
    const nx = Math.ceil(map.w / CH), ny = Math.ceil(map.h / CH), tp = Math.min(this.tp, CHUNK_TP);
    for (let cy = 0; cy < ny; cy++) for (let cx = 0; cx < nx; cx++) {
      const c = document.createElement('canvas'); c.width = CH * tp; c.height = CH * tp;
      const g = c.getContext('2d');
      for (let j = 0; j < CH; j++) for (let i = 0; i < CH; i++) {
        const ti = cx * CH + i, tj = cy * CH + j;
        if (ti >= map.w || tj >= map.h) continue;
        this.drawTile(g, map, ti, tj, i * tp, j * tp, tp);
      }
      this.chunks.set(cy * nx + cx, c);
    }
    this.chunkNX = nx;
  }
  drawTile(g, map, i, j, x, y, tp) {
    const t = map.tile(i, j), name = TILES[t];
    if (TILE_BG[name]) { g.fillStyle = TILE_BG[name]; g.fillRect(x, y, tp, tp); }
    if (t === T.rock) {
      // paredão: pedra + face mais escura onde ele encontra o chão aberto embaixo
      // pedras espalhadas (não em todo tile) sobre o fundo do paredão
      const hsh = ((i * 73856093) ^ (j * 19349663)) >>> 0;
      if (hsh % 7 < 2) this.atlas.drawRect(g, 't_rock', x + tp * 0.1, y + tp * 0.05, tp * 0.8, tp * 0.8);
      else if (hsh % 7 === 2) { g.fillStyle = '#8c8374'; g.fillRect(x + tp * 0.2, y + tp * 0.3, tp * 0.35, tp * 0.12); }
      if (map.tile(i, j + 1) !== T.rock && map.tile(i, j + 1) !== T.deepwater) { g.fillStyle = '#5e564a'; g.fillRect(x, y + tp * 0.62, tp, tp * 0.38); g.fillStyle = '#24323a'; g.fillRect(x, y + tp - 2, tp, 2); }
      return;
    }
    this.atlas.drawRect(g, 't_' + name, x, y, tp + 0.5, tp + 0.5);
    // borda de areia molhada ao lado da água
    if (t !== T.water && t !== T.deepwater && (map.tile(i, j - 1) === T.water || map.tile(i, j - 1) === T.deepwater)) { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x, y, tp, Math.max(2, tp * 0.06)); }
  }

  // ---------- quadro ----------
  begin(map, cam) {
    const ctx = this.ctx;
    this.cam.x = cam.x; this.cam.y = cam.y;
    this.ensureChunks(map);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = TILE_BG.deepwater; ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    // só os pedaços visíveis
    const tp = this.tp, span = CH * tp, x0 = this.sx(0), y0 = this.sy(0), W = this.canvas.width, H = this.canvas.height;
    for (const [k, c] of this.chunks) {
      const px = x0 + (k % this.chunkNX) * span, py = y0 + Math.floor(k / this.chunkNX) * span;
      if (px > W || py > H || px + span < 0 || py + span < 0) continue;
      ctx.drawImage(c, px, py, span, span);
    }
  }
  // está na tela (com margem, em tiles)?
  visible(x, y, m = 3) {
    const hw = this.canvas.width / 2 / this.tp + m, top = this.canvas.height * 0.55 / this.tp + m, bot = this.canvas.height * 0.45 / this.tp + m;
    return x > this.cam.x - hw && x < this.cam.x + hw && y > this.cam.y - top && y < this.cam.y + bot;
  }
  shadow(x, y, rw) {
    const ctx = this.ctx, tp = this.tp;
    ctx.fillStyle = 'rgba(20,30,20,.22)';
    ctx.beginPath(); ctx.ellipse(this.sx(x), this.sy(y), rw * tp, rw * tp * 0.38, 0, 0, Math.PI * 2); ctx.fill();
  }
  sprite(name, x, y, w, h, flip = false) { this.atlas.draw(this.ctx, name, this.sx(x), this.sy(y), w * this.tp, h * this.tp, flip); }
  // círculo de aviso no chão (ataque em área do chefe)
  ring(x, y, r, color, alpha, fill = 0) {
    const ctx = this.ctx;
    ctx.globalAlpha = alpha;
    ctx.beginPath(); ctx.ellipse(this.sx(x), this.sy(y), r * this.tp, r * this.tp * 0.6, 0, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = color; ctx.fill(); } else { ctx.strokeStyle = color; ctx.lineWidth = Math.max(2, this.tp * 0.06); ctx.stroke(); }
    ctx.globalAlpha = 1;
  }
}
