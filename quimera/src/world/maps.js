// Mapas feitos à mão (não procedurais). Cada caractere é um tile:
//  .  grama        ,  grama escura   :  caminho      s  areia      ~  água      =  ponte     o  piso de pedra
//  T  árvore       P  pinheiro       b  arbusto      r  pedra      u  toco      x  cogumelo  l  poste
//  h  casa (3×2)   c  caixa (corpo rígido)           i  placa      B  quadro de missões      O  portal
//  N  NPC          @  início do jogador              k  lugar de cristal       m  lugar de mob       X  chefe
// x cresce para a direita; z cresce para baixo (em direção à câmera). Tudo que é árvore/pedra/água bloqueia.
import { CFG } from '../core/config.js';
import { rng } from '../core/util.js';

export const T = { grass: 0, dark: 1, path: 2, sand: 3, water: 4, bridge: 5, stone: 6 };
const GROUND_OF = { '.': T.grass, ',': T.dark, ':': T.path, s: T.sand, '~': T.water, '=': T.bridge, o: T.stone, k: T.grass, m: T.grass, X: T.grass, '@': T.path, N: T.stone, B: T.stone };
const PROP_OF = { T: 'tree', P: 'pine', b: 'bush', r: 'rock', u: 'stump', x: 'mushroom', l: 'lamp', h: 'house', i: 'sign', B: 'board', O: 'portal', f: 'fence' };
const SOLID_R = { tree: 0.45, pine: 0.4, bush: 0.4, rock: 0.42, stump: 0.32, lamp: 0.15, sign: 0.2, board: 0.5, portal: 0, mushroom: 0, house: 0, fence: 0.3 };

export const HUB_MAP = [
  'TTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TPP,,,,,,,,,,,,,,,,,,,,PPT',
  'TP,....................,PT',
  'T,....h.......B....h....,T',
  'T,......................,T',
  'T,..........oNoo........,T',
  'T,.........oooooo.......,T',
  'T,..u.....oooooooo...x..,T',
  'T,........oooooooo......,T',
  'T,.........ooo:oo.......,T',
  'T,.c.c........::........,T',
  'T,..c.........::...~~~..,T',
  'T,............::..~~~~~.,T',
  'T,..l.........::..~~~~~.,T',
  'T,............::...~~~..,T',
  'T,....r.......::........,T',
  'T,............::....b...,T',
  'T,..b.........::........,T',
  'T,....::::::::::::::::..,T',
  'T,....:.......:...i..:..,T',
  'T,..T.:......@:......:T.,T',
  'T,....:..............:..,T',
  'T,....::::::::::::::::..,T',
  'T,......................,T',
  'TPP...................PPPT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTT',
];

export const MISSION_MAP = [
  'PPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPP',
  'PPPPPPPPPPP,,,,,,,,,,,,,,,,,,PPPPPPPPPPP',
  'PPPPPPPP,,,,.................,,,,PPPPPPP',
  'PPPPPP,,.........r......r.......,,PPPPPP',
  'PPPPP,.......k..............k.....,PPPPP',
  'PPPP,......r.......................,PPPP',
  'PPPP,...............X..............,PPPP',
  'PPPP,.........................r....,PPPP',
  'PPPP,..r...........................,PPPP',
  'PPPPP,.........k..........k.......,PPPPP',
  'PPPPPP,,...........................,PPPP',
  'PPPPPPPP,,,,.......:::.......,,,,PPPPPPP',
  'PPPPPPPPPPPP,......:::......,PPPPPPPPPPP',
  'PPPPPPPPPPPPP,.....:::.....,PPPPPPPPPPPP',
  'PPPPPPPPTTTTT,.....:::.....,TTTTTPPPPPPP',
  'PPPPPPTT,,,,,......:::......,,,,,TTPPPPP',
  'PPPPPT,,..x........:::...........,TPPPPP',
  'PPPPT,......m......:::......m.....,TPPPP',
  'PPPT,..b...........:::........b....,TPPP',
  'PPPT,.......T......:::.....T.......,TPPP',
  'PPPT,..k...........:::.........k...,TPPP',
  'PPPT,.....u........:::.......x.....,TPPP',
  'PPPT,......m.......:::.......m.....,TPPP',
  'PPPPT,.............:::............,TPPPP',
  'PPPPPT,ss..........:::..........ss,TPPPP',
  'PPPPPsssssss.......:::.......sssssssPPPP',
  '~~~~~~~~~~~~~~~~~~~===~~~~~~~~~~~~~~~~~~',
  '~~~~~~~~~~~~~~~~~~~===~~~~~~~~~~~~~~~~~~',
  '~~~~~~~~~~~~~~~~~~~===~~~~~~~~~~~~~~~~~~',
  'PPPPPsssssss.......:::.......ssssssssPPP',
  'PPPPPT,ss..........:::...........ss,TPPP',
  'PPPPT,.....r.......:::...............TPP',
  'PPPT,......m.......:::.......k.......,TP',
  'PPPT,..T...........:::.........T.....,TP',
  'PPPT,...........b..:::...m...........,TP',
  'PPPT,..k...........:::...............,TP',
  'PPPT,.......u......:::.........r.....,TP',
  'PPPPT,.....m.......:::.....m.........,TP',
  'PPPPPT,............:::..............,TPP',
  'PPPPPPT,,,.........:::.........,,,,TPPPP',
  'PPPPPPPPPTT,.......:::........,TTPPPPPPP',
  'PPPPPPPPPPPT,......:::.......,TPPPPPPPPP',
  'PPPPPPPPPPPT,.....:::::......,TPPPPPPPPP',
  'PPPPPPPPPPPT,....:::::::.....,TPPPPPPPPP',
  'PPPPPPPPPPPT,....:::@:::.....,TPPPPPPPPP',
  'PPPPPPPPPPPT,.....:::::......,TPPPPPPPPP',
  'PPPPPPPPPPPTT,..............,TTPPPPPPPPP',
  'PPPPPPPPPPPPPTTTTTTTTTTTTTTTTPPPPPPPPPPP',
];

