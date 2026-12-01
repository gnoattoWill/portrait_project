# Inventário do projeto — base para a reescrita "Quimera" 1.0.0-alpha.1

> Levantamento feito **só lendo** o código da build 0.57 (branch `claude/3d-engine-cylindrical-world-5fcp20`).
> Nenhum arquivo existente foi alterado. Onde o propósito não está claro, aparece **"?"**.
> Linhas citadas como `arquivo:linha` referem-se ao estado atual do repositório.

---

## 1. Visão geral

### O que o jogo é
ARPG para celular em **modo retrato**, com:
- mundo 3D plano "enrolado" num cilindro no vertex shader (efeito *rolling log*);
- personagens e objetos desenhados como **SVG rasterizado em canvas → textura** (billboards e "folhas de papel");
- uma vila (hub) com NPCs que trabalham, lojas e casas;
- 30 missões geradas na hora (ilhas 100×100 com 16 arenas, chefes do folclore brasileiro);
- combate corpo a corpo com mira travada, stamina e estados (veneno, fogo, sono, paralisia);
- ferreiro, arsenal, roupas, expressões faciais;
- editor de construção (paredes, rampas, lajes), editor de NPCs e de tileset;
- multijogador (LAN via WebSocket e "Wi‑Fi" via WebRTC);
- ~1 050 configurações ajustáveis.

### Como renderiza
- **WebGL via Three.js 0.180** (`public/js/game.js:45`, `WebGLRenderer` com `antialias: true`; se falhar, tenta sem antialias e `low-power`).
- Um único canvas `#game` em tela cheia.
- **Canvas 2D** só para gerar texturas: SVG → `Image` → `canvas` → `CanvasTexture` (`public/js/textures.js:68`).
- **DOM** sobreposto para toda a interface: HUD, menus, modais, nomes e balões dos NPCs, números de dano, retícula e cenas do pássaro.
- Não usa Canvas 2D para desenhar o jogo em si.

### Estrutura de pastas

| Caminho | Conteúdo | Tamanho |
|---|---|---|
| `public/index.html` | HTML com o markup da HUD/menus (usado pelo build) | 4 KB |
| `public/style.css` | Todo o CSS | 61 KB |
| `public/js/` | Cliente (25 módulos ES) | ~860 KB |
| `shared/` | Modelo do mundo, missões, ilhas, terreno, tileset (cliente **e** servidor) | ~150 KB |
| `config/defaults.json` | Padrões das configurações (vindos do banco do artifact) | 21 KB |
| `config/world.json` | Mundo padrão (save do dono) | 113 KB |
| `server.js` | Servidor LAN (HTTP + WebSocket) | 10 KB |
| `build.js` | Script de build (esbuild) | 5 KB |
| `test/run.js` | Testes do modelo do mundo | 4 KB |
| `tools/tutorial-shots.cjs` | Gera os prints dos tutoriais (Playwright) | 5 KB |
| `dist/`, `docs/` | **Saídas do build versionadas** (3 × 1,35 MB) | ~4 MB |
| `README.md`, `PROMPT_CONTINUAR.md` | Documentação | 29 KB |

Módulos de `public/js/` (linhas):
- `game.js` (2 136), `ui.js` (1 821), `avatar.js` (998), `npc.js` (893), `settings.js` (737)
- `character.js` (491), `renderer.js` (459), `terrain-view.js` (250), `input.js` (240), `items.js` (236)
- `version.js` (230), `wifi.js` (225), `audio.js` (208), `curve.js` (176), `textures.js` (173)
- `ink.js` (133), `cutscene.js` (124), `storage.js` (57), `tutorial.js` (47), `net.js` (42)
- `main.js` (34), `world-sync.js` (33), `defaults-sync.js` (30)
- `tutorial-imgs.js` (2 linhas, mas 111 KB de JPEG em base64)

### Build (esbuild) — `build.js`
- **Entrada:** `public/js/main.js`. Opções: `bundle`, `minify`, `format: 'iife'`, `write: false`, `target: ['es2017','chrome64','safari12']`.
- **Plugin `shared`:** resolve o alias `/shared/...` e `three` → `node_modules/three/build/three.module.js`.
- **Saída:** um único HTML com CSS e JS **embutidos**, mais `window.__GAME_DEFAULTS__` (defaults.json) e `window.__DEFAULT_WORLD__` (world.json):
  - `dist/mundo-cilindrico.html` (fragmento para o artifact);
  - `dist/mundo-cilindrico-celular.html` e `docs/index.html` (documento completo).
- O título vem de `config/defaults.json` e a versão de `public/js/version.js`.
- **Tamanho final: ~1,35 MB** num único arquivo HTML.

### Scripts do `package.json`
| Script | Comando | Observação |
|---|---|---|
| `start` | `node server.js` | Servidor LAN (não usado no APK) |
| `build` | `node build.js` | Gera o HTML único |
| `test` | `node test/run.js` | Testes do modelo |

- **Dependências:** `three@0.180.0`.
- **devDependencies:** `esbuild@^0.24.0`.
- O `name` ainda é `cylinder-world` e a `version` é `1.0.0`; a versão real do jogo está em `version.js`.

---

## 2. Features por sistema

Legenda da classificação: **ESSENCIAL** = precisa existir na alpha.1 · **SECUNDÁRIA** = pode vir depois · **REMOVER** = não levar para a reescrita.

