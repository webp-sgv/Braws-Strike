/* ======================================================================
   js/17-render-efeitos.js
   DESENHO DOS EFEITOS
   Ícones das granadas, fumaça volumétrica, fogo do molotov e mira da granada.
   ====================================================================== */

/** Partículas do fogo do molotov. */

let FP=[];

/** nadeIcon(tipo,x,y,escala,rotação): desenha o ÍCONE de cada granada (HE, fumaça, flash, molotov, decoy). */

function nadeIcon(k,x,y,sc,rot){const O='#0d1620',t=performance.now()/1000;X.save();X.translate(x,y);X.scale(sc,sc);X.rotate(rot);X.lineJoin='round';X.strokeStyle=O;X.lineWidth=2;
 if(k=='he'){X.fillStyle='#5b7040';X.beginPath();X.ellipse(0,1,6.5,8,0,0,7);X.fill();X.stroke();X.strokeStyle='rgba(20,30,10,.55)';X.lineWidth=1.2;X.beginPath();X.moveTo(-5,-3);X.lineTo(5,6);X.moveTo(5,-3);X.lineTo(-5,6);X.moveTo(0,-6);X.lineTo(0,8);X.stroke();
  X.fillStyle='#9ca3af';X.strokeStyle=O;X.lineWidth=2;X.fillRect(-2.5,-10,5,4);X.strokeRect(-2.5,-10,5,4);X.strokeStyle='#facc15';X.lineWidth=1.8;X.beginPath();X.arc(5.5,-9,3,0,7);X.stroke()}
 else if(k=='sm'){X.fillStyle='#cfd5dd';X.beginPath();X.roundRect(-5,-8,10,16,2.5);X.fill();X.stroke();X.fillStyle='#3b82f6';X.fillRect(-5,-2,10,4);X.fillStyle='#4b5563';X.fillRect(-3,-11,6,3.5);X.strokeRect(-3,-11,6,3.5);X.fillStyle='rgba(255,255,255,.6)';X.fillRect(-3.5,-7,2,12)}
 else if(k=='fl'){X.fillStyle='#f6dd6c';X.beginPath();X.roundRect(-5,-8,10,16,2.5);X.fill();X.stroke();X.fillStyle='#1f2937';X.fillRect(-5,-2,10,4.5);X.fillStyle='#fde047';X.beginPath();X.moveTo(1,-3);X.lineTo(-2,1);X.lineTo(0,1);X.lineTo(-1,4.5);X.lineTo(3,-.5);X.lineTo(1,-.5);X.fill();X.fillStyle='#6b7280';X.fillRect(-3,-11,6,3.5);X.strokeRect(-3,-11,6,3.5)}
 else if(k=='mo'){X.fillStyle='rgba(60,150,90,.92)';X.beginPath();X.roundRect(-5.5,-3,11,12,4);X.fill();X.stroke();X.fillRect(-2,-9,4,7);X.strokeRect(-2,-9,4,7);X.fillStyle='rgba(255,255,255,.45)';X.fillRect(-3.5,-1,2,7);X.fillStyle='#e5e7eb';X.fillRect(-2.5,-11,5,3);
  X.globalCompositeOperation='lighter';const f=Math.sin(t*25)*1.5,g=X.createRadialGradient(0,-15,0,0,-15,8);g.addColorStop(0,'rgba(255,240,150,.95)');g.addColorStop(.5,'rgba(255,120,20,.7)');g.addColorStop(1,'rgba(255,60,0,0)');X.fillStyle=g;X.beginPath();X.ellipse(f*.3,-15,4.5,8+f,0,0,7);X.fill();X.globalCompositeOperation='source-over'}
 else{X.fillStyle='#6d28d9';X.beginPath();X.arc(0,0,7,0,7);X.fill();X.stroke();X.strokeStyle='#fff';X.lineWidth=1.5;for(let i=1;i<3;i++){X.beginPath();X.arc(0,0,i*2.5,-.9,.9);X.stroke()}}
 X.restore()}

