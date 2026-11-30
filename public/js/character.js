// Aparência de personagens (jogador e NPCs) — estilo praia, simples e plano.
// O rosto e as mãos podem ser gerados como camadas separadas (seguem a arma).

import { settings } from './settings.js';

const L = '#24323a';
const O = `stroke="${L}" stroke-width="1.6" stroke-linejoin="round"`;

export const LOOK_OPTIONS = {
  skin: { label: 'Pele', icon: '🖐️', type: 'color', swatches: ['#f6dcc4', '#f0d2b4', '#e0b48e', '#d2a27a', '#c99872', '#a8744e', '#8a5a3c', '#5e3c28'] },
  hair: { label: 'Cabelo', icon: '💇', type: 'choice', options: [['short', 'Curto'], ['fringe', 'Franja'], ['long', 'Longo'], ['tied', 'Preso'], ['bun', 'Coque'], ['curly', 'Cacheado'], ['afro', 'Black power'], ['mohawk', 'Moicano'], ['bald', 'Raspado']] },
  hairColor: { label: 'Cor do cabelo', icon: '🎨', type: 'color', swatches: ['#2a1e18', '#5e3c28', '#8a5a34', '#d6b26a', '#f0dca0', '#8a8a88', '#a8442e', '#c06aa8', '#3f6a8a'] },
  eyes: { label: 'Olhos', icon: '👀', type: 'choice', options: [['round', 'Redondos'], ['big', 'Grandes'], ['happy', 'Felizes'], ['sleepy', 'Sonolentos'], ['wink', 'Piscando']] },
  mouth: { label: 'Boca', icon: '👄', type: 'choice', options: [['smile', 'Sorriso'], ['grin', 'Sorrisão'], ['flat', 'Sério'], ['o', 'Surpreso'], ['tongue', 'Língua']] },
  glasses: { label: 'Óculos', icon: '👓', type: 'choice', options: [['none', 'Nenhum'], ['round', 'Redondos'], ['sun', 'Escuros']] },
  beard: { label: 'Barba', icon: '🧔', type: 'choice', options: [['none', 'Nenhuma'], ['mustache', 'Bigode'], ['beard', 'Barba']] },
  shirt: { label: 'Roupa', icon: '👕', type: 'choice', options: [['tee', 'Camiseta'], ['tank', 'Regata'], ['open', 'Camisa aberta'], ['striped', 'Listrada'], ['hawaii', 'Floral']] },
  shirtColor: { label: 'Cor da roupa', icon: '🎨', type: 'color', swatches: ['#f2ede2', '#3f8fa0', '#2f6a8a', '#5e8f4c', '#d0614a', '#e0a83a', '#b06a9a', '#24323a'] },
  pantsColor: { label: 'Cor do short', icon: '🩳', type: 'color', swatches: ['#24323a', '#3f6a8a', '#5e8f4c', '#d0614a', '#c4b08a', '#f2ede2'] },
  hat: { label: 'Chapéu', icon: '🎩', type: 'choice', options: [['none', 'Nenhum'], ['cap', 'Boné'], ['straw', 'Chapéu de palha'], ['bandana', 'Bandana'], ['beanie', 'Gorro'], ['flower', 'Flor']] },
  accessory: { label: 'Acessório', icon: '📿', type: 'choice', options: [['none', 'Nenhum'], ['shells', 'Colar de conchas'], ['scarf', 'Lenço']] },
  head: { label: 'Cabeça', icon: '🙂', type: 'choice', options: [['round', 'Redonda'], ['oval', 'Oval'], ['square', 'Quadrada'], ['wide', 'Larga'], ['small', 'Pequena'], ['pear', 'Pera']] },
  voice: { label: 'Voz', icon: '🗣️', type: 'choice', options: [['mid', 'Média'], ['high', 'Aguda'], ['low', 'Grave'], ['squeak', 'Fininha'], ['robot', 'Robô'], ['none', 'Muda']] },
};

export const DEFAULT_LOOK = { head: 'round', skin: '#e0b48e', hair: 'short', hairColor: '#2a1e18', eyes: 'round', mouth: 'smile', glasses: 'none', beard: 'none', shirt: 'tee', shirtColor: '#3f8fa0', pantsColor: '#24323a', hat: 'none', accessory: 'none', voice: 'mid' };

const valid = (k, v) => {
  const o = LOOK_OPTIONS[k];
  if (!o) return false;
  if (o.type === 'color') return /^#[0-9a-f]{6}$/i.test(v);
  return o.options.some(x => x[0] === v);
};

