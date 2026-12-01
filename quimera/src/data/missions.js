// Missões da alpha. goal: 'clear' (derrotar todos) ou 'boss' (derrotar o chefe).
// biome escolhe o chão e a decoração da ilha gerada. requires: missão que precisa estar concluída antes.
export const MISSIONS = [
  { id: 'praia', name: 'Praia dos Calangos', desc: 'Os calangos tomaram a praia vizinha. Expulse todos.',
    biome: 'praia', seed: 41, goal: 'clear', enemies: [['lizard', 5], ['frog', 3]], reward: 30 },
  { id: 'mangue', name: 'Mangue das Cobras', desc: 'Cobras e jacarés no mangue. Limpe a área.',
    biome: 'pantanal', seed: 77, goal: 'clear', enemies: [['snake', 4], ['caiman', 2], ['frog', 2]], reward: 50, requires: 'praia' },
  { id: 'jacare', name: 'Jacaré-açu', desc: 'O jacaré gigante do pantanal. Cuidado com a investida e o pisão!',
    biome: 'pantanal', seed: 67, goal: 'boss', boss: 'jacare', enemies: [['lizard', 3], ['frog', 2]], reward: 120, requires: 'mangue' },
];
export const missionById = id => MISSIONS.find(m => m.id === id);
export const isUnlocked = (m, done) => !m.requires || !!done[m.requires];
