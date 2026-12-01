// Criaturas montadas com "bolas" e "linhas" em 3D (x = direita, y = cima, z = frente).
// Para cada uma das 8 direções as partes são giradas, projetadas e ordenadas por profundidade,
// então o mesmo modelo gera todos os sprites de direção.
import { OUT, shade } from './character.js';

const r1 = v => Math.round(v * 10) / 10;

function project(parts, dir, cx, base, tilt = 0.28) {
  const a = dir * Math.PI / 4, ca = Math.cos(a), sa = Math.sin(a);
  const P = (x, y, z) => ({ X: cx + (-x * ca + z * sa), Y: base - y + (x * sa + z * ca) * tilt, D: x * sa + z * ca });
  const items = [];
  for (const p of parts) {
    if (p.t === 'ball') {
      const q = P(p.x, p.y, p.z);
      // olhos e detalhes só aparecem se estiverem virados para a câmera
      if (p.face) { const n = P(p.face[0], 0, p.face[2]); if (n.D - P(0, 0, 0).D < p.faceMin) continue; }
      items.push({ d: q.D + (p.dz || 0), s: `<ellipse cx="${r1(q.X)}" cy="${r1(q.Y)}" rx="${p.rx}" ry="${p.ry}" fill="${p.c}"${p.ns ? '' : ` stroke="${OUT}" stroke-width="${p.sw ?? 3}"`}/>` });
    } else if (p.t === 'line') {
      const q1 = P(...p.a), q2 = P(...p.b);
      const ln = (w, c) => `<line x1="${r1(q1.X)}" y1="${r1(q1.Y)}" x2="${r1(q2.X)}" y2="${r1(q2.Y)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
      items.push({ d: (q1.D + q2.D) / 2 + (p.dz || 0), s: ln(p.w + 5, OUT) + ln(p.w, p.c) });
    }
  }
  items.sort((p, q) => p.d - q.d);
  return items.map(i => i.s).join('');
}

// ---------- mob: Pompom (bichinho redondo com chifrinho) ----------
export const MOB_COLORS = { body: '#f2b45a', belly: '#fff0d0', horn: '#f4f0e6', dark: '#2b2735', cheek: '#f28a9a' };
export function mobParts(frame, look = MOB_COLORS) {
  const sq = frame === 1 ? 1.12 : frame === 2 ? 0.86 : 1; // amassa e estica no pulo
  const up = frame === 2 ? 8 : 0;
  const B = look.body;
  const parts = [
    // patinhas
    ...[[-12, 10], [12, 10], [-12, -8], [12, -8]].map(([x, z]) => ({ t: 'ball', x, y: 4 + up * 0.3, z, rx: 7, ry: 5, c: shade(B, 0.8) })),
    { t: 'ball', x: 0, y: 26 + up, z: 0, rx: 30 * sq, ry: 24 / sq, c: B },
    { t: 'ball', x: 0, y: 22 + up, z: 16, rx: 17 * sq, ry: 14 / sq, c: look.belly, face: [0, 0, 1], faceMin: 0.2, dz: 30, sw: 2 },
    // orelhas
    { t: 'ball', x: -16, y: 48 + up, z: -4, rx: 8, ry: 12, c: B },
    { t: 'ball', x: 16, y: 48 + up, z: -4, rx: 8, ry: 12, c: B },
    // chifrinho
    { t: 'line', a: [0, 44 + up, 6], b: [0, 60 + up, 10], w: 5, c: look.horn },
    // rabinho
    { t: 'ball', x: 0, y: 22 + up, z: -28, rx: 8, ry: 8, c: look.belly },
    // olhos e bochechas (só de frente)
    { t: 'ball', x: -10, y: 34 + up, z: 24, rx: 3.6, ry: 5, c: look.dark, ns: 1, face: [-0.3, 0, 1], faceMin: 0.25, dz: 40 },
    { t: 'ball', x: 10, y: 34 + up, z: 24, rx: 3.6, ry: 5, c: look.dark, ns: 1, face: [0.3, 0, 1], faceMin: 0.25, dz: 40 },
    { t: 'ball', x: -16, y: 27 + up, z: 22, rx: 4.5, ry: 2.6, c: look.cheek, ns: 1, face: [-0.6, 0, 1], faceMin: 0.25, dz: 40 },
    { t: 'ball', x: 16, y: 27 + up, z: 22, rx: 4.5, ry: 2.6, c: look.cheek, ns: 1, face: [0.6, 0, 1], faceMin: 0.25, dz: 40 },
    { t: 'ball', x: 0, y: 29 + up, z: 28, rx: 2.6, ry: 2, c: look.dark, ns: 1, face: [0, 0, 1], faceMin: 0.3, dz: 41 },
  ];
  return parts;
}
export const MOB_VB = { w: 100, h: 100, cx: 50, base: 88, worldH: 1.0 };
export const mobSvg = (dir, frame, colors) => project(mobParts(frame, colors), dir, MOB_VB.cx, MOB_VB.base);

// ---------- chefe: Javali-Rocha ----------
export const BOSS_COLORS = { body: '#8a6a5a', plate: '#9aa0a8', snout: '#d89a8a', tusk: '#f4efe0', eye: '#e0463a', dark: '#2b2735', mane: '#5a4038' };
// frame 0/1 andando, 2 = cabeça baixa com as presas enterradas (preso no chão), 3 = rugindo
export function bossParts(frame, C = BOSS_COLORS) {
  const step = frame === 1 ? 6 : 0;
  const down = frame === 2, roar = frame === 3;
  const hy = down ? 40 : roar ? 92 : 78, hz = down ? 62 : 58;
  const parts = [
    // pernas
    ...[[-32, 34, step], [32, 34, -step], [-30, -34, -step], [30, -34, step]].map(([x, z, s]) => ({ t: 'ball', x, y: 16, z: z + s, rx: 14, ry: 18, c: shade(C.body, 0.75) })),
    // corpo
    { t: 'ball', x: 0, y: 70, z: -6, rx: 62, ry: 50, c: C.body },
    // placas de pedra nas costas
    ...[[-20, 112, -20], [8, 120, -6], [-4, 116, 16], [24, 108, -26], [-30, 102, 6]].map(([x, y, z]) => ({ t: 'ball', x, y, z, rx: 14, ry: 11, c: C.plate, dz: -5 })),
    // crina
    { t: 'ball', x: 0, y: 100, z: 30, rx: 30, ry: 18, c: C.mane },
    // cabeça
    { t: 'ball', x: 0, y: hy, z: hz, rx: 34, ry: 30, c: C.body, dz: 5 },
    { t: 'ball', x: 0, y: hy - 8, z: hz + 26, rx: 18, ry: 13, c: C.snout, dz: 15, face: [0, 0, 1], faceMin: -0.3 },
    // narinas
    { t: 'ball', x: -6, y: hy - 8, z: hz + 40, rx: 3, ry: 4, c: C.dark, ns: 1, face: [0, 0, 1], faceMin: 0.3, dz: 20 },
    { t: 'ball', x: 6, y: hy - 8, z: hz + 40, rx: 3, ry: 4, c: C.dark, ns: 1, face: [0, 0, 1], faceMin: 0.3, dz: 20 },
    // olhos vermelhos
    { t: 'ball', x: -16, y: hy + 10, z: hz + 20, rx: 5, ry: 4, c: C.eye, sw: 2, face: [-0.5, 0, 1], faceMin: 0.15, dz: 16 },
    { t: 'ball', x: 16, y: hy + 10, z: hz + 20, rx: 5, ry: 4, c: C.eye, sw: 2, face: [0.5, 0, 1], faceMin: 0.15, dz: 16 },
    // orelhas
    { t: 'ball', x: -28, y: hy + 26, z: hz - 6, rx: 10, ry: 13, c: shade(C.body, 0.85) },
    { t: 'ball', x: 28, y: hy + 26, z: hz - 6, rx: 10, ry: 13, c: shade(C.body, 0.85) },
    // presas
    { t: 'line', a: [-16, hy - 14, hz + 22], b: [-24, down ? hy - 44 : hy + 6, hz + 44], w: 8, c: C.tusk, dz: 25 },
    { t: 'line', a: [16, hy - 14, hz + 22], b: [24, down ? hy - 44 : hy + 6, hz + 44], w: 8, c: C.tusk, dz: 25 },
    // rabo
    { t: 'line', a: [0, 80, -64], b: [0, 96, -78], w: 5, c: C.mane },
  ];
  return parts;
}
export const BOSS_VB = { w: 240, h: 220, cx: 120, base: 196, worldH: 2.6 };
export const bossSvg = (dir, frame, colors) => project(bossParts(frame, colors), dir, BOSS_VB.cx, BOSS_VB.base, 0.22);
