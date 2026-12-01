/* ======================================================================
   js/04-texturas.js
   TEXTURAS (gera as imagens do chão, paredes, tetos e subsolo UMA vez, no início)
   Mexa aqui para mudar o visual do mapa (cores, rachaduras, tijolos, janelas...).
   ====================================================================== */

/** Camadas pré-renderizadas: FL = chão, WL = paredes/sombras, VG = vinheta da tela, RD = mapa do radar. */

const FL=document.createElement('canvas'),WL=document.createElement('canvas'),VG=document.createElement('canvas'),RD=document.createElement('canvas');

FL.width=WL.width=WW;

FL.height=WL.height=HH;

VG.width=W;

VG.height=H;

RD.width=RD.height=512;

/** Camada do SUBSOLO (desenhada só quando a câmera está embaixo). */

const UL=document.createElement('canvas');

UL.width=WW;

UL.height=HH;

/** Gera um quadradinho de ruído para dar textura (grão) a chão e paredes. */

function noiseTile(s,a){const c=document.createElement('canvas');c.width=c.height=s;const g=c.getContext('2d'),im=g.createImageData(s,s);for(let i=0;i<s*s;i++){const v=128+(rnd()-.5)*120;im.data[i*4]=im.data[i*4+1]=im.data[i*4+2]=v;im.data[i*4+3]=255*a}g.putImageData(im,0,0);return c}

/** Desenha o CHÃO uma vez só: areia, manchas, pedrinhas, rachaduras, pisos (areas), zonas de spawn, bombsites, nomes do mapa (labels), e também o radar e a vinheta. */

function buildFloor(){const f=FL.getContext('2d'),np=f.createPattern(noiseTile(128,.9),'repeat');
 // Areia base + manchas grandes de cor
 f.fillStyle='#cdb88a';f.fillRect(0,0,WW,HH);
 for(let i=0;i<900;i++){const x=rnd()*WW,y=rnd()*HH,r=80+rnd()*260,g=f.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,rnd()<.5?'rgba(120,92,52,.16)':'rgba(240,222,176,.18)');g.addColorStop(1,'rgba(0,0,0,0)');f.fillStyle=g;f.fillRect(x-r,y-r,r*2,r*2)}
 // TILE = piso de pedra quadriculado
 const TILE=(x,y,w,h,c)=>{for(let j=y;j<y+h;j+=56)for(let i=x;i<x+w;i+=56){const v=(rnd()-.5)*30;f.fillStyle=`rgb(${c[0]+v|0},${c[1]+v|0},${c[2]+v|0})`;f.fillRect(i+2,j+2,52,52)}};
 for(const a of BB_MAP.areas)TILE(a.x,a.y,a.w,a.h,a.c);
 // Textura de grão sobre tudo
 f.globalCompositeOperation='overlay';f.fillStyle=np;f.fillRect(0,0,WW,HH);f.globalCompositeOperation='source-over';
 for(let i=0;i<6000;i++){f.fillStyle=`rgba(${rnd()<.5?'70,52,30':'250,240,210'},${.12+rnd()*.2})`;const s=1.5+rnd()*4;f.beginPath();f.ellipse(rnd()*WW,rnd()*HH,s,s*.7,rnd()*3,0,7);f.fill()}
 f.strokeStyle='rgba(60,44,26,.28)';f.lineWidth=1.5;for(let i=0;i<600;i++){let x=rnd()*WW,y=rnd()*HH;f.beginPath();f.moveTo(x,y);for(let j=0;j<4;j++){x+=(rnd()-.5)*44;y+=(rnd()-.5)*44;f.lineTo(x,y)}f.stroke()}
 for(const a of BB_MAP.areas)if(a.type=='ct'||a.type=='t'){f.fillStyle=a.type=='ct'?'rgba(59,130,246,.2)':'rgba(245,158,11,.22)';f.fillRect(a.x,a.y,a.w,a.h)}
 // Bombsites: círculo, listras e a letra
 for(const s of SITES){f.save();f.beginPath();f.arc(s.x,s.y,s.r,0,7);f.fillStyle='rgba(239,68,68,.16)';f.fill();f.clip();f.strokeStyle='rgba(180,52,46,.22)';f.lineWidth=10;f.beginPath();for(let i=-200;i<200;i+=26){f.moveTo(s.x-80+i,s.y+80);f.lineTo(s.x+80+i,s.y-80)}f.stroke();f.restore();
  f.setLineDash([16,12]);f.strokeStyle='#a83a30';f.lineWidth=4;f.beginPath();f.arc(s.x,s.y,s.r,0,7);f.stroke();f.setLineDash([]);
  f.font='900 80px Impact,Arial Black,sans-serif';f.textAlign='center';f.fillStyle='rgba(160,50,40,.45)';f.fillText(s.n,s.x,s.y+28)}
 // Nomes pintados no chão (labels do mapa)
 f.font='900 38px Impact,Arial Black,sans-serif';f.textAlign='center';f.fillStyle='rgba(70,52,34,.4)';
 for(const[t,x,y] of BB_MAP.labels)f.fillText(t,x,y);
 // Radar (mapa em miniatura) e vinheta
 const k=512/WW,q=RD.getContext('2d');q.fillStyle='#7f94a6';q.fillRect(0,0,512,512);q.fillStyle='rgba(70,120,210,.4)';for(const u of UZ)q.fillRect(u[0]*k,u[1]*k,u[2]*k,u[3]*k);q.fillStyle='#1d2833';for(const[x,y,a,b] of WALLS)q.fillRect(x*k,y*k,a*k+.5,b*k+.5);
 const v=VG.getContext('2d'),gr=v.createRadialGradient(W/2,H/2,H*.35,W/2,H/2,H*.95);gr.addColorStop(0,'rgba(10,18,28,0)');gr.addColorStop(1,'rgba(10,18,28,.5)');v.fillStyle=gr;v.fillRect(0,0,W,H)}

