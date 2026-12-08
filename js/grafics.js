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

// recorregut sobre un mapa de tessel·les (Web Mercator): línia del GPS, ports pintats pel pendent i punt del cursor.
// Arrossega per moure'l, roda o pessic per fer zoom, doble clic per tornar a encabir la sortida.
// Sense connexió (o amb la capa «cap») es dibuixa igual, sense fons.
const CAPES = {
  mapa: { url: (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`,
    max: 19, clar: true, credit: '© OpenStreetMap' },
  relleu: { url: (z, x, y) => `https://${'abc'[(x + y) % 3]}.tile.opentopomap.org/${z}/${x}/${y}.png`,
    max: 17, clar: true, credit: '© OpenStreetMap · SRTM · © OpenTopoMap (CC-BY-SA)' },
  cap: null,
};
const TESSELLES = new Map();   // memòria de les imatges, compartida entre sortides
const merc = (la, lo) => {
  const s = Math.sin(Math.max(-85, Math.min(85, la)) * Math.PI / 180);
  return [(lo + 180) / 360, 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)];
};
function mapa(cv, S, quinsPorts, grup, xs, opc) {
  opc = opc || {};
  const C = { capa: CAPES[opc.capa] !== undefined ? opc.capa : 'mapa' };
  // punts en Mercator (0..1) i límits de la sortida
  const M = new Float64Array(S.n * 2);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < S.n; i++) {
    if (isNaN(S.lat[i])) { M[2 * i] = NaN; continue; }
    const [x, y] = merc(S.lat[i], S.lon[i]); M[2 * i] = x; M[2 * i + 1] = y;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  let vista = null;   // { cx, cy, z } (centre en Mercator i zoom fraccionari); null = encabeix la sortida
  const encabeix = (w, h) => {
    const mg = 28, dx = Math.max(x1 - x0, 1e-9), dy = Math.max(y1 - y0, 1e-9);
    const z = Math.log2(Math.min((w - 2 * mg) / (dx * 256), (h - 2 * mg) / (dy * 256)));
    return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, z: Math.max(2, Math.min(17, z)) };
  };
  let pendent = 0;
  const torna = () => { if (!pendent) pendent = requestAnimationFrame(() => { pendent = 0; C.dibuixa(); }); };
  function tessella(z, x, y) {
    const capa = CAPES[C.capa], n = 2 ** z, xx = ((x % n) + n) % n, clau = C.capa + '/' + z + '/' + xx + '/' + y;
    let t = TESSELLES.get(clau);
    if (!t) {
      t = new Image(); t.decoding = 'async'; t.referrerPolicy = 'strict-origin-when-cross-origin';
      t.onload = torna; t.onerror = () => { t.dolenta = true; };
      t.src = capa.url(z, xx, y);
      TESSELLES.set(clau, t);
      if (TESSELLES.size > 600) TESSELLES.delete(TESSELLES.keys().next().value);
    }
    return t.complete && !t.dolenta && t.naturalWidth ? t : null;
  }

  C.dibuixa = function () {
    const ports = quinsPorts();
    if (!cv.clientWidth || !isFinite(x0)) return;
    const { x: ctx, w, h } = prepara(cv);
    const V = vista || encabeix(w, h), capa = CAPES[C.capa];
    C.V = V;
    const esc = 256 * 2 ** V.z;
    C.pm = (mx, my) => [w / 2 + (mx - V.cx) * esc, h / 2 + (my - V.cy) * esc];
    C.p = (la, lo) => { const [mx, my] = merc(la, lo); return C.pm(mx, my); };
    // fons
    ctx.fillStyle = capa ? '#E8E4DC' : COL.fons; ctx.fillRect(0, 0, w, h);
    if (capa) {
      const tz = Math.max(0, Math.min(capa.max, Math.round(V.z))), n = 2 ** tz, mida = 256 * 2 ** (V.z - tz);
      const [ox, oy] = C.pm(0, 0);
      const ta = Math.floor(-ox / mida), tb = Math.floor((w - ox) / mida), ua = Math.max(0, Math.floor(-oy / mida)), ub = Math.min(n - 1, Math.floor((h - oy) / mida));
      for (let ty = ua; ty <= ub; ty++) for (let tx = ta; tx <= tb; tx++) {
        const px = ox + tx * mida, py = oy + ty * mida;
        let im = tessella(tz, tx, ty);
        if (im) { ctx.drawImage(im, px, py, mida + 0.5, mida + 0.5); continue; }
        // mentre arriba, un tros ampliat de la tessel·la de sobre (si ja hi és)
        if (tz > 0) {
          const m = n / 2, pare = TESSELLES.get(C.capa + '/' + (tz - 1) + '/' + ((((tx >> 1) % m) + m) % m) + '/' + (ty >> 1));
          if (pare && pare.complete && !pare.dolenta && pare.naturalWidth) {
            const q = pare.naturalWidth / 2;
            ctx.drawImage(pare, (tx & 1) * q, (ty & 1) * q, q, q, px, py, mida + 0.5, mida + 0.5);
          }
        }
      }
    }
    // recorregut
    const traç = (i0, i1, color, gruix) => {
      ctx.beginPath(); let obert = false;
      for (let i = i0; i <= i1; i++) { if (isNaN(M[2 * i])) continue; const [x, y] = C.pm(M[2 * i], M[2 * i + 1]); if (!obert) { ctx.moveTo(x, y); obert = true; } else ctx.lineTo(x, y); }
      ctx.strokeStyle = color; ctx.lineWidth = gruix; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
    };
    traç(0, S.n - 1, capa ? '#FFFFFF' : '#141D29', 7); traç(0, S.n - 1, capa ? '#2F6FD6' : '#8fb3e0', 3.2);
    for (const p of ports) { traç(p.iIni, p.iFi, '#1E2A3B', 7.5); traç(p.iIni, p.iFi, colorPendent(p.gr + 3), 4.2); }
    let prim = 0; while (prim < S.n - 1 && isNaN(M[2 * prim])) prim++;
    let ult = S.n - 1; while (ult > 0 && isNaN(M[2 * ult])) ult--;
    const punt = (i, c) => { const [x, y] = C.pm(M[2 * i], M[2 * i + 1]); ctx.fillStyle = c; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill(); ctx.stroke(); };
    punt(ult, '#e5484d'); punt(prim, '#2f9e6a');
    // noms dels ports, amb un filet perquè es llegeixin sobre el mapa
    ctx.font = '700 12px Segoe UI, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    ports.forEach((p, k) => {
      if (p.latCim === undefined) return;
      const [x, y] = C.p(p.latCim, p.lonCim), t = '▲ ' + (p.nom || (k + 1));
      ctx.lineWidth = 4; ctx.strokeStyle = capa ? 'rgba(255,255,255,.92)' : '#1E2A3B'; ctx.strokeText(t, x, y - 10);
      ctx.fillStyle = capa ? '#1E2A3B' : COL.crema; ctx.fillText(t, x, y - 10);
    });
    if (capa) {   // crèdits (obligatoris)
      ctx.font = '10px Segoe UI, system-ui, sans-serif'; const tw = ctx.measureText(capa.credit).width;
      ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fillRect(w - tw - 10, h - 16, tw + 10, 16);
      ctx.fillStyle = '#333'; ctx.textAlign = 'right'; ctx.fillText(capa.credit, w - 5, h - 4.5);
    }
    C.cache = C.cache || document.createElement('canvas');
    C.cache.width = cv.width; C.cache.height = cv.height; C.cache.getContext('2d').drawImage(cv, 0, 0);
    if (C.ultCursor != null) C.cursor(C.ultCursor);
  };
  C.cursor = function (c) {
    C.ultCursor = c;
    if (!C.cache || !C.pm) return;
    const ctx = cv.getContext('2d'), r = DPR();
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.drawImage(C.cache, 0, 0); ctx.setTransform(r, 0, 0, r, 0, 0);
    if (c === null) return;
    const X = xs(); let i = cerca(X, c); if (i >= S.n) i = S.n - 1;
    while (i > 0 && isNaN(M[2 * i])) i--;
    if (isNaN(M[2 * i])) return;
    const [x, y] = C.pm(M[2 * i], M[2 * i + 1]);
    ctx.fillStyle = COL.taronja; ctx.strokeStyle = '#1E2A3B'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.fill(); ctx.stroke();
  };
  C.posaCapa = c => { C.capa = c; C.dibuixa(); };
  C.zoom = (f, px, py) => {   // f = factor (2 = el doble); px, py = punt fix a la pantalla (per defecte, el centre)
    const w = cv.clientWidth, h = cv.clientHeight, V = Object.assign({}, vista || encabeix(w, h));
    const max = (CAPES[C.capa] || { max: 18 }).max + 1;
    const z = Math.max(2, Math.min(max, V.z + Math.log2(f))), esc0 = 256 * 2 ** V.z, esc1 = 256 * 2 ** z;
    if (px === undefined) { px = w / 2; py = h / 2; }
    const mx = V.cx + (px - w / 2) / esc0, my = V.cy + (py - h / 2) / esc0;
    vista = { cx: mx - (px - w / 2) / esc1, cy: my - (py - h / 2) / esc1, z };
    C.dibuixa();
  };
  C.encabeix = () => { vista = null; C.dibuixa(); };

  // ratolí i dits: arrossegar = moure, roda = zoom, dos dits = pessic
  const dits = new Map(); let pessic = null;
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); dits.set(e.pointerId, [e.offsetX, e.offsetY]); pessic = null; });
  cv.addEventListener('pointermove', e => {
    const ant = dits.get(e.pointerId); if (!ant) return;
    const ara = [e.offsetX, e.offsetY]; dits.set(e.pointerId, ara);
    const w = cv.clientWidth, h = cv.clientHeight;
    if (dits.size === 1) {
      const V = vista || encabeix(w, h), esc = 256 * 2 ** V.z;
      vista = { cx: V.cx - (ara[0] - ant[0]) / esc, cy: V.cy - (ara[1] - ant[1]) / esc, z: V.z };
      cv.style.cursor = 'grabbing'; torna();
    } else if (dits.size === 2) {
      const [a, b] = [...dits.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pessic) C.zoom(d / pessic, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      pessic = d;
    }
  });
  const deixa = e => { dits.delete(e.pointerId); pessic = null; cv.style.cursor = ''; };
  cv.addEventListener('pointerup', deixa); cv.addEventListener('pointercancel', deixa);
  cv.addEventListener('wheel', e => { e.preventDefault(); C.zoom(e.deltaY < 0 ? 1.5 : 1 / 1.5, e.offsetX, e.offsetY); }, { passive: false });
  cv.addEventListener('dblclick', () => C.encabeix());

  if (grup) grup.oients.push(C.cursor);
  return C;
}

G.XGraf = { serie, nouGrup, port, mapa, colorPendent, avisa };
})(window);
