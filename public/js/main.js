import { loadSettings } from './settings.js';
import { Game } from './game.js';
import { UI } from './ui.js';
import { lookSvg } from './character.js';
import { startDefaultsSync } from './defaults-sync.js';

// se algo impedir o jogo de iniciar, mostra o motivo na tela inicial em vez de ficar travado no título
function bootError(e) {
  const body = document.getElementById('start-body');
  if (!body || body.dataset.err) return;
  body.dataset.err = '1';
  const webgl = /webgl|context/i.test(String(e?.message || e));
  body.innerHTML = `<div class="booterr"><b>Não foi possível iniciar o jogo neste aparelho.</b>
    <p>${webgl ? 'Este navegador não conseguiu ligar os gráficos 3D (WebGL).' : 'O navegador não conseguiu rodar o jogo.'}</p>
    <ul><li>Abra o arquivo no <b>Chrome</b> (Android) ou no <b>Safari</b> (iPhone), não na prévia do WhatsApp/Arquivos/Drive.</li>
    <li>No Android, use "Abrir com" → Chrome. Se ainda falhar, atualize o navegador.</li>
    <li>Feche outras abas e apps pesados e tente de novo.</li></ul>
    <small>${String(e?.message || e).replace(/[<>&]/g, '')}</small>
    <button class="big primary" onclick="location.reload()">Tentar de novo</button></div>`;
}
addEventListener('error', e => { if (!window.cw) bootError(e.error || e.message); });
let game, ui;
try {
  loadSettings();
  game = new Game(document.getElementById('game'));
  ui = new UI(game);
  startDefaultsSync();
} catch (e) { bootError(e); throw e; }

// salva ao fechar a aba (modo local)
addEventListener('beforeunload', () => { if (game && game.mode === 'local' && game.running && game.dirty) game.save(); });
addEventListener('visibilitychange', () => { if (game && document.hidden && game.mode === 'local' && game.running && game.dirty) game.save(); });

window.cw = { game, ui, lookSvg }; // depuração pelo console
