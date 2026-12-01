/* ======================================================================
   js/21-multiplayer.js
   MULTIPLAYER ONLINE (Socket.io)
   Arquitetura: o servidor (server/server.js) só cuida das SALAS e repassa mensagens.
   Quem calcula o jogo é o navegador do DONO DA SALA (o "host"): ele roda update() normalmente
   (inclusive os bots) e manda "fotos" do estado (snapshots) ~20x por segundo.
   Os outros jogadores (clientes) mandam só a ENTRADA (andar, mirar, atirar, ações) e desenham o que recebem.
     host    → clientes : 'h2c' {t:'snap', d:{...}}
     cliente → host     : 'c2h' {t:'in'|'act'|'buy'|'rebuy'|'auto', d:{...}}
   NET guarda o estado da conexão. Vagas sem humano são preenchidas por bots.
   ====================================================================== */

/** NET: on (online?), role ('host'|'client'), sock, myId, roster [{id,name,team}], peers {id→{inv,money,cb,prev,team}},
 *  lobby (estado da sala), ready (cliente recebeu o 1º snapshot), emap (id→entidade no cliente), ev (eventos do host). */
const NET={on:false,role:null,sock:null,myId:null,roster:[],peers:{},hostId:null,lobby:null,url:'',err:'',ready:false,emap:{},ev:[],snapT:0,inpT:0,latch:0,buySig:'',nid:1};

const r1=v=>Math.round(v*10)/10;

/* ---------- conexão e lobby ---------- */

/** Carrega o cliente do socket.io servido pelo próprio servidor e conecta. */
function netConnect(url,ok,fail){
  NET.url=url;
  const go=()=>{
    try{
      const s=io(url,{transports:['websocket','polling']});NET.sock=s;
      s.on('connect',()=>{NET.myId=s.id;if(ok){const f=ok;ok=null;f()}});
      s.on('connect_error',()=>{if(fail){const f=fail;fail=null;f('Não consegui conectar em '+url)}});
      s.on('disconnect',()=>{if(NET.on||NET.lobby)netLost('Conexão com o servidor perdida.')});
      s.on('lobby:state',st=>{NET.lobby=st;if(typeof renderNetUI=='function')renderNetUI()});
      s.on('lobby:error',m=>{NET.err=m;if(typeof renderNetUI=='function')renderNetUI()});
      s.on('match:start',startOnline);
      s.on('room:closed',()=>netLost('O dono da sala saiu. A partida terminou.'));
      s.on('h2c',m=>{if(NET.role=='client')clientMsg(m)});
      s.on('c2h',m=>{if(NET.role=='host')hostMsg(m)});
      s.on('peer:left',p=>{if(NET.role=='host')peerLeft(p.id)});
    }catch(e){if(fail)fail('Erro ao iniciar o socket.io: '+e.message)}
  };
  if(typeof io!=='undefined')return go();
  const sc=document.createElement('script');sc.src=url.replace(/\/$/,'')+'/socket.io/socket.io.js';
  sc.onload=go;sc.onerror=()=>{if(fail)fail('Servidor não encontrado em '+url+'. Rode "npm start" na pasta do jogo e abra o endereço do servidor.')};
  document.body.appendChild(sc);
}
/** Sai da sala/partida e desconecta. */
function netLeave(){try{if(NET.sock){NET.sock.emit('lobby:leave');NET.sock.disconnect()}}catch(e){}NET.sock=null;NET.on=false;NET.role=null;NET.lobby=null;NET.ready=false;NET.peers={};NET.roster=[];NET.emap={};NET.ev=[]}
/** Perdeu a conexão / sala fechada: volta ao menu avisando. */
function netLost(msg){netLeave();NET.err=msg;if(typeof toMenu=='function')toMenu(msg)}

/* ---------- início da partida online ---------- */

