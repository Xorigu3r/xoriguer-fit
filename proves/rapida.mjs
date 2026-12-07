import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const dir = path.dirname(fileURLToPath(import.meta.url));
for (const f of ['fit.js']) (0, eval)(fs.readFileSync(path.join(dir, '..', 'js', f), 'utf8'));
const X = globalThis.XFit;
const carpeta = 'D:/Projectes Xoriguer/EntrenaCamp/garmin_copia';
for (const nom of fs.readdirSync(carpeta)) {
  const u = new Uint8Array(fs.readFileSync(path.join(carpeta, nom)));
  let t0 = performance.now();
  const r = X.llegeix(u, { estricte: true });
  const t1 = performance.now();
  const comp = {}; for (const m of r.msgs) comp[X.NOMS_MSG[m.g] || m.g] = (comp[X.NOMS_MSG[m.g] || m.g] || 0) + 1;
  const out = X.escriu(r.msgs);
  const r2 = X.llegeix(out, { estricte: true });
  const igual = r2.msgs.length === r.msgs.length;
  console.log(nom, u.length, 'msgs', r.msgs.length, (t1 - t0).toFixed(0) + 'ms', 'crc', r.info.crcFitxer.ok, 'probl', JSON.stringify(r.problemes), 'ct', r.info.tempsComprimit, 'dev', r.info.desenvolupador, '-> reescrit', out.length, igual, JSON.stringify(r2.problemes), r2.info.crcFitxer.ok);
  console.log('  ', JSON.stringify(comp));
}
