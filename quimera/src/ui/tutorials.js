// Pop-ups de tutorial: cada um tem uma ilustração em SVG ("print" descritivo do gesto) e um texto.
// Aparecem uma vez (HUB na primeira entrada; missão na primeira missão) e podem ser revistos no Manual.
import { charSvg, defaultLook, NPC_LOOK, OUT } from '../art/character.js';
import { bossSvg, mobSvg } from '../art/creatures.js';
import { PROPS } from '../art/props.js';

const ground = `<ellipse cx="100" cy="112" rx="96" ry="30" fill="#8fd16a" stroke="${OUT}" stroke-width="2"/><ellipse cx="70" cy="104" rx="10" ry="3" fill="#7cc05a"/><ellipse cx="140" cy="118" rx="12" ry="3" fill="#7cc05a"/>`;
const ch = (L, x, y, s = 0.5, dir = 0, o = {}) => `<g transform="translate(${x - 60 * s} ${y - 156 * s}) scale(${s})">${charSvg(L, dir, { arms: !o.noArms, gear: o.gear || 'back', ow: 3 })}</g>`;
const touch = (x, y, rings = 2) => {
  let s = '';
  for (let i = 1; i <= rings; i++) s += `<circle cx="${x}" cy="${y}" r="${6 + i * 6}" fill="none" stroke="#fff" stroke-width="2" opacity="${0.9 - i * 0.3}"/>`;
  return s + `<circle cx="${x}" cy="${y}" r="7" fill="#fff" stroke="${OUT}" stroke-width="2.5"/>`;
};
const arrow = (x1, y1, x2, y2, c = '#fff') => {
  const a = Math.atan2(y2 - y1, x2 - x1), h = 7;
  return `<path d="M${x1} ${y1}L${x2} ${y2}M${x2 - Math.cos(a - 0.5) * h} ${y2 - Math.sin(a - 0.5) * h}L${x2} ${y2}L${x2 - Math.cos(a + 0.5) * h} ${y2 - Math.sin(a + 0.5) * h}" stroke="${OUT}" stroke-width="6" stroke-linecap="round" fill="none"/><path d="M${x1} ${y1}L${x2} ${y2}M${x2 - Math.cos(a - 0.5) * h} ${y2 - Math.sin(a - 0.5) * h}L${x2} ${y2}L${x2 - Math.cos(a + 0.5) * h} ${y2 - Math.sin(a + 0.5) * h}" stroke="${c}" stroke-width="3" stroke-linecap="round" fill="none"/>`;
};
const chip = (x, y, t, hi) => `<rect x="${x}" y="${y}" width="${t.length * 5.6 + 12}" height="16" rx="8" fill="${hi ? '#ffd84a' : '#fff'}" stroke="${OUT}" stroke-width="1.5"/><text x="${x + 6}" y="${y + 11.5}" font-size="9" font-family="system-ui" font-weight="700" fill="${OUT}">${t}</text>`;
const bar = (x, y, w, f, n = 3) => {
  let s = `<rect x="${x - 3}" y="${y - 3}" width="${w + 6}" height="16" rx="6" fill="${OUT}" opacity=".8"/>` + (f > 0 ? `<rect x="${x}" y="${y}" width="${w * f}" height="10" rx="4" fill="#ffd84a"/>` : '');
  for (let i = 1; i < n; i++) s += `<path d="M${x + w * i / n} ${y}L${x + w * i / n} ${y + 10}" stroke="#fff" stroke-width="1.5"/>`;
  return s;
};
const svg = inner => `<svg viewBox="0 0 200 140" xmlns="http://www.w3.org/2000/svg"><rect width="200" height="140" rx="12" fill="#bfe6f7"/>${inner}</svg>`;
const sword = (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M0 0L0 -34" stroke="${OUT}" stroke-width="7" stroke-linecap="round"/><path d="M0 0L0 -34" stroke="#e4ecf4" stroke-width="4" stroke-linecap="round"/><path d="M-6 -3L6 -3" stroke="${OUT}" stroke-width="6" stroke-linecap="round"/><path d="M-6 -3L6 -3" stroke="#c89a3a" stroke-width="3" stroke-linecap="round"/></g>`;

export const TUTORIALS = [
  {
    id: 'mover', group: 'hub', title: 'Andar',
    text: 'Arraste o dedo em <b>qualquer canto da tela</b>: um joystick aparece onde você encostou. O personagem anda em 360°, para qualquer lado.',
    art: L => svg(ground + ch(L, 70, 112, 0.5, 1) + [[0, -1], [0.7, -0.7], [1, 0], [0.7, 0.7], [0, 1], [-0.7, 0.7], [-1, 0], [-0.7, -0.7]].map(([x, y]) => arrow(70 + x * 34, 80 + y * 24, 70 + x * 46, 80 + y * 32, '#ffd84a')).join('') +
      `<circle cx="152" cy="98" r="26" fill="#fff" opacity=".3" stroke="#fff" stroke-width="2"/><circle cx="164" cy="88" r="11" fill="#fff" opacity=".8"/>` + touch(164, 88, 1)),
  },
  {
    id: 'zoom', group: 'hub', title: 'Zoom',
    text: 'Faça o movimento de <b>pinça</b> com dois dedos para aproximar ou afastar a câmera.',
    art: L => svg(ground + ch(L, 100, 114, 0.62, 0) + touch(56, 50, 1) + touch(150, 92, 1) + arrow(70, 58, 52, 40) + arrow(136, 84, 156, 104)),
  },
  {
    id: 'dicas', group: 'hub', title: 'Dicas de gestos',
    text: 'A <b>barra no topo</b> mostra o que cada gesto faz agora. Perto de algo interativo aparece uma <b>dica em cima dele</b> com o gesto e a ação.',
    art: L => svg(`<rect x="0" y="0" width="200" height="26" fill="#2b2735" opacity=".85"/>` + chip(6, 5, '🕹️ Arraste: andar') + chip(100, 5, '✋ Segure: falar', 1) + ground + ch(NPC_LOOK, 120, 110, 0.46, 7) + ch(L, 76, 116, 0.46, 3) +
      `<rect x="88" y="34" width="66" height="18" rx="9" fill="#fff" stroke="${OUT}" stroke-width="2"/><text x="94" y="46.5" font-size="9" font-family="system-ui" font-weight="700" fill="${OUT}">✋ Segure: falar</text>`),
  },
  {
    id: 'falar', group: 'hub', title: 'Falar com NPCs',
    text: 'Chegue perto da <b>Nara</b> e <b>segure o dedo</b> na tela. A câmera aproxima e aparece a lista: <b>Missões</b>, <b>Conversar</b> e <b>Sair</b>.',
    art: L => svg(ground + ch(NPC_LOOK, 140, 110, 0.55, 7) + `<g opacity=".35">${ch(L, 104, 122, 0.55, 3)}</g>` +
      `<rect x="10" y="22" width="64" height="78" rx="8" fill="#fff" stroke="${OUT}" stroke-width="2"/><text x="18" y="42" font-size="10" font-family="system-ui" font-weight="700">📜 Missões</text><text x="18" y="62" font-size="10" font-family="system-ui" font-weight="700">💬 Conversar</text><text x="18" y="82" font-size="10" font-family="system-ui" font-weight="700">🚪 Sair</text>` +
      `<circle cx="96" cy="40" r="15" fill="none" stroke="#ffd84a" stroke-width="4" stroke-dasharray="70 100"/>` + touch(96, 40, 0)),
  },
  {
    id: 'missao', group: 'missao', title: 'Missões',
    text: 'O <b>objetivo</b> aparece no topo da tela. O mapa é grande: explore! Você só volta para o HUB quando o <b>objetivo for cumprido</b>.',
    art: L => svg(`<rect x="40" y="6" width="120" height="20" rx="10" fill="#fff" stroke="${OUT}" stroke-width="2"/><text x="52" y="20" font-size="10" font-family="system-ui" font-weight="700">💎 Cristais 2/5</text>` + ground + ch(L, 74, 114, 0.48, 1) +
      `<g transform="translate(126 70) scale(.5)">${PROPS.crystal.svg}</g><g transform="translate(160 84) scale(.4)">${PROPS.crystal.svg}</g>`),
  },
  {
    id: 'empunhar', group: 'missao', title: 'Empunhar a arma',
    text: 'Sua <b>espada e escudo</b> ficam guardados nas costas. <b>Segure o toque</b> para empunhar. Segure de novo para guardar.',
    art: L => svg(ground + ch(L, 62, 114, 0.5, 4) + arrow(92, 76, 112, 76, '#ffd84a') + ch(L, 146, 114, 0.5, 1, { gear: 'none' }) + sword(166, 86, 20) +
      `<circle cx="100" cy="36" r="15" fill="none" stroke="#ffd84a" stroke-width="4" stroke-dasharray="70 100"/>` + touch(100, 36, 0)),
  },
  {
    id: 'atacar', group: 'missao', title: 'Atacar',
    text: 'Com a arma na mão, <b>cada toque enche a barra</b> e o braço se prepara. A espada precisa de <b>3 toques</b>: quando a barra enche, você golpeia para onde está virado. Se parar de tocar, a barra <b>baixa</b>.',
    art: L => svg(ground + ch(L, 76, 112, 0.5, 2, { gear: 'none' }) + sword(66, 72, -40) + `<path d="M104 52Q138 70 112 104" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".8"/>` +
      `<g transform="translate(150 92) scale(.5)">${mobSvg(6, 0)}</g>` + bar(40, 122, 120, 0.66) + touch(150, 34, 1) + `<text x="168" y="30" font-size="12" font-family="system-ui" font-weight="800" fill="${OUT}">×3</text>`),
  },
  {
    id: 'rolar', group: 'missao', title: 'Rolar',
    text: 'Com a arma na mão, <b>deslize o dedo</b> rápido para <b>rolar</b> naquela direção e desviar dos golpes.',
    art: L => svg(ground + `<g transform="rotate(-40 130 92)" opacity=".9">${ch(L, 130, 112, 0.42, 2, { gear: 'none' })}</g>` + `<path d="M50 96L96 96M56 106L94 106M60 86L92 86" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/>` +
      touch(40, 40, 0) + arrow(48, 40, 150, 40, '#ffd84a')),
  },
  {
    id: 'arma', group: 'missao', title: 'Arma na mão',
    text: 'Com a arma empunhada você <b>anda mais devagar</b> e <b>não pega itens</b>. Guarde a arma (segure) e <b>toque</b> perto do objeto para pegá-lo.',
    art: L => svg(ground + ch(L, 70, 114, 0.5, 2, { gear: 'none' }) + sword(92, 84, 30) + `<g transform="translate(128 64) scale(.6)">${PROPS.crystal.svg}</g>` +
      `<path d="M128 56L168 106M168 56L128 106" stroke="#e05a4a" stroke-width="6" stroke-linecap="round"/>`),
  },
  {
    id: 'chefe', group: 'missao', title: 'Golpes do chefe',
    text: 'Antes de cada golpe aparece uma <b>marca vermelha no chão</b>. Se ele te acertar, você é <b>empurrado</b> e perde o golpe que estava carregando. Quando as <b>presas ficam presas</b> no chão, ele fica vulnerável: ataque!',
    art: L => svg(ground + `<ellipse cx="100" cy="112" rx="40" ry="14" fill="#e63c32" opacity=".35" stroke="#ff503c" stroke-width="3"/>` + `<g transform="translate(70 30) scale(.32)">${bossSvg(0, 2)}</g>` + ch(L, 170, 124, 0.36, 7, { gear: 'none' }) + `<text x="116" y="40" font-size="16">★</text>`),
  },
];
export const GROUPS = { hub: 'No HUB', missao: 'Nas missões' };
export const tutorialsOf = g => TUTORIALS.filter(t => t.group === g);
export { defaultLook };
