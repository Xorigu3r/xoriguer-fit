import fs from 'fs'; import path from 'path';
globalThis.window = globalThis;
for (const f of ['fit.js', 'repara.js']) (0, eval)(fs.readFileSync(path.join('js', f), 'utf8'));
const X = globalThis.XFit, RP = globalThis.XRepara;
for (const f of process.argv.slice(2)) {
  const u = new Uint8Array(fs.readFileSync(f));
  const L = X.llegeix(u);
  console.log(path.basename(f), 'msgs', L.msgs.length, 'recs', L.msgs.filter(m => m.g === 20).length, 'saltats', L.info.bytesSaltats);
  console.log('  probl', JSON.stringify(L.problemes.slice(0, 12)));
  const r = RP.repara([L]);
  const out = X.escriu(r.msgs); const p = X.llegeix(out, { estricte: true });
  console.log('  sortida probl', JSON.stringify(p.problemes), 'recs', p.msgs.filter(m => m.g === 20).length);
}
