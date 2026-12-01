/* ======================================================================
   js/19-hud.js
   HUD (interface sobre o jogo)
   Radar, HUD estilo CS2, HUD de celular e controles de toque desenhados.
   ====================================================================== */

/** Minimapa REDONDO e elegante (canto superior esquerdo): fica centrado em quem você está vendo (você ou o aliado observado),
 *  mostra o mapa, o cone de visão, bombsites (com setas na borda quando estão longe), bomba pulsando, fumaças,
 *  aliados (azul) e inimigos visíveis (laranja). Para mudar o tamanho/zoom, ajuste cx, cy, R e VIS. */
function radar(){
 const V=viewTarget()||P,cx=106,cy=106,R=92,VIS=1900,rs=R*2/VIS,t=performance.now()/1000;
 if(!V)return;
 // sombra suave e fundo "vidro escuro"
 X.save();X.shadowColor='rgba(0,0,0,.55)';X.shadowBlur=14;X.fillStyle='#0b1118';X.beginPath();X.arc(cx,cy,R+4,0,7);X.fill();X.restore();
 const bg=X.createRadialGradient(cx-18,cy-22,8,cx,cy,R);bg.addColorStop(0,'#1d2a38');bg.addColorStop(1,'#0c141c');
 X.save();X.beginPath();X.arc(cx,cy,R,0,7);X.clip();X.fillStyle=bg;X.fillRect(cx-R,cy-R,R*2,R*2);
 // o mapa (imagem pré-renderizada RD) na escala do radar, centrado em V
 X.save();X.translate(cx,cy);X.scale(rs,rs);X.translate(-V.x,-V.y);
 X.globalAlpha=V.z?.35:.95;X.drawImage(RD,0,0,WW,HH);X.globalAlpha=1;
 if(V.z){X.globalAlpha=.9;X.fillStyle='rgba(80,140,255,.45)';for(const u of UZ)X.fillRect(u[0],u[1],u[2],u[3]);X.globalAlpha=1}
 // fumaças
 for(const s of SM){const g=X.createRadialGradient(s.x,s.y,0,s.x,s.y,Math.max(8,smR(s)));g.addColorStop(0,'rgba(235,240,248,.85)');g.addColorStop(1,'rgba(235,240,248,.1)');X.fillStyle=g;X.beginPath();X.arc(s.x,s.y,Math.max(8,smR(s)),0,7);X.fill()}
 // cone de visão
 const fg=X.createRadialGradient(V.x,V.y,0,V.x,V.y,520);fg.addColorStop(0,'rgba(255,255,255,.34)');fg.addColorStop(1,'rgba(255,255,255,0)');
 X.fillStyle=fg;X.beginPath();X.moveTo(V.x,V.y);X.arc(V.x,V.y,520,V.ang-.62,V.ang+.62);X.closePath();X.fill();
 // bombsites dentro do radar
 const u=1/rs;
 for(const s of SITES){X.strokeStyle='rgba(239,68,68,.9)';X.lineWidth=2*u;X.setLineDash([5*u,4*u]);X.beginPath();X.arc(s.x,s.y,s.r,0,7);X.stroke();X.setLineDash([])}
 // bomba plantada: anel pulsando
 if(bomb.planted){const p=(t*1.6)%1;X.strokeStyle=`rgba(239,68,68,${1-p})`;X.lineWidth=2.5*u;X.beginPath();X.arc(bomb.x,bomb.y,(6+p*22)*u,0,7);X.stroke();X.fillStyle='#ef4444';X.beginPath();X.arc(bomb.x,bomb.y,4*u,0,7);X.fill()}
 // personagens
 for(const e of ents){
  if(!e.alive||e===V||(e.z|0)!=(V.z|0))continue;
  if(e.team!=P.team&&!vis(e))continue;
  const col=e.team?'#fb923c':'#60a5fa';
  X.fillStyle=col;X.shadowColor=col;X.shadowBlur=6;X.beginPath();X.arc(e.x,e.y,4.2*u,0,7);X.fill();X.shadowBlur=0;
  X.strokeStyle=col;X.lineWidth=1.6*u;X.beginPath();X.moveTo(e.x,e.y);X.lineTo(e.x+Math.cos(e.ang)*9*u,e.y+Math.sin(e.ang)*9*u);X.stroke();
 }
 // seta de quem você está vendo (no centro)
 X.save();X.translate(V.x,V.y);X.rotate(V.ang);X.fillStyle='#fff';X.strokeStyle='#0d1620';X.lineWidth=1.4*u;X.beginPath();X.moveTo(8*u,0);X.lineTo(-5*u,-5.2*u);X.lineTo(-2*u,0);X.lineTo(-5*u,5.2*u);X.closePath();X.fill();X.stroke();X.restore();
 X.restore();   // volta da escala do mundo
 // letras dos sites (tamanho fixo na tela); se estiverem fora do círculo, viram setinhas na borda
 for(const s of SITES){
  let dx=(s.x-V.x)*rs,dy=(s.y-V.y)*rs;const d=Math.hypot(dx,dy),edge=d>R-14;
  if(edge){dx*=(R-12)/d;dy*=(R-12)/d}
  X.fillStyle=edge?'rgba(239,68,68,.95)':'rgba(15,20,28,.55)';X.beginPath();X.arc(cx+dx,cy+dy,edge?9:8,0,7);X.fill();
  X.strokeStyle='rgba(239,68,68,.9)';X.lineWidth=1.5;X.stroke();
  X.fillStyle='#fff';X.font='bold 12px Arial';X.textAlign='center';X.fillText(s.n,cx+dx,cy+dy+4.2);
 }
 // brilho de vidro (arco no canto superior esquerdo)
 const gl=X.createLinearGradient(cx-R,cy-R,cx+R*.3,cy+R*.3);gl.addColorStop(0,'rgba(255,255,255,.14)');gl.addColorStop(.5,'rgba(255,255,255,0)');
 X.fillStyle=gl;X.beginPath();X.arc(cx,cy,R,0,7);X.fill();
 X.restore();   // fim do recorte circular
 // anéis (escuro por fora, azul-claro por dentro) e a marca do Norte
 X.lineWidth=5;X.strokeStyle='#0b1118';X.beginPath();X.arc(cx,cy,R+1,0,7);X.stroke();
 X.lineWidth=2;X.strokeStyle=V.z?'rgba(96,165,250,.95)':'rgba(186,208,232,.85)';X.beginPath();X.arc(cx,cy,R-1,0,7);X.stroke();
 X.fillStyle='rgba(255,255,255,.55)';for(let i=0;i<4;i++){const a=i*Math.PI/2-Math.PI/2;X.beginPath();X.arc(cx+Math.cos(a)*(R-6),cy+Math.sin(a)*(R-6),i?1.6:0,0,7);X.fill()}
 X.fillStyle='#e2e8f0';X.font='bold 10px Arial';X.textAlign='center';X.fillText('N',cx,cy-R+13);
}

