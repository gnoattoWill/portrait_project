// Criação de personagem: o sprite fica à esquerda (gire deslizando sobre ele) e à direita fica uma lista
// de pastas. Dentro das pastas ficam as listas (formato da cabeça, cabelo, olhos...), e dentro delas uma
// grade com os sprites para escolher, as cores e medidores de tamanho/posição no rosto.
import { h } from '../core/util.js';
import { OPTIONS, COLORS, ADJUST, defaultLook, randomLook, thumbSvg, fullCharSvg } from '../art/character.js';
import { swipeLR } from '../input/gestures.js';
import { meter } from './widgets.js';

const FOLDERS = [
  { id: 'cabeca', icon: '🙂', label: 'Cabeça', lists: [['head', 'Formato da cabeça', 'skin'], ['hair', 'Cabelo', 'hairColor'], ['brows', 'Sobrancelhas', 'hairColor'], ['eyes', 'Olhos', 'eyeColor'], ['mouth', 'Boca'], ['nose', 'Nariz', 'skin']] },
  { id: 'roupa', icon: '👕', label: 'Roupa', lists: [['shirt', 'Camisa', 'shirtColor'], ['pants', 'Calça', 'pantsColor'], ['shoes', 'Sapatos', 'shoesColor']] },
  { id: 'voz', icon: '🗣️', label: 'Voz', lists: [['voice', 'Voz']] },
];
const COLOR_LABEL = { skin: 'Cor da pele', hairColor: 'Cor do cabelo', eyeColor: 'Cor dos olhos', shirtColor: 'Cor', pantsColor: 'Cor', shoesColor: 'Cor' };

