// Pool de objetos: reaproveita instâncias (nada de `new` durante o jogo depois de aquecido).
// Itere com `for (const o of pool.items) if (o.alive) ...` e devolva com `o.alive = false`.
export class Pool {
  constructor(make, size = 16) {
    this.make = make;
    this.items = [];
    for (let i = 0; i < size; i++) { const o = make(); o.alive = false; this.items.push(o); }
  }
  spawn() {
    const items = this.items;
    for (let i = 0; i < items.length; i++) if (!items[i].alive) { items[i].alive = true; return items[i]; }
    const o = this.make(); o.alive = true; items.push(o); return o;
  }
  clear() { for (const o of this.items) o.alive = false; }
  count() { let n = 0; for (const o of this.items) if (o.alive) n++; return n; }
}
