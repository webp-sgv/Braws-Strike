/* ======================================================================
   js/03-navegacao.js
   NAVEGAÇÃO DOS BOTS (PATHFINDING)
   Grade de células, mapas de distância, caminho suave e movimento com aceleração.
   ====================================================================== */

/** NAVEGAÇÃO. CS = tamanho de cada célula da grade; NG = nº de células por lado. */

const CS=40;let NG=Math.ceil(WW/CS);

/** Cache: grade de células livres de cada andar (GR) e mapas de distância por destino (FLD2). */

let GR=[null,null],FLD2=[{},{}];

/** grid(z): monta a grade de células livres(1)/bloqueadas(0) do andar z. No andar de cima evita o desenho das rampas. */

function grid(z){const g=new Uint8Array(NG*NG);for(let y=0;y<NG;y++)for(let x=0;x<NG;x++){const cx=x*CS+20,cy=y*CS+20;g[y*NG+x]=(hit(cx,cy,18,z)||(!z&&RAMPS.some(r=>cx>r.x-20&&cx<r.x+r.w+20&&cy>r.y-20&&cy<r.y+r.h+20)))?0:1}return GR[z]=g}

/** field(gx,gy,z): mapa de distâncias (busca em largura) de cada célula até o destino. Guardado em cache. */

function field(gx,gy,z=0){const G2=GR[z]||grid(z);let k=Math.min(NG-1,gy/CS|0)*NG+Math.min(NG-1,gx/CS|0);const key=k;if(FLD2[z][key])return FLD2[z][key];
 if(!G2[k]){let bd=1e9;const x0=k%NG,y0=k/NG|0;for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const nx=x0+dx,ny=y0+dy;if(nx<0||ny<0||nx>=NG||ny>=NG)continue;const n=ny*NG+nx;if(G2[n]&&dx*dx+dy*dy<bd){bd=dx*dx+dy*dy;k=n}}}
 const d=new Int16Array(NG*NG).fill(-1),q=[k];d[k]=0;
 for(let i=0;i<q.length;i++){const c=q[i],cx=c%NG,cy=c/NG|0;for(const[dx,dy] of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=cx+dx,ny=cy+dy;if(nx<0||ny<0||nx>=NG||ny>=NG)continue;const n=ny*NG+nx;if(d[n]<0&&G2[n]){d[n]=d[c]+1;q.push(n)}}}
 FCN[z]=(FCN[z]||0)+1;if(FCN[z]>300){FLD2[z]={};FCN[z]=0}return FLD2[z][key]=d}

/** Contador para esvaziar o cache de caminhos quando ele cresce demais. */

let FCN=[0,0];

/** Tira o personagem de dentro de uma parede (empurra para o espaço livre mais próximo). */

function unstick(e){const z=e.z|0;if(!hit(e.x,e.y,e.r,z))return;for(let rad=4;rad<=80;rad+=4)for(let i=0;i<16;i++){const a=i*.3927,x=e.x+Math.cos(a)*rad,y=e.y+Math.sin(a)*rad;if(!hit(x,y,e.r,z)){e.x=x;e.y=y;return}}}

/** walkLine: dá para andar em linha reta de um ponto a outro sem bater em nada? */

function walkLine(x0,y0,x1,y1,r,z){const d=Math.hypot(x1-x0,y1-y0),n=Math.ceil(d/12);for(let i=1;i<=n;i++){const t=i/n;if(hit(x0+(x1-x0)*t,y0+(y1-y0)*t,r,z))return 0}return 1}

/** pathPt: próximo ponto do caminho = o mais distante que dá para alcançar em linha reta seguindo o mapa de distâncias (caminho suave, sem zigue-zague). */

function pathPt(e,gx,gy,gz){const G2=GR[gz]||grid(gz),f=field(gx,gy,gz);let cx=Math.min(NG-1,e.x/CS|0),cy=Math.min(NG-1,e.y/CS|0);
 if(f[cy*NG+cx]<0){let bd=1e9,bc=null;for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){const nx=cx+dx,ny=cy+dy;if(nx<0||ny<0||nx>=NG||ny>=NG)continue;const n=ny*NG+nx;if(f[n]>=0&&dx*dx+dy*dy<bd){bd=dx*dx+dy*dy;bc=[nx,ny]}}if(!bc)return null;cx=bc[0];cy=bc[1]}
 const cells=[];let cur=f[cy*NG+cx];
 for(let i=0;i<16&&cur>0;i++){let best=null,bv=cur;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const nx=cx+dx,ny=cy+dy;if(nx<0||ny<0||nx>=NG||ny>=NG)continue;const n=ny*NG+nx;if(f[n]<0||!G2[n])continue;if(dx&&dy&&(!G2[cy*NG+nx]||!G2[ny*NG+cx]))continue;if(f[n]<bv){bv=f[n];best=[nx,ny]}}if(!best)break;cx=best[0];cy=best[1];cur=bv;cells.push([cx*CS+20,cy*CS+20])}
 let pt=cells.length?cells[0]:[gx,gy];for(let j=cells.length-1;j>=0;j--){if(walkLine(e.x,e.y,cells[j][0],cells[j][1],e.r+3,e.z|0)){pt=cells[j];break}}
 return pt}

/** drive: aplica velocidade com aceleração suave e move o personagem (movimento natural). */

function drive(e,ux,uy,sp,dt){const k=Math.min(1,dt*10);e.vx=(e.vx||0)+(ux*sp-(e.vx||0))*k;e.vy=(e.vy||0)+(uy*sp-(e.vy||0))*k;mv(e,e.vx*dt,e.vy*dt)}

/** steer(e,gx,gy,dt,m,gz): leva o bot até o destino pelo melhor caminho, desviando de obstáculos e se destravando quando fica preso. */

function steer(e,gx,gy,dt,m=1,gz){gz=gz===undefined?(e.z|0):gz;const dg=Math.hypot(gx-e.x,gy-e.y);if(dg<16)return null;
 let px=gx,py=gy;
 if((e.z|0)==gz){e.pc=(e.pc||0)-dt;
  if(e.pc<=0||!e.pt||!e.pg||Math.hypot(e.pg[0]-gx,e.pg[1]-gy)>60||Math.hypot(e.pt[0]-e.x,e.pt[1]-e.y)<16){e.pc=.18+Math.random()*.1;e.pg=[gx,gy];e.pt=walkLine(e.x,e.y,gx,gy,e.r+3,gz)?[gx,gy]:pathPt(e,gx,gy,gz)}
  if(e.pt){px=e.pt[0];py=e.pt[1]}}else e.pt=null;
 let a=Math.atan2(py-e.y,px-e.x);if(e.tn>0){e.tn-=dt;a+=e.ta}
 const sp=spd(e)*m,ox=e.x,oy=e.y;drive(e,Math.cos(a),Math.sin(a),sp,dt);
 if(Math.hypot(e.x-ox,e.y-oy)<sp*dt*.25){e.sk=(e.sk||0)+dt;
  if(e.sk>.3&&!(e.tn>0)){e.tn=.5+Math.random()*.4;e.ta=(Math.random()<.5?-1:1)*(1+Math.random()*.6);e.pt=null;e.pc=0}
  if(e.sk>1.2){e.sk=0;unstick(e);e.vx=0;e.vy=0;e.tn=.8}}else e.sk=Math.max(0,(e.sk||0)-dt*2);
 return a}