### 2.1 Núcleo / game loop
| Feature | O que faz | Arquivos/funções | Depende de | Status | Classe |
|---|---|---|---|---|---|
| Laço principal | `renderer.setAnimationLoop` chama `frame()`: input → física → IA → câmera → render → HUD | `game.js:98`, `frame()` `game.js:814-947` | todos | funcional (dt variável, máx. 0,05 s) | ESSENCIAL (reescrever com passo fixo) |
| Tela de título animada | Cena 3D atrás do menu com o personagem do save | `attractFrame()` `game.js:139`, `setTitleCharacter()` | renderer, avatar | funcional | SECUNDÁRIA |
| Hit-stop e câmera lenta | Congela inimigos por instantes no golpe e na morte | `game.js:848-849` | combate | funcional | SECUNDÁRIA |
| Corte por distância | Tira da cena (camada 1) o que está além da neblina | `renderer.js` `cullFar`, `game.js:927` | renderer | funcional | ESSENCIAL (conceito) |
| Benchmark e testes de estresse | Mede FPS e cria 50 NPCs ou 300 objetos | `runAction()` `game.js:~1350-1405` | — | funcional | REMOVER (ferramenta de dev) |

### 2.2 Renderização / mundo
| Feature | O que faz | Arquivos/funções | Depende de | Status | Classe |
|---|---|---|---|---|---|
| Mundo cilíndrico | Curva os vértices no shader (eixo X e Z); `bendPoint` na CPU | `curve.js` (`curved()`, `bendPoint`, `unbendPoint`) | Three | funcional | SECUNDÁRIA (é a identidade visual, mas cara; avaliar) |
| Chão por células | Malha de quadrados com atlas de chão | `terrain-view.js` `buildTerrainGroup` | tileset | funcional | ESSENCIAL |
| Estruturas finas | Paredes, rampas e lajes de até 16 níveis como folhas | `shared/terrain.js`, `terrain-view.js` | tileset | funcional | SECUNDÁRIA |
| Janelas com vidro | Malha de vidro com o define `GLASS` | `terrain-view.js`, `curve.js` | estruturas | funcional | REMOVER |
| Transparência ("porta de tela") | Pontilha paredes e objetos na frente do jogador; corta o que está acima da laje | `curve.js` (FADE_*), `updateFade()` `game.js:710` | renderer | funcional | SECUNDÁRIA |
| Interior das casas | Detecta a casa (preenchimento), escurece o resto, zoom | `findInterior()` `game.js:751`, `updateInterior()` `game.js:788` | estruturas | funcional | SECUNDÁRIA |
| Mar animado | Anel de mar em blocos de 32×32 + ondas | `renderer.js` `buildOcean`, `animateWater` | — | funcional | SECUNDÁRIA |
| Objetos billboard | Cada objeto vira um grupo com sprite e sombra | `renderer.js:313` `addObjSync` | tileset | funcional | ESSENCIAL |
| Neblina, céu e ambientes | Ajusta neblina, curvatura e luz por tipo de sala | `applyRoomLook` `game.js:~330` | — | funcional | ESSENCIAL (simplificado) |
| Tinta no chão | Linhas de mira, alcance do golpe e aviso de ataque | `ink.js`, `drawInk()` `game.js:1231` | — | funcional | SECUNDÁRIA |
| Marcas de colisão | Desenha as células bloqueadas (debug) | `drawDebug()` `game.js:1272` | — | funcional (**ligado nos padrões do dono**) | REMOVER |
| Sprites de frente para a câmera | Inclina as folhas junto com a câmera | `avatar.js`, `renderer.js` (`spritesFaceCam`) | — | funcional | REMOVER |

### 2.3 Jogador / personagem
| Feature | O que faz | Arquivos/funções | Depende de | Status | Classe |
|---|---|---|---|---|---|
| Física do jogador | Aceleração, gravidade, degraus, escalada, lajes e voo no god mode | `avatar.js` `PlayerController` (~l. 868) | colisão | funcional | ESSENCIAL (sem escalada e voo) |
| Desenho do personagem | SVG em camadas: pés, pernas, short, tronco em trapézio, cabeça, cabelo e rosto, com medidas configuráveis | `character.js` `lookSvg`, `bodyShape` | settings | funcional | ESSENCIAL (simplificar muito) |
| Texturas do personagem | 5 direções × 3 quadros + 9 rostos + extras por visual, geradas em tempo de execução | `avatar.js:10-45` `avatarTextures` | textures | funcional (pesado) | ESSENCIAL (trocar por spritesheet pré-gerada) |
| 8 direções | 5 desenhos espelhados | `avatar.js` `dir8`, `applyTex` | — | funcional | ESSENCIAL |
| Braços em parábola | Fitas 3D do ombro à mão, com contorno, manga e camada | `avatar.js` `updateArms`/`updateArm` | âncoras | funcional (complexo, muito ajustado) | SECUNDÁRIA (ou desenhar o braço na spritesheet) |
| Mãos, arma, escudo e rastro | Malhas separadas que seguem a arma; puxadas para a câmera; ordem configurável | `avatar.js` ~l. 590-760 | âncoras | funcional | ESSENCIAL (mão + arma), SECUNDÁRIA (rastro) |
| Rosto, piscar, fala e expressões | Rosto como camada separada; 18 expressões geradas sob demanda | `avatar.js` (`setExpression`), `character.js` `EXPRESSIONS` | textures | funcional | SECUNDÁRIA |
| Poses | Sentar, deitar, morrer e mancar | `avatar.js`, `strikePose` `game.js:~1990` | — | funcional | SECUNDÁRIA |
| Destro/canhoto | Lado da mão da arma | `avatar.js` (`hw`) | — | funcional | SECUNDÁRIA |
| Personalização | Lista e grade de 2 colunas; Rosto, cores, posição e tamanho das partes do rosto | `ui.js:880` `openCustomizer` | character | funcional | ESSENCIAL (versão mínima) |
| Roupas como itens | Guarda-roupa `parte|estilo|cor` e loja da costureira | `character.js` (`clothKey`…), `ui.js` `openClothes`, `game.js` `buyCloth` | storage | funcional, mas incoerente: o menu do jogo ignora o guarda-roupa desde a 0.55 | SECUNDÁRIA |

