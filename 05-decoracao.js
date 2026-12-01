/* ======================================================================
   js/05-decoracao.js
   DECORAÇÃO DO MAPA (desenho)
   Os itens vêm do mapa (BB_MAP.decor + o que as "zonas" geram) e estão em DECOR.
     • sólidos (barril, pedra, carro, sacos, poste, coluna): desenhados na camada das paredes (WL)
     • chão (grama, tapete) e sombras: desenhados na camada do chão (FL)
     • COPAS (árvore, palmeira, arbusto, toldo): desenhadas POR CIMA dos personagens e ficam
       transparentes quando você passa por baixo — igual ao teto das casas.
   buildDecor() roda uma vez por mapa; drawCanopies() roda a cada frame.
   ====================================================================== */

/** Gerador pseudo-aleatório com semente (cada item usa a própria semente → sempre o mesmo desenho). */
const dRnd=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};

/** Copas pré-renderizadas: CANOPIES = lista com {x,y,r|hw,hh,img,a,base}. */
let CANOPIES=[];
const CAN_IMG={};   // cache de imagens de copa

/** Copa de uma árvore/palmeira/arbusto/toldo → canvas. */
function canopyImg(d){
  const key=d.k+'|'+(d.s||1)+'|'+(d.r||0)+'|'+((d.seed|0)%6);if(CAN_IMG[key])return CAN_IMG[key];
  const C0=BB.decorCanopy(d),rnd=dRnd((d.seed|0)%6+7);
  const w=Math.ceil((C0.r?C0.r*2:C0.w)+30),h=Math.ceil((C0.r?C0.r*2:C0.h)+30),c=document.createElement('canvas');c.width=w;c.height=h;
  const g=c.getContext('2d'),cx=w/2,cy=h/2;g.lineJoin='round';
  if(d.k=='tree'||d.k=='bush'){
    const R=C0.r,n=d.k=='tree'?22:9,gr=['#2c5a27','#3b7433','#4b8a3d','#5a9e48'];
    g.fillStyle='rgba(0,0,0,.18)';g.beginPath();g.arc(cx+4,cy+6,R*.96,0,7);g.fill();
    for(let i=0;i<n;i++){const a=rnd()*6.28,dd=Math.sqrt(rnd())*R*.62,r=R*(.26+rnd()*.2),x=cx+Math.cos(a)*dd,y=cy+Math.sin(a)*dd;
      const q=g.createRadialGradient(x-r*.3,y-r*.35,r*.1,x,y,r);q.addColorStop(0,gr[2+(rnd()*2|0)]);q.addColorStop(.7,gr[1]);q.addColorStop(1,gr[0]);
      g.fillStyle=q;g.beginPath();g.arc(x,y,r,0,7);g.fill();g.strokeStyle='rgba(15,40,12,.5)';g.lineWidth=1.5;g.stroke()}
    if(d.k=='bush')for(let i=0;i<5;i++){g.fillStyle=['#f472b6','#fde047','#fb7185'][i%3];g.beginPath();g.arc(cx+(rnd()-.5)*R,cy+(rnd()-.5)*R,2.6,0,7);g.fill()}
  }else if(d.k=='palm'){
    const R=C0.r;g.fillStyle='rgba(0,0,0,.16)';g.beginPath();g.arc(cx+4,cy+6,R*.8,0,7);g.fill();
    for(let i=0;i<9;i++){const a=i*Math.PI*2/9+rnd()*.25,len=R*(.88+rnd()*.14),nx=-Math.sin(a),ny=Math.cos(a);
      const q=g.createLinearGradient(cx,cy,cx+Math.cos(a)*len,cy+Math.sin(a)*len);q.addColorStop(0,'#2f6b2c');q.addColorStop(1,'#5aa349');
      g.fillStyle=q;g.strokeStyle='#1d4a1c';g.lineWidth=1.4;g.beginPath();g.moveTo(cx,cy);
      g.quadraticCurveTo(cx+Math.cos(a)*len*.5+nx*R*.2,cy+Math.sin(a)*len*.5+ny*R*.2,cx+Math.cos(a)*len,cy+Math.sin(a)*len);
      g.quadraticCurveTo(cx+Math.cos(a)*len*.5-nx*R*.2,cy+Math.sin(a)*len*.5-ny*R*.2,cx,cy);g.fill();g.stroke();
      g.strokeStyle='rgba(20,60,20,.7)';g.lineWidth=1;g.beginPath();g.moveTo(cx,cy);g.lineTo(cx+Math.cos(a)*len*.95,cy+Math.sin(a)*len*.95);g.stroke()}
    g.fillStyle='#6b4423';for(let i=0;i<4;i++){g.beginPath();g.arc(cx+Math.cos(i*1.6)*5,cy+Math.sin(i*1.6)*5,5,0,7);g.fill();g.strokeStyle='#2b1a0b';g.stroke()}
  }else if(d.k=='awning'){
    const W2=C0.w,H2=C0.h,x0=cx-W2/2,y0=cy-H2/2,cols=d.seed%2?['#d9381e','#f6efe0']:['#2563eb','#f6efe0'],stripes=10,sw=W2/stripes;
    g.fillStyle='rgba(0,0,0,.2)';g.fillRect(x0+6,y0+8,W2,H2);
    for(let i=0;i<stripes;i++){g.fillStyle=cols[i%2];g.fillRect(x0+i*sw,y0,sw+.5,H2-12);g.beginPath();g.arc(x0+i*sw+sw/2,y0+H2-12,sw/2,0,Math.PI);g.fill()}
    g.strokeStyle='rgba(20,15,10,.55)';g.lineWidth=2;g.strokeRect(x0,y0,W2,H2-12);
    const q=g.createLinearGradient(0,y0,0,y0+H2);q.addColorStop(0,'rgba(255,255,255,.28)');q.addColorStop(1,'rgba(0,0,0,.18)');g.fillStyle=q;g.fillRect(x0,y0,W2,H2-12);
    g.strokeStyle='rgba(0,0,0,.25)';g.lineWidth=1;g.beginPath();g.moveTo(x0,cy-6);g.lineTo(x0+W2,cy-6);g.stroke();
  }
  return CAN_IMG[key]=c;
}

