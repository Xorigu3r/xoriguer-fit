"""Construeix Xoriguer FIT per a Windows i Android a partir de la web (l'app és la mateixa a tot arreu).

  python eines/construeix.py            -> tot
  python eines/construeix.py windows    -> només dist/XoriguerFIT-Instalador.exe
  python eines/construeix.py android    -> només dist/XoriguerFIT.apk

Les dues apps PORTEN la web dins (no carreguen res d'Internet): funcionen sense connexió i les sortides
no surten de l'aparell. L'APK, a més, s'actualitza sola sense reinstal·lar (xoriguer-actualitza.js +
XoriguerActualitza.java, versio.json a xoriguer.dev/versions/fit/). L'EXE cal tornar-lo a construir.
"""
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw

AQUI = Path(__file__).resolve().parent.parent
DOC = AQUI.parent
EMP = AQUI / "empaquetar"
DIST = AQUI / "dist"
TOOLS = Path.home() / "android-tools"
APKS = DOC / "XoriguerAPKs"          # plantilles natives (pont, actualitza, obliga, avís) i package.json de Capacitor
QR = DOC / "Xoriguer-QR"              # d'on es copien els node_modules la primera vegada (mateixes versions)
PKG = "cat.xoriguer.fit"
NOM_ICONA = "FIT"                     # nom sota la icona d'Android: sense «Xoriguer»
VERSIO_NOM, VERSIO_CODI = "1.2.0", 1
FONS = "#1E2A3B"                      # Blau pissarra
FONS_ICONA = "#233349"                # el mateix fons que icons/maskable-512.png
WEB = ["index.html", "manifest.json", "xoriguer-actualitza.js", "css", "js", "marca", "icons", "colls"]
DENS = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}


def run(cmd, cwd, env=None):
    print("  $", " ".join(map(str, cmd)))
    r = subprocess.run(cmd, cwd=cwd, env=env, shell=(os.name == "nt"))
    if r.returncode:
        raise SystemExit(f"Ha fallat: {' '.join(map(str, cmd))}")


def copia_www(dest):
    if dest.exists():
        shutil.rmtree(dest)
    dest.mkdir(parents=True)
    for f in WEB:
        o = AQUI / f
        (shutil.copytree if o.is_dir() else shutil.copy2)(o, dest / f)


def node_modules(dest, origen):
    if not (dest / "node_modules").exists():
        if (origen / "node_modules").exists():
            print("  copiant node_modules de", origen)
            shutil.copytree(origen / "node_modules", dest / "node_modules", symlinks=True)
        else:
            run(["npm", "install", "--no-audit", "--no-fund"], dest)