### 2.4 Combate
| Feature | O que faz | Arquivos/funções | Depende de | Status | Classe |
|---|---|---|---|---|---|
| Ataque com arco e alcance | Golpe com avanço, dano com atraso e chance de acerto pela stamina | `attack()` `game.js:~1720`, `pendingHits` | input, npc | funcional | ESSENCIAL |
| Mira travada | Trava, troca de alvo, zoom automático | `setLock`/`updateLock`/`cycleLock` `game.js` | input | funcional | ESSENCIAL |
| Armas | 5 tipos básicos + 10 itens únicos por chefe, números por tipo | `items.js` `WEAPON_TYPES`, `weaponStats` | settings | funcional | ESSENCIAL (2–3 armas) |
| Armaduras por parte | Cabeça, tronco, mãos, pernas e pés, até 90% | `items.js` `armorStats` | — | funcional | SECUNDÁRIA |
| Estados | Veneno, fogo, sono e paralisia; remédios | `statusFrame()` `game.js:1955` | — | funcional | SECUNDÁRIA |
| Áreas no chão e avisos | Poça de veneno, fogo, buraco, sono; sombras de aviso | `hazardFrame()` `game.js:1852` | — | funcional | SECUNDÁRIA |
| Feedback de impacto | Balão de quadrinho, números flutuantes, tremor da tela | `floatText`, `comicHit`, `updateFloaters` `game.js:1300-1345` | DOM | funcional | ESSENCIAL (feito em canvas/WebGL, não no DOM) |
| Objetos destrutíveis | Objetos com vida que voltam a crescer | `regrowObjects()` `game.js:1818` | — | funcional | SECUNDÁRIA |

### 2.5 Inimigos / NPCs / IA
| Feature | O que faz | Arquivos/funções | Depende de | Status | Classe |
|---|---|---|---|---|---|
| IA dos inimigos | Corpo a corpo, à distância, investida; esquiva e cerco | `npc.js:554` `hostileAI` | colisão | funcional | ESSENCIAL |
| IA dos chefes | Autômato de pilha (patrulha → caça → foge → recupera), golpes especiais, ataques escondidos | `npc.js` `bossBrain` (~l. 310), `hiddenAttack` (~l. 405) | findPath | funcional | SECUNDÁRIA (alpha: 1 chefe simples) |
| Busca de caminho | BFS em grade e passos até as arenas | `npc.js:530` `findPath`, `npc.js:513` `stepsFrom` | terreno | funcional (aloca muito) | SECUNDÁRIA |
| Parte do chefe e manqueira | Peça quebra, troféu vai para o inventário | `npc.js` `bossBreak` | items | funcional | SECUNDÁRIA |
| NPCs da vila | Trabalham (martelo, balcão, escrita), expressões, conversa | `npc.js:182+` | — | funcional | SECUNDÁRIA |
| Projéteis e itens no chão | Tiros dos inimigos e coleta | `npc.js:829` `Projectiles`, `npc.js:777` `Pickups` | — | funcional | ESSENCIAL |
| Separação entre inimigos | Empurra inimigos sobrepostos (**O(n²)**) | `npc.js:274-278` | — | funcional | ESSENCIAL (com grade espacial) |

### 2.6 Colisão
| Feature | O que faz | Arquivos/funções | Status | Classe |
|---|---|---|---|---|
| Colisão por célula | Água, objetos sólidos (mapa `occ`), paredes finas com caixas | `renderer.js:397` `isBlocked`, `blockBoxes`; `terrain-view.js` `thinMask`/`thinBoxes`/`terrainBlock` | funcional (grade: **não** é O(n²)) | ESSENCIAL |
| Altura e superfície | Chão, rampas e lajes | `terrain-view.js` `surfaceAt`/`platHeightAt` | funcional | SECUNDÁRIA (alpha sem níveis) |

### 2.7 Input
| Feature | O que faz | Arquivos | Status | Classe |
|---|---|---|---|---|
| Joystick virtual e gestos | Arrastar anda; toque, deslizes, segurar e dois dedos mapeáveis | `input.js` (Pointer Events) | funcional (touch OK) | ESSENCIAL |
| Teclado | WASD/setas, F/J/espaço (ataque), Q/Tab, E, Z/C/U/X, B, G | `input.js:19`, `combatFrame` `game.js:2088` | funcional | ESSENCIAL |
| Pinça e roda do mouse para zoom | Zoom da câmera | `game.js:588`, `input.js` | funcional | SECUNDÁRIA |
| Botão voltar do Android | — | ? (não existe) | ausente | ESSENCIAL (novo) |

