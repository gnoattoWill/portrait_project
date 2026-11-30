# Prompt para continuar o projeto em um novo chat

Você vai continuar o desenvolvimento de um jogo que eu (o dono) venho fazendo com você. Responda sempre em **português**. Abaixo está tudo o que já foi feito, as regras de trabalho e onde paramos.

## 1. O que é o projeto
- **ARPG em modo retrato para celular** (título no jogo: "ARPG Portrait"), em 3D com **mundo cilíndrico** (o mundo é plano na lógica e é curvado no vertex shader).
- Visual de **sprites 2D em SVG** (billboards e folhas "de papel") num mundo 3D, estilo plano/fofo, traço `#24323a`.
- Repositório GitHub: `gnoattowill/portrait_project`. **Branch de trabalho: `claude/3d-engine-cylindrical-world-5fcp20`** (commitar e dar push só nela; **não abrir PR** sem eu pedir).
- **Artifact publicado (privado):** https://claude.ai/artifact/Tawp3E1RYaWoT4oeNumjm7 — última build **0.46**.
- **GitHub Pages** (para abrir no Safari/iPhone): https://gnoattowill.github.io/portrait_project/ (branch acima, pasta `/docs`).

## 2. Stack e build
- **Three.js 0.180**, JavaScript puro (ES modules), empacotado com **esbuild** num único HTML: `node build.js`.
  - Alvo `['es2017','chrome64','safari12']`.
  - Saídas:
    - `dist/mundo-cilindrico.html` (fragmento publicado no artifact);
    - `dist/mundo-cilindrico-celular.html` (documento completo para mandar a celulares);
    - `docs/index.html` + `docs/.nojekyll` (GitHub Pages).
  - O build embute `config/defaults.json` (padrões das configurações) e `config/world.json` (mundo padrão).
- Imports usam o alias `/shared/...` no cliente.
- **Testes do modelo:** `node test/run.js` (precisa imprimir `ok: todos os testes passaram`).
- **Testes visuais:** Playwright com Pixel 7 + swiftshader (`chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] })`), abrindo `file:///.../docs/index.html`.
  - Na página o objeto `cw` expõe `cw.game` e `cw.ui`.
  - Em testes, iniciar com `cw.ui.play('sX', null, true)` (pula a criação de personagem).
  - O jogo roda a ~7–20 fps no headless; para testar IA, chamar `cw.game.npcs.update(0.05)` em laço.
- Servidor LAN opcional: `server.js` (WebSocket, retransmite ops; aplica `applyOp` do `shared/world.js`).

## 3. Regras de trabalho (obrigatórias a cada build)
1. **Sincronizar padrões do dono antes de cada build:**
   - Ler o banco do artifact com ArtifactData `list`, coleção `config`, `out_dir` no scratchpad.
   - `config/defaults` → escrever `config/defaults.json` no formato `{"settings":{...},"source":"banco do artifact (config/defaults)"}`. Filtrar só chaves existentes em `SETTINGS_DEF`, tirar `playerName` e `camZoom`, e remover `hud-right` de `hudLayout`. Há um script `sync.mjs` no scratchpad que fazia isso.
   - `config/world` → o campo `json` vira `config/world.json`. Se só mudou a quebra de linha, desfazer com `git checkout config/world.json`.
   - Os valores do banco valem como padrão. Exceção: quando eu peço explicitamente para mudar um padrão, sobrescrever e avisar.
2. **Toda build aumenta a versão** em `public/js/version.js` (`VERSION` 0.46 → 0.47…) e ganha uma entrada curta no topo de `CHANGELOG`, em português. A versão aparece em Configurações → Versão, na tela inicial e no título da página.
3. **Publicar** com Artifact `publish`, `file_path` = `dist/mundo-cilindrico.html`, `label: "Build X.YY"`, **sem** passar `capabilities`, para manter as já declaradas:
   ```
   {"db":{"rules":[{"path":"config","read":"view","write":"owner"}]},"room":{"topics":{"sig":"interact"}}}
   ```
