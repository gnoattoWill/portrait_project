// Servidor do jogo: arquivos estáticos + WebSocket (sem dependências) para
// multijogador na rede local. O servidor é autoritativo sobre o mundo e
// salva automaticamente em saves/<nome>.json.
//
// Uso: node server.js [--port 8080] [--world mundo]

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { applyOp, createDefaultWorld, normalizeWorld, makeId } from './shared/world.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const args = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map(s => s.trim().split(/\s+/)));
const PORT = +(args.port || process.env.PORT || 8080);
const WORLD_NAME = String(args.world || 'mundo').replace(/[^\w\-]/g, '_');
const SAVE_DIR = path.join(__dirname, 'saves');
const SAVE_FILE = path.join(SAVE_DIR, WORLD_NAME + '.json');

// ---------------- Mundo ----------------
let world;
try {
  world = normalizeWorld(JSON.parse(fs.readFileSync(SAVE_FILE, 'utf8')));
  console.log(`Mundo carregado de ${SAVE_FILE}`);
} catch {
  // mundo padrão do projeto (o save do dono, em config/world.json) ou a praia original
  try { world = normalizeWorld(JSON.parse(fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), 'config/world.json'), 'utf8')).world); console.log('Novo mundo criado a partir de config/world.json.'); }
  catch { world = createDefaultWorld(Math.floor(Math.random() * 1e9)); console.log('Novo mundo criado.'); }
}
let saveTimer = null;
function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 1500);
}
function saveNow() {
  fs.mkdirSync(SAVE_DIR, { recursive: true });
  const tmp = SAVE_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(world));
  fs.renameSync(tmp, SAVE_FILE);
}

// ---------------- HTTP estático ----------------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon' };
const ROUTES = [
  ['/vendor/three/', path.join(__dirname, 'node_modules/three/build/')],
  ['/shared/', path.join(__dirname, 'shared/')],
  ['/', path.join(__dirname, 'public/')],
];

const server = http.createServer((req, res) => {
  let url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (url === '/api/info') {
    res.writeHead(200, { 'content-type': 'application/json' });
    return res.end(JSON.stringify({ world: WORLD_NAME, players: clients.size, addresses: lanAddresses() }));
  }
  if (url.endsWith('/')) url += 'index.html';
  for (const [prefix, dir] of ROUTES) {
    if (!url.startsWith(prefix)) continue;
    const file = path.normalize(path.join(dir, url.slice(prefix.length)));
    if (!file.startsWith(dir)) break;
    return fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); return res.end('404'); }
      res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
      res.end(data);
    });
  }
  res.writeHead(404); res.end('404');
});

// ---------------- WebSocket mínimo (RFC 6455) ----------------
const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MAX_MSG = 32 * 1024 * 1024;

class Socket {
  constructor(sock) {
    this.sock = sock; this.buf = Buffer.alloc(0); this.frag = []; this.open = true;
    this.onmessage = () => {}; this.onclose = () => {};
    sock.on('data', d => { this.buf = Buffer.concat([this.buf, d]); this.parse(); });
    sock.on('close', () => this.close());
    sock.on('error', () => this.close());
  }
  parse() {
    while (this.buf.length >= 2) {
      const b0 = this.buf[0], b1 = this.buf[1];
      const fin = b0 & 0x80, op = b0 & 0x0f, masked = b1 & 0x80;
      let len = b1 & 0x7f, off = 2;
      if (len === 126) { if (this.buf.length < 4) return; len = this.buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (this.buf.length < 10) return; len = Number(this.buf.readBigUInt64BE(2)); off = 10; }
      if (len > MAX_MSG) return this.close();
      const need = off + (masked ? 4 : 0) + len;
      if (this.buf.length < need) return;
      let payload = this.buf.subarray(off + (masked ? 4 : 0), need);
      if (masked) {
        const mask = this.buf.subarray(off, off + 4);
        payload = Buffer.from(payload);
        for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i & 3];
      }
      this.buf = this.buf.subarray(need);
      if (op === 0x8) return this.close();
      if (op === 0x9) { this.frame(0xA, payload); continue; }
      if (op === 0xA) continue;
      if (op === 0x1 || op === 0x2 || op === 0x0) {
        this.frag.push(payload);
        if (fin) {
          const msg = Buffer.concat(this.frag).toString('utf8'); this.frag = [];
          try { this.onmessage(msg); } catch (e) { console.error('Erro processando mensagem:', e); }
        }
      }
    }
  }
  frame(op, data) {
    if (!this.open) return;
    const len = data.length;
    let head;
    if (len < 126) head = Buffer.from([0x80 | op, len]);
    else if (len < 65536) { head = Buffer.alloc(4); head[0] = 0x80 | op; head[1] = 126; head.writeUInt16BE(len, 2); }
    else { head = Buffer.alloc(10); head[0] = 0x80 | op; head[1] = 127; head.writeBigUInt64BE(BigInt(len), 2); }
    this.sock.write(Buffer.concat([head, data]));
  }
  send(obj) { this.frame(0x1, Buffer.from(JSON.stringify(obj))); }
  close() {
    if (!this.open) return;
    this.open = false;
    try { this.sock.end(Buffer.from([0x88, 0])); } catch {}
    this.sock.destroy();
    this.onclose();
  }
}

