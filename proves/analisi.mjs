import fs from 'fs'; import path from 'path';
globalThis.window = globalThis;
for (const f of ['fit.js', 'repara.js', 'analisi.js', 'colls.js']) (0, eval)(fs.readFileSync(path.join('js', f), 'utf8'));
const X = globalThis.XFit, A = globalThis.XAnalisi, RP = globalThis.XRepara;
const carpeta = 'D:/Projectes Xoriguer/EntrenaCamp/garmin_copia';
for (const nom of fs.readdirSync(carpeta)) {
  const u = new Uint8Array(fs.readFileSync(path.join(carpeta, nom)));
  const L = X.llegeix(u); L.nom = nom;
  const t0 = performance.now();
  const S = A.series(L.msgs);
  const corba = A.corbaPotencia(S);
  const sug = A.suggereix(S, corba);
  const cfg = Object.assign({ pes: 70 }, sug);
  const R = A.resum(S, cfg);
  const W = A.wbal(S, cfg.cp || 250, cfg.wp || 20000);
  const P = A.cercaPorts(S, cfg, globalThis.XColls);
  const Z = A.zones(S, cfg);
  console.log(nom, (performance.now() - t0).toFixed(0) + 'ms', 'te', JSON.stringify(S.te), 'km', (R.distancia / 1000).toFixed(1), 'D+', R.pujada.toFixed(0), 'mov', (R.moviment / 60).toFixed(0) + 'min', 'pot', R.potMitjana && R.potMitjana.toFixed(0), 'np', R.np && R.np.toFixed(0), 'fc', R.fcMitjana && R.fcMitjana.toFixed(0), 'sug', JSON.stringify(sug));
  console.log('   diag', JSON.stringify(RP.diagnostica([L]).map(d => d.c + (d.n ? ':' + d.n : ''))));
  for (const p of P) console.log('   port', p.cat, p.nom, (p.L / 1000).toFixed(2) + 'km', p.gain.toFixed(0) + 'm', p.gr.toFixed(1) + '%', 'max', p.grMax.toFixed(1), 'vam', p.vam.toFixed(0), 'km', (p.dIni / 1000).toFixed(1));
  if (Z.fc) console.log('   zones fc', Z.fc.map(z => Math.round(z.t / 60)).join(' '));
  const ses = L.msgs.find(m => m.g === 18);
  console.log('   sessio garmin: dist', X.val(ses, 9) / 100000, 'asc', X.val(ses, 22), 'timer', X.val(ses, 8) / 60000, 'fc', X.val(ses, 16));
}
