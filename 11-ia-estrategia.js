/* ======================================================================
   js/11-ia-estrategia.js
   IA — ESTRATÉGIA DE TIME
   Informação compartilhada (visto/ouvido), planos dos terroristas, posições dos CT,
   aprendizado do estilo do jogador e comportamento tático (rotas, defesa, retake).
   ====================================================================== */

/** INTELIGÊNCIA DOS BOTS. INT[time] = o que cada time sabe sobre o inimigo (visto ou ouvido). */

let INT=[[],[]];

/** Nomes dos planos dos terroristas (aparecem no texto de fim de rodada). */

const PN={rush:'rush rápido',split:'divisão com lurker',exec:'execução com utilitários',fake:'finta',tun:'ataque pelo subsolo'};

/** inf(time,x,y,id,certo): registra uma informação sobre um inimigo. certo=1 → visto; 0 → só ouvido (posição aproximada). */

function inf(t,x,y,id,sure){const L=INT[t],o=L.find(v=>v.id==id),z=(ents[id]&&ents[id].z)|0;if(o){o.x=x;o.y=y;o.t=G.time;o.z=z;if(sure)o.sure=1}else L.push({x,y,id,t:G.time,sure:sure?1:0,z})}

/** hear(e,raio): barulho do personagem e (tiro/passos) — bots inimigos dentro do raio ouvem. */

function hear(e,r){for(const b of ents)if(b.alive&&b.team!=e.team&&!b.hu&&dist(b,e)<r)inf(b.team,e.x+(Math.random()-.5)*140,e.y+(Math.random()-.5)*140,e.id,0)}

/** Terroristas jogam fumaça/flash/molotov ao entrar no site. */

function utilT(e,si){if(e.thrown)return;e.thrown=1;const u=UT[si],nd=e.inv.nd;for(const k of['sm','fl','mo','he'])if(nd[k]>0){const t=u[k=='he'?'mo':k];throwN(e,k,t[0],t[1])}}

/** cover(s) = quantos CT vivos protegem o site s · known(s) = quantos inimigos o time CT sabe que estão lá. */

const cover=s=>ents.filter(o=>o.alive&&o.team==0&&dist(o,SITES[s])<900).length,known=s=>INT[0].filter(v=>G.time-v.t<7&&dist(v,SITES[s])<900).length;

/** Site com mais informação de inimigos (usado pelos CT para rotacionar). */

function intelSite(){let best=null,bw=0;for(let s=0;s<2;s++){const w=known(s);if(w>bw){bw=w;best=s}}return best}

/** PLANO DOS TERRORISTAS: escolhe site e jogada (rush, divisão, execução, finta, subsolo) usando o que aprendeu do jogador. */

function planT(){const m=G.mem,pA=(m.zA+.5)/(m.zA+m.zB+1),sw=[1-pA+.2,pA+.2],s=Math.random()*(sw[0]+sw[1])<sw[0]?0:1,o=1-s;
 // Peso de cada plano = base × quanto deu certo (e.ps) — repete o que funciona.
 const Wt={rush:m.agg<.45?1.6:.8,split:1,exec:m.agg>=.45?1.6:.9,fake:.7,tun:UG[0].length&&UG[1].length?.9:0};let tw=0;const pn=Object.keys(Wt).map(k=>{const w=Wt[k]*Math.exp(.6*(m.ps[k]||0));tw+=w;return[k,w]});
 let r=Math.random()*tw,pl='rush';for(const[k,w] of pn){r-=w;if(r<=0){pl=k;break}}
 // Distribui as rotas para os 3 terroristas.
 G.plan={n:pl,s};const Ts=ents.filter(e=>e.team==1),ca=Ts.find(e=>e.hasBomb),ot=Ts.filter(e=>e!==ca);
 for(const e of Ts){e.wi=0;e.dl=0;e.thrown=0;e.stg=0;e.rr=null;e.mul=pl=='rush'?1.1:1;e.rt=RT[s].main;e.role='entry'}
 if(pl=='split'){const l=ot[0];l.rt=RT[s].mid;l.dl=3;l.role='lurk'}
 if(pl=='fake'){const f=ot[0];f.rt=RT[o].main;f.rr={t:14,rt:RT[s].mid};f.role='fake'}
 if(pl=='tun'){for(const e of Ts){e.rt=UG[s];e.mul=1.05}}
 G.read='Terroristas: '+PN[pl]+' no site '+'AB'[s]+'. Eles percebem que você '+(m.rounds?(pA>.55?'defende mais o A':pA<.45?'defende mais o B':'alterna entre os sites')+(m.agg>=.45?' e joga agressivo':' e joga mais seguro'):'ainda é uma incógnita')+'.'}

/** POSIÇÕES DOS CT ALIADOS: cobre o site que o jogador costuma deixar livre e o site mais atacado. */

function planCT(){
 const m=G.mem,pA=(m.zA+.5)/(m.zA+m.zB+1),A=ents.filter(e=>e.team==0&&!e.hu),pc=m.rounds?(pA>.5?0:1):(Math.random()<.5?0:1),tl=(m.tS[0]+.5)/(m.tS[0]+m.tS[1]+1)>.5?0:1;
 // distribui os bots CT: cobre o site que o jogador deixa livre, o site mais atacado, o outro site e o meio
 const pat=[1-pc,(tl==1-pc?2:tl),pc,2,1-pc],sl=shuf([0,1,2]);
 A.forEach((a,k)=>{a.hs=pat[k%pat.length];a.hslot=k<3?sl[k]:(sl[k%3]+1)%3})}

/** APRENDIZADO: ao fim da rodada atualiza onde o jogador joga, quão agressivo é e se a estratégia dos T funcionou. */

