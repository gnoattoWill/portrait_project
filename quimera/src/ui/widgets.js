// Widgets compartilhados. O principal é o "medidor de volume": uma fileira de barrinhas que sobem
// da esquerda para a direita (verde → amarelo → vermelho). Arraste ou toque para escolher o valor.
import { h, clamp } from '../core/util.js';

const fmt = (v, step) => { const d = step >= 1 ? 0 : step >= 0.1 ? 1 : 2; return Number(v).toFixed(d); };

export function meter({ label, value, min, max, step = 0.01, onChange, note, segs = 20, hint }) {
  const bars = h('div.mbars');
  for (let i = 0; i < segs; i++) bars.append(h('i', { style: { height: (30 + 70 * i / (segs - 1)) + '%' } }));
  const val = h('b.mval');
  const noteEl = h('small.mnote');
  const el = h('div.meter', h('div.mhead', h('span.mlabel', label), val), bars, noteEl);
  let v = value;
  const set = (nv, fire) => {
    nv = clamp(Math.round((nv - min) / step) * step + min, min, max);
    v = +nv.toFixed(6);
    const f = (v - min) / (max - min || 1), lit = Math.round(f * segs);
    [...bars.children].forEach((b, i) => { b.className = i < lit ? (i < segs * 0.6 ? 'g' : i < segs * 0.85 ? 'y' : 'r') : ''; });
    val.textContent = fmt(v, step);
    if (fire && onChange) onChange(v);
  };
  const fromX = x => { const r = bars.getBoundingClientRect(); return min + clamp((x - r.left) / r.width, 0, 1) * (max - min); };
  let drag = false;
  bars.addEventListener('pointerdown', e => { drag = true; try { bars.setPointerCapture(e.pointerId); } catch { /* */ } set(fromX(e.clientX), true); e.stopPropagation(); });
  bars.addEventListener('pointermove', e => { if (drag) { set(fromX(e.clientX), true); e.stopPropagation(); } });
  bars.addEventListener('pointerup', () => { drag = false; });
  bars.addEventListener('pointercancel', () => { drag = false; });
  // botões finos de - e +
  el.querySelector('.mhead').append(
    h('button.mstep', { on: { click: e => { e.stopPropagation(); set(v - step, true); } } }, '−'),
    h('button.mstep', { on: { click: e => { e.stopPropagation(); set(v + step, true); } } }, '+'));
  el.setNote = t => { noteEl.textContent = t || ''; noteEl.style.display = t ? '' : 'none'; };
  el.setNote(note);
  if (hint) el.title = hint;
  el.set = x => set(x, false);
  set(value, false);
  return el;
}

export function toggle({ label, value, onChange, note }) {
  const sw = h('button.toggle' + (value ? '.on' : ''), h('i'));
  const noteEl = h('small.mnote');
  const el = h('div.meter.tog', h('div.mhead', h('span.mlabel', label), sw), noteEl);
  let v = !!value;
  sw.addEventListener('click', () => { v = !v; sw.classList.toggle('on', v); onChange && onChange(v); });
  el.setNote = t => { noteEl.textContent = t || ''; noteEl.style.display = t ? '' : 'none'; };
  el.setNote(note);
  return el;
}

export function modal(root, title, body, { onClose, wide } = {}) {
  const close = () => { wrap.remove(); onClose && onClose(); };
  const card = h('div.popup.card' + (wide ? '.wide' : ''), h('div.ptitle', h('b', title), h('button.x', { on: { click: close } }, '✕')), body);
  const wrap = h('div.modal', card);
  wrap.addEventListener('pointerdown', e => { if (e.target === wrap) close(); });
  root.append(wrap);
  return { close, card };
}
