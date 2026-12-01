/* ======================================================================
   js/15-entrada.js
   ENTRADA DO JOGADOR
   Teclado, mouse, toque (joysticks, botões), auxílio de mira e mira de granada estilo Brawl Stars.
   ====================================================================== */

/** ENTRADA DO JOGADOR. K = teclas apertadas, M = mouse (posição e botão). */

const K={},M={x:480,y:300,down:0};

/** Estado do toque: tv = joystick de movimento, ta = ângulo de mira, tfire = atirando, tdef = desarmando, isT = aparelho de toque, TC = toques ativos, NA = mira de granada em andamento. */

let tv={x:0,y:0},ta=null,tfire=0,tdef=0,isT=matchMedia('(pointer:coarse)').matches?1:0,taw=0,TC={},NA=null;

// Teclado — apertar: movimento (WASD/setas), super (Espaço), armas (1/2/3), recarga (R), granadas (Q,F,G,V,C), mudo (M). No menu de compra: números, F3, F4, Enter, Esc.

addEventListener('keydown',e=>{au();const m={arrowup:'w',arrowleft:'a',arrowdown:'s',arrowright:'d'};let k=e.key.toLowerCase();k=m[k]||k;
 if(G.st=='buy'){if(/^[1-5]$/.test(k))key1(+k);else if(k=='enter')go();else if(k=='f4'){rb();e.preventDefault()}else if(k=='f3'){ab();e.preventDefault()}else if(k=='escape'){G.bm=null;renderBuy()}return}
 K[k]=1;if(k=='m')MUTE=!MUTE;
 if(G.st=='play'&&P&&!P.alive){if(k=='a')specStep(-1);else if(k=='d')specStep(1)}   // espectador: ← → / A D trocam de aliado
 if(G.st!='play'||!P||!P.alive)return;
 if(radioKey(k))return;   // rádio: Z abre, 1–6 escolhe, X microfone
 if(k==' '){useSuper();e.preventDefault()}
 if(k=='1')swap(P,P.inv.pri||P.inv.sec);if(k=='2')swap(P,P.inv.sec);if(k=='3'&&P.inv.zeus)swap(P,'zeus');
 if(k=='r')reload(P);if(k=='e'&&!(bomb.planted&&dist(P,bomb)<70))tryPickupNet(P);if(k=='escape')NA=null;const nk={q:'sm',f:'fl',g:'he',v:'mo',c:'de'}[k];if(nk)startAim(nk,k)});

// Teclado — soltar: para de andar e lança a granada que estava sendo mirada.

addEventListener('keyup',e=>{const m={arrowup:'w',arrowleft:'a',arrowdown:'s',arrowright:'d'};let k=e.key.toLowerCase();K[m[k]||k]=0;endAimKey(m[k]||k)});

/** pt(evento): converte a posição do mouse/dedo para coordenadas do canvas (960×600). */

const pt=t=>{const r=C.getBoundingClientRect();return{x:(t.clientX-r.left)*W/r.width,y:(t.clientY-r.top)*H/r.height}};

// Mouse: posição, botão (atirar) e menu de contexto desligado.

C.addEventListener('mousemove',e=>{const p=pt(e);M.x=p.x;M.y=p.y});

C.addEventListener('mousedown',e=>{au();M.down=1;const p=pt(e);M.x=p.x;M.y=p.y;
  if(G.st=='play'&&P&&!P.alive)specClick(M.x);            // espectador: clique nas laterais troca de aliado
  else if(RM.open&&radioClick(M.x,M.y))M.down=0});         // menu do rádio

addEventListener('mouseup',()=>M.down=0);

C.addEventListener('contextmenu',e=>e.preventDefault());

/** Layout dos controles de toque: FST = joystick de tiro, MJ = joystick de movimento, NL = rótulos das granadas. */

const FST={x:810,y:478,r:68},MJ={x:130,y:470,r:62},NL={he:'HE',sm:'SM',fl:'FL',mo:'MO',de:'DE'};

/** Troca para a próxima arma (toque na caixa da arma). */