4. **Commit** ao fim de cada build, terminando a mensagem com:
   ```
   Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
   Claude-Session: https://claude.ai/code/session_01NWEvF95fvq7oFCB2xuniXw
   ```
   Depois, `git push -u origin claude/3d-engine-cylindrical-world-5fcp20`. Não colocar nome de modelo no código nem em commits.
5. Atualizar o `README.md` quando mudar a arquitetura.
6. Manter o e-mail do usuário privado.
7. Testar no Playwright e olhar screenshots antes de publicar. No relatório final, dizer o que foi e o que não foi testado.
8. **Migrações de mundo:** ao mudar a estrutura, subir `WORLD_VERSION` em `shared/world.js` e migrar em `normalizeWorld`.
   - Cuidado: saves guardam só camadas de terreno **não vazias** (`lv`, `ramp`, `plat`, `wm`, `pm` podem faltar). Chamar `ensureTerrain(r)` antes de escrever nelas. Já houve um bug assim na 0.43.

## 4. Arquivos principais
- `shared/world.js` — modelo do mundo:
  - `applyOp` (operações), `normalizeWorld` (migrações), `createDefaultWorld`, `sanitizeNpc`, `sanitizeObj` (`o.up` = objeto em cima de laje);
  - `missionStart(world, m, opt)` gera a ilha da missão na hora;
  - `saveableWorld` (salas temporárias não vão para o save), `testRoom`;
  - exporta `MISSIONS`, `MISSION_FOLDERS`, `STORY`, `folderUnlocked`, `MOB_TYPES`, `BOSS_BASE`;
  - `WORLD_VERSION = 12`.
- `shared/missions.js` — 5 pastas (I–V) com 6 missões cada (30 no total):
  - Por pasta: 4 de chefe, 1 de coleta (`type:'gather'`, `obj`, `item`, `count`) e 1 de caça (`type:'hunt'`, `target`, `count`).
  - Cada chefe tem `special`, `hazard`, `status`, `shell`, `part` e `gear`.
  - `STORY` traz o capítulo de cada pasta; `folderUnlocked(id, done, need)` abre uma pasta com 4 missões da anterior.
  - Chefes:
    - I: Escorpião-rei, Onça-pintada, Tamanduá-bandeira, Jacaré-açu;
    - II: Sapo-cururu, Tatu-canastra, Macaco-prego, Cágado;
    - III: Poraquê, Saci, Curupira, Boto;
    - IV: Boitatá, Iara, Cuca, Lobisomem;
    - V: Mula-sem-cabeça, Mapinguari, Caipora, Boiuna.
- `shared/islands.js`:
  - `arenaMap`: mapa 100×100 com 16 quadrantes (4×4). Cada quadrante tem uma arena; arenas se ligam por caminhos (árvore aleatória + ligações extras + **bifurcações**), e algumas arenas juntam 2 quadrantes. Montanhas começam com 6 de altura e sobem +1 por célula até 12, então são escaláveis. O covil do chefe é a arena mais longe da chegada; `r.quads` são os centros das arenas.
  - `buildMissionRoom`: monta a missão, com inimigos escalados por pasta (`tierHp`, `tierDmg`) e `opt.bossOverride` vindo da aba Chefes.
  - `buildVillage`: vila pequena (38×34) com 5 casas feitas de paredes e laje, caminhos curvos e NPCs trabalhando na frente das casas. Marta fica atrás do balcão (`work:'counter'`), Bruno no martelo e bigorna (`'hammer'`), Capitã Iara sentada escrevendo na mesa (`'write'`) e Lia na rede.
  - `addTraining`: quadrado de treino no meio da vila (`r.training`).
  - `buildTestRoom`: sala de testes 64×64 no molde das arenas, com bioma `teste` (piso quadriculado e caminhos de deque).
  - Também: biomas (`praia`, `amazon`, `caatinga`, `pantanal`, `cerrado`, `teste`), mobs `F` e base de chefe `BOSS`.
