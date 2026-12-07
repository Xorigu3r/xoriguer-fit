// Proves dels altres formats: fa GPX, TCX, PWX, KML, CSV i HRM a partir d'una sortida real,
// els talla, els comprimeix (.gz, .zip) i comprova que se'n recuperen els punts i que surt un .fit net.
// Ús: node proves/formats.mjs      (deixa els fitxers a proves/formats/ per provar-los a la web)
import fs from 'fs'; import path from 'path'; import zlib from 'zlib'; import { fileURLToPath } from 'url';
const AQUI = path.dirname(fileURLToPath(import.meta.url));
globalThis.window = globalThis;
for (const f of ['fit.js', 'repara.js', 'analisi.js', 'formats.js']) (0, eval)(fs.readFileSync(path.join(AQUI, '..', 'js', f), 'utf8'));
const X = globalThis.XFit, RP = globalThis.XRepara, F = globalThis.XFormats, A = globalThis.XAnalisi;
const SORT = path.join(AQUI, 'formats'); fs.mkdirSync(SORT, { recursive: true });
let errors = 0;
const comprova = (ok, txt) => { console.log((ok ? '  ✓ ' : '  ✗ ') + txt); if (!ok) errors++; };

const font = 'D:/Projectes Xoriguer/EntrenaCamp/garmin_copia/2026-08-17-17-20-41.fit';
const L0 = X.llegeix(new Uint8Array(fs.readFileSync(font)));
const P = L0.msgs.filter(m => m.g === 20).map(RP.punt);
const N = P.length, D = P[N - 1].d;
const iso = p => X.dataJS(p.t).toISOString();
console.log('font:', N, 'punts,', (D / 1000).toFixed(1), 'km');

const txt = {};
txt.gpx = RP.gpx(L0.msgs, 'prova');
txt.tcx = '<?xml version="1.0"?>\n<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2" xmlns:ns3="http://www.garmin.com/xmlschemas/ActivityExtension/v2"><Activities><Activity Sport="Biking"><Id>' + iso(P[0]) + '</Id><Lap StartTime="' + iso(P[0]) + '"><Track>\n' +
  P.map(p => '<Trackpoint><Time>' + iso(p) + '</Time>' + (p.lat !== null ? '<Position><LatitudeDegrees>' + p.lat.toFixed(7) + '</LatitudeDegrees><LongitudeDegrees>' + p.lon.toFixed(7) + '</LongitudeDegrees></Position>' : '') +
    '<AltitudeMeters>' + p.alt + '</AltitudeMeters><DistanceMeters>' + p.d + '</DistanceMeters>' + (p.fc ? '<HeartRateBpm><Value>' + p.fc + '</Value></HeartRateBpm>' : '') + (p.cad !== null ? '<Cadence>' + p.cad + '</Cadence>' : '') +
    '<Extensions><ns3:TPX><ns3:Speed>' + p.v + '</ns3:Speed><ns3:Watts>' + (200 + (p.t % 50)) + '</ns3:Watts></ns3:TPX></Extensions></Trackpoint>').join('\n') + '\n</Track></Lap></Activity></Activities></TrainingCenterDatabase>\n';
txt.pwx = '<?xml version="1.0"?>\n<pwx xmlns="http://www.peaksware.com/PWX/1/0"><workout><sportType>Bike</sportType><time>' + iso(P[0]) + '</time>\n' +
  P.map(p => '<sample><timeoffset>' + (p.t - P[0].t) + '</timeoffset><hr>' + p.fc + '</hr><spd>' + p.v + '</spd><pwr>210</pwr><dist>' + p.d + '</dist>' + (p.lat !== null ? '<lat>' + p.lat + '</lat><lon>' + p.lon + '</lon>' : '') + '<alt>' + p.alt + '</alt></sample>').join('\n') + '\n</workout></pwx>\n';
txt.kml = '<?xml version="1.0"?>\n<kml xmlns="http://www.opengis.net/kml/2.2" xmlns:gx="http://www.google.com/kml/ext/2.2"><Document><Placemark><gx:Track>\n' +
  P.filter(p => p.lat !== null).map(p => '<when>' + iso(p) + '</when>').join('\n') + '\n' + P.filter(p => p.lat !== null).map(p => '<gx:coord>' + p.lon + ' ' + p.lat + ' ' + p.alt + '</gx:coord>').join('\n') + '\n</gx:Track></Placemark></Document></kml>\n';
txt.csv = 'secs;Lat;Lon;Altitude (m);HR;Watts;Cadence;Speed (km/h);Distance (km)\n' +
  P.map(p => [p.t - P[0].t, p.lat ?? '', p.lon ?? '', p.alt, p.fc ?? '', 220, p.cad ?? '', (p.v * 3.6).toFixed(2), (p.d / 1000).toFixed(3)].join(';').replace(/\./g, ',')).join('\n') + '\n';
txt.hrm = '[Params]\nVersion=106\nSMode=111000000\nDate=20260817\nStartTime=17:20:41.0\nInterval=1\n\n[HRData]\n' +
  Array.from({ length: 3600 }, (_, i) => [130 + (i % 20), 250 + (i % 30), 85, 300 + Math.round(i / 30)].join('\t')).join('\n') + '\n';

