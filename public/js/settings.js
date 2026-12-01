// Variáveis de jogabilidade ajustáveis pelo menu de configurações.
// Cada definição gera automaticamente um controle na interface.

import { MISSIONS } from '/shared/missions.js';
import { BIOME_NAMES } from '/shared/islands.js';

// abas = categorias (cat); dentro de cada aba, seções (group)
export const SETTINGS_DEF = [
  { cat: 'Jogador', group: 'Jogador', items: [
    { key: 'playerName', label: 'Nome', type: 'text', def: 'Aldeão' },
  ] },
  { cat: 'Jogador', group: 'Movimento', items: [
    { key: 'walkSpeed', label: 'Velocidade andando', type: 'range', min: 0.5, max: 10, step: 0.1, def: 3.2, unit: 'u/s' },
    { key: 'accel', label: 'Aceleração', type: 'range', min: 1, max: 60, step: 0.5, def: 18 },
    { key: 'friction', label: 'Frenagem', type: 'range', min: 1, max: 60, step: 0.5, def: 14 },
    { key: 'turnSpeed', label: 'Velocidade de giro', type: 'range', min: 1, max: 40, step: 0.5, def: 14 },
    { key: 'playerRadius', label: 'Raio de colisão', type: 'range', min: 0.1, max: 0.6, step: 0.01, def: 0.28 },
    { key: 'objCollision', label: 'Colidir com objetos (árvores, plantas, pedras...)', type: 'bool', def: true },
    { key: 'interactRange', label: 'Distância para interagir', type: 'range', min: 0.6, max: 4, step: 0.1, def: 1.6, unit: 'u' },
  ] },
  { cat: 'Jogador', group: 'Arma guardada', items: [
    { key: 'sheathInVillage', label: 'Guardar a arma dentro da vila (ilha principal)', type: 'bool', def: true },
    { key: 'sheathAlways', label: 'Andar sempre com a arma guardada (aparece só no golpe)', type: 'bool', def: false },
    { key: 'sheathStyle', label: 'Arma guardada fica', type: 'select', def: 'back', options: [['back', 'Nas costas'], ['hidden', 'Invisível']] },
  ] },
  { cat: 'Jogador', group: 'Vida', items: [
    { key: 'playerMaxHp', label: 'Vida máxima do jogador', type: 'range', min: 1, max: 40, step: 1, def: 10 },
    { key: 'invulnTime', label: 'Invencibilidade após dano', type: 'range', min: 0, max: 3, step: 0.1, def: 0.9, unit: 's' },
    { key: 'playerDmgNumbers', label: 'Mostrar o dano que eu levo', type: 'bool', def: true },
  ] },
  { cat: 'Jogador', group: 'Stamina e chance de acerto', items: [
    { key: 'staminaMax', label: 'Stamina máxima', type: 'range', min: 10, max: 300, step: 5, def: 100 },
    { key: 'staminaCost', label: 'Stamina por ataque', type: 'range', min: 0, max: 100, step: 1, def: 22 },
    { key: 'staminaRegen', label: 'Recuperação de stamina por segundo', type: 'range', min: 1, max: 100, step: 1, def: 28 },
    { key: 'staminaDelay', label: 'Espera antes de recuperar', type: 'range', min: 0, max: 3, step: 0.1, def: 0.7, unit: 's' },
    { key: 'staminaRegenMove', label: 'Recuperação de stamina andando (%)', type: 'range', min: 0, max: 200, step: 10, def: 100 },
    { key: 'exhaustDelay', label: 'Espera extra quando a stamina zera (s)', type: 'range', min: 0, max: 5, step: 0.1, def: 0 },
    { key: 'staminaRequire', label: 'Precisa ter stamina suficiente para atacar', type: 'bool', def: false },
    { key: 'baseHit', label: 'Chance base de acerto', type: 'range', min: 5, max: 100, step: 1, def: 80, unit: '%' },
    { key: 'hitAtZero', label: 'Chance de acerto com stamina zerada (% da chance base)', type: 'range', min: 0, max: 100, step: 5, def: 30 },
    { key: 'hitMin', label: 'Chance de acerto mínima (%)', type: 'range', min: 0, max: 100, step: 1, def: 5 },
    { key: 'hitMax', label: 'Chance de acerto máxima (%)', type: 'range', min: 0, max: 100, step: 1, def: 98 },
  ] },
  { cat: 'Jogador', group: 'Morte', items: [
    { key: 'testDeath', label: '💀 Morrer agora (testar a mensagem de morte)', type: 'action', action: 'testDeath' },
    { key: 'deathTitle', label: 'Título da mensagem', type: 'text', def: 'Você desmaiou' },
    { key: 'deathText', label: 'Texto abaixo do título', type: 'text', def: 'A maré te levou de volta à praia...' },
    { key: 'deathDelay', label: 'Tempo da mensagem na tela', type: 'range', min: 0.5, max: 8, step: 0.5, def: 2.5, unit: 's' },
    { key: 'deathColor', label: 'Cor do fundo', type: 'color', def: '#24323a' },
    { key: 'deathOpacity', label: 'Opacidade do fundo (%)', type: 'range', min: 0, max: 100, step: 5, def: 80 },
    { key: 'deathShowKiller', label: 'Mostrar quem derrotou você', type: 'bool', def: true },
    { key: 'deathTapToContinue', label: 'Tocar para continuar (senão continua sozinho)', type: 'bool', def: true },
    { key: 'deathTapText', label: 'Texto do “tocar para continuar”', type: 'text', def: 'Toque para continuar' },
    { key: 'deathRespawn', label: 'Renascer em', type: 'select', def: 'main', options: [['main', 'Início do mapa'], ['room', 'Entrada do cômodo atual']] },
    { key: 'deadFace', label: 'Cara de morto (olhos em X) ao morrer', type: 'bool', def: true },
  ] },
  { cat: 'Combate', group: 'Ataque', items: [
    { key: 'attackDamage', label: 'Dano base do ataque', type: 'range', min: 0, max: 20, step: 0.5, def: 1 },
    { key: 'attackRange', label: 'Alcance do ataque', type: 'range', min: 0.5, max: 4, step: 0.1, def: 1.3, unit: 'u' },
    { key: 'attackArc', label: 'Área do ataque (graus)', type: 'range', min: 20, max: 360, step: 5, def: 100, unit: '°' },
    { key: 'attackCooldown', label: 'Intervalo entre ataques', type: 'range', min: 0.05, max: 2, step: 0.05, def: 0.35, unit: 's' },
    { key: 'comboWindow', label: 'Tempo para emendar combo', type: 'range', min: 0.2, max: 2, step: 0.05, def: 0.9, unit: 's' },
    { key: 'lunge', label: 'Avanço ao atacar', type: 'range', min: 0, max: 10, step: 0.5, def: 3.5 },
    { key: 'knockback', label: 'Empurrão (knockback)', type: 'range', min: 0, max: 15, step: 0.5, def: 5 },
  ] },
  { cat: 'Combate', group: 'Poder', items: [
    { key: 'playerDmgScale', label: 'Escala do dano do jogador (arma inicial = 1 × isto)', type: 'range', min: 1, max: 200, step: 1, def: 50 },
    { key: 'mobBaseHp', label: 'Vida base dos inimigos comuns', type: 'range', min: 10, max: 3000, step: 10, def: 400 },
    { key: 'bossBaseHp', label: 'Vida base dos chefes', type: 'range', min: 100, max: 30000, step: 100, def: 4000 },
    { key: 'noVillageAttack', label: 'Não dá para atacar na vila (ilha principal)', type: 'bool', def: true },
  ] },
  { cat: 'Combate', group: 'Peso dos golpes', items: [
    { key: 'hitWeight', label: 'Peso geral dos golpes (%)', type: 'range', min: 0, max: 300, step: 10, def: 130 },
    { key: 'hitWindup', label: 'Atraso do dano no movimento da arma', type: 'range', min: 0, max: 0.4, step: 0.01, def: 0.08, unit: 's' },
    { key: 'swingSlow', label: 'Anda mais devagar enquanto golpeia (%)', type: 'range', min: 0, max: 100, step: 5, def: 55 },
    { key: 'camPunch', label: 'Tranco da câmera no impacto (%)', type: 'range', min: 0, max: 20, step: 1, def: 5 },
    { key: 'hitKnockMul', label: 'Força do empurrão (%)', type: 'range', min: 0, max: 300, step: 10, def: 130 },
    { key: 'hitFlash', label: 'Clarão branco no inimigo atingido', type: 'bool', def: true },
    { key: 'killSlowmo', label: 'Câmera lenta ao derrotar', type: 'range', min: 0, max: 1, step: 0.05, def: 0.25, unit: 's' },
    { key: 'killSlowmoScale', label: 'Velocidade na câmera lenta (%)', type: 'range', min: 5, max: 100, step: 5, def: 30 },
  ] },
  { cat: 'Inimigos', group: 'IA dos chefes', items: [
    { key: 'bossFleeDmg', label: 'Foge depois de perder (% da vida)', type: 'range', min: 5, max: 100, step: 5, def: 25 },
    { key: 'bossFleeSpeed', label: 'Velocidade fugindo (%)', type: 'range', min: 50, max: 250, step: 10, def: 140 },
    { key: 'bossRecover', label: 'Pausa antes de voltar a atacar', type: 'range', min: 0, max: 6, step: 0.25, def: 1.5, unit: 's' },
    { key: 'bossPatrolWait', label: 'Espera entre quadrantes patrulhando', type: 'range', min: 0, max: 10, step: 0.5, def: 2, unit: 's' },
    { key: 'bossPartHp', label: 'Uma parte cai com vida abaixo de (%)', type: 'range', min: 0, max: 90, step: 5, def: 50 },
    { key: 'bossLimpHp', label: 'Manca e respira pesado abaixo de (%)', type: 'range', min: 0, max: 60, step: 5, def: 20 },
    { key: 'bossLimpSpeed', label: 'Velocidade mancando (%)', type: 'range', min: 20, max: 100, step: 5, def: 55 },
    { key: 'shellMul', label: 'Dano no lado do casco (%)', type: 'range', min: 0, max: 100, step: 5, def: 25 },
    { key: 'bossBreaksObjects', label: 'Chefes derrubam árvores e objetos no caminho', type: 'bool', def: true },
    { key: 'bossObjDmg', label: 'Força do chefe contra objetos', type: 'range', min: 0, max: 20, step: 1, def: 4 },
  ] },
  { cat: 'Inimigos', group: 'Golpes corpo a corpo dos chefes', items: [
    { key: 'bmSlam', label: 'Peso: pancada', type: 'range', min: 0, max: 10, step: 1, def: 3 },
    { key: 'bmSweep', label: 'Peso: giro (acerta em volta)', type: 'range', min: 0, max: 10, step: 1, def: 2 },
    { key: 'bmCombo', label: 'Peso: combo de 3 golpes', type: 'range', min: 0, max: 10, step: 1, def: 2 },
    { key: 'bmTail', label: 'Peso: rabada (acerta atrás)', type: 'range', min: 0, max: 10, step: 1, def: 2 },
    { key: 'bmLeap', label: 'Chance do salto em cima de você (%)', type: 'range', min: 0, max: 100, step: 5, def: 25 },
    { key: 'bmCharge', label: 'Chance da investida (%)', type: 'range', min: 0, max: 100, step: 5, def: 20 },
    { key: 'bmLeapRange', label: 'Distância máxima do salto', type: 'range', min: 3, max: 20, step: 0.5, def: 9, unit: 'u' },
    { key: 'bmChargeDist', label: 'Distância da investida', type: 'range', min: 2, max: 20, step: 0.5, def: 8, unit: 'u' },
    { key: 'bmSweepRadius', label: 'Alcance do giro (% do alcance)', type: 'range', min: 100, max: 300, step: 10, def: 170 },
    { key: 'bmSweepDmg', label: 'Dano do giro (%)', type: 'range', min: 0, max: 300, step: 10, def: 100 },
    { key: 'bmComboDmg', label: 'Dano de cada golpe do combo (%)', type: 'range', min: 0, max: 300, step: 10, def: 60 },
    { key: 'bmTailDmg', label: 'Dano da rabada (%)', type: 'range', min: 0, max: 300, step: 10, def: 110 },
    { key: 'bmLeapDmg', label: 'Dano do salto (%)', type: 'range', min: 0, max: 400, step: 10, def: 160 },
  ] },
  { cat: 'Inimigos', group: 'Ataques escondidos e áreas no chão', items: [
    { key: 'bossSpecialCd', label: 'Intervalo dos ataques escondidos (mergulho, toca, árvore)', type: 'range', min: 3, max: 60, step: 1, def: 14, unit: 's' },
    { key: 'hiddenStalk', label: 'Tempo escondido seguindo você', type: 'range', min: 0.5, max: 8, step: 0.25, def: 2.5, unit: 's' },
    { key: 'hiddenWarn', label: 'Aviso da sombra antes do ataque', type: 'range', min: 0.2, max: 3, step: 0.05, def: 1, unit: 's' },
    { key: 'hiddenRadius', label: 'Raio do ataque surpresa', type: 'range', min: 0.5, max: 4, step: 0.1, def: 1.6, unit: 'u' },
    { key: 'hiddenDmg', label: 'Dano do ataque surpresa (% do dano do chefe)', type: 'range', min: 0, max: 400, step: 10, def: 180 },
    { key: 'hazardCd', label: 'Intervalo das áreas no chão (veneno, buraco, sono)', type: 'range', min: 1, max: 30, step: 0.5, def: 6, unit: 's' },
    { key: 'hazardTime', label: 'Duração das áreas no chão', type: 'range', min: 1, max: 30, step: 0.5, def: 8, unit: 's' },
    { key: 'hazardRadius', label: 'Raio das áreas no chão', type: 'range', min: 0.5, max: 4, step: 0.1, def: 1.4, unit: 'u' },
    { key: 'holeSlow', label: 'Velocidade dentro do buraco (%)', type: 'range', min: 10, max: 100, step: 5, def: 40 },
  ] },
  { cat: 'Mundo', group: 'Objetos destrutíveis', items: [
    { key: 'objDestructible', label: 'Árvores, plantas e pedras podem ser destruídas', type: 'bool', def: true },
    { key: 'objHpMul', label: 'Resistência dos objetos (%)', type: 'range', min: 10, max: 500, step: 10, def: 100 },
    { key: 'objRegrow', label: 'Tempo para voltar a crescer', type: 'range', min: 5, max: 900, step: 5, def: 120, unit: 's' },
  ] },
  { cat: 'Combate', group: 'Mira travada', items: [
    { key: 'lockRange', label: 'Distância para travar a mira em inimigos', type: 'range', min: 1, max: 30, step: 0.5, def: 8, unit: 'u' },
    { key: 'lockBreak', label: 'A mira destrava sozinha além de (% dessa distância)', type: 'range', min: 100, max: 300, step: 10, def: 150 },
    { key: 'lockStrafe', label: 'Velocidade andando travado (%)', type: 'range', min: 30, max: 100, step: 5, def: 80 },
    { key: 'lockAutoZoom', label: 'Zoom automático para manter jogador e alvo na tela', type: 'bool', def: true },
    { key: 'lockEdge', label: 'Margem da borda que ativa o zoom (% da tela)', type: 'range', min: 3, max: 30, step: 1, def: 12 },
    { key: 'lockZoomMax', label: 'Afastamento máximo da câmera (%)', type: 'range', min: 100, max: 400, step: 10, def: 220 },
    { key: 'lockFrame', label: 'Câmera entre jogador e alvo (0 = no jogador, 50 = no meio)', type: 'range', min: 0, max: 60, step: 5, def: 40 },
    { key: 'lockLine', label: 'Linha e círculo no alvo travado', type: 'bool', def: true },
  ] },
  { cat: 'Combate', group: 'Impacto', items: [
    { key: 'hitShake', label: 'Tremer a tela ao acertar', type: 'bool', def: true },
    { key: 'shakeAmount', label: 'Força do tremor', type: 'range', min: 0, max: 0.6, step: 0.01, def: 0.12 },
    { key: 'shakeDuration', label: 'Duração do tremor (s)', type: 'range', min: 0.05, max: 0.6, step: 0.01, def: 0.16 },
    { key: 'hitStop', label: 'Pausa de impacto / hit-stop (s)', type: 'range', min: 0, max: 0.2, step: 0.01, def: 0.06 },
    { key: 'shakeOnHurt', label: 'Tremer quando eu levo dano', type: 'bool', def: true },
    { key: 'hitVibrate', label: 'Vibrar o celular ao acertar', type: 'bool', def: false },
    { key: 'hitComic', label: 'Balão de impacto no acerto', type: 'bool', def: true },
    { key: 'hitComicOpacity', label: 'Opacidade do balão de impacto (%)', type: 'range', min: 0, max: 100, step: 5, def: 85 },
    { key: 'hitComicSize', label: 'Tamanho do balão de impacto (px)', type: 'range', min: 20, max: 140, step: 2, def: 56 },
    { key: 'floatArc', label: 'Números de dano em parábola', type: 'bool', def: true },
  ] },
  { cat: 'Combate', group: 'Reação ao dano', items: [
    { key: 'hurtBlink', label: 'Fechar os olhos ao levar golpe', type: 'bool', def: true },
    { key: 'hurtBlinkTime', label: 'Tempo de olhos fechados ao levar golpe (s)', type: 'range', min: 0.1, max: 1.5, step: 0.05, def: 0.35 },
    { key: 'hurtReact', label: 'Personagens reagem ao dano (careta e recuo)', type: 'bool', def: true },
    { key: 'hurtRecoil', label: 'Força do recuo ao levar dano (%)', type: 'range', min: 0, max: 300, step: 10, def: 100 },
  ] },
  { cat: 'Armas', group: 'Espada e escudo', items: [
    { key: 'w_sword_shield_dmg', label: 'Dano', type: 'range', min: 0, max: 20, step: 0.1, def: 1 },
    { key: 'w_sword_shield_range', label: 'Alcance', type: 'range', min: 0.5, max: 5, step: 0.1, def: 1.1, unit: 'u' },
    { key: 'w_sword_shield_arc', label: 'Abertura do golpe (graus)', type: 'range', min: 10, max: 360, step: 5, def: 80 },
    { key: 'w_sword_shield_stam', label: 'Stamina por golpe', type: 'range', min: 0, max: 100, step: 1, def: 12 },
    { key: 'w_sword_shield_cd', label: 'Intervalo entre golpes (s)', type: 'range', min: 0.05, max: 2, step: 0.05, def: 0.3 },
    { key: 'w_sword_shield_block', label: 'Chance de bloquear com o escudo (%)', type: 'range', min: 0, max: 100, step: 5, def: 30 },
    { key: 'w_sword_shield_cost', label: 'Preço no ferreiro (moedas)', type: 'range', min: 0, max: 999, step: 5, def: 25 },
    { key: 'w_sword_shield_lunge', label: 'Avanço ao atacar', type: 'range', min: 0, max: 10, step: 0.5, def: 2 },
    { key: 'w_sword_shield_knock', label: 'Empurrão no inimigo', type: 'range', min: 0, max: 20, step: 0.5, def: 5 },
    { key: 'w_sword_shield_hit', label: 'Bônus de chance de acerto (%)', type: 'range', min: -50, max: 50, step: 1, def: 0 },
    { key: 'w_sword_shield_size', label: 'Tamanho da arma na mão (%)', type: 'range', min: 50, max: 200, step: 5, def: 100 },
  ] },
  { cat: 'Armas', group: 'Espadas duplas', items: [
    { key: 'w_dual_dmg', label: 'Dano', type: 'range', min: 0, max: 20, step: 0.1, def: 0.8 },
    { key: 'w_dual_range', label: 'Alcance', type: 'range', min: 0.5, max: 5, step: 0.1, def: 1.0, unit: 'u' },
    { key: 'w_dual_arc', label: 'Abertura do golpe (graus)', type: 'range', min: 10, max: 360, step: 5, def: 80 },
    { key: 'w_dual_stam', label: 'Stamina por golpe', type: 'range', min: 0, max: 100, step: 1, def: 10 },
    { key: 'w_dual_cd', label: 'Intervalo entre golpes (s)', type: 'range', min: 0.05, max: 2, step: 0.05, def: 0.2 },
    { key: 'w_dual_cost', label: 'Preço no ferreiro (moedas)', type: 'range', min: 0, max: 999, step: 5, def: 40 },
    { key: 'w_dual_lunge', label: 'Avanço ao atacar', type: 'range', min: 0, max: 10, step: 0.5, def: 2.5 },
    { key: 'w_dual_knock', label: 'Empurrão no inimigo', type: 'range', min: 0, max: 20, step: 0.5, def: 3 },
    { key: 'w_dual_hit', label: 'Bônus de chance de acerto (%)', type: 'range', min: -50, max: 50, step: 1, def: 0 },
    { key: 'w_dual_size', label: 'Tamanho da arma na mão (%)', type: 'range', min: 50, max: 200, step: 5, def: 100 },
  ] },
  { cat: 'Armas', group: 'Lança e escudo', items: [
    { key: 'w_spear_shield_dmg', label: 'Dano', type: 'range', min: 0, max: 20, step: 0.1, def: 1.2 },
    { key: 'w_spear_shield_range', label: 'Alcance', type: 'range', min: 0.5, max: 5, step: 0.1, def: 2.2, unit: 'u' },
    { key: 'w_spear_shield_arc', label: 'Abertura do golpe (graus)', type: 'range', min: 10, max: 360, step: 5, def: 40 },
    { key: 'w_spear_shield_stam', label: 'Stamina por golpe', type: 'range', min: 0, max: 100, step: 1, def: 18 },
    { key: 'w_spear_shield_cd', label: 'Intervalo entre golpes (s)', type: 'range', min: 0.05, max: 2, step: 0.05, def: 0.4 },
    { key: 'w_spear_shield_block', label: 'Chance de bloquear com o escudo (%)', type: 'range', min: 0, max: 100, step: 5, def: 25 },
    { key: 'w_spear_shield_cost', label: 'Preço no ferreiro (moedas)', type: 'range', min: 0, max: 999, step: 5, def: 55 },
    { key: 'w_spear_shield_lunge', label: 'Avanço ao atacar', type: 'range', min: 0, max: 10, step: 0.5, def: 1.5 },
    { key: 'w_spear_shield_knock', label: 'Empurrão no inimigo', type: 'range', min: 0, max: 20, step: 0.5, def: 6 },
    { key: 'w_spear_shield_hit', label: 'Bônus de chance de acerto (%)', type: 'range', min: -50, max: 50, step: 1, def: 0 },
    { key: 'w_spear_shield_size', label: 'Tamanho da arma na mão (%)', type: 'range', min: 50, max: 200, step: 5, def: 100 },
  ] },
  { cat: 'Armas', group: 'Cutelo (duas mãos)', items: [
    { key: 'w_cleaver_dmg', label: 'Dano', type: 'range', min: 0, max: 20, step: 0.1, def: 2.5 },
    { key: 'w_cleaver_range', label: 'Alcance', type: 'range', min: 0.5, max: 5, step: 0.1, def: 1.5, unit: 'u' },
    { key: 'w_cleaver_arc', label: 'Abertura do golpe (graus)', type: 'range', min: 10, max: 360, step: 5, def: 170 },
    { key: 'w_cleaver_stam', label: 'Stamina por golpe', type: 'range', min: 0, max: 100, step: 1, def: 35 },
    { key: 'w_cleaver_cd', label: 'Intervalo entre golpes (s)', type: 'range', min: 0.05, max: 2, step: 0.05, def: 0.7 },
    { key: 'w_cleaver_cost', label: 'Preço no ferreiro (moedas)', type: 'range', min: 0, max: 999, step: 5, def: 75 },
    { key: 'w_cleaver_lunge', label: 'Avanço ao atacar', type: 'range', min: 0, max: 10, step: 0.5, def: 1 },
    { key: 'w_cleaver_knock', label: 'Empurrão no inimigo', type: 'range', min: 0, max: 20, step: 0.5, def: 10 },
    { key: 'w_cleaver_hit', label: 'Bônus de chance de acerto (%)', type: 'range', min: -50, max: 50, step: 1, def: 0 },
    { key: 'w_cleaver_size', label: 'Tamanho da arma na mão (%)', type: 'range', min: 50, max: 200, step: 5, def: 100 },
  ] },
  { cat: 'Armas', group: 'Espadão (duas mãos)', items: [
    { key: 'w_greatsword_dmg', label: 'Dano', type: 'range', min: 0, max: 20, step: 0.1, def: 2 },
    { key: 'w_greatsword_range', label: 'Alcance', type: 'range', min: 0.5, max: 5, step: 0.1, def: 2.4, unit: 'u' },
    { key: 'w_greatsword_arc', label: 'Abertura do golpe (graus)', type: 'range', min: 10, max: 360, step: 5, def: 55 },
    { key: 'w_greatsword_stam', label: 'Stamina por golpe', type: 'range', min: 0, max: 100, step: 1, def: 32 },
    { key: 'w_greatsword_cd', label: 'Intervalo entre golpes (s)', type: 'range', min: 0.05, max: 2, step: 0.05, def: 0.6 },
    { key: 'w_greatsword_cost', label: 'Preço no ferreiro (moedas)', type: 'range', min: 0, max: 999, step: 5, def: 85 },
    { key: 'w_greatsword_lunge', label: 'Avanço ao atacar', type: 'range', min: 0, max: 10, step: 0.5, def: 1.5 },
    { key: 'w_greatsword_knock', label: 'Empurrão no inimigo', type: 'range', min: 0, max: 20, step: 0.5, def: 8 },
    { key: 'w_greatsword_hit', label: 'Bônus de chance de acerto (%)', type: 'range', min: -50, max: 50, step: 1, def: 0 },
    { key: 'w_greatsword_size', label: 'Tamanho da arma na mão (%)', type: 'range', min: 50, max: 200, step: 5, def: 100 },
  ] },
  { cat: 'Armas', group: 'Escudo e armaduras', items: [
    { key: 'blockStamina', label: 'Stamina gasta ao bloquear', type: 'range', min: 0, max: 50, step: 1, def: 6 },
    { key: 'blockFront', label: 'Escudo só bloqueia golpes vindos da frente', type: 'bool', def: true },
    { key: 'armorLeatherDef', label: 'Armadura de couro: reduz o dano em (%)', type: 'range', min: 0, max: 90, step: 5, def: 20 },
    { key: 'armorLeatherCost', label: 'Armadura de couro: preço', type: 'range', min: 0, max: 999, step: 5, def: 40 },
    { key: 'armorIronDef', label: 'Armadura de ferro: reduz o dano em (%)', type: 'range', min: 0, max: 90, step: 5, def: 40 },
    { key: 'armorIronCost', label: 'Armadura de ferro: preço', type: 'range', min: 0, max: 999, step: 5, def: 100 },
  ] },
  { cat: 'Armas', group: 'Equipamentos dos chefes', items: [
    { key: 'bossGearDmg', label: 'Dano das armas dos chefes (% do tipo de arma)', type: 'range', min: 50, max: 300, step: 5, def: 130 },
    { key: 'bossGearTierDmg', label: 'Dano extra por pasta (%)', type: 'range', min: 0, max: 100, step: 5, def: 20 },
    { key: 'bossGearDef', label: 'Proteção das armaduras dos chefes (%)', type: 'range', min: 0, max: 90, step: 1, def: 35 },
    { key: 'bossGearDefTier', label: 'Proteção extra por pasta (%)', type: 'range', min: 0, max: 20, step: 1, def: 6 },
    { key: 'bossGearCost', label: 'Preço por pasta (moedas)', type: 'range', min: 0, max: 500, step: 10, def: 60 },
    { key: 'bossGearParts', label: 'Troféus do chefe por arma', type: 'range', min: 1, max: 6, step: 1, def: 2 },
    { key: 'bossGearCommon', label: 'Pinças extras por equipamento', type: 'range', min: 0, max: 10, step: 1, def: 2 },
    { key: 'bossArmorParts', label: 'Troféus por armadura (% da receita: tronco 3, pernas e cabeça 2, mãos e pés 1)', type: 'range', min: 30, max: 300, step: 10, def: 100 },
    { key: 'bossPartDrops', label: 'Troféus que o chefe solta ao ser derrotado', type: 'range', min: 1, max: 10, step: 1, def: 4 },
    { key: 'gearResist', label: 'Resistência ao efeito do chefe por peça de armadura dele (%)', type: 'range', min: 0, max: 40, step: 5, def: 15 },
    { key: 'elementChance', label: 'Chance da arma causar o seu efeito (%)', type: 'range', min: 0, max: 100, step: 5, def: 30 },
  ] },
  { cat: 'Jogador', group: 'Estados (veneno, fogo, sono, paralisia)', items: [
    { key: 'statusChance', label: 'Chance de um golpe com efeito pegar em você (%)', type: 'range', min: 0, max: 100, step: 5, def: 45 },
    { key: 'poisonTime', label: 'Veneno: duração', type: 'range', min: 1, max: 30, step: 1, def: 8, unit: 's' },
    { key: 'poisonDmg', label: 'Veneno: dano por tique', type: 'range', min: 0, max: 3, step: 0.25, def: 0.5 },
    { key: 'poisonTick', label: 'Veneno: intervalo entre tiques', type: 'range', min: 0.3, max: 4, step: 0.1, def: 1.5, unit: 's' },
    { key: 'fireTime', label: 'Fogo: duração (água apaga)', type: 'range', min: 1, max: 20, step: 1, def: 5, unit: 's' },
    { key: 'fireDmg', label: 'Fogo: dano por tique', type: 'range', min: 0, max: 3, step: 0.25, def: 0.5 },
    { key: 'fireTick', label: 'Fogo: intervalo entre tiques', type: 'range', min: 0.2, max: 3, step: 0.1, def: 0.7, unit: 's' },
    { key: 'sleepTime', label: 'Sono: duração (levar dano acorda)', type: 'range', min: 0.5, max: 10, step: 0.5, def: 3, unit: 's' },
    { key: 'sleepTapWake', label: 'Sono: cada toque tira (s)', type: 'range', min: 0, max: 2, step: 0.1, def: 0.4 },
    { key: 'paraTime', label: 'Paralisia: duração', type: 'range', min: 1, max: 15, step: 0.5, def: 5, unit: 's' },
    { key: 'paraSlow', label: 'Paralisia: velocidade (%)', type: 'range', min: 0, max: 100, step: 5, def: 50 },
    { key: 'paraFreeze', label: 'Paralisia: travadas a cada', type: 'range', min: 0.5, max: 5, step: 0.1, def: 1.6, unit: 's' },
    { key: 'immuneTime', label: 'Remédios protegem por', type: 'range', min: 0, max: 300, step: 10, def: 90, unit: 's' },
    { key: 'curePrice', label: 'Preço dos remédios na Marta', type: 'range', min: 0, max: 100, step: 1, def: 12 },
    { key: 'waterSlow', label: 'Velocidade na água rasa (%)', type: 'range', min: 20, max: 100, step: 5, def: 60 },
  ] },
  { cat: 'Economia', group: 'Missões e história', items: [
    { key: 'unlockCount', label: 'Missões da pasta anterior para abrir a próxima', type: 'range', min: 1, max: 4, step: 1, def: 4 },
    { key: 'tierHpMul', label: 'Vida extra dos inimigos por pasta (%)', type: 'range', min: 0, max: 150, step: 5, def: 35 },
    { key: 'tierDmgAdd', label: 'Dano extra dos inimigos por pasta', type: 'range', min: 0, max: 3, step: 0.25, def: 0.5 },
  ] },
  { cat: 'Economia', group: 'Moedas e loja', items: [
    { key: 'coinDrop', label: 'Moedas que cada inimigo solta (média)', type: 'range', min: 0, max: 20, step: 0.5, def: 2 },
    { key: 'potionPrice', label: 'Preço da poção de cura', type: 'range', min: 0, max: 200, step: 1, def: 10 },
    { key: 'clothesPrice', label: 'Preço das roupas na costureira', type: 'range', min: 0, max: 200, step: 1, def: 15 },
    { key: 'potionHeal', label: 'Vida que a poção recupera', type: 'range', min: 0.5, max: 40, step: 0.5, def: 4 },
    { key: 'herbMissionCount', label: 'Ervas para concluir a missão de coleta', type: 'range', min: 1, max: 30, step: 1, def: 5 },
    { key: 'herbsPerPotion', label: 'Ervas para fazer uma poção', type: 'range', min: 1, max: 20, step: 1, def: 2 },
    { key: 'herbRegrow', label: 'Tempo para a erva crescer de novo (s)', type: 'range', min: 5, max: 900, step: 5, def: 120 },
    { key: 'partDropChance', label: 'Chance de um monstro soltar uma parte (%)', type: 'range', min: 0, max: 100, step: 5, def: 70 },
    { key: 'smithNeedsParts', label: 'Ferreiro exige partes de monstros', type: 'bool', def: true },
    { key: 'missionKeep', label: 'Itens que dá para levar para casa no fim da missão', type: 'range', min: 1, max: 10, step: 1, def: 3 },
    { key: 'birdCutscene', label: 'Cena do pássaro ao ir e voltar das missões', type: 'bool', def: true },
    { key: 'birdSpeed', label: 'Velocidade da cena do pássaro (%)', type: 'range', min: 25, max: 300, step: 25, def: 100 },
    { key: 'birdGrabSpeed', label: 'Velocidade do pássaro pegando e deixando o personagem (%)', type: 'range', min: 50, max: 500, step: 25, def: 250 },
    { key: 'missionRewardMul', label: 'Recompensa das missões (%)', type: 'range', min: 0, max: 500, step: 10, def: 100 },
  ] },
  { cat: 'Inimigos', group: 'Inimigos', items: [
    { key: 'npcColorsBtn', label: '🎨 Cores dos NPCs desta sala', type: 'action', action: 'npcColors' },
    { key: 'enemyHpMul', label: 'Vida dos inimigos (%)', type: 'range', min: 10, max: 500, step: 10, def: 200 },
    { key: 'bossHpMul', label: 'Vida dos chefes (%)', type: 'range', min: 25, max: 400, step: 25, def: 100 },
    { key: 'enemyDmgMul', label: 'Dano dos golpes inimigos (%)', type: 'range', min: 0, max: 500, step: 10, def: 50 },
    { key: 'projDmgMul', label: 'Dano dos projéteis inimigos (%)', type: 'range', min: 0, max: 500, step: 10, def: 50 },
    { key: 'npcHitChance', label: 'Chance de acerto dos inimigos', type: 'range', min: 0, max: 100, step: 1, def: 65, unit: '%' },
    { key: 'enemyAggroMul', label: 'Distância de visão (%)', type: 'range', min: 20, max: 300, step: 10, def: 100 },
    { key: 'enemyRespawnMul', label: 'Tempo para renascer (%)', type: 'range', min: 10, max: 500, step: 10, def: 100 },
    { key: 'enemyDropMul', label: 'Chance de soltar itens (%)', type: 'range', min: 0, max: 300, step: 10, def: 100 },
  ] },
  { cat: 'Inimigos', group: 'IA: percepção', items: [
    { key: 'aiReaction', label: 'Tempo de reação ao perceber o jogador', type: 'range', min: 0, max: 2, step: 0.05, def: 0.45, unit: 's' },
    { key: 'aiLeash', label: 'Distância que perseguem antes de voltar (%)', type: 'range', min: 30, max: 400, step: 10, def: 100 },
    { key: 'aiGroupAlert', label: 'Raio em que avisam companheiros ao te ver (0 = não avisam)', type: 'range', min: 0, max: 20, step: 0.5, def: 0, unit: 'u' },
  ] },
  { cat: 'Inimigos', group: 'IA: ataques', items: [
    { key: 'aiAggro', label: 'Agressividade (frequência de ataques)', type: 'range', min: 0.3, max: 3, step: 0.1, def: 1 },
    { key: 'aiWindup', label: 'Duração do aviso antes do golpe (%)', type: 'range', min: 30, max: 250, step: 5, def: 100 },
    { key: 'aiRecover', label: 'Tempo vulnerável após atacar', type: 'range', min: 0, max: 2.5, step: 0.05, def: 0.6, unit: 's' },
    { key: 'aiTelegraph', label: 'Mostrar aviso do ataque no chão', type: 'bool', def: true },
    { key: 'aiMaxAttackers', label: 'Máximo de inimigos atacando ao mesmo tempo (0 = sem limite)', type: 'range', min: 0, max: 10, step: 1, def: 0 },
    { key: 'aiDodge', label: 'Chance de esquivar do meu golpe (%)', type: 'range', min: 0, max: 80, step: 5, def: 0 },
  ] },
  { cat: 'Inimigos', group: 'IA: movimento', items: [
    { key: 'aiSpeed', label: 'Velocidade dos inimigos (%)', type: 'range', min: 30, max: 250, step: 5, def: 100 },
    { key: 'aiStrafe', label: 'Andar em círculos ao redor do jogador', type: 'bool', def: true },
    { key: 'aiStrafeSpeed', label: 'Velocidade ao rondar (%)', type: 'range', min: 20, max: 250, step: 10, def: 100 },
    { key: 'aiFlee', label: 'Inimigos fracos fogem com pouca vida', type: 'bool', def: true },
    { key: 'aiFleeHp', label: 'Fogem com vida abaixo de (%)', type: 'range', min: 5, max: 70, step: 5, def: 25 },
    { key: 'aiChargeRange', label: 'Distância a partir da qual o corredor começa a investida', type: 'range', min: 2, max: 15, step: 0.5, def: 7, unit: 'u' },
    { key: 'aiChargeDist', label: 'Distância percorrida na investida (dash) dos corredores', type: 'range', min: 0.5, max: 15, step: 0.5, def: 6.5, unit: 'u' },
    { key: 'aiChargeSpeed', label: 'Velocidade da investida (%)', type: 'range', min: 30, max: 300, step: 10, def: 100 },
  ] },
  { cat: 'Inimigos', group: 'IA: atiradores', items: [
    { key: 'aiRangedMin', label: 'Atiradores recuam se você chegar a menos de', type: 'range', min: 0, max: 10, step: 0.5, def: 3, unit: 'u' },
    { key: 'aiRangedMax', label: 'Atiradores se aproximam se você estiver a mais de', type: 'range', min: 2, max: 20, step: 0.5, def: 6.5, unit: 'u' },
    { key: 'aiLead', label: 'Atiradores preveem seu movimento (%)', type: 'range', min: 0, max: 150, step: 10, def: 50 },
    { key: 'projSpeedMul', label: 'Velocidade dos projéteis (%)', type: 'range', min: 30, max: 250, step: 5, def: 100 },
  ] },
  { cat: 'Inimigos', group: 'Chefes', items: [
    { key: 'bossPhase2', label: 'Chefe muda de fase com (%) de vida', type: 'range', min: 10, max: 90, step: 5, def: 50 },
    { key: 'bossSummon', label: 'Chefe invoca ajudantes', type: 'bool', def: true },
    { key: 'bossBar', label: 'Barra de vida do chefe no topo', type: 'bool', def: true },
  ] },
  { cat: 'Tela (HUD)', group: 'Layout', items: [
    { key: 'hudEdit', label: '✋ Arrastar elementos da tela (layout da HUD)', type: 'action', action: 'hudEdit' },
    { key: 'hudReset', label: '↺ Layout da HUD padrão', type: 'action', action: 'hudReset' },
    { key: 'hudScale', label: 'Tamanho da HUD (%)', type: 'range', min: 60, max: 160, step: 5, def: 100 },
    { key: 'hudOpacity', label: 'Opacidade da HUD (%)', type: 'range', min: 20, max: 100, step: 5, def: 100 },
    { key: 'showRoomName', label: 'Mostrar nome do lugar', type: 'bool', def: true },
    { key: 'showBars', label: 'Mostrar barras de vida e stamina', type: 'bool', def: true },
    { key: 'barNumbers', label: 'Mostrar os números nas barras de vida e stamina', type: 'bool', def: true },
    { key: 'mobHpBars', label: 'Mostrar a barra de vida dos inimigos', type: 'bool', def: true },
    { key: 'bossHpBars', label: 'Mostrar a barra de vida dos chefes', type: 'bool', def: true },
    { key: 'showCoins', label: 'Mostrar moedas', type: 'bool', def: true },
    { key: 'showTabbar', label: 'Mostrar barra inferior (inventário, mapa, configurações)', type: 'bool', def: true },
    { key: 'hudLayout', label: 'Layout salvo', type: 'hidden', def: '' },
  ] },
  { cat: 'Tela (HUD)', group: 'Tamanho de cada elemento', items: [
    { key: 'hudSize_roomname', label: 'Nome do lugar (%)', type: 'range', min: 30, max: 250, step: 5, def: 100 },
    { key: 'hudSize_hpbar', label: 'Barra de vida (%)', type: 'range', min: 30, max: 250, step: 5, def: 100 },
    { key: 'hudSize_stbar', label: 'Barra de stamina (%)', type: 'range', min: 30, max: 250, step: 5, def: 100 },
    { key: 'hudSize_coins', label: 'Moedas (%)', type: 'range', min: 30, max: 250, step: 5, def: 100 },
    { key: 'hudSize_tabbar', label: 'Barra inferior (%)', type: 'range', min: 30, max: 250, step: 5, def: 100 },
    { key: 'hudSize_fps', label: 'FPS (%)', type: 'range', min: 30, max: 250, step: 5, def: 100 },
    { key: 'hudSize_invlist', label: 'Inventário (%)', type: 'range', min: 30, max: 250, step: 5, def: 100 },
    { key: 'hudSize_gesthint', label: 'Dicas de gesto (%)', type: 'range', min: 30, max: 250, step: 5, def: 100 },
    { key: 'hudSize_hud-right', label: 'Botão de menu (%)', type: 'range', min: 30, max: 250, step: 5, def: 100 },
  ] },
  { cat: 'Tela (HUD)', group: 'Dicas de gesto', items: [
    { key: 'ghAlign', label: 'Alinhamento do texto', type: 'select', def: 'center', options: [['left', 'À esquerda'], ['center', 'Centralizado'], ['right', 'À direita']] },
    { key: 'ghHelp', label: 'Use {nome} para o nome do alvo e {acao} para a ação do objeto (ex.: “Falar com Nina”).', type: 'note' },
    { key: 'ghTxt_lock', label: 'Mensagem — Travar mira', type: 'text', def: 'travar mira em {nome}' },
    { key: 'ghTxt_unlock', label: 'Mensagem — Destravar', type: 'text', def: 'destravar mira' },
    { key: 'ghTxt_switch', label: 'Mensagem — Trocar alvo', type: 'text', def: 'trocar alvo' },
    { key: 'ghTxt_interact', label: 'Mensagem — Interagir', type: 'text', def: '{acao}' },
    { key: 'ghTxt_attack', label: 'Mensagem — Atacar', type: 'text', def: 'atacar' },
    { key: 'ghTxt_talk', label: 'Mensagem — Conversa', type: 'text', def: 'continuar conversa' },
    { key: 'ghName_tap', label: 'Nome do gesto: Toque rápido', type: 'text', def: '👆 toque' },
    { key: 'ghName_left', label: 'Nome do gesto: Deslizar ←', type: 'text', def: '← deslize' },
    { key: 'ghName_right', label: 'Nome do gesto: Deslizar →', type: 'text', def: '→ deslize' },
    { key: 'ghName_up', label: 'Nome do gesto: Deslizar ↑', type: 'text', def: '↑ deslize' },
    { key: 'ghName_down', label: 'Nome do gesto: Deslizar ↓', type: 'text', def: '↓ deslize' },
    { key: 'ghName_long', label: 'Nome do gesto: Segurar', type: 'text', def: '✋ segure' },
    { key: 'ghName_double', label: 'Nome do gesto: Toque duplo', type: 'text', def: '👆👆 toque duplo' },
    { key: 'ghName_two', label: 'Nome do gesto: Dois dedos', type: 'text', def: '✌️ dois dedos' },
  ] },
  { cat: 'Tela (HUD)', group: 'Barras', items: [
    { key: 'numScale', label: 'Escala dos números (vida 1 aparece como...)', type: 'range', min: 1, max: 100, step: 1, def: 10 },
    { key: 'hpBarUnit', label: 'Comprimento da barra de vida por ponto (px)', type: 'range', min: 2, max: 40, step: 1, def: 10 },
    { key: 'hpBarHeight', label: 'Altura da barra de vida (px)', type: 'range', min: 4, max: 40, step: 1, def: 12 },
    { key: 'stBarHeight', label: 'Altura da barra de stamina (px)', type: 'range', min: 3, max: 40, step: 1, def: 8 },
    { key: 'stBarUnit', label: 'Comprimento da barra de stamina por ponto (px)', type: 'range', min: 0.3, max: 4, step: 0.1, def: 1.3 },
    { key: 'stTick', label: 'Marcas da régua da stamina a cada', type: 'range', min: 1, max: 50, step: 1, def: 10 },
    { key: 'showHitChance', label: 'Mostrar chance de acerto na stamina', type: 'bool', def: true },
  ] },
  { cat: 'Tela (HUD)', group: 'Inventário', items: [
    { key: 'showInventory', label: 'Mostrar inventário na tela', type: 'bool', def: true },
    { key: 'invStyle', label: 'Estilo do inventário', type: 'select', def: 'square', options: [['square', 'Quadradinho com o item ativo'], ['list', 'Lista (item ativo + vizinhos)']] },
    { key: 'invSquare', label: 'Tamanho do quadradinho (px)', type: 'range', min: 36, max: 120, step: 2, def: 60 },
    { key: 'invOpacity', label: 'Transparência dos itens de cima e de baixo (%)', type: 'range', min: 0, max: 100, step: 5, def: 40 },
    { key: 'invTop', label: 'Posição vertical (% da tela)', type: 'range', min: 10, max: 60, step: 1, def: 17 },
    { key: 'invScale', label: 'Tamanho (%)', type: 'range', min: 60, max: 150, step: 5, def: 100 },
  ] },
  { cat: 'Tela (HUD)', group: 'Interação', items: [
    { key: 'gestureHints', label: 'Mostrar na tela o que cada gesto faz (quando dá para usar)', type: 'bool', def: true },
    { key: 'interactLine', label: 'Linha até o objeto/NPC de interação', type: 'bool', def: true },
    { key: 'interactCircle', label: 'Contorno (círculo) no objeto/NPC de interação', type: 'bool', def: true },
    { key: 'showNames', label: 'Mostrar nomes dos NPCs', type: 'bool', def: true },
    { key: 'showOwnName', label: 'Mostrar seu nome', type: 'bool', def: true },
    { key: 'nameDistance', label: 'Distância em que os nomes aparecem', type: 'range', min: 1, max: 40, step: 0.5, def: 10, unit: 'u' },
  ] },
  { cat: 'Controles', group: 'Controles', items: [
    { key: 'moveZone', label: 'Altura da área de movimento no modo construção', type: 'range', min: 0.2, max: 0.6, step: 0.01, def: 0.34 },
    { key: 'tapTime', label: 'Duração máxima de um toque (ataque)', type: 'range', min: 0.1, max: 1.5, step: 0.05, def: 0.6, unit: 's' },
    { key: 'joystickSize', label: 'Tamanho do joystick', type: 'range', min: 70, max: 220, step: 5, def: 130, unit: 'px' },
    { key: 'joystickDeadzone', label: 'Zona morta', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.12 },
    { key: 'joystickOpacity', label: 'Opacidade do joystick', type: 'range', min: 0.05, max: 1, step: 0.05, def: 0.35 },
  ] },
  { cat: 'Controles', group: 'Gestos', items: [
    { key: 'gest_tap', label: 'Toque rápido', type: 'select', def: 'attack', options: [['none', 'Nada'], ['attack', 'Atacar'], ['interact', 'Interagir / travar mira'], ['lock', 'Travar / trocar alvo'], ['unlock', 'Destravar mira'], ['invUse', 'Usar item ativo'], ['invDrop', 'Jogar item fora'], ['invNext', 'Próximo item'], ['invPrev', 'Item anterior'], ['menu', 'Abrir menu'], ['arsenal', 'Abrir arsenal'], ['emote', 'Expressões']] },
    { key: 'gest_left', label: 'Deslizar para a esquerda', type: 'select', def: 'interact', options: [['none', 'Nada'], ['attack', 'Atacar'], ['interact', 'Interagir / travar mira'], ['lock', 'Travar / trocar alvo'], ['unlock', 'Destravar mira'], ['invUse', 'Usar item ativo'], ['invDrop', 'Jogar item fora'], ['invNext', 'Próximo item'], ['invPrev', 'Item anterior'], ['menu', 'Abrir menu'], ['arsenal', 'Abrir arsenal'], ['emote', 'Expressões']] },
    { key: 'gest_right', label: 'Deslizar para a direita', type: 'select', def: 'invUse', options: [['none', 'Nada'], ['attack', 'Atacar'], ['interact', 'Interagir / travar mira'], ['lock', 'Travar / trocar alvo'], ['unlock', 'Destravar mira'], ['invUse', 'Usar item ativo'], ['invDrop', 'Jogar item fora'], ['invNext', 'Próximo item'], ['invPrev', 'Item anterior'], ['menu', 'Abrir menu'], ['arsenal', 'Abrir arsenal'], ['emote', 'Expressões']] },
    { key: 'gest_up', label: 'Deslizar para cima', type: 'select', def: 'invPrev', options: [['none', 'Nada'], ['attack', 'Atacar'], ['interact', 'Interagir / travar mira'], ['lock', 'Travar / trocar alvo'], ['unlock', 'Destravar mira'], ['invUse', 'Usar item ativo'], ['invDrop', 'Jogar item fora'], ['invNext', 'Próximo item'], ['invPrev', 'Item anterior'], ['menu', 'Abrir menu'], ['arsenal', 'Abrir arsenal'], ['emote', 'Expressões']] },
    { key: 'gest_down', label: 'Deslizar para baixo', type: 'select', def: 'invNext', options: [['none', 'Nada'], ['attack', 'Atacar'], ['interact', 'Interagir / travar mira'], ['lock', 'Travar / trocar alvo'], ['unlock', 'Destravar mira'], ['invUse', 'Usar item ativo'], ['invDrop', 'Jogar item fora'], ['invNext', 'Próximo item'], ['invPrev', 'Item anterior'], ['menu', 'Abrir menu'], ['arsenal', 'Abrir arsenal'], ['emote', 'Expressões']] },
    { key: 'gest_long', label: 'Segurar parado (toque longo): usa o item ativo', type: 'select', def: 'invUse', options: [['invUse', 'Usar item ativo']] },
    { key: 'gest_double', label: 'Toque duplo', type: 'select', def: 'none', options: [['none', 'Nada'], ['attack', 'Atacar'], ['interact', 'Interagir / travar mira'], ['lock', 'Travar / trocar alvo'], ['unlock', 'Destravar mira'], ['invUse', 'Usar item ativo'], ['invDrop', 'Jogar item fora'], ['invNext', 'Próximo item'], ['invPrev', 'Item anterior'], ['menu', 'Abrir menu'], ['arsenal', 'Abrir arsenal'], ['emote', 'Expressões']] },
    { key: 'gest_two', label: 'Toque com dois dedos', type: 'select', def: 'lock', options: [['none', 'Nada'], ['attack', 'Atacar'], ['interact', 'Interagir / travar mira'], ['lock', 'Travar / trocar alvo'], ['unlock', 'Destravar mira'], ['invUse', 'Usar item ativo'], ['invDrop', 'Jogar item fora'], ['invNext', 'Próximo item'], ['invPrev', 'Item anterior'], ['menu', 'Abrir menu'], ['arsenal', 'Abrir arsenal'], ['emote', 'Expressões']] },
    { key: 'swipeMinDist', label: 'Distância mínima do deslize (px)', type: 'range', min: 20, max: 200, step: 5, def: 60 },
    { key: 'swipeMaxTime', label: 'Tempo máximo do deslize (s)', type: 'range', min: 0.1, max: 0.8, step: 0.02, def: 0.3 },
    { key: 'longPressTime', label: 'Tempo do toque longo (s)', type: 'range', min: 0.3, max: 2, step: 0.05, def: 0.6 },
    { key: 'doubleTapTime', label: 'Intervalo do toque duplo (s)', type: 'range', min: 0.15, max: 0.6, step: 0.01, def: 0.28 },
  ] },
  { cat: 'Construir', group: 'Modo construção', items: [
    { key: 'buildOpen', label: '🔨 Entrar no modo construção (chão, objetos, paredes, rampas e plataformas)', type: 'action', action: 'buildOpen' },
    { key: 'buildFlatten', label: '⬇ Tirar todas as estruturas da sala atual (paredes, rampas e plataformas)', type: 'action', action: 'buildFlatten' },
    { key: 'brushSize', label: 'Tamanho do pincel das paredes', type: 'range', min: 1, max: 5, step: 1, def: 1, unit: 'células' },
  ] },
  { cat: 'Construir', group: 'Estruturas e escalada', items: [
    { key: 'levelHeight', label: 'Altura de cada nível de parede', type: 'range', min: 0.4, max: 2.5, step: 0.05, def: 1.0, unit: 'u' },
    { key: 'stepHeight', label: 'Degrau que se sobe andando', type: 'range', min: 0.05, max: 1, step: 0.05, def: 0.35, unit: 'u' },
    { key: 'climbOn', label: 'Escalar paredes andando na direção delas', type: 'bool', def: true },
    { key: 'climbTime', label: 'Tempo empurrando a parede até começar a escalar', type: 'range', min: 0, max: 3, step: 0.05, def: 0.6, unit: 's' },
    { key: 'climbSpeed', label: 'Velocidade escalando', type: 'range', min: 0.5, max: 8, step: 0.1, def: 2.2, unit: 'u/s' },
    { key: 'climbMaxLevels', label: 'Altura máxima que dá para escalar', type: 'range', min: 1, max: 16, step: 1, def: 16, unit: 'níveis' },
    { key: 'climbStamina', label: 'Stamina por segundo escalando', type: 'range', min: 0, max: 60, step: 1, def: 0 },
    { key: 'npcClimb', label: 'Inimigos também escalam paredes', type: 'bool', def: true },
    { key: 'npcClimbSpeed', label: 'Velocidade dos inimigos escalando (%)', type: 'range', min: 20, max: 200, step: 10, def: 70 },
    { key: 'gravity', label: 'Gravidade ao cair', type: 'range', min: 4, max: 60, step: 1, def: 22 },
    { key: 'fallDamage', label: 'Dano ao cair de mais de 2 níveis', type: 'range', min: 0, max: 5, step: 1, def: 0 },
  ] },
  { cat: 'Construir', group: 'Transparência', items: [
    { key: 'fadeWalls', label: 'Parede na frente do jogador fica transparente', type: 'bool', def: true },
    { key: 'fadeUnder', label: 'Embaixo de plataforma: tudo acima fica transparente', type: 'bool', def: true },
    { key: 'fadeOpacity', label: 'Opacidade do que fica transparente (%)', type: 'range', min: 0, max: 90, step: 5, def: 35 },
    { key: 'fadeRadius', label: 'Tamanho da área transparente (% da tela)', type: 'range', min: 5, max: 60, step: 1, def: 22 },
    { key: 'fadeObjects', label: 'Objetos (árvores, casas...) também ficam transparentes', type: 'bool', def: true },
    { key: 'fadeWidth', label: 'Largura da área (%)', type: 'range', min: 20, max: 300, step: 5, def: 100 },
    { key: 'fadeTall', label: 'Altura da área (%)', type: 'range', min: 20, max: 300, step: 5, def: 130 },
    { key: 'fadeOffsetY', label: 'Subir a área na tela (% da tela)', type: 'range', min: -30, max: 30, step: 1, def: 3 },
    { key: 'fadeSoft', label: 'Borda suave (%)', type: 'range', min: 0, max: 100, step: 5, def: 35 },
    { key: 'fadeMargin', label: 'Distância mínima na frente do jogador', type: 'range', min: 0, max: 3, step: 0.1, def: 0.5, unit: 'u' },
    { key: 'fadeMinHeight', label: 'Altura mínima acima dos pés para ficar transparente', type: 'range', min: 0, max: 2, step: 0.05, def: 0.3, unit: 'u' },
  ] },
  { cat: 'Construir', group: 'Dentro de casa', items: [
    { key: 'houseView', label: 'Ao entrar numa casa: zoom e o resto do mundo fica escuro', type: 'bool', def: true },
    { key: 'houseHide', label: 'Dentro de casa: parede do sul e teto ficam invisíveis', type: 'bool', def: true },
    { key: 'windowGlass', label: 'Vidro nas janelas', type: 'bool', def: true },
    { key: 'windowColor', label: 'Cor do vidro', type: 'color', def: '#8fc8e8' },
    { key: 'windowOpacity', label: 'Opacidade do vidro (%)', type: 'range', min: 5, max: 90, step: 5, def: 40 },
    { key: 'houseFurnitureOutside', label: 'Ver os móveis das casas de fora (pelos janelões)', type: 'bool', def: true },
    { key: 'houseZoom', label: 'Zoom dentro de casa (%)', type: 'range', min: 30, max: 100, step: 5, def: 60 },
    { key: 'houseDark', label: 'Escuridão fora da casa (%)', type: 'range', min: 0, max: 100, step: 5, def: 100 },
    { key: 'houseFadeTime', label: 'Tempo da transição', type: 'range', min: 0, max: 2, step: 0.05, def: 0.35, unit: 's' },
  ] },
  { cat: 'Animações', group: 'Direções e corpo', items: [
    { key: 'animDirs', label: 'Personagens em 8 direções', type: 'bool', def: false },
    { key: 'creature8dir', label: 'Bichos e chefes afinam de frente e de costas (8 direções)', type: 'bool', def: false },
    { key: 'animArms', label: 'Braços em curva do ombro até a mão', type: 'bool', def: false },
    { key: 'armWidth', label: 'Grossura dos braços', type: 'range', min: 0.02, max: 0.15, step: 0.005, def: 0.06, unit: 'u' },
    { key: 'armSag', label: 'Curva dos braços (cotovelo)', type: 'range', min: -0.2, max: 0.3, step: 0.01, def: 0.08, unit: 'u' },
    { key: 'armArch', label: 'Arco dos braços para cima (de frente, para o sul, e de lado, leste/oeste)', type: 'range', min: 0, max: 0.3, step: 0.01, def: 0.06, unit: 'u' },
    { key: 'handSpreadFront', label: 'Mãos: distância do tronco de frente e de costas', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.3, unit: 'u' },
    { key: 'handSpreadDiag', label: 'Mãos: distância do tronco nas diagonais', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.2, unit: 'u' },
    { key: 'handSpreadSide', label: 'Mãos: distância do tronco de lado (leste/oeste)', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.1, unit: 'u' },
    { key: 'armMerge', label: 'Braço se funde ao tronco (contorno só fora do corpo)', type: 'bool', def: false },
    { key: 'armOutlineFade', label: 'Contorno do braço some nas pontas (fração do braço)', type: 'range', min: 0, max: 0.4, step: 0.01, def: 0.14 },
    { key: 'armCuffLine', label: 'Linha na barra da manga', type: 'bool', def: true },
    { key: 'farSideBehind', label: 'De lado, a mão e o item do lado de longe ficam atrás do corpo (oeste: direita; leste: esquerda)', type: 'bool', def: true },
    { key: 'armFarBehind', label: 'De lado, o braço do lado de longe passa atrás do tronco', type: 'bool', def: true },
    { key: 'armShoulderIn', label: 'Ombro: para dentro a partir do canto do tronco', type: 'range', min: -6, max: 12, step: 0.5, def: 1.5 },
    { key: 'armShoulderDown', label: 'Ombro: para baixo a partir do topo do tronco', type: 'range', min: -6, max: 16, step: 0.5, def: 3 },
    { key: 'showAnchors', label: 'Mostrar os pontos de ancoragem (ombros e mãos)', type: 'bool', def: false },
  ] },
  { cat: 'Animações', group: 'Sentar', items: [
    { key: 'sitHeight', label: 'Altura do corpo sentado na cadeira (0 = em pé; negativo afunda)', type: 'range', min: -0.4, max: 0.4, step: 0.01, def: -0.02, unit: 'u' },
  ] },
  { cat: 'Animações', group: 'Corpo: medidas das partes', items: [
    { key: 'bodyNote', type: 'note', label: 'Medidas no desenho do personagem (64 de largura × 96 de altura). As partes se encaixam de baixo para cima: pés → pernas → short → tronco → cabeça; pernas ou short mais altos sobem o tronco e a cabeça.' },
    { key: 'headScale', label: 'Cabeça: tamanho (%)', type: 'range', min: 50, max: 160, step: 1, def: 100 },
    { key: 'headOffsetY', label: 'Cabeça: subir (−) ou descer (+)', type: 'range', min: -12, max: 12, step: 0.5, def: 0 },
    { key: 'neckWidth', label: 'Pescoço: grossura (liga a cabeça ao tronco)', type: 'range', min: 2, max: 16, step: 0.5, def: 6 },
    { key: 'legLength', label: 'Pernas: comprimento', type: 'range', min: 2, max: 30, step: 0.5, def: 10 },
    { key: 'legWidth', label: 'Pernas: grossura', type: 'range', min: 2, max: 12, step: 0.5, def: 5 },
    { key: 'legGap', label: 'Pernas: distância do centro', type: 'range', min: 1, max: 12, step: 0.5, def: 5.5 },
    { key: 'footWidth', label: 'Pés: largura', type: 'range', min: 2, max: 10, step: 0.5, def: 5.5 },
    { key: 'footHeight', label: 'Pés: altura', type: 'range', min: 1, max: 7, step: 0.5, def: 3.5 },
    { key: 'shortsWidth', label: 'Short: largura', type: 'range', min: 10, max: 40, step: 0.5, def: 22 },
    { key: 'shortsHeight', label: 'Short: altura', type: 'range', min: 1, max: 20, step: 0.5, def: 6 },
    { key: 'handSize', label: 'Mãos: tamanho (%)', type: 'range', min: 40, max: 200, step: 5, def: 100 },
  ] },
  { cat: 'Animações', group: 'Ordem de desenho das partes (personagem, NPCs e bichos)', items: [
    { key: 'ordNote', type: 'note', label: 'Vale para o jogador, os NPCs e os bichos/chefes que usam essas partes. Automático: de frente na frente do corpo, de costas atrás, e de lado o lado de longe atrás.' },
    { key: 'ordWeapon', label: 'Arma', type: 'select', def: 'auto', options: [['auto', 'Automático (pela direção)'], ['front', 'Sempre na frente do corpo'], ['back', 'Sempre atrás do corpo']] },
    { key: 'ordOffhand', label: 'Escudo / segunda arma', type: 'select', def: 'auto', options: [['auto', 'Automático (pela direção)'], ['front', 'Sempre na frente do corpo'], ['back', 'Sempre atrás do corpo']] },
    { key: 'ordHandWeapon', label: 'Mão da arma', type: 'select', def: 'auto', options: [['auto', 'Automático (pela direção)'], ['front', 'Sempre na frente do corpo'], ['back', 'Sempre atrás do corpo']] },
    { key: 'ordHandOff', label: 'Outra mão', type: 'select', def: 'auto', options: [['auto', 'Automático (pela direção)'], ['front', 'Sempre na frente do corpo'], ['back', 'Sempre atrás do corpo']] },
    { key: 'ordArmWeapon', label: 'Braço da arma', type: 'select', def: 'auto', options: [['auto', 'Automático (pela direção)'], ['front', 'Sempre na frente do corpo'], ['back', 'Sempre atrás do corpo']] },
    { key: 'ordArmOff', label: 'Outro braço', type: 'select', def: 'auto', options: [['auto', 'Automático (pela direção)'], ['front', 'Sempre na frente do corpo'], ['back', 'Sempre atrás do corpo']] },
    { key: 'ordHairBack', label: 'Cabelo de trás (em relação ao tronco)', type: 'select', def: 'auto', options: [['auto', 'Automático (de costas por cima, de frente e de lado embaixo)'], ['front', 'Sempre por cima do tronco'], ['back', 'Sempre embaixo do tronco']] },
  ] },
  { cat: 'Animações', group: 'Ordem de desenho do corpo (camadas do desenho)', items: [
    { key: 'zNote', type: 'note', label: 'Camada de cada parte: o número maior é desenhado por cima. O rosto vai sempre com a cabeça; os braços seguem as regras de direção (Braços).' },
    { key: 'zFeet', label: 'Pés', type: 'range', min: 1, max: 5, step: 1, def: 1 },
    { key: 'zLegs', label: 'Pernas', type: 'range', min: 1, max: 5, step: 1, def: 2 },
    { key: 'zShorts', label: 'Short', type: 'range', min: 1, max: 5, step: 1, def: 3 },
    { key: 'zTorso', label: 'Tronco', type: 'range', min: 1, max: 5, step: 1, def: 4 },
    { key: 'zHead', label: 'Cabeça', type: 'range', min: 1, max: 5, step: 1, def: 5 },
  ] },
  { cat: 'Animações', group: 'Tronco (trapézio)', items: [
    { key: 'torsoNote', type: 'note', label: 'O tronco é um trapézio isósceles com a base na cintura. Medidas no desenho do personagem (64 de largura × 96 de altura; a cabeça tem uns 35 de largura).' },
    { key: 'torsoTop', label: 'Largura em cima (ombros)', type: 'range', min: 6, max: 44, step: 0.5, def: 20 },
    { key: 'torsoBottom', label: 'Largura embaixo (cintura)', type: 'range', min: 6, max: 44, step: 0.5, def: 26 },
    { key: 'torsoHeight', label: 'Altura', type: 'range', min: 10, max: 34, step: 0.5, def: 24 },
    { key: 'torsoRound', label: 'Arredondamento dos cantos', type: 'range', min: 0, max: 10, step: 0.5, def: 4 },
  ] },
  { cat: 'Animações', group: 'Andar e correr', items: [
    { key: 'animFrameRate', label: 'Velocidade dos passos (%)', type: 'range', min: 20, max: 300, step: 10, def: 100 },
    { key: 'animWalkBob', label: 'Balanço ao andar (%)', type: 'range', min: 0, max: 300, step: 10, def: 100 },
    { key: 'animRunAt', label: 'Começa a correr acima de (u/s)', type: 'range', min: 0.5, max: 10, step: 0.1, def: 3.2 },
    { key: 'animRunBob', label: 'Balanço extra correndo (%)', type: 'range', min: 50, max: 300, step: 10, def: 160 },
    { key: 'animRunLean', label: 'Inclinação correndo (%)', type: 'range', min: 0, max: 400, step: 10, def: 200 },
    { key: 'animIdleBreath', label: 'Respiração parado', type: 'range', min: 0, max: 60, step: 1, def: 18 },
  ] },
  { cat: 'Animações', group: 'Escalar e golpear', items: [
    { key: 'animClimbSway', label: 'Balanço escalando (%)', type: 'range', min: 0, max: 300, step: 10, def: 100 },
    { key: 'animAttackSquash', label: 'Amassar e esticar no golpe (%)', type: 'range', min: 0, max: 40, step: 1, def: 10 },
    { key: 'animAttackLean', label: 'Inclinar no golpe (%)', type: 'range', min: 0, max: 300, step: 10, def: 100 },
  ] },
  { cat: 'Animações', group: 'Rosto, emotes e NPCs', items: [
    { key: 'animBlink', label: 'Piscar os olhos de vez em quando', type: 'bool', def: true },
    { key: 'animBlinkEvery', label: 'Pisca a cada', type: 'range', min: 1, max: 15, step: 0.5, def: 4, unit: 's' },
    { key: 'animMouthSpeed', label: 'Velocidade da boca falando', type: 'range', min: 0.05, max: 0.5, step: 0.01, def: 0.12, unit: 's' },
    { key: 'emoteTime', label: 'Tempo do emote na tela', type: 'range', min: 0.5, max: 6, step: 0.25, def: 2, unit: 's' },
    { key: 'npcEmotes', label: 'NPCs fazem emotes sozinhos', type: 'bool', def: true },
    { key: 'npcWork', label: 'NPCs trabalhando (martelo, escrevendo, balcão)', type: 'bool', def: true },
  ] },
  { cat: 'Mundo', group: 'Mundo cilíndrico', items: [
    { key: 'curveForward', label: 'Curvatura frontal (1/raio)', type: 'range', min: 0, max: 0.12, step: 0.002, def: 0.04 },
    { key: 'curveSide', label: 'Curvatura lateral (1/raio)', type: 'range', min: 0, max: 0.08, step: 0.002, def: 0.0 },
    { key: 'fogFar', label: 'Distância da neblina', type: 'range', min: 15, max: 150, step: 1, def: 55 },
    { key: 'skyColor', label: 'Cor do céu', type: 'color', def: '#a9d8e6' },
  ] },
  { cat: 'Mundo', group: 'Interiores', items: [
    { key: 'curveIndoor', label: 'Curvatura em interiores (%)', type: 'range', min: 0, max: 100, step: 5, def: 0 },
    { key: 'camIndoorDistance', label: 'Distância da câmera em interiores', type: 'range', min: 3, max: 30, step: 0.5, def: 9 },
    { key: 'indoorBg', label: 'Cor do fundo em interiores', type: 'color', def: '#1a2228' },
  ] },
  { cat: 'Mundo', group: 'Cavernas', items: [
    { key: 'curveCave', label: 'Curvatura em cavernas (%)', type: 'range', min: 0, max: 150, step: 5, def: 60 },
    { key: 'camCaveDistance', label: 'Distância da câmera em cavernas', type: 'range', min: 3, max: 30, step: 0.5, def: 8 },
    { key: 'caveFog', label: 'Distância da escuridão', type: 'range', min: 6, max: 60, step: 1, def: 16 },
    { key: 'caveBg', label: 'Cor da escuridão', type: 'color', def: '#0c0a08' },
    { key: 'caveLight', label: 'Luz nas cavernas (%)', type: 'range', min: 10, max: 150, step: 5, def: 55 },
  ] },
  { cat: 'Mundo', group: 'Câmera', items: [
    { key: 'camDistance', label: 'Distância', type: 'range', min: 3, max: 30, step: 0.5, def: 10 },
    { key: 'camPitch', label: 'Inclinação (graus)', type: 'range', min: 10, max: 85, step: 1, def: 38 },
    { key: 'camFov', label: 'Campo de visão', type: 'range', min: 25, max: 100, step: 1, def: 45 },
    { key: 'camSmooth', label: 'Suavidade do seguimento', type: 'range', min: 1, max: 30, step: 0.5, def: 8 },
    { key: 'camOffset', label: 'Personagem mais para cima na tela', type: 'range', min: 0, max: 5, step: 0.1, def: 1.8, unit: 'u' },
    { key: 'pinchZoom', label: 'Zoom com movimento de pinça (dois dedos)', type: 'bool', def: true },
    { key: 'zoomMin', label: 'Zoom máximo (aproximar até %)', type: 'range', min: 20, max: 100, step: 5, def: 45 },
    { key: 'zoomMax', label: 'Zoom mínimo (afastar até %)', type: 'range', min: 100, max: 400, step: 10, def: 220 },
    { key: 'camZoom', label: 'Zoom atual', type: 'hidden', def: 1 },
    { key: 'workNpcX', label: 'NPC de trabalho na tela: posição horizontal (% da largura)', type: 'range', min: 10, max: 50, step: 1, def: 28 },
    { key: 'workNpcHeight', label: 'NPC de trabalho na tela: altura (% da tela)', type: 'range', min: 15, max: 80, step: 5, def: 40 },
    { key: 'talkZoom', label: 'Zoom ao conversar (%)', type: 'range', min: 20, max: 100, step: 5, def: 45 },
  ] },
  { cat: 'Som', group: 'Som', items: [
    { key: 'voicesOn', label: 'Vozes (NPCs e personagens falando)', type: 'bool', def: true },
    { key: 'voiceVolume', label: 'Volume das vozes', type: 'range', min: 0, max: 200, step: 10, def: 100, unit: '%' },
    { key: 'masterVolume', label: 'Volume geral (%)', type: 'range', min: 0, max: 100, step: 5, def: 80 },
    { key: 'sfxOn', label: 'Efeitos sonoros', type: 'bool', def: true },
    { key: 'sfxVolume', label: 'Volume dos efeitos (%)', type: 'range', min: 0, max: 100, step: 5, def: 80 },
    { key: 'musicOn', label: 'Música', type: 'bool', def: true },
    { key: 'musicVolume', label: 'Volume da música (%)', type: 'range', min: 0, max: 100, step: 5, def: 45 },
    { key: 'musicTempo', label: 'Andamento da música (BPM)', type: 'range', min: 60, max: 160, step: 2, def: 96 },
    { key: 'combatMusic', label: 'Música muda no combate', type: 'bool', def: true },
    { key: 'stepSounds', label: 'Som de passos', type: 'bool', def: true },
  ] },
  { cat: 'Gráficos', group: 'Gráficos', items: [
    { key: 'renderScale', label: 'Escala de resolução', type: 'range', min: 0.3, max: 2, step: 0.05, def: 1 },
    { key: 'maxPixelRatio', label: 'Densidade máxima de pixels (limite de FPS)', type: 'range', min: 0.5, max: 4, step: 0.25, def: 2 },
    { key: 'shadows', label: 'Sombras (bolhas)', type: 'bool', def: true },
    { key: 'spritesFaceCam', label: 'Personagens e objetos de frente para a câmera (folhas inclinadas junto com ela)', type: 'bool', def: false },
    { key: 'charRes', label: 'Resolução do desenho dos personagens (×; mais alto = mais nítido, usa mais memória)', type: 'range', min: 1, max: 3, step: 0.5, def: 2 },
    { key: 'drawCull', label: 'Não desenhar o que está além da neblina (mais FPS)', type: 'bool', def: true },
    { key: 'drawCullMargin', label: 'Margem além da neblina', type: 'range', min: 0, max: 30, step: 1, def: 8 },
    { key: 'spriteRes', label: 'Resolução dos sprites SVG', type: 'select', def: '128', options: [['64', 'Baixa'], ['128', 'Média'], ['256', 'Alta']] },
    { key: 'showGrid', label: 'Grade no modo construção', type: 'bool', def: true },
  ] },
  { cat: 'Testes', group: 'Depuração', items: [
    { key: 'godMode', label: '⚡ God mode (invencível, voa, rápido e dano alto) — desligue aqui', type: 'bool', def: false },
    { key: 'godFly', label: 'God mode: voar por cima de tudo', type: 'bool', def: true },
    { key: 'godSpeed', label: 'God mode: velocidade (%)', type: 'range', min: 100, max: 800, step: 25, def: 300 },
    { key: 'godDamage', label: 'God mode: multiplicador de dano', type: 'range', min: 1, max: 100, step: 1, def: 20 },
    { key: 'testAllItems', label: 'Começar com todos os itens (para testes)', type: 'bool', def: true },
    { key: 'unlockAllMissions', label: '🔓 Destravar todas as missões (para testes)', type: 'bool', def: false },
    { key: 'freeCraft', label: 'Ferreiro sem precisar de partes (para testes)', type: 'bool', def: false },
    { key: 'infiniteMoney', label: 'Dinheiro infinito (para testes)', type: 'bool', def: false },
    { key: 'collision', label: 'Colisão', type: 'bool', def: true },
    { key: 'showFps', label: 'Mostrar FPS', type: 'bool', def: true },
    { key: 'showAttackArc', label: 'Mostrar contorno do ataque no chão', type: 'bool', def: false },
    { key: 'debugCollision', label: 'Mostrar marcas de colisão (tecla G)', type: 'bool', def: false },
  ] },
  { cat: 'Testes', group: 'Teste de desempenho', items: [
    { key: 'testRoom', label: '🧪 Ir para a sala de testes (chefes, bichos e NPCs)', type: 'action', action: 'testRoom' },
    { key: 'stressNpcs', label: 'Criar 50 NPCs andando', type: 'action', action: 'stressNpcs' },
    { key: 'stressObjects', label: 'Criar 300 objetos', type: 'action', action: 'stressObjects' },
    { key: 'stressFight', label: 'Criar 30 inimigos perto', type: 'action', action: 'stressFight' },
    { key: 'stressClear', label: 'Remover tudo do teste', type: 'action', action: 'stressClear' },
    { key: 'benchmark', label: 'Medir FPS por 5 segundos', type: 'action', action: 'benchmark' },
  ] },
  { cat: 'Versão', group: 'Versão', items: [
    { key: 'changelog', label: 'Histórico de versões', type: 'changelog' },
  ] },
  { cat: 'Jogo', group: 'Jogo', items: [
    { key: 'publishDefaults', label: 'Enviar configurações atuais como padrão do jogo (próximo build)', type: 'action', action: 'publishDefaults' },
    { key: 'tutorials', label: 'Mostrar tutoriais na primeira vez', type: 'bool', def: true },
    { key: 'custSettingsBtn', label: 'Atalho ⚙️ Configurações na criação de personagem', type: 'bool', def: true },
    { key: 'gameTitle', label: 'Título do jogo', type: 'text', def: 'Mundo Cilíndrico' },
    { key: 'gameSubtitle', label: 'Subtítulo da tela inicial', type: 'text', def: 'uma praia num mundo que se curva' },
    { key: 'useAnim', label: 'Animação ao usar itens', type: 'bool', def: true },
    { key: 'autosave', label: 'Salvamento automático (s, 0 = off)', type: 'range', min: 0, max: 300, step: 5, def: 30, unit: 's' },
    { key: 'netRate', label: 'Atualizações de rede por segundo', type: 'range', min: 2, max: 30, step: 1, def: 12 },
  ] },
];
// ---------- aba Chefes: habilidades e variáveis de cada chefe, com opção de personalizar ----------
const SPECIAL_OPTS = [['', 'Nenhum'], ['diver', 'Mergulha na água rasa'], ['digger', 'Cava e surge do chão'], ['jumper', 'Pula nas árvores e cai em cima']];
const HAZARD_OPTS = [['', 'Nenhuma'], ['poison', 'Poça de veneno'], ['fire', 'Rastro de fogo'], ['hole', 'Buraco que deixa lento'], ['sleep', 'Névoa de sono']];
const STATUS_OPTS = [['', 'Nenhum'], ['poison', 'Veneno'], ['fire', 'Fogo'], ['sleep', 'Sono'], ['paralysis', 'Paralisia']];
const SHELL_OPTS = [['', 'Nenhum'], ['back', 'Costas (golpe por trás quase não dói)'], ['front', 'Frente (golpe pela frente quase não dói)']];
const optName = (opts, v) => (opts.find(o => o[0] === (v || '')) || opts[0])[1];
for (const m of MISSIONS) {
  const b = m.boss;
  if (!b) continue;
  const k = key => `boss_${m.id}_${key}`;
  SETTINGS_DEF.push({ cat: 'Chefes', group: `${b.name} — ${m.name} (pasta ${m.folder})`, items: [
    { key: k('info'), type: 'info', label: `Habilidades: ataque escondido: ${optName(SPECIAL_OPTS, b.special)} · área no chão: ${optName(HAZARD_OPTS, b.hazard)} · efeito do golpe: ${optName(STATUS_OPTS, b.status)} · casco: ${optName(SHELL_OPTS, b.shell)} · solta: ${b.part?.name || '—'}.` },
    { key: k('custom'), label: 'Usar os valores personalizados abaixo', type: 'bool', def: false },
    { key: k('hp'), label: 'Vida (% da vida base dos chefes)', type: 'range', min: 10, max: 500, step: 5, def: 100 },
    { key: k('dmg'), label: 'Dano', type: 'range', min: 0, max: 20, step: 0.5, def: b.damage },
    { key: k('speed'), label: 'Velocidade', type: 'range', min: 0.2, max: 6, step: 0.1, def: b.speed },
    { key: k('scale'), label: 'Tamanho', type: 'range', min: 0.5, max: 4, step: 0.1, def: b.scale || 1 },
    { key: k('aggro'), label: 'Distância em que vê você', type: 'range', min: 3, max: 30, step: 0.5, def: 9, unit: 'u' },
    { key: k('reach'), label: 'Alcance dos golpes', type: 'range', min: 0.5, max: 5, step: 0.1, def: 1.9, unit: 'u' },
    { key: k('special'), label: 'Ataque escondido', type: 'select', def: b.special || '', options: SPECIAL_OPTS },
    { key: k('hazard'), label: 'Área no chão', type: 'select', def: b.hazard || '', options: HAZARD_OPTS },
    { key: k('status'), label: 'Efeito do golpe', type: 'select', def: b.status || '', options: STATUS_OPTS },
    { key: k('shell'), label: 'Casco', type: 'select', def: b.shell || '', options: SHELL_OPTS },
  ] });
}
// ---------- aba Ilhas: visitar a ilha de cada missão sem estar na missão e configurar como ela é gerada ----------
const TYPE_NAME = { gather: 'coleta', hunt: 'caça' };
for (const m of MISSIONS) {
  const k = key => `isl_${m.id}_${key}`;
  SETTINGS_DEF.push({ cat: 'Ilhas', group: `${m.name} (pasta ${m.folder}${m.boss ? ' · chefe: ' + m.boss.name : ' · ' + (TYPE_NAME[m.type] || 'missão')})`, items: [
    { key: k('visit'), label: '⛵ Visitar esta ilha (sem missão: nada conta, o chefe não conclui nada)', type: 'action', action: 'visit:' + m.id },
    { key: k('custom'), label: 'Usar os valores abaixo (também nas missões de verdade)', type: 'bool', def: false },
    { key: k('seed'), label: 'Semente (outro número = outro mapa)', type: 'range', min: 1, max: 999, step: 1, def: m.seed || 1 },
    { key: k('biome'), label: 'Bioma', type: 'select', def: m.biome || 'praia', options: Object.entries(BIOME_NAMES) },
    { key: k('size'), label: 'Tamanho do mapa (células por lado)', type: 'range', min: 40, max: 160, step: 10, def: 100 },
    { key: k('grid'), label: 'Arenas por lado (2 = 4 arenas, 4 = 16, 6 = 36)', type: 'range', min: 2, max: 6, step: 1, def: 4 },
    { key: k('mtMin'), label: 'Altura das montanhas na beira (níveis)', type: 'range', min: 1, max: 16, step: 1, def: 6 },
    { key: k('mtMax'), label: 'Altura máxima das montanhas (níveis)', type: 'range', min: 1, max: 16, step: 1, def: 12 },
    { key: k('veg'), label: 'Vegetação (%)', type: 'range', min: 0, max: 300, step: 10, def: 100 },
    { key: k('foes'), label: 'Quantidade de bichos (%)', type: 'range', min: 0, max: 300, step: 10, def: 100 },
    ...(m.boss ? [{ key: k('boss'), label: 'Com o chefe (só na visita; na missão ele sempre está)', type: 'bool', def: true }] : []),
  ] });
}
// como gerar a ilha de uma missão: valores personalizados (ou null); visit = true sempre usa os valores da aba
export function islandCustom(id, visit = false) {
  const g = key => settings[`isl_${id}_${key}`];
  if (!visit && !g('custom')) return null;
  const m = MISSIONS.find(x => x.id === id);
  // na missão de verdade o chefe sempre está lá e a caça tem bichos suficientes (senão não dá para concluir)
  const foes = g('foes') / 100;
  return { seed: g('seed'), biome: g('biome'), size: g('size'), grid: g('grid'), mtMin: g('mtMin'), mtMax: g('mtMax'), veg: g('veg') / 100,
    foes: !visit && m?.type === 'hunt' ? Math.max(1, foes) : foes, boss: visit ? g('boss') !== false : true };
}
// valores personalizados de um chefe (ou null se não estiver personalizando)
export function bossCustom(id) {
  const g = key => settings[`boss_${id}_${key}`];
  if (!g('custom')) return null;
  return { hpMul: g('hp') / 100, damage: g('dmg'), speed: g('speed'), scale: g('scale'), aggro: g('aggro'), reach: g('reach'), special: g('special'), hazard: g('hazard'), status: g('status'), shell: g('shell') };
}

