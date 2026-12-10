#!/usr/bin/env bash
# validar_todo.sh — REGRESIÓN COMPLETA de TORI en un solo comando.
# Correr SIEMPRE antes de entregar cualquier versión (reglas de oro 3 y 4).
#
# Uso:  bash validar_todo.sh /ruta/a/TORI_Praga_v5_XX.html
#
# Pasos:
#   1. Extraer los 5 bloques <script> y validarlos con node --check.
#   2. Prueba maestra del backup (round-trip de las 8 secciones + fotos).
#   3. Prueba de flujos vivos (saveToriParams, deleteLiqFactura → autosave → disco).
#   4. Nube (v5.111): flujo oficina → nube → consulta → factura online → oficina fusiona (Supabase simulado).
# Sale con código 0 solo si TODO pasa. Si algo falla: corregir y volver a correr TODO.
set -u
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HTML="${1:?Uso: bash validar_todo.sh /ruta/a/TORI_Praga_v5_XX.html}"
BLOQUES="${2:-/tmp/tori_bloques}"
PYTHON="${PYTHON:-python3}"   # en Windows: PYTHON="py -3" bash validar_todo.sh …
FALLOS=0

echo "══════════════════════════════════════════════════"
echo " REGRESIÓN TORI · $(basename "$HTML")"
echo "══════════════════════════════════════════════════"

echo ""
echo "── [1/4] Sintaxis de los 5 bloques (node --check) ──"
$PYTHON "$AQUI/extraer_bloques.py" "$HTML" --outdir "$BLOQUES" || FALLOS=$((FALLOS+1))

echo ""
echo "── [2/4] Prueba maestra del backup (round-trip) ──"
node "$AQUI/prueba_backup.js" "$BLOQUES" || FALLOS=$((FALLOS+1))

echo ""
echo "── [3/4] Flujos vivos (acciones reales → autosave → disco) ──"
node "$AQUI/prueba_flujos.js" "$BLOQUES" || FALLOS=$((FALLOS+1))

echo ""
echo "── [4/4] Nube (oficina → nube → consulta → factura online → oficina fusiona) ──"
node "$AQUI/prueba_nube.js" "$BLOQUES" || FALLOS=$((FALLOS+1))

echo ""
echo "══════════════════════════════════════════════════"
if [ "$FALLOS" -eq 0 ]; then
  echo " ★ REGRESIÓN COMPLETA: TODO PASÓ — se puede entregar."
  exit 0
else
  echo " ★ REGRESIÓN: $FALLOS etapa(s) FALLARON — NO entregar. Corregir y re-correr TODO."
  exit 1
fi
