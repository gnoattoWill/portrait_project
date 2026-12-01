// HUD em DOM (só é atualizado quando algo muda): barra de dicas de gesto no topo, corações,
// objetivo da missão, vida do chefe, faixa de "missão cumprida" e a transição de tela (fade).
import { CFG } from '../core/config.js';
import { h, esc } from '../core/util.js';

export class Hud {
  constructor(root) {
    this.root = root;
    this.el = h('div.hud.hidden',
      h('div.hudtop',
        this.hint = h('div.hintbar'),
        h('div.hudrow', this.hearts = h('div.hearts'), this.mission = h('div.mission.hidden')),
        this.boss = h('div.bossbar.hidden', h('span', 'Javali-Rocha'), h('div.track', this.bossFill = h('i')))),
      this.bannerEl = h('div.banner.hidden'),
    );
    this.pauseBtn = h('button.pausebtn', { 'aria-label': 'Pausar' }, '⏸');
    this.el.append(this.pauseBtn);
    this.fadeEl = h('div.fade');
    root.append(this.el, this.fadeEl);
    this.lastHearts = ''; this.lastBoss = -1;
  }
  show(v) { this.el.classList.toggle('hidden', !v); this.applyScale(); }
  applyScale() { this.el.style.setProperty('--hud', CFG.ui.hudScale); this.el.style.setProperty('--font', CFG.ui.fontScale); this.hint.classList.toggle('hidden', !CFG.ui.hintBar); }
  setHints(list) {
    this.hint.innerHTML = list.map(([i, t, hi]) => `<span class="chip${hi ? ' hi' : ''}"><b>${i}</b>${esc(t)}</span>`).join('');
  }
  setHearts(hp, max) {
    const key = hp + '/' + max; if (key === this.lastHearts) return; this.lastHearts = key;
    let s = '';
    for (let i = 0; i < max; i += 2) s += `<i class="heart ${hp >= i + 2 ? 'full' : hp === i + 1 ? 'half' : 'empty'}"></i>`;
    this.hearts.innerHTML = s;
  }
  setMission(text, done) {
    this.mission.classList.toggle('hidden', !text);
    if (text) { this.mission.textContent = text; this.mission.classList.toggle('done', !!done); }
    if (!text) this.bannerEl.classList.add('hidden');
  }
  setBoss(frac, vuln) {
    const v = frac == null ? -1 : Math.round(frac * 200) + (vuln ? 1000 : 0);
    if (v === this.lastBoss) return; this.lastBoss = v;
    this.boss.classList.toggle('hidden', frac == null);
    if (frac != null) { this.bossFill.style.width = (frac * 100).toFixed(1) + '%'; this.boss.classList.toggle('vuln', !!vuln); }
  }
  banner(title, sub) {
    this.bannerEl.innerHTML = `<b>${esc(title)}</b><small>${esc(sub || '')}</small>`;
    this.bannerEl.classList.remove('hidden');
    this.bannerEl.style.animation = 'none'; void this.bannerEl.offsetWidth; this.bannerEl.style.animation = '';
  }
  // escurece a tela, troca o que for preciso e clareia de novo
  fade(mid, text) {
    const f = this.fadeEl;
    f.textContent = text || '';
    f.classList.add('on');
    setTimeout(() => { try { mid(); } finally { setTimeout(() => f.classList.remove('on'), 120); } }, 380);
  }
}
