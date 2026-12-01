/* ======================================================================
   js/02-mapa.js
   MAPA, COLISÃO, LINHA DE VISÃO E CÂMERA
   Transforma os dados do mapa (maps/*.js) em paredes, casas, rampas e subsolo, e define
   as funções de colisão (hit/mv), linha de visão (los) e a câmera.
   ====================================================================== */

// ---- DADOS DO MAPA ATUAL (preenchidos por applyMap) ----
// WALLS = tudo que colide (inclui decoração sólida) · WALLS_R = só o que é desenhado como parede/caixa
let WALLS=[],WALLS_R=[],UZ=[],RAMPS=[],HOUSES=[],DECOR=[],SITES=[],SPC=[],SPT=[],AIM={};
let RT=[],UG=[],UT=[],POST=[],HOLDS=[],MIDH=[],PEEK=[],FACE=[],RETAKE=[],CTC=[0,0],TTC=[0,0],MIDC=[0,0],MIDBOX=[0,0,0,0];

/** applyMap(raw): carrega um mapa — paredes, casas, rampas, subsolo, decoração, zonas geradas, spawns e dados de IA —
 *  e refaz as texturas. Chamado na inicialização e quando se escolhe outro mapa (menu ou partida online). */
function applyMap(raw){
  BB_MAP=BB.normalize(raw);WW=BB_MAP.w;HH=BB_MAP.h;NG=Math.ceil(WW/CS);
  const gen=BB.genZones(BB_MAP);                                  // prédios decorativos e decoração gerados pelas zonas
  WALLS_R=[...BB_MAP.walls,...BB_MAP.crates,...gen.walls].map(r=>r.slice());
  UZ=BB_MAP.underAll;RAMPS=BB_MAP.ramps;
  HOUSES=BB_MAP.houses.map(h=>({...h,a:1}));                      // a = opacidade atual do teto (1 = opaco)
  for(const h of HOUSES)WALLS_R.push(...BB.houseWalls(h));         // paredes finas das casas (com vãos de porta)
  for(const r of RAMPS){const cap=BB.rampCaps(r);if(cap)WALLS_R.push(cap)}   // "tampão" sobre a metade subterrânea de cada rampa
  DECOR=[...BB_MAP.decor,...gen.decor];
  WALLS=WALLS_R.slice();for(const d of DECOR){const s=BB.decorSolid(d);if(s)WALLS.push(s)}   // decoração sólida também colide
  SITES=BB_MAP.sites;SPC=BB_MAP.spawns.ct;SPT=BB_MAP.spawns.t;AIM=BB_MAP.ai;
  RT=AIM.routes;UG=AIM.tunnel;UT=AIM.util;POST=AIM.post;HOLDS=AIM.holds;MIDH=AIM.midHolds;PEEK=AIM.peek;FACE=AIM.face;RETAKE=AIM.retake;
  CTC=BB.centroid(SPC);TTC=BB.centroid(SPT);MIDC=FACE[2];MIDBOX=AIM.midBox;
  GR=[null,null];FLD2=[{},{}];FCN=[0,0];                          // limpa os caches de navegação
  sizeLayers();buildFloor();buildWalls();buildExtra();buildDecor();
}

/** inW(x,y,z): o ponto está dentro de uma parede? z=1 → subsolo (só há chão dentro das zonas 'under'). */

function inW(x,y,z=0){if(z)return !UZ.some(q=>x>=q[0]&&x<=q[0]+q[2]&&y>=q[1]&&y<=q[1]+q[3]);return inW0(x,y)}

/** Versão do andar de cima: limites do mundo + todas as paredes (WALLS). */

function inW0(x,y){if(x<0||y<0||x>WW||y>HH)return 1;for(const w of WALLS)if(x>w[0]&&x<w[0]+w[2]&&y>w[1]&&y<w[1]+w[3])return 1;return 0}

/** hit(x,y,r,z): um círculo de raio r nessa posição bate em parede? É a colisão dos personagens. */

function hit(x,y,r,z=0){return z?!UZ.some(q=>x>=q[0]+r&&x<=q[0]+q[2]-r&&y>=q[1]+r&&y<=q[1]+q[3]-r):hit0(x,y,r)}

/** Colisão círculo × retângulos no andar de cima. */

function hit0(x,y,r){for(const w of WALLS){const cx=Math.max(w[0],Math.min(x,w[0]+w[2])),cy=Math.max(w[1],Math.min(y,w[1]+w[3]));if((x-cx)**2+(y-cy)**2<r*r)return 1}return x<r||y<r||x>WW-r||y>HH-r}

/** rampZ(e): troca o andar (z) do personagem conforme a metade da rampa em que ele está. */

function rampZ(e){for(const r of RAMPS)if(e.x>r.x&&e.x<r.x+r.w&&e.y>r.y&&e.y<r.y+r.h){e.z=(e.y-r.y)/r.h<.5?r.a:r.b;return}}

/** mv(e,dx,dy): move uma entidade COM colisão (eixos separados → desliza nas paredes), troca de andar nas rampas e solta o personagem se ele ficar preso. */

function mv(e,dx,dy){const z=e.z|0;if(hit(e.x,e.y,e.r,z))unstick(e);if(!hit(e.x+dx,e.y,e.r,z))e.x+=dx;if(!hit(e.x,e.y+dy,e.r,z))e.y+=dy;rampZ(e);if((e.z|0)!=z)unstick(e)}

/** los(a,b): LINHA DE VISÃO. Retorna 1 se não há parede nem fumaça (fora dos buracos de bala) entre a e b. Só enxerga quem está no mesmo andar. */

function los(a,b){if((a.z|0)!=(b.z|0))return 0;const z=a.z|0,d=dist(a,b),n=Math.ceil(d/10);for(let i=1;i<n;i++){const x=a.x+(b.x-a.x)*i/n,y=a.y+(b.y-a.y)*i/n;if(inW(x,y,z))return 0;for(const s of SM){const rr=smR(s);if((x-s.x)**2+(y-s.y)**2<rr*rr&&!inHole(s,x,y))return 0}}return 1}

/** Câmera: posição (x,y), andar (z) e posição do alvo (px,py). */

let cam={x:0,y:0};

/** Centraliza a câmera no jogador (ou num aliado vivo, se você morreu) sem sair do mapa. */

function updCam(){const t=viewTarget();if(!t)return;cam.z=t.z|0;cam.px=t.x;cam.py=t.y;cam.x=Math.max(0,Math.min(WW-W,t.x-W/2));cam.y=Math.max(0,Math.min(HH-H,t.y-H/2))}
