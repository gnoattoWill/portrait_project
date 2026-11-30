// Tileset padrão — praia com coqueiros, gráficos simples e planos (traço fino,
// cores naturais). Cada entrada é um SVG editável no editor de tileset.
// Campos:
//  id, name, cat: 'ground' | 'object' | 'portal' | 'wall' | 'creature' | 'struct'
//  struct: kind 'wall' | 'plat' | 'ramp' (folhas finas das paredes, lajes e rampas)
//  svg: string SVG (use viewBox)
//  ground: walk (andável), side (cor lateral)
//  objetos: w,h (tamanho em unidades do mundo), solid, flat (deitado no chão),
//           fw,fd (pegada em tiles: largura x profundidade)

export const TILESET_VERSION = 15;

const L = '#24323a'; // traço
const O = `stroke="${L}" stroke-width="1.8" stroke-linejoin="round"`;
const g = (body, bg) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${bg}"/>${body}</svg>`;
const S = (vb, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}">${body}</svg>`;
const dots = (c, pts, r = 1.4, op = 1) => pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" opacity="${op}"/>`).join('');

// folhas de coqueiro (leque)
const fronds = (cx, cy, c1, c2) => [[-58, 1], [-25, 0.9], [8, 1], [40, 0.9], [-90, 0.7], [70, 0.75], [160, 0.6], [200, 0.6]].map(([a, k], i) => {
  const r = a * Math.PI / 180, len = 30 * k;
  const ex = cx + Math.cos(r) * len, ey = cy + Math.sin(r) * len * 0.75 + (Math.abs(Math.cos(r)) * 10 * k);
  const mx = cx + Math.cos(r) * len * 0.5, my = cy + Math.sin(r) * len * 0.4 - 6 * k;
  return `<path d="M${cx} ${cy}Q${mx} ${my - 4} ${ex} ${ey}Q${mx} ${my + 6} ${cx} ${cy}z" fill="${i % 2 ? c2 : c1}" ${O}/>`;
}).join('');

