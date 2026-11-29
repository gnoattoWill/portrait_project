// Pop-ups de tutorial: aparecem uma vez, na primeira vez que algo novo acontece.
// Ficam guardados só neste aparelho (não vão para os padrões do jogo) e podem ser revistos no menu.
import { TUT_IMG } from './tutorial-imgs.js';

export const TUTORIALS = [
  { id: 'move', icon: '🕹️', title: 'Movimento', text: 'Encoste o dedo em qualquer lugar da tela e arraste: aparece um joystick e o personagem anda para esse lado. Solte para parar.' },
  { id: 'attack', icon: '⚔️', title: 'Ataque', text: 'Um toque rápido na tela ataca. Golpes seguidos fazem combos. Cada golpe gasta stamina (barra verde) e, com pouca stamina, a chance de acertar cai.' },
  { id: 'mobs', icon: '🦀', title: 'Monstros', text: 'Monstros mostram um "!" quando te veem. O aviso vermelho no chão mostra onde vão atacar: saia dali. Deslize para travar a mira e derrotá-los para ganhar moedas e partes do corpo.' },
  { id: 'weapons', icon: '🗡️', title: 'Armas', text: 'Cada tipo de arma tem alcance, abertura do golpe e gasto de stamina diferentes. Escudos podem bloquear golpes de frente. Troque de arma no Arsenal (menu ☰ ou na cabana).' },
  { id: 'armor', icon: '🛡️', title: 'Armaduras', text: 'Armaduras reduzem o dano que você recebe. O ferreiro faz armaduras com partes de monstros; vista e tire pelo Arsenal.' },
  { id: 'npcs', icon: '🧑', title: 'NPCs', text: 'Chegue perto de um NPC e use o gesto de interagir. NPCs de trabalho (vendedora, ferreiro e capitã) mostram as opções à direita: loja, forja, missões ou conversar.' },
];

const KEY = 'cw.tutorials';
function seen() { try { return new Set(JSON.parse(localStorage.getItem(KEY) || '[]')); } catch { return new Set(); } }
function markSeen(id) { try { const s = seen(); s.add(id); localStorage.setItem(KEY, JSON.stringify([...s])); } catch {} }
export function resetTutorials() { try { localStorage.removeItem(KEY); } catch {} }

export class Tutorials {
  constructor(ui) { this.ui = ui; this.queue = []; this.open = false; }
  // mostra uma vez (se ainda não visto e se os tutoriais estiverem ligados)
  trigger(id, enabled = true) {
    if (!enabled || seen().has(id) || this.queue.includes(id)) return;
    this.queue.push(id);
    if (!this.open) setTimeout(() => this.next(), 300);
  }
  next() {
    const id = this.queue.shift();
    if (!id) return;
    markSeen(id);
    this.show(id, () => this.next());
  }
  // desenha o pop-up (também usado para rever pelo menu)
  show(id, done) {
    const t = TUTORIALS.find(x => x.id === id); if (!t) return done?.();
    this.open = true;
    const g = this.ui.game, wasEnabled = g.input.enabled;
    g.input.enabled = false;
    const el = document.createElement('div');
    el.className = 'tutpop';
    const more = this.queue.length;
    el.innerHTML = `<div class="tcard"><div class="timg">${TUT_IMG[id] ? `<img src="${TUT_IMG[id]}" alt="">` : `<span>${t.icon}</span>`}</div>
      <h3>${t.icon} ${t.title}</h3><p>${t.text}</p><button class="btn primary">${more ? 'Próximo' : 'Entendi'}</button></div>`;
    el.querySelector('button').onclick = () => { el.remove(); this.open = false; g.input.enabled = wasEnabled || !document.querySelector('#modal:not(.hidden)'); done?.(); };
    document.body.append(el);
  }
}
