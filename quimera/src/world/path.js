// Pathfinding A* na grade de tiles (8 vizinhos, sem cortar quinas) e linha de visão.
// Usa arrays tipados reaproveitados e um heap binário: sem lixo para o coletor durante o jogo.
import { isSolid } from './maps.js';

export class PathFinder {
  constructor(map) {
    this.map = map;
    const n = map.w * map.h;
    this.g = new Float32Array(n); this.f = new Float32Array(n);
    this.from = new Int32Array(n); this.mark = new Uint32Array(n); this.closed = new Uint32Array(n);
    this.heap = new Int32Array(n * 2); this.stamp = 0; this.lastExpanded = 0;
  }
  // linha de visão (anda na grade em passos de 0,25 tile)
  los(ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz), n = Math.ceil(d * 4);
    for (let i = 1; i < n; i++) { const t = i / n; if (isSolid(this.map, Math.floor(ax + dx * t), Math.floor(az + dz * t))) return false; }
    return true;
  }
  find(ax, az, bx, bz, maxNodes = 1500) {
    const m = this.map, W = m.w;
    const s = Math.floor(az) * W + Math.floor(ax), t = Math.floor(bz) * W + Math.floor(bx);
    if (s === t) return [];
    if (isSolid(m, Math.floor(bx), Math.floor(bz))) return null;
    const st = ++this.stamp;
    const tx = t % W, tz = (t / W) | 0;
    const hfn = i => { const x = i % W, z = (i / W) | 0, dx = Math.abs(x - tx), dz = Math.abs(z - tz); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
    let hn = 0;
    const heap = this.heap, f = this.f, g = this.g;
    const push = i => { let k = hn++; heap[k] = i; while (k > 0) { const p = (k - 1) >> 1; if (f[heap[p]] <= f[heap[k]]) break; const tmp = heap[p]; heap[p] = heap[k]; heap[k] = tmp; k = p; } };
    const pop = () => { const top = heap[0]; heap[0] = heap[--hn]; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let mn = k; if (l < hn && f[heap[l]] < f[heap[mn]]) mn = l; if (r < hn && f[heap[r]] < f[heap[mn]]) mn = r; if (mn === k) break; const tmp = heap[mn]; heap[mn] = heap[k]; heap[k] = tmp; k = mn; } return top; };
    g[s] = 0; f[s] = hfn(s); this.mark[s] = st; this.from[s] = -1; push(s);
    let expanded = 0;
    while (hn > 0 && expanded < maxNodes) {
      const cur = pop();
      if (this.closed[cur] === st) continue;
      this.closed[cur] = st; expanded++;
      if (cur === t) break;
      const cx = cur % W, cz = (cur / W) | 0;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const nx = cx + dx, nz = cz + dz;
        if (isSolid(m, nx, nz)) continue;
        if (dx && dz && (isSolid(m, cx + dx, cz) || isSolid(m, cx, cz + dz))) continue; // não corta quinas
        const ni = nz * W + nx, ng = g[cur] + (dx && dz ? 1.414 : 1);
        if (this.mark[ni] === st && ng >= g[ni]) continue;
        this.mark[ni] = st; g[ni] = ng; f[ni] = ng + hfn(ni); this.from[ni] = cur; push(ni);
      }
    }
    this.lastExpanded = expanded;
    if (this.closed[t] !== st) return null;
    const path = [];
    for (let i = t; i !== s && i !== -1; i = this.from[i]) path.push({ x: (i % W) + 0.5, z: ((i / W) | 0) + 0.5 });
    path.reverse();
    // suaviza: pula pontos com linha de visão direta
    const out = []; let ax2 = ax, az2 = az;
    for (let i = 0; i < path.length; i++) {
      const nxt = path[i + 1];
      if (nxt && this.los(ax2, az2, nxt.x, nxt.z)) continue;
      out.push(path[i]); ax2 = path[i].x; az2 = path[i].z;
    }
    return out;
  }
}
