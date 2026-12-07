// XORIGUER FIT · diagnosi i reparació
// diagnostica(lectures) -> llista de problemes trobats
// repara(lectures, opcions) -> { msgs, registre } a punt per a XFit.escriu()
'use strict';
(function (G) {
const X = G.XFit, T = X.T, M = X.MSG;
const R = 6371008.8;
function dist(la1, lo1, la2, lo2) {
  const r = Math.PI / 180, dla = (la2 - la1) * r, dlo = (lo2 - lo1) * r;
  const a = Math.sin(dla / 2) ** 2 + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin(dlo / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}
const DATA_MIN = 631065600 + 0; // no fem servir: referència
const ANY2005 = X.deDataJS(new Date(Date.UTC(2005, 0, 1)));

// valors d'un registre (record) en unitats normals
function punt(m) {
  const la = X.val(m, 0), lo = X.val(m, 1);
  let alt = X.val(m, 78); alt = alt !== null ? alt / 5 - 500 : (X.val(m, 2) !== null ? X.val(m, 2) / 5 - 500 : null);
  let v = X.val(m, 73); v = v !== null ? v / 1000 : (X.val(m, 6) !== null ? X.val(m, 6) / 1000 : null);
  const d = X.val(m, 5);
  return {
    t: X.ts(m), lat: la !== null && lo !== null && !(la === 0 && lo === 0) ? la * X.semi : null, lon: la !== null && lo !== null && !(la === 0 && lo === 0) ? lo * X.semi : null,
    alt, v, d: d !== null ? d / 100 : null, fc: X.val(m, 3), cad: X.val(m, 4), pot: X.val(m, 7), temp: X.val(m, 13)
  };
}
function posaAlt(m, a) {
  if (X.camp(m, 78) || !X.camp(m, 2)) X.posa(m, 78, T.uint32, a === null ? null : (a + 500) * 5);
  if (X.camp(m, 2)) X.posa(m, 2, T.uint16, a === null ? null : (a + 500) * 5);
}
function posaVel(m, v) {
  if (X.camp(m, 73)) X.posa(m, 73, T.uint32, v === null ? null : v * 1000);
  if (X.camp(m, 6) || !X.camp(m, 73)) X.posa(m, 6, T.uint16, v === null ? null : v * 1000);
}

// ------------------------------------------------------------------ diagnosi
function diagnostica(lectures) {
  const D = [];
  let fx = 0;
  for (const L of lectures) {
    const nom = L.nom || '';
    for (const p of L.problemes) D.push(Object.assign({ fx, nom }, p));
    const recs = L.msgs.filter(m => m.g === M.record);
    const cnt = g => L.msgs.filter(m => m.g === g).length;
    const esFit = !L.info.format || L.info.format === 'fit';
    if (!esFit) D.push({ fx, nom, c: 'format', f: L.info.format.toUpperCase() });
    if (esFit && !cnt(M.file_id)) D.push({ fx, nom, c: 'sense-file-id' });
    if (esFit && recs.length && !cnt(M.session)) D.push({ fx, nom, c: 'sense-sessio' });
    if (esFit && recs.length && !cnt(M.lap)) D.push({ fx, nom, c: 'sense-volta' });
    if (esFit && recs.length && !cnt(M.activity)) D.push({ fx, nom, c: 'sense-activitat' });
    if (!recs.length) D.push({ fx, nom, c: 'sense-punts' });
    // temps
    let enrere = 0, dup = 0, salts = 0, abs = 0, prev = null, gps = 0, gpsZero = 0, fc = 0, pot = 0, cad = 0, alt = 0, dReset = 0;
    let pp = null, prevD = null, prevAlt = null, prevAltT = null;
    for (const m of recs) {
      const q = punt(m);
      if (q.t === null) continue;
      if (q.t < ANY2005) abs++;
      if (prev !== null) {
        if (q.t === prev) dup++;
        else if (q.t < prev) enrere++;
        else if (q.t - prev > 86400) salts++;
      }
      prev = q.t;
      const la = X.val(m, 0), lo = X.val(m, 1);
      if (la === 0 && lo === 0) gpsZero++;
      if (q.lat !== null) {
        if (pp && q.t > pp.t) {
          const v = dist(pp.lat, pp.lon, q.lat, q.lon) / (q.t - pp.t);
          if (v > 42) gps++; else pp = q;
        } else pp = q;
      }
      if (q.fc !== null && (q.fc < 25 || q.fc > 240)) fc++;
      if (q.pot !== null && q.pot > 2500) pot++;
      if (q.cad !== null && q.cad > 220) cad++;
      if (q.alt !== null) {
        if (prevAlt !== null && q.t > prevAltT && Math.abs(q.alt - prevAlt) / (q.t - prevAltT) > 25 && Math.abs(q.alt - prevAlt) > 40) alt++;
        else { prevAlt = q.alt; prevAltT = q.t; }
        if (q.alt < -500 || q.alt > 9000) alt++;
      }
      if (q.d !== null) { if (prevD !== null && q.d < prevD - 50) dReset++; prevD = q.d; }
    }
    if (enrere) D.push({ fx, nom, c: 'temps-enrere', n: enrere });
    if (dup) D.push({ fx, nom, c: 'temps-dup', n: dup });
    if (salts) D.push({ fx, nom, c: 'temps-salt', n: salts });
    if (abs) D.push({ fx, nom, c: 'temps-rellotge', n: abs });
    if (gps) D.push({ fx, nom, c: 'gps-salts', n: gps });
    if (gpsZero) D.push({ fx, nom, c: 'gps-zero', n: gpsZero });
    if (fc) D.push({ fx, nom, c: 'fc-impossible', n: fc });
    if (pot) D.push({ fx, nom, c: 'pot-impossible', n: pot });
    if (cad) D.push({ fx, nom, c: 'cad-impossible', n: cad });
    if (alt) D.push({ fx, nom, c: 'alt-salts', n: alt });
    if (dReset) D.push({ fx, nom, c: 'dist-reinici', n: dReset });
    const ambGps = recs.filter(m => X.val(m, 0) !== null).length, ambD = recs.filter(m => X.val(m, 5) !== null).length;
    if (ambGps > 10 && ambD < ambGps * 0.5) D.push({ fx, nom, c: 'sense-distancia' });
    // la sessió no quadra amb els punts
    const s = L.msgs.find(m => m.g === M.session);
    if (s && recs.length > 10) {
      const t0 = X.ts(recs[0]), t1 = X.ts(recs[recs.length - 1]);
      const ses = X.val(s, 7);
      if (ses !== null && t0 !== null && t1 !== null && Math.abs(ses / 1000 - (t1 - t0)) > Math.max(120, 0.05 * (t1 - t0))) D.push({ fx, nom, c: 'sessio-no-quadra', a: ses / 1000, b: t1 - t0 });
    }
    fx++;
  }
  if (lectures.length > 1) D.push({ c: 'unio', n: lectures.length });
  return D;
}

// ------------------------------------------------------------------ reparació
const OPC = { ordena: true, hora: true, gps: true, valors: true, distancia: true, resums: 'auto', retallaIni: 0, retallaFi: 0, maxVel: 120 };

function repara(lectures, opcions) {
  const o = Object.assign({}, OPC, opcions || {});
  const reg = []; // registre del que s'ha fet: {c, n}
  const log = (c, n, x) => reg.push(Object.assign({ c, n }, x || {}));

  // 1. copiem els missatges (els originals no es toquen) i corregim l'hora de cada fitxer per separat
  const porFitxer = lectures.map((L, fx) => L.msgs.map(m => { const c = X.copiaMsg(m); c.fx = fx; return c; }));
  if (o.hora) porFitxer.forEach(ms => corregeixHora(ms, log));

  // 2. ajuntem: preàmbul del primer fitxer + tot el que té hora de tots els fitxers
  let msgs = [];
  porFitxer.forEach((ms, fx) => {
    if (fx === 0) { msgs = ms; return; }
    let n = 0;
    for (const m of ms) {
      if (m.g === M.record || m.g === M.event || m.g === M.lap || m.g === M.hrv) {
        if (m.d.length) m.d = []; // els camps de desenvolupador d'un altre fitxer no tenen la seva descripció
        msgs.push(m); n++;
      }
    }
    log('unit', n, { fx });
  });

  // 2b. missatges (que no són punts) amb una hora que no lliga amb la sortida: són brossa que ha passat per bona
  {
    let t0 = Infinity, t1 = -Infinity;
    for (const m of msgs) if (m.g === M.record) { const t = X.ts(m); if (t !== null) { if (t < t0) t0 = t; if (t > t1) t1 = t; } }
    if (isFinite(t0)) {
      const abans = msgs.length;
      msgs = msgs.filter(m => {
        if (m.g === M.record || m.g === M.file_id) return true;
        const t = X.ts(m); if (t === null) return true;
        return t >= t0 - 86400 && t <= t1 + 86400;
      });
      if (abans !== msgs.length) log('fora-temps', abans - msgs.length);
    }
  }

  // 3. ordre per hora (cada missatge sense hora va darrere del que tenia al davant)
  let clau = null, desordenat = false, prevK = -Infinity;
  const k = new Float64Array(msgs.length);
  for (let i = 0; i < msgs.length; i++) {
    const t = X.ts(msgs[i]);
    if (t !== null && msgs[i].g !== M.file_id) clau = t;
    k[i] = clau === null ? -Infinity : clau;
    if (k[i] < prevK) desordenat = true;
    prevK = k[i];
  }
  if ((o.ordena || lectures.length > 1) && desordenat) {
    const idx = msgs.map((_, i) => i).sort((a, b) => (k[a] - k[b]) || (a - b));
    msgs = idx.map(i => msgs[i]);
    log('ordenat', msgs.length);
  }
  // punts repetits (mateixa hora): ens quedem el que té més dades
  {
    let fora = 0; const vist = new Map();
    for (let i = 0; i < msgs.length; i++) {
      const m = msgs[i]; if (m.g !== M.record) continue;
      const t = X.ts(m); if (t === null) { m.fora = true; fora++; continue; }
      if (vist.has(t)) {
        const j = vist.get(t), a = msgs[j];
        const na = a.f.filter(c => X.val(a, c.n) !== null).length, nb = m.f.filter(c => X.val(m, c.n) !== null).length;
        if (nb > na) { a.fora = true; vist.set(t, i); } else m.fora = true;
        fora++;
      } else vist.set(t, i);
    }
    if (fora) { msgs = msgs.filter(m => !m.fora); log('duplicats', fora); }
  }

  // 4. retallar l'inici i el final
  let recs = msgs.filter(m => m.g === M.record);
  if (recs.length && (o.retallaIni > 0 || o.retallaFi > 0)) {
    const t0 = X.ts(recs[0]) + (o.retallaIni || 0), t1 = X.ts(recs[recs.length - 1]) - (o.retallaFi || 0);
    const abans = msgs.length;
    msgs = msgs.filter(m => {
      if (m.g !== M.record && m.g !== M.event && m.g !== M.hrv && m.g !== M.lap) return true;
      const t = X.ts(m); if (t === null) return m.g !== M.record;
      return t >= t0 && t <= t1;
    });
    log('retallat', abans - msgs.length);
    recs = msgs.filter(m => m.g === M.record);
  }

  // 5. GPS i valors impossibles
  if (o.gps) netejaGps(recs, o.maxVel / 3.6, log);
  if (o.valors) netejaValors(recs, log);
  // 6. distància
  if (o.distancia) refaDistancia(recs, log);

  // 7. resums (voltes, sessió, activitat)
  const te = g => msgs.some(m => m.g === g);
  const forca = o.resums === 'sempre';
  const calSessio = forca || !te(M.session) || lectures.length > 1 || reg.length > 0; // si hem tocat res dels punts, el resum vell ja no val
  if (recs.length && (calSessio || !te(M.lap) || !te(M.activity))) {
    const ses = msgs.find(m => m.g === M.session), spm = msgs.find(m => m.g === M.sport);
    const esport = ses ? X.val(ses, 5) : spm ? X.val(spm, 0) : null, subesport = ses ? X.val(ses, 6) : spm ? X.val(spm, 1) : null;
    // límits de les voltes que ja hi havia (per conservar-les)
    const inicisVolta = msgs.filter(m => m.g === M.lap).map(m => X.val(m, 2)).filter(v => v !== null).sort((a, b) => a - b);
    const tornaFerVoltes = calSessio || !te(M.lap);
    msgs = msgs.filter(m => !(m.g === M.session || m.g === M.activity || (tornaFerVoltes && m.g === M.lap)));
    // events de cronòmetre
    const evs = msgs.filter(m => m.g === M.event && X.val(m, 0) === 0);
    const tIni = X.ts(recs[0]), tFi = X.ts(recs[recs.length - 1]);
    if (!evs.length || X.val(evs[0], 1) !== 0) {
      const e = X.nouMsg(M.event, [[253, T.uint32, tIni], [0, T.enum, 0], [1, T.enum, 0], [4, T.uint8, 0]]);
      const i = msgs.indexOf(recs[0]); msgs.splice(i < 0 ? msgs.length : i, 0, e); log('event-inici', 1);
    }
    if (!evs.length || ![4, 9].includes(X.val(evs[evs.length - 1], 1))) {
      msgs.push(X.nouMsg(M.event, [[253, T.uint32, tFi], [0, T.enum, 0], [1, T.enum, 4], [4, T.uint8, 0]])); log('event-final', 1);
    }
    const trams = [];
    if (tornaFerVoltes) {
      const lim = inicisVolta.filter(t => t > tIni && t < tFi);
      let a = 0;
      for (const t of lim.concat([Infinity])) {
        const tros = [];
        while (a < recs.length && X.ts(recs[a]) < t) tros.push(recs[a++]);
        if (tros.length) trams.push(tros);
      }
      trams.forEach((tros, i) => msgs.push(resum(M.lap, tros, esport, subesport, i)));
      log('voltes', trams.length);
    }
    const nVoltes = msgs.filter(m => m.g === M.lap).length;
    const s = resum(M.session, recs, esport, subesport, 0, nVoltes);
    msgs.push(s); log('sessio', 1);
    const timer = X.val(s, 8);
    const a = X.nouMsg(M.activity, [[253, T.uint32, tFi], [0, T.uint32, timer], [1, T.uint16, 1], [2, T.enum, 0], [3, T.enum, 26], [4, T.enum, 1],
      [5, T.uint32, tFi + (new Date(X.dataJS(tFi)).getTimezoneOffset() * -60)]]);
    msgs.push(a); log('activitat', 1);
  }
  // file_id: n'hi ha d'haver un i al davant de tot
  const fids = msgs.filter(m => m.g === M.file_id);
  if (fids.length !== 1 || msgs[0].g !== M.file_id) {
    msgs = msgs.filter(m => m.g !== M.file_id);
    const f = fids[0] || X.nouMsg(M.file_id, [[0, T.enum, 4], [1, T.uint16, 255], [2, T.uint16, 0], [3, T.uint32z, 1],
      [4, T.uint32, recs.length ? X.ts(recs[0]) : X.deDataJS(new Date())]]);
    msgs.unshift(f);
    log('file-id', 1);
  }
  return { msgs, registre: reg };
}

// --- valors sols que no lliguen amb els del costat (un bit canviat): els del costat estan d'acord entre ells
// i aquest se'n va lluny. Torna els índexs dels sospitosos.
function sols(v, llindar) {
  const r = [];
  for (let i = 1; i < v.length - 1; i++) {
    const a = v[i - 1], b = v[i], c = v[i + 1];
    if (a === null || b === null || c === null) continue;
    if (Math.abs(c - a) <= llindar && Math.abs(b - a) > llindar && Math.abs(b - c) > llindar) r.push(i);
  }
  return r;
}

// --- hora: trossos amb rellotge equivocat (enrere, salt de més d'un dia o hora de l'aparell abans del 2005)
function corregeixHora(msgs, log) {
  const recIdx = [];
  for (let i = 0; i < msgs.length; i++) if (msgs[i].g === M.record && X.ts(msgs[i]) !== null) recIdx.push(i);
  if (recIdx.length < 2) return;
  // primer, punts sols amb l'hora boja: l'hora es refà amb la dels del costat
  {
    const ts = recIdx.map(i => X.ts(msgs[i]));
    const mal = sols(ts, 120);
    for (const k of mal) {
      const a = ts[k - 1], c = ts[k + 1], m = msgs[recIdx[k]];
      const nou = c - a >= 2 ? a + Math.round((c - a) / 2) : null;
      X.posa(m, 253, T.uint32, nou); if (m.tsC !== undefined) m.tsC = nou === null ? undefined : nou;
      ts[k] = nou;
    }
    if (mal.length) log('hora-punts', mal.length);
    for (let j = recIdx.length - 1; j >= 0; j--) if (ts[j] === null) recIdx.splice(j, 1);
    if (recIdx.length < 2) return;
  }
  const segs = []; let ini = 0;
  for (let j = 1; j < recIdx.length; j++) {
    const a = X.ts(msgs[recIdx[j - 1]]), b = X.ts(msgs[recIdx[j]]);
    if (b < a - 300 || b - a > 86400 || ((a < ANY2005) !== (b < ANY2005))) { segs.push([ini, j - 1]); ini = j; }
  }
  segs.push([ini, recIdx.length - 1]);
  if (segs.length < 2) return;
  // tros de referència: el més llarg amb una hora creïble
  let ref = -1, millor = -1;
  segs.forEach((s, i) => { const t = X.ts(msgs[recIdx[s[0]]]); const n = s[1] - s[0]; if (t >= ANY2005 && n > millor) { millor = n; ref = i; } });
  if (ref < 0) return;
  const despl = new Array(segs.length).fill(0);
  const tsI = s => X.ts(msgs[recIdx[s[0]]]), tsF = s => X.ts(msgs[recIdx[s[1]]]);
  for (let i = ref + 1; i < segs.length; i++) despl[i] = (tsF(segs[i - 1]) + despl[i - 1] + 1) - tsI(segs[i]);
  for (let i = ref - 1; i >= 0; i--) despl[i] = (tsI(segs[i + 1]) + despl[i + 1] - 1) - tsF(segs[i]);
  // apliquem el desplaçament a tots els missatges del tros (de la posició del primer punt fins abans del següent)
  let n = 0;
  segs.forEach((s, i) => {
    if (!despl[i]) return;
    const de = i === 0 ? 0 : recIdx[s[0]], fins = i === segs.length - 1 ? msgs.length : recIdx[segs[i + 1][0]];
    for (let q = de; q < fins; q++) {
      const m = msgs[q];
      if (m.g === M.file_id || m.g === M.session || m.g === M.activity) continue;
      const t = X.ts(m);
      if (t !== null) { X.posa(m, 253, T.uint32, t + despl[i]); if (m.tsC !== undefined) m.tsC = t + despl[i]; }
      if (m.g === M.lap) { const st = X.val(m, 2); if (st !== null) X.posa(m, 2, T.uint32, st + despl[i]); }
      if (m.g === M.record) n++;
    }
  });
  log('hora', n, { trossos: segs.length });
}

// --- GPS: punts a (0,0) i salts impossibles
function netejaGps(recs, vmax, log) {
  let n = 0, ancla = null, rebutjats = [];
  for (const m of recs) {
    const la = X.val(m, 0), lo = X.val(m, 1);
    if (la === null || lo === null) continue;
    const t = X.ts(m);
    if (la === 0 && lo === 0) { X.posa(m, 0, T.sint32, null); X.posa(m, 1, T.sint32, null); n++; continue; }
    const q = { lat: la * X.semi, lon: lo * X.semi, t, m };
    if (!ancla) { ancla = q; continue; }
    const dt = Math.max(1, t - ancla.t);
    const v = dist(ancla.lat, ancla.lon, q.lat, q.lon) / dt;
    if (v > vmax && dist(ancla.lat, ancla.lon, q.lat, q.lon) > 50) {
      rebutjats.push(q);
      // si n'hi ha molts seguits i lliguen entre ells, el dolent era l'ancla
      if (rebutjats.length >= 20) {
        let coherents = true;
        for (let i = 1; i < rebutjats.length; i++) {
          const a = rebutjats[i - 1], b = rebutjats[i];
          if (dist(a.lat, a.lon, b.lat, b.lon) / Math.max(1, b.t - a.t) > vmax) { coherents = false; break; }
        }
        if (coherents) { ancla = rebutjats[rebutjats.length - 1]; rebutjats = []; continue; }
        // no lliguen: esborrem els vells
        for (const r of rebutjats.splice(0, rebutjats.length - 1)) { X.posa(r.m, 0, T.sint32, null); X.posa(r.m, 1, T.sint32, null); n++; }
      }
      continue;
    }
    for (const r of rebutjats) { X.posa(r.m, 0, T.sint32, null); X.posa(r.m, 1, T.sint32, null); n++; }
    rebutjats = [];
    ancla = q;
  }
  for (const r of rebutjats) { X.posa(r.m, 0, T.sint32, null); X.posa(r.m, 1, T.sint32, null); n++; }
  if (n) log('gps', n);
}

// --- valors fora de lloc
function netejaValors(recs, log) {
  let fc = 0, pot = 0, cad = 0, alt = 0, vel = 0;
  for (const m of recs) {
    const h = X.val(m, 3); if (h !== null && (h < 25 || h > 240)) { X.posa(m, 3, T.uint8, null); fc++; }
    const p = X.val(m, 7); if (p !== null && p > 2500) { X.posa(m, 7, T.uint16, null); pot++; }
    const c = X.val(m, 4); if (c !== null && c > 220) { X.posa(m, 4, T.uint8, null); cad++; }
    const q = punt(m); if (q.v !== null && q.v > 40) { posaVel(m, null); vel++; }
  }
  // potència: punxes soles molt per sobre del que hi ha al voltant
  for (let i = 2; i < recs.length - 2; i++) {
    const p = X.val(recs[i], 7); if (p === null || p < 1200) continue;
    const v = [i - 2, i - 1, i + 1, i + 2].map(j => X.val(recs[j], 7) || 0).sort((a, b) => a - b);
    if (p > 3 * Math.max(200, (v[1] + v[2]) / 2)) { X.posa(recs[i], 7, T.uint16, null); pot++; }
  }
  // altitud: punts fora de rang o que salten de cop; els refem interpolant
  const P = recs.map(punt);
  const dolent = new Uint8Array(recs.length);
  let prev = -1;
  for (let i = 0; i < P.length; i++) {
    const a = P[i].alt; if (a === null) continue;
    if (a < -500 || a > 9000) { dolent[i] = 1; continue; }
    if (prev >= 0) {
      const dt = Math.max(1, P[i].t - P[prev].t), da = Math.abs(a - P[prev].alt);
      if (da > 40 && da / dt > 25) { dolent[i] = 1; continue; }
    }
    prev = i;
  }
  for (let i = 0; i < P.length; i++) {
    if (!dolent[i]) continue;
    let a = i - 1; while (a >= 0 && (dolent[a] || P[a].alt === null)) a--;
    let b = i + 1; while (b < P.length && (dolent[b] || P[b].alt === null)) b++;
    let v = null;
    if (a >= 0 && b < P.length) v = P[a].alt + (P[b].alt - P[a].alt) * ((P[i].t - P[a].t) / Math.max(1, P[b].t - P[a].t));
    else if (a >= 0) v = P[a].alt; else if (b < P.length) v = P[b].alt;
    posaAlt(recs[i], v); alt++;
  }
  if (fc) log('fc', fc); if (pot) log('pot', pot); if (cad) log('cad', cad); if (alt) log('alt', alt); if (vel) log('vel', vel);
}

// --- distància: si falta, la refem amb el GPS (o la velocitat); si torna a zero (fitxers units), la fem seguida
function refaDistancia(recs, log) {
  let P = recs.map(punt);
  // distàncies soles que salten (un bit canviat): es refan amb les del costat
  {
    const mal = sols(P.map(p => p.d), 500);
    for (const k of mal) X.posa(recs[k], 5, T.uint32, (P[k - 1].d + (P[k + 1].d - P[k - 1].d) * ((P[k].t - P[k - 1].t) / Math.max(1, P[k + 1].t - P[k - 1].t))) * 100);
    if (mal.length) { log('dist-punts', mal.length); P = recs.map(punt); }
  }
  const ambD = P.filter(p => p.d !== null).length, ambGps = P.filter(p => p.lat !== null).length, ambV = P.filter(p => p.v !== null).length;
  let reinicis = 0;
  if (ambD >= Math.max(10, ambGps * 0.5, ambV * 0.5)) {
    // la que hi ha és bona: només la fem seguida i omplim forats
    let off = 0, prev = null;
    for (let i = 0; i < P.length; i++) {
      let d = P[i].d;
      if (d === null) continue;
      if (prev !== null && d + off < prev - 50) { off = prev - d; reinicis++; }
      d += off;
      if (prev !== null && d < prev) d = prev;
      if (off) X.posa(recs[i], 5, T.uint32, d * 100);
      prev = d;
    }
    if (reinicis) log('distancia', reinicis, { com: 'seguida' });
    return;
  }
  if (!ambGps && !ambV) return;
  let d = 0, ant = null, antT = null;
  for (let i = 0; i < P.length; i++) {
    const p = P[i];
    if (ambGps >= ambV * 0.5 && p.lat !== null) { if (ant) d += dist(ant.lat, ant.lon, p.lat, p.lon); ant = p; }
    else if (p.v !== null && antT !== null) d += p.v * Math.min(10, p.t - antT);
    antT = p.t;
    X.posa(recs[i], 5, T.uint32, d * 100);
  }
  log('distancia', recs.length, { com: ambGps >= ambV * 0.5 ? 'gps' : 'velocitat' });
}

// --- resum d'una volta o de la sessió a partir dels punts
function resum(g, recs, esport, subesport, index, nVoltes) {
  const P = recs.map(punt);
  const t0 = P[0].t, t1 = P[P.length - 1].t;
  let mov = 0, pujada = 0, baixada = 0, altRef = null;
  const ac = { fc: [0, 0, 0], cad: [0, 0, 0], pot: [0, 0, 0], v: [0, 0, 0], temp: [0, 0, -1e9] };
  let pot30 = [], np4 = 0, npN = 0, treball = 0;
  for (let i = 0; i < P.length; i++) {
    const p = P[i], dt = i ? Math.min(10, p.t - P[i - 1].t) : 1;
    if (i && p.t - P[i - 1].t <= 10) mov += p.t - P[i - 1].t;
    for (const k of ['fc', 'cad', 'pot', 'v', 'temp']) {
      const v = p[k]; if (v === null) continue;
      if (k === 'cad' && v === 0) continue;
      ac[k][0] += v * dt; ac[k][1] += dt; if (v > ac[k][2]) ac[k][2] = v;
    }
    if (p.pot !== null) {
      treball += p.pot * dt;
      for (let s = 0; s < dt; s++) { pot30.push(p.pot); if (pot30.length > 30) pot30.shift(); if (pot30.length === 30) { const m = pot30.reduce((a, b) => a + b, 0) / 30; np4 += m ** 4; npN++; } }
    }
    if (p.alt !== null) {
      if (altRef === null) altRef = p.alt;
      else if (p.alt - altRef >= 3) { pujada += p.alt - altRef; altRef = p.alt; }
      else if (altRef - p.alt >= 3) { baixada += altRef - p.alt; altRef = p.alt; }
    }
  }
  const mitj = k => ac[k][1] ? ac[k][0] / ac[k][1] : null, max = k => ac[k][1] ? ac[k][2] : null;
  const dIni = P.find(p => p.d !== null), dFi = [...P].reverse().find(p => p.d !== null);
  const distancia = dIni && dFi ? dFi.d - (g === M.lap ? dIni.d : 0) : null;
  const primerGps = P.find(p => p.lat !== null), darrerGps = [...P].reverse().find(p => p.lat !== null);
  const vMitj = distancia !== null && mov > 0 ? distancia / mov : mitj('v');
  const np = npN ? Math.pow(np4 / npN, 0.25) : null;
  const sc = v => v === null ? null : v;
  const C = [
    [253, T.uint32, t1], [254, T.uint16, index || 0], [0, T.enum, g === M.lap ? 9 : 8], [1, T.enum, 1], [2, T.uint32, t0],
    [3, T.sint32, primerGps ? primerGps.lat / X.semi : null], [4, T.sint32, primerGps ? primerGps.lon / X.semi : null],
    [7, T.uint32, (t1 - t0) * 1000], [8, T.uint32, mov * 1000], [9, T.uint32, distancia === null ? null : distancia * 100]
  ];
  if (g === M.lap) {
    C.push([5, T.sint32, darrerGps ? darrerGps.lat / X.semi : null], [6, T.sint32, darrerGps ? darrerGps.lon / X.semi : null],
      [11, T.uint16, treball ? treball / 1000 : null],
      [13, T.uint16, vMitj === null ? null : vMitj * 1000], [14, T.uint16, sc(max('v')) === null ? null : max('v') * 1000],
      [15, T.uint8, mitj('fc')], [16, T.uint8, max('fc')], [17, T.uint8, mitj('cad')], [18, T.uint8, max('cad')],
      [19, T.uint16, mitj('pot')], [20, T.uint16, max('pot')], [21, T.uint16, pujada], [22, T.uint16, baixada],
      [24, T.enum, 7], [25, T.enum, esport === null ? 2 : esport], [39, T.enum, subesport], [33, T.uint16, np], [50, T.sint8, mitj('temp')]);
  } else {
    C.push([5, T.enum, esport === null ? 2 : esport], [6, T.enum, subesport === null ? 0 : subesport],
      [11, T.uint16, treball ? treball / 1000 : null],
      [14, T.uint16, vMitj === null ? null : vMitj * 1000], [15, T.uint16, max('v') === null ? null : max('v') * 1000],
      [16, T.uint8, mitj('fc')], [17, T.uint8, max('fc')], [18, T.uint8, mitj('cad')], [19, T.uint8, max('cad')],
      [20, T.uint16, mitj('pot')], [21, T.uint16, max('pot')], [22, T.uint16, pujada], [23, T.uint16, baixada],
      [25, T.uint16, 0], [26, T.uint16, nVoltes || 1], [28, T.enum, 0], [34, T.uint16, np], [57, T.sint8, mitj('temp')]);
  }
  return X.nouMsg(g, C);
}

// ------------------------------------------------------------------ GPX (per si algú el vol en aquest format)
function gpx(msgs, nom) {
  const recs = msgs.filter(m => m.g === M.record).map(punt).filter(p => p.t !== null);
  const esc = s => String(s).replace(/[<&>"]/g, c => ({ '<': '&lt;', '&': '&amp;', '>': '&gt;', '"': '&quot;' })[c]);
  let s = '<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Xoriguer FIT" xmlns="http://www.topografix.com/GPX/1/1" xmlns:gpxtpx="http://www.garmin.com/xmlschemas/TrackPointExtension/v1" xmlns:pwr="http://www.garmin.com/xmlschemas/PowerExtension/v1">\n';
  s += '<trk><name>' + esc(nom || 'Xoriguer FIT') + '</name><trkseg>\n';
  for (const p of recs) {
    if (p.lat === null) continue;
    s += '<trkpt lat="' + p.lat.toFixed(7) + '" lon="' + p.lon.toFixed(7) + '">';
    if (p.alt !== null) s += '<ele>' + p.alt.toFixed(1) + '</ele>';
    s += '<time>' + X.dataJS(p.t).toISOString().replace('.000', '') + '</time>';
    if (p.fc !== null || p.cad !== null || p.pot !== null || p.temp !== null) {
      s += '<extensions>';
      if (p.pot !== null) s += '<power>' + p.pot + '</power>';
      if (p.fc !== null || p.cad !== null || p.temp !== null) {
        s += '<gpxtpx:TrackPointExtension>';
        if (p.temp !== null) s += '<gpxtpx:atemp>' + p.temp + '</gpxtpx:atemp>';
        if (p.fc !== null) s += '<gpxtpx:hr>' + p.fc + '</gpxtpx:hr>';
        if (p.cad !== null) s += '<gpxtpx:cad>' + p.cad + '</gpxtpx:cad>';
        s += '</gpxtpx:TrackPointExtension>';
      }
      s += '</extensions>';
    }
    s += '</trkpt>\n';
  }
  return s + '</trkseg></trk>\n</gpx>\n';
}

// ------------------------------------------------------------------ CSV (per obrir-ho amb un full de càlcul)
function csv(msgs) {
  const recs = msgs.filter(m => m.g === M.record).map(punt).filter(p => p.t !== null);
  const f = (v, d) => (v === null || v === undefined ? '' : (+v).toFixed(d));
  let s = 'temps_utc,segons,latitud,longitud,altitud_m,distancia_m,velocitat_kmh,fc_ppm,cadencia_rpm,potencia_w,temperatura_c\n';
  const t0 = recs.length ? recs[0].t : 0;
  for (const p of recs) s += [X.dataJS(p.t).toISOString(), p.t - t0, f(p.lat, 7), f(p.lon, 7), f(p.alt, 1), f(p.d, 1), p.v === null ? '' : (p.v * 3.6).toFixed(2), f(p.fc, 0), f(p.cad, 0), f(p.pot, 0), f(p.temp, 0)].join(',') + '\n';
  return s;
}

G.XRepara = { csv, diagnostica, repara, punt, dist, gpx, OPC };
})(typeof window !== 'undefined' ? window : globalThis);