export const DEFAULT_TILESET = [
  // ---------------- CHÃO ----------------
  { id: 'sand', name: 'Areia', cat: 'ground', walk: true, side: '#b89a62',
    svg: g(dots('#d6bf8a', [[10, 12], [30, 24], [50, 10], [18, 42], [44, 48], [56, 30], [28, 56]]) + dots('#f2e4c0', [[22, 30], [40, 8], [8, 54]], 1.1), '#e6d3a3') },
  { id: 'grass', name: 'Grama', cat: 'ground', walk: true, side: '#6a5236',
    svg: g('<path d="M8 20l2 -5l2 5M30 40l2 -5l2 5M46 14l2 -5l2 5M52 48l2 -5l2 5M16 52l2 -5l2 5" stroke="#5e8a46" stroke-width="1.4" fill="none"/>', '#79a85a') },
  { id: 'path', name: 'Deque de madeira', cat: 'ground', walk: true, side: '#5e4632',
    svg: g('<rect y="0" width="64" height="15" fill="#a88560"/><rect y="16" width="64" height="15" fill="#9c7b56"/><rect y="32" width="64" height="15" fill="#a88560"/><rect y="48" width="64" height="16" fill="#9c7b56"/>' + dots('#5e4632', [[4, 7], [60, 7], [4, 23], [60, 23], [4, 39], [60, 39], [4, 56], [60, 56]], 1), '#6e5238') },
  { id: 'water', name: 'Água rasa', cat: 'ground', walk: false, side: '#2a8a9a',
    svg: g('<path d="M6 20q5 -3 10 0t10 0M34 44q5 -3 10 0t10 0" stroke="#bfeef0" stroke-width="1.6" fill="none" opacity=".8"/>', '#4fb6c2') },
  { id: 'deepwater', name: 'Mar', cat: 'ground', walk: false, side: '#1a5a74',
    svg: g('<path d="M10 30q5 -3 10 0t10 0" stroke="#7fc6d6" stroke-width="1.4" fill="none" opacity=".7"/>', '#2b7c98') },
  { id: 'wood', name: 'Piso de madeira', cat: 'ground', walk: true, side: '#5e4632',
    svg: g('<rect y="0" width="64" height="15" fill="#c4a27a"/><rect y="16" width="64" height="15" fill="#b8956c"/><rect y="32" width="64" height="15" fill="#c4a27a"/><rect y="48" width="64" height="16" fill="#b8956c"/><path d="M20 0v15M50 16v15M10 32v15M38 48v16" stroke="#8a6a48" stroke-width="1.2"/>', '#8a6a48') },

  { id: 'rock', name: 'Chão de rocha', cat: 'ground', walk: true, side: '#3a3632',
    svg: g('<path d="M0 22l14 -4l18 6l16 -6l16 4M0 46l20 -4l14 6l14 -4l16 2" stroke="#4e4842" stroke-width="1.6" fill="none"/>' + dots('#6e665c', [[10, 10], [44, 30], [24, 56], [54, 54]], 1.6), '#5e5850') },

  // ---------------- PAREDES (interiores) ----------------
  { id: 'wallpaper', name: 'Ripas de madeira clara', cat: 'wall',
    svg: S('0 0 64 160', '<rect width="64" height="160" fill="#e8dcc4"/><path d="M0 20h64M0 40h64M0 60h64M0 80h64M0 100h64M0 120h64" stroke="#cdbd9e" stroke-width="1.2"/><rect y="128" width="64" height="32" fill="#8a6a48"/>') },
  { id: 'mint', name: 'Reboco azul', cat: 'wall',
    svg: S('0 0 64 160', '<rect width="64" height="160" fill="#9cc6cf"/>' + dots('#8ab6c0', [[12, 30], [44, 60], [20, 96], [50, 110]], 2) + '<rect y="130" width="64" height="30" fill="#f2ede2"/>') },

  { id: 'cavewall', name: 'Parede de rocha', cat: 'wall',
    svg: S('0 0 64 160', '<rect width="64" height="160" fill="#4e4842"/><path d="M0 30l20 -8l22 10l22 -6M0 70l16 6l26 -8l22 6M0 112l24 -6l18 8l22 -4" stroke="#3a3632" stroke-width="2.4" fill="none"/>' + dots('#625a52', [[12, 50], [46, 90], [28, 134]], 3) + '<rect y="140" width="64" height="20" fill="#3a3632"/>') },

  // ---------------- ESTRUTURAS (folhas finas: paredes, lajes e rampas) ----------------
  // kind: 'wall' (folha em pé, repete a cada nível), 'plat' (folha deitada), 'ramp' (folha inclinada)
  { id: 'sw_stone', name: 'Muro de pedra', cat: 'struct', kind: 'wall',
    svg: g('<path d="M0 16h64M0 32h64M0 48h64M20 0v16M50 0v16M8 16v16M36 16v16M22 32v16M54 32v16M12 48v16M42 48v16" stroke="#8f887c" stroke-width="2"/>' + dots('#d4cec2', [[10, 6], [36, 24], [44, 40], [26, 56]], 1.6), '#b9b2a4') },
  { id: 'sw_wood', name: 'Parede de tábuas', cat: 'struct', kind: 'wall',
    svg: g('<rect width="15" height="64" fill="#b88452"/><rect x="16" width="15" height="64" fill="#a8774a"/><rect x="32" width="15" height="64" fill="#b88452"/><rect x="48" width="16" height="64" fill="#a8774a"/>' + dots('#5e4632', [[7, 6], [24, 6], [40, 6], [56, 6], [7, 58], [24, 58], [40, 58], [56, 58]], 1.1), '#87593a') },
  { id: 'sw_rock', name: 'Paredão de rocha', cat: 'struct', kind: 'wall',
    svg: g('<path d="M0 14l14 4l12 -6l18 6l20 -4M0 38l18 -4l10 8l20 -6l16 4M10 18l-4 20M40 22l4 14M28 42l-2 22M52 38l2 26" stroke="#6c5c4a" stroke-width="2" fill="none"/>' + dots('#a8977f', [[22, 28], [50, 12], [12, 52], [40, 54]], 2), '#8f7d68') },
  { id: 'sw_sand', name: 'Barranco de areia', cat: 'struct', kind: 'wall',
    svg: g('<path d="M0 18q16 -4 32 0t32 0M0 40q16 -4 32 0t32 0" stroke="#bf9f68" stroke-width="2.2" fill="none"/>' + dots('#f2e4c0', [[12, 8], [44, 28], [24, 52], [54, 54]], 1.4), '#d9bf86') },
  { id: 'sw_plaster', name: 'Parede de casa', cat: 'struct', kind: 'wall',
    svg: g(dots('#d8cdb8', [[10, 12], [40, 20], [24, 40], [52, 48], [14, 56]], 1.8) + '<path d="M0 62h64" stroke="#c4b69c" stroke-width="3"/>', '#ece4d4') },
  { id: 'sp_stone', name: 'Laje de pedra', cat: 'struct', kind: 'plat',
    svg: g('<path d="M0 32h64M32 0v64" stroke="#9a9284" stroke-width="2"/>' + dots('#d8d2c6', [[12, 12], [46, 18], [18, 46], [50, 52]], 1.6), '#c4bdb0') },
  { id: 'sp_wood', name: 'Tábuas', cat: 'struct', kind: 'plat',
    svg: g('<rect y="0" width="64" height="15" fill="#c4a27a"/><rect y="16" width="64" height="15" fill="#b8956c"/><rect y="32" width="64" height="15" fill="#c4a27a"/><rect y="48" width="64" height="16" fill="#b8956c"/>' + dots('#5e4632', [[4, 7], [60, 7], [4, 23], [60, 23], [4, 39], [60, 39], [4, 56], [60, 56]], 1), '#8a6a48') },
  { id: 'sp_roof', name: 'Telhado', cat: 'struct', kind: 'plat',
    svg: g('<path d="M0 16q8 -8 16 0t16 0t16 0t16 0M0 32q8 -8 16 0t16 0t16 0t16 0M0 48q8 -8 16 0t16 0t16 0t16 0M0 64q8 -8 16 0t16 0t16 0t16 0" stroke="#93463a" stroke-width="2" fill="none"/>', '#c0604e') },
  { id: 'sr_stone', name: 'Escada de pedra', cat: 'struct', kind: 'ramp',
    svg: g('<path d="M0 16h64M0 32h64M0 48h64" stroke="#8f887c" stroke-width="2.4"/><path d="M0 18h64M0 34h64M0 50h64" stroke="#d8d2c6" stroke-width="1.2"/>', '#b9b2a4') },
  { id: 'sr_wood', name: 'Escada de madeira', cat: 'struct', kind: 'ramp',
    svg: g('<rect y="2" width="64" height="12" fill="#c4a27a"/><rect y="18" width="64" height="12" fill="#c4a27a"/><rect y="34" width="64" height="12" fill="#c4a27a"/><rect y="50" width="64" height="12" fill="#c4a27a"/><path d="M6 0v64M58 0v64" stroke="#87593a" stroke-width="4"/>', '#87593a') },

  // ---------------- OBJETOS ----------------
  { id: 'tree', name: 'Coqueiro', cat: 'object', w: 2.0, h: 3.2, solid: true,
    svg: S('0 0 80 128', `<path d="M36 126q-2 -40 6 -86l6 1q-6 44 -4 85z" fill="#9a7650" ${O}/><path d="M38 110h7M38 92h7M39 74h7M40 58h7" stroke="#7a5a3a" stroke-width="1.4"/>` + fronds(44, 40, '#4f8a54', '#3f7448')) },
  { id: 'fruittree', name: 'Coqueiro com cocos', cat: 'object', w: 2.0, h: 3.2, solid: true,
    svg: S('0 0 80 128', `<path d="M36 126q-2 -40 6 -86l6 1q-6 44 -4 85z" fill="#9a7650" ${O}/><path d="M38 110h7M38 92h7M39 74h7M40 58h7" stroke="#7a5a3a" stroke-width="1.4"/>` + fronds(44, 40, '#4f8a54', '#3f7448') + `<circle cx="40" cy="46" r="4.5" fill="#6e5234" ${O}/><circle cx="48" cy="47" r="4.5" fill="#6e5234" ${O}/><circle cx="44" cy="51" r="4.5" fill="#7a5c3a" ${O}/>`) },
  { id: 'bush', name: 'Arbusto', cat: 'object', w: 1.1, h: 0.85, solid: true,
    svg: S('0 0 64 50', `<path d="M4 48q-4 -18 12 -24q4 -14 18 -14q14 0 18 12q12 4 10 26z" fill="#5e8f4c" ${O}/><path d="M18 30q6 -6 12 -4M38 24q6 0 8 6" stroke="#77a862" stroke-width="2" fill="none"/>`) },
  { id: 'rock', name: 'Pedra', cat: 'object', w: 0.9, h: 0.65, solid: true,
    svg: S('0 0 64 46', `<path d="M4 44l6 -24l16 -14l20 4l14 16l0 18z" fill="#9a9a94" ${O}/><path d="M26 6l-4 16l18 6" stroke="#84847e" stroke-width="1.6" fill="none"/>`) },
  { id: 'fence', name: 'Cerca de corda', cat: 'object', w: 1.0, h: 0.8, solid: true,
    svg: S('0 0 64 52', `<rect x="4" y="8" width="7" height="44" fill="#9a7650" ${O}/><rect x="53" y="8" width="7" height="44" fill="#9a7650" ${O}/><path d="M8 16q24 10 48 0M8 30q24 10 48 0" stroke="#d8c8a0" stroke-width="2.6" fill="none"/>`) },
  { id: 'sign', name: 'Placa', cat: 'object', w: 0.9, h: 1.0, solid: true,
    svg: S('0 0 56 62', `<rect x="25" y="30" width="6" height="32" fill="#8a6a48" ${O}/><rect x="4" y="6" width="48" height="26" rx="2" fill="#c4a27a" ${O}/><path d="M12 15h32M12 23h22" stroke="#6e5238" stroke-width="2.2"/>`) },
  { id: 'lamp', name: 'Guarda-sol', cat: 'object', w: 1.8, h: 1.9, solid: true,
    svg: S('0 0 90 96', `<path d="M44 30l3 66" stroke="${L}" stroke-width="3"/><path d="M4 34q41 -40 82 0z" fill="#e8e2d4" ${O}/><path d="M4 34q10 -14 20 -20l-4 20zM45 34l0 -28q-10 2 -21 8l-4 20zM45 34l0 -28q10 2 21 8l4 20zM86 34q-10 -14 -20 -20l4 20z" fill="#d0614a"/><path d="M4 34q41 -40 82 0z" fill="none" ${O}/>`) },
  { id: 'chair', name: 'Cadeira de praia', cat: 'object', w: 1.0, h: 0.9, solid: true,
    svg: S('0 0 64 58', `<path d="M10 56l14 -40M50 56l-20 -26M18 40l32 0" stroke="#7a5a3a" stroke-width="3"/><path d="M22 18l14 -14l16 30l-10 6z" fill="#3f8fa0" ${O}/><path d="M28 14l14 18" stroke="#e8e2d4" stroke-width="3"/>`) },
  { id: 'weaponrack', name: 'Arsenal (trocar de arma)', cat: 'object', w: 1.3, h: 1.4, solid: true,
    svg: S('0 0 84 90', `<rect x="6" y="8" width="72" height="8" rx="2" fill="#8a6a48" ${O}/><rect x="6" y="58" width="72" height="8" rx="2" fill="#8a6a48" ${O}/><rect x="8" y="8" width="6" height="80" fill="#6e5238" ${O}/><rect x="70" y="8" width="6" height="80" fill="#6e5238" ${O}/><path d="M26 4v50" stroke="#c8ccd0" stroke-width="5" stroke-linecap="round"/><path d="M26 4v50" stroke="${L}" stroke-width="1.4"/><rect x="20" y="50" width="12" height="4" fill="#6e5238" ${O}/><path d="M44 2v60" stroke="#8a6a48" stroke-width="3"/><path d="M44 2l-4 9h8z" fill="#9aa4ac" ${O}/><path d="M60 6v46" stroke="#9aa4ac" stroke-width="7"/><path d="M60 6v46" stroke="${L}" stroke-width="1.4"/><rect x="53" y="50" width="14" height="4" fill="#3f8fa0" ${O}/>`) },
  { id: 'herbplant', name: 'Erva medicinal', cat: 'object', w: 0.7, h: 0.6, solid: false,
    svg: S('0 0 48 40', `<path d="M24 38q-2 -12 -12 -18q8 0 12 8q2 -14 10 -20q-4 12 -6 30z" fill="#4e8a3a" ${O}/><path d="M24 38q4 -10 14 -12q-6 6 -10 12z" fill="#6aa84f" ${O}/><circle cx="12" cy="18" r="3.4" fill="#d8453a" ${O}/><circle cx="34" cy="8" r="3.4" fill="#d8453a" ${O}/><circle cx="38" cy="24" r="3" fill="#f2ede2" ${O}/>`) },
  { id: 'anvil', name: 'Bigorna', cat: 'object', w: 1.1, h: 0.8, solid: true,
    svg: S('0 0 72 52', `<path d="M4 8h48q14 0 18 8h-22l-4 10h-18l-6 -10h-16z" fill="#5e6a74" ${O}/><path d="M24 26h16l6 18h-28z" fill="#4a545c" ${O}/><rect x="12" y="44" width="40" height="7" rx="2" fill="#3a4248" ${O}/>`) },
  { id: 'stall', name: 'Barraca', cat: 'object', w: 1.8, h: 1.6, solid: true, fw: 2, fd: 1,
    svg: S('0 0 116 100', `<path d="M6 30l12 -24h80l12 24z" fill="#d0614a" ${O}/><path d="M30 6l-6 24M54 6v24M78 6l6 24" stroke="#f2ede2" stroke-width="6"/><rect x="12" y="30" width="6" height="68" fill="#8a6a48" ${O}/><rect x="98" y="30" width="6" height="68" fill="#8a6a48" ${O}/><rect x="8" y="64" width="100" height="16" rx="2" fill="#b8956c" ${O}/><circle cx="34" cy="58" r="6" fill="#d0614a" ${O}/><path d="M56 50h10v14h-10z" fill="#3f8fa0" ${O}/><circle cx="84" cy="58" r="6" fill="#e0a83a" ${O}/>`) },
  { id: 'table', name: 'Mesa', cat: 'object', w: 1.3, h: 0.9, solid: true,
    svg: S('0 0 84 58', `<rect x="2" y="12" width="80" height="10" rx="2" fill="#b8956c" ${O}/><rect x="10" y="22" width="6" height="36" fill="#8a6a48" ${O}/><rect x="68" y="22" width="6" height="36" fill="#8a6a48" ${O}/><path d="M36 12v-8h10v8z" fill="#e8e2d4" ${O}/>`) },
  { id: 'bed', name: 'Cama', cat: 'object', w: 1.8, h: 1.0, solid: true, fw: 2, fd: 1,
    svg: S('0 0 116 64', `<rect x="4" y="6" width="14" height="56" fill="#8a6a48" ${O}/><rect x="10" y="28" width="102" height="22" fill="#f2ede2" ${O}/><rect x="44" y="26" width="68" height="24" fill="#3f8fa0" ${O}/><rect x="18" y="20" width="22" height="12" rx="3" fill="#ffffff" ${O}/><rect x="104" y="40" width="8" height="22" fill="#8a6a48" ${O}/>`) },
  { id: 'plant', name: 'Vaso com planta', cat: 'object', w: 0.7, h: 1.0, solid: true,
    svg: S('0 0 44 64', `<path d="M10 42h24l-4 20h-16z" fill="#c07a52" ${O}/><path d="M22 44q-16 -10 -14 -32q10 8 14 32zM22 44q16 -10 14 -32q-10 8 -14 32zM22 44q-2 -22 0 -40q4 18 0 40z" fill="#4f8a54" ${O}/>`) },

  // ---------------- CRIATURAS (sprites para NPCs) ----------------
  { id: 'dummy', name: 'Boneco de treino', cat: 'creature', w: 0.85, h: 1.35,
    svg: S('0 0 54 86', `<rect x="24" y="44" width="6" height="40" fill="#8a6a48" ${O}/><path d="M18 84h18" stroke="${L}" stroke-width="3"/><rect x="6" y="40" width="42" height="6" rx="2" fill="#8a6a48" ${O}/><path d="M12 46q-2 24 15 26q17 -2 15 -26z" fill="#d8c08a" ${O}/><path d="M18 52l18 12M36 52l-18 12" stroke="#b89a62" stroke-width="2"/><circle cx="27" cy="22" r="14" fill="#d8c08a" ${O}/><path d="M21 19l4 4M25 19l-4 4M29 19l4 4M33 19l-4 4" stroke="${L}" stroke-width="1.8"/><path d="M22 29h10" stroke="${L}" stroke-width="1.6"/><circle cx="27" cy="58" r="5" fill="none" stroke="#d0614a" stroke-width="2"/><circle cx="27" cy="58" r="1.6" fill="#d0614a"/>`) },
  { id: 'slime', name: 'Caranguejo', cat: 'creature', w: 0.9, h: 0.6,
    svg: S('0 0 72 46', `<path d="M10 24l-8 -10l6 -6l6 8M62 24l8 -10l-6 -6l-6 8" fill="#c4553e" ${O}/><path d="M14 34l-8 10M22 38l-4 8M58 34l8 10M50 38l4 8" stroke="${L}" stroke-width="2.4"/><ellipse cx="36" cy="30" rx="22" ry="13" fill="#d0614a" ${O}/><path d="M30 18v-8M42 18v-8" stroke="${L}" stroke-width="2"/><circle cx="30" cy="9" r="3" fill="#ffffff" ${O}/><circle cx="42" cy="9" r="3" fill="#ffffff" ${O}/><circle cx="30" cy="9" r="1.2" fill="${L}"/><circle cx="42" cy="9" r="1.2" fill="${L}"/>`) },
  { id: 'slime_blue', name: 'Caranguejo-rei', cat: 'creature', w: 1.4, h: 0.95,
    svg: S('0 0 72 50', `<path d="M8 26l-8 -14l8 -8l10 10M64 26l8 -14l-8 -8l-10 10" fill="#8a3a52" ${O}/><path d="M14 38l-10 10M22 42l-4 8M58 38l10 10M50 42l4 8" stroke="${L}" stroke-width="2.6"/><ellipse cx="36" cy="32" rx="24" ry="15" fill="#9a4560" ${O}/><path d="M24 30h24" stroke="#b86a80" stroke-width="2"/><path d="M30 18v-8M42 18v-8" stroke="${L}" stroke-width="2"/><circle cx="30" cy="9" r="3.5" fill="#f2e4c0" ${O}/><circle cx="42" cy="9" r="3.5" fill="#f2e4c0" ${O}/><circle cx="30" cy="9" r="1.4" fill="${L}"/><circle cx="42" cy="9" r="1.4" fill="${L}"/>`) },
  { id: 'bat', name: 'Gaivota', cat: 'creature', w: 1.1, h: 0.75,
    svg: S('0 0 80 54', `<path d="M40 26q-18 -20 -38 -12q16 2 22 16zM40 26q18 -20 38 -12q-16 2 -22 16z" fill="#e8e8e4" ${O}/><path d="M2 14l8 0M78 14l-8 0" stroke="${L}" stroke-width="2.4"/><ellipse cx="40" cy="32" rx="12" ry="10" fill="#f2f2ee" ${O}/><circle cx="36" cy="28" r="1.6" fill="${L}"/><path d="M42 30l12 3l-12 3z" fill="#e0a83a" ${O}/>`) },
  { id: 'bunny', name: 'Tartaruga', cat: 'creature', w: 1.0, h: 0.6,
    svg: S('0 0 72 44', `<ellipse cx="58" cy="26" rx="9" ry="7" fill="#8aa86a" ${O}/><circle cx="61" cy="24" r="1.4" fill="${L}"/><path d="M14 34l-6 8M28 38l-2 6M48 38l4 6" stroke="${L}" stroke-width="3"/><path d="M8 32q2 -26 28 -26q24 0 26 26z" fill="#6a7a4a" ${O}/><path d="M22 14l8 8l12 0l6 -8M30 22l-6 10M42 22l6 10" stroke="#4e5a36" stroke-width="1.6" fill="none"/>`) },

  { id: 'octopus', name: 'Polvo', cat: 'creature', w: 0.95, h: 0.95,
    svg: S('0 0 64 64', `<path d="M12 44q-6 10 -10 14M20 46q-2 10 -6 16M32 47v16M44 46q2 10 6 16M52 44q6 10 10 14" stroke="#9a5a8a" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M8 34q0 -28 24 -28q24 0 24 28q0 14 -24 14q-24 0 -24 -14z" fill="#b06a9a" ${O}/><circle cx="24" cy="30" r="4.5" fill="#fff" ${O}/><circle cx="40" cy="30" r="4.5" fill="#fff" ${O}/><circle cx="25" cy="31" r="2" fill="${L}"/><circle cx="41" cy="31" r="2" fill="${L}"/><circle cx="20" cy="16" r="2" fill="#d08abc"/><circle cx="44" cy="14" r="3" fill="#d08abc"/>`) },
  { id: 'kraken', name: 'Polvo Gigante', cat: 'creature', w: 2.4, h: 2.3,
    svg: S('0 0 96 92', `<path d="M14 64q-10 14 -12 26M26 68q-4 12 -8 22M40 70q-2 12 -4 20M56 70q2 12 4 20M70 68q4 12 8 22M82 64q10 14 12 26" stroke="#6a3a6a" stroke-width="8" stroke-linecap="round" fill="none"/><path d="M8 50q0 -46 40 -46q40 0 40 46q0 22 -40 22q-40 0 -40 -22z" fill="#7e4a80" ${O}/><path d="M30 46l10 -4M66 46l-10 -4" stroke="${L}" stroke-width="3"/><circle cx="34" cy="52" r="6" fill="#ffd27a" ${O}/><circle cx="62" cy="52" r="6" fill="#ffd27a" ${O}/><circle cx="34" cy="53" r="2.4" fill="${L}"/><circle cx="62" cy="53" r="2.4" fill="${L}"/>` + [[26, 20], [48, 12], [70, 22], [60, 32], [36, 30]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.5" fill="#a06aa2"/>`).join('') + `<path d="M30 6l6 8l6 -10l6 10l6 -10l6 10l6 -8l-2 10h-32z" fill="#e0a83a" ${O}/>`) },
  { id: 'urchin', name: 'Ouriço', cat: 'creature', w: 0.75, h: 0.6,
    svg: S('0 0 60 48', Array.from({ length: 13 }, (_, i) => { const a = Math.PI + i / 12 * Math.PI; return `<path d="M30 34L${30 + Math.cos(a) * 28} ${34 + Math.sin(a) * 30}" stroke="#2a2440" stroke-width="2.4"/>`; }).join('') + `<ellipse cx="30" cy="36" rx="18" ry="12" fill="#3e3460" ${O}/><circle cx="24" cy="34" r="2" fill="#ffd27a"/><circle cx="36" cy="34" r="2" fill="#ffd27a"/>`) },

  // ---------------- PORTAIS (levam a cômodos) ----------------
  { id: 'house_red', name: 'Cabana', cat: 'portal', w: 3.0, h: 3.0, solid: true, fw: 3, fd: 2,
    svg: S('0 0 120 120', `<rect x="16" y="56" width="88" height="62" fill="#c4a27a" ${O}/><path d="M16 66h88M16 78h88M16 90h88M16 102h88" stroke="#a88560" stroke-width="1.2"/><path d="M2 60l58 -46l58 46z" fill="#d6bf8a" ${O}/><path d="M14 52l46 -34l46 34" stroke="#b89a62" stroke-width="2" fill="none"/><rect x="48" y="78" width="24" height="40" fill="#6e5238" ${O}/><rect x="24" y="70" width="16" height="16" fill="#9cc6cf" ${O}/><rect x="80" y="70" width="16" height="16" fill="#9cc6cf" ${O}/>`) },
  { id: 'shop', name: 'Quiosque', cat: 'portal', w: 3.4, h: 2.8, solid: true, fw: 3, fd: 2,
    svg: S('0 0 136 112', `<rect x="12" y="40" width="112" height="70" fill="#e8dcc4" ${O}/><path d="M0 42l14 -34h108l14 34z" fill="#3f8fa0" ${O}/><path d="M34 8l-8 34M58 8l-4 34M82 8l4 34M106 8l8 34" stroke="#e8e2d4" stroke-width="5"/><rect x="12" y="62" width="112" height="10" fill="#b8956c" ${O}/><rect x="56" y="76" width="26" height="34" fill="#6e5238" ${O}/><path d="M24 50h24M90 50h24" stroke="#8a6a48" stroke-width="2"/>`) },
  { id: 'door', name: 'Porta', cat: 'portal', w: 1.0, h: 2.0, solid: true,
    svg: S('0 0 48 96', `<rect x="4" y="4" width="40" height="92" fill="#8a6a48" ${O}/><rect x="10" y="12" width="28" height="34" fill="#9c7b56" ${O}/><rect x="10" y="54" width="28" height="36" fill="#9c7b56" ${O}/><circle cx="35" cy="52" r="2.4" fill="#e0a83a"/>`) },
  { id: 'cave', name: 'Entrada de caverna', cat: 'portal', w: 2.6, h: 2.2, solid: true, fw: 2, fd: 1,
    svg: S('0 0 104 88', `<path d="M2 88l6 -46l20 -30l26 -10l26 8l18 26l4 52z" fill="#8a8680" ${O}/><path d="M20 40l14 -18M70 22l14 16" stroke="#a8a49c" stroke-width="3" fill="none"/><path d="M30 88q0 -38 22 -40q22 2 22 40z" fill="#24201c" ${O}/>`) },
  { id: 'passage', name: 'Passagem na rocha', cat: 'portal', w: 1.4, h: 1.8, solid: true,
    svg: S('0 0 60 76', `<path d="M2 76l4 -50l20 -22l18 2l14 24l0 46z" fill="#5e5850" ${O}/><path d="M16 76q0 -34 14 -36q14 2 14 36z" fill="#1a1714" ${O}/>`) },
  { id: 'stairs', name: 'Escada para baixo', cat: 'portal', w: 1.4, h: 1.4, solid: false, flat: true,
    svg: S('0 0 64 64', `<rect x="3" y="3" width="58" height="58" rx="3" fill="#3a3632" ${O}/><rect x="9" y="9" width="46" height="10" fill="#8a8680"/><rect x="13" y="22" width="38" height="9" fill="#706a62"/><rect x="17" y="34" width="30" height="8" fill="#56504a"/><rect x="21" y="45" width="22" height="7" fill="#3e3a36"/><rect x="25" y="54" width="14" height="4" fill="#24201c"/>`) },
  { id: 'trail', name: 'Trilha (vai para outra zona)', cat: 'portal', w: 1.4, h: 1.0, solid: false, flat: true,
    svg: S('0 0 90 64', `<path d="M8 56q20 -50 74 -48" fill="none" stroke="#8a6a48" stroke-width="14" stroke-linecap="round" opacity=".55"/><path d="M50 18l18 -10l-4 20z" fill="#f2ede2" ${O}/><path d="M22 46l10 -14M36 34l12 -10" stroke="#f2ede2" stroke-width="4" stroke-linecap="round"/>`) },
  { id: 'exitmat', name: 'Saída (tapete)', cat: 'portal', w: 1.2, h: 0.8, solid: false, flat: true,
    svg: S('0 0 72 48', `<rect x="3" y="3" width="66" height="42" rx="3" fill="#c4a27a" ${O}/><path d="M22 24h26M40 15l9 9l-9 9" stroke="#5e4632" stroke-width="3.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`) },
];

// ids do tileset antigo que não existem mais (para limpar saves antigos)
export const RETIRED_IDS = ['grass2', 'grassdark', 'stone', 'tiles', 'carpet', 'brick', 'planks', 'pine', 'flower_red', 'flower_yellow', 'flower_blue', 'bench', 'mailbox', 'bookshelf', 'rug', 'tv', 'ghost', 'house_blue', 'chest', 'testgrid', 'testwall', 'd_flowers', 'd_tuft', 'd_pebbles', 'd_shells', 'd_leaves', 'd_crack', 'd_seaweed', 'd_puddle'];
export const GROUND_REMAP = { grass2: 'grass', grassdark: 'grass', stone: 'path', tiles: 'wood', carpet: 'wood' };

export function tilesetMap(entries) {
  const m = new Map();
  for (const e of entries) m.set(e.id, e);
  return m;
}