function cycleW(){if(!P||!P.alive)return;const l=[P.inv.pri,P.inv.sec,P.inv.zeus&&'zeus'].filter(Boolean),i=l.indexOf(P.cur);swap(P,l[(i+1)%l.length])}

/** mbtns(): lista dos botões de toque da tela (super, recarga, arma, granadas, desarmar). */

function mbtns(){const o=[];if(!P)return o;if(RM.open&&P.alive)return radioBtns();   // menu do rádio aberto: só ele recebe toques
 o.push({x:690,y:505,r:40,lab:'SUPER',fn:useSuper,col:P.sup>=100?'#fde047':'#a78bfa',pr:P.sup/100});
 o.push({x:915,y:548,r:30,lab:'R',fn:()=>reload(P),col:'#60a5fa'});
 o.push({rect:[660,352,184,50],fn:cycleW});
 o.push({x:62,y:330,r:28,lab:'RÁDIO',fn:()=>{RM.open=true},col:'#93c5fd'});
 let y=132;for(const k of['he','sm','fl','mo','de'])if(P.inv.nd[k]>0){o.push({x:912,y,r:27,lab:NL[k],nade:k,col:NCOL[k],n:P.inv.nd[k]});y+=60}
 if(bomb.planted&&P.alive&&dist(P,bomb)<70)o.push({x:480,y:462,r:46,lab:'DESARMAR',hold:1,col:'#60a5fa'});
 const dn=P.alive?nearestDrop(P,60):null;if(dn&&!(bomb.planted&&dist(P,bomb)<70))o.push({x:480,y:410,r:36,lab:'PEGAR',fn:()=>tryPickupNet(P),col:'#fde047'});
 return o}

/** assist(ângulo): AUXÍLIO DE MIRA no celular — gruda a mira no inimigo visível mais próximo da direção. */

function assist(a){if(!P)return a;let best=null,bd=1e9;for(const o of ents)if(o.alive&&o.team!=P.team&&(o.z|0)==(P.z|0)){const d=dist(P,o);if(d>650||!los(P,o))continue;let df=Math.atan2(o.y-P.y,o.x-P.x)-a;df=Math.abs(Math.atan2(Math.sin(df),Math.cos(df)));if(df<(taw?3.2:.5)){const sc=d+df*400;if(sc<bd){bd=sc;best=o}}}return best?Math.atan2(best.y-P.y,best.x-P.x):a}

/** landPt: onde a granada vai cair (para antes de uma parede). */

function landPt(e,a,want){let d=0;const ca=Math.cos(a),sa=Math.sin(a);while(d<want&&!inW(e.x+ca*(d+8),e.y+sa*(d+8),e.z|0))d+=8;return{x:e.x+ca*d,y:e.y+sa*d}}

/** throwAt(tipo,ângulo,dist): joga a granada do jogador numa direção e distância (60–420). */

function throwAt(k,a,d){if(!P||!P.alive)return;d=Math.max(60,Math.min(420,d));if(NET.on&&NET.role=='client'){netAct('throw',{k,a,d});return}throwN(P,k,P.x+Math.cos(a)*d,P.y+Math.sin(a)*d)}

/** Toque rápido no botão da granada: joga no inimigo visível mais próximo, ou à frente. */

function autoThrow(k){let b=null,bd=1e9;for(const o of ents)if(o.alive&&o.team!=P.team&&(o.z|0)==(P.z|0)){const d=dist(P,o);if(d<430&&d<bd&&los(P,o)){bd=d;b=o}}if(b)throwN(P,k,b.x,b.y);else throwAt(k,P.ang,280)}

/** Começa a mirar a granada com o teclado (segure a tecla; solte para lançar). */

function startAim(k,key){if(NA&&NA.on)return;if(!P||!P.alive||G.st!='play'||!(P.inv.nd[k]>0))return;NA={k,key,on:true,mouse:true,off:0}}

/** Solta a tecla da granada: lança na distância do cursor (+ ajuste da roda do mouse). */

function endAimKey(key){if(NA&&NA.key==key){const k=NA.k,dx=M.x+cam.x-P.x,dy=M.y+cam.y-P.y,d=Math.hypot(dx,dy)+(NA.off||0);NA=null;if(G.st=='play'&&P.alive)throwAt(k,Math.atan2(dy,dx),d)}}

