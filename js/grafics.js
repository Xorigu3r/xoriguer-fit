// XORIGUER FIT · gràfics en canvas (sense llibreries): sèries amb cursor compartit i zoom, perfils de ports i recorregut
'use strict';
(function (G) {
const COL = { fons: '#27354A', linia: '#41506A', text: '#B9B2A5', crema: '#F6EFE2', taronja: '#FFA82E' };
const DPR = () => Math.min(3, window.devicePixelRatio || 1);

function nouGrup() { return { graf: [], vista: null, cursor: null, oients: [] }; }
function avisa(g) { for (const c of g.graf) c.sobre(); for (const f of g.oients) f(g.cursor); }

function prepara(cv) {
  const r = DPR(), w = cv.clientWidth, h = cv.clientHeight;
  if (cv.width !== Math.round(w * r) || cv.height !== Math.round(h * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); }
  const x = cv.getContext('2d'); x.setTransform(r, 0, 0, r, 0, 0);
  return { x, w, h };
}
function cerca(arr, v) { // primer índex amb arr[i] >= v
  let a = 0, b = arr.length;
  while (a < b) { const m = (a + b) >> 1; if (arr[m] < v) a = m + 1; else b = m; }
  return a;
}
function bonsPassos(min, max, n, passos) {
  const rang = max - min; if (!(rang > 0)) return [min];
  let pas;
  if (passos) pas = passos.find(p => rang / p <= n) || passos[passos.length - 1];
  else { const e = Math.pow(10, Math.floor(Math.log10(rang / n))); pas = [1, 2, 2.5, 5, 10].map(k => k * e).find(p => rang / p <= n) || e * 10; }
  const r = []; for (let v = Math.ceil(min / pas) * pas; v <= max + 1e-9; v += pas) r.push(+v.toFixed(6));
  return r;
}

// ------------------------------------------------------------------ gràfic de sèries
// o = { x, series:[{y, color, fill, eix, nom, fmt, min, max, gruix}], bandes:[{x0,x1,color,text}], fmtX, passosX, grup, ticksX }
function serie(cv, o) {
  const g = o.grup || nouGrup();
  const C = { cv, o, cache: document.createElement('canvas'), m: null, arrossega: null };
  g.graf.push(C);
  const X = o.x, n = X.length;
  const dosEixos = o.series.some(s => s.eix === 1);

  C.dibuixa = function () {
    if (!cv.clientWidth) return;
    const { x: ctx, w, h } = prepara(cv);
    const m = C.m = { l: 44, r: dosEixos ? 48 : 12, t: 8, b: 20 };
    m.w = w - m.l - m.r; m.h = h - m.t - m.b;
    ctx.clearRect(0, 0, w, h);
    const v0 = g.vista ? g.vista[0] : X[0], v1 = g.vista ? g.vista[1] : X[n - 1];
    C.v0 = v0; C.v1 = v1;
    const i0 = Math.max(0, cerca(X, v0) - 1), i1 = Math.min(n - 1, cerca(X, v1) + 1);
    const px = v => m.l + (v - v0) / (v1 - v0 || 1) * m.w;
    C.px = px; C.dex = p => v0 + (p - m.l) / m.w * (v1 - v0);
    // bandes (ports, esforços)
    for (const b of (o.bandes || [])) {
      if (b.x1 < v0 || b.x0 > v1) continue;
      const a = Math.max(m.l, px(b.x0)), z = Math.min(m.l + m.w, px(b.x1));
      ctx.fillStyle = b.color; ctx.fillRect(a, m.t, z - a, m.h);
      if (b.text && z - a > 16) { ctx.fillStyle = COL.crema; ctx.font = '600 11px Segoe UI, system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillText(b.text, a + 3, m.t + 12, z - a - 6); }
    }
    // rang de cada eix
    const rangs = [null, null];
    for (const s of o.series) {
      let mn = Infinity, mx = -Infinity;
      for (let i = i0; i <= i1; i++) { const v = s.y[i]; if (v < mn) mn = v; if (v > mx) mx = v; }
      if (!isFinite(mn)) continue;
      if (s.min !== undefined) mn = Math.min(mn, s.min);
      if (s.max !== undefined) mx = Math.max(mx, s.max);
      if (s.fixMin !== undefined) mn = s.fixMin;
      const e = s.eix || 0;
      rangs[e] = rangs[e] ? [Math.min(rangs[e][0], mn), Math.max(rangs[e][1], mx)] : [mn, mx];
    }
    for (let e = 0; e < 2; e++) if (rangs[e]) {
      let [a, b] = rangs[e]; if (b - a < 1e-6) { a -= 1; b += 1; }
      const marge = (b - a) * 0.06; rangs[e] = [o.series.find(s => (s.eix || 0) === e && s.fixMin !== undefined) ? a : a - marge, b + marge];
    }
    C.rangs = rangs;
    const py = (v, e) => m.t + m.h - (v - rangs[e][0]) / (rangs[e][1] - rangs[e][0]) * m.h;
    C.py = py;
    // quadrícula i etiquetes
    ctx.font = '11px Segoe UI, system-ui, sans-serif'; ctx.lineWidth = 1;
    if (rangs[0]) {
      const s0 = o.series.find(s => (s.eix || 0) === 0);
      for (const v of bonsPassos(rangs[0][0], rangs[0][1], 4)) {
        const y = Math.round(py(v, 0)) + 0.5;
        ctx.strokeStyle = COL.linia; ctx.globalAlpha = 0.6; ctx.beginPath(); ctx.moveTo(m.l, y); ctx.lineTo(m.l + m.w, y); ctx.stroke(); ctx.globalAlpha = 1;
        ctx.fillStyle = COL.text; ctx.textAlign = 'right'; ctx.fillText((s0.fmtEix || fmtNum)(v), m.l - 5, y + 4);
      }
    }
    if (rangs[1]) {
      const s1 = o.series.find(s => s.eix === 1);
      for (const v of bonsPassos(rangs[1][0], rangs[1][1], 4)) {
        const y = py(v, 1); ctx.fillStyle = s1.color; ctx.textAlign = 'left'; ctx.fillText((s1.fmtEix || fmtNum)(v), m.l + m.w + 5, y + 4);
      }
    }
    const ticks = o.ticksX ? o.ticksX.filter(v => v >= v0 && v <= v1) : bonsPassos(v0, v1, Math.max(2, Math.floor(m.w / 80)), o.passosX);
    ctx.fillStyle = COL.text; ctx.textAlign = 'center';
    for (const v of ticks) {
      const x = Math.round(px(v)) + 0.5;
      ctx.strokeStyle = COL.linia; ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.moveTo(x, m.t); ctx.lineTo(x, m.t + m.h); ctx.stroke(); ctx.globalAlpha = 1;
      ctx.fillText((o.fmtX || fmtNum)(v), x, h - 5);
    }
    // sèries: per cada columna de píxels, mínim i màxim (així no es perden les punxes)
    ctx.save(); ctx.beginPath(); ctx.rect(m.l, m.t, m.w, m.h); ctx.clip();
    for (const s of o.series) {
      const e = s.eix || 0; if (!rangs[e]) continue;
      const col = Math.ceil(m.w), mn = new Float64Array(col + 1).fill(NaN), mx = new Float64Array(col + 1).fill(NaN), talla = new Uint8Array(col + 1);
      let forat = false;
      for (let i = i0; i <= i1; i++) {
        const v = s.y[i]; if (isNaN(v)) { forat = true; continue; }
        const c = Math.max(0, Math.min(col, Math.round(px(X[i]) - m.l)));
        if (forat) { talla[c] = 1; forat = false; }
        if (isNaN(mn[c]) || v < mn[c]) mn[c] = v; if (isNaN(mx[c]) || v > mx[c]) mx[c] = v;
      }
      ctx.lineJoin = 'round';
      if (s.fill) {
        ctx.beginPath(); let obert = false, ultim = 0;
        const base = s.fillBase !== undefined ? py(Math.max(rangs[e][0], s.fillBase), e) : m.t + m.h;
        for (let c = 0; c <= col; c++) {
          if (isNaN(mx[c])) continue;
          if (!obert) { ctx.moveTo(m.l + c, base); obert = true; }
          ctx.lineTo(m.l + c, py(mx[c], e)); ultim = c;
        }
        if (obert) { ctx.lineTo(m.l + ultim, base); ctx.closePath(); ctx.fillStyle = s.fill; ctx.fill(); }
      }
      ctx.beginPath(); let obert = false;
      for (let c = 0; c <= col; c++) {
        if (isNaN(mn[c])) continue;
        const x = m.l + c;
        if (!obert || talla[c]) { ctx.moveTo(x, py(mn[c], e)); obert = true; } else ctx.lineTo(x, py(mn[c], e));
        if (mx[c] !== mn[c]) ctx.lineTo(x, py(mx[c], e));
      }
      ctx.strokeStyle = s.color; ctx.lineWidth = s.gruix || 1.4; ctx.stroke();
      if (s.linia !== undefined && rangs[e]) { // línia de referència (CP, FTP...)
        const y = py(s.linia, e); ctx.setLineDash([5, 4]); ctx.strokeStyle = s.liniaColor || COL.crema; ctx.globalAlpha = .7; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(m.l, y); ctx.lineTo(m.l + m.w, y); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
        if (s.liniaText) { ctx.fillStyle = s.liniaColor || COL.crema; ctx.textAlign = 'right'; ctx.font = '600 10px Segoe UI, system-ui, sans-serif'; ctx.fillText(s.liniaText, m.l + m.w - 4, y - 3); }
      }
    }
    ctx.restore();
    // còpia per redibuixar el cursor sense refer-ho tot
    C.cache.width = cv.width; C.cache.height = cv.height;
    C.cache.getContext('2d').drawImage(cv, 0, 0);
    C.sobre();
  };

  C.sobre = function () {
    if (!C.m) return;
    const ctx = cv.getContext('2d'), r = DPR(), m = C.m;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.drawImage(C.cache, 0, 0); ctx.setTransform(r, 0, 0, r, 0, 0);
    if (C.arrossega) {
      const [a, b] = C.arrossega; ctx.fillStyle = 'rgba(255,168,46,.18)'; ctx.fillRect(Math.min(a, b), m.t, Math.abs(b - a), m.h);
    }
    const c = g.cursor; if (c === null || c < C.v0 || c > C.v1) return;
    const x = C.px(c);
    ctx.strokeStyle = COL.crema; ctx.globalAlpha = .55; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, m.t); ctx.lineTo(x, m.t + m.h); ctx.stroke(); ctx.globalAlpha = 1;
    let i = cerca(X, c); if (i >= n) i = n - 1; if (i > 0 && c - X[i - 1] < X[i] - c) i--;
    const linies = [(o.fmtCursor || o.fmtX || fmtNum)(X[i])];
    const colors = [COL.text];
    for (const s of o.series) {
      if (s.amaga) continue;
      const v = s.y[i]; if (isNaN(v)) continue;
      const e = s.eix || 0; if (C.rangs[e]) { ctx.fillStyle = s.color; ctx.beginPath(); ctx.arc(x, C.py(v, e), 3, 0, 7); ctx.fill(); }
      linies.push((s.nom ? s.nom + ' ' : '') + (s.fmt || fmtNum)(v)); colors.push(s.color);
    }
    for (const f of (o.extraCursor || [])) { const t = f(i); if (t) { linies.push(t); colors.push(COL.crema); } }
    ctx.font = '600 11px Segoe UI, system-ui, sans-serif';
    const amp = Math.max(...linies.map(t => ctx.measureText(t).width)) + 14, alt = linies.length * 15 + 8;
    let bx = x + 10; if (bx + amp > m.l + m.w) bx = x - 10 - amp;
    ctx.fillStyle = 'rgba(26,37,51,.92)'; ctx.strokeStyle = COL.linia;
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, m.t + 2, amp, alt, 7) : ctx.rect(bx, m.t + 2, amp, alt); ctx.fill(); ctx.stroke();
    ctx.textAlign = 'left';
    linies.forEach((t, k) => { ctx.fillStyle = colors[k]; ctx.fillText(t, bx + 7, m.t + 17 + k * 15); });
  };

  // ratolí / dit
  const posX = e => { const r = cv.getBoundingClientRect(); return e.clientX - r.left; };
  cv.addEventListener('pointermove', e => {
    if (!C.m) return;
    const p = posX(e);
    if (C.arrossega) C.arrossega[1] = Math.max(C.m.l, Math.min(C.m.l + C.m.w, p));
    g.cursor = p >= C.m.l && p <= C.m.l + C.m.w ? C.dex(p) : null;
    avisa(g);
  });
  cv.addEventListener('pointerleave', () => { if (!C.arrossega) { g.cursor = null; avisa(g); } });
  cv.addEventListener('pointerdown', e => {
    if (!C.m || e.pointerType !== 'mouse' || e.button !== 0) { if (C.m) { g.cursor = C.dex(posX(e)); avisa(g); } return; }
    const p = posX(e); if (p < C.m.l || p > C.m.l + C.m.w) return;
    C.arrossega = [p, p]; cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointerup', e => {
    if (!C.arrossega) return;
    const [a, b] = C.arrossega; C.arrossega = null;
    if (Math.abs(b - a) > 6) { const x0 = C.dex(Math.min(a, b)), x1 = C.dex(Math.max(a, b)); g.vista = [x0, x1]; for (const c of g.graf) c.dibuixa(); if (g.enZoom) g.enZoom(); }
    else C.sobre();
  });
  cv.addEventListener('dblclick', () => { g.vista = null; for (const c of g.graf) c.dibuixa(); if (g.enZoom) g.enZoom(); });
  return C;
}

function fmtNum(v) { return Math.abs(v) >= 100 ? Math.round(v).toString() : (Math.round(v * 10) / 10).toString(); }

// ------------------------------------------------------------------ colors del pendent
function colorPendent(p) {
  if (p < 1) return '#6f7f96';
  if (p < 3) return '#4cc38a';
  if (p < 5) return '#b9cf45';
  if (p < 7) return '#f2c94c';
  if (p < 9) return '#FFA82E';
  if (p < 11) return '#F2650F';
  if (p < 14) return '#e5484d';
  return '#a3195b';
}

// perfil d'un port: trams pintats pel pendent, amb el % a sobre
function port(cv, p, fmt) {
  const { x: ctx, w, h } = prepara(cv);
  ctx.clearRect(0, 0, w, h);
  const m = { l: 38, r: 8, t: 18, b: 18 }, mw = w - m.l - m.r, mh = h - m.t - m.b;
  const a0 = Math.min(...p.trams.map(t => Math.min(t.a0, t.a1))), a1 = Math.max(...p.trams.map(t => Math.max(t.a0, t.a1)));
  const lo = a0 - (a1 - a0) * 0.15, hi = a1 + (a1 - a0) * 0.05;
  const px = d => m.l + d / p.L * mw, py = a => m.t + mh - (a - lo) / (hi - lo || 1) * mh;
  ctx.font = '10px Segoe UI, system-ui, sans-serif'; ctx.fillStyle = COL.text; ctx.textAlign = 'right';
  for (const v of bonsPassos(lo, hi, 4)) { const y = py(v); ctx.fillText(Math.round(v), m.l - 4, y + 3); ctx.strokeStyle = COL.linia; ctx.globalAlpha = .4; ctx.beginPath(); ctx.moveTo(m.l, y); ctx.lineTo(m.l + mw, y); ctx.stroke(); ctx.globalAlpha = 1; }
  for (const t of p.trams) {
    const xa = px(t.d), xb = px(t.d + t.L);
    ctx.fillStyle = colorPendent(t.g);
    ctx.beginPath(); ctx.moveTo(xa, m.t + mh); ctx.lineTo(xa, py(t.a0)); ctx.lineTo(xb, py(t.a1)); ctx.lineTo(xb, m.t + mh); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(30,42,59,.55)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(xb, py(t.a1)); ctx.lineTo(xb, m.t + mh); ctx.stroke();
    if (xb - xa > 22) { ctx.fillStyle = COL.crema; ctx.textAlign = 'center'; ctx.font = '600 10px Segoe UI, system-ui, sans-serif'; ctx.fillText(fmt.pc(t.g), (xa + xb) / 2, Math.min(py(t.a0), py(t.a1)) - 4); }
  }
  ctx.fillStyle = COL.text; ctx.font = '10px Segoe UI, system-ui, sans-serif';
  const pas = p.L > 8000 ? 2000 : p.L > 3000 ? 1000 : 500;
  for (let d = 0; d <= p.L + 1; d += pas) { ctx.textAlign = d === 0 ? 'left' : 'center'; ctx.fillText(fmt.km(d), px(d), h - 4); }
}

// recorregut: línia del GPS, ports en taronja i punt del cursor
function mapa(cv, S, quinsPorts, grup, xs) {
  const C = { };
  C.dibuixa = function () {
    const ports = quinsPorts();
    if (!cv.clientWidth) return;
    const { x: ctx, w, h } = prepara(cv);
    ctx.clearRect(0, 0, w, h);
    let la0 = Infinity, la1 = -Infinity, lo0 = Infinity, lo1 = -Infinity;
    for (let i = 0; i < S.n; i++) { const a = S.lat[i], b = S.lon[i]; if (isNaN(a)) continue; if (a < la0) la0 = a; if (a > la1) la1 = a; if (b < lo0) lo0 = b; if (b > lo1) lo1 = b; }
    if (!isFinite(la0)) return;
    const k = Math.cos((la0 + la1) / 2 * Math.PI / 180), mg = 16;
    const esc = Math.min((w - 2 * mg) / ((lo1 - lo0) * k || 1e-6), (h - 2 * mg) / ((la1 - la0) || 1e-6));
    const ox = (w - (lo1 - lo0) * k * esc) / 2, oy = (h - (la1 - la0) * esc) / 2;
    C.p = (la, lo) => [ox + (lo - lo0) * k * esc, h - oy - (la - la0) * esc];
    const traç = (i0, i1, color, gruix) => {
      ctx.beginPath(); let obert = false;
      for (let i = i0; i <= i1; i++) { if (isNaN(S.lat[i])) continue; const [x, y] = C.p(S.lat[i], S.lon[i]); if (!obert) { ctx.moveTo(x, y); obert = true; } else ctx.lineTo(x, y); }
      ctx.strokeStyle = color; ctx.lineWidth = gruix; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
    };
    traç(0, S.n - 1, '#141D29', 6); traç(0, S.n - 1, '#8fb3e0', 2.6);
    for (const p of ports) traç(p.iIni, p.iFi, colorPendent(p.gr + 3), 4);
    const prim = [...Array(S.n).keys()].find(i => !isNaN(S.lat[i]));
    let ult = S.n - 1; while (ult > 0 && isNaN(S.lat[ult])) ult--;
    const punt = (i, c) => { const [x, y] = C.p(S.lat[i], S.lon[i]); ctx.fillStyle = c; ctx.strokeStyle = '#1E2A3B'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill(); ctx.stroke(); };
    punt(ult, '#e5484d'); punt(prim, '#4cc38a');
    ctx.font = '700 11px Segoe UI, system-ui, sans-serif'; ctx.textAlign = 'center';
    ports.forEach((p, k) => {
      if (p.latCim === undefined) return;
      const [x, y] = C.p(p.latCim, p.lonCim);
      ctx.fillStyle = COL.crema; ctx.fillText('▲ ' + (p.nom || (k + 1)), x, y - 8);
    });
    C.cache = C.cache || document.createElement('canvas');
    C.cache.width = cv.width; C.cache.height = cv.height; C.cache.getContext('2d').drawImage(cv, 0, 0);
  };
  C.cursor = function (c) {
    if (!C.cache || !C.p) return;
    const ctx = cv.getContext('2d'), r = DPR();
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.drawImage(C.cache, 0, 0); ctx.setTransform(r, 0, 0, r, 0, 0);
    if (c === null) return;
    const X = xs(); let i = cerca(X, c); if (i >= S.n) i = S.n - 1;
    while (i > 0 && isNaN(S.lat[i])) i--;
    if (isNaN(S.lat[i])) return;
    const [x, y] = C.p(S.lat[i], S.lon[i]);
    ctx.fillStyle = COL.taronja; ctx.strokeStyle = COL.crema; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.fill(); ctx.stroke();
  };
  if (grup) grup.oients.push(C.cursor);
  return C;
}

G.XGraf = { serie, nouGrup, port, mapa, colorPendent, avisa };
})(window);
