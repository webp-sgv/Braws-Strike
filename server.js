/* =====================================================================
   server/server.js — SERVIDOR DO MULTIPLAYER (Node.js + Socket.io)
   ---------------------------------------------------------------------
   Faz duas coisas:
     1) serve os arquivos do jogo (index.html, js/, css/, maps/, editor/) em http://localhost:3000
     2) gerencia as SALAS e repassa mensagens entre o dono da sala (host) e os outros jogadores.
   O jogo em si roda no navegador do host (veja js/21-multiplayer.js); este servidor NÃO simula nada.

   Como usar:   npm install   →   npm start   →   abra http://localhost:3000
   Variáveis:   PORT (padrão 3000)

   Eventos (cliente → servidor):
     lobby:create {name, ts, map, mapData}   cria sala (quem cria é o host)
     lobby:join   {code, name}               entra numa sala
     lobby:team   {team}                     escolhe o time (0 = CT, 1 = T)
     lobby:cfg    {ts, map, mapData}         (host) muda tamanho do time/mapa
     lobby:start                             (host) começa a partida
     lobby:leave                             sai da sala
     c2h {t, d}                              cliente → host (entrada, compras, ações)
     h2c {t, d}                              host → todos os clientes (snapshots)
   Eventos (servidor → cliente): lobby:state, lobby:error, match:start, room:closed, peer:left, c2h, h2c
   ===================================================================== */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { Server } = require('socket.io');

const ROOT = path.join(__dirname, '..');
const PORT = process.env.PORT || 3000;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.md': 'text/plain; charset=utf-8' };

/* ---------- servidor de arquivos estáticos ---------- */
const httpServer = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.normalize(path.join(ROOT, p));
  const rel = path.relative(ROOT, file);
  // não serve o código do servidor, node_modules, package.json nem nada fora da pasta
  if (rel.startsWith('..') || /^(server|node_modules)([\\/]|$)/.test(rel) || /^package(-lock)?\.json$/.test(rel)) { res.writeHead(404); return res.end('404'); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('404'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
});

const io = new Server(httpServer, { cors: { origin: '*' }, maxHttpBufferSize: 2e6 });

/* ---------- salas ---------- */
const rooms = new Map();   // código → {code, host, players: Map(id → {id,name,team}), ts, map, mapData, started}
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
function newCode() { let c; do { c = Array.from({ length: 4 }, () => CODE_CHARS[Math.random() * CODE_CHARS.length | 0]).join(''); } while (rooms.has(c)); return c; }
const clean = (n, d) => String(n || d).replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 16) || d;
const roomOf = s => rooms.get(s.data.room);

/** Estado da sala enviado a todos os jogadores dela. */
function lobbyState(r) {
  return { code: r.code, host: r.host, ts: r.ts, map: r.map, started: r.started, players: [...r.players.values()].map(p => ({ id: p.id, name: p.name, team: p.team })) };
}
function broadcast(r) { io.to(r.code).emit('lobby:state', lobbyState(r)); }
const count = (r, team) => [...r.players.values()].filter(p => p.team === team).length;
/** Time com mais vaga (para distribuir quem entra). */
function freeTeam(r) { return count(r, 0) <= count(r, 1) ? 0 : 1; }

/** Tira o jogador da sala (sai, desconecta ou é removido). */
function leave(s) {
  const r = roomOf(s); if (!r) return;
  s.leave(r.code); delete s.data.room; r.players.delete(s.id);
  if (r.host === s.id) { io.to(r.code).emit('room:closed'); io.in(r.code).socketsLeave(r.code); rooms.delete(r.code); return; }
  if (r.started) io.to(r.host).emit('peer:left', { id: s.id });
  if (!r.players.size) rooms.delete(r.code); else broadcast(r);
}

io.on('connection', socket => {
  socket.data = {};

  socket.on('lobby:create', d => {
    d = d || {};
    const r = { code: newCode(), host: socket.id, players: new Map(), ts: d.ts === 5 ? 5 : 3, map: String(d.map || 'dust2').slice(0, 40), mapData: d.mapData || null, started: false };
    r.players.set(socket.id, { id: socket.id, name: clean(d.name, 'Host'), team: 0 });
    rooms.set(r.code, r); socket.join(r.code); socket.data.room = r.code;
    broadcast(r);
  });

  socket.on('lobby:join', d => {
    d = d || {};
    const r = rooms.get(String(d.code || '').toUpperCase().trim());
    if (!r) return socket.emit('lobby:error', 'Sala não encontrada.');
    if (r.started) return socket.emit('lobby:error', 'A partida desta sala já começou.');
    const team = freeTeam(r);
    if (count(r, team) >= r.ts) return socket.emit('lobby:error', 'Sala cheia.');
    leave(socket);
    r.players.set(socket.id, { id: socket.id, name: clean(d.name, 'Jogador'), team });
    socket.join(r.code); socket.data.room = r.code; broadcast(r);
  });

  socket.on('lobby:team', d => {
    const r = roomOf(socket); if (!r || r.started) return;
    const t = d && d.team === 1 ? 1 : 0, p = r.players.get(socket.id);
    if (p.team !== t && count(r, t) >= r.ts) return socket.emit('lobby:error', 'Esse time está cheio.');
    p.team = t; broadcast(r);
  });

  socket.on('lobby:cfg', d => {
    const r = roomOf(socket); if (!r || r.host !== socket.id || r.started) return;
    d = d || {};
    const ts = d.ts === 5 ? 5 : 3;
    // ao diminuir o tamanho do time, quem passou do limite vai para o outro time (se couber)
    r.ts = ts;
    for (const t of [0, 1]) { const list = [...r.players.values()].filter(p => p.team === t); list.slice(ts).forEach(p => { p.team = 1 - t; }); }
    if (d.map) r.map = String(d.map).slice(0, 40);
    if (d.mapData) r.mapData = d.mapData;
    broadcast(r);
  });

  socket.on('lobby:start', () => {
    const r = roomOf(socket); if (!r || r.host !== socket.id || r.started) return;
    if (!r.mapData) return socket.emit('lobby:error', 'Escolha um mapa antes de começar.');
    r.started = true;
    io.to(r.code).emit('match:start', { host: r.host, ts: r.ts, map: r.map, mapData: r.mapData, roster: [...r.players.values()].map(p => ({ id: p.id, name: p.name, team: p.team })) });
    broadcast(r);
  });

  socket.on('lobby:leave', () => leave(socket));

  // cliente → host
  socket.on('c2h', m => { const r = roomOf(socket); if (r && r.started && m) io.to(r.host).emit('c2h', { from: socket.id, t: m.t, d: m.d }); });
  // host → clientes (todos, ou só um se m.to)
  socket.on('h2c', m => {
    const r = roomOf(socket); if (!r || r.host !== socket.id || !m) return;
    if (m.to) io.to(m.to).emit('h2c', m); else socket.to(r.code).emit('h2c', m);
  });

  socket.on('disconnect', () => leave(socket));
});

httpServer.listen(PORT, () => console.log('Bomba Brawl rodando em http://localhost:' + PORT));
module.exports = { io, httpServer, rooms };
