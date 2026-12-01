/* ======================================================================
   js/18-render-mundo.js
   DESENHO DO MUNDO
   Funções auxiliares de desenho e o draw() que monta cada frame.
   ====================================================================== */

/** tx(texto,x,y,tamanho,cor,alinhamento): texto grosso com contorno escuro (estilo Brawl Stars). */

function tx(s,x,y,sz,col,al='center'){X.font=`900 ${sz}px Impact,Arial Black,sans-serif`;X.textAlign=al;X.lineWidth=sz/5;X.strokeStyle='#0d1620';X.lineJoin='round';X.strokeText(s,x,y);X.fillStyle=col;X.fillText(s,x,y)}

/** bar(x,y,l,a,fração,cor): barra de vida/progresso. */

function bar(x,y,w,h,f,col){X.fillStyle='#0d1620';X.beginPath();X.roundRect(x-2,y-2,w+4,h+4,4);X.fill();X.fillStyle='#3a4a5a';X.fillRect(x,y,w,h);X.fillStyle=col;X.fillRect(x,y,w*Math.max(0,Math.min(1,f)),h)}

/** vis(e): o inimigo e está visível para algum CT vivo? (névoa de guerra) */

function vis(e){if(!P||G.over)return 1;return ents.some(a=>a.alive&&a.team==(P?P.team:0)&&dist(a,e)<680&&los(a,e))}

/** draw(): DESENHA UM FRAME — chão, paredes, fogo, personagens, tetos, granadas, balas, fumaça, efeitos e HUD. */

function draw(){
 // 1) Chão e paredes (já pré-renderizados) + tremor de tela. Se a câmera está no subsolo, a superfície fica transparente.
 X.save();updCam();const sh=G.kick*3;if(cam.z){X.fillStyle='#0d1014';X.fillRect(0,0,W,H);X.globalAlpha=.28}X.drawImage(FL,cam.x|0,cam.y|0,W,H,0,0,W,H);X.drawImage(WL,cam.x|0,cam.y|0,W,H,0,0,W,H);X.globalAlpha=1;if(cam.z)X.drawImage(UL,cam.x|0,cam.y|0,W,H,0,0,W,H);X.translate(-cam.x+(Math.random()-.5)*sh,-cam.y+(Math.random()-.5)*sh);
 // 2) Bomba plantada
 if(bomb.planted){const bl=Math.sin(bomb.t*(bomb.t<8?12:5))>0;X.fillStyle=bl?'#ef4444':'#7f1d1d';X.strokeStyle='#0d1620';X.lineWidth=3;X.beginPath();X.roundRect(bomb.x-12,bomb.y-8,24,16,4);X.fill();X.stroke()}
 // 3) Fogo no chão
 drawFire();
 // 4) Personagens do andar da câmera
 drawDrops();   // armas e granadas caídas no chão
 for(const e of ents){if((e.z|0)!=cam.z)continue;if(!e.alive){X.fillStyle='rgba(0,0,0,.2)';X.beginPath();X.arc(e.x,e.y,e.r,0,7);X.fill();continue}if(e.team==P.team||vis(e))body(e)}
 // 5) Tetos das casas (ficam transparentes quando você está dentro)
 if(!cam.z)for(const h of HOUSES){const ins=cam.px>h.x&&cam.px<h.x+h.w&&cam.py>h.y&&cam.py<h.y+h.h;h.a+=((ins?.12:1)-h.a)*.2;if(h.x+h.w>cam.x&&h.x<cam.x+W&&h.y+h.h>cam.y&&h.y<cam.y+H){X.globalAlpha=h.a;X.drawImage(h.img,h.x+24,h.y+2);X.globalAlpha=1}}
 // 6) Mira de granada e granadas voando
 drawCanopies();   // copas de árvores/toldos (transparentes quando você passa por baixo)
 aimDraw();for(const n of NS){const u=n.t/n.ft;X.fillStyle='rgba(0,0,0,.25)';X.beginPath();X.arc(n.x,n.y+4,5,0,7);X.fill();nadeIcon(n.k,n.x,n.y-Math.sin(Math.PI*u)*26,1+Math.sin(Math.PI*u)*.35,n.t*11)}
 for(const d of DEC)nadeIcon('de',d.x,d.y,1,0);
 // 7) Balas
 for(const b of B){if((b.z|0)!=cam.z)continue;if(b.team!=P.team&&!vis(b))continue;const L=b.sn?.03:.014;X.lineCap='round';X.shadowBlur=12;X.shadowColor=b.team?'#f59e0b':'#38bdf8';X.strokeStyle=b.team?'#fbbf24':'#7dd3fc';X.lineWidth=5;X.beginPath();X.moveTo(b.x,b.y);X.lineTo(b.x-b.vx*L,b.y-b.vy*L);X.stroke();X.shadowBlur=0;X.strokeStyle='#fff';X.lineWidth=2;X.beginPath();X.moveTo(b.x,b.y);X.lineTo(b.x-b.vx*L*.6,b.y-b.vy*L*.6);X.stroke()}
 // 8) Fumaças
 for(const s of SM)drawSmoke(s);
 // 9) Efeitos (explosões, números de dano, partículas)
 for(const f of FX){if(f.k=='x'){X.strokeStyle=`rgba(245,120,20,${f.t})`;X.lineWidth=18*f.t;X.beginPath();X.arc(f.x,f.y,(1-f.t)*(f.R||320),0,7);X.stroke()}
  else if(f.k=='f'){X.fillStyle=`rgba(255,255,255,${f.t*2})`;X.beginPath();X.arc(f.x,f.y,70+(.5-f.t)*200,0,7);X.fill()}
  else if(f.k=='p'){f.x+=f.vx*.016;f.y+=f.vy*.016;X.globalAlpha=Math.min(1,f.t*3);X.fillStyle=f.c;X.fillRect(f.x-2.5,f.y-2.5,5,5);X.globalAlpha=1}
  else tx(f.txt,f.x,f.y-(.6-f.t)*40,16,'#fff')}
 // 10) Vinheta + HUD + flash branco
 X.restore();X.drawImage(VG,0,0);hud();
 if(G.flash>0){X.fillStyle=`rgba(255,255,255,${Math.min(1,G.flash)})`;X.fillRect(0,0,W,H)}}
