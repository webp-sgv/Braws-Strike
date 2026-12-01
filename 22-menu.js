/* ======================================================================
   js/22-menu.js
   MENU DE MODOS DE JOGO E LOBBY ONLINE
   Tela inicial: escolher o mapa e o modo — Clássico 3x3, Competitivo 5x5 ou Multiplayer online.
   O lobby online (criar/entrar em sala, escolher time) usa o NET de js/21-multiplayer.js.
   Para criar um modo novo, acrescente-o em MODES (js/01-config.js) e um botão em menuHTML().
   ====================================================================== */

/** Mapa escolhido no menu (id de BB_MAPS ou 'local' = mapa salvo pelo editor). */
let MENU_MAP=(typeof MAPA_ID!=='undefined'&&MAPA_ID)||'dust2';

/** Lista de mapas disponíveis: os de maps/ + o "meu mapa" do editor (se existir). */
function mapIds(){const ids=Object.keys(BB_MAPS);try{if(localStorage.getItem('bb_custom_map'))ids.push('local')}catch(e){}return ids}
const mapLabel=id=>id==='local'?'(meu mapa do editor)':((BB_MAPS[id]&&BB_MAPS[id].name)||id);
/** Dados brutos de um mapa (para aplicar ou enviar ao servidor). */
function rawMap(id){if(id==='local'){try{return JSON.parse(localStorage.getItem('bb_custom_map'))}catch(e){}}return BB_MAPS[id]||BB_MAPS.dust2}
const mapOptions=sel=>mapIds().map(id=>`<option value="${id}"${id===sel?' selected':''}>${mapLabel(id)}</option>`).join('');

/** Troca o mapa mostrado no fundo do menu. */
function chooseMap(id){MENU_MAP=id;applyMap(rawMap(id));spawn()}

/** Tela inicial. msg = aviso opcional (ex.: "conexão perdida"). */
function menuHTML(msg){
  return `<div class=mm><h1>BOMBA BRAWL</h1><p class=sub>Escolha o modo de jogo</p>`+
   (msg?`<p class=err>${msg}</p>`:'')+
   `<div class=mapr><label>Mapa <select id=mmMap>${mapOptions(MENU_MAP)}</select></label></div>
    <div class=modes>
     <button class=mode data-mode="3v3"><b>Clássico 3x3</b><span>Você e 2 aliados contra 3 inimigos (bots). Vence quem chegar a 3 rodadas.</span></button>
     <button class=mode data-mode="5v5"><b>Competitivo 5x5</b><span>Você e 4 aliados contra 5 inimigos (bots). Vence quem chegar a 5 rodadas.</span></button>
     <button class="mode on" data-mode="online"><b>Multiplayer online</b><span>Crie uma sala ou entre com um código e jogue com amigos (3x3 ou 5x5). Precisa do servidor Socket.io.</span></button>
    </div>
    <p class=hint><a href="editor/index.html" target="_blank">Abrir o Editor de Mapas</a></p></div>`;
}
function showMenu(msg){G.st='menu';ov(menuHTML(msg),'menu')}

/** Começa uma partida offline no modo escolhido ('3v3' ou '5v5'). */
function startMode(id){
  MODE=MODES[id];TS=MODE.ts;const m=G.mem;G=newG();G.mem=m;G.win=MODE.win;G.mode=id;
  spawn();buy();
}
/** Volta ao menu principal (sai da sala online, se estiver em uma). */
function toMenu(msg){
  if(NET.on||NET.sock)netLeave();
  TS=3;MODE=MODES['3v3'];const m=G.mem;G=newG();G.mem=m;G.st='menu';
  applyMap(rawMap(MENU_MAP));spawn();showMenu(msg||'');
}

/* ---------- multiplayer: telas de conexão e lobby ---------- */
const defUrl=()=>/^https?:/.test(location.protocol)?location.origin:'http://localhost:3000';
const getName=()=>{try{return localStorage.getItem('bb_name')||''}catch(e){return ''}};

