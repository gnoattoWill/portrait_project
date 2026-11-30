// NPCs (IA simples, diálogo, combate) e itens caídos no chão.
import * as THREE from 'three';
import { Avatar, resolve } from './avatar.js';
import { curved } from './curve.js';
import { svgCanvas, canvasTexture } from './textures.js';
import { ITEMS, PART_BY_SPRITE, BOSS_PART, weaponStats } from './items.js';
import { settings, shownNum } from './settings.js';
import { sanitizeNpc, makeId } from '/shared/world.js';
import { sound } from './audio.js';

const NPC_R = 0.3;

export class NpcManager {
  constructor(game) {
    this.game = game;
    this.list = new Map(); // id -> state
    this.dead = new Map(); // roomId:id -> tempo de renascer (persistente entre cômodos)
  }

  get view() { return this.game.view; }

  setRoom(room) {
    for (const s of this.list.values()) s.av.dispose();
    this.list.clear();
    for (const n of Object.values(room.npcs || {})) this.spawn(n);
  }

  spawn(def) {
    const g = this.game;
    let entry = def.sprite !== 'person' ? g.view.ts.get(def.sprite) : null;
    if (entry && def.scale && def.scale !== 1) entry = { ...entry, w: entry.w * def.scale, h: entry.h * def.scale }; // chefes maiores
    const av = new Avatar(g.scene, { name: def.name, look: def.look, labels: g.labels, sprite: entry, sheets: g.world.sheets, hue: def.hue || 0 });
    av.x = def.x; av.z = def.z;
    // vida em escala de poder: inimigo comum ≥ 8 golpes, chefe ≈ 80 golpes da arma inicial
    const maxHp = def.dummy || !def.hostile ? Math.max(1, Math.round(def.hp)) : def.boss
      ? Math.round(settings.bossBaseHp * (def.tierMul || 1) * (def.hpMul || 1) * settings.bossHpMul / 100)
      : Math.round(settings.mobBaseHp * Math.max(1, def.hp / 3) * settings.enemyHpMul / 100);
    const st = { def, av, maxHp, hp: maxHp, ai: { state: 'idle', t: 0 }, atkCd: 0, wait: Math.random() * 2, target: null, talk: 0, kx: 0, kz: 0, vx: 0, vz: 0 };
    if (def.attackable) av.setHp(maxHp, maxHp);
    const dead = this.dead.get(g.roomId + ':' + def.id);
    if (dead && dead.until > performance.now()) {
      st.deadUntil = dead.until;
      av.x = dead.x; av.z = dead.z;
      av.update(0, g.camYaw, null); av.setCorpse(true);
    }
    this.list.set(def.id, st);
    return st;
  }

  // reflete alterações vindas de operações (editor de NPCs ou rede)
  refresh(room) {
    const ids = new Set(Object.keys(room.npcs || {}));
    for (const [id, s] of this.list) {
      if (!ids.has(id)) { s.av.dispose(); this.list.delete(id); continue; }
      const def = room.npcs[id];
      if (JSON.stringify(def) !== JSON.stringify(s.def)) {
        const pos = [s.av.x, s.av.z], moved = def.x !== s.def.x || def.z !== s.def.z;
        s.av.dispose(); this.list.delete(id);
        const ns = this.spawn(def);
        if (!moved) { ns.av.x = pos[0]; ns.av.z = pos[1]; }
      }
    }
    for (const id of ids) if (!this.list.has(id)) this.spawn(room.npcs[id]);
  }

