// Física simples para celular: corpos circulares no plano (x, z) com altura (y) e gravidade.
// - colisão contra a grade de tiles sólidos e contra colisores redondos dos objetos (pedras, arbustos...)
// - separação entre corpos ponderada pela massa (corpos rígidos: caixas podem ser empurradas)
// - velocidade externa (empurrões) com atrito e quique nas paredes (restituição)
import { CFG } from '../core/config.js';
import { isSolid } from './maps.js';

export function makeBody(x, z, r, mass = 1) {
  return { x, z, y: 0, vx: 0, vz: 0, vy: 0, mx: 0, mz: 0, r, mass, px: x, pz: z, py: 0, solid: true, onGround: true, hitWall: false };
}

export class Physics {
  constructor(map) {
    this.map = map;
    // índice dos colisores redondos por tile
    this.cols = new Map();
    for (const p of map.props) if (p.r > 0 && !p.decor) {
      const k = Math.floor(p.z) * map.w + Math.floor(p.x);
      if (!this.cols.has(k)) this.cols.set(k, []);
      this.cols.get(k).push(p);
    }
    this.bodies = [];
  }
  add(b) { this.bodies.push(b); return b; }
  remove(b) { const i = this.bodies.indexOf(b); if (i >= 0) this.bodies.splice(i, 1); }

  step(dt) {
    const P = CFG.fisica, bodies = this.bodies;
    for (const b of bodies) {
      b.px = b.x; b.pz = b.z; b.py = b.y;
      // gravidade
      if (b.y > 0 || b.vy > 0) {
        b.vy -= P.gravity * dt; b.y += b.vy * dt;
        if (b.y <= 0) { b.y = 0; b.vy = Math.abs(b.vy) > 3 ? -b.vy * P.restitution : 0; }
      }
      b.onGround = b.y <= 0.001;
      // atrito na velocidade externa (mais forte no chão)
      const fr = Math.exp(-(b.onGround ? P.friction : P.friction * 0.15) * dt);
      b.vx *= fr; b.vz *= fr;
      if (Math.abs(b.vx) < 0.01) b.vx = 0; if (Math.abs(b.vz) < 0.01) b.vz = 0;
      b.x += (b.mx + b.vx) * dt; b.z += (b.mz + b.vz) * dt;
    }
    for (let it = 0; it < P.solidIter; it++) {
      // corpo × corpo
      for (let i = 0; i < bodies.length; i++) {
        const a = bodies[i]; if (!a.solid) continue;
        for (let j = i + 1; j < bodies.length; j++) {
          const b = bodies[j]; if (!b.solid) continue;
          const dx = b.x - a.x, dz = b.z - a.z, rr = a.r + b.r, d2 = dx * dx + dz * dz;
          if (d2 >= rr * rr || d2 < 1e-8) continue;
          const d = Math.sqrt(d2), o = (rr - d) * P.separation, nx = dx / d, nz = dz / d;
          const ia = a.fixed ? 0 : 1 / a.mass, ib = b.fixed ? 0 : 1 / b.mass, s = ia + ib;
          if (!s) continue;
          a.x -= nx * o * ia / s; a.z -= nz * o * ia / s;
          b.x += nx * o * ib / s; b.z += nz * o * ib / s;
        }
      }
      for (const b of bodies) this.collideWorld(b);
    }
  }

  collideWorld(b) {
    const map = this.map, r = b.r;
    b.hitWall = false;
    const x0 = Math.floor(b.x - r - 1), x1 = Math.floor(b.x + r + 1), z0 = Math.floor(b.z - r - 1), z1 = Math.floor(b.z + r + 1);
    for (let tz = z0; tz <= z1; tz++) for (let tx = x0; tx <= x1; tx++) {
      if (isSolid(map, tx, tz)) {
        const cx = Math.max(tx, Math.min(b.x, tx + 1)), cz = Math.max(tz, Math.min(b.z, tz + 1));
        const dx = b.x - cx, dz = b.z - cz, d2 = dx * dx + dz * dz;
        if (d2 < r * r) {
          if (d2 > 1e-8) { const d = Math.sqrt(d2); this.pushOut(b, dx / d, dz / d, r - d); }
          else { b.x = b.px; b.z = b.pz; }
        }
      }
      const list = this.cols.get(tz * map.w + tx);
      if (list) for (const p of list) {
        const dx = b.x - p.x, dz = b.z - p.z, rr = r + p.r, d2 = dx * dx + dz * dz;
        if (d2 < rr * rr && d2 > 1e-8) { const d = Math.sqrt(d2); this.pushOut(b, dx / d, dz / d, rr - d); }
      }
    }
  }
  pushOut(b, nx, nz, o) {
    b.x += nx * o; b.z += nz * o; b.hitWall = true;
    // quique da velocidade externa contra a parede
    const vn = b.vx * nx + b.vz * nz;
    if (vn < 0) { const k = 1 + CFG.fisica.restitution; b.vx -= k * vn * nx; b.vz -= k * vn * nz; }
  }
  // empurrão (impulso) num corpo
  impulse(b, nx, nz, force, up = 0) { b.vx += nx * force / b.mass; b.vz += nz * force / b.mass; if (up) { b.vy = up; b.y = Math.max(b.y, 0.001); } }
}
