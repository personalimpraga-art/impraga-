#!/usr/bin/env python3
"""
guardia_html.py — BARRERA DURA para herramientas HTML de un solo archivo de Praga
(TORI, Liquidador, Cobranza, Pipeline, Catálogo...).

No es una sugerencia: si sale con código 1, el archivo NO se entrega.
Convierte en reglas automáticas lo que Andrés pidió en sus preferencias y lo que
ya costó plata en bugs pasados.

Uso:
  python3 guardia_html.py ARCHIVO_v12.html [--anterior CARPETA_O_ARCHIVO ...]

  --anterior: versiones previas (archivos o carpetas). El número de versión del
              archivo nuevo debe ser MAYOR que todos ellos (nunca repetir número).
"""
import re, sys, os, json, subprocess, tempfile, argparse, pathlib

ROJO, VERDE, AMARILLO, FIN = "\033[31m", "\033[32m", "\033[33m", "\033[0m"
fallas, avisos = [], []

def falla(regla, msg): fallas.append((regla, msg))
def aviso(regla, msg): avisos.append((regla, msg))

def num_version(nombre):
    """TORI_Praga_v5_107.html -> (5,107); CALCULADORA_v8.html -> (8,)"""
    m = re.search(r"[_\-\s]v(\d+(?:[_.]\d+)*)", pathlib.Path(nombre).stem, re.I)
    return tuple(int(x) for x in re.split(r"[_.]", m.group(1))) if m else None

def base(nombre):
    """Nombre de la herramienta sin la versión: TORI_Praga_v5_107 -> tori_praga"""
    return re.split(r"[_\-\s]v\d", pathlib.Path(nombre).stem, flags=re.I)[0].lower()

def scripts_inline(html):
    out = []
    for m in re.finditer(r"<script\b([^>]*)>(.*?)</script>", html, re.S | re.I):
        attrs, cuerpo = m.group(1), m.group(2)
        if re.search(r"\bsrc\s*=", attrs) or not cuerpo.strip():
            continue
        tipo = re.search(r"type\s*=\s*[\"']([^\"']+)", attrs)
        tipo = tipo.group(1).lower() if tipo else "text/javascript"
        if tipo not in ("text/javascript", "application/javascript", "module"):
            continue  # json, plantillas, etc.
        linea = html[: m.start()].count("\n") + 1
        out.append((linea, tipo, cuerpo))
    return out

def g1_sintaxis(html):
    bloques = scripts_inline(html)
    if not bloques:
        aviso("G1", "No hay JavaScript inline que revisar.")
        return bloques
    chequeo = r"""
const fs=require('fs'),vm=require('vm');const bloques=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const r=[];for(const [linea,tipo,src] of bloques){try{
 if(tipo==='module') new vm.Script('(async()=>{'+src.replace(/^\s*import\b.*$/gm,'').replace(/^\s*export\s+(default\s+)?/gm,'')+'\n})',{filename:'linea_'+linea});
 else new vm.Script(src,{filename:'linea_'+linea});
}catch(e){r.push('bloque que empieza en la línea '+linea+': '+e.message)}}
console.log(JSON.stringify(r));"""
    with tempfile.TemporaryDirectory() as d:
        pj, pc = os.path.join(d, "b.json"), os.path.join(d, "c.js")
        json.dump(bloques, open(pj, "w"))
        open(pc, "w").write(chequeo)
        p = subprocess.run(["node", pc, pj], capture_output=True, text=True)
    if p.returncode != 0:
        falla("G1", "No se pudo correr Node: " + p.stderr[:300]); return bloques
    for e in json.loads(p.stdout or "[]"):
        falla("G1 Sintaxis", e)
    # Variables globales declaradas dos veces con let/const entre bloques = error al cargar
    decl = {}
    for linea, _, src in bloques:
        for m in re.finditer(r"^(?:let|const|class)\s+([A-Za-z_$][\w$]*)", src, re.M):
            decl.setdefault(m.group(1), []).append(linea)
    for nombre, lineas in decl.items():
        if len(lineas) > 1:
            falla("G1 Choque de variables", f"'{nombre}' se declara {len(lineas)} veces a nivel global (bloques en líneas {lineas}). Al abrir la app da error.")
    return bloques

