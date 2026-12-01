// Gera assets/atlas.png + assets/atlas.json a partir dos desenhos (SVG) do projeto antigo.
// Ferramenta de DESENVOLVIMENTO: roda uma vez, quando a arte muda. O jogo só carrega o PNG pronto
// (nada de SVG rasterizado durante a partida).
//
// Uso (na pasta quimera/):  node tools/extract-art.mjs
// Requer: o projeto antigo na pasta acima (shared/, public/js/) e o Playwright (Chromium) instalado.
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const here = path.dirname(new URL(import.meta.url).pathname);
const qroot = path.join(here, '..'), old = path.join(qroot, '..');
const U = 80; // pixels por unidade do mundo no atlas (o jogo reduz na hora de desenhar)

// ---------- 1) junta os SVGs do projeto antigo ----------
const entry = `
import { DEFAULT_TILESET } from './shared/tileset.js';
import { lookSvg } from './public/js/character.js';
import { ITEMS } from './public/js/items.js';
export { DEFAULT_TILESET, lookSvg, ITEMS };`;
const tmp = path.join(qroot, 'tools', '.art-bundle.mjs');
await build({
  stdin: { contents: entry, resolveDir: old }, bundle: true, platform: 'node', format: 'esm', outfile: tmp, logLevel: 'error',
  plugins: [{ name: 'shared', setup(b) { b.onResolve({ filter: /^\/shared\// }, a => ({ path: path.join(old, a.path) })); b.onResolve({ filter: /^three$/ }, () => ({ path: path.join(old, 'node_modules/three/build/three.module.js') })); } }],
});
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.window = globalThis;
// medidas do corpo ajustadas pelo dono (config/defaults.json do projeto antigo)
try { globalThis.__GAME_DEFAULTS__ = JSON.parse(fs.readFileSync(path.join(old, 'config/defaults.json'), 'utf8')).settings; } catch {}
const art = await import(tmp + '?t=' + Date.now());
fs.rmSync(tmp, { force: true });
const T = new Map(art.DEFAULT_TILESET.map(e => [e.id, e]));

const items = []; // { name, svg, w, h (px) }
const add = (name, svg, w, h) => items.push({ name, svg, w: Math.round(w), h: Math.round(h) });

// chão (tiles quadrados)
for (const id of ['grass', 'sand', 'path', 'water', 'deepwater', 'rock', 'marsh', 'wood', 'dryearth', 'jungle']) add('t_' + id, T.get(id).svg, U, U);
// objetos do cenário e criaturas (tamanho em unidades do tileset)
const objs = ['tree', 'fruittree', 'bush', 'rock', 'fence', 'sign', 'stall', 'counter', 'barrel', 'crate', 'caranda', 'buriti', 'mandacaru', 'drybush', 'fern', 'herbplant', 'cupim', 'lamp', 'aguape', 'vitoria'];
const mobs = ['lizard', 'caiman', 'frog', 'snake', 'jaguar', 'dummy'];
for (const id of [...objs, ...mobs]) { const e = T.get(id); add('o_' + id, e.svg, (e.w || 1) * U, (e.h || 1) * U); }
// personagens: 4 visuais do jogador + NPCs; 5 direções (0 frente … 4 costas) × 3 quadros (parado, passo A, passo B)
const LOOKS = {
  p0: { skin: '#e0b48e', hair: 'short', hairColor: '#2a1e18', shirt: 'tee', shirtColor: '#3f8fa0', pants: 'short', pantsColor: '#24323a', ears: 'round' },
  p1: { skin: '#f0d2b4', hair: 'ponytail', hairColor: '#a8442e', shirt: 'striped', shirtColor: '#d0614a', pants: 'pants', pantsColor: '#3f6a8a', ears: 'round', brows: 'thin' },
  p2: { skin: '#8a5a3c', hair: 'afro', hairColor: '#2a1e18', shirt: 'hoodie', shirtColor: '#5e8f4c', pants: 'bermuda', pantsColor: '#c4b08a', brows: 'thick' },
  p3: { skin: '#c99872', hair: 'bob', hairColor: '#d6b26a', shirt: 'polo', shirtColor: '#e0a83a', pants: 'skirt', pantsColor: '#24323a', eyes: 'lashes' },
  marta: { skin: '#e0b48e', hair: 'long', hairColor: '#5a3a28', shirt: 'tee', shirtColor: '#e0a83a', pantsColor: '#24323a' },
  iara: { skin: '#c99872', hair: 'tied', hairColor: '#2a1e18', shirt: 'open', shirtColor: '#3f8fa0', pantsColor: '#24323a', ears: 'round' },
};
const CW = 0.95 * U, CH = 1.42 * U;
for (const [k, look] of Object.entries(LOOKS)) {
  const npc = !k.startsWith('p');
  for (let d = 0; d < 5; d++) for (let f = 0; f < 3; f++) {
    if (npc && f > 0) continue; // NPCs ficam parados
    add(`c_${k}_${d}_${f}`, art.lookSvg(look, f, d, 'full'), CW, CH);
  }
}
// itens e arma
add('i_potion', art.ITEMS.potion.svg, 48, 48);
add('i_coin', art.ITEMS.coin.svg, 48, 48);
add('i_herb', art.ITEMS.herb.svg, 48, 48);
add('w_sword', art.ITEMS.sword_shield.hand, 0.32 * U, 0.96 * U);

// ---------- 2) empacota em prateleiras ----------
const ATLAS_W = 2048, PAD = 2;
items.sort((a, b) => b.h - a.h);
let x = PAD, y = PAD, rowH = 0;
for (const it of items) {
  if (x + it.w + PAD > ATLAS_W) { x = PAD; y += rowH + PAD; rowH = 0; }
  it.x = x; it.y = y; x += it.w + PAD; rowH = Math.max(rowH, it.h);
}
const ATLAS_H = Math.pow(2, Math.ceil(Math.log2(y + rowH + PAD)));

// ---------- 3) rasteriza no Chromium (mesma engine do WebView Android) ----------
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const browser = await chromium.launch();
const page = await browser.newPage();
const png = await page.evaluate(async ({ items, W, H }) => {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  for (const it of items) {
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(it.svg);
    await img.decode();
    ctx.drawImage(img, it.x, it.y, it.w, it.h);
  }
  return c.toDataURL('image/png');
}, { items, W: ATLAS_W, H: ATLAS_H });
await browser.close();

fs.mkdirSync(path.join(qroot, 'assets'), { recursive: true });
fs.writeFileSync(path.join(qroot, 'assets/atlas.png'), Buffer.from(png.split(',')[1], 'base64'));
const frames = {};
for (const it of items) frames[it.name] = [it.x, it.y, it.w, it.h];
fs.writeFileSync(path.join(qroot, 'assets/atlas.json'), JSON.stringify({ unit: U, w: ATLAS_W, h: ATLAS_H, frames }));
console.log(`atlas ${ATLAS_W}x${ATLAS_H}, ${items.length} quadros, ${(fs.statSync(path.join(qroot, 'assets/atlas.png')).size / 1024).toFixed(0)} KB`);
