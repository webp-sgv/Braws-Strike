/* ======================================================================
   js/09-itens-drops.js
   ARMAS E UTILITÁRIOS NO CHÃO
   Quando alguém morre, a arma principal, a pistola (se não for a Glock inicial), a Zeus e as granadas
   caem no chão (DROPS). Dá para pegar:
     • jogador: tecla E (ou botão PEGAR no celular) perto do item
     • bots: pegam sozinhos quando estão sem arma principal / sem aquela granada
   Se o espaço da arma já estiver ocupado, a arma atual é largada no chão (como no CS).
   ====================================================================== */

/** DROPS = itens no chão: {k:'w'|'n', id, am (munição) | n (quantidade), x, y, z, t (idade), rot, id2}. */
let DROPS=[],DROPID=1;

/** Nome legível de um item caído. */
const dropName=d=>d.k=='n'?(ITM[d.id][0]+(d.n>1?' x'+d.n:'')):WP[d.id].n;

/** Joga um item no chão perto de (x,y). */
function addDrop(o,x,y,z){o.x=x+(Math.random()-.5)*34;o.y=y+(Math.random()-.5)*34;o.t=0;o.z=z|0;o.rot=(Math.random()-.5)*.9;o.id2=DROPID++;DROPS.push(o);return o}

/** dropLoot(t): o personagem t morreu — larga o equipamento. */
function dropLoot(t){
  const v=t.inv;if(!v)return;
  if(v.pri)addDrop({k:'w',id:v.pri,am:t.am[v.pri]!=null?t.am[v.pri]:WP[v.pri].mag},t.x,t.y,t.z);
  if(v.sec&&v.sec!='glock')addDrop({k:'w',id:v.sec,am:t.am[v.sec]!=null?t.am[v.sec]:WP[v.sec].mag},t.x,t.y,t.z);
  if(v.zeus)addDrop({k:'w',id:'zeus',am:1},t.x,t.y,t.z);
  for(const k in v.nd)if(v.nd[k]>0)addDrop({k:'n',id:k,n:v.nd[k]},t.x,t.y,t.z);
}

/** Item caído mais próximo (dentro do raio r) para a entidade e. */
function nearestDrop(e,r){let b=null,bd=r*r;for(const d of DROPS){if((d.z|0)!=(e.z|0))continue;const q=(d.x-e.x)**2+(d.y-e.y)**2;if(q<bd){bd=q;b=d}}return b}

/** pickup(e,d): a entidade e pega o item d. Retorna true se pegou. */
function pickup(e,d,sw){
  if(!e.alive||DROPS.indexOf(d)<0)return false;
  if(d.k=='n'){
    const have=e.inv.nd[d.id]||0,mx=NMAX[d.id];if(have>=mx)return false;
    const take=Math.min(d.n,mx-have);e.inv.nd[d.id]=have+take;d.n-=take;if(d.n<=0)DROPS.splice(DROPS.indexOf(d),1);
    click(e,520);return true;
  }
  const w=WP[d.id],slot=w.s=='pi'?'sec':w.s=='eq'?'zeus':'pri';
  if(slot=='zeus'){if(e.inv.zeus)return false;e.inv.zeus=1;e.am.zeus=d.am;DROPS.splice(DROPS.indexOf(d),1);click(e,520);return true}
  const cur=e.inv[slot];if(cur==d.id)return false;
  DROPS.splice(DROPS.indexOf(d),1);
  if(cur){const dr=addDrop({k:'w',id:cur,am:e.am[cur]!=null?e.am[cur]:WP[cur].mag},e.x,e.y,e.z);dr.t=-1.2}   // larga a arma atual (sem pegar de volta na hora)
  e.inv[slot]=d.id;e.am[d.id]=d.am;
  if(sw!==false||slot=='pri'){e.cur=d.id;e.w=w;e.rl=0;e.cd=.3}
  click(e,520);return true;
}

/** tryPickup(e): pega o item mais próximo (jogador apertou E). */
function tryPickup(e){const d=nearestDrop(e,60);return d?pickup(e,d,true):false}
/** Versão do jogador local: no cliente online, pede ao host. */
function tryPickupNet(e){if(NET.on&&NET.role=='client'){netAct('pick');return true}return tryPickup(e)}

/** botPickup(e,dt): bot sem arma principal/granada vai buscar um item próximo. Retorna true enquanto está indo. */
function botPickup(e,dt){
  if(G.intro>0||e.hasBomb)return false;
  let best=null,bd=1e9;
  for(const d of DROPS){
    if(d.t<.8||(d.z|0)!=(e.z|0))continue;
    const want=d.k=='n'?(e.inv.nd[d.id]||0)<NMAX[d.id]:(WP[d.id].s!='pi'&&WP[d.id].s!='eq'&&!e.inv.pri)||(WP[d.id].s=='pi'&&e.inv.sec=='glock'&&d.id!='glock'&&WP[d.id].p>=500&&!e.inv.pri);
    if(!want)continue;const q=Math.hypot(d.x-e.x,d.y-e.y);if(q<bd&&q<(d.k=='w'?420:260)){bd=q;best=d}
  }
  if(!best)return false;
  if(bd<30){pickup(e,best,true);return false}
  const a=steer(e,best.x,best.y,dt,1.05);if(a!==null)turnTo(e,a,dt*8);return true;
}

/** Desenha os itens no chão (brilho, ícone da arma ou da granada e o nome quando o jogador está perto). */
function drawDrops(){
  const t=performance.now()/1000,v=viewTarget()||P;
  for(const d of DROPS){
    if((d.z|0)!=cam.z)continue;if(d.x<cam.x-60||d.x>cam.x+W+60||d.y<cam.y-60||d.y>cam.y+H+60)continue;
    const bob=Math.sin(t*3+d.id2)*1.6,g=X.createRadialGradient(d.x,d.y,2,d.x,d.y,36);
    g.addColorStop(0,'rgba(255,225,120,.42)');g.addColorStop(1,'rgba(255,225,120,0)');X.fillStyle=g;X.beginPath();X.arc(d.x,d.y,36,0,7);X.fill();
    if(d.k=='w'){const ic=ICON(d.id),w=46,h=w*ic.height/ic.width;X.save();X.translate(d.x,d.y+bob);X.rotate(d.rot);X.shadowColor='rgba(0,0,0,.55)';X.shadowBlur=6;X.drawImage(ic,-w/2,-h/2,w,h);X.restore()}
    else nadeIcon(d.id,d.x,d.y+bob,1.15,0);
    if(v&&v.alive!==false&&dist(v,d)<60)tx(dropName(d),d.x,d.y-26,12,'#fff');
  }
}

/** Aviso "[E] Pegar ..." na tela (PC) quando o jogador está perto de um item. */
function pickupHUD(){
  if(!P||!P.alive||G.st!='play'||isT)return;
  if(bomb.planted&&dist(P,bomb)<70)return;
  const d=nearestDrop(P,60);if(d)tx('[E] Pegar '+dropName(d),480,430,16,'#fff');
}
