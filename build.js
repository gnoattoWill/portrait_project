// Gera dist/mundo-cilindrico.html: um único arquivo HTML com tudo embutido
// (Three.js, código do jogo e CSS). Roda sem servidor (sem multijogador LAN).
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const root = path.dirname(new URL(import.meta.url).pathname);
const sharedPlugin = {
  name: 'shared',
  setup(b) {
    b.onResolve({ filter: /^\/shared\// }, a => ({ path: path.join(root, a.path) }));
    b.onResolve({ filter: /^three$/ }, () => ({ path: path.join(root, 'node_modules/three/build/three.module.js') }));
  },
};

const res = await build({
  entryPoints: [path.join(root, 'public/js/main.js')],
  bundle: true, minify: true, format: 'iife', write: false, target: ['es2017', 'chrome64', 'safari12'], // navegadores de celular mais antigos também
  plugins: [sharedPlugin], legalComments: 'none',
});
const js = res.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = fs.readFileSync(path.join(root, 'public/style.css'), 'utf8');
const html = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
const body = html.slice(html.indexOf('<body>') + 6, html.indexOf('<script type="module"'));

// padrões vindos das configurações que você ajustou no jogo (lidos do banco do artifact antes do build)
let gameDefaults = '';
try {
  const d = JSON.parse(fs.readFileSync(path.join(root, 'config/defaults.json'), 'utf8'));
  const set = d.settings || d;
  gameDefaults = `<script>window.__GAME_DEFAULTS__ = ${JSON.stringify(set).replace(/</g, '\\u003c')};</script>`;
  console.log('padrões do jogo: config/defaults.json (' + Object.keys(set).length + ' valores)');
} catch { /* sem padrões personalizados */ }
// mundo padrão: o seu save, lido do banco do artifact antes do build (config/world.json)
try {
  const w = JSON.parse(fs.readFileSync(path.join(root, 'config/world.json'), 'utf8'));
  if (w.world?.rooms) {
    gameDefaults += `<script>window.__DEFAULT_WORLD__ = ${JSON.stringify(w).replace(/</g, '\\u003c')};</script>`;
    console.log('mundo padrão: config/world.json (' + Object.keys(w.world.rooms).length + ' cômodos)');
  }
} catch { /* sem mundo personalizado: usa a praia original */ }
const VERSION = (fs.readFileSync(path.join(root, 'public/js/version.js'), 'utf8').match(/VERSION = '([^']+)'/) || [])[1] || '';
console.log('build ' + VERSION);
const title0 = (() => { try { return JSON.parse(fs.readFileSync(path.join(root, 'config/defaults.json'), 'utf8')).settings?.gameTitle; } catch { return null; } })() || 'Mundo Cilíndrico';

const title = title0 + (VERSION ? ' ' + VERSION : '');
// título do jogo já no HTML (aparece mesmo antes do código rodar)
const sub0 = (() => { try { return JSON.parse(fs.readFileSync(path.join(root, 'config/defaults.json'), 'utf8')).settings?.gameSubtitle; } catch { return null; } })();
const bodyT = body.replace('<h1>Mundo <b>Cilíndrico</b></h1>', `<h1>${title0.replace(/</g, '')}</h1>`)
  .replace('<p class="sub">uma praia num mundo que se curva</p>', sub0 != null ? `<p class="sub">${String(sub0).replace(/</g, '')}</p>` : '<p class="sub">uma praia num mundo que se curva</p>');
const out = `<title>${title.replace(/</g, '')}</title>
<meta name="theme-color" content="#9fd8f5">
<style>
${css}
</style>
${bodyT}
<script>window.__STANDALONE__ = true;</script>
${gameDefaults}
<script>
${js}
</script>
`;
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist/mundo-cilindrico.html'), out);
// GitHub Pages (pasta docs/): mesmo documento completo, para abrir por link no Safari/Chrome
const fullDoc = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="apple-mobile-web-app-capable" content="yes"></head><body>\n${out}\n</body></html>\n`;
fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
fs.writeFileSync(path.join(root, 'docs/index.html'), fullDoc);
fs.writeFileSync(path.join(root, 'docs/.nojekyll'), '');
// versão para mandar a outro celular: documento HTML completo (abre direto no navegador)
fs.writeFileSync(path.join(root, 'dist/mundo-cilindrico-celular.html'),
  `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"></head><body>\n${out}\n</body></html>\n`);
console.log('dist/mundo-cilindrico.html', (out.length / 1024).toFixed(0) + ' KB');
