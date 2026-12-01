// Aparência de personagens (jogador e NPCs) — estilo praia, simples e plano.
// O rosto e as mãos podem ser gerados como camadas separadas (seguem a arma).

import { settings } from './settings.js';

const L = '#24323a';
const O = `stroke="${L}" stroke-width="1.6" stroke-linejoin="round"`;

export const LOOK_OPTIONS = {
  skin: { label: 'Pele', icon: '🖐️', type: 'color', swatches: ['#f6dcc4', '#f0d2b4', '#e0b48e', '#d2a27a', '#c99872', '#a8744e', '#8a5a3c', '#5e3c28'] },
  head: { label: 'Formato do rosto', icon: '🙂', type: 'choice', options: [['round', 'Redondo'], ['oval', 'Oval'], ['square', 'Quadrado'], ['wide', 'Largo'], ['small', 'Pequeno'], ['pear', 'Pera'], ['heart', 'Coração'], ['long', 'Comprido'], ['chubby', 'Bochechudo'], ['diamond', 'Losango']] },
  hair: { label: 'Cabelo', icon: '💇', type: 'choice', options: [['short', 'Curto'], ['fringe', 'Franja'], ['long', 'Longo'], ['tied', 'Preso'], ['bun', 'Coque'], ['curly', 'Cacheado'], ['afro', 'Black power'], ['mohawk', 'Moicano'], ['spiky', 'Espetado'], ['side', 'Topete de lado'], ['bob', 'Chanel'], ['ponytail', 'Rabo de cavalo'], ['pigtails', 'Maria-chiquinha'], ['braids', 'Tranças'], ['wavy', 'Ondulado'], ['buzz', 'Raspadinho'], ['bald', 'Careca']] },
  hairColor: { label: 'Cor do cabelo', icon: '🎨', type: 'color', swatches: ['#2a1e18', '#5e3c28', '#8a5a34', '#d6b26a', '#f0dca0', '#8a8a88', '#a8442e', '#c06aa8', '#3f6a8a'] },
  eyes: { label: 'Olhos', icon: '👀', type: 'choice', options: [['round', 'Redondos'], ['big', 'Grandes'], ['sparkle', 'Brilhantes'], ['lashes', 'Com cílios'], ['narrow', 'Puxados'], ['dot', 'Pontinhos'], ['half', 'Sonolentos'], ['happy', 'Felizes'], ['sleepy', 'Fechadinhos'], ['wink', 'Piscando']] },
  mouth: { label: 'Boca', icon: '👄', type: 'choice', options: [['smile', 'Sorriso'], ['grin', 'Sorrisão'], ['small', 'Pequena'], ['cat', 'Gatinho'], ['smirk', 'De lado'], ['teeth', 'Dentinho'], ['flat', 'Séria'], ['o', 'Surpresa'], ['tongue', 'Língua']] },
  nose: { label: 'Nariz', icon: '👃', type: 'choice', options: [['none', 'Sem nariz'], ['dot', 'Pontinho'], ['button', 'Botão'], ['round', 'Redondo'], ['pointy', 'Pontudo'], ['long', 'Comprido'], ['wide', 'Largo']] },
  ears: { label: 'Orelhas', icon: '👂', type: 'choice', options: [['round', 'Redondas'], ['small', 'Pequenas'], ['big', 'Grandes'], ['pointy', 'Pontudas (elfo)'], ['hidden', 'Escondidas']] },
  brows: { label: 'Sobrancelhas', icon: '〰️', type: 'choice', options: [['none', 'Sem sobrancelha'], ['thin', 'Finas'], ['thick', 'Grossas'], ['arched', 'Arqueadas'], ['stern', 'Sérias'], ['short', 'Curtinhas'], ['unibrow', 'Monocelha']] },
  tattoo: { label: 'Tatuagem no rosto', icon: '✒️', type: 'choice', options: [['none', 'Nenhuma'], ['star', 'Estrela'], ['heart', 'Coração'], ['stripes', 'Listras'], ['tear', 'Lágrima'], ['moon', 'Lua na testa'], ['dots', 'Pontinhos'], ['scar', 'Cicatriz'], ['freckles', 'Sardas']] },
  beard: { label: 'Barba', icon: '🧔', type: 'choice', options: [['none', 'Nenhuma'], ['mustache', 'Bigode'], ['goatee', 'Cavanhaque'], ['stubble', 'Por fazer'], ['beard', 'Barba cheia']] },
  // roupas: no jogador vêm do guarda-roupa (itens); nos NPCs e na criação, escolha livre
  shirt: { label: 'Roupa', icon: '👕', type: 'choice', cloth: true, options: [['tee', 'Camiseta'], ['tank', 'Regata'], ['polo', 'Polo'], ['open', 'Camisa aberta'], ['striped', 'Listrada'], ['hawaii', 'Floral'], ['hoodie', 'Moletom'], ['sweater', 'Suéter'], ['jersey', 'Camisa de time'], ['overalls', 'Jardineira'], ['none', 'Sem camisa']] },
  shirtColor: { label: 'Cor da roupa', icon: '🎨', type: 'color', cloth: true, swatches: ['#f2ede2', '#3f8fa0', '#2f6a8a', '#5e8f4c', '#d0614a', '#e0a83a', '#b06a9a', '#24323a'] },
  pants: { label: 'Calça', icon: '👖', type: 'choice', cloth: true, options: [['short', 'Short'], ['bermuda', 'Bermuda'], ['pants', 'Calça'], ['skirt', 'Saia']] },
  pantsColor: { label: 'Cor da calça', icon: '🩳', type: 'color', cloth: true, swatches: ['#24323a', '#3f6a8a', '#5e8f4c', '#d0614a', '#c4b08a', '#f2ede2'] },
  glasses: { label: 'Óculos', icon: '👓', type: 'choice', cloth: true, options: [['none', 'Nenhum'], ['round', 'Redondos'], ['square', 'Quadrados'], ['sun', 'Escuros'], ['heart', 'Coração'], ['monocle', 'Monóculo']] },
  hat: { label: 'Chapéu', icon: '🎩', type: 'choice', cloth: true, options: [['none', 'Nenhum'], ['cap', 'Boné'], ['straw', 'Chapéu de palha'], ['bandana', 'Bandana'], ['beanie', 'Gorro'], ['flower', 'Flor'], ['top', 'Cartola'], ['cowboy', 'Chapéu de vaqueiro'], ['beret', 'Boina'], ['headband', 'Faixa']] },
  hatColor: { label: 'Cor do chapéu', icon: '🎨', type: 'color', cloth: true, swatches: ['#d0614a', '#24323a', '#3f8fa0', '#e0a83a', '#5e8f4c', '#f2ede2', '#8a5a3c', '#b06a9a'] },
  accessory: { label: 'Acessório', icon: '📿', type: 'choice', cloth: true, options: [['none', 'Nenhum'], ['shells', 'Colar de conchas'], ['scarf', 'Lenço'], ['necklace', 'Corrente dourada'], ['bowtie', 'Gravata-borboleta'], ['tie', 'Gravata']] },
  hand: { label: 'Mão da espada', icon: '✋', type: 'choice', options: [['right', 'Destro (mão direita)'], ['left', 'Canhoto (mão esquerda)']] },
  voice: { label: 'Voz', icon: '🗣️', type: 'choice', options: [['mid', 'Média'], ['high', 'Aguda'], ['low', 'Grave'], ['squeak', 'Fininha'], ['robot', 'Robô'], ['none', 'Muda']] },
};
// comprimento da manga no braço (0 = sem manga, 1 = até a mão)
export const SLEEVE = { tank: 0, none: 0, hoodie: 0.85, sweater: 0.85, jersey: 0.3, overalls: 0.38 };
export const sleeveOf = shirt => SLEEVE[shirt] ?? 0.38;
// partes da roupa (itens do guarda-roupa): campo do visual, campo da cor e nome
export const CLOTH_SLOTS = { shirt: { color: 'shirtColor', name: 'Roupa' }, pants: { color: 'pantsColor', name: 'Calça' }, hat: { color: 'hatColor', name: 'Chapéu' }, glasses: { name: 'Óculos' }, accessory: { name: 'Acessório' } };

