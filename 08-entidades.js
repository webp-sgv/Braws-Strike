/* ======================================================================
   js/08-entidades.js
   PERSONAGENS E ARMAS
   Criação dos personagens (jogador e bots), equipamento, spawn, tiro, recarga e dano.
   ====================================================================== */

/** LISTAS DO MUNDO: ents = personagens, B = balas, SM = fumaças, FX = efeitos, feedL = mortes, NS = granadas voando, FIRES = fogos, DEC = decoys, bomb = bomba, P = jogador. */

let ents=[],B=[],SM=[],FX=[],feedL=[],NS=[],FIRES=[],DEC=[],bomb={},P=null;

/** Velocidade de movimento do personagem (depende da arma e do super). */

const spd=e=>BASE*e.w.spd*(e.buf>0?1.2:1);

/** mk(time,x,y): cria um personagem (time 0 = CT, 1 = T). */

function mk(team,x,y){return{team,x,y,hp:100,mhp:100,ar:0,ang:team?Math.PI*.8:-.6,cd:0,sup:0,buf:0,bl:0,r:14,alive:1,react:0,tg:0,sd:1,sdt:0,rl:0,inv:dinv(),am:{},cur:'glock',w:WP.glock}}

/** equip(e): põe a arma do inventário na mão e enche o pente de todas as armas. */

function equip(e){const v=e.inv;e.am={};for(const id of[v.pri,v.sec,v.zeus&&'zeus'])if(id)e.am[id]=WP[id].mag;e.cur=v.pri||v.sec;e.w=WP[e.cur];e.rl=0}

/** Sorteia o equipamento de um bot conforme a rodada (rodada 1 só pistola; depois SMGs, rifles, colete, granadas). */

function botLoad(e){const r=G.round,v=dinv(),x=Math.random();v.sec=R(['glock','p250','tec9','dual']);
 if(r>=3&&x<.7)v.pri=R(['galil','ak47','ak47','sg553','ssg08','awp']);else if((r>=2&&x<.55)||r>=3)v.pri=R(['mac10','mp7','nova','p90','negev']);
 if(r>=2&&Math.random()<.7)v.ar=100;if(r>=2){const n=v.nd;if(Math.random()<.65)n.sm=1;if(Math.random()<.6)n.fl=Math.random()<.4?2:1;if(Math.random()<.4)n.he=1;if(Math.random()<.4)n.mo=1}e.inv=v;e.ar=v.ar;equip(e)}

/** Prepara uma rodada: limpa o mundo e coloca CADA personagem num spawn fixo do mapa, sorteando quem ocupa cada ponto. */

function spawn(){
 B=[];SM=[];FX=[];FIRES=[];FP=[];DEC=[];NS=[];DROPS=[];feedL=[];bomb={planted:0,t:0,prog:0,def:0,x:SITES[0].x,y:SITES[0].y};
 // Quem joga: offline = você (CT) + bots; online = jogadores da sala (roster) + bots nas vagas vazias
 const roster=NET.on?NET.roster:[{id:'local',team:0,name:'Você'}];
 const pts=[shuf(SPC),shuf(SPT)];ents=[];P=null;
 // Sorteia quem ocupa cada spawn FIXO do mapa (TS personagens por time)
 for(let team=0;team<2;team++){
  const hum=roster.filter(r=>r.team===team).slice(0,TS);
  for(let i=0;i<TS;i++){
   const p=pts[team][i%pts[team].length],e=mk(team,p[0],p[1]);unstick(e);
   const r=hum[i];
   if(r){e.hu=1;e.name=r.name;e.sid=r.id;
    if(r.id===NET.myId||r.id==='local'){e.pl=1;P=e;e.inv=G.inv;e.ar=G.inv.ar;e.name='Você'}
    else{const pe=NET.peers[r.id];e.peer=pe;e.inv=pe.inv;e.ar=pe.inv.ar;pe.team=team}
    equip(e)}
   ents.push(e)}}
 if(!P)P=ents[0];
 ents.forEach((e,i)=>e.id=i);
 // nomes dos bots (aliados = mesmo time do jogador local) e equipamento deles
 const cnt=[0,0];ents.forEach(e=>{if(!e.hu){const ally=e.team==P.team;e.name=(ally?'Aliado ':'Inimigo ')+(++cnt[ally?0:1]);botLoad(e)}});
 const Ts=ents.filter(e=>e.team==1);Ts[Math.random()*Ts.length|0].hasBomb=1;
 // Reinicia o tempo, sorteia o site do ataque e monta os planos da IA
 G.timer=115;G.tsite=R(SITES);G.over=null;G.flash=0;G.cb=[];G.order=null;SPEC=0;RM.open=false;RADIOF.length=0;INT=[[],[]];G.time=0;G.go=0;G.rt=0;planT();planCT()}

