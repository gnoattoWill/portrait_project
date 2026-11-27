import { loadSettings } from './settings.js';
import { Game } from './game.js';
import { UI } from './ui.js';
import { startDefaultsSync } from './defaults-sync.js';

loadSettings();
const game = new Game(document.getElementById('game'));
const ui = new UI(game);
startDefaultsSync();

// salva ao fechar a aba (modo local)
addEventListener('beforeunload', () => { if (game.mode === 'local' && game.running && game.dirty) game.save(); });
addEventListener('visibilitychange', () => { if (document.hidden && game.mode === 'local' && game.running && game.dirty) game.save(); });

window.cw = { game, ui }; // depuração pelo console