// peças de roupa como itens: "parte|estilo|cor" (óculos e acessórios sem cor)
export const clothKey = (slot, style, color = '') => `${slot}|${style}|${CLOTH_SLOTS[slot]?.color ? color : ''}`;
export const clothOf = (look, slot) => clothKey(slot, look[slot], look[CLOTH_SLOTS[slot]?.color] || '');
export function parseCloth(key) {
  const [slot, style, color] = String(key).split('|');
  const o = LOOK_OPTIONS[slot];
  if (!CLOTH_SLOTS[slot] || !o?.options.some(x => x[0] === style) || style === 'none') return null;
  return { slot, style, color: CLOTH_SLOTS[slot].color ? (/^#[0-9a-f]{6}$/i.test(color) ? color : DEFAULT_LOOK[CLOTH_SLOTS[slot].color]) : '' };
}
// veste a peça no visual
export function wearCloth(look, key) {
  const c = parseCloth(key); if (!c) return look;
  const out = { ...look, [c.slot]: c.style };
  if (CLOTH_SLOTS[c.slot].color) out[CLOTH_SLOTS[c.slot].color] = c.color;
  return out;
}
export const clothName = key => { const c = parseCloth(key); return c ? LOOK_OPTIONS[c.slot].options.find(x => x[0] === c.style)[1] : ''; };
// partes que dá para tirar (ficar sem): a calça não
export const CLOTH_REMOVABLE = { shirt: 'Sem camisa', hat: 'Sem chapéu', glasses: 'Sem óculos', accessory: 'Sem acessório' };

// expressões faciais (no lugar dos emotes): olhos, boca, sobrancelhas e extras
export const EXPRESSIONS = {
  happy: { name: 'Feliz', icon: '😊', eyes: 'happy', mouth: 'grin' },
  laugh: { name: 'Rindo', icon: '😆', eyes: 'happy', mouth: 'open', blush: true, keepEyes: true },
  love: { name: 'Apaixonado', icon: '😍', eyes: 'heart', mouth: 'smile', blush: true, keepEyes: true },
  wink: { name: 'Piscadinha', icon: '😉', eyes: ['round', 'happy'], mouth: 'grin' },
  smug: { name: 'Convencido', icon: '😏', eyes: 'half', mouth: 'smirk', brows: 'one' },
  tongue: { name: 'Língua', icon: '😜', eyes: ['happy', 'round'], mouth: 'tongue' },
  surprised: { name: 'Surpreso', icon: '😮', eyes: 'big', mouth: 'bigO', brows: 'up' },
  sad: { name: 'Triste', icon: '😢', eyes: 'round', mouth: 'frown', brows: 'sad' },
  cry: { name: 'Chorando', icon: '😭', eyes: 'closed', mouth: 'wavy', brows: 'sad', tears: true, keepEyes: true },
  angry: { name: 'Bravo', icon: '😠', eyes: 'round', mouth: 'gritted', brows: 'angry', vein: true },
  scared: { name: 'Assustado', icon: '😨', eyes: 'tiny', mouth: 'wavy', brows: 'sad', sweat: true },
  confused: { name: 'Confuso', icon: '😕', eyes: ['round', 'dot'], mouth: 'wavy', brows: 'one' },
  shy: { name: 'Envergonhado', icon: '😳', eyes: 'dot', mouth: 'small', blush: true, sweat: true },
  sleepy: { name: 'Com sono', icon: '😴', eyes: 'closed', mouth: 'o', zz: true, keepEyes: true },
  dizzy: { name: 'Tonto', icon: '😵', eyes: 'spiral', mouth: 'wavy', keepEyes: true },
  star: { name: 'Animado', icon: '🤩', eyes: 'star', mouth: 'open', keepEyes: true },
  whistle: { name: 'Assobiando', icon: '🎵', eyes: 'closed', mouth: 'o', notes: true, keepEyes: true },
  serious: { name: 'Sério', icon: '😐', eyes: 'line', mouth: 'flat', keepEyes: true },
};

export const DEFAULT_LOOK = { head: 'round', skin: '#e0b48e', hair: 'short', hairColor: '#2a1e18', eyes: 'round', mouth: 'smile', glasses: 'none', beard: 'none', shirt: 'tee', shirtColor: '#3f8fa0', pants: 'short', pantsColor: '#24323a', hat: 'none', hatColor: '#d0614a', accessory: 'none', nose: 'none', ears: 'hidden', brows: 'none', tattoo: 'none', hand: 'right', voice: 'mid' };

const valid = (k, v) => {
  const o = LOOK_OPTIONS[k];
  if (!o) return false;
  if (o.type === 'color') return /^#[0-9a-f]{6}$/i.test(v);
  return o.options.some(x => x[0] === v);
};

// peças de armadura visíveis (cores; vazias = sem peça). Não aparecem na personalização.
const GEAR_KEYS = ['helmet', 'gloves', 'boots'];
// posição e tamanho das partes do rosto (por personagem): [mín, máx, padrão, passo, nome]
export const FACE_DIMS = {
  eyes: { eyeY: [-5, 5, 0, 0.5, 'Altura'], eyeGap: [-4, 5, 0, 0.5, 'Distância entre eles'], eyeSize: [0.5, 1.8, 1, 0.05, 'Tamanho'] },
  brows: { browY: [-5, 4, 0, 0.5, 'Altura'], browGap: [-4, 5, 0, 0.5, 'Distância entre elas'], browSize: [0.5, 1.8, 1, 0.05, 'Tamanho'] },
  nose: { noseY: [-4, 5, 0, 0.5, 'Altura'], noseSize: [0.5, 2.2, 1, 0.05, 'Tamanho'] },
  mouth: { mouthY: [-4, 6, 0, 0.5, 'Altura'], mouthSize: [0.5, 2, 1, 0.05, 'Tamanho'] },
};
const NUM_LOOK = Object.assign({}, ...Object.values(FACE_DIMS));
export function normalizeLook(l) {
  const out = { ...DEFAULT_LOOK };
  if (l && typeof l === 'object') {
    for (const k of Object.keys(DEFAULT_LOOK)) if (typeof l[k] === 'string' && valid(k, l[k])) out[k] = l[k];
    for (const k of GEAR_KEYS) if (typeof l[k] === 'string' && /^#[0-9a-f]{6}$/i.test(l[k])) out[k] = l[k];
    for (const [k, [a, b]] of Object.entries(NUM_LOOK)) if (typeof l[k] === 'number' && isFinite(l[k])) out[k] = Math.max(a, Math.min(b, l[k]));
  }
  for (const [k, d] of Object.entries(NUM_LOOK)) if (!(k in out)) out[k] = d[2];
  return out;
}

// personagem novo: a primeira opção de cada item (e a primeira cor de cada paleta)
export function firstLook() {
  const l = {};
  for (const [k, o] of Object.entries(LOOK_OPTIONS)) l[k] = o.type === 'color' ? o.swatches[0] : o.options[0][0];
  return normalizeLook(l);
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
const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
// Medidas de todas as partes do corpo (Configurações → Animações → Corpo), encadeadas de baixo para cima:
// pés no chão → pernas → short → tronco → cabeça. Pernas mais longas sobem tudo o que está acima.
export function bodyShape() {
  const legLen = num(settings.legLength, 10), legW = num(settings.legWidth, 5), legGap = num(settings.legGap, 5.5);
  const footW = num(settings.footWidth, 5.5), footH = num(settings.footHeight, 3.5);
  const shortsW = num(settings.shortsWidth, 22), shortsH = num(settings.shortsHeight, 6);
  const legTop = 88 - legLen, shortsTop = legTop - shortsH, torsoBottom = shortsTop + 4;
  const top = num(settings.torsoTop, 20), bot = num(settings.torsoBottom, 26), h = num(settings.torsoHeight, 24);
  const r = Math.max(0, Math.min(num(settings.torsoRound, 4), h / 2 - 0.5, Math.min(top, bot) / 2 - 0.5));
  const y = torsoBottom - h;
  const head = { s: num(settings.headScale, 100) / 100, dy: y - 52 + num(settings.headOffsetY, 0) };
  const z = { feet: num(settings.zFeet, 1), legs: num(settings.zLegs, 2), shorts: num(settings.zShorts, 3), torso: num(settings.zTorso, 4), head: num(settings.zHead, 5) };
  return { legLen, legW, legGap, footW, footH, shortsW, shortsH, legTop, shortsTop, torsoBottom, top, bot, h, r, y, head, z };
}
// tronco: trapézio isósceles (top/bot = larguras em cima e embaixo; y = topo; r = arredondamento)
export function torsoShape() { const B = bodyShape(); return { top: B.top, bot: B.bot, h: B.h, r: B.r, y: B.y, bottom: B.torsoBottom }; }
export const torsoKey = () => JSON.stringify(bodyShape());
// a cabeça (e o rosto, que é uma camada separada) vão juntos: escala a partir do queixo e sobe com o tronco
export const headTransform = () => { const { s, dy } = bodyShape().head; return `translate(0 ${+dy.toFixed(2)}) translate(32 51) scale(${s}) translate(-32 -51)`; };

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
  // rosto: olhos, sobrancelhas (só nas expressões), boca, bochechas e extras (lágrimas, gota de suor...)
  const sw = (w = 1.8) => `stroke="${L}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"`;
  const eye = (cx, kind, side = 1) => {
    switch (kind) {
      case 'big': return `<circle cx="${cx}" cy="35" r="3.4" fill="${L}"/><circle cx="${cx + 1}" cy="33.8" r="1.2" fill="#fff"/><circle cx="${cx - 1}" cy="36.2" r=".5" fill="#fff"/>`;
      case 'happy': return `<path d="M${cx - 2.6} 36q2.6 -3.4 5.2 0" ${sw()}/>`;
      case 'sleepy': case 'closed': return `<path d="M${cx - 2.6} 34.6q2.6 2.4 5.2 0" ${sw()}/>`;
      case 'line': return `<path d="M${cx - 2.6} 35h5.2" ${sw()}/>`;
      case 'dot': return `<circle cx="${cx}" cy="35" r="1.5" fill="${L}"/>`;
      case 'lashes': return `<circle cx="${cx}" cy="35" r="2.6" fill="${L}"/><circle cx="${cx + 0.8}" cy="34.1" r=".9" fill="#fff"/><path d="M${cx + side * 2.2} 33.2l${side * 1.8} -1.4M${cx + side * 2.6} 34.6l${side * 2} -.4" ${sw(1.2)}/>`;
      case 'narrow': return `<path d="M${cx - 2.8} 35.4q2.8 -2.2 5.6 0q-2.8 1.2 -5.6 0z" fill="${L}" stroke="${L}" stroke-width="1" stroke-linejoin="round"/>`;
      case 'sparkle': return `<ellipse cx="${cx}" cy="35" rx="3" ry="3.6" fill="${L}"/><circle cx="${cx + 1}" cy="33.6" r="1.4" fill="#fff"/><circle cx="${cx - 1.1}" cy="36.6" r=".7" fill="#fff"/><path d="M${cx - 1.6} 37.8q1.6 .8 3.2 0" stroke="#6ab0e0" stroke-width=".9" fill="none"/>`;
      case 'half': return `<path d="M${cx - 2.6} 34.6h5.2" ${sw()}/><path d="M${cx - 2} 34.8a2 2 0 0 0 4 0z" fill="${L}"/>`;
      case 'heart': return `<path d="M${cx} 38.2l-2.8 -2.8a1.7 1.7 0 0 1 2.8 -2.2a1.7 1.7 0 0 1 2.8 2.2z" fill="#e0405a" stroke="${L}" stroke-width=".9" stroke-linejoin="round"/>`;
      case 'star': return `<path d="M${cx} 31.8l1 2.2l2.4 .3l-1.8 1.6l.5 2.4l-2.1 -1.2l-2.1 1.2l.5 -2.4l-1.8 -1.6l2.4 -.3z" fill="#f2c040" stroke="${L}" stroke-width=".9" stroke-linejoin="round"/>`;
      case 'tiny': return `<circle cx="${cx}" cy="35" r="2.4" fill="#fff" stroke="${L}" stroke-width="1"/><circle cx="${cx}" cy="35" r=".9" fill="${L}"/>`;
      case 'x': return `<path d="M${cx - 2} 33l4 4M${cx + 2} 33l-4 4" ${sw(1.7)}/>`;
      case 'spiral': return `<path d="M${cx} 35m-.6 0a.6 .6 0 1 1 1.2 0a1.4 1.4 0 1 1 -2.8 0a2.2 2.2 0 1 1 4.4 0" ${sw(1.1)}/>`;
      default: return `<circle cx="${cx}" cy="35" r="2.6" fill="${L}"/><circle cx="${cx + 0.8}" cy="34.1" r=".9" fill="#fff"/>`;
    }
  };
  const MOUTHS = {
    smile: `<path d="M29.5 41q2.5 2 5 0" ${sw(1.5)}/>`,
    grin: `<path d="M28.5 40.4q3.5 4.4 7 0z" fill="#fff" stroke="${L}" stroke-width="1.3" stroke-linejoin="round"/>`,
    flat: `<path d="M29.5 41.6h5" ${sw(1.5)}/>`,
    o: `<ellipse cx="32" cy="42" rx="1.5" ry="1.9" fill="${L}"/>`,
    bigO: `<ellipse cx="32" cy="42.4" rx="2.4" ry="3" fill="#8a3a32" stroke="${L}" stroke-width="1.3"/>`,
    tongue: `<path d="M29.5 41q2.5 2 5 0" ${sw(1.5)}/><path d="M31 42q1 2.4 2 0" fill="#e0614a"/>`,
    frown: `<path d="M29.3 42.6q2.7 -2.2 5.4 0" ${sw(1.5)}/>`,
    open: `<path d="M28.3 40.2q3.7 6.4 7.4 0z" fill="#8a3a32" stroke="${L}" stroke-width="1.3" stroke-linejoin="round"/><path d="M30 43.2q2 -1.4 4 0" fill="#e0614a"/>`,
    smirk: `<path d="M29.6 41.8q3 .4 5.2 -1.6" ${sw(1.5)}/>`,
    cat: `<path d="M29 40.8q1.5 1.8 3 0q1.5 1.8 3 0" ${sw(1.4)}/>`,
    teeth: `<path d="M29.5 41q2.5 2 5 0" ${sw(1.5)}/><rect x="30.6" y="41.6" width="2.8" height="2" fill="#fff" stroke="${L}" stroke-width=".8"/>`,
    small: `<path d="M31 41.6q1 .8 2 0" ${sw(1.4)}/>`,
    wavy: `<path d="M28.8 42q1 -1 2 0t2 0t2 0" ${sw(1.3)}/>`,
    gritted: `<rect x="28.6" y="40.4" width="6.8" height="3.4" rx="1.2" fill="#fff" stroke="${L}" stroke-width="1.2"/><path d="M28.8 42.1h6.4M31 40.6v3M33 40.6v3" stroke="${L}" stroke-width=".7"/>`,
    talk: `<ellipse cx="32" cy="42" rx="2.6" ry="2.2" fill="#8a3a32" stroke="${L}" stroke-width="1.3"/>`,
  };
  // sobrancelhas na cor do cabelo: dy > 0 levanta o lado de dentro (triste), < 0 abaixa (bravo)
  const brows = (kind) => {
    const c = `stroke="${hc === '#f0dca0' ? '#a8845a' : hc}" stroke-width="1.8" fill="none" stroke-linecap="round"`;
    if (kind === 'angry') return `<path d="M22 29.6l6 2M42 29.6l-6 2" ${c}/>`;
    if (kind === 'sad') return `<path d="M22 30.8l6 -1.8M42 30.8l-6 -1.8" ${c}/>`;
    if (kind === 'up') return `<path d="M22.4 29q3 -2 6 -.6M41.6 29q-3 -2 -6 -.6" ${c}/>`;
    if (kind === 'one') return `<path d="M22.4 30.4h5.6M41.6 28.4q-3 -1.6 -6 .2" ${c}/>`;
    // sobrancelhas do personagem (sem expressão)
    const c2 = w => c.replace('stroke-width="1.8"', `stroke-width="${w}"`);
    if (kind === 'thin') return `<path d="M22.4 30q3 -1.4 6 0M35.6 30q3 -1.4 6 0" ${c2(1.1)}/>`;
    if (kind === 'thick') return `<path d="M22 30.2q3.2 -2 6.6 -.4M35.4 29.8q3.4 -1.6 6.6 .4" ${c2(2.8)}/>`;
    if (kind === 'arched') return `<path d="M22.2 30.6q2.6 -3.6 6.2 -1M35.6 29.6q3.6 -2.6 6.2 1" ${c2(1.6)}/>`;
    if (kind === 'stern') return `<path d="M22.2 29.4l6.2 1.4M41.8 29.4l-6.2 1.4" ${c2(2.2)}/>`;
    if (kind === 'short') return `<path d="M24 30h3M37 30h3" ${c2(2.4)}/>`;
    if (kind === 'unibrow') return `<path d="M22 30.4q5 -2 10 -.2q5 -1.8 10 .2" ${c2(2.2)}/>`;
    return '';
  };
  // expressões (Configurações → menu de expressões): sobrescrevem olhos e boca do personagem
  const X = EXPRESSIONS[opt.expr] || null;
  let eyesK = [P.eyes, P.eyes];
  if (P.eyes === 'wink') eyesK = ['round', 'happy'];
  if (X?.eyes) eyesK = Array.isArray(X.eyes) ? X.eyes : [X.eyes, X.eyes];
  if (opt.blink && !X?.keepEyes) eyesK = ['closed', 'closed'];
  // posição e tamanho escolhidos na criação (cada olho cresce em volta do próprio centro)
  const ft2 = (svg, cx, cy, sc, dx, dy) => (sc === 1 && !dx && !dy) ? svg : `<g transform="translate(${+(cx + dx).toFixed(2)} ${+(cy + dy).toFixed(2)}) scale(${sc}) translate(${-cx} ${-cy})">${svg}</g>`;
  const eyes = ft2(eye(25.5, eyesK[0], -1), 25.5, 35, P.eyeSize, -P.eyeGap, P.eyeY) + ft2(eye(38.5, eyesK[1], 1), 38.5, 35, P.eyeSize, P.eyeGap, P.eyeY);
  const mouth = ft2(MOUTHS[opt.talk ? 'talk' : X?.mouth || P.mouth] || MOUTHS.smile, 32, 41.5, P.mouthSize, 0, P.mouthY);
  const blush = X?.blush ? `<ellipse cx="21" cy="40.3" rx="3.4" ry="1.9" fill="#e8607a" opacity=".55"/><ellipse cx="43" cy="40.3" rx="3.4" ry="1.9" fill="#e8607a" opacity=".55"/><path d="M19 39.6l1.4 -1.2M21 39.8l1.4 -1.2M41 39.8l1.4 -1.2M43 39.6l1.4 -1.2" stroke="#c8405a" stroke-width=".8"/>`
    : `<ellipse cx="21" cy="40.5" rx="2.6" ry="1.5" fill="#e8907a" opacity=".45"/><ellipse cx="43" cy="40.5" rx="2.6" ry="1.5" fill="#e8907a" opacity=".45"/>`;
  const extra = !X ? '' : (X.tears ? `<path d="M23.5 37.6q-1.6 4 0 6.4q1.6 -2.4 0 -6.4zM40.5 37.6q-1.6 4 0 6.4q1.6 -2.4 0 -6.4z" fill="#7ac0e8" stroke="#4a90c0" stroke-width=".8"/>` : '')
    + (X.sweat ? `<path d="M46 26q-2.4 3.4 0 5q2.4 -1.6 0 -5z" fill="#9ad0f0" stroke="#4a90c0" stroke-width=".8"/>` : '')
    + (X.vein ? `<path d="M43 22.5l2 2M45 22.5l-2 2M44 21.6v1.4M44 24.4v1.4" stroke="#d0302a" stroke-width="1.2" stroke-linecap="round"/>` : '')
    + (X.zz ? `<text x="44" y="24" font-size="7" font-family="sans-serif" font-weight="700" fill="${L}">z</text>` : '')
    + (X.notes ? `<path d="M46 22v-5l3 -1v5" stroke="${L}" stroke-width="1" fill="none"/><circle cx="45.2" cy="22.2" r="1.2" fill="${L}"/><circle cx="48.2" cy="21.2" r="1.2" fill="${L}"/>` : '');
  const beardSvg = P.beard === 'mustache' ? `<path d="M27 39.6q2.5 -1.8 5 0q2.5 -1.8 5 0q-2.5 2 -5 .7q-2.5 1.3 -5 -.7z" fill="${hc}" ${O}/>`
    : P.beard === 'beard' ? `<path d="M15.5 37q1 14 16.5 14q15.5 0 16.5 -14q-3 5 -6.5 5q-3 -2.6 -10 -2.6q-7 0 -10 2.6q-3.5 0 -6.5 -5z" fill="${hc}" ${O}/><path d="M29.5 43q2.5 1.5 5 0" stroke="${L}" stroke-width="1.3" fill="none"/>`
    : P.beard === 'goatee' ? `<path d="M29 44q3 5 6 0q-3 1.4 -6 0z" fill="${hc}" ${O}/>`
    : P.beard === 'stubble' ? `<path d="M17 40q2 10 15 11q13 -1 15 -11q-4 6 -15 6q-11 0 -15 -6z" fill="${hc}" opacity=".28"/>` : '';
  const G = (inner) => inner;
  const glasses = {
    round: `<circle cx="25.5" cy="35" r="4.4" fill="none" stroke="${L}" stroke-width="1.5"/><circle cx="38.5" cy="35" r="4.4" fill="none" stroke="${L}" stroke-width="1.5"/><path d="M29.9 35h4.2M21.1 34l-6 -1M42.9 34l6 -1" stroke="${L}" stroke-width="1.4"/>`,
    sun: `<rect x="20.4" y="31.6" width="10" height="7" rx="3" fill="${L}"/><rect x="33.6" y="31.6" width="10" height="7" rx="3" fill="${L}"/><path d="M30.4 34h3.2M20.4 33.5l-5.4 -1M43.6 33.5l5.4 -1" stroke="${L}" stroke-width="1.4"/><path d="M22 33.5l3 -1" stroke="#fff" stroke-width="1" opacity=".6"/>`,
    square: `<rect x="20.6" y="31.4" width="9.8" height="7.4" rx="1" fill="#cfe8f4" fill-opacity=".35" stroke="${L}" stroke-width="1.5"/><rect x="33.6" y="31.4" width="9.8" height="7.4" rx="1" fill="#cfe8f4" fill-opacity=".35" stroke="${L}" stroke-width="1.5"/><path d="M30.4 34h3.2M20.6 33.5l-5.6 -1M43.4 33.5l5.6 -1" stroke="${L}" stroke-width="1.4"/>`,
    heart: `<path d="M25.5 39.6l-4.6 -4.4a2.8 2.8 0 0 1 4.6 -3.4a2.8 2.8 0 0 1 4.6 3.4zM38.5 39.6l-4.6 -4.4a2.8 2.8 0 0 1 4.6 -3.4a2.8 2.8 0 0 1 4.6 3.4z" fill="#e0405a" fill-opacity=".75" stroke="${L}" stroke-width="1.3" stroke-linejoin="round"/><path d="M30 34h4M21 33.5l-6 -1M43 33.5l6 -1" stroke="${L}" stroke-width="1.3"/>`,
    monocle: `<circle cx="38.5" cy="35" r="4.6" fill="#cfe8f4" fill-opacity=".3" stroke="#b8822a" stroke-width="1.6"/><path d="M42.6 37.4q3 6 1 12" stroke="#b8822a" stroke-width="1" fill="none"/>`,
  }[P.glasses] || '';
  const nose = {
    dot: `<ellipse cx="32" cy="38.6" rx="1" ry=".8" fill="${shade(sk, 0.62)}"/>`,
    button: `<path d="M30.6 38.2q1.4 1.8 2.8 0" ${sw(1.2)}/>`,
    round: `<circle cx="32" cy="38.2" r="1.9" fill="${shade(sk, 0.9)}" stroke="${L}" stroke-width="1"/>`,
    pointy: `<path d="M32 34.6l1.8 4.4h-2.6" ${sw(1.2)}/>`,
    long: `<path d="M32 33.4q.4 4.4 1.6 5.6q-1 1 -2.6 .4" ${sw(1.2)}/>`,
    wide: `<path d="M29.4 38.4q1 1.4 2.6 .4q1.6 1 2.6 -.4" ${sw(1.2)}/>`,
  }[P.nose] || '';
  const noseT = ft2(nose, 32, 38.4, P.noseSize, 0, P.noseY);
  const TC = '#2f4a6a';
  const tattoo = {
    star: `<path d="M20.5 41.4l.8 1.6l1.8 .2l-1.3 1.2l.3 1.8l-1.6 -.9l-1.6 .9l.3 -1.8l-1.3 -1.2l1.8 -.2z" fill="${TC}"/>`,
    heart: `<path d="M43.5 45l-2.2 -2.1a1.3 1.3 0 0 1 2.2 -1.7a1.3 1.3 0 0 1 2.2 1.7z" fill="#c8405a"/>`,
    stripes: `<path d="M17.6 40.6l4.4 .8M17.8 42.6l4 .7M46.4 40.6l-4.4 .8M46.2 42.6l-4 .7" stroke="${TC}" stroke-width="1.1" stroke-linecap="round"/>`,
    tear: `<path d="M40 39.2q-1.2 2 0 3q1.2 -1 0 -3z" fill="${TC}"/>`,
    moon: `<path d="M32 22.4a3 3 0 1 0 2.6 4.4a2.4 2.4 0 1 1 -2.6 -4.4z" fill="${TC}"/>`,
    dots: `<circle cx="30" cy="25.4" r=".8" fill="${TC}"/><circle cx="32" cy="24.6" r=".8" fill="${TC}"/><circle cx="34" cy="25.4" r=".8" fill="${TC}"/>`,
    scar: `<path d="M40 30l-3.6 9M37 32l2 .8M38.4 35l2 .8" stroke="#b8705a" stroke-width="1.1" stroke-linecap="round"/>`,
    freckles: [[20, 40], [22, 41.4], [19.4, 42], [44, 40], [42, 41.4], [44.6, 42]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".55" fill="#9a5a3a"/>`).join(''),
  }[P.tattoo] || '';
  // sobrancelhas: as duas sobem/descem juntas, crescem e se afastam em volta de cada lado
  const bsvg = brows(X?.brows || P.brows);
  // afastar: metade esquerda vai para a esquerda e a direita para a direita (recortes em x = 32); monocelha não separa
  const browsSplit = !bsvg ? '' : P.browGap && P.brows !== 'unibrow' && !X?.brows
    ? `<defs><clipPath id="bl"><rect x="0" y="0" width="32" height="96"/></clipPath><clipPath id="br"><rect x="32" y="0" width="32" height="96"/></clipPath></defs><g clip-path="url(#bl)" transform="translate(${-P.browGap} 0)">${bsvg}</g><g clip-path="url(#br)" transform="translate(${P.browGap} 0)">${bsvg}</g>`
    : bsvg;
  const browsT = !bsvg ? '' : ft2(`<g>${browsSplit}</g>`, 32, 30, P.browSize, 0, P.browY);
  const face0 = G(`${tattoo}${browsT}${eyes}${noseT}${blush}${beardSvg}${P.beard === 'beard' && !opt.talk ? '' : mouth}${glasses}${extra}`);
  const face = faceT ? `<g transform="${faceT}">${face0}</g>` : face0;
  // rosto de dor: olhos espremidos (> <), boquinha aberta tremida
  // rosto de morto: olhos em X e boquinha reta
  const HT = headTransform(), wrapH = inner => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 96"><g transform="${HT}">${inner}</g></svg>`;
  if (mode === 'dead') return wrapH(`<path d="M22.8 32.3l5.4 5.4M28.2 32.3l-5.4 5.4M35.8 32.3l5.4 5.4M41.2 32.3l-5.4 5.4" stroke="${L}" stroke-width="2" stroke-linecap="round"/><path d="M29 42.5h6" stroke="${L}" stroke-width="1.6" stroke-linecap="round"/>`);
  if (mode === 'pain') return wrapH(`<path d="M23 32.5l4.5 2.5l-4.5 2.5M41 32.5l-4.5 2.5l4.5 2.5" stroke="${L}" stroke-width="1.9" fill="none" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="21" cy="40.5" rx="2.8" ry="1.6" fill="#e8907a" opacity=".7"/><ellipse cx="43" cy="40.5" rx="2.8" ry="1.6" fill="#e8907a" opacity=".7"/><path d="M28.5 43q1 -2.6 2 0q1 -2.6 2 0q1 -2.6 2 0q1 -2.6 2 0" stroke="${L}" stroke-width="1.4" fill="none" stroke-linecap="round"/>`);
  if (mode === 'face') return wrapH(face);

  // partes do corpo em camadas (ordem de desenho e medidas em Configurações → Animações → Corpo)
  const B = bodyShape(), layers = {};
  const lay = (k, svg) => { layers[k] = (layers[k] || '') + svg; };
  if (dir === 2) { step[0] = step[0] * 1.6 + 3; step[1] = step[1] * 1.6 - 5; }
  const lx = 32 - B.legGap, rx = 32 + B.legGap, f2 = v => +v.toFixed(2);
  // pezinhos (no chão: y = 90)
  const fl = lx - 0.5 + step[0], fr = rx + 0.5 + step[1];
  if (P.boots) lay('feet', [fl, fr].map(c => `<path d="M${f2(c - B.footW + 0.5)} 92v-9h${f2(B.footW * 2 - 1)}v9z" fill="${P.boots}" ${O}/><ellipse cx="${f2(c)}" cy="91" rx="${f2(B.footW + 1)}" ry="${f2(B.footH * 0.9)}" fill="${shade(P.boots, 0.75)}" ${O}/>`).join(''));
  else lay('feet', [fl, fr].map(c => `<ellipse cx="${f2(c)}" cy="90" rx="${B.footW}" ry="${B.footH}" fill="${L}"/>`).join(''));
  // perninhas (do short até os pés); de calça, as pernas são da cor da calça
  const legC = P.pants === 'pants' ? pc : sk;
  lay('legs', [lx + step[0], rx + step[1]].map(c => `<rect x="${f2(c - B.legW / 2)}" y="${f2(B.legTop)}" width="${B.legW}" height="${B.legLen}" fill="${legC}" ${O}/>` + (P.pants === 'pants' ? `<path d="M${f2(c - B.legW / 2)} ${f2(B.legTop + B.legLen - 1.6)}h${B.legW}" stroke="${shade(pc, 0.7)}" stroke-width="1.4"/>` : '')).join(''));
  // short / bermuda / calça (quadril) / saia
  { const W = B.shortsW, x0 = 32 - W / 2, t = B.shortsTop, H = B.shortsH + (P.pants === 'bermuda' ? 4 : 0);
    if (P.pants === 'skirt') lay('shorts', `<path d="M${f2(x0 + 1)} ${f2(t)}h${f2(W - 2)}l${f2(3.5)} ${f2(H + 5)}q0 1.5 -1.5 1.5h-${f2(W + 2)}q-1.5 0 -1.5 -1.5z" fill="${pc}" ${O}/><path d="M${f2(x0 + 6)} ${f2(t + 3)}l-1.5 ${f2(H + 3)}M32 ${f2(t + 3)}v${f2(H + 3)}M${f2(x0 + W - 6)} ${f2(t + 3)}l1.5 ${f2(H + 3)}" stroke="${shade(pc, 0.75)}" stroke-width="1.2"/>`);
    else lay('shorts', `<path d="M${f2(x0)} ${f2(t)}h${W}v${f2(H)}q0 3 -3 3h-${f2(Math.max(0, W - 6))}q-3 0 -3 -3z" fill="${pc}" ${O}/>` + (P.pants !== 'short' ? `<path d="M32 ${f2(t + 2)}v${f2(H)}" stroke="${shade(pc, 0.7)}" stroke-width="1.2"/>` : '')); }
  // tronco: trapézio isósceles com cantos arredondados; a roupa é desenhada dentro (recortada no formato)
  const T = torsoShape(), ty = T.y, tb = T.bottom, th = T.h, sy = v => ty + (v - 52) * th / 24;
  const tq = roundedPoly([[32 - T.top / 2, ty], [32 + T.top / 2, ty], [32 + T.bot / 2, tb], [32 - T.bot / 2, tb]], T.r);
  const shirt = P.shirt, dk = shade(sc, 0.72), ft = !back; // ft: detalhes que só aparecem de frente
  lay('torso', `<defs><clipPath id="torso"><path d="${tq}"/></clipPath></defs><path d="${tq}" fill="${shirt === 'none' ? sk : sc}"/>`);
  const inside = [];
  const neck = (w, d) => ft ? `<path d="M${32 - w} ${ty - 1}q${w} ${d} ${w * 2} 0z" fill="${sk}" stroke="${L}" stroke-width="1.2"/>` : '';
  if (shirt === 'none') inside.push(ft ? `<path d="M26 ${f2(sy(60))}q3 2 5 0M33 ${f2(sy(60))}q2 2 5 0" stroke="${shade(sk, 0.7)}" stroke-width="1.1" fill="none"/><circle cx="32" cy="${f2(sy(69))}" r=".8" fill="${shade(sk, 0.6)}"/>` : '');
  if (shirt === 'tee' || shirt === 'striped' || shirt === 'hawaii' || shirt === 'jersey') inside.push(neck(3.4, 3.6));
  if (shirt === 'tank') { // regata: ombros de fora, alças e decote em U (pele por baixo, camisa por cima)
    const y1 = ty + th * 0.32, sx0 = 32 - T.top / 2;
    inside.push(`<rect x="0" y="${ty - 1}" width="64" height="${f2(th * 0.32 + 1)}" fill="${sk}"/><path d="M0 ${f2(y1)}H${f2(32 - 5)}q5 ${ft ? 4.5 : 1.5} 10 0H64V${tb + 2}H0z" fill="${sc}" stroke="${L}" stroke-width="1.2"/><rect x="${f2(sx0 + 1.2)}" y="${ty - 1}" width="3" height="${f2(th * 0.32 + 1.6)}" fill="${sc}" stroke="${L}" stroke-width="1"/><rect x="${f2(32 + T.top / 2 - 4.2)}" y="${ty - 1}" width="3" height="${f2(th * 0.32 + 1.6)}" fill="${sc}" stroke="${L}" stroke-width="1"/>`);
  }
  if (shirt === 'polo') inside.push(ft ? `<path d="M27.5 ${ty - 1}l4.5 5l-3 2zM36.5 ${ty - 1}l-4.5 5l3 2z" fill="${shade(sc, 1.15)}" stroke="${L}" stroke-width="1.1" stroke-linejoin="round"/><path d="M32 ${ty + 4}v${f2(th * 0.3)}" stroke="${dk}" stroke-width="1.2"/><circle cx="32" cy="${f2(ty + 6.5)}" r=".8" fill="#f2ede2"/><circle cx="32" cy="${f2(ty + 9.5)}" r=".8" fill="#f2ede2"/>` : `<path d="M27 ${ty - 1}h10v2.4h-10z" fill="${shade(sc, 1.15)}" stroke="${L}" stroke-width="1.1"/>`);
  if (shirt === 'open') inside.push(`<rect x="29.5" y="${ty - 1}" width="5" height="${th + 2}" fill="${sk}"/><path d="M29.5 ${ty}V${tb}M34.5 ${ty}V${tb}" stroke="${L}" stroke-width="1.6"/>`);
  if (shirt === 'striped') inside.push(`<path d="M0 ${f2(sy(59))}h64M0 ${f2(sy(65))}h64M0 ${f2(sy(71))}h64" stroke="${dk}" stroke-width="2.6"/>`);
  if (shirt === 'hawaii') inside.push([[26, 58, '#f2ede2'], [37, 61, '#e0a83a'], [29, 68, '#e0a83a'], [39, 70, '#f2ede2'], [23, 64, '#e8907a']].map(([x, y, c]) => `<circle cx="${x}" cy="${f2(sy(y))}" r="2.2" fill="${c}"/><circle cx="${x}" cy="${f2(sy(y))}" r=".8" fill="${shade(sc, 0.6)}"/>`).join(''));
  if (shirt === 'hoodie') inside.push(`<path d="M0 ${tb - 3}h64v6h-64z" fill="${dk}"/>` + (ft ? `<path d="M25 ${f2(sy(66))}h14l2 ${f2(th * 0.22)}h-18z" fill="${dk}" stroke="${L}" stroke-width="1.1" stroke-linejoin="round"/><path d="M29.5 ${ty + 1}v6M34.5 ${ty + 1}v6" stroke="#f2ede2" stroke-width="1" stroke-linecap="round"/><path d="M26 ${ty - 1}q6 4 12 0" stroke="${dk}" stroke-width="2.4" fill="none"/>` : `<path d="M24 ${ty - 1}q8 9 16 0" fill="${dk}" stroke="${L}" stroke-width="1.1"/>`));
  if (shirt === 'sweater') inside.push(`<path d="M0 ${tb - 3}h64v6h-64z" fill="${dk}"/><path d="M0 ${tb - 3}h64" stroke="${L}" stroke-width=".8"/>` + (ft ? `<path d="M28 ${ty - 1}l4 7l4 -7z" fill="${sk}" stroke="${L}" stroke-width="1.1" stroke-linejoin="round"/>` : ''));
  if (shirt === 'jersey') inside.push(`<path d="M${f2(32 - T.bot / 2 + 1.5)} ${ty}V${tb}M${f2(32 + T.bot / 2 - 1.5)} ${ty}V${tb}" stroke="#f2ede2" stroke-width="2"/><text x="32" y="${f2(sy(69))}" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="${f2(Math.min(10, th * 0.4))}" fill="#f2ede2" stroke="${L}" stroke-width=".6">10</text>`);
  if (shirt === 'overalls') inside.push(`<path d="M25.5 ${f2(sy(62))}h13v${f2(tb - sy(62) + 2)}h-13z" fill="${pc}" stroke="${L}" stroke-width="1.1"/><path d="M26.5 ${ty - 1}l0 ${f2(sy(62) - ty + 1)}M37.5 ${ty - 1}l0 ${f2(sy(62) - ty + 1)}" stroke="${pc}" stroke-width="2.4"/>` + (ft ? `<circle cx="27.4" cy="${f2(sy(63.5))}" r=".9" fill="#e0a83a"/><circle cx="36.6" cy="${f2(sy(63.5))}" r=".9" fill="#e0a83a"/><rect x="29.5" y="${f2(sy(65))}" width="5" height="3.4" fill="none" stroke="${shade(pc, 0.7)}" stroke-width=".9"/>` : ''));
  if (inside.length) lay('torso', `<g clip-path="url(#torso)">${inside.join('')}</g>`);
  lay('torso', `<path d="${tq}" fill="none" ${O}/>`);
  const dy = ty - 52; // colar, lenço e gravata acompanham o topo do tronco
  const acc = {
    shells: ft ? `<path d="M24 53q8 7 16 0" stroke="#c4a27a" stroke-width="1.2" fill="none"/>` + [[25.5, 54.6], [28.6, 56.8], [32, 57.6], [35.4, 56.8], [38.5, 54.6]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6" fill="#f2ede2" ${O}/>`).join('') : '',
    scarf: back ? `<path d="M23 52h18l-2 5h-14z" fill="#d0614a" ${O}/>` : `<path d="M22.5 51.5h19l-3 5h-13z" fill="#d0614a" ${O}/><path d="M36 55l4 9l-5 -2z" fill="#b84a3a" ${O}/>`,
    necklace: ft ? `<path d="M25 52.6q7 8 14 0" stroke="#e0b030" stroke-width="1.4" fill="none"/><path d="M32 57.6l2 2.4l-2 2.4l-2 -2.4z" fill="#f2d060" stroke="${L}" stroke-width=".9"/>` : '',
    bowtie: ft ? `<path d="M32 54.6l-5 -2.6v5.4zM32 54.6l5 -2.6v5.4z" fill="#d0302a" stroke="${L}" stroke-width="1" stroke-linejoin="round"/><circle cx="32" cy="54.6" r="1.4" fill="#a8241e" stroke="${L}" stroke-width=".9"/>` : '',
    tie: ft ? `<path d="M30.4 52.4h3.2l-.6 2.4l2.2 12l-3.2 3l-3.2 -3l2.2 -12z" fill="#2f6a8a" stroke="${L}" stroke-width="1" stroke-linejoin="round"/><path d="M30.6 58l3 -2.4M30.2 62.4l3.6 -2.8" stroke="#8ac0e0" stroke-width=".8"/>` : '',
  }[P.accessory];
  if (acc) lay('torso', `<g transform="translate(0 ${f2(dy)})">${acc}</g>`);
  // modelo completo (criação de personagem, miniaturas): braços em curva do ombro até a mão, como no jogo
  if (mode === 'full') {
    const aw = num(settings.armWidth, 0.05) / 0.95 * 64, sl = sleeveOf(shirt), hy = ty + 16, sxo = Math.max(1, T.top / 2 - num(settings.armShoulderIn, 1.5)), syo = ty + num(settings.armShoulderDown, 3);
    const arm = side => { const x0 = 32 + side * sxo, x1 = 32 + side * 19.5, cx = (x0 + x1) / 2 + side * 1.5, cy = (syo + hy) / 2 + 2.5;
      const d = `M${f2(x0)} ${f2(syo)}Q${f2(cx)} ${f2(cy)} ${f2(x1)} ${f2(hy)}`;
      return `<path d="${d}" stroke="${L}" stroke-width="${f2(aw + 3.2)}" fill="none" stroke-linecap="round"/><path d="${d}" stroke="${P.gloves || sk}" stroke-width="${f2(aw)}" fill="none" stroke-linecap="round"/>`
        + (sl > 0 ? `<path d="${d}" pathLength="1" stroke-dasharray="${sl} 1" stroke="${sc}" stroke-width="${f2(aw)}" fill="none"/>` : '')
        + `<circle cx="${f2(x1)}" cy="${f2(hy)}" r="4" fill="${P.gloves || sk}" ${O}/>`; };
    lay('torso', arm(-1) + arm(1));
  }
  // de lado o corpinho fica mais estreito
  const nar = dir === 2 ? 0.8 : dir === 1 ? 0.92 : 1;
  if (nar !== 1) for (const k of ['feet', 'legs', 'shorts', 'torso']) if (layers[k]) layers[k] = `<g transform="translate(32 0) scale(${nar} 1) translate(-32 0)">${layers[k]}</g>`;
  // cabeça (cabelo, rosto e chapéu juntos), na escala e posição das configurações
  const i0 = p.length;
  const headPath = {
    oval: `<ellipse cx="32" cy="33" rx="15.5" ry="19" fill="${sk}" ${O}/>`,
    square: `<rect x="14.5" y="16.5" width="35" height="35" rx="11" fill="${sk}" ${O}/>`,
    wide: `<ellipse cx="32" cy="35" rx="20" ry="16" fill="${sk}" ${O}/>`,
    small: `<circle cx="32" cy="37" r="14.5" fill="${sk}" ${O}/>`,
    pear: `<path d="M18 30q0 -14 14 -14q14 0 14 14q4 6 4 10q0 11 -18 11q-18 0 -18 -11q0 -4 4 -10z" fill="${sk}" ${O}/>`,
    heart: `<path d="M14.5 30q0 -14 17.5 -14q17.5 0 17.5 14q0 12 -17.5 21.5q-17.5 -9.5 -17.5 -21.5z" fill="${sk}" ${O}/>`,
    long: `<ellipse cx="32" cy="32" rx="15" ry="20" fill="${sk}" ${O}/>`,
    chubby: `<path d="M15 31q0 -15 17 -15q17 0 17 15q4 4 3 9q-3 11 -20 11q-17 0 -20 -11q-1 -5 3 -9z" fill="${sk}" ${O}/>`,
    diamond: `<path d="M32 15.5q4 0 9 5l8 9q2 3 0 6q-6 12 -17 15.5q-11 -3.5 -17 -15.5q-2 -3 0 -6l8 -9q5 -5 9 -5z" fill="${sk}" ${O}/>`,
  }[P.head] || `<circle cx="32" cy="34" r="17.5" fill="${sk}" ${O}/>`;
  const hr = (d, extra = '') => `<path d="${d}" fill="${hc}" ${O}${extra}/>`;
  // o cabelo (e o chapéu) é desenhado para a cabeça redonda: nos outros formatos ele estica para cobrir a cabeça toda
  const FIT = { oval: [14, 15.5], square: [16.5, 17.5], wide: [19, 20], small: [22.5, 14.5], pear: [16, 18.5], heart: [16, 17.5], long: [12, 15], chubby: [16, 19], diamond: [15.5, 17] }[P.head];
  const fitT = FIT ? `translate(32 40) scale(${(FIT[1] / 17.5 * 1.03).toFixed(3)} ${((40 - FIT[0] + 0.8) / 23.5).toFixed(3)}) translate(-32 -40)` : '';
  const fit = svg => fitT && svg ? `<g transform="${fitT}">${svg}</g>` : svg;
  // cabelo de trás (o que cai atrás da cabeça): camada própria, atrás do tronco — de frente (sul), por cima dele
  const hb = [], LONG = ['long', 'bob', 'wavy', 'afro', 'braids', 'curly'].includes(P.hair);
  // orelhas: nos lados da cabeça (de lado, uma só no meio da cabeça; de costas na diagonal, a do lado para onde olha)
  const HW = { oval: 15.5, wide: 20, small: 14.5, pear: 18, long: 15, chubby: 18.5, diamond: 17 }[P.head] || 17.5, EY = P.head === 'small' ? 38 : 36.5;
  const earOne = (x, flip) => {
    const k = { small: 0.7, big: 1.35 }[P.ears] || 1, f = flip ? -1 : 1;
    if (P.ears === 'pointy') return `<path d="M${x} ${EY + 3}q${-4 * f} 0 ${-6 * f} -9q${4 * f} 1 ${6 * f} 4z" fill="${sk}" ${O}/>`;
    return `<ellipse cx="${x - 1.2 * f * k}" cy="${EY}" rx="${(3.2 * k).toFixed(2)}" ry="${(4 * k).toFixed(2)}" fill="${sk}" ${O}/><path d="M${x - 2 * f * k} ${EY - 1.6 * k}q${-1.4 * f * k} ${1.6 * k} 0 ${3.2 * k}" stroke="${shade(sk, 0.7)}" stroke-width="1" fill="none"/>`;
  };
  const hasEars = P.ears && P.ears !== 'hidden' && !P.helmet;
  // cabelo longo cobre as orelhas (ficam na camada de trás, antes do cabelo); curto: orelhas por cima
  if (hasEars && (dir === 0 || dir === 4)) (LONG ? hb : p).push(earOne(32 - HW + 0.6, false) + earOne(32 + HW - 0.6, true));
  // borda na cor da pele em volta da orelha (o cabelo curto não encosta direto nela)
  const earRing = x => `<ellipse cx="${x - 1.2 * ({ small: 0.7, big: 1.35 }[P.ears] || 1)}" cy="${EY}" rx="${(3.2 * ({ small: 0.7, big: 1.35 }[P.ears] || 1) + 1.6).toFixed(2)}" ry="${(4 * ({ small: 0.7, big: 1.35 }[P.ears] || 1) + 1.6).toFixed(2)}" fill="${sk}"/>`;
  // atrás da cabeça: partes do cabelo que caem atrás (longo, chanel, ondulado, tranças, maria-chiquinha, rabo)
  if (P.hair === 'long') hb.push(fit(hr('M13 34q0 -21 19 -21q19 0 19 21v18q-4 3 -8 0h-22q-4 3 -8 0z')));
  if (P.hair === 'bob') hb.push(fit(hr('M13 34q0 -21 19 -21q19 0 19 21v10q-4 2 -7 0v-6h-24v6q-3 2 -7 0z')));
  if (P.hair === 'wavy') hb.push(fit(hr('M13 34q0 -21 19 -21q19 0 19 21q2 6 -1 10q3 6 -2 10q-3 2 -6 0h-20q-3 2 -6 0q-5 -4 -2 -10q-3 -4 -1 -10z')));
  if (P.hair === 'afro') hb.push(fit(`<circle cx="32" cy="27" r="23" fill="${hc}" ${O}/>`));
  if (P.hair === 'pigtails') hb.push(fit(`<circle cx="11.5" cy="36" r="6.5" fill="${hc}" ${O}/><circle cx="52.5" cy="36" r="6.5" fill="${hc}" ${O}/><rect x="14.5" y="32.5" width="3" height="5" rx="1" fill="#d0614a" ${O}/><rect x="46.5" y="32.5" width="3" height="5" rx="1" fill="#d0614a" ${O}/>`));
  if (P.hair === 'braids') hb.push(fit([15, 49].map(x => [40, 46, 52, 58].map(y => `<ellipse cx="${x}" cy="${y}" rx="3.2" ry="3.6" fill="${hc}" ${O}/>`).join('') + `<rect x="${x - 2}" y="61" width="4" height="2.4" fill="#d0614a" ${O}/>`).join('')));
  if (P.hair === 'ponytail' && !back) hb.push(fit(hr(dir === 2 ? 'M14 28q-10 4 -8 20q4 -2 6 -8q2 -6 4 -8z' : 'M47 24q9 4 7 20q-4 -2 -5 -7q-1 -6 -4 -9z')));
  p.push(headPath);
  if (hasEars && dir === 2 && LONG) p.push(earOne(27, false)); // cabelo longo: a orelha fica embaixo do cabelo
  // de lado (leste/oeste e diagonais da frente): o cabelo de trás da cabeça fica DENTRO do contorno da cabeça
  // (antes era uma bola atrás da cabeça que aparecia para fora)
  if ((dir === 1 || dir === 2) && !['bald', 'mohawk'].includes(P.hair)) {
    p.push(`<defs><clipPath id="hd">${headPath}</clipPath></defs><g clip-path="url(#hd)"${P.hair === 'buzz' ? ' opacity=".55"' : ''}><ellipse cx="${dir === 2 ? 19 : 15}" cy="31" rx="${dir === 2 ? 13 : 8}" ry="17" fill="${hc}" stroke="${L}" stroke-width="1.6"/></g>${headPath.replace(/fill="[^"]*"/, 'fill="none"')}`);
  }
  // orelha na diagonal da frente: do lado de trás da cabeça (esquerda do desenho), por cima do cabelo
  if (hasEars && dir === 1 && !LONG) p.push(earRing(32 - HW + 0.6) + earOne(32 - HW + 0.6, false));
  const hairStart = p.length; // daqui até o chapéu: cabelo (e chapéu), ajustados ao formato da cabeça
  if (back) {
    const bt = ''; // de costas na diagonal o cabelo cobre a cabeça toda (antes era deslocado e aparecia uma faixa de pele)
    if (P.hair === 'mohawk') p.push(`<path d="M28 9h8l1 30h-10z" fill="${hc}" ${O}${bt}/>`);
    else if (P.hair === 'buzz') p.push(`<path d="M14.3 36q-1 -20 17.7 -20q18.7 0 17.7 20q-4 12 -17.7 12q-13.7 0 -17.7 -12z" fill="${hc}" opacity=".55"${bt}/>`);
    else if (P.hair === 'spiky') p.push(`<path d="M14.3 36q-1 -14 2 -18l3 2l2 -6l4 4l3 -7l3 6l4 -6l3 7l4 -4l2 6l3 -2q3 4 2 18q-4 12 -17.7 12q-13.7 0 -17.7 -12z" fill="${hc}" ${O}${bt}/>`);
    else if (['long', 'wavy', 'bob'].includes(P.hair)) { // cobre a cabeça; a parte que cai fica atrás do tronco
      hb.push(fit(hr({ long: 'M13.6 36q-1 -20 18.4 -20q19.4 0 18.4 20v17q-18.4 5 -36.8 0z', wavy: 'M13.6 36q-1 -20 18.4 -20q19.4 0 18.4 20q2 6 -1 10q3 5 -1 9q-17.4 4 -34.8 0q-4 -4 -1 -9q-3 -4 -1 -10z', bob: 'M14 36q-1 -20 18 -20q19 0 18 20v9q-18 4 -36 0z' }[P.hair])));
      p.push(`<path d="M14.3 36q-1 -20 17.7 -20q18.7 0 17.7 20q-4 12 -17.7 12q-13.7 0 -17.7 -12z" fill="${hc}" ${O}/>`);
    }
    else if (P.hair !== 'bald') p.push(`<path d="M14.3 36q-1 -20 17.7 -20q18.7 0 17.7 20q-4 12 -17.7 12q-13.7 0 -17.7 -12z" fill="${hc}" ${O}${bt}/>`);
    if (hasEars && dir === 3 && !LONG) p.push(earOne(32 - HW + 0.6, false)); // no jogo este desenho é espelhado: a orelha fica do lado para onde olha
    if (P.hair === 'tied') p.push(`<circle cx="32" cy="14" r="5" fill="${hc}" ${O}/>`);
    if (P.hair === 'bun') p.push(`<circle cx="32" cy="12" r="7" fill="${hc}" ${O}/>`);
    if (P.hair === 'ponytail') p.push(`<circle cx="32" cy="22" r="3.6" fill="#d0614a" ${O}/>` + hr('M29 24q-4 14 3 26q7 -12 3 -26z'));
    if (P.hair === 'curly') p.push([18, 25, 32, 39, 46].map(x => `<circle cx="${x}" cy="${x === 32 ? 16 : 20}" r="5.5" fill="${hc}" ${O}/>`).join(''));
  } else {
    if (mode !== 'body') { p.splice(hairStart, 0, face); }
    if (hasEars && dir === 2 && !LONG) p.splice(hairStart + (mode !== 'body' ? 1 : 0), 0, earRing(27) + earOne(27, false));
    const fringe = 'M14.5 31q0 -14.5 17.5 -14.5q17.5 0 17.5 14.5q-7 -6 -17.5 -6q-10.5 0 -17.5 6z';
    const H = {
      short: hr('M14.5 32q0 -15.5 17.5 -15.5q17.5 0 17.5 15.5q-6 -7 -17.5 -7q-11.5 0 -17.5 7z'),
      long: hr('M14 36q0 -19.5 18 -19.5q18 0 18 19.5q-4 -10 -18 -11q-14 1 -18 11z'),
      tied: `<circle cx="32" cy="13" r="5" fill="${hc}" ${O}/>` + hr(fringe),
      bald: '',
      fringe: hr('M14.5 31q0 -15.5 17.5 -15.5q17.5 0 17.5 15.5l-3.5 -4l-3 5l-3.5 -6l-3 5.5l-3.5 -6l-3 6l-3.5 -5.5l-3 5z'),
      bun: `<circle cx="32" cy="11" r="7" fill="${hc}" ${O}/>` + hr(fringe),
      curly: [17, 23.5, 30, 36.5, 43, 47].map((x, i) => `<circle cx="${x}" cy="${[26, 20, 18, 18, 20, 26][i]}" r="5.4" fill="${hc}" ${O}/>`).join(''),
      afro: hr('M12 30q2 -16 20 -16q18 0 20 16q-6 -6 -20 -6q-14 0 -20 6z'),
      mohawk: hr('M27.5 6h9l-1 22h-7z'),
      spiky: hr('M14.5 31l1 -9l4 3l1 -9l5 5l3 -9l3.5 8l4 -8l3 9l4.5 -5l1 9l4 -3l1 9q-6 -6 -17.5 -6q-11.5 0 -17.5 6z'),
      side: hr('M14.5 32q0 -16 18 -16q16 0 17 14q-8 -2 -13 -8q-6 7 -22 10z'),
      bob: hr('M14.5 33q0 -16.5 17.5 -16.5q17.5 0 17.5 16.5v1h-3q-3 -7 -14.5 -7q-11.5 0 -14.5 7h-3z'),
      ponytail: hr(fringe) + `<circle cx="${dir === 2 ? 15 : 47}" cy="24" r="2.6" fill="#d0614a" ${O}/>`,
      pigtails: hr('M14.5 31q0 -14.5 17.5 -14.5q17.5 0 17.5 14.5q-8 -5 -17.5 -5l-1 0q-9 0 -16.5 5z') + `<path d="M32 16.5v8" stroke="${shade(hc, 0.6)}" stroke-width="1.2"/>`,
      braids: hr('M14.5 31q0 -14.5 17.5 -14.5q17.5 0 17.5 14.5q-8 -5 -17.5 -5q-9.5 0 -17.5 5z') + `<path d="M32 16.5v8" stroke="${shade(hc, 0.6)}" stroke-width="1.2"/>`,
      wavy: hr('M14 35q0 -19 18 -19q18 0 18 19q-2 -4 -5 -5q-3 3 -6 -1q-4 3 -7 -1q-3 4 -7 1q-3 4 -6 1q-3 1 -5 5z'),
      buzz: `<path d="M15 31q0 -14.5 17 -14.5q17 0 17 14.5q-6 -5 -17 -5q-11 0 -17 5z" fill="${hc}" opacity=".55"/>`,
    };
    p.push(H[P.hair] ?? H.short);
  }
  // elmo por cima do cabelo (esconde o chapéu)
  const hcc = P.hatColor || sc;
  if (P.helmet) p.push(`<path d="M13 33q0 -20 19 -20q19 0 19 20z" fill="${P.helmet}" ${O}/><rect x="11.5" y="30.5" width="41" height="5" rx="2.5" fill="${shade(P.helmet, 0.78)}" ${O}/><path d="M32 13.5v17" stroke="${shade(P.helmet, 0.7)}" stroke-width="2"/>`);
  else {
    const HAT = {
      cap: back ? `<path d="M14.5 28q0 -12 17.5 -12q17.5 0 17.5 12z" fill="${hcc}" ${O}/>` : `<path d="M14.5 28q0 -12 17.5 -12q17.5 0 17.5 12z" fill="${hcc}" ${O}/><path d="M12 28h24q9 0 11 4h-35z" fill="${shade(hcc, 0.8)}" ${O}/>`,
      bandana: `<path d="M14.6 27q17.4 -8 34.8 0v4.4q-17.4 -7 -34.8 0z" fill="${hcc}" ${O}/>` + (back ? `<path d="M30 28l-4 9l6 -3l6 3l-4 -9z" fill="${shade(hcc, 0.8)}" ${O}/>` : ''),
      beanie: `<path d="M15 29q0 -15 17 -15q17 0 17 15z" fill="${hcc}" ${O}/><rect x="14" y="25.5" width="36" height="5.5" rx="2.5" fill="${shade(hcc, 0.78)}" ${O}/><circle cx="32" cy="13" r="3.6" fill="#f2ede2" ${O}/>`,
      flower: `<g transform="translate(${back ? 18 : 45} 21)">` + [0, 72, 144, 216, 288].map(a => `<circle cx="${(Math.cos(a * Math.PI / 180) * 3.4).toFixed(2)}" cy="${(Math.sin(a * Math.PI / 180) * 3.4).toFixed(2)}" r="2.8" fill="#f28aa8" ${O}/>`).join('') + `<circle r="2" fill="#f2d060"/></g>`,
      straw: `<ellipse cx="32" cy="22" rx="24" ry="5" fill="#d8c08a" ${O}/><path d="M20 22q0 -12 12 -12q12 0 12 12z" fill="#e2cc98" ${O}/><path d="M20 19.5h24" stroke="#8a6a48" stroke-width="2.4"/>`,
      top: `<ellipse cx="32" cy="21" rx="16" ry="3.6" fill="${hcc}" ${O}/><path d="M22 21v-16h20v16z" fill="${hcc}" ${O}/><path d="M22 16h20v3.4h-20z" fill="${shade(hcc, 1.4)}" ${O}/>`,
      cowboy: `<path d="M8 22q4 -3 8 1q16 4 32 0q4 -4 8 -1q-2 6 -12 6h-24q-10 0 -12 -6z" fill="${hcc}" ${O}/><path d="M19 23q0 -12 6 -13q4 2 7 0q3 2 7 0q6 1 6 13z" fill="${hcc}" ${O}/><path d="M19.5 20.5h25" stroke="${shade(hcc, 0.65)}" stroke-width="2.2"/>`,
      beret: `<path d="M13 25q2 -10 19 -10q16 0 19 8q-2 4 -19 4q-12 0 -19 -2z" fill="${hcc}" ${O}/><path d="M32 15v-3" stroke="${L}" stroke-width="2" stroke-linecap="round"/>`,
      headband: `<path d="M14.8 26q17.2 -6 34.4 0v3.6q-17.2 -6 -34.4 0z" fill="${hcc}" ${O}/>` + (back ? '' : `<path d="M20 24.4v3M44 24.4v3" stroke="#f2ede2" stroke-width="1.4"/>`),
    };
    if (HAT[P.hat]) p.push(HAT[P.hat]);
  }
  // rosto e orelha de lado ficam fora do ajuste (são do rosto, não do cabelo)
  { const keep = p.slice(hairStart, hairStart + (back ? 0 : (mode !== 'body' ? 1 : 0) + (hasEars && dir === 2 && !LONG ? 1 : 0)));
    const hair = p.splice(hairStart).slice(keep.length);
    p.push(...keep, fit(hair.join(''))); }
  layers.head = `<g transform="${headTransform()}">${p.splice(i0).join('')}</g>`;
  if (hb.length) layers.hairBack = `<g transform="${headTransform()}">${hb.join('')}</g>`;
  const Z = { ...B.z, hairBack: dir === 0 ? B.z.torso + 0.5 : B.z.torso - 0.5 }; // cabelo de trás: atrás do tronco; de frente (sul), por cima
  const order = ['feet', 'legs', 'shorts', 'torso', 'hairBack', 'head'].sort((a, b) => Z[a] - Z[b]);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 96">${p.join('')}${order.map(k => layers[k] || '').join('')}</svg>`;
}

// mão separada (segue a arma)
export function handSvg(look) {
  const P = normalizeLook(look);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><circle cx="8" cy="8" r="5.5" fill="${P.gloves || P.skin}" stroke="${L}" stroke-width="1.6"/></svg>`;
}