### 2.8 UI / menus
| Feature | Arquivos/funções | Status | Classe |
|---|---|---|---|
| HUD (vida, stamina, moedas, inventário em lista, FPS, dica de gesto, barra de abas) | `ui.js` `renderBars`/`setBar` (850-875), `renderInv`, `applyHud` | funcional | ESSENCIAL (enxuta) |
| Editor de layout da HUD (arrastar) | `ui.js:1661` `hudEdit` | funcional | REMOVER |
| Tela de título com saves (carrossel) | `ui.js:165` `showStart`, `titleOptions` | funcional | ESSENCIAL |
| Menu principal (grade de atalhos) | `ui.js:1763` `openMenu` | funcional | ESSENCIAL |
| Configurações (**1 047 chaves**, 240 de chefes e 320 de ilhas) | `settings.js` `SETTINGS_DEF`, `ui.js:1708` | funcional | REMOVER quase tudo (deixar ~10 de usuário) |
| Mapa | `ui.js:1538` `openMap` | funcional | SECUNDÁRIA |
| Diálogo com NPCs (máquina de escrever) | `startTalk`, `ui.js:~370` | funcional | ESSENCIAL |
| Painel de trabalho dos NPCs (loja, ferreiro, missões, costureira, rede) | `ui.js:1392` `openWork`, `openShop`, `openSmith`, `openMissions`, `openClothes`, `openNet` | funcional | ESSENCIAL (loja + missões) |
| Arsenal | `ui.js:1285` | funcional | SECUNDÁRIA |
| Expressões | `ui.js:1255` | funcional | SECUNDÁRIA |
| Tutoriais com prints | `tutorial.js`, `tutorial-imgs.js` (111 KB) | funcional | SECUNDÁRIA |
| História | `ui.js:1274` | funcional | SECUNDÁRIA |
| Tela de morte | `ui.js:828` | funcional | ESSENCIAL |
| Cena do pássaro (ida e volta das missões) | `cutscene.js`, `goMission`/`flyHome` | funcional | SECUNDÁRIA |
| Placas (ler e escrever) | `ui.js:128` `readSign` | funcional | SECUNDÁRIA |
| Chat (teclado) | `ui.js:~297` | funcional | REMOVER (só servia ao multijogador) |

### 2.9 Conteúdo e progressão
| Feature | Arquivos | Status | Classe |
|---|---|---|---|
| 30 missões em 5 pastas (chefe, coleta, caça), desbloqueio por pasta | `shared/missions.js`, `startMission`/`completeMission` `game.js:~1510-1600` | funcional | ESSENCIAL (2–3 missões) |
| Gerador de ilhas (16 arenas, bifurcações, montanhas, biomas) | `shared/islands.js` `arenaMap`, `buildMissionRoom` | funcional | ESSENCIAL (gerador menor) |
| Vila (5 casas, NPCs, treino) | `islands.js` `buildVillage`, `addTraining`; `world.js` `addTailor` | funcional | ESSENCIAL (vila menor, fixa) |
| Visitar e configurar ilhas | `game.js` `visitIsland`; aba Ilhas em `settings.js` | funcional | REMOVER (dev) |
| Sala de testes | `islands.js` `buildTestRoom`, `game.js` `testSpawn`/`testClear` | funcional | REMOVER (dev) |
| Ferreiro, receitas e partes | `items.js` `RECIPES`, `ui.js` `openSmith` | funcional | SECUNDÁRIA |
| Loja (poções, remédios) | `ui.js:1128` | funcional | ESSENCIAL |
| Costureira (roupas) | `world.js` `addTailor`, `ui.js` `openClothes` | funcional | SECUNDÁRIA |
| Itens de teste, dinheiro infinito, destravar tudo, god mode | settings (**ligados nos padrões do dono**) | funcional | REMOVER do build de produção |

### 2.10 Editores (criação de conteúdo dentro do jogo)
| Feature | Arquivos | Status | Classe |
|---|---|---|---|
| Modo construção (chão, objetos, paredes, rampas, lajes, pincel) | `game.js` (`build`), `ui.js:400-480` | funcional | REMOVER (ferramenta de autor) |
| Cômodos e portais | `ui.js:482-567`, `portalDialog` | funcional | REMOVER |
| Editor de tileset (SVG e spritesheet) | `ui.js:568-735` | funcional | REMOVER |
| Editor de NPCs e cores | `ui.js:981-1108` | funcional | REMOVER |
| "Usar este mundo como padrão" e "Enviar configurações como padrão" | `world-sync.js`, `defaults-sync.js` (`window.claude` db) | funcional só no artifact | REMOVER |

### 2.11 Save / dados
| Feature | Arquivos | Status | Classe |
|---|---|---|---|
| Saves por slot no localStorage (mundo inteiro + jogador) | `storage.js`, `game.js:450` `snapshot`/`save` | funcional | ESSENCIAL (salvar só o progresso, não o mundo) |
| Salvamento automático a cada N s, ao fechar e ao ocultar | `game.js:944`, `main.js:31-32` | funcional | ESSENCIAL |
| Exportar e importar save (.json) | `storage.js`, `ui.js:256` | funcional | SECUNDÁRIA |
| Migrações do mundo (v1 → v14) | `shared/world.js` `normalizeWorld` | funcional | REMOVER (começar do zero) |

### 2.12 Áudio
| Feature | Arquivos | Status | Classe |
|---|---|---|---|
| Efeitos e música **sintetizados** (Web Audio, sem arquivos) por clima e em combate; vozes "faladas" | `audio.js` | funcional | ESSENCIAL (SFX); SECUNDÁRIA (música) |

### 2.13 Rede / multijogador
| Feature | Arquivos | Status | Classe |
|---|---|---|---|
| LAN com servidor Node (WebSocket) | `server.js`, `net.js`, `ui.js` `openLan`/`connect` | ? (não testado nesta sessão; desligado no build standalone) | REMOVER |
| "Wi‑Fi" por WebRTC sinalizado pelo `room` do artifact | `wifi.js`, `ui.js:1434` `openNet` | funciona só dentro do claude.ai | REMOVER |
| Jogadores remotos, festa de missão, pássaro do amigo | `game.js` `addRemote`, `sendState`, `party` | ? | REMOVER |

---

## 3. Causas prováveis dos travamentos

### 3.1 Game loop
- **Há um só laço de render:** `renderer.setAnimationLoop(() => this.frame())` em `game.js:98`.
- **O delta time é variável:** `dt = Math.min(0.05, clock.getDelta())` em `game.js:815`. Não há passo fixo: a física e a IA rodam com dt irregular, e um quadro lento vira um "pulo" de até 50 ms.
- **Timers em paralelo:**
  - `audio.js:51`: `setInterval(schedule, 90)` roda sempre, inclusive na tela de título, e agenda notas de música.
  - `ui.js:376`: `setInterval` de 22 ms para o efeito de máquina de escrever.
  - `ui.js:870`: `setTimeout` criado a cada atualização da barra de stamina que diminui (ver 3.3).
  - Vários `setTimeout` em balões e toasts (`avatar.js:250`, `avatar.js:374`, `ui.js:110`, `ui.js:395`).
