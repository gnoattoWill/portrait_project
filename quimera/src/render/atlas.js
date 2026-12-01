// Atlas único (PNG + JSON), carregado uma vez antes do jogo. Nada de SVG/rasterização durante a partida.
export class Atlas {
  async load(base, onProgress) {
    const [img, meta] = await Promise.all([
      new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('atlas.png não carregou')); i.src = base + 'atlas.png'; }),
      fetch(base + 'atlas.json').then(r => r.json()),
    ]);
    onProgress?.(0.8);
    if (img.decode) { try { await img.decode(); } catch { /* já decodificada */ } }
    this.img = img; this.unit = meta.unit; this.frames = meta.frames;
    onProgress?.(1);
    return this;
  }
  has(name) { return !!this.frames[name]; }
  // desenha o quadro com o "pé" (centro de baixo) em (x, y), com largura e altura em px de tela
  draw(ctx, name, x, y, w, h, flip = false) {
    const f = this.frames[name];
    if (!f) return;
    if (flip) { ctx.setTransform(-1, 0, 0, 1, x, y); ctx.drawImage(this.img, f[0], f[1], f[2], f[3], -w / 2, -h, w, h); ctx.setTransform(1, 0, 0, 1, 0, 0); }
    else ctx.drawImage(this.img, f[0], f[1], f[2], f[3], x - w / 2, y - h, w, h);
  }
  // desenha encaixado num retângulo (ícones, tiles)
  drawRect(ctx, name, x, y, w, h) { const f = this.frames[name]; if (f) ctx.drawImage(this.img, f[0], f[1], f[2], f[3], x, y, w, h); }
}