  nearestTalkable(px, pz, maxD = 1.5) {
    let best = null, bd = maxD;
    for (const s of this.list.values()) {
      if (s.deadUntil || s.def.hostile) continue;
      const d = Math.hypot(s.av.x - px, s.av.z - pz);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }

  talk(s) {
    const lines = s.def.dialog;
    const p = this.game.player;
    s.av.rot = Math.atan2(p.x - s.av.x, p.z - s.av.z);
    s.wait = 4; s.target = null;
    if (!lines.length) { s.av.say('...'); return; }
    s.av.say(lines[s.talk % lines.length], 4500);
    s.talk++;
  }

  // golpe do jogador. arc = meia-abertura em radianos. chance = 0..1 por alvo.
  // Retorna quantos alvos estavam na área.
  hit(px, pz, dirRot, range, arc, dmg, chance = 1) {
    let n = 0;
    const g = this.game;
    const dx = Math.sin(dirRot), dz = Math.cos(dirRot);
    for (const s of this.list.values()) {
      if (s.deadUntil || !s.def.attackable || s.hidden) continue;
      if (Math.abs((s.av.y || 0) - (g.player.y || 0)) > 1.3) continue; // em outro nível do terreno
      const ox = s.av.x - px, oz = s.av.z - pz, d = Math.hypot(ox, oz);
      if (d > range + NPC_R) continue;
      if (d > 0.35 && (ox * dx + oz * dz) / d < Math.cos(arc)) continue;
      n++;
      // esquiva: inimigos que não estão atacando podem pular para trás antes do golpe
      if (s.def.hostile && settings.aiDodge > 0 && ['chase', 'idle', 'alert'].includes(s.ai.state) && Math.random() * 100 < settings.aiDodge) {
        const k = 6 / (d || 1); s.kx = ox * k; s.kz = oz * k;
        g.floatText(s.av.x, s.av.z, 'Esquivou!', 'miss', s.av.h); sound.play('miss'); continue;
      }
      if (Math.random() > chance) { g.floatText(s.av.x, s.av.z, 'Errou!', 'miss', s.av.h); sound.play('miss'); continue; }
      this.damageNpc(s, dmg, px, pz);
    }
    return n;
  }

  damageNpc(s, dmg, fromX, fromZ) {
    const g = this.game;
    if (s.deadUntil) return;
    if (s.st?.type === 'sleep') s.st = null; // apanhar acorda
    // casco/armadura de um lado do corpo: golpe desse lado quase não dói
    if (s.def.shell) {
      const ax = fromX - s.av.x, az = fromZ - s.av.z, d = Math.hypot(ax, az) || 1;
      const dot = (Math.sin(s.av.rot) * ax + Math.cos(s.av.rot) * az) / d;
      if ((s.def.shell === 'back' && dot < -0.25) || (s.def.shell === 'front' && dot > 0.25)) {
        dmg = Math.max(1, Math.round(dmg * settings.shellMul / 100));
        g.floatText(s.av.x, s.av.z, s.def.shell === 'back' ? '🛡 casco!' : '🛡 duro!', 'miss', s.av.h + 0.3); sound.play('block');
      }
    }
    if (s.brain) s.brain.took += dmg;
    s.hp -= dmg;
    g.floatText(s.av.x, s.av.z, '-' + shownNum(dmg), 'dmg', s.av.h);
    s.av.hurt(fromX ?? g.player.x, fromZ ?? g.player.z); s.av.setHp(s.hp, s.maxHp);
    if (settings.hitFlash) s.av.whiteT = 0.09; // clarão branco no impacto
    // arma com efeito (veneno, fogo, sono, paralisia)
    const ws = fromX === g.player.x && g.inv.weapon ? weaponStats(g.inv.weapon) : null;
    if (ws?.element && s.hp > 0 && Math.random() * 100 < settings.elementChance) {
      const T = { poison: settings.poisonTime, fire: settings.fireTime, sleep: settings.sleepTime * 1.5, paralysis: settings.paraTime * 0.6 }[ws.element];
      s.st = { type: ws.element, t: T, k: 0 };
      g.floatText(s.av.x, s.av.z, { poison: '☠ envenenado', fire: '🔥 queimando', sleep: '💤 dormindo', paralysis: '⚡ paralisado' }[ws.element], 'miss', s.av.h + 0.3);
    }
    if (s.hp <= 0 && settings.killSlowmo > 0) g.slowmoT = settings.killSlowmo;
    s.combatT = 5;
    g.hitFeedback(s.hp <= 0 ? 1.6 : 1, true);
    g.comicHit(s.av.x, s.av.z, s.av.h, s.hp <= 0);
    sound.play(s.hp <= 0 ? 'kill' : 'hit');
    const ox = s.av.x - fromX, oz = s.av.z - fromZ, d = Math.hypot(ox, oz) || 1;
    // chefes e golpes em andamento não são empurrados (armadura de ataque)
    const armored = s.def.boss || s.ai.state === 'attack' || s.ai.state === 'charge';
    if (!s.def.dummy && s.def.speed > 0 && !armored) { const k = (this.knock ?? settings.knockback) / Math.max(d, 0.3); s.kx = ox / d * k; s.kz = oz / d * k; }
    s.wait = 0.4;
    if (s.def.hostile && s.ai.state === 'idle') { s.ai.state = 'chase'; s.ai.t = 0; } // reage a quem bateu
    if (s.hp <= 0) this.kill(s);
  }

  // o corpo fica no chão com o saque até o NPC renascer
  kill(s) {
    const g = this.game;
    const respawn = s.def.respawn > 0 ? performance.now() + s.def.respawn * 1000 * (s.def.hostile ? settings.enemyRespawnMul / 100 : 1) : Infinity;
    s.deadUntil = respawn;
    // sem containers: o que o inimigo carregava cai no chão ao lado do corpo
    s.loot = null;
    // o que o monstro solta vai direto para o inventário (em missão, conta como saque)
    if (!s.def.dummy && !s.def.temp) {
      const x = s.av.x, z = s.av.z, D = settings.enemyDropMul / 100;
      if (s.def.drop && ITEMS[s.def.drop] && Math.random() < s.def.dropChance * D) g.gainItem(s.def.drop, 1, x, z);
      // partes do corpo (para o ferreiro); chefes sempre soltam a parte rara
      const part = PART_BY_SPRITE[s.def.sprite];
      if (s.def.hostile && part && Math.random() * 100 < settings.partDropChance) g.gainItem(part, s.def.boss ? 2 : 1, x, z);
      if (s.def.boss && (s.def.partId || BOSS_PART[s.def.sprite])) g.gainItem(s.def.partId || BOSS_PART[s.def.sprite], s.def.partId ? settings.bossPartDrops : 1, x, z);
      if (Math.random() < 0.12 * D) g.gainItem('potion', 1, x, z);
      // moedas: inimigos soltam em média coinDrop (chefes, o triplo)
      if (s.def.hostile && settings.coinDrop > 0) { const n = Math.round(settings.coinDrop * (s.def.boss ? 3 : 1) * (0.5 + Math.random())); if (n > 0) g.gainItem('coin', n, x, z); }
    }
    if (g.mission && s.def.hostile) g.mission.kills[s.def.name] = (g.mission.kills[s.def.name] || 0) + 1;
    // chefe de missão derrotado: missão concluída (pode repetir quantas vezes quiser)
    if (s.def.mission && !g.room?.visit) setTimeout(() => g.completeMission(s.def.mission), 900); // visita: o chefe não conclui a missão
    s.av.setCorpse(true);
    s.kx = s.kz = 0; s.tele = null;
    if (s.def.temp) s.removeAt = performance.now() + 3000;
    this.dead.set(g.roomId + ':' + s.def.id, { until: respawn, x: s.av.x, z: s.av.z });
    g.stats.kills = (g.stats.kills || 0) + 1;
    // missão de caça
    const hm = g.mission && g.missionDef?.();
    if (hm?.type === 'hunt' && s.def.name === hm.target) g.missionProgress(hm, hm.target);
    g.toast(`${s.def.name} derrotado!`);
  }

  update(dt) {
    const g = this.game, p = g.player, now = performance.now();
    for (const s of this.list.values()) {
      const { def, av } = s;
      if (s.removeAt && now > s.removeAt) { s.av.dispose(); this.list.delete(s.def.id); continue; }
      if (s.deadUntil) {
        if (now < s.deadUntil || s.def.temp) continue;
        s.deadUntil = 0; this.dead.delete(g.roomId + ':' + def.id);
        av.setCorpse(false);
        s.hp = s.maxHp; s.ai = { state: 'idle', t: 0 }; s.phase2 = false; av.x = def.x; av.z = def.z; av.setHp(s.maxHp, def.attackable ? s.maxHp : null);
        av.setVisible(true);
      }
      const toP = Math.hypot(p.x - av.x, p.z - av.z);
      // NPCs da vila: trabalhando (martelo, escrevendo, balcão) e emotes de vez em quando
      if (!def.hostile && av.kind === 'person') {
        const busy = g.workNpc === s || g.talk?.npc === s;
        const work = settings.npcWork && !busy ? def.work || null : null;
        if (av.work !== work) { av.work = work; if (work === 'hammer') av.setWeapon(HAMMER_SVG, { len: 0.7, wid: 1 }); else if (av.weaponKey === HAMMER_SVG) av.setWeapon(null); }
        if (work) {
          av.rot = work === 'hammer' ? Math.PI / 2 : 0; av.speed = 0;
          if (work === 'hammer' && (s.workT = (s.workT || 0) - dt) <= 0) { s.workT = 1.1; av.attack(av.rot); if (toP < 9) sound.play('clank'); }
          if (work === 'write' && Math.random() < dt * 0.06) av.setExpression(['serious', 'confused', 'whistle'][Math.floor(Math.random() * 3)], 2.5);
          if (work === 'counter' && Math.random() < dt * 0.04) av.setExpression(['happy', 'whistle', 'wink'][Math.floor(Math.random() * 3)], 2.5);
          av.update(dt, g.camYaw, (x, z, y) => this.view.surfaceAt(x, z, y));
          continue;
        }
        if (settings.npcEmotes && !busy && Math.random() < dt * 0.035) av.setExpression(['happy', 'whistle', 'laugh', 'sleepy', 'surprised', 'wink', 'love', 'confused', 'smug', 'star', 'shy', 'serious'][Math.floor(Math.random() * 12)], 2.5);
      }
      // escalando uma parede: sobe colado nela e depois entra no topo
      if (s.climb) {
        const c = s.climb;
        av.py = Math.min(c.top, (av.py ?? av.y) + settings.climbSpeed * settings.npcClimbSpeed / 100 * dt);
        av.x = c.x; av.z = c.z; av.speed = 1;
        if (av.py >= c.top - 0.001) { av.x += c.nx * 0.45; av.z += c.nz * 0.45; av.y = c.top; av.py = null; s.climb = null; }
        av.update(dt, g.camYaw, (x, z, y) => this.view.surfaceAt(x, z, y));
        continue;
      }
      // estados do inimigo: veneno/fogo tiram vida; sono/paralisia deixam parado
      if (s.st) {
        const st = s.st; st.t -= dt; st.k -= dt;
        if ((st.type === 'poison' || st.type === 'fire') && st.k <= 0) {
          st.k = st.type === 'fire' ? settings.fireTick : settings.poisonTick;
          s.hp -= (st.type === 'fire' ? settings.fireDmg : settings.poisonDmg) * settings.playerDmgScale; av.setHp(s.hp, s.maxHp); av.flash();
          g.floatText(av.x, av.z, '-' + Math.round((st.type === 'fire' ? settings.fireDmg : settings.poisonDmg) * settings.playerDmgScale), 'dmg', av.h);
          if (s.hp <= 0) { this.kill(s); continue; }
        }
        if (st.t <= 0) s.st = null;
        else if (st.type === 'sleep' || st.type === 'paralysis') { av.speed = 0; av.update(dt, g.camYaw, (x, z, y) => this.view.surfaceAt(x, z, y)); continue; }
      }
      // barra de vida só em combate e de perto (sendo atacado, atacando ou na mira)
      s.combatT = Math.max(0, (s.combatT || 0) - dt);
      if (def.hostile && !g.dead && toP < def.aggro * settings.enemyAggroMul / 100) s.combatT = Math.max(s.combatT, 1.5);
      av.showHp(def.attackable && !s.hidden && toP < 7 && (s.combatT > 0 || g.lock === s) && !(def.boss && settings.bossBar) && (def.boss ? settings.bossHpBars !== false : settings.mobHpBars !== false));
      av.nameOn = settings.showNames && toP < settings.nameDistance;
      let tx = null, tz = null, speed = def.speed;
      s.wait -= dt; s.atkCd -= dt;
      const homeD = Math.hypot(av.x - def.x, av.z - def.z);
      const leash = (def.radius + def.aggro * settings.enemyAggroMul / 100 + 4) * settings.aiLeash / 100;
      let direct = null;
      const fight = def.hostile ? (def.boss && g.room?.quads ? this.bossBrain(s, dt, toP) : this.hostileAI(s, dt, toP, homeD, leash)) : null;
      if (s.hidden) { s.vx = s.vy = 0; }
      if (fight) { ({ tx, tz } = fight); speed = fight.speed ?? speed; direct = fight.direct || null; }
      else if (def.behavior === 'follow' && toP < 10 && toP > 1.6) {
        tx = p.x; tz = p.z;
      } else if (def.behavior === 'wander' || (def.hostile && homeD > def.radius + 0.5) || (def.behavior === 'idle' && def.speed > 0 && toP > 3)) {
        // NPCs "parados" também dão uma voltinha de vez em quando (raio curto, pausas longas)
        const idle = def.behavior === 'idle';
        if (!s.target && s.wait <= 0) {
          const a = Math.random() * Math.PI * 2, r = Math.random() * (idle ? Math.min(1.5, def.radius) : def.radius);
          s.target = { x: def.x + Math.cos(a) * r, z: def.z + Math.sin(a) * r };
        }
        if (s.target) {
          tx = s.target.x; tz = s.target.z;
          if (Math.hypot(tx - av.x, tz - av.z) < 0.3) { s.target = null; s.wait = idle ? 5 + Math.random() * 8 : 1 + Math.random() * 3; tx = null; }
        }
      } else if (def.behavior === 'idle' && toP < 3 && s.wait <= 0) {
        // vira para o jogador quando perto
        let d = Math.atan2(p.x - av.x, p.z - av.z) - av.rot; d = Math.atan2(Math.sin(d), Math.cos(d));
        av.rot += d * Math.min(1, dt * 5);
      }
      if (s.wait > 0 && !fight) tx = null;
      let wx = 0, wz = 0;
      if (tx != null) {
        const dx = tx - av.x, dz = tz - av.z, m = Math.hypot(dx, dz) || 1;
        wx = dx / m * speed; wz = dz / m * speed;
        let d = Math.atan2(dx, dz) - av.rot; d = Math.atan2(Math.sin(d), Math.cos(d));
        av.rot += d * Math.min(1, dt * 8);
      }
      const k = 1 - Math.exp(-8 * dt);
      if (direct) { s.vx = direct.vx; s.vz = direct.vz; }
      else { s.vx += (wx - s.vx) * k; s.vz += (wz - s.vz) * k; }
      // separação: inimigos não se empilham
      if (def.hostile) for (const o of this.list.values()) {
        if (o === s || o.deadUntil || !o.def.hostile) continue;
        const dx = av.x - o.av.x, dz = av.z - o.av.z, d = Math.hypot(dx, dz);
        if (d > 0.01 && d < 0.75) { s.vx += dx / d * (0.75 - d) * 6; s.vz += dz / d * (0.75 - d) * 6; }
      }
      const ox = av.x, oz = av.z;
      av.x += (s.vx + s.kx) * dt; av.z += (s.vz + s.kz) * dt;
      s.kx *= Math.exp(-10 * dt); s.kz *= Math.exp(-10 * dt);
      const bx = av.x, bz = av.z;
      av.cliff = null;
      resolve(av, NPC_R * (def.boss ? (s.brain ? 1.25 : 2.2) : 1), this.view);
      // chefe derruba árvores e plantas no caminho
      if (def.boss && settings.bossBreaksObjects && (s.smashT = (s.smashT || 0) - dt) <= 0) { s.smashT = 0.35; g.smashArea(av.x, av.z, 1.3, settings.bossObjDmg); }
      // inimigos também escalam: empurrando uma parede baixa o bastante na direção do alvo
      if (def.hostile && !def.boss && settings.npcClimb && av.cliff && tx != null && av.cliff.top - (av.y || 0) <= settings.climbMaxLevels * (+settings.levelHeight || 1) + 0.01) {
        const c = av.cliff, push = -(c.nx * wx + c.nz * wz) / (Math.hypot(wx, wz) || 1);
        s.climbT = push > 0.4 ? (s.climbT || 0) + dt : 0;
        if (s.climbT > settings.climbTime + 0.2) { s.climb = { top: c.top, x: av.x, z: av.z, nx: -c.nx, nz: -c.nz }; s.climbT = 0; }
      } else s.climbT = 0;
      if (s.ai.state === 'charge' && Math.hypot(av.x - bx, av.z - bz) > 0.02) { s.ai.state = 'recover'; s.ai.t = settings.aiRecover * 2; g.floatText(av.x, av.z, 'tonto!', 'miss', av.h); } // bateu na parede
      // não atravessa o jogador
      const pd = Math.hypot(av.x - p.x, av.z - p.z), minD = NPC_R + settings.playerRadius;
      if (pd < minD && pd > 1e-4) { av.x = p.x + (av.x - p.x) / pd * minD; av.z = p.z + (av.z - p.z) / pd * minD; }
      if (tx != null && Math.hypot(av.x - ox, av.z - oz) < speed * dt * 0.2 && s.target) { s.target = null; s.wait = 0.5; }
      av.speed = Math.hypot(av.x - ox, av.z - oz) / Math.max(dt, 1e-3);
      av.windup = s.ai.state === 'windup' ? s.ai.t : 0;
      av.update(dt, g.camYaw, (x, z, y) => this.view.surfaceAt(x, z, y));
    }
  }

  // ---------- IA de combate (estilo action RPG) ----------
  // Estados: idle → alert (!) → chase → windup (aviso) → attack/charge/disparo → recover (vulnerável) → chase.
  // Também: return (volta pra casa se o jogador some), flee (foge com pouca vida).
  // ---------- chefes: autômato de pilha (pilha de objetivos) ----------
  // patrol (anda entre os 9 quadrantes) → hunt (luta) → flee (depois de apanhar, foge para outro quadrante)
  // → recover → volta a caçar; ataques especiais (mergulho, toca, pulo nas árvores) entram na pilha.
  bossBrain(s, dt, toP) {
    const g = this.game, p = g.player, { def, av } = s, r = g.room;
    const B = s.brain || (s.brain = { stack: ['patrol'], took: 0, specialCd: settings.bossSpecialCd * 0.6, hazardCd: settings.hazardCd, trailT: 0, breathT: 0, t: 0, enter: true });
    const top = () => B.stack[B.stack.length - 1];
    const push = st => { B.stack.push(st); B.enter = true; B.path = null; B.t = 0; };
    const pop = () => { if (B.stack.length > 1) B.stack.pop(); B.enter = true; B.path = null; B.t = 0; };
    const sp = def.speed * settings.aiSpeed / 100 * (s.limp ? settings.bossLimpSpeed / 100 : 1);
    const aggro = def.aggro * settings.enemyAggroMul / 100 * 1.4;
    const seen = !g.dead && toP < aggro;
    // estágios de vida: uma parte cai; depois manca e respira pesado
    const f = s.hp / s.maxHp;
    if (!s.partDropped && f <= settings.bossPartHp / 100) this.bossBreak(s);
    if (!s.limp && f <= settings.bossLimpHp / 100) { s.limp = true; g.floatText(av.x, av.z, 'está mancando...', 'miss', av.h + 0.4); }
    av.limp = !!s.limp;
    if (s.limp && (B.breathT -= dt) <= 0) { B.breathT = 1.6; if (toP < 12) sound.play('breath'); }
    // rastro de fogo e áreas no chão
    if (def.hazard === 'fire' && !s.hidden && av.speed > 0.5 && (B.trailT -= dt) <= 0) { B.trailT = 0.45; g.addHazard('fire', av.x, av.z, 0.8, settings.hazardTime * 0.6); }
    // quadrante do ponto
    const NQ = r.quads.length;
    // arena mais perto (o mapa tem 16 arenas, 4×4, de tamanhos diferentes)
    const quadOf = (x, z) => { let bi = 0, bd = 1e9; r.quads.forEach((q, i) => { const d = (q[0] - x) ** 2 + (q[1] - z) ** 2; if (d < bd) { bd = d; bi = i; } }); return bi; };
    const follow = speed => {
      if (!B.path || !B.path.length) return null;
      const [wx, wz] = B.path[0];
      if (Math.hypot(wx - av.x, wz - av.z) < 0.6) { B.path.shift(); if (!B.path.length) return null; }
      // travado: recalcula
      B.stuck = (B.stuck || 0) + (av.speed < 0.15 ? dt : -dt * 0.5);
      if (B.stuck > 1.5) { B.stuck = 0; B.path = this.findPath(av.x, av.z, B.goal[0], B.goal[1]); }
      const [nx, nz] = B.path?.[0] || [av.x, av.z];
      return { tx: nx, tz: nz, speed };
    };
    // arenas em ordem de distância pelo caminho (BFS a partir do chefe), sem a arena onde ele está
    const nearQuads = () => {
      const D = this.stepsFrom(av.x, av.z), here = quadOf(av.x, av.z);
      return r.quads.map((q, i) => [i, D[Math.floor(q[1]) * r.w + Math.floor(q[0])]]).filter(([i, d]) => i !== here && d >= 0).sort((a, b) => a[1] - b[1]).map(a => a[0]);
    };
    const goQuad = (q, speed) => { B.goal = r.quads[q]; B.goalQ = q; B.path = this.findPath(av.x, av.z, B.goal[0], B.goal[1]); };
    // fugiu o bastante? quer fugir de novo depois de apanhar X% da vida
    if (top() === 'hunt' && B.took >= s.maxHp * settings.bossFleeDmg / 100) { B.took = 0; push('flee'); g.floatText(av.x, av.z, 'fugindo!', 'alert', av.h + 0.4); }
    switch (top()) {
      case 'patrol': {
        if (seen) { push('hunt'); s.ai.state = 'alert'; s.ai.t = settings.aiReaction; g.floatText(av.x, av.z, '!', 'alert', av.h); sound.play('roar'); return { tx: null, speed: 0 }; }
        if (B.enter || !B.path || !B.path.length) {
          B.enter = false;
          // patrulha entre as arenas vizinhas (as 3 mais perto pelo caminho, não em linha reta)
          const near = nearQuads();
          goQuad(near[Math.floor(Math.random() * Math.min(3, near.length))] ?? quadOf(av.x, av.z));
          B.wait = settings.bossPatrolWait;
        }
        if (!B.path?.length) { B.wait -= dt; if (B.wait <= 0) B.enter = true; return { tx: null, speed: 0 }; }
        return follow(sp * 0.7) || { tx: null, speed: 0 };
      }
      case 'flee': {
        if (B.enter) {
          B.enter = false;
          // quadrante mais longe do jogador
          // entre as arenas perto (pelo caminho), a mais longe do jogador
          const near = nearQuads().slice(0, 5);
          let best = near[0] ?? quadOf(av.x, av.z), bd = -1;
          for (const i of near) { const q = r.quads[i], d = Math.hypot(q[0] - p.x, q[1] - p.z); if (d > bd) { bd = d; best = i; } }
          goQuad(best);
          s.ai.state = 'chase';
        }
        const mv = follow(sp * settings.bossFleeSpeed / 100);
        if (!mv) { pop(); push('recover'); B.t = settings.bossRecover; return { tx: null, speed: 0 }; }
        return mv;
      }
      case 'recover':
        B.t -= dt;
        if (B.t <= 0) { pop(); if (top() === 'patrol' && seen) push('hunt'); }
        return { tx: null, speed: 0 };
      case 'hunt': {
        if (!seen && toP > aggro * 2) { pop(); return { tx: null, speed: 0 }; }
        // ataque especial escondido
        B.specialCd -= dt;
        if (def.special && B.specialCd <= 0 && s.ai.state === 'chase') {
          const ok = def.special !== 'diver' || g.inWater || this.nearWater(p.x, p.z, 2);
          if (ok) { B.specialCd = settings.bossSpecialCd; push(def.special); B.phase = 'goto'; return { tx: null, speed: 0 }; }
        }
        // áreas no chão jogadas no jogador
        if (def.hazard && def.hazard !== 'fire' && (B.hazardCd -= dt) <= 0) {
          B.hazardCd = settings.hazardCd;
          g.addWarning(p.x, p.z, settings.hazardRadius, 0.7, () => g.addHazard(def.hazard, p.x + (Math.random() - 0.5), p.z + (Math.random() - 0.5), settings.hazardRadius, settings.hazardTime));
        }
        if (s.ai.state === 'idle' || s.ai.state === 'return') s.ai.state = 'chase';
        return this.hostileAI(s, dt, toP, 0, 1e9);
      }
      case 'diver': case 'digger': case 'jumper':
        return this.hiddenAttack(s, dt, top(), pop, push);
    }
    return null;
  }

  // ataques escondidos: vai até o lugar (água / árvore / chão), some, segue o jogador escondido,
  // mostra a sombra de aviso no chão e sai de surpresa naquele ponto
  hiddenAttack(s, dt, kind, pop, push) {
    const g = this.game, p = g.player, { def, av } = s, B = s.brain, r = g.room;
    const sp = def.speed * settings.aiSpeed / 100;
    B.t += dt;
    switch (B.phase) {
      case 'goto': {
        if (!B.spot) {
          if (kind === 'diver') B.spot = this.nearestCell(av.x, av.z, (x, z) => this.isWater(x, z), 25);
          else if (kind === 'jumper') { const t = this.nearestTree(av.x, av.z, 16); B.tree = t; B.spot = t ? [t.x + 0.5, t.z + 1.2] : null; }
          else B.spot = [av.x, av.z];
          if (!B.spot) { pop(); return { tx: null, speed: 0 }; }
          B.goal = B.spot; B.path = this.findPath(av.x, av.z, B.spot[0], B.spot[1]); B.t = 0;
        }
        const d = Math.hypot(B.spot[0] - av.x, B.spot[1] - av.z);
        if (d < 0.9 || B.t > 8) {
          B.phase = 'hide'; B.t = 0; s.hidden = true; av.setVisible(false); s.ai.state = 'chase'; av.windup = 0;
          sound.play(kind === 'diver' ? 'splash' : kind === 'digger' ? 'dig' : 'swing');
          g.floatText(av.x, av.z, kind === 'diver' ? 'mergulhou!' : kind === 'digger' ? 'cavou!' : 'pulou na árvore!', 'alert', 1.5);
          if (B.tree) g.view.shake(B.tree.id);
          return { tx: null, speed: 0 };
        }
        if (B.path?.length) { const [wx, wz] = B.path[0]; if (Math.hypot(wx - av.x, wz - av.z) < 0.6) B.path.shift(); }
        const [tx, tz] = B.path?.[0] || B.spot;
        return { tx, tz, speed: sp * 1.2 };
      }
      case 'hide': {
        // escondido: anda por baixo / pelas copas até perto do jogador
        const k = 1 - Math.exp(-dt * 1.2);
        av.x += (p.x - av.x) * k; av.z += (p.z - av.z) * k;
        if (B.tree && Math.random() < dt * 2) g.view.shake(B.tree.id);
        if (B.t > settings.hiddenStalk) {
          // o mergulhador só ataca quem está na água
          if (kind === 'diver' && !g.inWater && !this.nearWater(p.x, p.z, 1)) { B.phase = 'strike'; B.target = this.nearestCell(p.x, p.z, (x, z) => this.isWater(x, z), 20) || [av.x, av.z]; B.t = settings.hiddenWarn; B.noHit = true; return { tx: null, speed: 0 }; }
          B.phase = 'warn'; B.t = 0; B.target = [p.x, p.z]; B.noHit = false;
          g.addWarning(p.x, p.z, settings.hiddenRadius, settings.hiddenWarn);
        }
        return { tx: null, speed: 0, direct: { vx: 0, vz: 0 } };
      }
      case 'warn':
        if (B.t >= settings.hiddenWarn) B.phase = 'strike';
        return { tx: null, speed: 0, direct: { vx: 0, vz: 0 } };
      case 'strike': {
        const [x, z] = B.target;
        av.x = x; av.z = z; s.hidden = false; av.setVisible(true); av.y = g.view.surfaceAt(x, z, 0);
        sound.play(kind === 'diver' ? 'splash' : 'crash'); g.hitFeedback(1.2, false);
        if (!B.noHit && Math.hypot(p.x - x, p.z - z) < settings.hiddenRadius + settings.playerRadius) {
          const hb = g.hp;
          g.damagePlayer(Math.max(0.5, Math.round(def.damage * settings.hiddenDmg / 100 * 2) / 2), x, z, def.name);
          if (g.hp < hb && def.status && Math.random() * 100 < settings.statusChance) g.applyStatus(def.status);
        }
        g.smashArea(x, z, settings.hiddenRadius + 0.5, settings.bossObjDmg * 2);
        B.spot = null; B.tree = null; B.phase = null;
        pop(); push('recover'); B.t = settings.bossRecover * 0.6;
        return { tx: null, speed: 0 };
      }
    }
    pop();
    return { tx: null, speed: 0 };
  }

  // a parte do chefe cai: troféu no chão e sprite sem o pedaço (pessoas perdem o chapéu)
  bossBreak(s) {
    const g = this.game, { def, av } = s;
    s.partDropped = true;
    if (def.partId && ITEMS[def.partId]) g.gainItem(def.partId, 1, av.x, av.z); // vai direto para o inventário
    g.floatText(av.x, av.z, 'uma parte caiu!', 'alert', av.h + 0.5); sound.play('crash'); g.hitFeedback(1.4, false);
    if (def.sprite === 'person') { const l = { ...(def.look || {}), hat: 'none' }; av.setProfile(def.name, l); return; }
    const e = g.view.ts.get(def.sprite);
    if (!e?.svg) return;
    let entry = { ...e, id: e.id + '_broken', svg: brokenSvg(e.svg) };
    if (def.scale && def.scale !== 1) entry = { ...entry, w: e.w * def.scale, h: e.h * def.scale };
    const nav = new Avatar(g.scene, { name: def.name, labels: g.labels, sprite: entry, sheets: g.world.sheets, hue: def.hue || 0 });
    nav.x = av.x; nav.z = av.z; nav.rot = av.rot; nav.y = av.y;
    if (def.attackable) nav.setHp(s.hp, s.maxHp);
    av.dispose(); s.av = nav;
  }

  // ---------- grade: caminhos e buscas ----------
  passable(x, z) {
    const r = this.game.room;
    if (x < 1 || z < 1 || x >= r.w - 1 || z >= r.h - 1) return false;
    const k = z * r.w + x, gr = this.view.ts.get(r.ground[k]);
    return !!gr && gr.walk !== false && !(r.lv?.[k]) && !(r.ramp?.[k]);
  }
  isWater(x, z) { const r = this.game.room, g = r.ground[Math.floor(z) * r.w + Math.floor(x)]; return !!this.view.ts.get(g)?.slow; }
  nearWater(x, z, rad) { for (let dz = -rad; dz <= rad; dz++) for (let dx = -rad; dx <= rad; dx++) if (this.isWater(x + dx, z + dz)) return true; return false; }
  nearestCell(x, z, test, maxR) {
    const cx = Math.floor(x), cz = Math.floor(z);
    for (let d = 0; d <= maxR; d++) for (let dz = -d; dz <= d; dz++) for (let dx = -d; dx <= d; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== d) continue;
      const X = cx + dx, Z = cz + dz;
      if (test(X, Z) && this.passable(X, Z)) return [X + 0.5, Z + 0.5];
    }
    return null;
  }
  nearestTree(x, z, maxR) {
    const g = this.game, ts = g.view.ts;
    let best = null, bd = maxR;
    for (const o of Object.values(g.room.objects)) {
      const e = ts.get(o.t);
      if (!e || e.cat !== 'object' || e.h < 2.2 || g.destroyed?.has(o.id)) continue;
      const d = Math.hypot(o.x + 0.5 - x, o.z + 0.5 - z);
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  }
  // caminho mais curto pela grade (busca em largura); objetos não contam (o chefe derruba)
  // passos pelo caminho de (x0, z0) até cada célula (-1 = não alcança)
  stepsFrom(x0, z0) {
    const r = this.game.room, W = r.w, H = r.h, D = new Int32Array(W * H).fill(-1);
    const start = Math.floor(z0) * W + Math.floor(x0), q = [start]; D[start] = 0;
    for (let qi = 0; qi < q.length; qi++) {
      const k = q[qi], x = k % W, z = (k / W) | 0;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, nz = z + dz, nk = nz * W + nx;
        if (nx < 0 || nz < 0 || nx >= W || nz >= H || D[nk] !== -1) continue;
        // o alvo (centro da arena) conta mesmo se tiver algo em cima
        D[nk] = this.passable(nx, nz) ? D[k] + 1 : -2;
        if (D[nk] > 0) q.push(nk);
      }
    }
    for (const qq of r.quads) { const k = Math.floor(qq[1]) * W + Math.floor(qq[0]); if (D[k] === -2) { let m = -1; for (const o of [k - 1, k + 1, k - W, k + W]) if (D[o] >= 0 && (m < 0 || D[o] < m)) m = D[o]; D[k] = m < 0 ? -1 : m + 1; } }
    return D;
  }