- **Salvamento síncrono dentro do quadro:** `game.js:944` chama `save()`, que faz `JSON.stringify` do mundo inteiro (~130 KB, incluindo o mapa da vila) e `localStorage.setItem` (`storage.js:10-16`) a cada 60 s (`autosave`). Isso causa um engasgo periódico.

### 3.2 Alocações a cada quadro (pressão no GC)
| Onde | O quê |
|---|---|
| `avatar.js:326` (`updateArm`) | **3 × `new THREE.Color`** por braço por quadro (2 braços × cada pessoa na tela) |
| `avatar.js:798` (`updateLabel`) | `new THREE.Vector3` por avatar por quadro, mais 1–3 template strings para `style.transform` |
| `game.js:1015` (`screenOf`) | `new THREE.Vector3` e um objeto de retorno a cada chamada: números flutuantes, retícula, zoom da mira, `pickTarget` |
| `game.js:810` (`updateInterior`) | `new THREE.Color(0,0,0)` todo quadro |
| `game.js:751` (`findInterior`, chamado todo quadro por `updateFade` → `updateInterior`) | Preenchimento com `Set`, arrays de pares `[x,z]`, `map/filter/sort`, até 400 células por quadro quando o jogador está sob uma laje |
| `game.js:1029` (`interactables`, chamado todo quadro por `updateFocus` `game.js:1061`) | Percorre `Object.values(room.objects)` (centenas de objetos), cria um objeto e uma closure (`act`) por candidato e recria o mapa `ROLE` dentro do laço de NPCs |
| `game.js:851` | `[...this.pendingHits]` todo quadro com golpes pendentes |
| `game.js:1231` (`drawInk`) e `ink.js:43` (`line`) | `{...T, ...}` por linha; `pts.map` e arrays de pares; reescreve todo o buffer do ink a cada quadro |
| `renderer.js:397` (`isBlocked`) e `blockBoxes` | Chaves `x + ',' + z` (string nova) a cada consulta de colisão, várias por quadro, por personagem |
| `npc.js:530` (`findPath`) | `new Int32Array(W*H)` (100×100 = 40 KB) a cada busca, mais a fila e os pares de saída; chamado ao travar (a cada 1,5 s) e em cada decisão do chefe |
| `npc.js:513` (`stepsFrom`) | Outro `Int32Array(W*H)` em cada decisão de patrulha e fuga do chefe |
| `game.js:930` | `[...].map()` dos NPCs a cada 0,2 s (pequeno) |

### 3.3 DOM e layout dentro do laço
- **Rótulos dos NPCs:** `npcs.updateLabels` (`npc.js:763`) → `avatar.updateLabel` (`avatar.js:796-812`). Escreve `style.transform` e `style.display` de cada NPC vivo todo quadro, inclusive fora da tela.
- **Números flutuantes e balões:** `updateFloaters` (`game.js:1330`) cria e remove elementos do DOM (`floatText` `game.js:1300`, `comicHit` com `innerHTML` de SVG) e escreve `transform`/`opacity` de cada um todo quadro. São até 40 elementos.
- **Retícula:** `updateReticle` (`game.js:1185`) escreve `style.transform` todo quadro.
- **Barra de stamina:**
  - `combatFrame` emite `'stamina'` **todo quadro** enquanto ela recupera (`game.js:2093`).
  - Cada evento dispara `setBar` (`ui.js:353-358` → `ui.js:855-875`): 3 `querySelector`, várias escritas de estilo, `textContent`, `title` e, quando a barra cai, um `setTimeout` novo.
  - Há um `requestAnimationFrame` limitando, mas na prática roda todo quadro.
- **HUD em DOM sobre o canvas WebGL:** em WebView Android, cada transform muda a composição de camadas. Somado aos elementos acima, isso custa caro.

### 3.4 GPU / renderização
- **Resolução alta:** os padrões do dono têm `renderScale: 2` e `maxPixelRatio: 2`. O cálculo em `game.js:381` (`min(maxPixelRatio, min(2, devicePixelRatio) * renderScale)`) dá **DPR 2 em qualquer celular**, ou seja, renderiza 4× os pixels de DPR 1. Num Android médio, só isso derruba o FPS.
- **`antialias: true`** (`game.js:45`): MSAA no framebuffer padrão é caro em GPUs móveis de entrada.
- **Shaders gordos:** todos os materiais passam por `curved()` (`curve.js:111`).
  - Vértice: curvatura com `sin`/`cos`.
  - Fragmento: pontilhado de transparência (`FADE_FRONT`, `FADE_CUT`), escurecimento fora da casa (`DARK_F`) e neblina.
  - Tudo isso roda em todo pixel de todo material, inclusive o chão.
- **Draw calls:**
  - Cada objeto = 2 malhas (sprite + sombra; `renderer.js:313-330`).
  - Cada pessoa = ~13 malhas: corpo, sombra, rosto, 2 mãos, 2 × (contorno + braço + barra da manga), arma, escudo, golpe, rastro. Contorno do braço é transparente com `polygonOffset`.
  - Medido na 0.47: 130–170 draw calls nas ilhas, já com o corte por distância.
