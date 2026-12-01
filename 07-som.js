/* ======================================================================
   js/07-som.js
   SOM — efeitos sonoros sintetizados (sem arquivos de áudio).
   ====================================================================== */

/** SOM: MUTE liga/desliga (tecla M). Todos os sons são gerados por código (sem arquivos). */

let MUTE=0,AC=null,NB=null;

/** au(): cria/retoma o sistema de áudio (o navegador só permite depois de um clique/toque). */

function au(){if(!AC){try{AC=new(window.AudioContext||window.webkitAudioContext)();NB=AC.createBuffer(1,AC.sampleRate,AC.sampleRate);const d=NB.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}catch(x){}}if(AC&&AC.state=='suspended')AC.resume()}

/** sfx({f,f2,d,v,t,n,x,y}): toca um som sintetizado. n=ruído, f→f2 = frequência inicial→final, d = duração, v = volume. Se x,y forem dados, o volume cai com a distância do jogador. */

function sfx(o){if(!AC||MUTE)return;let v=o.v||.3;if(o.x!==undefined&&P)v*=Math.max(0,1-dist(o,viewTarget()||P)/700);if(v<.01)return;
 const t0=AC.currentTime,g=AC.createGain();g.gain.setValueAtTime(v,t0);g.gain.exponentialRampToValueAtTime(.001,t0+o.d);g.connect(AC.destination);
 if(o.n){const s=AC.createBufferSource();s.buffer=NB;const fl=AC.createBiquadFilter();fl.type='lowpass';fl.frequency.setValueAtTime(o.f,t0);fl.frequency.exponentialRampToValueAtTime(Math.max(40,o.f2||o.f),t0+o.d);s.connect(fl);fl.connect(g);s.start(t0);s.stop(t0+o.d)}
 else{const s=AC.createOscillator();s.type=o.t||'square';s.frequency.setValueAtTime(o.f,t0);s.frequency.exponentialRampToValueAtTime(Math.max(20,o.f2||o.f),t0+o.d);s.connect(g);s.start(t0);s.stop(t0+o.d)}}

/** click(e,f): clique curto (trocar arma, recarregar, comprar). */

const click=(e,f=220)=>sfx({t:'square',f,f2:f*.55,d:.06,v:.25,x:e&&e.x,y:e&&e.y});
