// Multijogador local pelo Wi‑Fi, direto entre os aparelhos (WebRTC).
// Os aparelhos se encontram por um CÓDIGO DE SALA usando a "sala" do artifact (claude.use('room'))
// só para trocar o convite da conexão; depois os dados do jogo vão de aparelho para aparelho
// pela rede local. Quem cria a sala é o anfitrião: o mundo dele vale para todos e ele repassa
// as mensagens entre os convidados (como o servidor da LAN faria).
const RTC_CFG = { iceServers: [] }; // só rede local: sem servidores externos
const CHUNK = 15000;

let roomP = null;
export function wifiRoom() {
  if (globalThis.__mockRoom) return Promise.resolve(globalThis.__mockRoom); // testes
  if (!roomP) roomP = (async () => { try { return (await window.claude?.use?.('room')) || null; } catch { return null; } })();
  return roomP;
}
export function newCode() {
  const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 4 }, () => A[Math.floor(Math.random() * A.length)]).join('');
}

function waitIce(pc, ms = 2500) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise(r => { const t = setTimeout(r, ms); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); r(); } }); });
}
// canal com mensagens grandes divididas em pedaços
function wrapChannel(ch, onMsg) {
  const parts = new Map();
  ch.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.__c) { const p = parts.get(m.__c) || []; p[m.i] = m.d; parts.set(m.__c, p); if (p.filter(x => x != null).length === m.n) { parts.delete(m.__c); onMsg(JSON.parse(p.join(''))); } return; }
    onMsg(m);
  };
  return m => {
    if (ch.readyState !== 'open') return;
    const s = JSON.stringify(m);
    if (s.length <= CHUNK) return ch.send(s);
    const id = Math.random().toString(36).slice(2), n = Math.ceil(s.length / CHUNK);
    for (let i = 0; i < n; i++) ch.send(JSON.stringify({ __c: id, i, n, d: s.slice(i * CHUNK, (i + 1) * CHUNK) }));
  };
}
// convite (SDP) pode passar de 4 KB: vai em partes pelo tópico "sig"
function sigSend(rm, data) {
  const s = JSON.stringify(data), n = Math.ceil(s.length / 3000), id = Math.random().toString(36).slice(2);
  for (let i = 0; i < n; i++) rm.emit('sig', { id, i, n, d: s.slice(i * 3000, (i + 1) * 3000) });
}
function sigListen(rm, fn) {
  const parts = new Map();
  return rm.on('sig', msg => {
    const m = msg.data || {}; if (!m.id) return;
    const p = parts.get(m.id) || []; p[m.i] = m.d; parts.set(m.id, p);
    if (p.filter(x => x != null).length === m.n) { parts.delete(m.id); try { fn(JSON.parse(p.join('')), msg); } catch {} }
  });
}

