/* ======================================================================
   js/20-radio-espectador.js
   MODO ESPECTADOR (quando você morre) e RÁDIO (ordens para os aliados)
   ----------------------------------------------------------------------
   • Espectador: a câmera segue um aliado vivo; clique/toque nas laterais
     da tela (ou use ← → / A D) para trocar de aliado. A HUD mostra só
     vida, colete e munição do aliado observado (sem dinheiro/controles).
   • Rádio: tecla Z (ou botão RÁDIO no celular) abre o menu de comandos:
       1 Rush · 2 Segurar posição · 3 Estreitar · 4 Pegar indo
       5 Caçar jogadores · 6 Livre (volta à tática normal)
     Os aliados obedecem (G.order) e respondem pelo rádio e por voz
     (síntese de voz do navegador). A tecla X liga o MICROFONE para dar
     as ordens falando ("rush", "segurar", "estreitar", "pegar indo", "caçar").
   ====================================================================== */

/* ============================ ESPECTADOR ============================ */
let SPEC=0;   // índice (na lista de aliados vivos) de quem está sendo observado

/** Aliados vivos (os que você pode observar). */
function specList(){return ents.filter(e=>e.team==(P?P.team:0)&&e.alive&&!e.pl)}

/** Quem a câmera e a HUD estão mostrando: você (vivo) ou o aliado observado. */
function viewTarget(){
  if(P&&P.alive)return P;
  const l=specList();
  return l.length?l[((SPEC%l.length)+l.length)%l.length]:P;
}

/** Passa para o aliado anterior (-1) ou o próximo (+1). */
function specStep(d){const n=specList().length;if(n)SPEC=((SPEC+d)%n+n)%n}

/** Clique/toque nas laterais da tela troca de aliado (x em coordenadas do canvas). */
function specClick(x){if(x<W*.3)specStep(-1);else if(x>W*.7)specStep(1)}

/* Pequenos ajudantes de desenho (mesmo estilo da HUD CS2) */
function hudT(s,x,y,z,c,a='left'){X.font=`bold ${z}px Arial Narrow,Arial,sans-serif`;X.textAlign=a;X.shadowColor='#000';X.shadowBlur=5;X.fillStyle=c;X.fillText(s,x,y);X.shadowBlur=0}
function hudB(x,y,w,h,c,r=6){X.fillStyle=c;X.beginPath();X.roundRect(x,y,w,h,r);X.fill()}

/** HUD do espectador: nome do aliado, vida/colete, arma/munição, chips dos aliados e setas laterais. */
function specHUD(){
  const t=viewTarget(),L=specList(),all=ents.filter(e=>e.team==(P?P.team:0)&&!e.pl);
  if(!t||(t===P&&!L.length)){hudT('Todos os seus aliados caíram.',480,160,18,'#cbd5e1','center');return}
  hudT('OBSERVANDO',480,150,12,'#94a3b8','center');
  hudT(t.name,480,174,24,'#93c5fd','center');
  // setas nas laterais (clique/toque para trocar de aliado)
  if(L.length>1)for(const s of[-1,1]){const x=s<0?34:W-34;X.fillStyle='rgba(10,15,20,.55)';X.beginPath();X.arc(x,430,26,0,7);X.fill();X.strokeStyle='rgba(255,255,255,.5)';X.lineWidth=2;X.stroke();hudT(s<0?'‹':'›',x,442,38,'#fff','center')}
  // vida e colete do aliado observado
  const hp=Math.max(0,Math.ceil(t.hp)),low=hp<30;
  hudT(t.name,16,512,22,'#93c5fd');
  hudB(12,520,204,68,'rgba(10,15,20,.55)');
  X.fillStyle=low?'#ef4444':'#fff';X.fillRect(21,556,20,6);X.fillRect(28,549,6,20);hudT(hp,52,575,44,low?'#ef4444':'#fff');
  X.fillStyle=t.ar>0?'#fff':'rgba(255,255,255,.35)';X.beginPath();X.moveTo(124,544);X.lineTo(144,544);X.lineTo(144,559);X.lineTo(134,571);X.lineTo(124,559);X.fill();
  hudT(Math.ceil(t.ar),150,572,30,t.ar>0?'#fff':'rgba(255,255,255,.4)');
  // arma e munição do aliado observado
  const am=t.am[t.cur]??0;
  hudB(W-236,500,224,88,'rgba(10,15,20,.55)');
  hudT(t.w.n,W-24,520,15,'#cbd5e1','right');
  hudT(am,W-96,572,48,am<=t.w.mag*.25?'#ef4444':'#fff','right');hudT('/ '+t.w.mag,W-90,572,22,'#9ca3af');
  if(t.rl>0){X.fillStyle='rgba(255,255,255,.25)';X.fillRect(W-228,580,208,4);X.fillStyle='#fde047';X.fillRect(W-228,580,208*(1-t.rl/t.w.rl),4)}
  // chips com a vida de todos os aliados (o observado fica destacado)
  const n=all.length,cw=118,x0=480-n*cw/2;
  all.forEach((a,i)=>{
    const x=x0+i*cw,cur=a===t,ok=a.alive;
    hudB(x+2,552,cw-4,34,cur?'rgba(37,99,235,.55)':'rgba(10,15,20,.6)');
    if(cur){X.strokeStyle='#93c5fd';X.lineWidth=2;X.beginPath();X.roundRect(x+2,552,cw-4,34,6);X.stroke()}
    hudT(a.name,x+10,566,12,ok?'#fff':'#6b7280');
    hudB(x+10,573,cw-24,6,'rgba(255,255,255,.18)',3);
    if(ok)hudB(x+10,573,(cw-24)*Math.max(0,a.hp/a.mhp),6,a.hp<30?'#ef4444':'#4ade80',3);
  });
  if(L.length>1)hudT('Clique/toque nas laterais para trocar de aliado',480,597,11,'rgba(255,255,255,.55)','center');
}

