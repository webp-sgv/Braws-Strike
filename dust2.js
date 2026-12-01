/* =====================================================================
   maps/dust2.js — MAPA "Dust 2" (inspirado no clássico, visto de cima)
   Todas as medidas estão em PIXELS DO MUNDO (mapa 2400 x 2400).
   Formatos:
     retângulo  = [x, y, largura, altura]      ponto = [x, y]
   ===================================================================== */
window.BB_MAPS = window.BB_MAPS || {};
window.BB_MAPS['dust2'] = {
  "name": "Dust 2",
  "w": 2400, "h": 2400,

  /* PAREDES SÓLIDAS: bordas do mapa e prédios fechados */
  "walls": [[0,0,160,2400],[0,0,2400,72],[2192,0,208,2400],[0,2300,2400,100],
            [780,60,600,328],[420,620,580,340],[520,1520,480,320],[1580,1460,240,440],[1160,2020,1032,280]],

  /* CAIXAS: pequenas (40–80 px) e desenhadas como caixotes de madeira */
  "crates": [[340,220,64,64],[600,400,64,64],[1820,200,64,64],[2000,500,64,64],[928,1440,64,64],[1760,1200,64,64]],

  /* CASAS: footprint + portas [lado('n','s','w','e'), deslocamento, largura].
     Têm teto que fica transparente quando você entra. */
  "houses": [
    {"x":472,"y":1056,"w":580,"h":288,"d":[["n",380,120],["s",100,120],["e",90,120]]},
    {"x":1248,"y":1032,"w":328,"h":288,"d":[["w",80,120],["e",120,120],["s",100,120]]},
    {"x":1592,"y":660,"w":288,"h":340,"d":[["w",120,120],["s",80,120],["e",150,120]]},
    {"x":1140,"y":1580,"w":240,"h":300,"d":[["n",60,120],["s",90,120]]}
  ],

  /* ÁREAS DO CHÃO: 'tile' = piso de pedra, 'ct' / 't' = zona de spawn (piso + cor do time). c = cor [r,g,b] */
  "areas": [
    {"x":180,"y":72,"w":580,"h":528,"type":"tile","c":[190,172,134]},
    {"x":1600,"y":72,"w":592,"h":588,"type":"tile","c":[188,170,132]},
    {"x":1360,"y":360,"w":240,"h":160,"type":"ct","c":[148,158,170]},
    {"x":700,"y":2020,"w":440,"h":280,"type":"t","c":[168,152,120]},
    {"x":1040,"y":1000,"w":200,"h":320,"type":"tile","c":[176,160,126]}
  ],

  /* BOMBSITES (sempre dois: A e B). r = raio da área de plantar */
  "sites": [{"x":1920,"y":400,"r":70,"n":"A"},{"x":500,"y":300,"r":70,"n":"B"}],

  /* SPAWNS: o jogo sorteia quem ocupa cada ponto a cada rodada (mínimo 3 por time) */
  "spawns": {"ct":[[1420,430],[1490,475],[1560,430],[1460,385],[1530,385]],"t":[[800,2150],[900,2210],[1000,2150],[850,2090],[950,2090]]},

  /* SUBSOLO: zonas onde existe chão no andar de baixo (túneis) */
  "under": [[260,1240,140,660],[260,1240,1140,140],[260,560,140,820],[1260,700,140,680],[680,1340,220,200]],

  /* RAMPAS: ligam superfície e subsolo. a = andar da metade de cima, b = da metade de baixo (0 superfície, 1 subsolo) */
  "ramps": [{"x":260,"y":1700,"w":140,"h":200,"a":1,"b":0},{"x":1260,"y":700,"w":140,"h":200,"a":0,"b":1},{"x":260,"y":560,"w":140,"h":200,"a":0,"b":1}],

  /* DECORAÇÃO avulsa: {k:tipo, x, y, s:escala, r:0|1, seed}. Tipos: barrel rock car sandbag lamp pillar | tree palm bush awning | grass rug */
  "decor": [
    {"k":"palm","x":300,"y":420,"s":1.1,"r":0,"seed":11},{"k":"palm","x":700,"y":180,"s":1,"r":0,"seed":12},
    {"k":"tree","x":2080,"y":300,"s":1.1,"r":0,"seed":13},{"k":"bush","x":1700,"y":620,"s":1,"r":0,"seed":14},
    {"k":"awning","x":1780,"y":1130,"s":1,"r":0,"seed":15},{"k":"car","x":2010,"y":1900,"s":1,"r":0,"seed":16},
    {"k":"barrel","x":2100,"y":1450,"s":1,"r":0,"seed":17},{"k":"barrel","x":2138,"y":1470,"s":1,"r":0,"seed":18},
    {"k":"sandbag","x":2060,"y":820,"s":1,"r":1,"seed":19},{"k":"rock","x":420,"y":1950,"s":1.2,"r":0,"seed":20},
    {"k":"lamp","x":1200,"y":1700,"s":1,"r":0,"seed":21},{"k":"rug","x":1560,"y":1030,"s":1,"r":0,"seed":22}
  ],

  /* ZONAS GERADAS: área no chão preenchida automaticamente (prédios fechados, árvores...). n = densidade 1–10 */
  "zones": [],

  /* NOMES PINTADOS NO CHÃO: [texto, x, y] */
  "labels": [["ALTAR",288,200],["RAMPA B",920,512],["BASE CT",1480,448],["RAMPA CT",1800,568],["MEIO",1132,900],["AZUL",1880,1200],["ESCURO",312,900],["BASE TR",920,2192],["FUNDO TR",1488,1780],["LONGA A",2024,1600]],

  /* ===== DADOS DE IA (táticas dos bots neste mapa) =====
     routes[site].main/mid : caminhos dos terroristas (waypoints). [x,y,1] = waypoint no subsolo
     tunnel[site]          : rota pelo subsolo (jogada "ataque pelo subsolo")
     util[site]            : alvos de fumaça (sm), flash (fl) e molotov (mo) ao entrar no site
     post[site]            : posições dos T depois de plantar
     holds[site], midHolds : posições de defesa dos CT
     peek[0=A,1=B,2=meio]  : pontos para onde os CT avançam para dar peek
     face[0=A,1=B,2=meio]  : para onde os CT olham ao segurar a posição
     retake[site]          : ponto onde os CT se juntam para retomar o site
     midBox                : [x1,y1,x2,y2] região do "meio" (usada para medir o estilo do jogador) */
  "ai": {
    "routes": [
      {"main":[[2000,1700],[2100,1000],[1990,560]],"mid":[[1150,1500],[1150,900],[1500,560]]},
      {"main":[[470,1800],[250,1100],[210,640]],"mid":[[1150,1500],[1150,900],[980,540]]}
    ],
    "tunnel": [
      [[330,1980],[330,1700,1],[330,1310,1],[1330,1310,1],[1330,860,1],[1330,640],[1500,560]],
      [[330,1980],[330,1700,1],[330,1310,1],[330,830,1],[330,610],[420,420]]
    ],
    "util": [{"sm":[2000,640],"fl":[2000,620],"mo":[1900,520]},{"sm":[300,700],"fl":[300,680],"mo":[480,420]}],
    "post": [[[1900,450],[2100,560],[1780,350]],[[560,380],[420,560],[700,430]]],
    "holds": [[[1780,470],[2040,470],[1900,330]],[[820,480],[500,560],[700,340]]],
    "midHolds": [[1140,1000],[1150,800]],
    "peek": [[[2060,900],[1980,780],[1790,640]],[[300,880],[330,830],[600,560]],[[1150,1250],[1150,1120],[1150,1400]]],
    "face": [[2050,1150],[330,1000],[1150,1400]],
    "retake": [[1700,560],[800,540]],
    "midBox": [900,800,1500,1600]
  }
};
