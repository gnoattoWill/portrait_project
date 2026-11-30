// Cena do pássaro grande: busca o personagem, voa sobre as nuvens e o deixa no destino.
// Tudo em DOM/SVG por cima do jogo. A cena não pode ser pulada tocando na tela.
import { settings } from './settings.js';

const BIRD_SVG = `<svg viewBox="0 0 220 150" xmlns="http://www.w3.org/2000/svg">
<g class="wing back"><path d="M110 62q-60 -58 -106 -40q34 10 46 34q-24 -4 -36 10q30 0 52 14z" fill="#6e4a30" stroke="#24323a" stroke-width="3" stroke-linejoin="round"/></g>
<path d="M60 74q30 -26 78 -16q30 6 42 18q-14 26 -60 28q-44 0 -60 -30z" fill="#8a5a3c" stroke="#24323a" stroke-width="3" stroke-linejoin="round"/>
<path d="M66 80q34 16 96 0q-20 18 -54 18q-28 0 -42 -18z" fill="#f2ede2"/>
<path d="M178 70q22 -8 34 4q-12 2 -14 10q-10 4 -20 -4z" fill="#f2ede2" stroke="#24323a" stroke-width="3" stroke-linejoin="round"/>
<path d="M208 74l10 4l-10 4z" fill="#e0a83a" stroke="#24323a" stroke-width="2.4" stroke-linejoin="round"/>
<circle cx="196" cy="72" r="3" fill="#24323a"/>
<path d="M60 80l-34 6l10 -10l-14 -4z" fill="#6e4a30" stroke="#24323a" stroke-width="3" stroke-linejoin="round"/>
<path d="M104 102l-4 18M124 102l2 18" stroke="#e0a83a" stroke-width="5" stroke-linecap="round"/>
<g class="wing front"><path d="M118 64q50 -62 98 -46q-34 12 -44 36q24 -2 34 12q-30 0 -54 16z" fill="#8a5a3c" stroke="#24323a" stroke-width="3" stroke-linejoin="round"/></g>
</svg>`;

export class BirdScene {
  constructor(game) {
    this.g = game;
    this.k = 100 / Math.max(10, settings.birdSpeed || 100); // multiplicador de duração
    this.kg = 100 / Math.max(10, settings.birdGrabSpeed || 100); // pegar e deixar o personagem
    this.anims = new Set(); this.fast = false;
    const el = this.el = document.createElement('div');
    el.id = 'cutscene';
    el.innerHTML = `<div class="sky"><div class="clouds a"></div><div class="clouds b"></div></div>
      <div class="bird"><div class="carry"><img alt=""></div>${BIRD_SVG}</div>
      <div class="caption"></div><div class="card"></div>`;
    this.sky = el.querySelector('.sky'); this.bird = el.querySelector('.bird');
    this.carry = el.querySelector('.carry'); this.caption = el.querySelector('.caption'); this.card = el.querySelector('.card');
    // toques na cena não fazem nada (só o botão do cartão); também não chegam ao jogo
    el.addEventListener('pointerdown', e => { if (!e.target.closest('.card')) e.stopPropagation(); });
    document.body.append(el);
    game.prepareCutscene();
  }
  // tamanho do pássaro e do personagem carregado iguais ao sprite do personagem na tela,
  // e o pássaro posicionado para o desenho carregado cair exatamente sobre o sprite
  layout() {
    const g = this.g, p = g.player;
    const feet = g.screenOf(p.x, 0, p.z), head = g.screenOf(p.x, p.h, p.z);
    const ph = Math.max(30, Math.abs(feet.y - head.y));
    const bw = Math.max(120, Math.min(innerWidth * 0.8, ph * 2.6));
    this.bird.style.width = bw + 'px';
    const cw = ph * (64 / 96);
    Object.assign(this.carry.style, { width: cw + 'px', left: (bw * 0.52 - cw / 2) + 'px', top: (bw * 0.5) + 'px' });
    return { x: feet.x - bw * 0.52, y: head.y - bw * 0.5, bw };
  }
  // anima um elemento (uma etapa da cena)
  run(node, frames, ms, easing = 'ease-in-out', grab = false) {
    const a = node.animate(frames, { duration: this.fast ? 1 : ms * (grab ? this.kg : 1) * this.k, easing, fill: 'forwards' });
    this.anims.add(a);
    return a.finished.then(() => this.anims.delete(a), () => this.anims.delete(a));
  }
  playerScreen() { const p = this.g.player; return this.g.screenOf(p.x, 0.75, p.z); }
  setPlayerImg(src) { this.carry.querySelector('img').src = src; }
  // 1) desce até o personagem, agarra e sobe
  async pickup() {
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); // câmera já no lugar
    const t = this.layout(), bw = t.bw;
    this.carry.style.opacity = '0';
    await this.run(this.bird, [{ transform: `translate(${-bw - 40}px, ${t.y - 260}px)` }, { transform: `translate(${t.x}px, ${t.y}px)` }], 950, 'ease-out', true);
    this.g.carried = true; this.carry.style.opacity = '1';
    await this.run(this.bird, [{ transform: `translate(${t.x}px, ${t.y}px)` }, { transform: `translate(${t.x}px, ${t.y - 18}px)` }], 160, 'ease-out', true); // tranco ao agarrar
    await this.run(this.bird, [{ transform: `translate(${t.x}px, ${t.y - 18}px)` }, { transform: `translate(${innerWidth + 60}px, ${-bw}px)` }], 850, 'ease-in', true);
  }
  // 2) voando sobre as nuvens (céu cobre o jogo); fica até `until` terminar (mínimo de tempo)
  async travel(text, until = null, minMs = 1700) {
    const bw = this.bird.offsetWidth || 200;
    this.caption.textContent = text || '';
    await this.run(this.sky, [{ opacity: 0 }, { opacity: 1 }], 350);
    this.el.classList.add('flying');
    this.run(this.bird, [{ transform: `translate(-${bw + 60}px, ${innerHeight * 0.32}px)` }, { transform: `translate(${innerWidth / 2 - bw / 2}px, ${innerHeight * 0.36}px)` }], 900, 'ease-out');
    // `until` é chamado só depois que o céu cobriu o jogo (a troca de ilha não aparece)
    await Promise.all([new Promise(r => setTimeout(r, this.fast ? 50 : minMs * this.k)), until ? until() : Promise.resolve()]);
  }
  // mostra um cartão (tabela da missão) por cima do céu e espera "Continuar"
  showCard(node) {
    return new Promise(res => {
      this.card.replaceChildren(node);
      const b = document.createElement('button'); b.className = 'btn primary'; b.textContent = 'Continuar';
      b.onclick = () => { this.card.classList.remove('on'); res(); };
      this.card.append(b); this.card.classList.add('on');
    });
  }
  // 3) sai do céu, desce até o ponto de chegada, solta o personagem e vai embora
  async drop() {
    const bw = this.bird.offsetWidth || 200;
    this.caption.textContent = '';
    this.el.classList.remove('flying');
    this.run(this.bird, [{ transform: `translate(${innerWidth / 2 - bw / 2}px, ${innerHeight * 0.36}px)` }, { transform: `translate(${innerWidth + 80}px, -240px)` }], 500, 'ease-in');
    await this.run(this.sky, [{ opacity: 1 }, { opacity: 0 }], 500);
    this.g.snapCamera();
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const t = this.layout(), b2 = t.bw;
    this.carry.style.opacity = '1';
    await this.run(this.bird, [{ transform: `translate(${-b2 - 40}px, ${t.y - 260}px)` }, { transform: `translate(${t.x}px, ${t.y}px)` }], 950, 'ease-out', true);
    this.g.carried = false; this.carry.style.opacity = '0';
    await this.run(this.bird, [{ transform: `translate(${t.x}px, ${t.y}px)` }, { transform: `translate(${innerWidth + 60}px, ${-b2}px)` }], 800, 'ease-in', true);
  }
  close() { this.el.remove(); this.g.endCutscene(); }
}

