/* ======================================================================
   js/14-compra.js
   MENU DE COMPRA (HTML sobre o canvas)
   Layout CS2 no PC e abas no celular, tempo de compra e atalhos.
   ====================================================================== */

/** ov(html,classe): mostra um painel HTML sobre o jogo (menu de compra, tela final). */

function ov(h,cls){const o=$('ov');o.style.display=cls?'block':'flex';o.className=cls||'';o.innerHTML=h}

/** owned(id): você já tem esse item? */

const ownedBy=(v,id)=>WP[id]?(v.pri==id||v.sec==id||(id=='zeus'&&!!v.zeus)):id=='vest'?v.ar>=100:id=='helm'?!!v.hl:v.nd[id]>=NMAX[id];
const owned=id=>ownedBy(G.inv,id);

/** buyItem(id): compra um item se tiver dinheiro e ainda não tiver. */

/** buyFor(pe,e,id): compra para um jogador. pe = {inv,money,cb} (você = G; jogador online = NET.peers[id]); e = o personagem dele (ou null). */
function buyFor(pe,e,id){
 const o=info(id);if(ownedBy(pe.inv,id)||pe.money<o.p)return 0;pe.money-=o.p;const v=pe.inv;
 if(WP[id]){const s=WP[id].s;if(s=='pi')v.sec=id;else if(s=='eq')v.zeus=1;else v.pri=id}
 else if(id=='vest')v.ar=100;else if(id=='helm'){v.ar=100;v.hl=1}else v.nd[id]++;
 pe.cb.push(id);if(e){equip(e);e.ar=v.ar}click(null,700);return 1}
/** buyItem(id): você compra. No cliente online o pedido vai para o host. */
function buyItem(id){if(NET.on&&NET.role=='client'){netSend('buy',{id});return 0}return buyFor(G,P,id)}
/** autoFor(pe,e): compra automática (melhor arma que dá, colete e fumaça). */
function autoFor(pe,e){for(const id of['ak47','sg553','galil','mp7','nova','mac10','deagle'])if(pe.money>=WP[id].p+(pe.inv.ar?0:650)){buyFor(pe,e,id);break}if(!buyFor(pe,e,'helm'))buyFor(pe,e,'vest');buyFor(pe,e,'sm')}

/** bi/rb/ab/key1: ações do menu — comprar item, recomprar, compra automática, atalhos numéricos. */

function bi(id){buyItem(id);G.bm=null;renderBuy()}

function rb(){if(NET.on&&NET.role=='client'){netSend('rebuy');return}for(const id of G.prev)buyFor(G,P,id);renderBuy()}

function ab(){if(NET.on&&NET.role=='client'){netSend('auto');return}autoFor(G,P);renderBuy()}

function key1(n){if(G.bm==null)G.bm=n-1;else{const id=MENU[G.bm][1][n-1];G.bm=null;if(id)buyItem(id)}renderBuy()}

/** buy(): abre a fase de compra com contagem regressiva (se acabar, a rodada começa sozinha). */

function buy(){G.st='buy';G.buyT=G.round==1?30:20;G.bm=null;G.cb=[];renderBuy()}

/** renderBuy(): desenha o menu de compra (5 colunas no PC; abas no celular). */

function renderBuy(){const mob=isT||innerWidth<760,v=G.inv,bs=Math.max(0,Math.ceil(G.buyT));G.tab=G.tab||0;
 const cols=MENU.map((c,ci)=>`<div class='col${G.bm!=null&&G.bm!=ci?' dim':''}${G.tab==ci?' sel':''}'><h3><b>${ci+1}</b>${c[0]}</h3>`+c[1].map((id,i)=>{const o=info(id),ow=owned(id),no=!ow&&G.money<o.p;return`<button class='it${ow?' ow':''}${no?' no':''}' data-id='${id}'><span class=k>${i+1}</span><span class=nm>${o.n}</span><img class=ic src='${ICONURL(id)}' alt=''><span class=pr>$${o.p}</span></button>`}).join('')+'</div>').join('');
 const tabs=MENU.map((c,i)=>`<button class='tb${G.tab==i?' on':''}' data-tab='${i}'>${c[0]}</button>`).join('');
 const L=[['Primária',v.pri&&WP[v.pri].n],['Secundária',WP[v.sec].n],['Colete',v.hl?'Kevlar + Capacete':v.ar?'Kevlar':null],['Zeus',v.zeus?'Zeus x27':null],['Granadas',Object.keys(v.nd).filter(n=>v.nd[n]).map(n=>ITM[n][0]+(v.nd[n]>1?' x'+v.nd[n]:'')).join(', ')||null]];
 const chips=L.map(r=>`<span>${r[0]}: <b>${r[1]||'-'}</b></span>`).join(''),lb=(s,t)=>mob?t:s+' '+t;
 ov(`<div class=bm><div class=bh><span class=mo>$${G.money}</span><span>Tempo de compra restante <b id=bt>00:${String(bs).padStart(2,'0')}</b></span></div><div class=tabs>${tabs}</div><div class=chips>${chips}</div><div class=cols>${cols}</div></div><div class=side><h3>Seu equipamento</h3>${L.map(r=>`<p><span>${r[0]}</span><b>${r[1]||'-'}</b></p>`).join('')}<small>Se você sobreviver à rodada, mantém o equipamento. Se morrer, perde tudo. Sem comprar, a rodada começa sozinha quando o tempo acabar.</small></div><div class=mL>$${G.money}</div><div class=ft><button data-f='rb'>${lb('[F4]','Recomprar')}</button><button data-f='ab'>${lb('[F3]','Compra auto')}</button><button data-f='go'>${lb('[Enter]','Começar')}</button>${mob?'':"<button data-f='back'>[Esc] Voltar</button>"}</div>`,mob?'buy m':'buy')}

/** go(): termina a compra e começa a rodada. */

function go(){if(G.st!='buy')return;au();$('ov').style.display='none';G.st='play';G.intro=1.2}

/** stab(i): troca a aba do menu no celular. */

function stab(i){G.tab=i;renderBuy()}

/** Esconde o aviso 'gire o celular'. */

function rotHide(){$('rot').style.display='none'}

// Cliques no menu de compra (itens, abas e botões do rodapé).

$('ov').addEventListener('click',e=>{const t=e.target,b=t.closest('[data-id]');if(b){bi(b.dataset.id);return}const tb=t.closest('[data-tab]');if(tb){stab(+tb.dataset.tab);return}const f=t.closest('[data-f]');if(f){const n=f.dataset.f;if(n=='rb')rb();else if(n=='ab')ab();else if(n=='go')go();else{G.bm=null;renderBuy()}}});
