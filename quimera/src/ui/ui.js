// Menus em DOM. Só aparecem com o jogo pausado (o laço não mexe no DOM).
// Cada tela tem um "voltar" (botão do Android / Esc) definido em this.onBack.
import { CFG, DEFAULT_OPTIONS } from '../data/config.js';
import { MISSIONS, isUnlocked } from '../data/missions.js';
import { makeSave, saveGame, loadGame, saveOptions } from '../save/save.js';

const LOOKS = ['p0', 'p1', 'p2', 'p3'];

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : String(k));
  return e;
}

export class UI {
  constructor(root) { this.root = root; this.onBack = null; }
  attach(game, atlas, options, version) { this.g = game; this.atlas = atlas; this.options = options; this.version = version; game.options = options; }

  show(node, { clear = false, onBack = null } = {}) {
    this.root.replaceChildren(node); this.root.classList.toggle('clear', clear); this.onBack = onBack;
  }
  hide() { this.root.replaceChildren(); this.onBack = null; }
  btn(label, onclick, cls = '') { return el('button', { class: 'btn ' + cls, onclick: () => { this.g.audio.play('ui'); onclick(); } }, label); }

  // botão voltar do Android / Esc
  back() {
    if (this.onBack) return this.onBack();
    if (this.g.mode === 'play') return this.pause();
    const app = window.Capacitor?.Plugins?.App;
    if (app?.exitApp) app.exitApp();
  }

