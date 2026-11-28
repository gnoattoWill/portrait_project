// Rasterização de SVG (e folhas de tiles PNG/SVG) para texturas.
import * as THREE from 'three';

const imgCache = new Map(); // chave -> Promise<HTMLImageElement>

export function svgToDataUrl(svg, w, h) {
  // garante width/height no elemento raiz (necessário no Firefox)
  let s = svg.trim();
  try {
    const doc = new DOMParser().parseFromString(s, 'image/svg+xml');
    const root = doc.documentElement;
    if (root && root.nodeName.toLowerCase() === 'svg' && !doc.querySelector('parsererror')) {
      if (!root.getAttribute('xmlns')) root.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      if (!root.getAttribute('viewBox')) {
        const vw = parseFloat(root.getAttribute('width')) || 64, vh = parseFloat(root.getAttribute('height')) || 64;
        root.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
      }
      if (w) {
        root.setAttribute('width', w); root.setAttribute('height', h);
        root.setAttribute('preserveAspectRatio', 'none');
      } else {
        const vb = root.getAttribute('viewBox').trim().split(/[\s,]+/).map(Number);
        if (vb[2] > 0 && vb[3] > 0) { root.setAttribute('width', vb[2]); root.setAttribute('height', vb[3]); }
      }
      s = new XMLSerializer().serializeToString(root);
    }
  } catch {}
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
}

export function svgAspect(svg) {
  const m = /viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(svg || '');
  if (m) return (+m[1]) / (+m[2]);
  return 1;
}

function loadImage(src) {
  if (imgCache.has(src)) return imgCache.get(src);
  const p = new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => rej(new Error('Falha ao carregar imagem'));
    img.src = src;
  });
  imgCache.set(src, p);
  p.catch(() => imgCache.delete(src));
  return p;
}

// Desenha uma entrada de tileset num canvas com o tamanho dado.
// gira a matiz (cor) de um canvas inteiro — usado para variar a cor de NPCs individuais
export function hueCanvas(c, deg) {
  if (!deg) return c;
  const ctx = c.getContext('2d'), img = ctx.getImageData(0, 0, c.width, c.height), d = img.data;
  const a = deg * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a);
  const m = [0.213 + cs * 0.787 - sn * 0.213, 0.715 - cs * 0.715 - sn * 0.715, 0.072 - cs * 0.072 + sn * 0.928,
    0.213 - cs * 0.213 + sn * 0.143, 0.715 + cs * 0.285 + sn * 0.140, 0.072 - cs * 0.072 - sn * 0.283,
    0.213 - cs * 0.213 - sn * 0.787, 0.715 - cs * 0.715 + sn * 0.715, 0.072 + cs * 0.928 + sn * 0.072];
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const r = d[i], g = d[i + 1], b = d[i + 2];
    d[i] = m[0] * r + m[1] * g + m[2] * b; d[i + 1] = m[3] * r + m[4] * g + m[5] * b; d[i + 2] = m[6] * r + m[7] * g + m[8] * b;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

export async function drawEntry(entry, sheets, w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  const ctx = c.getContext('2d');
  try {
    if (entry.sheet && sheets?.[entry.sheet.id]) {
      const img = await loadImage(sheets[entry.sheet.id]);
      const s = entry.sheet;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, s.x, s.y, s.w, s.h, 0, 0, c.width, c.height);
    } else if (entry.svg) {
      const img = await loadImage(svgToDataUrl(entry.svg, c.width, c.height));
      ctx.drawImage(img, 0, 0, c.width, c.height);
    } else throw new Error('vazio');
  } catch {
    ctx.fillStyle = '#f0f'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, c.width / 2, c.height / 2); ctx.fillRect(c.width / 2, c.height / 2, c.width / 2, c.height / 2);
  }
  return c;
}

export function entryAspect(entry) {
  if (entry.sheet) return entry.sheet.w / entry.sheet.h;
  return svgAspect(entry.svg);
}

export function canvasTexture(canvas, { repeat = false, pixel = false } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (pixel) { t.magFilter = THREE.NearestFilter; }
  return t;
}

