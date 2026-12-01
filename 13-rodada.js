/* ======================================================================
   js/13-rodada.js
   RODADA E LOOP DE JOGO
   update(dt) roda a cada frame; também fim de rodada, próxima rodada, reinício e super.
   ====================================================================== */

/** end(vencedor,msg): encerra a rodada, soma placar e dinheiro e chama o aprendizado. */

function end(w,msg){if(G.over)return;G.over={w,msg,note:G.read};G.endT=2.6;learn(w);G.sc[w]++;endMoney(w)}

/** endMoney(w): dinheiro de fim de rodada — time vencedor 3250, perdedor 1900 (vale para você e para os jogadores online). */
function endMoney(w){G.money+=(P.team==w?3250:1900);for(const id in NET.peers)NET.peers[id].money+=(NET.peers[id].team==w?3250:1900)}
/** addMoney(e,n): dá dinheiro ao jogador humano e (você ou um jogador online). Bots não têm dinheiro. */
function addMoney(e,n){if(!e)return;if(e.pl)G.money+=n;else if(e.peer)e.peer.money+=n}

/** ENTRADA DE UM JOGADOR HUMANO — {mx,my: direção -1..1, ang: mira, fire, def}. O jogador local monta isso do teclado/mouse/toque
 *  (localInp); jogadores online mandam o mesmo formato pela rede. */
const IDLE={mx:0,my:0,ang:null,fire:false,def:false};
function localInp(){
  let mx=(K.d||0)-(K.a||0)+tv.x,my=(K.s||0)-(K.w||0)+tv.y,ang=P.ang;
  if(ta!==null)ang=assist(ta);else if(!isT)ang=Math.atan2(M.y+cam.y-P.y,M.x+cam.x-P.x);
  return{mx,my,ang,fire:!!(M.down||tfire),def:!!(K.e||tdef)};
}
/** humanControl(e,inp,dt): move, mira e atira o personagem de um humano. Armas semi-automáticas (pistolas, escopeta, snipers)
 *  dão UM tiro por clique/toque: é preciso soltar e apertar de novo. */
function humanControl(e,i,dt){
  let dx=i.mx||0,dy=i.my||0;const l=Math.hypot(dx,dy);if(l>1){dx/=l;dy/=l}
  mv(e,dx*spd(e)*dt,dy*spd(e)*dt);
  if(i.ang!=null)e.ang=i.ang;
  const want=!!i.fire;
  if(want&&e.cd<=0&&(!e.w.semi||!e.held))fire(e);
  e.held=want;
}

/** update(dt): ATUALIZA O JOGO a cada frame (dt = segundos). Compra → jogador → bots → balas → granadas → bomba → fim de rodada. */

