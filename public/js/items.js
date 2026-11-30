import { settings } from './settings.js';
import { MISSIONS, tierOf } from '/shared/missions.js';
// Itens do inventário. kind: 'food' (cura), 'weapon' (equipável), 'material', 'hat' (muda chapéu).
const s = (body, vb = '0 0 48 48') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}">${body}</svg>`;

export const ITEMS = {
  // ---- tipos de armas (os números vêm das configurações → aba Armas) ----
  sword_shield: { name: 'Espada e escudo', kind: 'weapon', wtype: 'sword_shield', motions: ['swing', 'swingBack'], blade: '#c8ccd0', edge: '#8a9098', hilt: '#6e5238', desc: 'Leve e rápida. O escudo pode bloquear golpes.', svg: '' },
  dual_swords: { name: 'Espadas duplas', kind: 'weapon', wtype: 'dual', motions: ['swing', 'swingBack'], blade: '#d8dce0', edge: '#9aa4ac', hilt: '#8a3a52', desc: 'Uma espada em cada mão. Golpes rápidos e baratos.', svg: '' },
  spear_shield: { name: 'Lança e escudo', kind: 'weapon', wtype: 'spear_shield', motions: ['thrust', 'thrust'], blade: '#9aa4ac', edge: '#5e6a74', hilt: '#8a6a48', desc: 'Alcance longo em estocadas. O escudo pode bloquear.', svg: '' },
  cleaver: { name: 'Cutelo', kind: 'weapon', wtype: 'cleaver', motions: ['swing', 'swingBack'], blade: '#8a9098', edge: '#5e6a74', hilt: '#3a2a20', desc: 'Pesado, duas mãos. Varre uma área enorme.', svg: '' },
  greatsword: { name: 'Espadão', kind: 'weapon', wtype: 'greatsword', motions: ['swing', 'thrust'], blade: '#dfe3e6', edge: '#8a9098', hilt: '#3f8fa0', desc: 'Duas mãos. Muito alcance, golpe estreito.', svg: '' },
  armor_leather: { name: 'Armadura de couro', kind: 'armor', color: '#8a5a3c', desc: 'Reduz o dano recebido.', svg: '' },
  armor_iron: { name: 'Armadura de ferro', kind: 'armor', color: '#7a868e', desc: 'Reduz bastante o dano recebido.', svg: '' },
  potion: { name: 'Poção de cura', kind: 'food', heal: 4, potion: true, desc: 'Recupera vida.',
    svg: s('<path d="M19 6h10v8q11 5 11 17q0 12 -16 12q-16 0 -16 -12q0 -12 11 -17z" fill="#d8453a" stroke="#24323a" stroke-width="1.8" stroke-linejoin="round"/><rect x="17" y="3" width="14" height="5" rx="1.5" fill="#8a6a48" stroke="#24323a" stroke-width="1.6"/><path d="M14 28q10 -4 20 0" stroke="#ff9a8a" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="20" cy="34" r="2" fill="#fff" opacity=".7"/>') },
  herb: { name: 'Erva medicinal', kind: 'material', desc: 'A Marta transforma ervas em poções.',
    svg: s('<path d="M24 44q-2 -14 -14 -22q10 0 14 10q2 -18 12 -26q-4 16 -8 38z" fill="#4e8a3a" stroke="#24323a" stroke-width="1.8" stroke-linejoin="round"/><circle cx="10" cy="20" r="4" fill="#d8453a" stroke="#24323a" stroke-width="1.6"/><circle cx="36" cy="7" r="4" fill="#d8453a" stroke="#24323a" stroke-width="1.6"/>') },
  // ---- partes de monstros (usadas no ferreiro) ----
  claw: { name: 'Pinça de caranguejo', kind: 'part', desc: 'Dura e afiada. Boa para lâminas.',
    svg: s('<path d="M10 38q-2 -18 10 -26l6 6q-8 6 -6 16zM20 12q10 -8 20 0q-4 10 -14 8z" fill="#d0614a" stroke="#24323a" stroke-width="1.8" stroke-linejoin="round"/><path d="M26 18l4 -2" stroke="#24323a" stroke-width="1.6"/>') },
  feather: { name: 'Pena de gaivota', kind: 'part', desc: 'Leve. Usada em cabos e armaduras leves.',
    svg: s('<path d="M10 40q4 -26 28 -32q-2 22 -28 32z" fill="#f2f2ee" stroke="#24323a" stroke-width="1.8" stroke-linejoin="round"/><path d="M10 40l24 -28" stroke="#9aa4ac" stroke-width="1.6"/>') },
  tentacle: { name: 'Tentáculo de polvo', kind: 'part', desc: 'Elástico e resistente. Bom para armaduras.',
    svg: s('<path d="M14 42q-6 -20 10 -30q14 -6 14 6q0 8 -8 6q-6 -2 -2 -6" fill="none" stroke="#24323a" stroke-width="7" stroke-linecap="round"/><path d="M14 42q-6 -20 10 -30q14 -6 14 6q0 8 -8 6q-6 -2 -2 -6" fill="none" stroke="#b06a9a" stroke-width="4.4" stroke-linecap="round"/>') },
  spine: { name: 'Espinho de ouriço', kind: 'part', desc: 'Pontiagudo. Perfeito para pontas de lança.',
    svg: s('<path d="M8 40l28 -32l4 4l-28 32z" fill="#3e3460" stroke="#24323a" stroke-width="1.8" stroke-linejoin="round"/><path d="M36 8l6 -4l-2 8z" fill="#ffd27a" stroke="#24323a" stroke-width="1.8" stroke-linejoin="round"/>') },
  crown: { name: 'Coroa do Caranguejo-rei', kind: 'part', rare: true, desc: 'Troféu raro do chefe da Ilha dos Caranguejos.',
    svg: s('<path d="M8 34l4 -20l8 10l4 -14l4 14l8 -10l4 20z" fill="#e0a83a" stroke="#24323a" stroke-width="1.8" stroke-linejoin="round"/><rect x="8" y="34" width="32" height="6" rx="2" fill="#b8822a" stroke="#24323a" stroke-width="1.8" stroke-linejoin="round"/><circle cx="24" cy="30" r="2.6" fill="#d0614a"/>') },
  ink: { name: 'Tinta anciã', kind: 'part', rare: true, desc: 'Tinta mágica do Polvo Ancião.',
    svg: s('<path d="M18 6h12v8q10 6 10 16q0 12 -16 12q-16 0 -16 -12q0 -10 10 -16z" fill="#4a2a5e" stroke="#24323a" stroke-width="1.8" stroke-linejoin="round"/><path d="M14 30q10 -6 20 0" stroke="#9a6aba" stroke-width="2.4" fill="none"/>') },
  eye: { name: 'Olho do Polvo Gigante', kind: 'part', rare: true, desc: 'Brilha no escuro. Troféu do chefe da caverna.',
    svg: s('<circle cx="24" cy="24" r="17" fill="#ffd27a" stroke="#24323a" stroke-width="1.8" stroke-linejoin="round"/><circle cx="24" cy="25" r="7" fill="#24323a"/><circle cx="21" cy="21" r="2.4" fill="#fff"/>') },
  // ---- remédios: curam o estado e protegem dele por um tempo ----
  antidote: { name: 'Antídoto', kind: 'food', cure: 'poison', desc: 'Cura o veneno e protege dele por um tempo.', svg: '' },
  burnheal: { name: 'Pomada de babosa', kind: 'food', cure: 'fire', desc: 'Apaga a queimadura e protege do fogo por um tempo.', svg: '' },
  wakeup: { name: 'Chá desperta', kind: 'food', cure: 'sleep', desc: 'Acorda e protege do sono por um tempo.', svg: '' },
  antipara: { name: 'Tônico de guaraná', kind: 'food', cure: 'paralysis', desc: 'Tira a paralisia e protege dela por um tempo.', svg: '' },
  coin: { name: 'Moeda', kind: 'money', desc: 'Dinheiro para a vendedora e o ferreiro.',
    svg: s('<circle cx="24" cy="24" r="17" fill="#e0a83a" stroke="#24323a" stroke-width="1.8"/><circle cx="24" cy="24" r="11.5" fill="none" stroke="#b8822a" stroke-width="2"/><path d="M24 16v16M20 20h7a3 3 0 0 1 0 6h-6" stroke="#8a5a1a" stroke-width="2.4" fill="none" stroke-linecap="round"/>') },
};

