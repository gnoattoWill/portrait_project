// Missões da pasta "Teste". As três usam o mesmo mapa (MISSION_MAP); muda só o objetivo.
export const FOLDERS = [
  {
    id: 'teste', name: 'Teste',
    missions: [
      { id: 't1', name: 'Teste 1', type: 'collect', desc: 'Pegue os cristais espalhados pelo mapa.', icon: '💎' },
      { id: 't2', name: 'Teste 2', type: 'kill', desc: 'Derrote os Pompons, bichinhos fracos do campo.', icon: '🐹' },
      { id: 't3', name: 'Teste 3', type: 'boss', desc: 'Derrote o Javali-Rocha, o chefe da clareira norte.', icon: '🐗' },
    ],
  },
];
export const MISSIONS = Object.fromEntries(FOLDERS.flatMap(f => f.missions.map(m => [m.id, m])));