function update(dt){
 // FASE DE COMPRA: conta o tempo; quando zera, a rodada começa sozinha.
 if(G.st=='buy'){G.buyT-=dt;const b=$('bt');if(b)b.textContent='00:'+String(Math.max(0,Math.ceil(G.buyT))).padStart(2,'0');if(G.buyT<=0)go();return}
 // Daqui para baixo só roda durante a partida.
 if(G.st!='play')return;
 // Efeitos visuais temporários (números de dano, partículas) e feed de mortes.
 for(const f of FX)f.t-=dt;FX=FX.filter(f=>f.t>0);for(const f of feedL)f.t-=dt;feedL=feedL.filter(f=>f.t>0);
 G.kick=Math.max(0,G.kick-dt*5);G.flash=Math.max(0,G.flash-dt);
 // Contagem inicial da rodada (tudo parado).
 if(G.intro>0){G.intro-=dt;return}
 // Rodada acabou: espera um pouco e vai para a próxima ou para a tela final.
 if(G.over){G.endT-=dt;if(G.endT<=0)showEnd();return}
 // Tempo da rodada e limpeza de informações antigas da IA.
 G.time+=dt;for(const L of INT)for(let i=L.length-1;i>=0;i--)if(G.time-L[i].t>10)L.splice(i,1);
 // APRENDIZADO: mede onde o jogador fica (sites A/B, meio) e o quão agressivo ele é.
 if(P.alive&&P.team==0&&!NET.on){const m=G.mem;if(dist(P,{x:CTC[0],y:CTC[1]})>260){if(dist(P,SITES[0])<650)m.zA+=dt;if(dist(P,SITES[1])<650)m.zB+=dt;if(P.x>MIDBOX[0]&&P.x<MIDBOX[2]&&P.y>MIDBOX[1]&&P.y<MIDBOX[3])m.zM+=dt}if(G.time<30)m.adv=Math.max(m.adv,Math.hypot(P.x-CTC[0],P.y-CTC[1]))}
 for(const h of ents)if(h.alive&&h.hu)for(const o of ents)if(o.alive&&o.team!=h.team&&dist(h,o)<680&&los(h,o))inf(h.team,o.x,o.y,o.id,1);
 // CONTROLE DO JOGADOR: movimento, mira e tiro.
 // Libera a execução dos terroristas quando todos chegaram à posição de espera.
 if(G.plan.n=='exec'&&!G.go){const Ts=ents.filter(o=>o.alive&&o.team==1);if(!Ts.length||Ts.every(o=>o.stg||o.wi>1)||G.time>40)G.go=1}
 for(const e of ents)if(e.alive&&e.hu)humanControl(e,e.pl?localInp():(e.inp||IDLE),dt);
 // PARA CADA PERSONAGEM: recargas, animação, passos (som) e IA dos bots.
 for(const e of ents){if(!e.alive)continue;e.cd-=dt;e.buf-=dt;if(e.th>0)e.th-=dt;if(e.bt>0)e.bt-=dt;if(e.bl>0)e.bl-=dt;if(!e.hu)ai(e,dt);
  if(e.rl>0){e.rl-=dt;if(e.rl<=0){e.am[e.cur]=e.w.mag;click(e,320)}}
  const md=Math.hypot(e.x-(e.lx??e.x),e.y-(e.ly??e.y));e.lx=e.x;e.ly=e.y;e.sa=(e.sa||0)+md;e.ph=(e.ph||0)+md*.1;e.mv=md/Math.max(dt,.001);if(e.sa>40){e.sa=0;hear(e,560);sfx({n:1,f:700,f2:200,d:.07,v:e.pl?.12:.25,x:e.x,y:e.y})}}
 // Granadas em voo.
 for(let i=NS.length-1;i>=0;i--){const n=NS[i];n.t+=dt;const u=Math.min(1,n.t/n.ft);n.x=n.x0+(n.x1-n.x0)*u;n.y=n.y0+(n.y1-n.y0)*u;if(u>=1){det(n);NS.splice(i,1)}}
 // BALAS: avançam em passos curtos, batem em paredes/inimigos e abrem buracos na fumaça.
 for(let i=B.length-1;i>=0;i--){const b=B[i],n=Math.ceil(Math.hypot(b.vx,b.vy)*dt/8);let dead=0;
  for(let j=0;j<n&&!dead;j++){b.x+=b.vx*dt/n;b.y+=b.vy*dt/n;if(inW(b.x,b.y,b.z)){dead=1;break}for(const s of SM){const rr=smR(s);if((b.x-s.x)**2+(b.y-s.y)**2<rr*rr){const L=s.h,la=L[L.length-1];if(!la||(la.x-b.x)**2+(la.y-b.y)**2>36){L.push({x:b.x,y:b.y,r:24,t:3});if(L.length>260)L.shift()}}}
   for(const e of ents)if(e.alive&&e.team!=b.team&&(e.z|0)==b.z&&!b.h.includes(e)&&(e.x-b.x)**2+(e.y-b.y)**2<e.r*e.r+16){b.h.push(e);hurt(e,b.dmg,b.o);dead=1;break}}
  b.life-=dt;if(dead||b.life<=0)B.splice(i,1)}
 // Fogo do molotov (dano contínuo), decoys e fumaças.
 for(const f of FIRES){f.t-=dt;f.a=(f.a||0)+dt;fireFx(f,dt);for(const e of ents)if(e.alive&&e.team!=f.o.team&&(e.z|0)==(f.o.z|0)&&Math.hypot(e.x-f.x,e.y-f.y)<f.r*Math.min(1,.35+f.a/.6)){e.bt=.5;e.bn=(e.bn||0)+22*dt;if(e.bn>=5){e.bn-=5;hurt(e,5,f.o)}}}FIRES=FIRES.filter(f=>f.t>0);for(const p of FP){p.t+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=.98;if(p.k==1)p.s+=dt*8}FP=FP.filter(p=>p.t<p.l);
 for(const d of DEC){d.t-=dt;d.c-=dt;if(d.c<=0){d.c=.15+Math.random()*.25;sfx({n:1,f:2200,f2:300,d:.1,v:.35,x:d.x,y:d.y})}}DEC=DEC.filter(d=>d.t>0);
 for(const s of SM){s.t-=dt;s.a=(s.a||0)+dt;for(const h of s.h)h.t-=dt;s.h=s.h.filter(h=>h.t>0)}SM=SM.filter(s=>s.t>0);
 for(const d of DROPS)d.t+=dt;
 const al=t=>ents.filter(e=>e.alive&&e.team==t);
 // BOMBA — antes de plantar: o portador planta no site (3s sem inimigo à vista).
 if(!bomb.planted){
  let c=ents.find(e=>e.alive&&e.team==1&&e.hasBomb);if(!c){c=al(1)[0];if(c)c.hasBomb=1}
  const ps=c&&SITES.find(s=>dist(c,s)<s.r);
  if(c&&ps&&!c.tg){bomb.prog+=dt;if(bomb.prog>=3){bomb.x=ps.x;bomb.y=ps.y;bomb.site=ps.n;bomb.planted=1;bomb.t=30;sfx({t:'square',f:600,f2:900,d:.25,v:.35});c.hasBomb=0;feedL.unshift({t:5,s:'Bomba plantada no site '+bomb.site})}}else bomb.prog=Math.max(0,bomb.prog-dt);
  G.timer-=dt;
 }else{
  // BOMBA — plantada: contagem, bipes e desarme (4s segurando perto dela).
  bomb.t-=dt;bomb.bp=(bomb.bp||0)-dt;if(bomb.bp<=0){bomb.bp=bomb.t<8?.25:bomb.t<15?.5:1;sfx({t:'sine',f:1500,f2:1500,d:.09,v:.3})}
  let d=0;for(const e of al(0))if(dist(e,bomb)<42&&(e.hu?(e.pl?(K.e||tdef):(e.inp&&e.inp.def)):!e.tg))d=1;
  bomb.def=d?bomb.def+dt:0;
  if(bomb.def>=4){sfx({t:'triangle',f:500,f2:1200,d:.4,v:.4});end(0,'Bomba desarmada!')}
  else if(bomb.t<=0){FX.push({x:bomb.x,y:bomb.y,t:1,k:'x'});sfx({n:1,f:900,f2:40,d:1.3,v:.9});end(1,'A bomba explodiu!')}}
 // FIM DE RODADA: eliminação total, bomba explodiu/desarmada ou tempo esgotado.
 if(!G.over){const a0=al(0).length,a1=al(1).length;
  if(!a0)end(1,'Contra-terroristas eliminados');
  else if(!a1&&!bomb.planted)end(0,'Terroristas eliminados');
  else if(G.timer<=0&&!bomb.planted)end(0,'Tempo esgotado: defesa vence')}}

