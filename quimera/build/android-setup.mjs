// Ajustes do projeto Android gerado pelo Capacitor (rode depois de "npx cap add android"):
//  - trava a tela em modo retrato
import fs from 'node:fs';
import path from 'node:path';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const manifest = path.join(root, 'android/app/src/main/AndroidManifest.xml');
if (!fs.existsSync(manifest)) { console.error('android/ não existe: rode "npx cap add android" antes.'); process.exit(1); }
let xml = fs.readFileSync(manifest, 'utf8');
if (!xml.includes('android:screenOrientation')) {
  xml = xml.replace(/<activity\b/, '<activity\n            android:screenOrientation="portrait"');
}
fs.writeFileSync(manifest, xml);
console.log('AndroidManifest.xml: tela travada em retrato');