/** Desenha um objeto SÓLIDO (barril, pedra, carro, sacos, poste, coluna) na camada g, dentro do retângulo r=[x,y,w,h]. */
function drawSolid(g,d,r){
  const [x,y,w,h]=r,cx=x+w/2,cy=y+h/2,rnd=dRnd(d.seed|0),O='#1a1206';g.save();g.lineJoin='round';
  g.fillStyle='rgba(30,22,10,.28)';g.beginPath();g.ellipse(cx+6,cy+h*.45,w*.58,h*.4,0,0,7);g.fill();
  if(d.k=='barrel'){
    const col=['#c0392b','#2f6fb3','#3f8f4a','#c98b1a'][(d.seed|0)%4],R=w/2;
    const q=g.createRadialGradient(cx-R*.3,cy-R*.3,2,cx,cy,R);q.addColorStop(0,'#fff6');q.addColorStop(.25,col);q.addColorStop(1,'#000a');
    g.fillStyle=col;g.strokeStyle=O;g.lineWidth=2.5;g.beginPath();g.arc(cx,cy,R,0,7);g.fill();g.stroke();g.fillStyle=q;g.fill();
    g.strokeStyle='rgba(0,0,0,.45)';g.lineWidth=2;g.beginPath();g.arc(cx,cy,R*.72,0,7);g.stroke();g.beginPath();g.arc(cx,cy,R*.4,0,7);g.stroke();
    g.fillStyle='#222';g.beginPath();g.arc(cx+R*.2,cy-R*.15,R*.12,0,7);g.fill();
  }else if(d.k=='rock'){
    const pts=[],n=9;for(let i=0;i<n;i++){const a=i/n*6.28,rr=.78+rnd()*.3;pts.push([cx+Math.cos(a)*w/2*rr,cy+Math.sin(a)*h/2*rr])}
    const q=g.createLinearGradient(cx-w/2,cy-h/2,cx+w/2,cy+h/2);q.addColorStop(0,'#b9b4a8');q.addColorStop(.5,'#8a8579');q.addColorStop(1,'#56524a');
    g.fillStyle=q;g.strokeStyle=O;g.lineWidth=2.5;g.beginPath();pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.closePath();g.fill();g.stroke();
    g.strokeStyle='rgba(30,28,22,.55)';g.lineWidth=1.4;g.beginPath();g.moveTo(cx-w*.1,cy-h*.3);g.lineTo(cx,cy);g.lineTo(cx+w*.15,cy+h*.25);g.stroke();
    g.fillStyle='rgba(255,255,255,.25)';g.beginPath();g.ellipse(cx-w*.15,cy-h*.2,w*.18,h*.1,-.5,0,7);g.fill();
  }else if(d.k=='car'){
    g.translate(cx,cy);if(h>w)g.rotate(Math.PI/2);const L2=Math.max(w,h),W2=Math.min(w,h),col=['#8a3b2c','#3d5a80','#6b6b3a','#7b7f86'][(d.seed|0)%4];
    g.fillStyle='#15171a';for(const sx of[-1,1])for(const sy of[-1,1]){g.beginPath();g.roundRect(sx*L2*.3-9,sy*W2*.5-4,18,8,2);g.fill()}
    const q=g.createLinearGradient(0,-W2/2,0,W2/2);q.addColorStop(0,col);q.addColorStop(1,'#000a');
    g.fillStyle=col;g.strokeStyle=O;g.lineWidth=2.5;g.beginPath();g.roundRect(-L2/2,-W2/2,L2,W2,10);g.fill();g.stroke();g.fillStyle=q;g.fill();
    g.fillStyle='#10161c';g.beginPath();g.roundRect(-L2*.18,-W2*.38,L2*.4,W2*.76,6);g.fill();
    g.fillStyle='rgba(160,200,230,.55)';g.beginPath();g.roundRect(L2*.14,-W2*.34,L2*.1,W2*.68,3);g.fill();g.beginPath();g.roundRect(-L2*.16,-W2*.34,L2*.08,W2*.68,3);g.fill();
    g.fillStyle='#f6e7a1';g.fillRect(L2/2-5,-W2*.4,4,7);g.fillRect(L2/2-5,W2*.4-7,4,7);g.fillStyle='#b33';g.fillRect(-L2/2+1,-W2*.4,3,7);g.fillRect(-L2/2+1,W2*.4-7,3,7);
    g.strokeStyle='rgba(0,0,0,.35)';g.lineWidth=1.2;g.beginPath();g.moveTo(L2*.28,-W2*.45);g.lineTo(L2*.28,W2*.45);g.stroke();
  }else if(d.k=='sandbag'){
    g.translate(cx,cy);if(h>w)g.rotate(Math.PI/2);const L2=Math.max(w,h),W2=Math.min(w,h),n=Math.round(L2/32);
    for(let row=0;row<2;row++)for(let i=0;i<n-row;i++){const bx=-L2/2+i*(L2/n)+row*(L2/n/2),by=-W2/2+row*W2*.45,q=g.createLinearGradient(0,by,0,by+W2*.6);q.addColorStop(0,'#d8c490');q.addColorStop(1,'#a58f5d');
      g.fillStyle=q;g.strokeStyle='#4a3b1c';g.lineWidth=1.8;g.beginPath();g.roundRect(bx+1,by,L2/n-2,W2*.62,6);g.fill();g.stroke();g.strokeStyle='rgba(70,55,25,.5)';g.lineWidth=1;g.beginPath();g.moveTo(bx+L2/n/2,by+3);g.lineTo(bx+L2/n/2,by+W2*.55);g.stroke()}
  }else if(d.k=='lamp'){
    g.fillStyle='#34393f';g.strokeStyle=O;g.lineWidth=2;g.beginPath();g.arc(cx,cy,w/2,0,7);g.fill();g.stroke();
    g.fillStyle='#fff3b0';g.beginPath();g.arc(cx,cy,w*.26,0,7);g.fill();
  }else if(d.k=='pillar'){
    const R=w/2,q=g.createRadialGradient(cx-R*.3,cy-R*.3,2,cx,cy,R);q.addColorStop(0,'#e5dfd0');q.addColorStop(1,'#8d8575');
    g.fillStyle=q;g.strokeStyle=O;g.lineWidth=2.5;g.beginPath();g.arc(cx,cy,R,0,7);g.fill();g.stroke();g.strokeStyle='rgba(60,50,35,.5)';g.beginPath();g.arc(cx,cy,R*.6,0,7);g.stroke();
  }
  g.restore();
}

