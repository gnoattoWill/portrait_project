// Itens do inventário. kind: 'food' (cura), 'weapon' (equipável), 'material', 'hat' (muda chapéu).
const s = (body, vb = '0 0 48 48') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}">${body}</svg>`;

export const ITEMS = {
  fruit: { name: 'Coco', kind: 'food', heal: 3, desc: 'Água de coco. Recupera 3 de vida.',
    svg: s('<circle cx="24" cy="26" r="16" fill="#7a5c3a" stroke="#24323a" stroke-width="1.8" stroke-linejoin="round"/><circle cx="19" cy="21" r="2" fill="#4e3a24"/><circle cx="27" cy="20" r="2" fill="#4e3a24"/><circle cx="23" cy="27" r="2" fill="#4e3a24"/>') },
  shell: { name: 'Concha', kind: 'material', desc: 'Uma concha da praia.',
    svg: s('<path d="M24 42q-18 -2 -18 -18q8 -16 18 -18q10 2 18 18q0 16 -18 18z" fill="#f0d8c4" stroke="#24323a" stroke-width="1.8" stroke-linejoin="round"/><path d="M24 40v-30M15 37l7 -26M33 37l-7 -26" stroke="#c4a08a" stroke-width="1.6"/>') },
  wood: { name: 'Madeira', kind: 'material', desc: 'Um pedaço de tronco de coqueiro.',
    svg: s('<rect x="6" y="16" width="36" height="16" rx="3" fill="#9a7650" stroke="#24323a" stroke-width="1.8" stroke-linejoin="round"/><path d="M14 16v16M24 16v16M34 16v16" stroke="#7a5a3a" stroke-width="1.4"/>') },
  sword_wood: { name: 'Facão', kind: 'weapon', motions: ['swing', 'swingBack', 'thrust'], damage: 1, acc: 0.05, blade: '#c8ccd0', edge: '#8a9098', hilt: '#6e5238', desc: 'Dano +1. Bom para abrir cocos.', svg: '' },
  sword_iron: { name: 'Arpão', kind: 'weapon', motions: ['thrust', 'thrust', 'spin'], damage: 3, acc: 0, blade: '#9aa4ac', edge: '#5e6a74', hilt: '#3f8fa0', desc: 'Dano +3. Ficou com o caranguejo-rei.', svg: '' },
  bow: { name: 'Arco', kind: 'weapon', ranged: true, damage: 2, acc: 0.05, desc: 'Atira flechas (precisa de flechas no inventário).', svg: '' },
  arrow: { name: 'Flecha', kind: 'ammo', desc: 'Munição para o arco.',
    svg: s('<path d="M8 40l30 -30" stroke="#8a6a48" stroke-width="3"/><path d="M38 10l-10 2l8 8z" fill="#9aa4ac" stroke="#24323a" stroke-width="1.8" stroke-linejoin="round"/><path d="M8 40l-2 -8M8 40l8 2M12 36l-3 -7M12 36l7 2" stroke="#d0614a" stroke-width="2.4"/>') },
  straw_hat: { name: 'Chapéu de palha', kind: 'hat', hat: 'straw', desc: 'Equipe para usar o chapéu.',
    svg: s('<ellipse cx="24" cy="30" rx="22" ry="6" fill="#d8c08a" stroke="#24323a" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 30q0 -18 12 -18q12 0 12 18z" fill="#e2cc98" stroke="#24323a" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 27h24" stroke="#8a6a48" stroke-width="3"/>') },
};

export function itemName(id) { return ITEMS[id]?.name || id; }

export class Inventory {
  constructor(data) {
    this.slots = []; // [{id, n}]
    this.weapon = null; this.hat = null;
    if (data) this.load(data);
  }
  load(d) {
    this.slots = Array.isArray(d.slots) ? d.slots.filter(s => ITEMS[s.id] && s.n > 0).map(s => ({ id: s.id, n: s.n | 0 })) : [];
    this.weapon = ITEMS[d.weapon] ? d.weapon : null;
    this.hat = ITEMS[d.hat] ? d.hat : null;
  }
  toJSON() { return { slots: this.slots, weapon: this.weapon, hat: this.hat }; }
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
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 96">
<path d="M12 62v-50q0 -8 6 -10q6 4 6 14v46z" fill="${it.blade}" stroke="#24323a" stroke-width="2" stroke-linejoin="round"/>
<path d="M18 8v52" stroke="${it.edge}" stroke-width="1.8"/>
<rect x="5" y="62" width="22" height="5" rx="1" fill="${it.hilt}" stroke="#24323a" stroke-width="2"/>
<rect x="12" y="67" width="8" height="24" rx="2" fill="${it.hilt}" stroke="#24323a" stroke-width="2"/></svg>`;
}

// ícones das armas = o próprio sprite da arma
for (const id of ['sword_wood', 'sword_iron', 'bow']) ITEMS[id].svg = weaponSvg(id);