/** Fim de rodada: mostra a tela final se alguém chegou a 3, senão prepara a próxima (mantém o equipamento se você sobreviveu). */

function showEnd(){
 if(G.sc[0]>=G.win||G.sc[1]>=G.win){const v=G.sc[P.team]>=G.win;G.st='over';
  ov(`<div class=pn><h1>${v?'Vitória!':'Derrota'}</h1><p class=sub>Placar final: CT ${G.sc[0]} x ${G.sc[1]} T</p><p>${NET.on?'':'<button class=go onclick="restart()">Jogar de novo</button> '}<button class=bt onclick="toMenu()">Menu principal</button></p></div>`)}
 else{keepGear();G.round++;spawn();buy()}}

/** keepGear(): quem sobreviveu mantém o equipamento (e o colete); quem morreu volta à pistola inicial. */
function keepGear(){
 if(P.alive)G.inv.ar=P.ar;else G.inv=dinv();G.prev=G.cb;
 for(const e of ents)if(e.hu&&e.peer){if(e.alive)e.peer.inv.ar=e.ar;else e.peer.inv=dinv();e.peer.prev=e.peer.cb;e.peer.cb=[]}
}

/** Recomeça a partida (mantém o que a IA aprendeu sobre você). */

function restart(){const m=G.mem;G=newG();G.mem=m;G.win=MODE.win;G.mode=MODE===MODES['5v5']?'5v5':'3v3';spawn();buy()}

/** Usa o SUPER (barra roxa): 3s de dano reduzido e atirar mais rápido. */

function useSuper(e){e=e||P;if(NET.on&&NET.role=='client'&&e===P){netAct('super');return}if(G.st=='play'&&e.alive&&e.sup>=100){e.sup=0;e.buf=3;sfx({t:'sawtooth',f:200,f2:900,d:.35,v:.3})}}
