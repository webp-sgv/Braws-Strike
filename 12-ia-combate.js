/* ======================================================================
   js/12-ia-combate.js
   IA — COMBATE INDIVIDUAL
   Como cada bot enxerga, reage, se movimenta e atira (comportamento de jogador real).
   ====================================================================== */

/** turnTo(e,ang,taxa): gira suavemente o personagem em direção a um ângulo e retorna a diferença. */

function turnTo(e,w,r){let d=w-e.ang;d=Math.atan2(Math.sin(d),Math.cos(d));e.ang+=d*Math.min(1,r);return d}

/** combat(e,alvo,dist,dt): comportamento de LUTA — reação humana, strafe/parar/avançar/recuar, rajadas e spray. */

function combat(e,tg,bd,dt){
 // pd = distância ideal de luta de acordo com a arma.
 const w=e.w,rng=w.bs*w.life,eff=Math.min(560,rng*.55),pd=Math.min(eff,{g:130,s:210,p:250,h:300,r:320,k:480}[w.t]||300),ang=Math.atan2(tg.y-e.y,tg.x-e.x);
 e.sk2=e.sk2||{rt:.15+Math.random()*.17,acc:.03+Math.random()*.04};e.ag=e.ag||(.45+Math.random()*.55);
 // Já sabia que o inimigo estava ali? Então reage mais rápido (pré-mira).
 if(!e.seenT){e.seenT=1;e.pre=INT[e.team].some(v=>v.id==tg.id&&G.time-v.t<8)}
 e.react=(e.react||0)+dt;
 // Tempo de reação humano: só atira depois dele.
 const rt=e.sk2.rt*(e.pre?.45:1),ready=e.react>rt,df=turnTo(e,ang,dt*(ready?15:5)),off=e.team==1?!bomb.planted:((bomb.planted&&G.rt)||ordAggr(e)>0),low=e.hp<35,hold=ordAggr(e)<0;
 e.mt2=(e.mt2||0)-dt;
 // Escolhe um micro-movimento: lateral, parar para atirar, avançar ou recuar.
 if(e.mt2<=0){const r=Math.random();let st;
  if(low&&r<.6)st='back';
  else if(bd>pd*1.35)st=(off||(e.ag>.7&&!hold))?(r<.7?'close':'strafe'):(r<.5?'stop':'strafe');
  else if(bd<pd*.55)st=r<.5?'strafe':r<.75?'back':'stop';
  else st=r<.45?'strafe':r<.75?'stop':(off&&r<.9?'close':'strafe');
  e.ms=st;e.mt2=.22+Math.random()*.45;e.sd=Math.random()<.5?-1:1}
 // Converte o movimento escolhido em direção.
 const c=Math.cos(ang),s=Math.sin(ang);let ux=0,uy=0,mul=0;
 if(ready){if(e.ms=='strafe'){ux=-s*e.sd;uy=c*e.sd;mul=.8}else if(e.ms=='close'){ux=c*.8-s*e.sd*.4;uy=s*.8+c*e.sd*.4;mul=.9}else if(e.ms=='back'){ux=-c*.7-s*e.sd*.5;uy=-s*.7+c*e.sd*.5;mul=.75}}
 drive(e,ux,uy,spd(e)*mul,dt);
 e.sp=Math.max(0,(e.sp||0)-dt*1.6);
 // Atira em rajadas curtas; a mira piora ao se mover e no spray.
 if(ready&&e.cd<=0&&Math.abs(df)<.2){
  if((e.bp||0)>0)e.bp-=dt;
  else{const err=e.sk2.acc*(mul>0?2.2:1)+e.sp*.08+bd/9000;fire(e,err);e.sp=Math.min(1,e.sp+(w.t=='k'?0:.14));e.bc=(e.bc||0)+1;
   const lim=w.t=='r'?4+(Math.random()*3|0):(w.t=='s'||w.t=='h')?8:1;if(e.bc>=lim){e.bc=0;e.bp=w.t=='k'?0:.12+Math.random()*.22}
   if(w.t=='k'){e.ms='back';e.mt2=.45}}}}

/** ai(e,dt): cérebro do bot a cada frame — vê inimigos, luta (combat) ou segue a estratégia (strat). */

function ai(e,dt){
 if(e.bl>0){e.tg=0;e.ang+=dt*2;drive(e,0,0,0,dt);return}
 let tg=null,bd=1e9;for(const o of ents)if(o.alive&&o.team!=e.team&&(o.z|0)==(e.z|0)){const d=dist(e,o);if(d<650&&d<bd&&los(e,o)){bd=d;tg=o}}
 e.tg=tg?1:0;e.ut=(e.ut||0)-dt;
 if(tg){combat(e,tg,bd,dt);inf(e.team,tg.x,tg.y,tg.id,1);
  if(e.ut<=0){const nd=e.inv.nd;if(nd.fl>0&&bd>170&&bd<450&&tg.bl<=0){throwN(e,'fl',tg.x,tg.y);e.ut=3}else if(nd.he>0&&bd>260){throwN(e,'he',tg.x,tg.y);e.ut=5}}
  if(e.sup>=100&&bd<360){e.sup=0;e.buf=3}
 }else{e.seenT=0;e.react=0;
  if(e.am[e.cur]<e.w.mag*.5)reload(e);
  if(e.hf&&G.time-e.hf.t<.7){const a=Math.atan2(e.hf.y-e.y,e.hf.x-e.x);turnTo(e,a,dt*9);drive(e,-Math.sin(a)*(e.sd||1),Math.cos(a)*(e.sd||1),spd(e)*.8,dt)}
  else if(botPickup(e,dt)){}else{strat(e,dt);const s=INT[e.team].find(v=>!v.sure&&G.time-v.t<1.2&&dist(v,e)<520&&(v.z|0)==(e.z|0));if(s)turnTo(e,Math.atan2(s.y-e.y,s.x-e.x),dt*5)}}}
