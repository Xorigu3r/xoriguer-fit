// XORIGUER FIT · idiomes (català, castellà, francès, anglès)
// T('text en català', {var}) -> text en l'idioma triat. El català és la clau: si falta una traducció, surt en català.
// L'HTML es tradueix sol (textos, placeholder, title, aria-label i els blocs amb data-t).
// Per veure què falta traduir: python eines/claus_idioma.py
'use strict';
(function () {
const IDIOMES = [['ca', 'Català'], ['es', 'Español'], ['fr', 'Français'], ['en', 'English']];
const CODIS = IDIOMES.map(i => i[0]);
const CLAU = 'xoriguer-fit-idioma';
let L = '';
try { L = localStorage.getItem(CLAU) || ''; } catch (e) { /* sense memòria */ }
if (!CODIS.includes(L)) {
  const n = String(navigator.language || 'ca').slice(0, 2).toLowerCase();
  L = CODIS.includes(n) ? n : 'ca';
}
const IX = CODIS.indexOf(L) - 1; // posició dins [es, fr, en]

// ---------------------------------------------------------------- frases  (català: [castellà, francès, anglès])
const F = {
  // capçalera i pestanyes
  "Idioma": ["Idioma", "Langue", "Language"],
  "Repara": ["Reparar", "Réparer", "Repair"],
  "Analitza": ["Analizar", "Analyser", "Analyse"],
  "Ports": ["Puertos", "Cols", "Climbs"],
  "Ajustos": ["Ajustes", "Réglages", "Settings"],

  // repara
  "Deixa aquí el fitxer .fit": ["Suelta aquí el archivo .fit", "Déposez ici le fichier .fit", "Drop your .fit file here"],
  "Deixa aquí el fitxer de la sortida": ["Suelta aquí el archivo de la salida", "Déposez ici le fichier de la sortie", "Drop your ride file here"],
  ".fit · .gpx · .tcx · .pwx · .kml · .csv · .hrm · també dins de .zip o .gz": [".fit · .gpx · .tcx · .pwx · .kml · .csv · .hrm · también dentro de .zip o .gz", ".fit · .gpx · .tcx · .pwx · .kml · .csv · .hrm · aussi dans un .zip ou .gz", ".fit · .gpx · .tcx · .pwx · .kml · .csv · .hrm · also inside .zip or .gz"],
  "Baixa en .csv": ["Descargar en .csv", "Télécharger en .csv", "Download as .csv"],
  "No hi ha cap sortida dins de {f}": ["No hay ninguna salida dentro de {f}", "Aucune sortie dans {f}", "No ride found inside {f}"],
  "{f} té {n} sortides": ["{f} tiene {n} salidas", "{f} contient {n} sorties", "{f} contains {n} rides"],
  "Marca les que vols obrir. Si en marques més d'una, s'uniran.": ["Marca las que quieras abrir. Si marcas más de una, se unirán.", "Cochez celles à ouvrir. Si vous en cochez plusieurs, elles seront fusionnées.", "Tick the ones to open. If you tick more than one, they'll be joined."],
  "Obre": ["Abrir", "Ouvrir", "Open"],
  "Cancel·la": ["Cancelar", "Annuler", "Cancel"],
  "Fitxer {f}": ["Archivo {f}", "Fichier {f}", "{f} file"],
  "Es llegeix i es converteix a .fit amb resum, voltes i distància.": ["Se lee y se convierte a .fit con resumen, vueltas y distancia.", "Il est lu et converti en .fit avec résumé, tours et distance.", "It's read and converted to .fit with summary, laps and distance."],
  "S'han recuperat tots els punts sencers que hi ha.": ["Se han recuperado todos los puntos enteros que hay.", "Tous les points complets ont été récupérés.", "All complete points were recovered."],
  "{n} punts il·legibles": ["{n} puntos ilegibles", "{n} points illisibles", "{n} unreadable points"],
  "El fitxer no té hores": ["El archivo no tiene horas", "Le fichier n'a pas d'heures", "The file has no times"],
  "Es posen hores aproximades (a 20 km/h) perquè es pugui analitzar. Els ports i el perfil surten bé.": ["Se ponen horas aproximadas (a 20 km/h) para poder analizarlo. Los puertos y el perfil salen bien.", "Des heures approximatives (à 20 km/h) sont ajoutées pour l'analyse. Les cols et le profil restent justes.", "Approximate times (at 20 km/h) are added so it can be analysed. Climbs and profile are still right."],
  "El fitxer no diu el dia": ["El archivo no dice el día", "Le fichier n'indique pas le jour", "The file doesn't say the date"],
  "Les hores són relatives a l'inici: es posa la data d'avui.": ["Las horas son relativas al inicio: se pone la fecha de hoy.", "Les heures sont relatives au départ : la date du jour est utilisée.", "Times are relative to the start: today's date is used."],
  "L'arxiu .gz està tallat": ["El archivo .gz está cortado", "L'archive .gz est tronquée", "The .gz archive is truncated"],
  "L'arxiu .zip està malmès": ["El archivo .zip está dañado", "L'archive .zip est abîmée", "The .zip archive is damaged"],
  "S'ha recuperat tot el que s'ha pogut descomprimir.": ["Se ha recuperado todo lo que se ha podido descomprimir.", "Tout ce qui a pu être décompressé a été récupéré.", "Everything that could be decompressed was recovered."],
  "o toca per triar-lo · si la sortida va quedar partida, posa'n uns quants i s'uniran": ["o toca para elegirlo · si la salida quedó partida, pon varios y se unirán", "ou touchez pour le choisir · si la sortie a été coupée en plusieurs, mettez-les tous et ils seront fusionnés", "or tap to choose it · if the ride got split, add several and they'll be joined"],
  "Tot es fa en aquest aparell: el fitxer no s'envia enlloc.": ["Todo se hace en este dispositivo: el archivo no se envía a ninguna parte.", "Tout se fait sur cet appareil : le fichier n'est envoyé nulle part.", "Everything happens on this device: the file is never uploaded."],
  "Afegeix un altre fitxer": ["Añadir otro archivo", "Ajouter un autre fichier", "Add another file"],
  "Fitxers": ["Archivos", "Fichiers", "Files"],
  "Diagnòstic": ["Diagnóstico", "Diagnostic", "Diagnosis"],
  "Reparació": ["Reparación", "Réparation", "Repair"],
  "Ordena els punts i treu els repetits": ["Ordenar los puntos y quitar los repetidos", "Remettre les points dans l'ordre et enlever les doublons", "Sort the points and remove duplicates"],
  "Quan el rellotge o el ciclocomputador han escrit punts desordenats o dues vegades.": ["Cuando el reloj o el ciclocomputador han escrito puntos desordenados o dos veces.", "Quand la montre ou le compteur a écrit des points dans le désordre ou deux fois.", "When the watch or bike computer wrote points out of order or twice."],
  "Corregeix els salts d'hora": ["Corregir los saltos de hora", "Corriger les sauts d'heure", "Fix time jumps"],
  "Trossos amb l'hora equivocada (abans del GPS, rellotge que torna enrere o salta dies).": ["Tramos con la hora equivocada (antes del GPS, reloj que vuelve atrás o salta días).", "Passages avec une heure erronée (avant le GPS, horloge qui recule ou saute des jours).", "Stretches with the wrong time (before GPS lock, clock going backwards or jumping days)."],
  "Treu els salts del GPS": ["Quitar los saltos del GPS", "Enlever les sauts du GPS", "Remove GPS jumps"],
  "Punts a (0,0) o massa ràpids per ser de veritat (la velocitat màxima es canvia a «Ajustos»).": ["Puntos en (0,0) o demasiado rápidos para ser reales (la velocidad máxima se cambia en «Ajustes»).", "Points en (0,0) ou trop rapides pour être vrais (la vitesse maximale se règle dans « Réglages »).", "Points at (0,0) or too fast to be real (change the maximum speed in “Settings”)."],
  "Treu els valors impossibles": ["Quitar los valores imposibles", "Enlever les valeurs impossibles", "Remove impossible values"],
  "Pulsacions, potència, cadència o altitud que salten de cop.": ["Pulsaciones, potencia, cadencia o altitud que saltan de golpe.", "Fréquence cardiaque, puissance, cadence ou altitude qui sautent d'un coup.", "Heart rate, power, cadence or altitude that suddenly jump."],
  "Refà la distància": ["Rehacer la distancia", "Recalculer la distance", "Rebuild the distance"],
  "Si falta o torna a zero (per exemple, en unir dos fitxers).": ["Si falta o vuelve a cero (por ejemplo, al unir dos archivos).", "Si elle manque ou repart de zéro (par exemple en fusionnant deux fichiers).", "If it's missing or resets to zero (for example, when joining two files)."],
  "Torna a calcular les voltes i el resum": ["Recalcular las vueltas y el resumen", "Recalculer les tours et le résumé", "Recalculate laps and summary"],
  "Es fa sol si falten o si hi ha canvis; marca-ho per forçar-ho.": ["Se hace solo si faltan o si hay cambios; márcalo para forzarlo.", "Se fait tout seul s'ils manquent ou s'il y a des changements ; cochez pour le forcer.", "Done automatically if missing or if something changed; tick to force it."],
  "Retalla": ["Recortar", "Couper", "Trim"],
  "l'inici": ["el inicio", "le début", "the start"],
  "el final": ["el final", "la fin", "the end"],
  "Repara i baixa el .fit": ["Reparar y descargar el .fit", "Réparer et télécharger le .fit", "Repair and download the .fit"],
  "Baixa en .gpx": ["Descargar en .gpx", "Télécharger en .gpx", "Download as .gpx"],
  "Què pot arreglar?": ["¿Qué puede arreglar?", "Que peut-il réparer ?", "What can it fix?"],
  "No s'ha pogut llegir {f}": ["No se ha podido leer {f}", "Impossible de lire {f}", "Couldn't read {f}"],
  "Molt malmès": ["Muy dañado", "Très abîmé", "Badly damaged"],
  "Reparable": ["Reparable", "Réparable", "Repairable"],
  "Correcte, amb detalls": ["Correcto, con detalles", "Correct, avec des détails", "OK, with minor issues"],
  "Correcte": ["Correcto", "Correct", "OK"],
  "Treu": ["Quitar", "Retirer", "Remove"],
  "{n} punts recuperats": ["{n} puntos recuperados", "{n} points récupérés", "{n} points recovered"],

  // diagnòstic
  "El CRC del fitxer no quadra": ["El CRC del archivo no cuadra", "Le CRC du fichier est faux", "The file CRC doesn't match"],
  "Strava i Garmin Connect el rebutgen. Es torna a calcular.": ["Strava y Garmin Connect lo rechazan. Se vuelve a calcular.", "Strava et Garmin Connect le refusent. Il est recalculé.", "Strava and Garmin Connect reject it. It gets recalculated."],
  "El CRC de la capçalera no quadra": ["El CRC de la cabecera no cuadra", "Le CRC de l'en-tête est faux", "The header CRC doesn't match"],
  "Es torna a calcular.": ["Se vuelve a calcular.", "Il est recalculé.", "It gets recalculated."],
  "La capçalera diu que el fitxer és buit": ["La cabecera dice que el archivo está vacío", "L'en-tête dit que le fichier est vide", "The header says the file is empty"],
  "Passa quan l'aparell s'apaga abans de tancar el fitxer. Es llegeix fins on hi ha dades.": ["Pasa cuando el aparato se apaga antes de cerrar el archivo. Se lee hasta donde hay datos.", "Cela arrive quand l'appareil s'éteint avant de fermer le fichier. Il est lu jusqu'au bout des données.", "It happens when the device shuts down before closing the file. It's read up to where the data ends."],
  "La capçalera diu que el fitxer és més llarg del que és": ["La cabecera dice que el archivo es más largo de lo que es", "L'en-tête dit que le fichier est plus long qu'il ne l'est", "The header says the file is longer than it is"],
  "Està tallat: es llegeix fins on hi ha dades.": ["Está cortado: se lee hasta donde hay datos.", "Il est tronqué : il est lu jusqu'au bout des données.", "It's truncated: it's read up to where the data ends."],
  "Capçalera estranya": ["Cabecera extraña", "En-tête bizarre", "Odd header"],
  "Se'n fa una de nova.": ["Se hace una nueva.", "On en refait un nouveau.", "A new one is written."],
  "No hi ha capçalera FIT": ["No hay cabecera FIT", "Pas d'en-tête FIT", "No FIT header"],
  "Es busquen els missatges directament.": ["Se buscan los mensajes directamente.", "Les messages sont recherchés directement.", "Messages are searched for directly."],
  "{n} bytes estranys abans de la capçalera": ["{n} bytes extraños antes de la cabecera", "{n} octets bizarres avant l'en-tête", "{n} odd bytes before the header"],
  "Es descarten.": ["Se descartan.", "Ils sont ignorés.", "They're discarded."],
  "Tros corromput de {n} bytes": ["Tramo corrupto de {n} bytes", "Morceau corrompu de {n} octets", "Corrupted chunk of {n} bytes"],
  "{k} trossos corromputs ({n} bytes)": ["{k} tramos corruptos ({n} bytes)", "{k} morceaux corrompus ({n} octets)", "{k} corrupted chunks ({n} bytes)"],
  "S'ha saltat i s'ha continuat llegint al primer missatge bo.": ["Se ha saltado y se ha seguido leyendo en el primer mensaje bueno.", "Il a été sauté et la lecture a repris au premier message valide.", "It was skipped and reading resumed at the next good message."],
  "Definició de missatges malmesa": ["Definición de mensajes dañada", "Définition de messages abîmée", "Damaged message definition"],
  "S'ha trobat el bit canviat i s'han recuperat els missatges que en depenien.": ["Se ha encontrado el bit cambiado y se han recuperado los mensajes que dependían de ella.", "Le bit modifié a été retrouvé et les messages qui en dépendaient ont été récupérés.", "The flipped bit was found and the messages that depended on it were recovered."],
  "{k} definicions de missatges malmeses": ["{k} definiciones de mensajes dañadas", "{k} définitions de messages abîmées", "{k} damaged message definitions"],
  "Hora refeta a {n} punts que no lligaven amb els del costat": ["Hora rehecha en {n} puntos que no cuadraban con los de al lado", "Heure refaite sur {n} points qui ne collaient pas avec leurs voisins", "Time rebuilt on {n} points that didn't match their neighbours"],
  "Distància refeta a {n} punts que saltaven": ["Distancia rehecha en {n} puntos que saltaban", "Distance refaite sur {n} points qui sautaient", "Distance rebuilt on {n} points that jumped"],
  "{n} missatges amb una hora impossible, fora": ["{n} mensajes con una hora imposible, fuera", "{n} messages avec une heure impossible, retirés", "{n} messages with an impossible time removed"],
  "{n} bytes illegibles al final": ["{n} bytes ilegibles al final", "{n} octets illisibles à la fin", "{n} unreadable bytes at the end"],
  "No s'hi ha trobat cap missatge bo.": ["No se ha encontrado ningún mensaje bueno.", "Aucun message valide n'y a été trouvé.", "No good message was found there."],
  "El fitxer s'acaba a mitges": ["El archivo se acaba a medias", "Le fichier s'arrête au milieu", "The file ends halfway"],
  "L'últim missatge està tallat i es descarta.": ["El último mensaje está cortado y se descarta.", "Le dernier message est coupé et il est ignoré.", "The last message is cut off and is discarded."],
  "Hi ha dades després del final declarat": ["Hay datos después del final declarado", "Il y a des données après la fin déclarée", "There's data after the declared end"],
  "Es recuperen ({n} bytes).": ["Se recuperan ({n} bytes).", "Elles sont récupérées ({n} octets).", "It's recovered ({n} bytes)."],
  "{n} bytes de més al final": ["{n} bytes de más al final", "{n} octets en trop à la fin", "{n} extra bytes at the end"],
  "Falta la identificació del fitxer": ["Falta la identificación del archivo", "L'identification du fichier manque", "The file ID is missing"],
  "Falta el resum de la sessió": ["Falta el resumen de la sesión", "Le résumé de la séance manque", "The session summary is missing"],
  "Sense resum, moltes plataformes no l'accepten. Es calcula amb els punts.": ["Sin resumen, muchas plataformas no lo aceptan. Se calcula con los puntos.", "Sans résumé, beaucoup de plateformes le refusent. Il est calculé à partir des points.", "Without a summary, many platforms reject it. It's calculated from the points."],
  "Falten les voltes": ["Faltan las vueltas", "Les tours manquent", "Laps are missing"],
  "Es calculen amb els punts.": ["Se calculan con los puntos.", "Ils sont calculés à partir des points.", "They're calculated from the points."],
  "Falta el missatge d'activitat": ["Falta el mensaje de actividad", "Le message d'activité manque", "The activity message is missing"],
  "S'afegeix.": ["Se añade.", "Il est ajouté.", "It gets added."],
  "No s'ha pogut recuperar cap punt": ["No se ha podido recuperar ningún punto", "Aucun point n'a pu être récupéré", "No points could be recovered"],
  "Aquest fitxer no té dades de la sortida.": ["Este archivo no tiene datos de la salida.", "Ce fichier ne contient pas de données de sortie.", "This file has no ride data."],
  "{n} punts amb l'hora enrere": ["{n} puntos con la hora hacia atrás", "{n} points dont l'heure recule", "{n} points with time going backwards"],
  "Es corregeix i es posen en ordre.": ["Se corrige y se ponen en orden.", "C'est corrigé et remis dans l'ordre.", "It's fixed and put back in order."],
  "{n} punts repetits": ["{n} puntos repetidos", "{n} points en double", "{n} duplicate points"],
  "Es deixa només el més complet.": ["Se deja solo el más completo.", "Seul le plus complet est gardé.", "Only the most complete one is kept."],
  "{n} salts d'hora de més d'un dia": ["{n} saltos de hora de más de un día", "{n} sauts d'heure de plus d'un jour", "{n} time jumps of more than a day"],
  "Es corregeix perquè la sortida quedi seguida.": ["Se corrige para que la salida quede seguida.", "C'est corrigé pour que la sortie soit continue.", "It's fixed so the ride is continuous."],
  "{n} punts amb l'hora de l'aparell sense GPS": ["{n} puntos con la hora del aparato sin GPS", "{n} points avec l'heure de l'appareil sans GPS", "{n} points with device time before GPS lock"],
  "L'hora era la del rellotge intern (abans del 2005). Es corregeix.": ["La hora era la del reloj interno (antes de 2005). Se corrige.", "L'heure était celle de l'horloge interne (avant 2005). C'est corrigé.", "The time came from the internal clock (before 2005). It gets fixed."],
  "{n} salts del GPS": ["{n} saltos del GPS", "{n} sauts du GPS", "{n} GPS jumps"],
  "Punts massa lluny dels del costat.": ["Puntos demasiado lejos de los de al lado.", "Points trop loin de leurs voisins.", "Points too far from their neighbours."],
  "{n} punts a (0,0)": ["{n} puntos en (0,0)", "{n} points en (0,0)", "{n} points at (0,0)"],
  "El GPS encara no tenia posició.": ["El GPS aún no tenía posición.", "Le GPS n'avait pas encore de position.", "The GPS didn't have a fix yet."],
  "{n} valors de pulsacions impossibles": ["{n} valores de pulsaciones imposibles", "{n} valeurs de fréquence cardiaque impossibles", "{n} impossible heart-rate values"],
  "{n} valors de potència impossibles": ["{n} valores de potencia imposibles", "{n} valeurs de puissance impossibles", "{n} impossible power values"],
  "{n} valors de cadència impossibles": ["{n} valores de cadencia imposibles", "{n} valeurs de cadence impossibles", "{n} impossible cadence values"],
  "{n} salts d'altitud": ["{n} saltos de altitud", "{n} sauts d'altitude", "{n} altitude jumps"],
  "Es refan amb els punts del costat.": ["Se rehacen con los puntos de al lado.", "Ils sont refaits avec les points voisins.", "They're rebuilt from the neighbouring points."],
  "La distància torna a zero {n} cops": ["La distancia vuelve a cero {n} veces", "La distance repart de zéro {n} fois", "The distance resets to zero {n} times"],
  "Es fa seguida.": ["Se hace seguida.", "Elle est rendue continue.", "It's made continuous."],
  "Falta la distància als punts": ["Falta la distancia en los puntos", "La distance manque dans les points", "The points have no distance"],
  "Es calcula amb el GPS.": ["Se calcula con el GPS.", "Elle est calculée avec le GPS.", "It's calculated from the GPS."],
  "El resum no quadra amb els punts": ["El resumen no cuadra con los puntos", "Le résumé ne correspond pas aux points", "The summary doesn't match the points"],
  "El resum diu {a} i els punts fan {b}.": ["El resumen dice {a} y los puntos dan {b}.", "Le résumé indique {a} et les points font {b}.", "The summary says {a} and the points add up to {b}."],
  "S'uniran {n} fitxers en un": ["Se unirán {n} archivos en uno", "{n} fichiers seront fusionnés en un seul", "{n} files will be joined into one"],
  "Per ordre d'hora, amb la distància seguida.": ["Por orden de hora, con la distancia seguida.", "Dans l'ordre chronologique, avec une distance continue.", "In time order, with continuous distance."],
  "El fitxer és correcte": ["El archivo es correcto", "Le fichier est correct", "The file is fine"],
  "Igualment el pots tornar a escriure, retallar o unir-lo amb un altre.": ["Igualmente puedes reescribirlo, recortarlo o unirlo con otro.", "Vous pouvez quand même le réécrire, le couper ou le fusionner avec un autre.", "You can still rewrite it, trim it or join it with another one."],

  // registre de la reparació
  "Error en reparar: {e}": ["Error al reparar: {e}", "Erreur pendant la réparation : {e}", "Repair error: {e}"],
  "Hora corregida a {n} punts ({k} trossos)": ["Hora corregida en {n} puntos ({k} tramos)", "Heure corrigée sur {n} points ({k} morceaux)", "Time fixed on {n} points ({k} chunks)"],
  "Afegits {n} missatges del fitxer {k}": ["Añadidos {n} mensajes del archivo {k}", "{n} messages ajoutés du fichier {k}", "Added {n} messages from file {k}"],
  "Missatges posats en ordre d'hora": ["Mensajes puestos en orden de hora", "Messages remis dans l'ordre chronologique", "Messages put in time order"],
  "{n} punts repetits o sense hora, fora": ["{n} puntos repetidos o sin hora, fuera", "{n} points en double ou sans heure, retirés", "{n} duplicate or untimed points removed"],
  "{n} missatges retallats": ["{n} mensajes recortados", "{n} messages coupés", "{n} messages trimmed"],
  "{n} posicions de GPS esborrades": ["{n} posiciones de GPS borradas", "{n} positions GPS effacées", "{n} GPS positions removed"],
  "{n} valors de pulsacions esborrats": ["{n} valores de pulsaciones borrados", "{n} valeurs de fréquence cardiaque effacées", "{n} heart-rate values removed"],
  "{n} valors de potència esborrats": ["{n} valores de potencia borrados", "{n} valeurs de puissance effacées", "{n} power values removed"],
  "{n} valors de cadència esborrats": ["{n} valores de cadencia borrados", "{n} valeurs de cadence effacées", "{n} cadence values removed"],
  "{n} valors de velocitat esborrats": ["{n} valores de velocidad borrados", "{n} valeurs de vitesse effacées", "{n} speed values removed"],
  "{n} altituds refetes": ["{n} altitudes rehechas", "{n} altitudes refaites", "{n} altitudes rebuilt"],
  "Distància feta seguida ({n} reinicis)": ["Distancia hecha seguida ({n} reinicios)", "Distance rendue continue ({n} remises à zéro)", "Distance made continuous ({n} resets)"],
  "Distància refeta amb el GPS": ["Distancia rehecha con el GPS", "Distance recalculée avec le GPS", "Distance rebuilt from GPS"],
  "Distància refeta amb la velocitat": ["Distancia rehecha con la velocidad", "Distance recalculée avec la vitesse", "Distance rebuilt from speed"],
  "Afegit l'inici del cronòmetre": ["Añadido el inicio del cronómetro", "Départ du chrono ajouté", "Timer start added"],
  "Afegit el final del cronòmetre": ["Añadido el final del cronómetro", "Arrêt du chrono ajouté", "Timer stop added"],
  "{n} voltes calculades": ["{n} vueltas calculadas", "{n} tours calculés", "{n} laps calculated"],
  "Resum de la sessió calculat": ["Resumen de la sesión calculado", "Résumé de la séance calculé", "Session summary calculated"],
  "Missatge d'activitat afegit": ["Mensaje de actividad añadido", "Message d'activité ajouté", "Activity message added"],
  "Identificació del fitxer refeta": ["Identificación del archivo rehecha", "Identification du fichier refaite", "File ID rebuilt"],
  "Fet. El fitxer nou es llegeix sense cap error.": ["Hecho. El archivo nuevo se lee sin ningún error.", "C'est fait. Le nouveau fichier se lit sans aucune erreur.", "Done. The new file reads without any errors."],
  "Fet, però el fitxer nou encara dona avisos.": ["Hecho, pero el archivo nuevo aún da avisos.", "C'est fait, mais le nouveau fichier donne encore des avertissements.", "Done, but the new file still shows warnings."],
  "{n} punts": ["{n} puntos", "{n} points", "{n} points"],
  "Capçalera, definicions i CRC nous": ["Cabecera, definiciones y CRC nuevos", "En-tête, définitions et CRC neufs", "New header, definitions and CRC"],

  // analitza
  "Primer obre un fitxer .fit a «Repara».": ["Primero abre un archivo .fit en «Reparar».", "Ouvrez d'abord un fichier .fit dans « Réparer ».", "First open a .fit file in “Repair”."],
  "No hi ha prou punts per analitzar.": ["No hay suficientes puntos para analizar.", "Pas assez de points pour analyser.", "Not enough points to analyse."],
  "{n} fitxers units": ["{n} archivos unidos", "{n} fichiers fusionnés", "{n} files joined"],
  "Temps": ["Tiempo", "Temps", "Time"],
  "Distància": ["Distancia", "Distance", "Distance"],
  "Arrossega sobre un gràfic per ampliar-lo · doble clic per tornar-hi": ["Arrastra sobre un gráfico para ampliarlo · doble clic para volver", "Faites glisser sur un graphique pour zoomer · double-clic pour revenir", "Drag over a chart to zoom in · double-click to reset"],
  "Perfil": ["Perfil", "Profil", "Profile"],
  "Potència i W′bal": ["Potencia y W′bal", "Puissance et W′bal", "Power and W′bal"],
  "Pulsacions": ["Pulsaciones", "Fréquence cardiaque", "Heart rate"],
  "Velocitat": ["Velocidad", "Vitesse", "Speed"],
  "Cadència": ["Cadencia", "Cadence", "Cadence"],
  "Zones de potència": ["Zonas de potencia", "Zones de puissance", "Power zones"],
  "Zones de pulsacions": ["Zonas de pulsaciones", "Zones cardiaques", "Heart-rate zones"],
  "Corba de potència": ["Curva de potencia", "Courbe de puissance", "Power curve"],
  "Esforços que buiden W′": ["Esfuerzos que vacían W′", "Efforts qui vident W′", "Efforts that drain W′"],
  "Recorregut": ["Recorrido", "Parcours", "Route"],
  "Mapa": ["Mapa", "Carte", "Map"],
  "Relleu": ["Relieve", "Relief", "Terrain"],
  "Sense fons": ["Sin fondo", "Sans fond", "No background"],
  "Apropa": ["Acercar", "Zoom avant", "Zoom in"],
  "Allunya": ["Alejar", "Zoom arrière", "Zoom out"],
  "Tota la sortida": ["Toda la salida", "Toute la sortie", "Whole ride"],
  "Arrossega per moure el mapa · roda o dos dits per fer zoom · doble clic per veure tota la sortida. El fons del mapa es baixa d'Internet; el fitxer no surt de l'aparell.": [
    "Arrastra para mover el mapa · rueda o dos dedos para hacer zoom · doble clic para ver toda la salida. El fondo del mapa se descarga de Internet; el archivo no sale del dispositivo.",
    "Faites glisser pour déplacer la carte · molette ou deux doigts pour zoomer · double-clic pour voir toute la sortie. Le fond de carte vient d'Internet ; le fichier ne quitte pas l'appareil.",
    "Drag to move the map · wheel or two fingers to zoom · double-click to see the whole ride. The map background is downloaded from the Internet; your file never leaves the device."],
  "En moviment": ["En movimiento", "En mouvement", "Moving time"],
  "Temps total": ["Tiempo total", "Temps total", "Elapsed time"],
  "Desnivell +": ["Desnivel +", "Dénivelé +", "Elevation gain"],
  "Vel. mitjana": ["Vel. media", "Vitesse moy.", "Avg speed"],
  "Vel. màxima": ["Vel. máxima", "Vitesse max.", "Max speed"],
  "Potència mitjana": ["Potencia media", "Puissance moy.", "Avg power"],
  "Potència normalitzada": ["Potencia normalizada", "Puissance normalisée", "Normalized power"],
  "Factor d'intensitat (NP / FTP)": ["Factor de intensidad (NP / FTP)", "Facteur d'intensité (NP / FTP)", "Intensity factor (NP / FTP)"],
  "Càrrega de l'entrenament": ["Carga del entrenamiento", "Charge d'entraînement", "Training load"],
  "Treball": ["Trabajo", "Travail", "Work"],
  "NP / pes": ["NP / peso", "NP / poids", "NP / weight"],
  "W′ mínim": ["W′ mínimo", "W′ minimum", "Lowest W′"],
  "FC mitjana": ["FC media", "FC moy.", "Avg HR"],
  "FC màxima": ["FC máxima", "FC max.", "Max HR"],
  "FC màx": ["FC máx", "FC max", "Max HR"],
  "màx": ["máx", "max", "max"],
  "Temperatura": ["Temperatura", "Température", "Temperature"],
  "Potència": ["Potencia", "Puissance", "Power"],
  "model integral": ["modelo integral", "modèle intégral", "integral model"],
  "model diferencial": ["modelo diferencial", "modèle différentiel", "differential model"],
  "* estimat (canvia-ho a «Ajustos»)": ["* estimado (cámbialo en «Ajustes»)", "* estimé (modifiable dans « Réglages »)", "* estimated (change it in “Settings”)"],
  "Posa la CP i el W′ a «Ajustos» per veure el W′bal.": ["Pon la CP y el W′ en «Ajustes» para ver el W′bal.", "Indiquez la CP et le W′ dans « Réglages » pour voir le W′bal.", "Set your CP and W′ in “Settings” to see W′bal."],
  "Posa l'FTP a «Ajustos».": ["Pon el FTP en «Ajustes».", "Indiquez la FTP dans « Réglages ».", "Set your FTP in “Settings”."],
  "Posa les pulsacions màximes a «Ajustos».": ["Pon las pulsaciones máximas en «Ajustes».", "Indiquez la FC maximale dans « Réglages ».", "Set your max heart rate in “Settings”."],
  "Cap esforç ha gastat més del 20 % del W′.": ["Ningún esfuerzo ha gastado más del 20 % del W′.", "Aucun effort n'a consommé plus de 20 % du W′.", "No effort used more than 20% of W′."],
  "Toca per ampliar-lo als gràfics": ["Toca para ampliarlo en los gráficos", "Touchez pour le zoomer dans les graphiques", "Tap to zoom into it on the charts"],
  "{d} a {p} W": ["{d} a {p} W", "{d} à {p} W", "{d} at {p} W"],
  "Recuperació": ["Recuperación", "Récupération", "Recovery"],
  "Resistència": ["Resistencia", "Endurance", "Endurance"],
  "Tempo": ["Tempo", "Tempo", "Tempo"],
  "Llindar": ["Umbral", "Seuil", "Threshold"],
  "VO₂ màx": ["VO₂ máx", "PMA", "VO₂ max"],
  "Anaeròbica": ["Anaeróbica", "Anaérobie", "Anaerobic"],
  "Neuromuscular": ["Neuromuscular", "Neuromusculaire", "Neuromuscular"],
  "Molt suau": ["Muy suave", "Très facile", "Very easy"],
  "Suau": ["Suave", "Facile", "Easy"],
  "Moderada": ["Moderada", "Modérée", "Moderate"],
  "Intensa": ["Intensa", "Intense", "Hard"],
  "Màxima": ["Máxima", "Maximale", "Maximum"],

  // ports
  "Ports i pujades": ["Puertos y subidas", "Cols et montées", "Climbs"],
  "Aquest fitxer no té altitud.": ["Este archivo no tiene altitud.", "Ce fichier n'a pas d'altitude.", "This file has no altitude."],
  "1 pujada · {m} m de desnivell": ["1 subida · {m} m de desnivel", "1 montée · {m} m de dénivelé", "1 climb · {m} m of climbing"],
  "El W′bal baixa de zero: la CP o el W′ són massa baixos.": ["El W′bal baja de cero: la CP o el W′ son demasiado bajos.", "Le W′bal passe sous zéro : la CP ou le W′ sont trop bas.", "W′bal drops below zero: CP or W′ is set too low."],
  "{n} pujades · {m} m de desnivell en ports": ["{n} subidas · {m} m de desnivel en puertos", "{n} montées · {m} m de dénivelé dans les cols", "{n} climbs · {m} m climbed on them"],
  "No hi ha cap pujada de més de 500 m al 3 % o més.": ["No hay ninguna subida de más de 500 m al 3 % o más.", "Aucune montée de plus de 500 m à 3 % ou plus.", "No climb longer than 500 m at 3% or more."],
  "Longitud": ["Longitud", "Longueur", "Length"],
  "Desnivell": ["Desnivel", "Dénivelé", "Elevation"],
  "Pendent": ["Pendiente", "Pente", "Gradient"],
  "Pendent màx.": ["Pendiente máx.", "Pente max.", "Max gradient"],
  "Pujada {k}": ["Subida {k}", "Montée {k}", "Climb {k}"],
  "Categoria": ["Categoría", "Catégorie", "Category"],
  "punts": ["puntos", "points", "points"],
  "km {a} → {b} · {h0} → {h1} m": ["km {a} → {b} · {h0} → {h1} m", "km {a} → {b} · {h0} → {h1} m", "km {a} → {b} · {h0} → {h1} m"],
  "Fitxa del coll: {km} km · {d} m · {p}%": ["Ficha del puerto: {km} km · {d} m · {p}%", "Fiche du col : {km} km · {d} m · {p}%", "Climb record: {km} km · {d} m · {p}%"],
  "Categoria segons metres × pendent: 4ª des de 8.000, 3ª 16.000, 2ª 32.000, 1ª 64.000 i Especial (HC) 80.000. Els noms surten d'OpenStreetMap (Catalunya, Espanya, Andorra i França).": [
    "Categoría según metros × pendiente: 4ª desde 8.000, 3ª 16.000, 2ª 32.000, 1ª 64.000 y Especial (HC) 80.000. Los nombres salen de OpenStreetMap (Cataluña, España, Andorra y Francia).",
    "Catégorie selon mètres × pente : 4e dès 8 000, 3e 16 000, 2e 32 000, 1re 64 000 et Hors catégorie (HC) 80 000. Les noms viennent d'OpenStreetMap (Catalogne, Espagne, Andorre et France).",
    "Category from metres × gradient: Cat 4 from 8,000, Cat 3 16,000, Cat 2 32,000, Cat 1 64,000 and HC 80,000. Names come from OpenStreetMap (Catalonia, Spain, Andorra and France)."],

  // ajustos
  "Les teves dades": ["Tus datos", "Vos données", "Your data"],
  "Serveixen per a les zones, el W′bal i els W/kg. Es desen en aquest aparell.": ["Sirven para las zonas, el W′bal y los W/kg. Se guardan en este dispositivo.", "Elles servent aux zones, au W′bal et aux W/kg. Elles sont enregistrées sur cet appareil.", "They're used for zones, W′bal and W/kg. They're saved on this device."],
  "FTP (W)": ["FTP (W)", "FTP (W)", "FTP (W)"],
  "Pes (kg)": ["Peso (kg)", "Poids (kg)", "Weight (kg)"],
  "Potència crítica, CP (W)": ["Potencia crítica, CP (W)", "Puissance critique, CP (W)", "Critical power, CP (W)"],
  "Pulsacions màximes (ppm)": ["Pulsaciones máximas (ppm)", "FC maximale (bpm)", "Max heart rate (bpm)"],
  "Model de W′bal": ["Modelo de W′bal", "Modèle de W′bal", "W′bal model"],
  "Diferencial (Froncioni-Skiba-Clarke)": ["Diferencial (Froncioni-Skiba-Clarke)", "Différentiel (Froncioni-Skiba-Clarke)", "Differential (Froncioni-Skiba-Clarke)"],
  "Integral (Skiba 2012)": ["Integral (Skiba 2012)", "Intégral (Skiba 2012)", "Integral (Skiba 2012)"],
  "Velocitat màxima creïble (km/h)": ["Velocidad máxima creíble (km/h)", "Vitesse maximale crédible (km/h)", "Highest believable speed (km/h)"],
  "Agafa els valors estimats de la sortida": ["Usar los valores estimados de la salida", "Prendre les valeurs estimées de la sortie", "Use the values estimated from the ride"],
  "Estimats d'aquesta sortida: {v}": ["Estimados de esta salida: {v}", "Estimés à partir de cette sortie : {v}", "Estimated from this ride: {v}"],
  "Fet": ["Hecho", "C'est fait", "Done"],
  "Què és el W′bal?": ["¿Qué es el W′bal?", "Qu'est-ce que le W′bal ?", "What is W′bal?"],
  "Quant a": ["Acerca de", "À propos", "About"],
  "Xoriguer FIT · versió": ["Xoriguer FIT · versión", "Xoriguer FIT · version", "Xoriguer FIT · version"],
  "· Funciona sense connexió.": ["· Funciona sin conexión.", "· Fonctionne hors ligne.", "· Works offline."],
  "ppm": ["ppm", "bpm", "bpm"],
};

// ---------------------------------------------------------------- blocs amb format (data-t)
const H = {
  r1: ["Archivos que <b>Strava, Garmin Connect o TrainingPeaks no quieren</b> porque el ciclocomputador se apagó o se colgó a media salida.",
    "Les fichiers que <b>Strava, Garmin Connect ou TrainingPeaks refusent</b> parce que le compteur s'est éteint ou a planté en pleine sortie.",
    "Files that <b>Strava, Garmin Connect or TrainingPeaks reject</b> because the bike computer died or froze mid-ride."],
  r2: ["Cabecera con el tamaño mal, <b>CRC</b> que no cuadra, tramos de bytes <b>corruptos</b> o el final cortado: se recuperan todos los puntos que se pueden leer.",
    "En-tête avec une mauvaise taille, <b>CRC</b> faux, morceaux d'octets <b>corrompus</b> ou fin tronquée : tous les points lisibles sont récupérés.",
    "Wrong size in the header, a <b>CRC</b> that doesn't match, <b>corrupted</b> chunks of bytes or a cut-off end: every readable point is recovered."],
  r3: ["Falta el <b>resumen</b> (sesión, vueltas, actividad): se vuelve a calcular con los puntos.",
    "Le <b>résumé</b> manque (séance, tours, activité) : il est recalculé à partir des points.",
    "The <b>summary</b> is missing (session, laps, activity): it's recalculated from the points."],
  r4: ["<b>Salidas partidas</b> en dos o más archivos: se unen en uno solo con la distancia seguida.",
    "<b>Sorties coupées</b> en deux fichiers ou plus : elles sont fusionnées en un seul avec une distance continue.",
    "<b>Rides split</b> into two or more files: they're joined into one with continuous distance."],
  r6: ["También abre <b>.gpx, .tcx, .pwx, .kml/.kmz, .csv y Polar .hrm</b>, y los que van dentro de <b>.zip o .gz</b> (la exportación de Strava o de Garmin Connect), aunque estén cortados. Los convierte a .fit.",
    "Il ouvre aussi les <b>.gpx, .tcx, .pwx, .kml/.kmz, .csv et Polar .hrm</b>, ainsi que ceux qui sont dans un <b>.zip ou .gz</b> (l'export de Strava ou de Garmin Connect), même tronqués. Il les convertit en .fit.",
    "It also opens <b>.gpx, .tcx, .pwx, .kml/.kmz, .csv and Polar .hrm</b> files, and those inside a <b>.zip or .gz</b> (Strava or Garmin Connect exports), even if truncated. It converts them to .fit."],
  r5: ["Saltos del GPS, horas equivocadas, pulsaciones o potencia imposibles.",
    "Sauts du GPS, heures erronées, fréquence cardiaque ou puissance impossibles.",
    "GPS jumps, wrong times, impossible heart rate or power."],
  wbal: ["El <b>W′</b> («W prima») es la energía que puedes gastar por encima de tu <b>potencia crítica</b> (CP) antes de reventar. Cada vez que vas por encima de la CP la gastas; cuando vas por debajo, se recupera poco a poco. El <b>W′bal</b> es lo que te queda en cada momento: si llega a cero, ya no puedes aguantar ese ritmo.",
    "Le <b>W′</b> (« W prime ») est l'énergie que vous pouvez dépenser au-dessus de votre <b>puissance critique</b> (CP) avant d'exploser. Chaque fois que vous êtes au-dessus de la CP, vous la dépensez ; en dessous, elle se recharge peu à peu. Le <b>W′bal</b> est ce qu'il vous reste à chaque instant : s'il tombe à zéro, vous ne pouvez plus tenir ce rythme.",
    "<b>W′</b> (“W prime”) is the energy you can spend above your <b>critical power</b> (CP) before you blow up. Every time you ride above CP you use it up; below CP it slowly comes back. <b>W′bal</b> is what you have left at each moment: if it hits zero, you can't hold that pace any more."],
  cp: ["Si no sabes la CP y el W′, Xoriguer FIT los estima con tus mejores medias entre 3 y 20 minutos. Salen mejor de una salida con esfuerzos a tope.",
    "Si vous ne connaissez pas votre CP ni votre W′, Xoriguer FIT les estime avec vos meilleures moyennes entre 3 et 20 minutes. Ils sont plus justes avec une sortie comportant des efforts à fond.",
    "If you don't know your CP and W′, Xoriguer FIT estimates them from your best averages between 3 and 20 minutes. They come out better from a ride with all-out efforts."],
};

function T(s, v) {
  let r = IX >= 0 && F[s] ? F[s][IX] : s;
  if (v) r = r.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
  return r;
}

function tradueix(arrel) {
  if (IX < 0) return;
  arrel.querySelectorAll('[data-t]').forEach(e => { const h = H[e.dataset.t]; if (h) e.innerHTML = h[IX]; });
  const w = document.createTreeWalker(arrel, NodeFilter.SHOW_TEXT, {
    acceptNode: n => (n.parentElement.closest('script,style,svg,[data-t]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
  for (let n; (n = w.nextNode());) {
    const t = n.nodeValue.trim();
    if (t && F[t]) n.nodeValue = n.nodeValue.replace(t, F[t][IX]);
  }
  arrel.querySelectorAll('[placeholder],[title],[aria-label]').forEach(e => {
    for (const a of ['placeholder', 'title', 'aria-label']) {
      const t = e.getAttribute(a);
      if (t && F[t]) e.setAttribute(a, F[t][IX]);
    }
  });
}

function canvia(l) {
  if (!CODIS.includes(l) || l === L) return;
  try { localStorage.setItem(CLAU, l); } catch (e) { /* res */ }
  location.reload();
}

document.documentElement.lang = L;
tradueix(document.body);
const sel = document.getElementById('idioma');
if (sel) {
  sel.replaceChildren(...IDIOMES.map(([c, n]) => { const o = document.createElement('option'); o.value = c; o.textContent = n; o.selected = c === L; return o; }));
  sel.onchange = () => canvia(sel.value);
}

window.T = T;
window.XFIT_IDIOMA = { L, IDIOMES, canvia, tradueix };
})();
