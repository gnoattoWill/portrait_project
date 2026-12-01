// Mapa por células: chão (índice de tile), células sólidas e objetos do cenário.
// Coordenadas do mundo em tiles: a célula (i, j) ocupa [i, i+1) × [j, j+1). y cresce para baixo na tela.
export const TILES = ['grass', 'sand', 'path', 'water', 'deepwater', 'rock', 'marsh', 'wood', 'dryearth', 'jungle'];
export const T = Object.fromEntries(TILES.map((n, i) => [n, i]));
const BLOCK = new Uint8Array(TILES.length);
BLOCK[T.water] = 1; BLOCK[T.deepwater] = 1; BLOCK[T.rock] = 1;

// tamanho de desenho dos objetos (em tiles) e se bloqueiam a célula do pé
export const OBJ = {
  tree: { w: 2, h: 3.2, solid: true }, fruittree: { w: 2, h: 3.2, solid: true }, caranda: { w: 1.8, h: 3.4, solid: true },
  buriti: { w: 2, h: 3.6, solid: true }, mandacaru: { w: 1.3, h: 2.6, solid: true }, bush: { w: 1.1, h: 0.85, solid: true },
  rock: { w: 0.9, h: 0.65, solid: true }, fence: { w: 1, h: 0.8, solid: true }, sign: { w: 0.9, h: 1, solid: true },
  stall: { w: 1.8, h: 1.6, solid: true, cells: 2 }, counter: { w: 2, h: 1, solid: true, cells: 2 }, barrel: { w: 0.8, h: 1, solid: true },
  crate: { w: 0.85, h: 0.8, solid: true }, drybush: { w: 1.3, h: 1, solid: true }, fern: { w: 1.3, h: 0.95, solid: false },
  herbplant: { w: 0.7, h: 0.6, solid: false }, cupim: { w: 1, h: 1.3, solid: true }, lamp: { w: 1.8, h: 1.9, solid: true },
  aguape: { w: 1.1, h: 1.1, solid: false, flat: true }, vitoria: { w: 1.5, h: 1.5, solid: false, flat: true },
};

export class GameMap {
  constructor(w, h, name = '') {
    this.w = w; this.h = h; this.name = name;
    this.ground = new Uint8Array(w * h);
    this.solid = new Uint8Array(w * h);
    this.objects = [];        // { kind, x, y } — x, y = pé do objeto (centro embaixo)
    this.spawn = { x: w / 2, y: h / 2 };
    this.version = 0;         // muda quando o chão muda (refaz os pedaços pré-desenhados)
  }
  inside(i, j) { return i >= 0 && j >= 0 && i < this.w && j < this.h; }
  tile(i, j) { return this.inside(i, j) ? this.ground[j * this.w + i] : T.deepwater; }
  setTile(i, j, t) { if (!this.inside(i, j)) return; this.ground[j * this.w + i] = t; this.solid[j * this.w + i] = BLOCK[t] | (this.solid[j * this.w + i] & 2); this.version++; }
  fill(t) { this.ground.fill(t); this.solid.fill(BLOCK[t]); this.version++; }
  // bit 1 = chão que bloqueia, bit 2 = objeto que bloqueia
  isSolid(i, j) { return !this.inside(i, j) || this.solid[j * this.w + i] !== 0; }
  isFree(i, j) { return this.inside(i, j) && this.solid[j * this.w + i] === 0; }
  addObject(kind, x, y) {
    const d = OBJ[kind]; if (!d) throw new Error('objeto desconhecido: ' + kind);
    const o = { kind, x, y, w: d.w, h: d.h, flat: !!d.flat };
    this.objects.push(o);
    if (d.solid) { const j = Math.floor(y - 0.01), n = d.cells || 1; for (let k = 0; k < n; k++) { const i = Math.floor(x - (n - 1) / 2) + k; if (this.inside(i, j)) this.solid[j * this.w + i] |= 2; } }
    return o;
  }
}
