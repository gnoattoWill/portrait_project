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
  bundle: true, minify: true, format: 'iife', write: false, target: 'es2020',
  plugins: [sharedPlugin], legalComments: 'none',
});
const js = res.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = fs.readFileSync(path.join(root, 'public/style.css'), 'utf8');
const html = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
const body = html.slice(html.indexOf('<body>') + 6, html.indexOf('<script type="module"'));

const out = `<title>Mundo Cilíndrico</title>
<meta name="theme-color" content="#9fd8f5">
<style>
${css}
</style>
${body}
<script>window.__STANDALONE__ = true;</script>
<script>
${js}
</script>
`;
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist/mundo-cilindrico.html'), out);
console.log('dist/mundo-cilindrico.html', (out.length / 1024).toFixed(0) + ' KB');
