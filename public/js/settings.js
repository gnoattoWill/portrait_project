// Variáveis de jogabilidade ajustáveis pelo menu de configurações.
// Cada definição gera automaticamente um controle na interface.

export const SETTINGS_DEF = [
  { group: 'Jogador', items: [
    { key: 'playerName', label: 'Nome', type: 'text', def: 'Aldeão' },
  ] },
  { group: 'Movimento', items: [
    { key: 'walkSpeed', label: 'Velocidade andando', type: 'range', min: 0.5, max: 10, step: 0.1, def: 3.2, unit: 'u/s' },
    { key: 'runSpeed', label: 'Velocidade correndo', type: 'range', min: 1, max: 20, step: 0.1, def: 6.0, unit: 'u/s' },
    { key: 'accel', label: 'Aceleração', type: 'range', min: 1, max: 60, step: 0.5, def: 18 },
    { key: 'friction', label: 'Frenagem', type: 'range', min: 1, max: 60, step: 0.5, def: 14 },
    { key: 'turnSpeed', label: 'Velocidade de giro', type: 'range', min: 1, max: 40, step: 0.5, def: 14 },
    { key: 'playerRadius', label: 'Raio de colisão', type: 'range', min: 0.1, max: 0.6, step: 0.01, def: 0.28 },
    { key: 'collision', label: 'Colisão', type: 'bool', def: true },
    { key: 'autoRunStick', label: 'Correr com joystick no máximo', type: 'bool', def: true },
    { key: 'interactRange', label: 'Distância para interagir', type: 'range', min: 0.6, max: 4, step: 0.1, def: 1.6, unit: 'u' },
  ] },
  { group: 'Combate', items: [
    { key: 'lockRange', label: 'Distância máxima da mira travada', type: 'range', min: 3, max: 30, step: 1, def: 14, unit: 'u' },
    { key: 'lockAutoRange', label: 'Distância para destacar inimigo (toque em qualquer lugar trava)', type: 'range', min: 2, max: 20, step: 0.5, def: 8, unit: 'u' },
    { key: 'lockStrafe', label: 'Velocidade andando travado (%)', type: 'range', min: 30, max: 100, step: 5, def: 80 },
    { key: 'attackArc', label: 'Área do ataque (graus)', type: 'range', min: 20, max: 360, step: 5, def: 100, unit: '°' },
    { key: 'lunge', label: 'Avanço ao atacar', type: 'range', min: 0, max: 10, step: 0.5, def: 3.5 },
    { key: 'baseHit', label: 'Chance base de acerto', type: 'range', min: 5, max: 100, step: 1, def: 80, unit: '%' },
    { key: 'staminaMax', label: 'Stamina máxima', type: 'range', min: 10, max: 300, step: 5, def: 100 },
    { key: 'staminaCost', label: 'Stamina por ataque', type: 'range', min: 0, max: 100, step: 1, def: 22 },
    { key: 'staminaRegen', label: 'Recuperação de stamina por segundo', type: 'range', min: 1, max: 100, step: 1, def: 28 },
    { key: 'staminaDelay', label: 'Espera antes de recuperar', type: 'range', min: 0, max: 3, step: 0.1, def: 0.7, unit: 's' },
    { key: 'runDrain', label: 'Stamina gasta correndo por segundo', type: 'range', min: 0, max: 60, step: 1, def: 12 },
    { key: 'npcHitChance', label: 'Chance de acerto dos inimigos', type: 'range', min: 0, max: 100, step: 1, def: 65, unit: '%' },
    { key: 'playerMaxHp', label: 'Vida máxima do jogador', type: 'range', min: 1, max: 40, step: 1, def: 10 },
    { key: 'attackDamage', label: 'Dano base do ataque', type: 'range', min: 0, max: 20, step: 0.5, def: 1 },
    { key: 'attackRange', label: 'Alcance do ataque', type: 'range', min: 0.5, max: 4, step: 0.1, def: 1.3, unit: 'u' },
    { key: 'attackCooldown', label: 'Intervalo entre ataques', type: 'range', min: 0.05, max: 2, step: 0.05, def: 0.35, unit: 's' },
    { key: 'knockback', label: 'Empurrão (knockback)', type: 'range', min: 0, max: 15, step: 0.5, def: 5 },
    { key: 'invulnTime', label: 'Invencibilidade após dano', type: 'range', min: 0, max: 3, step: 0.1, def: 0.9, unit: 's' },
  ] },
  { group: 'Mundo cilíndrico', items: [
    { key: 'curveForward', label: 'Curvatura frontal (1/raio)', type: 'range', min: 0, max: 0.12, step: 0.002, def: 0.04 },
    { key: 'curveSide', label: 'Curvatura lateral (1/raio)', type: 'range', min: 0, max: 0.08, step: 0.002, def: 0.0 },
    { key: 'curveIndoor', label: 'Curvatura em interiores (%)', type: 'range', min: 0, max: 100, step: 5, def: 0 },
    { key: 'fogFar', label: 'Distância da neblina', type: 'range', min: 15, max: 150, step: 1, def: 55 },
    { key: 'skyColor', label: 'Cor do céu', type: 'color', def: '#a9d8e6' },
  ] },
  { group: 'Câmera', items: [
    { key: 'camDistance', label: 'Distância', type: 'range', min: 3, max: 30, step: 0.5, def: 10 },
    { key: 'camPitch', label: 'Inclinação (graus)', type: 'range', min: 10, max: 85, step: 1, def: 38 },
    { key: 'camFov', label: 'Campo de visão', type: 'range', min: 25, max: 100, step: 1, def: 45 },
    { key: 'camSmooth', label: 'Suavidade do seguimento', type: 'range', min: 1, max: 30, step: 0.5, def: 8 },
    { key: 'camOffset', label: 'Personagem mais para cima na tela', type: 'range', min: 0, max: 5, step: 0.1, def: 1.8, unit: 'u' },
    { key: 'talkZoom', label: 'Zoom ao conversar (%)', type: 'range', min: 20, max: 100, step: 5, def: 45 },
    { key: 'camIndoorDistance', label: 'Distância em interiores', type: 'range', min: 3, max: 30, step: 0.5, def: 9 },
  ] },
  { group: 'Controles', items: [
    { key: 'moveZone', label: 'Altura da área de movimento (parte de baixo)', type: 'range', min: 0.2, max: 0.6, step: 0.01, def: 0.34 },
    { key: 'showZoneLine', label: 'Mostrar divisória das áreas', type: 'bool', def: true },
    { key: 'tapTime', label: 'Duração máxima de um toque (ataque)', type: 'range', min: 0.1, max: 0.6, step: 0.02, def: 0.26, unit: 's' },
    { key: 'joystickSize', label: 'Tamanho do joystick', type: 'range', min: 70, max: 220, step: 5, def: 130, unit: 'px' },
    { key: 'joystickDeadzone', label: 'Zona morta', type: 'range', min: 0, max: 0.5, step: 0.01, def: 0.12 },
    { key: 'joystickOpacity', label: 'Opacidade do joystick', type: 'range', min: 0.05, max: 1, step: 0.05, def: 0.35 },
  ] },
  { group: 'Depuração', items: [
    { key: 'showFps', label: 'Mostrar FPS', type: 'bool', def: true },
    { key: 'showAttackArc', label: 'Mostrar contorno do ataque no chão', type: 'bool', def: false },
    { key: 'debugCollision', label: 'Mostrar marcas de colisão (tecla G)', type: 'bool', def: false },
    { key: 'showInteractLines', label: 'Mostrar linhas de interação', type: 'bool', def: true },
    { key: 'inkWidth', label: 'Espessura das linhas de interação/mira', type: 'range', min: 0.02, max: 0.2, step: 0.005, def: 0.07 },
  ] },
  { group: 'Gráficos', items: [
    { key: 'renderScale', label: 'Escala de resolução', type: 'range', min: 0.3, max: 2, step: 0.05, def: 1 },
    { key: 'shadows', label: 'Sombras (bolhas)', type: 'bool', def: true },
    { key: 'spriteRes', label: 'Resolução dos sprites SVG', type: 'select', def: '128', options: [['64', 'Baixa'], ['128', 'Média'], ['256', 'Alta']] },
    { key: 'showGrid', label: 'Grade no modo construção', type: 'bool', def: true },
  ] },
  { group: 'Jogo', items: [
    { key: 'autosave', label: 'Salvamento automático (s, 0 = off)', type: 'range', min: 0, max: 300, step: 5, def: 30, unit: 's' },
    { key: 'netRate', label: 'Atualizações de rede por segundo', type: 'range', min: 2, max: 30, step: 1, def: 12 },
  ] },
];

const KEY = 'cw.settings';
const defaults = {};
for (const g of SETTINGS_DEF) for (const it of g.items) defaults[it.key] = it.def;

export const settings = { ...defaults };
const listeners = new Set();

const SETTINGS_VERSION = 5;
export function loadSettings() {
  try {
    const st = JSON.parse(localStorage.getItem(KEY) || '{}');
    if ((st._v || 1) < 2) { delete st.skyColor; delete st.fogFar; }
    if ((st._v || 1) < 3) delete st.lockRange;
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
export function resetSettings() {
  const keep = { playerName: settings.playerName };
  Object.assign(settings, defaults, keep); saveSettings();
  for (const f of listeners) f('*');
}
export function onSettings(f) { listeners.add(f); }
export function exportSettings() { return JSON.stringify(settings, null, 2); }
export function importSettings(json) { Object.assign(settings, JSON.parse(json)); saveSettings(); for (const f of listeners) f('*'); }
