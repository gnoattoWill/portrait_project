# Quimera 2.0.0

Action RPG mobile em **modo retrato**, leve para celulares fracos. Engine própria em **JavaScript puro**
(Canvas 2D, sem bibliotecas), empacotada com **esbuild** num único HTML. O mesmo HTML vira artifact
(para jogar e testar pelo Claude) e APK (Capacitor → Play Store).

## Comandos

```bash
npm install
npm run build      # gera www/index.html (APK) e dist/<nome>.html (artifact)
npm run dev        # recompila ao salvar e serve em http://localhost:8000
npm test           # testes de lógica em Node (mapas, A*, física, máquinas de estado, SVGs, saves)
```

`www/index.html` é um arquivo único (JS e CSS embutidos): abre direto no navegador, sem servidor.

## Configurações de desenvolvedor → próxima build

O botão 🛠 no topo da tela abre a barra de configurações embaixo (o jogo continua visível em cima e a
lógica pausa enquanto ela está aberta). São 12 pastas: Versão, Física, Áudio (DAW), Sistema de input,
Scripting/lógica, Gerenciamento de cena, Sprites (editor de SVG), Animação (IK), IA, Gerenciamento de
recursos, Interface do usuário e Game loop. Os valores mudam com um medidor de volume.

As mudanças ficam **pendentes** (gravadas no aparelho) e só valem na **próxima build**:

1. Na barra de dev, toque em **⬇ Exportar** (baixa o arquivo e mostra o JSON para copiar).
2. Salve como `config/dev-config.json` (ou cole o JSON para o Claude).
3. `npm run build`: o build embute esse arquivo como os valores da nova build.

**▶ Testar agora** aplica os pendentes só na sessão atual, para sentir a mudança antes de gerar a build.
O nome do arquivo do artifact (`dist/<nome>.html`) e o título do jogo ficam na pasta **Versão**.

## Android (APK e Play Store)

### Pelo GitHub (sem instalar nada)
O workflow `.github/workflows/quimera-apk.yml` roda a cada push que mexe em `quimera/` (ou manualmente
em **Actions → Quimera APK → Run workflow**). No fim, o APK de teste fica em **Artifacts**
(`quimera-debug-apk`). Instale no celular para testar.

### No computador (precisa do Android Studio / Android SDK e Java 21)
```bash
npm run android:init   # só na primeira vez: build + npx cap add android + trava em retrato
npm run android:sync   # depois de cada mudança no jogo
npm run android:apk    # gera android/app/build/outputs/apk/debug/app-debug.apk
npm run android:open   # abre no Android Studio
```

### Publicar na Play Store
1. No Android Studio: **Build → Generate Signed App Bundle** → crie uma *keystore* (guarde a senha e o
   arquivo `.jks` fora do repositório; sem ela você não consegue publicar atualizações).
2. Gere o `.aab` de release e envie no Google Play Console (o app já usa `targetSdkVersion 36`).
3. Antes de cada atualização: suba `version` no `package.json`, e `versionCode`/`versionName` em
   `android/app/build.gradle`.

O jogo usa os plugins do Capacitor quando existem: **App** (botão voltar: fecha janelas → pausa → sai do
jogo no menu; salva ao ir para segundo plano) e **Preferences** (saves no aparelho). No navegador, usa o
`localStorage`.

## Como o jogo funciona

- **Menu de entrada**: sprite do personagem do save girando em cima; cartão do save (nome, horas e
  minutos jogados, missões); deslize ← → para trocar de save; o último cartão é “Novo jogo”. Embaixo:
  Opções (música, efeitos, qualidade gráfica), Manual (todos os pop-ups de tutorial) e Apagar.
- **Criação de personagem**: boneco à esquerda (deslize para girar) e pastas à direita: Cabeça (formato,
  cabelo, sobrancelhas, olhos, boca, nariz), Roupa (camisa, calça, sapatos) e Voz. Cada lista tem grade de
  sprites, cores e medidores de tamanho/lugar no rosto. Depois escolhe o nome e cria o save.
