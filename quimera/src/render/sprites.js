// Gerenciador de recursos dos sprites: transforma SVG em bitmap (canvas) uma vez e guarda em cache.
// O desenho do jogo só usa drawImage de bitmaps prontos, que é o caminho mais rápido em celulares fracos.
import { CFG } from '../core/config.js';
import { charSvg, VB_W, VB_H, FEET_Y } from '../art/character.js';
import { mobSvg, MOB_VB, bossSvg, BOSS_VB } from '../art/creatures.js';
import { PROPS } from '../art/props.js';

export const PX_PER_UNIT = 110; // resolução base: pixels do bitmap por unidade do mundo

export class SpriteCache {
  constructor() { this.map = new Map(); this.pending = 0; this.loaded = 0; this.failed = 0; this.version = 0; }
  // devolve a entrada (pode ainda não estar pronta: entry.canvas === null)
  bake(key, svg, vbW, vbH, worldH, ax, ay) {
    let e = this.map.get(key);
    if (e) { e.used = performance.now(); return e; }
    const k = (PX_PER_UNIT * CFG.sprites.bakeRes * worldH) / vbH;
    const w = Math.max(2, Math.ceil(vbW * k)), hh = Math.max(2, Math.ceil(vbH * k));
    e = { key, canvas: null, w, h: hh, vbW, vbH, worldH, ax: ax / vbW, ay: ay / vbH, used: performance.now(), bytes: w * hh * 4, promise: null };
    this.map.set(key, e);
    this.pending++;
    const img = new Image();
    e.promise = new Promise(res => {
      img.onload = () => {
        const c = document.createElement('canvas'); c.width = w; c.height = hh;
        c.getContext('2d').drawImage(img, 0, 0, w, hh);
        e.canvas = c; this.pending--; this.loaded++; res(e);
      };
      img.onerror = () => { this.pending--; this.failed++; res(e); };
    });
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.startsWith('<svg') ? svg : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vbW} ${vbH}">${svg}</svg>`);
    this.evict();
    return e;
  }
  evict() {
    const max = CFG.recursos.maxCache;
    if (this.map.size <= max) return;
    const arr = [...this.map.values()].sort((a, b) => a.used - b.used);
    for (let i = 0; i < arr.length - max; i++) this.map.delete(arr[i].key);
  }
  clear() { this.map.clear(); this.version++; }
  totalBytes() { let b = 0; for (const e of this.map.values()) b += e.canvas ? e.bytes : 0; return b; }
  whenReady(entries) { return Promise.all(entries.map(e => e.promise)); }

  // ---- atalhos ----
  char(id, look, dir, frame, gear, arms = false) {
    return this.bake(`char:${id}:${dir}:${frame}:${gear}:${arms ? 1 : 0}`, charSvg(look, dir, { frame, gear, arms, ow: CFG.sprites.outline }), VB_W, VB_H, 1.6, 60, FEET_Y);
  }
  charTalk(id, look, dir) {
    return this.bake(`char:${id}:${dir}:talk`, charSvg(look, dir, { frame: 0, gear: 'none', talk: true, arms: true, ow: CFG.sprites.outline }), VB_W, VB_H, 1.6, 60, FEET_Y);
  }
  mob(dir, frame) { return this.bake(`mob:${dir}:${frame}`, mobSvg(dir, frame), MOB_VB.w, MOB_VB.h, MOB_VB.worldH, MOB_VB.cx, MOB_VB.base); }
  boss(dir, frame) { return this.bake(`boss:${dir}:${frame}`, bossSvg(dir, frame), BOSS_VB.w, BOSS_VB.h, BOSS_VB.worldH, BOSS_VB.cx, BOSS_VB.base); }
  prop(name) {
    const p = PROPS[name];
    const ov = CFG.sprites.overrides && CFG.sprites.overrides[name];
    return this.bake(`prop:${name}:${ov ? ov.length : 0}`, ov || p.svg, p.w, p.h, p.worldH, p.ax, p.ay);
  }
}