export function parseMap(rows, opts = {}) {
  const h = rows.length, w = Math.max(...rows.map(r => r.length));
  const ground = new Uint8Array(w * h), solid = new Uint8Array(w * h);
  const props = [], spawns = { player: null, npc: null, board: null, boss: null, crystals: [], mobs: [], crates: [], signs: [] };
  for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) {
    const ch = rows[z][x] || opts.pad || 'T';
    const i = z * w + x;
    const gch = GROUND_OF[ch];
    ground[i] = gch != null ? gch : (opts.darkUnder && 'TP'.includes(ch) ? T.dark : T.grass);
    if (ground[i] === T.water) solid[i] = 1;
    const cx = x + 0.5, cz = z + 0.5;
    const pn = PROP_OF[ch];
    if (pn) {
      const p = { type: pn, x: cx, z: cz, r: SOLID_R[pn] || 0 };
      if (pn === 'house') { // casa ocupa 3×2 tiles atrás do ponto
        for (let dz = -1; dz <= 0; dz++) for (let dx = -1; dx <= 1; dx++) solid[(z + dz) * w + x + dx] = 1;
        p.z = cz + 0.4;
      }
      if (pn === 'tree' || pn === 'pine') solid[i] = 1; // árvores bloqueiam o tile inteiro
      props.push(p);
      if (pn === 'sign') spawns.signs.push(p);
      if (pn === 'board') spawns.board = p;
    }
    if (ch === '@') spawns.player = { x: cx, z: cz };
    if (ch === 'N') spawns.npc = { x: cx, z: cz };
    if (ch === 'X') spawns.boss = { x: cx, z: cz };
    if (ch === 'k') spawns.crystals.push({ x: cx, z: cz });
    if (ch === 'm') spawns.mobs.push({ x: cx, z: cz });
    if (ch === 'c') spawns.crates.push({ x: cx, z: cz });
  }
  return { w, h, ground, solid, props, spawns, name: opts.name || 'mapa' };
}

export const isSolid = (map, tx, tz) => tx < 0 || tz < 0 || tx >= map.w || tz >= map.h || map.solid[tz * map.w + tx] === 1;