  findPath(x0, z0, x1, z1) {
    const r = this.game.room, W = r.w, H = r.h;
    const sx = Math.floor(x0), sz = Math.floor(z0), ex = Math.floor(x1), ez = Math.floor(z1);
    const prev = new Int32Array(W * H).fill(-1), start = sz * W + sx, end = ez * W + ex;
    const q = [start]; prev[start] = start;
    for (let qi = 0; qi < q.length; qi++) {
      const k = q[qi];
      if (k === end) break;
      const x = k % W, z = (k / W) | 0;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, nz = z + dz, nk = nz * W + nx;
        if (nx < 0 || nz < 0 || nx >= W || nz >= H || prev[nk] !== -1) continue;
        if (nk !== end && !this.passable(nx, nz)) continue;
        prev[nk] = k; q.push(nk);
      }
    }
    if (prev[end] === -1) return [[x1, z1]];
    const out = [];
    for (let k = end; k !== start; k = prev[k]) out.push([(k % W) + 0.5, ((k / W) | 0) + 0.5]);
    out.reverse();
    // pula pontos em linha reta (anda mais suave)
    return out.filter((pt, i) => i === out.length - 1 || i % 2 === 1);
  }

  hostileAI(s, dt, toP, homeD, leash) {
    const g = this.game, p = g.player, { def, av } = s, A = s.ai;
    const sp = def.speed * settings.aiSpeed / 100;
    const ang = Math.atan2(p.x - av.x, p.z - av.z);
    const face = (a, k = 10) => { let d = a - av.rot; d = Math.atan2(Math.sin(d), Math.cos(d)); av.rot += d * Math.min(1, dt * k); };
    const winT = def.windup * settings.aiWindup / 100;
    const cdBase = (def.ai === 'ranged' || def.ai === 'boss' ? def.fireRate : 1.1) / settings.aiAggro;
    A.t -= dt; s.atkCd -= 0;
    s.tele = null;
    const aggro = def.aggro * settings.enemyAggroMul / 100;
    const seen = !g.dead && toP < aggro;
    // jogador morto: ninguém continua atacando — todos desistem e voltam para casa
    if (g.dead) { if (A.state !== 'idle' && A.state !== 'return') { A.state = 'return'; av.windup = 0; } s.combatT = 0; }
    if (def.boss && s.hp <= s.maxHp * settings.bossPhase2 / 100 && !s.phase2) { s.phase2 = true; g.toast(`${def.name} ficou furioso!`); sound.play('roar'); g.floatText(av.x, av.z, 'FÚRIA!', 'dmg', av.h); }
    const spBoss = s.phase2 ? 1.35 : 1;
    switch (A.state) {
      case 'idle': case 'return':
        if (seen && homeD < leash) {
          A.state = 'alert'; A.t = settings.aiReaction; g.floatText(av.x, av.z, '!', 'alert', av.h); sound.play('alert'); s.combatT = 3; g.emit('tutorial', 'mobs'); g.emit('tutorial', 'attack');
          // avisa os companheiros por perto
          if (settings.aiGroupAlert > 0) for (const o of this.list.values()) if (o !== s && o.def.hostile && !o.deadUntil && (o.ai.state === 'idle' || o.ai.state === 'return') && Math.hypot(o.av.x - av.x, o.av.z - av.z) < settings.aiGroupAlert) { o.ai.state = 'alert'; o.ai.t = settings.aiReaction + 0.2; o.combatT = 3; }
          return { tx: null, speed: 0 };
        }
        if (A.state === 'return') { if (homeD < 0.6) A.state = 'idle'; return { tx: def.x, tz: def.z, speed: sp }; }
        return null; // patrulha normal (passear/parado)
      case 'alert':
        face(ang);
        if (A.t <= 0) { A.state = 'chase'; s.atkCd = 0.3; }
        return { tx: null, speed: 0 };
      case 'flee':
        if (A.t <= 0 || toP > aggro) { A.state = 'chase'; }
        return { tx: av.x - (p.x - av.x), tz: av.z - (p.z - av.z), speed: sp * 1.3 };
      case 'windup': {
        // parado avisando o golpe (dá tempo de esquivar)
        if (def.ai !== 'charger') face(ang, 4);
        A.dir = def.ai === 'charger' ? A.dir : av.rot;
        s.tele = { type: def.ai, dir: A.dir, x: av.x, z: av.z, prog: 1 - Math.max(0, A.t) / Math.max(0.05, A.winT), reach: def.reach, slam: A.move === 'slam' };
        if (A.t > 0) return { tx: null, speed: 0, direct: { vx: 0, vz: 0 } };
        return this.release(s, toP, ang, sp);
      }
      case 'attack': {
        // avanço curto do golpe corpo a corpo
        if (!A.hit && toP < def.reach * 0.85 + settings.playerRadius) { A.hit = true; this.strike(s); }
        if (A.t <= 0) { A.state = 'recover'; A.t = settings.aiRecover; }
        return { direct: { vx: Math.sin(A.dir) * sp * 4.5, vz: Math.cos(A.dir) * sp * 4.5 } };
      }
      case 'charge': {
        if (!A.hit && toP < 0.75) { A.hit = true; this.strike(s, 1.5); }
        if (A.t <= 0) { A.state = 'recover'; A.t = settings.aiRecover * 1.5; }
        return { direct: { vx: Math.sin(A.dir) * (A.chargeV || sp * 5), vz: Math.cos(A.dir) * (A.chargeV || sp * 5) } };
      }
      case 'recover':
        if (A.t <= 0) { A.state = 'chase'; s.atkCd = cdBase * (0.6 + Math.random() * 0.8); }
        return { tx: null, speed: 0, direct: { vx: s.vx * 0.85, vz: s.vz * 0.85 } };
      case 'chase': default: {
        if (!seen && toP > aggro * 1.5 || homeD > leash) { A.state = 'return'; return { tx: def.x, tz: def.z, speed: sp }; }
        if (settings.aiFlee && !def.boss && !def.dummy && s.maxHp > 2 && s.hp <= s.maxHp * settings.aiFleeHp / 100 && !A.fled && def.speed > 0) { A.fled = true; A.state = 'flee'; A.t = 2; g.floatText(av.x, av.z, '!!', 'alert', av.h); }
        face(ang);
        // limite de atacantes ao mesmo tempo (os outros ficam rondando)
        let busy = 0;
        if (settings.aiMaxAttackers > 0 && !def.boss) for (const o of this.list.values()) if (o !== s && ['windup', 'attack', 'charge'].includes(o.ai.state)) busy++;
        const ready = s.atkCd <= 0 && (settings.aiMaxAttackers <= 0 || def.boss || busy < settings.aiMaxAttackers);
        const startWindup = (move, mult = 1) => { A.state = 'windup'; A.move = move; A.t = A.winT = winT * mult / (def.boss ? spBoss : 1); A.dir = ang; A.hit = false; return { tx: null, speed: 0 }; };
        if (def.ai === 'boss') {
          if (settings.bossSummon && s.phase2) { A.summonT = (A.summonT ?? 4) - dt; if (A.summonT <= 0) { A.summonT = 12; this.summon(s); } }
          // golpes corpo a corpo sorteados pelos pesos das configurações
          if (ready && toP < def.reach * 1.8 + 0.6) {
            const W = [['slam', settings.bmSlam], ['sweep', settings.bmSweep], ['combo', settings.bmCombo], ['tail', toP < def.reach + 0.6 ? settings.bmTail : 0]];
            const tot = W.reduce((a, [, w]) => a + w, 0); let k = Math.random() * tot, mv = 'slam';
            for (const [m, w] of W) { if ((k -= w) <= 0) { mv = m; break; } }
            if (tot > 0) return startWindup(mv, mv === 'combo' ? 0.7 : mv === 'sweep' ? 1.2 : 1);
          }
          if (ready && toP > 3 && toP < settings.bmLeapRange && Math.random() * 100 < settings.bmLeap) return startWindup('leap', 1.3);
          if (ready && toP > 2.5 && toP < aggro && Math.random() * 100 < settings.bmCharge) { A.dir = ang; return startWindup('bcharge', 1.1); }
          if (ready && toP < aggro + 2) return startWindup(s.phase2 && Math.random() < 0.5 ? 'burst' : 'spread', 0.8);
          return { tx: p.x, tz: p.z, speed: toP > def.reach ? sp * spBoss : 0 };
        }
        if (def.ai === 'ranged') {
          if (ready && toP < aggro + 1) return startWindup('shot', 1);
          // mantém distância: recua se perto, aproxima se longe, circula no meio
          if (def.speed <= 0) return { tx: null, speed: 0 };
          if (toP < settings.aiRangedMin) return { tx: av.x - (p.x - av.x), tz: av.z - (p.z - av.z), speed: sp };
          if (toP > settings.aiRangedMax) return { tx: p.x, tz: p.z, speed: sp };
          return this.strafe(s, ang, sp * 0.7 * settings.aiStrafeSpeed / 100);
        }
        if (def.ai === 'charger') {
          if (ready && toP > 1.6 && toP < settings.aiChargeRange) return startWindup('charge', 1.4);
          if (toP < 2.5) return { tx: av.x - (p.x - av.x), tz: av.z - (p.z - av.z), speed: sp }; // abre espaço para investir
          return toP > 5 ? { tx: p.x, tz: p.z, speed: sp } : this.strafe(s, ang, sp * 0.8 * settings.aiStrafeSpeed / 100);
        }
        // corpo a corpo
        if (ready && toP < def.reach + 0.5) return startWindup('melee', 1);
        if (!ready && toP < 2.6 && settings.aiStrafe) return this.strafe(s, ang, sp * 0.8 * settings.aiStrafeSpeed / 100);
        return { tx: p.x, tz: p.z, speed: sp * 1.2 };
      }
    }
  }

  strafe(s, ang, speed) {
    if (!settings.aiStrafe) return { tx: null, speed: 0 };
    const A = s.ai;
    A.strafeT = (A.strafeT ?? 0) - 1 / 60;
    if (A.strafeT <= 0) { A.strafeT = 1 + Math.random() * 1.5; A.strafeDir = Math.random() < 0.5 ? -1 : 1; }
    const a = ang + Math.PI / 2 * A.strafeDir;
    return { tx: s.av.x + Math.sin(a), tz: s.av.z + Math.cos(a), speed };
  }

  // fim do aviso: executa o golpe
  release(s, toP, ang, sp) {
    const g = this.game, { def, av } = s, A = s.ai;
    const rec = () => { A.state = 'recover'; A.t = settings.aiRecover; return { tx: null, speed: 0 }; };
    av.attack(A.dir);
    switch (A.move) {
      case 'melee': A.state = 'attack'; A.t = 0.18; return { direct: { vx: 0, vz: 0 } };
      case 'charge': {
        // dash: distância configurável (por NPC ou geral) na velocidade da investida
        A.chargeV = sp * 5 * settings.aiChargeSpeed / 100;
        A.state = 'charge'; A.t = (s.def.chargeDist || settings.aiChargeDist) / Math.max(0.5, A.chargeV);
        return { direct: { vx: 0, vz: 0 } };
      }
      case 'shot': {
        // mira com leve antecipação do movimento do jogador
        const pv = g.ctrl, lead = toP / (def.projSpeed * settings.projSpeedMul / 100);
        const la = settings.aiLead / 100, tx = g.player.x + pv.vx * lead * la, tz = g.player.z + pv.vz * lead * la;
        g.projectiles.fire({ x: av.x, z: av.z, dir: Math.atan2(tx - av.x, tz - av.z), speed: def.projSpeed, dmg: def.projDamage, owner: 'enemy', kind: def.sprite === 'urchin' ? 'spike' : 'ink', from: s });
        return rec();
      }
      case 'spread': case 'burst': {
        const n = A.move === 'burst' ? 14 : 5, spread = A.move === 'burst' ? Math.PI * 2 : 0.9;
        for (let i = 0; i < n; i++) {
          const a = A.move === 'burst' ? i / n * Math.PI * 2 : ang - spread / 2 + spread * i / (n - 1);
          g.projectiles.fire({ x: av.x, z: av.z, dir: a, speed: def.projSpeed * (A.move === 'burst' ? 0.8 : 1), dmg: def.projDamage, owner: 'enemy', kind: 'ink', from: s });
        }
        A.t = settings.aiRecover * 0.8; A.state = 'recover';
        return { tx: null, speed: 0 };
      }
      // giro: acerta tudo em volta
      case 'sweep': {
        if (toP < def.reach * settings.bmSweepRadius / 100 + settings.playerRadius) this.strike(s, settings.bmSweepDmg / 100);
        g.floatText(av.x, av.z, 'GIRO!', 'alert', 0.3); g.smashArea(av.x, av.z, def.reach * 1.4, settings.bossObjDmg);
        A.state = 'recover'; A.t = settings.aiRecover * 1.4; return { tx: null, speed: 0 };
      }
      // combo: três golpes seguidos para a frente
      case 'combo': {
        A.combo = (A.combo || 0) + 1;
        if (toP < def.reach * 1.2 + settings.playerRadius) this.strike(s, settings.bmComboDmg / 100);
        if (A.combo < 3) { A.state = 'windup'; A.move = 'combo'; A.t = A.winT = 0.22; A.dir = ang; return { tx: null, speed: 0 }; }
        A.combo = 0; A.state = 'recover'; A.t = settings.aiRecover * 1.5; return { tx: null, speed: 0 };
      }
      // rabada: acerta quem está atrás
      case 'tail': {
        const back = Math.cos(ang - av.rot) < 0.2;
        if (toP < def.reach * 1.5 + settings.playerRadius && (back || toP < def.reach)) this.strike(s, settings.bmTailDmg / 100);
        g.floatText(av.x, av.z, 'RABADA', 'alert', 0.3);
        A.state = 'recover'; A.t = settings.aiRecover; return { tx: null, speed: 0 };
      }
      // salto: marca a sombra onde você está e cai em cima
      case 'leap': {
        const tx = g.player.x, tz = g.player.z, r0 = def.reach * 1.3;
        s.hidden = true; av.setVisible(false);
        g.addWarning(tx, tz, r0, settings.hiddenWarn * 0.8, () => {
          av.x = tx; av.z = tz; s.hidden = false; av.setVisible(true); sound.play('crash'); g.hitFeedback(1.3, false);
          if (Math.hypot(g.player.x - tx, g.player.z - tz) < r0 + settings.playerRadius) this.strike(s, settings.bmLeapDmg / 100);
          g.smashArea(tx, tz, r0 + 0.5, settings.bossObjDmg * 2);
        });
        A.state = 'recover'; A.t = settings.hiddenWarn * 0.8 + settings.aiRecover; return { tx: null, speed: 0, direct: { vx: 0, vz: 0 } };
      }
      // investida do chefe: corre em linha reta derrubando o que estiver no caminho
      case 'bcharge': {
        A.chargeV = sp * 6 * settings.aiChargeSpeed / 100;
        A.state = 'charge'; A.t = settings.bmChargeDist / Math.max(0.5, A.chargeV);
        return { direct: { vx: 0, vz: 0 } };
      }
      case 'slam': {
        if (toP < def.reach + settings.playerRadius) this.strike(s, 1);
        g.floatText(av.x, av.z, 'POW', 'alert', 0.3);
        A.state = 'recover'; A.t = settings.aiRecover * 1.6;
        return { tx: null, speed: 0 };
      }
    }
    return rec();
  }

  strike(s, mult = 1) {
    const g = this.game, p = g.player;
    if (g.dead) return;
    if (Math.abs((s.av.y || 0) - (p.y || 0)) > 1.3) return; // em outro nível: o golpe não alcança
    if (Math.random() * 100 < settings.npcHitChance) {
      const hpBefore = g.hp;
      g.damagePlayer(Math.max(0.5, Math.round(s.def.damage * mult * settings.enemyDmgMul / 100 * 2) / 2), s.av.x, s.av.z, s.def.name);
      if (g.hp < hpBefore && s.def.status && Math.random() * 100 < settings.statusChance) g.applyStatus(s.def.status);
    }
    else { g.floatText(p.x, p.z, 'Desviou!', 'miss', p.h); sound.play('miss'); }
  }

  // chefe invoca ajudantes temporários (não são salvos no mundo)
  summon(boss) {
    const alive = [...this.list.values()].filter(o => o.def.temp && !o.deadUntil).length;
    if (alive >= 4) return;
    for (let i = 0; i < 2; i++) {
      const a = Math.random() * Math.PI * 2;
      const def = sanitizeNpc({ id: 'tmp' + makeId('n'), name: 'Filhote', sprite: 'octopus', x: boss.av.x + Math.cos(a) * 1.5, z: boss.av.z + Math.sin(a) * 1.5, behavior: 'wander', radius: 3, speed: 1.6, hostile: true, attackable: true, ai: 'melee', hp: 2, damage: 1, respawn: 0, aggro: 10 });
      def.temp = true;
      const st = this.spawn(def);
      st.ai = { state: 'chase', t: 0 };
    }
    this.game.floatText(boss.av.x, boss.av.z, 'Invocou filhotes!', 'alert', boss.av.h);
  }

  updateLabels(camera, w, h) { for (const s of this.list.values()) if (!s.deadUntil) s.av.updateLabel(camera, w, h); }
}