/* ============================== RÁDIO =============================== */
/** Comandos: [id, nome no menu, frase falada pelo jogador] */
const RCMD=[
  ['rush','Rush','Rush! Todo mundo pra cima!'],
  ['hold','Segurar posição','Segurem a posição!'],
  ['tight','Estreitar','Estreitem, fiquem juntos!'],
  ['go','Pegar indo','Pegando indo, avançar!'],
  ['hunt','Caçar jogadores','Vamos caçar eles!'],
  ['cancel','Livre (tática normal)','Livre, voltem à tática.']
];
/** Respostas dos aliados (uma é sorteada). */
const RREPLY={
  rush:['Rush! Vamos!','Partiu!','Indo pra cima!'],
  hold:['Segurando a posição.','Fico aqui.','Posição segura.'],
  tight:['Fechando em você.','Tô junto.','Estreitando.'],
  go:['Pegando indo.','Avançando!','Indo, cobre aí.'],
  hunt:['Vou caçar eles!','Procurando.','Na caçada!'],
  cancel:['Beleza, tática normal.','Entendido.','Ok, livre.']
};
let RM={open:false};   // menu do rádio aberto?
const RADIOF=[];       // mensagens recentes do rádio: {n, txt, t0, c}

/** Mostra uma mensagem na lista do rádio (canto esquerdo). */
function radioMsg(name,txt,col){RADIOF.push({n:name,txt,t0:performance.now(),c:col||'#fff'});if(RADIOF.length>5)RADIOF.shift()}
/** Som de "chiado" de rádio. */
function radioBeep(){sfx({n:1,f:4200,f2:1400,d:.14,v:.2});setTimeout(()=>sfx({t:'square',f:1150,f2:1150,d:.05,v:.12}),140)}
/** Fala uma frase com a síntese de voz do navegador (se existir). */
function speak(txt,pitch){try{if(MUTE||!window.speechSynthesis||typeof SpeechSynthesisUtterance=='undefined')return;const u=new SpeechSynthesisUtterance(txt);u.lang='pt-BR';u.pitch=pitch||1;u.rate=1.15;u.volume=.9;speechSynthesis.speak(u)}catch(e){}}

/** Dá uma ordem pelo rádio. O ALVO da ordem é onde está a sua mira (mouse) ou a direção em que você olha (celular). */
function radioSay(cmd){if(!P||P.team!=0||(NET.on&&NET.role=='client'))return;
  if(!P||!P.alive||G.st!='play'||G.intro>0)return;
  const c=RCMD.find(r=>r[0]==cmd);if(!c)return;
  const tx2=isT?P.x+Math.cos(P.ang)*600:M.x+cam.x,ty2=isT?P.y+Math.sin(P.ang)*600:M.y+cam.y;
  G.order=cmd=='cancel'?null:{cmd,tx:tx2,ty:ty2,t:G.time};
  for(const a of specList())a.ho=[a.x,a.y];          // cada aliado guarda onde estava (para "segurar posição")
  radioMsg('Você',c[2],'#fff');radioBeep();
  try{if(window.speechSynthesis)speechSynthesis.cancel()}catch(e){}
  speak(c[2],1);
  const al=specList();
  if(al.length){const a=R(al);setTimeout(()=>{if(G.st=='play'&&a.alive){const r=R(RREPLY[cmd]);radioMsg(a.name,r,'#60a5fa');radioBeep();speak(r,1.25+(a.id%3)*.15)}},700+Math.random()*400)}
}

