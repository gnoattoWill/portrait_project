# Quimera 1.0.0-alpha.1

ARPG de ilhas em modo retrato para celular. É uma reescrita do zero do protótipo "ARPG Portrait" (veja `../INVENTARIO.md`). O foco é rodar liso em Android médio dentro do Capacitor.

## Comandos

```bash
npm install          # só o esbuild
npm run build        # gera www/ (app.js minificado + index.html + style.css + assets/)
npm run dev          # recompila ao salvar e serve em http://localhost:8000
npm test             # testes de lógica em Node (colisão, pools, ilhas, inventário, save)
npm run art          # regenera assets/atlas.png|json a partir das SVGs do protótipo (precisa do Playwright)
```

`www/` precisa ser servido por HTTP, porque o atlas é carregado com `fetch`. Abrir o arquivo direto (`file://`) não funciona.

## Android (Capacitor)

```bash
npm i @capacitor/core @capacitor/cli @capacitor/android @capacitor/app @capacitor/preferences
npm run build
npx cap add android      # só na primeira vez
npx cap sync android
npx cap open android     # gera o APK no Android Studio
```

O jogo detecta os plugins em `window.Capacitor.Plugins`, então funciona igual no navegador:
- **App**: o botão voltar fecha um painel, pausa ou sai do jogo no título; `pause` e `resume` param e retomam o laço e salvam.
- **Preferences**: guarda o save no aparelho. No navegador, o save fica no `localStorage`.

## Arquitetura

- **Laço único** (`src/core/loop.js`): `requestAnimationFrame` com passo fixo de 1/60 s e no máximo 4 passos por quadro. A lógica roda só no `update`, e o `render` interpola a posição com `alpha`.
- **Canvas 2D**: o chão é pré-desenhado em blocos de 16×16 tiles (`render/renderer.js`). Os sprites vêm de um atlas PNG único, ordenados por y. A HUD é desenhada no próprio canvas (`render/hud.js`). A resolução segue a qualidade escolhida: baixa 1×, média 1,5× e alta 2×.
- **Sem alocação no laço**: projéteis, moedas, números e faíscas usam pools (`entities/pools.js`). Uma spatial hash (`world/spatial.js`) cuida da separação dos inimigos e dos golpes.
- **Entrada unificada** (`input/input.js`):
  - um joystick flutuante aparece ao arrastar;
  - tocar ataca na direção do toque ou usa um botão da HUD;
  - teclado: WASD/setas, espaço, E, Q e Esc;
  - botão voltar do Android.
- **Menus em DOM** (`ui/ui.js`): só aparecem com o jogo pausado, e cada tela define o que o "voltar" faz.
- **Áudio** (`audio/sfx.js`): sons e música sintetizados no Web Audio. A música é agendada pelo próprio laço, sem `setInterval`.
- **Save leve** (`save/save.js`): guarda aparência, moedas, inventário e missões concluídas (versão 1). Nunca é gravado dentro do laço.

```
src/core      laço, pool, matemática
src/data      configuração, inimigos, itens, missões
src/world     mapa, colisão, spatial hash, vila, gerador de ilhas
src/entities  jogador, inimigos, pools
src/systems   jogo (cenas, combate, coleta), inventário
src/render    atlas, renderer, HUD
src/ui src/input src/audio src/save
```

## Conteúdo da alpha.1

- **Vila**:
  - Marta vende poções;
  - a Capitã Iara mostra o quadro de missões.
- **3 missões em sequência**:
  - Praia dos Calangos: limpar a ilha;
  - Mangue: limpar a ilha;
  - Jacaré-açu: chefe com duas fases, investida e pancada no chão.
- **Combate**: golpe em arco com estamina, hit-stop, knockback e invulnerabilidade curta.
- **Inimigos**: corpo a corpo, à distância e investida.
- **Itens**:
  - moedas atraídas como ímã;
  - poção e erva, num inventário de 6 espaços.
- **Morte**: você volta para a vila e fica com as moedas.