/** Desenha a fumaça volumétrica (várias bolas girando) e 'apaga' os buracos abertos pelos tiros. */

function drawSmoke(s){const rr=smR(s);if(rr<4)return;const sz=Math.ceil((s.r+50)*2),c=sz/2;
 if(!s.cv){s.cv=document.createElement('canvas');s.cv.width=s.cv.height=sz}
 const g=s.cv.getContext('2d'),t=performance.now()/1000,fade=Math.min(1,s.t/1.6);g.clearRect(0,0,sz,sz);
 for(let layer=0;layer<2;layer++)for(const p of s.pf){const ang=p.a+t*p.sp,dd=p.d*rr*.78+Math.sin(t*.9+p.ph)*5,px=c+Math.cos(ang)*dd,py=c+Math.sin(ang)*dd,r=Math.max(6,rr*p.sz*(1+Math.sin(t*.7+p.ph)*.08)),ox=layer?-r*.22:0;
  const gr=g.createRadialGradient(px+ox,py+ox,1,px,py,r);
  if(layer){gr.addColorStop(0,`rgba(244,246,250,${.5*fade})`);gr.addColorStop(1,'rgba(225,230,238,0)')}else{gr.addColorStop(0,`rgba(118,126,140,${.6*fade})`);gr.addColorStop(1,'rgba(130,138,152,0)')}
  g.fillStyle=gr;g.beginPath();g.arc(px,py,r,0,7);g.fill()}
 if(s.h.length){g.globalCompositeOperation='destination-out';for(const h of s.h){const hr=h.r*Math.min(1,h.t/1.2)*1.5,hx=c+h.x-s.x,hy=c+h.y-s.y,gh=g.createRadialGradient(hx,hy,0,hx,hy,hr);gh.addColorStop(0,'rgba(0,0,0,.95)');gh.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gh;g.beginPath();g.arc(hx,hy,hr,0,7);g.fill()}g.globalCompositeOperation='source-over'}
 X.drawImage(s.cv,s.x-c,s.y-c)}

/** Desenha o molotov: chão queimado, brilho, chamas subindo, fumaça escura e faíscas. */

function drawFire(){const t=performance.now()/1000;
 for(const f of FIRES){const it=Math.min(1,f.a/.5)*Math.min(1,f.t/1.2),fr=f.r*Math.min(1,.35+f.a/.6);
  let g=X.createRadialGradient(f.x,f.y,fr*.1,f.x,f.y,fr*1.05);g.addColorStop(0,`rgba(25,15,8,${.5*it})`);g.addColorStop(.7,`rgba(30,18,10,${.38*it})`);g.addColorStop(1,'rgba(30,18,10,0)');X.fillStyle=g;X.beginPath();X.arc(f.x,f.y,fr*1.05,0,7);X.fill();
  X.globalCompositeOperation='lighter';
  for(const b of f.bl){const bx=f.x+Math.cos(b.a)*b.d*fr*.7,by=f.y+Math.sin(b.a)*b.d*fr*.63,rr=fr*b.s*(1+Math.sin(t*9+b.p)*.12),gg=X.createRadialGradient(bx,by,0,bx,by,rr);gg.addColorStop(0,`rgba(255,170,50,${.55*it})`);gg.addColorStop(.6,`rgba(230,80,15,${.28*it})`);gg.addColorStop(1,'rgba(200,40,0,0)');X.fillStyle=gg;X.beginPath();X.arc(bx,by,rr,0,7);X.fill()}
  X.globalCompositeOperation='source-over'}
 for(const p of FP)if(p.k==1){const u=p.t/p.l,g=X.createRadialGradient(p.x,p.y,0,p.x,p.y,p.s);g.addColorStop(0,`rgba(40,36,34,${.28*(1-u)})`);g.addColorStop(1,'rgba(40,36,34,0)');X.fillStyle=g;X.beginPath();X.arc(p.x,p.y,p.s,0,7);X.fill()}
 X.globalCompositeOperation='lighter';
 for(const p of FP){if(p.k==1)continue;const u=p.t/p.l;
  if(p.k==2){X.fillStyle=`rgba(255,${(180-u*100)|0},60,${1-u})`;X.fillRect(p.x-p.s/2,p.y-p.s/2,p.s,p.s);continue}
  const s=p.s*(1-u*.7),g=X.createRadialGradient(p.x,p.y,0,p.x,p.y,s);g.addColorStop(0,`rgba(255,${(235-u*120)|0},${(150-u*130)|0},${.9*(1-u*.6)})`);g.addColorStop(.5,`rgba(255,${(130-u*90)|0},20,${.55*(1-u)})`);g.addColorStop(1,'rgba(200,30,0,0)');X.fillStyle=g;X.beginPath();X.arc(p.x,p.y,s,0,7);X.fill()}
 X.globalCompositeOperation='source-over'}

