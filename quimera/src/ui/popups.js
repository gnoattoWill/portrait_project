// Janelas de tutorial (com ilustração) e mensagens simples. Enquanto estão abertas o jogo fica pausado.
import { h } from '../core/util.js';
import { tutorialsOf, TUTORIALS } from './tutorials.js';

export class Popups {
  constructor(root, getLook, audio) {
    this.root = root; this.getLook = getLook; this.audio = audio; this.open = false;
    this.onPause = () => {}; this.onResume = () => {};
  }
  // mostra uma sequência de tutoriais (grupo 'hub' ou 'missao', ou uma lista de ids)
  show(group, done, startAt = 0) {
    const list = Array.isArray(group) ? TUTORIALS.filter(t => group.includes(t.id)) : tutorialsOf(group);
    if (!list.length) { done && done(); return; }
    let i = startAt;
    this.open = true; this.onPause();
    const card = h('div.popup.card');
    const wrap = h('div.modal', card);
    const render = () => {
      const t = list[i], last = i === list.length - 1;
      card.innerHTML = '';
      card.append(
        h('div.ptitle', h('small', `Tutorial ${i + 1}/${list.length}`), h('b', t.title)),
        h('div.part', { html: t.art(this.getLook()) }),
        h('p', { html: t.text }),
        h('div.dots', list.map((_, k) => h('i' + (k === i ? '.on' : '')))),
        h('div.prow',
          i > 0 ? h('button.btn.ghost', { on: { click: e => { e.stopPropagation(); i--; this.audio.play('ui'); render(); } } }, '◀ Voltar') : h('span'),
          h('button.btn', { on: { click: e => { e.stopPropagation(); next(); } } }, last ? 'Entendi ✔' : 'Próximo ▶')),
      );
    };
    const next = () => {
      this.audio.play('ui');
      if (i < list.length - 1) { i++; render(); return; }
      wrap.classList.add('out'); setTimeout(() => wrap.remove(), 180);
      this.open = false; this.onResume(); done && done();
    };
    render();
    this.root.append(wrap);
  }
  message(title, text, done) {
    this.open = true; this.onPause();
    const wrap = h('div.modal', h('div.popup.card.small', h('div.ptitle', h('b', title)), h('p', text),
      h('div.prow', h('span'), h('button.btn', { on: { click: () => { this.audio.play('ui'); wrap.remove(); this.open = false; this.onResume(); done && done(); } } }, 'OK'))));
    this.root.append(wrap);
  }
}
