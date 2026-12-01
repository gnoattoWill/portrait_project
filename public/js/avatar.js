// Personagens (jogador local e remotos) + física de movimento 360°.
import * as THREE from 'three';
import { curved, bendPoint, unbendPoint, curveUniforms } from './curve.js';
import { svgCanvas, canvasTexture, drawEntry, entryAspect, hueCanvas } from './textures.js';
import { lookSvg, normalizeLook, handSvg, torsoShape, torsoKey, sleeveOf, EXPRESSIONS } from './character.js';
import { shadowTexture } from './renderer.js';
import { settings } from './settings.js';
import { SHIELD_SVG } from './items.js';

const texCache = new Map();
function avatarTextures(look, hue = 0) {
  const R = Math.max(1, Math.min(3, +settings.charRes || 2)), TW = Math.round(128 * R), TH = Math.round(192 * R); // resolução do desenho do corpo
  const key = JSON.stringify(normalizeLook(look)) + '|' + hue + '|' + torsoKey() + '|' + R; // o corpo vem das configurações
  const T = c => canvasTexture(hueCanvas(c, hue));
  if (texCache.has(key)) return texCache.get(key);
  // corpo sem rosto/mãos + rosto e mão como camadas separadas (seguem a arma)
  // 5 direções desenhadas (0 frente … 4 costas; as outras 3 são espelhadas) × 3 quadros de passo
  const set = { dirs: [[], [], [], [], []], faces: [{}, {}, {}], face: null, hand: null, ready: null };
  set.front = set.dirs[0]; set.back = set.dirs[4];
  const P = normalizeLook(look);
  const dot = c => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><circle cx="8" cy="8" r="7.5" fill="${c}"/></svg>`;
  set.ready = Promise.all([
    ...[0, 1, 2].flatMap(f => [0, 1, 2, 3, 4].map(d => svgCanvas(lookSvg(look, f, d, 'body'), TW, TH).then(c => { set.dirs[d][f] = T(c); }))),
    ...[0, 1, 2].flatMap(d => [['n', {}], ['blink', { blink: true }], ['talk', { talk: true }]].map(([k, o]) => svgCanvas(lookSvg(look, 0, d, 'face', o), TW, TH).then(c => { set.faces[d][k] = T(c); if (d === 0 && k === 'n') set.face = set.faces[0].n; }))),
    svgCanvas(dot(P.skin), 32, 32).then(c => { set.armSkin = T(c); }),
    svgCanvas(dot('#24323a'), 32, 32).then(c => { set.armLine = T(c); }),
    svgCanvas(dot(P.shirtColor), 32, 32).then(c => { set.armSleeve = T(c); }),
    svgCanvas(lookSvg(look, 0, false, 'pain'), TW, TH).then(c => { set.pain = T(c); }),
    svgCanvas(lookSvg(look, 0, false, 'dead'), TW, TH).then(c => { set.dead = T(c); }),
    svgCanvas(handSvg(look), 32, 32).then(c => { set.hand = T(c); }),
  ]);
  // expressões: geradas na primeira vez que aparecem (3 direções × expressão)
  set.exprs = {};
  set.expr = (name, d) => {
    const k = name + d;
    if (!(k in set.exprs)) { set.exprs[k] = null; svgCanvas(lookSvg(look, 0, d, 'face', { expr: name }), TW, TH).then(c => { set.exprs[k] = T(c); }); }
    return set.exprs[k];
  };
  texCache.set(key, set);
  return set;
}
const spriteCache = new Map();
function spriteTexture(entry, sheets, hue = 0) {
  const key = entry.id + '|' + (entry.svg || '').length + '|' + JSON.stringify(entry.sheet || '') + '|' + hue;
  if (spriteCache.has(key)) return spriteCache.get(key);
  const a = entryAspect(entry), W = a >= 1 ? 192 : 192 * a, H = a >= 1 ? 192 / a : 192;
  const set = { tex: null, blink: null, ready: drawEntry(entry, sheets, W, H).then(c => { set.tex = canvasTexture(hueCanvas(c, hue), { pixel: !!entry.sheet }); }) };
  // versão de olhos fechados (para piscar ao levar golpe): só para sprites em SVG
  // e de morto (olhos em X)
  for (const mode of ['blink', 'dead']) {
    const bs = entry.svg && !entry.sheet ? eyesSvg(entry.svg, mode) : null;
    if (bs && bs !== entry.svg) drawEntry({ ...entry, svg: bs }, sheets, W, H).then(c => { set[mode] = canvasTexture(hueCanvas(c, hue)); });
  }
  spriteCache.set(key, set);
  return set;
}

// fecha os olhos de um sprite SVG: olhos (círculos claros pequenos) viram um traço; pupilas somem
const EYE_FILLS = ['#fff', '#ffffff', '#f2e4c0', '#ffd27a', '#f2f2ee'];
function eyesSvg(svg, mode = 'blink') {
  const re = /<circle\s+cx="([-\d.]+)"\s+cy="([-\d.]+)"\s+r="([\d.]+)"\s+fill="([^"]+)"[^>]*\/>/g;
  const eyes = [];
  for (const m of svg.matchAll(re)) if (EYE_FILLS.includes(m[4].toLowerCase()) && +m[3] <= 7) eyes.push({ x: +m[1], y: +m[2], r: +m[3] });
  const line = mode === 'dead'
    ? (x, y, r) => { const k = Math.max(1.6, r * 0.95), w = Math.max(1.3, r * 0.4).toFixed(2); return `<path d="M${x - k} ${y - k}L${x + k} ${y + k}M${x + k} ${y - k}L${x - k} ${y + k}" stroke="#24323a" stroke-width="${w}" stroke-linecap="round"/>`; }
    : (x, y, r) => `<path d="M${x - r * 1.1} ${y}q${r * 1.1} ${r * 0.7} ${r * 2.2} 0" stroke="#24323a" stroke-width="${Math.max(1.3, r * 0.45).toFixed(2)}" fill="none" stroke-linecap="round"/>`;
  return svg.replace(re, (all, cx, cy, r, fill) => {
    cx = +cx; cy = +cy; r = +r; fill = fill.toLowerCase();
    if (EYE_FILLS.includes(fill) && r <= 7) return line(cx, cy, r);
    if (fill === '#24323a' && r <= 2.6) return eyes.some(e => Math.hypot(e.x - cx, e.y - cy) <= e.r) ? '' : line(cx, cy, r * 1.6);
    return all;
  });
}

const SPR_W = 0.95, SPR_H = 1.42;
const _qz = new THREE.Quaternion(), _zAxis = new THREE.Vector3(0, 0, 1);
const _eul = new THREE.Euler();
const ARM_SEG = 28; // segmentos da curva do braço (suave como o desenho do corpo)
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Vector3(), _r = new THREE.Vector3(), _t = new THREE.Vector3(), _h = new THREE.Vector3(), _m = new THREE.Vector3(), _n = new THREE.Vector3(), _bs = new THREE.Vector3(), _bh = new THREE.Vector3();
const HAND_Y = 0.66; // altura da mão que segura a arma
const unitGeo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
const shadowGeo = new THREE.PlaneGeometry(0.75, 0.5).rotateX(-Math.PI / 2);

let slashTex = null;
function slashTexture() {
  if (slashTex) return slashTex;
  slashTex = { tex: null };
  svgCanvas('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M8 70Q30 10 92 22Q46 30 20 78z" fill="#fff" opacity=".95"/><path d="M14 66Q36 22 80 24" stroke="#ffe680" stroke-width="5" fill="none" stroke-linecap="round"/></svg>', 128, 128).then(c => { slashTex.tex = canvasTexture(c); });
  return slashTex;
}

export class Avatar {
  static camPos = null; // posição da câmera (para desenhar a arma na frente do chão)
  static camQuat = null; // orientação da câmera (arma sempre de frente para ela)
  constructor(scene, { name = '', look = null, labels, sprite = null, sheets = null, hue = 0 } = {}) {
    this.scene = scene; this.hue = +hue || 0;
    this.group = new THREE.Group();
    this.mat = curved(new THREE.MeshBasicMaterial({ transparent: false, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.sprite = new THREE.Mesh(unitGeo, this.mat);
    this.sprite.frustumCulled = false;
    this.shadow = new THREE.Mesh(shadowGeo, curved(new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
    this.shadow.position.y = 0.02; this.shadow.frustumCulled = false;
    this.slashMat = curved(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0 }));
    this.slash = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), this.slashMat);
    this.slash.frustumCulled = false; this.slash.visible = false; this.slash.renderOrder = 6;
    // arma na mão: aponta sempre para onde o personagem olha
    this.weaponMat = curved(new THREE.MeshBasicMaterial({ alphaTest: 0.5, side: THREE.DoubleSide }));
    // espadas são seguradas pelo cabo (ponta de baixo); o arco, pelo meio
    this.wGeoHilt = new THREE.PlaneGeometry(0.24, 0.7).translate(0, 0.27, 0);
    this.wGeoMid = new THREE.PlaneGeometry(0.24, 0.7);
    this.weapon = new THREE.Mesh(this.wGeoHilt, this.weaponMat);
    this.weapon.frustumCulled = false; this.weapon.visible = false;
    this.swingArc = Math.PI * 100 / 180; this.swingDur = 0.26; this.swingBase = 0; this.swingProgress = 0;
    // rosto (filho do sprite) e mãos: camadas que acompanham a arma
    this.faceMat = curved(new THREE.MeshBasicMaterial({ alphaTest: 0.5, side: THREE.DoubleSide }));
    this.face = new THREE.Mesh(unitGeo, this.faceMat);
    this.face.frustumCulled = false; this.face.visible = false;
    this.sprite.add(this.face);
    this.handMat = curved(new THREE.MeshBasicMaterial({ alphaTest: 0.5, side: THREE.DoubleSide }));
    const handGeo = new THREE.PlaneGeometry(0.15, 0.15);
    this.hands = [new THREE.Mesh(handGeo, this.handMat), new THREE.Mesh(handGeo, this.handMat)];
    for (const hm of this.hands) { hm.frustumCulled = false; hm.visible = false; this.group.add(hm); }
    // braços: bolinhas do ombro até a mão (manga + pele)
    this.armSkinMat = curved(new THREE.MeshBasicMaterial({ alphaTest: 0.5, side: THREE.DoubleSide }));
    this.armSleeveMat = curved(new THREE.MeshBasicMaterial({ alphaTest: 0.5, side: THREE.DoubleSide }));
    // braços: uma faixa em parábola do ombro até a mão (contorno escuro atrás + cor na frente)
    this.armRibbonMat = curved(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    // contorno do braço: mesma profundidade do braço (empurrado para trás só no teste de profundidade), some nas pontas
    this.armLineMat = curved(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 }));
    this.arms = [0, 1].map(() => [0, 1].map(j => {
      const g = new THREE.BufferGeometry(), N = ARM_SEG + 1, cc = j === 0 ? 4 : 3; // contorno com alfa
      g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(N * 2 * 3), 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(N * 2 * cc), cc));
      const idx = []; for (let i = 0; i < ARM_SEG; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      g.setIndex(idx);
      const m = new THREE.Mesh(g, j === 0 ? this.armLineMat : this.armRibbonMat); m.frustumCulled = false; m.visible = false; this.group.add(m); return m;
    }));
    // linha da barra da manga (atravessa o braço onde a manga termina)
    for (const arm of this.arms) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(12).fill(0.14), 3));
      g.setIndex([0, 1, 2, 1, 3, 2]);
      const m = new THREE.Mesh(g, this.armRibbonMat); m.frustumCulled = false; m.visible = false; this.group.add(m); arm.push(m);
    }
    this.blinkCd = 2 + Math.random() * 3; this.blinkNow = 0; this.talkUntil = 0; this.dir8 = 0;
    this.wAng = 0; this.faceX = 0; this.faceY = 0;
    // malha do rastro (espaço do mundo)
    {
      const N = 20, geo = new THREE.BufferGeometry();
      const pos = new Float32Array(N * 2 * 6), col = new Float32Array(N * 2 * 8), idx = [];
      for (const off of [0, N * 2]) for (let i = 0; i < N - 1; i++) { const a = off + i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
      geo.setIndex(idx);
      const mesh = new THREE.Mesh(geo, curved(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })));
      mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.visible = false;
      scene.add(mesh);
      this.trail = { N, mesh, pos, col, fade: 0, prog: 0 };
    }
    this.group.add(this.sprite, this.shadow, this.slash, this.weapon);
    scene.add(this.group);
    this.x = 0; this.y = 0; this.z = 0; this.rot = 0; this.speed = 0;
    this.walkT = 0; this.flashT = 0; this.attackT = 0; this.hp = null; this.maxHp = null;
    this.w = SPR_W; this.h = SPR_H;
    this.label = null; this.bubble = null; this.hpBar = null;
    if (labels) {
      this.label = document.createElement('div');
      this.label.className = 'nametag';
      this.nameEl = document.createElement('span');
      this.label.appendChild(this.nameEl);
      labels.appendChild(this.label);
      this.bubble = document.createElement('div');
      this.bubble.className = 'bubble'; this.bubble.hidden = true;
      labels.appendChild(this.bubble);
    }
    if (sprite) this.setSprite(name, sprite, sheets); else this.setProfile(name, look);
  }

  setProfile(name, look) {
    this.name = name; this.look = normalizeLook(look); this.kind = 'person';
    this.w = SPR_W; this.h = SPR_H;
    this.tex = avatarTextures(this.look, this.hue); this._torso = torsoKey() + settings.charRes;
    this.tex.ready.then(() => {
      this.applyTex(true);
      this.faceMat.map = this.tex.face; this.faceMat.needsUpdate = true;
      this.handMat.map = this.tex.hand; this.handMat.needsUpdate = true;
      this.armSkinMat.map = this.tex.armSkin; this.armSkinMat.needsUpdate = true;
      this.armSleeveMat.map = this.tex.armSleeve; this.armSleeveMat.needsUpdate = true;
    });
    if (this.nameEl) this.nameEl.textContent = name;
  }

  setSprite(name, entry, sheets) {
    this.name = name; this.kind = 'creature';
    this.w = entry.w || 1; this.h = entry.h || 1;
    const st = spriteTexture(entry, sheets, this.hue);
    this.tex = null; this.spr = st;
    this.face.visible = false; for (const hm of this.hands) hm.visible = false;
    for (const arm of this.arms || []) for (const m of arm) m.visible = false;
    st.ready.then(() => { this.mat.map = st.tex; this.mat.needsUpdate = true; });
    if (this.nameEl) this.nameEl.textContent = name;
  }

  // corpo caído (pode ser pilhado): criaturas ficam de barriga pra cima, pessoas deitadas
  setCorpse(on) {
    this.corpse = on;
    this.group.visible = true;
    if (this.label) this.label.style.display = on ? 'none' : '';
    this.weapon.visible = !on && !!this.weaponKey;
    for (const hm of this.hands) hm.visible = false;
    this.face.visible = false;
    this.trail.mesh.visible = false;
    if (on) {
      this.facingBack = false; this.speed = 0; this.attackT = 0;
      this.applyTex(true);
      // cara de morto (olhos em X)
      const dead = settings.deadFace;
      if (this.kind === 'person' && this.tex?.dead && dead) { this.faceMat.map = this.tex.dead; this.faceMat.needsUpdate = true; this.face.visible = true; this.face.position.set(0, 0, 0.004); }
      if (this.spr) { const m = dead && this.spr.dead ? this.spr.dead : this.spr.tex; if (m) { this.mat.map = m; this.mat.needsUpdate = true; } }
      const k = this.kind === 'creature';
      this.sprite.rotation.set(0, 0, k ? Math.PI : Math.PI / 2);
      this.sprite.position.set(0, k ? this.h * 0.95 : 0.12, 0);
      this.sprite.scale.set(this.w, this.h, 1);
      this.mat.color.setRGB(0.62, 0.62, 0.62); this.faceMat.color.setRGB(0.62, 0.62, 0.62);
      this.shadow.scale.setScalar(Math.max(0.8, this.h / SPR_H * 1.4));
    } else {
      this.sprite.rotation.set(0, 0, 0); this.sprite.position.set(0, 0, 0);
      this.mat.color.setRGB(1, 1, 1);
    }
  }

  setHp(hp, max) {
    this.hp = hp; this.maxHp = max;
    if (!this.label) return;
    if (max == null) { this.hpBar?.remove(); this.hpBar = null; return; }
    if (!this.hpBar) { this.hpBar = document.createElement('i'); this.hpBar.className = 'hpbar'; this.hpBar.style.display = 'none'; this.hpBar.appendChild(document.createElement('b')); this.label.appendChild(this.hpBar); }
    this.hpBar.firstChild.style.width = Math.max(0, hp / max * 100) + '%';
  }

  showHp(on) {
    if (this.hpBar && this._hpOn !== on) { this._hpOn = on; this.hpBar.style.display = on ? '' : 'none'; }
  }

  say(text, ms = 3500) {
    if (text) this.talkUntil = performance.now() + Math.min(ms, 400 + String(text).length * 55); // mexe a boca enquanto fala
    if (!this.bubble) return;
    this.bubble.textContent = text; this.bubble.hidden = !text;
    clearTimeout(this._sayT);
    if (text) this._sayT = setTimeout(() => { this.bubble.hidden = true; }, ms);
  }

  flash() { this.flashT = 0.18; }
  // um braço: curva do ombro (na borda do corpo) até a mão, caindo um pouco no meio (cotovelo)
  // pontos de ancoragem: ombro direito/esquerdo (borda do corpo) e mão direita/esquerda (sem o "puxão" para a câmera)
  // Os ombros são pontos fixos no desenho (cantos de cima do tronco) levados pela mesma transformação
  // do corpo (balanço do passo, amassado, inclinação, recuo, sentar, estreitamento de lado): o braço nunca solta.
  computeAnchors(hw) {
    const c = Avatar.camPos, q = Avatar.camQuat;
    if (!c || !q) return null;
    const gp = this.group.position, A = this.anchors || (this.anchors = { shoulderR: new THREE.Vector3(), shoulderL: new THREE.Vector3(), handR: new THREE.Vector3(), handL: new THREE.Vector3() });
    const fwd = _v1.set(0, 0, -1).applyQuaternion(q);
    const sp = this.sprite; sp.updateMatrix();
    const T = torsoShape(), d = this.climbing ? 4 : settings.animDirs ? this.dir8 : (this.facingBack ? 4 : 0);
    const nar = d === 2 ? 0.8 : d === 1 ? 0.92 : 1; // de lado o desenho do corpo é mais estreito
    const u = Math.max(0, T.top / 2 - settings.armShoulderIn) * nar / 64, v = 1 - (T.y + settings.armShoulderDown) / 96;
    const sg = (Math.sign(sp.scale.x) || 1) * hw; // o ombro da mão da arma fica no lado hw da tela
    A.shoulderR.set(u * sg, v, 0).applyMatrix4(sp.matrix);
    A.shoulderL.set(-u * sg, v, 0).applyMatrix4(sp.matrix);
    // a mão é puxada para perto da câmera (para não entrar no chão) e a curvatura do mundo dobra mais o que
    // está perto da câmera: a ponta do braço é o ponto no plano do ombro que, depois de curvado, cai na
    // mesma linha de visão da mão curvada (senão a mão aparece solta, mais baixa que o braço)
    const Bs = bendPoint(_t.copy(A.shoulderR).add(gp), _bs), nH = _v3.copy(this.bodyN); // plano da folha do corpo
    const unpull = (hm, out) => {
      // plano em pé do corpo (a folha do personagem), passando pelo ombro: assim "atrás do tronco" fica atrás mesmo
      const Bh = bendPoint(_r.copy(hm.position).add(gp), _bh), ray = Bh.sub(c), den = ray.dot(nH);
      const t = den !== 0 ? _c.copy(Bs).sub(c).dot(nH) / den : 1;
      unbendPoint(_c.copy(c).addScaledVector(ray, t), out);
      return out.sub(gp);
    };
    unpull(this.hands[0], A.handR); unpull(this.hands[1], A.handL);
    return A;
  }
  // hw: lado da tela da mão da arma (hands[0]); a outra mão (hands[1]) fica do outro lado
  updateArms(hw) {
    const k = settings.handSize / 100;
    if (k !== 1) for (const hm of this.hands) hm.scale.multiplyScalar(k);
    // braços: parábola ligando cada ombro à sua mão
    const showArms = settings.animArms && !this.fallen && this.pose !== 'lie' && this.look;
    const A = this.computeAnchors(hw);
    if (A) {
      // camada de cada braço: de frente (sul) os dois na frente do tronco, de costas (norte) os dois atrás;
      // nas outras direções o braço do lado de longe passa atrás do tronco (virado para oeste é o direito,
      // para leste o esquerdo) e o de perto fica na frente
      const dd = this._dd ?? 0, weaponIsRight = this.look?.hand !== 'left', farRight = (this._side || 0) < 0;
      const layer = isRight => dd === 0 ? 1 : dd >= 3 ? -1 : (settings.armFarBehind && isRight === farRight ? -1 : 1); // de costas (inclusive diagonais): atrás do corpo e da cabeça
      // de frente e de lado (leste/oeste) a parábola é côncava para baixo (arco para cima)
      const arch = dd === 0 || dd === 2;
      const ov = (k, l) => settings[k] === 'front' ? 1 : settings[k] === 'back' ? -1 : l; // ordem das configurações
      this.updateArm(this.arms[0], A.shoulderR, A.handR, showArms && this.hands[0].visible, ov('ordArmWeapon', layer(weaponIsRight)), arch);
      this.updateArm(this.arms[1], A.shoulderL, A.handL, showArms && this.hands[1].visible, ov('ordArmOff', layer(!weaponIsRight)), arch);
      // marcadores dos pontos de ancoragem (para ajustar)
      if (settings.showAnchors && !this.anchorDots) {
        const g = new THREE.CircleGeometry(0.035, 10);
        this.anchorDots = ['#d8453a', '#3f8fa0', '#f08a3a', '#4fb6c2'].map(col => { const m = new THREE.Mesh(g, curved(new THREE.MeshBasicMaterial({ color: col, depthTest: false }))); m.renderOrder = 9; m.frustumCulled = false; this.group.add(m); return m; });
      }
      if (this.anchorDots) [A.shoulderR, A.shoulderL, A.handR, A.handL].forEach((v, i) => { const d = this.anchorDots[i]; d.visible = !!settings.showAnchors; d.position.copy(v); d.quaternion.copy(Avatar.camQuat); });
    }
  }
  // um braço: parábola do ombro até a mão, caindo um pouco no meio (cotovelo)
  // layer: 1 = na frente do tronco, -1 = atrás; arch: arco para cima (côncava para baixo) em vez de cair no meio
  updateArm(arm, S, H, show, layer = 1, arch = false) {
    const [line, fill, cuff] = arm;
    line.visible = fill.visible = !!show; cuff.visible = false;
    if (!show) return;
    const q = Avatar.camQuat;
    // tudo no plano em pé do corpo: fwd = direção horizontal da câmera (normal da folha); para cima no mundo
    // no plano da folha do corpo: fwd = normal da folha (para longe da câmera); para cima ao longo da folha
    const fwd = _v1.copy(this.bodyN), up = _v3.set(0, 1, 0).applyEuler(this.sprite.rotation);
    // ponto de controle: no meio, caído para baixo (parábola)
    const C = _m.copy(S).add(H).multiplyScalar(0.5).addScaledVector(up, arch ? settings.armArch : -settings.armSag);
    // distância até a câmera: de frente o braço fica na frente do corpo, de costas atrás dele.
    // O preenchimento fica sempre um pouco mais perto da câmera que o contorno (senão o contorno cobre o braço
    // e ele aparece todo escuro — era o que acontecia de frente).
    const base = layer < 0 ? -0.03 : 0.03;
    const P = this.look ? new THREE.Color(this.look.shirtColor) : null, K = new THREE.Color('#24323a'), Sk = new THREE.Color(this.look?.gloves || this.look?.skin || '#e0b48e');
    // contorno com a mesma grossura do traço do desenho do corpo (1,6 de 64 da largura do sprite)
    const stroke = 1.6 / 64 * (this.w || 0.95), sleeveL = sleeveOf(this.look?.shirt);
    // braço na frente com 'mesclar': o contorno fica atrás do tronco (só aparece fora dele) e o braço se funde ao corpo
    // contorno e braço na mesma profundidade (antes o contorno ia mais para trás e, com a câmera inclinada, ficava mais grosso em cima)
    const lineDz = layer > 0 && settings.armMerge ? -0.03 : base;
    for (const [m, w, dz] of [[line, settings.armWidth + stroke * 2, lineDz], [fill, settings.armWidth, base]]) {
      const pos = m.geometry.attributes.position.array, col = m.geometry.attributes.color.array;
      for (let i = 0; i <= ARM_SEG; i++) {
        const u = i / ARM_SEG, a = (1 - u) * (1 - u), b2 = 2 * (1 - u) * u, d = u * u;
        // sem contorno nas pontas (ombro e mão): a faixa escura afina até a largura do braço
        const tp = Math.min(1, Math.min(u, 1 - u) / Math.max(0.01, settings.armOutlineFade)), ww = w, al = tp * tp * (3 - 2 * tp); // mesma grossura; nas pontas fica transparente
        const px = S.x * a + C.x * b2 + H.x * d, py = S.y * a + C.y * b2 + H.y * d, pz = S.z * a + C.z * b2 + H.z * d;
        // tangente para a largura
        const tx = 2 * (1 - u) * (C.x - S.x) + 2 * u * (H.x - C.x), ty = 2 * (1 - u) * (C.y - S.y) + 2 * u * (H.y - C.y), tz = 2 * (1 - u) * (C.z - S.z) + 2 * u * (H.z - C.z);
        _n.set(ty * fwd.z - tz * fwd.y, tz * fwd.x - tx * fwd.z, tx * fwd.y - ty * fwd.x).normalize().multiplyScalar(ww / 2);
        const ox = fwd.x * dz, oy = fwd.y * dz, oz = fwd.z * dz; // pos - fwd·dz: dz > 0 aproxima da câmera
        pos.set([px + _n.x - ox, py + _n.y - oy, pz + _n.z - oz, px - _n.x - ox, py - _n.y - oy, pz - _n.z - oz], i * 6);
        const cc = m === line ? K : (u < sleeveL && P ? P : Sk);
        if (m === line) col.set([cc.r, cc.g, cc.b, al, cc.r, cc.g, cc.b, al], i * 8);
        else col.set([cc.r, cc.g, cc.b, cc.r, cc.g, cc.b], i * 6);
      }
      m.geometry.attributes.position.needsUpdate = true; m.geometry.attributes.color.needsUpdate = true;
    }
    // barra da manga: linha escura atravessada no ponto onde a manga acaba
    if (settings.armCuffLine && sleeveL > 0 && sleeveL < 1 && this.look?.shirt !== 'none') {
      const u = sleeveL, a = (1 - u) * (1 - u), b2 = 2 * (1 - u) * u, d = u * u;
      const px = S.x * a + C.x * b2 + H.x * d, py = S.y * a + C.y * b2 + H.y * d, pz = S.z * a + C.z * b2 + H.z * d;
      const t = _h.set(2 * (1 - u) * (C.x - S.x) + 2 * u * (H.x - C.x), 2 * (1 - u) * (C.y - S.y) + 2 * u * (H.y - C.y), 2 * (1 - u) * (C.z - S.z) + 2 * u * (H.z - C.z)).normalize();
      _n.crossVectors(t, fwd).normalize().multiplyScalar(-(settings.armWidth / 2 + stroke * 0.6));
      const hw2 = stroke / 2, dz = base + 0.01, ox = fwd.x * dz, oy = fwd.y * dz, oz = fwd.z * dz, pos = cuff.geometry.attributes.position.array;
      for (const [k, sn, st] of [[0, 1, -1], [1, -1, -1], [2, 1, 1], [3, -1, 1]]) pos.set([px + _n.x * sn + t.x * hw2 * st - ox, py + _n.y * sn + t.y * hw2 * st - oy, pz + _n.z * sn + t.z * hw2 * st - oz], k * 3);
      cuff.geometry.attributes.position.needsUpdate = true; cuff.visible = true;
    }
  }
  // emote: emoji grande em cima da cabeça + pulinho
  // expressão facial por alguns segundos (no lugar do emote); bichos sem rosto ganham o emoji no balão
  setExpression(name, secs = settings.emoteTime) {
    if (!EXPRESSIONS[name]) return;
    if (this.kind !== 'person') return this.emote(EXPRESSIONS[name].icon);
    this.expr = name; this.exprUntil = performance.now() + secs * 1000; this.hopT = 0.3;
    this.tex?.expr?.(name, 0);
  }
  emote(icon) {
    this.hopT = 0.4;
    if (!this.bubble) return;
    clearTimeout(this._sayT);
    this.bubble.textContent = icon; this.bubble.hidden = false; this.bubble.classList.add('emote');
    this._sayT = setTimeout(() => { this.bubble.hidden = true; this.bubble.classList.remove('emote'); }, settings.emoteTime * 1000);
  }

  // reação a dano: pisca de dor (olhos > <) e dá uma recuada para longe do golpe
  hurt(fromX, fromZ) {
    this.flash();
    if (settings.hurtBlink) this.blinkT = settings.hurtBlinkTime;
    if (!settings.hurtReact) return;
    const dx = this.x - fromX, dz = this.z - fromZ, d = Math.hypot(dx, dz) || 1;
    this.hurtT = this.hurtDur = 0.38; this.hurtDx = dx / d; this.hurtDz = dz / d;
  }

  // morte: cai de lado no lugar (e levanta ao renascer)
  fall(on) { this.fallen = on; this.fallT = 0; if (!on) { this.sprite.rotation.z = 0; } }

  // animação de usar item: o ícone aparece acima da cabeça e é "mordido" (comida),
  // gira (arma) ou brilha (chapéu); o corpo dá uma espremidinha
  playUse(kind, svg) {
    if (!this.useMesh) {
      this.useMat = curved(new THREE.MeshBasicMaterial({ alphaTest: 0.4, side: THREE.DoubleSide, transparent: true }));
      this.useMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), this.useMat);
      this.useMesh.frustumCulled = false; this.useMesh.renderOrder = 8;
      this.group.add(this.useMesh);
      this.crumbs = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.06), curved(new THREE.MeshBasicMaterial({ color: 0x7a5c3a, transparent: true }))); m.frustumCulled = false; this.group.add(m); return m; });
    }
    this.useKind = kind; this.useT = kind === 'food' ? 0.9 : 0.6; this.useDur = this.useT;
    this.useMesh.visible = false;
    svgCanvas(svg, 96, 96).then(c => { this.useMat.map = canvasTexture(c); this.useMat.needsUpdate = true; this.useMesh.visible = this.useT > 0; });
    for (const c of this.crumbs) { c.userData = { vx: (Math.random() - 0.5) * 1.2, vy: 0.6 + Math.random() * 0.8, t: -Math.random() * 0.4 }; c.visible = false; }
  }

  updateUse(dt, camYaw) {
    if (!(this.useT > 0)) return 1;
    this.useT -= dt;
    const t = 1 - Math.max(0, this.useT) / this.useDur; // 0 → 1
    const m = this.useMesh, h = this.h + 0.15;
    m.rotation.set(0, camYaw, 0);
    let squash = 1;
    if (this.useKind === 'food') {
      // sobe até a boca e é mordido 3 vezes (encolhe em degraus)
      const bite = Math.min(3, Math.floor(t * 4));
      const s = Math.max(0, 1 - bite * 0.3) * (1 + Math.sin(t * Math.PI * 8) * 0.06);
      m.position.set(0, this.h * 0.62 + Math.sin(Math.min(1, t * 3) * Math.PI / 2) * 0.1, 0.06);
      m.scale.setScalar(Math.max(0.05, s));
      squash = 1 + Math.sin(t * Math.PI * 8) * 0.04;
      for (const c of this.crumbs) {
        const u = c.userData; u.t += dt;
        if (u.t < 0 || t > 0.85) { c.visible = false; continue; }
        c.visible = true; c.rotation.set(0, camYaw, 0);
        c.position.set(u.vx * u.t, this.h * 0.6 + u.vy * u.t - 4 * u.t * u.t, 0.08);
      }
    } else if (this.useKind === 'weapon') {
      m.position.set(0, h + t * 0.25, 0.05); m.scale.setScalar(0.9); m.rotation.z = t * Math.PI * 2;
    } else {
      m.position.set(0, h + Math.sin(t * Math.PI) * 0.2, 0.05); m.scale.setScalar(0.8 + Math.sin(t * Math.PI * 3) * 0.15);
    }
    this.useMat.opacity = t > 0.8 ? (1 - t) / 0.2 : 1;
    if (this.useT <= 0) { m.visible = false; for (const c of this.crumbs) c.visible = false; }
    return squash;
  }
  // style: 'swing' (varre), 'swingBack' (varre ao contrário), 'thrust' (estocada), 'spin' (giro), 'punch'
  attack(dirRot, arc, style = 'swing') {
    this.style = style;
    this.swingDur = style === 'spin' ? 0.38 : style === 'thrust' ? 0.22 : 0.26;
    this.attackT = this.swingDur; if (arc) this.swingArc = arc; if (dirRot != null) this.rot = dirRot;
    this.swingBase = this.rot; this.swingProgress = 0;
    this.punchSide = !this.punchSide; // sem arma: alterna as mãos
  }

  // meta: { len, wid } tamanho da arma; offhand: 'shield' | 'sword' (2ª espada); twoHanded: as duas mãos no cabo
  setWeapon(svg, meta = {}) {
    this.wMeta = svg ? meta : {};
    this.setOffhand(svg ? meta.offhand : null);
    if (!svg) { this.weapon.visible = false; this.weaponKey = null; return; }
    if (this.weaponKey === svg) return;
    this.weaponKey = svg;
    svgCanvas(svg, 64, 192).then(c => {
      if (this.weaponKey !== svg) return;
      this.weaponMat.map = canvasTexture(c); this.weaponMat.needsUpdate = true; this.weapon.visible = true;
    });
  }

  // afasta a malha da câmera pela linha de visão (fica no mesmo lugar da tela; tamanho compensado)
  pushAlongRay(mesh, amt) {
    const c = Avatar.camPos; if (!c) return;
    const gp = this.group.position, px = gp.x + mesh.position.x, py = gp.y + mesh.position.y, pz = gp.z + mesh.position.z;
    const vx = px - c.x, vy = py - c.y, vz = pz - c.z, d = Math.hypot(vx, vy, vz); if (d < 0.5) return;
    mesh.position.x += vx / d * amt; mesh.position.y += vy / d * amt; mesh.position.z += vz / d * amt;
    mesh.scale.multiplyScalar((d + amt) / d);
  }
  // põe a malha na frente da folha do corpo (pelo menos d para perto da câmera)
  pullFront(mesh, d) {
    const n = this.bodyN; if (!n) return;
    const p = mesh.position, depth = p.x * n.x + (p.y - (this.sprite.position.y || 0)) * n.y + p.z * n.z;
    if (depth > -d) p.addScaledVector(n, -d - depth);
  }
  // põe a malha atrás da folha do corpo (pelo menos d para longe da câmera)
  pushBehind(mesh, d) {
    const n = this.bodyN; if (!n) return;
    const p = mesh.position, depth = p.x * n.x + (p.y - (this.sprite.position.y || 0)) * n.y + p.z * n.z;
    if (depth < d) p.addScaledVector(n, d - depth);
  }

  // Arma apontando para baixo atravessaria o chão (sumia). Puxamos a malha em direção à câmera
  // pela linha de visão: na tela ela fica no mesmo lugar e tamanho, mas fica na frente do chão.
  pullToCamera(mesh, extra = 0) {
    const c = Avatar.camPos; if (!c) return;
    const px = this.group.position.x + mesh.position.x, py = this.group.position.y + mesh.position.y, pz = this.group.position.z + mesh.position.z;
    const vx = c.x - px, vy = c.y - py, vz = c.z - pz, d = Math.hypot(vx, vy, vz);
    if (d < 1) return;
    const dl = Math.min(1.8, d * 0.35) + extra, k = dl / d;
    mesh.position.x += vx * k; mesh.position.y += vy * k; mesh.position.z += vz * k;
    mesh.scale.multiplyScalar((d - dl) / d);
  }

  // a arma fica de frente para a câmera (inclusive na inclinação): assim o tamanho na tela
  // é o mesmo apontando para cima, para baixo ou para os lados
  faceCamera(mesh, angle, camYaw) {
    const q = Avatar.camQuat;
    if (!q) { mesh.rotation.set(0, camYaw, angle); return; }
    _qz.setFromAxisAngle(_zAxis, angle);
    mesh.quaternion.copy(q).multiply(_qz);
  }

  setOffhand(kind) {
    if (this.offKind === kind) return;
    this.offKind = kind;
    if (!this.offMesh) {
      this.shieldMat = curved(new THREE.MeshBasicMaterial({ alphaTest: 0.5, side: THREE.DoubleSide }));
      this.shieldGeo = new THREE.PlaneGeometry(0.46, 0.46);
      this.offMesh = new THREE.Mesh(this.shieldGeo, this.shieldMat);
      this.offMesh.frustumCulled = false; this.offMesh.visible = false;
      this.group.add(this.offMesh);
    }
    this.offMesh.visible = false;
    if (kind === 'shield') {
      this.offMesh.geometry = this.shieldGeo; this.offMesh.material = this.shieldMat;
      if (!this.shieldMat.map) svgCanvas(SHIELD_SVG, 96, 96).then(c => { this.shieldMat.map = canvasTexture(c); this.shieldMat.needsUpdate = true; });
    } else if (kind === 'sword') { this.offMesh.geometry = this.wGeoHilt; this.offMesh.material = this.weaponMat; }
  }

  applyTex(force) {
    if (!this.tex) return;
    const d = this.climbing ? 4 : settings.animDirs ? this.dir8 : (this.facingBack ? 4 : 0);
    const dirSet = this.tex.dirs?.[d] || (this.facingBack ? this.tex.back : this.tex.front);
    const frame = this.speed > 0.2 || this.climbing ? (Math.floor(this.walkT * 2) % 2 ? 1 : 2) : 0;
    const t = dirSet[frame];
    if (t && (force || this.mat.map !== t)) { this.mat.map = t; this.mat.needsUpdate = true; }
  }

  // pose da arma num instante t (0..1) do golpe: ângulo no mundo e distância da mão
  poseAt(t) {
    const b = this.swingBase;
    switch (this.style) {
      case 'swingBack': return { wr: b + (t - 0.5) * this.swingArc, reach: 0.42 };
      case 'thrust': return { wr: b, reach: 0.25 + Math.sin(Math.min(1, t * 1.15) * Math.PI) * 0.6 };
      case 'spin': return { wr: b - (t - 0.5) * Math.PI * 2, reach: 0.45 };
      default: return { wr: b - (t - 0.5) * this.swingArc, reach: 0.42 };
    }
  }

  update(dt, camYaw, heightAt) {
    // py: altura controlada pela física (jogador); senão segue a superfície (chão ou plataforma)
    this.y = this.py != null ? this.py : heightAt ? heightAt(this.x, this.z, this.y) : 0;
    if (this.kind === 'person' && this.look && this._torso !== torsoKey() + settings.charRes) this.setProfile(this.name, this.look); // mudou o tronco nas configurações
    const moving = this.speed > 0.2 || this.climbing;
    const running = this.speed > settings.animRunAt;
    const bob = moving ? Math.abs(Math.sin(this.walkT * Math.PI)) * (this.kind === 'creature' ? 0.12 : 0.06) * settings.animWalkBob / 100 * (running ? settings.animRunBob / 100 : 1) : 0;
    this.walkT += dt * (1.4 + this.speed * 0.9) * settings.animFrameRate / 100 * (this.climbing ? 1.6 : 1);
    this.group.position.set(this.x, this.y, this.z);
    this.sprite.position.y = bob;
    this.sprite.rotation.order = 'YXZ';
    this.sprite.rotation.y = camYaw;
    // opção: folhas de frente para a câmera (inclinadas junto com ela) em vez de em pé
    const tilt = settings.spritesFaceCam ? -THREE.MathUtils.degToRad(settings.camPitch) : 0;
    this.sprite.rotation.x = tilt;
    this.bodyN = (this.bodyN || new THREE.Vector3()).set(0, 0, -1).applyEuler(_eul.set(tilt, camYaw, 0, 'YXZ')); // normal da folha, para longe da câmera
    const dx = Math.sin(this.rot), dz = Math.cos(this.rot);
    const toCam = dx * Math.sin(camYaw) + dz * Math.cos(camYaw);
    const side = dx * Math.cos(camYaw) - dz * Math.sin(camYaw);
    this.facingBack = toCam < -0.25;
    // direção em 8 setores (0 frente … 4 costas; esquerda/direita espelhadas)
    { const a = Math.atan2(Math.abs(side), toCam) * 180 / Math.PI; this.dir8 = a < 22.5 ? 0 : a < 67.5 ? 1 : a < 112.5 ? 2 : a < 157.5 ? 3 : 4; if (settings.animDirs) this.facingBack = this.dir8 >= 3; }
    let sx = side < -0.05 ? -1 : 1;
    // de costas o personagem é espelhado: a mão direita (que segura a arma) troca de lado na tela
    const hs = this.facingBack && this.kind === 'person' ? -1 : 1;
    if (hs < 0) sx = -sx;
    // hw: lado da tela da mão da arma. Destro segura com a direita: de frente ela fica à esquerda da tela,
    // de costas à direita; de lado a arma vai para a frente. Canhoto: o contrário.
    const lefty = this.look?.hand === 'left', dd = this.climbing ? 4 : settings.animDirs ? this.dir8 : (this.facingBack ? 4 : 0);
    const hw = this.kind !== 'person' ? 1 : dd <= 1 ? (lefty ? 1 : -1) : dd >= 3 ? (lefty ? -1 : 1) : (side < 0 ? -1 : 1);
    this._side = side; this._dd = dd;
    // lado de longe (virado para oeste: mão direita; para leste: a esquerda): mão, braço e item atrás do corpo
    const farOn = settings.farSideBehind && this.kind === 'person' && dd >= 1 && dd <= 3, farRight = side < 0, weaponRight = this.look?.hand !== 'left';
    const weaponFar = farOn && weaponRight === farRight, offFar = farOn && weaponRight !== farRight;
    this._weaponFar = weaponFar; this._offFar = offFar;
    this.weaponOrder = settings.ordWeapon; // Animações → Ordem de desenho
    // mãos mais perto do tronco nas diagonais e mais ainda de lado (Animações → Mãos)
    const spread = dd === 2 ? settings.handSpreadSide : dd === 0 || dd === 4 ? settings.handSpreadFront : settings.handSpreadDiag;
    if (this.kind === 'creature') sx = side > 0.05 ? -1 : 1;
    let rz = -side * Math.min(1, this.speed / 5) * 0.12 * (running ? settings.animRunLean / 100 : 1);
    if (this.climbing) rz = Math.sin(this.walkT * Math.PI) * 0.1 * settings.animClimbSway / 100; // escalando: balança de um lado pro outro
    // mancando (chefe com pouca vida): balança torto ao andar
    if (this.limp) rz += Math.sin(this.walkT * Math.PI) * 0.16 + 0.05;
    let swing = 0;
    if (this.attackT > 0) {
      this.attackT -= dt;
      const t0 = 1 - Math.max(0, this.attackT) / this.swingDur;
      const t = 1 - (1 - t0) * (1 - t0); // ease-out: arranque rápido, final suave
      this.swingProgress = t;
      rz += Math.sin(t0 * Math.PI) * 0.25 * (side < 0 ? 1 : -1);
      if (this.style === 'spin') rz += Math.sin(t0 * Math.PI * 2) * 0.2;
    }
    void swing;
    // pose da arma: no golpe segue exatamente o movimento; fora dele acompanha o corpo suavemente
    let reach = 0.3;
    if (this.attackT > 0 && !this.weaponRanged && this.weaponKey) {
      const pose = this.poseAt(this.swingProgress);
      this.wAng = pose.wr; reach = pose.reach;
    } else {
      const target = this.attackT > 0 ? this.swingBase : Math.atan2(dx, dz);
      let dA = target - this.wAng; dA = Math.atan2(Math.sin(dA), Math.cos(dA));
      this.wAng += dA * (1 - Math.exp(-12 * dt));
      if (this.attackT > 0 && this.weaponRanged) reach = 0.22; // puxa a corda
    }
    const wdx = Math.sin(this.wAng), wdz = Math.cos(this.wAng);
    // empunhadura: parada, a mão fica no mesmo lugar de quando está vazia (lado direito);
    // só no golpe corpo a corpo ela acompanha o movimento da arma e depois volta
    const swingArm0 = moving ? Math.sin(this.walkT * Math.PI) * 0.05 : 0;
    const striking = this.attackT > 0 && !this.weaponRanged && !!this.weaponKey;
    const gT = striking ? [wdx * reach, HAND_Y + bob, wdz * reach]
      : [spread * hw, HAND_Y - 0.08 + bob + swingArm0 * 0.5 + Math.sin(this.walkT * 2.2) * 0.012, 0.03];
    if (!this.grip) this.grip = gT.slice();
    const kg = striking ? 1 - Math.exp(-45 * dt) : 1 - Math.exp(-16 * dt);
    for (let i = 0; i < 3; i++) this.grip[i] += (gT[i] - this.grip[i]) * kg;
    const [gx, gy, gz] = this.grip;
    // conversando com NPC: guarda a arma para não cobrir o NPC
    // arma guardada (na vila ou por opção): nas costas ou invisível; volta à mão durante o golpe
    const sheathed = !!(this.sheath || this.hideWeapon) && !(this.attackT > 0);
    const onBack = sheathed && (this.sheath || settings.sheathStyle) === 'back' && !this.weaponRanged;
    if (this.weaponKey && this.weaponMat.map) this.weapon.visible = !this.fallen && (!sheathed || onBack);
    if (this.weaponKey && !this.fallen && onBack) {
      const g = this.wGeoHilt;
      if (this.weapon.geometry !== g) this.weapon.geometry = g;
      this.weapon.position.set(-0.16 * hw, HAND_Y - 0.3 + bob, 0);
      this.faceCamera(this.weapon, -0.7 * hw, camYaw);
      const M = this.wMeta || {};
      this.weapon.scale.set((M.wid || 1) * 0.75, (M.len || 1) * 0.75, 1);
      const c = Avatar.camPos;
      if (this.facingBack) this.pullToCamera(this.weapon, 0);
      else if (c) { // atrás do corpo: afasta da câmera
        const vx = this.group.position.x - c.x, vz = this.group.position.z - c.z, d = Math.hypot(vx, vz) || 1;
        this.weapon.position.x += vx / d * 0.1; this.weapon.position.z += vz / d * 0.1;
      }
    } else if (this.weaponKey && !this.fallen) {
      const g = this.weaponRanged ? this.wGeoMid : this.wGeoHilt;
      if (this.weapon.geometry !== g) this.weapon.geometry = g;
      // de costas: a arma (e a mão que a segura) fica atrás do corpo
      this.weapon.position.set(gx, gy, this.facingBack ? Math.min(gz, 0) - 0.06 : gz + 0.01);
      // "para cima" do sprite gira até (wdx, -wdz) na tela (afastar-se = subir).
      // Tamanho sempre igual; a mão fica alta o bastante para a lâmina não entrar no chão.
      // O arco fica de lado (corda virada para o personagem, curva para onde mira).
      const wAngS = Math.atan2(-wdx, -wdz * 0.5) + (this.weaponRanged ? Math.PI / 2 : 0);
      const M = this.wMeta || {};
      this.weapon.scale.set(M.wid || 1, M.len || 1, 1);
      // atrás do corpo (de costas, ou do lado de longe): a arma fica em pé, paralela à folha do corpo, logo atrás dela
      // (de frente para a câmera ela ficava inclinada e cruzava o tronco; afastada pela linha de visão, entrava no chão)
      const wBehind = this.weaponOrder === 'back' || (this.weaponOrder !== 'front' && (this.facingBack || weaponFar));
      if (wBehind) { this.weapon.quaternion.setFromEuler(_eul.set(this.sprite.rotation.x, camYaw, wAngS, 'YXZ')); this.pushBehind(this.weapon, 0.07); }
      else { this.faceCamera(this.weapon, wAngS, camYaw); this.pullToCamera(this.weapon, 0); }
    }
    // mão de apoio: escudo ou segunda espada (escondidos ao morrer)
    const oh = this.offMesh;
    if (oh) {
      oh.visible = !!this.offKind && !!this.weaponKey && !this.fallen && !this.corpse && this.weapon.visible && !sheathed;
      if (oh.visible) {
        const ox = -spread * hw, oy = HAND_Y - 0.12 + bob - swingArm0 * 0.5;
        if (this.offKind === 'shield') {
          // escudo no braço: na frente do corpo de frente, atrás de costas
          oh.position.set(ox * 1.05, oy - 0.04, this.facingBack ? -0.07 : 0.08);
          oh.rotation.set(0, camYaw, 0);
          oh.scale.setScalar(1);
        } else {
          // espada dupla: a outra mão aponta para o mesmo lado; no golpe de volta é ela que corta
          const back = this.attackT > 0 && this.style === 'swingBack';
          const a2 = back ? this.wAng : Math.atan2(wdx, wdz) + 0.35 * hw;
          const r2 = back ? reach : 0;
          oh.position.set(back ? Math.sin(a2) * r2 : ox, back ? HAND_Y + bob : oy, (back ? Math.cos(a2) * r2 : 0.03) + (this.facingBack ? -0.06 : 0.01));
          this.faceCamera(oh, Math.atan2(-Math.sin(a2), -Math.cos(a2) * 0.5), camYaw);
          oh.scale.set(1, (this.wMeta?.len || 1), 1);
          if (!this.facingBack && !offFar) this.pullToCamera(oh, 0);
        }
      }
    }
    if (this.kind === 'person' && this.tex?.face) {
      // rosto olha para onde a arma (ou o corpo) aponta
      const fxT = Math.max(-1, Math.min(1, wdx)) * 0.075, fyT = -wdz * 0.012 + (this.attackT > 0 ? 0.01 : 0);
      const kf = 1 - Math.exp(-10 * dt);
      this.faceX += (fxT - this.faceX) * kf; this.faceY += (fyT - this.faceY) * kf;
      this.face.visible = !this.facingBack && !this.climbing && this.pose !== 'lie';
      this.face.position.set(this.faceX * Math.sign(sx || 1), this.faceY, 0.004);
      // mãos: a da arma segura o cabo; a outra balança do lado oposto
      const [h1, h2] = this.hands;
      h1.visible = h2.visible = true;
      const swingArm = moving ? Math.sin(this.walkT * Math.PI) * 0.05 * (running ? 1.8 : 1) : 0;
      if (this.climbing) {
        // escalando: mãos para cima, uma de cada vez
        const k = Math.sin(this.walkT * Math.PI);
        h1.scale.setScalar(1); h2.scale.setScalar(1);
        h1.position.set(0.24, 1.02 + k * 0.12, -0.05); h2.position.set(-0.24, 1.02 - k * 0.12, -0.05);
      } else if (this.pose === 'sit' || this.work === 'write') {
        // sentado: mãos no colo; escrevendo: uma mão rabisca
        const k = this.work === 'write' ? Math.sin(performance.now() / 120) * 0.04 : 0;
        h1.scale.setScalar(1); h2.scale.setScalar(1);
        const lap = this.pose === 'sit' ? 0.5 + settings.sitHeight : 0.36; // mãos no colo
        h1.position.set((0.16 + k) * hw, lap, 0.08); h2.position.set(-0.16 * hw, lap, 0.08); // cada mão do seu lado (antes cruzava os braços)
      } else if (!this.weaponKey && this.attackT > 0) {
        // soco: a mão avança na direção do golpe e volta; a outra fica perto do corpo
        const t0 = 1 - Math.max(0, this.attackT) / this.swingDur;
        const r = 0.22 + Math.sin(t0 * Math.PI) * 0.68;
        const bx = Math.sin(this.swingBase), bz = Math.cos(this.swingBase);
        const side = this.punchSide ? 1 : -1, px = bz * side * 0.12, pz = -bx * side * 0.12;
        const [hp, ho] = this.punchSide ? [h1, h2] : [h2, h1];
        hp.position.set(bx * r + px, HAND_Y - 0.06 + bob, bz * r + pz + 0.06);
        hp.scale.setScalar(1 + Math.sin(t0 * Math.PI) * 0.6);
        ho.position.set(-side * 0.28 * (bz >= 0 ? 1 : -1), 0.52 + bob, 0.03);
        ho.scale.setScalar(1);
      } else if (this.weaponKey && !(this.sheath && this.sheath !== 'hidden' && !(this.attackT > 0))) {
        // arma na mão (guardada: cai no caso de baixo, mãos para baixo dos lados do corpo)
        h1.scale.setScalar(1); h2.scale.setScalar(1);
        h1.position.set(gx, gy, this.facingBack ? Math.min(gz, 0) - 0.04 : gz + 0.03); // a mão segura a arma onde ela está
        const M = this.wMeta || {};
        if (M.twoHanded) { // as duas mãos no cabo: a de apoio sobe pelo cabo (na direção da lâmina, como a arma aparece na tela)
          const q = Avatar.camQuat, ang = Math.atan2(-wdx, -wdz * 0.5), k = 0.11 * (M.len || 1);
          const r = _v2.set(1, 0, 0), u = _h.set(0, 1, 0); if (q) { r.applyQuaternion(q); u.applyQuaternion(q); }
          h2.position.copy(h1.position).addScaledVector(r, -Math.sin(ang) * k).addScaledVector(u, Math.cos(ang) * k);
        }
        else if (oh?.visible) h2.position.copy(oh.position).setZ(oh.position.z + (this.offKind === 'shield' ? (this.facingBack ? 0.02 : -0.02) : 0.02));
        else h2.position.set(-spread * hw, 0.5 + bob - swingArm - Math.sin(this.walkT * 2.2) * 0.015, 0.03);
        h1.scale.setScalar(1); if (!this.facingBack && !weaponFar) this.pullToCamera(h1, 0.04);
        if (M.twoHanded && !this.facingBack && !weaponFar) { h2.scale.setScalar(1); this.pullToCamera(h2, 0.04); }
      } else {
        h1.scale.setScalar(1); h2.scale.setScalar(1);
        h1.position.set(spread * hw, 0.5 + bob + swingArm + Math.sin(this.walkT * 2.2) * 0.015, 0.03);
        h2.position.set(-spread * hw, 0.5 + bob - swingArm - Math.sin(this.walkT * 2.2) * 0.015, 0.03);
      }
      h1.rotation.y = h2.rotation.y = camYaw; h1.rotation.order = h2.rotation.order = 'YXZ'; h1.rotation.x = h2.rotation.x = tilt;
      // lado de longe atrás do corpo (mão da arma, ou a outra mão com o escudo/2ª espada)
      if (weaponFar) { this.pushBehind(h1, 0.07); if (this.wMeta?.twoHanded) this.pushBehind(h2, 0.07); }
      if (offFar && !(this.wMeta?.twoHanded && this.weaponKey && !this.sheath)) { this.pushBehind(h2, 0.07); if (oh?.visible) this.pushBehind(oh, 0.09); } // duas mãos: a de apoio fica no cabo, junto da arma
      // ordem escolhida nas configurações (sempre na frente / sempre atrás do corpo)
      const ord = (mesh, k, d) => { const o = settings[k]; if (o === 'front') this.pullFront(mesh, d); else if (o === 'back') this.pushBehind(mesh, d); };
      ord(h1, 'ordHandWeapon', 0.07); ord(h2, 'ordHandOff', 0.07); if (oh?.visible) ord(oh, 'ordOffhand', 0.09);
    }
    let sq = this.kind === 'creature' && moving ? 1 + Math.sin(this.walkT * Math.PI * 2) * 0.1 : 1 + bob * 0.6;
    // parado: respira; golpe: amassa e estica
    if (!moving && !this.fallen) sq *= 1 + Math.sin(performance.now() / 600) * settings.animIdleBreath / 1000;
    if (this.attackT > 0) { const t0 = 1 - Math.max(0, this.attackT) / this.swingDur; sq *= 1 - Math.sin(t0 * Math.PI * 2) * settings.animAttackSquash / 100 * (t0 < 0.5 ? 1 : 0.6); rz += -Math.sin(t0 * Math.PI) * settings.animAttackLean / 100 * 0.3 * (side < 0 ? -1 : 1); }
    // bichos: de frente/costas ficam mais estreitos (pseudo 8 direções)
    const cw = this.kind === 'creature' && settings.creature8dir ? 0.72 + 0.28 * Math.abs(side) / (Math.hypot(side, toCam) || 1) : 1;
    this.sprite.scale.set(sx * this.w * (this.kind === 'creature' ? 2 - sq : 1) * cw, this.h * sq, 1);
    this.sprite.rotation.z = rz;
    if (this.hopT > 0) { this.hopT -= dt; this.sprite.position.y += Math.sin(Math.max(0, this.hopT) / 0.4 * Math.PI) * 0.25; }
    if (this.pose === 'sit') this.sprite.position.y += settings.sitHeight; // sentado na cadeira (Animações → Sentar)
    else if (this.work === 'write') this.sprite.position.y -= this.h * 0.16;
    // recuo de dor: o corpo é empurrado para trás e volta (com um tranco), inclinando
    if (this.hurtT > 0) {
      this.hurtT -= dt;
      const t = 1 - Math.max(0, this.hurtT) / this.hurtDur, k = Math.sin(Math.min(1, t * 1.4) * Math.PI) * (1 - t * 0.4);
      const back = 0.22 * k * settings.hurtRecoil / 100;
      this.sprite.position.x = this.hurtDx * back; this.sprite.position.z = this.hurtDz * back;
      const scr = this.hurtDx * Math.cos(camYaw) - this.hurtDz * Math.sin(camYaw);
      this.sprite.rotation.z += -Math.sign(scr || 1) * 0.35 * k * settings.hurtRecoil / 100;
      this.sprite.scale.y *= 1 - 0.08 * k;
    } else if (this.sprite.position.x || this.sprite.position.z) { this.sprite.position.x = this.sprite.position.z = 0; }
    // golpe: fecha os olhos uma vez (sem ficar alternando) e abre de novo; morto: olhos em X
    if (this.blinkT > 0) this.blinkT -= dt;
    const closed = this.blinkT > 0, deadF = this.fallen && settings.deadFace;
    // piscar de vez em quando e mexer a boca falando
    if (settings.animBlink) { this.blinkCd -= dt; if (this.blinkCd <= 0) { this.blinkNow = 0.13; this.blinkCd = settings.animBlinkEvery * (0.6 + Math.random() * 0.8); } }
    if (this.blinkNow > 0) this.blinkNow -= dt;
    const now = performance.now(), talking = now < this.talkUntil && Math.floor(now / (settings.animMouthSpeed * 1000)) % 2 === 0;
    const fset = this.tex?.faces?.[Math.min(2, settings.animDirs ? this.dir8 : 0)];
    let base = fset ? (this.blinkNow > 0 || this.pose === 'lie' ? fset.blink : talking ? fset.talk : fset.n) || this.tex.face : this.tex?.face;
    if (this.expr && performance.now() > this.exprUntil) this.expr = null;
    if (this.expr && this.tex?.expr && !talking) { const xd = this.tex.expr(this.expr, Math.min(2, settings.animDirs ? this.dir8 : 0)); if (xd) base = xd; }
    const fm = deadF && this.tex?.dead ? this.tex.dead : closed && this.tex?.pain ? this.tex.pain : base;
    if (fm && this.faceMat.map !== fm) { this.faceMat.map = fm; this.faceMat.needsUpdate = true; }
    if (this.spr?.tex && !this.corpse) { const sm = deadF && this.spr.dead ? this.spr.dead : (closed || this.blinkNow > 0) && this.spr.blink ? this.spr.blink : this.spr.tex; if (this.mat.map !== sm) { this.mat.map = sm; this.mat.needsUpdate = true; } }
    if (this.whiteT > 0) { this.whiteT -= dt; this.mat.color.setRGB(2.4, 2.4, 2.4); }
    else if (this.flashT > 0) { this.flashT -= dt; this.mat.color.setRGB(1, 0.35, 0.35); }
    else if (this.windup > 0) { const k = 0.5 + 0.5 * Math.sin(performance.now() / 50); this.mat.color.setRGB(1, 0.75 + 0.25 * k, 0.45 + 0.3 * k); this.sprite.scale.y *= 1 + 0.06 * k; }
    else if (!this.corpse) this.mat.color.setRGB(1, 1, 1);
    // respiração pesada: o corpo infla e esvazia devagar
    if (this.limp && !this.corpse) this.sprite.scale.y *= 1 + 0.05 * Math.sin(performance.now() / 280);
    this.faceMat.color.copy(this.mat.color); this.handMat.color.copy(this.mat.color);
    this.slash.visible = false;
    this.updateTrail(dt);
    if (this.fallen) {
      this.fallT = Math.min(1, this.fallT + dt * 2.6);
      const t = this.fallT, e = t < 0.75 ? Math.pow(t / 0.75, 2) : 1 - Math.sin((t - 0.75) / 0.25 * Math.PI) * 0.08; // tomba e quica de leve
      this.sprite.rotation.z = (sx < 0 ? -1 : 1) * e * Math.PI / 2;
      this.sprite.scale.y = this.h; this.sprite.position.y = this.w * 0.48 * Math.min(1, e); // pivô nos pés: levanta meia largura para não afundar no chão
      this.facingBack = false; this.weapon.visible = false; this.face.visible = this.kind === 'person' && !!this.tex; for (const hm of this.hands) hm.visible = false;
      this.trail.mesh.visible = false;
    }
    if (this.pose === 'lie' && !this.fallen) {
      this.sprite.rotation.z = Math.PI / 2; this.sprite.position.y = this.w * 0.5 + 0.3;
      // o pivô fica nos pés: deitado, o corpo iria todo para a esquerda; centraliza na cama
      this.sprite.position.x = Math.cos(camYaw) * this.h * 0.5; this.sprite.position.z = -Math.sin(camYaw) * this.h * 0.5;
      this.weapon.visible = false; if (this.offMesh) this.offMesh.visible = false; for (const hm of this.hands) hm.visible = false;
    }
    const sq2 = this.updateUse(dt, camYaw);
    if (sq2 !== 1) this.sprite.scale.y *= sq2;
    // braços: depois de o corpo estar no lugar deste quadro (antes usava o do quadro anterior e soltava do ombro)
    if (this.kind === 'person' && this.tex?.face) this.updateArms(hw);
    else if (this.arms) for (const arm of this.arms) for (const m of arm) m.visible = false;
    this.shadow.visible = settings.shadows;
    this.shadow.scale.setScalar(Math.max(0.6, this.w / SPR_W));
    this.applyTex(false);
  }

  updateLabel(camera, w, h) {
    if (!this.label || this.corpse) return;
    const p = bendPoint(new THREE.Vector3(this.x, this.y + this.h + 0.25, this.z));
    p.project(camera);
    // além da neblina o ponto já "dobrou" atrás do horizonte: esconde o nome
    const c = curveUniforms.uCurveCenter.value;
    const kz = curveUniforms.uCurveKz.value, kx = curveUniforms.uCurveKx.value;
    const far = Math.abs(this.z - c.z) > Math.min(settings.fogFar * 0.7, kz > 1e-5 ? 0.9 / kz : 1e9)
      || Math.abs(this.x - c.x) > Math.min(settings.fogFar * 0.7, kx > 1e-5 ? 0.9 / kx : 1e9);
    const vis = this.group.visible && !far && p.z < 1 && p.z > -1;
    const showName = this.nameOn !== false && !!this.name, showHp = !!(this.hpBar && this._hpOn);
    if (this._nameShown !== showName) { this._nameShown = showName; this.nameEl.style.display = showName ? '' : 'none'; }
    this.label.style.display = vis && (showName || showHp) ? '' : 'none';
    const tr = `translate(${(p.x * 0.5 + 0.5) * w}px, ${(-p.y * 0.5 + 0.5) * h}px)`;
    if (vis) this.label.style.transform = `${tr} translate(-50%,-100%)`;
    if (this.bubble && !this.bubble.hidden) this.bubble.style.transform = `${tr} translate(-50%, calc(-100% - 26px))`;
    if (this.bubble && !vis) this.bubble.hidden = true;
  }

  setVisible(v) { this.group.visible = v; if (this.label) this.label.style.display = v ? '' : 'none'; if (!v && this.bubble) this.bubble.hidden = true; }

  // posição do cabo e da ponta da arma para um ângulo do mundo (mesma conta do sprite)
  weaponAt(wr, reach, bob) {
    const wdx = Math.sin(wr), wdz = Math.cos(wr);
    const a = Math.atan2(-wdx, -wdz * 0.5), L = 0.62;
    const gx = this.group.position.x + wdx * reach, gy = this.group.position.y + HAND_Y + bob, gz = this.group.position.z + wdz * reach + 0.02;
    const ux = -Math.sin(a), uy = Math.cos(a);
    return { bx: gx + ux * L * 0.25, by: gy + uy * L * 0.25, tx: gx + ux * L * 1.08, ty: gy + uy * L * 1.08, z: gz };
  }

  // rastro do golpe: desenhado pelo arco do ataque (suave em qualquer FPS),
  // com brilho rosa largo + núcleo claro, alargando no meio e com brilho residual
  updateTrail(dt) {
    const tr = this.trail;
    if (!this.weaponKey || !this.weapon.visible || this.weaponRanged) { tr.mesh.visible = false; tr.fade = 0; return; }
    if (this.attackT > 0) { tr.fade = 1; tr.prog = this.swingProgress; }
    else if (tr.fade > 0) tr.fade = Math.max(0, tr.fade - dt / 0.16);
    if (tr.fade <= 0) { tr.mesh.visible = false; return; }
    tr.mesh.visible = true;
    const N = tr.N;
    const head = tr.prog;                                  // até onde o golpe chegou (0..1)
    const tail = Math.max(0, head - 0.6 - (1 - tr.fade) * 0.4) + (1 - tr.fade) * head * 0.6; // cauda que encolhe no fim
    const pos = tr.pos, col = tr.col;
    for (let i = 0; i < N; i++) {
      const k = i / (N - 1);                               // 0 = cauda, 1 = ponta atual
      const sp = tail + (head - tail) * k;
      const pose = this.poseAt(sp);
      const g = this.weaponAt(pose.wr, pose.reach, 0);
      const flare = 1 + Math.sin(k * Math.PI) * 0.28;
      const tx = g.bx + (g.tx - g.bx) * flare, ty = g.by + (g.ty - g.by) * flare;
      const a = Math.pow(k, 1.4) * tr.fade;
      // camada externa (larga, rosa/violeta)
      pos.set([g.bx, g.by, g.z, tx, ty, g.z], i * 6);
      // véu: violeta místico na cauda -> verde tóxico na ponta
      const r = 0.75 + 0.25 * k, gg = 0.9 + 0.1 * k, b = 0.95;
      col.set([r * 0.5, gg * 0.4, b * 0.6, a * 0.15, r, gg, b, Math.min(1, a * 1.15)], i * 8);
      // núcleo (fino, claro), perto da ponta
      const cx0 = g.bx + (tx - g.bx) * 0.62, cy0 = g.by + (ty - g.by) * 0.62;
      pos.set([cx0, cy0, g.z + 0.002, tx, ty, g.z + 0.002], (N + i) * 6);
      col.set([1, 1, 1, 0, 1, 1, 1, a], (N + i) * 8);
    }
    const geo = tr.mesh.geometry;
    geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
  }

  dispose() {
    this.scene.remove(this.group);
    this.scene.remove(this.trail.mesh);
    this.label?.remove(); this.bubble?.remove();
  }
}

// ---------- física do jogador ----------
export class PlayerController {
  constructor() { this.vx = 0; this.vz = 0; }

  step(av, dt, move, camYaw, view) {
    const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw); // frente da câmera no chão
    const rx = Math.cos(camYaw), rz = -Math.sin(camYaw);  // direita
    const wx = rx * move.x + fx * move.y, wz = rz * move.x + fz * move.y;
    const fly = settings.godMode && settings.godFly;
    const target = settings.walkSpeed * move.mag * (settings.godMode ? settings.godSpeed / 100 : 1);
    const wm = Math.hypot(wx, wz) || 1;
    const tvx = wx / wm * target, tvz = wz / wm * target;
    const k = 1 - Math.exp(-(move.mag > 0.01 ? settings.accel : settings.friction) * dt);
    this.vx += (tvx - this.vx) * k;
    this.vz += (tvz - this.vz) * k;
    if (Math.hypot(this.vx, this.vz) < 0.01 && move.mag < 0.01) this.vx = this.vz = 0;

    // rotação suave em direção ao movimento desejado (360°)
    if (move.mag > 0.05) {
      const want = Math.atan2(wx, wz);
      let d = want - av.rot;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      av.rot += d * (1 - Math.exp(-settings.turnSpeed * dt));
    }

    const r = settings.playerRadius;
    if (av.py == null) av.py = view.surfaceAt ? view.surfaceAt(av.x, av.z, av.y || 0) : 0;
    // god mode voando: passa por cima de tudo, flutuando acima do chão/paredes
    if (fly) {
      this.climb = null; av.climbing = false;
      av.x += this.vx * dt; av.z += this.vz * dt;
      av.x = Math.max(0.3, Math.min(view.room.w - 0.3, av.x)); av.z = Math.max(0.3, Math.min(view.room.h - 0.3, av.z));
      let top = 0;
      for (const [dx, dz] of [[0, 0], [0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]]) top = Math.max(top, view.heightAt(av.x + dx, av.z + dz), view.ceilingAt ? view.ceilingAt(av.x + dx, av.z + dz) : 0);
      const here = view.heightAt(av.x, av.z);
      const want = top > here + 0.05 ? top + 0.3 : here; // no chão plano fica no chão; só sobe por cima de paredes
      av.py += (want - av.py) * (1 - Math.exp(-8 * dt));
      av.speed = Math.hypot(this.vx, this.vz);
      return;
    }
    const climbing = this.climb;
    // escalando: sobe colado na parede enquanto empurra; soltar o direcional faz cair
    if (climbing) {
      if (move.mag < 0.25) { this.climb = null; this.vy = 0; }
      else {
        this.vx *= 0.2; this.vz *= 0.2;
        av.py = Math.min(climbing.top, av.py + settings.climbSpeed * dt);
        av.climbing = true;
        if (av.py >= climbing.top - 0.001) { av.x += climbing.nx * 0.35; av.z += climbing.nz * 0.35; this.climb = null; }
      }
    }
    av.climbing = !!this.climb;
    av.cliff = null;
    const sub = Math.max(1, Math.ceil(Math.hypot(this.vx, this.vz) * dt / (r * 0.5)));
    for (let i = 0; i < sub; i++) {
      av.x += this.vx * dt / sub;
      av.z += this.vz * dt / sub;
      if (settings.collision) resolve(av, r, view);
    }
    // empurrando um penhasco por um tempo: começa a escalar
    if (!this.climb && av.cliff && settings.climbOn && move.mag > 0.5 && av.py <= (view.surfaceAt?.(av.x, av.z, av.py) ?? 0) + 0.02) {
      const c = av.cliff, push = -(c.nx * wx + c.nz * wz) / (Math.hypot(wx, wz) || 1);
      const lh = +settings.levelHeight || 1;
      // laje em cima: não atravessa plataformas vindo de baixo
      const ceil = (x, z) => view.ceilingAt ? view.ceilingAt(x, z) : 0;
      const above = ceil(av.x, av.z), tx = av.x - c.nx * 0.5, tz = av.z - c.nz * 0.5, atTop = ceil(tx, tz);
      const blockedAbove = (above > av.py + 0.9) || (atTop > av.py + 0.9 && atTop < c.top + 1.2 && Math.abs(atTop - c.top) > 0.05);
      if (push > 0.5 && !blockedAbove && c.top - av.py <= settings.climbMaxLevels * lh + 0.01) {
        this.climbT = (this.climbT || 0) + dt;
        if (this.climbT >= settings.climbTime) { this.climb = { top: c.top, nx: -c.nx, nz: -c.nz }; this.climbT = 0; this.vy = 0; }
      } else this.climbT = 0;
    } else if (!this.climb) this.climbT = 0;
    av.climbPush = this.climb ? 1 : Math.min(1, (this.climbT || 0) / Math.max(0.01, settings.climbTime));
    // gravidade e apoio no chão/plataforma (plataformas só seguram quem está por cima)
    if (!this.climb && view.surfaceAt) {
      const sfc = view.surfaceAt(av.x, av.z, av.py);
      if (av.py > sfc + 0.001) {
        if (!this.fallFrom) this.fallFrom = av.py;
        this.vy = (this.vy || 0) - settings.gravity * dt;
        av.py += this.vy * dt;
        if (av.py <= sfc) {
          av.py = sfc; this.vy = 0;
          const lh = +settings.levelHeight || 1;
          if (this.fallFrom - sfc > 2 * lh + 0.2 && settings.fallDamage > 0) av.onFall?.(settings.fallDamage);
          this.fallFrom = 0;
        }
      } else { av.py = sfc; this.vy = 0; this.fallFrom = 0; }
    }
    if (!settings.collision) {
      av.x = Math.max(0.1, Math.min(view.room.w - 0.1, av.x));
      av.z = Math.max(0.1, Math.min(view.room.h - 0.1, av.z));
    }
    av.speed = Math.hypot(this.vx, this.vz);
  }
}

export function resolve(av, r, view) {
  const y = av.py != null ? av.py : av.y;
  for (let it = 0; it < 3; it++) {
    let moved = false;
    const x0 = Math.floor(av.x - r), x1 = Math.floor(av.x + r);
    const z0 = Math.floor(av.z - r), z1 = Math.floor(av.z + r);
    for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) {
      const qx = Math.max(cx, Math.min(av.x, cx + 1)), qz = Math.max(cz, Math.min(av.z, cz + 1));
      if (!view.isBlocked(cx, cz, y, qx, qz)) continue;
      // paredes finas: só a folha bloqueia; o resto: a célula inteira
      const boxes = view.blockBoxes?.(cx, cz) || [[cx, cz, cx + 1, cz + 1]];
      for (const [bx0, bz0, bx1, bz1] of boxes) {
        const px = Math.max(bx0, Math.min(av.x, bx1));
        const pz = Math.max(bz0, Math.min(av.z, bz1));
        let dx = av.x - px, dz = av.z - pz;
        const d = Math.hypot(dx, dz);
        if (d >= r) continue;
        if (d < 1e-6) { // centro dentro da caixa: empurra pelo menor eixo
          const l = av.x - bx0, rr = bx1 - av.x, t = av.z - bz0, b = bz1 - av.z;
          const m = Math.min(l, rr, t, b);
          if (m === l) { av.x = bx0 - r; dx = -1; dz = 0; } else if (m === rr) { av.x = bx1 + r; dx = 1; dz = 0; } else if (m === t) { av.z = bz0 - r; dx = 0; dz = -1; } else { av.z = bz1 + r; dx = 0; dz = 1; }
        } else {
          av.x = px + dx / d * r; av.z = pz + dz / d * r;
        }
        // penhasco/parede: guarda a normal (para escalar)
        if (view.cliffAt && av.cliff !== undefined) {
          const top = view.cliffAt(cx, cz, y, px, pz);
          if (top != null) { const l = Math.hypot(dx, dz) || 1; av.cliff = { top, nx: dx / l, nz: dz / l }; }
        }
        moved = true;
      }
    }
    if (!moved) break;
  }
}
