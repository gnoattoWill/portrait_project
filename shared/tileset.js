// Tileset padrão — estilo "dark punk místico": traço grosso de tinta, formas
// angulosas, espinhos, tachas, arame farpado, runas e olhos que brilham.
// Paleta: quase-preto, verde tóxico, vermelho-sangue, violeta místico e osso.
// Campos:
//  id, name, cat: 'ground' | 'object' | 'portal' | 'wall' | 'creature'
//  svg: string SVG (use viewBox)
//  ground: walk (andável), side (cor lateral)
//  objetos: w,h (tamanho em unidades do mundo), solid, flat (deitado no chão),
//           fw,fd (pegada em tiles: largura x profundidade)

export const TILESET_VERSION = 3;

const INK = '#0e0b10';
const O = `stroke="${INK}" stroke-width="2.6" stroke-linejoin="miter" stroke-miterlimit="8"`;
const g = (body, bg) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${bg}"/>${body}</svg>`;
const S = (vb, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}">${body}</svg>`;
const dots = (color, pts, r = 2, op = 1) => pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" opacity="${op}"/>`).join('');
const blades = (color, pts) => pts.map(([x, y]) => `<path d="M${x} ${y}l1 -7l1 4l2 -6l1 9z" fill="${color}"/>`).join('');
// olho que brilha (halo + íris + brilho)
export const glowEye = (cx, cy, r, c) => `<circle cx="${cx}" cy="${cy}" r="${r * 1.9}" fill="${c}" opacity=".22"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="${c}"/><circle cx="${cx - r * 0.3}" cy="${cy - r * 0.3}" r="${r * 0.35}" fill="#fff" opacity=".9"/>`;
const rune = (x, y, s, c, op = 1) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -6v12M0 -6l4 4M0 0l-4 3M0 2l4 3" stroke="${c}" stroke-width="1.6" fill="none" stroke-linecap="round" opacity="${op}"/>`;
const studs = (pts, c = '#c8c0c8') => pts.map(([x, y]) => `<path d="M${x} ${y - 2.4}l2.4 2.4l-2.4 2.4l-2.4 -2.4z" fill="${c}" stroke="${INK}" stroke-width="1"/>`).join('');
const teeth = (x, y, w, n, h = 4) => { let d = `M${x} ${y}`; const s = w / n; for (let i = 0; i < n; i++) d += `l${s / 2} ${h}l${s / 2} ${-h}`; return `<path d="${d}z" fill="#d8d0c0" stroke="${INK}" stroke-width="1.2"/>`; };
const barb = (x1, x2, y) => { let d = `<path d="M${x1} ${y}H${x2}" stroke="#6a6470" stroke-width="1.6"/>`; for (let x = x1 + 4; x < x2; x += 9) d += `<path d="M${x - 2} ${y - 3}l4 6M${x + 2} ${y - 3}l-4 6" stroke="#8a8490" stroke-width="1.4"/>`; return d; };

