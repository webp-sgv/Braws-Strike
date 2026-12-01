/* ======================================================================
   js/10-granadas.js
   GRANADAS E EFEITOS (lógica)
   Lançamento, explosões de cada tipo, fumaça volumétrica (buracos de bala) e fogo do molotov.
   ====================================================================== */

/** throwN(e,tipo,x,y): lança uma granada em direção ao ponto (para na primeira parede). Alcance 60–420. */

function throwN(e,k,tx2,ty2){if(G.st!='play'||G.intro>0||!e.alive||!(e.inv.nd[k]>0))return;e.inv.nd[k]--;
 const want=Math.max(60,Math.min(420,Math.hypot(tx2-e.x,ty2-e.y))),a=Math.atan2(ty2-e.y,tx2-e.x),ca=Math.cos(a),sa=Math.sin(a);let d=0;
 while(d<want&&!inW(e.x+ca*(d+8),e.y+sa*(d+8),e.z|0))d+=8;
 NS.push({k,x:e.x,y:e.y,x0:e.x,y0:e.y,x1:e.x+ca*d,y1:e.y+sa*d,t:0,ft:d/420+.2,o:e});e.th=.45;e.thk=k;click(e,500)}

/** det(n): efeito quando a granada pousa — smoke (nuvem), flash (cega quem olha), HE (dano em área), molotov (fogo) ou decoy (sons falsos). */

function det(n){const{k,x,y,o}=n;
 if(k=='sm'){SM.push({x,y,r:135,t:11,a:0,h:[],pf:mkPuffs()});sfx({n:1,f:3000,f2:400,d:.4,v:.3,x,y})}
 else if(k=='fl'){FX.push({x,y,t:.5,k:'f'});sfx({t:'sine',f:2800,f2:2800,d:.5,v:.2,x,y});for(const e of ents)if(e.alive){const d=Math.hypot(e.x-x,e.y-y);if(d<560&&los({x,y,z:o.z|0},e)&&!(e.team==o.team&&!o.pl)){const df=Math.atan2(y-e.y,x-e.x)-e.ang;if(Math.abs(Math.atan2(Math.sin(df),Math.cos(df)))<1.7){e.bl=Math.max(e.bl,.8+2.8*(1-d/560));if(e.pl)G.flash=e.bl}}}}
 else if(k=='he'){FX.push({x,y,t:.5,k:'x',R:160});sfx({n:1,f:900,f2:40,d:.8,v:.7,x,y});for(const e of ents)if(e.alive&&e.team!=o.team){const d=Math.hypot(e.x-x,e.y-y);if(d<160&&los({x,y,z:o.z|0},e))hurt(e,15+90*(1-d/160),o)}}
 else if(k=='mo'){FIRES.push({x,y,r:95,t:7,o,a:0,bl:Array.from({length:9},(_,i)=>({a:i*.7+Math.random(),d:Math.random(),s:.35+Math.random()*.3,p:Math.random()*6}))});sfx({n:1,f:1500,f2:200,d:.5,v:.4,x,y})}
 else DEC.push({x,y,t:4,c:0})}

/** Cria as 'bolas de fumaça' que formam a nuvem volumétrica. */

function mkPuffs(){const p=[];for(let i=0;i<46;i++)p.push({a:Math.random()*6.28,d:Math.sqrt(Math.random()),sp:(Math.random()-.5)*.5,sz:.28+Math.random()*.3,ph:Math.random()*6.28});return p}

/** smR(s): raio atual da fumaça (cresce no início e some no fim). */

function smR(s){const g=Math.min(1,(s.a||0)/1.1),e=1-Math.pow(1-g,3);return s.r*e*Math.min(1,s.t/1.6)}

/** inHole(s,x,y): o ponto está num buraco aberto por tiros na fumaça? (dá para ver por ali) */

function inHole(s,x,y){for(const h of s.h){const r=h.r*Math.min(1,h.t/1.2);if((x-h.x)**2+(y-h.y)**2<r*r)return 1}return 0}

/** fireFx: cria partículas de chama/fumaça/faíscas do molotov a cada frame. */

function fireFx(f,dt){const it=Math.min(1,f.a/.5)*Math.min(1,f.t/1.2),fr=f.r*Math.min(1,.35+f.a/.6);f.sp=(f.sp||0)+it*dt*95;
 while(f.sp>=1&&FP.length<700){f.sp--;const b=f.bl[Math.random()*f.bl.length|0],a=Math.random()*6.28,d=Math.random()*b.s*fr,x=f.x+Math.cos(b.a)*b.d*fr*.7+Math.cos(a)*d,y=f.y+Math.sin(b.a)*b.d*fr*.7+Math.sin(a)*d*.8,r=Math.random();
  FP.push(r<.62?{x,y,vx:(Math.random()-.5)*16,vy:-(35+Math.random()*55),l:.45+Math.random()*.5,t:0,s:9+Math.random()*13,k:0}:r<.85?{x,y:y-6,vx:(Math.random()-.5)*20,vy:-(25+Math.random()*30),l:1+Math.random()*.9,t:0,s:10+Math.random()*10,k:1}:{x,y,vx:(Math.random()-.5)*60,vy:-(60+Math.random()*90),l:.5+Math.random()*.6,t:0,s:2+Math.random()*2,k:2})}}
