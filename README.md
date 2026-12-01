# Mundo Cilíndrico

> **Quimera (novo):** a engine nova do jogo, em JavaScript puro (Canvas 2D) com esbuild e Capacitor para APK, está em [`quimera/`](quimera/README.md). O conteúdo abaixo é do protótipo antigo (Three.js).


Engine 3D (Three.js) com mundo curvado estilo "rolling log", objetos 2D em SVG,
cômodos, salvamento e multijogador na rede local.

## Rodar

```bash
npm install
npm start                    # http://localhost:8080
npm start -- --port 9000 --world minhailha
```

O terminal mostra o endereço LAN (ex.: `http://192.168.0.10:8080`). Outros
dispositivos na mesma rede abrem esse endereço e clicam em **Entrar** (Multijogador LAN).

### Padrões do jogo vindos das suas configurações

No artifact publicado, cada alteração nas configurações é gravada no banco do artifact
(documento `config/defaults`). Antes de compilar, salve esse documento em
`config/defaults.json`: o `build.js` embute esses valores como os novos padrões
(inclusive o título do jogo).

### Versão em arquivo único

`npm run build` gera `dist/mundo-cilindrico.html`, com Three.js e todo o jogo embutidos.
Abre direto no navegador, sem servidor (sem multijogador LAN).

## Controles

A tela é dividida em duas áreas (a altura é ajustável em ⚙️ → Controles):

| Área | Gesto | Ação |
|---|---|---|
| 1/3 de baixo | arrastar em qualquer ponto | joystick transparente (360°, no máximo corre) |
| 1/3 de baixo | toque rápido | atacar (na direção do alvo travado, se houver) |
| 2/3 de cima | tocar em qualquer lugar com um inimigo destacado | travar a mira (estilo Zelda/Souls); travado, tocar destrava e deslizar ↑/↓ troca de alvo |
| 2/3 de cima | tocar em NPC, objeto ou porta **próximos** | interage (linha rosa mostra o alvo; tocar em qualquer lugar usa o alvo destacado) |
| 2/3 de cima | deslizar ↑/↓ | escolhe o item do inventário (lista fixa à esquerda) |
| 2/3 de cima | deslizar ← / → | usa o item ativo / joga fora |
| conversa | tocar em qualquer lugar | próxima fala (a câmera dá zoom) |

No teclado: WASD/setas andam, F/Espaço atacam, Q/Tab travam/alternam a mira, E interage, I abre itens, G liga as marcas de colisão, B construção.
A câmera é fixa. Portas só abrem tocando nelas.

## Recursos

- **Estruturas** (`shared/terrain.js`, `public/js/terrain-view.js`): o chão é plano e por cima dele ficam
  folhas finas como papel com sprites do tileset (categoria `struct`): paredes (folhas em pé, repetidas a cada
  nível), lajes (folhas deitadas, de mão única) e rampas (folhas inclinadas). Muros de 1 célula são uma folha no
  meio da célula (só ela colide); áreas largas têm folhas nas bordas e um topo. Cada material é um conjunto de
  sprites (`STRUCT_SETS`). Paredes + laje formam casas e cavernas. Paredes de até `maxClimbLevels` níveis são
  escaladas andando contra elas; paredes na frente do jogador e tudo acima de uma laje sobre ele ficam transparentes.
- **Missões** (`shared/missions.js`): 20 missões em pastas I–V (cada pasta abre com 4 missões da anterior), história em
  capítulos e chefes do folclore. As ilhas (`shared/islands.js`, 100×100, 16 quadrantes com arenas, caminhos e bifurcações) são geradas na hora e não vão para o save.