/** HUD estilo CS2: placar, tempo, killfeed, vida, colete, dinheiro, munição, armas e granadas. */

function cs2hud(){
 const T=(s,x,y,z,c,a='left')=>{X.font=`bold ${z}px Arial Narrow,Arial,sans-serif`;X.textAlign=a;X.shadowColor='#000';X.shadowBlur=5;X.fillStyle=c;X.fillText(s,x,y);X.shadowBlur=0},
  B2=(x,y,w,h,c)=>{X.fillStyle=c;X.beginPath();X.roundRect(x,y,w,h,5);X.fill()};
 // Radar
 radar();
 // Placar e cronômetro (vermelho quando a bomba está plantada)
 const tm=Math.max(0,Math.ceil(bomb.planted?bomb.t:G.timer)),ts=bomb.planted?'0:'+String(tm).padStart(2,'0'):Math.floor(tm/60)+':'+String(tm%60).padStart(2,'0');
 B2(372,8,76,38,'rgba(37,99,235,.88)');B2(512,8,76,38,'rgba(217,119,6,.88)');B2(448,8,64,38,bomb.planted?'rgba(185,28,28,.92)':'rgba(15,23,32,.9)');
 T(G.sc[0],410,38,30,'#fff','center');T(G.sc[1],550,38,30,'#fff','center');T(ts,480,35,24,'#fff','center');
 for(let t=0;t<2;t++){const L=ents.filter(o=>o.team==t);const iw=Math.floor(74/TS)-3;for(let i=0;i<TS;i++)B2(t?514+i*(iw+3):374+i*(iw+3),50,iw,5,L[i]&&L[i].alive?(t?'#fbbf24':'#60a5fa'):'rgba(255,255,255,.2)')}
 T('Rodada '+G.round,480,72,13,'#cbd5e1','center');
 // Killfeed (mortes recentes)
 feedL.slice(0,4).forEach((f,i)=>{X.font='bold 14px Arial';const w=X.measureText(f.s).width+16,y=14+i*26;B2(W-w-12,y,w,22,'rgba(10,15,20,.75)');if(/Você/.test(f.s)){X.strokeStyle='#ef4444';X.lineWidth=2;X.beginPath();X.roundRect(W-w-12,y,w,22,5);X.stroke()}T(f.s,W-20,y+16,14,'#fff','right')});
 // No celular usa o HUD compacto
 if(!P.alive){specHUD();return}   // espectador: só vida/munição do aliado, sem dinheiro nem controles
 if(isT){mobHUD();return}const hp=Math.max(0,Math.ceil(P.hp)),low=hp<30,vest=P.ar>0;
 // Dinheiro, vida e colete
 T('$'+G.money,16,512,26,'#86efac');B2(12,520,204,68,'rgba(10,15,20,.55)');
 X.fillStyle=low?'#ef4444':'#fff';X.fillRect(21,556,20,6);X.fillRect(28,549,6,20);T(hp,52,575,44,low?'#ef4444':'#fff');
 X.fillStyle=vest?'#fff':'rgba(255,255,255,.35)';X.beginPath();X.moveTo(124,544);X.lineTo(144,544);X.lineTo(144,559);X.lineTo(134,571);X.lineTo(124,559);X.fill();T(Math.ceil(P.ar),150,572,30,vest?'#fff':'rgba(255,255,255,.4)');
 // Lista de armas e munição
 const sl=[[1,P.inv.pri],[2,P.inv.sec],[3,P.inv.zeus&&'zeus']].filter(s=>s[1]);
 sl.forEach((s,i)=>{const on=P.cur==s[1],y=390+i*24;B2(W-236,y,224,21,on?'rgba(242,182,50,.4)':'rgba(10,15,20,.5)');T(s[0],W-228,y+16,13,'#9ca3af');T(WP[s[1]].n,W-24,y+16,14,on?'#fff':'#cbd5e1','right')});
 B2(W-236,500,224,88,'rgba(10,15,20,.55)');
 const am=P.am[P.cur]??0;
 T(P.w.n,W-24,520,15,'#cbd5e1','right');
 T(am,W-96,572,48,am<=P.w.mag*.25?'#ef4444':'#fff','right');T('/ '+P.w.mag,W-90,572,22,'#9ca3af');
 if(P.rl>0){X.fillStyle='rgba(255,255,255,.25)';X.fillRect(W-228,580,208,4);X.fillStyle='#fde047';X.fillRect(W-228,580,208*(1-P.rl/P.w.rl),4)}
 B2(W-236,486,224,8,'rgba(255,255,255,.2)');X.fillStyle=P.sup>=100?'#fde047':'#a78bfa';X.fillRect(W-236,486,224*P.sup/100,8);if(P.sup>=100)T('SUPER [ESPAÇO]',W-24,480,13,'#fde047','right');
 let nx=W-224;for(const k of['sm','fl','he','mo','de'])for(let i=0;i<P.inv.nd[k];i++){X.fillStyle=NCOL[k];X.beginPath();X.arc(nx,536,6,0,7);X.fill();nx+=18}}

