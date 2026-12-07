// XORIGUER FIT · lector i escriptor de fitxers FIT (protocol Garmin/ANT)
// El lector és tolerant: si troba bytes corromputs, els salta i es torna a enganxar al primer missatge bo.
// L'escriptor torna a fer el fitxer de cap i de nou: capçalera, definicions i CRC correctes.
// Funciona igual al navegador i a Node (proves/prova.mjs).
'use strict';
(function (G) {

// ------------------------------------------------------------------ CRC de Garmin
const CRC_T = [0x0000, 0xCC01, 0xD801, 0x1400, 0xF001, 0x3C00, 0x2800, 0xE401,
  0xA001, 0x6C00, 0x7800, 0xB401, 0x5000, 0x9C01, 0x8801, 0x4400];
function crc16(b, ini, fi, crc) {
  crc = crc || 0;
  for (let i = ini; i < fi; i++) {
    const x = b[i];
    let t = CRC_T[crc & 0xF]; crc = (crc >> 4) & 0x0FFF; crc = crc ^ t ^ CRC_T[x & 0xF];
    t = CRC_T[crc & 0xF]; crc = (crc >> 4) & 0x0FFF; crc = crc ^ t ^ CRC_T[(x >> 4) & 0xF];
  }
  return crc;
}

// ------------------------------------------------------------------ tipus base
// índex = tipus & 0x1F  ->  [nom, mida, valor invàlid]
const TB = [
  ['enum', 1, 0xFF], ['sint8', 1, 0x7F], ['uint8', 1, 0xFF], ['sint16', 2, 0x7FFF], ['uint16', 2, 0xFFFF],
  ['sint32', 4, 0x7FFFFFFF], ['uint32', 4, 0xFFFFFFFF], ['string', 1, 0], ['float32', 4, NaN], ['float64', 8, NaN],
  ['uint8z', 1, 0], ['uint16z', 2, 0], ['uint32z', 4, 0], ['byte', 1, 0xFF], ['sint64', 8, null], ['uint64', 8, null], ['uint64z', 8, 0]
];
const TB_BYTE = [0x00, 0x01, 0x02, 0x83, 0x84, 0x85, 0x86, 0x07, 0x88, 0x89, 0x0A, 0x8B, 0x8C, 0x0D, 0x8E, 0x8F, 0x90];
const T = { enum: 0x00, sint8: 0x01, uint8: 0x02, sint16: 0x83, uint16: 0x84, sint32: 0x85, uint32: 0x86, string: 0x07,
  float32: 0x88, float64: 0x89, uint8z: 0x0A, uint16z: 0x8B, uint32z: 0x8C, byte: 0x0D };
function midaBase(t) { const x = TB[t & 0x1F]; return x ? x[1] : 1; }

let dvTmp = new DataView(new ArrayBuffer(8));
function llegeixNum(b, o, t, gran) {
  const k = t & 0x1F;
  switch (k) {
    case 0: case 2: case 7: case 10: case 13: return b[o];
    case 1: return (b[o] << 24) >> 24;
    case 3: return ((gran ? (b[o] << 8) | b[o + 1] : b[o] | (b[o + 1] << 8)) << 16) >> 16;
    case 4: case 11: return gran ? (b[o] << 8) | b[o + 1] : b[o] | (b[o + 1] << 8);
    case 5: return gran ? (b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3] : b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24);
    case 6: case 12: return (gran ? (b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3] : b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
    case 8: case 9: {
      const n = k === 8 ? 4 : 8;
      for (let i = 0; i < n; i++) dvTmp.setUint8(i, b[o + i]);
      return k === 8 ? dvTmp.getFloat32(0, !gran) : dvTmp.getFloat64(0, !gran);
    }
    default: { // 64 bits
      const lo = llegeixNum(b, gran ? o + 4 : o, 0x86, gran), hi = llegeixNum(b, gran ? o : o + 4, 0x86, gran);
      if (k === 14 && hi & 0x80000000) return -((~hi >>> 0) * 4294967296 + (~lo >>> 0) + 1);
      return hi * 4294967296 + lo;
    }
  }
}
function escriuNum(b, o, t, gran, v) {
  const k = t & 0x1F, n = midaBase(t);
  if (k === 8 || k === 9) {
    if (k === 8) dvTmp.setFloat32(0, v, !gran); else dvTmp.setFloat64(0, v, !gran);
    for (let i = 0; i < n; i++) b[o + i] = dvTmp.getUint8(i);
    return;
  }
  if (n === 8) {
    const hi = Math.floor(v / 4294967296), lo = v - hi * 4294967296;
    escriuNum(b, gran ? o + 4 : o, 0x86, gran, lo >>> 0); escriuNum(b, gran ? o : o + 4, 0x86, gran, hi >>> 0);
    return;
  }
  for (let i = 0; i < n; i++) {
    const byte = (v >>> (8 * i)) & 0xFF;
    b[gran ? o + n - 1 - i : o + i] = byte;
  }
}
function esInvalid(b, o, t, gran) {
  const k = t & 0x1F, inv = TB[k][2];
  if (k === 8 || k === 9 || k === 13 || k === 14 || k === 15) { // tot a 0xFF
    const n = midaBase(t);
    for (let i = 0; i < n; i++) if (b[o + i] !== 0xFF) {
      if (k === 14) { // sint64: invàlid 0x7FFF...FF
        const p = gran ? o : o + 7;
        if (b[p] !== 0x7F) return false;
        for (let j = 0; j < 8; j++) { const q = gran ? o + j : o + 7 - j; if (j > 0 && b[q] !== 0xFF) return false; }
        return true;
      }
      return false;
    }
    return true;
  }
  if (k === 16) { for (let i = 0; i < 8; i++) if (b[o + i]) return false; return true; }
  return llegeixNum(b, o, t, gran) === inv;
}

// ------------------------------------------------------------------ missatges
// msg = { g: núm. global, a: 0 little / 1 big, f: [{n, s, t, b}], d: [{n, s, i, b}], ct: tenia capçalera comprimida,
//         p: posició dins el fitxer, fx: índex del fitxer }
function camp(m, n) { const f = m.f; for (let i = 0; i < f.length; i++) if (f[i].n === n) return f[i]; return null; }
function val(m, n, idx) {
  const c = camp(m, n); if (!c) return null;
  const mb = midaBase(c.t), o = (idx || 0) * mb;
  if (o + mb > c.s) return null;
  if (esInvalid(c.b, o, c.t, m.a)) return null;
  return llegeixNum(c.b, o, c.t, m.a);
}
function vals(m, n) {
  const c = camp(m, n); if (!c) return null;
  const mb = midaBase(c.t), r = [];
  for (let o = 0; o + mb <= c.s; o += mb) r.push(esInvalid(c.b, o, c.t, m.a) ? null : llegeixNum(c.b, o, c.t, m.a));
  return r;
}
function text(m, n) {
  const c = camp(m, n); if (!c) return null;
  let fi = c.b.indexOf(0); if (fi < 0) fi = c.s;
  if (fi === 0) return null;
  try { return new TextDecoder('utf-8').decode(c.b.subarray(0, fi)); } catch (e) { return null; }
}
// posa un valor (null = invàlid). Si el camp no hi és, el crea amb el tipus donat.
function posa(m, n, t, v) {
  let c = camp(m, n);
  if (!c) {
    if (v === null || v === undefined) return;
    c = { n, s: midaBase(t), t, b: new Uint8Array(midaBase(t)), propi: true };
    m.f.push(c);
  } else if (!c.propi) { // còpia pròpia abans d'escriure (no toquem el fitxer original)
    c.b = c.b.slice(); c.propi = true;
  }
  const mb = midaBase(c.t);
  if (v === null || v === undefined || !isFinite(v)) {
    const k = c.t & 0x1F, inv = TB[k][2];
    if (k === 8 || k === 9 || k === 13 || k === 15 || k === 14) { for (let i = 0; i < mb; i++) c.b[i] = 0xFF; if (k === 14) c.b[m.a ? 0 : 7] = 0x7F; }
    else if (k === 16) { for (let i = 0; i < mb; i++) c.b[i] = 0; }
    else escriuNum(c.b, 0, c.t, m.a, inv);
    return;
  }
  const k = c.t & 0x1F;
  if (k !== 8 && k !== 9) v = Math.round(v);
  // límits del tipus
  const lim = { 0: [0, 254], 1: [-127, 126], 2: [0, 254], 3: [-32767, 32766], 4: [0, 65534], 5: [-2147483647, 2147483646],
    6: [0, 4294967294], 10: [1, 255], 11: [1, 65535], 12: [1, 4294967295], 13: [0, 254] }[k];
  if (lim) v = Math.max(lim[0], Math.min(lim[1], v));
  escriuNum(c.b, 0, c.t, m.a, v);
}
function treu(m, n) { m.f = m.f.filter(c => c.n !== n); }
function nouMsg(g, camps) {
  const m = { g, a: 0, f: [], d: [] };
  for (const [n, t, v] of camps) if (v !== null && v !== undefined && (typeof v !== 'number' || isFinite(v))) posa(m, n, t, v);
  return m;
}
function copiaMsg(m) {
  return { g: m.g, a: m.a, ct: m.ct, p: m.p, fx: m.fx, f: m.f.map(c => ({ n: c.n, s: c.s, t: c.t, b: c.b })), d: m.d.map(c => ({ ...c })) };
}

// ------------------------------------------------------------------ lector
const EPOCA_FIT = 631065600; // 31/12/1989 00:00 UTC en segons Unix
const MIN_TS = 0x10000000;   // per sota d'això el temps és relatiu a l'aparell
const DIES2 = 2 * 86400;

function llegeixCapcalera(u) {
  const r = { mida: 0, protocol: 0x20, perfil: 2132, dades: 0, crc: null, ok: false, desplacament: 0 };
  let ini = -1;
  for (let i = 8; i <= Math.min(64, u.length - 4); i++)
    if (u[i] === 0x2E && u[i + 1] === 0x46 && u[i + 2] === 0x49 && u[i + 3] === 0x54) { ini = i - 8; break; }
  if (ini < 0) return r;
  const h = u[ini];
  r.desplacament = ini;
  r.mida = (h === 12 || h === 14) ? h : 14;
  r.protocol = u[ini + 1];
  r.perfil = u[ini + 2] | (u[ini + 3] << 8);
  r.dades = (u[ini + 4] | (u[ini + 5] << 8) | (u[ini + 6] << 16) | (u[ini + 7] << 24)) >>> 0;
  if (r.mida === 14) {
    r.crc = u[ini + 12] | (u[ini + 13] << 8);
    r.crcOk = r.crc === 0 || r.crc === crc16(u, ini, ini + 12);
  } else r.crcOk = true;
  r.ok = h === 12 || h === 14;
  return r;
}

// Intenta llegir un registre (definició o dades) a la posició p.
// Retorna {tipus:'def'|'dades', ...} o {err} . No modifica l'estat.
function provaRegistre(u, p, fi, defs, ultimTs) {
  if (p >= fi) return { err: 'fi' };
  const cap = u[p];
  if (cap & 0x80) { // capçalera de temps comprimit
    const loc = (cap >> 5) & 3, def = defs[loc];
    if (!def) return { err: 'sense-def' };
    if (p + 1 + def.mida > fi) return { err: 'truncat' };
    if (ultimTs === null) return { err: 'sense-temps' };
    const off = cap & 0x1F;
    let ts = (ultimTs & ~0x1F) + off; if (off < (ultimTs & 0x1F)) ts += 0x20;
    ts >>>= 0;
    return { tipus: 'dades', loc, def, ini: p + 1, seg: p + 1 + def.mida, ct: true, ts };
  }
  if (cap & 0x40) { // definició
    const loc = cap & 0x0F, dev = (cap & 0x20) !== 0;
    if (cap & 0x10) return { err: 'cap' }; // bit reservat
    if (p + 6 > fi) return { err: 'truncat' };
    const res = u[p + 1], a = u[p + 2];
    if (a > 1) return { err: 'def' };
    const g = a ? (u[p + 3] << 8) | u[p + 4] : u[p + 3] | (u[p + 4] << 8);
    const nf = u[p + 5];
    let q = p + 6;
    if (q + nf * 3 > fi) return { err: 'truncat' };
    const f = []; let mida = 0, fort = res === 0 && nf > 0;
    const vist = new Set();
    for (let i = 0; i < nf; i++, q += 3) {
      const n = u[q], s = u[q + 1], t = u[q + 2];
      if (s === 0) return { err: 'def' };
      const k = t & 0x1F;
      if (k > 16) return { err: 'def' };
      const mb = TB[k][1];
      if (s % mb) return { err: 'def' };
      if (TB_BYTE.indexOf(t) < 0) fort = false;
      if (vist.has(n)) return { err: 'def' };
      vist.add(n);
      f.push({ n, s, t }); mida += s;
    }
    const d = [];
    if (dev) {
      if (q + 1 > fi) return { err: 'truncat' };
      const nd = u[q]; q++;
      if (q + nd * 3 > fi) return { err: 'truncat' };
      for (let i = 0; i < nd; i++, q += 3) {
        const s = u[q + 1];
        if (s === 0) return { err: 'def' };
        d.push({ n: u[q], s, i: u[q + 2] }); mida += s;
      }
    }
    if (mida > 4096) return { err: 'def' };
    return { tipus: 'def', loc, def: { g, a, f, d, mida }, seg: q, fort };
  }
  // dades amb capçalera normal
  if (cap & 0x10) return { err: 'cap' };
  const loc = cap & 0x0F, def = defs[loc];
  if (!def) return { err: 'sense-def' };
  if (p + 1 + def.mida > fi) return { err: 'truncat' };
  return { tipus: 'dades', loc, def, ini: p + 1, seg: p + 1 + def.mida, ct: false };
}

function tsDeDades(u, r) {
  if (r.ct) return r.ts;
  let o = r.ini;
  for (const c of r.def.f) {
    if (c.n === 253 && c.s >= 4 && (c.t & 0x1F) === 6) {
      if (esInvalid(u, o, c.t, r.def.a)) return null;
      return llegeixNum(u, o, c.t, r.def.a);
    }
    o += c.s;
  }
  return undefined; // no en té
}

// Mira si des de p es poden llegir k registres seguits amb sentit (per tornar-se a enganxar després d'un tros dolent).
function sondeja(u, p, fi, defs, ultimTs, k, refTs) {
  defs = defs.slice();
  let forts = 0, n = 0;
  while (n < k) {
    if (p >= fi) return { ok: n > 0 && forts > 0, forts, fi: true };
    const r = provaRegistre(u, p, fi, defs, ultimTs);
    if (r.err) return { ok: false };
    if (r.tipus === 'def') {
      if (!r.fort) return { ok: false };
      defs[r.loc] = r.def; forts++;
    } else {
      const ts = tsDeDades(u, r);
      if (r.def.g === 20 && ts === null) return { ok: false };
      if (typeof ts === 'number') {
        const lluny = refTs !== null && (Math.abs(ts - refTs) > DIES2 || (ts < MIN_TS) !== (refTs < MIN_TS));
        if (lluny && r.def.g === 20) return { ok: false };
        if (!lluny) { if (refTs === null) refTs = ts; ultimTs = ts; forts++; }
      }
    }
    p = r.seg; n++;
  }
  return { ok: forts >= 2, forts };
}

function llegeix(entrada, opcions) {
  const u = entrada instanceof Uint8Array ? entrada : new Uint8Array(entrada);
  const o = Object.assign({ fx: 0 }, opcions || {});
  const msgs = [], problemes = [], trossos = [];
  const info = { mida: u.length, capcalera: null, crcFitxer: null, bytesSaltats: 0, segments: 0, truncat: false,
    tempsComprimit: 0, desenvolupador: false, definicions: 0 };
  const est = { defs: new Array(16).fill(null), ultimTs: null, refTs: null };
  let darrera = new Array(16).fill(null);  // posició i estat de l'última definició de cada tipus local
  const provat = new Set();
  const foto = q => ({ q, defs: est.defs.slice(), ultimTs: est.ultimTs, refTs: est.refTs, nMsgs: msgs.length, nProb: problemes.length, nTros: trossos.length, saltats: info.bytesSaltats });

  // Una definició amb un bit canviat fa que no es pugui llegir res del que en depèn.
  // Provem de canviar cada bit de la definició (la que ha fallat o les últimes llegides) i ens quedem
  // amb la versió que deixa llegir 40 missatges seguits amb sentit.
  function rescata(p, fi) {
    const cands = [foto(p)];
    for (const d of darrera) if (d && !cands.some(c => c.q === d.q)) cands.push(d);
    cands.sort((a, b) => b.q - a.q);
    for (const c of cands) {
      if (provat.has(c.q)) continue;
      provat.add(c.q);
      const tmp = u.slice(c.q, Math.min(fi, c.q + 1024)), lim = Math.min(tmp.length, 200);
      for (let byte = 0; byte < lim; byte++) for (let bit = 0; bit < 8; bit++) {
        tmp[byte] ^= 1 << bit;
        const r = provaRegistre(tmp, 0, tmp.length, c.defs, c.ultimTs);
        tmp[byte] ^= 1 << bit;
        if (r.tipus !== 'def' || !r.fort || r.seg <= byte) continue;
        const d2 = c.defs.slice(); d2[r.loc] = r.def;
        const s = sondeja(u, c.q + r.seg, fi, d2, c.ultimTs, 40, c.refTs);
        if (!s.ok || (s.forts < 25 && !s.fi)) continue;
        // trobada: tornem a l'estat d'aquella definició i continuem amb la bona
        msgs.length = c.nMsgs; problemes.length = c.nProb; trossos.length = c.nTros; info.bytesSaltats = c.saltats;
        for (let i = 0; i < 16; i++) est.defs[i] = d2[i];
        est.ultimTs = c.ultimTs; est.refTs = c.refTs;
        darrera = darrera.map(d => (d && d.q > c.q ? null : d));
        darrera[r.loc] = foto(c.q);
        problemes.push({ c: 'definicio', p: c.q, byte, bit });
        info.definicions++;
        return c.q + r.seg;
      }
    }
    return -1;
  }

  // llegeix registres de p a fi; torna on s'ha aturat
  function tros(p, fi, finalDeFitxer) {
    const defs = est.defs;
    let saltIni = -1;
    const tancaSalt = q => { if (saltIni >= 0) { trossos.push([saltIni, q]); info.bytesSaltats += q - saltIni; saltIni = -1; } };
    while (p < fi) {
      const r = provaRegistre(u, p, fi, defs, est.ultimTs);
      let ok = !r.err, ts, actualitza = true;
      if (ok && r.tipus === 'dades') {
        ts = tsDeDades(u, r);
        if (r.def.g === 20 && ts === null) ok = false;
        else if (typeof ts === 'number' && est.refTs !== null) {
          const lluny = Math.abs(ts - est.refTs) > DIES2 || (ts < MIN_TS) !== (est.refTs < MIN_TS);
          if (lluny) {
            if (r.def.g !== 20) actualitza = false;       // un altre missatge amb hora rara: el guardem però no ens hi fiem
            else {
              // pot ser un salt d'hora de veritat: ho acceptem si el que ve després hi lliga
              const s = sondeja(u, r.seg, fi, defs, ts, 4, ts);
              if (s.ok) problemes.push({ c: 'salt-hora', p, de: est.refTs, a: ts });
              else ok = false;
            }
          }
        }
      }
      if (ok && r.tipus === 'def' && !r.fort && saltIni >= 0) ok = false;
      if (!ok) {
        if (r.err === 'truncat' && saltIni < 0) {
          const resta = fi - p;
          if (resta <= 2 && finalDeFitxer) { p = fi; break; } // els 2 bytes del CRC
          const s0 = sondeja(u, p + 1, fi, defs, est.ultimTs, 3, est.refTs);
          if (!s0.ok) { info.truncat = true; problemes.push({ c: 'truncat', p, n: resta }); p = fi; break; }
        }
        if (o.estricte) { problemes.push({ c: 'error', p, e: r.err }); return -1; }
        if (saltIni < 0) {
          const q = rescata(p, fi);
          if (q >= 0) { p = q; continue; }
        }
        if (saltIni < 0) saltIni = p;
        let q = p + 1, trobat = -1;
        for (; q < fi; q++) if (sondeja(u, q, fi, defs, est.ultimTs, 4, est.refTs).ok) { trobat = q; break; }
        if (trobat < 0) {
          const de = saltIni;
          tancaSalt(fi);
          problemes.push({ c: 'cua-perduda', p: de, n: fi - de });
          return fi;
        }
        problemes.push({ c: 'corrupte', p, n: trobat - p });
        tancaSalt(trobat);
        p = trobat; continue;
      }
      if (saltIni >= 0) tancaSalt(p);
      if (r.tipus === 'def') {
        darrera[r.loc] = foto(p);
        defs[r.loc] = r.def; info.definicions++;
        if (r.def.d.length) info.desenvolupador = true;
      } else {
        const m = { g: r.def.g, a: r.def.a, f: [], d: [], p, fx: o.fx, ct: r.ct };
        let q = r.ini;
        for (const c of r.def.f) { m.f.push({ n: c.n, s: c.s, t: c.t, b: u.subarray(q, q + c.s) }); q += c.s; }
        for (const c of r.def.d) { m.d.push({ n: c.n, s: c.s, i: c.i, b: u.subarray(q, q + c.s) }); q += c.s; }
        if (r.ct) { info.tempsComprimit++; m.tsC = r.ts; }
        if (typeof ts === 'number' && actualitza) { est.ultimTs = ts; est.refTs = ts; }
        msgs.push(m);
      }
      p = r.seg;
    }
    tancaSalt(p);
    return p;
  }

  let ini = 0, primer = true;
  while (ini < u.length - 1) {
    const h = llegeixCapcalera(u.subarray(ini));
    let p, fiDeclarat = null;
    if (h.ok || h.mida) {
      p = ini + h.desplacament + h.mida;
      const declarat = p + h.dades;
      if (h.dades > 0 && declarat + 2 <= u.length) {
        fiDeclarat = declarat;
        const crcF = u[declarat] | (u[declarat + 1] << 8);
        const calc = crc16(u, ini + h.desplacament, declarat);
        if (primer) info.crcFitxer = { desat: crcF, calculat: calc, ok: crcF === calc };
        if (crcF !== calc) problemes.push({ c: 'crc', p: declarat });
      } else if (primer) {
        info.crcFitxer = { desat: null, calculat: null, ok: false };
        problemes.push({ c: h.dades === 0 ? 'mida-zero' : 'mida-gran', dades: h.dades, real: u.length - p });
      }
      if (primer) {
        if (h.desplacament) problemes.push({ c: 'brossa-inici', n: h.desplacament });
        if (!h.crcOk) problemes.push({ c: 'crc-capcalera' });
        if (!h.ok) problemes.push({ c: 'capcalera' });
        info.capcalera = h;
      }
    } else {
      if (!primer) break;
      problemes.push({ c: 'sense-capcalera' });
      info.capcalera = h;
      p = ini;
    }
    info.segments++;
    est.defs = new Array(16).fill(null);
    const fi = fiDeclarat || u.length;
    const q = tros(p, fi, !fiDeclarat);
    primer = false;
    if (q < 0 || !fiDeclarat) break;
    ini = fiDeclarat + 2;
    if (u.length - ini < 3) break;
    const h2 = llegeixCapcalera(u.subarray(ini));
    if (h2.ok && !h2.desplacament) continue; // fitxers encadenats
    // hi ha dades després del final declarat (la capçalera es va escriure abans d'hora): les recuperem
    let j = -1;
    for (let k = ini - 2; k < Math.min(u.length, ini + 64); k++) if (sondeja(u, k, u.length, est.defs, est.ultimTs, 4, est.refTs).ok) { j = k; break; }
    if (j < 0) { problemes.push({ c: 'cua-sobrant', n: u.length - ini }); break; }
    problemes.push({ c: 'dades-despres', n: u.length - j });
    tros(j, u.length, true);
    break;
  }
  return { msgs, problemes, info, trossos };
}

// temps d'un missatge (camp 253 o el de la capçalera comprimida)
function ts(m) {
  if (m.tsC !== undefined && !camp(m, 253)) return m.tsC;
  return val(m, 253);
}

// ------------------------------------------------------------------ escriptor
function escriu(msgs, opcions) {
  const o = Object.assign({ protocol: 0x20, perfil: 2132 }, opcions || {});
  // mida aproximada per reservar
  let cap = 16;
  for (const m of msgs) { cap += 1; for (const c of m.f) cap += c.s; for (const c of m.d) cap += c.s; }
  let buf = new Uint8Array(cap + 4096), p = 14;
  const assegura = n => { if (p + n > buf.length) { const nb = new Uint8Array(Math.max(buf.length * 2, p + n + 4096)); nb.set(buf); buf = nb; } };
  const locals = new Array(16).fill(null), usat = new Array(16).fill(0);
  let rellotge = 0, teDev = false;
  for (const m of msgs) {
    // els camps amb capçalera comprimida no portaven el temps: l'afegim
    if (m.tsC !== undefined && !camp(m, 253)) posa(m, 253, T.uint32, m.tsC);
    const clau = m.g + '|' + m.a + '|' + m.f.map(c => c.n + ':' + c.s + ':' + c.t).join(',') + '|' + m.d.map(c => c.n + ':' + c.s + ':' + c.i).join(',');
    let loc = locals.indexOf(clau);
    if (loc < 0) {
      loc = locals.indexOf(null);
      if (loc < 0) { let mi = Infinity; for (let i = 0; i < 16; i++) if (usat[i] < mi) { mi = usat[i]; loc = i; } }
      locals[loc] = clau;
      const nd = m.d.length;
      if (nd) teDev = true;
      assegura(6 + m.f.length * 3 + (nd ? 1 + nd * 3 : 0));
      buf[p++] = 0x40 | (nd ? 0x20 : 0) | loc;
      buf[p++] = 0; buf[p++] = m.a;
      if (m.a) { buf[p++] = (m.g >> 8) & 0xFF; buf[p++] = m.g & 0xFF; } else { buf[p++] = m.g & 0xFF; buf[p++] = (m.g >> 8) & 0xFF; }
      buf[p++] = m.f.length;
      for (const c of m.f) { buf[p++] = c.n; buf[p++] = c.s; buf[p++] = c.t; }
      if (nd) { buf[p++] = nd; for (const c of m.d) { buf[p++] = c.n; buf[p++] = c.s; buf[p++] = c.i; } }
    }
    usat[loc] = ++rellotge;
    let n = 1; for (const c of m.f) n += c.s; for (const c of m.d) n += c.s;
    assegura(n);
    buf[p++] = loc;
    for (const c of m.f) { buf.set(c.b.subarray(0, c.s), p); p += c.s; }
    for (const c of m.d) { buf.set(c.b.subarray(0, c.s), p); p += c.s; }
  }
  const dades = p - 14;
  assegura(2);
  const h = buf;
  h[0] = 14; h[1] = teDev ? Math.max(0x20, o.protocol) : o.protocol; h[2] = o.perfil & 0xFF; h[3] = (o.perfil >> 8) & 0xFF;
  h[4] = dades & 0xFF; h[5] = (dades >> 8) & 0xFF; h[6] = (dades >> 16) & 0xFF; h[7] = (dades >>> 24) & 0xFF;
  h[8] = 0x2E; h[9] = 0x46; h[10] = 0x49; h[11] = 0x54;
  const ch = crc16(h, 0, 12); h[12] = ch & 0xFF; h[13] = ch >> 8;
  const cf = crc16(buf, 0, p); buf[p++] = cf & 0xFF; buf[p++] = cf >> 8;
  return buf.slice(0, p);
}

// ------------------------------------------------------------------ noms dels missatges que fem servir
const MSG = { file_id: 0, device_settings: 2, user_profile: 3, zones_target: 7, sport: 12, session: 18, lap: 19, record: 20, event: 21,
  device_info: 23, activity: 34, file_creator: 49, hrv: 78, developer_data_id: 207, field_description: 206 };
const NOMS_MSG = {}; for (const k in MSG) NOMS_MSG[MSG[k]] = k;

const semi = 180 / 2147483648;
function dataJS(t) { return new Date((t + EPOCA_FIT) * 1000); }
function deDataJS(d) { return Math.round(d.getTime() / 1000) - EPOCA_FIT; }

G.XFit = { crc16, llegeix, escriu, val, vals, text, posa, treu, camp, nouMsg, copiaMsg, ts, T, MSG, NOMS_MSG,
  midaBase, semi, dataJS, deDataJS, EPOCA_FIT, MIN_TS, llegeixCapcalera };
})(typeof window !== 'undefined' ? window : globalThis);
