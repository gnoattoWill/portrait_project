# Mundo Cilíndrico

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

## Controles

| Ação | Teclado / mouse | Toque |
|---|---|---|
| Andar (360°, analógico) | WASD / setas, gamepad | joystick virtual |
| Correr | Shift | botão *Correr* ou joystick no máximo |
| Entrar em porta | andar na direção dela, E ou Espaço | botão A |
| Girar câmera | Q / E, botão direito + arrastar | ⟲ ⟳ |
| Zoom | roda do mouse | — |
| Modo construção | B | 🔨 |
| Chat | Enter | — |

## Recursos

- **Mundo cilíndrico**: o mundo é plano na lógica e é enrolado no vertex shader
  (`public/js/curve.js`). Curvatura frontal e lateral ajustáveis.
- **Objetos 2D em SVG ("tapa-buraco")**: billboards que sempre encaram a câmera, ou deitados no chão.
- **Tileset customizável** (🎨): editar/criar itens SVG, carregar `.svg`, importar folha de
  tiles PNG/SVG recortada em grade, exportar/importar tileset `.json`. O tileset fica salvo no mundo.
- **Construção**: colocar, apagar, conta-gotas, pincel de chão 1–5, espelhar, ligar portais.
- **Cômodos**: coloque um portal (casa, loja, porta, caverna) e crie um cômodo novo ou ligue a um
  existente. Menu 🚪 lista, edita (nome, tamanho, piso, paredes), exclui e teleporta.
- **Salvamento**: slots no navegador com salvamento automático e exportar/importar `.json`.
  No multijogador o servidor salva em `saves/<mundo>.json`.
- **Multijogador LAN**: servidor WebSocket próprio, sem dependências (`server.js`).
- **Configurações** (⚙️): velocidades, aceleração, giro, colisão, curvatura, neblina, câmera,
  joystick (tamanho, zona morta, flutuante, lado), gráficos, salvamento automático e taxa de rede.

## Estrutura

```
server.js            servidor HTTP + WebSocket + persistência
shared/world.js      modelo do mundo e operações (cliente e servidor)
shared/tileset.js    tileset SVG padrão
public/js/           game, renderer, curve, avatar, input, net, ui, settings, storage
test/run.js          testes do modelo (npm test)
```