- `shared/terrain.js` — estruturas sobre o mundo plano:
  - Por célula: `lv` (parede, até **16** níveis), `ramp`, `plat` (laje de mão única), `wm`/`pm` (materiais).
  - Materiais em `STRUCT_SETS` 1–9: pedra, madeira, rocha, arenito, casa, telhado e versões com janela.
  - Funções: `house()`, `plateau`, `bridge`, `ensureTerrain`.
- `shared/tileset.js`:
  - SVGs do tileset (`TILESET_VERSION = 21`).
  - Categorias: ground, object, portal, wall, creature e struct (sprites das folhas de parede, laje e rampa).
  - Itens dos biomas, móveis (cadeira, banco, balcão, estante, barril, caixote, tapete, fogão), cristal, cogumelo e piso `checker`.
  - Criaturas: frog, armadillo, monkey, eel, dolphin, mula, mapinguari, entre outras.
  - A água rasa é andável, mas deixa lento.
- `public/js/terrain-view.js` — renderiza as estruturas como **folhas finas** com sprites do tileset:
  - Muros de 1 célula viram uma folha no centro, e a colisão é só a folha.
  - O teto encosta nas paredes finas.
  - `surfaceAt` e `platHeightAt` cuidam da física das lajes.
- `public/js/curve.js` — curvatura e shaders de transparência:
  - Pontilhado ao redor do jogador para paredes e objetos na frente (`FADE_FRONT`).
  - Tudo acima some quando o jogador está embaixo de uma laje.
  - Dentro de casa, o resto do mundo escurece e a parede sul e o teto somem.
- `public/js/renderer.js`:
  - `WorldView`: `heightAt`, `surfaceAt`, `objY(x, z, up)`.
  - `isBlocked` respeita `objCollision`, lajes e altura.
  - `blockBoxes` dá a colisão fina das paredes.
- `public/js/avatar.js` — personagens:
  - Texturas em 5 direções desenhadas, espelhadas para formar 8 (opção `animDirs`).
  - Rosto com piscar e boca falando; mãos; arma (guardada nas costas ou invisível).
  - **Pontos de ancoragem** `shoulderR/shoulderL/handR/handL` (`computeAnchors`) e **braços em parábola** (`updateArm`), com opções `animArms`, `armWidth`, `armSag`, `armShoulderX`, `armShoulderY` e `showAnchors`.
  - Animações de correr, escalar, golpe (amassar e esticar), respiração, mancar, poses `sit`/`lie` e emotes.
  - `PlayerController`: gravidade, escalada, lajes de mão única (sem atravessar por baixo) e voo do god mode (só sobe por cima de obstáculos).
- `public/js/character.js` — `lookSvg(look, frame, dir, mode, opt)`:
  - Cabeças: redonda, oval, quadrada, larga, pequena, pera.
  - Também cabelos, olhos, boca, óculos, barba, roupas, chapéus, acessórios e voz.
  - Peças de armadura visíveis: elmo, luvas e botas.
- `public/js/npc.js`:
  - IA dos mobs: máquina de estados `hostileAI`.
  - **IA dos chefes** (`bossBrain`): autômato de pilha patrol → hunt → flee (depois de levar X% da vida, foge para o quadrante mais longe) → recover.
  - Ataques escondidos (`hiddenAttack`): `diver` (mergulha), `digger` (cava) e `jumper` (pula da árvore), sempre com sombra de aviso.
  - Golpes corpo a corpo dos chefes: slam, sweep, combo, tail, leap e bcharge.
  - Estágios de vida: a parte quebra (sprite mascarado ou chapéu caindo; o troféu vai **direto para o inventário**), depois manca e respira pesado.
  - Casco direcional, estados nos inimigos, inimigos que escalam, NPCs trabalhando e emotes.
  - Busca de caminho por BFS (`findPath`).
