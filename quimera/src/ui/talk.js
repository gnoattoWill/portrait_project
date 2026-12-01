// Menu de conversa com o NPC: lista de opções à esquerda e o NPC à direita (a câmera dá zoom nele).
// Missões → pasta "Teste" → Teste 1/2/3, com ✓ nas concluídas e ✓ na pasta quando todas estão feitas.
import { h, esc } from '../core/util.js';
import { FOLDERS } from '../data/missions.js';
import { NPC_LINES } from '../entities/npc.js';

export class TalkMenu {
  constructor(root, audio) { this.root = root; this.audio = audio; this.el = null; }
  open(npc, save, cb) {
    this.close();
    this.npc = npc; this.save = save; this.cb = cb; this.line = 0;
    this.el = h('div.talk');
    this.root.append(this.el);
    this.main();
  }
  close() { if (this.el) { this.el.remove(); this.el = null; } }
  panel(title, items, back) {
    const el = this.el; el.innerHTML = '';
    el.append(h('div.tname', h('b', this.npc.name), h('small', title)));
    const list = h('div.tlist');
    for (const it of items) {
      list.append(h('button.titem' + (it.cls ? '.' + it.cls : ''), {
        on: { click: () => { this.audio.play('ui'); it.fn(); } },
      }, h('span.ti', it.icon), h('span.tt', it.label), it.check ? h('span.check', '✓') : null, it.sub ? h('small', it.sub) : null));
    }
    el.append(list);
    if (back) el.append(h('button.titem.back', { on: { click: () => { this.audio.play('ui'); back(); } } }, h('span.ti', '◀'), h('span.tt', 'Voltar')));
  }
  main() {
    this.panel('O que deseja?', [
      { icon: '📜', label: 'Missões', fn: () => this.folders() },
      { icon: '💬', label: 'Conversar', fn: () => this.chat() },
      { icon: '🚪', label: 'Sair', fn: () => { this.close(); this.cb.onClose(); } },
    ]);
  }
  folders() {
    this.panel('Missões', FOLDERS.map(f => ({
      icon: '📁', label: f.name, check: f.missions.every(m => this.save.done[m.id]),
      sub: `${f.missions.filter(m => this.save.done[m.id]).length}/${f.missions.length} concluídas`, fn: () => this.missions(f),
    })), () => this.main());
  }
  missions(f) {
    this.panel('Pasta ' + f.name, f.missions.map(m => ({
      icon: m.icon, label: m.name, sub: m.desc, check: !!this.save.done[m.id],
      fn: () => { this.close(); this.cb.onMission(m.id); },
    })), () => this.folders());
  }
  chat() {
    const line = NPC_LINES[this.line % NPC_LINES.length]; this.line++;
    this.cb.onSay(line);
    const el = this.el; el.innerHTML = '';
    el.append(h('div.tname', h('b', this.npc.name), h('small', 'Conversa')),
      h('div.speech', { html: esc(line) }),
      h('div.tlist',
        h('button.titem', { on: { click: () => { this.audio.play('ui'); this.chat(); } } }, h('span.ti', '💬'), h('span.tt', this.line < NPC_LINES.length ? 'Continuar' : 'Repetir')),
        h('button.titem.back', { on: { click: () => { this.audio.play('ui'); this.main(); } } }, h('span.ti', '◀'), h('span.tt', 'Voltar'))));
  }
}
