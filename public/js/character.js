// Aparência de personagens (jogador e NPCs) — estilo praia, simples e plano.
// O rosto e as mãos podem ser gerados como camadas separadas (seguem a arma).

const L = '#24323a';
const O = `stroke="${L}" stroke-width="1.6" stroke-linejoin="round"`;

export const LOOK_OPTIONS = {
  skin: { label: 'Pele', type: 'color', swatches: ['#f0d2b4', '#e0b48e', '#c99872', '#8a5a3c', '#5e3c28'] },
  hair: { label: 'Cabelo', type: 'choice', options: [['short', 'Curto'], ['long', 'Longo'], ['tied', 'Preso'], ['bald', 'Raspado']] },
  hairColor: { label: 'Cor do cabelo', type: 'color', swatches: ['#2a1e18', '#5e3c28', '#d6b26a', '#8a8a88', '#a8442e'] },
  shirt: { label: 'Roupa', type: 'choice', options: [['tee', 'Camiseta'], ['tank', 'Regata'], ['open', 'Camisa aberta']] },
  shirtColor: { label: 'Cor da roupa', type: 'color', swatches: ['#f2ede2', '#3f8fa0', '#d0614a', '#e0a83a', '#24323a'] },
  pantsColor: { label: 'Cor do short', type: 'color', swatches: ['#24323a', '#3f6a8a', '#d0614a', '#c4b08a'] },
  hat: { label: 'Chapéu', type: 'choice', options: [['none', 'Nenhum'], ['cap', 'Boné'], ['straw', 'Chapéu de palha']] },
};

export const DEFAULT_LOOK = { skin: '#e0b48e', hair: 'short', hairColor: '#2a1e18', shirt: 'tee', shirtColor: '#3f8fa0', pantsColor: '#24323a', hat: 'none' };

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

// mode: 'full' (tudo), 'body' (sem rosto e sem mãos), 'face' (só o rosto)
export function lookSvg(look, frame = 0, back = false, mode = 'full') {
  const P = normalizeLook(look);
  if (mode === 'face') back = false;
  const leg = frame === 1 ? [-2.5, 2.5] : frame === 2 ? [2.5, -2.5] : [0, 0];
  const sk = P.skin, hc = P.hairColor, sc = P.shirtColor, pc = P.pantsColor;
  const p = [];
  // rosto simples: olhos, sobrancelhas e boca
  const face = `<circle cx="27" cy="25" r="1.5" fill="${L}"/><circle cx="37" cy="25" r="1.5" fill="${L}"/><path d="M24.5 21.5h5M34.5 21.5h5" stroke="${shade(hc, 0.9)}" stroke-width="1.4" stroke-linecap="round"/><path d="M29.5 31h5" stroke="${L}" stroke-width="1.4" stroke-linecap="round"/>`;
  if (mode === 'face') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 96">${face}</svg>`;

  // pernas e chinelos
  p.push(`<rect x="${24 + leg[0]}" y="66" width="7" height="24" fill="${sk}" ${O}/><rect x="${33 + leg[1]}" y="66" width="7" height="24" fill="${sk}" ${O}/>`);
  p.push(`<path d="M${22 + leg[0]} 94h11v-3h-11zM${31 + leg[1]} 94h11v-3h-11z" fill="${L}"/>`);
  // short
  p.push(`<path d="M22 58h20l1 14h-9l-2 -6l-2 6h-9z" fill="${pc}" ${O}/>`);
  // tronco
  if (P.shirt === 'tank') p.push(`<path d="M22 60l1 -18l4 -4h10l4 4l1 18z" fill="${sc}" ${O}/><path d="M17 42l5 0M47 42l-5 0" stroke="${sk}" stroke-width="5"/>`);
  else if (P.shirt === 'open') p.push(`<path d="M20 60l0 -18l6 -5h12l6 5l0 18z" fill="${sk}" ${O}/><path d="M20 60l0 -18l6 -5h4l-1 23zM44 60l0 -18l-6 -5h-4l1 23z" fill="${sc}" ${O}/>`);
  else p.push(`<path d="M20 60l0 -18l6 -5h12l6 5l0 18z" fill="${sc}" ${O}/>`);
  // braços (sem as mãos, que são camadas)
  p.push(`<path d="M19 42l-4 16M45 42l4 16" stroke="${P.shirt === 'tank' ? sk : sc}" stroke-width="5.5" stroke-linecap="round"/>`);
  if (mode === 'full') p.push(`<circle cx="15" cy="60" r="3.2" fill="${sk}" ${O}/><circle cx="49" cy="60" r="3.2" fill="${sk}" ${O}/>`);
  // pescoço e cabeça
  p.push(`<rect x="29" y="33" width="6" height="5" fill="${shade(sk, 0.9)}"/>`);
  if (P.hair === 'long') p.push(`<path d="M18 26q0 -16 14 -16q14 0 14 16v14h-28z" fill="${hc}" ${O}/>`);
  p.push(`<path d="M20 24q0 -12 12 -12q12 0 12 12q0 11 -12 11q-12 0 -12 -11z" fill="${sk}" ${O}/>`);
  if (back) {
    if (P.hair !== 'bald') p.push(`<path d="M19.5 26q0 -15 12.5 -15q12.5 0 12.5 15q-2 6 -12.5 6q-10.5 0 -12.5 -6z" fill="${hc}" ${O}/>`);
    if (P.hair === 'tied') p.push(`<circle cx="32" cy="12" r="4" fill="${hc}" ${O}/>`);
  } else {
    if (mode !== 'body') p.push(face);
    const H = {
      short: `<path d="M19.5 23q0 -12 12.5 -12q12.5 0 12.5 12q-4 -5 -12.5 -5q-8.5 0 -12.5 5z" fill="${hc}" ${O}/>`,
      long: `<path d="M19 26q0 -15 13 -15q13 0 13 15q-3 -7 -13 -8q-10 1 -13 8z" fill="${hc}" ${O}/>`,
      tied: `<circle cx="32" cy="10" r="4" fill="${hc}" ${O}/><path d="M19.5 22q0 -11 12.5 -11q12.5 0 12.5 11q-5 -4 -12.5 -4q-7.5 0 -12.5 4z" fill="${hc}" ${O}/>`,
      bald: '',
    };
    p.push(H[P.hair] ?? H.short);
  }
  if (P.hat === 'cap') p.push(back ? `<path d="M19.5 20q0 -10 12.5 -10q12.5 0 12.5 10z" fill="${sc}" ${O}/>` : `<path d="M19.5 20q0 -10 12.5 -10q12.5 0 12.5 10z" fill="${sc}" ${O}/><path d="M18 20h20q6 0 8 3h-28z" fill="${shade(sc, 0.8)}" ${O}/>`);
  if (P.hat === 'straw') p.push(`<ellipse cx="32" cy="17" rx="19" ry="4" fill="#d8c08a" ${O}/><path d="M23 17q0 -9 9 -9q9 0 9 9z" fill="#e2cc98" ${O}/><path d="M23 15h18" stroke="#8a6a48" stroke-width="2"/>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 96">${p.join('')}</svg>`;
}

// mão separada (segue a arma)
export function handSvg(look) {
  const P = normalizeLook(look);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><circle cx="8" cy="8" r="5.5" fill="${P.skin}" stroke="${L}" stroke-width="1.6"/></svg>`;
}
