// Histórico de versões (aparece em Configurações de dev → Versão). A versão vem do package.json.
export const CHANGELOG = [
  {
    v: '2.0.0', date: '2026-12-01', items: [
      'Nova engine em JavaScript puro (Canvas 2D) empacotada com esbuild, pronta para Capacitor (APK).',
      'Renderização “rolling log”: chão curvado em faixas, céu, horizonte e sprites SVG ordenados por profundidade.',
      'Menu de entrada com saves por deslizar, tempo jogado, Opções, Manual e Apagar.',
      'Criação de personagem com pastas, grades de sprites, cores, ajustes do rosto e voz.',
      'Personagem em 8 direções, joystick em qualquer canto, pinça para zoom, braços com cinemática inversa.',
      'HUB com NPC (Nara), conversa com zoom, pasta de missões Teste com checklist.',
      'Mapa de missão feito à mão: Teste 1 (cristais), Teste 2 (Pompons), Teste 3 (Javali-Rocha).',
      'Combate: empunhar segurando, barra de 3 toques, rolagem ao deslizar, chefe com golpes telegrafados.',
      'Barra de dev com 12 pastas; mudanças valem na próxima build (config/dev-config.json).',
    ],
  },
];
