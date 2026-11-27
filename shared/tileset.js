// Tileset padrão — estilo "dark fofo" (pastel goth): paleta escura, roxos,
// rosas, vermelho-sangue e osso, com carinhas fofas e detalhes de terror.
// Cada entrada é desenhada em SVG e pode ser editada/substituída no editor.
// Campos:
//  id, name, cat: 'ground' | 'object' | 'portal' | 'wall' | 'creature'
//  svg: string SVG (use viewBox)
//  ground: walk (andável), side (cor lateral, sem uso no mapa plano)
//  objetos: w,h (tamanho em unidades do mundo), solid, flat (deitado no chão),
//           fw,fd (pegada em tiles: largura x profundidade)

export const TILESET_VERSION = 2;

const g = (body, bg) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${bg}"/>${body}</svg>`;
const S = (vb, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}">${body}</svg>`;
const dots = (color, pts, r = 2) => pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`).join('');
const blades = (color, pts) => pts.map(([x, y]) => `<path d="M${x} ${y}l2 -6l2 6z" fill="${color}"/>`).join('');
const heart = (x, y, s, c) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 3C-3 -1 -7 1 -5 4L0 9L5 4C7 1 3 -1 0 3z" fill="${c}"/>`;

// carinha fofa: olhos grandes com brilho, bochechas e presinha
export function face(cx, cy, s = 1, { fang = true, blush = '#ff8ac8', eye = '#141018', mouth = true } = {}) {
  const e = (x) => `<ellipse cx="${x}" cy="${cy}" rx="${3 * s}" ry="${3.8 * s}" fill="${eye}"/><circle cx="${x + s}" cy="${cy - 1.4 * s}" r="${1.2 * s}" fill="#fff"/>`;
  return e(cx - 7 * s) + e(cx + 7 * s)
    + (blush ? `<ellipse cx="${cx - 11 * s}" cy="${cy + 5 * s}" rx="${3 * s}" ry="${1.8 * s}" fill="${blush}" opacity=".7"/><ellipse cx="${cx + 11 * s}" cy="${cy + 5 * s}" rx="${3 * s}" ry="${1.8 * s}" fill="${blush}" opacity=".7"/>` : '')
    + (mouth ? `<path d="M${cx - 3 * s} ${cy + 5 * s}q${3 * s} ${3 * s} ${6 * s} 0" stroke="${eye}" stroke-width="${1.6 * s}" fill="none" stroke-linecap="round"/>` : '')
    + (fang && mouth ? `<path d="M${cx + 1 * s} ${cy + 6.2 * s}l${1 * s} ${2.4 * s}l${1 * s} ${-2.2 * s}z" fill="#fff"/>` : '');
}
const stitch = (x1, y1, x2, y2, n = 3) => {
  let p = `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#141018" stroke-width="1.6"/>`;
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t;
    p += `<path d="M${x - 2} ${y - 2}l4 4" stroke="#141018" stroke-width="1.4"/>`;
  }
  return p;
};

