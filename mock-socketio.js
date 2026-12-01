// MOCK mínimo do socket.io — só para testar server/server.js e o multiplayer SEM rede e sem instalar nada.
// Implementa a parte da API que o projeto usa (Server, sockets, salas) + um io() de cliente em memória.
class SrvSock {
  constructor(srv, id) { this.srv = srv; this.id = id; this.h = {}; this.data = {}; this.rooms = new Set([id]); this.client = null; this.volatile = this; }
  on(ev, fn) { (this.h[ev] = this.h[ev] || []).push(fn); return this; }
  emit(ev, ...a) { const c = this.client; if (c) setImmediate(() => c._recv(ev, a)); return this; }
  join(r) { this.rooms.add(r); (this.srv.rooms[r] = this.srv.rooms[r] || new Set()).add(this.id); }
  leave(r) { this.rooms.delete(r); if (this.srv.rooms[r]) this.srv.rooms[r].delete(this.id); }
  to(r) { return { emit: (ev, ...a) => { for (const id of this.srv.rooms[r] || []) if (id !== this.id && this.srv.socks[id]) this.srv.socks[id].emit(ev, ...a); } }; }
  _recv(ev, a = []) { for (const f of this.h[ev] || []) f(...a); }
}
class Server {
  constructor() { this.rooms = {}; this.socks = {}; this.conn = []; global.__MOCK_IO = this; }
  on(ev, fn) { if (ev === 'connection') this.conn.push(fn); }
  to(r) { return { emit: (ev, ...a) => { const t = this.rooms[r] ? [...this.rooms[r]] : (this.socks[r] ? [r] : []); for (const id of t) if (this.socks[id]) this.socks[id].emit(ev, ...a); } }; }
  in(r) { return { socketsLeave: rr => { for (const id of [...(this.rooms[r] || [])]) this.socks[id] && this.socks[id].leave(rr); } }; }
}
/** Cliente em memória: io() → socket com on/emit/volatile/disconnect/id (mesmo id do socket do servidor). */
function clientIO() {
  const srv = global.__MOCK_IO, id = 'S' + Math.random().toString(36).slice(2, 8), ss = new SrvSock(srv, id);
  srv.socks[id] = ss;
  const c = { id, h: {}, volatile: null, on(ev, fn) { (this.h[ev] = this.h[ev] || []).push(fn); return this; }, emit(ev, ...a) { setImmediate(() => ss._recv(ev, a)); return this; },
    _recv(ev, a = []) { for (const f of this.h[ev] || []) f(...a); }, disconnect() { setImmediate(() => { ss._recv('disconnect'); for (const r of [...ss.rooms]) ss.leave(r); delete srv.socks[id]; }); } };
  c.volatile = c; ss.client = c;
  setImmediate(() => { srv.conn.forEach(f => f(ss)); setImmediate(() => c._recv('connect')); });
  return c;
}
module.exports = { Server, clientIO };