export class Creator {
  constructor(root, app) { this.root = root; this.app = app; }
  open() {
    this.look = defaultLook(); this.dir = 0; this.stack = [];
    this.el = h('div.creator',
      h('div.hintbar.static', h('span.chip', h('b', '⬅️➡️'), 'Deslize no boneco: girar'), h('span.chip', h('b', '👆'), 'Toque: escolher')),
      h('div.cbody',
        h('div.cleft', this.preview = h('div.cpreview'),
          h('div.crot', h('button.btn.ghost', { on: { click: () => this.rot(-1) } }, '⟲'), h('button.btn.ghost', { on: { click: () => this.rot(1) } }, '⟳'))),
        this.right = h('div.cright')),
      h('div.cfoot',
        h('button.btn.ghost', { on: { click: () => { this.close(); this.app.toTitle(); } } }, '✕ Cancelar'),
        h('button.btn', { on: { click: () => this.nameStep() } }, '✔ Pronto')));
    this.root.append(this.el);
    swipeLR(this.preview, () => this.rot(1), () => this.rot(-1));
    this.home();
    this.draw();
  }
  close() { if (this.el) this.el.remove(); this.el = null; }
  rot(d) { this.dir = (this.dir + d + 8) % 8; this.draw(); this.app.audio.play('tap'); }
  draw() { this.preview.innerHTML = fullCharSvg(this.look, this.dir, { gear: 'back', arms: true }); }
  header(title, back) {
    return h('div.chead', back ? h('button.back', { on: { click: () => { this.app.audio.play('ui'); back(); } } }, '◀') : null, h('b', title));
  }
  home() {
    this.right.innerHTML = '';
    this.right.append(this.header('Personalizar'));
    const list = h('div.flist');
    for (const f of FOLDERS) list.append(h('button.folder', { on: { click: () => { this.app.audio.play('ui'); f.lists.length === 1 ? this.grid(f, f.lists[0]) : this.folder(f); } } }, h('span.ti', '📁'), h('span.tt', f.icon + ' ' + f.label), h('span.arr', '›')));
    list.append(h('button.folder.rand', { on: { click: () => { this.look = randomLook(); this.draw(); this.app.audio.play('pickup'); } } }, h('span.ti', '🎲'), h('span.tt', 'Aleatório')));
    this.right.append(list);
  }
  folder(f) {
    this.right.innerHTML = '';
    this.right.append(this.header(f.label, () => this.home()));
    const list = h('div.flist');
    for (const l of f.lists) {
      const cur = OPTIONS[l[0]].find(o => o[0] === this.look[l[0]]);
      list.append(h('button.folder.sub', { on: { click: () => { this.app.audio.play('ui'); this.grid(f, l); } } }, h('span.tt', l[1]), h('small', cur ? cur[1] : ''), h('span.arr', '›')));
    }
    this.right.append(list);
  }
  grid(f, [cat, label, colorKey]) {
    this.right.innerHTML = '';
    this.right.append(this.header(label, () => (f.lists.length === 1 ? this.home() : this.folder(f))));
    const sc = h('div.cscroll');
    const grid = h('div.grid' + (cat === 'voice' ? '.voices' : ''));
    const fill = () => {
      grid.innerHTML = '';
      for (const [id, name] of OPTIONS[cat]) {
        const svg = thumbSvg(this.look, cat, id);
        grid.append(h('button.cell' + (this.look[cat] === id ? '.on' : ''), {
          on: { click: () => { this.look[cat] = id; this.draw(); fill(); if (cat === 'voice') this.sayHi(); else this.app.audio.play('tap'); } },
        }, svg ? h('div.thumb', { html: svg }) : h('div.thumb.icon', '🗣️'), h('small', name)));
      }
    };
    fill();
    sc.append(grid);
    if (colorKey) {
      sc.append(h('div.clabel', COLOR_LABEL[colorKey]));
      const sw = h('div.swatches');
      const paint = () => { sw.innerHTML = ''; for (const c of COLORS[colorKey]) sw.append(h('button.sw' + (this.look[colorKey] === c ? '.on' : ''), { style: { background: c }, on: { click: () => { this.look[colorKey] = c; this.draw(); fill(); paint(); } } })); };
      paint(); sc.append(sw);
    }
    if (ADJUST[cat]) {
      sc.append(h('div.clabel', cat === 'voice' ? 'Ajuste' : 'Tamanho e lugar no rosto'));
      for (const [key, lab, mn, mx] of ADJUST[cat]) {
        sc.append(meter({ label: lab, value: this.look[key], min: mn, max: mx, step: 0.05, segs: 14, onChange: v => { this.look[key] = v; this.draw(); if (cat !== 'voice') fill(); } }));
      }
      if (cat !== 'voice') sc.append(h('button.btn.ghost.small', { on: { click: () => { for (const [key] of ADJUST[cat]) this.look[key] = defaultLook()[key]; this.grid(f, [cat, label, colorKey]); this.draw(); } } }, '↺ Restaurar'));
    }
    if (cat === 'voice') sc.append(h('button.btn', { on: { click: () => this.sayHi() } }, '🔊 Ouvir voz'));
    this.right.append(sc);
  }
  sayHi() { this.app.audio.speak('Olá! Vamos nessa aventura?', this.look.voice, this.look.voicePitch); }
  nameStep() {
    this.app.audio.play('ui');
    const input = h('input.name', { maxlength: 14, placeholder: 'Nome do personagem', autocomplete: 'off' });
    const err = h('small.err');
    const go = () => {
      const n = input.value.trim();
      if (!n) { err.textContent = 'Escolha um nome.'; input.focus(); return; }
      wrap.remove(); this.close(); this.app.createSave(n, this.look);
    };
    input.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    const wrap = h('div.modal', h('div.popup.card.small',
      h('div.ptitle', h('b', 'Qual é o seu nome?')),
      h('div.namepv', { html: fullCharSvg(this.look, 0, { arms: true, gear: 'back' }) }),
      input, err,
      h('div.prow', h('button.btn.ghost', { on: { click: () => wrap.remove() } }, '◀ Voltar'), h('button.btn', { on: { click: go } }, 'Criar save ✔'))));
    this.root.append(wrap);
    setTimeout(() => input.focus(), 50);
  }
}