function learn(w){const m=G.mem;m.rounds++;m.zA*=.85;m.zB*=.85;m.zM*=.85;m.agg=m.agg*.6+Math.min(1,(m.adv||0)/1300)*.4;m.adv=0;const k=G.plan.n;m.ps[k]=Math.max(-3,Math.min(3,(m.ps[k]||0)+(w==1?1:-1)));m.tS[G.plan.s]++}

/** strat(e,dt): comportamento ESTRATÉGICO do bot quando não há inimigo à vista (rotas, defesa, retake, pós-plant). */

function strat(e,dt){
 // agressividade individual do bot (0.45–1)
 e.ag=e.ag||(.45+Math.random()*.55);
 // I = o que o time sabe sobre os inimigos (visto ou ouvido nos últimos 8s)
 const I=INT[e.team].filter(v=>G.time-v.t<8&&(v.z|0)==(e.z|0));let gx=e.x,gy=e.y,m=1,gz=e.z|0,fx=null;
 // TERRORISTAS: seguem o plano da rodada (G.plan): rush, divisão, execução, finta ou subsolo.
 if(e.team){const pl=G.plan,s=SITES[pl.s];
  // Bomba plantada: ocupa posições de pós-plant e contesta quem aparecer.
  if(bomb.planted){const p=POST[bomb.site=='A'?0:1][(e.id+Math.floor(G.time/5))%3];gx=p[0];gy=p[1];fx=CTC;
   const hn=I.find(v=>v.sure&&dist(v,e)<420&&dist(v,bomb)<700);if(hn){gx=hn.x;gy=hn.y;m=.9}}
  else{
   // Finta: depois de um tempo o bot muda para a rota real.
   if(e.rr&&G.time>e.rr.t){e.rt=e.rr.rt;e.wi=0;e.rr=null;e.role='entry';e.thrown=0}
   // Depois de 70s todos entram de uma vez (pressão de tempo).
   if(G.time>70)G.go=1;
   m=(G.time<e.dl?.5:e.mul)*(G.time>70?1.15:1);
   // Segue os waypoints da rota; na execução espera o grupo antes de entrar.
   if(e.wi<e.rt.length){const w=e.rt[e.wi];gx=w[0];gy=w[1];gz=w[2]|0;
    if(dist(e,w)<110){
     if(pl.n=='exec'&&e.wi==1&&!G.go&&(e.sw=(e.sw||0)+dt)<7){e.stg=1;gx=e.x;gy=e.y;fx=[s.x,s.y]}
     else{e.wi++;if(e.wi==e.rt.length-1)utilT(e,e.role=='fake'?1-pl.s:pl.s)}}}
   // Terminou a rota: o portador vai plantar; os outros patrulham o site.
   else if(e.hasBomb){gx=s.x;gy=s.y}
   else{const p=POST[pl.s][(e.id+Math.floor(G.time/4))%3];gx=p[0];gy=p[1];fx=CTC}
   const hn=I.find(v=>v.sure&&dist(v,e)<600);if(hn&&!e.hasBomb&&e.role!='fake'&&(e.wi>=e.rt.length-1||e.ag>.7)){gx=hn.x;gy=hn.y;m=.95}}
 }else{
  // DEFENSORES (CT) — retake: junta o grupo no ponto de espera e entra com utilitários.
  // Ordem de rádio do jogador (tem prioridade sobre a tática normal)
  const ro=G.order?radioOrder(e,I):null;
  if(ro){gx=ro[0];gy=ro[1];m=ro[2];if(ro[3])fx=ro[3]}
  else if(bomb.planted){const st=RETAKE[bomb.site=='A'?0:1],bots=ents.filter(o=>o.alive&&o.team==0&&!o.hu),kn=I.filter(v=>dist(v,bomb)<650).length;fx=[bomb.x,bomb.y];
   if(!G.rt&&kn>0&&bots.length>=2&&bomb.t>16&&!bots.every(o=>dist(o,st)<420)){gx=st[0];gy=st[1]}
   else{G.rt=1;gx=bomb.x;gy=bomb.y;m=1.15;if(kn>0&&dist(e,bomb)<430&&!e.thr){e.thr=1;for(const k of['mo','sm','fl'])if(e.inv.nd[k]>0)throwN(e,k,bomb.x,bomb.y)}}}
  // DEFENSORES (CT) — defesa: segura o ângulo do site, rotacionando se houver informação em outro lugar.
  else{let hs=e.hs;const is=intelSite();if(is!=null&&is!=hs&&cover(is)<=known(is)){hs=is;m=1.15}
   // A cada 2,5–6s escolhe: dar peek, trocar de ângulo ou segurar.
   e.mt=(e.mt||0)-dt;
   if(e.mt<=0){const r=Math.random();e.mt=2.5+Math.random()*3.5;e.md=r<.15+.45*e.ag?'peek':r<.75?'move':'hold';if(e.md=='peek')e.pk=Math.random()*3|0;if(e.md=='move')e.hslot=(e.hslot+1)%3}
   const p=e.md=='peek'?PEEK[hs][e.pk%3]:(hs==2?MIDH[e.hslot%2]:HOLDS[hs][e.hslot%3]);gx=p[0];gy=p[1];fx=FACE[hs];
   const hn=I.find(v=>v.sure&&dist(v,e)<560&&G.time-v.t<5);if(hn){gx=hn.x;gy=hn.y;m=.95}}}
 // Anda até o destino; se chegou, olha em volta.
 const a=steer(e,gx,gy,dt,m,gz);
 if(a!==null)turnTo(e,a,dt*8);
 else{drive(e,0,0,0,dt);const f=fx||(e.team?CTC:MIDC);turnTo(e,Math.atan2(f[1]-e.y,f[0]-e.x)+Math.sin(G.time*1.7+e.id*2)*.5,dt*3)}}
