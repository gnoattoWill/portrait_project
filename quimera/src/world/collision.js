// Colisão de círculo contra a grade (células sólidas). Separada por eixo para deslizar nas paredes.
// O custo é constante: só olha as células que o círculo toca (sem O(n²)).
export function circleHitsMap(map, x, y, r) {
  const i0 = Math.floor(x - r), i1 = Math.floor(x + r), j0 = Math.floor(y - r), j1 = Math.floor(y + r);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    if (!map.isSolid(i, j)) continue;
    const nx = x < i ? i : x > i + 1 ? i + 1 : x, ny = y < j ? j : y > j + 1 ? j + 1 : y;
    const dx = x - nx, dy = y - ny;
    if (dx * dx + dy * dy < r * r) return true;
  }
  return false;
}

// move a entidade (x, y, r) por (dx, dy); devolve true se bateu em algo
export function moveCircle(map, e, dx, dy) {
  let hit = false;
  // passos menores que o raio (investidas rápidas não atravessam paredes)
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / (e.r * 0.8)));
  const sx = dx / n, sy = dy / n;
  for (let k = 0; k < n; k++) {
    if (sx) { e.x += sx; if (circleHitsMap(map, e.x, e.y, e.r)) { e.x -= sx; hit = true; } }
    if (sy) { e.y += sy; if (circleHitsMap(map, e.x, e.y, e.r)) { e.y -= sy; hit = true; } }
  }
  return hit;
}

// há caminho reto livre entre dois pontos? (linha de visão dos inimigos e projéteis)
export function lineFree(map, ax, ay, bx, by) {
  const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / 0.4);
  for (let k = 1; k < n; k++) { const t = k / n; if (map.isSolid(Math.floor(ax + (bx - ax) * t), Math.floor(ay + (by - ay) * t))) return false; }
  return true;
}