/** Há ordem ativa e este aliado deve ser mais agressivo (+1), mais passivo (-1) ou normal (0)? */
function ordAggr(e){if(e.team||e.hu||!G.order)return 0;const c=G.order.cmd;return c=='rush'||c=='hunt'?1:(c=='hold'||c=='tight'?-1:0)}

/** Para onde o aliado e deve ir por causa da ordem. Retorna [x, y, velocidade, ponto_para_olhar] ou null. */
function radioOrder(e,I){
  const o=G.order;if(!o||e.pl)return null;
  const c=o.cmd,nearSite=()=>{let b=SITES[0],bd=1e9;for(const s of SITES){const d=Math.hypot(s.x-o.tx,s.y-o.ty);if(d<bd){bd=d;b=s}}return b};
  if(c=='hold'){const h=e.ho||[e.x,e.y];return[h[0],h[1],.8,[o.tx,o.ty]]}                       // fica onde estava
  if(c=='tight'){                                                                           // forma um círculo em volta de você
    if(!P.alive)return null;
    const a=e.id*2.1,d=dist(e,P),r=105+(e.id%2)*35;
    return[P.x+Math.cos(a)*r,P.y+Math.sin(a)*r,d>260?1.2:.9,[P.x+Math.cos(P.ang)*400,P.y+Math.sin(P.ang)*400]];
  }
  if(c=='rush'||c=='go'){                                                                   // vai até o ponto que você mirou
    let tx=o.tx,ty=o.ty;
    if(c=='rush'&&bomb.planted){tx=bomb.x;ty=bomb.y}                                       // bomba plantada: rush na bomba
    if(!isFinite(tx)||!isFinite(ty)){const s=nearSite();tx=s.x;ty=s.y}
    const d=Math.hypot(e.x-tx,e.y-ty),sp=[(e.id%3-1)*70,((e.id+1)%3-1)*70];
    return[tx+sp[0],ty+sp[1],d<90?.4:(c=='rush'?1.3:.85),[tx,ty]];
  }
  if(c=='hunt'){                                                                            // procura os inimigos conhecidos
    const k=I.filter(v=>v.sure).sort((a,b)=>dist(a,e)-dist(b,e))[0]||INT[0].slice().sort((a,b)=>b.t-a.t)[0];
    const g=k?[k.x,k.y]:[TTC[0],TTC[1]];
    return[g[0],g[1],1.1,g];
  }
  return null;
}

/* ---- Menu do rádio (PC e celular) ---- */
const SRC=window.SpeechRecognition||window.webkitSpeechRecognition;   // reconhecimento de voz (Chrome)
const RPANEL={x:212,y:150,w:262};
/** Linhas do menu: cada uma é um retângulo clicável/tocável. */
function radioRects(){
  const rows=RCMD.concat(SRC?[['mic','Falar o comando (microfone)']]:[]);
  return rows.map((r,i)=>({cmd:r[0],label:r[1],n:i+1,x:RPANEL.x+10,y:RPANEL.y+44+i*38,w:RPANEL.w-20,h:34}));
}
function radioBtns(){   // versão para o toque (usada por mbtns())
  return [...radioRects().map(r=>({rect:[r.x,r.y,r.w,r.h],fn:()=>pickRadio(r.cmd),skip:1})),{rect:[RPANEL.x+RPANEL.w-40,RPANEL.y+6,34,30],fn:()=>{RM.open=false},skip:1}];
}
function pickRadio(cmd){RM.open=false;if(cmd=='mic')toggleMic();else radioSay(cmd)}
/** Clique do mouse com o menu aberto. Retorna true se o clique foi "consumido" pelo menu. */
function radioClick(mx,my){
  const bh=44+radioRects().length*38+10;
  for(const r of radioRects())if(mx>=r.x&&mx<=r.x+r.w&&my>=r.y&&my<=r.y+r.h){pickRadio(r.cmd);return true}
  if(mx>=RPANEL.x&&mx<=RPANEL.x+RPANEL.w&&my>=RPANEL.y&&my<=RPANEL.y+bh){if(mx>RPANEL.x+RPANEL.w-44&&my<RPANEL.y+40)RM.open=false;return true}
  RM.open=false;return false;
}
/** Teclas do rádio: Z abre/fecha, 1–6 escolhe, X liga o microfone, Esc fecha. Retorna true se usou a tecla. */
function radioKey(k){
  if(k=='z'){RM.open=!RM.open;return true}
  if(k=='x'){toggleMic();return true}
  if(RM.open){
    if(k=='escape'){RM.open=false;return true}
    const n=parseInt(k);if(n>=1&&n<=RCMD.length){RM.open=false;radioSay(RCMD[n-1][0]);return true}
  }
  return false;
}

