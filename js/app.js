// XORIGUER FIT · interfície
'use strict';
(function () {
const VERSIO = '1.2.2';
const X = window.XFit, RP = window.XRepara, A = window.XAnalisi, GR = window.XGraf;
const $ = s => document.querySelector(s);
const L = window.XFIT_IDIOMA.L;
const nf = (v, d) => v === null || v === undefined || !isFinite(v) ? '—' : new Intl.NumberFormat(L, { maximumFractionDigits: d || 0, minimumFractionDigits: d || 0 }).format(v);
const CLAU = 'xoriguer-fit-ajustos';

const E = { fitxers: [], diag: [], rep: null, S: null, eix: 't', ajustos: {}, estimats: {}, colls: null };
try { E.ajustos = JSON.parse(localStorage.getItem(CLAU) || '{}') || {}; } catch (e) { E.ajustos = {}; }
$('#versio').textContent = VERSIO;

// ------------------------------------------------------------------ utilitats
function durada(s, ambSegons) {
  if (s === null || !isFinite(s)) return '—';
  s = Math.round(s);
  const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), q = s % 60;
  if (h) return h + ':' + String(m).padStart(2, '0') + (ambSegons ? ':' + String(q).padStart(2, '0') : '');
  return m + ':' + String(q).padStart(2, '0');
}
function duradaCurta(s) {
  if (s < 60) return s + ' s';
  if (s < 3600) return (s % 60 ? nf(s / 60, 1) : s / 60) + ' min';
  return (s % 3600 ? nf(s / 3600, 1) : s / 3600) + ' h';
}
function avis(t) { const a = $('#avis'); a.textContent = t; a.hidden = false; clearTimeout(avis.t); avis.t = setTimeout(() => { a.hidden = true; }, 3200); }
function baixa(dades, nom, tipus) {
  const url = URL.createObjectURL(new Blob([dades], { type: tipus }));
  const a = document.createElement('a'); a.href = url; a.download = nom; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
function el(tag, attrs, ...fills) {
  const e = document.createElement(tag);
  for (const k in attrs || {}) { if (k === 'class') e.className = attrs[k]; else if (k === 'html') e.innerHTML = attrs[k]; else if (k.startsWith('on')) e[k] = attrs[k]; else if (k === 'style') e.style.cssText = attrs[k]; else e.setAttribute(k, attrs[k]); }
  for (const f of fills) if (f !== null && f !== undefined) e.append(f);
  return e;
}
// icona del joc SVG de l'index.html (<symbol id="i-...">)
function ic(nom, cls) {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), u = document.createElementNS(NS, 'use');
  s.setAttribute('class', 'ic' + (cls ? ' ' + cls : '')); s.setAttribute('aria-hidden', 'true');
  u.setAttribute('href', '#i-' + nom); s.append(u); return s;
}
const esc = s => String(s).replace(/[<&>"]/g, c => ({ '<': '&lt;', '&': '&amp;', '>': '&gt;', '"': '&quot;' })[c]);

// ------------------------------------------------------------------ pestanyes
function mostra(v) {
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  document.querySelectorAll('.vista').forEach(s => s.classList.toggle('on', s.id === 'v-' + v));
  requestAnimationFrame(redibuixa);
  window.scrollTo({ top: 0 });
}
document.querySelectorAll('#nav button').forEach(b => b.onclick = () => mostra(b.dataset.v));

// ------------------------------------------------------------------ obrir fitxers
const deixa = $('#deixa'), tria = $('#tria');
tria.onchange = () => { carrega([...tria.files]); tria.value = ''; };
['dragenter', 'dragover'].forEach(t => document.addEventListener(t, e => { e.preventDefault(); deixa.classList.add('sobre'); }));
['dragleave', 'drop'].forEach(t => document.addEventListener(t, e => { e.preventDefault(); if (t === 'drop' || !e.relatedTarget) deixa.classList.remove('sobre'); }));
document.addEventListener('drop', e => { const f = [...(e.dataTransfer?.files || [])]; if (f.length) { mostra('repara'); carrega(f); } });

async function carrega(llista) {
  for (const f of llista) {
    try {
      const u = new Uint8Array(await f.arrayBuffer());
      let obert = await window.XFormats.obre(f.name, u, E.fitxers.length);
      if (obert.length > 1) obert = await triaDeZip(f.name, obert);
      if (!obert.length) avis(T('No hi ha cap sortida dins de {f}', { f: f.name }));
      for (const o of obert) afegeix(o);
    } catch (err) {
      console.error(err);
      avis(T('No s\'ha pogut llegir {f}', { f: f.name }));
    }
  }
  // en ordre d'hora, per unir-los bé
  E.fitxers.sort((a, b) => (a.t0 ?? Infinity) - (b.t0 ?? Infinity));
  E.fitxers.forEach((f, i) => f.L.msgs.forEach(m => { m.fx = i; }));
  refesTot();
}
function afegeix(o) {
  const lectura = o.L;
  const recs = lectura.msgs.filter(m => m.g === X.MSG.record);
  // hora d'inici i final sense fer cas dels punts sols amb l'hora boja
  const tt = recs.map(m => X.ts(m)).filter(t => t !== null && t >= X.MIN_TS).sort((a, b) => a - b);
  let a = 0, b = tt.length - 1;
  const marge = Math.max(2, tt.length * 0.01);
  while (a < marge && a + 1 < tt.length && tt[a + 1] - tt[a] > 3600) a++;
  while (tt.length - 1 - b < marge && b > 0 && tt[b] - tt[b - 1] > 3600) b--;
  const t0 = tt.length ? tt[a] : null, t1 = tt.length ? tt[b] : null;
  E.fitxers.push({ nom: o.nom, mida: o.mida, L: lectura, punts: recs.length, t0, t1, format: (lectura.info.format || 'fit').toUpperCase() });
}
// un .zip amb moltes sortides (per exemple, l'exportació de Strava): es tria quines s'obren
function triaDeZip(nom, llista) {
  if (llista.length <= 3) return Promise.resolve(llista);
  return new Promise(resol => {
    const caixes = llista.map(o => el('label', { class: 'check' }, el('input', { type: 'checkbox' }), el('span', {}, o.nom.split(' › ').pop(), el('small', {}, T('{n} punts', { n: nf(o.L.msgs.filter(m => m.g === X.MSG.record).length) })))));
    const fons = el('div', { class: 'modal' }, el('div', { class: 'modal-caixa' },
      el('h3', {}, T('{f} té {n} sortides', { f: nom, n: llista.length })),
      el('p', { class: 'ajuda' }, T('Marca les que vols obrir. Si en marques més d\'una, s\'uniran.')),
      el('div', { class: 'llista-zip' }, ...caixes),
      el('div', { class: 'botons' },
        el('button', { class: 'b', onclick: () => { fons.remove(); resol(llista.filter((o, i) => caixes[i].querySelector('input').checked)); } }, T('Obre')),
        el('button', { class: 'b sec', onclick: () => { fons.remove(); resol([]); } }, T('Cancel·la')))));
    caixes[0].querySelector('input').checked = true;
    document.body.append(fons);
  });
}

function refesTot() {
  const hi = E.fitxers.length > 0;
  $('#repara-res').hidden = !hi;
  $('#repara-ajuda').hidden = hi;
  deixa.classList.toggle('petita', hi);
  deixa.querySelector('b').textContent = hi ? T('Afegeix un altre fitxer') : T('Deixa aquí el fitxer de la sortida');
  $('#registre').hidden = true;
  if (!hi) { E.rep = null; E.S = null; pintaAnalisi(); return; }
  E.diag = RP.diagnostica(E.fitxers.map(f => f.L));
  pintaFitxers(); pintaDiagnosi();
  reparaAra();
}

// ------------------------------------------------------------------ targetes dels fitxers
function pintaFitxers() {
  const c = $('#fitxers'); c.replaceChildren();
  E.fitxers.forEach((f, i) => {
    const greus = E.diag.filter(d => d.fx === i && GREUS.has(d.c)).length, tots = E.diag.filter(d => d.fx === i).length;
    const [estat, color] = f.punts < 10 ? [T('Molt malmès'), '#e5484d'] : greus ? [T('Reparable'), '#FFA82E'] : tots ? [T('Correcte, amb detalls'), '#f2c94c'] : [T('Correcte'), '#4cc38a'];
    const d = f.t0 !== null ? X.dataJS(f.t0) : null;
    c.append(el('div', { class: 'fitxer', style: '--c:' + color },
      el('button', { class: 'treu', title: T('Treu'), onclick: () => { E.fitxers.splice(i, 1); E.fitxers.forEach((g, j) => g.L.msgs.forEach(m => { m.fx = j; })); refesTot(); } }, ic('tanca')),
      el('b', {}, f.nom),
      el('small', {}, f.format + ' · ' + nf(f.mida / 1024, 0) + ' KB · ' + T('{n} punts recuperats', { n: nf(f.punts) })),
      d ? el('small', {}, d.toLocaleString(L, { dateStyle: 'medium', timeStyle: 'short' }) + ' · ' + durada(f.t1 - f.t0)) : null,
      el('span', { class: 'estat' }, estat)));
  });
}

// ------------------------------------------------------------------ diagnòstic
const GREUS = new Set(['xml-tallat', 'gz-tallat', 'zip-tallat', 'punts-dolents', 'definicio', 'crc', 'crc-capcalera', 'mida-zero', 'mida-gran', 'capcalera', 'sense-capcalera', 'brossa-inici', 'corrupte', 'cua-perduda', 'truncat',
  'dades-despres', 'sense-sessio', 'sense-volta', 'sense-activitat', 'sense-file-id', 'sense-punts', 'temps-enrere', 'temps-salt', 'temps-rellotge']);
function textProblema(d) {
  const n = d.n !== undefined ? nf(d.n) : '';
  switch (d.c) {
    case 'crc': return [T('El CRC del fitxer no quadra'), T('Strava i Garmin Connect el rebutgen. Es torna a calcular.')];
    case 'crc-capcalera': return [T('El CRC de la capçalera no quadra'), T('Es torna a calcular.')];
    case 'mida-zero': return [T('La capçalera diu que el fitxer és buit'), T('Passa quan l\'aparell s\'apaga abans de tancar el fitxer. Es llegeix fins on hi ha dades.')];
    case 'mida-gran': return [T('La capçalera diu que el fitxer és més llarg del que és'), T('Està tallat: es llegeix fins on hi ha dades.')];
    case 'capcalera': return [T('Capçalera estranya'), T('Se\'n fa una de nova.')];
    case 'sense-capcalera': return [T('No hi ha capçalera FIT'), T('Es busquen els missatges directament.')];
    case 'brossa-inici': return [T('{n} bytes estranys abans de la capçalera', { n }), T('Es descarten.')];
    case 'corrupte': return [T('Tros corromput de {n} bytes', { n }), T('S\'ha saltat i s\'ha continuat llegint al primer missatge bo.')];
    case 'definicio': return [T('Definició de missatges malmesa'), T('S\'ha trobat el bit canviat i s\'han recuperat els missatges que en depenien.')];
    case 'cua-perduda': return [T('{n} bytes illegibles al final', { n }), T('No s\'hi ha trobat cap missatge bo.')];
    case 'truncat': return [T('El fitxer s\'acaba a mitges'), T('L\'últim missatge està tallat i es descarta.')];
    case 'dades-despres': return [T('Hi ha dades després del final declarat'), T('Es recuperen ({n} bytes).', { n })];
    case 'cua-sobrant': return [T('{n} bytes de més al final', { n }), T('Es descarten.')];
    case 'sense-file-id': return [T('Falta la identificació del fitxer'), T('Se\'n fa una de nova.')];
    case 'sense-sessio': return [T('Falta el resum de la sessió'), T('Sense resum, moltes plataformes no l\'accepten. Es calcula amb els punts.')];
    case 'sense-volta': return [T('Falten les voltes'), T('Es calculen amb els punts.')];
    case 'sense-activitat': return [T('Falta el missatge d\'activitat'), T('S\'afegeix.')];
    case 'sense-punts': return [T('No s\'ha pogut recuperar cap punt'), T('Aquest fitxer no té dades de la sortida.')];
    case 'temps-enrere': return [T('{n} punts amb l\'hora enrere', { n }), T('Es corregeix i es posen en ordre.')];
    case 'temps-dup': return [T('{n} punts repetits', { n }), T('Es deixa només el més complet.')];
    case 'temps-salt': return [T('{n} salts d\'hora de més d\'un dia', { n }), T('Es corregeix perquè la sortida quedi seguida.')];
    case 'temps-rellotge': return [T('{n} punts amb l\'hora de l\'aparell sense GPS', { n }), T('L\'hora era la del rellotge intern (abans del 2005). Es corregeix.')];
    case 'gps-salts': return [T('{n} salts del GPS', { n }), T('Punts massa lluny dels del costat.')];
    case 'gps-zero': return [T('{n} punts a (0,0)', { n }), T('El GPS encara no tenia posició.')];
    case 'fc-impossible': return [T('{n} valors de pulsacions impossibles', { n }), ''];
    case 'pot-impossible': return [T('{n} valors de potència impossibles', { n }), ''];
    case 'cad-impossible': return [T('{n} valors de cadència impossibles', { n }), ''];
    case 'alt-salts': return [T('{n} salts d\'altitud', { n }), T('Es refan amb els punts del costat.')];
    case 'dist-reinici': return [T('La distància torna a zero {n} cops', { n }), T('Es fa seguida.')];
    case 'sense-distancia': return [T('Falta la distància als punts'), T('Es calcula amb el GPS.')];
    case 'sessio-no-quadra': return [T('El resum no quadra amb els punts'), T('El resum diu {a} i els punts fan {b}.', { a: durada(d.a), b: durada(d.b) })];
    case 'format': return [T('Fitxer {f}', { f: d.f }), T('Es llegeix i es converteix a .fit amb resum, voltes i distància.')];
    case 'xml-tallat': return [T('El fitxer s\'acaba a mitges'), T('S\'han recuperat tots els punts sencers que hi ha.')];
    case 'punts-dolents': return [T('{n} punts il·legibles', { n }), T('Es descarten.')];
    case 'sense-hores': return [T('El fitxer no té hores'), T('Es posen hores aproximades (a 20 km/h) perquè es pugui analitzar. Els ports i el perfil surten bé.')];
    case 'sense-data': return [T('El fitxer no diu el dia'), T('Les hores són relatives a l\'inici: es posa la data d\'avui.')];
    case 'gz-tallat': return [T('L\'arxiu .gz està tallat'), T('S\'ha recuperat tot el que s\'ha pogut descomprimir.')];
    case 'zip-tallat': return [T('L\'arxiu .zip està malmès'), T('S\'ha recuperat tot el que s\'ha pogut descomprimir.')];
    case 'unio': return [T('S\'uniran {n} fitxers en un', { n }), T('Per ordre d\'hora, amb la distància seguida.')];
    default: return [d.c, ''];
  }
}
function pintaDiagnosi() {
  const c = $('#diagnosi'); c.replaceChildren();
  // ajuntem els trossos corromputs
  const llista = [];
  for (const d of E.diag) {
    if (d.c === 'salt-hora') continue;
    if (d.c === 'corrupte' || d.c === 'definicio') {
      const a = llista.find(x => x.c === d.c && x.fx === d.fx);
      if (a) { a.n += d.n; a.k++; continue; }
      llista.push(Object.assign({ k: 1 }, d)); continue;
    }
    llista.push(d);
  }
  if (!llista.length) {
    c.append(el('div', { class: 'prob ok' }, ic('ok'), el('div', {}, el('b', {}, T('El fitxer és correcte')), el('small', {}, T('Igualment el pots tornar a escriure, retallar o unir-lo amb un altre.')))));
    return;
  }
  for (const d of llista) {
    let [t, s] = textProblema(d);
    if (d.c === 'corrupte' && d.k > 1) t = T('{k} trossos corromputs ({n} bytes)', { k: d.k, n: nf(d.n) });
    if (d.c === 'definicio' && d.k > 1) t = T('{k} definicions de missatges malmeses', { k: d.k });
    const greu = GREUS.has(d.c);
    const nom = E.fitxers.length > 1 && d.nom ? ' · ' + d.nom : '';
    c.append(el('div', { class: 'prob' + (greu ? ' greu' : '') }, ic(greu ? 'alerta' : 'info'),
      el('div', {}, el('b', {}, t), el('small', {}, s + nom))));
  }
}

// ------------------------------------------------------------------ reparació
function opcions() {
  return { ordena: $('#o-ordena').checked, hora: $('#o-hora').checked, gps: $('#o-gps').checked, valors: $('#o-valors').checked,
    distancia: $('#o-distancia').checked, resums: $('#o-resums').checked ? 'sempre' : 'auto',
    retallaIni: Math.max(0, +$('#o-ini').value || 0) * 60, retallaFi: Math.max(0, +$('#o-fi').value || 0) * 60,
    maxVel: +E.ajustos.vmax || 120 };
}
document.querySelectorAll('.opcions-rep input').forEach(i => i.addEventListener('change', () => { $('#registre').hidden = true; reparaAra(); }));

function reparaAra() {
  if (!E.fitxers.length) return;
  try {
    E.rep = RP.repara(E.fitxers.map(f => f.L), opcions());
  } catch (err) { console.error(err); avis(T('Error en reparar: {e}', { e: err.message })); return; }
  analitza();
}
function nomSortida(ext) {
  const n = E.fitxers[0].nom.split(' › ').pop().replace(/(\.(fit|gpx|tcx|pwx|kml|kmz|csv|txt|hrm))?(\.gz)?$/i, '');
  return n + (E.fitxers.length > 1 ? '_unit' : '_reparat') + ext;
}
$('#b-repara').onclick = () => {
  if (!E.rep) return;
  const h = E.fitxers[0].L.info.capcalera || {};
  const sortida = X.escriu(E.rep.msgs, { protocol: h.protocol >= 0x10 ? h.protocol : 0x20, perfil: h.perfil > 100 ? h.perfil : 2132 });
  // comprovació: el fitxer nou s'ha de llegir sense cap error en mode estricte
  const prova = X.llegeix(sortida, { estricte: true });
  const ok = !prova.problemes.length && prova.info.crcFitxer && prova.info.crcFitxer.ok;
  baixa(sortida, nomSortida('.fit'), 'application/vnd.ant.fit');
  pintaRegistre(ok, sortida.length);
};
$('#b-csv').onclick = () => { if (E.rep) baixa(RP.csv(E.rep.msgs), nomSortida('.csv'), 'text/csv'); };
$('#b-gpx').onclick = () => { if (E.rep) baixa(RP.gpx(E.rep.msgs, nomSortida('')), nomSortida('.gpx'), 'application/gpx+xml'); };

function textRegistre(r) {
  const n = nf(r.n);
  switch (r.c) {
    case 'hora': return T('Hora corregida a {n} punts ({k} trossos)', { n, k: r.trossos });
    case 'unit': return T('Afegits {n} missatges del fitxer {k}', { n, k: r.fx + 1 });
    case 'hora-punts': return T('Hora refeta a {n} punts que no lligaven amb els del costat', { n });
    case 'dist-punts': return T('Distància refeta a {n} punts que saltaven', { n });
    case 'fora-temps': return T('{n} missatges amb una hora impossible, fora', { n });
    case 'ordenat': return T('Missatges posats en ordre d\'hora');
    case 'duplicats': return T('{n} punts repetits o sense hora, fora', { n });
    case 'retallat': return T('{n} missatges retallats', { n });
    case 'gps': return T('{n} posicions de GPS esborrades', { n });
    case 'fc': return T('{n} valors de pulsacions esborrats', { n });
    case 'pot': return T('{n} valors de potència esborrats', { n });
    case 'cad': return T('{n} valors de cadència esborrats', { n });
    case 'vel': return T('{n} valors de velocitat esborrats', { n });
    case 'alt': return T('{n} altituds refetes', { n });
    case 'distancia': return r.com === 'seguida' ? T('Distància feta seguida ({n} reinicis)', { n }) : r.com === 'gps' ? T('Distància refeta amb el GPS') : T('Distància refeta amb la velocitat');
    case 'event-inici': return T('Afegit l\'inici del cronòmetre');
    case 'event-final': return T('Afegit el final del cronòmetre');
    case 'voltes': return T('{n} voltes calculades', { n });
    case 'sessio': return T('Resum de la sessió calculat');
    case 'activitat': return T('Missatge d\'activitat afegit');
    case 'file-id': return T('Identificació del fitxer refeta');
    default: return r.c;
  }
}
function pintaRegistre(ok, mida) {
  const c = $('#registre'); c.hidden = false; c.replaceChildren();
  const punts = E.rep.msgs.filter(m => m.g === X.MSG.record).length;
  c.classList.toggle('avisos', !ok);
  c.append(el('b', { class: 'res' }, ic(ok ? 'ok' : 'alerta'), ok ? T('Fet. El fitxer nou es llegeix sense cap error.') : T('Fet, però el fitxer nou encara dona avisos.')),
    el('div', { class: 'ajuda petit' }, nomSortida('.fit') + ' · ' + nf(mida / 1024) + ' KB · ' + T('{n} punts', { n: nf(punts) })));
  const ul = el('ul');
  for (const r of E.rep.registre) ul.append(el('li', {}, textRegistre(r)));
  ul.append(el('li', {}, T('Capçalera, definicions i CRC nous')));
  c.append(ul);
}

// ------------------------------------------------------------------ ajustos
const CAMPS = { ftp: '#c-ftp', pes: '#c-pes', cp: '#c-cp', wp: '#c-wp', fcMax: '#c-fcmax', vmax: '#c-vmax' };
for (const k in CAMPS) {
  const i = $(CAMPS[k]); if (E.ajustos[k]) i.value = E.ajustos[k];
  i.addEventListener('change', () => { const v = parseFloat(i.value); if (v > 0) E.ajustos[k] = v; else delete E.ajustos[k]; desaAjustos(); if (k === 'vmax') reparaAra(); else analitza(); });
}
$('#c-model').value = E.ajustos.model || 'diferencial';
$('#c-model').onchange = () => { E.ajustos.model = $('#c-model').value; desaAjustos(); analitza(); };
function desaAjustos() { try { localStorage.setItem(CLAU, JSON.stringify(E.ajustos)); } catch (e) { /* res */ } }
$('#b-estima').onclick = () => {
  const e = E.estimats; if (!Object.keys(e).length) { avis(T('Primer obre un fitxer .fit a «Repara».')); return; }
  for (const k of ['ftp', 'cp', 'wp', 'fcMax']) if (e[k]) { E.ajustos[k] = e[k]; $(CAMPS[k]).value = e[k]; }
  desaAjustos(); analitza(); avis(T('Fet'));
};
function config() {
  const a = E.ajustos, e = E.estimats;
  const ftp = a.ftp || e.ftp || null;
  const cp = a.cp || e.cp || (ftp ? Math.round(ftp * 0.97) : null);
  return { ftp, pes: a.pes || null, cp, wp: a.wp || e.wp || 20000, fcMax: a.fcMax || e.fcMax || null, model: a.model || 'diferencial',
    estimat: { ftp: !a.ftp && !!ftp, cp: !a.cp && !!cp, wp: !a.wp, fcMax: !a.fcMax && !!e.fcMax } };
}
function pintaEstimats() {
  const e = E.estimats, p = [];
  if (e.ftp) p.push('FTP ' + nf(e.ftp) + ' W'); if (e.cp) p.push('CP ' + nf(e.cp) + ' W'); if (e.wp) p.push('W′ ' + nf(e.wp) + ' J'); if (e.fcMax) p.push(T('FC màx') + ' ' + nf(e.fcMax));
  $('#estimats').textContent = p.length ? T('Estimats d\'aquesta sortida: {v}', { v: p.join(' · ') }) : '';
  for (const k of ['ftp', 'cp', 'wp', 'fcMax']) $(CAMPS[k]).placeholder = e[k] ? String(e[k]) : $(CAMPS[k]).getAttribute('placeholder');
}

// ------------------------------------------------------------------ anàlisi
let grupA = null, grupP = null, grafics = [];
async function analitza() {
  if (!E.rep) { E.S = null; pintaAnalisi(); return; }
  const S = A.series(E.rep.msgs);
  E.S = S;
  E.corba = S.te.pot ? A.corbaPotencia(S) : [];
  E.estimats = A.suggereix(S, E.corba);
  pintaEstimats();
  const cfg = E.cfg = config();
  E.resum = A.resum(S, cfg);
  E.W = S.te.pot && cfg.cp ? A.wbal(S, cfg.cp, cfg.wp, cfg.model) : null;
  E.esforcos = A.esforcosWbal(E.W, cfg.wp, S);
  E.zones = A.zones(S, cfg);
  E.ports = A.cercaPorts(S, cfg, null);
  pintaAnalisi();
  // noms dels ports: baixem els colls de la zona (quadres d'1°)
  if (E.ports.length && S.te.lat) {
    const colls = await collsZona(S);
    if (colls && E.S === S) { E.ports = A.cercaPorts(S, cfg, colls); pintaPorts(); if (grafMapa) grafMapa.dibuixa(); }
  }
}
const quadresCarregats = {};
async function collsZona(S) {
  let la0 = 90, la1 = -90, lo0 = 180, lo1 = -180;
  for (let i = 0; i < S.n; i++) { if (isNaN(S.lat[i])) continue; la0 = Math.min(la0, S.lat[i]); la1 = Math.max(la1, S.lat[i]); lo0 = Math.min(lo0, S.lon[i]); lo1 = Math.max(lo1, S.lon[i]); }
  try {
    if (!E.indexColls) E.indexColls = new Set(await (await fetch('colls/index.json')).json());
    const r = [];
    for (let a = Math.floor(la0 - 0.01); a <= Math.floor(la1 + 0.01); a++) for (let b = Math.floor(lo0 - 0.02); b <= Math.floor(lo1 + 0.02); b++) {
      const q = a + '_' + b; if (!E.indexColls.has(q)) continue;
      if (!quadresCarregats[q]) quadresCarregats[q] = await (await fetch('colls/' + q + '.json')).json();
      r.push(...quadresCarregats[q]);
    }
    return r;
  } catch (e) { return null; }
}

function xs() { const S = E.S; if (E.eix === 't') return S.t; if (!E.xd) { E.xd = new Float64Array(S.n); const d0 = S.d[0] || 0; for (let i = 0; i < S.n; i++) E.xd[i] = (S.d[i] - d0) / 1000; } return E.xd; }
// mapa: capa de fons (es recorda) i botons de zoom
const marcaCapa = () => { const c = E.ajustos.capa || 'mapa'; document.querySelectorAll('#capa button').forEach(b => b.classList.toggle('on', b.dataset.c === c)); };
marcaCapa();
document.querySelectorAll('#capa button').forEach(b => b.onclick = () => { E.ajustos.capa = b.dataset.c; desaAjustos(); marcaCapa(); if (grafMapa) grafMapa.posaCapa(b.dataset.c); });
$('#m-mes').onclick = () => grafMapa && grafMapa.zoom(2);
$('#m-menys').onclick = () => grafMapa && grafMapa.zoom(0.5);
$('#m-encabeix').onclick = () => grafMapa && grafMapa.encabeix();
document.querySelectorAll('#eix-x button').forEach(b => b.onclick = () => {
  E.eix = b.dataset.x; document.querySelectorAll('#eix-x button').forEach(c => c.classList.toggle('on', c === b));
  pintaGrafics();
});

let grafMapa = null;
function pintaAnalisi() {
  const hi = !!(E.S && E.S.n > 1);
  $('#an').hidden = !hi; $('#an-buit').hidden = hi; $('#po').hidden = !hi; $('#po-buit').hidden = hi;
  if (!hi) { if (E.S && E.S.n <= 1) $('#an-buit').textContent = T('No hi ha prou punts per analitzar.'); return; }
  E.xd = null;
  const S = E.S, R = E.resum, cfg = E.cfg;
  $('#an-titol').textContent = E.fitxers.length > 1 ? T('{n} fitxers units', { n: E.fitxers.length }) : E.fitxers[0].nom.replace(/\.fit$/i, '');
  $('#an-data').textContent = X.dataJS(S.t0).toLocaleString(L, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  // xifres
  const x = [];
  const af = (t, v, u, tip) => x.push(el('div', { class: 'xifra', title: tip || '' }, el('small', {}, t), el('b', {}, v), u ? el('i', {}, u) : null));
  af(T('Distància'), nf(R.distancia / 1000, 2), 'km');
  af(T('En moviment'), durada(R.moviment, true));
  af(T('Temps total'), durada(R.durada, true));
  if (S.te.alt) af(T('Desnivell +'), nf(R.pujada), 'm');
  af(T('Vel. mitjana'), nf(R.vMitjana * 3.6, 1), 'km/h');
  af(T('Vel. màxima'), nf(R.vMax * 3.6, 1), 'km/h');
  if (S.te.pot) {
    af(T('Potència mitjana'), nf(R.potMitjana), 'W');
    af(T('Potència normalitzada'), nf(R.np), 'W', 'NP');
    if (R.if) af('IF', nf(R.if, 2), '', T('Factor d\'intensitat (NP / FTP)'));
    if (R.tss) af('TSS', nf(R.tss), '', T('Càrrega de l\'entrenament'));
    af(T('Treball'), nf(R.treball), 'kJ');
    if (R.wkg) af('W/kg', nf(R.wkg, 2), '', T('NP / pes'));
    if (E.W) af(T('W′ mínim'), nf(Math.max(0, E.W.min.v) / 1000, 1), 'kJ', durada(E.W.min.s, true));
  }
  if (S.te.fc) { af(T('FC mitjana'), nf(R.fcMitjana), T('ppm')); af(T('FC màxima'), nf(R.fcMax), T('ppm')); }
  if (S.te.cad && R.cadMitjana) af(T('Cadència'), nf(R.cadMitjana), 'rpm');
  if (S.te.temp && R.temp !== null) af(T('Temperatura'), nf(R.temp, 1), '°C', nf(R.tempMin) + ' / ' + nf(R.tempMax) + ' °C');
  $('#xifres').replaceChildren(...x);
  pintaZones(); pintaCorba(); pintaEsforcos();
  $('#t-mapa').hidden = !S.te.lat;
  pintaGrafics(); pintaPorts();
}

function pintaGrafics() {
  const S = E.S, cfg = E.cfg; if (!S) return;
  grupA = GR.nouGrup();
  grupA.enZoom = () => { if (grafMapa) grafMapa.cursor(null); };
  const X_ = xs(), perT = E.eix === 't';
  const fmtX = perT ? (v => durada(v)) : (v => nf(v, v < 10 ? 1 : 0) + ' km');
  const fmtCursor = perT ? (v => durada(v, true)) : (v => nf(v, 2) + ' km');
  const passosX = perT ? [60, 120, 300, 600, 900, 1200, 1800, 3600, 7200, 10800, 14400] : null;
  const altre = i => perT ? nf((S.d[i] - (S.d[0] || 0)) / 1000, 2) + ' km' : durada(S.t[i], true);
  const base = { x: X_, grup: grupA, fmtX, fmtCursor, passosX, extraCursor: [altre] };
  const bandesPorts = E.ports.map((p, k) => ({ x0: perT ? p.tIni : p.dIni / 1000, x1: perT ? p.tFi : p.dFi / 1000, color: 'rgba(255,168,46,.13)', text: p.cat === '—' ? '' : (p.cat === 'HC' ? 'HC' : p.cat + 'ª') }));
  grafics = [];
  if (S.te.alt) grafics.push(GR.serie($('#g-alt'), Object.assign({}, base, { bandes: bandesPorts, series: [{ y: S.alt, color: '#8fb3e0', fill: 'rgba(143,179,224,.22)', nom: '', fmt: v => nf(v) + ' m' }] })));
  $('#g-alt').parentElement.hidden = !S.te.alt;
  // potència + W′bal
  $('#b-wbal').hidden = !S.te.pot;
  if (S.te.pot) {
    const p3 = A.suavitza(S.pot, 3);
    const series = [{ y: p3, color: '#FFA82E', fill: 'rgba(255,168,46,.16)', nom: T('Potència'), fmt: v => nf(v) + ' W', fixMin: 0, linia: cfg.cp || undefined, liniaText: cfg.cp ? 'CP ' + nf(cfg.cp) + ' W' : '', liniaColor: '#F6EFE2' }];
    if (E.W) {
      const w = new Float64Array(S.n); for (let i = 0; i < S.n; i++) w[i] = E.W.w[Math.min(E.W.w.length - 1, Math.round(S.t[i]))] / 1000;
      series.push({ y: w, color: '#7fd1ff', eix: 1, nom: 'W′bal', fmt: v => nf(v, 1) + ' kJ', fmtEix: v => nf(v) + ' kJ', fixMin: Math.min(0, E.W.min.v / 1000), max: cfg.wp / 1000, gruix: 2 });
      $('#wbal-info').textContent = 'CP ' + nf(cfg.cp) + ' W' + (cfg.estimat.cp ? '*' : '') + ' · W′ ' + nf(cfg.wp / 1000, 1) + ' kJ' + (cfg.estimat.wp ? '*' : '') + ' · ' + (cfg.model === 'integral' ? T('model integral') : T('model diferencial')) + (cfg.estimat.cp || cfg.estimat.wp ? ' · ' + T('* estimat (canvia-ho a «Ajustos»)') : '');
      if (E.W.min.v < 0) $('#wbal-info').textContent += ' · ' + T('El W′bal baixa de zero: la CP o el W′ són massa baixos.');
    } else $('#wbal-info').textContent = T('Posa la CP i el W′ a «Ajustos» per veure el W′bal.');
    const bandesE = E.esforcos.map(e => ({ x0: perT ? e.ini : (S.d[S.u.idx[e.ini]] - (S.d[0] || 0)) / 1000, x1: perT ? e.fi : (S.d[S.u.idx[Math.min(e.fi, S.u.n - 1)]] - (S.d[0] || 0)) / 1000, color: 'rgba(127,209,255,.08)' }));
    grafics.push(GR.serie($('#g-pot'), Object.assign({}, base, { bandes: bandesE, series })));
  }
  $('#b-fc').hidden = !S.te.fc;
  if (S.te.fc) grafics.push(GR.serie($('#g-fc'), Object.assign({}, base, { series: [{ y: S.fc, color: '#ff6b81', fill: 'rgba(255,107,129,.13)', fmt: v => nf(v) + ' ' + T('ppm') }] })));
  const v = new Float64Array(S.n); for (let i = 0; i < S.n; i++) v[i] = S.v[i] * 3.6;
  grafics.push(GR.serie($('#g-vel'), Object.assign({}, base, { series: [{ y: A.suavitza(v, 3), color: '#4cc38a', fill: 'rgba(76,195,138,.12)', fmt: v => nf(v, 1) + ' km/h', fixMin: 0 }] })));
  $('#b-cad').hidden = !S.te.cad;
  if (S.te.cad) grafics.push(GR.serie($('#g-cad'), Object.assign({}, base, { series: [{ y: S.cad, color: '#c9a3ff', fmt: v => nf(v) + ' rpm', fixMin: 0 }] })));
  grafMapa = S.te.lat ? GR.mapa($('#g-mapa'), S, () => E.ports, grupA, xs, { capa: E.ajustos.capa }) : null;
  redibuixa();
}
function redibuixa() {
  for (const g of grafics) g.dibuixa();
  if (grafMapa) grafMapa.dibuixa();
  if (grafPorts) grafPorts.dibuixa();
  if (grafCorba) grafCorba.dibuixa();
  document.querySelectorAll('.port canvas').forEach(c => c._dibuixa && c._dibuixa());
}
let tRes; window.addEventListener('resize', () => { clearTimeout(tRes); tRes = setTimeout(redibuixa, 120); });

// zones
function pintaZones() {
  const z = E.zones;
  const fes = (cont, zs, unitat, falta) => {
    cont.replaceChildren();
    if (!zs) { cont.append(el('p', { class: 'sense' }, falta)); return; }
    const total = zs.reduce((a, b) => a + b.t, 0) || 1, mx = Math.max(...zs.map(q => q.t)) || 1;
    for (const q of zs) {
      const rang = q.wb === null ? '> ' + nf(q.wa) : nf(q.wa) + '–' + nf(q.wb);
      cont.append(el('div', { class: 'zona' },
        el('b', { style: 'color:' + q.c }, q.n),
        el('div', { class: 'nom' }, T(q.k), el('small', {}, rang + ' ' + unitat)),
        el('div', { class: 'barra' }, el('i', { style: 'width:' + (q.t / mx * 100) + '%;background:' + q.c })),
        el('div', { class: 't' }, durada(q.t, true)), el('div', { class: 'pc' }, nf(q.t / total * 100) + '%')));
    }
  };
  $('#t-zpot').hidden = !E.S.te.pot; $('#t-zfc').hidden = !E.S.te.fc;
  if (E.S.te.pot) fes($('#zpot'), z.pot, 'W', T('Posa l\'FTP a «Ajustos».'));
  if (E.S.te.fc) fes($('#zfc'), z.fc, T('ppm'), T('Posa les pulsacions màximes a «Ajustos».'));
  $('#zpot').parentElement.querySelector('h3').textContent = T('Zones de potència') + (E.cfg.ftp ? ' · FTP ' + nf(E.cfg.ftp) + ' W' + (E.cfg.estimat.ftp ? '*' : '') : '');
  $('#zfc').parentElement.querySelector('h3').textContent = T('Zones de pulsacions') + (E.cfg.fcMax ? ' · ' + T('màx') + ' ' + nf(E.cfg.fcMax) + (E.cfg.estimat.fcMax ? '*' : '') : '');
}

// corba de potència (eix logarítmic)
let grafCorba = null;
function pintaCorba() {
  $('#t-corba').hidden = !E.S.te.pot; grafCorba = null;
  if (!E.S.te.pot || !E.corba.length) return;
  const c = E.corba, x = Float64Array.from(c.map(q => Math.log10(q.d))), y = Float64Array.from(c.map(q => q.p));
  const ticks = [1, 5, 15, 60, 300, 1200, 3600, 14400].map(Math.log10);
  const g = GR.nouGrup();
  const series = [{ y, color: '#FFA82E', fill: 'rgba(255,168,46,.15)', fmt: v => nf(v) + ' W', fixMin: 0, gruix: 2 }];
  if (E.cfg.cp) { const m = Float64Array.from(c.map(q => q.d >= 120 ? E.cfg.cp + E.cfg.wp / q.d : NaN)); series.push({ y: m, color: '#7fd1ff', nom: 'CP+W′/t', fmt: v => nf(v) + ' W', gruix: 1 }); }
  grafCorba = GR.serie($('#g-corba'), { x, grup: g, ticksX: ticks, fmtX: v => duradaCurta(Math.round(Math.pow(10, v))), series });
  const claus = [5, 60, 300, 1200, 3600];
  $('#corba-taula').replaceChildren(...c.filter(q => claus.includes(q.d)).map(q => el('div', {}, el('small', {}, duradaCurta(q.d)), el('b', {}, nf(q.p) + ' W'), E.cfg.pes ? el('small', {}, nf(q.p / E.cfg.pes, 2) + ' W/kg') : null)));
}

// esforços
function pintaEsforcos() {
  const c = $('#esforcos'); c.replaceChildren();
  $('#t-esforcos').hidden = !E.S.te.pot;
  if (!E.W) { c.append(el('p', { class: 'sense' }, T('Posa la CP i el W′ a «Ajustos» per veure el W′bal.'))); return; }
  const l = E.esforcos.slice().sort((a, b) => b.gastat - a.gastat).slice(0, 12).sort((a, b) => a.ini - b.ini);
  if (!l.length) { c.append(el('p', { class: 'sense' }, T('Cap esforç ha gastat més del 20 % del W′.'))); return; }
  for (const e of l) {
    const s0 = e.ini, s1 = e.min, pot = (() => { let w = 0; for (let s = s0; s <= s1; s++) w += E.S.u.pot[s]; return w / Math.max(1, s1 - s0 + 1); })();
    c.append(el('div', { class: 'esforc', title: T('Toca per ampliar-lo als gràfics'), onclick: () => zoomA(Math.max(0, e.ini - 60), Math.min(E.S.u.n - 1, e.fi + 60)) },
      el('div', {}, el('b', {}, durada(e.ini, true)), ' ', el('small', {}, T('{d} a {p} W', { d: durada(s1 - s0 + 1), p: nf(pot) }))),
      el('div', { class: 'bar' }, el('i', { style: 'width:' + Math.min(100, e.pct * 100) + '%' })),
      el('div', {}, el('b', {}, nf(e.pct * 100) + '%'), ' ', el('small', {}, nf(e.gastat / 1000, 1) + ' kJ'))));
  }
}
function zoomA(s0, s1) {
  if (!grupA) return;
  const S = E.S;
  grupA.vista = E.eix === 't' ? [s0, s1] : [(S.d[S.u.idx[s0]] - (S.d[0] || 0)) / 1000, (S.d[S.u.idx[s1]] - (S.d[0] || 0)) / 1000];
  redibuixa();
  $('#g-alt').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ------------------------------------------------------------------ ports
let grafPorts = null;
const fmtP = { pc: v => nf(v, 1) + '%', km: d => nf(d / 1000, d % 1000 ? 1 : 0) };
function pintaPorts() {
  const S = E.S; if (!S) return;
  const P = E.ports, c = $('#ports'); c.replaceChildren();
  const totalPujat = P.reduce((a, p) => a + p.gain, 0);
  $('#po-resum').textContent = !S.te.alt ? T('Aquest fitxer no té altitud.') : P.length === 1 ? T('1 pujada · {m} m de desnivell', { m: nf(totalPujat) }) : P.length ? T('{n} pujades · {m} m de desnivell en ports', { n: P.length, m: nf(totalPujat) }) : T('No hi ha cap pujada de més de 500 m al 3 % o més.');
  // perfil general per distància
  grafPorts = null;
  if (S.te.alt) {
    const g = GR.nouGrup(), d0 = S.d[0] || 0, xd = new Float64Array(S.n); for (let i = 0; i < S.n; i++) xd[i] = (S.d[i] - d0) / 1000;
    grafPorts = GR.serie($('#g-ports'), { x: xd, grup: g, fmtX: v => nf(v, v < 10 ? 1 : 0) + ' km', fmtCursor: v => nf(v, 2) + ' km',
      bandes: P.map((p, k) => ({ x0: p.dIni / 1000, x1: p.dFi / 1000, color: 'rgba(255,168,46,.16)', text: (k + 1) + (p.nom ? ' ' + p.nom : '') })),
      series: [{ y: S.alt, color: '#8fb3e0', fill: 'rgba(143,179,224,.22)', fmt: v => nf(v) + ' m' }] });
  }
  P.forEach((p, k) => {
    const cv = el('canvas');
    const cat = p.cat === 'HC' ? 'HC' : p.cat === '—' ? '—' : p.cat + 'ª';
    const d = (t, v) => el('div', {}, el('small', {}, t), el('b', {}, v));
    const dades = [d(T('Longitud'), nf(p.L / 1000, 2) + ' km'), d(T('Desnivell'), nf(p.gain) + ' m'), d(T('Pendent'), nf(p.gr, 1) + '%'),
      d(T('Pendent màx.'), nf(p.grMax, 1) + '%'), d(T('Temps'), durada(p.dur, true)), d('VAM', nf(p.vam) + ' m/h'), d(T('Velocitat'), nf(p.v * 3.6, 1) + ' km/h')];
    if (p.pot !== undefined) dades.push(d(T('Potència'), nf(p.pot) + ' W'));
    if (p.wkg) dades.push(d('W/kg', nf(p.wkg, 2)));
    if (p.fc) dades.push(d(T('FC mitjana'), nf(p.fc) + ' ' + T('ppm')));
    if (p.cad) dades.push(d(T('Cadència'), nf(p.cad) + ' rpm'));
    if (E.W) { let mn = Infinity; for (let s = Math.floor(p.tIni); s < Math.min(E.W.w.length, p.tFi); s++) mn = Math.min(mn, E.W.w[s]); if (isFinite(mn)) dades.push(d(T('W′ mínim'), nf(Math.max(0, mn) / 1000, 1) + ' kJ')); }
    const titol = p.nom || T('Pujada {k}', { k: k + 1 });
    const targeta = el('div', { class: 'port' },
      el('div', { class: 'port-cap' }, el('div', { class: 'cat c' + p.cat, title: T('Categoria') + ' · ' + nf(p.punts) + ' ' + T('punts') }, cat),
        el('div', {}, el('b', {}, titol), el('small', {}, T('km {a} → {b} · {h0} → {h1} m', { a: nf(p.dIni / 1000, 1), b: nf(p.dFi / 1000, 1), h0: nf(p.altIni), h1: nf(p.altFi) })))),
      cv, el('div', { class: 'dades' }, ...dades),
      p.coll ? el('div', { class: 'conegut' }, T('Fitxa del coll: {km} km · {d} m · {p}%', { km: nf(p.coll.km, 1), d: nf(p.coll.des), p: nf(p.coll.pend, 1) })) : null);
    c.append(targeta);
    cv._dibuixa = () => { if (cv.clientWidth) GR.port(cv, p, fmtP); };
  });
  if (P.length) {
    const lleg = el('div', { class: 'llegenda' }, ...[[0, '< 1%'], [2, '1–3'], [4, '3–5'], [6, '5–7'], [8, '7–9'], [10, '9–11'], [12, '11–14'], [15, '> 14%']].map(([g, t]) => el('span', {}, el('i', { style: 'background:' + GR.colorPendent(g) }), t)));
    c.prepend(el('div', { style: 'grid-column:1/-1' }, lleg));
  }
  requestAnimationFrame(() => { if (grafPorts) grafPorts.dibuixa(); document.querySelectorAll('.port canvas').forEach(c => c._dibuixa && c._dibuixa()); });
}

// ------------------------------------------------------------------ sense connexió
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
// obrir un .fit des del sistema (PWA instal·lada)
// obrir un .fit des de l'app de Windows (Electron: «Obre amb» o arrossegar a la icona)
window.XFIT_obre = (nom, bytes) => carrega([new File([bytes], nom)]);
// app d'Android: avís d'actualització en obrir-la (xoriguer-actualitza.js)
window.XActualitza?.inicia({ app: 'fit', versio: VERSIO });
if ('launchQueue' in window) window.launchQueue.setConsumer(async p => { if (p.files && p.files.length) carrega(await Promise.all(p.files.map(h => h.getFile()))); });
})();