def g2_diagnostico(js):
    if not re.search(r"window\.onerror\s*=|addEventListener\(\s*['\"]error['\"]", js):
        falla("G2 Panel de diagnóstico", "Falta capturar errores (window.onerror o addEventListener('error')).")
    if "unhandledrejection" not in js:
        falla("G2 Panel de diagnóstico", "Falta capturar promesas fallidas (unhandledrejection).")
    if not re.search(r"window\.diag\s*=", js):
        falla("G2 Panel de diagnóstico", "Falta exponer window.diag para avisos propios.")

def g3_almacenamiento(js):
    usa = re.search(r"localStorage\.setItem|indexedDB\.open", js)
    if not usa:
        return
    if "navigator.storage.estimate" not in js:
        falla("G3 Medidor de almacenamiento", "La app guarda datos pero no tiene medidor (navigator.storage.estimate).")
    if "localStorage.setItem" in js and "QuotaExceededError" not in js:
        falla("G3 Guardado a prueba de fallas", "Usa localStorage.setItem sin manejar QuotaExceededError (si se llena, se pierde lo guardado sin avisar).")

def g4_version(ruta, html, anteriores):
    v = num_version(ruta)
    if not v:
        falla("G4 Versión", "El nombre del archivo no tiene número de versión (_v1, _v2, _v5_107...)."); return
    txt = ".".join(map(str, v))
    if not re.search(r"v" + re.escape(txt).replace(r"\.", r"[._]") + r"\b", html):
        falla("G4 Versión", f"El nombre dice v{txt} pero dentro del archivo no aparece v{txt} (se ve una versión y se entrega otra).")
    prev = []
    for a in anteriores:
        p = pathlib.Path(a)
        archivos = list(p.glob("*.htm*")) if p.is_dir() else [p]
        for f in archivos:
            if f.resolve() == pathlib.Path(ruta).resolve():
                continue
            n = num_version(f.name)
            if n and base(f.name) == base(ruta): prev.append((n, f.name))
    if prev:
        mayor = max(prev)
        if v <= mayor[0]:
            falla("G4 Versión", f"v{txt} no es mayor que la anterior {mayor[1]}. Nunca se repite ni se baja el número.")

def g5_secretos(html):
    for m in re.finditer(r"eyJ[A-Za-z0-9_-]{10,}\.([A-Za-z0-9_-]{10,})\.[A-Za-z0-9_-]{10,}", html):
        import base64
        try:
            pl = m.group(1) + "=" * (-len(m.group(1)) % 4)
            datos = json.loads(base64.urlsafe_b64decode(pl))
            if datos.get("role") == "service_role":
                falla("G5 Secretos", "Hay una llave service_role de Supabase dentro del HTML: da acceso total a la base. Nunca va en el navegador.")
        except Exception:
            pass
    if re.search(r"\bsk-(?:ant-)?[A-Za-z0-9_-]{20,}", html):
        falla("G5 Secretos", "Hay una llave privada de API (sk-...) dentro del HTML.")
    if re.search(r"sb_secret_[A-Za-z0-9_-]{10,}", html):
        falla("G5 Secretos", "Hay una llave secreta de Supabase (sb_secret_) dentro del HTML.")

def g6_borrado(js):
    for patron, que in [(r"localStorage\.clear\(\)", "localStorage.clear()"),
                        (r"indexedDB\.deleteDatabase\(", "indexedDB.deleteDatabase(")]:
        for m in re.finditer(patron, js):
            ventana = js[max(0, m.start() - 600): m.start()]
            if not re.search(r"confirm\(|confirmar", ventana):
                falla("G6 Borrado sin confirmar", f"{que} se ejecuta sin pedir confirmación antes. Borra datos del usuario de un golpe.")

