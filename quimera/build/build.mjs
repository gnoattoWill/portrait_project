// Build da Quimera: src/ → www/ (pasta que o Capacitor empacota no APK).
//   node build/build.mjs          build de produção (minificado)
//   node build/build.mjs --serve  servidor local com recompilação (http://localhost:8000)
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const out = path.join(root, 'www');
const serve = process.argv.includes('--serve');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

function copyStatic() {
  fs.mkdirSync(path.join(out, 'assets'), { recursive: true });
  for (const f of ['atlas.png', 'atlas.json']) fs.copyFileSync(path.join(root, 'assets', f), path.join(out, 'assets', f));
  fs.copyFileSync(path.join(root, 'src/style.css'), path.join(out, 'style.css'));
  const html = fs.readFileSync(path.join(root, 'src/index.html'), 'utf8').replaceAll('%VERSION%', pkg.version);
  fs.writeFileSync(path.join(out, 'index.html'), html);
}

const options = {
  entryPoints: [path.join(root, 'src/main.js')],
  bundle: true, format: 'iife', outfile: path.join(out, 'app.js'),
  target: ['es2018', 'chrome64'], // WebView Android 6+ atualizado
  minify: !serve, sourcemap: serve, legalComments: 'none',
  define: { __VERSION__: JSON.stringify(pkg.version), __DEV__: String(serve) },
  logLevel: 'info',
};

fs.rmSync(out, { recursive: true, force: true });
copyStatic();
if (serve) {
  const ctx = await esbuild.context(options);
  await ctx.watch();
  const { port } = await ctx.serve({ servedir: out, port: 8000 });
  console.log(`Quimera ${pkg.version} em http://localhost:${port}`);
} else {
  await esbuild.build(options);
  const kb = f => (fs.statSync(path.join(out, f)).size / 1024).toFixed(0) + ' KB';
  console.log(`Quimera ${pkg.version}: www/app.js ${kb('app.js')}, www/assets/atlas.png ${kb('assets/atlas.png')}`);
}
