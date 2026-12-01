// Quimera — ponto de entrada. Monta os sistemas, liga o game loop e controla as telas
// (menu de entrada → criação de personagem → HUB ⇄ missões), o botão voltar do Android e a pausa.
import { store, h } from './core/util.js';
import { initConfig, CFG } from './core/config.js';
import { createLoop, stats } from './core/loop.js';
import { Renderer } from './render/renderer.js';
import { SpriteCache } from './render/sprites.js';
import { AudioEngine } from './audio/audio.js';
import { Gestures } from './input/gestures.js';
import { Game } from './game/game.js';
import { Saves } from './game/save.js';
import { Hud } from './ui/hud.js';
import { Popups } from './ui/popups.js';
import { TalkMenu } from './ui/talk.js';
import { Title } from './ui/title.js';
import { Creator } from './ui/creator.js';
import { DevPanel } from './ui/devpanel.js';
import { modal } from './ui/widgets.js';
import { defaultLook } from './art/character.js';

const VERSION = typeof __VERSION__ !== 'undefined' ? __VERSION__ : 'dev';
const BUILD_DATE = typeof __BUILD_DATE__ !== 'undefined' ? __BUILD_DATE__ : '—';
const QUALITY = { baixa: 1, media: 1.5, alta: 2.5 };

class App {
  async boot() {
    await store.init();
    initConfig();
    this.version = VERSION; this.buildDate = BUILD_DATE;
    this.options = { music: 1, sfx: 1, quality: 'media', ...(store.get('quimera.options') || {}) };
    document.title = CFG.versao.gameTitle;
    const canvas = document.getElementById('game');
    const ui = this.ui = document.getElementById('ui');
    this.renderer = new Renderer(canvas);
    this.sprites = new SpriteCache();
    this.audio = new AudioEngine();
    this.gestures = new Gestures(canvas);
    this.hud = new Hud(ui);
    this.popups = new Popups(ui, () => (this.game.save ? this.game.save.look : undefined) || this.defaultLookCache(), this.audio);
    this.talk = new TalkMenu(ui, this.audio);
    this.game = new Game({ renderer: this.renderer, sprites: this.sprites, audio: this.audio, gestures: this.gestures, ui: { hud: this.hud, popups: this.popups, talk: this.talk, fade: (fn, t) => this.hud.fade(fn, t) } });
    this.game.statsRef = stats;
    this.popups.onPause = () => { this.game.paused = true; this.gestures.reset(); };
    this.popups.onResume = () => { if (this.screen === 'game' && !this.pauseMenu) this.game.paused = false; };
    this.title = new Title(ui, this);
    this.creator = new Creator(ui, this);
    this.loop = createLoop(dt => this.game.update(dt), (a, dt) => this.game.render(a, dt));
    this.dev = new DevPanel(document.body, this);
    this.hud.pauseBtn.addEventListener('click', () => this.pause());
    this.applyOptions();
    // teclado (para testar no computador)
    const typing = e => /INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || '');
    addEventListener('keydown', e => { if (e.key === 'Escape') return this.back(); if (!typing(e) && this.screen === 'game') this.gestures.key(e, true); });
    addEventListener('keyup', e => { if (!typing(e)) this.gestures.key(e, false); });
    // Android: botão voltar, app em segundo plano
    const cap = window.Capacitor && window.Capacitor.Plugins;
    if (cap && cap.App) {
      cap.App.addListener('backButton', () => this.back());
      cap.App.addListener('pause', () => this.saveNow());
    }
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.saveNow(); this.loop.stop(); } else this.loop.start(); });
    window.__quimera = this; // para testes automatizados
    this.loop.start();
    document.getElementById('loading').remove();
    this.toTitle();
  }
  defaultLookCache() { return this._dl || (this._dl = defaultLook()); }

  applyOptions() {
    this.audio.user = this.options;
    this.audio.applyVolumes();
    this.renderer.qualityCap = QUALITY[this.options.quality] || 1.5;
    this.renderer.resize();
  }
  // aplica mudanças de configuração ao vivo (botão "Testar agora" da barra de dev)
  applyConfig() {
    this.sprites.clear();
    this.audio.applyVolumes();
    this.renderer.resize();
    this.hud.applyScale();
    if (this.game.scene) this.game.preload();
  }
  resumeMusic() { if (this.screen === 'game' && this.game.scene) this.audio.playSong(this.game.scene.kind === 'hub' ? 'hub' : 'missao'); else this.audio.stopSong(); }

  // ---------- telas ----------
  toTitle() {
    this.saveNow();
    this.screen = 'title';
    this.game.paused = true; this.game.scene = null; this.game.mode = 'title';
    this.talk.close(); this.hud.show(false);
    this.gestures.enabled = false;
    this.audio.playSong('hub');
    this.title.show();
  }
  newGame() { this.title.hide(); this.screen = 'creator'; this.creator.open(); }
  createSave(name, look) {
    const s = Saves.create(name, look);
    this.title.idx = Saves.list().length - 1;
    this.play(s);
  }
  play(save) {
    this.title.hide();
    this.hud.fade(() => {
      this.screen = 'game';
      this.hud.show(true);
      this.gestures.enabled = true; this.gestures.reset();
      this.game.start(save);
    });
  }
  saveNow() { if (this.game && this.game.save && this.screen === 'game') Saves.update(this.game.save); }
  pause() {
    if (this.screen !== 'game' || this.pauseMenu) return;
    this.audio.play('ui');
    this.game.paused = true; this.gestures.reset();
    const m = modal(this.ui, '⏸ Pausa', h('div.pmenu',
      h('button.titem', { on: { click: () => m.close() } }, h('span.ti', '▶'), h('span.tt', 'Continuar')),
      h('button.titem', { on: { click: () => { m.close(); this.popups.show(this.game.mode === 'mission' ? 'missao' : 'hub'); } } }, h('span.ti', '📖'), h('span.tt', 'Tutoriais')),
      h('button.titem', { on: { click: () => { this.pauseMenu = null; m.close(); this.toTitle(); } } }, h('span.ti', '🏠'), h('span.tt', 'Salvar e voltar ao menu'))),
    { onClose: () => { this.pauseMenu = null; if (this.screen === 'game' && !this.popups.open) this.game.paused = false; } });
    this.pauseMenu = m;
  }
  // botão voltar: fecha o que estiver aberto, senão pausa; no menu de entrada, sai do app
  back() {
    const modals = this.ui.querySelectorAll('.modal');
    if (this.dev.open) return this.dev.toggle();
    if (modals.length) { const x = modals[modals.length - 1].querySelector('.x'); if (x) x.click(); return; }
    if (this.screen === 'game' && this.game.talking) { this.talk.close(); this.game.exitTalk(); return; }
    if (this.screen === 'game') return this.pause();
    if (this.screen === 'creator') { this.creator.close(); return this.toTitle(); }
    const cap = window.Capacitor && window.Capacitor.Plugins;
    if (cap && cap.App && cap.App.exitApp) cap.App.exitApp();
  }
}

new App().boot().catch(e => {
  console.error(e);
  const l = document.getElementById('loading');
  if (l) l.innerHTML = `<b>Quimera</b><p>Não foi possível iniciar: ${String(e && e.message || e).replace(/</g, '&lt;')}</p>`;
});
