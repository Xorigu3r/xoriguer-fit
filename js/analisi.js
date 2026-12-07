// XORIGUER FIT · anàlisi d'una sortida: sèries, resum, W′bal, zones, corba de potència i ports
'use strict';
(function (G) {
const X = G.XFit, RP = G.XRepara, M = X.MSG;

// ------------------------------------------------------------------ sèries
// punts tal com venen + sèrie d'1 segon (per a W′bal, zones i corba de potència)
function series(msgs) {
  const P = msgs.filter(m => m.g === M.record).map(RP.punt).filter(p => p.t !== null);
  P.sort((a, b) => a.t - b.t);
  const n = P.length;
  const S = { n, t0: n ? P[0].t : 0, t: new Float64Array(n), lat: new Float64Array(n), lon: new Float64Array(n), alt: new Float64Array(n),
    d: new Float64Array(n), v: new Float64Array(n), fc: new Float64Array(n), cad: new Float64Array(n), pot: new Float64Array(n), temp: new Float64Array(n),
    te: {} };
  let dAcum = 0, ant = null;
  for (let i = 0; i < n; i++) {
    const p = P[i];
    S.t[i] = p.t - S.t0;
    S.lat[i] = p.lat ?? NaN; S.lon[i] = p.lon ?? NaN; S.alt[i] = p.alt ?? NaN;
    S.v[i] = p.v ?? NaN; S.fc[i] = p.fc ?? NaN; S.cad[i] = p.cad ?? NaN; S.pot[i] = p.pot ?? NaN; S.temp[i] = p.temp ?? NaN;
    if (p.d !== null) S.d[i] = p.d;
    else { // sense distància: la treiem del GPS
      if (p.lat !== null) { if (ant) dAcum += RP.dist(ant.lat, ant.lon, p.lat, p.lon); ant = p; }
      S.d[i] = NaN; S.dGps = true; S.dTmp = S.dTmp || []; S.dTmp[i] = dAcum;
    }
  }
  // si la distància és incompleta la refem tota amb el GPS
  if (S.dGps) {
    let d = 0, a = null;
    for (let i = 0; i < n; i++) { if (!isNaN(S.lat[i])) { if (a !== null) d += RP.dist(S.lat[a], S.lon[a], S.lat[i], S.lon[i]); a = i; } S.d[i] = d; }
  }
  // velocitat que falta: de la distància
  for (let i = 1; i < n; i++) if (isNaN(S.v[i])) { const dt = S.t[i] - S.t[i - 1]; if (dt > 0 && dt <= 10) S.v[i] = Math.max(0, (S.d[i] - S.d[i - 1]) / dt); }
  for (const k of ['lat', 'alt', 'v', 'fc', 'cad', 'pot', 'temp']) { let c = 0; for (let i = 0; i < n; i++) if (!isNaN(S[k][i]) && (k !== 'v' || S[k][i] > 0)) c++; S.te[k] = c > n * 0.05 && c > 5; }
  // sèrie d'1 s: cada segon agafa l'últim punt si és de fa ≤ 5 s; si no, aturat (0 W, sense FC)
  const dur = n ? Math.round(S.t[n - 1]) + 1 : 0;
  const u = { n: dur, pot: new Float32Array(dur), fc: new Float32Array(dur).fill(NaN), mou: new Uint8Array(dur), idx: new Int32Array(dur) };
  let j = 0;
  for (let s = 0; s < dur; s++) {
    while (j + 1 < n && S.t[j + 1] <= s) j++;
    u.idx[s] = j;
    // gravació intel·ligent: entre dos punts propers (≤ 20 s) es manté el valor; si no, l'aparell estava aturat
    const viu = s - S.t[j] <= 5 || (j + 1 < n && S.t[j + 1] - S.t[j] <= 20);
    if (viu) {
      u.pot[s] = isNaN(S.pot[j]) ? 0 : S.pot[j];
      u.fc[s] = S.fc[j];
      u.mou[s] = (S.v[j] > 0.8 || S.pot[j] > 0 || (S.cad[j] > 0)) ? 1 : 0;
    }
  }
  S.u = u;
  return S;
}

// ------------------------------------------------------------------ resum
function resum(S, cfg) {
  const u = S.u, n = S.n;
  const r = { durada: n ? S.t[n - 1] : 0, moviment: 0, distancia: n ? S.d[n - 1] - (S.d[0] || 0) : 0 };
  for (let s = 0; s < u.n; s++) r.moviment += u.mou[s];
  r.moviment = Math.min(r.moviment, r.durada);
  // desnivell amb una mica de filtre (els altímetres baromètrics fan soroll)
  let pujada = 0, baixada = 0, ref = null, altMax = -Infinity, altMin = Infinity;
  const alt = suavitza(S.alt, 5);
  for (let i = 0; i < n; i++) {
    const a = alt[i]; if (isNaN(a)) continue;
    if (a > altMax) altMax = a; if (a < altMin) altMin = a;
    if (ref === null) ref = a;
    else if (a - ref >= 2) { pujada += a - ref; ref = a; } else if (ref - a >= 2) { baixada += ref - a; ref = a; }
  }
  Object.assign(r, { pujada, baixada, altMax: isFinite(altMax) ? altMax : null, altMin: isFinite(altMin) ? altMin : null });
  r.vMitjana = r.moviment ? r.distancia / r.moviment : null;
  r.vMax = maxim(suavitza(S.v, 3));
  const mitjMou = (arr, zero) => { let a = 0, c = 0; for (let s = 0; s < u.n; s++) { if (!u.mou[s]) continue; const v = arr[s]; if (isNaN(v) || (!zero && v === 0)) continue; a += v; c++; } return c ? a / c : null; };
  if (S.te.fc) { r.fcMitjana = mitjMou(u.fc, false); r.fcMax = maxim(S.fc); }
  if (S.te.cad) { let a = 0, c = 0; for (let i = 0; i < n; i++) if (S.cad[i] > 0) { a += S.cad[i]; c++; } r.cadMitjana = c ? a / c : null; }
  if (S.te.temp) { let a = 0, c = 0, mx = -99, mn = 99; for (let i = 0; i < n; i++) if (!isNaN(S.temp[i])) { a += S.temp[i]; c++; mx = Math.max(mx, S.temp[i]); mn = Math.min(mn, S.temp[i]); } r.temp = c ? a / c : null; r.tempMax = mx; r.tempMin = mn; }
  if (S.te.pot) {
    let w = 0; for (let s = 0; s < u.n; s++) w += u.pot[s];
    r.treball = w / 1000; // kJ
    r.potMitjana = r.moviment ? w / r.moviment : null;
    r.potMax = maxim(S.pot);
    r.np = potNormalitzada(u.pot);
    const ftp = cfg.ftp;
    if (ftp) { r.if = r.np / ftp; r.tss = (r.moviment * r.np * r.if) / (ftp * 3600) * 100; }
    r.vi = r.np && r.potMitjana ? r.np / r.potMitjana : null;
    if (cfg.pes) r.wkg = r.np / cfg.pes;
  }
  return r;
}
function potNormalitzada(p) {
  if (p.length < 30) return null;
  let suma = 0, s4 = 0, c = 0;
  for (let i = 0; i < p.length; i++) {
    suma += p[i]; if (i >= 30) suma -= p[i - 30];
    if (i >= 29) { s4 += (suma / 30) ** 4; c++; }
  }
  return Math.pow(s4 / c, 0.25);
}
function maxim(a) { let m = -Infinity; for (let i = 0; i < a.length; i++) if (a[i] > m) m = a[i]; return isFinite(m) ? m : null; }
function suavitza(a, k) {
  const n = a.length, r = new Float64Array(n), h = Math.floor(k / 2);
  for (let i = 0; i < n; i++) {
    let s = 0, c = 0;
    for (let j = Math.max(0, i - h); j <= Math.min(n - 1, i + h); j++) if (!isNaN(a[j])) { s += a[j]; c++; }
    r[i] = c ? s / c : NaN;
  }
  return r;
}

// ------------------------------------------------------------------ corba de potència (millors mitjanes)
const DURADES = [1, 2, 3, 5, 8, 10, 15, 20, 30, 45, 60, 90, 120, 180, 240, 300, 420, 600, 900, 1200, 1800, 2700, 3600, 5400, 7200, 10800, 14400, 21600];
function corbaPotencia(S) {
  const p = S.u.pot, n = p.length, ac = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) ac[i + 1] = ac[i] + p[i];
  const r = [];
  for (const d of DURADES) {
    if (d > n) break;
    let m = 0, ini = 0;
    for (let i = d; i <= n; i++) { const v = ac[i] - ac[i - d]; if (v > m) { m = v; ini = i - d; } }
    r.push({ d, p: m / d, ini });
  }
  return r;
}
// CP i W′ estimats amb el model de 2 paràmetres (treball = CP·t + W′) entre 3 i 20 minuts
function estimaCP(corba) {
  const pts = corba.filter(x => x.d >= 180 && x.d <= 1200);
  if (pts.length < 3) return null;
  let sx = 0, sy = 0, sxx = 0, sxy = 0;
  for (const q of pts) { const x = q.d, y = q.p * q.d; sx += x; sy += y; sxx += x * x; sxy += x * y; }
  const k = pts.length, cp = (k * sxy - sx * sy) / (k * sxx - sx * sx), wp = (sy - cp * sx) / k;
  if (!(cp > 50) || !(wp > 2000) || wp > 60000) return null;
  return { cp: Math.round(cp), wp: Math.round(wp / 100) * 100 };
}

// ------------------------------------------------------------------ W′bal
// Model diferencial (Froncioni, Skiba i Clarke): per sobre de CP es gasta W′; per sota es recupera
// proporcionalment al que falta: dW = (CP − P) · (W′ − W′bal) / W′
// Model integral de Skiba (2012): recuperació exponencial amb τ = 546·e^(−0,01·DCP) + 316
function wbal(S, cp, wp, model) {
  const p = S.u.pot, n = p.length, r = new Float32Array(n);
  if (!cp || !wp) return null;
  if (model === 'integral') {
    let suma = 0, mitjSota = 0, cSota = 0;
    for (let i = 0; i < n; i++) if (p[i] < cp) { mitjSota += p[i]; cSota++; }
    const dcp = cSota ? cp - mitjSota / cSota : cp;
    const tau = 546 * Math.exp(-0.01 * dcp) + 316;
    const e = Math.exp(1 / tau);
    // W′bal(t) = W′ − Σ gast(u) · e^{−(t−u)/τ}
    let acum = 0;
    for (let i = 0; i < n; i++) {
      acum = acum / e + (p[i] > cp ? p[i] - cp : 0);
      r[i] = wp - acum;
    }
    return { w: r, tau, min: minim(r), model };
  }
  let w = wp;
  for (let i = 0; i < n; i++) {
    if (p[i] > cp) w -= (p[i] - cp);
    else w += (cp - p[i]) * (wp - w) / wp;
    r[i] = w;
  }
  return { w: r, min: minim(r), model: 'diferencial' };
}
function minim(a) { let m = Infinity, im = 0; for (let i = 0; i < a.length; i++) if (a[i] < m) { m = a[i]; im = i; } return { v: m, s: im }; }
// esforços que buiden W′: trams on W′bal baixa més d'un 20 %
function esforcosWbal(W, wp, S) {
  if (!W) return [];
  const w = W.w, r = [];
  let i = 0;
  while (i < w.length) {
    if (w[i] >= wp * 0.98) { i++; continue; }
    // inici: últim moment ple; mínim; final: torna a recuperar
    let ini = i - 1 < 0 ? 0 : i - 1, min = i;
    while (i < w.length && w[i] < wp * 0.98) { if (w[i] < w[min]) min = i; i++; }
    if (wp - w[min] >= wp * 0.2) r.push({ ini, min, fi: i - 1, gastat: wp - w[min], pct: (wp - w[min]) / wp });
  }
  return r;
}

// ------------------------------------------------------------------ zones
const ZONES_POT = [ // Coggan, % d'FTP
  { n: 'Z1', k: 'Recuperació', a: 0, b: 0.55, c: '#7f8ea3' }, { n: 'Z2', k: 'Resistència', a: 0.55, b: 0.75, c: '#4f9cd9' },
  { n: 'Z3', k: 'Tempo', a: 0.75, b: 0.90, c: '#4cc38a' }, { n: 'Z4', k: 'Llindar', a: 0.90, b: 1.05, c: '#f2c94c' },
  { n: 'Z5', k: 'VO₂ màx', a: 1.05, b: 1.20, c: '#FFA82E' }, { n: 'Z6', k: 'Anaeròbica', a: 1.20, b: 1.50, c: '#F2650F' },
  { n: 'Z7', k: 'Neuromuscular', a: 1.50, b: Infinity, c: '#e5484d' }];
const ZONES_FC = [ // % FC màxima
  { n: 'Z1', k: 'Molt suau', a: 0, b: 0.60, c: '#7f8ea3' }, { n: 'Z2', k: 'Suau', a: 0.60, b: 0.70, c: '#4f9cd9' },
  { n: 'Z3', k: 'Moderada', a: 0.70, b: 0.80, c: '#4cc38a' }, { n: 'Z4', k: 'Intensa', a: 0.80, b: 0.90, c: '#FFA82E' },
  { n: 'Z5', k: 'Màxima', a: 0.90, b: Infinity, c: '#e5484d' }];
function zones(S, cfg) {
  const u = S.u, r = { pot: null, fc: null };
  if (S.te.pot && cfg.ftp) {
    const t = new Array(ZONES_POT.length).fill(0);
    for (let s = 0; s < u.n; s++) { if (!u.mou[s]) continue; const x = u.pot[s] / cfg.ftp; t[ZONES_POT.findIndex(z => x < z.b)]++; }
    r.pot = ZONES_POT.map((z, i) => Object.assign({}, z, { t: t[i], wa: Math.round(z.a * cfg.ftp), wb: isFinite(z.b) ? Math.round(z.b * cfg.ftp) : null }));
  }
  if (S.te.fc && cfg.fcMax) {
    const t = new Array(ZONES_FC.length).fill(0);
    for (let s = 0; s < u.n; s++) { const v = u.fc[s]; if (isNaN(v) || !u.mou[s]) continue; const x = v / cfg.fcMax; t[ZONES_FC.findIndex(z => x < z.b)]++; }
    r.fc = ZONES_FC.map((z, i) => Object.assign({}, z, { t: t[i], wa: Math.round(z.a * cfg.fcMax), wb: isFinite(z.b) ? Math.round(z.b * cfg.fcMax) : null }));
  }
  return r;
}

// ------------------------------------------------------------------ ports
// Perfil cada 20 m, suavitzat, i recerca de pujades que admeten petits replans o baixades.
// Categoria a partir de metres × pendent (%), com fan les aplicacions de ciclisme.
const CATS = [[80000, 'HC'], [64000, '1'], [32000, '2'], [16000, '3'], [8000, '4'], [0, '—']];
function perfil(S, pas) {
  pas = pas || 20;
  const n = S.n; if (!n || !S.te.alt) return null;
  const d0 = S.d[0] || 0, dmax = S.d[n - 1] - d0;
  const k = Math.floor(dmax / pas) + 1;
  const alt = new Float64Array(k).fill(NaN), t = new Float64Array(k), idx = new Int32Array(k);
  let j = 0;
  for (let i = 0; i < k; i++) {
    const d = i * pas + d0;
    while (j + 1 < n && S.d[j + 1] < d) j++;
    let a = j; while (a >= 0 && isNaN(S.alt[a])) a--;
    let b = j + 1; while (b < n && isNaN(S.alt[b])) b++;
    idx[i] = j; t[i] = S.t[j];
    if (a >= 0 && b < n && S.d[b] > S.d[a]) alt[i] = S.alt[a] + (S.alt[b] - S.alt[a]) * Math.min(1, Math.max(0, (d - S.d[a]) / (S.d[b] - S.d[a])));
    else if (a >= 0) alt[i] = S.alt[a]; else if (b < n) alt[i] = S.alt[b];
    if (b < n && S.d[b] > d && j + 1 < n) t[i] = S.t[j] + (S.t[j + 1] - S.t[j]) * Math.min(1, Math.max(0, (d - S.d[j]) / Math.max(0.01, S.d[j + 1] - S.d[j])));
  }
  return { pas, alt: suavitza(alt, 7), t, idx, d0 };
}
function cercaPorts(S, cfg, colls) {
  const pf = perfil(S, 20); if (!pf) return [];
  const a = pf.alt, n = a.length, pas = pf.pas, ports = [];
  let s = 0, top = 0;
  const tanca = (s, top, fons) => {
    if (top - s < 25 || a[top] - a[s] < 30) return;
    // Dins d'un tram llarg i suau (p. ex. 16 km a l'1,7%) hi pot haver un port de debò: tria el tros amb més
    // desnivell que faci almenys un 3% de mitjana i torna a mirar el que queda a banda i banda.
    if ((a[top] - a[s]) / ((top - s) * pas) < 0.03 && (fons || 0) < 4) {
      const fins = []; let mx = -Infinity;   // finals possibles: rècords d'altura des de s
      for (let i = s; i <= top; i++) if (a[i] > mx) { mx = a[i]; fins.push(i); }
      let b = null;
      for (const e of fins) {
        let mn = Infinity;
        for (let i = e - 25; i >= s; i--) {   // inicis: mínims cap enrere (L ≥ 500 m)
          if (a[i] >= mn) continue; mn = a[i];
          const g = a[e] - a[i];
          if (g >= 30 && g / ((e - i) * pas) >= 0.03 && (!b || g > b.g)) b = { i, e, g };
        }
      }
      if (!b) return;
      let t = s; for (let i = s; i <= b.i; i++) if (a[i] > a[t]) t = i;   // a l'esquerra, el cim és el punt més alt
      tanca(s, t, (fons || 0) + 1);
      tanca(b.i, b.e, 9);
      tanca(b.e, top, (fons || 0) + 1);
      return;
    }
    // treu el tros pla del principi
    while (top - s > 10) { const g = (a[s + 10] - a[s]) / (10 * pas); if (g >= 0.02) break; s++; }
    const L = (top - s) * pas, gain = a[top] - a[s];
    if (L < 500 || gain < 30) return;
    const gr = gain / L * 100;
    if (gr < 3) return;
    const punts = L * gr;
    if (punts < 5000) return;
    ports.push({ s, e: top, L, gain, gr, punts, cat: CATS.find(c => punts >= c[0])[1] });
  };
  for (let i = 1; i < n; i++) {
    if (isNaN(a[i])) continue;
    if (a[i] > a[top]) top = i;
    const guany = a[top] - a[s];
    const marge = Math.max(15, Math.min(40, guany * 0.1));
    if (a[top] - a[i] > marge || (i - top) * pas > 2000 || i === n - 1) {
      if (top > s) tanca(s, top);
      let mi = top; for (let q = top; q <= i; q++) if (a[q] < a[mi]) mi = q;
      s = mi; top = mi;
      for (let q = mi + 1; q <= i; q++) if (a[q] > a[top]) top = q;
    }
    if (top === s && a[i] < a[s]) { s = i; top = i; }
  }
  // dades de cada port
  return ports.map((p, k) => {
    const iIni = pf.idx[p.s], iFi = Math.min(S.n - 1, pf.idx[p.e] + 1);
    const tIni = pf.t[p.s], tFi = pf.t[p.e];
    const dur = Math.max(1, tFi - tIni);
    const r = Object.assign(p, { k, dIni: p.s * pas, dFi: p.e * pas, tIni, tFi, dur, vam: p.gain / dur * 3600,
      altIni: a[p.s], altFi: a[p.e], iIni, iFi });
    // pendent màxim en 100 m i trams per al perfil de colors
    let gmax = 0; for (let i = p.s; i + 5 <= p.e; i++) gmax = Math.max(gmax, (a[i + 5] - a[i]) / (5 * pas) * 100);
    r.grMax = gmax;
    const tram = p.L > 6000 ? 1000 : p.L > 2500 ? 500 : 200, q = Math.round(tram / pas), trams = [];
    for (let i = p.s; i < p.e; i += q) { const j = Math.min(p.e, i + q); trams.push({ d: (i - p.s) * pas, L: (j - i) * pas, a0: a[i], a1: a[j], g: (a[j] - a[i]) / ((j - i) * pas) * 100 }); }
    r.trams = trams; r.tram = tram;
    // potència, FC i cadència al port
    const u = S.u, s0 = Math.max(0, Math.floor(tIni)), s1 = Math.min(u.n, Math.ceil(tFi));
    if (S.te.pot) { let w = 0; for (let s = s0; s < s1; s++) w += u.pot[s]; r.pot = w / Math.max(1, s1 - s0); r.np = potNormalitzada(u.pot.subarray(s0, s1)); if (cfg.pes) r.wkg = r.pot / cfg.pes; }
    if (S.te.fc) { let w = 0, c = 0, mx = 0; for (let s = s0; s < s1; s++) if (!isNaN(u.fc[s])) { w += u.fc[s]; c++; mx = Math.max(mx, u.fc[s]); } r.fc = c ? w / c : null; r.fcMax = mx || null; }
    if (S.te.cad) { let w = 0, c = 0; for (let i = iIni; i <= iFi; i++) if (S.cad[i] > 0) { w += S.cad[i]; c++; } r.cad = c ? w / c : null; }
    r.v = p.L / dur;
    // nom: coll conegut amb el cim a prop del punt més alt
    r.nom = null;
    if (colls && S.te.lat) {
      let la = NaN, lo = NaN;
      for (let i = pf.idx[p.e]; i >= iIni && isNaN(la); i--) { la = S.lat[i]; lo = S.lon[i]; }
      let la0 = NaN, lo0 = NaN;
      for (let i = iIni; i <= iFi && isNaN(la0); i++) { la0 = S.lat[i]; lo0 = S.lon[i]; }
      if (!isNaN(la)) {
        r.latCim = la; r.lonCim = lo;
        let millor = null, dm = 450;
        for (const c of colls) {
          if (Math.abs(c[6] - la) > 0.01 || Math.abs(c[7] - lo) > 0.015) continue;
          const dd = RP.dist(la, lo, c[6], c[7]);
          // el principi del coll ha de quedar per la banda per on hem pujat
          const dIni = isNaN(la0) ? 0 : RP.dist(la0, lo0, c[4], c[5]);
          const penal = dIni > p.L + 1500 ? 400 : 0;
          if (dd + penal < dm) { dm = dd + penal; millor = c; }
        }
        if (millor) r.nom = millor[0], r.coll = { km: millor[1], des: millor[2], pend: millor[3] };
      }
    }
    return r;
  });
}

// ------------------------------------------------------------------ configuració per defecte a partir de la sortida
function suggereix(S, corba) {
  const r = {};
  const p20 = corba.find(x => x.d === 1200);
  if (p20 && S.te.pot) r.ftp = Math.round(p20.p * 0.95);
  const e = S.te.pot ? estimaCP(corba) : null; if (e) { r.cp = e.cp; r.wp = e.wp; }
  if (S.te.fc) r.fcMax = Math.round(maxim(S.fc));
  return r;
}

G.XAnalisi = { series, resum, corbaPotencia, estimaCP, wbal, esforcosWbal, zones, cercaPorts, perfil, suggereix, ZONES_POT, ZONES_FC, DURADES, suavitza, potNormalitzada };
})(typeof window !== 'undefined' ? window : globalThis);