/** Decoração no CHÃO (grama, tapete), desenhada na camada do chão f. */
function drawGround(f,d){
  const s=d.s||1,rnd=dRnd(d.seed|0);
  if(d.k=='grass'){for(let i=0;i<7;i++){const x=d.x+(rnd()-.5)*70*s,y=d.y+(rnd()-.5)*50*s,r=(28+rnd()*30)*s,q=f.createRadialGradient(x,y,2,x,y,r);q.addColorStop(0,'rgba(88,140,60,.55)');q.addColorStop(1,'rgba(88,140,60,0)');f.fillStyle=q;f.beginPath();f.arc(x,y,r,0,7);f.fill()}
    f.strokeStyle='rgba(60,105,40,.7)';f.lineWidth=1.5;for(let i=0;i<26;i++){const x=d.x+(rnd()-.5)*110*s,y=d.y+(rnd()-.5)*80*s;f.beginPath();f.moveTo(x,y);f.lineTo(x+(rnd()-.5)*4,y-5-rnd()*5);f.stroke()}}
  else if(d.k=='rug'){const w=120*s*(d.r?.8:1),h=80*s;f.save();f.translate(d.x,d.y);f.fillStyle='rgba(0,0,0,.18)';f.fillRect(-w/2+4,-h/2+5,w,h);
    f.fillStyle='#8c2f2a';f.fillRect(-w/2,-h/2,w,h);f.strokeStyle='#e8c36a';f.lineWidth=3;f.strokeRect(-w/2+6,-h/2+6,w-12,h-12);f.strokeStyle='#e8c36a88';f.lineWidth=1.5;f.strokeRect(-w/2+14,-h/2+14,w-28,h-28);
    f.fillStyle='#e8c36a';f.beginPath();f.moveTo(0,-h*.28);f.lineTo(w*.2,0);f.lineTo(0,h*.28);f.lineTo(-w*.2,0);f.closePath();f.fill();
    f.strokeStyle='#f1e2b5';f.lineWidth=1.2;for(let i=0;i<12;i++){const x=-w/2+i*(w/11);f.beginPath();f.moveTo(x,-h/2);f.lineTo(x,-h/2-5);f.moveTo(x,h/2);f.lineTo(x,h/2+5);f.stroke()}f.restore()}
}