# ------------------------------------------------------------------ icones (de icons/, les mateixes de la web)
def simbol(n, ocupa):
    """El falcó (icons/simbol.png) centrat en un quadrat transparent de n px, amb amplada = ocupa·n."""
    s = Image.open(AQUI / "icons" / "simbol.png").convert("RGBA")
    w = round(n * ocupa); h = round(s.size[1] * w / s.size[0])
    s = s.resize((w, h), Image.LANCZOS)
    im = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    im.alpha_composite(s, ((n - w) // 2, (n - h) // 2))
    return im


def icones_escriptori(e):
    gran = Image.open(AQUI / "icons" / "icon-512.png").convert("RGBA")
    gran.save(e / "icona.png")
    mides = [16, 24, 32, 48, 64, 128, 256]
    gran.resize((256, 256), Image.LANCZOS).save(e / "icona.ico", format="ICO", sizes=[(m, m) for m in mides])


def icones_android(res):
    mask = Image.open(AQUI / "icons" / "maskable-512.png").convert("RGBA")
    for d, k in DENS.items():
        mp = res / f"mipmap-{d}"
        mp.mkdir(exist_ok=True)
        n = round(48 * k)
        # clàssica: quadrat arrodonit; rodona: cercle
        q = mask.resize((n, n), Image.LANCZOS)
        m = Image.new("L", (n * 4, n * 4), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, n * 4 - 1, n * 4 - 1), radius=n * 4 * 0.22, fill=255)
        r = q.copy(); r.putalpha(m.resize((n, n), Image.LANCZOS)); r.save(mp / "ic_launcher.png", optimize=True)
        m = Image.new("L", (n * 4, n * 4), 0); ImageDraw.Draw(m).ellipse((0, 0, n * 4 - 1, n * 4 - 1), fill=255)
        r = q.copy(); r.putalpha(m.resize((n, n), Image.LANCZOS)); r.save(mp / "ic_launcher_round.png", optimize=True)
        # adaptativa (108 dp; zona segura de 66 dp)
        f = round(108 * k)
        simbol(f, 0.56).save(mp / "ic_launcher_foreground.png", optimize=True)
        Image.new("RGB", (f, f), FONS_ICONA).save(mp / "ic_launcher_background.png", optimize=True)
        # pantalla d'inici d'Android 12+
        dr = res / f"drawable-{d}"; dr.mkdir(exist_ok=True)
        simbol(round(288 * k), 0.50).save(dr / "splash_icona.png", optimize=True)
    xml = ('<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
           '    <background android:drawable="@mipmap/ic_launcher_background" />\n'
           '    <foreground android:drawable="@mipmap/ic_launcher_foreground" />\n</adaptive-icon>\n')
    (res / "mipmap-anydpi-v26").mkdir(exist_ok=True)
    for f in ("ic_launcher.xml", "ic_launcher_round.xml"):
        (res / "mipmap-anydpi-v26" / f).write_text(xml, encoding="utf-8")
    (res / "values" / "ic_launcher_background.xml").write_text(
        f'<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">{FONS_ICONA}</color>\n</resources>\n', encoding="utf-8")
    (res / "values" / "xoriguer_inici.xml").write_text(
        f'<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="xoriguer_inici_fons">{FONS}</color>\n</resources>\n', encoding="utf-8")
    st = res / "values" / "styles.xml"
    s = st.read_text(encoding="utf-8")
    nou = ('<style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">\n'
           '        <item name="android:background">@drawable/splash</item>\n'
           '        <item name="windowSplashScreenBackground">@color/xoriguer_inici_fons</item>\n'
           '        <item name="windowSplashScreenAnimatedIcon">@drawable/splash_icona</item>\n'
           '        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>\n'
           '    </style>')
    st.write_text(re.sub(r'<style name="AppTheme\.NoActionBarLaunch"[^>]*>.*?</style>', nou, s, flags=re.S), encoding="utf-8")
    # splash.png (Android < 12): el fons de l'app amb el falcó al mig (treu el logo de Capacitor)
    for p in res.glob("drawable*/splash.png"):
        w, h = Image.open(p).size
        im = Image.new("RGBA", (w, h), FONS)
        c = simbol(min(w, h), 0.42)
        im.alpha_composite(c, ((w - c.size[0]) // 2, (h - c.size[1]) // 2))
        im.convert("RGB").save(p, optimize=True)


# ------------------------------------------------------------------ Windows
def windows():
    print("== Windows (instal·lador)")
    e = EMP / "escriptori"
    copia_www(e / "www")
    icones_escriptori(e)
    pj = json.loads((e / "package.json").read_text(encoding="utf-8"))
    pj["version"] = VERSIO_NOM
    (e / "package.json").write_text(json.dumps(pj, ensure_ascii=False, indent=2), encoding="utf-8")
    node_modules(e, QR / "escriptori")
    run(["npx", "electron-builder", "--win", "nsis"], e)
    DIST.mkdir(exist_ok=True)
    shutil.copy2(DIST / "escriptori" / "XoriguerFIT-Instalador.exe", DIST / "XoriguerFIT-Instalador.exe")
    print("  ->", DIST / "XoriguerFIT-Instalador.exe")


# ------------------------------------------------------------------ Android
def android():
    print("== Android (APK)")
    d = EMP / "android"
    d.mkdir(parents=True, exist_ok=True)
    copia_www(d / "www")
    pj = json.loads((APKS / "package.json").read_text(encoding="utf-8"))
    pj["name"] = "xoriguer-fit-android"
    (d / "package.json").write_text(json.dumps(pj, indent=2), encoding="utf-8")
    (d / "capacitor.config.json").write_text(json.dumps({
        "appId": PKG, "appName": NOM_ICONA, "webDir": "www",
        "android": {"backgroundColor": FONS, "adjustMarginsForEdgeToEdge": "auto"},
    }, ensure_ascii=False, indent=2), encoding="utf-8")
    node_modules(d, QR / "android")
    if not (d / "android").exists():
        run(["npx", "cap", "add", "android"], d)
    run(["npx", "cap", "sync", "android"], d)

    a = d / "android" / "app"
    main = a / "src" / "main"
    java = main / "java" / Path(*PKG.split("."))
    java.mkdir(parents=True, exist_ok=True)
    pl = APKS / "plantilla"
    for f in ("XoriguerActualitza.java", "XoriguerPont.java"):
        (java / f).write_text((pl / f).read_text(encoding="utf-8").replace("__PKG__", PKG), encoding="utf-8")
    (java / "MainActivity.java").write_text(
        f"package {PKG};\n\nimport android.os.Bundle;\nimport com.getcapacitor.BridgeActivity;\n\n"
        "public class MainActivity extends BridgeActivity {\n"
        "    @Override\n    public void onCreate(Bundle savedInstanceState) {\n"
        "        registerPlugin(XoriguerPont.class);\n        registerPlugin(XoriguerActualitza.class);\n        super.onCreate(savedInstanceState);\n    }\n}\n",
        encoding="utf-8")
    shutil.copy2(pl / "xoriguer-pont.js", main / "assets" / "xoriguer-pont.js")   # baixades (<a download>) i compartir
    sys.path.insert(0, str(pl))
    from tria import posa_tria   # «tria un fitxer» amb Xoriguer Arxius
    posa_tria(java, PKG, main)
    from avis import posa_avis   # XoriguerPont necessita AvisApk.java (sense drecera: ja hi ha XoriguerActualitza)
    posa_avis(java, PKG, main, drecera=False)

    # permisos: només Internet (versio.json i noms dels colls ja van dins)
    man = (main / "AndroidManifest.xml").read_text(encoding="utf-8")
    man = re.sub(r'\s*<uses-permission android:name="(?!android.permission.INTERNET)[^"]+" />', "", man)
    (main / "AndroidManifest.xml").write_text(man, encoding="utf-8")
    from obliga import posa_obliga   # actualització obligatòria de l'APK: després dels permisos
    posa_obliga(java, PKG, main, "fit")

    g = (a / "build.gradle").read_text(encoding="utf-8")
    g = re.sub(r"versionCode \d+", f"versionCode {VERSIO_CODI}", g)
    g = re.sub(r'versionName "[^"]*"', f'versionName "{VERSIO_NOM}"', g)
    if "androidx.webkit:webkit" not in g:
        g = g.replace("dependencies {", 'dependencies {\n    implementation "androidx.webkit:webkit:1.12.1"', 1)
    (a / "build.gradle").write_text(g, encoding="utf-8")
    icones_android(main / "res")

    env = dict(os.environ, JAVA_HOME=str(TOOLS / "jdk"), ANDROID_HOME=str(TOOLS / "sdk"))
    dd = d / "android"
    run([str(dd / "gradlew.bat") if os.name == "nt" else "./gradlew", "assembleDebug", "--no-daemon", "-q"], dd, env)
    DIST.mkdir(exist_ok=True)
    shutil.copy2(a / "build" / "outputs" / "apk" / "debug" / "app-debug.apk", DIST / "XoriguerFIT.apk")
    print("  ->", DIST / "XoriguerFIT.apk")


if __name__ == "__main__":
    que = sys.argv[1:] or ["windows", "android"]
    if "windows" in que:
        windows()
    if "android" in que:
        android()
