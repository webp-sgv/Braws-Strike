/* ======================================================================
   js/16-render-personagens.js
   DESENHO DOS PERSONAGENS
   Paletas, arma, corpo com animações (andar, recarregar, arremessar) e barra de vida.
   ====================================================================== */

/** gun(e,recuo): desenha a arma (corpo, coronha, carregador, luneta, clarão do tiro). */

function gun(e,kk){const w=e.w,L=w.len;X.fillStyle='#0d1620';X.fillRect(2-kk,-6,L+6,12);X.fillStyle='#2f3640';X.fillRect(3-kk,-4.5,L+3,9);
 if(w.t=='r'||w.t=='k'||w.t=='g'){X.fillStyle='#8a5a2b';X.fillRect(L*.5-kk,-4.5,L*.4,9);X.fillRect(-9-kk,-3.5,12,7)}
 if(w.t=='s'||w.t=='h'||w.t=='r'){X.fillStyle='#161b21';X.fillRect(L*.35-kk,3,6,w.t=='h'?11:9)}
 if(w.t=='k'){X.fillStyle='#161b21';X.fillRect(L*.3-kk,-10,L*.35,5);X.fillStyle='#7dd3fc';X.fillRect(L*.65-kk,-9.5,2,4)}
 X.fillStyle='#aeb9c6';X.fillRect(3-kk,-4.5,L+3,2);
 if(e.cd>w.rate*.8){X.fillStyle='#fff3a3';X.beginPath();X.moveTo(L+6,0);X.lineTo(L+16,-7);X.lineTo(L+27,0);X.lineTo(L+16,7);X.fill()}}

/** Paletas de cores dos personagens: LK[time][variação] (capacete, rosto, colete, manga...). */

const LK=[[{h:'#2f4f86',h2:'#16264a',ac:'#60a5fa',sk:'#f1c9a0',vs:'#26364f',v2:'#18253b',sl:'#34506f'},{h:'#1f6b6f',h2:'#0f3a44',ac:'#5eead4',sk:'#d9a37a',vs:'#2a4a52',v2:'#183037',sl:'#2c5560'},{h:'#58468a',h2:'#2a1f4d',ac:'#c4b5fd',sk:'#f4d2b0',vs:'#3a3158',v2:'#241d3c',sl:'#483d70'}],[{h:'#7a7f45',h2:'#3f4222',ac:'#f59e0b',sk:'#e0b48a',vs:'#b9a57a',v2:'#8d7b57',sl:'#8a6a58'},{h:'#8a3b2c',h2:'#43201a',ac:'#fb923c',sk:'#c88f66',vs:'#a8553f',v2:'#6e3426',sl:'#7d4a3a'},{h:'#4a4a52',h2:'#1c1c22',ac:'#ef4444',sk:'#e8c19a',vs:'#555560',v2:'#2c2c33',sl:'#44444d'}]];

/** chr(e): desenha o PERSONAGEM com animações — pernas andando, balanço, recarga (carregador caindo), arremesso (braço girando com o ícone). */