// ---------------- Jogo em rede ----------------
const clients = new Map(); // id -> {ws, name, color, st}

function broadcast(msg, exceptId) {
  const data = Buffer.from(JSON.stringify(msg));
  for (const [id, c] of clients) if (id !== exceptId) c.ws.frame(0x1, data);
}

server.on('upgrade', (req, sock) => {
  if (!req.url.startsWith('/ws') || req.headers.upgrade?.toLowerCase() !== 'websocket') return sock.destroy();
  const key = req.headers['sec-websocket-key'];
  const accept = crypto.createHash('sha1').update(key + GUID).digest('base64');
  sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
  sock.setNoDelay(true);
  const ws = new Socket(sock);
  const id = makeId('p');
  const client = { ws, name: 'Jogador', look: {}, st: null };

  ws.onmessage = raw => {
    const m = JSON.parse(raw);
    switch (m.type) {
      case 'hello': {
        client.name = String(m.name || 'Jogador').slice(0, 20);
        client.look = cleanLook(m.look);
        clients.set(id, client);
        const players = [...clients].filter(([pid]) => pid !== id).map(([pid, c]) => ({ id: pid, name: c.name, look: c.look, st: c.st }));
        ws.send({ type: 'welcome', id, world, players, worldName: WORLD_NAME });
        broadcast({ type: 'join', id, name: client.name, look: client.look }, id);
        console.log(`+ ${client.name} entrou (${clients.size} online)`);
        break;
      }
      case 'state':
        client.st = m.st;
        broadcast({ type: 'state', id, st: m.st }, id);
        break;
      case 'profile':
        client.name = String(m.name || client.name).slice(0, 20);
        client.look = cleanLook(m.look);
        broadcast({ type: 'profile', id, name: client.name, look: client.look }, id);
        break;
      case 'op': {
        const ops = Array.isArray(m.ops) ? m.ops : [m.op];
        const ok = ops.filter(op => applyOp(world, op));
        if (ok.length) { broadcast({ type: 'op', ops: ok, from: id }, id); scheduleSave(); }
        // se alguma operação foi rejeitada, ressincroniza o remetente
        if (ok.length !== ops.length) ws.send({ type: 'sync', world });
        break;
      }
      case 'chat':
        broadcast({ type: 'chat', id, name: client.name, text: String(m.text || '').slice(0, 200) });
        break;
      case 'party': // missão em grupo: quem estiver na mesma sala vai junto (de pássaro)
        broadcast({ type: 'party', id, name: client.name, mission: String(m.mission || '').slice(0, 24), room: String(m.room || '').slice(0, 40) }, id);
        break;
      case 'save':
        saveNow(); ws.send({ type: 'saved' });
        break;
    }
  };
  ws.onclose = () => {
    if (clients.delete(id)) { broadcast({ type: 'leave', id }); console.log(`- ${client.name} saiu (${clients.size} online)`); }
  };
});

function cleanLook(l) {
  const out = {};
  if (l && typeof l === 'object') for (const [k, v] of Object.entries(l).slice(0, 20)) if (typeof v === 'string') out[String(k).slice(0, 20)] = v.slice(0, 20);
  return out;
}

function lanAddresses() {
  return Object.values(os.networkInterfaces()).flat().filter(i => i && i.family === 'IPv4' && !i.internal).map(i => i.address);
}

server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n  Mundo Cilíndrico rodando!`);
  console.log(`  Local:  http://localhost:${PORT}`);
  for (const a of lanAddresses()) console.log(`  LAN:    http://${a}:${PORT}`);
  console.log(`  Salvando em: ${SAVE_FILE}\n`);
});

for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { try { saveNow(); } catch {} process.exit(0); });
