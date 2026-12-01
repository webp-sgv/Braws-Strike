/* =====================================================================
   editor/editor.js — EDITOR DE MAPAS do Bomba Brawl
   ---------------------------------------------------------------------
   O que ele faz: desenha o mapa num canvas e deixa você criar/mover/
   redimensionar paredes, caixas, casas (com portas), pisos, subsolo,
   rampas, bombsites, spawns, textos e os pontos de IA dos bots.
   O mapa editado tem EXATAMENTE o formato usado pelo jogo (veja
   maps/dust2.js). "Salvar .js" gera maps/<id>.js; "Testar" abre o jogo.

   Organização deste arquivo:
     1. Estado e categorias de IA          5. Entrada (mouse / toque / teclado)
     2. Geometria e seleção                6. Painel de propriedades e opções
     3. Histórico (desfazer/refazer)       7. Arquivo (abrir/salvar/testar)
     4. Desenho                            8. Inicialização
   ===================================================================== */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const cv = $('cv'), g = cv.getContext('2d');

  /* ============ 1. ESTADO ============ */
  let M = null;                              // o mapa em edição (formato do jogo)
  const view = { x: 0, y: 0, s: 0.3 };       // câmera: canto superior-esquerdo (mundo) e zoom
  const S = {
    tool: 'select',                          // ferramenta ativa
    sel: null,                               // seleção: {k:'walls', i:3} | {k:'pt', cat, ref} ...
    drag: null,                              // arrasto em andamento
    space: false,                            // Espaço apertado (modo arrastar mapa)
    snap: 20,                                // encaixe na grade (px do mundo)
    mouse: [0, 0],                           // posição do mouse no mundo
    ptrs: new Map(),                         // ponteiros ativos (para pinça no celular)
    layers: { grid: 1, areas: 1, under: 1, houses: 1, walls: 1, ramps: 1, marks: 1, labels: 1, ai: 1, decor: 1, zones: 1 },
    aiCat: 'hold0', aiZ: false,              // categoria de ponto de IA e "waypoint no subsolo"
    siteIdx: 0, areaType: 'tile', areaColor: '#bea984', rampDir: 's', labelText: 'TEXTO',
    zoneType: 'predios', zoneN: 6, decorKind: 'tree', decorScale: 1
  };

  /* ---- CATEGORIAS DE PONTOS DE IA ----
     Cada categoria aponta para uma lista (ou posição única) dentro de M.ai.
     pts(M) devolve os pontos atuais; add/del alteram o mapa.
     line:true → os pontos formam uma rota (ligados por setas, com ordem). */
  const CATS = [], SN = ['A', 'B'];
  const listAt = (get, line) => ({ line: !!line, pts: m => get(m), add: (m, p) => get(m).push(p), del: (m, p) => { const a = get(m), i = a.indexOf(p); if (i >= 0) a.splice(i, 1); } });
  const slotAt = (arr, i) => ({ line: false, pts: m => arr(m)[i] ? [arr(m)[i]] : [], add: (m, p) => { arr(m)[i] = p; }, del: (m) => { arr(m)[i] = null; } });
  const keyAt = (obj, k) => ({ line: false, pts: m => obj(m)[k] ? [obj(m)[k]] : [], add: (m, p) => { obj(m)[k] = p; }, del: m => { delete obj(m)[k]; } });
  const cat = (id, group, label, color, ty) => CATS.push(Object.assign({ id, group, label, color }, ty));
  for (let s = 0; s < 2; s++) {
    cat('rm' + s, 'Rotas dos terroristas', 'Rota ' + SN[s] + ' principal', '#f59e0b', listAt(m => m.ai.routes[s].main, true));
    cat('ri' + s, 'Rotas dos terroristas', 'Rota ' + SN[s] + ' pelo meio', '#fbbf24', listAt(m => m.ai.routes[s].mid, true));
    cat('tu' + s, 'Rotas dos terroristas', 'Túnel ' + SN[s] + ' (subsolo)', '#38bdf8', listAt(m => m.ai.tunnel[s], true));
  }
  for (let s = 0; s < 2; s++) {
    cat('hold' + s, 'Defesa dos CT', 'Defesa site ' + SN[s] + ' (3 pontos)', '#60a5fa', listAt(m => m.ai.holds[s]));
    cat('peek' + s, 'Defesa dos CT', 'Peek site ' + SN[s] + ' (3 pontos)', '#22d3ee', listAt(m => m.ai.peek[s]));
    cat('ret' + s, 'Defesa dos CT', 'Retake site ' + SN[s] + ' (1 ponto)', '#34d399', slotAt(m => m.ai.retake, s));
    cat('face' + s, 'Defesa dos CT', 'Olhar site ' + SN[s] + ' (1 ponto)', '#94a3b8', slotAt(m => m.ai.face, s));
  }
  cat('holdM', 'Defesa dos CT', 'Defesa meio (2 pontos)', '#60a5fa', listAt(m => m.ai.midHolds));
  cat('peekM', 'Defesa dos CT', 'Peek meio (3 pontos)', '#22d3ee', listAt(m => m.ai.peek[2]));
  cat('faceM', 'Defesa dos CT', 'Olhar meio (1 ponto)', '#94a3b8', slotAt(m => m.ai.face, 2));
  for (let s = 0; s < 2; s++) {
    cat('post' + s, 'Terroristas depois de plantar', 'Pós-plant site ' + SN[s] + ' (3 pontos)', '#fb923c', listAt(m => m.ai.post[s]));
    cat('sm' + s, 'Utilitários ao entrar', 'Fumaça site ' + SN[s], '#cbd5e1', keyAt(m => m.ai.util[s], 'sm'));
    cat('fl' + s, 'Utilitários ao entrar', 'Flash site ' + SN[s], '#fde047', keyAt(m => m.ai.util[s], 'fl'));
    cat('mo' + s, 'Utilitários ao entrar', 'Molotov site ' + SN[s], '#ef4444', keyAt(m => m.ai.util[s], 'mo'));
  }
  const catById = id => CATS.find(c => c.id === id);

  /* ============ 2. GEOMETRIA E SELEÇÃO ============ */
  const RECT_KINDS = ['walls', 'crates', 'under', 'areas', 'houses', 'ramps', 'midbox', 'zones'];
  const TOOLS = [
    ['select', 'Selecionar / mover', 'V'], ['wall', 'Parede', 'W'], ['crate', 'Caixa', 'C'], ['house', 'Casa (com portas)', 'H'],
    ['area', 'Piso / zona de spawn', 'A'], ['under', 'Subsolo (túnel)', 'U'], ['ramp', 'Rampa', 'R'], ['site', 'Bombsite A/B', 'S'],
    ['spawnct', 'Spawn CT', '1'], ['spawnt', 'Spawn T', '2'], ['label', 'Texto no chão', 'L'], ['zone', 'Zona gerada (prédios, árvores…)', 'G'], ['decor', 'Decoração', 'D'], ['ai', 'Ponto de IA', 'P'], ['midbox', 'Zona do meio', 'Z']
  ];
  const sn = v => Math.round(v / S.snap) * S.snap;                        // encaixa na grade
  const px = v => v / view.s;                                             // tamanho constante na tela
  const toW = (sx, sy) => [sx / view.s + view.x, sy / view.s + view.y];   // tela → mundo
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* Retângulo de qualquer objeto do mapa → [x,y,w,h] */
  function rectOf(k, o) {
    if (k === 'midbox') return [o[0], o[1], o[2] - o[0], o[3] - o[1]];
    return Array.isArray(o) ? [o[0], o[1], o[2], o[3]] : [o.x, o.y, o.w, o.h];
  }
  function setRect(k, o, r) {
    if (k === 'midbox') { o[0] = r[0]; o[1] = r[1]; o[2] = r[0] + r[2]; o[3] = r[1] + r[3]; return; }
    if (Array.isArray(o)) { o[0] = r[0]; o[1] = r[1]; o[2] = r[2]; o[3] = r[3]; } else { o.x = r[0]; o.y = r[1]; o.w = r[2]; o.h = r[3]; }
  }
  /* Acha o objeto real dentro de M a partir da seleção */
  function objOf(sel) {
    if (!sel) return null;
    switch (sel.k) {
      case 'pt': return sel.ref;
      case 'midbox': return M.ai.midBox;
      case 'ct': return M.spawns.ct[sel.i];
      case 't': return M.spawns.t[sel.i];
      default: return M[sel.k] && M[sel.k][sel.i];
    }
  }
  /* Posição (x,y) de objetos "pontuais" */
  function posOf(sel) {
    const o = objOf(sel); if (!o) return null;
    if (sel.k === 'sites' || sel.k === 'decor') return [o.x, o.y];
    if (sel.k === 'labels') return [o[1], o[2]];
    return [o[0], o[1]];
  }
  function setPos(sel, x, y) {
    const o = objOf(sel);
    if (sel.k === 'sites' || sel.k === 'decor') { o.x = x; o.y = y; } else if (sel.k === 'labels') { o[1] = x; o[2] = y; } else { o[0] = x; o[1] = y; }
  }
  const isRect = k => RECT_KINDS.includes(k);

  /* Todos os pontos de IA (para desenhar e clicar) */
  function aiPoints() {
    const out = [];
    for (const c of CATS) for (const p of c.pts(M)) out.push({ c, p });
    return out;
  }

  /* Qual objeto está sob o ponto (wx,wy)? Testa de cima para baixo. */
  function pick(wx, wy) {
    const r9 = px(10);
    if (S.layers.ai) for (const { c, p } of aiPoints().reverse()) if (Math.hypot(p[0] - wx, p[1] - wy) < r9) return { k: 'pt', cat: c.id, ref: p };
    if (S.layers.labels) for (let i = M.labels.length - 1; i >= 0; i--) { const l = M.labels[i]; if (Math.abs(l[1] - wx) < 90 && Math.abs(l[2] - wy) < 30) return { k: 'labels', i }; }
    if (S.layers.decor) for (let i = M.decor.length - 1; i >= 0; i--) { const d = M.decor[i], D = BB.DECOR[d.k], sz = D ? (D.solid ? Math.max(D.solid[0], D.solid[1]) / 2 : D.canopy ? Math.min(D.canopy.r || 60, 60) : 40) * (d.s || 1) : 30; if (Math.hypot(d.x - wx, d.y - wy) < Math.max(px(10), sz)) return { k: 'decor', i }; }
    if (S.layers.marks) {
      for (const t of ['ct', 't']) for (let i = M.spawns[t].length - 1; i >= 0; i--) { const p = M.spawns[t][i]; if (Math.hypot(p[0] - wx, p[1] - wy) < 24) return { k: t, i }; }
      for (let i = 0; i < M.sites.length; i++) if (Math.hypot(M.sites[i].x - wx, M.sites[i].y - wy) < M.sites[i].r) return { k: 'sites', i };
    }
    const order = [['ramps', 'ramps'], ['crates', 'walls'], ['walls', 'walls'], ['houses', 'houses'], ['under', 'under'], ['areas', 'areas'], ['zones', 'zones']];
    for (const [k, layer] of order) {
      if (!S.layers[layer]) continue;
      for (let i = M[k].length - 1; i >= 0; i--) { const r = rectOf(k, M[k][i]); if (wx >= r[0] && wx <= r[0] + r[2] && wy >= r[1] && wy <= r[1] + r[3]) return { k, i }; }
    }
    if (M.ai.midBox) { const r = rectOf('midbox', M.ai.midBox); if (S.tool === 'midbox' && wx >= r[0] && wx <= r[0] + r[2] && wy >= r[1] && wy <= r[1] + r[3]) return { k: 'midbox' }; }
    return null;
  }

  /* Alças de redimensionar (8): 0 NO,1 N,2 NE,3 L,4 SE,5 S,6 SO,7 O */
  function handles(r) {
    const [x, y, w, h] = r;
    return [[x, y], [x + w / 2, y], [x + w, y], [x + w, y + h / 2], [x + w, y + h], [x + w / 2, y + h], [x, y + h], [x, y + h / 2]];
  }
  function handleAt(sel, wx, wy) {
    if (!sel || !isRect(sel.k)) return -1;
    const hs = handles(rectOf(sel.k, objOf(sel))), r = px(9);
    for (let i = 0; i < 8; i++) if (Math.abs(hs[i][0] - wx) < r && Math.abs(hs[i][1] - wy) < r) return i;
    return -1;
  }
  function resized(r0, h, dx, dy) {
    let [x, y, w, hh] = r0, x2 = x + w, y2 = y + hh;
    if ([0, 6, 7].includes(h)) x += dx;
    if ([2, 3, 4].includes(h)) x2 += dx;
    if ([0, 1, 2].includes(h)) y += dy;
    if ([4, 5, 6].includes(h)) y2 += dy;
    if (x2 - x < 10) { if ([0, 6, 7].includes(h)) x = x2 - 10; else x2 = x + 10; }
    if (y2 - y < 10) { if ([0, 1, 2].includes(h)) y = y2 - 10; else y2 = y + 10; }
    return [x, y, x2 - x, y2 - y];
  }

  /* ---- Criação de objetos ---- */
  function createRect(tool, x0, y0, x1, y1) {
    let x = Math.min(x0, x1), y = Math.min(y0, y1), w = Math.abs(x1 - x0), h = Math.abs(y1 - y0);
    if (tool === 'crate') { w = clamp(w < 40 ? 64 : w, 40, 80); h = clamp(h < 40 ? 64 : h, 40, 80); }
    else if (w < 20 || h < 20) return null;
    let sel = null;
    if (tool === 'wall') { M.walls.push([x, y, w, h]); sel = { k: 'walls', i: M.walls.length - 1 }; }
    else if (tool === 'crate') { M.crates.push([x, y, w, h]); sel = { k: 'crates', i: M.crates.length - 1 }; }
    else if (tool === 'under') { M.under.push([x, y, w, h]); sel = { k: 'under', i: M.under.length - 1 }; }
    else if (tool === 'house') { M.houses.push({ x, y, w, h, d: [['s', Math.max(30, Math.round(w / 2 - 60)), 120]] }); sel = { k: 'houses', i: M.houses.length - 1 }; }
    else if (tool === 'area') {
      const c = hex2rgb(S.areaColor);
      M.areas.push({ x, y, w, h, type: S.areaType, c }); sel = { k: 'areas', i: M.areas.length - 1 };
    } else if (tool === 'ramp') {
      M.ramps.push({ x, y, w: Math.max(w, 100), h: Math.max(h, 120), a: S.rampDir === 's' ? 0 : 1, b: S.rampDir === 's' ? 1 : 0 });
      sel = { k: 'ramps', i: M.ramps.length - 1 };
    } else if (tool === 'midbox') { M.ai.midBox = [x, y, x + w, y + h]; sel = { k: 'midbox' }; }
    else if (tool === 'zone') { M.zones.push({ x, y, w, h, type: S.zoneType, n: S.zoneN, seed: seed() }); sel = { k: 'zones', i: M.zones.length - 1 }; }
    return sel;
  }
  const seed = () => ((Math.random() * 1e6) | 0) + 1;
  /** Coloca um item de decoração (árvore, barril, carro...) no ponto clicado. */
  function addDecor(wx, wy) {
    const d = { k: S.decorKind, x: Math.round(wx), y: Math.round(wy), s: S.decorScale, r: 0, seed: seed() };
    M.decor.push(d); return { k: 'decor', i: M.decor.length - 1 };
  }
  function addAIPoint(wx, wy) {
    const c = catById(S.aiCat), p = [sn(wx), sn(wy)];
    if (c.line && S.aiZ) p.push(1);                         // waypoint no subsolo
    if (!c.line) c.pts(M).slice().forEach(q => c.del(M, q)); // categorias de ponto único: substitui
    c.add(M, p);
    return { k: 'pt', cat: c.id, ref: p };
  }
  function removeSel() {
    const s = S.sel; if (!s) return;
    if (s.k === 'pt') catById(s.cat).del(M, s.ref);
    else if (s.k === 'ct' || s.k === 't') { if (M.spawns[s.k].length > 3) M.spawns[s.k].splice(s.i, 1); else return flash('Mantenha pelo menos 3 spawns por time.'); }
    else if (s.k === 'sites') return flash('Os bombsites A e B não podem ser removidos (mova-os).');
    else if (s.k === 'midbox') return;
    else M[s.k].splice(s.i, 1);
    S.sel = null; commit(); sync();
  }
  function duplicateSel() {
    const s = S.sel; if (!s) return;
    if (s.k === 'decor') { const c = BB.clone(objOf(s)); c.x += 40; c.y += 40; c.seed = seed(); M.decor.push(c); S.sel = { k: 'decor', i: M.decor.length - 1 }; commit(); sync(); return; }
    if (isRect(s.k) && s.k !== 'midbox') { const c = BB.clone(objOf(s)); const r = rectOf(s.k, c); setRect(s.k, c, [r[0] + 40, r[1] + 40, r[2], r[3]]); M[s.k].push(c); S.sel = { k: s.k, i: M[s.k].length - 1 }; commit(); sync(); }
  }
  function hex2rgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  const rgb2hex = c => '#' + c.map(v => clamp(v | 0, 0, 255).toString(16).padStart(2, '0')).join('');

  /* ============ 3. HISTÓRICO ============ */
  let hist = [], hi = -1, lastJSON = '';
  function commit(force) {
    const j = JSON.stringify(M);
    if (!force && j === lastJSON) return;
    lastJSON = j; hist = hist.slice(0, hi + 1); hist.push(j); if (hist.length > 150) hist.shift(); hi = hist.length - 1;
    try { localStorage.setItem('bb_editor_autosave', j); } catch (e) { }
    refreshProblems();
  }
  function undo() { if (hi > 0) { hi--; M = JSON.parse(hist[hi]); lastJSON = hist[hi]; S.sel = null; sync(); } }
  function redo() { if (hi < hist.length - 1) { hi++; M = JSON.parse(hist[hi]); lastJSON = hist[hi]; S.sel = null; sync(); } }

  /* ============ 4. DESENHO ============ */
  const lw = v => v / view.s;   // espessura de linha constante na tela
  function draw() {
    if (!M) return;
    const dpr = window.devicePixelRatio || 1, Wc = cv.clientWidth, Hc = cv.clientHeight;
    if (cv.width !== Math.round(Wc * dpr) || cv.height !== Math.round(Hc * dpr)) { cv.width = Math.round(Wc * dpr); cv.height = Math.round(Hc * dpr); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#0c1116'; g.fillRect(0, 0, cv.width, cv.height);
    g.setTransform(dpr * view.s, 0, 0, dpr * view.s, -view.x * view.s * dpr, -view.y * view.s * dpr);
    g.fillStyle = '#c9b88d'; g.globalAlpha = .16; g.fillRect(0, 0, M.w, M.h); g.globalAlpha = 1;      // chão do mapa
    g.strokeStyle = '#4b5b6b'; g.lineWidth = lw(2); g.strokeRect(0, 0, M.w, M.h);
    if (S.layers.grid) drawGrid();
    if (S.layers.areas) for (const a of M.areas) {
      g.fillStyle = `rgba(${a.c[0]},${a.c[1]},${a.c[2]},.55)`; g.fillRect(a.x, a.y, a.w, a.h);
      g.strokeStyle = a.type === 'ct' ? '#3b82f6' : a.type === 't' ? '#f59e0b' : 'rgba(255,255,255,.25)'; g.lineWidth = lw(a.type === 'tile' ? 1 : 2); g.strokeRect(a.x, a.y, a.w, a.h);
    }
    if (S.layers.zones) drawZones();
    if (S.layers.under) {
      for (const u of M.under) { g.fillStyle = 'rgba(56,120,255,.22)'; g.fillRect(u[0], u[1], u[2], u[3]); g.setLineDash([lw(8), lw(5)]); g.strokeStyle = '#4c86ff'; g.lineWidth = lw(1.5); g.strokeRect(u[0], u[1], u[2], u[3]); g.setLineDash([]); }
    }
    if (S.layers.houses) for (const h of M.houses) {
      g.fillStyle = 'rgba(180,140,80,.28)'; g.fillRect(h.x, h.y, h.w, h.h);
      g.fillStyle = '#7a5f3a'; for (const w of BB.houseWalls(h)) g.fillRect(w[0], w[1], w[2], w[3]);
      g.strokeStyle = '#3d2c14'; g.lineWidth = lw(1); for (const w of BB.houseWalls(h)) g.strokeRect(w[0], w[1], w[2], w[3]);
      drawDoors(h);
    }
    if (S.layers.walls) {
      for (const w of M.walls) { g.fillStyle = '#9a8460'; g.fillRect(w[0], w[1], w[2], w[3]); g.strokeStyle = '#2a1f14'; g.lineWidth = lw(1.5); g.strokeRect(w[0], w[1], w[2], w[3]); }
      for (const w of M.crates) { g.fillStyle = '#b07d3c'; g.fillRect(w[0], w[1], w[2], w[3]); g.strokeStyle = '#4a3010'; g.lineWidth = lw(1.5); g.strokeRect(w[0], w[1], w[2], w[3]); g.beginPath(); g.moveTo(w[0], w[1]); g.lineTo(w[0] + w[2], w[1] + w[3]); g.moveTo(w[0] + w[2], w[1]); g.lineTo(w[0], w[1] + w[3]); g.stroke(); }
    }
    if (S.layers.ramps) for (const r of M.ramps) drawRamp(r);
    if (S.layers.decor) for (const d of M.decor) glyph(d, 1);
    if (S.layers.ai && M.ai.midBox) { const r = rectOf('midbox', M.ai.midBox); g.setLineDash([lw(10), lw(6)]); g.strokeStyle = 'rgba(180,255,180,.6)'; g.lineWidth = lw(1.5); g.strokeRect(r[0], r[1], r[2], r[3]); g.setLineDash([]); g.fillStyle = 'rgba(180,255,180,.7)'; g.font = lw(11) + 'px system-ui'; g.fillText('zona do meio', r[0] + lw(4), r[1] + lw(14)); }
    if (S.layers.marks) drawMarks();
    if (S.layers.labels) { g.textAlign = 'center'; g.fillStyle = 'rgba(255,240,200,.85)'; g.font = '900 38px Impact,system-ui'; for (const l of M.labels) g.fillText(l[0], l[1], l[2] + 12); g.textAlign = 'left'; }
    if (S.layers.ai) drawAI();
    drawSelection();
    drawGhost();
  }
  /* ---- ZONAS GERADAS e DECORAÇÃO (pré-visualização) ---- */
  let genKey = '', genVal = { walls: [], decor: [] };
  /** O que as zonas geram (prédios + decoração). Recalculado só quando as zonas mudam. */
  function gen() { const k = JSON.stringify(M.zones); if (k !== genKey) { genKey = k; genVal = BB.genZones(M); } return genVal; }
  const ZCOL = { predios: '130,130,145', arvores: '60,150,60', palmeiras: '70,160,70', arbustos: '100,170,80', pedras: '150,150,140', grama: '110,180,70', barris: '200,100,60' };
  function drawZones() {
    for (const z of M.zones) {
      const c = ZCOL[z.type] || '200,200,200';
      g.fillStyle = `rgba(${c},.13)`; g.fillRect(z.x, z.y, z.w, z.h);
      g.setLineDash([lw(9), lw(5)]); g.strokeStyle = `rgba(${c},.95)`; g.lineWidth = lw(1.8); g.strokeRect(z.x, z.y, z.w, z.h); g.setLineDash([]);
      g.fillStyle = `rgb(${c})`; g.font = 'bold ' + lw(12) + 'px system-ui'; g.fillText((BB.ZONE_TYPES[z.type] || z.type) + ' · densidade ' + z.n, z.x + lw(6), z.y + lw(16));
    }
    const gv = gen();
    g.fillStyle = 'rgba(160,160,172,.8)'; g.strokeStyle = '#2c2c33'; g.lineWidth = lw(1.2);
    for (const w of gv.walls) { g.fillRect(w[0], w[1], w[2], w[3]); g.strokeRect(w[0], w[1], w[2], w[3]); }
    for (const d of gv.decor) glyph(d, .75);
  }
  /** Símbolo simples de um item de decoração (o jogo desenha a versão detalhada). */
  function glyph(d, al) {
    const D = BB.DECOR[d.k]; if (!D) return;
    g.globalAlpha = al;
    const sr = BB.decorSolid(d);
    if (sr) {
      g.fillStyle = d.k === 'barrel' ? '#b85a3a' : d.k === 'car' ? '#6d7f93' : d.k === 'sandbag' ? '#cdb77f' : '#8d8b84';
      g.fillRect(sr[0], sr[1], sr[2], sr[3]); g.strokeStyle = '#241a0c'; g.lineWidth = lw(1.2); g.strokeRect(sr[0], sr[1], sr[2], sr[3]);
    } else if (D.canopy) {
      const C0 = BB.decorCanopy(d);
      if (C0.r) {
        g.fillStyle = d.k === 'bush' ? 'rgba(100,170,80,.55)' : 'rgba(48,125,48,.5)'; g.beginPath(); g.arc(d.x, d.y, C0.r * .9, 0, 7); g.fill();
        g.strokeStyle = '#1f4d1f'; g.lineWidth = lw(1.5); g.stroke(); g.fillStyle = '#4d3319'; g.beginPath(); g.arc(d.x, d.y, px(4), 0, 7); g.fill();
      } else {
        const x0 = d.x - C0.w / 2, y0 = d.y - C0.h / 2, n = 8;
        for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? '#f2ecde' : '#d9381e'; g.fillRect(x0 + i * C0.w / n, y0, C0.w / n + .5, C0.h); }
        g.strokeStyle = '#2a1a10'; g.lineWidth = lw(1.2); g.strokeRect(x0, y0, C0.w, C0.h);
      }
    } else if (D.ground) {
      if (D.ground.r) { g.fillStyle = 'rgba(100,170,70,.45)'; g.beginPath(); g.arc(d.x, d.y, D.ground.r * (d.s || 1) * .8, 0, 7); g.fill(); }
      else { const w = D.ground.rect[0] * (d.s || 1), h = D.ground.rect[1] * (d.s || 1); g.fillStyle = '#8c2f2a'; g.fillRect(d.x - w / 2, d.y - h / 2, w, h); g.strokeStyle = '#e8c36a'; g.lineWidth = lw(1.5); g.strokeRect(d.x - w / 2 + 6, d.y - h / 2 + 6, w - 12, h - 12); }
    }
    g.globalAlpha = 1;
  }
  function drawGrid() {
    if (view.s < .1) return;
    const step = view.s > .5 ? 100 : 200;
    g.lineWidth = lw(1); g.strokeStyle = 'rgba(255,255,255,.07)'; g.beginPath();
    for (let x = 0; x <= M.w; x += step) { g.moveTo(x, 0); g.lineTo(x, M.h); }
    for (let y = 0; y <= M.h; y += step) { g.moveTo(0, y); g.lineTo(M.w, y); }
    g.stroke();
  }
  function drawDoors(h) {
    g.strokeStyle = '#ffd36a'; g.lineWidth = lw(3);
    for (const [s, o, l] of h.d) {
      g.beginPath();
      if (s === 'n') { g.moveTo(h.x + o, h.y + 12); g.lineTo(h.x + o + l, h.y + 12); }
      else if (s === 's') { g.moveTo(h.x + o, h.y + h.h - 12); g.lineTo(h.x + o + l, h.y + h.h - 12); }
      else if (s === 'w') { g.moveTo(h.x + 12, h.y + o); g.lineTo(h.x + 12, h.y + o + l); }
      else { g.moveTo(h.x + h.w - 12, h.y + o); g.lineTo(h.x + h.w - 12, h.y + o + l); }
      g.stroke();
    }
  }
  function drawRamp(r) {
    g.fillStyle = '#d4a017'; g.globalAlpha = .55; g.fillRect(r.x, r.y, r.w, r.h); g.globalAlpha = 1;
    // metade subterrânea mais escura (onde está o "tampão")
    const sub = r.a == 1 ? [r.x, r.y, r.w, r.h / 2] : [r.x, r.y + r.h / 2, r.w, r.h / 2];
    g.fillStyle = 'rgba(20,40,110,.55)'; g.fillRect(sub[0], sub[1], sub[2], sub[3]);
    g.strokeStyle = '#ffd23f'; g.lineWidth = lw(2); g.strokeRect(r.x, r.y, r.w, r.h);
    const dn = r.a == 0 ? 1 : -1, cx = r.x + r.w / 2, cy = r.y + r.h / 2;       // seta aponta para "descer"
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(cx - 20, cy - 12 * dn); g.lineTo(cx + 20, cy - 12 * dn); g.lineTo(cx, cy + 14 * dn); g.fill();
  }
  function drawMarks() {
    for (const s of M.sites) {
      g.fillStyle = 'rgba(239,68,68,.25)'; g.beginPath(); g.arc(s.x, s.y, s.r, 0, 7); g.fill();
      g.setLineDash([lw(6), lw(4)]); g.strokeStyle = '#ef4444'; g.lineWidth = lw(2); g.stroke(); g.setLineDash([]);
      g.fillStyle = '#fff'; g.font = 'bold ' + 70 + 'px system-ui'; g.textAlign = 'center'; g.fillText(s.n, s.x, s.y + 24); g.textAlign = 'left';
    }
    for (const [t, col] of [['ct', '#3b82f6'], ['t', '#f59e0b']]) M.spawns[t].forEach((p, i) => {
      g.fillStyle = col; g.beginPath(); g.arc(p[0], p[1], 18, 0, 7); g.fill(); g.strokeStyle = '#000'; g.lineWidth = lw(1.5); g.stroke();
      g.fillStyle = '#000'; g.font = 'bold 22px system-ui'; g.textAlign = 'center'; g.fillText(i + 1, p[0], p[1] + 8); g.textAlign = 'left';
    });
  }
  function drawAI() {
    for (const c of CATS) {
      const pts = c.pts(M), active = S.tool === 'ai' ? (c.id === S.aiCat ? 1 : .3) : .85;
      g.globalAlpha = active; g.strokeStyle = c.color; g.fillStyle = c.color; g.lineWidth = lw(2.5);
      if (c.line && pts.length) {
        g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke();
        for (let i = 1; i < pts.length; i++) arrow(pts[i - 1], pts[i], c.color);
      }
      pts.forEach((p, i) => {
        const r = px(7);
        g.beginPath(); g.arc(p[0], p[1], r, 0, 7); g.fill();
        if (p[2]) { g.strokeStyle = '#38bdf8'; g.lineWidth = lw(3); g.beginPath(); g.arc(p[0], p[1], r * 1.6, 0, 7); g.stroke(); g.strokeStyle = c.color; }
        g.fillStyle = '#000'; g.font = 'bold ' + px(9) + 'px system-ui'; g.textAlign = 'center';
        g.fillText(c.line ? i + 1 : c.id.replace(/\d/, '').slice(0, 2).toUpperCase(), p[0], p[1] + px(3)); g.textAlign = 'left'; g.fillStyle = c.color;
      });
    }
    g.globalAlpha = 1;
  }
  function arrow(a, b, col) {
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, ang = Math.atan2(b[1] - a[1], b[0] - a[0]), r = px(8);
    g.fillStyle = col; g.beginPath(); g.moveTo(mx + Math.cos(ang) * r, my + Math.sin(ang) * r); g.lineTo(mx + Math.cos(ang + 2.5) * r, my + Math.sin(ang + 2.5) * r); g.lineTo(mx + Math.cos(ang - 2.5) * r, my + Math.sin(ang - 2.5) * r); g.fill();
  }
  function drawSelection() {
    const s = S.sel; if (!s || !objOf(s)) return;
    g.setLineDash([lw(6), lw(4)]); g.strokeStyle = '#ffe14d'; g.lineWidth = lw(2);
    if (isRect(s.k)) {
      const r = rectOf(s.k, objOf(s)); g.strokeRect(r[0], r[1], r[2], r[3]); g.setLineDash([]);
      g.fillStyle = '#fff'; for (const h of handles(r)) g.fillRect(h[0] - px(4), h[1] - px(4), px(8), px(8));
    } else {
      const p = posOf(s), rad = s.k === 'sites' ? M.sites[s.i].r + 8 : px(13);
      g.beginPath(); g.arc(p[0], p[1], rad, 0, 7); g.stroke(); g.setLineDash([]);
    }
  }
  /* "Fantasma" do que está sendo criado (retângulo arrastado) */
  function drawGhost() {
    const d = S.drag; if (!d || d.mode !== 'new') return;
    const x = Math.min(d.x0, d.x1), y = Math.min(d.y0, d.y1), w = Math.abs(d.x1 - d.x0), h = Math.abs(d.y1 - d.y0);
    g.fillStyle = 'rgba(255,225,77,.18)'; g.fillRect(x, y, w, h); g.strokeStyle = '#ffe14d'; g.lineWidth = lw(1.5); g.strokeRect(x, y, w, h);
    g.fillStyle = '#ffe14d'; g.font = lw(12) + 'px system-ui'; g.fillText(w + ' × ' + h, x + lw(4), y - lw(5));
  }

  /* ============ 5. ENTRADA ============ */
  function setTool(t) { S.tool = t; if (t !== 'select') S.sel = null; renderTools(); renderOpts(); renderProps(); draw(); }
  function down(wx, wy) {
    const t = S.tool;
    if (t === 'select') {
      const h = handleAt(S.sel, wx, wy);
      if (h >= 0) { S.drag = { mode: 'resize', h, w0: [wx, wy], r0: rectOf(S.sel.k, objOf(S.sel)) }; return; }
      const p = pick(wx, wy); S.sel = p; renderProps();
      if (p) { const pos = isRect(p.k) ? rectOf(p.k, objOf(p)).slice(0, 2) : posOf(p); S.drag = { mode: 'move', w0: [wx, wy], o0: pos, r0: isRect(p.k) ? rectOf(p.k, objOf(p)) : null }; }
      draw(); return;
    }
    if (t === 'site') { M.sites[S.siteIdx].x = sn(wx); M.sites[S.siteIdx].y = sn(wy); S.sel = { k: 'sites', i: S.siteIdx }; commit(); sync(); return; }
    if (t === 'spawnct' || t === 'spawnt') { const k = t === 'spawnct' ? 'ct' : 't'; M.spawns[k].push([sn(wx), sn(wy)]); S.sel = { k, i: M.spawns[k].length - 1 }; commit(); sync(); return; }
    if (t === 'label') { M.labels.push([S.labelText || 'TEXTO', sn(wx), sn(wy)]); S.sel = { k: 'labels', i: M.labels.length - 1 }; commit(); sync(); return; }
    if (t === 'ai') { S.sel = addAIPoint(wx, wy); commit(); sync(); return; }
    if (t === 'decor') { S.sel = addDecor(wx, wy); commit(); sync(); return; }
    // ferramentas de retângulo: começa a arrastar
    S.drag = { mode: 'new', tool: t, x0: sn(wx), y0: sn(wy), x1: sn(wx), y1: sn(wy) };
  }
  function move(wx, wy) {
    const d = S.drag; if (!d) return;
    if (d.mode === 'new') { d.x1 = sn(wx); d.y1 = sn(wy); }
    else if (d.mode === 'move' && S.sel) {
      const dx = wx - d.w0[0], dy = wy - d.w0[1];
      if (d.r0) { const r = d.r0.slice(); r[0] = sn(d.o0[0] + dx); r[1] = sn(d.o0[1] + dy); setRect(S.sel.k, objOf(S.sel), r); }
      else setPos(S.sel, sn(d.o0[0] + dx), sn(d.o0[1] + dy));
    } else if (d.mode === 'resize' && S.sel) {
      const r = resized(d.r0, d.h, wx - d.w0[0], wy - d.w0[1]).map(sn);
      r[2] = Math.max(r[2], S.snap > 1 ? S.snap : 10); r[3] = Math.max(r[3], S.snap > 1 ? S.snap : 10);
      setRect(S.sel.k, objOf(S.sel), r);
    }
    draw();
  }
  function up() {
    const d = S.drag; S.drag = null; if (!d) return;
    if (d.mode === 'new') { const s = createRect(d.tool, d.x0, d.y0, d.x1, d.y1); if (s) { S.sel = s; commit(); sync(); return; } }
    else if (d.mode === 'move' || d.mode === 'resize') commit();
    sync();
  }
  let pinch = null;
  cv.addEventListener('pointerdown', e => {
    cv.setPointerCapture(e.pointerId); S.ptrs.set(e.pointerId, [e.offsetX, e.offsetY]);
    if (S.ptrs.size === 2) { const [a, b] = [...S.ptrs.values()]; S.drag = null; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), s: view.s, cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2, vx: view.x, vy: view.y }; return; }
    if (e.button === 1 || e.button === 2 || S.space) { S.drag = { mode: 'pan', sx: e.offsetX, sy: e.offsetY, vx: view.x, vy: view.y }; return; }
    const [wx, wy] = toW(e.offsetX, e.offsetY); down(wx, wy);
  });
  cv.addEventListener('pointermove', e => {
    S.ptrs.set(e.pointerId, [e.offsetX, e.offsetY]);
    const [wx, wy] = toW(e.offsetX, e.offsetY); S.mouse = [wx, wy]; status();
    if (pinch && S.ptrs.size >= 2) {
      const [a, b] = [...S.ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      view.s = clamp(pinch.s * d / pinch.d, .06, 3); const cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2;
      view.x = pinch.vx + pinch.cx / pinch.s - cx / view.s; view.y = pinch.vy + pinch.cy / pinch.s - cy / view.s; draw(); return;
    }
    if (S.drag && S.drag.mode === 'pan') { view.x = S.drag.vx - (e.offsetX - S.drag.sx) / view.s; view.y = S.drag.vy - (e.offsetY - S.drag.sy) / view.s; draw(); return; }
    move(wx, wy);
  });
  const end = e => { S.ptrs.delete(e.pointerId); if (S.ptrs.size < 2) pinch = null; if (S.drag && S.drag.mode === 'pan') { S.drag = null; return; } up(); };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('wheel', e => {
    e.preventDefault();
    const f = e.deltaY < 0 ? 1.15 : 1 / 1.15, [wx, wy] = toW(e.offsetX, e.offsetY);
    view.s = clamp(view.s * f, .06, 3); view.x = wx - e.offsetX / view.s; view.y = wy - e.offsetY / view.s; draw(); status();
  }, { passive: false });

  window.addEventListener('keydown', e => {
    if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement && document.activeElement.tagName || '')) { if (e.key === 'Escape') document.activeElement.blur(); return; }
    const k = e.key.toLowerCase();
    if (k === ' ') { S.space = true; e.preventDefault(); return; }
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
    if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); redo(); return; }
    if ((e.ctrlKey || e.metaKey) && k === 'd') { e.preventDefault(); duplicateSel(); return; }
    if (k === 'delete' || k === 'backspace') { e.preventDefault(); removeSel(); return; }
    if (k === 'escape') { S.sel = null; S.drag = null; renderProps(); draw(); return; }
    if (k.startsWith('arrow') && S.sel) {
      e.preventDefault(); const st = e.shiftKey ? S.snap * 5 : (S.snap > 1 ? S.snap : 1), dx = k === 'arrowleft' ? -st : k === 'arrowright' ? st : 0, dy = k === 'arrowup' ? -st : k === 'arrowdown' ? st : 0;
      if (isRect(S.sel.k)) { const r = rectOf(S.sel.k, objOf(S.sel)); setRect(S.sel.k, objOf(S.sel), [r[0] + dx, r[1] + dy, r[2], r[3]]); } else { const p = posOf(S.sel); setPos(S.sel, p[0] + dx, p[1] + dy); }
      commit(); sync(); return;
    }
    const t = TOOLS.find(t => t[2].toLowerCase() === k); if (t && !e.ctrlKey) setTool(t[0]);
  });
  window.addEventListener('keyup', e => { if (e.key === ' ') S.space = false; });

  /* ============ 6. PAINÉIS ============ */
  const el = (tag, cls, txt) => { const n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; };
  function renderTools() {
    const box = $('tools'); box.innerHTML = '';
    for (const [id, label, key] of TOOLS) {
      const b = el('button', S.tool === id ? 'on' : '', label); const k = el('kbd', '', key); b.appendChild(k);
      b.onclick = () => setTool(id); box.appendChild(b);
    }
  }
  /* Opções da ferramenta ativa (tipo de piso, site A/B, categoria de IA...) */
  function renderOpts() {
    const box = $('opts'); box.innerHTML = '';
    const add = (label, node) => { const l = el('label', '', label); l.appendChild(node); box.appendChild(l); };
    const sel = (opts, val, cb) => { const s = el('select'); opts.forEach(o => { const op = el('option', '', o[1]); op.value = o[0]; if (o[0] == val) op.selected = true; s.appendChild(op); }); s.onchange = () => cb(s.value); return s; };
    const t = S.tool;
    if (t === 'area') {
      add('Tipo de área', sel([['tile', 'Piso de pedra'], ['ct', 'Spawn CT'], ['t', 'Spawn T']], S.areaType, v => { S.areaType = v; }));
      const c = el('input'); c.type = 'color'; c.value = S.areaColor; c.oninput = () => { S.areaColor = c.value; }; add('Cor do piso', c);
    } else if (t === 'ramp') {
      add('Direção da descida', sel([['s', 'Desce para o sul ↓'], ['n', 'Desce para o norte ↑']], S.rampDir, v => { S.rampDir = v; }));
      box.appendChild(el('div', 'hint', 'A metade que desce vira a entrada do túnel. Desenhe uma zona de Subsolo saindo dela.'));
    } else if (t === 'site') {
      add('Qual site', sel([[0, 'Site A'], [1, 'Site B']], S.siteIdx, v => { S.siteIdx = +v; }));
    } else if (t === 'label') {
      const i = el('input'); i.type = 'text'; i.value = S.labelText; i.oninput = () => { S.labelText = i.value; }; add('Texto', i);
    } else if (t === 'ai') {
      const s = el('select'); let grp = null, og = null;
      for (const c of CATS) { if (c.group !== grp) { grp = c.group; og = document.createElement('optgroup'); og.label = grp; s.appendChild(og); } const o = el('option', '', c.label); o.value = c.id; if (c.id === S.aiCat) o.selected = true; og.appendChild(o); }
      s.onchange = () => { S.aiCat = s.value; renderOpts(); draw(); }; add('Categoria do ponto', s);
      if (catById(S.aiCat).line) {
        const cb = el('input'); cb.type = 'checkbox'; cb.checked = S.aiZ; cb.onchange = () => { S.aiZ = cb.checked; };
        const l = el('label', '', 'Waypoint no subsolo '); l.appendChild(cb); box.appendChild(l);
        box.appendChild(el('div', 'hint', 'Rota: clique na ordem do caminho. Pontos com anel azul ficam no subsolo.'));
      } else box.appendChild(el('div', 'hint', 'Clique para posicionar (substitui o ponto anterior).'));
    } else if (t === 'zone') {
      add('Tipo de zona', sel(Object.entries(BB.ZONE_TYPES), S.zoneType, v => { S.zoneType = v; }));
      const n = el('input'); n.type = 'number'; n.min = 1; n.max = 10; n.value = S.zoneN; n.oninput = () => { S.zoneN = Math.max(1, Math.min(10, +n.value || 5)); }; add('Densidade (1–10)', n);
      box.appendChild(el('div', 'hint', 'Arraste uma área no chão. O jogo preenche com PRÉDIOS FECHADOS (não dá para entrar) ou com árvores, pedras etc. Use "Gerar outra variação" no painel.'));
    } else if (t === 'decor') {
      add('Tipo de decoração', sel(Object.keys(BB.DECOR).map(k => [k, BB.DECOR[k].n]), S.decorKind, v => { S.decorKind = v; }));
      const sc = el('input'); sc.type = 'number'; sc.step = 10; sc.value = Math.round(S.decorScale * 100); sc.oninput = () => { S.decorScale = Math.max(.3, (+sc.value || 100) / 100); }; add('Tamanho (%)', sc);
      box.appendChild(el('div', 'hint', 'Clique para colocar. Árvores, palmeiras, arbustos e toldos têm COPA: ficam transparentes quando o jogador passa por baixo. Barris, pedras, carros, sacos, postes e colunas são sólidos.'));
    } else if (t === 'midbox') box.appendChild(el('div', 'hint', 'Arraste para definir a região do "meio" (usada para medir o estilo do jogador).'));
    else if (t === 'crate') box.appendChild(el('div', 'hint', 'Clique para colocar uma caixa (40–80 px).'));
    else if (t === 'select') box.appendChild(el('div', 'hint', 'Clique num objeto para selecionar; arraste para mover; alças brancas redimensionam.'));
    else if (t.startsWith('spawn')) box.appendChild(el('div', 'hint', 'Clique para adicionar spawn. São sorteados entre jogador e bots a cada rodada (mínimo 3).'));
    else box.appendChild(el('div', 'hint', 'Arraste no mapa para desenhar.'));
  }
  const NAMES = { walls: 'Parede', crates: 'Caixa', under: 'Zona de subsolo', areas: 'Área do chão', houses: 'Casa', ramps: 'Rampa', sites: 'Bombsite', ct: 'Spawn CT', t: 'Spawn T', labels: 'Texto', pt: 'Ponto de IA', midbox: 'Zona do meio', decor: 'Decoração', zones: 'Zona gerada' };
  function renderProps() {
    const box = $('props'); box.innerHTML = '';
    const s = S.sel, o = objOf(s);
    if (!s || !o) { box.appendChild(el('div', 'hint', 'Nada selecionado. Use a ferramenta Selecionar (V) e clique em um objeto.')); return; }
    box.appendChild(el('div', 'hint', NAMES[s.k] + (s.k === 'pt' ? ' — ' + catById(s.cat).label : (s.i != null ? ' #' + (s.i + 1) : ''))));
    const num = (label, get, set, step) => {
      const r = el('div', 'row'); r.appendChild(el('label', '', label)); const i = el('input'); i.type = 'number'; i.step = step || 1; i.value = Math.round(get());
      i.oninput = () => { set(+i.value); draw(); }; i.onchange = () => { commit(); sync(); }; r.appendChild(i); box.appendChild(r);
    };
    const choice = (label, opts, get, set) => {
      const r = el('div', 'row'); r.appendChild(el('label', '', label)); const sl = el('select');
      opts.forEach(op => { const e2 = el('option', '', op[1]); e2.value = op[0]; if (op[0] == get()) e2.selected = true; sl.appendChild(e2); });
      sl.onchange = () => { set(sl.value); commit(); sync(); }; r.appendChild(sl); box.appendChild(r);
    };
    if (isRect(s.k)) {
      const R = () => rectOf(s.k, objOf(s));
      [['X', 0], ['Y', 1], ['Largura', 2], ['Altura', 3]].forEach(([n, i]) => num(n, () => R()[i], v => { const r = R(); r[i] = v; if (i > 1) r[i] = Math.max(8, v); setRect(s.k, objOf(s), r); }));
    }
    if (s.k === 'areas') {
      choice('Tipo', [['tile', 'Piso de pedra'], ['ct', 'Spawn CT'], ['t', 'Spawn T']], () => o.type, v => { o.type = v; });
      const r = el('div', 'row'); r.appendChild(el('label', '', 'Cor')); const c = el('input'); c.type = 'color'; c.value = rgb2hex(o.c); c.oninput = () => { o.c = hex2rgb(c.value); draw(); }; c.onchange = () => commit(); r.appendChild(c); box.appendChild(r);
    }
    if (s.k === 'ramps') choice('Descida', [['s', 'Para o sul ↓'], ['n', 'Para o norte ↑']], () => o.a == 0 ? 's' : 'n', v => { o.a = v === 's' ? 0 : 1; o.b = v === 's' ? 1 : 0; });
    if (s.k === 'houses') {
      box.appendChild(el('div', 'hint', 'Portas (lado, distância do início, largura):'));
      o.d.forEach((d, i) => {
        const row = el('div', 'door'), sl = el('select');
        [['n', 'Norte'], ['s', 'Sul'], ['w', 'Oeste'], ['e', 'Leste']].forEach(op => { const e2 = el('option', '', op[1]); e2.value = op[0]; if (op[0] === d[0]) e2.selected = true; sl.appendChild(e2); });
        sl.onchange = () => { d[0] = sl.value; commit(); draw(); };
        const a = el('input'); a.type = 'number'; a.value = d[1]; a.oninput = () => { d[1] = +a.value; draw(); }; a.onchange = () => commit();
        const b = el('input'); b.type = 'number'; b.value = d[2]; b.oninput = () => { d[2] = +b.value; draw(); }; b.onchange = () => commit();
        const x = el('button', '', '×'); x.onclick = () => { o.d.splice(i, 1); commit(); sync(); };
        row.append(sl, a, b, x); box.appendChild(row);
      });
      const add = el('button', '', '+ porta'); add.onclick = () => { o.d.push(['s', 40, 120]); commit(); sync(); }; box.appendChild(add);
    }
    if (s.k === 'zones') {
      choice('Tipo', Object.entries(BB.ZONE_TYPES), () => o.type, v => { o.type = v; });
      num('Densidade', () => o.n, v => { o.n = Math.max(1, Math.min(10, v)); });
      num('Semente', () => o.seed, v => { o.seed = v | 0; });
      const rb = el('button', '', 'Gerar outra variação'); rb.onclick = () => { o.seed = seed(); commit(); sync(); }; box.appendChild(rb);
      box.appendChild(el('div', 'hint', 'O resultado é sempre o mesmo para a mesma semente.'));
    }
    if (s.k === 'decor') {
      choice('Tipo', Object.keys(BB.DECOR).map(k => [k, BB.DECOR[k].n]), () => o.k, v => { o.k = v; });
      num('X', () => o.x, v => { o.x = v; }); num('Y', () => o.y, v => { o.y = v; });
      num('Tamanho (%)', () => (o.s || 1) * 100, v => { o.s = Math.max(.3, v / 100); });
      choice('Giro', [['0', '0°'], ['1', '90°']], () => String(o.r || 0), v => { o.r = +v; });
    }
    if (s.k === 'sites') { num('X', () => o.x, v => { o.x = v; }); num('Y', () => o.y, v => { o.y = v; }); num('Raio', () => o.r, v => { o.r = Math.max(20, v); }); }
    if (s.k === 'ct' || s.k === 't') { num('X', () => o[0], v => { o[0] = v; }); num('Y', () => o[1], v => { o[1] = v; }); }
    if (s.k === 'labels') {
      const r = el('div', 'row'); r.appendChild(el('label', '', 'Texto')); const i = el('input'); i.value = o[0]; i.oninput = () => { o[0] = i.value; draw(); }; i.onchange = () => commit(); r.appendChild(i); box.appendChild(r);
      num('X', () => o[1], v => { o[1] = v; }); num('Y', () => o[2], v => { o[2] = v; });
    }
    if (s.k === 'pt') {
      num('X', () => o[0], v => { o[0] = v; }); num('Y', () => o[1], v => { o[1] = v; });
      if (catById(s.cat).line) choice('Andar', [['0', 'Superfície'], ['1', 'Subsolo']], () => o[2] ? '1' : '0', v => { if (v === '1') o[2] = 1; else o.length = 2; });
    }
    if (s.k !== 'sites' && s.k !== 'midbox') { const del = el('button', '', 'Excluir (Del)'); del.style.marginTop = '8px'; del.onclick = removeSel; box.appendChild(del); }
  }
  function renderLayers() {
    const box = $('layers'); box.innerHTML = '';
    const L = { grid: 'Grade', areas: 'Pisos', under: 'Subsolo', houses: 'Casas', walls: 'Paredes', ramps: 'Rampas', marks: 'Sites/spawns', labels: 'Textos', ai: 'IA', decor: 'Decoração', zones: 'Zonas' };
    for (const k in L) { const l = el('label', '', L[k] + ' '), c = el('input'); c.type = 'checkbox'; c.checked = !!S.layers[k]; c.onchange = () => { S.layers[k] = c.checked ? 1 : 0; draw(); }; l.insertBefore(c, l.firstChild); box.appendChild(l); }
  }
  function refreshProblems() {
    const box = $('problems'); if (!box) return; box.innerHTML = '';
    for (const p of BB.validate(M)) box.appendChild(el('div', p.lv, p.msg));
  }
  function status() { const s = $('status'); if (s) s.textContent = 'x ' + Math.round(S.mouse[0]) + '  y ' + Math.round(S.mouse[1]) + '   |   zoom ' + Math.round(view.s * 100) + '%   |   ' + (TOOLS.find(t => t[0] === S.tool) || [0, ''])[1]; }
  function flash(msg) { const s = $('status'); if (s) s.textContent = msg; }
  function sync() {
    $('inpName').value = M.name || ''; if (!$('inpId').dataset.touched) $('inpId').value = slug(M.name);
    renderProps(); refreshProblems(); status(); draw();
  }
  const slug = n => (n || 'mapa').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'mapa';

  /* ============ 7. ARQUIVO ============ */
  function clean() { const m = BB.clone(M); delete m.underAll; m.name = $('inpName').value || m.name; return m; }
  const id = () => slug($('inpId').value || M.name);
  function download(name, text, mime) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: mime || 'text/plain' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
  function exportJS() { return BB.toJS(id(), clean()); }
  function load(map) {
    M = BB.normalize(map); delete M.underAll; S.sel = null; hist = []; hi = -1; lastJSON = '';
    $('inpId').dataset.touched = ''; commit(true); fit(); sync();
  }
  function fit() { const Wc = cv.clientWidth || 800, Hc = cv.clientHeight || 600; view.s = Math.min(Wc / M.w, Hc / M.h) * .95; view.x = -(Wc / view.s - M.w) / 2; view.y = -(Hc / view.s - M.h) / 2; }
  function parseFile(text, name) {
    if (/\.json$/i.test(name)) return JSON.parse(text);
    const fake = { BB_MAPS: {} }; new Function('window', text)(fake);    // o .js se registra em window.BB_MAPS
    const k = Object.keys(fake.BB_MAPS)[0]; if (!k) throw new Error('arquivo sem mapa'); return fake.BB_MAPS[k];
  }
  function bind() {
    $('btnNew').onclick = () => { if (confirm('Começar um mapa vazio? (o atual fica no histórico de desfazer)')) load(BB.empty('Novo mapa')); };
    const so = $('selOpen'); so.innerHTML = '<option value="">Abrir mapa…</option>' + Object.keys(BB_MAPS).map(k => '<option value="' + k + '">' + (BB_MAPS[k].name || k) + '</option>').join('');
    so.onchange = () => { if (so.value) { load(BB_MAPS[so.value]); $('inpId').value = so.value; $('inpId').dataset.touched = '1'; } so.value = ''; };
    $('fileOpen').onchange = e => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { try { load(parseFile(r.result, f.name)); } catch (er) { alert('Não consegui ler o arquivo: ' + er.message); } }; r.readAsText(f); e.target.value = ''; };
    $('btnSaveJS').onclick = () => download(id() + '.js', exportJS(), 'text/javascript');
    $('btnSaveJSON').onclick = () => download(id() + '.json', JSON.stringify(clean(), null, 1), 'application/json');
    $('btnCopy').onclick = () => { const t = exportJS(); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => flash('Código copiado!'), () => { prompt('Copie o código:', t); }); };
    $('btnTest').onclick = () => {
      const j = JSON.stringify(clean());
      try { localStorage.setItem('bb_custom_map', j); } catch (e) { }
      const w = window.open('../index.html?map=local'); try { if (w) w.name = 'BBMAP:' + j; } catch (e) { }
    };
    $('btnValidate').onclick = () => { refreshProblems(); const e = BB.validate(M).filter(p => p.lv === 'erro').length; flash(e ? e + ' erro(s) — veja "Problemas"' : 'Sem erros!'); };
    $('btnAI').onclick = () => { if (!confirm('Substituir defesa, peek, pós-plant, utilitários, retake e olhar pelos valores automáticos? (as rotas são mantidas)')) return; const d = BB.aiDefaults(M); for (const k of ['holds', 'post', 'peek', 'face', 'retake', 'util', 'midHolds', 'midBox']) M.ai[k] = d[k]; commit(); sync(); };
    $('btnUndo').onclick = undo; $('btnRedo').onclick = redo; $('btnFit').onclick = () => { fit(); draw(); status(); };
    $('selSnap').onchange = e => { S.snap = +e.target.value; };
    $('inpName').oninput = () => { M.name = $('inpName').value; if (!$('inpId').dataset.touched) $('inpId').value = slug(M.name); };
    $('inpName').onchange = () => commit();
    $('inpId').oninput = () => { $('inpId').dataset.touched = '1'; };
  }

  /* ============ 8. INICIALIZAÇÃO ============ */
  function init() {
    bind(); renderTools(); renderOpts(); renderLayers();
    let start = null;
    try { start = JSON.parse(localStorage.getItem('bb_editor_autosave') || 'null'); } catch (e) { }
    load(start || BB_MAPS.dust2 || BB.empty('Novo mapa'));
    window.addEventListener('resize', () => { draw(); });
  }
  init();

  // API pública (usada em testes automáticos e no console do navegador)
  window.BBEditor = { S, view, CATS, addDecor, gen, get map() { return M; }, load, pick, createRect, addAIPoint, removeSel, exportJS, commit, undo, redo, rectOf, resized, setTool, draw };
})();