/** match:start do servidor → monta o mapa e a partida (host simula, clientes esperam o snapshot). */
function startOnline(d){
  NET.on=true;NET.hostId=d.host;NET.role=d.host===NET.myId?'host':'client';NET.roster=d.roster;NET.ready=false;NET.emap={};NET.ev=[];
  TS=d.ts;MODE=d.ts==5?MODES['5v5']:MODES['3v3'];
  applyMap(d.mapData);
  const m=G.mem;G=newG();G.mem=m;G.win=MODE.win;G.mode='online';
  if(NET.role=='host'){
    NET.peers={};for(const r of d.roster)if(r.id!==NET.myId)NET.peers[r.id]={inv:dinv(),money:800,cb:[],prev:[],team:r.team,name:r.name};
    spawn();buy();NET.ready=true;
  }else{
    ents=[];P=null;G.st='wait';
    ov('<div class=pn><h1>Conectando…</h1><p class=sub>Aguardando o host iniciar a partida.</p></div>');
  }
}

/* ---------- HOST ---------- */

/** Host: mensagem de um cliente (entrada, ação, compra). */
function hostMsg(m){
  const e=ents.find(x=>x.sid===m.from),pe=NET.peers[m.from];if(!e||!pe)return;
  const d=m.d||{};
  if(m.t=='in'){e.inp={mx:+d.mx||0,my:+d.my||0,ang:d.ang==null?null:+d.ang,fire:!!d.fire,def:!!d.def}}
  else if(m.t=='buy'&&G.st=='buy'){buyFor(pe,e,d.id)}
  else if(m.t=='rebuy'&&G.st=='buy'){for(const id of pe.prev)buyFor(pe,e,id)}
  else if(m.t=='auto'&&G.st=='buy'){autoFor(pe,e)}
  else if(m.t=='act'&&G.st=='play'&&e.alive){
    if(d.act=='swap')swap(e,d.id);
    else if(d.act=='reload')reload(e);
    else if(d.act=='super')useSuper(e);
    else if(d.act=='pick')tryPickup(e);
    else if(d.act=='throw'&&NMAX[d.k]){const dd=Math.max(60,Math.min(420,+d.d||200)),an=+d.a||0;throwN(e,d.k,e.x+Math.cos(an)*dd,e.y+Math.sin(an)*dd)}
  }
}
/** Jogador saiu no meio da partida: o personagem vira bot (mantém o equipamento). */
function peerLeft(id){const e=ents.find(x=>x.sid===id);if(e){e.hu=0;e.peer=null;e.sid=null;e.name='Bot';e.inp=null}delete NET.peers[id];NET.roster=NET.roster.filter(r=>r.id!==id)}

/** Host grava os sons para os clientes ouvirem (sfx é chamado por todo o jogo). */
const _sfx=sfx;
sfx=function(o){if(NET.on&&NET.role=='host'&&NET.ev.length<80)NET.ev.push({k:'s',o});return _sfx(o)};

/** netSnap(): "foto" do estado do jogo enviada aos clientes (valores arredondados para economizar banda). */
function netSnap(){
  const ev=NET.ev.splice(0);
  for(const f of FX)if(!f.ns){f.ns=1;ev.push({k:'f',f:{x:f.x,y:f.y,txt:f.txt,t:f.t,k:f.k,vx:f.vx,vy:f.vy,c:f.c,R:f.R}})}
  for(const f of feedL)if(!f.ns){f.ns=1;ev.push({k:'m',s:f.s})}
  return {r:G.round,sc:G.sc,st:G.st,in:r1(G.intro),tm:r1(G.timer),gt:r1(G.time),bt:r1(G.buyT),win:G.win,
   ov:G.over?{w:G.over.w,m:G.over.msg,n:G.over.note}:null,
   bomb:{p:bomb.planted?1:0,t:r1(bomb.t),pr:r1(bomb.prog),df:r1(bomb.def),x:bomb.x,y:bomb.y,s:bomb.site},
   e:ents.map(e=>({i:e.id,t:e.team,x:r1(e.x),y:r1(e.y),z:e.z|0,a:+e.ang.toFixed(2),h:Math.round(e.hp),mh:e.mhp,ar:Math.round(e.ar||0),al:e.alive?1:0,
     c:e.cur,am:e.am[e.cur],rl:+(e.rl||0).toFixed(2),cd:+(e.cd>0?e.cd:0).toFixed(2),bf:e.buf>0?+e.buf.toFixed(1):0,bl:e.bl>0?+e.bl.toFixed(1):0,
     th:e.th>0?+e.th.toFixed(2):0,tk:e.thk,bt:e.bt>0?1:0,hb:e.hasBomb?1:0,ph:+(e.ph||0).toFixed(1),mv:Math.round(e.mv||0),n:e.name,su:Math.round(e.sup||0),
     hu:e.hu?1:0,sid:e.sid,inv:e.hu?e.inv:undefined,mo:e.hu?(e.pl?G.money:(e.peer?e.peer.money:0)):undefined})),
   b:B.map(b=>[r1(b.x),r1(b.y),Math.round(b.vx),Math.round(b.vy),b.team,b.sn?1:0,b.z|0]),
   ns:NS.map(n=>({k:n.k,x:r1(n.x),y:r1(n.y),x0:r1(n.x0),y0:r1(n.y0),x1:r1(n.x1),y1:r1(n.y1),t:+n.t.toFixed(2),ft:+n.ft.toFixed(2)})),
   sm:SM.map(s=>{if(!s.nid)s.nid=NET.nid++;return{n:s.nid,x:s.x,y:s.y,r:s.r,t:r1(s.t),a:+s.a.toFixed(2),h:s.h.slice(-70).map(h=>[r1(h.x),r1(h.y),h.r,r1(h.t)])}}),
   fi:FIRES.map(f=>{if(!f.nid)f.nid=NET.nid++;return{n:f.nid,x:f.x,y:f.y,r:f.r,t:r1(f.t),a:+f.a.toFixed(2),bl:f.bl,te:f.o?f.o.team:0}}),
   de:DEC.map(d=>({x:d.x,y:d.y,t:r1(d.t)})),
   dr:DROPS.map(d=>({k:d.k,id:d.id,am:d.am,n:d.n,x:r1(d.x),y:r1(d.y),z:d.z,rot:d.rot,i2:d.id2})),
   ev};
}

