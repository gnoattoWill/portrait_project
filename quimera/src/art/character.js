// Personagem em SVG paramétrico. Cada parte tem uma posição "local" (lx = lado direito do personagem,
// lz = frente) e é projetada conforme a direção (0..7, 0 = olhando para a câmera). Assim as 8 direções
// saem da mesma descrição, sem desenhar cada uma à mão. Os braços NÃO entram no SVG: são ossos
// desenhados em tempo real (cinemática inversa) pelo renderizador, para seguir a arma e os gestos.
import { clamp } from '../core/util.js';

export const OUT = '#2b2735';
export const VB_W = 120, VB_H = 160, FEET_Y = 156; // 100 px do viewBox = 1 unidade do mundo
export const HEAD_Y = 60;

export const OPTIONS = {
  head: [['redonda', 'Redonda'], ['oval', 'Oval'], ['quadrada', 'Quadrada'], ['larga', 'Larga'], ['pera', 'Pera']],
  hair: [['curto', 'Curto'], ['espetado', 'Espetado'], ['franja', 'Franja'], ['longo', 'Longo'], ['rabo', 'Rabo de cavalo'], ['coque', 'Coque'], ['moicano', 'Moicano'], ['careca', 'Careca']],
  brows: [['retas', 'Retas'], ['arqueadas', 'Arqueadas'], ['grossas', 'Grossas'], ['finas', 'Finas'], ['bravas', 'Bravas'], ['nenhuma', 'Nenhuma']],
  eyes: [['redondos', 'Redondos'], ['pontos', 'Pontinhos'], ['brilhantes', 'Brilhantes'], ['sonolentos', 'Sonolentos'], ['raivosos', 'Raivosos'], ['felizes', 'Felizes']],
  mouth: [['sorriso', 'Sorriso'], ['aberta', 'Aberta'], ['reta', 'Reta'], ['gato', 'Gatinho'], ['dentes', 'Dentes'], ['biquinho', 'Biquinho']],
  nose: [['ponto', 'Ponto'], ['redondo', 'Redondo'], ['triangulo', 'Triângulo'], ['botao', 'Botão'], ['nenhum', 'Nenhum']],
  shirt: [['camiseta', 'Camiseta'], ['regata', 'Regata'], ['jaqueta', 'Jaqueta'], ['tunica', 'Túnica'], ['vestido', 'Vestido']],
  pants: [['calca', 'Calça'], ['bermuda', 'Bermuda'], ['saia', 'Saia']],
  shoes: [['tenis', 'Tênis'], ['botas', 'Botas'], ['sandalia', 'Sandália']],
  voice: [['aguda', 'Aguda'], ['media', 'Média'], ['grave', 'Grave'], ['robo', 'Robótica'], ['sussurro', 'Sussurro']],
};
export const COLORS = {
  skin: ['#ffe0c4', '#f6c79f', '#e0a479', '#b87850', '#8a5636', '#5e3a24', '#a8d8a0', '#b8c4f0'],
  hairColor: ['#2f2622', '#5a3a22', '#9a5a2c', '#e0b45a', '#f2e2b0', '#c84a3a', '#5a7ad8', '#e07ab8', '#f4f4f4'],
  eyeColor: ['#2b2b38', '#5a3a22', '#3a7ad8', '#3aa860', '#a83a3a', '#8a5ad8'],
  shirtColor: ['#4f8fd8', '#e05a5a', '#f2c64a', '#5ab870', '#9a6ad8', '#f4f0e6', '#3a3a48', '#f29a5a'],
  pantsColor: ['#3c4f7a', '#5a4a3a', '#2f2f3a', '#7a8a9a', '#c87a4a', '#4a7a5a', '#a84a6a'],
  shoesColor: ['#7a4a2e', '#2f2f3a', '#e05a5a', '#f4f0e6', '#4f8fd8', '#c8a050'],
};
// Ajustes de tamanho e lugar no rosto (medidores na criação de personagem)
export const ADJUST = {
  eyes: [['eyeY', 'Altura', -1, 1], ['eyeSize', 'Tamanho', 0.6, 1.5], ['eyeGap', 'Distância', 0.7, 1.4]],
  brows: [['browY', 'Altura', -1, 1], ['browSize', 'Tamanho', 0.6, 1.5]],
  mouth: [['mouthY', 'Altura', -1, 1], ['mouthSize', 'Tamanho', 0.6, 1.6]],
  nose: [['noseY', 'Altura', -1, 1], ['noseSize', 'Tamanho', 0.6, 1.6]],
  voice: [['voicePitch', 'Tom', 0.6, 1.6]],
};

