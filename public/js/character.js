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

// Estilo fofo: cabeça grande e redonda, corpinho pequeno, sem braços —
// as mãos flutuam (camadas separadas no jogo; desenhadas soltas no modo 'full').
// mode: 'full' (tudo), 'body' (sem rosto e sem mãos), 'face' (só o rosto)
export function lookSvg(look, frame = 0, back = false, mode = 'full') {
  const P = normalizeLook(look);
  if (mode === 'face' || mode === 'pain' || mode === 'dead') back = false;
  const step = frame === 1 ? [-2, 2] : frame === 2 ? [2, -2] : [0, 0];
  const sk = P.skin, hc = P.hairColor, sc = P.shirtColor, pc = P.pantsColor;
  const p = [];
  // rosto: olhos redondos com brilho, boquinha e bochechas leves
  const face = `<circle cx="25.5" cy="35" r="2.6" fill="${L}"/><circle cx="38.5" cy="35" r="2.6" fill="${L}"/><circle cx="26.3" cy="34.1" r=".9" fill="#fff"/><circle cx="39.3" cy="34.1" r=".9" fill="#fff"/><ellipse cx="21" cy="40.5" rx="2.6" ry="1.5" fill="#e8907a" opacity=".45"/><ellipse cx="43" cy="40.5" rx="2.6" ry="1.5" fill="#e8907a" opacity=".45"/><path d="M29.5 41q2.5 2 5 0" stroke="${L}" stroke-width="1.5" fill="none" stroke-linecap="round"/>`;
  // rosto de dor: olhos espremidos (> <), boquinha aberta tremida
  // rosto de morto: olhos em X e boquinha reta
  if (mode === 'dead') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 96"><path d="M22.8 32.3l5.4 5.4M28.2 32.3l-5.4 5.4M35.8 32.3l5.4 5.4M41.2 32.3l-5.4 5.4" stroke="${L}" stroke-width="2" stroke-linecap="round"/><path d="M29 42.5h6" stroke="${L}" stroke-width="1.6" stroke-linecap="round"/></svg>`;
  if (mode === 'pain') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 96"><path d="M23 32.5l4.5 2.5l-4.5 2.5M41 32.5l-4.5 2.5l4.5 2.5" stroke="${L}" stroke-width="1.9" fill="none" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="21" cy="40.5" rx="2.8" ry="1.6" fill="#e8907a" opacity=".7"/><ellipse cx="43" cy="40.5" rx="2.8" ry="1.6" fill="#e8907a" opacity=".7"/><path d="M28.5 43q1 -2.6 2 0q1 -2.6 2 0q1 -2.6 2 0q1 -2.6 2 0" stroke="${L}" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>`;
  if (mode === 'face') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 96">${face}</svg>`;

  // pezinhos
  p.push(`<ellipse cx="${26 + step[0]}" cy="90" rx="5.5" ry="3.5" fill="${L}"/><ellipse cx="${38 + step[1]}" cy="90" rx="5.5" ry="3.5" fill="${L}"/>`);
  // perninhas + short
  p.push(`<rect x="${24 + step[0]}" y="78" width="5" height="10" fill="${sk}" ${O}/><rect x="${35 + step[1]}" y="78" width="5" height="10" fill="${sk}" ${O}/>`);
  p.push(`<path d="M21 72h22v6q0 3 -3 3h-16q-3 0 -3 -3z" fill="${pc}" ${O}/>`);
  // corpinho arredondado
  if (P.shirt === 'open') p.push(`<rect x="20" y="52" width="24" height="24" rx="9" fill="${sk}" ${O}/><path d="M20 61q0 -9 9 -9h1v24h-1q-9 0 -9 -9zM44 61q0 -9 -9 -9h-1v24h1q9 0 9 -9z" fill="${sc}" ${O}/>`);
  else p.push(`<rect x="20" y="52" width="24" height="24" rx="9" fill="${sc}" ${O}/>`);
  if (P.shirt === 'tank') p.push(`<path d="M25 53q7 6 14 0" stroke="${sk}" stroke-width="3" fill="none"/>`);
  if (mode === 'full') p.push(`<circle cx="13" cy="63" r="4" fill="${sk}" ${O}/><circle cx="51" cy="63" r="4" fill="${sk}" ${O}/>`);
  // cabeça grande
  if (P.hair === 'long') p.push(`<path d="M13 34q0 -21 19 -21q19 0 19 21v18q-4 3 -8 0h-22q-4 3 -8 0z" fill="${hc}" ${O}/>`);
  p.push(`<circle cx="32" cy="34" r="17.5" fill="${sk}" ${O}/>`);
  if (back) {
    if (P.hair !== 'bald') p.push(`<path d="M14.3 36q-1 -20 17.7 -20q18.7 0 17.7 20q-4 12 -17.7 12q-13.7 0 -17.7 -12z" fill="${hc}" ${O}/>`);
    if (P.hair === 'tied') p.push(`<circle cx="32" cy="14" r="5" fill="${hc}" ${O}/>`);
  } else {
    if (mode !== 'body') p.push(face);
    const H = {
      short: `<path d="M14.5 32q0 -15.5 17.5 -15.5q17.5 0 17.5 15.5q-6 -7 -17.5 -7q-11.5 0 -17.5 7z" fill="${hc}" ${O}/>`,
      long: `<path d="M14 36q0 -19.5 18 -19.5q18 0 18 19.5q-4 -10 -18 -11q-14 1 -18 11z" fill="${hc}" ${O}/>`,
      tied: `<circle cx="32" cy="13" r="5" fill="${hc}" ${O}/><path d="M14.5 31q0 -14.5 17.5 -14.5q17.5 0 17.5 14.5q-7 -6 -17.5 -6q-10.5 0 -17.5 6z" fill="${hc}" ${O}/>`,
      bald: '',
    };
    p.push(H[P.hair] ?? H.short);
  }
  if (P.hat === 'cap') p.push(back ? `<path d="M14.5 28q0 -12 17.5 -12q17.5 0 17.5 12z" fill="${sc}" ${O}/>` : `<path d="M14.5 28q0 -12 17.5 -12q17.5 0 17.5 12z" fill="${sc}" ${O}/><path d="M12 28h24q9 0 11 4h-35z" fill="${shade(sc, 0.8)}" ${O}/>`);
  if (P.hat === 'straw') p.push(`<ellipse cx="32" cy="22" rx="24" ry="5" fill="#d8c08a" ${O}/><path d="M20 22q0 -12 12 -12q12 0 12 12z" fill="#e2cc98" ${O}/><path d="M20 19.5h24" stroke="#8a6a48" stroke-width="2.4"/>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 96">${p.join('')}</svg>`;
}

// mão separada (segue a arma)
export function handSvg(look) {
  const P = normalizeLook(look);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><circle cx="8" cy="8" r="5.5" fill="${P.skin}" stroke="${L}" stroke-width="1.6"/></svg>`;
}
