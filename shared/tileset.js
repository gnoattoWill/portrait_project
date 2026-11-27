// Tileset padrão. Cada entrada é desenhada em SVG e pode ser editada/substituída
// pelo editor de tileset do jogo. Campos:
//  id, name, cat: 'ground' | 'object' | 'portal' | 'wall'
//  svg: string SVG (use viewBox; largura/altura são ajustadas na rasterização)
//  ground: walk (andável), height (altura do piso), side (cor da lateral)
//  objetos: w,h (tamanho em unidades do mundo), solid, flat (deitado no chão),
//           fw,fd (pegada em tiles: largura x profundidade)
//  portal: igual a objeto, mas leva para outro cômodo (link)

const g = (body, bg) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${bg}"/>${body}</svg>`;

const dots = (color, pts, r = 2) => pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`).join('');
const blades = (color, pts) => pts.map(([x, y]) => `<path d="M${x} ${y}l2 -6l2 6z" fill="${color}"/>`).join('');

export const DEFAULT_TILESET = [
  // ---------------- CHÃO ----------------
  { id: 'grass', name: 'Grama', cat: 'ground', walk: true, height: 0, side: '#7a5a3a',
    svg: g(blades('#5fae4a', [[6, 12], [22, 30], [40, 8], [52, 40], [12, 50], [32, 54], [46, 24]]), '#74c35a') },
  { id: 'grass2', name: 'Grama florida', cat: 'ground', walk: true, height: 0, side: '#7a5a3a',
    svg: g(blades('#5fae4a', [[8, 40], [40, 12], [50, 50]]) + dots('#fff', [[14, 14], [44, 34], [24, 52]], 2.5) + dots('#ffd84a', [[14, 14], [44, 34], [24, 52]], 1.1), '#74c35a') },
  { id: 'grassdark', name: 'Grama escura', cat: 'ground', walk: true, height: 0, side: '#6a4a2a',
    svg: g(blades('#4f9a40', [[6, 20], [30, 8], [48, 30], [18, 46], [40, 52]]), '#69b552') },
  { id: 'sand', name: 'Areia', cat: 'ground', walk: true, height: 0, side: '#c9a868',
    svg: g(dots('#e3cf94', [[10, 10], [30, 22], [50, 12], [18, 40], [44, 46], [56, 30], [28, 56]], 1.5), '#f2e0a8') },
  { id: 'path', name: 'Trilha de terra', cat: 'ground', walk: true, height: 0, side: '#7a5a3a',
    svg: g(dots('#b98d5d', [[12, 14], [40, 20], [24, 44], [50, 50]], 3) + dots('#d9b27e', [[30, 8], [8, 34], [52, 34]], 2), '#c99e6c') },
  { id: 'stone', name: 'Calçada de pedra', cat: 'ground', walk: true, height: 0, side: '#6f6f78',
    svg: g('<rect x="2" y="2" width="28" height="28" rx="5" fill="#c4c4cc"/><rect x="34" y="2" width="28" height="28" rx="5" fill="#b8b8c2"/><rect x="2" y="34" width="28" height="28" rx="5" fill="#b8b8c2"/><rect x="34" y="34" width="28" height="28" rx="5" fill="#c4c4cc"/>', '#8e8e98') },
  { id: 'water', name: 'Água', cat: 'ground', walk: false, height: -0.35, side: '#3d7fb8',
    svg: g('<path d="M6 18q6 -5 12 0t12 0" stroke="#bfe6ff" stroke-width="2.5" fill="none" stroke-linecap="round"/><path d="M32 44q6 -5 12 0t12 0" stroke="#bfe6ff" stroke-width="2.5" fill="none" stroke-linecap="round"/>', '#58a8e6') },
  { id: 'deepwater', name: 'Mar', cat: 'ground', walk: false, height: -0.5, side: '#2f6a9e',
    svg: g('<path d="M10 30q6 -5 12 0t12 0" stroke="#8fcaf0" stroke-width="2" fill="none" stroke-linecap="round"/>', '#3d8ad0') },
  { id: 'wood', name: 'Piso de madeira', cat: 'ground', walk: true, height: 0, side: '#6b4426',
    svg: g('<rect y="0" width="64" height="15" fill="#c48a52"/><rect y="16" width="64" height="15" fill="#b97e48"/><rect y="32" width="64" height="15" fill="#c48a52"/><rect y="48" width="64" height="16" fill="#b97e48"/><path d="M20 0v15M50 16v15M10 32v15M38 48v16" stroke="#8a5a30" stroke-width="1.5"/>', '#8a5a30') },
  { id: 'tiles', name: 'Azulejo', cat: 'ground', walk: true, height: 0, side: '#888',
    svg: g('<rect x="1" y="1" width="30" height="30" fill="#f4f4f4"/><rect x="33" y="33" width="30" height="30" fill="#f4f4f4"/><rect x="33" y="1" width="30" height="30" fill="#9fd4e8"/><rect x="1" y="33" width="30" height="30" fill="#9fd4e8"/>', '#ccc') },
  { id: 'carpet', name: 'Carpete', cat: 'ground', walk: true, height: 0, side: '#7a2c3a',
    svg: g(dots('#c45468', [[8, 8], [24, 8], [40, 8], [56, 8], [16, 24], [32, 24], [48, 24], [8, 40], [24, 40], [40, 40], [56, 40], [16, 56], [32, 56], [48, 56]], 2), '#d86a7e') },

  // ---------------- PAREDES (interiores) ----------------
  { id: 'wallpaper', name: 'Papel de parede', cat: 'wall',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 160"><rect width="64" height="160" fill="#f6e7c8"/><path d="M8 0v130M24 0v130M40 0v130M56 0v130" stroke="#eed6a6" stroke-width="5"/><rect y="128" width="64" height="32" fill="#a87448"/><rect y="126" width="64" height="5" fill="#7a5030"/></svg>' },
  { id: 'brick', name: 'Tijolo', cat: 'wall',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 160"><rect width="64" height="160" fill="#b4523e"/>' + Array.from({ length: 10 }, (_, i) => `<path d="M0 ${i * 16}h64" stroke="#e4c8b0" stroke-width="2"/><path d="M${i % 2 ? 16 : 0} ${i * 16}v16M${i % 2 ? 48 : 32} ${i * 16}v16" stroke="#e4c8b0" stroke-width="2"/>`).join('') + '</svg>' },
  { id: 'planks', name: 'Tábuas', cat: 'wall',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 160"><rect width="64" height="160" fill="#9c6a3e"/><path d="M16 0v160M32 0v160M48 0v160" stroke="#6e4524" stroke-width="2"/><circle cx="8" cy="20" r="1.5" fill="#5a3818"/><circle cx="40" cy="90" r="1.5" fill="#5a3818"/></svg>' },
  { id: 'mint', name: 'Parede menta', cat: 'wall',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 160"><rect width="64" height="160" fill="#bfe8d6"/>' + dots('#e8fff4', [[16, 20], [48, 50], [16, 80], [48, 110]], 5) + '<rect y="130" width="64" height="30" fill="#ffffff"/></svg>' },

  // ---------------- OBJETOS ----------------
  { id: 'tree', name: 'Árvore', cat: 'object', w: 1.8, h: 2.6, solid: true,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 104"><rect x="30" y="64" width="12" height="38" rx="4" fill="#8a5a30"/><circle cx="36" cy="40" r="30" fill="#3f9a40"/><circle cx="20" cy="50" r="16" fill="#3f9a40"/><circle cx="52" cy="50" r="16" fill="#3f9a40"/><circle cx="28" cy="28" r="12" fill="#5fbe52"/><circle cx="46" cy="42" r="6" fill="#5fbe52"/></svg>' },
  { id: 'fruittree', name: 'Árvore frutífera', cat: 'object', w: 1.8, h: 2.6, solid: true,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 104"><rect x="30" y="64" width="12" height="38" rx="4" fill="#8a5a30"/><circle cx="36" cy="40" r="30" fill="#3f9a40"/><circle cx="20" cy="50" r="16" fill="#3f9a40"/><circle cx="52" cy="50" r="16" fill="#3f9a40"/><circle cx="28" cy="28" r="12" fill="#5fbe52"/>' + dots('#f0522e', [[22, 44], [44, 30], [50, 54], [32, 58], [16, 30]], 5) + '</svg>' },
  { id: 'pine', name: 'Pinheiro', cat: 'object', w: 1.5, h: 3.0, solid: true,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 120"><rect x="25" y="96" width="10" height="22" fill="#7a4a24"/><path d="M30 4L8 44h44z" fill="#2f7a46"/><path d="M30 24L4 72h52z" fill="#2f7a46"/><path d="M30 48L2 100h56z" fill="#2f7a46"/><path d="M30 4L20 24h8z M30 30L16 56h8z" fill="#4fa064"/></svg>' },
  { id: 'bush', name: 'Arbusto', cat: 'object', w: 1.1, h: 0.9, solid: true,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 52"><ellipse cx="32" cy="32" rx="30" ry="20" fill="#3f9a40"/><circle cx="20" cy="24" r="14" fill="#4aac48"/><circle cx="42" cy="22" r="14" fill="#4aac48"/><circle cx="18" cy="20" r="5" fill="#6fcc62"/>' + dots('#ff8ac0', [[30, 18], [46, 30], [14, 34]], 3) + '</svg>' },
  { id: 'flower_red', name: 'Flor vermelha', cat: 'object', w: 0.5, h: 0.6, solid: false,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 48"><path d="M20 48V22" stroke="#3a8a30" stroke-width="3"/><path d="M20 38q-10 -4 -12 -12q10 2 12 12z" fill="#4aac48"/>' + dots('#e8384a', [[20, 8], [12, 16], [28, 16], [15, 25], [25, 25]], 6) + '<circle cx="20" cy="17" r="4" fill="#ffd84a"/></svg>' },
  { id: 'flower_yellow', name: 'Flor amarela', cat: 'object', w: 0.5, h: 0.6, solid: false,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 48"><path d="M20 48V22" stroke="#3a8a30" stroke-width="3"/><path d="M20 38q10 -4 12 -12q-10 2 -12 12z" fill="#4aac48"/>' + dots('#ffd23a', [[20, 8], [12, 16], [28, 16], [15, 25], [25, 25]], 6) + '<circle cx="20" cy="17" r="4" fill="#e88a2a"/></svg>' },
  { id: 'flower_blue', name: 'Flor azul', cat: 'object', w: 0.5, h: 0.6, solid: false,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 48"><path d="M20 48V22" stroke="#3a8a30" stroke-width="3"/>' + dots('#5a8af0', [[20, 8], [12, 16], [28, 16], [15, 25], [25, 25]], 6) + '<circle cx="20" cy="17" r="4" fill="#fff"/></svg>' },
  { id: 'rock', name: 'Pedra', cat: 'object', w: 0.9, h: 0.7, solid: true,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 50"><path d="M6 48q-6 -24 14 -36q14 -10 28 0q18 12 10 36z" fill="#8f8f9a"/><path d="M16 22q8 -10 18 -8" stroke="#c4c4ce" stroke-width="4" fill="none" stroke-linecap="round"/></svg>' },
  { id: 'fence', name: 'Cerca', cat: 'object', w: 1.0, h: 0.8, solid: true,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 52"><rect x="0" y="16" width="64" height="7" fill="#e8d2a8"/><rect x="0" y="32" width="64" height="7" fill="#e8d2a8"/><path d="M6 52V8l5 -6l5 6v44zM48 52V8l5 -6l5 6v44z" fill="#fff4dc" stroke="#c8ae84" stroke-width="1.5"/></svg>' },
  { id: 'lamp', name: 'Poste de luz', cat: 'object', w: 0.6, h: 2.2, solid: true,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 104"><rect x="11" y="20" width="6" height="80" fill="#3a3a48"/><rect x="6" y="96" width="16" height="8" rx="2" fill="#3a3a48"/><path d="M4 8h20l-3 14H7z" fill="#3a3a48"/><rect x="7" y="10" width="14" height="10" fill="#ffe89a"/><circle cx="14" cy="5" r="3" fill="#3a3a48"/></svg>' },
  { id: 'bench', name: 'Banco', cat: 'object', w: 1.4, h: 0.9, solid: true,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 58"><rect x="4" y="4" width="82" height="10" rx="3" fill="#b06a34"/><rect x="4" y="18" width="82" height="10" rx="3" fill="#b06a34"/><rect x="2" y="32" width="86" height="10" rx="3" fill="#c87c40"/><rect x="10" y="42" width="6" height="16" fill="#3a3a48"/><rect x="74" y="42" width="6" height="16" fill="#3a3a48"/></svg>' },
  { id: 'mailbox', name: 'Caixa de correio', cat: 'object', w: 0.6, h: 1.1, solid: true,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 34 62"><rect x="14" y="26" width="6" height="36" fill="#8a5a30"/><path d="M2 26V12a12 12 0 0 1 30 0v14z" fill="#e84a4a"/><rect x="26" y="4" width="3" height="14" fill="#333"/><rect x="26" y="4" width="8" height="5" fill="#ffd84a"/></svg>' },
  { id: 'sign', name: 'Placa', cat: 'object', w: 0.9, h: 1.0, solid: true,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 62"><rect x="25" y="30" width="6" height="32" fill="#8a5a30"/><rect x="2" y="4" width="52" height="30" rx="4" fill="#d9a868" stroke="#8a5a30" stroke-width="3"/><path d="M12 14h32M12 24h22" stroke="#8a5a30" stroke-width="3" stroke-linecap="round"/></svg>' },
  { id: 'table', name: 'Mesa', cat: 'object', w: 1.3, h: 0.9, solid: true,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 84 58"><rect x="2" y="10" width="80" height="12" rx="4" fill="#c48a52"/><rect x="8" y="22" width="7" height="36" fill="#8a5a30"/><rect x="69" y="22" width="7" height="36" fill="#8a5a30"/><rect x="30" y="0" width="22" height="10" rx="3" fill="#f4f4f4"/><circle cx="41" cy="5" r="3" fill="#e84a4a"/></svg>' },
  { id: 'chair', name: 'Cadeira', cat: 'object', w: 0.6, h: 1.0, solid: true,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 38 62"><rect x="4" y="2" width="30" height="30" rx="5" fill="#c48a52"/><rect x="8" y="6" width="22" height="22" rx="3" fill="#e8b47a"/><rect x="2" y="32" width="34" height="8" rx="2" fill="#a86c38"/><rect x="5" y="40" width="5" height="22" fill="#8a5a30"/><rect x="28" y="40" width="5" height="22" fill="#8a5a30"/></svg>' },
  { id: 'bed', name: 'Cama', cat: 'object', w: 1.8, h: 1.1, solid: true, fw: 2, fd: 1,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 116 70"><rect x="2" y="4" width="16" height="64" rx="3" fill="#8a5a30"/><rect x="98" y="24" width="16" height="44" rx="3" fill="#8a5a30"/><rect x="16" y="30" width="86" height="26" rx="4" fill="#fff"/><rect x="40" y="26" width="62" height="30" rx="5" fill="#6a9af0"/><rect x="20" y="22" width="22" height="14" rx="6" fill="#f4f4f4"/></svg>' },
  { id: 'plant', name: 'Vaso de planta', cat: 'object', w: 0.6, h: 0.9, solid: true,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 60"><path d="M8 36h24l-4 24H12z" fill="#d86a3a"/><path d="M20 38q-18 -10 -14 -30q10 10 14 30zM20 38q18 -10 14 -30q-10 10 -14 30zM20 38q0 -20 0 -36q6 16 0 36z" fill="#3f9a40"/></svg>' },
  { id: 'bookshelf', name: 'Estante', cat: 'object', w: 1.2, h: 1.8, solid: true,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 96"><rect width="64" height="96" rx="3" fill="#8a5a30"/><rect x="4" y="4" width="56" height="26" fill="#5a3818"/><rect x="4" y="34" width="56" height="26" fill="#5a3818"/><rect x="4" y="64" width="56" height="28" fill="#5a3818"/>' + [['#e84a4a', 6], ['#4a8ae8', 14], ['#ffd84a', 22], ['#4aac48', 30], ['#a84ae8', 42]].map(([c, x]) => `<rect x="${x}" y="8" width="7" height="22" fill="${c}"/><rect x="${x + 6}" y="38" width="7" height="22" fill="${c}"/>`).join('') + '</svg>' },
  { id: 'rug', name: 'Tapete', cat: 'object', w: 1.8, h: 1.2, solid: false, flat: true,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 64"><rect x="2" y="2" width="92" height="60" rx="10" fill="#e8b84a"/><rect x="10" y="10" width="76" height="44" rx="6" fill="#d8604a"/><rect x="22" y="20" width="52" height="24" rx="4" fill="#f4e0a0"/></svg>' },
  { id: 'tv', name: 'Televisão', cat: 'object', w: 1.0, h: 1.0, solid: true,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="2" y="6" width="60" height="42" rx="6" fill="#3a3a48"/><rect x="8" y="12" width="48" height="30" rx="3" fill="#7ad0f0"/><path d="M12 36l12 -12l8 8l6 -6l14 10" stroke="#fff" stroke-width="2" fill="none"/><rect x="10" y="48" width="44" height="16" fill="#8a5a30"/></svg>' },

  // ---------------- CRIATURAS (sprites para NPCs) ----------------
  { id: 'slime', name: 'Slime', cat: 'creature', w: 0.9, h: 0.75,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 54"><path d="M4 50q-4 -30 28 -46q32 16 28 46z" fill="#5ad85a"/><path d="M4 50q-4 -30 28 -46q-20 18 -14 46z" fill="#7aee7a"/><ellipse cx="22" cy="30" rx="4" ry="6" fill="#1a3a1a"/><ellipse cx="42" cy="30" rx="4" ry="6" fill="#1a3a1a"/><circle cx="23" cy="28" r="1.5" fill="#fff"/><circle cx="43" cy="28" r="1.5" fill="#fff"/><path d="M28 40q4 4 8 0" stroke="#1a3a1a" stroke-width="2" fill="none"/></svg>' },
  { id: 'slime_blue', name: 'Slime azul', cat: 'creature', w: 1.1, h: 0.9,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 54"><path d="M4 50q-4 -30 28 -46q32 16 28 46z" fill="#4a8ae8"/><path d="M4 50q-4 -30 28 -46q-20 18 -14 46z" fill="#7ab0ff"/><path d="M16 26l10 4M48 26l-10 4" stroke="#0a1a3a" stroke-width="3"/><ellipse cx="22" cy="34" rx="3" ry="4" fill="#0a1a3a"/><ellipse cx="42" cy="34" rx="3" ry="4" fill="#0a1a3a"/><path d="M26 44q6 -4 12 0" stroke="#0a1a3a" stroke-width="2" fill="none"/></svg>' },
  { id: 'bat', name: 'Morcego', cat: 'creature', w: 1.0, h: 0.8,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 64"><path d="M40 24q-20 -20 -38 -8q8 4 6 14q10 -4 14 4q6 -6 18 -2z" fill="#6a5aa8"/><path d="M40 24q20 -20 38 -8q-8 4 -6 14q-10 -4 -14 4q-6 -6 -18 -2z" fill="#6a5aa8"/><circle cx="40" cy="34" r="14" fill="#8a7ad8"/><path d="M30 24l-2 -10l8 6M50 24l2 -10l-8 6" fill="#8a7ad8"/><circle cx="35" cy="32" r="3" fill="#ffd84a"/><circle cx="45" cy="32" r="3" fill="#ffd84a"/><path d="M36 41l2 4l2 -4l2 4l2 -4" stroke="#fff" stroke-width="1.5" fill="none"/></svg>' },
  { id: 'bunny', name: 'Coelho', cat: 'creature', w: 0.7, h: 0.9,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 64"><ellipse cx="16" cy="14" rx="5" ry="14" fill="#f4f4f4"/><ellipse cx="32" cy="14" rx="5" ry="14" fill="#f4f4f4"/><ellipse cx="16" cy="14" rx="2" ry="9" fill="#ffb0c0"/><ellipse cx="32" cy="14" rx="2" ry="9" fill="#ffb0c0"/><ellipse cx="24" cy="48" rx="16" ry="14" fill="#f4f4f4"/><circle cx="24" cy="32" r="12" fill="#fff"/><circle cx="19" cy="31" r="2" fill="#222"/><circle cx="29" cy="31" r="2" fill="#222"/><path d="M22 36l2 2l2 -2" stroke="#e88a9a" stroke-width="2" fill="none"/></svg>' },
  { id: 'ghost', name: 'Fantasma', cat: 'creature', w: 0.9, h: 1.1,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 68"><path d="M4 64v-36q0 -24 24 -24q24 0 24 24v36l-8 -6l-8 6l-8 -6l-8 6l-8 -6z" fill="#f0f4ff" stroke="#c0c8e8" stroke-width="2"/><ellipse cx="20" cy="28" rx="4" ry="6" fill="#2a2a48"/><ellipse cx="36" cy="28" rx="4" ry="6" fill="#2a2a48"/><ellipse cx="28" cy="42" rx="4" ry="5" fill="#2a2a48"/></svg>' },

  // ---------------- PORTAIS (levam a cômodos) ----------------
  { id: 'house_red', name: 'Casa vermelha', cat: 'portal', w: 3.0, h: 3.0, solid: true, fw: 3, fd: 2,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect x="14" y="54" width="92" height="64" fill="#fff4dc"/><path d="M4 58L60 8l56 50z" fill="#e0483a"/><path d="M4 58L60 8l56 50h-12L60 20L16 58z" fill="#b83428"/><rect x="48" y="78" width="24" height="40" rx="3" fill="#8a5a30"/><circle cx="67" cy="99" r="2" fill="#ffd84a"/><rect x="22" y="70" width="18" height="18" fill="#9fd4f0" stroke="#8a5a30" stroke-width="3"/><rect x="80" y="70" width="18" height="18" fill="#9fd4f0" stroke="#8a5a30" stroke-width="3"/><rect x="82" y="20" width="10" height="22" fill="#8a5a30"/></svg>' },
  { id: 'house_blue', name: 'Casa azul', cat: 'portal', w: 3.0, h: 3.0, solid: true, fw: 3, fd: 2,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect x="14" y="54" width="92" height="64" fill="#f0f4ff"/><path d="M4 58L60 8l56 50z" fill="#4a7ae0"/><path d="M4 58L60 8l56 50h-12L60 20L16 58z" fill="#3458b8"/><rect x="48" y="78" width="24" height="40" rx="3" fill="#5a6a8a"/><circle cx="67" cy="99" r="2" fill="#ffd84a"/><rect x="22" y="70" width="18" height="18" fill="#ffe89a" stroke="#5a6a8a" stroke-width="3"/><rect x="80" y="70" width="18" height="18" fill="#ffe89a" stroke="#5a6a8a" stroke-width="3"/></svg>' },
  { id: 'shop', name: 'Loja', cat: 'portal', w: 3.4, h: 2.8, solid: true, fw: 3, fd: 2,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 136 112"><rect x="8" y="30" width="120" height="80" fill="#fff"/><path d="M0 30h136l-8 -24H8z" fill="#4aac48"/>' + Array.from({ length: 8 }, (_, i) => `<path d="M${i * 17} 30h17v8a8.5 8.5 0 0 1 -17 0z" fill="${i % 2 ? '#fff' : '#4aac48'}"/>`).join('') + '<rect x="54" y="62" width="28" height="48" fill="#8fd0f0" stroke="#3a7a30" stroke-width="4"/><rect x="16" y="56" width="30" height="26" fill="#8fd0f0" stroke="#3a7a30" stroke-width="4"/><rect x="90" y="56" width="30" height="26" fill="#8fd0f0" stroke="#3a7a30" stroke-width="4"/></svg>' },
  { id: 'door', name: 'Porta', cat: 'portal', w: 1.0, h: 2.0, solid: true,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 96"><rect x="2" y="2" width="44" height="94" rx="4" fill="#5a3818"/><rect x="6" y="6" width="36" height="90" rx="3" fill="#a86c38"/><rect x="11" y="12" width="26" height="30" rx="2" fill="#8a5a30"/><rect x="11" y="50" width="26" height="38" rx="2" fill="#8a5a30"/><circle cx="36" cy="54" r="3" fill="#ffd84a"/></svg>' },
  { id: 'exitmat', name: 'Saída (capacho)', cat: 'portal', w: 1.2, h: 0.8, solid: false, flat: true,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 48"><rect x="2" y="2" width="68" height="44" rx="6" fill="#8a5a30"/><rect x="8" y="8" width="56" height="32" rx="4" fill="#c49a5a"/><path d="M24 24h24M40 16l8 8l-8 8" stroke="#5a3818" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>' },
  { id: 'cave', name: 'Caverna', cat: 'portal', w: 2.4, h: 2.0, solid: true, fw: 2, fd: 1,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 80"><path d="M2 80Q0 20 30 8Q60 -6 84 20Q100 40 94 80z" fill="#7a7a86"/><path d="M28 80Q28 40 48 36Q68 40 68 80z" fill="#1a1a22"/><path d="M14 40q10 -20 30 -24" stroke="#a8a8b4" stroke-width="5" fill="none" stroke-linecap="round"/></svg>' },
];

export function tilesetMap(entries) {
  const m = new Map();
  for (const e of entries) m.set(e.id, e);
  return m;
}
