// Cliente de rede (WebSocket) para multijogador na LAN.
export class Net {
  constructor() {
    this.ws = null; this.id = null; this.online = false;
    this.handlers = {};
  }
  on(type, f) { (this.handlers[type] ||= []).push(f); }
  emit(type, m) { for (const f of this.handlers[type] || []) f(m); }

  connect(host, profile) {
    return new Promise((resolve, reject) => {
      const proto = location.protocol === 'https:' ? 'wss' : 'ws';
      const url = `${proto}://${host || location.host}/ws`;
      let ws;
      try { ws = new WebSocket(url); } catch (e) { return reject(e); }
      this.ws = ws;
      const timer = setTimeout(() => { ws.close(); reject(new Error('Tempo esgotado ao conectar em ' + url)); }, 6000);
      ws.onopen = () => ws.send(JSON.stringify({ type: 'hello', ...profile }));
      ws.onmessage = ev => {
        const m = JSON.parse(ev.data);
        if (m.type === 'welcome') {
          clearTimeout(timer);
          this.id = m.id; this.online = true;
          resolve(m);
        }
        this.emit(m.type, m);
      };
      ws.onerror = () => { clearTimeout(timer); reject(new Error('Não foi possível conectar em ' + url)); };
      ws.onclose = () => {
        const was = this.online;
        this.online = false; this.ws = null;
        if (was) this.emit('disconnect', {});
      };
    });
  }
  // transporte alternativo (Wi‑Fi direto): recebe as mensagens no lugar do WebSocket
  send(m) { if (this.transport) return this.transport.send(m); if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); }
  close() {
    if (this.transport) { const t = this.transport; this.transport = null; t.close(); const was = this.online; this.online = false; if (was) this.emit('disconnect', {}); return; }
    this.online = false; this.ws?.close();
  }
}