// peças de armadura visíveis (cores; vazias = sem peça). Não aparecem na personalização.
const GEAR_KEYS = ['helmet', 'gloves', 'boots'];
export function normalizeLook(l) {
  const out = { ...DEFAULT_LOOK };
  if (l && typeof l === 'object') {
    for (const k of Object.keys(DEFAULT_LOOK)) if (typeof l[k] === 'string' && valid(k, l[k])) out[k] = l[k];
    for (const k of GEAR_KEYS) if (typeof l[k] === 'string' && /^#[0-9a-f]{6}$/i.test(l[k])) out[k] = l[k];
  }
  return out;
}

export function randomLook(rnd = Math.random) {
  const l = {};
  for (const [k, o] of Object.entries(LOOK_OPTIONS)) {
    const arr = o.type === 'color' ? o.swatches : o.options.map(x => x[0]);
    l[k] = arr[Math.floor(rnd() * arr.length)];
  }
  return l;
}

const KEY = 'cw.look';
export function loadLook() { try { return normalizeLook(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch { return { ...DEFAULT_LOOK }; } }
export function saveLook(l) { try { localStorage.setItem(KEY, JSON.stringify(l)); } catch {} }

function shade(hex, f = 0.8) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(v * f))));
  return '#' + ((1 << 24) | (c[0] << 16) | (c[1] << 8) | c[2]).toString(16).slice(1);
}

// tronco: trapézio isósceles (Configurações → Animações → Tronco), em unidades do desenho (64×96).
// A base fica sempre na cintura (y = 76); top/bot = larguras em cima e embaixo; r = arredondamento dos cantos.
export function torsoShape() {
  const n = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  const top = n(settings.torsoTop, 20), bot = n(settings.torsoBottom, 26), h = n(settings.torsoHeight, 24);
  return { top, bot, h, r: Math.max(0, Math.min(n(settings.torsoRound, 4), h / 2 - 0.5, Math.min(top, bot) / 2 - 0.5)), y: 76 - h };
}
export const torsoKey = () => { const t = torsoShape(); return `${t.top}|${t.bot}|${t.h}|${t.r}`; };
// polígono com cantos arredondados (curva quadrática em cada canto)
function roundedPoly(pts, r) {
  const n = pts.length, f = v => +v.toFixed(2);
  const cut = (a, b, d) => { const L2 = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [a[0] + (b[0] - a[0]) * d / L2, a[1] + (b[1] - a[1]) * d / L2]; };
  let d = '';
  for (let i = 0; i < n; i++) {
    const c = pts[i], prev = pts[(i + n - 1) % n], next = pts[(i + 1) % n];
    const a = cut(c, prev, r), b = cut(c, next, r);
    d += (i ? 'L' : 'M') + f(a[0]) + ' ' + f(a[1]) + 'Q' + f(c[0]) + ' ' + f(c[1]) + ' ' + f(b[0]) + ' ' + f(b[1]);
  }
  return d + 'Z';
}

