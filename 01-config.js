/* ======================================================================
   js/01-config.js
   CONFIGURAÇÃO GERAL E DADOS DO JOGO
   Constantes (tamanhos, velocidade), TABELA DE ARMAS, itens e menu de compra,
   e o estado global G. Para balancear armas/preços, edite aqui.
   ====================================================================== */

/** Elementos básicos do jogo:
 *    C = canvas, X = contexto de desenho 2D, W×H = tamanho da tela virtual (960×600),
 *    WW×HH = tamanho do MUNDO (vem do mapa), BASE = velocidade base dos personagens,
 *    $('id') = atalho para pegar um elemento do HTML. */

const C=document.getElementById('c'),X=C.getContext('2d'),W=960,H=600,BASE=195,$=id=>document.getElementById(id);
let WW=BB_MAP.w,HH=BB_MAP.h;   // tamanho do mundo (muda quando se troca de mapa: applyMap)

// Resolução interna do canvas (o CSS redimensiona na tela do jogador).

C.width=W;

// (idem, altura)

C.height=H;

/** Semente do gerador pseudo-aleatório das texturas (o chão/paredes ficam sempre iguais). */

let SD=7;

/** Utilitários:
 *    rnd()        = número aleatório com semente (texturas)
 *    R(lista)     = item aleatório de uma lista
 *    shuf(lista)  = lista embaralhada
 *    dist(a,b)    = distância entre dois pontos ({x,y} ou [x,y]) */

const rnd=()=>(SD=(SD*16807)%2147483647)/2147483647,R=a=>a[Math.random()*a.length|0],shuf=a=>a.map(v=>[Math.random(),v]).sort((p,q)=>p[0]-q[0]).map(v=>v[1]),dist=(a,b)=>Math.hypot((a.x!==undefined?a.x:a[0])-(b.x!==undefined?b.x:b[0]),(a.y!==undefined?a.y:a[1])-(b.y!==undefined?b.y:b[1]));

/** TABELA DE ARMAS. Cada linha = [id, nome, preço, categoria('pi','mid','rif','eq'), tipo('p' pistola,
 *  's' sub, 'g' escopeta, 'h' metralhadora, 'r' rifle, 'k' sniper), dano, cadência(s), imprecisão,
 *  velocidade da bala, alcance(s), balas por tiro, pente, tempo de recarga(s), tamanho no desenho, vel. de movimento]
 *  Para criar/ajustar uma arma, edite uma linha aqui. */

const WP={};

// Transforma cada linha da tabela em objeto: WP.ak47 = {id, n, p, dmg, rate, ...}

[
['glock','Glock-18',200,'pi','p',10,.16,.05,700,1,1,20,1.6,16,1],
['dual','Dual Berettas',300,'pi','p',11,.13,.07,700,1,1,30,2.2,16,1],
['p250','P250',300,'pi','p',15,.22,.04,720,1,1,13,1.7,16,1],
['tec9','Tec-9',500,'pi','p',12,.1,.06,700,1,1,18,1.8,16,1],
['deagle','Desert Eagle',700,'pi','p',40,.5,.03,950,1.1,1,7,2,18,.97],
['mac10','MAC-10',1050,'mid','s',9,.07,.09,650,.7,1,30,1.8,22,1.04],
['mp7','MP7',1500,'mid','s',10,.08,.06,680,.8,1,30,2,22,1.03],
['nova','Nova',1050,'mid','g',9,.9,.25,620,.4,8,8,2.4,34,.98],
['p90','P90',2350,'mid','s',10,.07,.07,700,.85,1,50,2.6,22,1.02],
['negev','Negev',1700,'mid','h',11,.06,.1,720,.9,1,100,4,30,.85],
['galil','Galil AR',1800,'rif','r',13,.11,.06,780,1,1,35,2.2,30,.98],
['ak47','AK-47',2700,'rif','r',18,.1,.05,820,1.1,1,30,2.3,30,.97],
['ssg08','SSG 08',1700,'rif','k',55,1.1,.008,1250,1.2,1,10,2.8,38,.96],
['sg553','SG 553',3000,'rif','r',15,.09,.04,850,1.2,1,30,2.2,30,.96],
['awp','AWP',4750,'rif','k',100,1.5,.004,1500,1.2,1,5,3.5,44,.82],
['zeus','Zeus x27',200,'eq','p',200,1,.01,1800,.05,1,1,3,16,1]
].forEach(r=>WP[r[0]]={id:r[0],n:r[1],p:r[2],s:r[3],t:r[4],dmg:r[5],rate:r[6],spr:r[7],bs:r[8],life:r[9],pel:r[10],mag:r[11],rl:r[12],len:r[13],spd:r[14],semi:'pkg'.includes(r[4])});

/** Itens que não são armas (colete, capacete, granadas): [nome, preço, tipo de ícone]. */

const ITM={vest:['Colete Kevlar',650,'v'],helm:['Kevlar + Capacete',1000,'v'],fl:['Flashbang',200,'n'],sm:['Granada de Fumaça',300,'n'],he:['Granada HE',300,'n'],mo:['Molotov',400,'n'],de:['Granada Decoy',50,'n']};

/** NCOL = cor de cada granada · NMAX = quantas de cada tipo se pode carregar. */

const NCOL={fl:'#fde047',sm:'#cbd5e1',he:'#ef4444',mo:'#fb923c',de:'#a78bfa'},NMAX={fl:2,sm:1,he:1,mo:1,de:1};

/** Colunas do menu de compra (estilo CS2): título + ids dos itens, na ordem das teclas 1–5. */

const MENU=[['Equipamento',['vest','helm','zeus']],['Pistolas',['glock','dual','p250','tec9','deagle']],['Mid-Tier',['mac10','mp7','nova','p90','negev']],['Rifles',['galil','ak47','ssg08','sg553','awp']],['Granadas',['fl','sm','he','mo','de']]];



/** info(id) → {n: nome, p: preço, ic: tipo de ícone} de qualquer arma ou item do menu. */

const info=id=>WP[id]?{n:WP[id].n,p:WP[id].p,ic:id=='zeus'?'p':WP[id].t}:{n:ITM[id][0],p:ITM[id][1],ic:ITM[id][2]};

/** Inventário padrão: só a pistola Glock, sem colete e sem granadas. É o que se recebe ao morrer. */

const dinv=()=>({pri:null,sec:'glock',ar:0,hl:0,zeus:0,nd:{fl:0,sm:0,he:0,mo:0,de:0}});

/** Cria o ESTADO GLOBAL de uma partida nova: rodada, placar, dinheiro, inventário, aba do menu, memória da IA (mem)... */

const newG=()=>({round:1,sc:[0,0],money:800,inv:dinv(),st:'buy',intro:0,timer:115,kick:0,over:null,endT:0,buyT:30,flash:0,prev:[],cb:[],bm:null,win:3,mem:{zA:0,zB:0,zM:0,agg:.5,adv:0,ps:{},tS:[0,0],rounds:0}});

/** G = estado global. G.st: 'buy' (comprando), 'play' (jogando) ou 'over' (fim de partida). */

let G=newG();

/** MODOS DE JOGO: ts = jogadores por time, win = rodadas para vencer. TS/MODE = modo atual (veja js/22-menu.js). */
const MODES={'3v3':{ts:3,win:3,n:'Clássico 3x3'},'5v5':{ts:5,win:5,n:'Competitivo 5x5'}};
let TS=3,MODE=MODES['3v3'];
