// Proves de Xoriguer FIT: fa malbé fitxers reals de moltes maneres i comprova que es recuperen.
// Ús: node proves/prova.mjs [carpeta amb .fit]
// Deixa els fitxers fets malbé a proves/malmesos/ (per provar-los també a la web).
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const AQUI = path.dirname(fileURLToPath(import.meta.url));
globalThis.window = globalThis;
for (const f of ['fit.js', 'repara.js', 'analisi.js']) (0, eval)(fs.readFileSync(path.join(AQUI, '..', 'js', f), 'utf8'));
const X = globalThis.XFit, RP = globalThis.XRepara, A = globalThis.XAnalisi, T = X.T;
const carpeta = process.argv[2] || 'D:/Projectes Xoriguer/EntrenaCamp/garmin_copia';
const SORT = path.join(AQUI, 'malmesos'); fs.mkdirSync(SORT, { recursive: true });

let errors = 0;
const comprova = (ok, txt) => { console.log((ok ? '  ✓ ' : '  ✗ ') + txt); if (!ok) errors++; };
let llavor = 7; const atzar = () => (llavor = (llavor * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;

function repara(entrades, opc) {
  const L = entrades.map((u, i) => Object.assign(X.llegeix(u, { fx: i }), { nom: 'f' + i }));
  const diag = RP.diagnostica(L);
  const r = RP.repara(L, opc);
  const out = X.escriu(r.msgs);
  const prova = X.llegeix(out, { estricte: true });
  const recs = prova.msgs.filter(m => m.g === 20);
  return { L, diag, r, out, prova, recs };
}
function netaOk(res, minPunts, txt) {
  comprova(!res.prova.problemes.length && res.prova.info.crcFitxer.ok, txt + ': el fitxer reparat es llegeix net en mode estricte');
  comprova(res.recs.length >= minPunts, txt + ': punts ' + res.recs.length + ' ≥ ' + minPunts);
  const cnt = g => res.prova.msgs.filter(m => m.g === g).length;
  comprova(cnt(0) === 1 && res.prova.msgs[0].g === 0, txt + ': un sol file_id al davant');
  comprova(cnt(18) >= 1 && cnt(34) === 1 && cnt(19) >= 1, txt + ': té sessió, volta i activitat');
  // hores en ordre
  let ordre = true; for (let i = 1; i < res.recs.length; i++) if (X.ts(res.recs[i]) <= X.ts(res.recs[i - 1])) { ordre = false; break; }
  comprova(ordre, txt + ': punts en ordre d\'hora i sense repetits');
}

const fitxers = fs.readdirSync(carpeta).filter(f => /\.fit$/i.test(f)).slice(0, 3);
for (const nom of fitxers) {
  const u = new Uint8Array(fs.readFileSync(path.join(carpeta, nom)));
  const base = X.llegeix(u, { estricte: true });
  const n = base.msgs.filter(m => m.g === 20).length;
  const desa = (suf, b) => fs.writeFileSync(path.join(SORT, nom.replace('.fit', '') + '_' + suf + '.fit'), b);
  console.log('\n■ ' + nom + ' (' + n + ' punts)');

  // 0. sense canvis
  { const r = repara([u]); netaOk(r, n, 'intacte'); comprova(r.recs.length === n, 'intacte: no es perd cap punt'); }

  // 1. tallat al 60 % (la capçalera diu més del que hi ha)
  { const b = u.slice(0, Math.floor(u.length * 0.6)); desa('tallat', b); const r = repara([b]);
    netaOk(r, n * 0.55, 'tallat'); comprova(r.diag.some(d => d.c === 'mida-gran'), 'tallat: detecta la mida'); }

  // 2. aparell apagat: mida 0 a la capçalera, sense CRC i sense els missatges del final
  { const fi = base.msgs.find(m => m.g === 19 || m.g === 18).p; const b = u.slice(0, fi); b[4] = b[5] = b[6] = b[7] = 0; b[12] = b[13] = 0; desa('apagat', b);
    const r = repara([b]); netaOk(r, n - 2, 'apagat'); comprova(r.diag.some(d => d.c === 'sense-sessio'), 'apagat: veu que falta la sessió'); }

  // 3. brossa enmig (500 bytes a l'atzar)
  { const p = Math.floor(u.length * 0.4); const brossa = new Uint8Array(500).map(() => Math.floor(atzar() * 256));
    const b = new Uint8Array(u.length + 500); b.set(u.subarray(0, p)); b.set(brossa, p); b.set(u.subarray(p), p + 500); desa('brossa', b);
    const r = repara([b]); netaOk(r, n - 30, 'brossa'); comprova(r.diag.some(d => d.c === 'corrupte'), 'brossa: detecta el tros corromput'); }

  // 4. bloc de zeros (2 KB esborrats, típic de memòria malmesa)
  { const b = u.slice(); const p = Math.floor(u.length * 0.5); b.fill(0, p, p + 2048); desa('zeros', b);
    const r = repara([b]); netaOk(r, n - 120, 'zeros'); }

  // 5. bytes canviats a l'atzar per tot el fitxer (1 de cada 2000)
  { const b = u.slice(); for (let i = 20; i < b.length - 2; i++) if (atzar() < 0.0005) b[i] ^= 1 << Math.floor(atzar() * 8); desa('bits', b);
    const r = repara([b]); netaOk(r, n * 0.8, 'bits canviats'); }

  // 6. partit en dos fitxers
  { const recs = base.msgs.filter(m => m.g === 20); const mig = X.ts(recs[Math.floor(recs.length / 2)]);
    const a = [], c = [];
    for (const m of base.msgs) { const t = X.ts(m); if (m.g === 18 || m.g === 19 || m.g === 34) continue; if (m.g === 20 && t >= mig) c.push(m); else a.push(m); }
    // el segon fitxer torna a començar la distància a 0
    const d0 = X.val(c[0], 5);
    const c2 = [base.msgs[0]].concat(c.map(m => { const k = X.copiaMsg(m); const d = X.val(k, 5); if (d !== null) X.posa(k, 5, T.uint32, d - d0); return k; }));
    const fa = X.escriu(a), fc = X.escriu(c2); desa('part1', fa); desa('part2', fc);
    const r = repara([fa, fc]); netaOk(r, n, 'unió');
    const dist = X.val(r.prova.msgs.find(m => m.g === 18), 9) / 100, dOrig = X.val(base.msgs.find(m => m.g === 18), 9) / 100;
    comprova(Math.abs(dist - dOrig) < dOrig * 0.01, 'unió: distància ' + dist.toFixed(0) + ' m ≈ ' + dOrig.toFixed(0) + ' m'); }

  // 7. hora del rellotge intern als primers 200 punts (abans d'agafar el GPS)
  { const ms = base.msgs.map(m => X.copiaMsg(m)); const recs = ms.filter(m => m.g === 20); const t200 = X.ts(recs[200]);
    let k = 0; for (const m of ms) { if (m.g !== 20 || k >= 200) continue; X.posa(m, 253, T.uint32, X.ts(m) - t200 + 50000); k++; }
    const b = X.escriu(ms); desa('hora', b);
    const r = repara([b]); netaOk(r, n, 'hora'); comprova(r.diag.some(d => d.c === 'temps-rellotge'), 'hora: detecta el rellotge intern');
    const t0 = X.ts(r.recs[0]), torig = X.ts(base.msgs.filter(m => m.g === 20)[0]);
    comprova(Math.abs(t0 - torig) < 3600, 'hora: la sortida comença a l\'hora bona (' + (t0 - torig) + ' s de diferència)'); }

  // 8. salts del GPS i valors impossibles
  { const ms = base.msgs.map(m => X.copiaMsg(m)); const recs = ms.filter(m => m.g === 20);
    for (let i = 100; i < recs.length; i += 150) { X.posa(recs[i], 0, T.sint32, X.val(recs[i], 0) + 20000000); X.posa(recs[i + 1], 3, T.uint8, 250); }
    const b = X.escriu(ms); desa('gps', b);
    const r = repara([b]); netaOk(r, n, 'gps'); comprova(r.r.registre.some(x => x.c === 'gps') && r.r.registre.some(x => x.c === 'fc'), 'gps: treu els salts i les pulsacions impossibles'); }
}

// ------------------------------------------------------------------ sortida sintètica amb potència per un coll conegut
console.log('\n■ sortida sintètica amb potència');
{
  // pugem el coll de la Creu de Bendiners? N'agafem un de la base: un 1a categoria aproximat
  const q = JSON.parse(fs.readFileSync(path.join(AQUI, '..', 'colls', '42_1.json'), 'utf8'));
  const coll = q.filter(c => c[1] > 8 && c[3] > 5).sort((a, b) => b[2] - a[2])[0];
  console.log('  coll triat:', coll[0], coll[1] + ' km', coll[2] + ' m', coll[3] + ' %');
  const msgs = [X.nouMsg(0, [[0, T.enum, 4], [1, T.uint16, 1], [2, T.uint16, 1], [4, T.uint32, 1100000000]])];
  let t = 1100000000, d = 0, h = 600;
  const pla = 10000, Lc = coll[1] * 1000;
  const total = pla + Lc + 5000;
  const lat0 = coll[4] - 0.09, lon0 = coll[5];
  while (d < total) {
    let la, lo, gr;
    if (d < pla) { const f = d / pla; la = lat0 + (coll[4] - lat0) * f; lo = lon0; gr = 0; }
    else if (d < pla + Lc) { const f = (d - pla) / Lc; la = coll[4] + (coll[6] - coll[4]) * f; lo = coll[5] + (coll[7] - coll[5]) * f; gr = coll[2] / Lc * (1 + 0.5 * Math.sin(f * 20)); }
    else { const f = (d - pla - Lc) / 5000; la = coll[6] + 0.03 * f; lo = coll[7]; gr = -0.06; }
    const enPort = d >= pla && d < pla + Lc;
    let p = enPort ? 290 + 40 * Math.sin(t / 60) : 180 + 30 * Math.sin(t / 30);
    if (!enPort && d < pla && (Math.floor(t / 120) % 5 === 0)) p = 450; // sèries curtes al pla
    const v = enPort ? 3.4 : gr < 0 ? 13 : 9;
    msgs.push(X.nouMsg(20, [[253, T.uint32, t], [0, T.sint32, la / X.semi], [1, T.sint32, lo / X.semi], [78, T.uint32, (h + 500) * 5], [5, T.uint32, d * 100],
      [73, T.uint32, v * 1000], [3, T.uint8, 120 + p / 5], [4, T.uint8, 88], [7, T.uint16, p]]));
    t += 1; d += v; h += gr * v;
  }
  const b = X.escriu(msgs); fs.writeFileSync(path.join(SORT, 'sintetica_potencia.fit'), b);
  const r = repara([b]);
  netaOk(r, msgs.length - 1, 'sintètica');
  const S = A.series(r.r.msgs), corba = A.corbaPotencia(S), est = A.estimaCP(corba);
  const W = A.wbal(S, 280, 20000), Wi = A.wbal(S, 280, 20000, 'integral');
  const P = A.cercaPorts(S, { pes: 70 }, q);
  console.log('  CP/W′ estimats:', JSON.stringify(est), '· W′bal mínim', (W.min.v / 1000).toFixed(1), 'kJ (integral', (Wi.min.v / 1000).toFixed(1), 'kJ, τ', Wi.tau.toFixed(0) + ' s)');
  for (const p of P) console.log('  port:', p.cat, p.nom, (p.L / 1000).toFixed(1) + ' km', p.gain.toFixed(0) + ' m', p.gr.toFixed(1) + ' %', 'VAM', p.vam.toFixed(0));
  comprova(P.length >= 1 && P.some(p => p.nom === coll[0]), 'troba el port i li posa el nom «' + coll[0] + '»');
  const W2 = A.wbal(S, 330, 20000);
  comprova(W2.min.v < 15000 && W2.min.v > 0, 'el W′bal baixa amb els esforços (CP 330: mínim ' + (W2.min.v / 1000).toFixed(1) + ' kJ)');
  // W′bal diferencial: amb potència constant per sota de CP s'ha de recuperar del tot
  const Sx = { u: { pot: new Float32Array(600).fill(400).map((v, i) => i < 60 ? 400 : 100) } };
  const Wx = A.wbal(Sx, 300, 20000);
  comprova(Math.abs(Wx.w[59] - (20000 - 60 * 100)) < 1, 'W′bal: 60 s a 100 W per sobre de CP gasten 6 kJ');
  comprova(Wx.w[599] > 19000, 'W′bal: es recupera a sota de CP (' + Wx.w[599].toFixed(0) + ' J)');
}
console.log('\n' + (errors ? '✗ ' + errors + ' errors' : '✓ tot bé'));
process.exit(errors ? 1 : 0);