// Estilo fofo: cabeça grande e redonda, corpinho pequeno, sem braços —
// as mãos flutuam (camadas separadas no jogo; desenhadas soltas no modo 'full').
// mode: 'full' (tudo), 'body' (sem rosto e sem mãos), 'face' (só o rosto)
// back: false/true (frente/costas) ou a direção 0..4 (0 frente, 1 frente-lado, 2 lado, 3 costas-lado, 4 costas).
// opt.blink: olhos fechados; opt.talk: boca aberta (falando)
export function lookSvg(look, frame = 0, back = false, mode = 'full', opt = {}) {
  const P = normalizeLook(look);
  const dir = typeof back === 'number' ? back : back ? 4 : 0;
  back = dir >= 3;
  if (mode === 'face' || mode === 'pain' || mode === 'dead') back = false;
  // rosto vira para o lado: encolhe na horizontal e anda para a direita
  const faceT = dir === 1 ? 'translate(36.5 0) scale(0.84 1) translate(-32 0)' : dir === 2 ? 'translate(41 0) scale(0.5 1) translate(-32 0)' : '';
  const step = frame === 1 ? [-2, 2] : frame === 2 ? [2, -2] : [0, 0];
  const sk = P.skin, hc = P.hairColor, sc = P.shirtColor, pc = P.pantsColor;
  const p = [];
  // rosto: olhos redondos com brilho, boquinha e bochechas leves
  const eye = (cx, kind) => kind === 'big' ? `<circle cx="${cx}" cy="35" r="3.4" fill="${L}"/><circle cx="${cx + 1}" cy="33.8" r="1.2" fill="#fff"/><circle cx="${cx - 1}" cy="36.2" r=".5" fill="#fff"/>`
    : kind === 'happy' ? `<path d="M${cx - 2.6} 36q2.6 -3.4 5.2 0" stroke="${L}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`
    : kind === 'sleepy' ? `<path d="M${cx - 2.6} 34.6q2.6 2.4 5.2 0" stroke="${L}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`
    : `<circle cx="${cx}" cy="35" r="2.6" fill="${L}"/><circle cx="${cx + 0.8}" cy="34.1" r=".9" fill="#fff"/>`;
  const eyes = opt.blink ? eye(25.5, 'sleepy') + eye(38.5, 'sleepy') : P.eyes === 'wink' ? eye(25.5, 'round') + eye(38.5, 'happy') : eye(25.5, P.eyes) + eye(38.5, P.eyes);
  const mouth = {
    grin: `<path d="M28.5 40.4q3.5 4.4 7 0z" fill="#fff" stroke="${L}" stroke-width="1.3" stroke-linejoin="round"/>`,
    flat: `<path d="M29.5 41.6h5" stroke="${L}" stroke-width="1.5" stroke-linecap="round"/>`,
    o: `<ellipse cx="32" cy="42" rx="1.5" ry="1.9" fill="${L}"/>`,
    tongue: `<path d="M29.5 41q2.5 2 5 0" stroke="${L}" stroke-width="1.5" fill="none" stroke-linecap="round"/><path d="M31 42q1 2.4 2 0" fill="#e0614a"/>`,
  }[opt.talk ? 'talk' : P.mouth] || (opt.talk ? `<ellipse cx="32" cy="42" rx="2.6" ry="2.2" fill="#8a3a32" stroke="${L}" stroke-width="1.3"/>` : `<path d="M29.5 41q2.5 2 5 0" stroke="${L}" stroke-width="1.5" fill="none" stroke-linecap="round"/>`);
  const beard = P.beard === 'mustache' ? `<path d="M27 39.6q2.5 -1.8 5 0q2.5 -1.8 5 0q-2.5 2 -5 .7q-2.5 1.3 -5 -.7z" fill="${hc}" ${O}/>`
    : P.beard === 'beard' ? `<path d="M15.5 37q1 14 16.5 14q15.5 0 16.5 -14q-3 5 -6.5 5q-3 -2.6 -10 -2.6q-7 0 -10 2.6q-3.5 0 -6.5 -5z" fill="${hc}" ${O}/><path d="M29.5 43q2.5 1.5 5 0" stroke="${L}" stroke-width="1.3" fill="none"/>` : '';
  const glasses = P.glasses === 'round' ? `<circle cx="25.5" cy="35" r="4.4" fill="none" stroke="${L}" stroke-width="1.5"/><circle cx="38.5" cy="35" r="4.4" fill="none" stroke="${L}" stroke-width="1.5"/><path d="M29.9 35h4.2M21.1 34l-6 -1M42.9 34l6 -1" stroke="${L}" stroke-width="1.4"/>`
    : P.glasses === 'sun' ? `<rect x="20.4" y="31.6" width="10" height="7" rx="3" fill="${L}"/><rect x="33.6" y="31.6" width="10" height="7" rx="3" fill="${L}"/><path d="M30.4 34h3.2M20.4 33.5l-5.4 -1M43.6 33.5l5.4 -1" stroke="${L}" stroke-width="1.4"/><path d="M22 33.5l3 -1" stroke="#fff" stroke-width="1" opacity=".6"/>` : '';
  const face0 = `${eyes}<ellipse cx="21" cy="40.5" rx="2.6" ry="1.5" fill="#e8907a" opacity=".45"/><ellipse cx="43" cy="40.5" rx="2.6" ry="1.5" fill="#e8907a" opacity=".45"/>${beard}${P.beard === 'beard' && !opt.talk ? '' : mouth}${glasses}`;
  const face = faceT ? `<g transform="${faceT}">${face0}</g>` : face0;
  // rosto de dor: olhos espremidos (> <), boquinha aberta tremida
  // rosto de morto: olhos em X e boquinha reta
  if (mode === 'dead') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 96"><path d="M22.8 32.3l5.4 5.4M28.2 32.3l-5.4 5.4M35.8 32.3l5.4 5.4M41.2 32.3l-5.4 5.4" stroke="${L}" stroke-width="2" stroke-linecap="round"/><path d="M29 42.5h6" stroke="${L}" stroke-width="1.6" stroke-linecap="round"/></svg>`;
  if (mode === 'pain') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 96"><path d="M23 32.5l4.5 2.5l-4.5 2.5M41 32.5l-4.5 2.5l4.5 2.5" stroke="${L}" stroke-width="1.9" fill="none" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="21" cy="40.5" rx="2.8" ry="1.6" fill="#e8907a" opacity=".7"/><ellipse cx="43" cy="40.5" rx="2.8" ry="1.6" fill="#e8907a" opacity=".7"/><path d="M28.5 43q1 -2.6 2 0q1 -2.6 2 0q1 -2.6 2 0q1 -2.6 2 0" stroke="${L}" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>`;
  if (mode === 'face') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 96">${face}</svg>`;

  const i0 = p.length;
  if (dir === 2) { step[0] = step[0] * 1.6 + 3; step[1] = step[1] * 1.6 - 5; }
  // pezinhos
  if (P.boots) p.push(`<path d="M${20.5 + step[0]} 92v-9h10v9z" fill="${P.boots}" ${O}/><path d="M${33.5 + step[1]} 92v-9h10v9z" fill="${P.boots}" ${O}/><ellipse cx="${26 + step[0]}" cy="91" rx="6.5" ry="3.2" fill="${shade(P.boots, 0.75)}" ${O}/><ellipse cx="${38 + step[1]}" cy="91" rx="6.5" ry="3.2" fill="${shade(P.boots, 0.75)}" ${O}/>`);
  else p.push(`<ellipse cx="${26 + step[0]}" cy="90" rx="5.5" ry="3.5" fill="${L}"/><ellipse cx="${38 + step[1]}" cy="90" rx="5.5" ry="3.5" fill="${L}"/>`);
  // perninhas + short
  p.push(`<rect x="${24 + step[0]}" y="78" width="5" height="10" fill="${sk}" ${O}/><rect x="${35 + step[1]}" y="78" width="5" height="10" fill="${sk}" ${O}/>`);
  p.push(`<path d="M21 72h22v6q0 3 -3 3h-16q-3 0 -3 -3z" fill="${pc}" ${O}/>`);
  // tronco: trapézio isósceles com cantos arredondados (estampa recortada no formato)
  const T = torsoShape(), ty = T.y, sy = v => ty + (v - 52) * T.h / 24;
  const tq = roundedPoly([[32 - T.top / 2, ty], [32 + T.top / 2, ty], [32 + T.bot / 2, 76], [32 - T.bot / 2, 76]], T.r);
  p.push(`<defs><clipPath id="torso"><path d="${tq}"/></clipPath></defs><path d="${tq}" fill="${sc}"/>`);
  const inside = [];
  if (P.shirt === 'open') inside.push(`<rect x="29.5" y="${ty - 1}" width="5" height="${T.h + 2}" fill="${sk}"/><path d="M29.5 ${ty}V76M34.5 ${ty}V76" stroke="${L}" stroke-width="1.6"/>`);
  if (P.shirt === 'tank') inside.push(`<path d="M25 ${ty + 1}q7 6 14 0" stroke="${sk}" stroke-width="3" fill="none"/>`);
  if (P.shirt === 'striped') inside.push(`<path d="M0 ${sy(59)}h64M0 ${sy(65)}h64M0 ${sy(71)}h64" stroke="${shade(sc, 0.72)}" stroke-width="2.6"/>`);
  if (P.shirt === 'hawaii') inside.push([[26, 58, '#f2ede2'], [37, 61, '#e0a83a'], [29, 68, '#e0a83a'], [39, 70, '#f2ede2'], [23, 64, '#e8907a']].map(([x, y, c]) => `<circle cx="${x}" cy="${sy(y)}" r="2.2" fill="${c}"/><circle cx="${x}" cy="${sy(y)}" r=".8" fill="${shade(sc, 0.6)}"/>`).join(''));
  if (inside.length) p.push(`<g clip-path="url(#torso)">${inside.join('')}</g>`);
  p.push(`<path d="${tq}" fill="none" ${O}/>`);
  const dy = ty - 52; // colar e lenço acompanham o topo do tronco
  if (P.accessory === 'shells' && !back) p.push(`<g transform="translate(0 ${dy})"><path d="M24 53q8 7 16 0" stroke="#c4a27a" stroke-width="1.2" fill="none"/>` + [[25.5, 54.6], [28.6, 56.8], [32, 57.6], [35.4, 56.8], [38.5, 54.6]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6" fill="#f2ede2" ${O}/>`).join('') + '</g>');
  if (P.accessory === 'scarf') p.push(`<g transform="translate(0 ${dy})">` + (back ? `<path d="M23 52h18l-2 5h-14z" fill="#d0614a" ${O}/>` : `<path d="M22.5 51.5h19l-3 5h-13z" fill="#d0614a" ${O}/><path d="M36 55l4 9l-5 -2z" fill="#b84a3a" ${O}/>`) + '</g>');
  if (mode === 'full') p.push(`<circle cx="13" cy="63" r="4" fill="${P.gloves || sk}" ${O}/><circle cx="51" cy="63" r="4" fill="${P.gloves || sk}" ${O}/>`);
  // de lado o corpinho fica mais estreito
  if (dir === 2 || dir === 1) { const part = p.splice(i0).join(''); p.push(`<g transform="translate(32 0) scale(${dir === 2 ? 0.8 : 0.92} 1) translate(-32 0)">${part}</g>`); }
  // cabeça grande (formato escolhido)
  const headPath = {
    oval: `<ellipse cx="32" cy="33" rx="15.5" ry="19" fill="${sk}" ${O}/>`,
    square: `<rect x="14.5" y="16.5" width="35" height="35" rx="11" fill="${sk}" ${O}/>`,
    wide: `<ellipse cx="32" cy="35" rx="20" ry="16" fill="${sk}" ${O}/>`,
    small: `<circle cx="32" cy="37" r="14.5" fill="${sk}" ${O}/>`,
    pear: `<path d="M18 30q0 -14 14 -14q14 0 14 14q4 6 4 10q0 11 -18 11q-18 0 -18 -11q0 -4 4 -10z" fill="${sk}" ${O}/>`,
  }[P.head] || `<circle cx="32" cy="34" r="17.5" fill="${sk}" ${O}/>`;
  // de lado: cabelo aparece atrás da cabeça
  if ((dir === 1 || dir === 2 || dir === 3) && !['bald', 'mohawk'].includes(P.hair)) p.push(`<ellipse cx="${dir === 3 ? 44 : dir === 2 ? 20 : 17}" cy="32" rx="${dir === 2 ? 9 : 7}" ry="12" fill="${hc}" ${O}/>`);
  if (P.hair === 'long') p.push(`<path d="M13 34q0 -21 19 -21q19 0 19 21v18q-4 3 -8 0h-22q-4 3 -8 0z" fill="${hc}" ${O}/>`);
  if (P.hair === 'afro') p.push(`<circle cx="32" cy="27" r="23" fill="${hc}" ${O}/>`);
  p.push(headPath);
  if (back) {
    const bt = dir === 3 ? ' transform="translate(-4 0)"' : '';
    if (P.hair === 'mohawk') p.push(`<path d="M28 9h8l1 30h-10z" fill="${hc}" ${O}${bt}/>`);
    else if (P.hair !== 'bald') p.push(`<path d="M14.3 36q-1 -20 17.7 -20q18.7 0 17.7 20q-4 12 -17.7 12q-13.7 0 -17.7 -12z" fill="${hc}" ${O}${bt}/>`);
    if (P.hair === 'tied') p.push(`<circle cx="32" cy="14" r="5" fill="${hc}" ${O}/>`);
    if (P.hair === 'bun') p.push(`<circle cx="32" cy="12" r="7" fill="${hc}" ${O}/>`);
    if (P.hair === 'curly') p.push([18, 25, 32, 39, 46].map(x => `<circle cx="${x}" cy="${x === 32 ? 16 : 20}" r="5.5" fill="${hc}" ${O}/>`).join(''));
  } else {
    if (mode !== 'body') p.push(face);
    const H = {
      short: `<path d="M14.5 32q0 -15.5 17.5 -15.5q17.5 0 17.5 15.5q-6 -7 -17.5 -7q-11.5 0 -17.5 7z" fill="${hc}" ${O}/>`,
      long: `<path d="M14 36q0 -19.5 18 -19.5q18 0 18 19.5q-4 -10 -18 -11q-14 1 -18 11z" fill="${hc}" ${O}/>`,
      tied: `<circle cx="32" cy="13" r="5" fill="${hc}" ${O}/><path d="M14.5 31q0 -14.5 17.5 -14.5q17.5 0 17.5 14.5q-7 -6 -17.5 -6q-10.5 0 -17.5 6z" fill="${hc}" ${O}/>`,
      bald: '',
      fringe: `<path d="M14.5 31q0 -15.5 17.5 -15.5q17.5 0 17.5 15.5l-3.5 -4l-3 5l-3.5 -6l-3 5.5l-3.5 -6l-3 6l-3.5 -5.5l-3 5z" fill="${hc}" ${O}/>`,
      bun: `<circle cx="32" cy="11" r="7" fill="${hc}" ${O}/><path d="M14.5 31q0 -14.5 17.5 -14.5q17.5 0 17.5 14.5q-7 -6 -17.5 -6q-10.5 0 -17.5 6z" fill="${hc}" ${O}/>`,
      curly: [17, 23.5, 30, 36.5, 43, 47].map((x, i) => `<circle cx="${x}" cy="${[26, 20, 18, 18, 20, 26][i]}" r="5.4" fill="${hc}" ${O}/>`).join(''),
      afro: `<path d="M12 30q2 -16 20 -16q18 0 20 16q-6 -6 -20 -6q-14 0 -20 6z" fill="${hc}" ${O}/>`,
      mohawk: `<path d="M27.5 6h9l-1 22h-7z" fill="${hc}" ${O}/>`,
    };
    p.push(H[P.hair] ?? H.short);
  }
  // elmo por cima do cabelo (esconde o chapéu)
  if (P.helmet) { p.push(`<path d="M13 33q0 -20 19 -20q19 0 19 20z" fill="${P.helmet}" ${O}/><rect x="11.5" y="30.5" width="41" height="5" rx="2.5" fill="${shade(P.helmet, 0.78)}" ${O}/><path d="M32 13.5v17" stroke="${shade(P.helmet, 0.7)}" stroke-width="2"/>`); return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 96">${p.join('')}</svg>`; }
  if (P.hat === 'cap') p.push(back ? `<path d="M14.5 28q0 -12 17.5 -12q17.5 0 17.5 12z" fill="${sc}" ${O}/>` : `<path d="M14.5 28q0 -12 17.5 -12q17.5 0 17.5 12z" fill="${sc}" ${O}/><path d="M12 28h24q9 0 11 4h-35z" fill="${shade(sc, 0.8)}" ${O}/>`);
  if (P.hat === 'bandana') p.push(`<path d="M14.6 27q17.4 -8 34.8 0v4.4q-17.4 -7 -34.8 0z" fill="${sc}" ${O}/>` + (back ? `<path d="M30 28l-4 9l6 -3l6 3l-4 -9z" fill="${shade(sc, 0.8)}" ${O}/>` : ''));
  if (P.hat === 'beanie') p.push(`<path d="M15 29q0 -15 17 -15q17 0 17 15z" fill="${sc}" ${O}/><rect x="14" y="25.5" width="36" height="5.5" rx="2.5" fill="${shade(sc, 0.78)}" ${O}/><circle cx="32" cy="13" r="3.6" fill="#f2ede2" ${O}/>`);
  if (P.hat === 'flower') p.push(`<g transform="translate(${back ? 18 : 45} 21)">` + [0, 72, 144, 216, 288].map(a => `<circle cx="${Math.cos(a * Math.PI / 180) * 3.4}" cy="${Math.sin(a * Math.PI / 180) * 3.4}" r="2.8" fill="#f28aa8" ${O}/>`).join('') + `<circle r="2" fill="#f2d060"/></g>`);
  if (P.hat === 'straw') p.push(`<ellipse cx="32" cy="22" rx="24" ry="5" fill="#d8c08a" ${O}/><path d="M20 22q0 -12 12 -12q12 0 12 12z" fill="#e2cc98" ${O}/><path d="M20 19.5h24" stroke="#8a6a48" stroke-width="2.4"/>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 96">${p.join('')}</svg>`;
}

// mão separada (segue a arma)
export function handSvg(look) {
  const P = normalizeLook(look);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><circle cx="8" cy="8" r="5.5" fill="${P.gloves || P.skin}" stroke="${L}" stroke-width="1.6"/></svg>`;
}