export const DEFAULT_TILESET = [
  // ---------------- CHÃO ----------------
  { id: 'grass', name: 'Grama morta', cat: 'ground', walk: true, side: '#16121a',
    svg: g(blades('#161c16', [[6, 14], [22, 32], [40, 10], [52, 42], [12, 52], [32, 56], [46, 26]]) + dots('#4a3a2a', [[30, 16], [10, 36]], 1.2), '#232a22') },
  { id: 'grass2', name: 'Grama com runas', cat: 'ground', walk: true, side: '#16121a',
    svg: g(blades('#161c16', [[8, 42], [40, 14], [50, 52]]) + rune(18, 16, 1, '#8aff6a', 0.45) + rune(46, 40, 0.9, '#b06aff', 0.4), '#232a22') },
  { id: 'grassdark', name: 'Musgo podre', cat: 'ground', walk: true, side: '#16121a',
    svg: g(dots('#2e3a26', [[14, 12], [50, 16], [34, 40], [12, 50]], 6) + blades('#141a14', [[6, 22], [30, 10], [48, 32], [40, 54]]), '#1e2620') },
  { id: 'sand', name: 'Cinzas', cat: 'ground', walk: true, side: '#1c181c',
    svg: g(dots('#4e464c', [[10, 10], [30, 22], [50, 12], [18, 40], [44, 46], [56, 30], [28, 56]], 1.6) + dots('#241e22', [[20, 26], [40, 6], [8, 54]], 1.4) + '<path d="M36 34l6 2l-4 3z" fill="#5a2a1a"/>', '#3a3438') },
  { id: 'path', name: 'Trilha de ossos', cat: 'ground', walk: true, side: '#16121a',
    svg: g(dots('#241c1c', [[12, 14], [40, 20], [24, 44], [50, 50]], 4) + '<path d="M24 10h14M22 7v6M40 7v6M10 40l10 6M8 42l4 -5M18 49l4 -5" stroke="#a89c88" stroke-width="2.4" stroke-linecap="round" opacity=".55"/>', '#2e2626') },
  { id: 'stone', name: 'Pedra de cripta', cat: 'ground', walk: true, side: '#0e0b10',
    svg: g('<rect x="2" y="2" width="28" height="28" fill="#36303e"/><rect x="34" y="2" width="28" height="28" fill="#2e2a34"/><rect x="2" y="34" width="28" height="28" fill="#2e2a34"/><rect x="34" y="34" width="28" height="28" fill="#36303e"/><path d="M40 8l6 10l-3 6M8 44l9 4l3 8" stroke="#0e0b10" stroke-width="1.6" fill="none"/>' + rune(16, 16, 0.9, '#5a4a68'), '#0e0b10') },
  { id: 'water', name: 'Água tóxica', cat: 'ground', walk: false, side: '#0e1a18',
    svg: g('<path d="M6 18l6 -4l6 4l6 -4l6 4" stroke="#3ad0b0" stroke-width="2.4" fill="none"/><path d="M32 44l6 -4l6 4l6 -4l6 4" stroke="#3ad0b0" stroke-width="2.4" fill="none"/>' + dots('#8aff6a', [[48, 16], [14, 46]], 2, 0.8) + dots('#8aff6a', [[52, 22]], 1.2, 0.6), '#1a3a34') },
  { id: 'deepwater', name: 'Mar negro', cat: 'ground', walk: false, side: '#060a10',
    svg: g('<path d="M10 30l6 -4l6 4l6 -4l6 4" stroke="#2a4a6a" stroke-width="2" fill="none"/><circle cx="46" cy="48" r="1.2" fill="#6a8ab0"/>', '#0e1a24') },
  { id: 'wood', name: 'Assoalho podre', cat: 'ground', walk: true, side: '#120a0a',
    svg: g('<rect y="0" width="64" height="15" fill="#2e1e1e"/><rect y="16" width="64" height="15" fill="#261818"/><rect y="32" width="64" height="15" fill="#2e1e1e"/><rect y="48" width="64" height="16" fill="#261818"/><path d="M20 0v15M50 16v15M10 32v15M38 48v16" stroke="#0e0b10" stroke-width="2"/>' + dots('#6a6470', [[4, 7], [17, 7], [46, 23], [54, 23], [6, 39], [14, 39]], 1.1) + '<path d="M28 38l8 4" stroke="#0e0b10" stroke-width="2"/>', '#120a0a') },
  { id: 'tiles', name: 'Ladrilho de cripta', cat: 'ground', walk: true, side: '#0e0b10',
    svg: g('<rect x="1" y="1" width="30" height="30" fill="#3a1a22"/><rect x="33" y="33" width="30" height="30" fill="#3a1a22"/><rect x="33" y="1" width="30" height="30" fill="#141018"/><rect x="1" y="33" width="30" height="30" fill="#141018"/><path d="M8 8l16 16M24 8l-16 16" stroke="#5a2a32" stroke-width="1.4"/>', '#0e0b10') },
  { id: 'carpet', name: 'Tapete de sangue', cat: 'ground', walk: true, side: '#200408',
    svg: g('<circle cx="32" cy="32" r="22" fill="none" stroke="#7a1a24" stroke-width="2"/><circle cx="32" cy="32" r="15" fill="none" stroke="#7a1a24" stroke-width="1.2"/>' + rune(32, 13, 0.6, '#9a2a34') + rune(51, 32, 0.6, '#9a2a34') + rune(32, 51, 0.6, '#9a2a34') + rune(13, 32, 0.6, '#9a2a34'), '#4a0a14') },

  // ---------------- PAREDES (interiores) ----------------
  { id: 'wallpaper', name: 'Parede de sigilos', cat: 'wall',
    svg: S('0 0 64 160', '<rect width="64" height="160" fill="#1c1424"/><path d="M0 30h64M0 80h64" stroke="#140e1a" stroke-width="3"/>' + rune(16, 50, 1.4, '#b06aff', 0.5) + rune(48, 100, 1.4, '#b06aff', 0.5) + '<circle cx="48" cy="50" r="6" fill="none" stroke="#5a3a78" stroke-width="1.5"/><circle cx="48" cy="50" r="2" fill="#b06aff" opacity=".6"/><rect y="128" width="64" height="32" fill="#0e0b10"/><rect y="126" width="64" height="3" fill="#6a2a8a"/>') },
  { id: 'brick', name: 'Tijolo de masmorra', cat: 'wall',
    svg: S('0 0 64 160', '<rect width="64" height="160" fill="#2a1a20"/>' + Array.from({ length: 10 }, (_, i) => `<path d="M0 ${i * 16}h64" stroke="#0e0b10" stroke-width="2.5"/><path d="M${i % 2 ? 16 : 0} ${i * 16}v16M${i % 2 ? 48 : 32} ${i * 16}v16" stroke="#0e0b10" stroke-width="2.5"/>`).join('') + '<path d="M20 40v16l-2 6M44 90v10" stroke="#6a0a18" stroke-width="3" stroke-linecap="round"/><path d="M6 120h20" stroke="#3a3440" stroke-width="3"/><circle cx="16" cy="124" r="3" fill="none" stroke="#3a3440" stroke-width="2"/>') },
  { id: 'planks', name: 'Madeira queimada', cat: 'wall',
    svg: S('0 0 64 160', '<rect width="64" height="160" fill="#1e1416"/><path d="M16 0v160M32 0v160M48 0v160" stroke="#0e0b10" stroke-width="2.5"/>' + dots('#ff6a2a', [[24, 60], [40, 110]], 1.2, 0.7) + '<path d="M2 30l12 8M50 70l10 -6" stroke="#0e0b10" stroke-width="2"/>' + dots('#6a6470', [[8, 10], [24, 10], [40, 10], [56, 10]], 1.4)) },
  { id: 'mint', name: 'Grafite punk', cat: 'wall',
    svg: S('0 0 64 160', '<rect width="64" height="160" fill="#141018"/><path d="M6 30l10 14l8 -18l10 22l8 -16l14 12" stroke="#8aff6a" stroke-width="3.5" fill="none" stroke-linejoin="miter"/><path d="M10 80l20 20M30 80l-20 20" stroke="#c0102a" stroke-width="4"/><circle cx="46" cy="92" r="9" fill="none" stroke="#b06aff" stroke-width="3"/><path d="M42 90h2M48 90h2M43 96h6" stroke="#b06aff" stroke-width="2"/><path d="M50 40v20" stroke="#8aff6a" stroke-width="2" opacity=".6"/><rect y="130" width="64" height="30" fill="#0e0b10"/>') },

  // ---------------- OBJETOS ----------------
  { id: 'tree', name: 'Árvore retorcida', cat: 'object', w: 1.8, h: 2.7, solid: true,
    svg: S('0 0 72 108', `<path d="M30 106l2 -40l-12 -22l-10 -4M32 70l14 -26l14 -8M44 46l2 -16M22 46l-6 -14" stroke="${INK}" stroke-width="9" fill="none" stroke-linecap="square"/><path d="M30 106l2 -40l-12 -22l-10 -4M32 70l14 -26l14 -8M44 46l2 -16M22 46l-6 -14" stroke="#2a2026" stroke-width="5" fill="none" stroke-linecap="square"/><path d="M4 40l10 -14l14 2l6 -14l14 6l12 -6l8 16l-6 10l-16 -4l-14 6l-12 -6z" fill="#2a1a34" ${O}/>` + glowEye(28, 78, 2.4, '#b06aff') + glowEye(36, 78, 2.4, '#b06aff') + `<path d="M26 86l3 3l3 -3l3 3l3 -3" stroke="${INK}" stroke-width="2" fill="none"/>`) },
  { id: 'fruittree', name: 'Árvore de frutos-sangue', cat: 'object', w: 1.8, h: 2.7, solid: true,
    svg: S('0 0 72 108', `<path d="M30 106v-44h12v44z" fill="#2a2026" ${O}/><path d="M6 54l6 -26l18 -16l18 2l16 18l2 22l-14 10h-34z" fill="#18221c" ${O}/><path d="M18 30l12 -10l12 4" stroke="#2a3a2a" stroke-width="3" fill="none"/>` + [[20, 44], [44, 30], [52, 50], [32, 58], [16, 30]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5.5" fill="#c0102a" ${O}/><circle cx="${x - 1.5}" cy="${y - 1.5}" r="1.4" fill="#ff6a7a"/><path d="M${x} ${y + 5}v4" stroke="#c0102a" stroke-width="1.6"/>`).join('')) },
  { id: 'pine', name: 'Árvore de espinhos', cat: 'object', w: 1.6, h: 2.9, solid: true,
    svg: S('0 0 64 116', `<path d="M32 114V20M32 76l-20 -18l-8 -14M32 60l18 -16l6 -16M32 40l-10 -16M32 30l10 -14" stroke="${INK}" stroke-width="8" fill="none"/><path d="M32 114V20M32 76l-20 -18l-8 -14M32 60l18 -16l6 -16M32 40l-10 -16M32 30l10 -14" stroke="#241c24" stroke-width="4" fill="none"/>` + [[18, 64], [12, 52], [44, 50], [52, 36], [26, 30], [38, 22], [32, 90]].map(([x, y]) => `<path d="M${x} ${y}l-5 -2l5 -1zM${x} ${y}l5 -2l-5 -1z" fill="${INK}"/>`).join('') + glowEye(32, 96, 2, '#8aff6a') + `<path d="M22 114l10 -8l10 8z" fill="#241c24" ${O}/>`) },
  { id: 'bush', name: 'Arbusto de espinhos', cat: 'object', w: 1.1, h: 0.9, solid: true,
    svg: S('0 0 64 52', `<path d="M2 50l4 -18l-4 -8l12 -2l4 -12l10 6l8 -10l6 10l12 -6l2 12l8 6l-4 8l4 14z" fill="#141a16" ${O}/>` + glowEye(22, 34, 2.4, '#c0102a') + glowEye(30, 33, 2, '#c0102a') + glowEye(46, 28, 1.8, '#c0102a') + `<path d="M8 30l-6 -4M58 34l6 -4M30 12l-2 -8" stroke="${INK}" stroke-width="2"/>`) },
  { id: 'flower_red', name: 'Rosa de sangue', cat: 'object', w: 0.5, h: 0.65, solid: false,
    svg: S('0 0 40 52', `<path d="M20 52V22" stroke="${INK}" stroke-width="3.5"/><path d="M14 36l-6 -2M24 42l6 -3" stroke="${INK}" stroke-width="2"/><path d="M8 14l6 -10l6 4l6 -4l6 10l-4 10h-16z" fill="#8a0a1a" ${O}/><path d="M15 12l5 5l5 -5" stroke="#c0102a" stroke-width="2" fill="none"/><path d="M14 24v6M26 24v8" stroke="#c0102a" stroke-width="2" stroke-linecap="round"/>`) },
  { id: 'flower_yellow', name: 'Flor-olho', cat: 'object', w: 0.5, h: 0.65, solid: false,
    svg: S('0 0 40 52', `<path d="M20 52V24" stroke="${INK}" stroke-width="3.5"/><path d="M20 4l5 8l9 -2l-3 9l7 6l-9 3l-1 9l-8 -5l-8 5l-1 -9l-9 -3l7 -6l-3 -9l9 2z" fill="#2a1a34" ${O}/><ellipse cx="20" cy="20" rx="7" ry="5" fill="#d8d0c0" stroke="${INK}" stroke-width="1.6"/>` + glowEye(20, 20, 3, '#8aff6a') + `<circle cx="20" cy="20" r="1.4" fill="${INK}"/>`) },
  { id: 'flower_blue', name: 'Cogumelo venenoso', cat: 'object', w: 0.5, h: 0.55, solid: false,
    svg: S('0 0 40 44', `<path d="M14 42l2 -20h8l2 20z" fill="#b8b0a8" ${O}/><path d="M2 24l6 -14l12 -8l12 8l6 14z" fill="#2a3a1a" ${O}/>` + dots('#8aff6a', [[12, 16], [26, 11], [30, 20], [18, 21]], 2.4, 0.9) + `<path d="M17 30h6" stroke="${INK}" stroke-width="1.6"/><circle cx="17" cy="27" r="1" fill="${INK}"/><circle cx="23" cy="27" r="1" fill="${INK}"/>`) },
  { id: 'rock', name: 'Lápide rachada', cat: 'object', w: 0.8, h: 1.05, solid: true,
    svg: S('0 0 52 68', `<path d="M6 64V24l6 -14l14 -6l14 6l6 14v40z" fill="#3a3640" ${O}/><path d="M26 4l-4 14l6 8l-4 12" stroke="${INK}" stroke-width="2" fill="none"/>` + rune(16, 34, 1, '#8aff6a', 0.7) + `<path d="M12 48h26M12 54h18" stroke="#24202a" stroke-width="2.4"/><path d="M2 62h48v6h-48z" fill="#1e2620" ${O}/><path d="M6 60l4 -6l2 6M40 60l3 -5l2 5" fill="#2e3a26"/>`) },
  { id: 'fence', name: 'Cerca de arame farpado', cat: 'object', w: 1.0, h: 0.9, solid: true,
    svg: S('0 0 64 58', [8, 56].map(x => `<path d="M${x - 3} 58V12l3 -8l3 8v46z" fill="#2a2026" ${O}/>`).join('') + barb(0, 64, 20) + barb(0, 64, 34) + barb(0, 64, 48)) },
  { id: 'lamp', name: 'Lanterna de alma', cat: 'object', w: 0.6, h: 2.2, solid: true,
    svg: S('0 0 28 104', `<rect x="11" y="28" width="6" height="72" fill="#1c1820" ${O}/><path d="M4 102h20l-3 -6h-14z" fill="#1c1820" ${O}/><path d="M5 10h18l-2 18h-14z" fill="#0e1a14" ${O}/><path d="M9 10v18M14 10v18M19 10v18" stroke="${INK}" stroke-width="1.4"/><circle cx="14" cy="20" r="8" fill="#8aff6a" opacity=".25"/><path d="M14 26q-5 -5 0 -12q5 7 0 12z" fill="#8aff6a"/><path d="M14 2l5 8h-10z" fill="#1c1820" ${O}/>`) },
  { id: 'bench', name: 'Banco com cravos', cat: 'object', w: 1.4, h: 0.9, solid: true,
    svg: S('0 0 90 58', `<rect x="4" y="6" width="82" height="20" fill="#2a2026" ${O}/>` + studs([[14, 16], [30, 16], [46, 16], [62, 16], [78, 16]]) + `<rect x="2" y="30" width="86" height="10" fill="#3a2a30" ${O}/><path d="M10 40v18M80 40v18" stroke="${INK}" stroke-width="6"/><path d="M4 6l4 -6l4 6M78 6l4 -6l4 6" fill="#6a6470" ${O}/>`) },
  { id: 'mailbox', name: 'Caixa de correio-caixão', cat: 'object', w: 0.6, h: 1.2, solid: true,
    svg: S('0 0 40 70', `<rect x="17" y="34" width="6" height="36" fill="#1c1820" ${O}/><path d="M10 6h20l6 10l-6 20h-20l-6 -20z" fill="#2a1a20" ${O}/><path d="M20 10v18M14 16h12" stroke="#c0102a" stroke-width="2.4"/><path d="M34 12h6v6" stroke="${INK}" stroke-width="2.4" fill="none"/>`) },
  { id: 'sign', name: 'Placa de aviso', cat: 'object', w: 0.9, h: 1.05, solid: true,
    svg: S('0 0 56 64', `<rect x="25" y="32" width="6" height="32" fill="#1c1820" ${O}/><path d="M2 8l50 -4l2 30l-50 3z" fill="#1c1820" ${O}/><path d="M14 12l14 16M28 12l-14 16" stroke="#c0102a" stroke-width="4"/><path d="M34 14h12M34 22h8" stroke="#8aff6a" stroke-width="2.6"/><path d="M44 30l1 8" stroke="#8aff6a" stroke-width="2" stroke-linecap="round"/>`) },
  { id: 'table', name: 'Mesa de ritual', cat: 'object', w: 1.3, h: 1.05, solid: true,
    svg: S('0 0 84 66', `<path d="M2 20h80v10h-80z" fill="#2a1a20" ${O}/><path d="M8 30l-2 36M76 30l2 36" stroke="${INK}" stroke-width="6"/><path d="M4 30h76l-8 12h-60z" fill="#4a0a14" ${O}/>` + [16, 66].map(x => `<rect x="${x - 3}" y="8" width="6" height="12" fill="#d8d0c0" ${O}/><path d="M${x} 8q-3 -4 0 -8q3 4 0 8z" fill="#8aff6a"/>`).join('') + `<path d="M34 20v-8q0 -8 8 -8q8 0 8 8v8z" fill="#d8d0c0" ${O}/><circle cx="39" cy="12" r="2" fill="${INK}"/><circle cx="45" cy="12" r="2" fill="${INK}"/>`) },
  { id: 'chair', name: 'Trono de espinhos', cat: 'object', w: 0.65, h: 1.15, solid: true,
    svg: S('0 0 40 72', `<path d="M4 42V12l4 -10l4 8l8 -10l8 10l4 -8l4 10v30z" fill="#1c1820" ${O}/><path d="M10 38V16l10 -6l10 6v22z" fill="#4a0a14" ${O}/>` + glowEye(20, 24, 2.4, '#c0102a') + `<rect x="2" y="42" width="36" height="8" fill="#2a2026" ${O}/><path d="M6 50v22M34 50v22" stroke="${INK}" stroke-width="5"/>`) },
  { id: 'bed', name: 'Caixão-cama', cat: 'object', w: 1.8, h: 1.1, solid: true, fw: 2, fd: 1,
    svg: S('0 0 116 70', `<path d="M4 32l14 -28h22l8 28z" fill="#1c1820" ${O}/><path d="M18 26l8 -14M14 20h14" stroke="#b06aff" stroke-width="2.4"/><path d="M8 34h104v26h-104z" fill="#120e14" ${O}/><path d="M40 30h70v24h-70z" fill="#3a2440" ${O}/>` + studs([[50, 42], [70, 42], [90, 42]]) + `<rect x="14" y="26" width="24" height="12" fill="#b8b0a8" ${O}/><path d="M12 60v10M104 60v10" stroke="${INK}" stroke-width="5"/>`) },
  { id: 'plant', name: 'Mandrágora', cat: 'object', w: 0.7, h: 1.0, solid: true,
    svg: S('0 0 44 64', `<path d="M8 44h28l-4 20h-20z" fill="#2a2026" ${O}/><path d="M22 6l-8 -6M22 6l8 -6M22 6v-6" stroke="#2a3a1a" stroke-width="3"/><path d="M10 24q0 -16 12 -18q12 2 12 18q-2 16 -12 20q-10 -4 -12 -20z" fill="#6a5a3a" ${O}/>` + `<ellipse cx="17" cy="22" rx="2.4" ry="3" fill="${INK}"/><ellipse cx="27" cy="22" rx="2.4" ry="3" fill="${INK}"/><ellipse cx="22" cy="33" rx="3.5" ry="5" fill="${INK}"/><path d="M14 40l-6 6M30 40l6 6" stroke="#6a5a3a" stroke-width="3"/>`) },
  { id: 'bookshelf', name: 'Estante de grimórios', cat: 'object', w: 1.2, h: 1.8, solid: true,
    svg: S('0 0 64 96', `<rect x="1" y="1" width="62" height="94" fill="#1c1418" ${O}/><rect x="5" y="5" width="54" height="26" fill="#0e0b10"/><rect x="5" y="35" width="54" height="26" fill="#0e0b10"/><rect x="5" y="65" width="54" height="26" fill="#0e0b10"/>` + [['#4a0a14', 7], ['#2a3a1a', 15], ['#3a2440', 23], ['#2a2026', 31], ['#4a0a14', 43]].map(([c, x]) => `<rect x="${x}" y="9" width="7" height="22" fill="${c}" stroke="${INK}" stroke-width="1"/><rect x="${x + 6}" y="39" width="7" height="22" fill="${c}" stroke="${INK}" stroke-width="1"/>`).join('') + `<rect x="10" y="70" width="18" height="20" fill="#2a1a34" ${O}/><circle cx="19" cy="80" r="6" fill="#b06aff" opacity=".35"/>` + rune(19, 80, 0.8, '#d8b0ff') + `<path d="M40 90v-14q0 -6 6 -6q6 0 6 6v14z" fill="#d8d0c0" ${O}/>`) },
  { id: 'rug', name: 'Círculo ritual', cat: 'object', w: 1.8, h: 1.4, solid: false, flat: true,
    svg: S('0 0 96 72', '<ellipse cx="48" cy="36" rx="44" ry="32" fill="#120e14" stroke="#6a2a8a" stroke-width="2.4"/><ellipse cx="48" cy="36" rx="32" ry="22" fill="none" stroke="#b06aff" stroke-width="1.6" opacity=".7"/>' + rune(48, 9, 0.8, '#b06aff') + rune(82, 36, 0.8, '#b06aff') + rune(48, 63, 0.8, '#b06aff') + rune(14, 36, 0.8, '#b06aff') + '<path d="M48 18l12 26h-24z" fill="none" stroke="#8aff6a" stroke-width="1.6" opacity=".7"/>') },
  { id: 'tv', name: 'TV de estática', cat: 'object', w: 1.0, h: 1.0, solid: true,
    svg: S('0 0 64 64', `<rect x="2" y="6" width="60" height="42" fill="#1c1820" ${O}/><rect x="8" y="12" width="48" height="30" fill="#3a3a40"/>` + Array.from({ length: 8 }, (_, i) => `<path d="M8 ${14 + i * 3.6}h48" stroke="${i % 2 ? '#6a6a70' : '#2a2a30'}" stroke-width="1.4"/>`).join('') + `<ellipse cx="32" cy="27" rx="10" ry="6" fill="#d8d0c0" stroke="${INK}" stroke-width="1.4"/>` + glowEye(32, 27, 3.2, '#c0102a') + `<path d="M24 6l-8 -6M40 6l8 -6" stroke="${INK}" stroke-width="2"/><rect x="10" y="48" width="44" height="16" fill="#2a1a20" ${O}/>`) },

  // ---------------- CRIATURAS (sprites para NPCs) ----------------
  { id: 'slime', name: 'Lodo tóxico', cat: 'creature', w: 0.9, h: 0.78,
    svg: S('0 0 64 56', `<path d="M4 54l2 -16l8 -14l6 -14l12 -6l12 6l6 14l8 14l2 16z" fill="#3a6a1a" ${O}/><path d="M12 30l6 -12l8 -4" stroke="#8aff6a" stroke-width="3" fill="none" opacity=".7"/><path d="M10 54v4M50 54v5" stroke="#3a6a1a" stroke-width="3"/><path d="M16 26l10 4M48 26l-10 4" stroke="${INK}" stroke-width="3"/>` + glowEye(22, 33, 3, '#ffd23a') + glowEye(42, 33, 3, '#ffd23a') + teeth(22, 42, 20, 5, 5)) },
  { id: 'slime_blue', name: 'Lodo Ancestral', cat: 'creature', w: 1.15, h: 1.05,
    svg: S('0 0 64 62', `<path d="M3 60l3 -20l10 -16l8 -12l8 -4l8 4l8 12l10 16l3 20z" fill="#5a0a18" ${O}/><path d="M16 14l2 -12l5 8l4 -10l5 10l5 -10l4 10l5 -8l2 12z" fill="#1c1820" ${O}/>` + glowEye(22, 34, 3, '#8aff6a') + glowEye(42, 34, 3, '#8aff6a') + glowEye(32, 26, 2.2, '#8aff6a') + glowEye(14, 44, 1.6, '#8aff6a') + glowEye(50, 44, 1.6, '#8aff6a') + teeth(20, 46, 24, 6, 6)) },
  { id: 'bat', name: 'Morcego de fenda', cat: 'creature', w: 1.05, h: 0.8,
    svg: S('0 0 80 64', `<path d="M40 26l-10 -10l-10 4l-8 -6l-10 10l6 2l-2 10l10 -4l6 8l8 -6z" fill="#141018" ${O}/><path d="M40 26l10 -10l10 4l8 -6l10 10l-6 2l2 10l-10 -4l-6 8l-8 -6z" fill="#141018" ${O}/><path d="M28 24l-2 -14l8 8l6 -2l6 2l8 -8l-2 14l-12 20z" fill="#2a2026" ${O}/>` + glowEye(35, 26, 2.6, '#c0102a') + glowEye(45, 26, 2.6, '#c0102a') + `<path d="M36 34l1.5 5l1.5 -4l2 0l1.5 4l1.5 -5" fill="#d8d0c0" stroke="${INK}" stroke-width="1"/>`) },
  { id: 'bunny', name: 'Coelho costurado', cat: 'creature', w: 0.72, h: 1.0,
    svg: S('0 0 48 68', `<path d="M10 28l2 -26l8 6l-2 22z" fill="#6a6470" ${O}/><path d="M30 28l8 -24l6 4l-6 26z" fill="#6a6470" ${O}/><path d="M6 64l2 -20l6 -10l20 0l6 10l2 20z" fill="#5a5460" ${O}/><path d="M10 40q0 -14 14 -14q14 0 14 14q0 10 -14 10q-14 0 -14 -10z" fill="#7a7480" ${O}/><path d="M13 35l6 6M19 35l-6 6" stroke="${INK}" stroke-width="2.4"/><circle cx="31" cy="38" r="4" fill="#c0102a" stroke="${INK}" stroke-width="1.6"/><circle cx="30" cy="37" r="1" fill="#ff8a9a"/><path d="M18 46h12M20 44v4M24 44v4M28 44v4" stroke="${INK}" stroke-width="1.4"/><path d="M8 54l8 2M30 58l10 -4" stroke="${INK}" stroke-width="1.4"/><path d="M10 52l2 4M34 54l2 4" stroke="${INK}" stroke-width="1"/>`) },
  { id: 'ghost', name: 'Espectro', cat: 'creature', w: 0.95, h: 1.15,
    svg: S('0 0 56 70', `<path d="M4 68l4 -38q2 -26 20 -26q18 0 20 26l4 38l-8 -8l-4 8l-6 -10l-6 10l-6 -10l-4 10l-6 -8z" fill="#2a2a3a" ${O}/><path d="M14 28q0 -14 14 -14q14 0 14 14v8q-14 6 -28 0z" fill="#0e0b10"/>` + glowEye(22, 28, 2.6, '#3ad0b0') + glowEye(34, 28, 2.6, '#3ad0b0') + `<path d="M24 38l4 4l4 -4" stroke="#3ad0b0" stroke-width="1.6" fill="none" opacity=".7"/>`) },

  // ---------------- PORTAIS (levam a cômodos) ----------------
  { id: 'house_red', name: 'Barraco punk', cat: 'portal', w: 3.0, h: 3.0, solid: true, fw: 3, fd: 2,
    svg: S('0 0 120 120', `<path d="M12 118l4 -64l92 -4l2 68z" fill="#2a2026" ${O}/><path d="M2 58l58 -48l58 44l-6 6l-52 -38l-50 42z" fill="#1c1418" ${O}/><path d="M22 46l-4 -10M40 32l-2 -12M78 28l4 -10M98 44l6 -10" stroke="${INK}" stroke-width="3"/><path d="M46 118v-38h28v38z" fill="#0e0b10" ${O}/>` + studs([[50, 88], [70, 88], [50, 108], [70, 108]]) + `<rect x="20" y="66" width="18" height="18" fill="#3a6a1a" ${O}/>` + glowEye(29, 75, 3, '#8aff6a') + `<rect x="84" y="66" width="18" height="18" fill="#0e0b10" ${O}/><path d="M84 66l18 18M102 66l-18 18" stroke="#c0102a" stroke-width="3"/><path d="M18 100l8 -8l6 8l8 -10" stroke="#8aff6a" stroke-width="3" fill="none"/><path d="M84 96l16 10" stroke="#b06aff" stroke-width="3"/><rect x="84" y="14" width="10" height="24" fill="#2a2026" ${O}/>` + dots('#6a6470', [[60, 36]], 0)) },
  { id: 'house_blue', name: 'Mansão maldita', cat: 'portal', w: 3.0, h: 3.0, solid: true, fw: 3, fd: 2,
    svg: S('0 0 120 120', `<path d="M14 118V54h92v64z" fill="#1c1a24" ${O}/><path d="M4 58L30 14l14 18L60 2l16 30l14 -18l26 44z" fill="#0e0b10" ${O}/><path d="M48 118V84q12 -14 24 0v34z" fill="#0e0b10" ${O}/>` + [[22, 68], [82, 68]].map(([x, y]) => `<path d="M${x} ${y + 22}V${y + 6}q8 -10 16 0v16z" fill="#3ad0b0" opacity=".55" ${O}/>`).join('') + glowEye(60, 40, 4, '#c0102a') + `<path d="M54 40h12" stroke="${INK}" stroke-width="1.6"/>` + rune(30, 100, 1.2, '#b06aff', 0.6) + rune(90, 100, 1.2, '#b06aff', 0.6)) },
  { id: 'shop', name: 'Loja do alquimista', cat: 'portal', w: 3.4, h: 2.8, solid: true, fw: 3, fd: 2,
    svg: S('0 0 136 112', `<path d="M8 110V30h120v80z" fill="#1c1820" ${O}/><path d="M0 32l10 -26h116l10 26z" fill="#0e0b10" ${O}/>` + Array.from({ length: 8 }, (_, i) => `<path d="M${i * 17} 32h17l-8.5 10z" fill="${i % 2 ? '#3a6a1a' : '#0e0b10'}" ${O}/>`).join('') + `<path d="M54 110V70q14 -12 28 0v40z" fill="#0e0b10" ${O}/><rect x="16" y="54" width="30" height="28" fill="#1a3a34" ${O}/><rect x="90" y="54" width="30" height="28" fill="#1a3a34" ${O}/><path d="M27 60h8v5l5 8q2 7 -9 7q-11 0 -9 -7l5 -8z" fill="#8aff6a" ${O}/><path d="M101 60h8v5l5 8q2 7 -9 7q-11 0 -9 -7l5 -8z" fill="#b06aff" ${O}/><path d="M50 20h36" stroke="#8aff6a" stroke-width="2.4"/>` + rune(68, 18, 0.7, '#8aff6a')) },
  { id: 'door', name: 'Porta de ferro rebitada', cat: 'portal', w: 1.0, h: 2.0, solid: true,
    svg: S('0 0 48 96', `<path d="M2 96V22l10 -20h24l10 20v74z" fill="#2a2630" ${O}/><path d="M8 96V26l6 -14h20l6 14v70z" fill="#1c1820" ${O}/>` + studs([[12, 32], [36, 32], [12, 60], [36, 60], [12, 88], [36, 88]], '#8a8490') + `<path d="M32 52h6v10h-6z" fill="#6a6470" ${O}/>` + glowEye(24, 20, 2, '#8aff6a')) },
  { id: 'exitmat', name: 'Saída (runa)', cat: 'portal', w: 1.2, h: 0.8, solid: false, flat: true,
    svg: S('0 0 72 48', `<path d="M4 4h64v40h-64z" fill="#0e0b10" stroke="#3a6a1a" stroke-width="2.4"/><path d="M20 24h30M40 14l10 10l-10 10" stroke="#8aff6a" stroke-width="4" fill="none" stroke-linejoin="miter"/>`) },
  { id: 'cave', name: 'Boca da caverna', cat: 'portal', w: 2.4, h: 2.2, solid: true, fw: 2, fd: 1,
    svg: S('0 0 96 88', `<path d="M2 88L6 34L24 12L48 4L72 12L90 34L94 88z" fill="#2a2630" ${O}/>` + glowEye(30, 38, 4, '#c0102a') + glowEye(66, 38, 4, '#c0102a') + `<path d="M24 88V62L48 54L72 62V88z" fill="#0e0b10" ${O}/>` + teeth(24, 62, 48, 6, 9) + `<path d="M24 88l6 -10l6 10l6 -10l6 10l6 -10l6 10l6 -10l6 10" fill="#d8d0c0" stroke="${INK}" stroke-width="1.2"/>`) },
];

export function tilesetMap(entries) {
  const m = new Map();
  for (const e of entries) m.set(e.id, e);
  return m;
}
