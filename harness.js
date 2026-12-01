// Utilitários dos testes: DOM/canvas falsos (proxy) e carregamento dos scripts do jogo em um contexto isolado.
const vm = require('vm'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
function mkStub(name) {
  const store = {}; const f = function () { };
  return new Proxy(f, { get(t, k) { if (k in store) return store[k]; if (k === Symbol.toPrimitive) return () => 0; if (k === 'then' || typeof k === 'symbol') return undefined; return (store[k] = k === 'length' ? 0 : mkStub(name + '.' + String(k))); }, set(t, k, v) { store[k] = v; return true; }, apply() { return mkStub(name + '()'); }, construct() { return mkStub('new'); }, has() { return true; } });
}
/** makeGame(label, {search, io}) → {g(codigo), tick(dt), sb}: um jogo completo rodando num contexto isolado. */
function makeGame(label, o) {
  o = o || {};
  const ctx = mkStub('ctx'); ctx.measureText = () => ({ width: 50 }); ctx.createImageData = (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }); ctx.putImageData = () => { };
  const mkCanvas = () => { const c = mkStub('canvas'); c.getContext = () => ctx; return c; }; const els = {}; let T = 0;
  const sb = { console, Math, JSON, Object, Array, String, Number, Promise, performance: { now: () => T }, Float32Array, Int16Array, Uint8Array, Uint8ClampedArray, innerWidth: 1280,
    matchMedia: () => ({ matches: false }), alert: m => console.log(label, 'ALERT', m), localStorage: { getItem: () => null, setItem() { } }, location: { search: o.search || '', protocol: 'file:' }, URLSearchParams, setTimeout, Date,
    document: { getElementById: id => els[id] || (els[id] = (id == 'c' ? mkCanvas() : mkStub('el_' + id))), createElement: () => mkCanvas(), body: mkStub('body'), write() { } },
    addEventListener() { }, requestAnimationFrame: () => 0, name: '' };
  if (o.io) sb.io = o.io;
  sb.window = sb; vm.createContext(sb);
  const run = f => { try { vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), sb, { filename: f }); } catch (e) { console.log(label, 'ERRO ao carregar', f, e.message); console.log(e.stack.split('\n').slice(0, 4).join('\n')); process.exit(1); } };
  run('maps/manifest.js'); run('maps/mapcore.js'); sb.BB_MAP_FILES.forEach(f => run('maps/' + f + '.js'));
  if (o.extraMap) vm.runInContext('window.BB_MAPS.' + o.extraMap.id + '=' + JSON.stringify(o.extraMap.data), sb);
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  [...html.matchAll(/<script src="(js\/[^"]+)"/g)].map(m => m[1]).forEach(run);
  return { g: s => vm.runInContext(s, sb), tick(dt) { T += dt * 1000; }, sb };
}
module.exports = { makeGame, mkStub, root };
