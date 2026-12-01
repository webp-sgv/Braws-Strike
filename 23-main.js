/* ======================================================================
   js/23-main.js
   INICIALIZAÇÃO E LOOP PRINCIPAL (deve ser o ÚLTIMO arquivo carregado)
   ====================================================================== */

/** Controle de tempo do loop principal. */
let last=performance.now();

/** loop(): chamado ~60x por segundo. Offline/host → update(); cliente online → clientStep(); depois desenha. */
function loop(t){
  const dt=Math.min(.033,(t-last)/1000);last=t;
  const client=NET.on&&NET.role=='client';
  if(client)clientStep(dt);else update(dt);
  if(NET.on)netTick(dt);
  if(!client||(NET.ready&&P))draw();
  requestAnimationFrame(loop);
}

// ===== INICIALIZAÇÃO =====
applyMap(BB_MAP);   // monta o mapa (paredes, texturas, decoração...)
spawn();            // um mundo de fundo para o menu
showMenu();         // tela de escolha de modo (3x3, 5x5, online)
requestAnimationFrame(loop);