// ---------- itens no chão ----------
const itemTex = new Map();
function itemMaterial(id) {
  if (itemTex.has(id)) return itemTex.get(id);
  const mat = curved(new THREE.MeshBasicMaterial({ alphaTest: 0.5, side: THREE.DoubleSide }));
  svgCanvas(ITEMS[id].svg, 96, 96).then(c => { mat.map = canvasTexture(c); mat.needsUpdate = true; });
  itemTex.set(id, mat);
  return mat;
}
const itemGeo = new THREE.PlaneGeometry(0.55, 0.55).translate(0, 0.3, 0);

export class Pickups {
  constructor(game) { this.game = game; this.items = []; }
  take(it) {
    const g = this.game, i = this.items.indexOf(it);
    if (i < 0) return;
    sound.play('pickup');
    // armas corpo a corpo vão para o arsenal da cabana
    if (ITEMS[it.id].kind === 'weapon' && !ITEMS[it.id].ranged) { g.addToArsenal(it.id); g.toast(`${ITEMS[it.id].name} foi para o arsenal da sua cabana.`); }
    else { g.gainItem(it.id, it.n || 1); g.toast(`+${it.n || 1} ${ITEMS[it.id].name}`); }
    g.dirty = true;
    g.scene.remove(it.mesh);
    this.items.splice(i, 1);
    g.emit('inventory');
  }
  clear() { for (const it of this.items) this.game.scene.remove(it.mesh); this.items = []; }
  drop(id, x, z, n = 1) {
    const m = new THREE.Mesh(itemGeo, itemMaterial(id));
    m.frustumCulled = false;
    const a = Math.random() * Math.PI * 2;
    const it = { id, n, x: x + Math.cos(a) * 0.4, z: z + Math.sin(a) * 0.4, mesh: m, t: 0, room: this.game.roomId };
    this.items.push(it);
    this.game.scene.add(m);
  }
  update(dt) {
    const g = this.game, p = g.player;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.t += dt;
      it.mesh.visible = it.room === g.roomId;
      if (!it.mesh.visible) continue;
      it.mesh.position.set(it.x, g.view.objY(it.x, it.z) + Math.abs(Math.sin(it.t * 3)) * 0.12, it.z);
      it.mesh.rotation.y = g.camYaw;
      void p; // só é pego ao interagir (veja take)
    }
  }
}