export function itemName(id) { return ITEMS[id]?.name || id; }

export class Inventory {
  constructor(data) {
    this.slots = []; // [{id, n}]
    this.weapon = null; this.hat = null; this.armor = null;
    if (data) this.load(data);
  }
  load(d) {
    this.slots = Array.isArray(d.slots) ? d.slots.filter(s => ITEMS[s.id] && s.n > 0).map(s => ({ id: s.id, n: s.n | 0 })) : [];
    this.weapon = ITEMS[d.weapon] ? d.weapon : null;
    this.hat = ITEMS[d.hat] ? d.hat : null;
    this.armor = ITEMS[d.armor] ? d.armor : null;
  }
  toJSON() { return { slots: this.slots, weapon: this.weapon, hat: this.hat, armor: this.armor }; }
  count(id) { return this.slots.find(s => s.id === id)?.n || 0; }
  add(id, n = 1) {
    if (!ITEMS[id]) return false;
    const s = this.slots.find(s => s.id === id);
    if (s) s.n += n; else this.slots.push({ id, n });
    return true;
  }
  remove(id, n = 1) {
    const s = this.slots.find(s => s.id === id);
    if (!s || s.n < n) return false;
    s.n -= n;
    if (s.n <= 0) {
      this.slots.splice(this.slots.indexOf(s), 1);
      if (this.weapon === id) this.weapon = null;
      if (this.hat === id) this.hat = null;
      if (this.armor === id) this.armor = null;
    }
    return true;
  }
}