/** Desenha as PAREDES e caixas uma vez só (sombras, topo com textura, lateral com tijolos e janelas). */

function buildWalls(){const g=WL.getContext('2d'),np=g.createPattern(noiseTile(128,.9),'repeat');
 for(const[x,y,a,b] of WALLS_R){const L=a<=80&&b<=80&&a>=40&&b>=40?12:22;g.save();g.shadowColor='rgba(40,28,14,.6)';g.shadowBlur=24;g.shadowOffsetX=18;g.shadowOffsetY=22;g.fillStyle='#000';g.fillRect(x,y-L,a,b+L);g.restore()}
 for(const[x,y,a,b] of WALLS_R){const cr=a<=80&&b<=80&&a>=40&&b>=40,L=cr?12:22;
  if(cr){g.fillStyle='#5a3d1e';g.fillRect(x,y+b-L,a,L);g.fillStyle='#a07745';g.fillRect(x,y-L,a,b);
   g.strokeStyle='#6b4a26';g.lineWidth=2;g.beginPath();for(let i=1;i<4;i++){g.moveTo(x,y-L+b*i/4);g.lineTo(x+a,y-L+b*i/4)}g.moveTo(x,y-L);g.lineTo(x+a,y-L+b);g.moveTo(x+a,y-L);g.lineTo(x,y-L+b);g.stroke();
   g.strokeStyle='#2a1c0e';g.lineWidth=3;g.strokeRect(x,y-L,a,b);continue}
  const s=g.createLinearGradient(0,y+b-L,0,y+b);s.addColorStop(0,'#a58a62');s.addColorStop(1,'#68503a');g.fillStyle=s;g.fillRect(x,y+b-L,a,L);
  g.strokeStyle='rgba(60,42,24,.4)';g.lineWidth=1.5;g.beginPath();for(let i=x+16;i<x+a;i+=26){g.moveTo(i,y+b-L);g.lineTo(i,y+b)}g.moveTo(x,y+b-L/2);g.lineTo(x+a,y+b-L/2);g.stroke();
  if(a>140)for(let i=x+40,n=0;i<x+a-30;i+=90,n++){g.fillStyle=n%4==0?'#3b6ea5':'#2a2118';g.fillRect(i,y+b-L+5,16,12)}
  g.fillStyle='#c4aa7e';g.fillRect(x,y-L,a,b);g.save();g.beginPath();g.rect(x,y-L,a,b);g.clip();
  for(let i=0;i<a*b/9000+2;i++){const bx=x+rnd()*a,by=y-L+rnd()*b,r=30+rnd()*80,q=g.createRadialGradient(bx,by,0,bx,by,r);q.addColorStop(0,rnd()<.5?'rgba(110,84,50,.22)':'rgba(255,240,200,.2)');q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(bx-r,by-r,r*2,r*2)}
  g.globalCompositeOperation='overlay';g.fillStyle=np;g.fillRect(x,y-L,a,b);g.restore();
  g.strokeStyle='#e0c99c';g.lineWidth=5;g.strokeRect(x+4,y-L+4,a-8,b-8);g.strokeStyle='#2a1f14';g.lineWidth=3;g.strokeRect(x,y-L,a,b)}}

/** Desenha uma rampa (listras, setas amarelas apontando para baixo e borda). */

