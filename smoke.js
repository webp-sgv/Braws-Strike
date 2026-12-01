// TESTE DE FUMAÇA: roda o jogo (menu → modo → milhares de frames → compra) e conta erros.
// Uso: node tests/smoke.js [mapa: dust2|empty] [frames] [modo: 3v3|5v5]
const { makeGame } = require('./harness');
const mapmode = process.argv[2] || 'dust2', frames = +(process.argv[3] || 9000), MODEID = process.argv[4] || '3v3';
const G0 = makeGame('JOGO', { search: mapmode === 'dust2' ? '' : '?map=' + mapmode });
const g = G0.g;
if (mapmode === 'empty') { /* registra um mapa vazio antes de aplicar */ g("window.BB_MAPS.empty=BB.empty('Vazio');chooseMap('empty')"); }
console.log('mapa:', g('BB_MAP.name'), 'paredes:', g('WALLS.length'), 'decor:', g('DECOR.length'), 'estado:', g('G.st'));
g("startMode('" + MODEID + "')"); console.log('modo:', MODEID, 'TS=', g('TS'), 'entidades:', g('ents.length'));
let err = 0, rounds = 0, lastRound = g('G.round'), drops = 0;
for (let i = 0; i < frames; i++) {
  G0.tick(0.0167);
  try {
    if (i % 240 == 10) g("K.w=1;K.d=0;K.a=0;K.s=0"); if (i % 240 == 130) g("K.w=0;K.d=1");
    g("M.down=" + (i % 90 < 30 ? 1 : 0));
    if (i % 400 == 50) g("if(G.st=='play'&&P.alive){P.inv.nd.he=1;P.inv.nd.sm=1;P.inv.nd.mo=1;P.inv.nd.fl=1;P.inv.nd.de=1;throwAt('he',P.ang,250);throwAt('sm',P.ang+.3,300);throwAt('mo',P.ang-.3,200);throwAt('fl',P.ang,150);throwAt('de',P.ang,100)}");
    if (i % 500 == 200) g("reload(P)"); if (i % 300 == 100) g("tryPickup(P)");
    g("update(.0167)"); g("draw()");
    drops = Math.max(drops, g('DROPS.length'));
    const r = g('G.round'); if (r != lastRound) { rounds++; lastRound = r; }
  } catch (e) { err++; if (err < 5) { console.log('ERRO frame', i, e.message); console.log(e.stack.split('\n').slice(0, 5).join('\n')); } }
}
console.log('frames:', frames, 'erros:', err, 'rodadas:', rounds, 'placar:', g('G.sc.join("x")'), 'estado:', g('G.st'), 'máx drops:', drops);
try { g("G.st='buy';G.money=9000;G.buyT=20;renderBuy();for(const id of['ak47','awp','helm','sm','fl','he','mo','de','deagle'])buyItem(id);1"); console.log('compra ok, primária:', g('G.inv.pri')); } catch (e) { console.log('ERRO compra', e.message); err++; }
process.exit(err ? 1 : 0);