export function defaultLook() {
  return {
    head: 'redonda', skin: '#f6c79f', hair: 'curto', hairColor: '#5a3a22',
    brows: 'retas', browY: 0, browSize: 1,
    eyes: 'redondos', eyeColor: '#2b2b38', eyeY: 0, eyeSize: 1, eyeGap: 1,
    mouth: 'sorriso', mouthY: 0, mouthSize: 1, nose: 'ponto', noseY: 0, noseSize: 1,
    shirt: 'camiseta', shirtColor: '#4f8fd8', pants: 'calca', pantsColor: '#3c4f7a',
    shoes: 'tenis', shoesColor: '#7a4a2e', voice: 'media', voicePitch: 1,
  };
}
export const NPC_LOOK = {
  ...defaultLook(), head: 'oval', skin: '#e0a479', hair: 'coque', hairColor: '#f4f4f4', brows: 'grossas',
  eyes: 'felizes', mouth: 'sorriso', nose: 'redondo', shirt: 'tunica', shirtColor: '#5ab870',
  pants: 'saia', pantsColor: '#a84a6a', shoes: 'sandalia', shoesColor: '#c8a050', voice: 'aguda', voicePitch: 1.15,
};

const shade = (hex, k) => {
  const n = parseInt(hex.slice(1), 16);
  const f = c => clamp(Math.round(c * k), 0, 255);
  return '#' + ((f(n >> 16) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).padStart(6, '0');
};
export { shade };
const r1 = v => Math.round(v * 10) / 10;

function headGeom(shape) {
  switch (shape) {
    case 'oval': return { rx: 29, ry: 36 };
    case 'quadrada': return { rx: 32, ry: 31 };
    case 'larga': return { rx: 38, ry: 30 };
    case 'pera': return { rx: 31, ry: 32 };
    default: return { rx: 33, ry: 32 };
  }
}
function headEl(shape, cx, cy, fill, sw) {
  const s = ` fill="${fill}" stroke="${OUT}" stroke-width="${sw}"`;
  const g = headGeom(shape);
  if (shape === 'quadrada') return `<rect x="${cx - 31}" y="${cy - 31}" width="62" height="61" rx="21"${s}/>`;
  if (shape === 'pera') return `<path d="M${cx - 25} ${cy - 18}C${cx - 27} ${cy - 40} ${cx + 27} ${cy - 40} ${cx + 25} ${cy - 18}C${cx + 38} ${cy} ${cx + 37} ${cy + 31} ${cx} ${cy + 31}C${cx - 37} ${cy + 31} ${cx - 38} ${cy} ${cx - 25} ${cy - 18}Z"${s}/>`;
  return `<ellipse cx="${cx}" cy="${cy}" rx="${g.rx}" ry="${g.ry}"${s}/>`;
}

// Cabelo: região da esfera da cabeça acima da "linha do cabelo". A linha é mais alta na testa e mais
// baixa na nuca; projetada na direção atual, o contorno fica certo de frente, de perfil e de costas.
function hairCap(L, cx, cy, ca, sa, sw) {
  const st = L.hair; if (st === 'careca') return '';
  const g = headGeom(L.head), rx = g.rx + 3, ry = g.ry + 3;
  const a = Math.atan2(sa, ca);
  const sh = ` fill="${L.hairColor}" stroke="${OUT}" stroke-width="${sw}" stroke-linejoin="round"`;
  if (st === 'moicano') {
    const w = rx * 0.3 * (0.35 + 0.65 * Math.abs(ca)) + 3, sx = cx - sa * 6;
    let d = `M${r1(sx - w)} ${r1(cy - ry * 0.55)}`;
    for (let i = 0; i <= 4; i++) { const x = sx - w + 2 * w * i / 4; d += `L${r1(x)} ${r1(cy - ry - 9 + (i % 2) * 7)}`; }
    return `<path d="${d}L${r1(sx + w)} ${r1(cy - ry * 0.55)}Z"${sh}/>`;
  }
  const F = cy - ry * (st === 'franja' ? 0.12 : st === 'espetado' ? 0.45 : 0.4);
  const B = cy + ry * (st === 'longo' ? 0.75 : 0.62);
  const hairY = (phi, i) => {
    const w = Math.pow((1 + Math.cos(phi)) / 2, 1.6);
    let y = B + (F - B) * w;
    if (st === 'espetado') y += w * (i % 2 ? 6 : -3);
    else if (st !== 'franja') y += w * Math.sin(phi) * ry * 0.18; // franja varrida para o lado
    return clamp(y, cy - ry * 0.95, cy + ry * 0.96);
  };
  const tOf = y => Math.asin(clamp((y - cy) / ry, -1, 1));
  const phiR = a - Math.PI / 2, phiL = a + Math.PI / 2;
  const tR = tOf(hairY(phiR, 0)), tL = -Math.PI - tOf(hairY(phiL, 0));
  const pts = [], N = 20;
  for (let i = 0; i <= N; i++) {
    const t = tR + (tL - tR) * i / N;
    const rr = st === 'espetado' && i > 1 && i < N - 1 && Math.sin(t) < -0.2 ? (i % 2 ? 1.16 : 1) : 1;
    pts.push([cx + Math.cos(t) * rx * rr, cy + Math.sin(t) * ry * rr]);
  }
  const M = 12;
  for (let i = M; i >= 0; i--) {
    const phi = phiR + Math.PI * i / M;
    const y = hairY(phi, i), yy = clamp((y - cy) / ry, -1, 1);
    const rh = rx * Math.sqrt(1 - yy * yy);
    pts.push([cx + rh * Math.sin(a - phi), y]);
  }
  return `<path d="M${pts.map(p => r1(p[0]) + ' ' + r1(p[1])).join('L')}Z"${sh}/>`;
}

function hairBack(L, cx, cy, ca, sa, sw, X) {
  const sh = ` fill="${L.hairColor}" stroke="${OUT}" stroke-width="${sw}"`;
  const g = headGeom(L.head);
  if (L.hair === 'longo') {
    const w = g.rx + 4;
    return `<path d="M${cx - w} ${cy - 6}Q${cx - w - 4} ${cy + 40} ${cx - w + 6} ${cy + 52}L${cx + w - 6} ${cy + 52}Q${cx + w + 4} ${cy + 40} ${cx + w} ${cy - 6}Z"${sh}/>`;
  }
  if (L.hair === 'rabo') {
    const x = X(0, -g.ry - 4);
    return `<path d="M${r1(x - 7)} ${cy - 6}Q${r1(x - 14)} ${cy + 30} ${r1(x + sa * 10)} ${cy + 40}Q${r1(x + 12)} ${cy + 24} ${r1(x + 7)} ${cy - 6}Z"${sh}/>`;
  }
  return '';
}

function eye(L, x, y, k, side, sw) {
  const s = L.eyeSize, c = L.eyeColor;
  switch (L.eyes) {
    case 'pontos': return `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(3.2 * s * k)}" ry="${r1(3.4 * s)}" fill="${c}"/>`;
    case 'brilhantes': return `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(6 * s * k)}" ry="${r1(7.5 * s)}" fill="${c}"/><circle cx="${r1(x + 2 * k)}" cy="${r1(y - 3 * s)}" r="${r1(2.3 * s)}" fill="#fff"/><circle cx="${r1(x - 2 * k)}" cy="${r1(y + 2.5 * s)}" r="${r1(1.2 * s)}" fill="#fff"/>`;
    case 'sonolentos': return `<path d="M${r1(x - 5 * s * k)} ${r1(y)}Q${r1(x)} ${r1(y + 5 * s)} ${r1(x + 5 * s * k)} ${r1(y)}Z" fill="${c}"/><path d="M${r1(x - 6 * s * k)} ${r1(y)}L${r1(x + 6 * s * k)} ${r1(y)}" stroke="${OUT}" stroke-width="${sw * 0.7}" stroke-linecap="round"/>`;
    case 'raivosos': {
      const t = side * 3 * s;
      return `<path d="M${r1(x - 5 * s * k)} ${r1(y - 4 * s - t)}L${r1(x + 5 * s * k)} ${r1(y - 4 * s + t)}L${r1(x + 4 * s * k)} ${r1(y + 5 * s)}L${r1(x - 4 * s * k)} ${r1(y + 5 * s)}Z" fill="${c}"/>`;
    }
    case 'felizes': return `<path d="M${r1(x - 5 * s * k)} ${r1(y + 2)}Q${r1(x)} ${r1(y - 6 * s)} ${r1(x + 5 * s * k)} ${r1(y + 2)}" fill="none" stroke="${OUT}" stroke-width="${sw * 0.9}" stroke-linecap="round"/>`;
    default: return `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(4.6 * s * k)}" ry="${r1(6 * s)}" fill="${c}"/><circle cx="${r1(x + 1.5 * k)}" cy="${r1(y - 2.4 * s)}" r="${r1(1.8 * s)}" fill="#fff"/>`;
  }
}
function brow(L, x, y, k, side, sw) {
  if (L.brows === 'nenhuma') return '';
  const s = L.browSize, w = 6 * s * k, c = shade(L.hairColor, 0.8);
  const ln = (d, wd) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${wd}" stroke-linecap="round"/>`;
  switch (L.brows) {
    case 'arqueadas': return ln(`M${r1(x - w)} ${r1(y + 1)}Q${r1(x)} ${r1(y - 4 * s)} ${r1(x + w)} ${r1(y + 1)}`, 2.6 * s);
    case 'grossas': return ln(`M${r1(x - w)} ${r1(y)}L${r1(x + w)} ${r1(y)}`, 4.6 * s);
    case 'finas': return ln(`M${r1(x - w)} ${r1(y)}L${r1(x + w)} ${r1(y - 1)}`, 1.6 * s);
    case 'bravas': return ln(`M${r1(x - w)} ${r1(y - 3 * side * s)}L${r1(x + w)} ${r1(y + 3 * side * s)}`, 3.2 * s);
    default: return ln(`M${r1(x - w)} ${r1(y)}L${r1(x + w)} ${r1(y)}`, 2.8 * s);
  }
}
function nose(L, x, y, k, sa, sw) {
  const s = L.noseSize, c = shade(L.skin, 0.82);
  x += sa * 3;
  switch (L.nose) {
    case 'nenhum': return '';
    case 'redondo': return `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(4.5 * s * Math.max(0.6, k))}" ry="${r1(3.6 * s)}" fill="${shade(L.skin, 0.92)}" stroke="${OUT}" stroke-width="${sw * 0.6}"/>`;
    case 'triangulo': return `<path d="M${r1(x)} ${r1(y - 5 * s)}L${r1(x + 3.5 * s + sa * 3)} ${r1(y + 3 * s)}L${r1(x - 3.5 * s * k)} ${r1(y + 3 * s)}Z" fill="${c}"/>`;
    case 'botao': return `<circle cx="${r1(x - 2 * s * k)}" cy="${r1(y)}" r="${r1(1.3 * s)}" fill="${shade(L.skin, 0.6)}"/><circle cx="${r1(x + 2 * s * k)}" cy="${r1(y)}" r="${r1(1.3 * s)}" fill="${shade(L.skin, 0.6)}"/>`;
    default: return `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(2.4 * s)}" ry="${r1(1.8 * s)}" fill="${c}"/>`;
  }
}
function mouth(L, x, y, k, sw, open) {
  const s = L.mouthSize, w = 6 * s * Math.max(0.45, k);
  const ln = d => `<path d="${d}" fill="none" stroke="${OUT}" stroke-width="${sw * 0.8}" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (open) return `<ellipse cx="${r1(x)}" cy="${r1(y + 1)}" rx="${r1(w * 0.6)}" ry="${r1(4 * s)}" fill="#7a2a3a" stroke="${OUT}" stroke-width="${sw * 0.6}"/>`;
  switch (L.mouth) {
    case 'aberta': return `<path d="M${r1(x - w)} ${r1(y - 1)}L${r1(x + w)} ${r1(y - 1)}Q${r1(x + w)} ${r1(y + 8 * s)} ${r1(x)} ${r1(y + 8 * s)}Q${r1(x - w)} ${r1(y + 8 * s)} ${r1(x - w)} ${r1(y - 1)}Z" fill="#7a2a3a" stroke="${OUT}" stroke-width="${sw * 0.6}"/><ellipse cx="${r1(x)}" cy="${r1(y + 5 * s)}" rx="${r1(w * 0.5)}" ry="${r1(2 * s)}" fill="#e87a8a"/>`;
    case 'reta': return ln(`M${r1(x - w * 0.8)} ${r1(y)}L${r1(x + w * 0.8)} ${r1(y)}`);
    case 'gato': return ln(`M${r1(x - w)} ${r1(y - 1)}Q${r1(x - w / 2)} ${r1(y + 4 * s)} ${r1(x)} ${r1(y)}Q${r1(x + w / 2)} ${r1(y + 4 * s)} ${r1(x + w)} ${r1(y - 1)}`);
    case 'dentes': return `<rect x="${r1(x - w)}" y="${r1(y - 2)}" width="${r1(2 * w)}" height="${r1(6 * s)}" rx="2" fill="#fff" stroke="${OUT}" stroke-width="${sw * 0.6}"/><path d="M${r1(x)} ${r1(y - 2)}L${r1(x)} ${r1(y + 4 * s)}" stroke="${OUT}" stroke-width="1"/>`;
    case 'biquinho': return `<ellipse cx="${r1(x)}" cy="${r1(y + 1)}" rx="${r1(2.6 * s * Math.max(0.5, k))}" ry="${r1(3 * s)}" fill="#c85a6a" stroke="${OUT}" stroke-width="${sw * 0.6}"/>`;
    default: return ln(`M${r1(x - w)} ${r1(y - 1)}Q${r1(x)} ${r1(y + 6 * s)} ${r1(x + w)} ${r1(y - 1)}`);
  }
}

// opts: { ow: contorno, gear: 'back'|'none', frame: 0 parado | 1,2 passos, talk: boca aberta, headOnly }
export function charSvg(L, dir, opts = {}) {
  const ow = opts.ow ?? 3, frame = opts.frame || 0, gear = opts.gear || 'none';
  const a = dir * Math.PI / 4, ca = Math.cos(a), sa = Math.sin(a);
  const X = (lx, lz) => 60 + (-lx * ca + lz * sa);
  const D = (lx, lz) => lx * sa + lz * ca;
  const bob = frame ? -2 : 0;
  const cy = HEAD_Y + bob;
  const S = ` stroke="${OUT}" stroke-width="${ow}" stroke-linejoin="round"`;
  const out = [];
  const g = headGeom(L.head);

  if (!opts.headOnly) {
    // ---- pernas e sapatos (a de longe primeiro) ----
    const legs = [-1, 1].map(s => {
      const swing = frame === 1 ? s * 6 : frame === 2 ? -s * 6 : 0;
      const lx = s * 8, lz = swing;
      return { s, x: X(lx, lz), d: D(lx, lz), lift: swing > 0 ? 2 : 0 };
    }).sort((p, q) => p.d - q.d);
    for (const lg of legs) {
      const x = lg.x, yb = 150 - lg.lift;
      const pantsLen = L.pants === 'calca' ? yb - 2 : L.pants === 'bermuda' ? 140 : 128;
      out.push(`<rect x="${r1(x - 5.5)}" y="126" width="11" height="${r1(yb - 124)}" rx="5" fill="${L.skin}"${S}/>`);
      if (L.pants !== 'saia') out.push(`<rect x="${r1(x - 6.5)}" y="124" width="13" height="${r1(pantsLen - 122)}" rx="5" fill="${L.pantsColor}"${S}/>`);
      const fx = x + sa * 3;
      if (L.shoes === 'botas') out.push(`<path d="M${r1(fx - 7)} ${yb + 5}L${r1(fx - 6)} ${yb - 9}L${r1(fx + 6)} ${yb - 9}L${r1(fx + 8)} ${yb + 5}Z" fill="${L.shoesColor}"${S}/>`);
      else if (L.shoes === 'sandalia') out.push(`<ellipse cx="${r1(fx)}" cy="${yb + 3}" rx="${r1(5 + 2.5 * Math.abs(sa))}" ry="3" fill="${L.shoesColor}"${S}/>`);
      else out.push(`<ellipse cx="${r1(fx)}" cy="${yb + 2}" rx="${r1(6 + 3 * Math.abs(sa))}" ry="4.6" fill="${L.shoesColor}"${S}/><path d="M${r1(fx - 4)} ${yb + 3.5}L${r1(fx + 4)} ${yb + 3.5}" stroke="#fff" stroke-width="1.4" opacity=".7"/>`);
    }
    // ---- equipamento nas costas (atrás do tronco se o personagem olha para a câmera) ----
    const gearSvg = () => {
      if (gear !== 'back') return '';
      const x1 = X(-13, -11), x2 = X(13, -11), y1 = 84 + bob, y2 = 136 + bob;
      const sw = Math.max(3, 15 * Math.abs(ca));
      const shx = X(0, -13);
      let s = `<line x1="${r1(x1)}" y1="${y1}" x2="${r1(x2)}" y2="${y2}" stroke="${OUT}" stroke-width="8" stroke-linecap="round"/><line x1="${r1(x1)}" y1="${y1}" x2="${r1(x2)}" y2="${y2}" stroke="#d8e2ec" stroke-width="4.5" stroke-linecap="round"/>`;
      s += `<line x1="${r1(x1 - 3)}" y1="${y1 + 8}" x2="${r1(x1 + 7)}" y2="${y1 + 3}" stroke="${OUT}" stroke-width="7" stroke-linecap="round"/><line x1="${r1(x1 - 3)}" y1="${y1 + 8}" x2="${r1(x1 + 7)}" y2="${y1 + 3}" stroke="#c89a3a" stroke-width="3.5" stroke-linecap="round"/>`;
      s += `<ellipse cx="${r1(shx)}" cy="${116 + bob}" rx="${r1(sw)}" ry="16" fill="#b8553a"${S}/><ellipse cx="${r1(shx)}" cy="${116 + bob}" rx="${r1(sw * 0.45)}" ry="7" fill="#f2c64a" stroke="${OUT}" stroke-width="${ow * 0.6}"/>`;
      return s;
    };
    const gearBehind = D(0, -11) < 0;
    if (gearBehind) out.push(gearSvg());
    if (ca < -0.2 || L.hair !== 'longo') { /* cabelo longo de frente fica atrás do tronco */ }
    if (L.hair === 'longo' && ca >= -0.2) out.push(hairBack(L, 60, cy, ca, sa, ow, X));
    // braços desenhados no próprio SVG (NPCs e prévias); o jogador usa ossos em tempo real
    const armSvg = side => {
      const sx = X(side * 17, 0), hx = X(side * 20, frame ? (frame === 1 ? -side : side) * 5 : 2), sy = 100 + bob, hy = 126 + bob;
      const sleeve = L.shirt === 'regata' ? L.skin : L.shirtColor;
      return `<path d="M${r1(sx)} ${sy}L${r1(hx)} ${hy}" stroke="${OUT}" stroke-width="${9 + ow * 2}" stroke-linecap="round"/>` +
        `<path d="M${r1(sx)} ${sy}L${r1((sx + hx) / 2)} ${(sy + hy) / 2}" stroke="${sleeve}" stroke-width="9" stroke-linecap="round"/>` +
        `<path d="M${r1((sx + hx) / 2)} ${(sy + hy) / 2}L${r1(hx)} ${hy}" stroke="${L.skin}" stroke-width="9" stroke-linecap="round"/>` +
        `<circle cx="${r1(hx)}" cy="${hy}" r="5.5" fill="${L.skin}" stroke="${OUT}" stroke-width="${ow * 0.8}"/>`;
    };
    const arms = opts.arms ? [-1, 1].map(sd => ({ d: D(sd * 17, 3), s: armSvg(sd) })) : [];
    for (const a2 of arms) if (a2.d < 0) out.push(a2.s);
    // ---- tronco ----
    const tw = 17 * Math.abs(ca) + 11 * Math.abs(sa);
    const top = 94 + bob, bot = L.shirt === 'tunica' ? 140 : L.shirt === 'vestido' ? 146 : 132;
    if (L.pants === 'saia') out.push(`<path d="M${r1(60 - tw)} ${124 + bob}L${r1(60 + tw)} ${124 + bob}L${r1(60 + tw + 6)} 142L${r1(60 - tw - 6)} 142Z" fill="${L.pantsColor}"${S}/>`);
    if (L.shirt === 'vestido') out.push(`<path d="M${r1(60 - tw)} ${top + 4}Q60 ${top - 3} ${r1(60 + tw)} ${top + 4}L${r1(60 + tw + 8)} ${bot}L${r1(60 - tw - 8)} ${bot}Z" fill="${L.shirtColor}"${S}/>`);
    else out.push(`<rect x="${r1(60 - tw)}" y="${top}" width="${r1(tw * 2)}" height="${bot - top}" rx="11" fill="${L.shirtColor}"${S}/>`);
    if (ca > 0.3) {
      if (L.shirt === 'jaqueta') out.push(`<path d="M60 ${top + 3}L60 ${bot - 2}" stroke="${OUT}" stroke-width="${ow * 0.7}"/><path d="M${r1(60 - tw * 0.6)} ${top + 1}L60 ${top + 12}L${r1(60 + tw * 0.6)} ${top + 1}" fill="none" stroke="${shade(L.shirtColor, 0.7)}" stroke-width="3"/>`);
      else if (L.shirt === 'regata') out.push(`<path d="M${r1(60 - tw * 0.45)} ${top + 1}Q60 ${top + 10} ${r1(60 + tw * 0.45)} ${top + 1}" fill="${L.skin}" stroke="${OUT}" stroke-width="${ow * 0.6}"/>`);
      else out.push(`<path d="M${r1(60 - 6 * ca)} ${top + 1}Q60 ${top + 7} ${r1(60 + 6 * ca)} ${top + 1}" fill="none" stroke="${shade(L.shirtColor, 0.7)}" stroke-width="2.5"/>`);
    }
    if (L.shirt === 'tunica') out.push(`<rect x="${r1(60 - tw)}" y="${126 + bob}" width="${r1(tw * 2)}" height="5" fill="${shade(L.shirtColor, 0.6)}"/>`);
    if (!gearBehind) out.push(gearSvg());
    for (const a2 of arms) if (a2.d >= 0) out.push(a2.s);
    if (L.hair === 'longo' && ca < -0.2) out.push(hairBack(L, 60, cy, ca, sa, ow, X));
  }
  // ---- cabeça ----
  if (L.hair === 'rabo' && ca > -0.3) out.push(hairBack(L, 60, cy, ca, sa, ow, X));
  if (L.hair === 'coque') { const bx = X(0, -g.ry * 0.45); out.push(`<circle cx="${r1(bx)}" cy="${r1(cy - g.ry - 4)}" r="11" fill="${L.hairColor}"${S}/>`); }
  // orelhas
  const ears = [-1, 1].map(s => ({ x: X(s * g.rx * 0.96, 0), d: D(s * g.rx, 0) }));
  const earEl = e => `<ellipse cx="${r1(e.x)}" cy="${cy + 6}" rx="${r1(4 + 3 * Math.abs(sa))}" ry="8" fill="${L.skin}"${S}/>`;
  for (const e of ears) if (e.d < g.rx * 0.4) out.push(earEl(e));
  out.push(headEl(L.head, 60, cy, L.skin, ow));
  for (const e of ears) if (e.d >= g.rx * 0.4) out.push(earEl(e));
  // rosto
  const RF = 28;
  const feat = (phi, fy, fn) => {
    const lx = RF * Math.sin(phi), lz = RF * Math.cos(phi);
    const d = D(lx, lz);
    if (d < 5) return;
    out.push(fn(X(lx, lz), fy, clamp(d / RF, 0.3, 1)));
  };
  const eyeY = cy + 4 + L.eyeY * 8, gap = 0.42 * L.eyeGap;
  feat(gap, eyeY + 12, (x, y, k) => `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(5 * k)}" ry="3" fill="#f28a9a" opacity=".45"/>`);
  feat(-gap, eyeY + 12, (x, y, k) => `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(5 * k)}" ry="3" fill="#f28a9a" opacity=".45"/>`);
  feat(gap, eyeY, (x, y, k) => eye(L, x, y, k, 1, ow));
  feat(-gap, eyeY, (x, y, k) => eye(L, x, y, k, -1, ow));
  const bY = eyeY - 10 - L.browY * 5 - (L.eyeSize - 1) * 5;
  feat(gap, bY, (x, y, k) => brow(L, x, y, k, -1, ow));
  feat(-gap, bY, (x, y, k) => brow(L, x, y, k, 1, ow));
  feat(0, cy + 13 + L.noseY * 6, (x, y, k) => nose(L, x, y, k, sa, ow));
  feat(0, cy + 21 + L.mouthY * 6, (x, y, k) => mouth(L, x, y, k, ow, opts.talk));
  out.push(hairCap(L, 60, cy, ca, sa, ow));
  if (L.hair === 'rabo' && ca <= -0.3) out.push(hairBack(L, 60, cy, ca, sa, ow, X));
  return out.join('');
}

