// Aparência de personagens (jogador e NPCs) — estilo dark punk místico.
// Desenhado em SVG com traço de tinta; o rosto e as mãos podem ser gerados
// como camadas separadas para acompanhar a arma.

const INK = '#0e0b10';
const O = `stroke="${INK}" stroke-width="2.4" stroke-linejoin="miter" stroke-miterlimit="8"`;

export const LOOK_OPTIONS = {
  skin: { label: 'Pele', type: 'color', swatches: ['#d8d0d4', '#b8b0bc', '#9a96a8', '#a8c0a8', '#8a7a8a', '#c8a090', '#6a5a60', '#4a3a44'] },
  hair: { label: 'Cabelo', type: 'choice', options: [['mohawk', 'Moicano'], ['spikes', 'Espetado'], ['messy', 'Bagunçado'], ['long', 'Longo'], ['undercut', 'Raspado do lado'], ['bald', 'Careca']] },
  hairColor: { label: 'Cor do cabelo', type: 'color', swatches: ['#0e0b10', '#3a2440', '#8aff6a', '#c0102a', '#b06aff', '#d8d0c0', '#3ad0b0', '#ff6a2a'] },
  eyes: { label: 'Olhos', type: 'choice', options: [['hollow', 'Órbitas vazias'], ['glow', 'Brilhantes'], ['slit', 'De serpente'], ['angry', 'Furiosos'], ['stitched', 'Costurados']] },
  eyeColor: { label: 'Brilho dos olhos', type: 'color', swatches: ['#8aff6a', '#c0102a', '#b06aff', '#3ad0b0', '#ffd23a', '#d8d0c0'] },
  mouth: { label: 'Boca', type: 'choice', options: [['grin', 'Sorriso de dentes'], ['fangs', 'Presas'], ['sewn', 'Costurada'], ['scowl', 'Carranca'], ['smirk', 'Sorriso torto']] },
  shirt: { label: 'Roupa', type: 'choice', options: [['jacket', 'Jaqueta de tachas'], ['hoodie', 'Moletom rasgado'], ['robe', 'Manto místico'], ['straps', 'Tiras e fivelas'], ['tee', 'Camiseta rasgada']] },
  shirtColor: { label: 'Cor da roupa', type: 'color', swatches: ['#141018', '#2a2430', '#3a2440', '#4a0a14', '#1e2a1e', '#3a2a1a'] },
  pantsColor: { label: 'Cor da calça', type: 'color', swatches: ['#0e0b10', '#4a0a14', '#2a2a34', '#2e3a26', '#5a1a24', '#3a3440'] },
  hat: { label: 'Cabeça', type: 'choice', options: [['none', 'Nada'], ['hood', 'Capuz'], ['horns', 'Chifres'], ['spikecrown', 'Coroa de espinhos'], ['tophat', 'Cartola'], ['beanie', 'Gorro'], ['mask', 'Meia-máscara de caveira']] },
  hatColor: { label: 'Cor do acessório', type: 'color', swatches: ['#141018', '#2a2430', '#4a0a14', '#3a2440', '#d8d0c0', '#6a6470'] },
  extra: { label: 'Detalhe', type: 'choice', options: [['piercings', 'Piercings'], ['scar', 'Cicatriz'], ['warpaint', 'Pintura de guerra'], ['runes', 'Runas brilhantes'], ['chain', 'Corrente'], ['none', 'Nenhum']] },
};

export const DEFAULT_LOOK = {
  skin: '#b8b0bc', hair: 'mohawk', hairColor: '#8aff6a', eyes: 'hollow', eyeColor: '#8aff6a', mouth: 'grin',
  shirt: 'jacket', shirtColor: '#141018', pantsColor: '#4a0a14', hat: 'none', hatColor: '#141018', extra: 'piercings',
};

const valid = (k, v) => {
  const o = LOOK_OPTIONS[k];
  if (!o) return false;
  if (o.type === 'color') return /^#[0-9a-f]{6}$/i.test(v);
  return o.options.some(x => x[0] === v);
};

export function normalizeLook(l) {
  const out = { ...DEFAULT_LOOK };
  if (l && typeof l === 'object') for (const k of Object.keys(DEFAULT_LOOK)) if (typeof l[k] === 'string' && valid(k, l[k])) out[k] = l[k];
  return out;
}

export function randomLook(rnd = Math.random) {
  const l = {};
  for (const [k, o] of Object.entries(LOOK_OPTIONS)) {
    const arr = o.type === 'color' ? o.swatches : o.options.map(x => x[0]);
    l[k] = arr[Math.floor(rnd() * arr.length)];
  }
  if (rnd() < 0.5) l.hat = 'none';
  return l;
}

