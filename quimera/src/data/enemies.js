// Tipos de inimigo. sprite = quadro do atlas (o_<id>), desenhado virado para a direita.
// ai: 'melee' (corre e morde), 'charger' (prepara e dá uma investida), 'ranged' (mantém distância e cospe), 'boss'.
export const ENEMIES = {
  lizard: { name: 'Calango', sprite: 'o_lizard', scale: 1.3, hp: 30, speed: 3.2, radius: 0.32, damage: 1, ai: 'melee', aggro: 6, reach: 0.9, windup: 0.35, cooldown: 1.0, coins: [1, 3] },
  frog: { name: 'Sapinho', sprite: 'o_frog', scale: 0.8, hp: 20, speed: 2.0, radius: 0.34, damage: 1, ai: 'ranged', aggro: 7, reach: 5, keep: 3.5, windup: 0.5, cooldown: 2.0, shot: 5.5, coins: [1, 2] },
  caiman: { name: 'Jacaré', sprite: 'o_caiman', scale: 1.0, hp: 50, speed: 1.6, radius: 0.45, damage: 2, ai: 'charger', aggro: 6, reach: 4, windup: 0.7, cooldown: 2.0, dash: 9, coins: [2, 4] },
  snake: { name: 'Cobra', sprite: 'o_snake', scale: 1.0, hp: 25, speed: 2.6, radius: 0.3, damage: 1, ai: 'melee', aggro: 5, reach: 0.9, windup: 0.3, cooldown: 0.9, coins: [1, 3] },
  // chefe: persegue, prepara uma investida longa e dá pisões em área (com aviso no chão)
  jacare: { name: 'Jacaré-açu', sprite: 'o_caiman', scale: 2.2, hp: 400, speed: 1.9, radius: 0.9, damage: 3, ai: 'boss', aggro: 9, reach: 1.6, windup: 0.8, cooldown: 1.4, dash: 11, slamRadius: 2.4, coins: [30, 40], boss: true },
};