- **Transparências:** vidro, ondas, ink e contorno do braço geram ordenação e overdraw.
- **Texturas grandes e muitas:**
  - `charRes: 2` → cada visual de personagem gera ~30 canvases de **256×384** (`avatar.js:11-45`): 15 do corpo, 9 do rosto, dor, morto, mão e 3 pontinhos do braço.
  - Isso dá ~390 KB por textura e **~12 MB por visual**. A vila tem ~8 visuais diferentes → **~90 MB** de texturas.
  - São não-potência-de-2 (sem mipmap eficiente) e usam `anisotropy = 4` (`textures.js:96`).
  - Expressões geram mais texturas sob demanda (`avatar.js:34`).
- **Rasterização de SVG em tempo de jogo:** `drawEntry`/`svgCanvas` (`textures.js:68-90`) carregam `Image` de data URL de SVG.
  - Isso acontece ao entrar numa sala nova, ao criar NPCs, ao trocar de visual e ao mostrar uma expressão nova.
  - Em WebView Android, decodificar SVG é lento e trava o quadro em que a textura chega.
- **`getImageData`:** `hueCanvas` (`textures.js:54`) percorre os pixels de cada textura de NPC com matiz.
- **Atlas das estruturas e do chão:** `buildStructAtlas` (`terrain-view.js:~118`) rasteriza todos os SVGs de estrutura em células de até 256 px a cada troca de tileset ou configuração.
- **Mapas de missão 100×100:** malha de chão de 20 mil triângulos, mais paredes de até 16 níveis.

### 3.5 Colisão / IA
- **Colisão com o cenário:** feita por grade de células, sem problema O(n²).
- **Separação entre inimigos:** **O(n²)** em `npc.js:274-278`, com laço aninhado em `this.list` para cada inimigo hostil. Com 20–30 bichos são 400–900 pares por quadro.
- **Outros laços completos em `npcs.list` por NPC:**
  - `npc.js:574`: alerta de grupo.
  - `npc.js:614`: limite de atacantes, com `['windup','attack','charge'].includes` dentro.
  - `game.js:1906` (`updateSound`, a cada 0,5 s).
  - `updateBossBar` `game.js:1684` (todo quadro).
- **BFS em 10 000 células:** `findPath`/`stepsFrom` (ver 3.2).

### 3.6 Vazamentos (listeners, timers, memória)
- **`Avatar.dispose()`** (`avatar.js:861-865`) só tira o grupo da cena. **Não libera** geometrias (fitas dos braços, rastro, `PlaneGeometry` próprios), materiais (5–7 por avatar) nem texturas. Cada troca de sala recria todos os NPCs e vaza memória de GPU.
- **`texCache`** (`avatar.js:10`) nunca é esvaziado. Cada visual, matiz, mudança de medida do corpo ou resolução gera um conjunto novo (~12 MB), que fica para sempre.
- **`openCustomizer`** registra um `onSettings` novo **a cada abertura** (`ui.js:898`) e nunca remove. Os listeners se acumulam e cada mudança de configuração redesenha todos os painéis antigos (a função checa `panel.isConnected`, mas o listener fica na lista).
- **Malhas de debug:** `anchorDots` são criadas uma vez por avatar e nunca descartadas.

### 3.7 Carregamento
- Não há imagens ou sons em arquivo: tudo é SVG em string ou som sintetizado. Não há download durante o jogo, mas **toda a rasterização acontece durante o jogo** (3.4).
- O HTML único tem 1,35 MB e é interpretado de uma vez:
  - Three.js inteiro (~600 KB antes de minificar);
  - 111 KB de JPEG em base64 dos tutoriais;
  - 113 KB do mundo padrão;
  - 21 KB de padrões.

### 3.8 `console.log`
- **Nenhum** no laço. Só `console.error` em `ui.js:244` (erro ao carregar).

---

## 4. Problemas para mobile / APK (Capacitor, WebView Android)

| Tema | Situação | Risco |
|---|---|---|
| Touch | **Já existe:** Pointer Events, joystick virtual, gestos e pinça (`input.js`) | baixo |
| Botão voltar do Android | Não tratado | **alto**: o Capacitor fecha o app; precisa de `App.addListener('backButton')` |
| Orientação | Feito para retrato; sem trava de orientação; HUD por `vw`/`vh` e `safe-area` | médio: travar retrato no `AndroidManifest` |
| Tamanhos de tela | HUD com posições salvas em fração da tela (`hudLayout`); menus com `min()`/`vw` | médio: telas pequenas (≤ 360 px) não foram testadas |
| Teclado virtual | `prompt` próprio para nome, placas e editores | baixo |
| localStorage | Saves de ~130 KB por slot, mais configurações (~30 KB), mais índice | **médio/alto**: o Android pode limpar o armazenamento da WebView; limite de ~5 MB por origem. Para o APK, usar `@capacitor/preferences` ou `@capacitor/filesystem` e salvar só o progresso (poucos KB) |
| Áudio | `AudioContext` destravado no primeiro `pointerdown`/`keydown` (`audio.js:21-22`); suspende ao ocultar a aba | baixo; em WebView funciona igual |
| Ciclo de vida | `visibilitychange`/`beforeunload` salvam (`main.js:31-32`) | médio: no Android o app pode ser morto sem `beforeunload`; ligar ao `App.addListener('pause')` |
| Rede | Partes que dependem de rede ou do claude.ai: `wifi.js` e `world-sync.js`/`defaults-sync.js` (`window.claude`), `net.js` (WebSocket LAN), STUN do WebRTC | **alto** se mantidas: devem sair do APK |
| Google Fonts | `style.css:1` faz `@import` de **fonts.googleapis.com** (Space Grotesk e Rubik): precisa de rede; offline cai na fonte do sistema | médio: embutir as fontes (woff2) no APK |
| Desempenho de GPU | DPR 2 + MSAA + shaders com curvatura e pontilhado + ~90 MB de texturas | **alto** em Android médio/fraco |
| Seleção de texto e zoom | `user-scalable=no` no viewport | ok |
| WebGL indisponível | Tenta de novo sem antialias; senão mostra erro (`main.js:21`) | baixo |