- **Controles**: joystick em qualquer canto da tela (360°), pinça para zoom. Sempre que um gesto faz algo,
  a barra do topo mostra o gesto e a ação, e aparece uma dica em cima do objeto.
- **HUB**: segure perto da Nara para conversar. A câmera dá zoom, o jogador fica transparente, as opções
  aparecem à esquerda e a Nara à direita: **Missões** (pasta Teste → Teste 1/2/3 com ✓), **Conversar**
  e **Sair**. Placas e o quadro respondem a um toque.
- **Missões** (mesmo mapa feito à mão, maior que o HUB; só volta ao HUB ao cumprir o objetivo):
  Teste 1 pegar cristais · Teste 2 derrotar Pompons · Teste 3 derrotar o Javali-Rocha.
- **Combate**: segure para empunhar/guardar espada e escudo (ficam nas costas). Com a arma na mão você
  anda mais devagar, não pega itens, rola deslizando o dedo, e cada toque enche a barra da arma (a espada
  precisa de 3 toques); cheia, golpeia para onde está virado. Sem tocar, a barra baixa.
- **Mobs** (Pompons): máquina de estados simples (parado, passeando, perseguindo com A*, preparando bote,
  bote, descanso, atordoado) e sprites em 8 direções.
- **Chefe** (Javali-Rocha): maior, 8 direções, golpes telegrafados no chão (pancada, investida, presas no
  chão). Se acertam, empurram e cancelam a carga do golpe. Chama Pompons, foge com pouca vida e, com as
  presas presas no chão, fica vulnerável (dano dobrado).
- Os tutoriais (com ilustrações) aparecem uma vez: no HUB na primeira entrada e na primeira missão.

## Arquitetura

```
src/core      config (CFG/BUILD/PENDING), game loop de passo fixo, utilitários e armazenamento
src/data      definição das configurações (12 pastas), missões, histórico de versões
src/render    renderer "rolling log" (câmera cilíndrica + chão em faixas), cache de sprites SVG → bitmap
src/art       personagem paramétrico (8 direções), criaturas em partes 3D, objetos do cenário (SVG)
src/world     mapas feitos à mão (ASCII), textura do chão, física (corpos circulares), A*
src/entities  jogador (IK dos braços), mob, chefe, NPC
src/game      jogo (cenas, gestos → ações, combate, missões, dicas) e saves
src/input     gestos (joystick flutuante, toque, segurar, deslizar, pinça) e teclado
src/audio     efeitos, vozes balbuciadas e sequenciador (DAW) sintetizados
src/ui        HUD, pop-ups/tutoriais, conversa, menu de entrada, criação, barra de dev, widgets
```

- **Renderização**: o mundo é plano na lógica; na projeção cada ponto é enrolado num cilindro deitado
  (raio em Cena → curvatura). O chão é uma textura pintada uma vez e desenhada em ~100–200 faixas
  horizontais por quadro (cada faixa = uma fatia de profundidade com escala própria). Sprites são
  billboards ordenados por profundidade; atrás do horizonte são recortados. Objetos entre a câmera e o
  jogador ficam transparentes.
- **Sprites**: SVG → bitmap uma vez (cache com limite). Personagens e criaturas são descritos por partes
  com posição 3D e projetados em cada uma das 8 direções. Os braços do jogador são ossos (braço +
  antebraço) resolvidos por IK a cada quadro, para a espada e o escudo seguirem a carga e o golpe.
- **Desempenho**: passo fixo, limite de FPS, densidade de pixels limitada, recorte de visão por linhas,
  sem alocação no caminho quente, HUD em DOM atualizada só quando muda.
- **Teclado** (para testar no computador): WASD/setas andam, Espaço = toque, E = segurar, Q/Shift = rolar,
  +/− = zoom, Esc = voltar.