- `public/js/game.js` — o jogo:
  - Combate com peso (atraso do dano, tranco de câmera, clarão, câmera lenta) e escala de poder (`playerDmgScale = 50`; mob ≥ 400 de vida; chefe = 4000 × pasta).
  - **Estados no jogador:** veneno, fogo, sono e paralisia, com remédios que protegem.
  - Áreas no chão (`addHazard`), sombras de aviso (`addWarning`) e objetos destrutíveis (`damageObject`, `smashArea`, crescem de novo).
  - Interior de casas (`findInterior`/`updateInterior`).
  - Vila sem luta: o toque interage e prioriza NPCs; só se luta dentro do quadrado de treino (`inTraining`). O gesto de segurar só usa o item ativo.
  - Tela de título (`attractFrame`, com câmera configurável `menuCam*`).
  - Save por slot, com personagem próprio (`player.look`); missões de coleta e caça (`missionProgress`).
  - Sala de testes (`testSpawn`, `testClear(kind)`), sentar e deitar (`strikePose`) e god mode (voo, velocidade e dano).
- `public/js/items.js`:
  - Armas (5 tipos) e armaduras **por parte do corpo** (cabeça, tronco, mãos, pernas, pés), cuja proteção se soma até 90%.
  - **10 itens únicos por chefe** (`g_<missão>_<tipo>`) feitos com o troféu `p_<missão>`.
  - Remédios, receitas, `weaponStats`/`armorStats`, `BOSS_GEAR`, `GEAR_BY_BOSS`.
- `public/js/ui.js` — toda a interface:
  - Tela de título com saves deslizando e botão "⚙️ Opções".
  - Personalização em tela cheia com miniaturas e cenário 3D ao fundo.
  - Menu de construção no topo em duas faixas (ferramentas; tileset com chão, objetos e materiais).
  - Mapa com objetivo e quadrantes, que fecha ao tocar em qualquer lugar.
  - Ferreiro por chefe, arsenal por parte do corpo, missões com pastas trancadas, História, emotes e painel da sala de testes.
- `public/js/settings.js` — `SETTINGS_DEF` gera a tela de Configurações automaticamente:
  - Abas: Jogador, Combate, Armas, Inimigos, Economia, Construir, Mundo, **Animações**, Tela (HUD), Controles, Som, Testes, Versão e **Chefes**.
  - A aba Chefes é gerada para os 20 chefes; `bossCustom(id)` devolve os valores personalizados quando "Usar os valores personalizados" está marcado.
  - Tipo `info` mostra texto.
- `public/js/audio.js` — sons sintetizados e vozes em balbucio (`sound.voice(text, voice)`).
- `public/js/cutscene.js` — pássaro que leva e traz das missões. Não dá para pular com toque; a velocidade de pegar e deixar é configurável.
- `public/js/wifi.js` — multijogador local por WebRTC (código de sala ou convite copiado).

## 5. Decisões importantes já tomadas
- O mundo é **plano**. Paredes, rampas e lajes são **folhas finas de papel** com sprites do tileset, não blocos.
- As ilhas das missões são **geradas na hora** e não vão para o save; quem salva durante uma missão volta para a vila.
- A ilha principal é a **vila**: sem luta fora do quadrado de treino, arma guardada e toque para interagir.
- **Cada save tem seu personagem.** Save novo começa na criação de personagem.
- O formato dos personagens tinha voltado ao anterior na 0.43 (8 direções e braços desligados por padrão), mas os padrões do dono no banco religaram `animDirs` e `animArms`. Os valores do banco valem.
- Os padrões do dono no banco hoje têm `godMode: true` e `climbMaxLevels: 7`. Eu avisei que a escalada fica limitada a 7.

## 6. Próximo passo
Não há tarefa pendente; a build 0.46 foi publicada e testada. Ao continuar:
1. Esperar o meu próximo pedido.
2. Antes de mexer, sincronizar os padrões e o mundo do banco (regra 1).
3. Coisas que ainda **não foram verificadas em jogo de verdade** e podem precisar de ajuste:
   - o chefe mergulhador atacando na água;
   - a fluidez das animações de correr, escalar e golpe;
   - sentar e deitar;
   - os golpes novos dos chefes em luta real;
   - o desempenho no celular dos mapas 100×100 com montanhas de 12 níveis.
