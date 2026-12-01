/* =====================================================================
   maps/mapcore.js — BIBLIOTECA DE MAPAS (compartilhada)
   ---------------------------------------------------------------------
   Usada pelo JOGO (index.html) e pelo EDITOR DE MAPAS (editor/index.html).
   Define o objeto global BB com as funções que sabem "ler" um mapa:
     BB.normalize(mapa)   → completa o que estiver faltando (IA, spawns, ...)
     BB.validate(mapa)    → lista de erros/avisos do mapa
     BB.houseWalls(casa)  → paredes finas de uma casa (com portas)
     BB.rampCaps(rampa)   → bloco de "entrada do túnel" que cobre a rampa
     BB.aiDefaults(mapa)  → pontos de IA automáticos (usados se faltarem)
     BB.empty(nome)       → mapa vazio com bordas
     BB.toJS(id, mapa)    → texto do arquivo .js para salvar em maps/
   Também cria BB_MAPS, o dicionário onde cada arquivo de mapa se registra.
   ===================================================================== */
(function () {
  const BB = (window.BB = window.BB || {});
  window.BB_MAPS = window.BB_MAPS || {};

  const clone = o => JSON.parse(JSON.stringify(o));
  BB.clone = clone;

  /* Média de uma lista de pontos [[x,y],...] → [x,y] (centro dos spawns, por ex.) */
  const cen = pts => {
    const n = pts.length || 1;
    return [pts.reduce((s, p) => s + p[0], 0) / n, pts.reduce((s, p) => s + p[1], 0) / n];
  };
  BB.centroid = cen;

  /* Paredes finas (24px) de uma casa, deixando vãos nas portas.
     casa = {x,y,w,h, d:[[lado,deslocamento,largura],...]}
     lado: 'n' (norte/topo) 's' (sul) 'w' (oeste) 'e' (leste);
     deslocamento = distância do início do lado até o início da porta. */
  BB.houseWalls = function (h) {
    const t = 24, out = [];
    const S = {
      n: [h.x, h.y, h.w, t, 'x'],
      s: [h.x, h.y + h.h - t, h.w, t, 'x'],
      w: [h.x, h.y, t, h.h, 'y'],
      e: [h.x + h.w - t, h.y, t, h.h, 'y']
    };
    for (const k in S) {
      const [x, y, w, hh, ax] = S[k];
      const len = ax == 'x' ? w : hh;
      const gs = (h.d || []).filter(d => d[0] == k).sort((p, q) => p[1] - q[1]);
      let p = 0;
      for (const g of [...gs, [k, len, 0]]) {
        const a = g[1];
        if (a > p) out.push(ax == 'x' ? [x + p, y, a - p, hh] : [x, y + p, w, a - p]);
        p = a + g[2];
      }
    }
    return out;
  };

  /* Rampa: retângulo vertical (norte-sul). a = andar (z) da metade de cima,
     b = andar da metade de baixo (0 = superfície, 1 = subsolo).
     O "tampão" é uma parede da superfície sobre a metade subterrânea
     (impede entrar por cima/lados e faz a rampa parecer a entrada de um túnel). */
  BB.rampCaps = function (r) {
    const hh = r.h / 2 - 20;
    if (r.a == 1 && r.b == 0) return [r.x, r.y, r.w, hh];
    if (r.a == 0 && r.b == 1) return [r.x, r.y + r.h / 2 + 20, r.w, hh];
    return null;
  };

  /* Pontos de IA automáticos, calculados a partir dos sites e dos spawns.
     Só servem de "chute" — o ideal é desenhar os seus no editor. */
  BB.aiDefaults = function (m) {
    const ct = cen(m.spawns.ct), tt = cen(m.spawns.t), S = m.sites;
    const toward = (s, p, d) => {
      const dx = p[0] - s.x, dy = p[1] - s.y, l = Math.hypot(dx, dy) || 1;
      return [Math.round(s.x + dx / l * d), Math.round(s.y + dy / l * d)];
    };
    const ring = (s, r, a0) => [0, 1, 2].map(i => [Math.round(s.x + Math.cos(a0 + i * 2.1) * r), Math.round(s.y + Math.sin(a0 + i * 2.1) * r)]);
    const a = { routes: [], tunnel: [[], []], util: [], post: [], holds: [], peek: [], face: [], retake: [] };
    S.forEach(s => {
      a.routes.push({ main: [], mid: [] });
      a.util.push({ sm: toward(s, tt, 260), fl: toward(s, tt, 240), mo: toward(s, tt, 140) });
      a.post.push(ring(s, 170, .5));
      a.holds.push(ring(s, 230, Math.atan2(ct[1] - s.y, ct[0] - s.x)));
      a.peek.push([toward(s, tt, 420), toward(s, tt, 520), toward(s, tt, 360)]);
      a.face.push(toward(s, tt, 900));
      a.retake.push(toward(s, ct, 320));
    });
    const mc = [Math.round((ct[0] + tt[0]) / 2), Math.round((ct[1] + tt[1]) / 2)];
    a.midHolds = [[mc[0], mc[1] - 100], [mc[0], mc[1] + 100]];
    a.peek.push([[mc[0], mc[1] + 150], [mc[0], mc[1] + 250], [mc[0], mc[1] + 350]]);
    a.face.push(mc);
    a.midBox = [mc[0] - 300, mc[1] - 400, mc[0] + 300, mc[1] + 400];
    return a;
  };

  /* ---------------------------------------------------------------------
     DECORAÇÃO
     Cada item de decoração: {k:'tipo', x, y, s:escala, r:0|1, seed}
       s = tamanho (1 = normal) · r = 1 gira 90° os objetos retangulares sólidos
     Tipos:
       sólidos (bloqueiam passagem e tiros): barrel, rock, car, sandbag, lamp, pillar
       copa (ficam transparentes quando você passa por baixo, como o teto das casas):
            tree, palm, bush, awning
       chão (só visual): grass, rug
     --------------------------------------------------------------------- */
  BB.DECOR = {
    barrel:  { n: 'Barril',            solid: [36, 36] },
    rock:    { n: 'Pedra',             solid: [52, 42] },
    car:     { n: 'Carro abandonado',  solid: [132, 60] },
    sandbag: { n: 'Sacos de areia',    solid: [96, 30] },
    lamp:    { n: 'Poste',             solid: [18, 18] },
    pillar:  { n: 'Coluna',            solid: [34, 34] },
    tree:    { n: 'Árvore',            canopy: { r: 95 } },
    palm:    { n: 'Palmeira',          canopy: { r: 80 } },
    bush:    { n: 'Arbusto',           canopy: { r: 44 } },
    awning:  { n: 'Toldo de feira',    canopy: { rect: [150, 110] } },
    grass:   { n: 'Grama',             ground: { r: 70 } },
    rug:     { n: 'Tapete',            ground: { rect: [120, 80] } }
  };
  /* Retângulo sólido [x,y,w,h] de um item de decoração (ou null se não for sólido) */
  BB.decorSolid = function (d) {
    const D = BB.DECOR[d.k]; if (!D || !D.solid) return null;
    let w = D.solid[0] * (d.s || 1), h = D.solid[1] * (d.s || 1); if (d.r) { const t = w; w = h; h = t; }
    return [Math.round(d.x - w / 2), Math.round(d.y - h / 2), Math.round(w), Math.round(h)];
  };
  /* Copa/cobertura de um item: {r} (círculo) ou {w,h} (retângulo), ou null */
  BB.decorCanopy = function (d) {
    const D = BB.DECOR[d.k]; if (!D || !D.canopy) return null; const s = d.s || 1;
    return D.canopy.rect ? { w: D.canopy.rect[0] * s * (d.r ? .8 : 1), h: D.canopy.rect[1] * s } : { r: D.canopy.r * s };
  };

  /* ---------------------------------------------------------------------
     ZONAS GERADAS (o jogador desenha uma área no chão; o jogo preenche)
       zona = {x,y,w,h, type, n:densidade 1..10, seed}
       type 'predios' → prédios decorativos FECHADOS (não dá para entrar)
       type 'arvores' | 'palmeiras' | 'arbustos' | 'pedras' | 'grama' | 'barris' → espalha decoração
     O resultado é sempre o mesmo para o mesmo seed (determinístico).
     Retorna {walls:[[x,y,w,h]...], decor:[{k,x,y,s,r,seed}...]}
     --------------------------------------------------------------------- */
  const mul = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  BB.ZONE_TYPES = { predios: 'Prédios decorativos', arvores: 'Árvores', palmeiras: 'Palmeiras', arbustos: 'Arbustos', pedras: 'Pedras', grama: 'Grama', barris: 'Barris' };
  const ZK = { arvores: ['tree', 120], palmeiras: ['palm', 110], arbustos: ['bush', 60], pedras: ['rock', 75], grama: ['grass', 90], barris: ['barrel', 60] };
  const clampN = v => Math.max(1, Math.min(10, v));
  BB.genZones = function (m) {
    const walls = [], decor = [];
    for (const z of (m.zones || [])) {
      const rnd = mul(z.seed || 1), n = clampN(z.n || 5);
      if (z.type === 'predios') {
        const gap = 80;
        let y = z.y + gap / 2;
        while (y < z.y + z.h - 140) {
          const rh = Math.round((150 + rnd() * 110) / 10) * 10; if (y + rh > z.y + z.h - gap / 2) break;
          let x = z.x + gap / 2;
          while (x < z.x + z.w - 140) {
            const bw = Math.round((130 + rnd() * 130) / 10) * 10; if (x + bw > z.x + z.w - gap / 2) break;
            if (rnd() < .55 + .04 * n) walls.push([x, y, bw, rh]);
            x += bw + gap + Math.round(rnd() * 50);
          }
          y += rh + gap + Math.round(rnd() * 40);
        }
      } else if (ZK[z.type]) {
        const [kind, minD] = ZK[z.type], cnt = Math.max(1, Math.round(z.w * z.h / 48000 * n / 5)), pts = [];
        for (let i = 0; i < cnt; i++) for (let t = 0; t < 14; t++) {
          const x = z.x + 30 + rnd() * Math.max(1, z.w - 60), y = z.y + 30 + rnd() * Math.max(1, z.h - 60);
          if (pts.every(p => (p[0] - x) ** 2 + (p[1] - y) ** 2 > minD * minD)) {
            pts.push([x, y]);
            decor.push({ k: kind, x: Math.round(x), y: Math.round(y), s: +(.8 + rnd() * .6).toFixed(2), r: rnd() < .5 ? 0 : 1, seed: (rnd() * 1e6) | 0 });
            break;
          }
        }
      }
    }
    return { walls, decor };
  };

  /* Garante pelo menos n pontos de spawn (acrescenta pontos ao redor dos existentes) */
  function ensureSpawns(arr, n) {
    const out = arr.map(p => p.slice()), off = [[-60, -48], [60, -48], [-60, 48], [60, 48], [0, -90], [0, 90], [-110, 0], [110, 0]];
    let i = 0;
    while (out.length < n) { const b = arr[i % arr.length], o = off[i % off.length]; out.push([Math.round(b[0] + o[0]), Math.round(b[1] + o[1])]); i++; }
    return out;
  }

  /* Completa tudo o que faltar num mapa (para o jogo nunca quebrar). */
  BB.normalize = function (raw) {
    const m = clone(raw || {});
    m.name = m.name || 'Mapa sem nome';
    m.w = m.w || 2400; m.h = m.h || 2400;
    for (const k of ['walls', 'crates', 'houses', 'areas', 'under', 'ramps', 'labels', 'decor', 'zones']) m[k] = m[k] || [];
    m.houses.forEach(h => { h.d = h.d || []; });
    if (!m.sites || m.sites.length < 2) m.sites = [{ x: m.w * .8, y: m.h * .17, r: 70, n: 'A' }, { x: m.w * .2, y: m.h * .12, r: 70, n: 'B' }];
    m.sites.forEach((s, i) => { s.n = 'AB'[i]; s.r = s.r || 70; });
    m.spawns = m.spawns || {};
    if (!m.spawns.ct || m.spawns.ct.length < 3) m.spawns.ct = [[m.w * .59, m.h * .18], [m.w * .62, m.h * .2], [m.w * .65, m.h * .18]];
    if (!m.spawns.t || m.spawns.t.length < 3) m.spawns.t = [[m.w * .33, m.h * .9], [m.w * .37, m.h * .92], [m.w * .41, m.h * .9]];
    m.spawns.ct = ensureSpawns(m.spawns.ct, 5); m.spawns.t = ensureSpawns(m.spawns.t, 5);   // 5 por time (modo 5x5)
    const d = BB.aiDefaults(m), a = (m.ai = m.ai || {});
    a.routes = [0, 1].map(i => { const r = (a.routes && a.routes[i]) || {}; return { main: r.main || [], mid: r.mid || [] }; });
    a.tunnel = [0, 1].map(i => (a.tunnel && a.tunnel[i]) || []);
    a.util = [0, 1].map(i => { const u = (a.util && a.util[i]) || {}, du = d.util[i]; return { sm: u.sm || du.sm, fl: u.fl || du.fl, mo: u.mo || du.mo }; });
    a.post = [0, 1].map(i => (a.post && a.post[i] && a.post[i].length >= 3) ? a.post[i] : d.post[i]);
    a.holds = [0, 1].map(i => (a.holds && a.holds[i] && a.holds[i].length >= 3) ? a.holds[i] : d.holds[i]);
    a.midHolds = (a.midHolds && a.midHolds.length >= 2) ? a.midHolds : d.midHolds;
    a.peek = [0, 1, 2].map(i => (a.peek && a.peek[i] && a.peek[i].length >= 3) ? a.peek[i] : d.peek[i]);
    a.face = [0, 1, 2].map(i => (a.face && a.face[i]) || d.face[i]);
    a.retake = [0, 1].map(i => (a.retake && a.retake[i]) || d.retake[i]);
    a.midBox = a.midBox || d.midBox;
    // zonas de subsolo "efetivas": as zonas desenhadas + o retângulo de cada rampa
    m.underAll = [...m.under, ...m.ramps.map(r => [r.x, r.y, r.w, r.h])];
    return m;
  };

  /* Verifica problemas comuns. Retorna [{lv:'erro'|'aviso', msg}] */
  BB.validate = function (raw) {
    const m = BB.normalize(raw), out = [], add = (lv, msg) => out.push({ lv, msg });
    const solid = [...m.walls, ...m.crates, ...m.houses.flatMap(BB.houseWalls)];
    const inWall = (x, y, r) => solid.some(w => {
      const cx = Math.max(w[0], Math.min(x, w[0] + w[2])), cy = Math.max(w[1], Math.min(y, w[1] + w[3]));
      return (x - cx) ** 2 + (y - cy) ** 2 < r * r;
    });
    const raw2 = raw || {};
    if (!raw2.spawns || !raw2.spawns.ct || raw2.spawns.ct.length < 3) add('erro', 'Precisa de pelo menos 3 pontos de spawn CT.');
    if (!raw2.spawns || !raw2.spawns.t || raw2.spawns.t.length < 3) add('erro', 'Precisa de pelo menos 3 pontos de spawn T.');
    if (!raw2.sites || raw2.sites.length < 2) add('erro', 'Precisa dos dois bombsites (A e B).');
    m.spawns.ct.forEach((p, i) => { if (inWall(p[0], p[1], 16)) add('erro', 'Spawn CT ' + (i + 1) + ' está dentro de uma parede.'); });
    m.spawns.t.forEach((p, i) => { if (inWall(p[0], p[1], 16)) add('erro', 'Spawn T ' + (i + 1) + ' está dentro de uma parede.'); });
    m.sites.forEach(s => { if (inWall(s.x, s.y, 20)) add('aviso', 'O centro do site ' + s.n + ' está dentro de uma parede.'); });
    m.houses.forEach((h, i) => { if (!h.d.length) add('aviso', 'A casa ' + (i + 1) + ' não tem porta (ninguém consegue entrar).'); });
    m.ramps.forEach((r, i) => {
      if (r.a == r.b) { add('erro', 'Rampa ' + (i + 1) + ': as duas metades têm o mesmo andar.'); return; }
      const cy = r.a == 1 ? r.y - 40 : r.y + r.h + 40, cx = r.x + r.w / 2;
      if (!m.under.some(u => cx > u[0] && cx < u[0] + u[2] && cy > u[1] && cy < u[1] + u[3]))
        add('aviso', 'Rampa ' + (i + 1) + ' não está ligada a nenhuma zona de subsolo (desenhe um túnel saindo do lado subterrâneo).');
    });
    for (const k of ['walls', 'crates', 'houses', 'areas', 'under', 'ramps']) m[k].forEach((o, i) => {
      const x = o.x != null ? o.x : o[0], y = o.y != null ? o.y : o[1];
      if (x < -50 || y < -50 || x > m.w || y > m.h) add('aviso', k + ' #' + (i + 1) + ' está fora do mapa.');
    });
    m.zones.forEach((z, i) => { if (!BB.ZONE_TYPES[z.type]) add('aviso', 'Zona ' + (i + 1) + ' tem tipo desconhecido.'); });
    if (!out.length) add('aviso', 'Nenhum problema encontrado.');
    return out;
  };

  /* Mapa vazio: bordas + 2 sites + spawns de exemplo. */
  BB.empty = function (name) {
    const W = 2400, H = 2400;
    return BB.normalize({
      name: name || 'Novo mapa', w: W, h: H,
      walls: [[0, 0, 160, H], [0, 0, W, 72], [W - 208, 0, 208, H], [0, H - 100, W, 100]],
      crates: [], houses: [], areas: [], under: [], ramps: [], labels: [],
      sites: [{ x: 1900, y: 420, r: 70, n: 'A' }, { x: 520, y: 320, r: 70, n: 'B' }],
      spawns: { ct: [[1400, 430], [1480, 470], [1560, 430]], t: [[800, 2150], [900, 2210], [1000, 2150]] }
    });
  };

  /* Gera o texto do arquivo maps/<id>.js (uma chave por linha, fácil de ler/editar à mão). */
  BB.toJS = function (id, raw) {
    const m = clone(raw); delete m.underAll;
    const j = v => JSON.stringify(v);
    const L = [];
    L.push('/* Mapa "' + m.name + '" — gerado pelo Editor de Mapas.');
    L.push('   Salve este arquivo em maps/' + id + '.js e adicione \'' + id + '\' em maps/manifest.js */');
    L.push('window.BB_MAPS = window.BB_MAPS || {};');
    L.push('window.BB_MAPS[' + j(id) + '] = {');
    const keys = Object.keys(m).filter(k => k != 'ai');
    keys.forEach(k => L.push('  ' + j(k) + ': ' + j(m[k]) + ','));
    L.push('  "ai": {');
    const ak = Object.keys(m.ai || {});
    ak.forEach((k, i) => L.push('    ' + j(k) + ': ' + j(m.ai[k]) + (i < ak.length - 1 ? ',' : '')));
    L.push('  }');
    L.push('};');
    return L.join('\n') + '\n';
  };
})();