function prova(nom, u, minPunts, extra) {
  return F.obre(nom, u, 0).then(r => {
    const L = r.map(x => x.L);
    const pts = L.reduce((a, l) => a + l.msgs.filter(m => m.g === 20).length, 0);
    const rep = RP.repara(L);
    const out = X.escriu(rep.msgs), p = X.llegeix(out, { estricte: true });
    const S = A.series(rep.msgs), R = A.resum(S, {});
    comprova(pts >= minPunts && !p.problemes.length && p.info.crcFitxer.ok && p.msgs.some(m => m.g === 18),
      nom + ': ' + pts + ' punts (≥ ' + minPunts + '), ' + (R.distancia / 1000).toFixed(1) + ' km, .fit net' + (extra ? ' · ' + extra(L, S) : '') + ' · ' + JSON.stringify(L.flatMap(l => l.problemes.map(q => q.c))));
    return { L, S, R };
  });
}

const enc = s => new TextEncoder().encode(s);
for (const f of ['gpx', 'tcx', 'pwx', 'kml', 'csv', 'hrm']) {
  const u = enc(txt[f]); fs.writeFileSync(path.join(SORT, 'prova.' + f), u);
  const min = f === 'hrm' ? 3600 : f === 'kml' || f === 'gpx' ? P.filter(p => p.lat !== null).length - 2 : N;
  await prova('prova.' + f, u, min, (L, S) => 'te ' + Object.keys(S.te).filter(k => S.te[k]).join(','));
  // tallat a mig fitxer (el final es perd, la resta s'ha de llegir)
  const t = u.subarray(0, Math.floor(u.length * 0.55)); fs.writeFileSync(path.join(SORT, 'tallat.' + f), t);
  await prova('tallat.' + f, t, f === 'kml' ? Math.floor(min * 0.25) : Math.floor(min * 0.45)); // al KML les hores i les coordenades van en dues llistes
}
// comprimits
const fitU = new Uint8Array(fs.readFileSync(font));
const gz = zlib.gzipSync(fitU); fs.writeFileSync(path.join(SORT, 'prova.fit.gz'), gz);
await prova('prova.fit.gz', new Uint8Array(gz), N);
const gzT = gz.subarray(0, Math.floor(gz.length * 0.6)); fs.writeFileSync(path.join(SORT, 'tallat.fit.gz'), gzT);
await prova('tallat.fit.gz', new Uint8Array(gzT), N * 0.4);
const gpxGz = zlib.gzipSync(enc(txt.gpx)); fs.writeFileSync(path.join(SORT, 'prova.gpx.gz'), gpxGz);
await prova('prova.gpx.gz', new Uint8Array(gpxGz), N * 0.9);

function zip(entrades) {
  const parts = [], cd = []; let off = 0;
  for (const [nom, dades] of entrades) {
    const c = zlib.deflateRawSync(dades), n = Buffer.from(nom), crc = zlib.crc32(dades);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(8, 8); h.writeUInt32LE(crc, 14); h.writeUInt32LE(c.length, 18); h.writeUInt32LE(dades.length, 22); h.writeUInt16LE(n.length, 26);
    const d = Buffer.alloc(46); d.writeUInt32LE(0x02014b50, 0); d.writeUInt16LE(20, 6); d.writeUInt16LE(8, 10); d.writeUInt32LE(crc, 16); d.writeUInt32LE(c.length, 20); d.writeUInt32LE(dades.length, 24); d.writeUInt16LE(n.length, 28); d.writeUInt32LE(off, 42);
    parts.push(h, n, c); cd.push(d, n); off += 30 + n.length + c.length;
  }
  const cdb = Buffer.concat(cd), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(entrades.length, 8); e.writeUInt16LE(entrades.length, 10); e.writeUInt32LE(cdb.length, 12); e.writeUInt32LE(off, 16);
  return new Uint8Array(Buffer.concat([...parts, cdb, e]));
}
const z = zip([['activities/sortida.fit', fitU], ['activities/sortida2.gpx.gz', gpxGz], ['llegeix.txt', enc('hola')]]);
fs.writeFileSync(path.join(SORT, 'prova.zip'), z);
{ const r = await F.obre('prova.zip', z, 0); comprova(r.length === 2 && r[0].L.msgs.filter(m => m.g === 20).length === N, 'prova.zip: ' + r.map(x => x.nom + ' (' + x.L.info.format + ')').join(', ')); }
const zT = z.subarray(0, Math.floor(z.length * 0.5)); fs.writeFileSync(path.join(SORT, 'tallat.zip'), zT);
{ const r = await F.obre('tallat.zip', zT, 0); const n = r.reduce((a, x) => a + x.L.msgs.filter(m => m.g === 20).length, 0); comprova(n > N * 0.3, 'tallat.zip (sense directori central): ' + n + ' punts recuperats · ' + JSON.stringify(r.flatMap(x => x.L.problemes.map(q => q.c)).slice(0, 4))); }
// el detector no confon els .fit normals
{ const r = await F.obre('sense-extensio', fitU, 0); comprova(r[0].L.info.format === 'fit' && r[0].L.msgs.filter(m => m.g === 20).length === N, 'un .fit sense extensió es detecta com a FIT'); }
// GPX sense hores (ruta de planificador)
{ const g = txt.gpx.replace(/<time>[^<]*<\/time>/g, ''); await prova('ruta.gpx', enc(g), N * 0.9, (L, S) => 'durada ' + (S.t[S.n - 1] / 3600).toFixed(1) + ' h'); }

console.log('\n' + (errors ? '✗ ' + errors + ' errors' : '✓ tot bé'));
process.exit(errors ? 1 : 0);
