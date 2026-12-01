// Menu de entrada: em cima a dica de gestos, no meio o sprite do personagem do save, embaixo o cartão
// do save (nome e tempo jogado). Deslize ← → para trocar de save. Embaixo do cartão, a lista com
// Opções, Manual e Apagar.
import { CFG } from '../core/config.js';
import { h, esc, store } from '../core/util.js';
import { Saves, fmtTime, MAX_SAVES } from '../game/save.js';
import { swipeLR } from '../input/gestures.js';
import { fullCharSvg } from '../art/character.js';
import { TUTORIALS, GROUPS } from './tutorials.js';
import { meter, modal } from './widgets.js';

export class Title {
  constructor(root, app) {
    this.root = root; this.app = app; this.idx = 0; this.el = null; this.spin = 0; this.timer = 0;
  }
  show() {
    this.hide();
    const saves = Saves.list();
    this.idx = Math.min(this.idx, saves.length); // último índice = "novo jogo"
    this.el = h('div.title',
      h('div.hintbar.static', h('span.chip', h('b', '⬅️➡️'), 'Deslize: trocar de save'), h('span.chip.hi', h('b', '👆'), 'Toque no save: jogar')),
      h('h1.logo', CFG.versao.gameTitle),
      this.stage = h('div.stage'),
      this.cardWrap = h('div.cardwrap'),
      this.dots = h('div.dots'),
      h('div.menu',
        h('button.mbtn', { on: { click: () => this.options() } }, h('span', '⚙️'), 'Opções'),
        h('button.mbtn', { on: { click: () => this.manual() } }, h('span', '📖'), 'Manual'),
        this.delBtn = h('button.mbtn', { on: { click: () => this.del() } }, h('span', '🗑️'), 'Apagar')),
      h('small.ver', 'v' + this.app.version),
    );
    this.root.append(this.el);
    swipeLR(this.cardWrap, () => this.go(1), () => this.go(-1), () => this.pick());
    swipeLR(this.stage, () => this.go(1), () => this.go(-1), () => this.pick());
    this.render();
    clearInterval(this.timer);
    this.timer = setInterval(() => { this.spin = (this.spin + 1) % 8; this.renderSprite(); }, 900);
  }
  hide() { if (this.el) { this.el.remove(); this.el = null; } clearInterval(this.timer); }
  go(d) {
    const n = Saves.list().length + 1;
    const ni = Math.max(0, Math.min(n - 1, this.idx + d));
    if (ni === this.idx) { this.cardWrap.classList.add('bump'); setTimeout(() => this.cardWrap && this.cardWrap.classList.remove('bump'), 200); return; }
    this.app.audio.play('ui');
    this.idx = ni; this.spin = 0;
    this.render(d);
  }
  current() { return Saves.list()[this.idx] || null; }
  render(d = 0) {
    const saves = Saves.list(), s = this.current();
    const card = s
      ? h('div.savecard', h('div.sname', esc(s.name)), h('div.stime', '⏱ ' + fmtTime(s.playSec) + ' jogados'),
        h('div.sdone', `✓ ${['t1', 't2', 't3'].filter(k => s.done[k]).length}/3 missões`))
      : h('div.savecard.new', h('div.sname', '＋ Novo jogo'), h('div.stime', saves.length >= MAX_SAVES ? `Limite de ${MAX_SAVES} saves` : 'Crie seu personagem'));
    if (d) card.classList.add(d > 0 ? 'inR' : 'inL');
    this.cardWrap.innerHTML = ''; this.cardWrap.append(card);
    this.dots.innerHTML = '';
    for (let i = 0; i <= saves.length; i++) this.dots.append(h('i' + (i === this.idx ? '.on' : '') + (i === saves.length ? '.plus' : '')));
    this.delBtn.disabled = !s;
    this.renderSprite();
  }
  renderSprite() {
    if (!this.stage) return;
    const s = this.current();
    this.stage.innerHTML = s ? fullCharSvg(s.look, this.spin, { gear: 'back', arms: true, frame: 0 }) : '<div class="mystery">?</div>';
  }
  pick() {
    const s = this.current();
    this.app.audio.play('ui');
    if (s) this.app.play(s);
    else if (Saves.list().length < MAX_SAVES) this.app.newGame();
  }
  del() {
    const s = this.current(); if (!s) return;
    const m = modal(this.root, 'Apagar save?', h('div',
      h('p', `O save de “${s.name}” (${fmtTime(s.playSec)}) será apagado para sempre.`),
      h('div.prow', h('button.btn.ghost', { on: { click: () => m.close() } }, 'Cancelar'),
        h('button.btn.danger', { on: { click: () => { Saves.remove(s.id); m.close(); this.idx = Math.max(0, this.idx - 1); this.render(); } } }, 'Apagar'))));
  }
  options() {
    const o = this.app.options;
    const save = () => { store.set('quimera.options', o); this.app.applyOptions(); };
    const q = h('div.seg', ['baixa', 'media', 'alta'].map(k => h('button' + (o.quality === k ? '.on' : ''), {
      on: { click: e => { o.quality = k; [...q.children].forEach(b => b.classList.remove('on')); e.currentTarget.classList.add('on'); save(); } },
    }, { baixa: 'Baixa', media: 'Média', alta: 'Alta' }[k])));
    modal(this.root, 'Opções', h('div.opts',
      meter({ label: 'Música', value: o.music, min: 0, max: 1, step: 0.05, onChange: v => { o.music = v; save(); } }),
      meter({ label: 'Efeitos', value: o.sfx, min: 0, max: 1, step: 0.05, onChange: v => { o.sfx = v; save(); this.app.audio.play('tap'); } }),
      h('div.meter', h('div.mhead', h('span.mlabel', 'Qualidade gráfica')), q),
      h('small.mnote', 'Qualidade baixa deixa o jogo mais leve em celulares fracos.')));
  }
  manual() {
    const list = h('div.manual');
    for (const g in GROUPS) {
      list.append(h('h3', GROUPS[g]));
      for (const t of TUTORIALS.filter(x => x.group === g)) {
        list.append(h('button.titem', { on: { click: () => { m.close(); this.app.popups.show([t.id]); } } }, h('span.ti', '📄'), h('span.tt', t.title)));
      }
      list.append(h('button.titem.all', { on: { click: () => { m.close(); this.app.popups.show(g); } } }, h('span.ti', '▶'), h('span.tt', 'Ver todos em sequência')));
    }
    const m = modal(this.root, '📖 Manual', list);
  }
}