// Atlas para os tiles de chão + uma célula extra por tipo para as laterais.
export async function buildGroundAtlas(entries, sheets, cell = 128) {
  const list = entries.filter(e => e.cat === 'ground');
  const cols = 8;
  const n = list.length * 2; // tile + lateral
  const rows = Math.max(1, Math.ceil(n / cols));
  const size = nextPow2(Math.max(cols, rows) * cell);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const uv = new Map();
  const pad = 2;
  const rect = (i) => {
    const cx = (i % cols) * cell, cy = Math.floor(i / cols) * cell;
    return { cx, cy, u0: (cx + pad) / size, v0: 1 - (cy + cell - pad) / size, u1: (cx + cell - pad) / size, v1: 1 - (cy + pad) / size };
  };
  await Promise.all(list.map(async (e, k) => {
    const img = await drawEntry(e, sheets, cell, cell);
    const r = rect(k * 2);
    ctx.drawImage(img, r.cx, r.cy);
    // lateral: cor sólida com faixa da cor do topo
    const s = rect(k * 2 + 1);
    ctx.fillStyle = e.side || '#7a5a3a';
    ctx.fillRect(s.cx, s.cy, cell, cell);
    ctx.drawImage(img, 0, 0, cell, cell * 0.18, s.cx, s.cy, cell, cell * 0.18);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (let i = 0; i < 5; i++) ctx.fillRect(s.cx + ((i * 37) % cell), s.cy + cell * 0.35 + ((i * 53) % (cell * 0.55)), cell * 0.12, cell * 0.06);
    uv.set(e.id, { top: r, side: s });
  }));
  const tex = canvasTexture(canvas);
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  return { tex, uv };
}

function nextPow2(v) { let p = 1; while (p < v) p *= 2; return p; }

// Personagem desenhado em SVG com cor customizável.
export function characterSvg(color = '#f08a3a', frame = 0) {
  const leg = frame === 1 ? [-3, 3] : frame === 2 ? [3, -3] : [0, 0];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 96">
  <ellipse cx="${24 + leg[0]}" cy="90" rx="7" ry="5" fill="#5a3a2a"/>
  <ellipse cx="${40 + leg[1]}" cy="90" rx="7" ry="5" fill="#5a3a2a"/>
  <rect x="22" y="70" width="8" height="18" fill="#3a4a8a"/><rect x="34" y="70" width="8" height="18" fill="#3a4a8a"/>
  <path d="M16 74q0 -26 16 -26q16 0 16 26z" fill="${color}"/>
  <circle cx="14" cy="64" r="5" fill="#ffd8b0"/><circle cx="50" cy="64" r="5" fill="#ffd8b0"/>
  <circle cx="32" cy="30" r="22" fill="#ffd8b0"/>
  <path d="M10 28q2 -22 22 -22q20 0 22 22q-6 -10 -22 -10q-16 0 -22 10z" fill="#6a3a1a"/>
  <ellipse cx="24" cy="32" rx="3" ry="4.5" fill="#222"/><ellipse cx="40" cy="32" rx="3" ry="4.5" fill="#222"/>
  <circle cx="25" cy="30.5" r="1.2" fill="#fff"/><circle cx="41" cy="30.5" r="1.2" fill="#fff"/>
  <ellipse cx="18" cy="40" rx="4" ry="2.5" fill="#ff9a9a" opacity=".7"/><ellipse cx="46" cy="40" rx="4" ry="2.5" fill="#ff9a9a" opacity=".7"/>
  <path d="M28 42q4 4 8 0" stroke="#7a3a2a" stroke-width="2" fill="none" stroke-linecap="round"/>
</svg>`;
}

export function characterBackSvg(color = '#f08a3a', frame = 0) {
  const leg = frame === 1 ? [-3, 3] : frame === 2 ? [3, -3] : [0, 0];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 96">
  <ellipse cx="${24 + leg[0]}" cy="90" rx="7" ry="5" fill="#5a3a2a"/>
  <ellipse cx="${40 + leg[1]}" cy="90" rx="7" ry="5" fill="#5a3a2a"/>
  <rect x="22" y="70" width="8" height="18" fill="#3a4a8a"/><rect x="34" y="70" width="8" height="18" fill="#3a4a8a"/>
  <path d="M16 74q0 -26 16 -26q16 0 16 26z" fill="${color}"/>
  <circle cx="14" cy="64" r="5" fill="#ffd8b0"/><circle cx="50" cy="64" r="5" fill="#ffd8b0"/>
  <circle cx="32" cy="30" r="22" fill="#6a3a1a"/>
  <circle cx="11" cy="34" r="4" fill="#ffd8b0"/><circle cx="53" cy="34" r="4" fill="#ffd8b0"/>
</svg>`;
}

export async function svgCanvas(svg, w, h) {
  return drawEntry({ svg }, null, w, h);
}