// ---------- anfitrião ----------
export class WifiHost {
  // net: o Net do jogo (handlers); getWorld: mundo atual do anfitrião
  constructor(net, getWorld) { this.net = net; this.getWorld = getWorld; this.clients = new Map(); this.id = 'host'; }
  async open(code, profile) {
    const room = await wifiRoom();
    if (!room) throw new Error('A sala do Wi‑Fi não está disponível nesta visualização.');
    this.rm = await room.join('cw-' + code.toLowerCase());
    this.code = code; this.profile = profile;
    await this.rm.presence({ cw: 'host', name: profile.name });
    this.unsig = sigListen(this.rm, (m, msg) => { if (m.kind === 'offer' && m.to === 'host' && !msg.isMe) this.accept(msg.peer, m.sdp); });
  }
  async accept(peer, sdp) {
    if (this.clients.has(peer)) this.drop(peer);
    const pc = new RTCPeerConnection(RTC_CFG);
    const c = { peer, pc, name: 'Jogador', look: {}, st: null, send: null, ok: false };
    this.clients.set(peer, c);
    pc.ondatachannel = e => {
      c.send = wrapChannel(e.channel, m => this.onGuest(c, m));
      e.channel.onclose = () => this.drop(peer);
    };
    pc.onconnectionstatechange = () => { if (['failed', 'closed', 'disconnected'].includes(pc.connectionState)) setTimeout(() => { if (pc.connectionState !== 'connected') this.drop(peer); }, 3000); };
    await pc.setRemoteDescription({ type: 'offer', sdp });
    await pc.setLocalDescription(await pc.createAnswer());
    await waitIce(pc);
    sigSend(this.rm, { kind: 'answer', to: peer, sdp: pc.localDescription.sdp });
  }
  drop(peer) {
    const c = this.clients.get(peer); if (!c) return;
    this.clients.delete(peer); try { c.pc.close(); } catch {}
    if (c.ok) { this.broadcast({ type: 'leave', id: peer }); this.net.emit('leave', { id: peer }); }
  }
  broadcast(m, except) { for (const c of this.clients.values()) if (c.ok && c.peer !== except) c.send?.(m); }
  // mensagem de um convidado (mesmo protocolo do servidor da LAN)
  onGuest(c, m) {
    const id = c.peer;
    switch (m.type) {
      case 'hello': {
        c.name = String(m.name || 'Jogador').slice(0, 20); c.look = m.look || {}; c.ok = true;
        const players = [{ id: 'host', name: this.profile.name, look: this.profile.look, st: this.hostSt }, ...[...this.clients.values()].filter(x => x.ok && x !== c).map(x => ({ id: x.peer, name: x.name, look: x.look, st: x.st }))];
        c.send({ type: 'welcome', id, world: this.getWorld(), players, worldName: 'wifi' });
        const j = { type: 'join', id, name: c.name, look: c.look };
        this.broadcast(j, id); this.net.emit('join', j);
        break;
      }
      case 'state': c.st = m.st; { const s = { type: 'state', id, st: m.st }; this.broadcast(s, id); this.net.emit('state', s); } break;
      case 'profile': c.name = String(m.name || c.name).slice(0, 20); c.look = m.look || c.look; { const p = { type: 'profile', id, name: c.name, look: c.look }; this.broadcast(p, id); this.net.emit('profile', p); } break;
      case 'op': { const o = { type: 'op', ops: m.ops, from: id }; this.broadcast(o, id); this.net.emit('op', o); break; }
      case 'chat': { const ch = { type: 'chat', id, name: c.name, text: String(m.text || '').slice(0, 200) }; this.broadcast(ch); this.net.emit('chat', ch); break; }
      case 'party': { const p = { type: 'party', id, name: c.name, mission: String(m.mission || '').slice(0, 24), room: String(m.room || '').slice(0, 40) }; this.broadcast(p, id); this.net.emit('party', p); break; }
    }
  }
  // mensagem do próprio anfitrião (o jogo dele chamando net.send)
  send(m) {
    switch (m.type) {
      case 'state': this.hostSt = m.st; this.broadcast({ type: 'state', id: 'host', st: m.st }); break;
      case 'profile': this.profile = { ...this.profile, name: m.name, look: m.look }; this.broadcast({ type: 'profile', id: 'host', name: m.name, look: m.look }); break;
      case 'op': this.broadcast({ type: 'op', ops: m.ops, from: 'host' }); break;
      case 'chat': { const ch = { type: 'chat', id: 'host', name: this.profile.name, text: m.text }; this.broadcast(ch); this.net.emit('chat', ch); break; }
      case 'party': this.broadcast({ type: 'party', id: 'host', name: this.profile.name, mission: m.mission, room: m.room }); break;
    }
  }
  players() { return [...this.clients.values()].filter(c => c.ok).map(c => c.name); }
  close() { for (const p of [...this.clients.keys()]) this.drop(p); try { this.unsig?.(); this.rm?.leave(); } catch {} }
}

// ---------- convidado ----------
export class WifiGuest {
  constructor(net) { this.net = net; }
  // conecta ao anfitrião da sala e resolve com a mensagem "welcome" (mundo + jogadores)
  async join(code, profile) {
    const room = await wifiRoom();
    if (!room) throw new Error('A sala do Wi‑Fi não está disponível nesta visualização.');
    this.rm = await room.join('cw-' + code.toLowerCase());
    // espera ver o anfitrião na sala
    const host = await new Promise((res, rej) => {
      const t = setTimeout(() => { off(); rej(new Error('Nenhuma sala com esse código. Confira o código com quem criou.')); }, 8000);
      const look = () => { const h = this.rm.peers().find(p => p.presence?.cw === 'host' && !p.sameTab); if (h) { clearTimeout(t); off(); res(h); } };
      const off = this.rm.onPeers(look); look();
    });
    const pc = this.pc = new RTCPeerConnection(RTC_CFG);
    const ch = pc.createDataChannel('cw', { ordered: true });
    let resolveW, rejectW;
    const welcome = new Promise((a, b) => { resolveW = a; rejectW = b; });
    this.send = wrapChannel(ch, m => { if (m.type === 'welcome') { this.id = m.id; resolveW(m); } this.net.emit(m.type, m); });
    ch.onopen = () => this.send({ type: 'hello', ...profile });
    ch.onclose = () => { if (this.open) { this.open = false; this.net.online = false; this.net.transport = null; this.net.emit('disconnect', {}); } };
    this.unsig = sigListen(this.rm, async (m, msg) => { if (m.kind === 'answer' && msg.peer && m.to && this.myPeer && m.to === this.myPeer) await pc.setRemoteDescription({ type: 'answer', sdp: m.sdp }); });
    // descobre o próprio "peer" (vem nos próprios eventos)
    this.myPeer = this.rm.peers().find(p => p.sameTab)?.peer;
    await pc.setLocalDescription(await pc.createOffer());
    await waitIce(pc);
    if (!this.myPeer) this.myPeer = this.rm.peers().find(p => p.sameTab)?.peer;
    sigSend(this.rm, { kind: 'offer', to: 'host', sdp: pc.localDescription.sdp });
    const t = setTimeout(() => rejectW(new Error('Não deu para conectar pelo Wi‑Fi. Os dois aparelhos precisam estar na mesma rede.')), 15000);
    const m = await welcome; clearTimeout(t);
    this.open = true;
    void host;
    return m;
  }
  close() { this.open = false; try { this.pc?.close(); this.unsig?.(); this.rm?.leave(); } catch {} }
}

