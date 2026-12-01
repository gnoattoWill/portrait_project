// Quimera — ponto de entrada: carrega o atlas e as opções, monta os sistemas e liga o laço.
import { createLoop } from './core/loop.js';
import { Atlas } from './render/atlas.js';
import { Renderer } from './render/renderer.js';
import { Hud } from './render/hud.js';
import { Input } from './input/input.js';
import { Audio } from './audio/sfx.js';
import { UI } from './ui/ui.js';
import { Game } from './systems/game.js';
import { DEFAULT_OPTIONS } from './data/config.js';
import { loadOptions } from './save/save.js';

const VERSION = typeof __VERSION__ !== 'undefined' ? __VERSION__ : 'dev';

async function boot() {
  const bar = document.querySelector('#loading .bar i');
  const progress = f => { if (bar) bar.style.width = Math.round(f * 100) + '%'; };
  const [atlas, options] = await Promise.all([new Atlas().load('assets/', progress), loadOptions(DEFAULT_OPTIONS)]);
  const canvas = document.getElementById('game');
  const renderer = new Renderer(canvas, atlas);
  renderer.setQuality(options.quality);
  const audio = new Audio(); audio.setVolumes(options.sfx, options.music);
  const input = new Input(canvas);
  const ui = new UI(document.getElementById('ui'));
  const game = new Game({ renderer, hud: new Hud(renderer, atlas), input, audio, ui });
  ui.attach(game, atlas, options, VERSION);
  game.enterVillage(); // a vila aparece atrás do título
  await ui.title();
  document.getElementById('loading').remove();

  const loop = createLoop(dt => game.update(dt), alpha => game.render(alpha));
  loop.start();
  // segundo plano (aba oculta / app pausado no Android): para o laço e salva
  const pauseAll = () => { loop.stop(); if (game.mode === 'play') { ui.save(); if (!game.paused) ui.pause(); } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) pauseAll(); else loop.start(); });
  const app = window.Capacitor?.Plugins?.App;
  if (app?.addListener) { app.addListener('pause', pauseAll); app.addListener('resume', () => loop.start()); }
  if (typeof __DEV__ !== 'undefined' && __DEV__) window.quimera = { game, ui, renderer, atlas };
  window.__quimera = { game, ui, renderer }; // para testes automatizados
}

boot().catch(e => {
  const l = document.getElementById('loading');
  if (l) l.innerHTML = `<b>Quimera</b><p style="max-width:80vw;text-align:center">Não foi possível iniciar: ${String(e.message || e).replace(/</g, '&lt;')}</p>`;
});