/** Chamado todo frame: o host envia snapshots (20/s); o cliente envia a entrada (30/s). */
function netTick(dt){
  if(!NET.sock)return;
  if(NET.role=='host'){NET.snapT+=dt;if(NET.snapT>=.05){NET.snapT=0;NET.sock.volatile.emit('h2c',{t:'snap',d:netSnap()})}}
  else if(NET.ready&&P){
    NET.inpT+=dt;if(G.st=='play'&&P.alive&&localInp().fire)NET.latch=1;
    if(NET.inpT>=1/30){NET.inpT=0;if(G.st=='play'){const i=localInp();NET.sock.volatile.emit('c2h',{t:'in',d:{mx:+i.mx.toFixed(2),my:+i.my.toFixed(2),ang:i.ang!=null?+i.ang.toFixed(3):null,fire:(i.fire||NET.latch)?1:0,def:i.def?1:0}});NET.latch=0}}
  }
}
/** Cliente → host: mensagem genérica / ação. */
function netSend(t,d){if(NET.sock&&NET.role=='client')NET.sock.emit('c2h',{t,d})}
function netAct(act,d){netSend('act',Object.assign({},d||{},{act}))}

/* ---------- CLIENTE ---------- */

function clientMsg(m){if(m.t=='snap')netApply(m.d)}