- **Aba Ilhas** (Configurações): cada ilha de missão pode ser visitada sem missão (`game.visitIsland`, sala com `r.visit`: o chefe não conclui nada) e configurada (semente, bioma, tamanho, arenas por lado, altura das montanhas, vegetação, bichos, chefe). Com “usar os valores” ligado, valem também na missão de verdade (`islandCustom` em `settings.js` → `opt.island` em `buildMissionRoom`). `unlockAllMissions` (Testes) abre todas as pastas.
- **Corpo dos personagens**: partes em camadas com medidas e ordem configuráveis (`bodyShape` em `character.js`: pés → pernas → short → tronco → cabeça, encadeados de baixo para cima; `zFeet`…`zHead` dão a ordem). Destro/canhoto em `look.hand` decide o lado da tela da mão da arma (`hw` em `Avatar.update`). Os braços ficam no plano em pé do corpo: o braço do lado de longe vai para trás do tronco, e a ponta do braço compensa a curvatura do mundo (a mão é puxada para perto da câmera).
- **Roupas como itens**: `stats.wardrobe` guarda peças `parte|estilo|cor` (`clothKey`/`wearCloth` em `character.js`). A personalização com `opt.wardrobe` só mostra peças do guarda-roupa; a costureira (NPC `role: 'tailor'`, migração do mundo v14) vende as peças (`ui.openClothes`, `game.buyCloth`).
- **Criação de personagem** (`ui.openCustomizer`): lista de categorias e grade de 2 colunas; o modelo usa `lookSvg(..., 'full')`, que desenha os braços; atalho para as configurações (`custSettingsBtn`). Rosto com nariz, orelhas, sobrancelhas e tatuagens (`nose`, `ears`, `brows`, `tattoo`).
- **Cabelo**: ajustado ao formato da cabeça (`FIT` em `lookSvg`); a parte que cai atrás da cabeça fica na camada `hairBack` (atrás do tronco; de frente, por cima).
- **Rosto ajustável**: `FACE_DIMS` (character.js) guarda no visual a altura, o tamanho e a distância de olhos, sobrancelhas, nariz e boca. A criação de personagem agrupa as partes do rosto em "Rosto" e mostra as cores dentro das grades.
- **Camadas do corpo** (`Avatar.bodyN` = normal da folha do corpo): braços, mãos e itens do lado de longe vão para trás da folha (`pushBehind`); com `armMerge` o contorno do braço da frente fica atrás do tronco; `spritesFaceCam` inclina as folhas para a câmera.
- **Expressões faciais** (`EXPRESSIONS` em `character.js`): texturas do rosto geradas na primeira vez (`tex.expr`), `Avatar.setExpression(nome, s)`. Substituem os emotes do jogador e dos NPCs.
- **Vidro das janelas**: malha à parte com o mesmo atlas das paredes e o define `GLASS` (`curved(..., { glass: true })`), que só desenha nos buracos da folha.
- **Janelões** (materiais 10–12, `wall` + `wall2` em `STRUCT_SETS`): ocupam os dois primeiros níveis da parede; o vidro é transparente. `houseFurnitureOutside` mostra os móveis de fora.
- **Corpo dos personagens**: o tronco é um trapézio isósceles (`torsoShape` em `character.js`, ajustes em Animações → Tronco). Os ombros são os cantos de cima do trapézio levados pela matriz do sprite do corpo (`computeAnchors`), então os braços acompanham passo, inclinação, sentar e o estreitamento de lado.
- **Chefes**: autômato de pilha (patrulha → caça → foge → recupera), ataques escondidos (mergulho, toca, árvore) com sombra
  de aviso, áreas no chão, casco direcional, parte que cai e manqueira. Estados veneno/fogo/sono/paralisia com remédios.
- **Dentro de casa**: ao ficar sob um teto cercado de paredes, zoom, o resto escurece e a parede sul e o teto somem.
- **Tema praia**: coqueiros, deque, guarda-sóis e cabanas em gráficos planos e simples, com traço fino e cores naturais.
- **Mundo cilíndrico**: o mundo é plano na lógica e é enrolado no vertex shader
  (`public/js/curve.js`). Curvatura frontal e lateral ajustáveis.
- **Objetos 2D em SVG ("tapa-buraco")**: billboards que sempre encaram a câmera, ou deitados no chão.
- **Tileset customizável** (🎨): editar/criar itens SVG, carregar `.svg`, importar folha de
  tiles PNG/SVG recortada em grade, exportar/importar tileset `.json`. O tileset fica salvo no mundo.
- **Construção** (também em Configurações → Construir): colocar, apagar, conta-gotas, pincel 1–5, espelhar,
  ligar portais; aba Estruturas (parede, baixar, rampa, laje, pintar, apagar) com materiais.