// ---------- convite por código (sem o artifact): troca manual do convite ----------
// O convite (SDP) é reduzido ao essencial e vira um texto curto para mandar por mensagem.
function sdpPack(sdp, type) {
  const L = sdp.split(/\r?\n/), g = k => (L.find(l => l.startsWith('a=' + k + ':')) || '').slice(k.length + 3);
  return { t: type === 'offer' ? 'o' : 'a', u: g('ice-ufrag'), p: g('ice-pwd'), f: g('fingerprint').replace(/^sha-256 /, ''), s: g('setup'),
    c: L.filter(l => l.startsWith('a=candidate:')).map(l => l.slice(12)).filter(c => / udp /i.test(c)).slice(0, 6) };
}
function sdpUnpack(o) {
  return ['v=0', 'o=- ' + Date.now() + ' 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0', 'a=msid-semantic: WMS',
    'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0', 'a=ice-ufrag:' + o.u, 'a=ice-pwd:' + o.p, 'a=ice-options:trickle',
    'a=fingerprint:sha-256 ' + o.f, 'a=setup:' + o.s, 'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:262144',
    ...o.c.map(c => 'a=candidate:' + c), 'a=end-of-candidates', ''].join('\r\n');
}
const b64 = u8 => btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function squeeze(str, dir) {
  if (typeof CompressionStream === 'undefined') return null;
  const st = new Blob([str]).stream().pipeThrough(dir === 'c' ? new CompressionStream('deflate-raw') : new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(st).arrayBuffer());
}
export async function encodeInvite(desc) {
  const json = JSON.stringify(sdpPack(desc.sdp, desc.type));
  const z = await squeeze(json, 'c').catch(() => null);
  return z ? 'CW1' + b64(z) : 'CW0' + b64(new TextEncoder().encode(json));
}
export async function decodeInvite(code) {
  code = String(code || '').trim();
  const m = code.match(/CW[01][A-Za-z0-9_-]+/); // aceita o código no meio de uma mensagem ou link
  if (!m) throw new Error('Código inválido. Copie o código inteiro (começa com CW).');
  const kind = m[0][2], body = unb64(m[0].slice(3));
  const json = kind === '1' ? new TextDecoder().decode(await squeeze(body, 'd')) : new TextDecoder().decode(body);
  const o = JSON.parse(json);
  return { type: o.t === 'o' ? 'offer' : 'answer', sdp: sdpUnpack(o) };
}

// anfitrião sem artifact: cria um convite por jogador e aceita a resposta
WifiHost.prototype.openLocal = function (profile) { this.profile = profile; this.code = 'local'; this.local = true; };
WifiHost.prototype.invite = async function () {
  const pc = new RTCPeerConnection(RTC_CFG), peer = 'g' + Math.random().toString(36).slice(2, 8);
  const c = { peer, pc, name: 'Jogador', look: {}, st: null, send: null, ok: false };
  this.clients.set(peer, c);
  const ch = pc.createDataChannel('cw', { ordered: true });
  c.send = wrapChannel(ch, m => this.onGuest(c, m));
  ch.onclose = () => this.drop(peer);
  await pc.setLocalDescription(await pc.createOffer());
  await waitIce(pc);
  const code = await encodeInvite(pc.localDescription);
  return { code, peer, accept: async answer => { const d = await decodeInvite(answer); if (d.type !== 'answer') throw new Error('Esse é um convite, não uma resposta. Cole a resposta que o amigo gerou.'); await pc.setRemoteDescription(d); },
    connected: () => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('Não conectou. Os dois aparelhos estão no mesmo Wi‑Fi?')), 20000); const iv = setInterval(() => { if (c.ok) { clearInterval(iv); clearTimeout(t); res(); } }, 200); }) };
};
// convidado sem artifact: recebe o convite, devolve a resposta e espera o mundo
WifiGuest.prototype.joinInvite = async function (inviteCode, profile) {
  const d = await decodeInvite(inviteCode);
  if (d.type !== 'offer') throw new Error('Esse código é uma resposta. Cole o convite que o anfitrião mandou.');
  const pc = this.pc = new RTCPeerConnection(RTC_CFG);
  let resolveW; const welcome = new Promise(a => { resolveW = a; });
  pc.ondatachannel = e => {
    const ch = e.channel;
    this.send = wrapChannel(ch, m => { if (m.type === 'welcome') { this.id = m.id; resolveW(m); } this.net.emit(m.type, m); });
    const hello = () => this.send({ type: 'hello', ...profile });
    if (ch.readyState === 'open') hello(); else ch.onopen = hello;
    ch.onclose = () => { if (this.open) { this.open = false; this.net.online = false; this.net.transport = null; this.net.emit('disconnect', {}); } };
  };
  await pc.setRemoteDescription(d);
  await pc.setLocalDescription(await pc.createAnswer());
  await waitIce(pc);
  const answer = await encodeInvite(pc.localDescription);
  return { answer, welcome: welcome.then(m => { this.open = true; return m; }) };
};
