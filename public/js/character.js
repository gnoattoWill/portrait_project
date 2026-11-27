// Aparência de personagens (jogador e NPCs) desenhada em SVG a partir de opções.

export const LOOK_OPTIONS = {
  skin: { label: 'Pele', type: 'color', swatches: ['#f4ecf4', '#e8dcef', '#f0d8d8', '#cfe8d8', '#c8c0e0', '#9a8aa8', '#a8786a', '#6a4a52'] },
  hair: { label: 'Cabelo', type: 'choice', options: [['short', 'Curto'], ['spiky', 'Espetado'], ['long', 'Longo'], ['bun', 'Coque'], ['curly', 'Cacheado'], ['twin', 'Maria-chiquinha'], ['bald', 'Careca']] },
  hairColor: { label: 'Cor do cabelo', type: 'color', swatches: ['#141018', '#2a1f3d', '#5b3a7a', '#e85a9a', '#f5b8d8', '#e8e8f0', '#b0203a', '#2a5a6a'] },
  eyes: { label: 'Olhos', type: 'choice', options: [['round', 'Redondos'], ['lashes', 'Com cílios'], ['happy', 'Felizes'], ['sleepy', 'Sonolentos'], ['big', 'Grandes'], ['spiral', 'Espiral']] },
  eyeColor: { label: 'Cor dos olhos', type: 'color', swatches: ['#141018', '#b0203a', '#7a4fa0', '#2a8a8a', '#e85a9a'] },
  mouth: { label: 'Boca', type: 'choice', options: [['fang', 'Presinha'], ['smile', 'Sorriso'], ['open', 'Aberta'], ['flat', 'Séria'], ['cat', 'Gatinho'], ['stitched', 'Costurada']] },
  shirt: { label: 'Roupa', type: 'choice', options: [['tee', 'Camiseta'], ['stripes', 'Listrada'], ['dress', 'Vestido'], ['overall', 'Macacão'], ['cape', 'Capa']] },
  shirtColor: { label: 'Cor da roupa', type: 'color', swatches: ['#1e1628', '#3b2a52', '#5b3a7a', '#6a1a2e', '#b0203a', '#e85a9a', '#2a5a6a', '#efe6d8'] },
  pantsColor: { label: 'Cor da calça/meia', type: 'color', swatches: ['#141018', '#2a1f3d', '#6a1a2e', '#f5b8d8', '#5a546a', '#efe6d8'] },
  hat: { label: 'Cabeça', type: 'choice', options: [['none', 'Nada'], ['bow', 'Laço'], ['witch', 'Chapéu de bruxa'], ['horns', 'Chifrinhos'], ['ears', 'Orelhinhas'], ['crown', 'Coroa'], ['flower', 'Rosa'], ['beanie', 'Gorro'], ['cap', 'Boné'], ['straw', 'Palha']] },
  hatColor: { label: 'Cor do acessório de cabeça', type: 'color', swatches: ['#141018', '#e85a9a', '#b0203a', '#5b3a7a', '#f5b8d8', '#efe6d8'] },
  extra: { label: 'Detalhe', type: 'choice', options: [['blush', 'Bochechas'], ['stitches', 'Pontos'], ['bandage', 'Curativo'], ['eyepatch', 'Tapa-olho'], ['glasses', 'Óculos'], ['freckles', 'Sardas'], ['mustache', 'Bigode'], ['none', 'Nenhum']] },
};