// ---------- projéteis (inimigos e flechas do jogador) ----------
const PROJ_SVG = {
  ink: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="11" fill="#5a2a6a" stroke="#24323a" stroke-width="2.5"/><circle cx="12" cy="12" r="3" fill="#b06a9a"/></svg>',
  spike: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path d="M16 2l5 14l-5 14l-5 -14z" fill="#3e3460" stroke="#24323a" stroke-width="2"/></svg>',
  arrow: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 64"><path d="M8 58V10" stroke="#8a6a48" stroke-width="3"/><path d="M8 2l5 10h-10z" fill="#9aa4ac" stroke="#24323a" stroke-width="1.4"/><path d="M8 58l-5 4M8 58l5 4M8 52l-5 4M8 52l5 4" stroke="#d0614a" stroke-width="2.4"/></svg>',
};
const projMats = {};
function projMaterial(kind) {
  if (projMats[kind]) return projMats[kind];
  const m = curved(new THREE.MeshBasicMaterial({ alphaTest: 0.5, side: THREE.DoubleSide }));
  svgCanvas(PROJ_SVG[kind], kind === 'arrow' ? 32 : 64, kind === 'arrow' ? 128 : 64).then(c => { m.map = canvasTexture(c); m.needsUpdate = true; });
  return (projMats[kind] = m);
}
const projGeo = { ball: new THREE.PlaneGeometry(0.34, 0.34), arrow: new THREE.PlaneGeometry(0.16, 0.62) };

