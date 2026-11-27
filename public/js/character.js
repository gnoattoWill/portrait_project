// Aparência de personagens (jogador e NPCs) desenhada em SVG a partir de opções.

export const LOOK_OPTIONS = {
  skin: { label: 'Pele', type: 'color', swatches: ['#ffe0c4', '#ffd8b0', '#f0b98a', '#d6955f', '#a8683c', '#7a4a28', '#b8e0a0', '#c8c0ff'] },
  hair: { label: 'Cabelo', type: 'choice', options: [['short', 'Curto'], ['spiky', 'Espetado'], ['long', 'Longo'], ['bun', 'Coque'], ['curly', 'Cacheado'], ['bald', 'Careca']] },
  hairColor: { label: 'Cor do cabelo', type: 'color', swatches: ['#2a1a10', '#6a3a1a', '#a86a2a', '#e8c060', '#e8e8e8', '#e84a6a', '#4a8ae8', '#4aac48'] },
  eyes: { label: 'Olhos', type: 'choice', options: [['round', 'Redondos'], ['happy', 'Felizes'], ['sleepy', 'Sonolentos'], ['big', 'Grandes']] },
  eyeColor: { label: 'Cor dos olhos', type: 'color', swatches: ['#222222', '#5a3a1a', '#2a6ae8', '#2a8a3a', '#8a2ae8'] },
  mouth: { label: 'Boca', type: 'choice', options: [['smile', 'Sorriso'], ['open', 'Aberta'], ['flat', 'Séria'], ['cat', 'Gatinho']] },
  shirt: { label: 'Camisa', type: 'choice', options: [['tee', 'Camiseta'], ['stripes', 'Listrada'], ['dress', 'Vestido'], ['overall', 'Macacão']] },
  shirtColor: { label: 'Cor da roupa', type: 'color', swatches: ['#f08a3a', '#e84a4a', '#4a8ae8', '#4aac48', '#ffd23a', '#a84ae8', '#ffffff', '#3a3a48'] },
  pantsColor: { label: 'Cor da calça', type: 'color', swatches: ['#3a4a8a', '#2a2a32', '#8a5a30', '#6a8a3a', '#c8c8d0', '#e88ab0'] },
  hat: { label: 'Chapéu', type: 'choice', options: [['none', 'Nenhum'], ['cap', 'Boné'], ['straw', 'Palha'], ['beanie', 'Gorro'], ['crown', 'Coroa'], ['flower', 'Flor']] },
  hatColor: { label: 'Cor do chapéu', type: 'color', swatches: ['#e84a4a', '#4a8ae8', '#ffd23a', '#4aac48', '#f4f4f4', '#3a3a48'] },
  extra: { label: 'Acessório', type: 'choice', options: [['none', 'Nenhum'], ['glasses', 'Óculos'], ['blush', 'Bochechas'], ['freckles', 'Sardas'], ['mustache', 'Bigode']] },
};

export const DEFAULT_LOOK = {
  skin: '#ffd8b0', hair: 'short', hairColor: '#6a3a1a', eyes: 'round', eyeColor: '#222222', mouth: 'smile',
  shirt: 'tee', shirtColor: '#f08a3a', pantsColor: '#3a4a8a', hat: 'none', hatColor: '#e84a4a', extra: 'blush',
};

export function normalizeLook(l) {
  const out = { ...DEFAULT_LOOK };
  if (l && typeof l === 'object') for (const k of Object.keys(DEFAULT_LOOK)) if (typeof l[k] === 'string') out[k] = l[k].slice(0, 20);
  return out;
}

export function randomLook(rnd = Math.random) {
  const l = {};
  for (const [k, o] of Object.entries(LOOK_OPTIONS)) {
    const arr = o.type === 'color' ? o.swatches : o.options.map(x => x[0]);
    l[k] = arr[Math.floor(rnd() * arr.length)];
  }
  if (rnd() < 0.6) l.hat = 'none';
  return l;
}