/** Tela "Multiplayer online" (antes de entrar numa sala). */
function connectHTML(){
  return `<div class=mm><h1>Multiplayer</h1><p class=sub>Jogue com amigos em salas online</p>
   ${NET.err?`<p class=err>${NET.err}</p>`:''}
   <div class=form>
    <label>Seu nome <input id=nName maxlength=16 value="${getName()}" placeholder="Jogador"></label>
    <label>Servidor <input id=nUrl value="${NET.url||defUrl()}"></label>
    <div class=row2><button class=go data-m="create">Criar sala</button></div>
    <div class=row2><input id=nCode maxlength=4 placeholder="CÓDIGO" style="text-transform:uppercase"><button class=bt data-m="join">Entrar na sala</button></div>
   </div>
   <p class=hint>O dono da sala roda o jogo; os outros jogadores recebem a imagem dele. As vagas vazias viram bots.<br>Servidor: <code>npm install</code> e <code>npm start</code> na pasta do jogo.</p>
   <p><button class=bt data-m="back">Voltar</button></p></div>`;
}
/** Tela da sala (lobby): times, mapa, tamanho e botão iniciar (só o dono). */
function lobbyHTML(){
  const L=NET.lobby,me=NET.myId,host=L.host===me,mk=t=>L.players.filter(p=>p.team===t).map(p=>`<li${p.id===me?' class=me':''}>${p.name}${p.id===L.host?' ★':''}</li>`).join('')||'<li class=empty>—</li>';
  const cnt=t=>L.players.filter(p=>p.team===t).length;
  return `<div class=mm><h1>Sala ${L.code}</h1><p class=sub>Compartilhe o código com os amigos · ${L.players.length} jogador(es) · vagas vazias viram bots</p>
   ${NET.err?`<p class=err>${NET.err}</p>`:''}
   <div class=teams>
    <div class="team ct"><h3>Contra-terroristas ${cnt(0)}/${L.ts}</h3><ul>${mk(0)}</ul><button class=bt data-m="team0">Entrar no CT</button></div>
    <div class="team t"><h3>Terroristas ${cnt(1)}/${L.ts}</h3><ul>${mk(1)}</ul><button class=bt data-m="team1">Entrar no T</button></div>
   </div>
   ${host?`<div class=form><label>Mapa <select id=nMap>${mapOptions(L.map)}</select></label>
     <label>Tamanho <select id=nTs><option value=3${L.ts==3?' selected':''}>3x3</option><option value=5${L.ts==5?' selected':''}>5x5</option></select></label>
     <button class=go data-m="start">Iniciar partida</button></div>`:`<p class=hint>Aguardando o dono da sala iniciar a partida… (mapa: ${mapLabel(L.map)}, ${L.ts}x${L.ts})</p>`}
   <p><button class=bt data-m="leave">Sair da sala</button></p></div>`;
}
/** Redesenha a tela online conforme o estado (lobby ou conexão). */
function renderNetUI(){if(NET.on||G.st!=='menu')return;ov(NET.lobby?lobbyHTML():connectHTML(),'menu')}

function netCreate(){
  const name=$('nName').value.trim()||'Host',url=$('nUrl').value.trim()||defUrl();try{localStorage.setItem('bb_name',name)}catch(e){}
  NET.err='Conectando…';renderNetUI();NET.err='';
  netConnect(url,()=>NET.sock.emit('lobby:create',{name,ts:3,map:MENU_MAP,mapData:rawMap(MENU_MAP)}),e=>{NET.err=e;renderNetUI()});
}
function netJoin(){
  const name=$('nName').value.trim()||'Jogador',url=$('nUrl').value.trim()||defUrl(),code=($('nCode').value||'').toUpperCase().trim();try{localStorage.setItem('bb_name',name)}catch(e){}
  if(code.length<4){NET.err='Digite o código de 4 letras.';return renderNetUI()}
  NET.err='';netConnect(url,()=>NET.sock.emit('lobby:join',{name,code}),e=>{NET.err=e;renderNetUI()});
}

/** Cliques do menu e do lobby (delegados no painel #ov). */
$('ov').addEventListener('click',e=>{
  const b=e.target.closest('[data-mode],[data-m]');if(!b||G.st!=='menu')return;
  const mode=b.dataset.mode,m=b.dataset.m;
  if(mode=='3v3'||mode=='5v5')startMode(mode);
  else if(mode=='online'){NET.err='';NET.lobby=null;ov(connectHTML(),'menu')}
  else if(m=='back')showMenu();
  else if(m=='create')netCreate();
  else if(m=='join')netJoin();
  else if(m=='team0'||m=='team1')NET.sock&&NET.sock.emit('lobby:team',{team:m=='team1'?1:0});
  else if(m=='start'){NET.err='';NET.sock&&NET.sock.emit('lobby:start')}
  else if(m=='leave'){netLeave();showMenu()}
});
$('ov').addEventListener('change',e=>{
  if(e.target.id=='mmMap'){chooseMap(e.target.value)}
  else if(e.target.id=='nMap'||e.target.id=='nTs'){const ts=+($('nTs').value),map=$('nMap').value;MENU_MAP=map;NET.sock&&NET.sock.emit('lobby:cfg',{ts,map,mapData:rawMap(map)})}
});