export class Projectiles {
  constructor(game) { this.game = game; this.list = []; }
  clear() { for (const p of this.list) this.game.scene.remove(p.mesh); this.list = []; }

  fire({ x, z, dir, speed, dmg, owner, kind, from = null, chance = 1 }) {
    const g = this.game;
    const sp = speed * (owner === 'enemy' ? settings.projSpeedMul / 100 : 1);
    const mesh = new THREE.Mesh(kind === 'arrow' ? projGeo.arrow : projGeo.ball, projMaterial(kind));
    mesh.frustumCulled = false;
    g.scene.add(mesh);
    if (owner === 'enemy') sound.play('shoot');
    if (owner === 'enemy') dmg = Math.max(0.5, Math.round(dmg * settings.projDmgMul / 100 * 2) / 2);
    const p = { x: x + Math.sin(dir) * 0.35, z: z + Math.cos(dir) * 0.35, vx: Math.sin(dir) * sp, vz: Math.cos(dir) * sp, dir, dmg, owner, kind, from, chance, life: 3, mesh, spin: 0 };
    this.list.push(p);
    return p;
  }

  update(dt) {
    const g = this.game, pl = g.player;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.x += p.vx * dt; p.z += p.vz * dt; p.life -= dt;
      let dead = p.life <= 0;
      // paredes/objetos sólidos (água não bloqueia projéteis)
      const cx = Math.floor(p.x), cz = Math.floor(p.z), ge = g.view.groundAt(cx, cz);
      if (!ge) dead = true;
      else { const oid = g.view.occ.get(cx + ',' + cz), o = oid && g.room.objects[oid], oe = o && g.view.ts.get(o.t); if (oe?.solid) dead = true; }
      if (!dead && p.owner === 'enemy' && !g.dead && Math.hypot(p.x - pl.x, p.z - pl.z) < settings.playerRadius + 0.18) {
        const hb = g.hp;
        g.damagePlayer(p.dmg, p.x - p.vx, p.z - p.vz, p.from?.def?.name || ''); dead = true;
        if (g.hp < hb && p.from?.def?.status && Math.random() * 100 < settings.statusChance) g.applyStatus(p.from.def.status);
      }
      if (!dead && p.owner === 'player') for (const s of g.npcs.list.values()) {
        if (s.deadUntil || !s.def.attackable || s.hidden) continue;
        if (Math.hypot(p.x - s.av.x, p.z - s.av.z) < 0.3 + 0.18 * (s.def.boss ? 2.5 : 1)) {
          if (Math.random() > p.chance) { g.floatText(s.av.x, s.av.z, 'Errou!', 'miss', s.av.h); sound.play('miss'); }
          else g.npcs.damageNpc(s, p.dmg, p.x - p.vx, p.z - p.vz);
          dead = true; break;
        }
      }
      if (dead) { g.scene.remove(p.mesh); this.list.splice(i, 1); continue; }
      p.mesh.position.set(p.x, 0.55, p.z);
      // flecha aponta na direção do voo (mesma conta da espada); bolas giram
      const dx = Math.sin(p.dir), dz = Math.cos(p.dir);
      p.spin += dt * 8;
      p.mesh.rotation.set(0, g.camYaw, p.kind === 'arrow' ? Math.atan2(-dx, -dz * 0.5) : p.spin);
    }
  }
}

