// HUD desenhada no canvas (nada de DOM durante o jogo): vida, stamina, moedas, objetivo da missão,
// barra do chefe, botões (pausa, poção, falar) e o joystick. hit(x, y) diz qual botão foi tocado.
import { CFG } from '../data/config.js';
import { JOY_RADIUS } from '../input/input.js';

export class Hud {
  constructor(renderer, atlas) { this.r = renderer; this.atlas = atlas; this.btn = {}; this.layoutKey = ''; }

  layout() {
    const c = this.r.canvas, d = this.r.dpr, key = c.width + 'x' + c.height;
    if (key === this.layoutKey) return;
    this.layoutKey = key;
    const s = d, W = c.width, H = c.height, pad = 14 * s, safeT = 10 * s, safeB = 22 * s;
    const big = 64 * s, mid = 46 * s;
    this.s = s; this.pad = pad; this.top = safeT;
    this.btn = {
      pause: { x: W - pad - mid, y: safeT, w: mid, h: mid },
      potion: { x: W - pad - big, y: H - safeB - big, w: big, h: big },
      talk: { x: W - pad - big, y: H - safeB - big * 2 - 12 * s, w: big, h: big },
      attack: { x: W - pad * 2 - big * 2, y: H - safeB - big, w: big, h: big },
    };
  }
  // qual botão está em (x, y) em px CSS? (só os visíveis)
  hit(cssX, cssY, show) {
    const x = cssX * this.r.dpr, y = cssY * this.r.dpr;
    for (const k in this.btn) { if (!show[k]) continue; const b = this.btn[k]; if (x >= b.x - 6 && y >= b.y - 6 && x <= b.x + b.w + 6 && y <= b.y + b.h + 6) return k; }
    return null;
  }

  draw(g, show) {
    this.layout();
    const ctx = this.r.ctx, s = this.s, pad = this.pad, p = g.player;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // vida e stamina
    const bw = Math.min(this.r.canvas.width * 0.5, 210 * s), bh = 14 * s, y0 = this.top + 4 * s;
    this.bar(pad, y0, bw, bh, p.hp / p.maxHp, '#d8453a', `${Math.ceil(p.hp)}/${p.maxHp}`);
    this.bar(pad, y0 + bh + 6 * s, bw * 0.8, bh * 0.75, p.stamina / CFG.player.stamina, '#5e8f4c', '');
    // moedas
    const cy = y0 + bh * 2 + 18 * s;
    this.atlas.drawRect(ctx, 'i_coin', pad, cy - 2 * s, 22 * s, 22 * s);
    this.text(String(g.coins), pad + 28 * s, cy + 15 * s, 16, '#24323a', 'left', true);
    // objetivo da missão e barra do chefe
    if (g.goalText && !g.bossBar) this.text(g.goalText, this.r.canvas.width / 2, cy + 15 * s, 15, '#24323a', 'center', true);
    if (g.bossBar) {
      const w = this.r.canvas.width * 0.7, x = (this.r.canvas.width - w) / 2, y = cy + 30 * s;
      this.bar(x, y, w, 12 * s, g.bossBar.hp / g.bossBar.max, '#a8442e', '');
      this.text(g.bossBar.name, this.r.canvas.width / 2, y - 4 * s, 14, '#24323a', 'center', true);
    }
    // botões
    if (show.pause) this.button(this.btn.pause, null, '❚❚');
    if (show.potion) this.button(this.btn.potion, 'i_potion', String(g.inventory.count('potion')));
    if (show.talk) this.button(this.btn.talk, null, 'Falar', true);
    if (show.attack) this.button(this.btn.attack, 'w_sword', '');
    // joystick
    const j = g.input.joy;
    if (j.active) {
      const d = this.r.dpr, bx = j.bx * d, by = j.by * d;
      ctx.globalAlpha = 0.25; ctx.fillStyle = '#24323a';
      ctx.beginPath(); ctx.arc(bx, by, JOY_RADIUS * d, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.6; ctx.fillStyle = '#faf7f0';
      ctx.beginPath(); ctx.arc(bx + j.kx * d, by + j.ky * d, 22 * d, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  bar(x, y, w, h, f, color, label) {
    const ctx = this.r.ctx;
    ctx.fillStyle = 'rgba(36,50,58,.55)'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color; ctx.fillRect(x + 2, y + 2, Math.max(0, (w - 4) * Math.min(1, f)), h - 4);
    if (label) this.text(label, x + w / 2, y + h - 3 * this.s, 11, '#fff', 'center', false);
  }
  button(b, icon, label, wide) {
    const ctx = this.r.ctx, s = this.s;
    ctx.fillStyle = 'rgba(250,247,240,.85)'; ctx.strokeStyle = '#24323a'; ctx.lineWidth = 2 * s;
    ctx.beginPath(); ctx.arc(b.x + b.w / 2, b.y + b.h / 2, b.w / 2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (icon) this.atlas.drawRect(ctx, icon, b.x + b.w * 0.2, b.y + b.h * 0.12, b.w * 0.6, b.h * 0.6 * (icon === 'w_sword' ? 1.3 : 1));
    if (label) this.text(label, b.x + b.w / 2, icon ? b.y + b.h - 6 * s : b.y + b.h / 2 + 6 * s, wide ? 14 : icon ? 13 : 16, '#24323a', 'center', false);
  }
  text(t, x, y, size, color, align, outline) {
    const ctx = this.r.ctx;
    ctx.font = `700 ${Math.round(size * this.s)}px system-ui, sans-serif`; ctx.textAlign = align;
    if (outline) { ctx.lineWidth = 3 * this.s; ctx.strokeStyle = 'rgba(250,247,240,.9)'; ctx.strokeText(t, x, y); }
    ctx.fillStyle = color; ctx.fillText(t, x, y);
  }
}