/* ---- Microfone: dar ordens falando ---- */
let MIC=null;   // reconhecimento ativo (ou null)
/** Interpreta uma frase falada e devolve o id do comando (ou null). */
function parseVoice(t){
  t=String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  if(/(cancel|livre|normal|tatica)/.test(t))return 'cancel';
  if(/(rush|rusha|rushar|pra cima|correr)/.test(t))return 'rush';
  if(/(segur|posicao|hold|fica ai|parado)/.test(t))return 'hold';
  if(/(estreit|junto|junt|agrup|fecha)/.test(t))return 'tight';
  if(/(indo|pega|avanc|vai vai|go go)/.test(t))return 'go';
  if(/(cac|procur|hunt)/.test(t))return 'hunt';
  return null;
}
function toggleMic(){
  if(!SRC){radioMsg('Sistema','Seu navegador não tem reconhecimento de voz (use o Chrome).','#fbbf24');return}
  if(MIC){const r=MIC;MIC=null;try{r.stop()}catch(e){}radioMsg('Sistema','Microfone desligado.','#fbbf24');return}
  const r=new SRC();r.lang='pt-BR';r.continuous=true;r.interimResults=false;
  r.onresult=ev=>{const txt=ev.results[ev.results.length-1][0].transcript,c=parseVoice(txt);radioMsg('Você disse',c?txt+' → '+RCMD.find(x=>x[0]==c)[1]:txt+' (não entendi)','#a5b4fc');if(c)radioSay(c)};
  r.onerror=()=>{};
  r.onend=()=>{if(MIC===r){try{r.start()}catch(e){}}};
  try{r.start();MIC=r;radioMsg('Sistema','Microfone ligado: fale "rush", "segurar", "estreitar", "pegar indo" ou "caçar".','#fbbf24')}catch(e){}
}

/** Desenha o que é do rádio na HUD: mensagens, ordem atual, microfone e o menu. */
function radioHUD(){
  const now=performance.now(),F='bold 13px Arial Narrow,Arial,sans-serif';
  while(RADIOF.length&&now-RADIOF[0].t0>6500)RADIOF.shift();
  RADIOF.forEach((m,i)=>{
    const al=Math.max(0,Math.min(1,(6500-(now-m.t0))/800)),y=296+i*24;
    X.globalAlpha=al;X.font=F;
    const a='[RÁDIO] ',b=m.n+': ',w=X.measureText(a+b+m.txt).width+14;
    hudB(12,y-14,w,20,'rgba(10,15,20,.7)',5);
    hudT(a,18,y,13,'#fde047');X.font=F;const w1=X.measureText(a).width;
    hudT(b,18+w1,y,13,m.c);X.font=F;const w2=X.measureText(b).width;
    hudT(m.txt,18+w1+w2,y,13,'#fff');X.globalAlpha=1;
  });
  if(G.order&&P&&P.alive){   // pílula com a ordem em vigor
    const c=RCMD.find(r=>r[0]==G.order.cmd),s='ORDEM: '+c[1].toUpperCase();X.font='bold 12px Arial';
    const w=X.measureText(s).width+20;hudB(480-w/2,88,w,20,'rgba(30,64,120,.85)',10);hudT(s,480,102,12,'#e0f2fe','center');
  }
  if(MIC)hudT('● MICROFONE LIGADO',480,122,11,'#f87171','center');
  if(RM.open&&P&&P.alive&&G.st=='play'){   // menu
    const rows=radioRects(),bh=44+rows.length*38+10;
    hudB(RPANEL.x,RPANEL.y,RPANEL.w,bh,'rgba(10,15,22,.92)',10);
    X.strokeStyle='rgba(147,197,253,.6)';X.lineWidth=2;X.beginPath();X.roundRect(RPANEL.x,RPANEL.y,RPANEL.w,bh,10);X.stroke();
    hudT('RÁDIO',RPANEL.x+14,RPANEL.y+28,18,'#93c5fd');
    hudT('✕',RPANEL.x+RPANEL.w-22,RPANEL.y+28,18,'#cbd5e1','center');
    for(const r of rows){
      hudB(r.x,r.y,r.w,r.h,r.cmd=='cancel'?'rgba(255,255,255,.06)':'rgba(59,130,246,.18)',7);
      X.fillStyle='#93c5fd';X.beginPath();X.arc(r.x+16,r.y+r.h/2,11,0,7);X.fill();
      hudT(r.cmd=='mic'?'🎤':r.n,r.x+16,r.y+r.h/2+5,13,'#0d1620','center');
      hudT(r.label,r.x+36,r.y+r.h/2+5,15,'#fff');
    }
  }
}