export function wrapSvg(inner, vb = `0 0 ${VB_W} ${VB_H}`, w, h) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"${w ? ` width="${w}" height="${h}"` : ''}>${inner}</svg>`;
}
export const fullCharSvg = (L, dir, opts) => wrapSvg(charSvg(L, dir, opts));

// Cores dos braços desenhados em tempo real
export function armColors(L) {
  return { sleeve: L.shirt === 'regata' ? L.skin : L.shirtColor, skin: L.skin };
}

// Miniatura para a grade da criação de personagem
export function thumbSvg(L, cat, value) {
  const T = { ...L, [cat]: value };
  if (['shirt', 'pants', 'shoes'].includes(cat)) return wrapSvg(charSvg(T, 0, { ow: 3, arms: true }), '10 82 100 78');
  if (cat === 'voice') return null;
  return wrapSvg(charSvg(T, 0, { ow: 3, headOnly: true }), '14 14 92 92');
}
export const randomLook = () => {
  const L = defaultLook(), pick = a => a[Math.floor(Math.random() * a.length)];
  for (const k of ['head', 'hair', 'brows', 'eyes', 'mouth', 'nose', 'shirt', 'pants', 'shoes', 'voice']) L[k] = pick(OPTIONS[k])[0];
  for (const k in COLORS) L[k] = pick(COLORS[k]);
  return L;
};
