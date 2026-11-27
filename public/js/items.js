// Itens do inventário. kind: 'food' (cura), 'weapon' (equipável), 'material', 'hat' (muda chapéu).
const s = (body, vb = '0 0 48 48') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}">${body}</svg>`;

export const ITEMS = {
  fruit: { name: 'Fruto-sangue', kind: 'food', heal: 2, desc: 'Doce e metálico. Recupera 2 de vida.',
    svg: s('<circle cx="24" cy="28" r="15" fill="#8a0a1a" stroke="#0e0b10" stroke-width="2.4" stroke-linejoin="miter"/><path d="M16 24l4 -4" stroke="#ff5a6a" stroke-width="3"/><path d="M24 13l4 -9" stroke="#0e0b10" stroke-width="3"/><path d="M22 43v4" stroke="#8a0a1a" stroke-width="3"/>') },
  potion: { name: 'Poção verde', kind: 'food', heal: 6, desc: 'Recupera 6 de vida.',
    svg: s('<path d="M19 4h10v8l10 16q4 16 -15 16q-19 0 -15 -16l10 -16z" fill="#3a6a1a" stroke="#0e0b10" stroke-width="2.4" stroke-linejoin="miter"/><path d="M12 30h24" stroke="#8aff6a" stroke-width="2"/><circle cx="20" cy="34" r="2.5" fill="#8aff6a"/><circle cx="28" cy="37" r="1.5" fill="#8aff6a"/>') },
  shell: { name: 'Dente de fera', kind: 'material', desc: 'Afiado. Alguém perdeu isso numa briga.',
    svg: s('<path d="M14 6l20 0l-6 38l-4 -4l-4 4z" fill="#d8d0c0" stroke="#0e0b10" stroke-width="2.4" stroke-linejoin="miter"/><path d="M18 12h12" stroke="#a89c88" stroke-width="2"/>') },
  wood: { name: 'Galho retorcido', kind: 'material', desc: 'Madeira morta de uma árvore retorcida.',
    svg: s('<path d="M6 40l18 -18l6 -14M24 22l14 -4" stroke="#0e0b10" stroke-width="7" fill="none"/><path d="M6 40l18 -18l6 -14M24 22l14 -4" stroke="#3a2a24" stroke-width="3.5" fill="none"/>') },
  stone: { name: 'Pedra de runa', kind: 'material', desc: 'Uma pedra com uma runa gravada. Pulsa de leve.',
    svg: s('<path d="M8 36l4 -22l16 -8l14 12l-4 20z" fill="#3a3640" stroke="#0e0b10" stroke-width="2.4" stroke-linejoin="miter"/><path d="M24 16v14M24 16l5 5M24 24l-5 4" stroke="#8aff6a" stroke-width="2"/>') },
  goo: { name: 'Lodo tóxico', kind: 'material', desc: 'Restos de um lodo. Brilha no escuro.',
    svg: s('<path d="M6 40l4 -16l14 -12l14 12l4 16z" fill="#3a6a1a" stroke="#0e0b10" stroke-width="2.4" stroke-linejoin="miter"/><circle cx="18" cy="28" r="3" fill="#8aff6a"/><circle cx="30" cy="32" r="2" fill="#8aff6a"/>') },
  feather: { name: 'Asa de morcego', kind: 'material', desc: 'Membrana de asa de morcego de fenda.',
    svg: s('<path d="M4 30l10 -14l8 4l8 -8l8 6l6 -4l-2 18l-8 -4l-6 6l-6 -6l-8 6z" fill="#141018" stroke="#0e0b10" stroke-width="2.4" stroke-linejoin="miter"/>') },
  sword_wood: { name: 'Lâmina de osso', kind: 'weapon', damage: 1, acc: 0.05, blade: '#c8bca8', edge: '#8a7e6a', hilt: '#3a2430', desc: 'Dano +1. Melhor que nada.',
    svg: s('<path d="M34 6l8 0l0 8l-20 20l-8 -8z" fill="#c8924a"/><path d="M12 28l8 8M10 38l6 -6" stroke="#6a3a1a" stroke-width="5" stroke-linecap="round"/>') },
  sword_iron: { name: 'Lâmina rúnica', kind: 'weapon', damage: 3, acc: 0, blade: '#3a3640', edge: '#8aff6a', hilt: '#c0102a', desc: 'Dano +3. Afiada e brilhante.',
    svg: s('<path d="M34 6l8 0l0 8l-20 20l-8 -8z" fill="#d8dce8" stroke="#8a90a0" stroke-width="1.5"/><path d="M12 28l8 8" stroke="#ffd23a" stroke-width="5" stroke-linecap="round"/><path d="M10 38l6 -6" stroke="#6a3a1a" stroke-width="5" stroke-linecap="round"/>') },
  net: { name: 'Corrente', kind: 'weapon', damage: 0, acc: 0.2, net: true, desc: 'Não causa dano... mas é estilosa.',
    svg: s('<path d="M10 40l18 -18" stroke="#a86c38" stroke-width="4" stroke-linecap="round"/><circle cx="32" cy="16" r="11" fill="#fff" fill-opacity=".4" stroke="#888" stroke-width="2"/><path d="M24 12l16 8M26 22l12 -12M30 6l4 20" stroke="#aaa" stroke-width="1"/>') },
  straw_hat: { name: 'Cartola rasgada', kind: 'hat', hat: 'tophat', desc: 'Equipe para usar a cartola.',
    svg: s('<path d="M4 34h40l-4 6h-32z" fill="#141018" stroke="#0e0b10" stroke-width="2.4" stroke-linejoin="miter"/><path d="M12 34v-24h24v24z" fill="#141018" stroke="#0e0b10" stroke-width="2.4" stroke-linejoin="miter"/><path d="M12 28h24" stroke="#c0102a" stroke-width="3"/><path d="M28 10l4 6" stroke="#6a6470" stroke-width="2"/>') },
  crown: { name: 'Coroa de espinhos', kind: 'hat', hat: 'spikecrown', desc: 'Arrancada do Lodo Ancestral.',
    svg: s('<path d="M4 38l4 -26l8 12l8 -18l8 18l8 -12l4 26z" fill="#3a3440" stroke="#0e0b10" stroke-width="2.4" stroke-linejoin="miter"/><circle cx="24" cy="30" r="4" fill="#8aff6a"/>') },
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
  if (it.net) return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 96"><path d="M16 96V60" stroke="#0e0b10" stroke-width="6"/><path d="M16 96V60" stroke="#3a2a24" stroke-width="3"/>${Array.from({ length: 7 }, (_, i) => `<ellipse cx="16" cy="${54 - i * 8}" rx="${i % 2 ? 3 : 5}" ry="5" fill="none" stroke="#0e0b10" stroke-width="4"/><ellipse cx="16" cy="${54 - i * 8}" rx="${i % 2 ? 3 : 5}" ry="5" fill="none" stroke="#8a8490" stroke-width="2"/>`).join('')}</svg>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 96">
<path d="M16 1l8 12l-3 6l4 8l-4 8l4 8l-4 8l3 9h-16l3 -9l-4 -8l4 -8l-4 -8l4 -8l-3 -6z" fill="${it.blade}" stroke="#0e0b10" stroke-width="2.6" stroke-linejoin="miter"/>
<path d="M16 6v54" stroke="${it.edge}" stroke-width="2.4"/>
<path d="M1 62l6 -4h18l6 4l-4 6h-22z" fill="${it.hilt}" stroke="#0e0b10" stroke-width="2.6" stroke-linejoin="miter"/>
<rect x="12" y="68" width="8" height="18" fill="#141018" stroke="#0e0b10" stroke-width="2"/><path d="M12 72h8M12 77h8M12 82h8" stroke="#3a3440" stroke-width="1.4"/>
<path d="M16 86l6 6l-6 4l-6 -4z" fill="${it.hilt}" stroke="#0e0b10" stroke-width="2.4"/></svg>`;
}

// ícones das armas = o próprio sprite da arma
for (const id of ['sword_wood', 'sword_iron', 'net']) ITEMS[id].svg = weaponSvg(id);