/** hud(): HUD completo (CS2 + barras de plantar/desarmar + mensagens + mira ou controles de toque). */

function hud(){if(!P)return;cs2hud();if(cam.z)tx('SUBSOLO',480,130,18,'#93c5fd');radioHUD();pickupHUD();
 const pr=bomb.def>0?bomb.def/4:bomb.prog>0?bomb.prog/3:0;
 if(pr>0){bar(380,470,200,14,pr,bomb.def>0?'#60a5fa':'#f87171');tx(bomb.def>0?'Desarmando':'Plantando',480,462,16,'#fff')}
 if(bomb.planted&&P.alive&&dist(P,bomb)<42&&!bomb.def)tx('Segure E para desarmar',480,500,17,'#fff');
 if(G.st=='play'&&G.intro>0){tx('RODADA '+G.round,480,290,56,'#fff');tx('Defenda os sites A e B',480,328,22,'#fbbf24')}
 if(G.over){tx(G.over.msg,480,290,38,G.over.w?'#fbbf24':'#60a5fa');if(G.over.note)tx(G.over.note,480,326,15,'#e5e7eb')}
 else if(!P.alive&&G.st=='play'&&!specList().length)tx('Você caiu.',480,200,22,'#fff');
 if(isT&&P.alive)mhud();
 else if(P.alive&&G.st=='play'){const g=5+G.kick*10+((K.w||K.a||K.s||K.d)?4:0),x=M.x,y=M.y;X.lineCap='butt';
  for(const ps of[[4.5,'#0d1620'],[2,'#22d3ee']]){X.lineWidth=ps[0];X.strokeStyle=ps[1];X.beginPath();X.moveTo(x-g-9,y);X.lineTo(x-g,y);X.moveTo(x+g,y);X.lineTo(x+g+9,y);X.moveTo(x,y-g-9);X.lineTo(x,y-g);X.moveTo(x,y+g);X.lineTo(x,y+g+9);X.stroke()}}}