def g7_formato(js):
    # En Colombia el punto separa MILES: "6.000 m³" se lee seis mil. toFixed() pone punto decimal.
    for i, l in enumerate(js.splitlines(), 1):
        if ".toFixed(" in l and re.search(r"textContent|innerText|innerHTML|\$\{[^}]*toFixed|\+\s*['\"`]?\s*\w*\.toFixed|toFixed\([^)]*\)\s*\+", l) \
           and not re.search(r"csv|CSV|join\(\s*['\"][,;]", l):
            n3 = re.search(r"toFixed\(\s*[3-9]\s*\)", l)
            (falla if n3 else aviso)("G7 Formato Colombia",
                f"Línea de código {i}: muestra un número con toFixed() (punto decimal)"
                + (". Con 3 decimales '6.000' se lee SEIS MIL." if n3 else "; '67.3 m³' se presta a confusión.")
                + " Usar toLocaleString('es-CO', {maximumFractionDigits: 2}).")
            if n3: break
    if re.search(r"toLocaleString\(\s*['\"]en", js):
        aviso("G7 Formato", "Hay números con formato en inglés (toLocaleString('en...')); en Praga van 'es-CO' ($16.885).")

# ── Invariantes de TORI (bugs históricos ya pagados, §5 del mapa técnico) ──
TORI_INVARIANTES = [
    ("INV1", r"_toriDatosListos\s*&&\s*TORI\.facturas\.length\s*>\s*0",
     "renderEnCaminoPanel debe depurar EN CAMINO solo si _toriDatosListos && TORI.facturas.length > 0 (sin eso el arranque borra los contenedores)."),
    ("INV2", r"TORI\.params\s*=\s*p\b",
     "saveToriParams debe hacer TORI.params = p (sin eso el backup lleva parámetros viejos)."),
    ("INV3", r"\{\s*\.\.\.f\b",
     "_fsaWriteNow / exportarBackupConFotos deben copiar facturas con {...f} (una lista fija pierde 'meta')."),
    ("INV5", r"getAllKeys",
     "La lectura de PI2 meta debe usar getAllKeys (una lista fija pierde claves)."),
    ("INV6", r"_pcSelfHeal",
     "Debe existir _pcSelfHeal (repara docs de Producción China con unidades en 0)."),
    ("INV8", r"triggerAutosave\(\s*['\"]distribuidor['\"]",
     "DIST.lsSet debe disparar triggerAutosave('distribuidor')."),
    ("INV8b", r"reloadStored",
     "Debe existir DIST.reloadStored() para recargar el Distribuidor tras restaurar."),
]
TORI_CLAVES_BACKUP = ["tori_params", "praga_cost_db_v1", "praga_china_db_v1", "praga_cubicaje_db_v1",
                      "praga_reorden_history_v1", "praga_reorden_params", "tori_dist_overrides",
                      "tori_dist_seeded", "tori_dist_nuevos"]

def g8_tori(js):
    for cod, patron, msg in TORI_INVARIANTES:
        if not re.search(patron, js):
            falla(f"G8 TORI {cod}", msg)
    m = re.search(r"_buildSnapshotData[\s\S]{0,6000}", js)
    if not m:
        falla("G8 TORI backup", "No se encuentra _buildSnapshotData (el backup completo).")
    else:
        for k in TORI_CLAVES_BACKUP:
            if k not in m.group(0) and k in js:
                falla("G8 TORI backup", f"La clave '{k}' existe en TORI pero no viaja en el backup (_buildSnapshotData).")

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("archivo")
    ap.add_argument("--anterior", nargs="*", default=[])
    a = ap.parse_args()
    html = open(a.archivo, encoding="utf-8", errors="replace").read()
    bloques = g1_sintaxis(html)
    js = "\n".join(b[2] for b in bloques)
    g2_diagnostico(js); g3_almacenamiento(js); g4_version(a.archivo, html, a.anterior)
    g5_secretos(html); g6_borrado(js); g7_formato(js)
    es_tori = bool(re.search(r"TORI_Praga|Torre Integraci", html))
    if es_tori:
        g8_tori(js)

    print("═" * 60)
    print(f" GUARDIA PRAGA · {os.path.basename(a.archivo)}" + ("  [modo TORI]" if es_tori else ""))
    print("═" * 60)
    for r, m in fallas: print(f"{ROJO}✗ {r}{FIN}: {m}")
    for r, m in avisos: print(f"{AMARILLO}△ {r}{FIN}: {m}")
    if fallas:
        print(f"\n{ROJO}★ BLOQUEADO: {len(fallas)} regla(s) rota(s). NO se entrega. Corregir y volver a correr.{FIN}")
        sys.exit(1)
    print(f"{VERDE}★ PASA la guardia ({len(bloques)} bloque(s) de código revisados).{FIN}")

if __name__ == "__main__":
    main()