const KEY = 'cw.look';
export function loadLook() { try { return normalizeLook(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch { return { ...DEFAULT_LOOK }; } }
export function saveLook(l) { try { localStorage.setItem(KEY, JSON.stringify(l)); } catch {} }

function darken(hex, f = 0.75) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * f), g = Math.round(((n >> 8) & 255) * f), b = Math.round((n & 255) * f);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

// frame: 0 parado, 1/2 passos. back: costas.
export function lookSvg(look, frame = 0, back = false) {
  const L = normalizeLook(look);
  const leg = frame === 1 ? [-3, 3] : frame === 2 ? [3, -3] : [0, 0];
  const sk = L.skin, hc = L.hairColor, sc = L.shirtColor, pc = L.pantsColor;
  const p = [];
  // pernas e sapatos
  p.push(`<ellipse cx="${24 + leg[0]}" cy="90" rx="7" ry="5" fill="#5a3a2a"/><ellipse cx="${40 + leg[1]}" cy="90" rx="7" ry="5" fill="#5a3a2a"/>`);
  if (L.shirt !== 'dress') p.push(`<rect x="22" y="70" width="8" height="18" fill="${pc}"/><rect x="34" y="70" width="8" height="18" fill="${pc}"/>`);
  else p.push(`<rect x="23" y="78" width="6" height="10" fill="${sk}"/><rect x="35" y="78" width="6" height="10" fill="${sk}"/>`);
  // corpo
  if (L.shirt === 'dress') p.push(`<path d="M18 52q14 -6 28 0l8 30h-44z" fill="${sc}"/>`);
  else p.push(`<path d="M16 74q0 -26 16 -26q16 0 16 26z" fill="${sc}"/>`);
  if (L.shirt === 'stripes') p.push(`<path d="M17 62h30M16 69h32" stroke="#fff" stroke-width="3" opacity=".8"/>`);
  if (L.shirt === 'overall') p.push(`<path d="M22 58h20v16h-20z" fill="${pc}"/><path d="M24 50v10M40 50v10" stroke="${pc}" stroke-width="3"/><circle cx="25" cy="60" r="1.6" fill="#ffd84a"/><circle cx="39" cy="60" r="1.6" fill="#ffd84a"/>`);
  p.push(`<circle cx="14" cy="64" r="5" fill="${sk}"/><circle cx="50" cy="64" r="5" fill="${sk}"/>`);
  // cabelo de trás (longo)
  if (L.hair === 'long') p.push(`<path d="M8 30q0 -26 24 -26q24 0 24 26v26q-8 4 -14 -2h-20q-6 6 -14 2z" fill="${hc}"/>`);
  // cabeça
  p.push(`<circle cx="32" cy="30" r="22" fill="${sk}"/>`);
  if (back) {
    if (L.hair !== 'bald') p.push(`<circle cx="32" cy="29" r="22.5" fill="${hc}"/>`);
    if (L.hair === 'bun') p.push(`<circle cx="32" cy="8" r="8" fill="${hc}"/>`);
    if (L.hair === 'spiky') p.push(`<path d="M12 18l4 -14l8 8l8 -10l8 10l8 -8l4 14z" fill="${hc}"/>`);
    p.push(`<circle cx="11" cy="34" r="4" fill="${sk}"/><circle cx="53" cy="34" r="4" fill="${sk}"/>`);
  } else {
    // olhos
    const ec = L.eyeColor;
    if (L.eyes === 'happy') p.push(`<path d="M20 33q4 -6 8 0M36 33q4 -6 8 0" stroke="${ec}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`);
    else if (L.eyes === 'sleepy') p.push(`<path d="M20 32h8M36 32h8" stroke="${ec}" stroke-width="2.6" stroke-linecap="round"/><path d="M20 30q4 2 8 0M36 30q4 2 8 0" stroke="${ec}" stroke-width="1.2" fill="none"/>`);
    else {
      const r = L.eyes === 'big' ? [4.2, 6] : [3, 4.5];
      p.push(`<ellipse cx="24" cy="32" rx="${r[0]}" ry="${r[1]}" fill="${ec}"/><ellipse cx="40" cy="32" rx="${r[0]}" ry="${r[1]}" fill="${ec}"/><circle cx="25" cy="30.5" r="1.3" fill="#fff"/><circle cx="41" cy="30.5" r="1.3" fill="#fff"/>`);
    }
    if (L.extra === 'blush' || L.extra === 'none') p.push(`<ellipse cx="18" cy="40" rx="4" ry="2.5" fill="#ff9a9a" opacity="${L.extra === 'blush' ? 0.75 : 0.35}"/><ellipse cx="46" cy="40" rx="4" ry="2.5" fill="#ff9a9a" opacity="${L.extra === 'blush' ? 0.75 : 0.35}"/>`);
    if (L.extra === 'freckles') p.push(['17,38', '20,40', '15,41', '47,38', '44,40', '49,41'].map(c => `<circle cx="${c.split(',')[0]}" cy="${c.split(',')[1]}" r=".9" fill="${darken(sk, 0.6)}"/>`).join(''));
    // boca
    const mc = '#7a3a2a';
    if (L.mouth === 'open') p.push(`<path d="M27 41q5 7 10 0z" fill="${mc}"/>`);
    else if (L.mouth === 'flat') p.push(`<path d="M28 43h8" stroke="${mc}" stroke-width="2" stroke-linecap="round"/>`);
    else if (L.mouth === 'cat') p.push(`<path d="M27 41q2.5 3 5 0q2.5 3 5 0" stroke="${mc}" stroke-width="2" fill="none" stroke-linecap="round"/>`);
    else p.push(`<path d="M28 42q4 4 8 0" stroke="${mc}" stroke-width="2" fill="none" stroke-linecap="round"/>`);
    if (L.extra === 'mustache') p.push(`<path d="M22 39q5 -4 10 0q5 -4 10 0q-5 3 -10 0q-5 3 -10 0z" fill="${hc === '#e8e8e8' ? '#bbb' : hc}"/>`);
    if (L.extra === 'glasses') p.push(`<g fill="none" stroke="#2a2a32" stroke-width="2"><circle cx="24" cy="32" r="6.5"/><circle cx="40" cy="32" r="6.5"/><path d="M30.5 32h3M10 30l7.5 1M54 30l-7.5 1"/></g>`);
    // cabelo da frente
    const H = {
      short: `<path d="M10 28q2 -22 22 -22q20 0 22 22q-6 -10 -22 -10q-16 0 -22 10z" fill="${hc}"/>`,
      spiky: `<path d="M10 28l-2 -14l8 2l4 -12l8 8l6 -10l6 10l8 -8l2 12l8 -2l-4 14q-8 -10 -22 -10q-14 0 -22 10z" fill="${hc}"/>`,
      long: `<path d="M10 30q2 -24 22 -24q20 0 22 24q-4 -4 -8 -12q-6 6 -28 6q-4 2 -8 6z" fill="${hc}"/>`,
      bun: `<circle cx="32" cy="8" r="8" fill="${hc}"/><path d="M10 28q2 -22 22 -22q20 0 22 22q-8 -12 -22 -12q-14 0 -22 12z" fill="${hc}"/>`,
      curly: [12, 20, 28, 36, 44, 52].map((x, i) => `<circle cx="${x}" cy="${i % 2 ? 12 : 16}" r="8" fill="${hc}"/>`).join('') + `<circle cx="10" cy="24" r="6" fill="${hc}"/><circle cx="54" cy="24" r="6" fill="${hc}"/>`,
      bald: '',
    };
    p.push(L.hair in H ? H[L.hair] : H.short);
  }
  // chapéus
  const hc2 = L.hatColor;
  const HAT = {
    cap: back ? `<path d="M10 22q2 -18 22 -18q20 0 22 18z" fill="${hc2}"/>` : `<path d="M10 22q2 -18 22 -18q20 0 22 18z" fill="${hc2}"/><path d="M8 22h40q4 0 8 4h-48z" fill="${darken(hc2)}"/>`,
    straw: `<ellipse cx="32" cy="16" rx="30" ry="6" fill="#e8c870"/><path d="M16 16q0 -14 16 -14q16 0 16 14z" fill="#f0d488"/><path d="M16 14h32" stroke="${hc2}" stroke-width="4"/>`,
    beanie: `<path d="M9 24q0 -22 23 -22q23 0 23 22z" fill="${hc2}"/><rect x="8" y="20" width="48" height="7" rx="3" fill="${darken(hc2)}"/><circle cx="32" cy="2" r="4" fill="#fff"/>`,
    crown: `<path d="M14 18l2 -14l8 8l8 -10l8 10l8 -8l2 14z" fill="#ffd23a" stroke="#c89a1a" stroke-width="1.5"/><circle cx="32" cy="12" r="2.5" fill="#e84a4a"/>`,
    flower: back ? '' : `<g transform="translate(46 10)"><circle cx="0" cy="-5" r="4" fill="${hc2}"/><circle cx="5" cy="0" r="4" fill="${hc2}"/><circle cx="0" cy="5" r="4" fill="${hc2}"/><circle cx="-5" cy="0" r="4" fill="${hc2}"/><circle r="3" fill="#ffd84a"/></g>`,
  };
  if (HAT[L.hat]) p.push(HAT[L.hat]);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 96">${p.join('')}</svg>`;
}