/** Troca a arma da mão (teclas 1, 2, 3). */

function swap(e,id){if(NET.on&&NET.role=='client'&&e===P){netAct('swap',{id});return}if(!id||e.am[id]===undefined||e.cur==id)return;e.cur=id;e.w=WP[id];e.rl=0;e.cd=.35;click(e,300)}

/** Inicia a recarga da arma atual. */

function reload(e){if(NET.on&&NET.role=='client'&&e===P){netAct('reload');return}if(!e||!e.alive||e.rl>0||e.am[e.cur]>=e.w.mag)return;e.rl=e.w.rl;click(e,200)}

/** fire(e,err): dispara a arma — consome munição, toca o som e cria as balas (com espalhamento). */

function fire(e,err=0){const w=e.w;if(e.rl>0||e.am[e.cur]<=0)return;e.cd=w.rate*(e.buf>0?.7:1);e.am[e.cur]--;hear(e,1000);
 // Sons por tipo de arma
 const S={p:[2200,300,.1,.3],s:[2600,400,.08,.28],g:[1400,70,.28,.55],r:[2000,200,.15,.4],k:[1800,80,.4,.55],h:[1800,200,.1,.35]}[w.t];
 if(w.id=='zeus')sfx({t:'sawtooth',f:1800,f2:200,d:.3,v:.5,x:e.x,y:e.y});else sfx({n:1,f:S[0],f2:S[1],d:S[2],v:S[3],x:e.x,y:e.y});
 // Cria as balas (escopeta cria várias)
 for(let i=0;i<w.pel;i++){const a=e.ang+(Math.random()-.5)*w.spr*2+(Math.random()-.5)*err;
  B.push({x:e.x+Math.cos(e.ang)*(w.len+8),y:e.y+Math.sin(e.ang)*(w.len+8),vx:Math.cos(a)*w.bs,vy:Math.sin(a)*w.bs,dmg:w.dmg,team:e.team,life:w.life,o:e,h:[],z:e.z|0,sn:w.t=='k'||w.id=='zeus'})}
 if(e.pl)G.kick=Math.min(1,w.dmg/30+.2);if(e.am[e.cur]<=0)reload(e)}

/** hurt(t,d,o): o alvo t recebe dano d do atirador o — colete absorve metade, mostra números e faíscas, gera a morte e avisa a IA. */

function hurt(t,d,o){if(t.buf>0)d*=.5;if(t.ar>0){const a=Math.min(t.ar,d*.5);t.ar-=a;d-=a}
 if(o&&o.pl)sfx({t:'triangle',f:1000,f2:700,d:.06,v:.25});else if(t.pl)sfx({t:'sawtooth',f:200,f2:90,d:.12,v:.35});
 t.hp-=d;if(o){o.sup=Math.min(100,o.sup+d*.5);if(t.team!=o.team)t.hf={x:o.x,y:o.y,t:G.time}}
 FX.push({x:t.x,y:t.y-10,txt:Math.round(d),t:.6,k:'n'});for(let i=0;i<6;i++)FX.push({x:t.x,y:t.y,vx:(Math.random()-.5)*300,vy:(Math.random()-.5)*300,t:.35,k:'p',c:t.team?'#fbbf24':'#60a5fa'});
 if(t.hp<=0&&t.alive){t.alive=0;sfx({n:1,f:500,f2:60,d:.35,v:.4,x:t.x,y:t.y});for(let i=0;i<16;i++)FX.push({x:t.x,y:t.y,vx:(Math.random()-.5)*420,vy:(Math.random()-.5)*420,t:.5,k:'p',c:i%2?'#fff':t.team?'#f59e0b':'#3b82f6'});
  feedL.unshift({t:5,s:o.name+' eliminou '+t.name+' ('+o.w.n+')'});addMoney(o,300);dropLoot(t);inf(t.team,o.x,o.y,o.id,1);for(const L of INT){const i=L.findIndex(v=>v.id==t.id);if(i>=0)L.splice(i,1)}}}