- **Cômodos**: coloque um portal (casa, loja, porta, caverna) e crie um cômodo novo ou ligue a um
  existente. Menu 🚪 lista, edita (nome, tamanho, piso, paredes), exclui e teleporta.
- **Salvamento**: slots no navegador com salvamento automático e exportar/importar `.json`.
  No multijogador o servidor salva em `saves/<mundo>.json`.
- **Multijogador LAN**: servidor WebSocket próprio, sem dependências (`server.js`).
- **Personagem** (👤): pele, cabelo, olhos, boca, roupa, calça, chapéu e acessório, tudo em SVG.
- **NPCs** (🧑): moradores e criaturas que ficam parados, passeiam ou seguem o jogador, com diálogo.
  Editor por cômodo: aparência, movimento, velocidade, hostil/atacável, vida, dano, visão, item que solta e tempo para renascer.
- **IA de action RPG**: inimigos percebem ("!"), avisam o golpe no chão, avançam, investem ou atiram, ficam vulneráveis depois, andam em círculos, não se empilham e fogem com pouca vida. Chefe (Polvo Gigante, no nível 2 da caverna) com golpe em área, leque de tinta, fúria com rajada circular e invocação de filhotes. Tudo ajustável em ⚙️ → IA dos inimigos.
- **Arco e flechas**: arma à distância (Cabana tem um no baú); cada tiro gasta uma flecha.
- **Seus padrões**: em ⚙️, "Usar atuais como padrão" grava as configurações atuais; "Meus padrões" volta a elas e "Padrões de fábrica" volta ao original.
- **Tipos de cômodo**: área externa, interior e caverna, cada um com seu grupo em ⚙️ (curvatura, câmera, fundo/escuridão, luz).
- **Teste de desempenho** (⚙️): cria 50 NPCs, 300 objetos ou 30 inimigos, mede o FPS por 5 s e limpa tudo depois.
- **Caverna**: entrada no mapa → salão → câmara com escada → nível 2 (baú e inimigos).
- **Boneco de treino**: não se mexe nem revida; reaparece em 3 s.
- **Itens no chão**: inimigos derrotados soltam o que carregavam ao lado do corpo; itens só são pegos ao interagir.
- **Golpes variados**: facão em combo (vai, volta, estocada), arpão (estocada, estocada, giro), soco alternado e arco puxando a corda.
- **Mensagem de morte** configurável (título, texto, tempo, cor, quem derrotou, onde renascer).
- **Combate por chance**: arco de ataque configurável (100° padrão), espada sempre apontando para onde o personagem olha, avanço curto ao golpear; a chance de acerto cai com a stamina, gasta ao atacar e correr.
- **Depuração**: linhas de tinta grossas e angulares mostram colisões, raios de interação, visão dos inimigos e o arco do golpe.
- **Combate**: tocar/clicar ataca na direção do toque; inimigos têm barra de vida, recebem empurrão e soltam itens.
  Bater em árvores e pedras também solta itens. Ao zerar a vida você volta ao início.
- **Itens** (🎒): comida cura, armas aumentam o dano, chapéus mudam a aparência; dá para largar no chão.
- **Configurações** (⚙️): combate (vida máxima, dano, alcance, intervalo, empurrão, invencibilidade), velocidades, aceleração, giro, colisão, curvatura, neblina, câmera,
  joystick (tamanho, zona morta, flutuante, lado), gráficos, salvamento automático e taxa de rede.

### Impacto e desempenho
- Golpes que acertam fazem a tela tremer e congelam os inimigos por um instante (hit-stop). Em **Configurações → Combate** dá para ligar/desligar, ajustar força, duração, pausa, tremor ao levar dano e vibração.
- Mira travada mostra só uma seta acima do alvo.
- Ao morrer o personagem tomba no lugar e levanta ao renascer.
- **Densidade máxima de pixels** (Gráficos) limita a resolução real para manter o FPS.
- **Corte por distância:** como a curvatura é feita no vertex shader, os objetos usam `frustumCulled = false`. Por isso `WorldView.cullFar` manda para a camada 1 (que a câmera não desenha) os objetos, NPCs e blocos do mar além da neblina (`fogFar` + margem), a cada 0,2 s. O mar em volta do mapa é feito em blocos de 32×32 células. Opções em **Tela**: `drawCull` e `drawCullMargin`.