/** Controles de toque desenhados na tela: joysticks, botões e caixa da arma. */

function mhud(){if(G.st!='play'||!P||!P.alive)return;
 let mo=null,fi=null;for(const id in TC){const t=TC[id];if(t.role=='move')mo=t;else if(t.role=='fire')fi=t}
 const ring=(x,y,r,c,kx,ky)=>{X.fillStyle='rgba(255,255,255,.1)';X.beginPath();X.arc(x,y,r,0,7);X.fill();X.strokeStyle=c;X.lineWidth=3;X.stroke();X.fillStyle='rgba(255,255,255,.35)';X.beginPath();X.arc(kx,ky,r*.48,0,7);X.fill();X.stroke()};
 let bx=mo?mo.ox:MJ.x,by=mo?mo.oy:MJ.y,kx=bx,ky=by;if(mo){const dx=mo.cx-bx,dy=mo.cy-by,l=Math.hypot(dx,dy)||1,m=Math.min(l,MJ.r);kx=bx+dx/l*m;ky=by+dy/l*m}
 ring(bx,by,MJ.r,'rgba(255,255,255,.5)',kx,ky);
 let fx=fi?fi.ox:FST.x,fy=fi?fi.oy:FST.y,ax=fx,ay=fy;if(fi){const dx=fi.cx-fx,dy=fi.cy-fy,l=Math.hypot(dx,dy)||1,m=Math.min(l,FST.r);ax=fx+dx/l*m;ay=fy+dy/l*m}
 ring(fx,fy,FST.r,'rgba(239,68,68,.8)',ax,ay);if(!fi)tx('FOGO',fx,fy+7,22,'#fff');
 for(const b of mbtns()){if(b.skip)continue;
  if(b.rect){const[x,y,w,h]=b.rect,am=P.am[P.cur]??0;X.fillStyle='rgba(10,15,20,.7)';X.beginPath();X.roundRect(x,y,w,h,10);X.fill();X.strokeStyle=P.rl>0?'#fde047':'rgba(255,255,255,.4)';X.lineWidth=2;X.stroke();
   tx(P.w.n,x+w/2,y+22,17,'#fff');tx(P.rl>0?'Recarregando':am+' / '+P.w.mag,x+w/2,y+43,17,P.rl>0?'#fde047':(am<=P.w.mag*.25?'#ef4444':'#cbd5e1'));continue}
  X.fillStyle='rgba(10,15,20,.72)';X.beginPath();X.arc(b.x,b.y,b.r,0,7);X.fill();X.strokeStyle=b.col;X.lineWidth=4;X.stroke();
  if(b.pr>0){X.strokeStyle=b.col;X.lineWidth=7;X.beginPath();X.arc(b.x,b.y,b.r+6,-1.57,-1.57+6.28*b.pr);X.stroke()}
  tx(b.lab,b.x,b.y+(b.r>35?6:5),b.r>35?(b.lab.length>5?14:18):16,'#fff');
  if(b.n>1)tx(b.n,b.x+b.r-4,b.y-b.r+10,14,'#fde047')}}

/** HUD compacto para celular (vida, colete e dinheiro abaixo do radar). */

function mobHUD(){const hp=Math.max(0,Math.ceil(P.hp)),low=hp<30;X.fillStyle='rgba(10,15,20,.62)';X.beginPath();X.roundRect(12,196,176,52,8);X.fill();
 X.fillStyle=low?'#ef4444':'#fff';X.fillRect(20,216,16,5);X.fillRect(25.5,210.5,5,16);tx(hp,44,238,32,low?'#ef4444':'#fff','left');
 X.fillStyle=P.ar>0?'#93c5fd':'rgba(255,255,255,.3)';X.beginPath();X.moveTo(118,212);X.lineTo(134,212);X.lineTo(134,224);X.lineTo(126,234);X.lineTo(118,224);X.fill();tx(Math.ceil(P.ar),140,235,20,'#fff','left');
 tx('$'+G.money,16,270,22,'#86efac','left')}