export const DEFAULT_TILESET = [
  // ---------------- CHÃO ----------------
  { id: 'grass', name: 'Grama sombria', cat: 'ground', walk: true, side: '#2a1f2a',
    svg: g(blades('#2f4436', [[6, 12], [22, 30], [40, 8], [52, 40], [12, 50], [32, 54], [46, 24]]) + dots('#6a4a8a', [[30, 14], [10, 34]], 1.2), '#3c5544') },
  { id: 'grass2', name: 'Grama com corações', cat: 'ground', walk: true, side: '#2a1f2a',
    svg: g(blades('#2f4436', [[8, 40], [40, 12], [50, 50]]) + heart(16, 12, 0.9, '#e85a9a') + heart(44, 32, 0.9, '#b0203a') + heart(24, 50, 0.8, '#f5b8d8'), '#3c5544') },
  { id: 'grassdark', name: 'Musgo', cat: 'ground', walk: true, side: '#2a1f2a',
    svg: g(blades('#2a3c30', [[6, 20], [30, 8], [48, 30], [18, 46], [40, 52]]) + dots('#4a6a50', [[14, 10], [50, 14], [34, 38]], 3), '#36503e') },
  { id: 'sand', name: 'Cinzas', cat: 'ground', walk: true, side: '#4a4250',
    svg: g(dots('#8e8494', [[10, 10], [30, 22], [50, 12], [18, 40], [44, 46], [56, 30], [28, 56]], 1.6) + dots('#5e5664', [[20, 26], [40, 6], [8, 54]], 1.2), '#736a7a') },
  { id: 'path', name: 'Trilha de ossinhos', cat: 'ground', walk: true, side: '#2a1f2a',
    svg: g(dots('#463a4e', [[12, 14], [40, 20], [24, 44], [50, 50]], 3.5) + '<path d="M26 10h10M24 8v4M38 8v4" stroke="#cfc4b4" stroke-width="2" stroke-linecap="round" opacity=".55"/>', '#58485e') },
  { id: 'stone', name: 'Calçada de lápide', cat: 'ground', walk: true, side: '#2a2434',
    svg: g('<rect x="2" y="2" width="28" height="28" rx="5" fill="#5a546a"/><rect x="34" y="2" width="28" height="28" rx="5" fill="#4e4860"/><rect x="2" y="34" width="28" height="28" rx="5" fill="#4e4860"/><rect x="34" y="34" width="28" height="28" rx="5" fill="#5a546a"/><path d="M14 12v8M10 15h8" stroke="#3a3448" stroke-width="2"/>', '#2a2434') },
  { id: 'water', name: 'Água escura', cat: 'ground', walk: false, side: '#1a3040',
    svg: g('<path d="M6 18q6 -5 12 0t12 0" stroke="#6ad0d8" stroke-width="2.5" fill="none" stroke-linecap="round" opacity=".8"/><path d="M32 44q6 -5 12 0t12 0" stroke="#6ad0d8" stroke-width="2.5" fill="none" stroke-linecap="round" opacity=".8"/><circle cx="48" cy="16" r="1.5" fill="#c8f0ff"/>', '#26506a') },
  { id: 'deepwater', name: 'Mar noturno', cat: 'ground', walk: false, side: '#121e32',
    svg: g('<path d="M10 30q6 -5 12 0t12 0" stroke="#4a8ab0" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="46" cy="48" r="1.2" fill="#a8d8ff"/>', '#1a3452') },
  { id: 'wood', name: 'Piso de madeira escura', cat: 'ground', walk: true, side: '#2a1820',
    svg: g('<rect y="0" width="64" height="15" fill="#4e3242"/><rect y="16" width="64" height="15" fill="#442a3a"/><rect y="32" width="64" height="15" fill="#4e3242"/><rect y="48" width="64" height="16" fill="#442a3a"/><path d="M20 0v15M50 16v15M10 32v15M38 48v16" stroke="#2a1820" stroke-width="1.5"/>', '#2a1820') },
  { id: 'tiles', name: 'Xadrez rosa e preto', cat: 'ground', walk: true, side: '#141018',
    svg: g('<rect x="1" y="1" width="30" height="30" fill="#f5b8d8"/><rect x="33" y="33" width="30" height="30" fill="#f5b8d8"/><rect x="33" y="1" width="30" height="30" fill="#1e1628"/><rect x="1" y="33" width="30" height="30" fill="#1e1628"/>', '#3a2a48') },
  { id: 'carpet', name: 'Carpete vinho', cat: 'ground', walk: true, side: '#3a0e1a',
    svg: g(heart(16, 12, 0.7, '#a8304a') + heart(48, 12, 0.7, '#a8304a') + heart(32, 30, 0.7, '#a8304a') + heart(16, 46, 0.7, '#a8304a') + heart(48, 46, 0.7, '#a8304a'), '#6a1a2e') },

  // ---------------- PAREDES (interiores) ----------------
  { id: 'wallpaper', name: 'Papel de parede de morcegos', cat: 'wall',
    svg: S('0 0 64 160', '<rect width="64" height="160" fill="#3b2a52"/><path d="M8 0v130M24 0v130M40 0v130M56 0v130" stroke="#34254a" stroke-width="6"/>'
      + [[16, 30], [48, 70], [16, 110]].map(([x, y]) => `<path transform="translate(${x} ${y})" d="M0 0q-6 -6 -12 -2q3 1 2 5q4 -2 5 1q2 -2 5 -1q3 -1 5 1q1 -3 5 -1q-1 -4 2 -5q-6 -4 -12 2z" fill="#a77bd0"/>`).join('')
      + '<rect y="128" width="64" height="32" fill="#1e1628"/><rect y="126" width="64" height="4" fill="#ff8ac8"/>') },
  { id: 'brick', name: 'Tijolo de masmorra', cat: 'wall',
    svg: S('0 0 64 160', '<rect width="64" height="160" fill="#4a2a3a"/>' + Array.from({ length: 10 }, (_, i) => `<path d="M0 ${i * 16}h64" stroke="#2a1820" stroke-width="2"/><path d="M${i % 2 ? 16 : 0} ${i * 16}v16M${i % 2 ? 48 : 32} ${i * 16}v16" stroke="#2a1820" stroke-width="2"/>`).join('') + '<path d="M20 40q2 10 0 14M44 90q2 8 0 12" stroke="#6a1a2e" stroke-width="2.5" stroke-linecap="round"/>') },
  { id: 'planks', name: 'Tábuas sombrias', cat: 'wall',
    svg: S('0 0 64 160', '<rect width="64" height="160" fill="#3a2a30"/><path d="M16 0v160M32 0v160M48 0v160" stroke="#1e1418" stroke-width="2"/><circle cx="8" cy="20" r="1.5" fill="#141018"/><circle cx="40" cy="90" r="1.5" fill="#141018"/><path d="M50 40l6 4l-6 4" stroke="#5a4a50" stroke-width="2" fill="none"/>') },
  { id: 'mint', name: 'Listras rosa e preto', cat: 'wall',
    svg: S('0 0 64 160', '<rect width="64" height="160" fill="#1e1628"/><path d="M8 0v130M40 0v130" stroke="#f5b8d8" stroke-width="10" opacity=".85"/>' + heart(24, 60, 1.1, '#ff8ac8') + heart(56, 100, 1.1, '#ff8ac8') + '<rect y="130" width="64" height="30" fill="#2a1f3d"/>') },

  // ---------------- OBJETOS ----------------
  { id: 'tree', name: 'Árvore roxa', cat: 'object', w: 1.8, h: 2.6, solid: true,
    svg: S('0 0 72 104', '<path d="M30 102v-36q-8 -6 -12 -14M42 102v-36q8 -6 12 -14" stroke="#2a1820" stroke-width="10" fill="none" stroke-linecap="round"/><rect x="29" y="60" width="14" height="42" rx="4" fill="#3a2430"/><circle cx="36" cy="40" r="30" fill="#4a2e6a"/><circle cx="20" cy="50" r="16" fill="#4a2e6a"/><circle cx="52" cy="50" r="16" fill="#4a2e6a"/><circle cx="28" cy="28" r="11" fill="#6a4a92"/>' + face(36, 46, 0.9, { fang: false }) ) },
  { id: 'fruittree', name: 'Árvore de maçãs vermelhas', cat: 'object', w: 1.8, h: 2.6, solid: true,
    svg: S('0 0 72 104', '<rect x="29" y="60" width="14" height="42" rx="4" fill="#3a2430"/><circle cx="36" cy="40" r="30" fill="#2e4a3a"/><circle cx="20" cy="50" r="16" fill="#2e4a3a"/><circle cx="52" cy="50" r="16" fill="#2e4a3a"/><circle cx="28" cy="28" r="11" fill="#3e5e4a"/>' + [[22, 44], [44, 30], [50, 54], [32, 58], [16, 30]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="#c0203a"/><circle cx="${x - 1.5}" cy="${y - 1.5}" r="1.4" fill="#ff8a9a"/>`).join('')) },
  { id: 'pine', name: 'Árvore morta', cat: 'object', w: 1.6, h: 2.8, solid: true,
    svg: S('0 0 64 112', '<path d="M32 110V40M32 70l-18 -20l-6 -12M14 50l-8 4M32 56l16 -18l4 -14M48 38l10 0M32 40l-6 -20M26 20l-8 -6M26 20l2 -12" stroke="#2e2230" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M24 110q8 -10 16 0z" fill="#2e2230"/><ellipse cx="32" cy="74" rx="4" ry="5" fill="#141018"/>' + face(32, 88, 0.6, { blush: '#ff8ac8' }) + '<circle cx="52" cy="22" r="3" fill="#ff8ac8"/>') },
  { id: 'bush', name: 'Arbusto com olhinhos', cat: 'object', w: 1.1, h: 0.9, solid: true,
    svg: S('0 0 64 52', '<ellipse cx="32" cy="32" rx="30" ry="20" fill="#2a3c34"/><circle cx="20" cy="24" r="14" fill="#33483e"/><circle cx="42" cy="22" r="14" fill="#33483e"/><circle cx="18" cy="26" r="4" fill="#fff"/><circle cx="19" cy="26" r="2" fill="#141018"/><circle cx="44" cy="20" r="4" fill="#fff"/><circle cx="45" cy="20" r="2" fill="#141018"/><circle cx="32" cy="38" r="3" fill="#fff"/><circle cx="32" cy="38" r="1.5" fill="#b0203a"/>') },
  { id: 'flower_red', name: 'Rosa negra', cat: 'object', w: 0.5, h: 0.6, solid: false,
    svg: S('0 0 40 48', '<path d="M20 48V22" stroke="#2f4436" stroke-width="3"/><path d="M20 38q-10 -4 -12 -12q10 2 12 12z" fill="#3c5544"/><circle cx="20" cy="15" r="11" fill="#2a1424"/><path d="M14 14q6 -8 12 0q-6 6 -12 0z" fill="#5a1a3a"/><path d="M17 15q3 -3 6 0" stroke="#b0203a" stroke-width="2" fill="none"/>') },
  { id: 'flower_yellow', name: 'Flor de olho', cat: 'object', w: 0.5, h: 0.6, solid: false,
    svg: S('0 0 40 48', '<path d="M20 48V22" stroke="#2f4436" stroke-width="3"/>' + dots('#a77bd0', [[20, 6], [11, 14], [29, 14], [14, 25], [26, 25]], 6) + '<circle cx="20" cy="17" r="6" fill="#fff"/><circle cx="20" cy="17" r="3.2" fill="#b0203a"/><circle cx="20" cy="17" r="1.4" fill="#141018"/>') },
  { id: 'flower_blue', name: 'Cogumelo fofo', cat: 'object', w: 0.5, h: 0.55, solid: false,
    svg: S('0 0 40 44', '<rect x="14" y="22" width="12" height="20" rx="5" fill="#efe6d8"/><path d="M2 24q0 -22 18 -22q18 0 18 22z" fill="#e85a9a"/>' + dots('#f5b8d8', [[12, 12], [26, 9], [30, 19]], 3) + face(20, 31, 0.45, { blush: '#ff8ac8' })) },
  { id: 'rock', name: 'Lápide fofa', cat: 'object', w: 0.8, h: 1.0, solid: true,
    svg: S('0 0 52 64', '<path d="M6 62V24q0 -20 20 -20q20 0 20 20v38z" fill="#6a6478"/><path d="M6 62V24q0 -20 20 -20q-12 6 -12 22v36z" fill="#7e7890"/><path d="M26 16v14M20 22h12" stroke="#3a3448" stroke-width="3" stroke-linecap="round"/>' + face(26, 42, 0.55) + '<rect x="2" y="58" width="48" height="6" rx="2" fill="#3a5040"/>') },
  { id: 'fence', name: 'Grade de ferro', cat: 'object', w: 1.0, h: 0.9, solid: true,
    svg: S('0 0 64 58', '<rect x="0" y="18" width="64" height="5" fill="#2a2434"/><rect x="0" y="42" width="64" height="5" fill="#2a2434"/>' + [6, 22, 38, 54].map(x => `<path d="M${x} 58V10" stroke="#2a2434" stroke-width="4"/><path d="M${x - 4} 12l4 -10l4 10z" fill="#2a2434"/>`).join('') + heart(32, 26, 1, '#e85a9a')) },
  { id: 'lamp', name: 'Lampião de vela', cat: 'object', w: 0.6, h: 2.2, solid: true,
    svg: S('0 0 28 104', '<rect x="11" y="24" width="6" height="76" fill="#1e1628"/><rect x="6" y="96" width="16" height="8" rx="2" fill="#1e1628"/><path d="M4 10h20l-3 16H7z" fill="#1e1628"/><rect x="7" y="12" width="14" height="12" fill="#a77bd0" opacity=".5"/><path d="M14 22q-4 -4 0 -9q4 5 0 9z" fill="#d8a8ff"/><circle cx="14" cy="5" r="3" fill="#1e1628"/>') },
  { id: 'bench', name: 'Banco de caixão', cat: 'object', w: 1.4, h: 0.9, solid: true,
    svg: S('0 0 90 58', '<path d="M10 4h70l6 10l-6 16h-70l-6 -16z" fill="#3a2430"/><path d="M45 8v18M38 14h14" stroke="#ff8ac8" stroke-width="3"/><rect x="2" y="32" width="86" height="10" rx="3" fill="#4e3242"/><rect x="10" y="42" width="6" height="16" fill="#1e1628"/><rect x="74" y="42" width="6" height="16" fill="#1e1628"/>') },
  { id: 'mailbox', name: 'Caixa de correio-morcego', cat: 'object', w: 0.6, h: 1.2, solid: true,
    svg: S('0 0 40 70', '<rect x="17" y="30" width="6" height="40" fill="#2a1820"/><path d="M6 32V16a14 14 0 0 1 28 0v16z" fill="#5b3a7a"/><path d="M6 16q-8 -6 -6 -14q6 4 10 8M34 16q8 -6 6 -14q-6 4 -10 8" fill="#3b2a52"/>' + face(20, 20, 0.45)) },
  { id: 'sign', name: 'Placa assombrada', cat: 'object', w: 0.9, h: 1.0, solid: true,
    svg: S('0 0 56 62', '<rect x="25" y="30" width="6" height="32" fill="#2a1820"/><path d="M2 8l50 -4l2 30l-50 2z" fill="#5a4a5e" stroke="#2a1820" stroke-width="3"/><path d="M12 16h30M12 26h20" stroke="#efe6d8" stroke-width="3" stroke-linecap="round"/><path d="M44 30l2 8" stroke="#b0203a" stroke-width="2.5" stroke-linecap="round"/>') },
  { id: 'table', name: 'Mesa com vela', cat: 'object', w: 1.3, h: 1.0, solid: true,
    svg: S('0 0 84 64', '<rect x="2" y="16" width="80" height="12" rx="4" fill="#4e3242"/><path d="M2 28h80l-6 10h-68z" fill="#6a1a2e"/><rect x="8" y="28" width="7" height="36" fill="#2a1820"/><rect x="69" y="28" width="7" height="36" fill="#2a1820"/><rect x="38" y="4" width="8" height="12" fill="#efe6d8"/><path d="M42 4q-3 -3 0 -6q3 3 0 6z" fill="#ff8ac8"/>') },
  { id: 'chair', name: 'Cadeira gótica', cat: 'object', w: 0.6, h: 1.1, solid: true,
    svg: S('0 0 38 68', '<path d="M4 38V10l8 -8l7 6l7 -6l8 8v28z" fill="#3a2430"/><path d="M9 34V12l10 -4l10 4v22z" fill="#6a1a2e"/>' + heart(19, 18, 1, '#ff8ac8') + '<rect x="2" y="38" width="34" height="8" rx="2" fill="#4e3242"/><rect x="5" y="46" width="5" height="22" fill="#2a1820"/><rect x="28" y="46" width="5" height="22" fill="#2a1820"/>') },
  { id: 'bed', name: 'Cama de caixão', cat: 'object', w: 1.8, h: 1.1, solid: true, fw: 2, fd: 1,
    svg: S('0 0 116 70', '<path d="M2 30l14 -26h18l8 26z" fill="#3a2430"/><path d="M12 22l8 -12M16 16h10" stroke="#ff8ac8" stroke-width="2.5"/><rect x="10" y="32" width="100" height="28" rx="6" fill="#2a1820"/><rect x="40" y="28" width="66" height="28" rx="6" fill="#5b3a7a"/>' + heart(74, 36, 1.3, '#f5b8d8') + '<rect x="16" y="24" width="24" height="14" rx="7" fill="#efe6d8"/><rect x="12" y="60" width="6" height="10" fill="#141018"/><rect x="100" y="60" width="6" height="10" fill="#141018"/>') },
  { id: 'plant', name: 'Planta carnívora', cat: 'object', w: 0.7, h: 1.0, solid: true,
    svg: S('0 0 44 64', '<path d="M10 44h24l-4 20H14z" fill="#3a2a48"/><path d="M22 46q-2 -14 0 -22" stroke="#2f4436" stroke-width="4" fill="none"/><path d="M22 26q-18 0 -18 -14q10 -10 18 0q8 -10 18 0q0 14 -18 14z" fill="#3e5e4a"/><path d="M6 12q16 10 32 0" stroke="#b0203a" stroke-width="5" fill="none"/>' + [10, 16, 22, 28, 34].map(x => `<path d="M${x} ${x === 22 ? 15 : 13}l2 4l2 -4z" fill="#fff"/>`).join('') + '<circle cx="15" cy="6" r="2" fill="#ff8ac8"/><circle cx="29" cy="6" r="2" fill="#ff8ac8"/>') },
  { id: 'bookshelf', name: 'Estante de grimórios', cat: 'object', w: 1.2, h: 1.8, solid: true,
    svg: S('0 0 64 96', '<rect width="64" height="96" rx="3" fill="#3a2430"/><rect x="4" y="4" width="56" height="26" fill="#1e1418"/><rect x="4" y="34" width="56" height="26" fill="#1e1418"/><rect x="4" y="64" width="56" height="28" fill="#1e1418"/>' + [['#6a1a2e', 6], ['#5b3a7a', 14], ['#2a5a6a', 22], ['#e85a9a', 30], ['#3a3448', 42]].map(([c, x]) => `<rect x="${x}" y="8" width="7" height="22" fill="${c}"/><rect x="${x + 6}" y="38" width="7" height="22" fill="${c}"/>`).join('') + '<circle cx="20" cy="80" r="8" fill="#efe6d8"/><circle cx="17" cy="79" r="2" fill="#141018"/><circle cx="23" cy="79" r="2" fill="#141018"/><path d="M17 85h6" stroke="#141018" stroke-width="1.5"/>') },
  { id: 'rug', name: 'Tapete de morcego', cat: 'object', w: 1.8, h: 1.2, solid: false, flat: true,
    svg: S('0 0 96 64', '<path d="M48 18q-24 -22 -46 -6q10 4 8 18q12 -6 16 4q8 -4 12 4q4 -4 10 -4q6 0 10 4q4 -8 12 -4q4 -10 16 -4q-2 -14 8 -18q-22 -16 -46 6z" fill="#3b2a52"/><circle cx="48" cy="34" r="16" fill="#5b3a7a"/>' + face(48, 32, 0.8)) },
  { id: 'tv', name: 'TV com fantasminha', cat: 'object', w: 1.0, h: 1.0, solid: true,
    svg: S('0 0 64 64', '<rect x="2" y="6" width="60" height="42" rx="6" fill="#1e1628"/><rect x="8" y="12" width="48" height="30" rx="3" fill="#2a5a6a"/><path d="M24 40v-14q0 -10 8 -10q8 0 8 10v14l-3 -3l-2 3l-3 -3l-2 3l-3 -3z" fill="#efe6d8"/><circle cx="29" cy="25" r="1.6" fill="#141018"/><circle cx="35" cy="25" r="1.6" fill="#141018"/><rect x="10" y="48" width="44" height="16" fill="#3a2430"/>') },

  // ---------------- CRIATURAS (sprites para NPCs) ----------------
  { id: 'slime', name: 'Gosminha', cat: 'creature', w: 0.9, h: 0.75,
    svg: S('0 0 64 54', '<path d="M4 50q-4 -30 28 -46q32 16 28 46z" fill="#7a4fa0"/><path d="M4 50q-4 -30 28 -46q-20 18 -14 46z" fill="#a77bd0"/><path d="M50 50q2 4 0 4q-2 0 0 -4M14 50q2 5 0 5q-2 0 0 -5" fill="#7a4fa0"/>' + stitch(40, 14, 48, 22, 2) + face(32, 32, 1)) },
  { id: 'slime_blue', name: 'Gosma Rainha', cat: 'creature', w: 1.1, h: 1.0,
    svg: S('0 0 64 60', '<path d="M4 58q-4 -30 28 -46q32 16 28 46z" fill="#6a1a2e"/><path d="M4 58q-4 -30 28 -46q-20 18 -14 46z" fill="#b0203a"/><path d="M18 14l3 -12l6 8l5 -10l5 10l6 -8l3 12z" fill="#141018"/><circle cx="32" cy="8" r="2" fill="#ff8ac8"/><path d="M18 30l8 3M46 30l-8 3" stroke="#141018" stroke-width="2.5"/>' + face(32, 38, 1, { blush: '#ff8ac8' })) },
  { id: 'bat', name: 'Morceguinho', cat: 'creature', w: 1.0, h: 0.8,
    svg: S('0 0 80 64', '<path d="M40 24q-20 -20 -38 -8q8 4 6 14q10 -4 14 4q6 -6 18 -2z" fill="#2a1f3d"/><path d="M40 24q20 -20 38 -8q-8 4 -6 14q-10 -4 -14 4q-6 -6 -18 -2z" fill="#2a1f3d"/><circle cx="40" cy="34" r="15" fill="#3b2a52"/><path d="M29 24l-3 -12l9 7M51 24l3 -12l-9 7" fill="#3b2a52"/><path d="M33 16l-4 4l4 2zM47 16l4 4l-4 2z" fill="#ff8ac8"/>' + face(40, 33, 0.75)) },
  { id: 'bunny', name: 'Coelho remendado', cat: 'creature', w: 0.7, h: 0.95,
    svg: S('0 0 48 66', '<ellipse cx="15" cy="16" rx="5" ry="14" fill="#cfc4d8"/><path d="M33 4q8 4 4 16q-2 8 -6 10q-4 -6 -2 -14z" fill="#cfc4d8"/><ellipse cx="15" cy="16" rx="2" ry="9" fill="#e85a9a"/>' + stitch(30, 10, 36, 16, 2) + '<ellipse cx="24" cy="50" rx="16" ry="14" fill="#cfc4d8"/><circle cx="24" cy="34" r="12" fill="#e4dcea"/><path d="M15 31l4 4M19 31l-4 4" stroke="#141018" stroke-width="2"/><circle cx="29" cy="33" r="2.6" fill="#141018"/><circle cx="29.6" cy="32" r=".9" fill="#fff"/><path d="M22 39l2 2l2 -2" stroke="#b0203a" stroke-width="2" fill="none"/>' + stitch(16, 50, 30, 52, 3)) },
  { id: 'ghost', name: 'Fantasminha', cat: 'creature', w: 0.9, h: 1.1,
    svg: S('0 0 56 68', '<path d="M4 64v-36q0 -24 24 -24q24 0 24 24v36l-8 -6l-8 6l-8 -6l-8 6l-8 -6z" fill="#e8e0f4" stroke="#a77bd0" stroke-width="2"/><path d="M38 8q8 -6 12 0q-4 4 -12 0z M38 8q-2 -8 4 -10" fill="#ff8ac8"/>' + face(28, 30, 0.9)) },

  // ---------------- PORTAIS (levam a cômodos) ----------------
  { id: 'house_red', name: 'Casinha assombrada', cat: 'portal', w: 3.0, h: 3.0, solid: true, fw: 3, fd: 2,
    svg: S('0 0 120 120', '<rect x="14" y="54" width="92" height="64" fill="#4a3a58"/><path d="M4 58L60 8l56 50z" fill="#2a1f3d"/><path d="M4 58L60 8l56 50h-12L60 20L16 58z" fill="#1e1628"/><rect x="48" y="78" width="24" height="40" rx="12" fill="#1e1418"/><circle cx="67" cy="99" r="2" fill="#ff8ac8"/><rect x="22" y="70" width="18" height="18" rx="9" fill="#ffd27a" stroke="#1e1628" stroke-width="3"/><rect x="80" y="70" width="18" height="18" rx="9" fill="#ffd27a" stroke="#1e1628" stroke-width="3"/><circle cx="28" cy="80" r="2" fill="#141018"/><circle cx="34" cy="80" r="2" fill="#141018"/><circle cx="86" cy="80" r="2" fill="#141018"/><circle cx="92" cy="80" r="2" fill="#141018"/><path d="M60 26q-6 -6 -12 -2q3 1 2 5q4 -2 5 1q2 -2 5 -1q3 -1 5 1q1 -3 5 -1q-1 -4 2 -5q-6 -4 -12 2z" fill="#a77bd0"/><rect x="82" y="20" width="10" height="22" fill="#2a1f3d"/>' + heart(60, 60, 1.4, '#e85a9a')) },
  { id: 'house_blue', name: 'Mansão sombria', cat: 'portal', w: 3.0, h: 3.0, solid: true, fw: 3, fd: 2,
    svg: S('0 0 120 120', '<rect x="14" y="54" width="92" height="64" fill="#2a3a4a"/><path d="M4 58L32 14l14 18L60 4l14 28l14 -18l28 44z" fill="#1e1628"/><rect x="48" y="78" width="24" height="40" fill="#141018"/><path d="M48 78q12 -12 24 0" fill="#141018"/><circle cx="67" cy="99" r="2" fill="#6ad0c0"/><rect x="22" y="68" width="16" height="22" fill="#6ad0c0" opacity=".7" stroke="#141018" stroke-width="3"/><rect x="82" y="68" width="16" height="22" fill="#6ad0c0" opacity=".7" stroke="#141018" stroke-width="3"/><circle cx="60" cy="40" r="7" fill="#ffd27a"/><path d="M57 40h6" stroke="#141018" stroke-width="1.5"/>') },
  { id: 'shop', name: 'Loja de poções', cat: 'portal', w: 3.4, h: 2.8, solid: true, fw: 3, fd: 2,
    svg: S('0 0 136 112', '<rect x="8" y="30" width="120" height="80" fill="#3b2a52"/><path d="M0 30h136l-8 -24H8z" fill="#1e1628"/>' + Array.from({ length: 8 }, (_, i) => `<path d="M${i * 17} 30h17v8a8.5 8.5 0 0 1 -17 0z" fill="${i % 2 ? '#f5b8d8' : '#1e1628'}"/>`).join('') + '<rect x="54" y="62" width="28" height="48" rx="14" fill="#141018" stroke="#ff8ac8" stroke-width="3"/><rect x="16" y="56" width="30" height="26" fill="#2a5a6a" stroke="#141018" stroke-width="4"/><rect x="90" y="56" width="30" height="26" fill="#2a5a6a" stroke="#141018" stroke-width="4"/><path d="M28 62h6v4l4 6q2 8 -7 8q-9 0 -7 -8l4 -6z" fill="#e85a9a"/><path d="M102 62h6v4l4 6q2 8 -7 8q-9 0 -7 -8l4 -6z" fill="#6ad0c0"/>') },
  { id: 'door', name: 'Porta gótica', cat: 'portal', w: 1.0, h: 2.0, solid: true,
    svg: S('0 0 48 96', '<path d="M2 96V24q0 -22 22 -22q22 0 22 22v72z" fill="#141018"/><path d="M6 96V26q0 -18 18 -18q18 0 18 18v70z" fill="#4e3242"/><path d="M24 8v88" stroke="#2a1820" stroke-width="2"/><circle cx="32" cy="56" r="3" fill="#ff8ac8"/>' + heart(16, 30, 1, '#6a1a2e')) },
  { id: 'exitmat', name: 'Saída (capacho)', cat: 'portal', w: 1.2, h: 0.8, solid: false, flat: true,
    svg: S('0 0 72 48', '<rect x="2" y="2" width="68" height="44" rx="6" fill="#1e1628"/><rect x="8" y="8" width="56" height="32" rx="4" fill="#5b3a7a"/><path d="M24 24h24M40 16l8 8l-8 8" stroke="#f5b8d8" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>') },
  { id: 'cave', name: 'Caverna de caveira', cat: 'portal', w: 2.4, h: 2.2, solid: true, fw: 2, fd: 1,
    svg: S('0 0 96 88', '<path d="M2 88Q0 20 30 8Q60 -6 84 20Q100 40 94 88z" fill="#4a4458"/><ellipse cx="32" cy="40" rx="10" ry="12" fill="#141018"/><ellipse cx="64" cy="40" rx="10" ry="12" fill="#141018"/><circle cx="34" cy="38" r="2.5" fill="#ff8ac8"/><circle cx="66" cy="38" r="2.5" fill="#ff8ac8"/><path d="M28 88Q28 58 48 56Q68 58 68 88z" fill="#141018"/><path d="M34 62v8M42 58v10M54 58v10M62 62v8" stroke="#efe6d8" stroke-width="5"/>') },
];

export function tilesetMap(entries) {
  const m = new Map();
  for (const e of entries) m.set(e.id, e);
  return m;
}