/** buildDecor(): desenha toda a decoração do mapa atual (chão, sombras, sólidos) e monta as copas. */
function buildDecor(){
  const f=FL.getContext('2d'),g=WL.getContext('2d');CANOPIES=[];
  for(const d of DECOR){
    const D=BB.DECOR[d.k];if(!D)continue;const s=d.s||1;
    if(D.ground)drawGround(f,d);
    if(D.canopy){
      const C0=BB.decorCanopy(d),R=C0.r||Math.max(C0.w,C0.h)/2;
      const q=f.createRadialGradient(d.x+14,d.y+18,R*.1,d.x+14,d.y+18,R*.95);q.addColorStop(0,'rgba(25,20,8,.34)');q.addColorStop(1,'rgba(25,20,8,0)');
      f.fillStyle=q;if(C0.r){f.beginPath();f.arc(d.x+14,d.y+18,R*.95,0,7);f.fill()}else{f.fillRect(d.x-C0.w/2+10,d.y-C0.h/2+14,C0.w,C0.h)}
      if(d.k=='tree'||d.k=='palm'){const tr=(d.k=='tree'?12:8)*s;g.fillStyle='#4d3319';g.strokeStyle='#1a1206';g.lineWidth=2.5;g.beginPath();g.arc(d.x,d.y,tr,0,7);g.fill();g.stroke();g.strokeStyle='rgba(255,220,160,.25)';g.lineWidth=1.5;g.beginPath();g.arc(d.x-2,d.y-2,tr*.6,0,7);g.stroke()}
      if(d.k=='awning'){g.fillStyle='#5b4630';g.strokeStyle='#1a1206';g.lineWidth=2;for(const[sx,sy]of[[-1,-1],[1,-1],[-1,1],[1,1]]){g.beginPath();g.arc(d.x+sx*(C0.w/2-8),d.y+sy*(C0.h/2-16),4,0,7);g.fill();g.stroke()}
        g.fillStyle='#7a5a36';g.fillRect(d.x-C0.w*.3,d.y-8,C0.w*.6,18);g.strokeRect(d.x-C0.w*.3,d.y-8,C0.w*.6,18)}
      CANOPIES.push({x:d.x,y:d.y,r:C0.r||0,hw:(C0.w||C0.r*2)/2,hh:(C0.h||C0.r*2)/2,img:canopyImg(d),a:1,base:d.k=='awning'?.97:.95});
    }
    const sr=BB.decorSolid(d);if(sr)drawSolid(g,d,sr);
    if(d.k=='lamp'){const q=f.createRadialGradient(d.x,d.y,4,d.x,d.y,110);q.addColorStop(0,'rgba(255,230,150,.32)');q.addColorStop(1,'rgba(255,230,150,0)');f.fillStyle=q;f.beginPath();f.arc(d.x,d.y,110,0,7);f.fill()}
  }
}

/** drawCanopies(): copas por cima dos personagens; ficam quase transparentes quando quem a câmera segue está por baixo. */
function drawCanopies(){
  if(cam.z)return;
  for(const c of CANOPIES){
    if(c.x+c.hw<cam.x-20||c.x-c.hw>cam.x+W+20||c.y+c.hh<cam.y-20||c.y-c.hh>cam.y+H+20)continue;
    const ins=c.r?Math.hypot(cam.px-c.x,cam.py-c.y)<c.r*.85:(Math.abs(cam.px-c.x)<c.hw&&Math.abs(cam.py-c.y)<c.hh);
    c.a+=((ins?.2:c.base)-c.a)*.2;
    X.globalAlpha=c.a;X.drawImage(c.img,c.x-c.img.width/2,c.y-c.img.height/2);X.globalAlpha=1;
  }
}