---

## 5. Código duplicado, morto ou não usado

### Morto ou quase morto
- `renderer.js` `followOcean()`: função vazia ("o mar agora é um anel fixo"), chamada todo quadro (`game.js:926`).
- **Desenho de chapéus, óculos, acessórios e tatuagens** em `character.js` (`HAT`, `glasses`, `acc`, `tattoo`). As opções saíram na 0.56; o código ficou e nunca é usado.
- Itens e partes de mobs antigos: `items.js` `PART_BY_SPRITE`/`BOSS_PART` referenciam `slime`, `bat`, `octopus`, `kraken`, `urchin`, e os troféus `crown`, `ink`, `eye` das ilhas antigas. ? Parte ainda é usada pelas receitas básicas do ferreiro.
- Inventário `inv.hat` e itens `kind: 'hat'`: o código existe (`game.js:27`, `game.js:2067-2082`, `ui.js:806-817`), mas **nenhum item de `items.js` tem `kind: 'hat'`** hoje → código morto.
- Migrações antigas em `shared/world.js`: `ensureHub`, `compactHub`, `hubHouse`, `addVerticality`, `bigIslands`, `makeIsland` (cria `isl_crabs`) e o tratamento de `cave`/`indoor`. Só servem para saves de versões antigas.
- Configurações de caverna e interior (`camCaveDistance`, `caveLight`, `caveFog`, `curveCave`, `indoorBg`…): não há mais salas de caverna ou interior no mundo atual (a vila apaga as salas extras). ?
- `buildWallsTex` (paredes das salas internas): ? provavelmente sem uso no mundo atual.
- `server.js` + `net.js` + partes de `ui.js` (LAN): desligados no build standalone (`STANDALONE`).
- `wifi.js`, `world-sync.js`, `defaults-sync.js`: dependem de `window.claude` (só funcionam no artifact).
- Configurações de opções removidas que ainda podem estar nos saves e padrões: `guard*`, `w_gloves_*`, `menuCam*`, `earMask` (o sync já filtra, mas fica lixo no localStorage do usuário).

### Duplicações
- **Três cópias da mesma saída de build** versionadas (`dist/mundo-cilindrico.html`, `dist/mundo-cilindrico-celular.html`, `docs/index.html`): 4 MB de repositório.
- Cálculo de profundidade e projeção repetido em `screenOf`, `updateLabel`, `computeAnchors`/`unpull` e `pickTarget`.
- Duas listas de opções de gestos em `settings.js:406-413` (o mesmo array literal repetido 7 vezes).
- `version.js`: changelog com 230 linhas embutido no bundle.
- `tools/tutorial-shots.cjs` usa uma API antiga (`startMission('crabs')`, que não existe mais).

### Dependências npm
- `three@0.180.0`: necessária hoje, mas o bundle inclui a biblioteca **inteira** (só se usa um subconjunto: `WebGLRenderer`, `Mesh`, `BufferGeometry`, `MeshBasic`/`Lambert`, `CanvasTexture`, `Raycaster`…). Para a reescrita, avaliar Canvas 2D puro ou um renderer WebGL mínimo próprio.
- `esbuild`: necessária.
- **Nenhuma** dependência desnecessária no `package.json`. O `package-lock.json` tem 473 linhas porque inclui os binários de plataforma do esbuild.

---

## 6. Proposta de escopo — Quimera 1.0.0-alpha.1

### 6.1 Mínimo jogável, na ordem de reconstrução
1. **Esqueleto:** `index.html` + `main.js`, canvas único, loop com passo fixo e redimensionamento com DPR limitado a 1–1,5.
2. **Input unificado:** joystick virtual + toque para atacar + teclado (WASD, espaço, E) + botão voltar.
3. **Mapa por células** (vila pequena fixa, ~32×32) com colisão por grade e câmera que segue o jogador.
4. **Jogador:** andar em 8 direções com spritesheet pré-gerada (4–5 direções espelhadas, 3 quadros), uma arma e um ataque com arco e alcance.
5. **Inimigos:** 2–3 tipos (corpo a corpo, investida, à distância) com a IA atual simplificada, separação por grade espacial e projéteis com pool.
6. **Vida, stamina e morte:** HUD mínima (duas barras + moedas) desenhada no canvas.
7. **Itens:** moedas e poção (pickups com pool) e inventário de 4–6 espaços.
8. **Uma missão:** ilha gerada pequena (4 arenas) + 1 chefe com padrão simples; recompensa e volta à vila.
9. **NPCs da vila:** loja (poção) e quadro de missões, com diálogo curto.
10. **Save:** progresso (moedas, itens, missões concluídas, visual do personagem) em poucos KB, com `@capacitor/preferences` (fallback para localStorage no navegador).
11. **Áudio:** SFX sintetizados (reaproveitar `audio.js` sem o `setInterval` da música) e música opcional.
12. **Título e opções:** novo jogo, continuar, volume, qualidade gráfica (baixa/média) e vibração.

**Fica para depois:** escalada, lajes e níveis; casas com interior; roupas, costureira e expressões; braços articulados; editores; multijogador; 30 missões; estados; ferreiro e armaduras.

### 6.2 Arquitetura sugerida
- **Um só loop** com `requestAnimationFrame` e **passo fixo** (ex.: 30 ou 60 Hz em acumulador, com limite de passos por quadro). `update(dt fixo)` fica separado de `render(alpha)`.
- **Renderização:** recomendação para Android médio/fraco é **Canvas 2D com sprites pré-renderizados** (ou WebGL mínimo com um único atlas e batching):
  - sem curvatura por vértice (se o "mundo que curva" for essencial, imitar com escala/offset por linha ou uma faixa de horizonte);
  - cenário estático pré-desenhado em canvas offscreen por blocos (chunks), redesenhado só quando muda.
