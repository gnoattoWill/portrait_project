// Grade espacial: acha vizinhos sem testar todos contra todos.
// As listas de cada célula são reaproveitadas (clear só zera o tamanho): sem alocação por quadro.
export class SpatialHash {
  constructor(w, h, cell = 2) {
    this.cell = cell; this.cw = Math.ceil(w / cell) + 1; this.ch = Math.ceil(h / cell) + 1;
    this.cells = Array.from({ length: this.cw * this.ch }, () => []);
  }
  clear() { for (const c of this.cells) c.length = 0; }
  key(x, y) {
    const i = Math.min(this.cw - 1, Math.max(0, Math.floor(x / this.cell))), j = Math.min(this.ch - 1, Math.max(0, Math.floor(y / this.cell)));
    return j * this.cw + i;
  }
  insert(e) { this.cells[this.key(e.x, e.y)].push(e); }
  // preenche `out` com as entidades das células que o círculo (x, y, r) toca
  query(x, y, r, out) {
    out.length = 0;
    const c = this.cell, i0 = Math.max(0, Math.floor((x - r) / c)), i1 = Math.min(this.cw - 1, Math.floor((x + r) / c));
    const j0 = Math.max(0, Math.floor((y - r) / c)), j1 = Math.min(this.ch - 1, Math.floor((y + r) / c));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const cell = this.cells[j * this.cw + i]; for (let k = 0; k < cell.length; k++) out.push(cell[k]); }
    return out;
  }
}
