// Versão da build e histórico de mudanças (aparece em Configurações → Versão).
// A cada build nova: aumentar VERSION e acrescentar uma entrada no topo do CHANGELOG.
export const VERSION = '0.39';

export const CHANGELOG = [
  { v: '0.39', date: '2026-11-30', items: [
    'Quatro ilhas novas de biomas brasileiros: Selva Amazônica, Sertão da Caatinga, Pantanal e Cerrado, com chão, plantas, animais e chefes próprios (Onça-pintada, Escorpião-rei, Jacaré-açu e Tamanduá-bandeira).',
    'Todas as ilhas de missão ficaram bem maiores (60×50), com duas zonas, montanhas grandes em terraços com rampas e cavernas feitas de paredes; o chefe fica na toca da segunda zona.',
    'A ilha principal cresceu e ganhou uma vila ao norte: casinhas com janela e telhado, e cada NPC de trabalho fica na frente da sua porta, com placa.',
    'Ao entrar numa casa (ou caverna de paredes), a câmera dá zoom, o resto do mundo fica escuro, e a parede do sul e o teto somem.',
    'Janelas no tileset: paredes de casa, de tábuas e de pedra com o vidro transparente.',
    'Objetos (árvores, casas, barracas) também ficam transparentes quando o personagem passa atrás deles; novas configurações da área de transparência (largura, altura, posição, borda suave, distância e altura mínima).',
    'Colisão do telhado corrigida: dá para subir e andar no telhado das casas. O personagem não atravessa mais plataformas vindo de baixo.',
    'Menu de construção novo: ferramentas de construção à esquerda e tileset à direita. A tela não é mais dividida: arrastar anda, tocar coloca, segurar e arrastar pinta.',
    'Botão "Morrer agora" em Configurações → Jogador → Morte para testar a mensagem de morte.',
  ] },
  { v: '0.38', date: '2026-11-30', items: [
    'Paredes, lajes e rampas agora são folhas finas como papel, desenhadas com sprites do tileset (no mesmo estilo do resto do jogo), em vez de blocos coloridos.',
    'Muros de 1 célula viram uma folha no meio da célula, e a colisão é só a folha; áreas largas (montanhas) têm folhas nas bordas e um topo de grama, areia ou pedra.',
    'Novos sprites no tileset (categoria Estruturas, editáveis): muro de pedra, parede de tábuas, paredão de rocha, barranco de areia, parede de casa, laje de pedra, tábuas, telhado e escadas de pedra e de madeira.',
    'O teto das casas encosta nas paredes finas; a casinha da ilha principal tem parede de casa e telhado.',
    'No modo construção, os materiais da aba Estruturas mostram o sprite de cada conjunto.',
  ] },
  { v: '0.37', date: '2026-11-30', items: [
    'Paredes, rampas e plataformas agora são polígonos simples (blocos, cunhas e lajes de cor chapada) construídos em cima do mundo plano.',
    'Paredes com uma laje por cima viram casa ou caverna: ao entrar, o teto e a parede da frente ficam transparentes. Nova casinha de pedra na ilha principal e cabana de madeira na praia das missões.',
    'Materiais das estruturas: pedra, madeira, rocha (montanhas e cavernas), arenito, reboco e telhado; as montanhas das missões são de rocha.',
    'Aba Estruturas no modo construção: parede, baixar, rampa, laje, pintar, tirar laje e apagar, com escolha de material.',
    'Tileset de volta ao da versão 0.35: sem a aba Detalhes e sem as bordas automáticas.',
    'O pássaro pega e deixa o personagem mais rápido (Configurações → Economia → velocidade do pássaro pegando e deixando o personagem).',
    'Tocar na tela não pula mais a cena do pássaro.',
  ] },
  { v: '0.36', date: '2026-11-30', items: [
    'Terreno com níveis: morros, paredes, rampas e plataformas (pontes e lajes) para dar verticalidade aos mapas.',
    'Paredes escaláveis: ande na direção de uma parede por um instante e o personagem escala (até 2 níveis, ajustável).',
    'Plataformas de mão única: dá para passar por baixo e subir por elas escalando, sem bater a cabeça.',
    'Transparência: parede na frente do personagem fica transparente, e embaixo de uma plataforma tudo acima dela também.',
    'Ilhas de missão divididas em zonas ligadas por trilhas (praia, morros, toca do chefe); a caverna e a ilha principal ganharam saliências, pontes e um mirante.',
    'Tileset melhorado: bordas e cantos automáticos entre areia, grama, água e pisos, e 8 detalhes para espalhar (flores, tufos, conchas, pedrinhas, folhas, rachaduras, algas, poças).',
    'Novo modo de construir em Configurações → Construir: abas Terreno (subir, descer, rampa, plataforma, aplainar) e Detalhes, além de ajustes de escalada, gravidade e transparência.',
  ] },
  { v: '0.35', date: '2026-11-29', items: [
    'Multijogador local pelo Wi‑Fi funcionando também no arquivo HTML e no link do GitHub, sem precisar do artifact.',
    'Conexão por convite: o anfitrião manda um código por mensagem, o amigo cola e devolve uma resposta, e os celulares se conectam direto pelo Wi‑Fi.',
    'Correção: campos de texto preenchidos (como a mensagem da placa) agora aparecem com o texto certo.',
  ] },
  { v: '0.34', date: '2026-11-29', items: [
    'O jogo agora tem um link que abre no Safari e no Chrome (GitHub Pages): https://gnoattowill.github.io/portrait_project/',
    'Quando o arquivo é aberto numa prévia que não roda o jogo (iPhone, WhatsApp, Drive), aparece uma explicação com o link em vez de só o título.',
  ] },
  { v: '0.33', date: '2026-11-29', items: [
    'O HTML exportado abre em mais celulares: código compatível com navegadores mais antigos e nova tentativa com gráficos mais simples.',
    'Se o aparelho não conseguir iniciar o jogo, aparece uma mensagem explicando o motivo e como resolver, em vez de ficar travado no título.',
    'Novo arquivo pronto para mandar a outro celular (documento HTML completo).',
  ] },
  { v: '0.32', date: '2026-11-29', items: [
    'Online local pelo Wi‑Fi, direto de celular para celular: fale com a Lia, crie uma sala e os amigos entram com o código de 4 letras.',
    'Quem cria a sala é o anfitrião: o mundo dele vale para todos e continua salvo no aparelho dele.',
    'Os amigos chegam de pássaro, aparecem no mapa e vão junto para as missões.',
  ] },
  { v: '0.31', date: '2026-11-29', items: [
    'Cena do pássaro corrigida: o personagem para de andar ao escolher a missão e ao terminar, a câmera volta ao lugar e o desenho carregado fica do tamanho e na posição do personagem.',
    'Menus dos NPCs de trabalho (missões, loja, ferreiro) agora aparecem à direita, no formato dos botões, sem cobrir o NPC.',
    'Nova NPC Lia (rede local): conecta ao servidor do multijogador, mostra quem está jogando e desconecta.',
    'No multijogador, os outros jogadores chegam e vão embora de pássaro, e quem está na mesma sala vai junto para a missão.',
    'Tutoriais com prints na primeira vez que você vê algo novo (movimento, ataque, monstros, armas, armaduras, NPCs); dá para rever no Menu → Tutoriais.',
  ] },
  { v: '0.30', date: '2026-11-29', items: [
    'Monstros soltam partes do corpo (pinça, pena, tentáculo, espinho) e os chefes soltam troféus raros.',
    'O ferreiro passou a usar receitas com partes de monstros, além das moedas.',
    'Tudo o que os monstros soltam vai direto para o inventário.',
    'No fim da missão você escolhe até 3 tipos de item para levar para casa.',
    'Um pássaro grande leva você até a ilha da missão e traz de volta, com uma tabela de itens, monstros derrotados e dinheiro ganho.',
    'Nova página de versão nas configurações, com o histórico das builds.',
  ] },
  { v: 'antes da 0.30', date: '', items: [
    'Mundo cilíndrico de praia com hub (vendedora, ferreiro e missões) e ilhas de missão com chefes.',
    'Cinco tipos de arma (espada e escudo, espadas duplas, lança e escudo, cutelo e espadão), armaduras e arsenal.',
    'Controle por tela inteira com gestos configuráveis, mira travada com zoom automático e barras de vida e stamina com régua.',
    'Missões em pastas (fáceis, médias, difíceis e suprimentos) com checklist, inventário, mapa e barra inferior.',
    'Som e música sintetizados, layout da HUD arrastável e configurações sem limites.',
  ] },
];
