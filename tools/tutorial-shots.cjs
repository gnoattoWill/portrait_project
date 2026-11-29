// Gera os prints dos tutoriais a partir de uma build do jogo.
// Uso: node tools/tutorial-shots.cjs <arquivo .html que abre a build>
// Escreve public/js/tutorial-imgs.js com as imagens em JPEG (data URL).
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const page = process.argv[2];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ ...devices['Pixel 7'], deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  await p.addInitScript(() => { localStorage.setItem('cw.tutorials', JSON.stringify(['move', 'attack', 'mobs', 'weapons', 'armor', 'npcs'])); localStorage.setItem('cw.settings', JSON.stringify({ _v: 9, godMode: true, showFps: false, birdCutscene: false, showHitChance: false })); });
  await p.goto('file://' + path.resolve(page)); await p.waitForTimeout(1500);
  await p.tap('text=Novo mundo'); await p.waitForTimeout(2500);
  const g = (f, a) => p.evaluate(f, a);
  const W = 412, H = 915, out = {};
  const shot = async (id, clip) => { const buf = await p.screenshot({ type: 'jpeg', quality: 62, clip }); out[id] = 'data:image/jpeg;base64,' + buf.toString('base64'); };
  const sq = (cy) => ({ x: 0, y: Math.max(0, Math.min(H - W, cy - W / 2)), width: W, height: W });
  // movimento: joystick aparecendo sob o dedo
  const cdp = await ctx.newCDPSession(p);
  await g(() => cw.game.equipFromArsenal('sword_shield'));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 206, y: 690 }] }); await p.waitForTimeout(400);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 250, y: 660 }] }); await p.waitForTimeout(900);
  await shot('move', { x: 0, y: 250, width: W, height: 560 });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(400);
  // monstros e ataque: na ilha dos caranguejos, mira travada num caranguejo
  await g(() => cw.game.startMission('crabs')); await p.waitForTimeout(2000);
  await g(() => { document.getElementById('toasts').style.display = 'none'; const G = cw.game, s = [...G.npcs.list.values()].find(s => s.def.name === 'Caranguejo'); G.player.x = s.av.x + 2.6; G.player.z = s.av.z + 1.2; s.combatT = 5; G.setLock(s); window.__s = s; });
  await p.waitForTimeout(600);
  await g(() => { cw.game.input.enabled = false; }); // congela os monstros para a foto
  await p.waitForTimeout(1500);
  await shot('mobs', sq(470));
  await g(() => { const G = cw.game, s = __s; G.atkCd = 0; G.stamina = 100; G.player.rot = Math.atan2(s.av.x - G.player.x, s.av.z - G.player.z); G.attack(G.player.rot); G.comicHit(s.av.x, s.av.z, s.av.h, false); G.floatText(s.av.x, s.av.z, '-1', 'dmg', s.av.h); });
  await p.waitForTimeout(160);
  await shot('attack', sq(470));
  await g(() => { cw.game.input.enabled = true; cw.game.setLock(null); cw.game.returnHub(); }); await p.waitForTimeout(2000);
  // armas e armaduras: arsenal
  await g(() => { cw.game.equipFromArsenal('spear_shield'); cw.ui.openArsenal(); }); await p.waitForTimeout(500);
  await shot('weapons', { x: 0, y: 60, width: W, height: W });
  await g(() => { const h = [...document.querySelectorAll('#modal h3')].find(x => x.textContent === 'Armaduras'); h.scrollIntoView(); }); await p.waitForTimeout(300);
  await g(() => cw.ui.closeModal());
  await g(() => { cw.game.equipArmor('armor_iron'); cw.ui.openArsenal(); const c = document.querySelector('#modal .content'); c.scrollTop = c.scrollHeight; }); await p.waitForTimeout(500);
  await shot('armor', { x: 0, y: 420, width: W, height: W });
  await g(() => cw.ui.closeModal());
  // NPCs: ferreiro com as opções à direita
  await g(() => { const G = cw.game, s = [...G.npcs.list.values()].find(s => s.def.role === 'smith'); G.player.x = s.av.x - 1.1; G.player.z = s.av.z + 0.4; G.startWork(s); });
  await p.waitForTimeout(2500);
  await shot('npcs', sq(H / 2));
  fs.writeFileSync(path.join(__dirname, '../public/js/tutorial-imgs.js'), '// prints dos tutoriais (gerados com tools/tutorial-shots.cjs)\nexport const TUT_IMG = ' + JSON.stringify(out) + ';\n');
  console.log('ok', Object.entries(out).map(([k, v]) => k + ' ' + Math.round(v.length / 1024) + 'KB').join(', '));
  await b.close();
})();
