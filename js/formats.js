// XORIGUER FIT · altres formats: GPX, TCX, PWX, KML/KMZ, CSV, Polar HRM, i comprimits .gz i .zip
// Tot es converteix al mateix model de missatges FIT (record, file_id...) perquè la reparació,
// l'anàlisi i la baixada en .fit funcionin igual. Els lectors són tolerants: un fitxer tallat
// o amb trossos dolents dona tots els punts que es poden llegir.
'use strict';
(function (G) {
const X = G.XFit, T = X.T;
// data de referència quan el fitxer no en porta: avui a les 8 del matí
const BASE = (() => { const d = new Date(); d.setHours(8, 0, 0, 0); return d.getTime(); })();

// ------------------------------------------------------------------ descompressió (es queda el que pot si està tallat)
async function infla(u, format) {
  const ds = new DecompressionStream(format);
  const w = ds.writable.getWriter(), r = ds.readable.getReader();
  const parts = []; let tallat = false;
  const escriu = (async () => { try { await w.write(u); await w.close(); } catch (e) { tallat = true; } })();
  try { for (;;) { const { done, value } = await r.read(); if (done) break; parts.push(value); } } catch (e) { tallat = true; }
  await escriu;
  let n = 0; for (const p of parts) n += p.length;
  const dades = new Uint8Array(n); let o = 0; for (const p of parts) { dades.set(p, o); o += p.length; }
  return { dades, tallat };
}

// .zip: primer el directori central; si no hi és (zip tallat), anem llegint les capçaleres locals
const u16 = (u, o) => u[o] | (u[o + 1] << 8), u32 = (u, o) => (u[o] | (u[o + 1] << 8) | (u[o + 2] << 16) | (u[o + 3] << 24)) >>> 0;
function entradesZip(u) {
  const dec = new TextDecoder();
  const r = [];
  let eocd = -1;
  for (let i = u.length - 22; i >= Math.max(0, u.length - 65557); i--) if (u32(u, i) === 0x06054b50) { eocd = i; break; }
  if (eocd >= 0) {
    let p = u32(u, eocd + 16); const n = u16(u, eocd + 10);
    for (let k = 0; k < n && p + 46 <= u.length && u32(u, p) === 0x02014b50; k++) {
      const metode = u16(u, p + 10), csize = u32(u, p + 20), nl = u16(u, p + 28), el = u16(u, p + 30), cl = u16(u, p + 32), loc = u32(u, p + 42);
      const nom = dec.decode(u.subarray(p + 46, p + 46 + nl));
      if (loc + 30 <= u.length && u32(u, loc) === 0x04034b50) {
        const ini = loc + 30 + u16(u, loc + 26) + u16(u, loc + 28);
        r.push({ nom, metode, dades: u.subarray(ini, Math.min(u.length, ini + csize)) });
      }
      p += 46 + nl + el + cl;
    }
    if (r.length) return { entrades: r, tallat: false };
  }
  // sense directori: capçaleres locals una darrere l'altra
  let p = 0;
  while (p + 30 <= u.length) {
    if (u32(u, p) !== 0x04034b50) { p++; continue; }
    const flags = u16(u, p + 6), metode = u16(u, p + 8), nl = u16(u, p + 26), el = u16(u, p + 28);
    let csize = u32(u, p + 18);
    const nom = dec.decode(u.subarray(p + 30, p + 30 + nl)), ini = p + 30 + nl + el;
    if ((flags & 8) || !csize || ini + csize > u.length) {
      // mida desconeguda: fins a la capçalera següent (o el final)
      let q = ini; while (q + 4 <= u.length && u32(u, q) !== 0x04034b50 && u32(u, q) !== 0x02014b50) q++;
      csize = Math.min(u.length, q) - ini;
    }
    r.push({ nom, metode, dades: u.subarray(ini, ini + csize) });
    p = ini + csize;
  }
  return { entrades: r, tallat: true };
}

// ------------------------------------------------------------------ detecció
const EXT = /\.(fit|gpx|tcx|pwx|kml|kmz|csv|txt|hrm|gz|zip)$/i;
function textDe(u) { let t = new TextDecoder('utf-8', { fatal: false }).decode(u); if (t.charCodeAt(0) === 0xFEFF) t = t.slice(1); return t; }
function sniff(u, nom) {
  if (u[0] === 0x1f && u[1] === 0x8b) return 'gz';
  if (u[0] === 0x50 && u[1] === 0x4b && (u[2] === 3 || u[2] === 5 || u[2] === 7)) return 'zip';
  if (u.length > 12 && u[8] === 0x2E && u[9] === 0x46 && u[10] === 0x49 && u[11] === 0x54) return 'fit';
  const cap = textDe(u.subarray(0, 4096));
  if (/<gpx[\s>]/i.test(cap)) return 'gpx';
  if (/<TrainingCenterDatabase/i.test(cap)) return 'tcx';
  if (/<pwx[\s>]/i.test(cap)) return 'pwx';
  if (/<kml[\s>]/i.test(cap)) return 'kml';
  if (/\[Params\]/.test(cap)) return 'hrm';
  const ext = (nom.match(/\.(\w+)$/) || [])[1];
  if (ext && /^(gpx|tcx|pwx|kml|hrm)$/i.test(ext)) return ext.toLowerCase();
  if (/^[^\n]*[A-Za-z][^\n]*[,;\t][^\n]*\n[^\n]*\d/.test(cap) && !/[\x00-\x08]/.test(cap)) return 'csv';
  return 'fit'; // el lector de FIT ja busca missatges encara que no hi hagi capçalera
}

// obre qualsevol cosa -> [{ nom, mida, L }]   (un .zip en pot donar diversos)
async function obre(nom, u, fx) {
  const tipus = sniff(u, nom);
  if (tipus === 'gz') {
    const { dades, tallat } = await infla(u, 'gzip');
    const r = await obre(nom.replace(/\.gz$/i, ''), dades, fx);
    if (tallat) r.forEach(x => x.L.problemes.unshift({ c: 'gz-tallat', n: dades.length }));
    r.forEach(x => { x.mida = u.length; });
    return r;
  }
  if (tipus === 'zip') {
    const { entrades, tallat } = entradesZip(u);
    const r = [];
    for (const e of entrades) {
      if (e.nom.endsWith('/') || !EXT.test(e.nom) || /__MACOSX|\/\._/.test(e.nom)) continue;
      let dades = e.dades, mal = false;
      if (e.metode === 8) { const z = await infla(e.dades, 'deflate-raw'); dades = z.dades; mal = z.tallat; }
      else if (e.metode !== 0) continue;
      if (!dades.length) continue;
      const nomIn = nom + ' › ' + e.nom.split('/').pop();
      for (const x of await obre(nomIn, dades, fx + r.length)) {
        // dins d'un zip, el que no és cap format conegut (un .txt qualsevol) no compta
        if (!x.L.msgs.some(m => m.g === X.MSG.record)) continue;
        if (mal || tallat) x.L.problemes.unshift({ c: 'zip-tallat' });
        r.push(x);
      }
    }
    return r;
  }
  let L;
  if (tipus === 'fit') L = X.llegeix(u, { fx });
  else {
    const text = textDe(u);
    L = ({ gpx, tcx, pwx, kml, hrm, csv })[tipus](text);
    L.msgs.forEach(m => { m.fx = fx; });
  }
  L.info.format = tipus;
  L.nom = nom;
  return [{ nom, mida: u.length, L }];
}

// ------------------------------------------------------------------ dels punts als missatges FIT
// punts: [{ t: ms o null, lat, lon, alt, d, v, fc, cad, pot, temp }]
function fesLectura(punts, extra) {
  extra = extra || {};
  const problemes = (extra.problemes || []).slice();
  const ok = punts.filter(p => p && (p.t !== null || p.lat !== null || p.alt !== null));
  // sense hores (rutes de planificador, KML...): hores aproximades a 20 km/h perquè es pugui analitzar
  if (ok.length && ok.filter(p => p.t !== null).length < ok.length * 0.5) {
    let t = BASE, ant = null;
    for (const p of ok) {
      if (ant && p.lat !== null && ant.lat !== null) t += Math.max(1000, G.XRepara.dist(ant.lat, ant.lon, p.lat, p.lon) / 5.56 * 1000);
      else t += 1000;
      p.t = t; if (p.lat !== null) ant = p;
    }
    problemes.push({ c: 'sense-hores' });
  }
  const valids = ok.filter(p => p.t !== null && isFinite(p.t));
  const msgs = [];
  const t0 = valids.length ? Math.min(...valids.slice(0, 50).map(p => p.t)) : Date.now();
  msgs.push(X.nouMsg(X.MSG.file_id, [[0, T.enum, 4], [1, T.uint16, 255], [2, T.uint16, 0], [3, T.uint32z, 1], [4, T.uint32, X.deDataJS(new Date(t0))]]));
  if (extra.esport !== undefined) msgs.push(X.nouMsg(X.MSG.sport, [[0, T.enum, extra.esport], [1, T.enum, 0]]));
  const num = v => (v === null || v === undefined || !isFinite(v) ? null : v);
  for (const p of valids) {
    const lat = num(p.lat), lon = num(p.lon);
    msgs.push(X.nouMsg(X.MSG.record, [
      [253, T.uint32, X.deDataJS(new Date(p.t))],
      [0, T.sint32, lat !== null && lon !== null && Math.abs(lat) <= 90 ? lat / X.semi : null],
      [1, T.sint32, lat !== null && lon !== null && Math.abs(lon) <= 180 ? lon / X.semi : null],
      [78, T.uint32, num(p.alt) === null ? null : (p.alt + 500) * 5],
      [5, T.uint32, num(p.d) === null ? null : p.d * 100],
      [73, T.uint32, num(p.v) === null || p.v < 0 ? null : p.v * 1000],
      [3, T.uint8, num(p.fc) === null || p.fc <= 0 ? null : p.fc],
      [4, T.uint8, num(p.cad) === null || p.cad < 0 ? null : p.cad],
      [7, T.uint16, num(p.pot) === null || p.pot < 0 ? null : p.pot],
      [13, T.sint8, num(p.temp)]]));
  }
  // voltes que portava el fitxer: només n'importa l'inici (la reparació en calcula la resta)
  for (const v of (extra.voltes || [])) if (isFinite(v)) msgs.push(X.nouMsg(X.MSG.lap, [[253, T.uint32, X.deDataJS(new Date(v))], [2, T.uint32, X.deDataJS(new Date(v))], [0, T.enum, 9], [1, T.enum, 1]]));
  if (punts.length - valids.length > 0) problemes.push({ c: 'punts-dolents', n: punts.length - valids.length });
  return { msgs, problemes, trossos: [], info: { mida: 0, capcalera: null, crcFitxer: null, bytesSaltats: 0, segments: 1, truncat: !!extra.tallat } };
}

// ------------------------------------------------------------------ eines per a XML tolerant (sense DOMParser: un XML tallat el fa fallar)
const nombre = s => { if (s === undefined || s === null) return null; const v = parseFloat(String(s).replace(',', '.')); return isFinite(v) ? v : null; };
function valor(tros, noms) {
  const re = new RegExp('<(?:[\\w-]+:)?(?:' + noms + ')\\b[^>]*>\\s*(?:<(?:[\\w-]+:)?Value>\\s*)?([^<\\s][^<]*)', 'i');
  const m = tros.match(re); return m ? m[1].trim() : null;
}
const atribut = (tros, nom) => { const m = tros.match(new RegExp('\\b' + nom + '\\s*=\\s*["\']([^"\']*)', 'i')); return m ? m[1] : null; };
const data = s => { if (!s) return null; const t = Date.parse(s.trim()); return isFinite(t) ? t : null; };
// parteix pel començament de cada element: un element sense tancar no s'emporta el següent
function trossos(text, etiqueta) { const p = text.split(new RegExp('<(?:[\\w-]+:)?' + etiqueta + '\\b', 'i')); p.shift(); return p; }
const tallatXml = (text, arrel) => !new RegExp('</(?:[\\w-]+:)?' + arrel + '\\s*>\\s*$', 'i').test(text.trim());

function gpx(text) {
  const P = [];
  let pts = trossos(text, 'trkpt');
  if (!pts.length) pts = trossos(text, 'rtept');
  for (const tr of pts) {
    const cos = tr.split(/<\/(?:[\w-]+:)?(?:trkpt|rtept)>/i)[0], cap = tr.slice(0, tr.indexOf('>') + 1 || tr.length);
    const lat = nombre(atribut(cap, 'lat')), lon = nombre(atribut(cap, 'lon'));
    const t = data(valor(cos, 'time'));
    if (lat === null && t === null) { P.push(null); continue; }
    P.push({ t, lat, lon, alt: nombre(valor(cos, 'ele')), fc: nombre(valor(cos, 'hr|heartrate|HeartRateBpm')), cad: nombre(valor(cos, 'cad|cadence|RunCadence')),
      pot: nombre(valor(cos, 'power|PowerInWatts|watts')), temp: nombre(valor(cos, 'atemp|temp|temperature')), v: nombre(valor(cos, 'speed')), d: nombre(valor(cos, 'distance|course')) });
  }
  return fesLectura(P, { tallat: tallatXml(text, 'gpx'), problemes: tallatXml(text, 'gpx') ? [{ c: 'xml-tallat' }] : [] });
}

function tcx(text) {
  const P = [];
  for (const tr of trossos(text, 'Trackpoint')) {
    const cos = tr.split(/<\/(?:[\w-]+:)?Trackpoint>/i)[0];
    const t = data(valor(cos, 'Time'));
    if (t === null) { P.push(null); continue; }
    P.push({ t, lat: nombre(valor(cos, 'LatitudeDegrees')), lon: nombre(valor(cos, 'LongitudeDegrees')), alt: nombre(valor(cos, 'AltitudeMeters')),
      d: nombre(valor(cos, 'DistanceMeters')), fc: nombre(valor(cos, 'HeartRateBpm')), cad: nombre(valor(cos, 'Cadence|RunCadence')),
      v: nombre(valor(cos, 'Speed')), pot: nombre(valor(cos, 'Watts')), temp: null });
  }
  const voltes = trossos(text, 'Lap').map(l => data(atribut(l.slice(0, l.indexOf('>') + 1), 'StartTime'))).filter(v => v !== null);
  const sp = (text.match(/<Activity[^>]*Sport\s*=\s*["']([^"']+)/i) || [])[1] || '';
  const esport = /run/i.test(sp) ? 1 : /bik|cycl/i.test(sp) ? 2 : undefined;
  const tall = tallatXml(text, 'TrainingCenterDatabase');
  return fesLectura(P, { voltes: voltes.slice(1), esport, tallat: tall, problemes: tall ? [{ c: 'xml-tallat' }] : [] });
}

function pwx(text) {
  const t0 = data(valor(text.split(/<sample\b/i)[0], 'time'));
  const P = [];
  for (const tr of trossos(text, 'sample')) {
    const cos = tr.split(/<\/sample>/i)[0];
    const off = nombre(valor(cos, 'timeoffset'));
    if (off === null) { P.push(null); continue; }
    P.push({ t: (t0 ?? BASE) + off * 1000, fc: nombre(valor(cos, 'hr')), v: nombre(valor(cos, 'spd')), pot: nombre(valor(cos, 'pwr')),
      cad: nombre(valor(cos, 'cad')), d: nombre(valor(cos, 'dist')), lat: nombre(valor(cos, 'lat')), lon: nombre(valor(cos, 'lon')),
      alt: nombre(valor(cos, 'alt')), temp: nombre(valor(cos, 'temp')) });
  }
  const sp = valor(text, 'sportType') || '';
  const tall = tallatXml(text, 'pwx'), prob = tall ? [{ c: 'xml-tallat' }] : [];
  if (t0 === null) prob.push({ c: 'sense-data' });
  return fesLectura(P, { esport: /run/i.test(sp) ? 1 : /bike|cycl/i.test(sp) ? 2 : undefined, tallat: tall, problemes: prob });
}

function kml(text) {
  const P = [];
  const quan = [...text.matchAll(/<when>([^<]*)<\/when>/gi)].map(m => data(m[1]));
  const coords = [...text.matchAll(/<gx:coord>([^<]*)<\/gx:coord>/gi)].map(m => m[1].trim().split(/\s+/).map(Number));
  if (coords.length) coords.forEach((c, i) => P.push({ t: quan[i] ?? null, lon: c[0], lat: c[1], alt: c[2] ?? null }));
  else for (const m of text.matchAll(/<coordinates>([^<]*)<\/coordinates>/gi))
    for (const c of m[1].trim().split(/\s+/)) { const v = c.split(',').map(Number); if (v.length >= 2) P.push({ t: null, lon: v[0], lat: v[1], alt: v[2] ?? null }); }
  return fesLectura(P, { tallat: tallatXml(text, 'kml'), problemes: tallatXml(text, 'kml') ? [{ c: 'xml-tallat' }] : [] });
}

// Polar HRM: [Params] (Date, StartTime, Interval, SMode) i [HRData] (FC, velocitat, cadència, altitud, potència segons SMode)
function hrm(text) {
  const par = k => { const m = text.match(new RegExp('^' + k + '=(.*)$', 'mi')); return m ? m[1].trim() : null; };
  const dt = par('Date') || '20000101', st = (par('StartTime') || '08:00:00').split(/[:.]/).map(Number);
  const t0 = Date.UTC(+dt.slice(0, 4), +dt.slice(4, 6) - 1, +dt.slice(6, 8), st[0] || 0, st[1] || 0, st[2] || 0) + new Date().getTimezoneOffset() * 60000;
  let iv = +par('Interval') || 1; if (iv === 238) iv = 1; // 238 = intervals R-R: aproximem a 1 s
  const sm = (par('SMode') || '000000000').padEnd(9, '0'), ver = +(par('Version') || 106);
  const usa = sm[7] === '1';
  const blocs = text.split(/^\[HRData\]\s*$/mi)[1] || '';
  const P = [];
  let t = t0;
  for (const l of blocs.split(/\r?\n/)) {
    if (/^\[/.test(l)) break;
    if (!l.trim()) continue;
    const v = l.trim().split(/\s+/).map(Number); if (!isFinite(v[0])) continue;
    let k = 0; const p = { t, fc: v[k++], lat: null, lon: null };
    if (sm[0] === '1') { const s = v[k++] / 10; p.v = (usa ? s * 1.609 : s) / 3.6; }
    if (sm[1] === '1') p.cad = v[k++];
    if (sm[2] === '1') { const a = v[k++]; p.alt = usa ? a * 0.3048 : a; }
    if (sm[3] === '1' && ver >= 106) p.pot = v[k++];
    P.push(p); t += iv * 1000;
  }
  return fesLectura(P, { esport: sm[0] === '1' ? 2 : undefined });
}

// CSV de qualsevol programa: es reconeixen les columnes pel nom
function csv(text) {
  const linies = text.split(/\r?\n/).filter(l => l.trim());
  const cap = linies[0] || '';
  const sep = [';', '\t', ','].map(s => [s, cap.split(s).length]).sort((a, b) => b[1] - a[1])[0][0];
  const cols = cap.split(sep).map(c => c.trim().replace(/^"|"$/g, '').toLowerCase());
  const busca = re => cols.findIndex(c => re.test(c));
  const ix = {
    t: busca(/^(time|timestamp|date|datetime|secs?|seconds|elapsed|temps|tiempo|hora)\b/), lat: busca(/^(lat|latitude|position_lat|latitud)/), lon: busca(/^(lon|lng|long|longitude|position_long|longitud)/),
    alt: busca(/(alt|elev|^ele$|altitud)/), fc: busca(/(^hr\b|heart|bpm|^fc\b|pulse|puls)/), pot: busca(/(power|watts|^pwr|^w$|potenc|puissance)/), cad: busca(/(^cad|cadence|cadencia)/),
    v: busca(/(speed|^spd|^kph|^vel|vitesse)/), d: busca(/(dist|^km$)/), temp: busca(/(temp)/)
  };
  const vKm = ix.v >= 0 && /km|kph/.test(cols[ix.v]), dKm = ix.d >= 0 && /km/.test(cols[ix.d]) && !/m\)?$/.test(cols[ix.d].replace(/km/, ''));
  const P = []; let relatiu = false;
  const base = BASE;
  for (const l of linies.slice(1)) {
    const c = l.split(sep).map(x => x.trim().replace(/^"|"$/g, ''));
    const g = k => (ix[k] >= 0 ? nombre(c[ix[k]]) : null);
    let t = null;
    if (ix.t >= 0) {
      const raw = c[ix.t] || '', n = nombre(raw);
      if (/^\d+(\.\d+)?$/.test(raw) && n !== null) {
        if (n > 1e12) t = n; else if (n > 1e9) t = n * 1000;
        else if (n > 6e8 && n < 1.2e9) t = (n + X.EPOCA_FIT) * 1000; // temps FIT
        else { t = base + n * 1000; relatiu = true; }
      } else if (/^\d+:\d\d(:\d\d)?$/.test(raw)) { const q = raw.split(':').map(Number); t = base + (q.length === 3 ? q[0] * 3600 + q[1] * 60 + q[2] : q[0] * 60 + q[1]) * 1000; relatiu = true; }
      else t = data(raw.replace(' ', 'T'));
    }
    let lat = g('lat'), lon = g('lon');
    if (lat !== null && Math.abs(lat) > 90) { lat *= X.semi; lon *= X.semi; } // semicercles
    let v = g('v'); if (v !== null && vKm) v /= 3.6;
    let d = g('d'); if (d !== null && dKm) d *= 1000;
    if (t === null && lat === null && g('fc') === null && g('pot') === null) { P.push(null); continue; }
    P.push({ t, lat, lon, alt: g('alt'), d, v, fc: g('fc'), cad: g('cad'), pot: g('pot'), temp: g('temp') });
  }
  return fesLectura(P, { problemes: relatiu ? [{ c: 'sense-data' }] : [] });
}

G.XFormats = { obre, sniff, infla, entradesZip, gpx, tcx, pwx, kml, hrm, csv, fesLectura };
})(typeof window !== 'undefined' ? window : globalThis);