const KEY = 'cw.look';
export function loadLook() { try { return normalizeLook(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch { return { ...DEFAULT_LOOK }; } }
export function saveLook(l) { try { localStorage.setItem(KEY, JSON.stringify(l)); } catch {} }

function shade(hex, f = 0.7) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(v * f))));
  return '#' + ((1 << 24) | (c[0] << 16) | (c[1] << 8) | c[2]).toString(16).slice(1);
}
const glow = (cx, cy, r, c) => `<circle cx="${cx}" cy="${cy}" r="${r * 2}" fill="${c}" opacity=".25"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="${c}"/><circle cx="${cx - r * 0.35}" cy="${cy - r * 0.35}" r="${r * 0.35}" fill="#fff" opacity=".85"/>`;
const stud = (x, y) => `<path d="M${x} ${y - 2}l2 2l-2 2l-2 -2z" fill="#c8c0c8" stroke="${INK}" stroke-width=".8"/>`;

// mode: 'full' (tudo), 'body' (sem rosto e sem mãos), 'face' (só o rosto)
export function lookSvg(look, frame = 0, back = false, mode = 'full') {
  const L = normalizeLook(look);
  if (mode === 'face') back = false;
  const leg = frame === 1 ? [-3, 3] : frame === 2 ? [3, -3] : [0, 0];
  const sk = L.skin, hc = L.hairColor, sc = L.shirtColor, pc = L.pantsColor, ac = L.hatColor, ec = L.eyeColor;
  const p = [], face = [];

  // ---- rosto (camada própria) ----
  if (L.eyes === 'hollow') face.push(`<path d="M17 28l10 -1l-1 9l-8 0z" fill="${INK}"/><path d="M47 28l-10 -1l1 9l8 0z" fill="${INK}"/>` + glow(22, 32, 1.8, ec) + glow(42, 32, 1.8, ec));
  else if (L.eyes === 'glow') face.push(glow(22, 32, 3.6, ec) + glow(42, 32, 3.6, ec) + `<path d="M17 27l10 2M47 27l-10 2" stroke="${INK}" stroke-width="2.4"/>`);
  else if (L.eyes === 'slit') face.push(`<path d="M16 32q6 -6 12 0q-6 6 -12 0zM36 32q6 -6 12 0q-6 6 -12 0z" fill="${ec}" stroke="${INK}" stroke-width="1.6"/><path d="M22 28v8M42 28v8" stroke="${INK}" stroke-width="2"/>`);
  else if (L.eyes === 'stitched') face.push(`<path d="M17 32h10M37 32h10M19 29v6M22 29v6M25 29v6M39 29v6M42 29v6M45 29v6" stroke="${INK}" stroke-width="1.8"/>`);
  else face.push(`<path d="M16 26l12 4M48 26l-12 4" stroke="${INK}" stroke-width="3"/>` + glow(22, 33, 2.6, ec) + glow(42, 33, 2.6, ec));
  if (L.extra === 'warpaint') face.push(`<path d="M18 36l-2 10M22 37l0 9M42 37l0 9M46 36l2 10" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>`);
  if (L.extra === 'scar') face.push(`<path d="M38 18l10 22" stroke="#7a2a34" stroke-width="2.4"/><path d="M40 24l5 -2M42 29l5 -2M44 34l5 -2" stroke="#7a2a34" stroke-width="1.4"/>`);
  if (L.extra === 'runes') face.push(`<path d="M12 36v6M12 36l3 2M52 36v6M52 36l-3 2M32 14v6M29 17h6" stroke="${ec}" stroke-width="1.6" stroke-linecap="round"/>`);
  if (L.extra === 'piercings') face.push(`<circle cx="28" cy="44" r="1.6" fill="none" stroke="#c8c0c8" stroke-width="1.2"/><circle cx="47" cy="25" r="1.2" fill="#c8c0c8"/><circle cx="49" cy="27" r="1.2" fill="#c8c0c8"/><path d="M31 37l1 2" stroke="#c8c0c8" stroke-width="1.4"/>`);
  const mc = INK;
  if (L.mouth === 'grin') face.push(`<path d="M22 42h20l-3 5h-14z" fill="${INK}"/><path d="M23 42l2 3l2 -3l2 3l2 -3l2 3l2 -3l2 3l2 -3l2 3l1 -3" fill="#d8d0c0" stroke="${INK}" stroke-width=".8"/>`);
  else if (L.mouth === 'fangs') face.push(`<path d="M25 42q7 4 14 0" stroke="${mc}" stroke-width="2.2" fill="none"/><path d="M27 43l1.5 4l1.5 -3.4zM34 43.4l1.5 3.6l1.5 -4z" fill="#d8d0c0" stroke="${INK}" stroke-width=".8"/>`);
  else if (L.mouth === 'sewn') face.push(`<path d="M24 43h16M26 40v6M30 40v6M34 40v6M38 40v6" stroke="${mc}" stroke-width="1.8"/>`);
  else if (L.mouth === 'scowl') face.push(`<path d="M25 45q7 -5 14 0" stroke="${mc}" stroke-width="2.4" fill="none"/>`);
  else face.push(`<path d="M25 43l12 -1l3 -3" stroke="${mc}" stroke-width="2.2" fill="none"/>`);
  if (L.hat === 'mask') face.push(`<path d="M13 22h38v14l-6 6h-26l-6 -6z" fill="${ac === '#141018' ? '#d8d0c0' : ac}" ${O}/><path d="M17 28l10 -1l-1 9l-8 0zM47 28l-10 -1l1 9l8 0z" fill="${INK}"/>` + glow(22, 32, 1.6, ec) + glow(42, 32, 1.6, ec) + `<path d="M31 37l1 3l1 -3" fill="${INK}"/>`);
  if (mode === 'face') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 96">${face.join('')}</svg>`;

  // ---- corpo ----
  for (const [x, dx] of [[24, leg[0]], [40, leg[1]]]) p.push(`<path d="M${x - 7 + dx} 94v-8l2 -4h10l2 4v8z" fill="#141018" ${O}/><path d="M${x - 5 + dx} 87h10" stroke="#6a6470" stroke-width="1.2"/>`);
  p.push(`<path d="M21 84v-14h9v14zM34 84v-14h9v14z" fill="${pc}" ${O}/>`);
  if (pc === '#4a0a14' || pc === '#5a1a24') p.push(`<path d="M21 74h9M34 74h9M25 70v14M38 70v14" stroke="${INK}" stroke-width="1" opacity=".6"/>`);
  if (L.shirt === 'robe') {
    p.push(`<path d="M14 88l4 -36l14 -4l14 4l4 36z" fill="${sc}" ${O}/><path d="M32 50v38" stroke="${INK}" stroke-width="1.6"/><path d="M26 60l6 6l6 -6" stroke="${ec}" stroke-width="1.6" fill="none"/>`);
  } else {
    p.push(`<path d="M14 74l2 -18l8 -6h16l8 6l2 18z" fill="${sc}" ${O}/>`);
    if (L.shirt === 'jacket') p.push(`<path d="M32 50l-6 10l6 14M32 50l6 10l-6 14" stroke="${INK}" stroke-width="1.6" fill="none"/>` + stud(20, 58) + stud(44, 58) + stud(18, 66) + stud(46, 66) + stud(24, 52) + stud(40, 52));
    if (L.shirt === 'hoodie') p.push(`<path d="M22 50q10 10 20 0" stroke="${INK}" stroke-width="1.6" fill="none"/><path d="M27 58v6M37 58v6" stroke="#c8c0c8" stroke-width="1.4"/><path d="M18 70l4 -3l2 4" stroke="${INK}" stroke-width="1.2" fill="none"/>`);
    if (L.shirt === 'straps') p.push(`<path d="M18 54l28 18M46 54l-28 18" stroke="${INK}" stroke-width="3"/><rect x="29" y="60" width="6" height="5" fill="#c8c0c8" stroke="${INK}" stroke-width="1"/>`);
    if (L.shirt === 'tee') p.push(`<path d="M22 64l4 4l-2 4M40 60l3 5" stroke="${INK}" stroke-width="1.4" fill="none"/><circle cx="32" cy="60" r="4" fill="none" stroke="#d8d0c0" stroke-width="1.6"/><path d="M30 59h1M33 59h1" stroke="#d8d0c0" stroke-width="1.4"/>`);
  }
  if (L.extra === 'chain') p.push(`<path d="M22 52q10 10 20 0" stroke="#a8a0a8" stroke-width="2" fill="none" stroke-dasharray="3 1.5"/><path d="M32 57l-3 5h6z" fill="#a8a0a8" stroke="${INK}" stroke-width=".8"/>`);
  if (mode === 'full') p.push(`<circle cx="13" cy="64" r="5" fill="${sk}" ${O}/><circle cx="51" cy="64" r="5" fill="${sk}" ${O}/>`);
  if (L.hair === 'long') p.push(`<path d="M8 30l2 -16l22 -10l22 10l2 16l2 28l-8 -4l-4 6l-6 -6h-16l-6 6l-4 -6l-8 4z" fill="${hc}" ${O}/>`);
  if (L.hat === 'hood' && !back) p.push(`<path d="M6 54l2 -32l24 -18l24 18l2 32l-10 -6h-32z" fill="${ac}" ${O}/>`);
  p.push(`<path d="M11 30l3 -14l18 -8l18 8l3 14l-3 14l-8 7h-20l-8 -7z" fill="${sk}" ${O}/>`);
  if (back) {
    if (L.hair === 'mohawk') p.push(`<path d="M27 46l-1 -36l2 -10l4 6l4 -8l2 12l-1 36z" fill="${hc}" ${O}/><path d="M16 20l4 4M48 20l-4 4M14 30l4 2M50 30l-4 2" stroke="${shade(sk, 0.75)}" stroke-width="2"/>`);
    else if (L.hair === 'undercut') p.push(`<path d="M14 22l18 -14l18 14l-2 14h-32z" fill="${hc}" ${O}/>`);
    else if (L.hair !== 'bald') p.push(`<path d="M11 32l3 -16l18 -8l18 8l3 16l-6 10h-30z" fill="${hc}" ${O}/>`);
    if (L.hair === 'spikes') p.push(`<path d="M10 20l6 -16l6 8l6 -12l6 10l6 -10l6 10l6 -6l2 16z" fill="${hc}" ${O}/>`);
    if (L.hat === 'hood') p.push(`<path d="M6 54l2 -32l24 -18l24 18l2 32z" fill="${ac}" ${O}/>`);
  } else {
    if (mode !== 'body') p.push(...face);
    const H = {
      mohawk: `<path d="M25 16l3 -16l4 8l4 -10l3 18z" fill="${hc}" ${O}/><path d="M14 22l4 -4M50 22l-4 -4" stroke="${shade(sk, 0.75)}" stroke-width="2"/>`,
      spikes: `<path d="M10 26l2 -14l6 2l2 -12l7 8l5 -10l5 10l7 -8l2 12l6 -2l2 14l-8 -8l-14 -2l-14 2z" fill="${hc}" ${O}/>`,
      messy: `<path d="M10 28l2 -14l10 -8l12 -2l12 4l8 10l0 10l-6 -8l-6 4l-4 -6l-6 6l-6 -6l-6 6l-4 -4z" fill="${hc}" ${O}/>`,
      long: `<path d="M10 30l2 -16l20 -10l20 10l2 16l-6 -6l-4 6l-12 -8l-12 8l-4 -6z" fill="${hc}" ${O}/>`,
      undercut: `<path d="M14 24l4 -12l14 -6l18 6l4 16l-10 -6l-20 -2z" fill="${hc}" ${O}/><path d="M12 30l3 -6" stroke="${shade(sk, 0.75)}" stroke-width="2"/>`,
      bald: `<path d="M24 14l4 4M36 12l2 5" stroke="${shade(sk, 0.75)}" stroke-width="1.4"/>`,
    };
    p.push(L.hair in H ? H[L.hair] : H.mohawk);
  }
  const HAT = {
    hood: `<path d="M8 26l4 -12l20 -10l20 10l4 12l-6 -8l-18 -4l-18 4z" fill="${ac}" ${O}/>`,
    horns: `<path d="M14 18l-8 -10l-2 -8l8 6l6 8zM50 18l8 -10l2 -8l-8 6l-6 8z" fill="${ac === '#141018' ? '#2a2026' : ac}" ${O}/>`,
    spikecrown: `<path d="M12 18l2 -12l5 8l4 -12l5 10l4 -12l4 12l5 -10l4 12l5 -8l2 12z" fill="${ac === '#141018' ? '#3a3440' : ac}" ${O}/>` + glow(32, 14, 1.8, ec),
    tophat: `<path d="M8 16h48l-4 4h-40z" fill="${ac}" ${O}/><path d="M18 16v-16h28v16z" fill="${ac}" ${O}/><path d="M18 12h28" stroke="#c0102a" stroke-width="3"/>`,
    beanie: `<path d="M10 22l4 -14l18 -8l18 8l4 14z" fill="${ac}" ${O}/><path d="M10 22h44v5h-44z" fill="${shade(ac === '#141018' ? '#3a3440' : ac, 0.8)}" ${O}/>` + stud(24, 14) + stud(40, 14),
  };
  if (HAT[L.hat] && !(back && L.hat === 'hood')) p.push(HAT[L.hat]);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 96">${p.join('')}</svg>`;
}

// mão separada (segue a arma): luva sem dedos com tacha
export function handSvg(look) {
  const L = normalizeLook(look);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path d="M3 9l1 -5l4 -2l4 2l1 5l-2 4h-6z" fill="${L.skin}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="miter"/><path d="M3 10h10v4h-10z" fill="#141018" stroke="${INK}" stroke-width="1.2"/><circle cx="8" cy="12" r="1" fill="#c8c0c8"/></svg>`;
}
