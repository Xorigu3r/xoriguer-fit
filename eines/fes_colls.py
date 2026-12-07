"""Genera colls/*.json (colls i ports coneguts de Catalunya, Espanya, Andorra i França) per posar nom a les pujades.
Font: les llistes de Xoriguer-Garmin (llista_colls.csv de cada regió, fetes amb OpenStreetMap + Copernicus).
Es parteix en quadrats d'1 grau segons el cim (colls/42_2.json = latitud 42..43, longitud 2..3) i l'app
només baixa els que toca la sortida.   Ús: python eines/fes_colls.py"""
import csv, glob, json, os, re
ARREL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GARMIN = os.path.join(ARREL, '..', 'Xoriguer-Garmin')
fonts = [os.path.join(GARMIN, 'llista_colls.csv')] + sorted(glob.glob(os.path.join(GARMIN, 'sortides', '*', 'llista_colls.csv')))
f = lambda s: float(s.replace(',', '.'))
vist, quadres = set(), {}
for font in fonts:
    with open(font, encoding='utf-8-sig') as fh:
        for r in csv.DictReader(fh, delimiter=';'):
            try:
                nom = re.sub(r'^\d{3,}\s+', '', r['nom'].strip())
                la0, lo0 = [float(x) for x in r['inici'].split(',')]
                la1, lo1 = [float(x) for x in r['cim'].split(',')]
                c = [nom, round(f(r['km']), 1), int(round(f(r['desnivell m']))), round(f(r['pendent %']), 1),
                     round(la0, 5), round(lo0, 5), round(la1, 5), round(lo1, 5)]
            except Exception as e:
                continue
            clau = (round(la1, 3), round(lo1, 3), round(la0, 3), round(lo0, 3))
            if clau in vist:
                continue
            vist.add(clau)
            q = '%d_%d' % (int(la1 // 1), int(lo1 // 1))
            quadres.setdefault(q, []).append(c)
dest = os.path.join(ARREL, 'colls')
os.makedirs(dest, exist_ok=True)
for v in glob.glob(os.path.join(dest, '*.json')):
    os.remove(v)
for q, llista in quadres.items():
    with open(os.path.join(dest, q + '.json'), 'w', encoding='utf-8') as fh:
        json.dump(llista, fh, ensure_ascii=False, separators=(',', ':'))
with open(os.path.join(dest, 'index.json'), 'w', encoding='utf-8') as fh:
    json.dump(sorted(quadres), fh, separators=(',', ':'))
print(len(vist), 'colls en', len(quadres), 'quadres')