// pássaro trazendo/levando OUTRO jogador (não bloqueia o jogo): mode 'drop' ou 'pickup'
export async function birdVisit(game, r, mode, lookSrc) {
  const av = r.av; if (r.bird) return; r.bird = true;
  const el = document.createElement('div');
  el.className = 'birdvisit';
  el.innerHTML = `<div class="bird"><div class="carry"><img alt="" src="${lookSrc}"></div>${BIRD_SVG}</div>`;
  document.body.append(el);
  const bird = el.querySelector('.bird'), carry = el.querySelector('.carry');
  const feet = game.screenOf(av.x, 0, av.z), head = game.screenOf(av.x, av.h, av.z);
  const ph = Math.max(24, Math.abs(feet.y - head.y)), bw = Math.max(90, Math.min(innerWidth * 0.7, ph * 2.6)), cw = ph * (64 / 96);
  bird.style.width = bw + 'px';
  Object.assign(carry.style, { width: cw + 'px', left: (bw * 0.52 - cw / 2) + 'px', top: (bw * 0.5) + 'px', opacity: mode === 'drop' ? '1' : '0' });
  const x = feet.x - bw * 0.52, y = head.y - bw * 0.5, k = 100 / Math.max(10, settings.birdSpeed || 100) * 100 / Math.max(10, settings.birdGrabSpeed || 100);
  const go = (a, b, ms, e) => bird.animate([{ transform: a }, { transform: b }], { duration: ms * k, easing: e, fill: 'forwards' }).finished;
  try {
    await go(`translate(${-bw - 40}px, ${y - 260}px)`, `translate(${x}px, ${y}px)`, 950, 'ease-out');
    if (mode === 'drop') { carry.style.opacity = '0'; av.setVisible(true); }
    else { carry.style.opacity = '1'; av.setVisible(false); }
    await go(`translate(${x}px, ${y}px)`, `translate(${innerWidth + 60}px, ${-bw}px)`, 800, 'ease-in');
  } catch {}
  el.remove(); r.bird = false;
  av.setVisible(r.room === game.roomId);
}