/** Chamas em volta de quem está queimando. */

function burnFx(e){const t=performance.now()/1000;X.globalCompositeOperation='lighter';for(let i=0;i<4;i++){const a=i*1.57+t*5,x=e.x+Math.cos(a)*9,y=e.y-8-Math.abs(Math.sin(t*12+i))*10+Math.sin(a)*6,r=7+Math.sin(t*14+i)*2,g=X.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(255,230,120,.9)');g.addColorStop(.5,'rgba(255,120,20,.55)');g.addColorStop(1,'rgba(200,30,0,0)');X.fillStyle=g;X.beginPath();X.arc(x,y,r,0,7);X.fill()}X.globalCompositeOperation='source-over'}

/** Desenha a MIRA DA GRANADA (círculo de alcance, linha de lançamento e área de efeito) e o feixe de mira no celular. */

function aimDraw(){if(!P||!P.alive||G.st!='play')return;
 if(isT&&ta!==null&&!NA){X.fillStyle='rgba(255,230,120,.16)';X.beginPath();X.moveTo(P.x,P.y);X.lineTo(P.x+Math.cos(P.ang-.1)*380,P.y+Math.sin(P.ang-.1)*380);X.lineTo(P.x+Math.cos(P.ang+.1)*380,P.y+Math.sin(P.ang+.1)*380);X.fill()}
 if(!NA||!NA.on)return;let a=NA.ang,d=NA.d;
 if(NA.mouse){const dx=M.x+cam.x-P.x,dy=M.y+cam.y-P.y;a=Math.atan2(dy,dx);d=Math.max(60,Math.min(420,Math.hypot(dx,dy)+(NA.off||0)))}
 const lp=landPt(P,a,d),R={he:160,mo:95,sm:135,fl:200,de:40}[NA.k],ca=Math.cos(a),sa=Math.sin(a);
 X.save();X.setLineDash([12,10]);X.strokeStyle='rgba(255,255,255,.3)';X.lineWidth=3;X.beginPath();X.arc(P.x,P.y,420,0,7);X.stroke();X.setLineDash([]);
 X.lineCap='round';X.strokeStyle='rgba(255,215,64,.85)';X.lineWidth=8;X.beginPath();X.moveTo(P.x+ca*26,P.y+sa*26);X.lineTo(lp.x,lp.y);X.stroke();
 const g=X.createRadialGradient(lp.x,lp.y,R*.15,lp.x,lp.y,R);g.addColorStop(0,'rgba(255,220,80,.22)');g.addColorStop(1,'rgba(255,100,30,.4)');X.fillStyle=g;X.beginPath();X.arc(lp.x,lp.y,R,0,7);X.fill();X.strokeStyle='#ffd23f';X.lineWidth=4;X.stroke();
 tx(Math.round(Math.hypot(lp.x-P.x,lp.y-P.y)/10)+'m',lp.x,lp.y+7,20,'#fff');X.restore()}