// ---------- textura do chão ----------
const COL = {
  [T.grass]: '#8fd16a', [T.dark]: '#6fb456', [T.path]: '#e6cf98', [T.sand]: '#f2e4ae',
  [T.water]: '#5ec4e0', [T.bridge]: '#c8904a', [T.stone]: '#d8d2c4',
};
export function paintGround(map, seed = 7) {
  const tp = CFG.recursos.groundRes, M = 8;
  const W = (map.w + 2 * M) * tp, H = (map.h + 2 * M) * tp;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const R = rng(seed);
  const outer = map.outer ?? T.dark;
  g.fillStyle = COL[outer]; g.fillRect(0, 0, W, H);
  const at = (x, z) => (x < 0 || z < 0 || x >= map.w || z >= map.h ? outer : map.ground[z * map.w + x]);
  const X = x => (x + M) * tp, Z = z => (z + M) * tp;
  g.fillStyle = COL[T.grass]; g.fillRect(X(0), Z(0), map.w * tp, map.h * tp);
  // camadas: grama escura → água (com espuma) → areia → caminho → pedra → ponte
  const blob = (type, color, rad, pad = 0) => {
    g.fillStyle = color;
    for (let z = 0; z < map.h; z++) for (let x = 0; x < map.w; x++) if (at(x, z) === type) {
      g.beginPath(); g.arc(X(x) + tp / 2, Z(z) + tp / 2, tp * rad + pad, 0, Math.PI * 2); g.fill();
      // junta vizinhos sem deixar buracos
      if (at(x + 1, z) === type) g.fillRect(X(x) + tp / 2, Z(z) + tp / 2 - tp * rad - pad, tp, 2 * (tp * rad + pad));
      if (at(x, z + 1) === type) g.fillRect(X(x) + tp / 2 - tp * rad - pad, Z(z) + tp / 2, 2 * (tp * rad + pad), tp);
    }
  };
  blob(T.dark, COL[T.dark], 0.62);
  // pintinhas na grama
  for (let z = 0; z < map.h; z++) for (let x = 0; x < map.w; x++) {
    const t = at(x, z); if (t !== T.grass && t !== T.dark) continue;
    for (let k = 0; k < 2; k++) {
      g.fillStyle = R() < 0.5 ? 'rgba(255,255,255,.13)' : 'rgba(30,80,20,.14)';
      const px = X(x) + R() * tp, pz = Z(z) + R() * tp;
      g.fillRect(px, pz, Math.max(1, tp * 0.12), Math.max(2, tp * 0.22));
    }
  }
  blob(T.sand, COL[T.sand], 0.7, tp * 0.15);
  blob(T.water, '#e8f8ff', 0.62, tp * 0.18);
  blob(T.water, COL[T.water], 0.62);
  g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = Math.max(1, tp * 0.08); g.lineCap = 'round';
  for (let z = 0; z < map.h; z++) for (let x = 0; x < map.w; x++) if (at(x, z) === T.water && R() < 0.35) {
    const px = X(x) + R() * tp * 0.6, pz = Z(z) + R() * tp;
    g.beginPath(); g.moveTo(px, pz); g.quadraticCurveTo(px + tp * 0.2, pz - tp * 0.12, px + tp * 0.4, pz); g.stroke();
  }
  blob(T.path, COL[T.path], 0.58);
  for (let z = 0; z < map.h; z++) for (let x = 0; x < map.w; x++) if (at(x, z) === T.path && R() < 0.5) {
    g.fillStyle = 'rgba(160,120,70,.25)'; g.beginPath(); g.arc(X(x) + R() * tp, Z(z) + R() * tp, tp * 0.07, 0, 7); g.fill();
  }
  blob(T.stone, COL[T.stone], 0.6);
  g.strokeStyle = 'rgba(120,110,100,.35)'; g.lineWidth = Math.max(1, tp * 0.06);
  for (let z = 0; z < map.h; z++) for (let x = 0; x < map.w; x++) if (at(x, z) === T.stone) {
    g.strokeRect(X(x) + tp * 0.08, Z(z) + tp * 0.08, tp * 0.84, tp * 0.84);
  }
  // ponte de tábuas
  for (let z = 0; z < map.h; z++) for (let x = 0; x < map.w; x++) if (at(x, z) === T.bridge) {
    g.fillStyle = COL[T.bridge]; g.fillRect(X(x), Z(z), tp, tp);
    g.fillStyle = '#8a5a2a';
    for (let k = 0; k < 3; k++) g.fillRect(X(x), Z(z) + k * tp / 3, tp, Math.max(1, tp * 0.06));
    if (at(x - 1, z) !== T.bridge) g.fillRect(X(x), Z(z), Math.max(2, tp * 0.12), tp);
    if (at(x + 1, z) !== T.bridge) g.fillRect(X(x) + tp - Math.max(2, tp * 0.12), Z(z), Math.max(2, tp * 0.12), tp);
  }
  // flores pintadas direto na textura (de graça no desenho)
  const nf = map.flowers || 0;
  const fc = ['#f28ab8', '#f2c64a', '#ffffff', '#e05a5a', '#9a6ad8'];
  for (let k = 0, tries = 0; k < nf && tries < nf * 20; tries++) {
    const x = Math.floor(R() * map.w), z = Math.floor(R() * map.h);
    if (at(x, z) !== T.grass || map.solid[z * map.w + x]) continue;
    const px = X(x) + R() * tp, pz = Z(z) + R() * tp, col = fc[Math.floor(R() * fc.length)], r = tp * 0.09;
    g.fillStyle = col;
    for (let p = 0; p < 5; p++) { const a = p / 5 * Math.PI * 2; g.beginPath(); g.arc(px + Math.cos(a) * r * 1.3, pz + Math.sin(a) * r * 1.3, r, 0, 7); g.fill(); }
    g.fillStyle = '#f2c64a'; g.beginPath(); g.arc(px, pz, r * 0.8, 0, 7); g.fill();
    k++;
  }
  map.tex = c; map.tp = tp; map.M = M; map.outerColor = COL[outer];
  return c;
}

// árvores decorativas na margem (fora do mapa jogável), para o horizonte não ficar vazio
export function marginTrees(map, seed = 3) {
  const R = rng(seed), out = [];
  for (let z = -6; z < map.h - 2; z += 1.6) for (let x = -6; x < map.w + 6; x += 1.7) {
    if (x > -0.5 && x < map.w + 0.5 && z > -0.5 && z < map.h + 0.5) continue;
    out.push({ type: R() < 0.5 ? 'pine' : 'tree', x: x + R() * 0.8, z: z + R() * 0.8, r: 0, decor: true });
  }
  return out;
}
