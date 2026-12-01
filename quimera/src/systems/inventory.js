// Inventário com espaços empilháveis (moedas ficam fora, num contador).
export class Inventory {
  constructor(size) { this.size = size; this.slots = []; }
  count(id) { const s = this.slots.find(s => s.id === id); return s ? s.n : 0; }
  add(id, n = 1) {
    const s = this.slots.find(s => s.id === id);
    if (s) { s.n += n; return true; }
    if (this.slots.length >= this.size) return false;
    this.slots.push({ id, n }); return true;
  }
  remove(id, n = 1) {
    const s = this.slots.find(s => s.id === id);
    if (!s || s.n < n) return false;
    s.n -= n; if (s.n <= 0) this.slots.splice(this.slots.indexOf(s), 1);
    return true;
  }
  toJSON() { return this.slots.map(s => ({ id: s.id, n: s.n })); }
  load(list) { this.slots = Array.isArray(list) ? list.filter(s => s && typeof s.id === 'string' && s.n > 0).slice(0, this.size).map(s => ({ id: s.id, n: s.n | 0 })) : []; }
}
