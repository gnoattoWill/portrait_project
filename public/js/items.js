// Itens do inventário. kind: 'food' (cura), 'weapon' (equipável), 'material', 'hat' (muda chapéu).
const s = (body, vb = '0 0 48 48') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}">${body}</svg>`;

export const ITEMS = {
  fruit: { name: 'Maçã', kind: 'food', heal: 2, desc: 'Fruta fresca. Recupera 2 de vida.',
    svg: s('<circle cx="24" cy="28" r="15" fill="#e8384a"/><circle cx="18" cy="23" r="4" fill="#ff8a8a"/><path d="M24 14q2 -8 8 -9" stroke="#6a3a1a" stroke-width="3" fill="none"/><path d="M26 12q8 -6 12 0q-6 4 -12 0z" fill="#4aac48"/>') },
  potion: { name: 'Poção', kind: 'food', heal: 6, desc: 'Recupera 6 de vida.',
    svg: s('<rect x="19" y="4" width="10" height="8" rx="2" fill="#c89a5a"/><path d="M18 12h12v6l8 10q4 14 -14 16q-18 -2 -14 -16l8 -10z" fill="#e84ab0"/><path d="M14 30h20" stroke="#fff" stroke-width="2" opacity=".6"/><circle cx="20" cy="34" r="3" fill="#fff" opacity=".5"/>') },
  shell: { name: 'Concha', kind: 'material', desc: 'Uma concha bonita da praia.',
    svg: s('<path d="M24 42q-18 -2 -18 -18q8 -16 18 -18q10 2 18 18q0 16 -18 18z" fill="#ffc8a8"/><path d="M24 40v-30M15 37l7 -26M33 37l-7 -26M9 30l13 -20M39 30l-13 -20" stroke="#e89a7a" stroke-width="1.6"/>') },
  wood: { name: 'Madeira', kind: 'material', desc: 'Tora de madeira tirada de uma árvore.',
    svg: s('<rect x="6" y="16" width="36" height="16" rx="8" fill="#a86c38"/><ellipse cx="38" cy="24" rx="5" ry="8" fill="#e8c088"/><ellipse cx="38" cy="24" rx="2" ry="4" fill="#c89a5a"/>') },
  stone: { name: 'Pedra', kind: 'material', desc: 'Pedrinha. Útil para construir.',
    svg: s('<path d="M8 36q-4 -16 10 -24q12 -6 22 4q8 10 0 20z" fill="#9a9aa6"/><path d="M16 20q6 -6 12 -4" stroke="#d0d0da" stroke-width="3" fill="none" stroke-linecap="round"/>') },
  goo: { name: 'Gosma', kind: 'material', desc: 'Restos de um slime. Pegajoso!',
    svg: s('<path d="M6 38q0 -20 18 -24q18 4 18 24z" fill="#6ad86a"/><circle cx="18" cy="26" r="3" fill="#fff" opacity=".7"/>') },
  feather: { name: 'Pena', kind: 'material', desc: 'Pena macia de morcego (?).',
    svg: s('<path d="M10 40q4 -30 30 -34q-2 26 -30 34z" fill="#8a7ad8"/><path d="M10 40l26 -30" stroke="#5a4aa8" stroke-width="2"/>') },
  sword_wood: { name: 'Espada de madeira', kind: 'weapon', damage: 1, acc: 0.05, blade: '#a87a5a', edge: '#6a4a3a', hilt: '#3a2430', desc: 'Dano +1. Melhor que nada.',
    svg: s('<path d="M34 6l8 0l0 8l-20 20l-8 -8z" fill="#c8924a"/><path d="M12 28l8 8M10 38l6 -6" stroke="#6a3a1a" stroke-width="5" stroke-linecap="round"/>') },
  sword_iron: { name: 'Espada de ferro', kind: 'weapon', damage: 3, acc: 0, blade: '#d8d0e8', edge: '#8a80a0', hilt: '#e85a9a', desc: 'Dano +3. Afiada e brilhante.',
    svg: s('<path d="M34 6l8 0l0 8l-20 20l-8 -8z" fill="#d8dce8" stroke="#8a90a0" stroke-width="1.5"/><path d="M12 28l8 8" stroke="#ffd23a" stroke-width="5" stroke-linecap="round"/><path d="M10 38l6 -6" stroke="#6a3a1a" stroke-width="5" stroke-linecap="round"/>') },
  net: { name: 'Rede', kind: 'weapon', damage: 0, acc: 0.2, net: true, desc: 'Não causa dano... mas é estilosa.',
    svg: s('<path d="M10 40l18 -18" stroke="#a86c38" stroke-width="4" stroke-linecap="round"/><circle cx="32" cy="16" r="11" fill="#fff" fill-opacity=".4" stroke="#888" stroke-width="2"/><path d="M24 12l16 8M26 22l12 -12M30 6l4 20" stroke="#aaa" stroke-width="1"/>') },
  straw_hat: { name: 'Chapéu de palha', kind: 'hat', hat: 'straw', desc: 'Equipe para usar o chapéu.',
    svg: s('<ellipse cx="24" cy="30" rx="22" ry="6" fill="#e8c870"/><path d="M12 30q0 -18 12 -18q12 0 12 18z" fill="#f0d488"/><path d="M12 27h24" stroke="#e84a4a" stroke-width="4"/>') },
  crown: { name: 'Coroa', kind: 'hat', hat: 'crown', desc: 'Para quem derrotou muitos slimes.',
    svg: s('<path d="M6 36l4 -24l9 10l5 -14l5 14l9 -10l4 24z" fill="#ffd23a" stroke="#c89a1a" stroke-width="2"/><circle cx="24" cy="28" r="3" fill="#e84a4a"/>') },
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
  if (it.net) return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 96"><path d="M16 96V34" stroke="#4e3242" stroke-width="5" stroke-linecap="round"/><circle cx="16" cy="18" r="14" fill="#efe6d8" fill-opacity=".35" stroke="#141018" stroke-width="3"/><path d="M6 10l20 16M4 20l22 -12M16 4v28" stroke="#cfc4b4" stroke-width="1.5"/></svg>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 96">
<path d="M16 2l9 12v50h-18v-50z" fill="${it.blade}" stroke="#141018" stroke-width="3" stroke-linejoin="miter"/>
<path d="M16 6v56" stroke="${it.edge}" stroke-width="2.5"/>
<path d="M2 64h28l-3 7h-22z" fill="${it.hilt}" stroke="#141018" stroke-width="3" stroke-linejoin="miter"/>
<rect x="12" y="71" width="8" height="17" fill="#2a1820" stroke="#141018" stroke-width="2.5"/>
<path d="M16 88l6 6h-12z" fill="${it.hilt}" stroke="#141018" stroke-width="2.5"/></svg>`;
}
