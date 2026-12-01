# Bomba Brawl — projeto em arquivos separados

Jogo de tiro tático (Brawl Stars × CS2 × Tacticool) em HTML/CSS/JavaScript, com **modos de jogo (3x3 e 5x5)**,
**multiplayer online (Socket.io)** e **editor de mapas**.

## Como abrir
- **Offline (3x3 / 5x5 contra bots):** abra `index.html` no navegador (duplo clique funciona).
- **Multiplayer online:** precisa do servidor (Node.js 18+):
  ```
  npm install
  npm start            # abre em http://localhost:3000
  ```
  Todos os jogadores acessam o endereço do servidor. No menu: *Multiplayer online* → criar sala (você vira o host) ou entrar com o código de 4 letras.
- **Editor de mapas:** abra `editor/index.html` (ou clique em "Abrir o Editor de Mapas" no menu).

## Modos de jogo (tela inicial)
| Modo | Descrição |
|---|---|
| Clássico 3x3 | Você + 2 aliados contra 3 bots. Vence quem chegar a 3 rodadas. |
| Competitivo 5x5 | Você + 4 aliados contra 5 bots. Vence quem chegar a 5 rodadas. |
| Multiplayer online | Salas com código; cada jogador escolhe CT ou T; vagas vazias viram bots; 3x3 ou 5x5. |

Também dá escolher o **mapa** na tela inicial (mapas de `maps/` + "meu mapa do editor").

### Como o multiplayer funciona
O servidor (`server/server.js`) só gerencia **salas** e repassa mensagens. Quem **simula o jogo** é o navegador do dono da sala (host):
ele envia "fotos" do estado ~20x/s e recebe a entrada dos outros jogadores (andar, mirar, atirar, compras, ações). Se o host sair, a sala fecha;
se um jogador sair, o personagem dele vira bot. Limitações: o rádio de ordens só funciona offline/host na equipe CT; jogar em redes lentas tem atraso (não há predição no cliente).

## Estrutura de pastas
```
index.html          página do jogo (só estrutura e ordem dos scripts)
css/jogo.css        estilos (jogo, menu de compra, menu de modos/lobby, celular)
js/                 código do jogo, por assunto (tabela abaixo)
maps/               mapas (dados) + biblioteca compartilhada com o editor
editor/             editor de mapas (HTML + CSS + JS)
server/server.js    servidor Node.js + Socket.io (salas + arquivos estáticos)
tests/              testes automáticos (node, sem dependências)
package.json        npm start / dependência do socket.io
```

## Onde mexer (pasta `js/`) — a ORDEM dos `<script>` no `index.html` importa
| Arquivo | O que faz |
|---|---|
| `00-carregar-mapa.js` | Escolhe o mapa inicial (`?map=nome`) |
| `01-config.js` | Constantes, **tabela de armas**, itens, menu de compra, **MODOS**, estado global `G` |
| `02-mapa.js` | `applyMap()` (carrega um mapa), colisão, linha de visão, câmera |
| `03-navegacao.js` | Pathfinding dos bots |
| `04-texturas.js` | Imagens do chão, paredes, tetos, subsolo |
| `05-decoracao.js` | Decoração: árvores/toldos (copa transparente), barris, carros, pedras... |
| `06-icones.js` | Ícones das armas e itens (menu de compra e chão) |
| `07-som.js` | Sons sintetizados |
| `08-entidades.js` | Personagens, spawn (roster), tiro, recarga, dano |
| `09-itens-drops.js` | Armas e utilitários que caem quando alguém morre; pegar com **E** |
| `10-granadas.js` | Granadas, fumaça volumétrica, fogo |
| `11-ia-estrategia.js` / `12-ia-combate.js` | IA de time e de combate |
| `13-rodada.js` | `update()`, controle dos jogadores humanos, fim de rodada |
| `14-compra.js` | Menu de compra (PC e celular), compra para jogadores online |
| `15-entrada.js` | Teclado, mouse, toque, mira de granada |
| `16`–`19` | Desenho dos personagens, efeitos, mundo e HUD (minimapa redondo) |
| `20-radio-espectador.js` | Modo espectador e rádio de ordens |
| `21-multiplayer.js` | Cliente/host do multiplayer (snapshots) |
| `22-menu.js` | Menu de modos e lobby online |
| `23-main.js` | Inicialização e loop (**sempre o último**) |

## Controles
**PC:** WASD mover · mouse mirar/atirar · 1/2/3 armas · R recarregar · **E pegar item do chão** (e segurar E na bomba para desarmar) · Espaço super ·
**Q** fumaça, **F** flash, **G** HE, **V** molotov, **C** decoy (segure, mire — a roda ajusta a distância — e solte) · **Z** rádio · M som.
**Pistolas, escopeta e snipers dão UM tiro por clique/toque** (solte e aperte de novo). Rifles, SMGs e a Negev são automáticos.
**Celular:** joysticks, botões na tela (SUPER, RECARGA, RÁDIO, granadas, PEGAR quando há item perto) e auxílio de mira.
Quando alguém morre, a arma principal, a pistola, a Zeus e as granadas caem no chão; bots também pegam itens sozinhos.

## Editor de mapas
Ferramentas: Parede, Caixa, Casa (portas), Piso/spawn, Subsolo, Rampa, Bombsite, Spawns, Texto, **Zona gerada (G)**, **Decoração (D)**, Ponto de IA, Zona do meio.
- **Zona gerada:** desenhe uma área no chão; o jogo a preenche com **prédios decorativos fechados** (não dá para entrar), árvores, palmeiras, arbustos, pedras, grama ou barris
  (densidade 1–10; botão "Gerar outra variação"). O editor mostra a prévia.
- **Decoração:** clique para colocar árvore, palmeira, arbusto, toldo (**copa**: fica transparente quando o jogador passa por baixo, como o teto das casas),
  barril, pedra, carro, sacos de areia, poste, coluna, grama, tapete.
- **Testar no jogo** abre o jogo com o mapa; **Salvar .js** gera `maps/ID.js` (adicione `'ID'` em `maps/manifest.js`).
- Formato do mapa: veja `maps/dust2.js` (comentado). Sempre 2 bombsites; 5 spawns por time (os que faltarem são gerados).

## Testes automáticos (precisam só do Node)
```
node tests/smoke.js dust2 9000 3v3     # joga milhares de frames (também 5v5 e o mapa "empty")
node tests/editor_test.js              # editor: criar, selecionar, exportar, decoração/zonas
node tests/mp_test.js                  # servidor + host + cliente (usa um socket.io de mentira em tests/mock-socketio.js)
```