// sprite da arma na mão, desenhado apontando para cima (o cabo fica embaixo)
export function weaponSvg(id) {
  const it = ITEMS[id];
  if (!it || it.kind !== 'weapon') return null;
  if (it.ranged) return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 96">
<path d="M10 4q24 44 0 88" fill="none" stroke="#24323a" stroke-width="6" stroke-linecap="round"/><path d="M10 4q24 44 0 88" fill="none" stroke="#9a7650" stroke-width="3.5" stroke-linecap="round"/>
<path d="M10 6v84" stroke="#e8e2d4" stroke-width="1.4"/><rect x="13" y="42" width="7" height="12" rx="2" fill="#6e5238" stroke="#24323a" stroke-width="1.6"/></svg>`;
  return bladeSvg(it);
}

// formas de cada tipo (todas desenhadas apontando para cima, cabo embaixo)
function bladeSvg(it) {
  const t = it.wtype, B = it.blade, E = it.edge, H = it.hilt, K = '#24323a';
  if (t === 'spear_shield') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 96"><path d="M16 22v72" stroke="${K}" stroke-width="6" stroke-linecap="round"/><path d="M16 22v72" stroke="#8a6a48" stroke-width="3.5" stroke-linecap="round"/><path d="M16 2q8 10 6 20l-6 4l-6 -4q-2 -10 6 -20z" fill="${B}" stroke="${K}" stroke-width="2" stroke-linejoin="round"/><path d="M16 6v16" stroke="${E}" stroke-width="1.6"/><rect x="12" y="66" width="8" height="12" rx="2" fill="${H}" stroke="${K}" stroke-width="1.6"/></svg>`;
  if (t === 'cleaver') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 96"><path d="M6 64v-52q0 -8 10 -10q12 2 12 14v48z" fill="${B}" stroke="${K}" stroke-width="2" stroke-linejoin="round"/><path d="M24 10v52" stroke="${E}" stroke-width="2.4"/><circle cx="13" cy="20" r="2.4" fill="${E}" stroke="${K}" stroke-width="1.2"/><rect x="3" y="64" width="26" height="6" rx="1" fill="${H}" stroke="${K}" stroke-width="2"/><rect x="12" y="70" width="8" height="24" rx="2" fill="${H}" stroke="${K}" stroke-width="2"/></svg>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 96">
<path d="M12 62v-50q0 -8 6 -10q6 4 6 14v46z" fill="${B}" stroke="${K}" stroke-width="2" stroke-linejoin="round"/>
<path d="M18 8v52" stroke="${E}" stroke-width="1.8"/>
<rect x="5" y="62" width="22" height="5" rx="1" fill="${H}" stroke="${K}" stroke-width="2"/>
<rect x="12" y="67" width="8" height="24" rx="2" fill="${H}" stroke="${K}" stroke-width="2"/></svg>`;
}
export const SHIELD_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="28" fill="#9a7650" stroke="#24323a" stroke-width="3"/><circle cx="32" cy="32" r="21" fill="none" stroke="#6e5238" stroke-width="2"/><path d="M32 6v52M6 32h52" stroke="#7a5a3a" stroke-width="2"/><circle cx="32" cy="32" r="8" fill="#9aa4ac" stroke="#24323a" stroke-width="2.4"/></svg>`;
function inner(svg) { return svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, ''); }
// ícone de inventário: arma + escudo / duas espadas cruzadas
function weaponIcon(id) {
  const it = ITEMS[id], w = weaponSvg(id);
  if (it.wtype === 'sword_shield' || it.wtype === 'spear_shield') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><g transform="translate(14 0)"><svg viewBox="0 0 32 96" width="32" height="96">${inner(w)}</svg></g><g transform="translate(40 40)"><svg viewBox="0 0 64 64" width="52" height="52">${inner(SHIELD_SVG)}</svg></g></svg>`;
  if (it.wtype === 'dual') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><g transform="rotate(-30 48 48) translate(32 0)"><svg viewBox="0 0 32 96" width="32" height="96">${inner(w)}</svg></g><g transform="rotate(30 48 48) translate(32 0)"><svg viewBox="0 0 32 96" width="32" height="96">${inner(w)}</svg></g></svg>`;
  return w;
}
// ícone das armaduras: coletinho na cor do material
function armorIcon(c) { return s(`<path d="M14 8l6 -2q4 6 8 0l6 2l8 8l-5 7l-3 -2v22h-20v-22l-3 2l-5 -7z" fill="${c}" stroke="#24323a" stroke-width="1.8" stroke-linejoin="round"/><path d="M18 24h12M18 31h12" stroke="#24323a" stroke-width="1.2" opacity=".5"/>`); }

