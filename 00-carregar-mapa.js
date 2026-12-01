/* ======================================================================
   js/00-carregar-mapa.js
   Descobre qual mapa usar e deixa o resultado na constante global BB_MAP.
     ?map=dust2  → mapa de maps/dust2.js (padrão)
     ?map=local  → mapa salvo pelo Editor de Mapas (botão "Testar")
   ====================================================================== */
const MAPA_ID=new URLSearchParams(location.search).get('map')||'dust2';
let MAPA_RAW=null;
if(MAPA_ID==='local'){
  // o editor guarda o mapa no localStorage (ou, como reserva, em window.name)
  try{MAPA_RAW=JSON.parse(localStorage.getItem('bb_custom_map')||'null')}catch(e){}
  if(!MAPA_RAW&&String(window.name).indexOf('BBMAP:')===0){try{MAPA_RAW=JSON.parse(window.name.slice(6))}catch(e){}}
}else MAPA_RAW=BB_MAPS[MAPA_ID];
if(!MAPA_RAW){alert('Mapa "'+MAPA_ID+'" não encontrado. Carregando dust2.');MAPA_RAW=BB_MAPS.dust2}
// BB.normalize completa o que faltar no mapa (IA, spawns...) para o jogo nunca quebrar
let BB_MAP=BB.normalize(MAPA_RAW);   // let: applyMap() troca o mapa quando o jogador escolhe outro no menu