/** netApply(s): aplica um snapshot do host — recria o mundo local (entidades, balas, granadas, fumaças...). */
function netApply(s){
  const first=!NET.ready;
  G.round=s.r;G.sc=s.sc;G.timer=s.tm;G.time=s.gt;G.intro=s.in;G.win=s.win;G.buyT=s.bt;
  G.over=s.ov?{w:s.ov.w,msg:s.ov.m,note:s.ov.n}:null;
  bomb={planted:s.bomb.p,t:s.bomb.t,prog:s.bomb.pr,def:s.bomb.df,x:s.bomb.x,y:s.bomb.y,site:s.bomb.s};
  const seen={};
  for(const se of s.e){
    let e=NET.emap[se.i];
    if(!e){e=mk(se.t,se.x,se.y);e.id=se.i;NET.emap[se.i]=e;ents.push(e);e.tx=se.x;e.ty=se.y}
    seen[se.i]=1;e.tx=se.x;e.ty=se.y;e.team=se.t;e.z=se.z;
    let da=se.a-e.ang;da=Math.atan2(Math.sin(da),Math.cos(da));e.ang+=da*.6;
    e.hp=se.h;e.mhp=se.mh;e.ar=se.ar;e.alive=!!se.al;e.cur=se.c;e.w=WP[se.c]||WP.glock;e.am={};e.am[se.c]=se.am;
    e.rl=se.rl;e.cd=se.cd;e.buf=se.bf;e.bl=se.bl;e.th=se.th;e.thk=se.tk;e.bt=se.bt;e.hasBomb=se.hb;e.ph=se.ph;e.mv=se.mv;e.name=se.n;e.sup=se.su;e.hu=se.hu;e.sid=se.sid;
    if(se.inv)e.inv=se.inv;if(se.mo!=null)e.mo=se.mo;
    if(se.sid===NET.myId){P=e;e.pl=1}else e.pl=0;
  }
  for(let i=ents.length-1;i>=0;i--)if(!seen[ents[i].id]){delete NET.emap[ents[i].id];ents.splice(i,1)}
  if(!P)return;
  G.inv=P.inv||dinv();G.money=P.mo||0;
  B=s.b.map(b=>({x:b[0],y:b[1],vx:b[2],vy:b[3],team:b[4],sn:b[5],z:b[6],h:[]}));
  NS=s.ns;
  const sm={};for(const o of SM)sm[o.nid]=o;
  SM=s.sm.map(x=>{const o=sm[x.n]||{nid:x.n,pf:mkPuffs()};o.x=x.x;o.y=x.y;o.r=x.r;o.t=x.t;o.a=x.a;o.h=x.h.map(h=>({x:h[0],y:h[1],r:h[2],t:h[3]}));return o});
  const fm={};for(const o of FIRES)fm[o.nid]=o;
  FIRES=s.fi.map(x=>{const o=fm[x.n]||{nid:x.n,sp:0};o.x=x.x;o.y=x.y;o.r=x.r;o.t=x.t;o.a=x.a;o.bl=x.bl;o.o={team:x.te};return o});
  DEC=s.de;DROPS=s.dr.map(d=>({k:d.k,id:d.id,am:d.am,n:d.n,x:d.x,y:d.y,z:d.z,rot:d.rot,id2:d.i2,t:2}));
  for(const v of s.ev){if(v.k=='s')_sfx(v.o);else if(v.k=='f')FX.push(v.f);else if(v.k=='m')feedL.unshift({t:5,s:v.s,ns:1})}
  if(s.st!==G.st||first){
    const old=G.st;G.st=s.st;NET.ready=true;
    if(s.st=='buy'){buy();G.buyT=s.bt}
    else if(s.st=='play')$('ov').style.display='none';
    else if(s.st=='over')showEnd();
    if(old=='wait')cam.x=cam.y=0;
  }
  NET.ready=true;
  if(G.st=='buy'){const sig=JSON.stringify(G.inv)+'|'+G.money;if(sig!==NET.buySig){NET.buySig=sig;renderBuy()}}
}

/** clientStep(dt): no cliente não há simulação — só suaviza movimento e anima efeitos entre os snapshots. */
function clientStep(dt){
  if(!NET.ready||!P)return;
  for(const f of FX)f.t-=dt;FX=FX.filter(f=>f.t>0);for(const f of feedL)f.t-=dt;feedL=feedL.filter(f=>f.t>0);
  G.kick=Math.max(0,G.kick-dt*5);G.flash=P.bl>0?Math.min(1,P.bl):0;
  const k=Math.min(1,dt*18);
  for(const e of ents){e.x+=(e.tx-e.x)*k;e.y+=(e.ty-e.y)*k;if(Math.hypot(e.tx-e.x,e.ty-e.y)>300){e.x=e.tx;e.y=e.ty}}
  for(const b of B){b.x+=b.vx*dt;b.y+=b.vy*dt}
  for(const n of NS){n.t+=dt;const u=Math.min(1,n.t/n.ft);n.x=n.x0+(n.x1-n.x0)*u;n.y=n.y0+(n.y1-n.y0)*u}
  for(const s of SM){s.t-=dt;s.a+=dt;for(const h of s.h)h.t-=dt}
  for(const f of FIRES){f.t-=dt;f.a+=dt;fireFx(f,dt)}
  for(const p of FP){p.t+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=.98;if(p.k==1)p.s+=dt*8}FP=FP.filter(p=>p.t<p.l);
  if(G.st=='buy'){G.buyT-=dt;const bt=$('bt');if(bt)bt.textContent='00:'+String(Math.max(0,Math.ceil(G.buyT))).padStart(2,'0')}
}
