// Tileset padrão — praia com coqueiros, gráficos simples e planos (traço fino,
// cores naturais). Cada entrada é um SVG editável no editor de tileset.
// Campos:
//  id, name, cat: 'ground' | 'object' | 'portal' | 'wall' | 'creature' | 'struct'
//  struct: kind 'wall' | 'plat' | 'ramp' (folhas finas das paredes, lajes e rampas)
//  svg: string SVG (use viewBox)
//  ground: walk (andável), side (cor lateral)
//  objetos: w,h (tamanho em unidades do mundo), solid, flat (deitado no chão),
//           fw,fd (pegada em tiles: largura x profundidade)

export const TILESET_VERSION = 22;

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
  { id: 'water', name: 'Água rasa', cat: 'ground', walk: true, slow: true, side: '#2a8a9a',
    svg: g('<path d="M6 20q5 -3 10 0t10 0M34 44q5 -3 10 0t10 0" stroke="#bfeef0" stroke-width="1.6" fill="none" opacity=".8"/>', '#4fb6c2') },
  { id: 'deepwater', name: 'Mar', cat: 'ground', walk: false, side: '#1a5a74',
    svg: g('<path d="M10 30q5 -3 10 0t10 0" stroke="#7fc6d6" stroke-width="1.4" fill="none" opacity=".7"/>', '#2b7c98') },
  { id: 'wood', name: 'Piso de madeira', cat: 'ground', walk: true, side: '#5e4632',
    svg: g('<rect y="0" width="64" height="15" fill="#c4a27a"/><rect y="16" width="64" height="15" fill="#b8956c"/><rect y="32" width="64" height="15" fill="#c4a27a"/><rect y="48" width="64" height="16" fill="#b8956c"/><path d="M20 0v15M50 16v15M10 32v15M38 48v16" stroke="#8a6a48" stroke-width="1.2"/>', '#8a6a48') },

  { id: 'checker', name: 'Piso de testes (quadriculado)', cat: 'ground', walk: true, side: '#c8ccd0',
    svg: g('<rect width="32" height="32" fill="#ffffff"/><rect x="32" y="32" width="32" height="32" fill="#ffffff"/><path d="M0 32h64M32 0v64" stroke="#d0d4d8" stroke-width="1"/>', '#e8ecef') },
  { id: 'rock', name: 'Chão de rocha', cat: 'ground', walk: true, side: '#3a3632',
    svg: g('<path d="M0 22l14 -4l18 6l16 -6l16 4M0 46l20 -4l14 6l14 -4l16 2" stroke="#4e4842" stroke-width="1.6" fill="none"/>' + dots('#6e665c', [[10, 10], [44, 30], [24, 56], [54, 54]], 1.6), '#5e5850') },

  // ---------------- CHÃOS DOS BIOMAS ----------------
  { id: 'jungle', name: 'Chão da selva', cat: 'ground', walk: true, side: '#3e5a2e',
    svg: g('<path d="M8 14q6 -6 10 2q-6 4 -10 -2zM40 40q6 -6 10 2q-6 4 -10 -2zM34 8q4 -4 8 1q-4 3 -8 -1zM12 46q4 -4 8 1q-4 3 -8 -1z" fill="#6a8a3e"/>' + dots('#3e5a2e', [[26, 26], [52, 18], [22, 58], [56, 54]], 1.6), '#4f7238') },
  { id: 'dryearth', name: 'Terra seca rachada', cat: 'ground', walk: true, side: '#9a7a52',
    svg: g('<path d="M4 18l12 6l6 -10l14 4M22 24l-4 16l10 8M36 18l10 12l14 -4M46 30l-4 14l12 10M28 48l-10 12" stroke="#a88654" stroke-width="1.6" fill="none"/>', '#c9a774') },
  { id: 'marsh', name: 'Brejo', cat: 'ground', walk: true, side: '#4e6a4a',
    svg: g('<path d="M6 40q6 -3 12 0t12 0M36 18q6 -3 12 0t12 0" stroke="#9cc6b8" stroke-width="1.6" fill="none"/><path d="M14 20l1 -7l1 7M44 46l1 -7l1 7M52 30l1 -6l1 6M22 54l1 -6l1 6" stroke="#4e7a3e" stroke-width="1.4" fill="none"/>', '#6f9466') },
  { id: 'cerrado', name: 'Capim do cerrado', cat: 'ground', walk: true, side: '#8a7a3e',
    svg: g('<path d="M8 22l2 -7l2 7M30 42l2 -7l2 7M46 16l2 -7l2 7M52 50l2 -7l2 7M16 56l2 -7l2 7" stroke="#9a8a3e" stroke-width="1.4" fill="none"/>' + dots('#c8b468', [[24, 12], [40, 30], [10, 40]], 1.4), '#b3a35a') },
  { id: 'redearth', name: 'Terra vermelha', cat: 'ground', walk: true, side: '#8a4a2e',
    svg: g(dots('#a85a3a', [[10, 12], [30, 24], [50, 10], [18, 42], [44, 48], [56, 30]]) + dots('#d08a62', [[22, 32], [40, 8], [8, 54]], 1.1), '#b8673f') },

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
  // janelas: o vidro é um buraco transparente na folha da parede
  { id: 'sw_plaster_win', name: 'Parede de casa com janela', cat: 'struct', kind: 'wall',
    svg: S('0 0 64 64', '<path fill-rule="evenodd" fill="#ece4d4" d="M0 0h64v64h-64zM18 14h28v30h-28z"/>' + dots('#d8cdb8', [[8, 8], [54, 54], [8, 56]], 1.8) + `<path d="M17 13h30v32h-30z" fill="none" ${O}/><path d="M32 14v30M18 29h28" stroke="#8a6a48" stroke-width="2.6"/><rect x="14" y="44" width="36" height="5" fill="#b88452" ${O}/><path d="M0 62h64" stroke="#c4b69c" stroke-width="3"/>`) },
  { id: 'sw_wood_win', name: 'Parede de tábuas com janela', cat: 'struct', kind: 'wall',
    svg: S('0 0 64 64', '<path fill-rule="evenodd" fill="#b88452" d="M0 0h64v64h-64zM18 16h28v26h-28z"/><path d="M16 0v16M32 0v16M48 0v16M16 42v22M32 42v22M48 42v22M0 0v64" stroke="#87593a" stroke-width="1.6"/>' + `<path d="M17 15h30v28h-30z" fill="none" stroke="#5e4632" stroke-width="2.4"/><path d="M32 16v26" stroke="#5e4632" stroke-width="2.4"/>`) },
  { id: 'sw_stone_win', name: 'Muro de pedra com janela', cat: 'struct', kind: 'wall',
    svg: S('0 0 64 64', '<path fill-rule="evenodd" fill="#b9b2a4" d="M0 0h64v64h-64zM20 16q12 -10 24 0v26h-24z"/><path d="M0 16h20M44 16h20M0 32h20M44 32h20M0 48h64M12 48v16M42 48v16M8 16v16M54 16v16" stroke="#8f887c" stroke-width="2"/>' + `<path d="M19 16q13 -12 26 0v27h-26z" fill="none" ${O}/>`) },
  // janelão de dois níveis: big0 = metade de baixo (peitoril), big1 = metade de cima (verga); o vidro é transparente
  { id: 'sw_plaster_big0', name: 'Parede de casa com janelão (baixo)', cat: 'struct', kind: 'wall',
    svg: S('0 0 64 64', '<path fill-rule="evenodd" fill="#ece4d4" d="M0 0h64v64h-64zM12 0h40v48h-40z"/>' + `<path d="M11 0v49h42v-49" fill="none" ${O}/><path d="M32 0v48" stroke="#8a6a48" stroke-width="2.6"/><rect x="8" y="48" width="48" height="6" fill="#b88452" ${O}/><path d="M0 62h64" stroke="#c4b69c" stroke-width="3"/>`) },
  { id: 'sw_plaster_big1', name: 'Parede de casa com janelão (cima)', cat: 'struct', kind: 'wall',
    svg: S('0 0 64 64', '<path fill-rule="evenodd" fill="#ece4d4" d="M0 0h64v64h-64zM12 14h40v50h-40z"/>' + dots('#d8cdb8', [[6, 6], [56, 8]], 1.8) + `<path d="M11 64v-51h42v51" fill="none" ${O}/><path d="M32 14v50M12 36h40" stroke="#8a6a48" stroke-width="2.6"/>`) },
  { id: 'sw_wood_big0', name: 'Parede de tábuas com janelão (baixo)', cat: 'struct', kind: 'wall',
    svg: S('0 0 64 64', '<path fill-rule="evenodd" fill="#b88452" d="M0 0h64v64h-64zM12 0h40v48h-40z"/><path d="M0 0v64M16 50v14M32 50v14M48 50v14" stroke="#87593a" stroke-width="1.6"/>' + `<path d="M11 0v49h42v-49" fill="none" stroke="#5e4632" stroke-width="2.4"/><path d="M32 0v48" stroke="#5e4632" stroke-width="2.4"/><rect x="8" y="48" width="48" height="5" fill="#8a6a48" stroke="#5e4632" stroke-width="1.6"/>`) },
  { id: 'sw_wood_big1', name: 'Parede de tábuas com janelão (cima)', cat: 'struct', kind: 'wall',
    svg: S('0 0 64 64', '<path fill-rule="evenodd" fill="#b88452" d="M0 0h64v64h-64zM12 14h40v50h-40z"/><path d="M0 0v64M16 0v12M32 0v12M48 0v12" stroke="#87593a" stroke-width="1.6"/>' + `<path d="M11 64v-51h42v51" fill="none" stroke="#5e4632" stroke-width="2.4"/><path d="M32 14v50M12 36h40" stroke="#5e4632" stroke-width="2.4"/>`) },
  { id: 'sw_stone_big0', name: 'Muro de pedra com janelão (baixo)', cat: 'struct', kind: 'wall',
    svg: S('0 0 64 64', '<path fill-rule="evenodd" fill="#b9b2a4" d="M0 0h64v64h-64zM14 0h36v48h-36z"/><path d="M0 16h14M50 16h14M0 32h14M50 32h14M0 52h64M20 52v12M46 52v12" stroke="#8f887c" stroke-width="2"/>' + `<path d="M13 0v49h38v-49" fill="none" ${O}/><path d="M32 0v48" stroke="#6c6458" stroke-width="2.4"/>`) },
  { id: 'sw_stone_big1', name: 'Muro de pedra com janelão (cima)', cat: 'struct', kind: 'wall',
    svg: S('0 0 64 64', '<path fill-rule="evenodd" fill="#b9b2a4" d="M0 0h64v64h-64zM14 26q18 -18 36 0v38h-36z"/><path d="M0 12h64M0 30h14M50 30h14M0 48h14M50 48h14M24 0v12M44 0v12" stroke="#8f887c" stroke-width="2"/>' + `<path d="M13 26q19 -20 38 0v38h-38z" fill="none" ${O}/><path d="M32 13v51M14 40h36" stroke="#6c6458" stroke-width="2.4"/>`) },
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
  { id: 'crystal', name: 'Cristal', cat: 'object', w: 0.8, h: 0.9, solid: false,
    svg: S('0 0 48 54', `<path d="M10 52l4 -26l8 -10l6 12l-2 24z" fill="#8ad0e0" ${O}/><path d="M22 52l6 -34l8 -14l6 18l-4 30z" fill="#a8e4f0" ${O}/><path d="M30 6l2 20M16 26l4 10" stroke="#fff" stroke-width="1.6" opacity=".7"/><path d="M6 52h38" stroke="${L}" stroke-width="2"/>`) },
  { id: 'mushroom', name: 'Cogumelo', cat: 'object', w: 0.7, h: 0.65, solid: false,
    svg: S('0 0 48 44', `<path d="M20 42v-14h8v14z" fill="#f2ede2" ${O}/><path d="M4 28q0 -20 20 -20q20 0 20 20z" fill="#d0614a" ${O}/>` + [[14, 18], [26, 14], [34, 22]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="#f2ede2"/>`).join('')) },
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
  // ---------------- MÓVEIS ----------------
  { id: 'wchair', name: 'Cadeira de madeira', cat: 'object', w: 0.8, h: 1.1, solid: true,
    svg: S('0 0 40 56', `<path d="M8 4h24v26h-24z" fill="#b88452" ${O}/><path d="M8 12h24M8 20h24" stroke="#87593a" stroke-width="1.6"/><path d="M4 30h32v6h-32z" fill="#a8774a" ${O}/><path d="M7 36v18M33 36v18M12 36v14M28 36v14" stroke="#6e4a30" stroke-width="3"/>`) },
  { id: 'stool', name: 'Banquinho', cat: 'object', w: 0.6, h: 0.6, solid: true,
    svg: S('0 0 40 40', `<ellipse cx="20" cy="12" rx="16" ry="6" fill="#b88452" ${O}/><path d="M9 15l-3 23M31 15l3 23M20 18v20" stroke="#6e4a30" stroke-width="3"/>`) },
  { id: 'bench', name: 'Banco', cat: 'object', w: 1.8, h: 0.8, solid: true, fw: 2,
    svg: S('0 0 80 36', `<path d="M4 4h72v8h-72z" fill="#b88452" ${O}/><path d="M2 16h76v6h-76z" fill="#a8774a" ${O}/><path d="M8 22v12M72 22v12M8 12v4M72 12v4" stroke="#6e4a30" stroke-width="3.4"/>`) },
  { id: 'counter', name: 'Balcão', cat: 'object', w: 2.0, h: 1.0, solid: true, fw: 2,
    svg: S('0 0 80 40', `<path d="M2 4h76v8h-76z" fill="#c4a27a" ${O}/><path d="M6 12h68v26h-68z" fill="#a8774a" ${O}/><path d="M6 20h68M30 12v26M54 12v26" stroke="#87593a" stroke-width="1.6"/><circle cx="20" cy="2" r="4" fill="#d0614a" ${O}/><circle cx="60" cy="2" r="3.4" fill="#e0a83a" ${O}/>`) },
  { id: 'shelf', name: 'Estante', cat: 'object', w: 1.2, h: 1.7, solid: true,
    svg: S('0 0 48 68', `<path d="M4 2h40v64h-40z" fill="#a8774a" ${O}/><path d="M6 20h36M6 38h36M6 54h36" stroke="#6e4a30" stroke-width="2.4"/><rect x="9" y="8" width="5" height="12" fill="#d0614a"/><rect x="15" y="10" width="4" height="10" fill="#3f8fa0"/><rect x="20" y="7" width="5" height="13" fill="#e0a83a"/><circle cx="34" cy="31" r="5" fill="#f2ede2" ${O}/><rect x="10" y="43" width="12" height="11" fill="#5e8f4c" ${O}/><rect x="28" y="44" width="10" height="10" fill="#c4a27a" ${O}/>`) },
  { id: 'barrel', name: 'Barril', cat: 'object', w: 0.8, h: 1.0, solid: true,
    svg: S('0 0 40 50', `<path d="M6 6q14 -6 28 0q4 19 0 38q-14 6 -28 0q-4 -19 0 -38z" fill="#a8774a" ${O}/><path d="M5 16q15 4 30 0M5 34q15 4 30 0" stroke="#5e6a74" stroke-width="3" fill="none"/>`) },
  { id: 'crate', name: 'Caixote', cat: 'object', w: 0.85, h: 0.8, solid: true,
    svg: S('0 0 40 38', `<rect x="3" y="3" width="34" height="32" fill="#c4a27a" ${O}/><path d="M3 3l34 32M37 3l-34 32" stroke="#87593a" stroke-width="2.4"/><rect x="3" y="3" width="34" height="32" fill="none" stroke="#87593a" stroke-width="3"/>`) },
  { id: 'rug', name: 'Tapete', cat: 'object', w: 2.0, h: 1.4, solid: false, flat: true, fw: 2,
    svg: S('0 0 80 56', `<rect x="2" y="2" width="76" height="52" rx="6" fill="#c0604e" ${O}/><rect x="10" y="10" width="60" height="36" rx="4" fill="none" stroke="#f2ede2" stroke-width="2.4"/><path d="M40 16l12 12l-12 12l-12 -12z" fill="#e0a83a" ${O}/>`) },
  { id: 'stove', name: 'Fogão a lenha', cat: 'object', w: 1.2, h: 1.2, solid: true,
    svg: S('0 0 48 48', `<path d="M4 14h40v32h-40z" fill="#8a7a64" ${O}/><path d="M2 10h44v6h-44z" fill="#5e5850" ${O}/><path d="M12 26h24v14h-24z" fill="#24323a"/><path d="M18 40q2 -8 6 -10q4 2 6 10z" fill="#f08a3a"/><path d="M34 10v-8h6v8" fill="#5e5850" ${O}/><circle cx="16" cy="8" r="3" fill="#3a3632"/>`) },
  { id: 'plant', name: 'Vaso com planta', cat: 'object', w: 0.7, h: 1.0, solid: true,
    svg: S('0 0 44 64', `<path d="M10 42h24l-4 20h-16z" fill="#c07a52" ${O}/><path d="M22 44q-16 -10 -14 -32q10 8 14 32zM22 44q16 -10 14 -32q-10 8 -14 32zM22 44q-2 -22 0 -40q4 18 0 40z" fill="#4f8a54" ${O}/>`) },

  // ---------------- PLANTAS DOS BIOMAS ----------------
  // Amazônia
  { id: 'samauma', name: 'Samaúma', cat: 'object', w: 3.4, h: 4.6, solid: true, fw: 2,
    svg: S('0 0 96 128', `<path d="M38 126q2 -40 4 -70h12q2 30 4 70z" fill="#9a8a6e" ${O}/><path d="M38 126q-14 0 -22 -4q14 -2 22 -14M58 126q14 0 22 -4q-14 -2 -22 -14" fill="#8a7a5e" ${O}/><path d="M6 52q-4 -22 18 -26q2 -20 24 -20q22 0 26 20q22 4 18 26q-6 14 -42 12q-38 2 -44 -12z" fill="#3f7a3e" ${O}/><path d="M20 40q10 -8 20 0M52 30q10 -6 18 2M40 52q12 -6 22 2" stroke="#5e9a52" stroke-width="2.4" fill="none"/>`) },
  { id: 'jtree', name: 'Árvore da selva', cat: 'object', w: 2.0, h: 3.2, solid: true,
    svg: S('0 0 64 102', `<path d="M28 100q0 -30 2 -52h6q2 22 2 52z" fill="#7a5a3a" ${O}/><path d="M30 70q-12 -2 -18 -10M36 62q10 0 16 -8" stroke="#5e8a3e" stroke-width="2"/><ellipse cx="32" cy="34" rx="28" ry="26" fill="#2f6a3a" ${O}/><path d="M16 30q8 -8 16 0M34 22q8 -6 14 2" stroke="#4e8a4a" stroke-width="2.4" fill="none"/><circle cx="20" cy="44" r="3" fill="#e0614a"/><circle cx="44" cy="40" r="3" fill="#e0614a"/>`) },
  { id: 'fern', name: 'Samambaia', cat: 'object', w: 1.3, h: 0.95, solid: true,
    svg: S('0 0 64 46', [[-60, 1], [-25, 1], [10, 1], [45, 1], [-90, 0.8], [80, 0.8]].map(([a, k]) => { const r = a * Math.PI / 180; return `<path d="M32 44Q${32 + Math.sin(r) * 18} ${44 - 26 * k} ${32 + Math.sin(r) * 30 * k} ${44 - Math.cos(r) * 34 * k}" stroke="#3f7a3e" stroke-width="6" stroke-linecap="round" fill="none"/>`; }).join('') + `<path d="M24 44h16" stroke="${L}" stroke-width="2"/>`) },
  { id: 'bromelia', name: 'Bromélia', cat: 'object', w: 0.8, h: 0.65, solid: false,
    svg: S('0 0 48 40', `<path d="M24 38l-18 -14l14 4l-6 -20l12 16l2 -22l4 22l10 -16l-4 20l12 -4l-16 14z" fill="#4e8a4a" ${O}/><path d="M20 22l4 -10l4 10z" fill="#e0614a" ${O}/>`) },
  { id: 'vitoria', name: 'Vitória-régia', cat: 'object', w: 1.5, h: 1.5, solid: false, flat: true,
    svg: S('0 0 64 64', `<path d="M32 32L56 22A26 26 0 1 1 46 9z" fill="#5e9a4a" ${O}/><path d="M32 32L56 22A26 26 0 0 0 46 9z" fill="none"/><circle cx="32" cy="32" r="24" fill="none" stroke="#8ac06a" stroke-width="3" opacity=".8"/><circle cx="24" cy="38" r="5" fill="#f2c0d0" ${O}/>`) },
  // Caatinga
  { id: 'mandacaru', name: 'Mandacaru', cat: 'object', w: 1.3, h: 2.6, solid: true,
    svg: S('0 0 52 104', `<path d="M20 102v-90q6 -8 12 0v90z" fill="#5e8a52" ${O}/><path d="M20 60h-10v-24q4 -6 8 0v14h2M32 48h10v-22q-4 -6 -8 0v14h-2" fill="#5e8a52" ${O}/><path d="M26 16v84M14 38v12M38 28v12" stroke="#7aa86a" stroke-width="1.6"/><circle cx="26" cy="9" r="3" fill="#f2ede2" ${O}/>`) },
  { id: 'xiquexique', name: 'Xique-xique', cat: 'object', w: 1.1, h: 0.9, solid: true,
    svg: S('0 0 56 46', `<path d="M8 44q-4 -20 6 -22q8 0 6 22zM22 44q-2 -34 10 -34q10 0 8 34zM40 44q-2 -18 8 -18q8 2 4 18z" fill="#6a8a4a" ${O}/>` + dots('#f2ede2', [[14, 30], [30, 18], [34, 30], [46, 32]], 1)) },
  { id: 'drybush', name: 'Galhos secos', cat: 'object', w: 1.3, h: 1.0, solid: true,
    svg: S('0 0 64 50', `<path d="M32 48v-18M32 30l-14 -14M32 30l16 -16M32 38l-20 -6M32 36l22 -4M18 16l-6 -8M48 14l6 -8M18 16l2 -10M48 14l-4 -10" stroke="#8a6a48" stroke-width="2.6" stroke-linecap="round" fill="none"/><path d="M22 48h20" stroke="${L}" stroke-width="2"/>`) },
  { id: 'juazeiro', name: 'Juazeiro', cat: 'object', w: 2.3, h: 2.5, solid: true,
    svg: S('0 0 72 80', `<path d="M32 78q0 -22 2 -36h6q2 14 2 36z" fill="#7a5a3a" ${O}/><path d="M6 36q-4 -18 14 -22q6 -12 18 -10q14 -4 20 8q16 4 10 24q-4 12 -30 10q-28 2 -32 -10z" fill="#5e8a3e" ${O}/>` + dots('#e0c060', [[20, 26], [44, 18], [54, 32], [30, 36]], 2.2)) },
  // Pantanal
  { id: 'caranda', name: 'Carandá', cat: 'object', w: 1.8, h: 3.4, solid: true,
    svg: S('0 0 64 120', `<path d="M28 118q-2 -50 2 -82h6q2 34 0 82z" fill="#8a7a5e" ${O}/><path d="M28 104h8M28 86h8M29 68h8M30 52h7" stroke="#6a5a42" stroke-width="1.6"/>` + Array.from({ length: 9 }, (_, i) => { const a = Math.PI + i / 8 * Math.PI; return `<path d="M33 36L${33 + Math.cos(a) * 30} ${36 + Math.sin(a) * 26}" stroke="#5e8a4a" stroke-width="5" stroke-linecap="round"/>`; }).join('') + `<circle cx="33" cy="36" r="6" fill="#4e7a3e" ${O}/>`) },
  { id: 'aguape', name: 'Aguapé', cat: 'object', w: 1.1, h: 1.1, solid: false, flat: true,
    svg: S('0 0 64 64', `<circle cx="22" cy="26" r="12" fill="#5e9a4a" ${O}/><circle cx="40" cy="38" r="13" fill="#4e8a42" ${O}/><circle cx="40" cy="20" r="9" fill="#6aaa52" ${O}/><circle cx="30" cy="32" r="5" fill="#b090d8" ${O}/><circle cx="30" cy="32" r="1.6" fill="#f2d060"/>`) },
  { id: 'tuiuiu', name: 'Tuiuiú', cat: 'object', w: 0.9, h: 1.6, solid: false,
    svg: S('0 0 48 86', `<path d="M20 84v-24M28 84v-24" stroke="${L}" stroke-width="2.4"/><ellipse cx="24" cy="50" rx="14" ry="12" fill="#f2f2ee" ${O}/><path d="M22 40q-2 -14 2 -24h6q2 10 -2 24z" fill="#24323a"/><path d="M24 30q0 6 4 8" stroke="#d0614a" stroke-width="4"/><circle cx="27" cy="13" r="6" fill="#24323a"/><path d="M30 12l16 14l-14 -10z" fill="#3a3632" ${O}/>`) },
  { id: 'cupim', name: 'Cupinzeiro', cat: 'object', w: 1.0, h: 1.3, solid: true,
    svg: S('0 0 48 62', `<path d="M6 60q2 -30 10 -40q4 -16 10 -18q6 4 8 16q10 12 8 42z" fill="#b8673f" ${O}/><path d="M16 30q6 -4 12 0M14 44q10 -4 20 0" stroke="#8a4a2e" stroke-width="2" fill="none"/>` + dots('#8a4a2e', [[24, 20], [20, 52], [32, 36]], 1.6)) },
  // Cerrado
  { id: 'pequi', name: 'Pequizeiro', cat: 'object', w: 2.3, h: 2.6, solid: true,
    svg: S('0 0 72 82', `<path d="M34 80q2 -12 -6 -22q-4 -6 4 -18M36 58q8 -6 12 -18" stroke="#6a4a32" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M8 34q-4 -16 14 -20q6 -12 18 -10q14 -2 18 10q14 6 8 20q-6 8 -28 6q-26 2 -30 -6z" fill="#6a8a3e" ${O}/>` + dots('#e0c060', [[24, 28], [46, 22], [52, 32]], 2.6)) },
  { id: 'ipe', name: 'Ipê-amarelo', cat: 'object', w: 2.4, h: 3.2, solid: true,
    svg: S('0 0 72 100', `<path d="M34 98q0 -30 2 -48h6q2 18 2 48z" fill="#6a4a32" ${O}/><path d="M36 64q-10 -6 -14 -14M40 58q8 -4 12 -12" stroke="#6a4a32" stroke-width="3"/><path d="M6 40q-4 -20 16 -24q6 -14 18 -12q16 -2 20 12q16 6 8 24q-6 10 -30 8q-28 2 -32 -8z" fill="#f2c43a" ${O}/>` + dots('#f8e080', [[20, 30], [44, 22], [56, 34], [32, 40]], 3)) },
  { id: 'buriti', name: 'Buriti', cat: 'object', w: 2.0, h: 3.6, solid: true,
    svg: S('0 0 64 124', `<path d="M29 122q-1 -56 2 -86h5q3 34 1 86z" fill="#9a8a6e" ${O}/>` + Array.from({ length: 11 }, (_, i) => { const a = Math.PI * 0.95 + i / 10 * Math.PI * 1.1; return `<path d="M33 34L${33 + Math.cos(a) * 30} ${34 + Math.sin(a) * 28}" stroke="${i % 2 ? '#4e8a4a' : '#3f7a3e'}" stroke-width="4" stroke-linecap="round"/>`; }).join('') + `<circle cx="33" cy="38" r="5" fill="#a8603a" ${O}/>`) },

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
  // animais dos biomas
  { id: 'frog', name: 'Sapo', cat: 'creature', w: 1.0, h: 0.8,
    svg: S('0 0 72 56', `<path d="M8 50q-6 -2 -4 -10l10 2M64 50q6 -2 4 -10l-10 2" fill="#5e7a3a" ${O}/><ellipse cx="36" cy="38" rx="26" ry="16" fill="#7a9a4a" ${O}/><ellipse cx="36" cy="44" rx="16" ry="8" fill="#d8d0a0"/><circle cx="22" cy="20" r="8" fill="#7a9a4a" ${O}/><circle cx="50" cy="20" r="8" fill="#7a9a4a" ${O}/><circle cx="22" cy="19" r="4" fill="#f2d060" ${O}/><circle cx="50" cy="19" r="4" fill="#f2d060" ${O}/><path d="M20 19h4M48 19h4" stroke="${L}" stroke-width="2"/><path d="M24 34q12 6 24 0" stroke="${L}" stroke-width="2" fill="none"/>` + [[16, 36], [56, 34], [30, 28], [44, 30]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.4" fill="#5e7a3a"/>`).join('')) },
  { id: 'armadillo', name: 'Tatu', cat: 'creature', w: 1.3, h: 0.75,
    svg: S('0 0 84 48', `<path d="M8 34l-6 4l8 2" fill="#8a7a64" ${O}/><path d="M22 46v-8M34 46v-8M54 46v-8M64 46v-8" stroke="${L}" stroke-width="5" stroke-linecap="round"/><path d="M10 38q0 -32 34 -32q30 0 30 32z" fill="#a8977f" ${O}/><path d="M24 12q-2 14 0 26M36 8q-2 16 0 30M48 8q2 16 0 30M60 12q2 14 0 26" stroke="#7a6a54" stroke-width="2.4" fill="none"/><path d="M70 30q10 -4 12 4q-4 6 -12 4z" fill="#c4b08a" ${O}/><path d="M72 22l2 -8l4 8" fill="#c4b08a" ${O}/><circle cx="76" cy="31" r="1.5" fill="${L}"/>`) },
  { id: 'monkey', name: 'Macaco', cat: 'creature', w: 1.0, h: 1.1,
    svg: S('0 0 64 72', `<path d="M48 54q16 -2 12 -22" stroke="#7a5034" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M22 70v-12M38 70v-12" stroke="${L}" stroke-width="6" stroke-linecap="round"/><ellipse cx="30" cy="48" rx="15" ry="16" fill="#8a5a3a" ${O}/><path d="M16 44l-10 10M44 44l10 -2" stroke="#8a5a3a" stroke-width="6" stroke-linecap="round"/><circle cx="30" cy="22" r="15" fill="#8a5a3a" ${O}/><circle cx="14" cy="22" r="5" fill="#c4946a" ${O}/><circle cx="46" cy="22" r="5" fill="#c4946a" ${O}/><ellipse cx="30" cy="26" rx="10" ry="8" fill="#e0b48e" ${O}/><circle cx="25" cy="20" r="2" fill="${L}"/><circle cx="35" cy="20" r="2" fill="${L}"/><path d="M26 30q4 3 8 0" stroke="${L}" stroke-width="1.6" fill="none"/><path d="M18 10q12 -8 24 0" stroke="#5e3c28" stroke-width="4" fill="none"/>`) },
  { id: 'eel', name: 'Poraquê', cat: 'creature', w: 1.6, h: 0.7,
    svg: S('0 0 100 44', `<path d="M6 26q14 -16 30 0t30 0t28 -6" stroke="${L}" stroke-width="15" fill="none" stroke-linecap="round"/><path d="M6 26q14 -16 30 0t30 0t28 -6" stroke="#4e5e6a" stroke-width="11" fill="none" stroke-linecap="round"/><path d="M8 30q14 -10 28 2t30 0" stroke="#e0b060" stroke-width="3" fill="none"/><circle cx="90" cy="18" r="2" fill="#f2d060"/><path d="M30 8l-4 -6l8 2zM56 34l6 6l-8 -2zM70 8l-2 -7l6 4z" fill="#f2e040" ${O}/>`) },
  { id: 'dolphin', name: 'Boto', cat: 'creature', w: 1.8, h: 0.9,
    svg: S('0 0 110 56', `<path d="M8 30q2 -10 14 -8l-6 -12q12 2 16 14" fill="#e890a8" ${O}/><path d="M18 34q20 -26 56 -20q20 4 30 16q-8 4 -20 2q-10 14 -40 14q-20 0 -26 -12z" fill="#f0a8bc" ${O}/><path d="M52 16l6 -12l8 14z" fill="#e890a8" ${O}/><path d="M28 40q24 8 48 -4" stroke="#fde0e8" stroke-width="4" fill="none"/><circle cx="84" cy="24" r="2.2" fill="${L}"/><path d="M58 40l4 10l6 -8z" fill="#e890a8" ${O}/>`) },
  { id: 'mula', name: 'Mula-sem-cabeça', cat: 'creature', w: 1.9, h: 1.5,
    svg: S('0 0 100 80', `<path d="M14 40q-10 4 -10 18" stroke="#3a2a20" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M24 78v-24M36 78v-24M64 78v-24M76 78v-24" stroke="${L}" stroke-width="7" stroke-linecap="round"/><path d="M24 78v-24M36 78v-24M64 78v-24M76 78v-24" stroke="#5e4632" stroke-width="4" stroke-linecap="round"/><ellipse cx="50" cy="46" rx="34" ry="14" fill="#6e5238" ${O}/><path d="M72 40l12 -18h8l-4 22z" fill="#6e5238" ${O}/><path d="M86 22q-6 -12 2 -20q2 8 8 4q-2 8 4 10q-6 10 -14 6z" fill="#f08a3a" ${O}/><path d="M88 20q0 -8 4 -10q0 6 4 6q-2 6 -8 4z" fill="#f2d060"/><path d="M28 34h36" stroke="#4e3a28" stroke-width="2"/>`) },
  { id: 'mapinguari', name: 'Mapinguari', cat: 'creature', w: 2.0, h: 2.4,
    svg: S('0 0 80 96', `<path d="M24 94v-16M56 94v-16" stroke="${L}" stroke-width="10" stroke-linecap="round"/><path d="M24 94v-16M56 94v-16" stroke="#5e3c28" stroke-width="7" stroke-linecap="round"/><path d="M10 80q-6 -40 10 -56q20 -18 40 0q16 16 10 56z" fill="#6a4a32" ${O}/><path d="M12 50l-10 22M68 50l10 22" stroke="#6a4a32" stroke-width="9" stroke-linecap="round"/><path d="M4 72l-2 6M8 74l0 6M76 72l2 6M72 74l0 6" stroke="${L}" stroke-width="2.4"/><circle cx="40" cy="30" r="9" fill="#f2d060" ${O}/><circle cx="40" cy="31" r="4" fill="${L}"/><path d="M26 54q14 14 28 0q-4 10 -14 10q-10 0 -14 -10z" fill="#3a2a20" ${O}/><path d="M30 56l3 5l3 -5l4 5l4 -5l3 5l3 -5" stroke="#f2ede2" stroke-width="2" fill="none"/>` + [[22, 40], [56, 44], [30, 72], [52, 70]].map(([x, y]) => `<path d="M${x} ${y}l4 6" stroke="#4e3624" stroke-width="2"/>`).join('')) },
  { id: 'snake', name: 'Jararaca', cat: 'creature', w: 1.1, h: 0.55,
    svg: S('0 0 80 40', `<path d="M6 30q10 -14 22 -2t22 0t20 -10" stroke="${L}" stroke-width="11" fill="none" stroke-linecap="round"/><path d="M6 30q10 -14 22 -2t22 0t20 -10" stroke="#8a7a4a" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M16 22l4 4M30 30l4 -2M44 28l4 -4M58 22l3 -4" stroke="#5e4a2e" stroke-width="3"/><ellipse cx="72" cy="16" rx="7" ry="5" fill="#8a7a4a" ${O}/><circle cx="74" cy="14" r="1.4" fill="${L}"/><path d="M79 17l5 1l-4 2" stroke="#d0614a" stroke-width="1.4" fill="none"/>`) },
  { id: 'jaguar', name: 'Onça-pintada', cat: 'creature', w: 1.8, h: 1.1,
    svg: S('0 0 96 58', `<path d="M14 26q-12 -6 -12 -18" stroke="#e0a83a" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M22 54v-14M34 56v-14M62 56v-14M74 54v-14" stroke="${L}" stroke-width="7" stroke-linecap="round"/><path d="M22 54v-14M34 56v-14M62 56v-14M74 54v-14" stroke="#e0a83a" stroke-width="4" stroke-linecap="round"/><ellipse cx="48" cy="34" rx="34" ry="14" fill="#e0a83a" ${O}/><circle cx="80" cy="22" r="12" fill="#e0a83a" ${O}/><path d="M72 12l2 -6l5 4M86 12l1 -6l-5 4" fill="#e0a83a" ${O}/><circle cx="84" cy="20" r="1.8" fill="${L}"/><circle cx="77" cy="20" r="1.8" fill="${L}"/><path d="M80 26l-2 2h4z" fill="${L}"/>` + [[30, 30], [42, 26], [54, 32], [64, 26], [36, 40], [50, 40], [62, 38]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="none" stroke="#4e3a24" stroke-width="2"/>`).join('')) },
  { id: 'lizard', name: 'Calango', cat: 'creature', w: 0.95, h: 0.45,
    svg: S('0 0 72 34', `<path d="M4 22q14 -4 22 0" stroke="#6a8a4a" stroke-width="4" stroke-linecap="round"/><path d="M28 18l-6 12M44 18l6 12M30 26l-8 6M42 26l8 6" stroke="${L}" stroke-width="2.4"/><ellipse cx="36" cy="22" rx="14" ry="7" fill="#7a9a52" ${O}/><ellipse cx="56" cy="20" rx="9" ry="6" fill="#7a9a52" ${O}/><circle cx="60" cy="18" r="1.4" fill="${L}"/><path d="M30 20h12" stroke="#4e6a32" stroke-width="2"/>`) },
  { id: 'scorpion', name: 'Escorpião', cat: 'creature', w: 1.0, h: 0.7,
    svg: S('0 0 72 50', `<path d="M36 34q-4 -26 12 -28q10 0 8 10" stroke="#8a5a2e" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M54 14l6 -4l-2 8z" fill="#3a3632" ${O}/><path d="M18 40l-10 6M22 42l-6 8M50 40l10 6M46 42l6 8" stroke="${L}" stroke-width="2.4"/><ellipse cx="36" cy="38" rx="16" ry="8" fill="#a86a3a" ${O}/><path d="M22 34l-12 -8l-4 4l4 -10l8 4M50 34l12 -8l4 4l-4 -10l-8 4" fill="#a86a3a" ${O}/><circle cx="32" cy="34" r="1.4" fill="${L}"/><circle cx="40" cy="34" r="1.4" fill="${L}"/>`) },
  { id: 'caiman', name: 'Jacaré', cat: 'creature', w: 1.9, h: 0.6,
    svg: S('0 0 112 36', `<path d="M4 22q20 -4 30 0" stroke="#5e7a4a" stroke-width="7" stroke-linecap="round"/><path d="M38 26l-4 8M52 26l-2 8M70 26l2 8M82 26l4 8" stroke="${L}" stroke-width="3"/><ellipse cx="58" cy="22" rx="28" ry="9" fill="#5e7a4a" ${O}/><path d="M80 16h22q8 2 8 6q0 4 -8 4h-22z" fill="#6a8a52" ${O}/><path d="M86 22h20" stroke="${L}" stroke-width="1.4"/><circle cx="84" cy="14" r="3" fill="#f2d060" ${O}/><circle cx="84" cy="14" r="1.2" fill="${L}"/><path d="M40 16l4 -4l4 4l4 -4l4 4l4 -4l4 4l4 -4l4 4" stroke="#3e5a32" stroke-width="2" fill="none"/>`) },
  { id: 'wolf', name: 'Lobo-guará', cat: 'creature', w: 1.3, h: 1.3,
    svg: S('0 0 72 72', `<path d="M10 40q-8 -2 -8 -12" stroke="#c4553e" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M20 70v-22M30 70v-22M48 70v-22M58 70v-22" stroke="${L}" stroke-width="5" stroke-linecap="round"/><path d="M20 70v-12M30 70v-12M48 70v-12M58 70v-12" stroke="#3a3632" stroke-width="3"/><ellipse cx="38" cy="42" rx="24" ry="10" fill="#d0703e" ${O}/><path d="M54 36q4 -14 8 -16l8 6q-2 6 -8 6z" fill="#d0703e" ${O}/><path d="M58 22l2 -12l5 10M64 22l4 -10l2 12" fill="#d0703e" ${O}/><circle cx="64" cy="24" r="1.4" fill="${L}"/><path d="M50 34q4 -6 8 -6" stroke="#3a3632" stroke-width="4"/>`) },
  { id: 'anteater', name: 'Tamanduá-bandeira', cat: 'creature', w: 2.0, h: 1.2,
    svg: S('0 0 104 62', `<path d="M4 30q4 -22 22 -16q-4 14 -10 22z" fill="#5e4a3a" ${O}/><path d="M28 58v-14M40 60v-14M64 60v-14M74 58v-14" stroke="${L}" stroke-width="6" stroke-linecap="round"/><ellipse cx="52" cy="36" rx="30" ry="14" fill="#8a7a64" ${O}/><path d="M40 26l34 12l-6 6l-34 -10z" fill="#24323a"/><path d="M80 30q12 -2 22 8l-2 2q-12 -4 -20 -2z" fill="#8a7a64" ${O}/><circle cx="84" cy="30" r="1.4" fill="${L}"/>`) },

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
export const RETIRED_IDS = ['grass2', 'grassdark', 'stone', 'tiles', 'carpet', 'brick', 'planks', 'pine', 'flower_red', 'flower_yellow', 'flower_blue', 'bench', 'mailbox', 'bookshelf', 'rug', 'tv', 'ghost', 'house_blue', 'chest', 'testwall', 'd_flowers', 'd_tuft', 'd_pebbles', 'd_shells', 'd_leaves', 'd_crack', 'd_seaweed', 'd_puddle'];
export const GROUND_REMAP = { grass2: 'grass', grassdark: 'grass', stone: 'path', tiles: 'wood', carpet: 'wood' };

export function tilesetMap(entries) {
  const m = new Map();
  for (const e of entries) m.set(e.id, e);
  return m;
}
