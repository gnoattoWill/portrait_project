// Constantes de design (números do jogo). Valores de partida inspirados nos ajustes do projeto antigo.
export const CFG = {
  view: { tilesWide: 11 },            // largura visível em tiles (retrato)
  chunk: 16,                          // tamanho (em tiles) dos pedaços do chão pré-desenhados
  player: {
    speed: 4.5, accel: 28, radius: 0.28, maxHp: 10,
    stamina: 20, staminaRegen: 16, staminaDelay: 0.45, attackCost: 5,
    attackCd: 0.32, swing: 0.22, range: 1.75, arc: 110 * Math.PI / 180, damage: 10,
    lunge: 2.2, knock: 7, invuln: 0.7, hitStop: 0.06,
  },
  potionHeal: 4,
  potionPrice: 12,
  inventorySlots: 6,
  pickupRadius: 0.6, magnetRadius: 2.2,
  interactRange: 1.6,
};

// opções do jogador (salvas)
export const DEFAULT_OPTIONS = { music: 0.5, sfx: 0.8, quality: 'medium', vibrate: true };
export const QUALITY_DPR = { low: 1, medium: 1.5, high: 2 };