function chr(e){
 const w=e.w,O='#0d1620',T=e.team,L=LK[T][(e.id|0)%3],
  amp=Math.min(1,(e.mv||0)/110),ph=e.ph||0,sw=Math.sin(ph)*amp,bob=Math.abs(Math.sin(ph))*amp*1.5,
  th=e.th>0?1-e.th/.45:-1,rl=e.rl>0?1-e.rl/w.rl:-1,lr=rl<0?0:Math.sin(Math.min(1,rl)*Math.PI),
  kk=Math.max(0,e.cd/w.rate)*3+lr*5+(th>=0?4:0),gt=lr*.5+(th>=0?.35:0),pst=w.t=='p',bc=T?'#5a4630':'#242c3a';
 X.save();X.translate(e.x,e.y);X.rotate(e.ang);X.lineJoin='round';X.lineCap='round';
 X.fillStyle=bc;X.strokeStyle=O;X.lineWidth=2.5;
 for(const s of[-1,1]){X.beginPath();X.ellipse(-1+sw*s*9,s*6.5,6.5,4,0,0,7);X.fill();X.stroke()}
 X.fillStyle=L.v2;X.strokeStyle=O;X.lineWidth=3;X.beginPath();X.roundRect(-19,-8,10,16,3);X.fill();X.stroke();
 X.save();X.rotate(gt);gun(e,kk);
 if(rl>.2&&rl<.85){const q=rl<.5?(rl-.2)/.3:1-(rl-.5)/.35,dy=Math.max(0,Math.min(1,q))*14;X.fillStyle='#161b21';X.strokeStyle=O;X.lineWidth=1.5;X.globalAlpha=rl<.5?1-q*.6:1;X.fillRect(w.len*.35-kk,8+dy,6,9);X.strokeRect(w.len*.35-kk,8+dy,6,9);X.globalAlpha=1}
 X.restore();
 let g=X.createLinearGradient(0,-13,0,13);g.addColorStop(0,L.vs);g.addColorStop(1,L.v2);
 X.fillStyle=g;X.strokeStyle=O;X.lineWidth=3;X.beginPath();X.ellipse(-3,0,10,14+bob*.3,0,0,7);X.fill();X.stroke();
 X.fillStyle=L.v2;X.fillRect(1,-7,4,5);X.fillRect(1,2,4,5);X.strokeStyle='rgba(255,255,255,.25)';X.lineWidth=1.5;X.beginPath();X.moveTo(-8,-10);X.lineTo(4,-3);X.moveTo(-8,10);X.lineTo(4,3);X.stroke();
 X.fillStyle=L.ac;X.strokeStyle=O;X.lineWidth=2.5;for(const s of[-1,1]){X.beginPath();X.arc(-2,s*12,5,0,7);X.fill();X.stroke()}
 let h1=pst?[13,-2.5]:[15,-4],h2=pst?[13,2.5]:[9,4.5];h1=[h1[0]-kk,h1[1]];h2=[h2[0]-kk,h2[1]];
 if(lr>0)h1=[w.len*.35-kk+2,9+lr*4];
 if(th>=0){const p=th;h2=p<.4?[9-p/.4*21,4.5+p/.4*7]:p<.7?[-12+(p-.4)/.3*32,11-(p-.4)/.3*12]:[20-(p-.7)/.3*11,-1+(p-.7)/.3*5.5]}
 X.strokeStyle=O;X.lineWidth=7;X.beginPath();X.moveTo(-1,-11);X.lineTo(h1[0],h1[1]);X.moveTo(-1,11);X.lineTo(h2[0],h2[1]);X.stroke();X.lineWidth=4;X.strokeStyle=L.sl;X.stroke();
 X.fillStyle='#1a1f26';X.strokeStyle=O;X.lineWidth=2;for(const h of[h1,h2]){X.beginPath();X.arc(h[0],h[1],3.6,0,7);X.fill();X.stroke()}
 if(th>=0&&th<.55)nadeIcon(e.thk,h2[0]+3,h2[1],.7,0);
 const hy=Math.sin(ph*2)*amp*.8;
 g=X.createRadialGradient(0,hy-3,1,2,hy,11);g.addColorStop(0,L.h);g.addColorStop(1,L.h2);
 X.fillStyle=g;X.strokeStyle=O;X.lineWidth=3;X.beginPath();X.arc(2,hy,10,0,7);X.fill();X.stroke();
 if(T){X.fillStyle=L.sk;X.fillRect(6.5,hy-4,3.5,8);X.fillStyle=L.ac;X.beginPath();X.moveTo(-8,hy);X.lineTo(-14,hy-4);X.lineTo(-13,hy+4);X.fill();
  X.fillStyle='#fff';for(const s of[-1,1]){X.beginPath();X.arc(8.3,hy+s*3,1.9,0,7);X.fill()}X.fillStyle='#0b0f14';for(const s of[-1,1]){X.beginPath();X.arc(9,hy+s*3,1,0,7);X.fill()}}
 else{X.fillStyle=L.ac;X.fillRect(-4,hy-2,12,4);X.fillStyle='rgba(15,25,45,.92)';X.beginPath();X.roundRect(5,hy-6.5,5,13,2);X.fill();X.fillStyle='rgba(180,225,255,.9)';X.fillRect(7.5,hy-5,1.4,10)}
 X.fillStyle='rgba(255,255,255,.3)';X.beginPath();X.ellipse(-2,hy-5,4,2,-.4,0,7);X.fill();
 X.restore()}

/** body(e): sombra, anéis (super/recarga), personagem, chamas, barra de vida e nome. */

function body(e){
 X.fillStyle='rgba(0,0,0,.25)';X.beginPath();X.ellipse(e.x+3,e.y+11,16,8,0,0,7);X.fill();
 if(e.pl){X.strokeStyle='rgba(255,255,255,.6)';X.lineWidth=2;X.beginPath();X.arc(e.x,e.y,e.r+4,0,7);X.stroke()}
 if(e.buf>0){X.strokeStyle='#fde047';X.lineWidth=3;X.beginPath();X.arc(e.x,e.y,e.r+7+Math.sin(performance.now()/90)*1.5,0,7);X.stroke()}
 chr(e);if(e.bt>0)burnFx(e);
 if(e.rl>0){X.strokeStyle='#fde047';X.lineWidth=3;X.beginPath();X.arc(e.x,e.y,e.r+9,-1.57,-1.57+6.28*(1-e.rl/e.w.rl));X.stroke()}
 if(e.hasBomb){X.fillStyle='#ef4444';X.fillRect(e.x-5,e.y+16,10,6)}
 bar(e.x-20,e.y-32,40,6,e.hp/e.mhp,e.team?'#ef4444':'#4ade80');
 if(e.pl)tx('VOCÊ',e.x,e.y-38,12,'#fff')}
