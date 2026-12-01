// Build da Quimera com esbuild. Gera um HTML único (JS + CSS embutidos), que funciona:
//   - www/index.html          → pasta que o Capacitor empacota no APK (npx cap sync android)
//   - dist/<nome>.html         → arquivo publicado como artifact (nome em config/dev-config.json → versao.artifactName)
// As configurações de desenvolvedor da build vêm de config/dev-config.json (exportado pela barra de dev).
//   node build/build.mjs           build de produção (minificada)
//   node build/build.mjs --serve   recompila ao salvar e serve em http://localhost:8000
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const serve = process.argv.includes('--serve');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

function readConfig() {
  try { return JSON.parse(fs.readFileSync(path.join(root, 'config/dev-config.json'), 'utf8')); } catch { return {}; }
}
const safeJson = v => JSON.stringify(v).replace(/</g, '\\u003c');
const escHtml = s => String(s).replace(/[<&"]/g, c => ({ '<': '&lt;', '&': '&amp;', '"': '&quot;' }[c]));

async function buildOnce() {
  const cfg = readConfig();
  const title = (cfg.versao && cfg.versao.gameTitle) || 'Quimera';
  const artifactName = String((cfg.versao && cfg.versao.artifactName) || 'quimera').replace(/[^a-z0-9._-]/gi, '-').replace(/\.html$/i, '') || 'quimera';
  const res = await esbuild.build({
    entryPoints: [path.join(root, 'src/main.js')],
    bundle: true, format: 'iife', write: false, minify: !serve, legalComments: 'none',
    target: ['es2018', 'chrome64', 'safari12'], // WebView de Android antigo também
    define: { __VERSION__: JSON.stringify(pkg.version), __BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 16).replace('T', ' ')) },
    logLevel: 'warning',
  });
  const js = res.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const css = fs.readFileSync(path.join(root, 'src/style.css'), 'utf8');
  const body = `<style>
${css}
</style>
<canvas id="game"></canvas>
<div id="ui"></div>
<div id="loading"><b>${escHtml(title)}</b><small>v${pkg.version}</small></div>
<script>window.__QCFG__ = ${safeJson(cfg)};</script>
<script>
${js}
</script>`;
  const tpl = fs.readFileSync(path.join(root, 'src/index.html'), 'utf8');
  const full = tpl.replace('%TITLE%', escHtml(title)).replace('%BODY%', () => body);
  fs.mkdirSync(path.join(root, 'www'), { recursive: true });
  fs.writeFileSync(path.join(root, 'www/index.html'), full);
  // artifact: só o conteúdo (o artifact monta o documento em volta)
  fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
  for (const f of fs.readdirSync(path.join(root, 'dist'))) if (f.endsWith('.html')) fs.rmSync(path.join(root, 'dist', f));
  fs.writeFileSync(path.join(root, 'dist', artifactName + '.html'), `<title>${escHtml(title)}</title>\n<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">\n${body}\n`);
  const kb = (Buffer.byteLength(full) / 1024).toFixed(0);
  console.log(`Quimera ${pkg.version}: www/index.html e dist/${artifactName}.html (${kb} KB)`);
}

if (serve) {
  await buildOnce();
  const ctx = await esbuild.context({
    entryPoints: [path.join(root, 'src/main.js')], bundle: true, write: false, logLevel: 'silent',
    plugins: [{ name: 'rebuild', setup(b) { b.onEnd(() => buildOnce().catch(e => console.error(e.message))); } }],
  });
  await ctx.watch();
  fs.watch(path.join(root, 'src/style.css'), () => buildOnce().catch(() => {}));
  http.createServer((req, res) => {
    const file = path.join(root, 'www', req.url === '/' ? 'index.html' : decodeURIComponent(req.url.split('?')[0]));
    if (!file.startsWith(path.join(root, 'www')) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  }).listen(8000, () => console.log('Quimera em http://localhost:8000 (recompila ao salvar)'));
} else {
  await buildOnce();
}