// Roda do mouse enquanto mira a granada: ajusta a distância.

addEventListener('wheel',e=>{if(NA&&NA.mouse){NA.off=(NA.off||0)-Math.sign(e.deltaY)*30;e.preventDefault()}},{passive:false});

/** tcalc2(): converte os toques ativos em movimento (tv), mira (ta) e tiro (tfire). */

function tcalc2(){tv={x:0,y:0};ta=null;tfire=0;taw=0;for(const id in TC){const t=TC[id],dx=t.cx-t.ox,dy=t.cy-t.oy,l=Math.hypot(dx,dy);
 if(t.role=='move'&&l>6){const m=Math.min(1,l/55);tv={x:dx/l*m,y:dy/l*m}}
 else if(t.role=='fire'){tfire=1;if(l>14)ta=Math.atan2(dy,dx);else{ta=P?P.ang:0;taw=1}}}}

// TOQUE — começou: botões da tela, joystick de movimento (esquerda) ou de tiro (direita).

C.addEventListener('touchstart',e=>{e.preventDefault();au();isT=1;if(G.st!='play'||!P)return;
 if(!P.alive){for(const t of e.changedTouches)specClick(pt(t).x);return}   // espectador: toque nas laterais
 for(const t of e.changedTouches){const p=pt(t);let hb=null;
  for(const b of mbtns()){const ok=b.rect?(p.x>=b.rect[0]&&p.x<=b.rect[0]+b.rect[2]&&p.y>=b.rect[1]&&p.y<=b.rect[1]+b.rect[3]):Math.hypot(p.x-b.x,p.y-b.y)<b.r+10;if(ok){hb=b;break}}
  if(hb){if(hb.nade){if(!NA)NA={k:hb.nade,id:t.identifier,ox:hb.x,oy:hb.y,cx:p.x,cy:p.y,t0:performance.now(),on:true,ang:P.ang,d:280}}
   else if(hb.hold){TC[t.identifier]={role:'def',ox:0,oy:0,cx:0,cy:0};tdef=1}
   else hb.fn();continue}
  const fs=Math.hypot(p.x-FST.x,p.y-FST.y)<FST.r+30;
  TC[t.identifier]=p.x<W*.45?{role:'move',ox:p.x,oy:p.y,cx:p.x,cy:p.y}:{role:'fire',ox:fs?FST.x:p.x,oy:fs?FST.y:p.y,cx:p.x,cy:p.y}}
 tcalc2()},{passive:false});

// TOQUE — arrastou: move os joysticks e ajusta a mira/distância da granada.

C.addEventListener('touchmove',e=>{e.preventDefault();for(const t of e.changedTouches){const p=pt(t),o=TC[t.identifier];if(o){o.cx=p.x;o.cy=p.y}
  if(NA&&NA.id==t.identifier){NA.cx=p.x;NA.cy=p.y;const dx=p.x-NA.ox,dy=p.y-NA.oy,L=Math.hypot(dx,dy);if(L>14){NA.ang=Math.atan2(dy,dx);NA.d=60+Math.min(1,(L-14)/110)*360}}}tcalc2()},{passive:false});

// TOQUE — soltou: lança a granada (arraste = mirada; toque rápido = automática).

C.addEventListener('touchend',e=>{for(const t of e.changedTouches){const o=TC[t.identifier];if(o&&o.role=='def')tdef=0;delete TC[t.identifier];
  if(NA&&NA.id==t.identifier){const L=Math.hypot(NA.cx-NA.ox,NA.cy-NA.oy),short=performance.now()-NA.t0<260,k=NA.k,a=NA.ang,d=NA.d;NA=null;if(G.st=='play'&&P.alive){if(L>14)throwAt(k,a,d);else if(short)autoThrow(k)}}}tcalc2()});

// TOQUE — cancelado pelo sistema.

C.addEventListener('touchcancel',e=>{for(const t of e.changedTouches){delete TC[t.identifier];if(NA&&NA.id==t.identifier)NA=null}tdef=0;tcalc2()});