  // ---------------- título ----------------
  async title() {
    const g = this.g;
    g.mode = 'title'; g.paused = false;
    const save = await loadGame();
    this.show(el('div', { class: 'panel' },
      el('h1', {}, 'Quimera'),
      el('p', { class: 'ver' }, this.version),
      save ? this.btn('Continuar', () => { g.loadSave(save); g.enterVillage(); this.hide(); g.play(); }, 'primary') : null,
      this.btn('Novo jogo', () => (save ? this.confirm('Começar de novo? O jogo salvo será substituído.', () => this.chooseLook()) : this.chooseLook()), save ? '' : 'primary'),
      this.btn('Opções', () => this.opts(() => this.title())),
    ), { onBack: null });
  }
  chooseLook() {
    const g = this.g;
    let pick = LOOKS[0];
    const grid = el('div', { class: 'looks' }, LOOKS.map(id => {
      const c = el('canvas', { width: 76, height: 114 });
      this.atlas.drawRect(c.getContext('2d'), `c_${id}_0_0`, 0, 0, 76, 114);
      const b = el('button', { class: id === pick ? 'on' : '', onclick: () => { pick = id; grid.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); } }, c);
      return b;
    }));
    this.show(el('div', { class: 'panel' },
      el('h2', {}, 'Escolha seu personagem'), grid,
      el('div', { class: 'row' }, this.btn('Voltar', () => this.title()),
        this.btn('Começar', () => { g.newGame(pick); g.enterVillage(); this.hide(); g.play(); this.save(); }, 'primary')),
    ), { onBack: () => this.title() });
  }

  // ---------------- pausa e opções ----------------
  pause() {
    const g = this.g;
    if (g.mode !== 'play' || g.player.dead) return;
    g.paused = true; this.save();
    const resume = () => { this.hide(); g.paused = false; g.renderedPaused = false; g.input.clearAll(); };
    this.show(el('div', { class: 'panel' },
      el('h2', {}, 'Pausa'),
      g.mission ? el('p', { class: 'muted' }, `Missão: ${g.mission.m.name}`) : null,
      this.btn('Continuar', resume, 'primary'),
      this.btn('Opções', () => this.opts(() => this.pause())),
      g.mission ? this.btn('Abandonar missão', () => this.confirm('Voltar para a vila? A missão será perdida (as moedas ficam).', () => { g.enterVillage(); resume(); this.save(); })) : null,
      this.btn('Salvar e sair para o título', () => { this.save(); g.enterVillage(); this.title(); }),
    ), { onBack: resume });
  }
  opts(onDone) {
    const o = this.options, g = this.g;
    const apply = () => { g.audio.setVolumes(o.sfx, o.music); g.renderer.setQuality(o.quality); g.renderedPaused = false; saveOptions(o); };
    const slider = (key, label) => el('label', { class: 'opt' }, label, el('input', { type: 'range', min: 0, max: 1, step: 0.05, value: o[key], oninput: e => { o[key] = +e.target.value; apply(); } }));
    const quality = el('select', { onchange: e => { o.quality = e.target.value; apply(); } },
      [['low', 'Baixa (mais rápido)'], ['medium', 'Média'], ['high', 'Alta']].map(([v, l]) => el('option', { value: v, selected: o.quality === v }, l)));
    this.show(el('div', { class: 'panel' },
      el('h2', {}, 'Opções'),
      slider('music', 'Música'), slider('sfx', 'Efeitos'),
      el('label', { class: 'opt' }, 'Gráficos', quality),
      el('label', { class: 'opt' }, 'Vibração', el('input', { type: 'checkbox', checked: o.vibrate, onchange: e => { o.vibrate = e.target.checked; apply(); } })),
      this.btn('Padrão', () => { Object.assign(o, DEFAULT_OPTIONS); apply(); this.opts(onDone); }),
      this.btn('Pronto', onDone, 'primary'),
    ), { onBack: onDone });
  }
  confirm(text, yes) {
    const prev = this.root.firstChild, prevBack = this.onBack;
    const no = () => { this.show(prev, { onBack: prevBack }); };
    this.show(el('div', { class: 'panel' }, el('p', {}, text), el('div', { class: 'row' }, this.btn('Não', no), this.btn('Sim', yes, 'primary'))), { onBack: no });
  }

  // ---------------- NPCs ----------------
  talk(npc) {
    const g = this.g;
    g.paused = true;
    const close = () => { this.hide(); g.paused = false; g.renderedPaused = false; g.input.clearAll(); };
    const lines = el('p', {}, npc.lines[Math.floor(Math.random() * npc.lines.length)]);
    const actions = [];
    if (npc.role === 'shop') actions.push(this.btn(`Comprar poção (🪙 ${CFG.potionPrice})`, () => this.buy(lines), 'primary'));
    if (npc.role === 'missions') actions.push(this.btn('Ver missões', () => this.board(npc, close), 'primary'));
    actions.push(this.btn('Tchau', close));
    this.show(el('div', { class: 'talk' }, el('div', { class: 'panel' }, el('h2', {}, npc.name), lines, el('div', { class: 'row' }, actions))), { clear: true, onBack: close });
  }
  buy(lines) {
    const g = this.g;
    if (g.coins < CFG.potionPrice) { lines.textContent = 'Você não tem moedas suficientes. Volte depois de uma missão!'; return; }
    if (!g.inventory.add('potion', 1)) { lines.textContent = 'Sua bolsa está cheia.'; return; }
    g.coins -= CFG.potionPrice; g.audio.play('coin');
    lines.textContent = `Aqui está! Você tem ${g.inventory.count('potion')} poções e ${g.coins} moedas.`;
    this.save();
  }
  board(npc, close) {
    const g = this.g;
    const rows = MISSIONS.map(m => {
      const open = isUnlocked(m, g.done), done = g.done[m.id] > 0;
      return el('button', { class: 'item' + (done ? ' done' : ''), disabled: !open, onclick: () => { if (!open) return; g.audio.play('ui'); this.hide(); g.startMission(m.id); g.paused = false; g.renderedPaused = false; g.input.clearAll(); } },
        el('span', {}, open ? (m.goal === 'boss' ? '👑' : '⚔️') : '🔒'),
        el('span', { class: 'grow' }, m.name, el('small', {}, open ? m.desc : 'Termine a missão anterior.')),
        el('small', {}, done ? '✓ ' : '', `🪙 ${m.reward}`));
    });
    this.show(el('div', { class: 'panel' }, el('h2', {}, 'Quadro de missões'), rows, this.btn('Voltar', () => this.talk(npc))), { onBack: () => this.talk(npc) });
  }

  // ---------------- fim de missão / morte ----------------
  missionDone(m) {
    const g = this.g;
    g.paused = true;
    g.coins += m.reward; g.done[m.id] = (g.done[m.id] || 0) + 1;
    this.save();
    const go = () => { g.enterVillage(); this.hide(); g.paused = false; g.renderedPaused = false; g.input.clearAll(); this.save(); };
    this.show(el('div', { class: 'panel' }, el('h2', {}, 'Missão concluída!'), el('p', {}, `${m.name} — recompensa: 🪙 ${m.reward}`), this.btn('Voltar para a vila', go, 'primary')), { onBack: go });
  }
  death() {
    const g = this.g;
    g.paused = true;
    const go = () => { g.deathShown = false; g.enterVillage(); this.hide(); g.paused = false; g.renderedPaused = false; g.input.clearAll(); this.save(); };
    this.show(el('div', { class: 'panel' }, el('h2', {}, 'Você desmaiou'), el('p', {}, 'A Capitã Iara trouxe você de volta para a vila.'), this.btn('Continuar', go, 'primary')), { onBack: go });
  }

  // salva o progresso (nunca dentro do laço do jogo)
  save() { const g = this.g; if (g.mode !== 'play' && !g.look) return; saveGame(makeSave({ look: g.look, coins: g.coins, inventory: g.inventory, done: g.done })); }
}
