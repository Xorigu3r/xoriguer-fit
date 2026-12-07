# Xoriguer FIT

Reparador i analitzador de fitxers FIT (Garmin, Wahoo, Hammerhead, Bryton…) a la web, en català, castellà, francès i anglès.
Tot es fa al navegador: el fitxer no surt de l'aparell. Funciona sense connexió (service worker).

## Què fa

**Repara**
- Llegeix fitxers malmesos sense aturar-se: salta els trossos corromputs i es torna a enganxar al primer missatge bo
  (cal que 4 missatges seguits tinguin sentit: definicions ben formades i hores que lliguen).
- Definicions amb un bit canviat: prova cada bit de la definició i es queda amb la versió que deixa llegir 40 missatges seguits.
- Capçalera amb la mida a 0 (aparell apagat), fitxer tallat, CRC dolent, dades després del final declarat, fitxers encadenats.
- Hores: punts sols amb l'hora boja, trossos amb l'hora del rellotge intern (abans del GPS), salts enrere o de dies.
- Salts del GPS, (0,0), pulsacions/potència/cadència impossibles, altitud que salta, distància que torna a zero.
- Uneix sortides partides en diversos fitxers (per ordre d'hora, amb la distància seguida).
- Torna a calcular voltes, sessió i activitat si falten o si s'ha canviat res; afegeix els events d'inici i final.
- Retalla l'inici i el final. Baixa el .fit reparat (es comprova llegint-lo en mode estricte), un .gpx o un .csv.

**Altres formats** (`js/formats.js`): es detecten pel contingut, no per l'extensió, i es converteixen a .fit.
- GPX (traces i rutes; FC, cadència, potència i temperatura de les extensions de Garmin), TCX (amb voltes i esport),
  PWX de TrainingPeaks, KML/KMZ (gx:Track o línies), CSV de qualsevol programa (columnes pel nom, `,` `;` o tabulador),
  Polar HRM.
- Dins de .gz i .zip (l'exportació de Strava o de Garmin Connect); si n'hi ha més de 3, es tria quines s'obren.
- Tolerants: un XML tallat dona tots els punts sencers; un .gz o .zip tallat dona el que es pot descomprimir
  (el .zip sense directori central es llegeix per les capçaleres locals).
- Sense hores (rutes de planificador) es posen hores aproximades a 20 km/h; sense data, la d'avui.

**Analitza**
- Resum: distància, temps en moviment, desnivell, velocitats, potència mitjana i normalitzada, IF, TSS, kJ, W/kg, FC.
- Gràfics per temps o distància amb cursor compartit i zoom (arrossegar; doble clic per tornar).
- **W′bal**: model diferencial (Froncioni-Skiba-Clarke) o integral (Skiba 2012), amb la llista d'esforços que buiden W′.
- Zones de potència (Coggan, 7) i de pulsacions (5, % FC màx), corba de potència, recorregut.
- CP i W′ estimats amb el model de 2 paràmetres (millors mitjanes de 3 a 20 min); FTP = 95 % dels 20 min.

**Ports**
- Detecció de pujades sobre el perfil cada 20 m (admet replans i baixadetes), categoria per metres × pendent
  (4ª 8.000 · 3ª 16.000 · 2ª 32.000 · 1ª 64.000 · HC 80.000), perfil pintat pel pendent, VAM, potència, W/kg, FC.
- Nom del coll: 45.170 colls de Catalunya, Andorra, Espanya i França (OpenStreetMap + Copernicus, de Xoriguer-Garmin),
  partits en quadres d'1° a `colls/` que només es baixen si la sortida hi passa.

## Fitxers

| | |
|---|---|
| `js/fit.js` | lector tolerant i escriptor FIT (CRC, definicions, temps comprimit, camps de desenvolupador) |
| `js/repara.js` | diagnòstic i reparació, GPX |
| `js/analisi.js` | sèries, resum, W′bal, zones, corba de potència, ports |
| `js/grafics.js` | gràfics en canvas |
| `js/idioma.js` | traduccions (`python eines/claus_idioma.py` diu què falta) |
| `colls/` | base de colls (`python eines/fes_colls.py` la refà) |

## Proves

```
node proves/prova.mjs
```
Fa malbé fitxers reals (tallat, aparell apagat, brossa, zeros, bits canviats, partit en dos, hora del rellotge, GPS)
i una sortida sintètica amb potència pel Coll de Pal, i comprova que el fitxer reparat es llegeix net.
Els fitxers malmesos queden a `proves/malmesos/` per provar-los a la web.

`node proves/formats.mjs` fa GPX, TCX, PWX, KML, CSV i HRM d'una sortida real, sencers i tallats, i també .gz i .zip
(sencers i tallats), i comprova que el .fit que en surt es llegeix net. Queden a `proves/formats/`.

Per obrir-la en local: `python -m http.server 8737` i http://localhost:8737 (cal servidor perquè baixi els colls).