function drawRamp(g,r){const dn=r.a==0?1:-1,cx=r.x+r.w/2,cy=r.y+r.h/2;g.save();g.fillStyle='#6f6048';g.fillRect(r.x,r.y,r.w,r.h);
 g.strokeStyle='rgba(30,22,12,.55)';g.lineWidth=3;g.beginPath();for(let j=r.y;j<=r.y+r.h;j+=14){g.moveTo(r.x,j);g.lineTo(r.x+r.w,j)}g.stroke();
 g.fillStyle='#f0c040';for(let k=-1;k<=1;k++){const y=cy+k*34*dn;g.beginPath();g.moveTo(cx-22,y-10*dn);g.lineTo(cx,y+10*dn);g.lineTo(cx+22,y-10*dn);g.lineTo(cx,y-2*dn);g.fill()}
 g.strokeStyle='#f0c040';g.lineWidth=6;g.strokeRect(r.x,r.y,r.w,r.h);g.restore()}

/** Pisos de dentro das casas, TETOS das casas, rampas no chão e o desenho do SUBSOLO. */

function buildExtra(){const f=FL.getContext('2d'),u=UL.getContext('2d');
 for(const h of HOUSES){const x=h.x+24,y=h.y+24,w=h.w-48,hh=h.h-48;f.fillStyle='#8a7655';f.fillRect(x,y,w,hh);
  for(let j=y;j<y+hh;j+=26){f.fillStyle=`rgba(${rnd()<.5?'60,40,20':'255,235,190'},.12)`;f.fillRect(x,j,w,24)}
  f.strokeStyle='rgba(40,28,14,.35)';f.lineWidth=2;f.beginPath();for(let j=y;j<y+hh;j+=26){f.moveTo(x,j);f.lineTo(x+w,j)}f.stroke();
  f.fillStyle='rgba(120,40,40,.35)';f.fillRect(x+w*.3,y+hh*.35,w*.4,hh*.3);
  const im=document.createElement('canvas');im.width=w;im.height=hh;const g=im.getContext('2d');g.fillStyle='#bda071';g.fillRect(0,0,w,hh);
  for(let i=0;i<w*hh/7000+2;i++){const bx=rnd()*w,by=rnd()*hh,r=25+rnd()*50,q=g.createRadialGradient(bx,by,0,bx,by,r);q.addColorStop(0,rnd()<.5?'rgba(110,84,50,.22)':'rgba(255,240,200,.2)');q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(bx-r,by-r,r*2,r*2)}
  g.globalCompositeOperation='overlay';g.fillStyle=g.createPattern(noiseTile(128,.9),'repeat');g.fillRect(0,0,w,hh);g.globalCompositeOperation='source-over';
  g.strokeStyle='#e0c99c';g.lineWidth=5;g.strokeRect(3,3,w-6,hh-6);g.strokeStyle='#2a1f14';g.lineWidth=3;g.strokeRect(0,0,w,hh);g.fillStyle='#6b5a42';g.fillRect(w*.2,hh*.3,36,36);g.fillRect(w*.6,hh*.55,28,28);h.img=im}
 for(const r of RAMPS)drawRamp(f,r);
 u.fillStyle='#14171b';for(const r of UZ)u.fillRect(r[0]-16,r[1]-16,r[2]+32,r[3]+32);
 u.fillStyle='#4b525a';for(const r of UZ)u.fillRect(r[0],r[1],r[2],r[3]);
 u.globalCompositeOperation='source-atop';u.globalAlpha=.4;u.fillStyle=u.createPattern(noiseTile(128,.9),'repeat');u.fillRect(0,0,WW,HH);u.globalAlpha=1;u.globalCompositeOperation='source-over';
 u.strokeStyle='rgba(20,24,28,.5)';u.lineWidth=2;for(const r of UZ){u.beginPath();for(let i=r[0];i<=r[0]+r[2];i+=70){u.moveTo(i,r[1]);u.lineTo(i,r[1]+r[3])}for(let j=r[1];j<=r[1]+r[3];j+=70){u.moveTo(r[0],j);u.lineTo(r[0]+r[2],j)}u.stroke()}
 for(const r of UZ)for(let i=r[0]+70;i<r[0]+r[2];i+=210)for(let j=r[1]+70;j<r[1]+r[3];j+=210){const g=u.createRadialGradient(i,j,2,i,j,90);g.addColorStop(0,'rgba(255,230,160,.35)');g.addColorStop(1,'rgba(255,230,160,0)');u.fillStyle=g;u.fillRect(i-90,j-90,180,180)}
 for(const r of RAMPS)drawRamp(u,r)}

/** sizeLayers(): redimensiona as camadas grandes (chão, paredes, subsolo) para o tamanho do mapa atual. */
function sizeLayers(){FL.width=WL.width=UL.width=WW;FL.height=WL.height=UL.height=HH}