### Som
- Efeitos e música sintetizados (Web Audio, sem arquivos). A trilha muda na praia, nos interiores, nas cavernas e no combate. Aba **Som** nas configurações (volumes, ligar/desligar, BPM, passos).

### Placas
- Toque numa placa para ler; **✏️ Escrever** troca a mensagem (até 200 letras, salva no mundo).

### Controles alternativos
- **Configurações → Controles → Esquema de controle → Tela inteira + gestos**: a tela toda vira joystick e as ações viram gestos (toque, deslizar ←→↑↓, toque longo, toque duplo, dois dedos). Cada gesto escolhe sua ação na aba **Gestos**.

### Vida e stamina
- Barras com régua no estilo Dark Souls (crescem com o máximo, rastro amarelo do dano). Aba **Barras**: escala dos números, comprimento e marcas.

### Layout da tela
- **Configurações → Tela (HUD) → ✋ Arrastar elementos da tela**: arraste nome do lugar, barras, FPS, inventário, dicas de gesto e menu; ✔ salva. Também há tamanho, opacidade e o que mostrar.

### Seu save como padrão
- Jogando o artifact publicado (como dono), cada salvamento envia o mundo e o inventário para o banco do artifact (`config/world`). Também há **⭐ Usar este mundo como padrão** no menu.
- No build, esse documento é gravado em `config/world.json` e embutido: **Novo mundo** começa igual ao seu save (o servidor LAN também usa esse arquivo).
- Exportar um save agora inclui as configurações; ao importar, o jogo pergunta se quer aplicá-las.

### Hub, armas e missões
- A ilha principal é um hub sem inimigos: **Marta** vende poções, **Bruno** (ferreiro) forja armas e armaduras e a **Capitã Iara** abre o menu de missões.
- Missões levam a outras ilhas (ou à caverna) para derrotar um chefe; dá moedas e pode ser repetida.
- Tipos de arma: espada e escudo, espadas duplas, lança e escudo, cutelo e espadão. Os números de cada tipo ficam em **Configurações → Armas**; preços e recompensas em **Economia**.
- Troque de arma no **arsenal** da sua cabana.

### Partes, saque e o pássaro
- Monstros soltam partes do corpo (pinça, pena, tentáculo, espinho; chefes soltam troféus raros) direto no inventário. O ferreiro usa essas partes nas receitas.
- Em missão, tudo que você pega vai para o inventário; no fim você escolhe só alguns tipos para levar (padrão 3).
- Um pássaro grande leva você até a ilha da missão e traz de volta, mostrando a tabela com itens, monstros derrotados e dinheiro ganho.

### Versões
- A versão da build fica em `public/js/version.js` (`VERSION`) junto com o histórico (`CHANGELOG`), mostrado em **Configurações → Versão**, na tela inicial e no título da página.
- A cada build nova: aumentar o número (0.30 → 0.31 → ...) e acrescentar uma entrada curta no topo do histórico.

### Online local pelo Wi‑Fi
- Fale com a **Lia** na praça → **Criar sala no Wi‑Fi** mostra um código de 4 letras; nos outros celulares, **Entrar com código**.
- A conexão é direta entre os aparelhos (WebRTC, só rede local); o artifact (capacidade `room`) serve apenas para os aparelhos se encontrarem pelo código.
- Os amigos precisam conseguir abrir o artifact (compartilhado com eles com permissão de Colaborador/Contributor).
- **Sem o artifact (HTML ou link do GitHub):** Lia → **Criar sala** gera um *convite* (código CW…) para mandar por mensagem; o amigo usa **Entrar com convite**, cola e devolve a *resposta*; o anfitrião cola a resposta e os aparelhos se conectam direto. Um convite por amigo.

## Estrutura

```
server.js            servidor HTTP + WebSocket + persistência
shared/world.js      modelo do mundo e operações (cliente e servidor)
shared/tileset.js    tileset SVG padrão
shared/terrain.js    estruturas: paredes, rampas e plataformas
shared/islands.js    ilhas das missões (biomas, montanhas, cavernas, quadrantes) e a vila
shared/missions.js   pastas, missões, chefes e história
public/js/           game, renderer, curve, avatar, input, net, ui, settings, storage
test/run.js          testes do modelo (npm test)
```