export const DEFAULT_LOOK = {
  skin: '#e8dcef', hair: 'twin', hairColor: '#141018', eyes: 'lashes', eyeColor: '#7a4fa0', mouth: 'fang',
  shirt: 'dress', shirtColor: '#1e1628', pantsColor: '#f5b8d8', hat: 'bow', hatColor: '#e85a9a', extra: 'blush',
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
// mode: 'full' (tudo), 'body' (sem rosto e sem mãos — usados como camadas separadas), 'face' (só o rosto)
export function lookSvg(look, frame = 0, back = false, mode = 'full') {
  const L = normalizeLook(look);
  const leg = frame === 1 ? [-3, 3] : frame === 2 ? [3, -3] : [0, 0];
  const sk = L.skin, hc = L.hairColor, sc = L.shirtColor, pc = L.pantsColor;
  const p = [], face = [];
  if (mode === 'face') back = false;
  // pernas e sapatos
  p.push(`<ellipse cx="${24 + leg[0]}" cy="90" rx="7" ry="5" fill="#141018"/><ellipse cx="${40 + leg[1]}" cy="90" rx="7" ry="5" fill="#141018"/>`);
  if (L.shirt !== 'dress') p.push(`<rect x="22" y="70" width="8" height="18" fill="${pc}"/><rect x="34" y="70" width="8" height="18" fill="${pc}"/>`);
  else p.push(`<rect x="23" y="78" width="6" height="10" fill="${sk}"/><rect x="35" y="78" width="6" height="10" fill="${sk}"/>`);
  // corpo
  if (L.shirt === 'dress') p.push(`<path d="M18 52q14 -6 28 0l8 30h-44z" fill="${sc}"/>`);
  else p.push(`<path d="M16 74q0 -26 16 -26q16 0 16 26z" fill="${sc}"/>`);
  if (L.shirt === 'cape') p.push(`<path d="M12 50q20 -8 40 0l6 34q-26 8 -52 0z" fill="${darken(sc, 0.6)}"/><path d="M16 74q0 -26 16 -26q16 0 16 26z" fill="${sc}"/><path d="M22 50l10 8l10 -8" fill="#b0203a"/>`);
  if (L.shirt === 'stripes') p.push(`<path d="M17 62h30M16 69h32" stroke="#fff" stroke-width="3" opacity=".8"/>`);
  if (L.shirt === 'overall') p.push(`<path d="M22 58h20v16h-20z" fill="${pc}"/><path d="M24 50v10M40 50v10" stroke="${pc}" stroke-width="3"/><circle cx="25" cy="60" r="1.6" fill="#ffd84a"/><circle cx="39" cy="60" r="1.6" fill="#ffd84a"/>`);
  if (mode === 'full') p.push(`<circle cx="14" cy="64" r="5" fill="${sk}"/><circle cx="50" cy="64" r="5" fill="${sk}"/>`);
  // cabelo de trás (longo)
  if (L.hair === 'twin' && !back) p.push(`<path d="M8 26q-10 10 -4 30q4 -10 8 -14zM56 26q10 10 4 30q-4 -10 -8 -14z" fill="${hc}"/>`);
  if (L.hair === 'long') p.push(`<path d="M8 30q0 -26 24 -26q24 0 24 26v26q-8 4 -14 -2h-20q-6 6 -14 2z" fill="${hc}"/>`);
  // cabeça
  p.push(`<circle cx="32" cy="30" r="22" fill="${sk}"/>`);
  if (back) {
    if (L.hair !== 'bald') p.push(`<circle cx="32" cy="29" r="22.5" fill="${hc}"/>`);
    if (L.hair === 'bun') p.push(`<circle cx="32" cy="8" r="8" fill="${hc}"/>`);
    if (L.hair === 'spiky') p.push(`<path d="M12 18l4 -14l8 8l8 -10l8 10l8 -8l4 14z" fill="${hc}"/>`);
    if (L.hair === 'twin') p.push(`<path d="M8 26q-10 10 -4 30q4 -10 8 -14zM56 26q10 10 4 30q-4 -10 -8 -14z" fill="${hc}"/>`);
    p.push(`<circle cx="11" cy="34" r="4" fill="${sk}"/><circle cx="53" cy="34" r="4" fill="${sk}"/>`);
  } else {
    // olhos
    const ec = L.eyeColor;
    if (L.eyes === 'spiral') face.push(`<g fill="none" stroke="${ec}" stroke-width="1.8"><path d="M24 32m-4 0a4 4 0 1 0 8 0a3 3 0 1 0 -6 0a2 2 0 1 0 4 0"/><path d="M40 32m-4 0a4 4 0 1 0 8 0a3 3 0 1 0 -6 0a2 2 0 1 0 4 0"/></g>`);
    else if (L.eyes === 'lashes') face.push(`<ellipse cx="24" cy="32" rx="4.2" ry="5.6" fill="${ec}"/><ellipse cx="40" cy="32" rx="4.2" ry="5.6" fill="${ec}"/><circle cx="25.4" cy="30" r="1.6" fill="#fff"/><circle cx="41.4" cy="30" r="1.6" fill="#fff"/><path d="M19 27l-3 -3M20 26l-1 -4M45 27l3 -3M44 26l1 -4" stroke="#141018" stroke-width="1.6" stroke-linecap="round"/><path d="M19.5 27q4.5 -3 9 0M35.5 27q4.5 -3 9 0" stroke="#141018" stroke-width="2" fill="none"/>`);
    else if (L.eyes === 'happy') face.push(`<path d="M20 33q4 -6 8 0M36 33q4 -6 8 0" stroke="${ec}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`);
    else if (L.eyes === 'sleepy') face.push(`<path d="M20 32h8M36 32h8" stroke="${ec}" stroke-width="2.6" stroke-linecap="round"/><path d="M20 30q4 2 8 0M36 30q4 2 8 0" stroke="${ec}" stroke-width="1.2" fill="none"/>`);
    else {
      const r = L.eyes === 'big' ? [4.2, 6] : [3, 4.5];
      face.push(`<ellipse cx="24" cy="32" rx="${r[0]}" ry="${r[1]}" fill="${ec}"/><ellipse cx="40" cy="32" rx="${r[0]}" ry="${r[1]}" fill="${ec}"/><circle cx="25" cy="30.5" r="1.3" fill="#fff"/><circle cx="41" cy="30.5" r="1.3" fill="#fff"/>`);
    }
    if (L.extra === 'blush' || L.extra === 'none') face.push(`<ellipse cx="18" cy="40" rx="4" ry="2.5" fill="#ff8ac8" opacity="${L.extra === 'blush' ? 0.75 : 0.35}"/><ellipse cx="46" cy="40" rx="4" ry="2.5" fill="#ff8ac8" opacity="${L.extra === 'blush' ? 0.75 : 0.35}"/>`);
    if (L.extra === 'stitches') face.push(`<path d="M12 22l8 8M14 28l4 -4M17 31l4 -4" stroke="#141018" stroke-width="1.4"/><path d="M44 40h8M46 38v4M50 38v4" stroke="#141018" stroke-width="1.4"/>`);
    if (L.extra === 'bandage') face.push(`<g transform="rotate(-20 46 18)"><rect x="38" y="14" width="16" height="7" rx="3" fill="#f5e8e0"/><path d="M44 16v3M48 16v3" stroke="#e8b8b0" stroke-width="1"/></g>`);
    if (L.extra === 'eyepatch') face.push(`<path d="M10 22l44 6" stroke="#141018" stroke-width="2"/><ellipse cx="40" cy="32" rx="7" ry="6.5" fill="#141018"/>` + '<path d="M37 31l3 3l3 -3" stroke="#e85a9a" stroke-width="1.5" fill="none"/>');
    if (L.extra === 'freckles') face.push(['17,38', '20,40', '15,41', '47,38', '44,40', '49,41'].map(c => `<circle cx="${c.split(',')[0]}" cy="${c.split(',')[1]}" r=".9" fill="${darken(sk, 0.6)}"/>`).join(''));
    // boca
    const mc = '#3a1424';
    if (L.mouth === 'open') face.push(`<path d="M27 41q5 7 10 0z" fill="${mc}"/>`);
    else if (L.mouth === 'flat') face.push(`<path d="M28 43h8" stroke="${mc}" stroke-width="2" stroke-linecap="round"/>`);
    else if (L.mouth === 'fang') face.push(`<path d="M28 42q4 4 8 0" stroke="${mc}" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M33 43.2l1.2 3l1.2 -3z" fill="#fff"/>`);
    else if (L.mouth === 'stitched') face.push(`<path d="M26 43h12M28 41v4M32 41v4M36 41v4" stroke="${mc}" stroke-width="1.6" stroke-linecap="round"/>`);
    else if (L.mouth === 'cat') face.push(`<path d="M27 41q2.5 3 5 0q2.5 3 5 0" stroke="${mc}" stroke-width="2" fill="none" stroke-linecap="round"/>`);
    else face.push(`<path d="M28 42q4 4 8 0" stroke="${mc}" stroke-width="2" fill="none" stroke-linecap="round"/>`);
    if (L.extra === 'mustache') face.push(`<path d="M22 39q5 -4 10 0q5 -4 10 0q-5 3 -10 0q-5 3 -10 0z" fill="${hc === '#e8e8e8' ? '#bbb' : hc}"/>`);
    if (L.extra === 'glasses') face.push(`<g fill="none" stroke="#2a2a32" stroke-width="2"><circle cx="24" cy="32" r="6.5"/><circle cx="40" cy="32" r="6.5"/><path d="M30.5 32h3M10 30l7.5 1M54 30l-7.5 1"/></g>`);
    if (mode === 'face') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 96">${face.join('')}</svg>`;
    if (mode !== 'body') p.push(...face);
    // cabelo da frente
    const H = {
      short: `<path d="M10 28q2 -22 22 -22q20 0 22 22q-6 -10 -22 -10q-16 0 -22 10z" fill="${hc}"/>`,
      spiky: `<path d="M10 28l-2 -14l8 2l4 -12l8 8l6 -10l6 10l8 -8l2 12l8 -2l-4 14q-8 -10 -22 -10q-14 0 -22 10z" fill="${hc}"/>`,
      long: `<path d="M10 30q2 -24 22 -24q20 0 22 24q-4 -4 -8 -12q-6 6 -28 6q-4 2 -8 6z" fill="${hc}"/>`,
      bun: `<circle cx="32" cy="8" r="8" fill="${hc}"/><path d="M10 28q2 -22 22 -22q20 0 22 22q-8 -12 -22 -12q-14 0 -22 12z" fill="${hc}"/>`,
      twin: `<path d="M10 28q2 -22 22 -22q20 0 22 22q-6 -8 -12 -10l-10 6l-10 -6q-6 2 -12 10z" fill="${hc}"/>`,
      curly: [12, 20, 28, 36, 44, 52].map((x, i) => `<circle cx="${x}" cy="${i % 2 ? 12 : 16}" r="8" fill="${hc}"/>`).join('') + `<circle cx="10" cy="24" r="6" fill="${hc}"/><circle cx="54" cy="24" r="6" fill="${hc}"/>`,
      bald: '',
    };
    p.push(L.hair in H ? H[L.hair] : H.short);
  }
  // chapéus
  const hc2 = L.hatColor;
  const HAT = {
    bow: `<path d="M32 10l-14 -8q-4 8 0 16zM32 10l14 -8q4 8 0 16z" fill="${hc2}"/><circle cx="32" cy="10" r="4" fill="${darken(hc2, 0.7)}"/><path d="M22 6l4 4M42 6l-4 4" stroke="${darken(hc2, 0.6)}" stroke-width="1.2"/>`,
    witch: `<ellipse cx="32" cy="14" rx="30" ry="5" fill="${hc2}"/><path d="M16 14q6 -8 10 -26q8 -4 16 6q-4 2 -4 4l6 16z" fill="${hc2}"/><path d="M17 12h30" stroke="#e85a9a" stroke-width="3"/>`,
    horns: `<path d="M14 14q-6 -10 0 -14q2 8 8 10zM50 14q6 -10 0 -14q-2 8 -8 10z" fill="${hc2}"/>`,
    ears: `<path d="M10 18l2 -16l12 8zM54 18l-2 -16l-12 8z" fill="${hc2}"/><path d="M13 14l1 -8l5 4zM51 14l-1 -8l-5 4z" fill="#f5b8d8"/>`,
    cap: back ? `<path d="M10 22q2 -18 22 -18q20 0 22 18z" fill="${hc2}"/>` : `<path d="M10 22q2 -18 22 -18q20 0 22 18z" fill="${hc2}"/><path d="M8 22h40q4 0 8 4h-48z" fill="${darken(hc2)}"/>`,
    straw: `<ellipse cx="32" cy="16" rx="30" ry="6" fill="#e8c870"/><path d="M16 16q0 -14 16 -14q16 0 16 14z" fill="#f0d488"/><path d="M16 14h32" stroke="${hc2}" stroke-width="4"/>`,
    beanie: `<path d="M9 24q0 -22 23 -22q23 0 23 22z" fill="${hc2}"/><rect x="8" y="20" width="48" height="7" rx="3" fill="${darken(hc2)}"/><circle cx="32" cy="2" r="4" fill="#fff"/>`,
    crown: `<path d="M14 18l2 -14l8 8l8 -10l8 10l8 -8l2 14z" fill="#ffd23a" stroke="#c89a1a" stroke-width="1.5"/><circle cx="32" cy="12" r="2.5" fill="#e84a4a"/>`,
    flower: back ? '' : `<g transform="translate(46 10)"><circle r="7" fill="${hc2}"/><path d="M-4 -1q4 -5 8 0q-4 4 -8 0z" fill="${darken(hc2, 0.6)}"/><path d="M-2 0q2 -2 4 0" stroke="${darken(hc2, 0.4)}" stroke-width="1.4" fill="none"/></g>`,
  };
  if (HAT[L.hat]) p.push(HAT[L.hat]);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 96">${p.join('')}</svg>`;
}

// mãozinha separada (segue a arma)
export function handSvg(look) {
  const L = normalizeLook(look);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="${L.skin}" stroke="#141018" stroke-width="1.6"/></svg>`;
}