// sprite do chefe sem um pedaço (canto de cima à direita, com borda serrilhada)
export function brokenSvg(svg) {
  const m = svg.match(/viewBox="([\d.\-]+)\s+([\d.\-]+)\s+([\d.\-]+)\s+([\d.\-]+)"/);
  if (!m) return svg;
  const [x0, y0, W, H] = m.slice(1).map(Number);
  const pts = [[x0 + W * 0.58, y0 - 1]];
  for (let i = 1; i <= 6; i++) pts.push([x0 + W * (0.58 + (i % 2 ? 0.08 : -0.02) + i * 0.035), y0 + H * (i * 0.085)]);
  pts.push([x0 + W + 1, y0 + H * 0.52], [x0 + W + 1, y0 - 1]);
  const d = 'M' + pts.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L') + 'Z';
  const open = svg.match(/^<svg[^>]*>/)[0], inner = svg.slice(open.length).replace(/<\/svg>\s*$/, '');
  return `${open}<defs><mask id="brk" maskUnits="userSpaceOnUse" x="${x0}" y="${y0}" width="${W}" height="${H}"><rect x="${x0}" y="${y0}" width="${W}" height="${H}" fill="#fff"/><path d="${d}" fill="#000"/></mask></defs><g mask="url(#brk)">${inner}</g><path d="${d}" fill="none" stroke="#24323a" stroke-width="1.6" stroke-dasharray="3 2" opacity=".5"/></svg>`;
}

// martelo do ferreiro (para a animação de trabalho)
const HAMMER_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 96"><rect x="13" y="30" width="6" height="62" rx="2" fill="#8a6a48" stroke="#24323a" stroke-width="2"/><rect x="3" y="12" width="26" height="20" rx="3" fill="#7a868e" stroke="#24323a" stroke-width="2.4"/><path d="M5 16h22" stroke="#c8ccd0" stroke-width="2"/></svg>';