- **Assets pré-carregados:** os SVGs viram PNG/atlas **no build** (script Node com resvg/Playwright), e não em tempo de jogo. Personagem com paleta limitada ou recoloração no build.
- **Object pooling:** projéteis, números de dano, partículas e pickups. Vetores temporários reaproveitados (sem `new` no update).
- **Grade espacial (hash de células)** para colisão e separação entre inimigos, e para os NPCs perto do jogador.
- **HUD e números de dano no canvas**; DOM só para menus pausados (abrir menu pausa o jogo).
- **Módulos ES pequenos:** `core/` (loop, tempo, eventos), `input/`, `render/`, `world/`, `entities/`, `systems/` (combate, IA, colisão), `ui/`, `data/`, `save/`, `audio/`.
- **Configurações:** um `config.js` de constantes de design + ~10 opções de usuário (não 1 047).
- **Dados de conteúdo em JSON/JS** (missões, inimigos, itens), validados no build.

### 6.3 Estrutura de pastas sugerida (pronta para Capacitor)
```
quimera/
  package.json            # name: quimera, version: 1.0.0-alpha.1, scripts: dev, build, assets, test
  build/
    build.mjs             # esbuild → www/ (index.html, app.js, assets/)
    assets.mjs            # SVG → PNG/atlas, otimização
  src/
    main.js
    core/      loop.js, time.js, events.js, pool.js, rng.js
    input/     input.js (touch + teclado + gamepad?), joystick.js
    render/    renderer.js, camera.js, atlas.js, chunks.js, hud.js
    world/     map.js, collision.js, spatial-hash.js, generator.js
    entities/  player.js, enemy.js, npc.js, projectile.js, pickup.js
    systems/   combat.js, ai.js, missions.js, inventory.js
    ui/        title.js, menu.js, dialog.js, shop.js (DOM, só com o jogo pausado)
    save/      save.js (Preferences/localStorage)
    audio/     sfx.js, music.js
    data/      enemies.js, items.js, missions.js, village.json
  assets-src/ svg/ (personagens, tiles, objetos)
  www/        # SAÍDA do build (webDir do Capacitor) — não versionar
  android/    # criado depois por `npx cap add android`
  capacitor.config.json  # { appId, appName: "Quimera", webDir: "www" }
```

---

## 7. Assets reaproveitáveis

Não há arquivos de imagem ou som: tudo é **SVG em string dentro do JS** ou **som sintetizado**.

| Asset | Onde | Tamanho | Reaproveitar? | Otimização |
|---|---|---|---|---|
| Tileset (107 entradas: 14 chãos, 42 objetos, 22 criaturas, 19 estruturas, 8 portais, 3 paredes) | `shared/tileset.js` | 48 KB | **Sim**: chãos, objetos (árvores, pedras, móveis) e criaturas | Converter para PNG/atlas no build (64–128 px); unificar traço e paleta |
| Personagem paramétrico (cabeças, cabelos, olhos, bocas, roupas, calças, nariz, orelhas, sobrancelhas, barba) | `public/js/character.js` `lookSvg` | 50 KB | **Sim** como fonte para gerar a spritesheet do jogador e dos NPCs | Gerar no build um conjunto fixo de visuais (8 dir × 3 quadros) |
| Expressões faciais (18) | `character.js` `EXPRESSIONS` | (incluso acima) | Secundário | Pré-renderizar 4–6 |
| Armas e escudo (5 formas + ícones) e ícones de itens, armaduras, partes e remédios | `public/js/items.js` | 24 KB | **Sim** (2–3 armas + poção + moeda) | PNG no atlas |
| Paredes, janelas e lajes | `shared/tileset.js` (struct) | (incluso) | Depois (sem níveis na alpha) | — |
| Prints dos tutoriais (JPEG base64) | `public/js/tutorial-imgs.js` | 111 KB | **Não** (mostram a versão atual) | Refazer depois |
| Mundo padrão (vila do dono) | `config/world.json` | 113 KB | **Como referência** de layout da vila | Converter para um `village.json` enxuto (só o necessário) |
| Missões, chefes e história | `shared/missions.js` | 20 KB | **Sim** (textos, nomes, chefes do folclore) | Separar em JSON |
| Gerador de ilhas e biomas | `shared/islands.js` | 32 KB | **Sim** (lógica de arenas e caminhos), em escala menor | Reescrever enxuto |
| Sons e músicas sintetizados | `public/js/audio.js` | 14 KB | **Sim** (SFX: golpe, dano, moeda, passos, vozes) | Tirar o `setInterval` da música do laço; ou gravar em OGG pequenos (≤ 20 KB cada) |
| Padrões de jogo do dono | `config/defaults.json` | 21 KB | **Referência** dos números ajustados (velocidade, dano, stamina, IA) | Destilar ~30 constantes de design |
| CSS (estilo dos painéis, cores) | `public/style.css` | 61 KB | Parcial (paleta, botões) | Cortar para o que os menus novos usam |

**Paleta de referência:** traço `#24323a`; acento `#3f8fa0` / `#2f8a96`; papel `#faf7f0`; céu `#a9d8e6`.

---

### Notas finais
- Os valores ligados nos **padrões do dono** (`config/defaults.json`) e próprios de testes **não** devem ir para produção: `godMode`, `testAllItems`, `infiniteMoney`, `unlockAllMissions`, `debugCollision`, `showFps`, `renderScale: 2`, `charRes: 2`.
- Medições anteriores (build 0.47, Playwright headless com swiftshader): 130–170 draw calls nas ilhas 100×100 e ~115 mil triângulos. **Não houve medição em aparelho Android real.**