export const SETTINGS_CATS = [...new Set(SETTINGS_DEF.map(g => g.cat))];

const KEY = 'cw.settings';
const defaults = {};
for (const g of SETTINGS_DEF) for (const it of g.items) if (it.type !== 'action' && it.type !== 'note' && it.type !== 'changelog') defaults[it.key] = it.def;
// padrões gravados no build (config/defaults.json → window.__GAME_DEFAULTS__): suas alterações viram o padrão do jogo
{
  const bd = globalThis.__GAME_DEFAULTS__;
  if (bd && typeof bd === 'object') for (const [k, v] of Object.entries(bd)) if (k in defaults && typeof v === typeof defaults[k]) { defaults[k] = v; for (const g of SETTINGS_DEF) for (const it of g.items) if (it.key === k) it.def = v; }
}

export const settings = { ...defaults };
const listeners = new Set();

const SETTINGS_VERSION = 9;
export function loadSettings() {
  try {
    const st = JSON.parse(localStorage.getItem(KEY) || '{}');
    if ((st._v || 1) < 2) { delete st.skyColor; delete st.fogFar; }
    if ((st._v || 1) < 3) delete st.lockRange;
    if ((st._v || 1) < 6) delete st.tapTime;
    if ((st._v || 1) < 9 && st.lockAutoRange != null) { st.lockRange = st.lockAutoRange; delete st.lockAutoRange; }
    if ((st._v || 1) < 8 && st.showInteractLines === false) { st.interactLine = false; st.interactCircle = false; }
    if ((st._v || 1) < 7) { delete st.enemyHpMul; delete st.enemyDmgMul; delete st.projDmgMul; } // inimigos mais fortes e menos letais
    if ((st._v || 1) < 5) { delete st.skyColor; delete st.fogFar; delete st.debugCollision; }
    Object.assign(settings, st);
  } catch {}
  settings._v = SETTINGS_VERSION;
  return settings;
}
export function saveSettings() { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch {} }
export function setSetting(k, v) {
  settings[k] = v; saveSettings();
  for (const f of listeners) f(k, v);
}
// padrões do usuário: "usar as configurações atuais como padrão daqui em diante"
const USER_DEF_KEY = 'cw.settings.userDefaults';
function userDefaults() { try { return JSON.parse(localStorage.getItem(USER_DEF_KEY) || 'null'); } catch { return null; } }
export function hasUserDefaults() { return !!userDefaults(); }
export function saveAsDefaults() { try { localStorage.setItem(USER_DEF_KEY, JSON.stringify(settings)); } catch {} }
export function clearUserDefaults() { try { localStorage.removeItem(USER_DEF_KEY); } catch {} }
export function resetSettings(factory = false) {
  const keep = { playerName: settings.playerName };
  const ud = factory ? null : userDefaults();
  Object.assign(settings, defaults, ud || {}, keep); saveSettings();
  for (const f of listeners) f('*');
}
export function onSettings(f) { listeners.add(f); }
export function exportSettings() { return JSON.stringify(settings, null, 2); }
export function importSettings(json) { Object.assign(settings, JSON.parse(json)); saveSettings(); for (const f of listeners) f('*'); }

// números exibidos: inteiros quando possível, no máximo uma casa decimal
export function fmtNum(v) { const r = Math.round(v * 10) / 10; return Number.isInteger(r) ? String(r) : r.toFixed(1); }
// valor interno → valor mostrado na tela (vida 1.5 com escala 10 vira 15)
export function shownNum(v) { return fmtNum(v * (settings.numScale || 1)); }