// ---- remédios: frasquinhos coloridos ----
const CURE_COLOR = { antidote: '#6ac04a', burnheal: '#7ac0a0', wakeup: '#8a5a34', antipara: '#e0a83a' };
for (const [id, c] of Object.entries(CURE_COLOR)) ITEMS[id].svg = s(`<path d="M19 8h10v7q9 5 9 15q0 11 -14 11q-14 0 -14 -11q0 -10 9 -15z" fill="${c}" stroke="#24323a" stroke-width="1.8" stroke-linejoin="round"/><rect x="17" y="4" width="14" height="5" rx="1.5" fill="#8a6a48" stroke="#24323a" stroke-width="1.6"/><path d="M16 28q8 -4 16 0" stroke="#fff" stroke-width="2" opacity=".6" fill="none"/>`);
// ---- troféus e equipamentos dos chefes (um de cada por missão) ----
export const ELEMENT_NAME = { poison: 'veneno', fire: 'fogo', sleep: 'sono', paralysis: 'paralisia' };
const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(v * f)))); return '#' + ((1 << 24) | (c[0] << 16) | (c[1] << 8) | c[2]).toString(16).slice(1); };
function partSvg(shape, c) {
  const K = '#24323a', O = `stroke="${K}" stroke-width="1.8" stroke-linejoin="round"`;
  if (shape === 'fang') return s(`<path d="M14 8q10 -4 20 0q-2 22 -10 34q-8 -12 -10 -34z" fill="#f2ede2" ${O}/><path d="M14 8q10 -4 20 0v6q-10 -3 -20 0z" fill="${c}" ${O}/>`);
  if (shape === 'scale') return s(`<path d="M24 6q16 6 16 20q0 14 -16 18q-16 -4 -16 -18q0 -14 16 -20z" fill="${c}" ${O}/><path d="M16 22q8 -6 16 0M18 31q6 -4 12 0" stroke="${shade(c, 0.7)}" stroke-width="2" fill="none"/>`);
  if (shape === 'feather') return s(`<path d="M10 40q4 -26 28 -32q-2 22 -28 32z" fill="${c}" ${O}/><path d="M10 40l24 -28" stroke="${shade(c, 0.6)}" stroke-width="1.8"/>`);
  if (shape === 'horn') return s(`<path d="M12 42q-2 -22 14 -34q10 -6 12 0q-14 8 -14 34z" fill="${c}" ${O}/><path d="M18 30l6 -2M20 22l6 -2" stroke="${shade(c, 0.6)}" stroke-width="1.6"/>`);
  if (shape === 'hat') return s(`<path d="M10 34q0 -22 14 -24q14 2 14 24z" fill="${c}" ${O}/><rect x="6" y="32" width="36" height="6" rx="3" fill="${shade(c, 0.75)}" ${O}/>`);
  return s(`<circle cx="24" cy="24" r="15" fill="${c}" ${O}/><circle cx="19" cy="19" r="4" fill="#fff" opacity=".55"/>`);
}
const WTYPE_OF = { sword_shield: 'sword_shield', dual_swords: 'dual', spear_shield: 'spear_shield', cleaver: 'cleaver', greatsword: 'greatsword' };
const MOTIONS_OF = { sword_shield: ['swing', 'swingBack'], dual: ['swing', 'swingBack'], spear_shield: ['thrust', 'thrust'], cleaver: ['swing', 'swingBack'], greatsword: ['swing', 'thrust'] };
export const BOSS_GEAR = [];
for (const m of MISSIONS) {
  const b = m.boss, tier = tierOf(m);
  if (!b?.part) continue;
  ITEMS['p_' + m.id] = { name: b.part.name, kind: 'part', rare: true, desc: `Troféu do chefe ${b.name} (${m.name}).`, svg: partSvg(b.part.shape, b.part.color) };
  const gid = 'g_' + m.id, gr = b.gear;
  if (gr?.weapon) {
    const wt = WTYPE_OF[gr.weapon] || 'sword_shield';
    ITEMS[gid] = { name: gr.name, kind: 'weapon', wtype: wt, gear: true, tier, element: gr.element || '', motions: MOTIONS_OF[wt], blade: gr.color, edge: shade(gr.color, 0.65), hilt: '#3a2a20',
      desc: `Feita com ${b.part.name}. Pasta ${m.folder}.` + (gr.element ? ` Golpes podem causar ${ELEMENT_NAME[gr.element]}.` : ''), svg: '' };
  } else if (gr?.armor) ITEMS[gid] = { name: gr.name, kind: 'armor', color: gr.armor, gear: true, tier, desc: `Feita com ${b.part.name}. Pasta ${m.folder}.`, svg: '' };
  if (ITEMS[gid]) BOSS_GEAR.push(gid);
}
for (const id of Object.keys(ITEMS)) {
  const it = ITEMS[id];
  if (it.kind === 'weapon') { it.svg = weaponSvg(id); it.icon = weaponIcon(id); if (it.wtype === 'sword_shield' || it.wtype === 'spear_shield' || it.wtype === 'dual') it.svg = it.icon; it.hand = weaponSvg(id); }
  if (it.kind === 'armor') it.svg = armorIcon(it.color);
}

