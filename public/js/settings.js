// Variáveis de jogabilidade ajustáveis pelo menu de configurações.
// Cada definição gera automaticamente um controle na interface.

export const SETTINGS_DEF = [
  { group: 'Jogador', items: [
    { key: 'playerName', label: 'Nome', type: 'text', def: 'Aldeão' },
  ] },
  { group: 'Movimento', items: [
    { key: 'walkSpeed', label: 'Velocidade andando', type: 'range', min: 0.5, max: 10, step: 0.1, def: 3.2, unit: 'u/s' },
    { key: 'accel', label: 'Aceleração', type: 'range', min: 1, max: 60, step: 0.5, def: 18 },
    { key: 'friction', label: 'Frenagem', type: 'range', min: 1, max: 60, step: 0.5, def: 14 },
    { key: 'turnSpeed', label: 'Velocidade de giro', type: 'range', min: 1, max: 40, step: 0.5, def: 14 },
    { key: 'playerRadius', label: 'Raio de colisão', type: 'range', min: 0.1, max: 0.6, step: 0.01, def: 0.28 },
    { key: 'collision', label: 'Colisão', type: 'bool', def: true },
    { key: 'interactRange', label: 'Distância para interagir', type: 'range', min: 0.6, max: 4, step: 0.1, def: 1.6, unit: 'u' },
  ] },
  { group: 'Combate', items: [
    { key: 'godMode', label: 'Invencibilidade (para testes)', type: 'bool', def: false },
    { key: 'infiniteArrows', label: 'Flechas infinitas (para testes)', type: 'bool', def: false },
    { key: 'lockRange', label: 'Distância máxima da mira travada', type: 'range', min: 3, max: 30, step: 1, def: 14, unit: 'u' },
    { key: 'lockAutoRange', label: 'Distância para destacar inimigo (toque em qualquer lugar trava)', type: 'range', min: 2, max: 20, step: 0.5, def: 8, unit: 'u' },
    { key: 'lockStrafe', label: 'Velocidade andando travado (%)', type: 'range', min: 30, max: 100, step: 5, def: 80 },
    { key: 'lockLine', label: 'Linha e círculo no alvo travado', type: 'bool', def: true },
    { key: 'attackArc', label: 'Área do ataque (graus)', type: 'range', min: 20, max: 360, step: 5, def: 100, unit: '°' },
    { key: 'comboWindow', label: 'Tempo para emendar combo', type: 'range', min: 0.2, max: 2, step: 0.05, def: 0.9, unit: 's' },
    { key: 'lunge', label: 'Avanço ao atacar', type: 'range', min: 0, max: 10, step: 0.5, def: 3.5 },
    { key: 'baseHit', label: 'Chance base de acerto', type: 'range', min: 5, max: 100, step: 1, def: 80, unit: '%' },
    { key: 'staminaMax', label: 'Stamina máxima', type: 'range', min: 10, max: 300, step: 5, def: 100 },
    { key: 'staminaCost', label: 'Stamina por ataque', type: 'range', min: 0, max: 100, step: 1, def: 22 },
    { key: 'staminaRegen', label: 'Recuperação de stamina por segundo', type: 'range', min: 1, max: 100, step: 1, def: 28 },
    { key: 'staminaDelay', label: 'Espera antes de recuperar', type: 'range', min: 0, max: 3, step: 0.1, def: 0.7, unit: 's' },
    { key: 'npcHitChance', label: 'Chance de acerto dos inimigos', type: 'range', min: 0, max: 100, step: 1, def: 65, unit: '%' },
    { key: 'playerMaxHp', label: 'Vida máxima do jogador', type: 'range', min: 1, max: 40, step: 1, def: 10 },
    { key: 'playerDmgNumbers', label: 'Mostrar o dano que eu levo', type: 'bool', def: true },
    { key: 'attackDamage', label: 'Dano base do ataque', type: 'range', min: 0, max: 20, step: 0.5, def: 1 },
    { key: 'attackRange', label: 'Alcance do ataque', type: 'range', min: 0.5, max: 4, step: 0.1, def: 1.3, unit: 'u' },
    { key: 'attackCooldown', label: 'Intervalo entre ataques', type: 'range', min: 0.05, max: 2, step: 0.05, def: 0.35, unit: 's' },
    { key: 'knockback', label: 'Empurrão (knockback)', type: 'range', min: 0, max: 15, step: 0.5, def: 5 },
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
    { key: 'hurtBlink', label: 'Piscar os olhos ao levar golpe', type: 'bool', def: true },
    { key: 'hurtReact', label: 'Personagens reagem ao dano (careta e recuo)', type: 'bool', def: true },
    { key: 'hurtRecoil', label: 'Força do recuo ao levar dano (%)', type: 'range', min: 0, max: 300, step: 10, def: 100 },
    { key: 'invulnTime', label: 'Invencibilidade após dano', type: 'range', min: 0, max: 3, step: 0.1, def: 0.9, unit: 's' },
  ] },
  { group: 'Morte', items: [
    { key: 'deathTitle', label: 'Título da mensagem', type: 'text', def: 'Você desmaiou' },
    { key: 'deathText', label: 'Texto abaixo do título', type: 'text', def: 'A maré te levou de volta à praia...' },
    { key: 'deathDelay', label: 'Tempo da mensagem na tela', type: 'range', min: 0.5, max: 8, step: 0.5, def: 2.5, unit: 's' },
    { key: 'deathColor', label: 'Cor do fundo', type: 'color', def: '#24323a' },
    { key: 'deathOpacity', label: 'Opacidade do fundo (%)', type: 'range', min: 0, max: 100, step: 5, def: 80 },
    { key: 'deathShowKiller', label: 'Mostrar quem derrotou você', type: 'bool', def: true },
    { key: 'deathTapToContinue', label: 'Tocar para continuar (senão continua sozinho)', type: 'bool', def: true },
    { key: 'deathTapText', label: 'Texto do “tocar para continuar”', type: 'text', def: 'Toque para continuar' },
    { key: 'deathRespawn', label: 'Renascer em', type: 'select', def: 'main', options: [['main', 'Início do mapa'], ['room', 'Entrada do cômodo atual']] },
  ] },
  { group: 'Inventário', items: [
    { key: 'showInventory', label: 'Mostrar inventário na tela', type: 'bool', def: true },
    { key: 'invOpacity', label: 'Transparência dos itens de cima e de baixo (%)', type: 'range', min: 0, max: 100, step: 5, def: 40 },
    { key: 'invTop', label: 'Posição vertical (% da tela)', type: 'range', min: 10, max: 60, step: 1, def: 17 },
    { key: 'invScale', label: 'Tamanho (%)', type: 'range', min: 60, max: 150, step: 5, def: 100 },
  ] },
  { group: 'Inimigos', items: [
    { key: 'npcColorsBtn', label: '🎨 Cores dos NPCs desta sala', type: 'action', action: 'npcColors' },
    { key: 'enemyHpMul', label: 'Vida dos inimigos (%)', type: 'range', min: 10, max: 500, step: 10, def: 200 },
    { key: 'bossHpMul', label: 'Vida dos chefes (%)', type: 'range', min: 25, max: 400, step: 25, def: 100 },
    { key: 'enemyDmgMul', label: 'Dano dos golpes inimigos (%)', type: 'range', min: 0, max: 500, step: 10, def: 50 },
    { key: 'projDmgMul', label: 'Dano dos projéteis inimigos (%)', type: 'range', min: 0, max: 500, step: 10, def: 50 },
    { key: 'enemyAggroMul', label: 'Distância de visão (%)', type: 'range', min: 20, max: 300, step: 10, def: 100 },
    { key: 'enemyRespawnMul', label: 'Tempo para renascer (%)', type: 'range', min: 10, max: 500, step: 10, def: 100 },
    { key: 'enemyDropMul', label: 'Chance de soltar itens (%)', type: 'range', min: 0, max: 300, step: 10, def: 100 },
  ] },
  { group: 'IA dos inimigos', items: [
    { key: 'aiAggro', label: 'Agressividade (frequência de ataques)', type: 'range', min: 0.3, max: 3, step: 0.1, def: 1 },
    { key: 'aiReaction', label: 'Tempo de reação ao perceber o jogador', type: 'range', min: 0, max: 2, step: 0.05, def: 0.45, unit: 's' },
    { key: 'aiWindup', label: 'Duração do aviso antes do golpe (%)', type: 'range', min: 30, max: 250, step: 5, def: 100 },
    { key: 'aiSpeed', label: 'Velocidade dos inimigos (%)', type: 'range', min: 30, max: 250, step: 5, def: 100 },
    { key: 'aiRecover', label: 'Tempo vulnerável após atacar', type: 'range', min: 0, max: 2.5, step: 0.05, def: 0.6, unit: 's' },
    { key: 'aiStrafe', label: 'Andar em círculos ao redor do jogador', type: 'bool', def: true },
    { key: 'aiFlee', label: 'Inimigos fracos fogem com pouca vida', type: 'bool', def: true },
    { key: 'aiTelegraph', label: 'Mostrar aviso do ataque no chão', type: 'bool', def: true },
    { key: 'projSpeedMul', label: 'Velocidade dos projéteis (%)', type: 'range', min: 30, max: 250, step: 5, def: 100 },
    { key: 'bossPhase2', label: 'Chefe muda de fase com (%) de vida', type: 'range', min: 10, max: 90, step: 5, def: 50 },
    { key: 'bossSummon', label: 'Chefe invoca ajudantes', type: 'bool', def: true },
    { key: 'bossBar', label: 'Barra de vida do chefe no topo', type: 'bool', def: true },
  ] },
  { group: 'Mundo cilíndrico', items: [
    { key: 'curveForward', label: 'Curvatura frontal (1/raio)', type: 'range', min: 0, max: 0.12, step: 0.002, def: 0.04 },
    { key: 'curveSide', label: 'Curvatura lateral (1/raio)', type: 'range', min: 0, max: 0.08, step: 0.002, def: 0.0 },
    { key: 'fogFar', label: 'Distância da neblina', type: 'range', min: 15, max: 150, step: 1, def: 55 },
    { key: 'skyColor', label: 'Cor do céu', type: 'color', def: '#a9d8e6' },
  ] },
  { group: 'Interiores', items: [
    { key: 'curveIndoor', label: 'Curvatura em interiores (%)', type: 'range', min: 0, max: 100, step: 5, def: 0 },
    { key: 'camIndoorDistance', label: 'Distância da câmera em interiores', type: 'range', min: 3, max: 30, step: 0.5, def: 9 },
    { key: 'indoorBg', label: 'Cor do fundo em interiores', type: 'color', def: '#1a2228' },
  ] },
  { group: 'Cavernas', items: [
    { key: 'curveCave', label: 'Curvatura em cavernas (%)', type: 'range', min: 0, max: 150, step: 5, def: 60 },
    { key: 'camCaveDistance', label: 'Distância da câmera em cavernas', type: 'range', min: 3, max: 30, step: 0.5, def: 8 },
    { key: 'caveFog', label: 'Distância da escuridão', type: 'range', min: 6, max: 60, step: 1, def: 16 },
    { key: 'caveBg', label: 'Cor da escuridão', type: 'color', def: '#0c0a08' },
    { key: 'caveLight', label: 'Luz nas cavernas (%)', type: 'range', min: 10, max: 150, step: 5, def: 55 },
  ] },
  { group: 'Câmera', items: [
    { key: 'camDistance', label: 'Distância', type: 'range', min: 3, max: 30, step: 0.5, def: 10 },
    { key: 'camPitch', label: 'Inclinação (graus)', type: 'range', min: 10, max: 85, step: 1, def: 38 },
    { key: 'camFov', label: 'Campo de visão', type: 'range', min: 25, max: 100, step: 1, def: 45 },
    { key: 'camSmooth', label: 'Suavidade do seguimento', type: 'range', min: 1, max: 30, step: 0.5, def: 8 },
    { key: 'camOffset', label: 'Personagem mais para cima na tela', type: 'range', min: 0, max: 5, step: 0.1, def: 1.8, unit: 'u' },
    { key: 'talkZoom', label: 'Zoom ao conversar (%)', type: 'range', min: 20, max: 100, step: 5, def: 45 },
  ] },
  { group: 'Controles', items: [
    { key: 'gestureHints', label: 'Mostrar na tela o que cada gesto faz (quando dá para usar)', type: 'bool', def: true },
    { key: 'controlMode', label: 'Esquema de controle', type: 'select', def: 'zones', options: [['zones', 'Áreas (baixo move/ataca, cima interage)'], ['full', 'Tela inteira + gestos']] },
    { key: 'moveZone', label: 'Altura da área de movimento (parte de baixo)', type: 'range', min: 0.2, max: 0.6, step: 0.01, def: 0.34 },
    { key: 'showZoneLine', label: 'Mostrar divisória das áreas', type: 'bool', def: true },
    { key: 'tapTime', label: 'Duração máxima de um toque (ataque)', type: 'range', min: 0.1, max: 1.5, step: 0.05, def: 0.6, unit: 's' },
    { key: 'joystickSize', label: 'Tamanho do joystick', type: 'range', min: 70, max: 220, step: 5, def: 130, unit: 'px' },
    { key: 'joystickDeadzone', label: 'Zona morta', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.12 },
    { key: 'joystickOpacity', label: 'Opacidade do joystick', type: 'range', min: 0.05, max: 1, step: 0.05, def: 0.35 },
  ] },
  { group: 'Gestos', items: [
    { key: 'gest_tap', label: 'Toque rápido', type: 'select', def: 'attack', options: [['none', 'Nada'], ['attack', 'Atacar'], ['interact', 'Interagir / travar mira'], ['lock', 'Travar / trocar alvo'], ['unlock', 'Destravar mira'], ['invUse', 'Usar item ativo'], ['invDrop', 'Jogar item fora'], ['invNext', 'Próximo item'], ['invPrev', 'Item anterior'], ['menu', 'Abrir menu']] },
    { key: 'gest_left', label: 'Deslizar para a esquerda', type: 'select', def: 'interact', options: [['none', 'Nada'], ['attack', 'Atacar'], ['interact', 'Interagir / travar mira'], ['lock', 'Travar / trocar alvo'], ['unlock', 'Destravar mira'], ['invUse', 'Usar item ativo'], ['invDrop', 'Jogar item fora'], ['invNext', 'Próximo item'], ['invPrev', 'Item anterior'], ['menu', 'Abrir menu']] },
    { key: 'gest_right', label: 'Deslizar para a direita', type: 'select', def: 'invUse', options: [['none', 'Nada'], ['attack', 'Atacar'], ['interact', 'Interagir / travar mira'], ['lock', 'Travar / trocar alvo'], ['unlock', 'Destravar mira'], ['invUse', 'Usar item ativo'], ['invDrop', 'Jogar item fora'], ['invNext', 'Próximo item'], ['invPrev', 'Item anterior'], ['menu', 'Abrir menu']] },
    { key: 'gest_up', label: 'Deslizar para cima', type: 'select', def: 'invPrev', options: [['none', 'Nada'], ['attack', 'Atacar'], ['interact', 'Interagir / travar mira'], ['lock', 'Travar / trocar alvo'], ['unlock', 'Destravar mira'], ['invUse', 'Usar item ativo'], ['invDrop', 'Jogar item fora'], ['invNext', 'Próximo item'], ['invPrev', 'Item anterior'], ['menu', 'Abrir menu']] },
    { key: 'gest_down', label: 'Deslizar para baixo', type: 'select', def: 'invNext', options: [['none', 'Nada'], ['attack', 'Atacar'], ['interact', 'Interagir / travar mira'], ['lock', 'Travar / trocar alvo'], ['unlock', 'Destravar mira'], ['invUse', 'Usar item ativo'], ['invDrop', 'Jogar item fora'], ['invNext', 'Próximo item'], ['invPrev', 'Item anterior'], ['menu', 'Abrir menu']] },
    { key: 'gest_long', label: 'Segurar parado (toque longo)', type: 'select', def: 'invDrop', options: [['none', 'Nada'], ['attack', 'Atacar'], ['interact', 'Interagir / travar mira'], ['lock', 'Travar / trocar alvo'], ['unlock', 'Destravar mira'], ['invUse', 'Usar item ativo'], ['invDrop', 'Jogar item fora'], ['invNext', 'Próximo item'], ['invPrev', 'Item anterior'], ['menu', 'Abrir menu']] },
    { key: 'gest_double', label: 'Toque duplo', type: 'select', def: 'none', options: [['none', 'Nada'], ['attack', 'Atacar'], ['interact', 'Interagir / travar mira'], ['lock', 'Travar / trocar alvo'], ['unlock', 'Destravar mira'], ['invUse', 'Usar item ativo'], ['invDrop', 'Jogar item fora'], ['invNext', 'Próximo item'], ['invPrev', 'Item anterior'], ['menu', 'Abrir menu']] },
    { key: 'gest_two', label: 'Toque com dois dedos', type: 'select', def: 'lock', options: [['none', 'Nada'], ['attack', 'Atacar'], ['interact', 'Interagir / travar mira'], ['lock', 'Travar / trocar alvo'], ['unlock', 'Destravar mira'], ['invUse', 'Usar item ativo'], ['invDrop', 'Jogar item fora'], ['invNext', 'Próximo item'], ['invPrev', 'Item anterior'], ['menu', 'Abrir menu']] },
    { key: 'swipeMinDist', label: 'Distância mínima do deslize (px)', type: 'range', min: 20, max: 200, step: 5, def: 60 },
    { key: 'swipeMaxTime', label: 'Tempo máximo do deslize (s)', type: 'range', min: 0.1, max: 0.8, step: 0.02, def: 0.3 },
    { key: 'longPressTime', label: 'Tempo do toque longo (s)', type: 'range', min: 0.3, max: 2, step: 0.05, def: 0.6 },
    { key: 'doubleTapTime', label: 'Intervalo do toque duplo (s)', type: 'range', min: 0.15, max: 0.6, step: 0.01, def: 0.28 },
  ] },
  { group: 'Depuração', items: [
    { key: 'godMode', label: 'Invencibilidade (para testes)', type: 'bool', def: false },
    { key: 'infiniteArrows', label: 'Flechas infinitas (para testes)', type: 'bool', def: false },
    { key: 'showHints', label: 'Mostrar descrição da interação na tela', type: 'bool', def: true },
    { key: 'showNames', label: 'Mostrar nomes dos NPCs', type: 'bool', def: true },
    { key: 'showOwnName', label: 'Mostrar seu nome', type: 'bool', def: true },
    { key: 'nameDistance', label: 'Distância em que os nomes aparecem', type: 'range', min: 1, max: 40, step: 0.5, def: 10, unit: 'u' },
    { key: 'showFps', label: 'Mostrar FPS', type: 'bool', def: true },
    { key: 'showAttackArc', label: 'Mostrar contorno do ataque no chão', type: 'bool', def: false },
    { key: 'debugCollision', label: 'Mostrar marcas de colisão (tecla G)', type: 'bool', def: false },
    { key: 'showInteractLines', label: 'Mostrar linhas de interação', type: 'bool', def: true },
  ] },
  { group: 'Teste de desempenho', items: [
    { key: 'stressNpcs', label: 'Criar 50 NPCs andando', type: 'action', action: 'stressNpcs' },
    { key: 'stressObjects', label: 'Criar 300 objetos', type: 'action', action: 'stressObjects' },
    { key: 'stressFight', label: 'Criar 30 inimigos perto', type: 'action', action: 'stressFight' },
    { key: 'stressClear', label: 'Remover tudo do teste', type: 'action', action: 'stressClear' },
    { key: 'benchmark', label: 'Medir FPS por 5 segundos', type: 'action', action: 'benchmark' },
  ] },
  { group: 'Gráficos', items: [
    { key: 'renderScale', label: 'Escala de resolução', type: 'range', min: 0.3, max: 2, step: 0.05, def: 1 },
    { key: 'maxPixelRatio', label: 'Densidade máxima de pixels (limite de FPS)', type: 'range', min: 0.5, max: 4, step: 0.25, def: 2 },
    { key: 'shadows', label: 'Sombras (bolhas)', type: 'bool', def: true },
    { key: 'spriteRes', label: 'Resolução dos sprites SVG', type: 'select', def: '128', options: [['64', 'Baixa'], ['128', 'Média'], ['256', 'Alta']] },
    { key: 'showGrid', label: 'Grade no modo construção', type: 'bool', def: true },
  ] },
  { group: 'Barras', items: [
    { key: 'numScale', label: 'Escala dos números (vida 1 aparece como...)', type: 'range', min: 1, max: 100, step: 1, def: 10 },
    { key: 'hpBarUnit', label: 'Comprimento da barra de vida por ponto (px)', type: 'range', min: 2, max: 40, step: 1, def: 10 },
    { key: 'stBarUnit', label: 'Comprimento da barra de stamina por ponto (px)', type: 'range', min: 0.3, max: 4, step: 0.1, def: 1.3 },
    { key: 'stTick', label: 'Marcas da régua da stamina a cada', type: 'range', min: 1, max: 50, step: 1, def: 10 },
    { key: 'showHitChance', label: 'Mostrar chance de acerto na stamina', type: 'bool', def: true },
  ] },
  { group: 'Som', items: [
    { key: 'masterVolume', label: 'Volume geral (%)', type: 'range', min: 0, max: 100, step: 5, def: 80 },
    { key: 'sfxOn', label: 'Efeitos sonoros', type: 'bool', def: true },
    { key: 'sfxVolume', label: 'Volume dos efeitos (%)', type: 'range', min: 0, max: 100, step: 5, def: 80 },
    { key: 'musicOn', label: 'Música', type: 'bool', def: true },
    { key: 'musicVolume', label: 'Volume da música (%)', type: 'range', min: 0, max: 100, step: 5, def: 45 },
    { key: 'musicTempo', label: 'Andamento da música (BPM)', type: 'range', min: 60, max: 160, step: 2, def: 96 },
    { key: 'combatMusic', label: 'Música muda no combate', type: 'bool', def: true },
    { key: 'stepSounds', label: 'Som de passos', type: 'bool', def: true },
  ] },
  { group: 'Jogo', items: [
    { key: 'publishDefaults', label: 'Enviar configurações atuais como padrão do jogo (próximo build)', type: 'action', action: 'publishDefaults' },
    { key: 'gameTitle', label: 'Título do jogo', type: 'text', def: 'Mundo Cilíndrico' },
    { key: 'gameSubtitle', label: 'Subtítulo da tela inicial', type: 'text', def: 'uma praia num mundo que se curva' },
    { key: 'useAnim', label: 'Animação ao usar itens', type: 'bool', def: true },
    { key: 'autosave', label: 'Salvamento automático (s, 0 = off)', type: 'range', min: 0, max: 300, step: 5, def: 30, unit: 's' },
    { key: 'netRate', label: 'Atualizações de rede por segundo', type: 'range', min: 2, max: 30, step: 1, def: 12 },
  ] },
];

const KEY = 'cw.settings';
const defaults = {};
for (const g of SETTINGS_DEF) for (const it of g.items) if (it.type !== 'action') defaults[it.key] = it.def;
// padrões gravados no build (config/defaults.json → window.__GAME_DEFAULTS__): suas alterações viram o padrão do jogo
{
  const bd = globalThis.__GAME_DEFAULTS__;
  if (bd && typeof bd === 'object') for (const [k, v] of Object.entries(bd)) if (k in defaults && typeof v === typeof defaults[k]) { defaults[k] = v; for (const g of SETTINGS_DEF) for (const it of g.items) if (it.key === k) it.def = v; }
}

export const settings = { ...defaults };
const listeners = new Set();

const SETTINGS_VERSION = 7;
export function loadSettings() {
  try {
    const st = JSON.parse(localStorage.getItem(KEY) || '{}');
    if ((st._v || 1) < 2) { delete st.skyColor; delete st.fogFar; }
    if ((st._v || 1) < 3) delete st.lockRange;
    if ((st._v || 1) < 6) delete st.tapTime;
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