// ---- tipos de armas: forma na mão e números (das configurações) ----
export const WEAPON_TYPES = {
  sword_shield: { name: 'Espada e escudo', offhand: 'shield', len: 1, wid: 1 },
  dual: { name: 'Espadas duplas', offhand: 'sword', len: 0.9, wid: 1 },
  spear_shield: { name: 'Lança e escudo', offhand: 'shield', len: 1.75, wid: 1 },
  cleaver: { name: 'Cutelo', twoHanded: true, len: 1.25, wid: 1.7 },
  greatsword: { name: 'Espadão', twoHanded: true, len: 1.5, wid: 1.15 },
};
// números do tipo: dano, alcance, abertura (graus), stamina, intervalo, bloqueio (%) e preço
export function weaponStats(id) {
  const t = ITEMS[id]?.wtype;
  if (!t) return null;
  const g = k => settings['w_' + t + '_' + k];
  const it = ITEMS[id], gm = it.gear ? settings.bossGearDmg / 100 * (1 + (it.tier - 1) * settings.bossGearTierDmg / 100) : 1;
  return { type: t, ...WEAPON_TYPES[t], element: it.element || '', gear: !!it.gear, damage: +(g('dmg') * gm).toFixed(2), range: g('range'), arc: g('arc'), stamina: g('stam'), cooldown: g('cd'), block: g('block') || 0, cost: it.gear ? settings.bossGearCost * it.tier : g('cost'), lunge: g('lunge'), knock: g('knock'), hit: g('hit') || 0,
    // a lâmina tem o tamanho do alcance: da mão (≈0,42 do corpo no golpe) até a ponta
    len: Math.max(0.5, (g('range') - 0.42) / 0.62) * (g('size') || 100) / 100 };
}
// que parte cada monstro solta (pelo sprite); chefes soltam a parte rara
export const PART_BY_SPRITE = { slime: 'claw', slime_blue: 'claw', bat: 'feather', octopus: 'tentacle', urchin: 'spine', kraken: 'tentacle', snake: 'spine', jaguar: 'claw', lizard: 'claw', scorpion: 'spine', caiman: 'claw', wolf: 'feather', anteater: 'claw' };
export const BOSS_PART = { slime_blue: 'crown', octopus: 'ink', kraken: 'eye', jaguar: 'eye', scorpion: 'crown', caiman: 'crown', anteater: 'eye' };
// receitas do ferreiro: partes necessárias (além das moedas)
export const RECIPES = {
  sword_shield: { claw: 2 },
  dual_swords: { claw: 3, feather: 2 },
  spear_shield: { spine: 3, tentacle: 2 },
  cleaver: { crown: 1, claw: 4 },
  greatsword: { ink: 1, spine: 3, claw: 2 },
  armor_leather: { tentacle: 3, feather: 2 },
  armor_iron: { eye: 1, claw: 4, spine: 2 },
};
// equipamentos dos chefes: o troféu do chefe + partes comuns (quantidades nas configurações)
for (const gid of BOSS_GEAR) {
  const pid = 'p_' + gid.slice(2);
  Object.defineProperty(RECIPES, gid, { enumerable: true, get: () => ({ [pid]: settings.bossGearParts, ...(settings.bossGearCommon > 0 ? { claw: settings.bossGearCommon } : {}) }) });
}
export const PART_IDS = ['claw', 'feather', 'tentacle', 'spine', 'crown', 'ink', 'eye', ...Object.keys(ITEMS).filter(id => id.startsWith('p_'))];
export const WEAPON_IDS = Object.keys(ITEMS).filter(id => ITEMS[id].wtype);
export const ARMOR_IDS = ['armor_leather', 'armor_iron', ...BOSS_GEAR.filter(id => ITEMS[id].kind === 'armor')];
export function armorStats(id) {
  if (id === 'armor_leather') return { def: settings.armorLeatherDef, cost: settings.armorLeatherCost };
  if (id === 'armor_iron') return { def: settings.armorIronDef, cost: settings.armorIronCost };
  const it = ITEMS[id];
  if (it?.gear && it.kind === 'armor') return { def: Math.min(90, settings.bossGearDef + (it.tier - 1) * settings.bossGearDefTier), cost: settings.bossGearCost * it.tier };
  return null;
}
