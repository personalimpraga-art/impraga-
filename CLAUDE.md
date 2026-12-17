# CLAUDE.md — Wiki maestra del proyecto TORI · Praga

> **Qué es este archivo:** la fuente única de verdad del proyecto. Claude lo lee al
> empezar cualquier sesión; Andrés lo actualiza cuando cambia una regla de negocio
> o se entrega una versión. Si algo aquí contradice el código de TORI, el código
> manda — y este archivo se corrige.
>
> **Última actualización:** 2026-12-17 · **Versión vigente de TORI: v5_120** · **Oficina = TORI.exe con nube (oficial desde la tarde del 2026-12-10) · Consulta desde cualquier lugar = https://tori-praga.netlify.app**

---

## 1. Qué es TORI y para quién trabaja

TORI (Torre Integración · Praga) es la herramienta de gestión de **Praga**, importadora
colombiana de Andrés: 12 años de operación, compra en China, vende a crédito en
Colombia, capital propio sin deuda.

Es **un solo archivo HTML** (~750KB). No tiene servidor ni conexión con Claude:
Claude trabaja sobre copias del archivo y devuelve versiones nuevas.

### Dónde corre TORI — decisión FINAL de Andrés (2026-12-10, tarde)

| Rol | Dónde | Qué hace |
|---|---|---|
| **OFICINA (oficial, dueño de los datos)** | **TORI.exe** (Electron, carpeta TORI del PC de la oficina) | Trabaja normal; guarda en la bóveda del PC y en `Documentos\Backups TORI`; con ☁ en rol **"PC de la oficina"** sube a Supabase todo SIN fotos y baja/fusiona antes de subir. |
| **CONSULTA (desde cualquier lugar)** | **https://tori-praga.netlify.app** (mismo HTML publicado en Netlify, proyecto `tori-praga`) | Entra con correo + contraseña de Supabase Auth; ve todo lo que subió la oficina, fotos como recuadro gris, saca Excel SIN fotos y puede subir facturas nuevas a la Liquidación. |
| App de escritorio de Claude (artefacto) | https://claude.ai/artifact/KoiitE9UscodfbEe9dNaTC (slug `984a6be5-a035-4e51-a010-df0287d25ddb`) | Sigue publicada y el HTML la sigue soportando (capa `toriCompat`), pero **NO es la oficial**: dentro del artefacto la CSP bloquea la salida a Supabase, así que allí la nube no funciona. Fue "oficial" solo unas horas la mañana del 2026-12-10. |

Por qué: Andrés quería ver y descargar la información del Liquidador desde Chía
o cualquier otro lugar con contraseña. El artefacto de Claude no puede hablar con
Supabase; el .exe sí (esquema `tori://` con fetch/CORS habilitados, sin CSP). Se
descartó el transporte curl.exe/childProcess dentro del artefacto y la base de
datos propia de los artefactos (sin probar).

- **Toda versión nueva conserva la capa `<script id="toriCompat">`** (ver v5_110
  en §6) y usa `toriConfirm`/`toriPrompt` (nunca `confirm()`, `prompt()` ni
  `alert()` nativos): así el mismo archivo corre en el .exe, en Netlify y en el
  artefacto.
- **Cómo se entrega una versión nueva (v5_112 en adelante):** Claude crea la
  versión desde la vigente, corre la regresión completa (en Windows
  `PYTHON="py -3"`), sube el HTML y esta wiki a la rama principal de GitHub, y:
  1. **Oficina:** Andrés arrastra el HTML encima de `ACTUALIZAR_FACIL.bat` y
     reabre TORI.exe (ver abajo).
  2. **Consulta:** Claude publica el mismo HTML en Netlify `tori-praga` (skill
     `publicar-app-praga`; el paquete lleva `index.html` que redirige +
     `tori_nube_config.json` con URL + clave pública + rol online, sin
     contraseñas). Si el deploy por CLI/MCP está bloqueado, Andrés arrastra el
     zip en app.netlify.com → tori-praga → Deploys.
  3. Republicar el artefacto de Claude es opcional (publish_files con el slug y
     la `base_version` de get_artifact).
- **Nube (desde v5_111, fase 1 sin fotos):** el PC de la oficina es el DUEÑO de
  los datos y, además de guardar en disco, sube a Supabase un snapshot SIN fotos
  (por sección y por factura, solo lo que cambió, tabla `tori_nube` en el
  proyecto `praga-retail`; **no tocar `praga-cobranza`**). La consulta baja lo
  último, no escribe en disco ni pide permisos, y solo puede subir facturas
  nuevas a la Liquidación; al recargar esa factura en la oficina con fotos (mismo
  Nº y proveedor) se REEMPLAZA, no se duplica. La oficina baja y fusiona antes de
  subir y JAMÁS borra datos locales por lo que diga la nube. Configuración: ☁ en
  la barra superior (URL del proyecto + clave pública + correo/contraseña; quedan
  en localStorage y viajan en el backup; la sesión NO viaja). Esquema SQL en
  `nube/supabase_tori_nube.sql` (APLICADO el 2026-12-10); **ninguna clave,
  correo ni contraseña va al repo**. Transporte: `fetch` directo. Fase 2
  (fotos en la nube) no está decidida.

### El .exe de Electron (la OFICINA oficial) — desde 2026-07-23

TORI ya **no corre en Chrome**: corre como aplicación de escritorio (**TORI.exe**,
Electron) construida desde la carpeta `desktop/` de este repo. Los datos viven en
la bóveda del PC (`AppData\TORI`), aparte del navegador y sin límites; hay respaldo
automático en `Documentos\Backups TORI`. El HTML de TORI va DENTRO del paquete como
copia byte-idéntica (`desktop/app/tori.html`) — el envoltorio no toca ni una función.

**Cómo instala Andrés cada versión nueva (recordárselo en CADA entrega):**
1. Claude entrega el `TORI_Praga_v5_XX.html` nuevo.
2. Andrés lo **arrastra encima de `ACTUALIZAR_FACIL.bat`** (carpeta TORI de su PC).
   Ese .bat copia el HTML a `app/` y a la copia interna del `.exe`
   (`dist/TORI-win32-x64/resources/app/app/tori.html`) — sin npm, sin internet, 1 segundo.
3. Cierra y reabre TORI.exe → el pill morado de la barra lateral muestra la versión nueva.
4. Sus datos nunca se tocan; la versión anterior queda como `app/tori_anterior.html`.

**`RECONSTRUIR_COMPLETO.bat`** (npm install + empaquetar, necesita internet) solo se
usa la primera vez o cuando Claude cambie la cáscara (`desktop/main.js`, `vendor/`,
ícono) — en ese caso Claude debe avisarlo EXPLÍCITAMENTE en la entrega. Ambos .bat
dejan registro (`registro_actualizar.txt` / `registro_reconstruir.txt`): si algo
falla, Andrés manda ese archivo al chat.

**Está CALIENTE EN PRODUCCIÓN** con datos valiosos: facturas con fotos, base de
proveedores China, macro de inventario, costos. Todo cambio se trata como cirugía
en un sistema crítico.

### La cadena de suministro (el modelo mental de todo)

```
Fábrica China  →  🚢 En camino  →  🏬 Bodega San Benito  →  Tienda
(Producción      (contenedor       (bodega                 (stock del
 China)           navegando)        intermedia)             macro)
```

Las facturas del Liquidador SON los contenedores: un Excel con fotos por contenedor.

### Módulos

Hub Unificado · **Liquidador** (facturas/contenedores, costos, precios) ·
**Motor Praga Reorden** (Dashboard, Orden de Compra, Stock y Liquidación,
Tendencias, Costos, China, Distribuidor, Faltantes, Parámetros) ·
**PI2 Catálogo** · Verificar Igualdad · Importar Archivos.

---

## 2. Reglas de oro (innegociables — resumen)

1. **Nueva versión en cada cambio.** Nunca se edita el original: v5_68 → v5_69,
   actualizando el número interno. El script `nueva_version.py` lo hace y verifica.
2. **No dañar a TORI.** Cambios quirúrgicos con verificación exacta; no se toca
   lógica numérica ni clasificaciones sin pedido explícito.
3. **Revisar antes de entregar.** Se prueba con datos reales y se demuestra.
   Si una prueba falla: corregir y volver a correr TODO.
4. **Regresión obligatoria**: los 5 bloques validan + prueba maestra del backup +
   flujos vivos (`validar_todo.sh`). Todo verde o no se entrega.
5. **Todo cambio de persistencia viaja en el backup.** TORI_PRAGA_backup.json
   debe seguir siendo la copia COMPLETA de TORI.
6. **Entrega**: archivo en outputs + resumen en español (qué se cambió, qué se
   probó, qué dio cada prueba) + recordar reemplazar la versión en el proyecto.

---

## 3. Reglas de negocio vigentes (LA SECCIÓN QUE ANDRÉS EDITA)

> Cuando la junta o la operación cambie una regla, se edita AQUÍ y se avisa a
> Claude en la siguiente sesión para actualizar TORI si aplica.

### Decisiones de la junta directiva
- **Límites por contenedor**: BOLSO / BILLETERA / CORREA / RIÑONERA = **12** por
  contenedor · CORTINA DE BAÑO = **20** por contenedor.
- Contenedores de ~**67–80 m³** efectivos.
- Mercancía **nueva dosificada** (no concentrada en un solo contenedor).
- Tier **A/B/C por velocidad de venta**: lo rápido tiene prioridad.
- **Marroquinería** (definición de Andrés, 2026-08-03, para filtros y análisis):
  BOLSO, BILLETERA, RIÑONERA, MORRAL, MONEDERO, COSMETIQUERA, CARTUCHERA, CORREA,
  LONCHERA — por palabra del nombre (BOLSO CON MONEDERO / BOLSO CON CARTUCHERA
  caen por BOLSO). Las referencias que empiezan por **PG** son de un proveedor
  aparte y se filtran como grupo propio.

### Reglas de la cadena
- Una referencia **NO debe estar en 2+ eslabones a la vez** (Stock / San Benito /
  En camino / Fábrica). La vista 🔁 Repetidos es la oficial para detectarlo, con
  nombres de doc/factura visibles y orden de columnas Stock → SB → En camino → Fábrica.
- **Segunda oportunidad 🔄** (regla de Andrés, 2026-08-04): una referencia de
  Rotación > límite puede devolverse A MANO a la Orden Sugerida ("quizás en esta
  importación no se vendió bien"). Vale por LA IMPORTACIÓN VIGENTE: al llegar
  mercancía nueva (entrada más reciente en el macro) la oportunidad se consume
  sola, y si el ciclo nuevo también pasa el límite de días, vuelve a Rotación >
  límite — SOLO un nuevo toque manual la revive. Clave `tori_segunda_oport_v1`
  (viaja en el backup).
- **Traslados San Benito** (semáforo): TRAER (sin stock en tienda, verde) ·
  EVALUAR (stock ≤10, amarillo) · NO TRAER (hay stock, rojo). Refs que solo están
  en SB salen como TRAER "(no está en el macro)".

### Reglas de datos de proveedores
- Referencias formato `210-102` o `PG0001`. Categorías por palabras clave del nombre.
- **Gemelos con "/"** (regla de Andrés, 2026-10-08): `225-96` y `225-96/Q168` son
  el **MISMO producto** — lo que va después de la barra es el código de fábrica del
  empaque de una importación. **El producto es lo que va ANTES de la "/"**, y TODA
  la cadena lo trata como uno solo: se pide UNA vez, el stock de un gemelo bloquea
  el pedido del otro, y Repetidos/San Benito/En camino/Fábrica/vetos/Datos China lo
  reconocen. Se agrupa SIEMPRE por lo de antes de la barra (PG0024/YM88153 y
  PG0025/YM88153 son productos distintos). Los códigos con **dos o más barras**
  (`8814/8813/8811/301`, sets) **no aplican**: quedan como están.
- Los proveedores mandan archivos **imperfectos**: el caso YUGIN (solo descripciones
  chinas y tiendas, sin precios) es normal. Regla: una fila vale con AL MENOS UN
  dato útil, y **un archivo sin precios JAMÁS borra precios ya guardados**.
- La base de proveedores China es dato CRÍTICO para Andrés.
- El backup que Andrés usa es el **automático a disco** (TORI_PRAGA_backup.json),
  no el botón manual.

### Preferencias de construcción
- **Número de versión SIEMPRE visible** en la barra lateral (pill morado junto a
  "TORI"), en formato `v5.XX` para que `nueva_version.py` lo suba solo. Así Andrés
  distingue qué versión corre sin miedo a equivocarse al actualizar.
- UI y mensajes en español · números formato Colombia ($16.885).
- Estética Apple/iOS: cards blancas, segmented controls, focus morado,
  botones btn-brand / btn-green / btn-rust.
- Medidor de almacenamiento + guardado failsafe + panel de diagnóstico flotante.

---

## 4. El equipo de skills (quién hace qué)

| Skill | En cristiano | Cuándo actúa |
|---|---|---|
| **tori-engineering** | El jefe de taller: reglas de la casa, mapa técnico, y la regresión que protege el backup completo | SIEMPRE que se toque TORI |
| **tori-excel-auditor** | Inspector de calidad de los Excel: relee cada archivo generado y verifica títulos ES/CN, números, fotos y formato | Cambios a exports de Excel |
| **tori-parsers** | Probador de archivos de proveedores: muestra qué leerá TORI de un Excel ANTES de que entre a la base | Archivos de proveedores / cambios a parsers |
| **tori-motor-distribuidor** | Auditor de reglas con plata: repetidos en la cadena, límites de la junta, tiers | Cambios a bloques 1 o 4 |
| **tori-entrega** | El acta de entrega: changelog automático, checklist final, resumen en el formato de Andrés | Cierre de cada sesión |
| **tori-app-escritorio** | El mecánico del .exe: cómo se instala cada versión (los 2 .bat), la cáscara Electron, sus invariantes y cómo probarla sin Electron | TORI.exe, .bat, main.js, descargas, o CUALQUIER entrega |
| **tori-revision-real** | El inspector final: revisión en Chromium REAL con clics + panel de diagnóstico en 0, el diccionario de las formas REALES de los datos (diasRaw, QTY_CTN…) y la regla de cascada de fuentes | ANTES de entregar cualquier versión, al escribir pruebas nuevas, y al cruzar datos entre módulos |

El mapa técnico detallado (bloques, persistencia, los 10 invariantes) vive en
`references/mapa_tecnico.md` dentro de tori-engineering.

---

## 5. Cómo se trabaja una sesión (para Andrés)

1. **Un chat por tarea.** Pedidos concretos rinden más que chats eternos.
2. **Reportar bugs con el escenario completo**: qué archivo subiste (adjúntalo),
   qué botón tocaste, qué esperabas, qué salió.
3. Claude parte SIEMPRE de la última versión (la del chat manda sobre la del proyecto).
4. Al recibir la versión nueva: Andrés **arrastra el HTML encima de
   `ACTUALIZAR_FACIL.bat`**, reabre TORI.exe y verifica el pill de versión. La
   copia de consulta (https://tori-praga.netlify.app) la publica Claude; si el
   deploy automático está bloqueado, Andrés arrastra el zip en Netlify.
5. Si la conversación se pone pesada, Claude entrega lo probado y se sigue en
   chat nuevo.
6. **Las ramas del repositorio** (regla desde 2026-08-03, autorizada por Andrés):
   cada chat trabaja en su propia rama, pero **en cada entrega Claude también
   actualiza la rama principal** (`claude/repository-confirmation-wnz998`, la que
   los chats nuevos toman por defecto) con un push de avance rápido
   (`git push origin <rama-del-chat>:claude/repository-confirmation-wnz998`).
   Así CUALQUIER chat nuevo arranca siempre con la última versión, sin que Andrés
   tenga que fijarse en el selector de ramas. Si el push de avance rápido falla
   (ramas divergieron), avisar a Andrés en vez de forzar.
   **Limpieza**: al cerrar la sesión, Claude intenta borrar la rama del chat
   (`git push origin --delete <rama-del-chat>`); el sistema suele bloquearlo (403)
   mientras el chat está vivo — en ese caso, decirle a Andrés el paso de 2 clics:
   github.com → impraga- → Branches → 🗑 junto a la rama sobrante. Andrés solo
   conserva la principal; las ramas de chat son copias temporales y borrarlas
   NUNCA pierde nada si la principal ya quedó al día (verificar con
   `git ls-remote` que ambas apunten al mismo commit ANTES de borrar).

### Cómo arrancar un chat nuevo
- **Andrés:** abre un chat nuevo en el proyecto y escribe el pedido. El chat toma
  sola la rama principal, con la última versión de TORI y esta wiki; no hace falta
  pegar nada de conversaciones anteriores (todo lo aprendido vive aquí y en las skills).
- **Claude:** antes de cualquier prueba, correr
  `bash .claude/skills/tori-revision-real/scripts/preparar_entorno.sh` (el contenedor
  llega limpio; sin eso los arneses se caen por rutas). Luego confirmar la versión
  (archivo `TORI_Praga_v5_XX.html` en la raíz + pill interno + esta wiki).
- **Cambios grandes de reglas de negocio** (como los gemelos con "/"): Andrés prefiere
  que primero se analicen SUS datos reales, se le den varias propuestas y se debata;
  se construye cuando él fija la regla. Para bugs y pedidos concretos: actuar directo.

### Qué mantener actualizado en el proyecto
- [ ] La última versión de TORI (reemplazar, no acumular) — en GitHub, en TORI.exe (ACTUALIZAR_FACIL.bat) y publicada en Netlify `tori-praga`
- [ ] Este CLAUDE.md (regla nueva de la junta → editar §3; entrega → añadir a §6)
- [x] Carpeta `muestras/` con archivos reales: factura de contenedor (PRAGA145,
      con fotos) y macro de inventario (03/08/2026). Pendiente: un Excel YUGIN
      real y un backup viejo.
- [ ] ⚠️ **El repositorio `impraga-` es PÚBLICO en GitHub** (verificado 2026-10-08):
      cualquiera en internet ve la factura PRAGA145 (precios ¥, costos, fotos), la
      macro de agosto (stock y ventas) y TORI completo. Andrés decide si lo pasa a
      privado (github.com → impraga- → Settings → General → Danger Zone → Change
      visibility → Private). **Mientras siga público, Claude NO sube datos reales
      nuevos** (macros, facturas, Datos China, backups) aunque sirvan para pruebas:
      se usan en el chat y quedan fuera del repo.

---

## 6. Historial de versiones (bitácora)

> Formato: versión · fecha · qué cambió (1 línea) · estado.
> Claude añade una línea en cada entrega; Andrés confirma cuando la pone en producción.

| Versión | Fecha | Qué cambió | Estado |
|---|---|---|---|
| v5_68 | (previa a esta wiki) | Versión vigente al crear la wiki. Proveedor real en supplierMix del Distribuidor. | ✅ En producción |
| — | 2026-07-18 | Se creó el equipo de 5 skills (sin cambios al HTML de TORI) | Herramientas de taller |
| v5_69 | (sin documentar) | ⚠️ Cambio no documentado en esta wiki — pendiente que Andrés complete el detalle. | ✅ En producción |
| v5_70 | 2026-07-21 | ⚠️ Cambio no documentado en esta wiki — pendiente que Andrés complete el detalle. Versión vigente al montar el repositorio PRAGAOS. | ✅ En producción |
| — | 2026-07-21 | Envoltorio de escritorio (`desktop/`, Electron → TORI.exe): datos permanentes en el PC, offline, HTML de TORI sin tocar. Falta generar el .exe (requiere red a github). | Herramienta de taller |
| v5_71 | 2026-07-23 | Número de versión visible en la barra lateral (pill morado junto a "TORI"); se auto-actualiza en cada versión. Cambio cosmético, regresión completa en verde. | ✅ En producción |
| v5_72 | 2026-07-23 | "Generar app para cliente" (PI2): el archivo generado abre DIRECTO en el catálogo del cliente, ocultando la cáscara TORI (bloque 3, +7 líneas). Regresión completa en verde. | ✅ En producción |
| — | 2026-07-23 | Cáscara del .exe: manejador de descargas (guarda en Descargas + notificación) y librerías xlsx/exceljs precargadas offline sin tocar el HTML. Requiere RECONSTRUIR_COMPLETO.bat. | Herramienta de taller |
| v5_73 | 2026-08-01 | 🚨 Corrección crítica de pérdida de datos: guardado de facturas/macro ATÓMICO (una sola transacción) + guard del escrito FSA al arrancar. Kill-test: v5_72 perdía 39/40 facturas, v5_73 conserva todo. Regresión completa en verde. | ✅ En producción |
| v5_74 | 2026-08-01 | Flete/TRM ya no "se comen los ceros": puntos y comas se tratan como miles al teclear (incidente PRAGA-139, flete $154). Verificado tecleando en es-CO + ciclo completo con factura real. Regresión en verde. | ✅ En producción |
| v5_75 | 2026-08-01 | El guardado de parámetros espera a que termines de teclear (no confirma valores a medias) + aviso ROJO si el flete/TRM queda absurdo. Escenarios de tecleo interrumpido verificados. Regresión en verde. | 🆕 Entregada (Andrés confirma cuando esté en producción) |
| v5_76 | 2026-08-03 | Editor de pedidos de Producción China: los pedidos dejan de ser estáticos — ✏️ renombrar (cuando asignan contenedor), cambiar unidades, ↩ devolver refs a la Orden Sugerida, 🚫 vetarlas (NO TRAER), ➕ agregar refs con buscador, 📗 Excel chino con fotos para pedidos subidos como archivo, y botón 🏭 en la Orden de Compra para mandar refs a un pedido específico o crear uno nuevo. Regresión completa + 23 pruebas del editor + auditoría del Excel en verde. | ✅ En producción (Andrés confirmó el pill v5.76) |
| v5_77 | 2026-08-03 | Pestaña 🏭 Producción China en el Motor (al lado de Parámetros), vista tipo Liquidador: lista de pedidos como tarjetas → detalle con tabla completa (foto, desc ES/CN, und/caja, cajas, unidades editables, ¥, proveedor), buscador ➕, renombrar, Excel FOTOS y despachar. Coherencia probada con el Motor real: agregar → sale de la Orden Sugerida (PROD_CHINA); quitar → vuelve sola (ORDENAR); vetar → NO_TRAER con motivo; quitar veto → vuelve. Regresión completa + 29 pruebas de coherencia/pestaña + 23 del editor + auditoría Excel en verde. | ✅ En producción (Andrés confirmó el pill v5.77) |
| v5_78 | 2026-08-03 | Columna Foto en la Orden de Compra del Motor (todas las vistas): placeholder de cero peso, la imagen solo carga cuando la fila entra en pantalla (mecanismo de la pestaña China) y clic = ampliar en el lightbox. El pintado inicial no lleva ni un base64 — no se tilda ni tecleando en el buscador. Regresión completa + 12 pruebas de la columna + todas las baterías anteriores (29+23+17+7+Excel+Motor/Dist) re-corridas en verde. | ✅ En producción (Andrés mostró el pill v5.78) |
| v5_79 | 2026-08-03 | 🚨 Corrección: TORI.exe (Electron) no soporta `prompt()` — vetar desde la Orden de Compra reventaba con "prompt() is not supported". Ventana propia `toriPrompt` (Enter/Escape, Aceptar/Cancelar, estilo TORI) y reemplazo de LOS 9 usos: veto de la Orden, renombrar/vetar/agregar/crear de Producción China, renombrar contenedor del Distribuidor y 3 de PI2. Probado simulando el .exe (prompt roto) + cerrar y reabrir TORI: pedidos, vetos y devoluciones quedan guardados y el Motor recalcula igual (19 verificaciones). Regresión + todas las baterías (29+23+17+12+7+Excel+Motor/Dist) en verde. | ✅ En producción (Andrés mostró el pill v5.79) |
| v5_80 | 2026-08-03 | 🚨 Corrección: el visor de foto grande (lightbox) vivía DENTRO de la pantalla PI2 y era invisible desde el resto de TORI — clic en una foto de la Orden de Compra/Repetidos/China "no hacía nada". Ahora es un overlay global con CSS propio (#lightbox, z-index 9990, clic = cerrar). Cero cambios en los bloques JS (solo HTML/CSS). Bug REPRODUCIDO en v5_79 y verificado el arreglo en Chromium real (visor visible en el Motor, clic cierra, PI2 intacto). Regresión completa en verde. | ✅ En producción (Andrés trabajando sobre ella) |
| v5_81 | 2026-08-03 | Información de compra en el detalle del pedido (pestaña 🏭): columnas Tier y Días FRESCAS del macro vigente, chips de días promedio ponderado y mezcla de Tiers, y desglose "qué trae este pedido por descripción" agrupado por palabra clave de la junta (BOLSO DAMA + BOLSO PLAYA cuentan juntos) con ⚠ cuando pasa el límite (overrides de tori_dist_overrides respetados). Regresión completa + 13 pruebas de la vista + todas las baterías (29+23+17+12+7+19+Excel+Motor/Dist) en verde. | ✅ En producción (Andrés mostró la vista v5.81 funcionando) |
| v5_82 | 2026-08-03 | Filtros en el detalle del pedido (pestaña 🏭): buscador por referencia/descripción/desc china/proveedor (solo re-pinta el cuerpo — el input no pierde el foco al teclear), chips de Tier clicables, clic en una fila del desglose = filtrar por ese grupo, todos combinables, contador "Mostrando X de Y", ✕ Limpiar, y filtro limpio al cambiar de pedido. Regresión completa + 16 pruebas de filtros + todas las baterías (29+23+17+13+12+7+19+Excel+Motor/Dist) en verde. | 🆕 Entregada |
| v5_83 | 2026-08-03 | En la Orden de Compra, la línea "Mostrando X de Y" ahora suma el CUBICAJE de lo mostrado: al buscar "bolso" (o filtrar por categoría) se ve al instante cuántos m³ y cajas suma eso, y si hay filtro, también el total de toda la Orden Sugerida. Regresión completa + 8 pruebas del contador + todas las baterías re-corridas en verde. | ✅ En producción (Andrés trabajando sobre ella) |
| v5_84 | 2026-08-03 | Detalle del pedido 🏭: (1) ORDENAR con clic en los encabezados (Referencia, Descripción, Precio, Tier, Días, Proveedor… y el desglose también), flecha ▲▼, sin-datos de últimos; (2) 🚨 corrección del "—" en Días: el macro real trae `diasRaw` y el lookup solo miraba `dias` — ahora Días/⌀ promedio/desglose salen con datos reales; (3) el 📗 Excel refresca Tier/Días del macro vigente y rellena huecos (desc china, precio, proveedor) antes de generar, sin pisar datos. Regla nueva de entrega: REVISIÓN EN NAVEGADOR REAL con clics (prueba_browser) + panel de diagnóstico en 0 antes de entregar. 12 pruebas browser + 12 orden + 10 días reales + todas las baterías + regresión en verde. | ✅ En producción (Andrés mostró el pill v5.84 y confirmó el contador de cubicaje) |
| v5_85 | 2026-08-03 | Mover pedidos ▲▼ en la lista de la pestaña 🏭: Andrés acomoda las órdenes de fabricación en el orden que quiera; el orden queda guardado (bóveda al instante + backup de disco) y se respeta también en la tarjeta de Importar Archivos. Flechas con tope en el primero/último y sin abrir el pedido por accidente. Revisión en navegador real con clics (8/8, diagnóstico en 0) + 9 pruebas de lógica/persistencia + todas las baterías + regresión en verde. | ✅ En producción (Andrés mostró el pill v5.85 con las flechas) |
| v5_86 | 2026-08-03 | Chip "⌀ X días venta" en CADA tarjeta de la lista de pedidos (pestaña 🏭): días de venta promedio del pedido ponderado por unidades, con el macro vigente (mismo número que el detalle); pedidos sin datos muestran "⌀ — días". Revisión en navegador real (10/10, diagnóstico en 0) + 5 pruebas del promedio calculado a mano + las 13 baterías + regresión en verde. | ✅ En producción (Andrés mostró el pill v5.86) |
| v5_87 | 2026-08-03 | 🚨 Corrección (caso 313-147): el cubicaje/und-caja de Producción China vivía AISLADO — solo miraba el macro, y refs con el dato completo en el Liquidador salían "—" y quedaban fuera de los m³ del pedido y del Excel. Cascada de fuentes: fila guardada → macro vigente → base de cubicaje del Motor → FACTURAS del Liquidador (QTY_CTN, TOTAL_CBM/CTNS). Aplica a la vista, totales, desglose, orden por columnas y al 📗 Excel (refresco sin pisar datos del proveedor). 12 pruebas del caso real (Excel releído: 72 und/caja, 4 cajas, 0,46 m³) + revisión browser 13/13 + las 14 baterías + regresión en verde. | ✅ En producción (Andrés mostró el pill v5.87 con cajas/m³ completos) |
| v5_88 | 2026-08-03 | El 📗 Excel de Producción China lleva el CONTENEDOR DE ORIGEN por referencia en "Numero de contenedor" (igual que el Excel de la pestaña China): macro → factura del Liquidador; sin dato queda el rótulo del pedido; el Distribuidor no cambia (sus contenedores nuevos siguen con su número). Filas ya guardadas se rellenan en el refresco del Excel. 8 pruebas del caso (Excel releído: 0165 / PRAGA-132 / rótulo) + auditoría addChinaSheet + browser 13/13 + las 15 baterías + regresión en verde. | 🆕 Entregada |
| v5_89 | 2026-08-03 | Armar pedidos de Producción China MASIVO desde la Orden de Compra: (1) filtros nuevos combinables — 👜 Solo/Sin **marroquinería** (lista de la junta, por palabra del nombre) y **PG** Solo/Sin (proveedor aparte, por prefijo de la referencia) — junto al buscador y la categoría, con el contador de cubicaje reflejando lo filtrado; (2) botón **🏭 "Mandar estas N refs a un pedido…"**: TODO lo filtrado entra de un golpe a un pedido existente o nuevo (unidades sugeridas del Motor; sin sugerencia entran en 0 para editar), sale de la Orden Sugerida (FABRICÁNDOSE) y guarda en UNA transacción. 27 pruebas de lógica + revisión browser real 29/29 con el macro de muestras (1759 refs: 581 marroquinería, 182 PG; envío de 105 refs, cerrar/reabrir OK, diagnóstico en 0, modo .exe) + Motor/Distribuidor + regresión completa en verde. | 🆕 Entregada |
| v5_90 | 2026-08-04 | 🚨 Corrección (pedido yugin 147): en Producción China "no aparecía la información y ya estaba en el Liquidador" — el macro traía cubicaje EN 0 y la cascada tomaba ese 0 como dato válido (se detenía sin llegar a la factura); los 0 guardados en filas de pedidos tampoco se sanaban. Regla nueva: **0 no es dato** en cubicaje/unid-caja/cajas/precio — es hueco y la cascada sigue (fila → macro → base cubicaje → facturas), sin pisar jamás un valor real. Además el precio ¥ de las facturas entra a la cascada, el valor se recalcula y "Tipo de producto" se rellena con la categoría del Motor. Reproducido con el Excel de Andrés (145/190 refs con cubicaje 0) + macro y factura reales de muestras. 16 pruebas del caso + browser real 12/12 (vista sanada + 📗 Excel releído: 0,16 m³/caja, ¥8.5, fotos) + todas las baterías (27+29+Motor/Dist) + regresión en verde. | 🆕 Entregada |
| v5_91 | 2026-08-04 | Columna **Proveedor** en la Orden de Compra (entre Contenedor y 🏭): el dato sale de la base Datos China del Motor, se ORDENA con clic en el encabezado (▲▼, texto alfabético — lo del mismo proveedor queda junto, sin proveedor al final) y entra también al "Exportar a Excel" de la orden ("Proveedor / Tienda"). Convive con los filtros de marroquinería/PG. 10 pruebas de lógica + browser real 13/13 (macro real, clics en el encabezado, Excel releído) + baterías 27+16+Motor/Dist + regresión completa en verde. | 🆕 Entregada |
| v5_92 | 2026-08-04 | 🚨 Rendimiento (reporte "tarda mucho en guardar / se tilda" al mandar refs con 🏭): medido en Chromium con macro real + fotos a escala, cada "Aceptar" recalculaba y repintaba TODO el Motor (0,5–1,7 s por ref) y cada cambio re-agendaba el respaldo a disco CON TODAS las fotos (escrituras gigantes repetidas). Ahora: (1) el 🏭 fila-por-fila guarda la bóveda al instante pero agrupa el recálculo (350 ms tras el último clic — 10 clics = 1 recálculo; "Aceptar" pasó de ~600–1700 ms a ~125 ms); (2) el respaldo a disco espera 10 s de calma y tiene candado anti-solape (la bóveda IDB y el autosave del navegador siguen a 3 s). Completitud verificada: el respaldo final contiene el pedido con sus refs, fotos y tipo correcto. Baterías 27+16+10+Motor/Dist + browser 29+12+13 + regresión completa en verde. | ✅ En producción (Andrés mostró el pill v5.92 con sus datos completos) |
| v5_93 | 2026-08-04 | El buscador de la Orden de Compra encuentra también por **PROVEEDOR** (además de código y nombre): teclear "yugin" o "36243" deja solo las refs de ese proveedor, combinable con categoría, marroquinería/PG y el envío masivo 🏭. Placeholder actualizado. 1 línea en `_ordenPasaFiltro` (el predicado único: tabla, contador y envío masivo quedan coherentes solos). 14 pruebas de lógica + browser real 15/15 (tecleo "yugin" → solo YUGIN) + baterías 27+16+Motor/Dist + regresión completa en verde. | 🆕 Entregada |
| v5_94 | 2026-08-04 | Tarjeta "Datos para China" del hub de Faltantes: dos listas nuevas además de la completa, según el proveedor que las llena — **⬇ YUGIN · sin PG** y **⬇ YUFUN · solo PG** (por prefijo de la referencia), cada botón con su conteo es-CO y el archivo con sufijo propio (`_YUGIN_sin_PG` / `_YUFUN_solo_PG`), mismo formato ES/CN de siempre. Browser real 11/11 con el macro (182 PG + 1.577 sin PG = 1.759; los 3 Excel descargados y RELEÍDOS) + baterías 27+16+14+Motor/Dist + regresión completa en verde. | 🆕 Entregada |
| v5_95 | 2026-08-04 | 🔄 **Segunda oportunidad** para refs de Rotación > límite (regla nueva de Andrés, documentada en §3): botón "🔄 Otra oportunidad" en cada fila de esa vista → la ref vuelve a la Orden Sugerida (Tier C, marca 🔄 clicable para quitarla). Vale por la importación vigente: se guarda la fecha de entrada al darla y al llegar entrada MÁS NUEVA se consume sola (poda automática); si el ciclo nuevo también pasa el límite, cae de vuelta y solo el toque manual la revive. Clave nueva `tori_segunda_oport_v1` en las 3 listas del backup + round-trip extendido en verde. 18 pruebas de la regla + browser real 12/12 (macro real: dar → orden 1759→1760, reabrir, quitar) + baterías 27+16+14+11+Motor/Dist + regresión completa en verde. | 🆕 Entregada |
| v5_96 | 2026-08-04 | Reporte "los faltantes no suben": las refs mandadas a Producción China salían de la Orden Sugerida y POR ESO salían de la lista "Datos para China" — justo las que hay que pedirle al proveedor (el 📗 Excel del pedido usa desc china/¥/proveedor). Ahora `chinaFaltan` incluye también lo **FABRICÁNDOSE** (status PROD_CHINA), la tarjeta lo dice, y las listas YUGIN/YUFUN lo heredan solas. (Verificado además que las refs con 🔄 SÍ suben los faltantes al volver a la orden.) Browser real 7/7 (105 refs al pedido: orden 1759→1654 pero Datos para China se mantiene, Excel releído completo) + baterías 27+16+14+18+11 + backup extendido + Motor/Dist + regresión en verde. | 🆕 Entregada |
| v5_97 | 2026-08-04 | 🚨 Corrección (reporte "queda congelado para buscar" tras mandar refs a fábrica): el `confirm()` NATIVO en TORI.exe (Electron) roba el foco del teclado al cerrarse — el buscador quedaba muerto hasta reabrir la app (en Chrome no pasa, por eso ninguna prueba lo atrapaba; hermano del bug de `prompt()` de v5_79). Ventana propia **toriConfirm** (Aceptar enfocado, Enter/Escape) y reemplazo en los 5 confirm de los flujos diarios de Producción China: envío masivo 🏭 (el caso), ↩ devolver ref, borrar pedido, 🔄 segunda oportunidad y enviar contenedor del Distribuidor. Los confirm de flujos raros (borrar bases, PI2, restaurar) quedan pendientes; `deleteLiqFactura` se dejó a propósito (lo ejercita la prueba de flujos vivos). Flujo del reporte validado (buscar→mandar→buscar, CERO diálogos nativos) + las 6 suites browser (29+12+15+11+12+7) + baterías 27+16+14+18 + backup ext + Motor/Dist + regresión en verde. | 🆕 Entregada |
| v5_98 | 2026-08-04 | (1) **CAJAS editables** en el detalle del pedido 🏭 (así se pide a fábrica): al cambiarlas, unidades = cajas × und/caja, m³ total = cajas × m³/caja y valor ¥ = unidades × precio; acepta coma decimal (2,5), refs sin und/caja intentan la cascada de fuentes y si no hay dato avisan sin tocar nada; editar unidades sigue vivo (cadena inversa). (2) **Guardar antes de cerrar**: si al cerrar TORI hay guardados pendientes por debounce (snapshot 3s / archivo de disco 10s), `beforeunload` los dispara YA — la bóveda IDB y localStorage siempre estuvieron al instante. 13 pruebas de la cadena + browser real 9/9 (macro+factura reales: 5 cajas → 1.200 und → ¥10.200 → 0,8 m³ visibles; snapshot fresco al "cerrar"; reabrir conserva) + baterías 27+16+14+18+13 + backup ext + las 6 suites browser + Motor/Dist + regresión en verde. | 🆕 Entregada |
| v5_99 | 2026-08-04 | Ajuste del editor de cajas (pedido de Andrés sobre v5_98): las UNIDADES del detalle 🏭 ya **no se editan a mano** — se calculan solas (cajas × und/caja); solo se pide por CAJAS. Excepción con lógica: las refs SIN und/caja en ninguna fuente conservan la edición de unidades (única vía posible). Leyenda actualizada. Browser real 10/10 (celda unidades sin input, cadena completa intacta) + baterías 13+27+18 + regresión completa en verde. | 🆕 Entregada |
| v5_100 | 2026-08-05 | Recuadrito morado **×N** junto al proveedor en la Orden de Compra: si un proveedor se repite en la vista (ej. 1-G1-11855 con 5 refs) cada fila suya muestra un pill ×5 con los tonos del pill de versión (#6C5CE7 / #efeaff) y tooltip explicativo; proveedores con 1 sola ref van limpios, el conteo es de TODA la orden (no cambia al filtrar) y el Excel exportado queda igual que siempre. Cambio de solo render (+4/−1 líneas en `renderOrdenTable`, bloque 1), sin persistencia nueva. Browser real 17/17 (macro real, estilos computados, orden/filtro/vistas excluidas, diagnóstico en 0, modo .exe) + baterías 15+14+27 re-corridas + regresión completa en verde. | 🆕 Entregada |
| v5_101 | 2026-08-11 | 🚨 Reporte de Andrés: los proveedores no alcanzan a VER el producto en los Excel con fotos. Causa medida: el export recortaba toda foto a 480px re-comprimida y la mostraba a 64px. Ahora los 2 exports de proveedor (📗 Excel FOTOS de la pestaña China y `addChinaSheet` — Distribuidor + pedidos 🏭) llevan la foto TAL CUAL está en la bóveda (hasta 1200px, sin recomprimir — el helper descarta el re-encode si pesa más), extensión png/jpeg detectada y celda de 96px (fila 76). Verdad incómoda documentada: las fotos de las facturas reales vienen en ~203px nativos (medido en PRAGA145) — TORI ya conserva todo; para más nitidez el proveedor debe mandar fotos más grandes y la tubería ya las aguanta. Sin lentitud: export medido 4,8s vs 5,7s de antes (mismos datos). Browser real 12/12 (ANTES reproducido: 900px→480px · DESPUÉS: 900px completa) + auditoría addChinaSheet 13/13 (alto 76) + caso 147 12/12 + Motor/Dist + recuadrito ×N 17/17 + regresión completa en verde. Invariante 10 actualizado. | 🆕 Entregada |
| v5_102 | 2026-08-13 | 🚨 Reporte de Andrés: "↩ devolver una ref tarda mucho y el Backup ⬇ se queda cargando y nunca sale". Causa MEDIDA en Chromium a escala real (64 facturas con fotos + PI2 6.000+ + pedido de 251 refs): cada ↩/🚫/editar cajas corría el recálculo completo del Motor Y ADEMÁS `__pi2Bridge` reescribía el catálogo PI2 ENTERO en la bóveda (~6.400 escrituras con foto POR CLIC) — el Backup, que lee esa base, quedaba haciendo fila detrás (86–221 s medidos; se sentía "nunca sale"). Ahora: (1) `__pi2Bridge` escribe SOLO lo que cambió (una devolución = 0 escrituras; una ref nueva de factura = 1); (2) ↩ devolver, 🚫 vetar y editar unidades/cajas agrupan el recálculo (350 ms tras el último clic, patrón v5_92) con el detalle repintado AL INSTANTE. Medido después: ↩ 18–90 ms por clic (antes 660–1.440 congelados), 0 escrituras PI2, Backup ⬇ 8–26 s COMPLETO (pedido con sus refs exactas, 64 facturas, macro, PI2), cerrar/reabrir conserva todo. Browser 13/13 + cajas 10/10 y 13/13 + masivo 29/29 + caso 147 12/12 + backup ext + regresión completa en verde. | 🆕 Entregada |
| v5_103 | 2026-08-21 | 🚨 Reporte de Andrés (PRAGA-138): el "⬇ CSV Precios" del Liquidador **corta palabras y referencias** — las celdas de los Excel de proveedor traen SALTOS DE LÍNEA dentro ("BOTELLA\nPLASTICA") y la fila del CSV quedaba partida en dos, con el precio suelto en la línea siguiente (las empleadas se confundían). Ahora todo texto que va a CSV se aplana (saltos de línea → espacio, espacios repetidos → uno, `;` → `,`) en CSV Precios y CSV Completo (`exportCSVFac`, bloque 0, +9/−2 líneas); los números no se tocan. Reproducido con las filas exactas del archivo roto de Andrés (9 líneas para 5 productos, " PLASTICA;" cortada) y verificado: 1 fila por producto, 3/16 columnas exactas, precio siempre en su columna. Browser real 15/15 + regresión completa en verde. | 🆕 Entregada |
| v5_104 | 2026-08-23 | 🇨🇳 Reporte de Andrés: "cuando descargo el archivo praga china no puedo buscar fácil por proveedor los ítems". Reproducido con el macro real: teclear "yugin" en el buscador de la **Guía de viaje China** daba **0 tarjetas** — el 🔍 solo miraba referencia y nombre (el arreglo de v5_93 en la Orden de Compra nunca llegó a la guía). Ahora: (1) el buscador encuentra también por **proveedor** y por descripción china; (2) el proveedor de cada tarjeta es un **chip morado tocable** — un toque deja solo lo de ese proveedor y sincroniza el desplegable; (3) el desplegable muestra el **conteo por proveedor**, los que más referencias tienen primero y "SIN PROVEEDOR" de último; (4) contador **"Mostrando X de Y referencias · proveedor …"**; (5) **cascada de fuentes** para el proveedor (regla v5_87): Datos para China → filas guardadas de los pedidos de Producción China, así una ref que ya salió en un pedido llega con su proveedor aunque Datos China aún no lo tenga. Browser real 22/22 con el macro real (3.643 refs: "yugin" 0 → 75, cascada 12/12, chip visible y clicable, combina con ⭐ Ganadores, guía sin internet, diagnóstico en 0) + baterías 14+18+13+27+16 + backup ext + browser 13/13 y 17/17 + regresión completa en verde. | 🆕 Entregada |
| v5_105 | 2026-09-28 | 📗 Pedido de Andrés: "que el CSV Completo agregue la foto en el archivo que descargo". **Un .csv es texto plano: no puede llevar imágenes dentro** (verificado sobre el archivo real — cero bytes de imagen), así que el CSV Completo se deja INTACTO (las empleadas lo usan y v5_103 lo acaba de arreglar) y se añade junto a él el botón **📗 Excel Completo (FOTOS)** → `<factura>_completo_CON_FOTOS.xlsx`: las **mismas 16 columnas** del CSV con los mismos nombres y los mismos números, más una columna **FOTO** al frente con la imagen incrustada en cada fila (tal cual la bóveda hasta 1200px, celda 96px / fila 76 — invariante 10), PVP en $ y precio China en ¥ (solo formato de lectura, ningún valor cambia), títulos y referencia congelados, y progreso en el botón. Como los parsers de PI2/Motor buscan las columnas **por nombre**, el archivo nuevo se puede volver a subir igual que el CSV (verificado). Browser real 26/26 con la factura REAL PRAGA145 (141 artículos, **140 fotos incrustadas y releídas** con ExcelJS, números idénticos al CSV fila por fila, 0,7 MB en 0,8 s, ExcelJS desde vendor/ con el CDN BLOQUEADO, diagnóstico en 0) + baterías 14+18+13+27+16 + backup ext + browser 13/13, 22/22 y 17/17 + regresión completa en verde. | 🆕 Entregada |
| v5_106 | 2026-10-08 | 🔗 **Gemelos con "/"** (regla nueva de Andrés, documentada en §3): `225-96` y `225-96/Q168` son el MISMO producto. Diagnóstico con la macro real 07/10 (4.212 refs, 117 con "/"): TORI los trataba como productos distintos — **18 productos pedidos DOS veces** en la Orden Sugerida (225-96 + 225-96/Q168, ambos Tier A), y se pedían gemelos de productos CON stock (210-57 con 150 unds → pedía 210-57/P-06 y /TE-06; 229-136). Ahora: (1) al clasificar, las filas del mismo producto se **unen** (saldo, ventas y OC se suman; fecha/días/contenedor de la importación más reciente; cubicaje/empaque con "0 no es dato"), y la fila muestra en morado "= 225-96/Q168"; (2) **toda la cadena por producto**: San Benito, En camino, Fábrica, Repetidos (vista oficial), Traslados SB, Distribuidor, guía de viaje; (3) vetos, 2ª oportunidad, Datos China (campo por campo), costos, cubicaje y fotos guardados con el código gemelo **sirven al producto** — esas bases NUNCA se reescriben ni migran, solo se leen reconociendo al gemelo; quitar un veto quita también el del gemelo; (4) el buscador encuentra por el código de fábrica ("Q168" → 225-96). El macro GUARDADO queda crudo (el backup no cambia de forma). Códigos de 2+ barras no se tocan; PG0024 ≠ PG0025. Impacto medido: macro octubre 1.740 → **1.711 refs, 4.844 unidades y 3,6 m³ menos**, pedidos dobles 18 → **0**; macro agosto 13 → 0 (6.276 unidades menos). Browser real 29/29 con la macro real (ANTES en v5_105: 19 fallos) + Motor/Distribuidor con caso permanente de gemelos + auditoría addChinaSheet + baterías 14+18+13+27+16 + backup ext + browser 26/26, 22/22, 13/13, 17/17, 10/10, 11/11 + regresión completa en verde. | 🆕 Entregada |
| v5_107 | 2026-10-08 | 🔗 Guía de viaje China: los Datos China de los **gemelos con "/"** se juntan **campo por campo** (igual que "Datos para China"): si la descripción quedó en `225-97` y el precio/proveedor en `225-97/L2024`, la tarjeta sale completa (antes salía sin precio ni proveedor). La base completa manda; el gemelo solo rellena huecos. Verificado además que "Datos para China" ya pide UNA vez por producto y no pide lo que el gemelo ya tiene (macro agosto: 0 duplicados). Búsqueda por código de fábrica: NO (Andrés no la usa). Browser real 10/10 (`prueba_browser_v5_107.js`; ANTES en v5_106: 2 fallos) + browser 22/22, 11/11, 7/7 + v5_106 idéntica a la anterior con macro agosto + Motor/Dist + regresión completa en verde. | 🆕 Entregada |
| v5_108 | 2026-12-01 | 🚫 Reporte de Andrés: en el Motor la insignia lateral decía **1.055 a pedir** y la Orden sugerida **940**. Causa: la lista **NO TRAER** (`praga_no_traer_v1`) la aplicaba el Motor desde v5.107 pero NO el Hub — la insignia "a pedir" y el KPI "SKUs a reordenar" seguían contando las 115 refs vetadas. Ahora `applyEnCaminoToToriClassified` (bloque 0) aplica el veto con la misma regla del Motor (`toriDBGet`: vetar un gemelo veta el producto; solo cambia filas ORDENAR → NO_TRAER y revierte si se quita el veto) y `saveNoTraer` (bloque 1) llama `updateAfterLoad()` para que insignia y KPI se refresquen al vetar/quitar. Verificado en navegador con el backup real 01/12 (4.266 refs macro, 122 vetos): insignia, KPI y Orden sugerida = 940; quitar veto 201-74 → 941 en los tres, re-vetar → 940; conteos por estado del Hub idénticos a los pills del Motor (930/3/270/443/1/1.476/46/115). Aclarado además que el pill "En camino" solo lista refs en tránsito que ADEMÁS están en el macro (3 de 377) — no es bug. Regresión completa en verde (5 bloques, backup round-trip 8 secciones con fotos, flujos 7/7, Motor/Dist OK). Sin cambios de HTML/CSS. | 🆕 Entregada |
| v5_109 | 2026-12-01 | 📊 Pedido de Andrés: ver en la Orden de Compra **qué % de cada producto ya se vendió**. Columna nueva **"% Vendido"** en la vista **Tiene inventario** (entre Motivo y Días): barra de color (≥70 verde · ≥30 naranja · <30 rojo), el % y "quedan X de Y" (llegaron 100, quedan 90 → 10 %), tooltip con llegaron/quedan/vendidas, ordenable con clic en el encabezado. **Misma fórmula** que Stock y Liquidación `(última entrada − saldo) / última entrada`, así el número es idéntico en las dos pantallas; refs sin última entrada muestran "—" con explicación. Solo render (+26/−1 en `renderOrdenTable`, bloque 1), sin persistencia nueva; las demás vistas y la Orden sugerida (19 columnas) no cambian. Browser real 23/23 con el macro de muestras (493 refs con stock: 493/493 idénticas a Stock y Liquidación, cruce real 152-221 = 76 % en ambas, barras con ancho real, orden ▲▼, diagnóstico en 0, modo .exe) + Motor/Dist + browser v5_100 17/17 y v5_95 12/12 + regresión completa en verde. (La suite v5_106 requiere la macro de octubre, que no está en el repo: falla igual en v5_108 y v5_109 con la de agosto — no es regresión.) | 🆕 Entregada |
| v5_110 | 2026-12-10 | 🖥 Pedido de Andrés: TORI como **app de escritorio de Claude** (artefacto instalable, URL https://claude.ai/artifact/KoiitE9UscodfbEe9dNaTC). El marco de artefactos bloquea descargas, `alert/confirm/prompt`, `window.open/print` y los pickers de archivo: se añadió la **capa de compatibilidad** `<script id="toriCompat">` en el `<head>` (inerte si no existe `window.claude`: Chrome y el .exe no cambian). Redirige `<a download>` y `XLSX.writeFile` (vía `window.saveAs`) a `claude.use('downloads')`; `showSaveFilePicker`/`showOpenFilePicker("Backup TORI")` a un handle de disco que escribe `~/Documents/TORI PRAGA/TORI_PRAGA_backup.json` con `desktop.fs` (tmp + rename; rota el anterior en vez de pisarlo; el handle se guarda plano en IDB y `_fsaIDBGet` lo rehidrata con `__toriCompatHidratarHandle`); pickers de maestro → `<input type=file>`; `alert` → ventana propia; `window.open("")` → el HTML se guarda como archivo; `print` → `desktop.window.print`; ícono propio y botón "Instalar TORI como app" en la vista web. Las 12 llamadas `confirm()` pasan a `toriConfirm` (funciones ahora `async`: `deleteLiqFactura`+`liqFacDelete`, `exportChinaOrder*`, `extDeleteFile/All`, los 3 botones "Borrar base", `vaciarCarrito`, `fsaConfirmarSobreescribir`). Manifiesto `claude-artifacts-manifest` pide `full-access`; capacidades declaradas: desktop, downloads, ui. Probado: regresión completa en verde, prueba de la capa en Node (30 checks, incluida carga sin `<body>`), browser real con mock de la plataforma (descargas, enlazar disco, recarga y reconexión, confirm, alert, print, vista web) sin errores de consola. NO probado: la instalación real en el PC de Andrés. El .exe sigue siendo el oficial. |
| v5_111 | 2026-12-10 | ☁ Pedido de Andrés: **ver TORI desde otro equipo** (nube Supabase, **fase 1 sin fotos**). Módulo nuevo al final del bloque 3 (`_nubeInit`, `nubeSincronizar`, `nubeAbrirConfig`): en cada `triggerAutosave` la oficina (rol `oficina`) sube con 8 s de debounce un snapshot sin fotos a la tabla `tori_nube` (una fila por clave: `sec:params`, `sec:enCamino`, `sec:sanBenito`, `sec:prodChina`, `sec:motor:<lsKey>`, `sec:pi2:catalogo`, `sec:pi2:meta`, `fac:<nombre>`; hash cyrb53 + `updated_at` del servidor; lápidas para borrados). Antes de subir baja y fusiona: por factura gana el último que guardó; la oficina gana los conflictos de secciones y nunca borra local por la nube (modo recuperación si arranca con 0 facturas y la nube tiene). Rol `online` (otro PC/celular con el mismo HTML): banner, `_fsaInit/_fsaTrigger/fsaHubAccion` inertes (sin disco ni permisos), tarjeta de disco oculta, fotos → `NUBE_FOTO_OFICINA` (SVG gris), exports con fotos y backup con fotos bloqueados, primera bajada completa + una recarga, sync cada 5 min; solo puede subir facturas nuevas (`origen=online`); los Excel de ExcelJS salen SIN fotos (`_nubeExcelSinFotos`: el recuadro gris no se incrusta, celda vacía). En la oficina, `handleFacturas` reemplaza por `_nubeMismaFactura` (mismo Nº de factura y proveedor) → la factura online vuelve con fotos sin duplicarse. Transporte: `fetch` directo (oficina en TORI.exe, consulta en Netlify; en el artefacto de Claude la CSP bloquea la salida → mensaje claro). Se construyó y probó un transporte por `curl.exe` vía `desktop.childProcess` y se DESCARTÓ por decisión de Andrés (token visible en la línea de comandos, dependencia del artefacto). Auth Supabase email+contraseña (refresh automático, cambio de contraseña desde TORI), RLS por usuario, RPC `tori_nube_leer`. Claves nuevas `tori_nube_cfg_v1` y `tori_nube_estado_v1` en los 3 `lsKeys` y en `poblarTodo()`; `tori_nube_sesion_v1` queda fuera del backup a propósito. UI: tarjeta ☁ en el Hub + badge ☁ en la barra superior + modal de configuración (pegar URL+clave, rol, correo, contraseña). Esquema en `nube/supabase_tori_nube.sql`. **Probado:** regresión completa en verde (bloques, backup maestro con las claves nuevas, flujos vivos, nueva `prueba_nube.js` 53/53: oficina sube → consulta baja con recuadro gris → factura subida online → oficina fusiona y reemplaza con fotos → borrado con lápida → arranque herido → resiliencia 401/500) y `prueba_nube_excel.js` 4/4 (ExcelJS REAL de `desktop/vendor`: el SVG gris no se incrusta, un PNG real sí, archivo releído). `validar_todo.sh` ahora corre 4 etapas y acepta `PYTHON="py -3"` (Windows). **NO probado:** Supabase real (el esquema NO quedó aplicado: permisos del conector; va en `nube/supabase_tori_nube.sql` para correrlo en el SQL Editor), el flujo en TORI.exe con red real y la prueba desde un segundo dispositivo. **Lección:** `prueba_flujos.js` llevaba desde v5_97 colgándose en `deleteLiqFactura` (espera `toriConfirm`); se corrigió el arnés (stub async). | 🆕 Entregada |
| v5_112 | 2026-12-11 | 🔧 Hallazgos del **recorrido automático** (`recorrer_app.js`, toca los 108 botones en PC y celular) y la **guardia** (`guardia_html.py`): (1) el botón 🔧 del diagnóstico estaba TAPADO por el 🩺 del Motor (misma esquina, z-index mayor) — no se podía tocar; ahora va a su lado (`#diagBtn` right 80px); (2) cada **Escape** en cualquier pantalla dejaba un error (`closeLiqAllFacs is not defined`; la función real es `closeLiqFacManager`) y ponía el 🔧 en rojo sin motivo; (3) en celular (consulta tori-praga.netlify.app) el menú lateral ocupaba media pantalla: ahora ≤800px es un **cajón ☰** (se abre con ☰, se cierra al elegir o tocar afuera); el PC no cambia. Solo CSS + 3 atributos onclick + 1 línea del Escape (sin bloques nuevos, sin persistencia). Prueba nueva `prueba_browser_v5_112.js` 17/17 (en v5_111 da 10 fallos) + browser v5_100 17/17, v5_109 23/23, v5_95 12/12 + guardia + recorrido 96 toques sin fallas (mapa en `tori-engineering/references/mapa_funciones.md`) + regresión completa (4 etapas, nube 53/53) en verde. | 🆕 Entregada |
| v5_113 | 2026-12-12 | 👀 Reporte de Andrés: la franja azul de **Modo consulta** tapaba la parte de arriba de cada pantalla y del menú (era `position:fixed` con `top:54px`, encima del contenido; en celular la barra mide distinto). Ahora la franja va DENTRO del flujo, justo debajo de la barra superior, y la pantalla se corre hacia abajo. Solo `_nubeAplicarModo` (estilo + dónde se inserta). Browser real antes/después (v5_112 tapa contenido y menú · v5_113 no tapa nada en PC 1440px ni celular 390px; al salir de consulta desaparece) + guardia + recorrido 96 toques sin fallas + regresión completa (nube 53/53) en verde. | 🆕 Entregada |
| v5_114 | 2026-12-12 | 🏬 Reporte de Andrés: el **Excel de Traslado San Benito** no traía **Unid. por caja** ni **Cajas en SB**. Causa: `exportTrasladoSanBenito` miraba SOLO el macro, y el macro real trae und/caja vacía o en 0 en ~2 de cada 3 refs (1.235 de 3.607) — la misma falla de fuente única que v5_87/v5_90 arreglaron en Producción China pero que no se propagó a este export. Ahora usa la **cascada** `_pcEmpaqueDe` (macro → base de cubicaje del Motor → facturas del Liquidador, 0 no es dato) y las cajas van con 2 decimales (con 1 decimal, 24 unds en cajas de 500 salía "0 cajas"). Prueba nueva `prueba_browser_v5_114.js` con macro + factura PRAGA145 reales, Excel releído con ExcelJS: v5_113 = 40 de 181 filas con dato (2 fallos) · v5_114 = 181/181, cajas = unds ÷ und/caja en todas, 140 fotos. + caso 147 16/16, browser v5_112 17/17, guardia, recorrido 96 toques sin fallas y regresión completa en verde. | 🆕 Entregada |
| v5_115 | 2026-12-12 | 📐 Pedido de Andrés: que el **Excel de Traslado San Benito traiga la medida de las cajas**. Las facturas traen "TAMAÑO CAJA" (largo/ancho/alto en cm, ej. 322-115 = 63×50×55) pero el parser lo ignoraba. Ahora: (1) `parseInvoiceFile` (formatos A y B) guarda `CAJA_L/CAJA_A/CAJA_H` por fila (`_colMedidaCaja` + `_leerMedidaCaja`: 3 celdas o texto "63*50*55"; nunca "TAMAÑO DE BOLSA"); (2) la cascada `_pcEmpaqueDe` devuelve también `medida` (una factura sin medida no borra la de otra; sin cubicaje en ninguna fuente → m³ = L×A×H/1.000.000); (3) el Excel del traslado suma 3 columnas tras "Cajas en SB": **Medida caja (cm) L × A × H · m³ por caja · m³ en SB**, más fila **TOTAL** (unds, cajas, m³ para el camión); DECISIÓN se corrió a la columna 12 con su color; (4) botón **📐 Completar medidas** junto al Excel del traslado: para facturas YA cargadas — volver a subirlas las reemplaza y les pone el flete/dólar de hoy — lee la factura y SOLO le pone las medidas a las filas existentes (no toca params, precios, ajustes ni fotos; bloqueado en modo consulta). Las medidas viajan en el backup (`prueba_backup.js` las puebla). Prueba nueva `prueba_browser_v5_115.js` 22/22 con macro + PRAGA145 reales (Excel releído: 141/141 con medida, m³ = cajas × m³/caja, TOTAL 11,286 m³; factura vieja sin medida → Completar → 141/141, params/precios/fotos idénticos, guardado en la bóveda) — en v5_114 da 8 fallos. + caso 147 16/16, browser v5_105 26/26 y v5_112 17/17, guardia, recorrido 96 toques sin fallas y regresión completa en verde. | ↩ Retirada a pedido de Andrés (ver v5_116) |
| v5_116 | 2026-12-12 | ↩ Andrés pidió **eliminar el cambio de v5_115** (medida de las cajas en el Excel de Traslado San Benito + botón 📐 Completar medidas). v5_116 = v5_114 byte por byte salvo el número de versión (verificado con diff); se quitaron `prueba_browser_v5_115.js` y las medidas en `poblarTodo()`. Si alguna factura alcanzó a guardar `CAJA_L/A/H` con v5_115, esos campos quedan inertes (nada los lee) y viajan en el backup sin efecto. Regresión completa (nube 53/53) + guardia + `prueba_browser_v5_114.js` 7/7 en verde. | 🆕 Entregada |
| v5_117 | 2026-12-15 | 👁 Revisión visual y de accesibilidad con 10 agentes (pedido de Andrés: "que lo hagan visualmente mejor"). **Ningún número, cálculo ni regla de negocio cambió** — verificado campo por campo (29/30 instantáneas idénticas carácter por carácter, `calcPVP` a 10 decimales igual, CSV Completo mismo md5, Excel de la Orden idéntico, Excel FOTOS con las 140 fotos byte por byte, bloque 4 Distribuidor byte-idéntico, cascada sanando las mismas 25 refs, gemelos con las mismas 9 fusiones). **Bugs reales arreglados:** (1) a 1440px un clic real en "⬇ Descargar mi pedido" de PI2 lo recibía el botón 🔧 del diagnóstico y **no descargaba nada** — ahora descarga en 1440/1366/1280/390×844/412×844; (2) el aviso rojo de borrar **enfocaba el botón destructivo y Enter borraba al instante** ("¿Eliminar la factura PRAGA145?") — ahora el foco cae en Cancelar y Enter es inerte cuando el mensaje es peligroso (`toriConfirm` en rojo con texto propio: Sí, borrar / Sí, vaciar / Sí, sobreescribir / Sí, restaurar); (3) tocar el fondo gris del aviso (o seleccionar su texto) mandaba el foco al BODY y **Escape dejaba de cancelar** — vivo desde v5.97, es el síntoma de "queda congelado" (arreglado en `toriConfirm` y `toriPrompt`, que no tenía ningún manejador de teclado); (4) en celular **🇨🇳 Viaje China quedaba fuera de pantalla** (left 435 en un viewport de 390) — era la ÚNICA entrada de `exportChinaTrip()` en toda la app: ahora la barra superior es de 2 filas en ≤800px y descarga la guía (854 KB, 2.815 refs); (5) los 5 selectores de los `input[type=file]` eran **imposibles** (`input[type=file].motor-shell` en vez de `.motor-shell input[type=file]`) y los campos salían como "Choose File" pelado; (6) el modo oscuro estaba **al revés**: en el Liquidador oscuro había **1.005 textos ilegibles de 2.169** (840 `<td>` a 1,00:1) — ahora las variables oscuras van acotadas a `.pi2-shell` y fuera de PI2 las cifras de contraste son idénticas a las del modo claro. **Legibilidad:** naranja del Hub 2,20→5,62 · verde 2,22→5,46 · `#motorStatus` 1,96→5,02 · chips de Importar 4,36→4,80 · elementos del Hub bajo 4,5:1 de 23 a 17 · foco morado visible en 134/134 paradas de tabulación sin deformar controles · números de tabla alineados (`tabular-nums`) · 🔧 y 🩺 atenuados salvo cuando hay errores, y ocultos en modo consulta · blancos al pie para que nada quede tapado. **Celular:** objetivos táctiles de 44px, barra superior de 2 filas, Importar en una columna, y los 3 filtros de PI2 (🆕 ⭐ 🛒) **pasan de 0/3 a 3/3 tocables** (la barra de PI2 heredaba 43px de relleno de la barra lateral). **Probado:** regresión completa (5 bloques, backup round-trip 12/12 con 4.789 nodos y 140 fotos, flujos 7/7, nube 53/53, Excel 4/4, cierre fatal 40 facturas/1.600 fotos) + guardia ★ PASA con los MISMOS 44 avisos de formato Colombia que v5_116 + recorrido: celular 57 funciones (v5_116: 55) **0 perdidas, +2 ganadas**, 0 botones tapados, Escape ×3 en 6 pantallas sin un solo error + auditoría del diff: 153 trozos, 141 solo del número de versión, 12 de fondo, **todos declarados**. **Publicada en https://tori-praga.netlify.app** y verificada en vivo (entrar por la dirección vieja llega a la nueva, diagnóstico en 0, ☰ del celular abre y cierra). **NO probado:** la instalación en TORI.exe de Andrés. **Queda pendiente, decisión de Andrés:** los montos del Resumen Financiero y los chips de Flujo de datos (2,22 y 2,04), la barra del carrito de PI2 en oscuro (1,12), los 4 `alert()` nativos, el botón ↑ de PI2 que nunca aparece, y a 360×740 los filtros de PI2 siguen en 0/3 (igual que en v5_116: es límite de alto de pantalla, pide rediseñar el carrito). | 🆕 Entregada |
| v5_118 | 2026-12-15 | 🛡 Blindaje del rol de la nube en **TORI.exe** (causa real de que Andrés no viera el Motor de Reorden en la web: el 2026-12-10 el .exe entró a la nube con rol "Otro lugar (consulta)" y durante 5 días solo subió las 71 facturas, nada del Motor/macro/PI2/San Benito, y en ese modo tampoco guarda el backup en disco; v5_117 solo ponía "oficina" por defecto dentro de la app de Claude). Ahora: (1) `_nubeEsExe()` reconoce TORI.exe (`location.protocol === 'tori:'` o UA Electron) y el modal ☁ marca **El PC de la oficina** por defecto; (2) elegir consulta en el .exe pregunta con `toriConfirm` qué se pierde y, al decir que no, vuelve a oficina sin guardar; (3) al pasar de consulta a oficina se llama `_fsaInit()` y el backup en disco vuelve sin reiniciar. Solo `nubeAbrirConfig` y `__nubeCfgGuardar` (bloque 3); ningún número ni regla cambió. **Probado:** regresión completa en verde; `prueba_nube.js` 57/57 con la fase H nueva (reconocimiento del .exe, default oficina, pregunta y no guarda, cambio a oficina reactiva el disco). Publicado en Netlify `tori-praga` (index → v5_118, redirecciones de v5_111 y v5_117) e instalado en el TORI.exe del Escritorio. **NO probado:** la pregunta en el .exe real (toriConfirm en Electron ya se usa desde v5_97). El artefacto de Claude se deja en v5.111 (ya no es oficial). | 🆕 Entregada |
| v5_119 | 2026-12-16 | ☁ **El guardado en la nube quedaba al borde del límite de la base** (hallado en los registros de Supabase, no reportado por Andrés): el historial del Motor (`praga_reorden_history_v1`, 18 fotos × 4.224 refs ≈ 3,7 MB de JSON) subía en UN solo envío. El 2026-12-16 a las 15:12 y 15:13 (hora Colombia) dos intentos tardaron 19,9 s y 22,8 s y la base los canceló (límite de 8 s por sentencia, respuesta 500), y mientras duraban frenaron a Praga Retail (misma base, plan gratis); a las 15:22 el mismo envío pasó raspando en 8,7 s. Ahora (solo módulo de nube, bloque 3, 8 trozos): (1) toda **sección** cuyo JSON pase de 150 KB viaja **comprimida** (gzip + base64, `_nubeEmpacar`/`_nubeDesempacar`, `{__toriGz:1,n,b64}`); el hash se sigue calculando sobre el dato original, así que la comparación local/nube no cambia; las facturas y las secciones pequeñas viajan igual que antes; (2) cada envío pesa **~1 MB como máximo** (`NUBE_LOTE_BYTES` 3,5 MB → 900 KB); (3) la consulta descomprime al bajar, una fila dañada no se aplica ni se da por vista, sigue leyendo filas sin comprimir, y un equipo que venía de la versión anterior vuelve a bajar las secciones UNA vez (`estado.formato = 2`). Sin claves nuevas de persistencia; ningún número ni regla cambió. **Medido con el respaldo real del 23/11:** envío más grande 3.561 KB → **896 KB**, total de una subida completa 13,2 MB → **4,4 MB**, historial 3.552 KB → **678 KB**; en la base real (tabla temporal, sin tocar `tori_nube`) leer el cuerpo del historial pasa de ~370 ms a ~7 ms. **Probado:** regresión completa en verde (nube **74/74** con la fase I nueva: tamaño real, fidelidad carácter por carácter, fila dañada, compatibilidad hacia atrás, consulta que se cura sola, navegador sin compresión), `prueba_browser_v5_119.js` **16/16** en Chromium real (oficina → nube → consulta; en v5_118 da 4 fallos), Excel 4/4, guardia ★ PASA con los mismos 44 avisos, recorrido 98 toques sin fallas, diff auditado (8 trozos, todos del módulo de nube). **Entrega (2026-12-16, con el visto bueno de Andrés):** publicada PRIMERO en Netlify `tori-praga` (deploy 6b22fb50…; en vivo: la dirección vieja llega a la nueva, pill v5.119, diagnóstico en 0) y DESPUÉS instalada en el TORI.exe del Escritorio (`app\tori.html` y la copia interna del .exe, byte a byte; v5_118 quedó en `app\tori_anterior.html`). **Regla para todo cambio de formato de la nube: PRIMERO la consulta (Netlify, que lee los dos formatos), DESPUÉS la oficina (.exe)** — al revés, la consulta vieja guardaría el envoltorio comprimido como si fuera el dato hasta actualizarse. **Comprobado en Supabase real (2026-12-16 16:01, al reabrir TORI.exe):** el historial (3,67 MB de JSON) y los costos (2,23 MB) subieron juntos en UN envío de **912 KB**, respuesta 200 en **1,9 s** (minutos antes, con v5.118, el mismo historial falló 4 veces seguidas en 12–16 s); en la tabla quedaron `app_ver = v5.119` y comprimidos (historial 705 KB, costos 208 KB, catálogo PI2 121 KB). Las secciones que no han cambiado siguen en el formato anterior y se comprimen solas cuando cambien (la consulta lee los dos). | ✅ En producción (guardado real verificado en los registros de Supabase) |
| v5_120 | 2026-12-17 | 🚢 Pedido de Andrés: en **Mercancía en camino**, con **un clic** en la tarjeta de un contenedor ver **qué trae la factura**. La tarjeta ahora es clicable ("👁 Ver qué trae") y abre debajo la tabla de la factura: foto (clic = ampliar), artículo, descripción, cajas, und/caja, unidades, m³, precio ¥ y PVP, con buscador propio (no pierde el foco), contador, botón **Abrir en el Liquidador** y ✕ Ocultar; segundo clic la cierra, clic en otra tarjeta cambia de factura. Solo lectura: mismas filas y mismo `calcPVP` de la tarjeta, sin persistencia nueva ni cambios de números (bloque 0: `ecVerFactura`, `_ecDetalleHtml`, `_ecDetalleFilas`, `ecDetalleBuscar`, `ecZoomFoto`, `ecAbrirEnLiquidador`). De paso: la ✕ de la tarjeta fallaba si el nombre de la factura tenía comillas — ahora va por índice. **Probado:** `prueba_browser_v5_120.js` **20/20** en Chromium real con la factura PRAGA145 (141 refs, 140 fotos, datos de la primera fila iguales a los reales, visor, celular 390px, modo .exe, cero errores) + regresión completa (nube 74/74) + guardia ★ PASA + recorrido 98 toques sin fallas. **Publicada en https://tori-praga.netlify.app** (deploy 6b2429b1…, por el conector: `mcp.netlify.com` ya está permitido en la red del chat) y verificada en vivo: la dirección de v5_119 llega a la nueva, pill v5.120, cero errores. **NO probado:** en el TORI.exe de Andrés con sus 4 contenedores reales. | 🆕 Entregada |
---

## 7. Incidentes y lecciones (no repetir)

Los 10 invariantes del mapa técnico nacieron de bugs reales ya pagados. Los más
importantes en cristiano:
- El arranque llegó a **borrar los contenedores "En camino"** por depurar antes de
  tiempo → hoy hay un guard que lo impide.
- El backup llegó a **perder el campo meta** de las facturas y claves del
  Distribuidor por usar listas fijas de campos → hoy todo se copia genéricamente
  y la prueba maestra verifica completitud.
- Un archivo parcial de proveedor llegó a **pisar precios existentes** → hoy la
  regla de parciales lo prohíbe y tori-parsers lo verifica.
- Excel generados "bien" que salían **sin fotos o con filas vacías** (problema
  invisible hasta que el proveedor los abría) → hoy todo export se relee y audita.

- **2026-08-01 — Se perdieron TODAS las facturas del Liquidador** al cerrar TORI
  justo después de subir un contenedor y cambiar dólar/cubicaje. Causa: el guardado
  hacía "borrar todo" y "volver a meter" en transacciones SEPARADAS — un cierre a
  mitad dejaba el cajón vacío. Desde v5_73 el guardado es ATÓMICO (todo-o-nada,
  invariante 11) y el arranque no pisa el backup de disco si no hay facturas.
  Prueba permanente: `prueba_cierre_fatal.js` (tori-engineering).

- **2026-08-01 (2ª parte) — El flete quedaba a medias sin aviso**: teclear "154…",
  cambiar de factura o pausar sin terminar, y el guardado (700ms tras cada tecla)
  confirmaba el valor parcial EN SILENCIO. Desde v5_75: no se guarda mientras el
  campo tiene el foco, y un flete/TRM absurdo dispara aviso ROJO con el nombre de
  la factura. Verificado con tecleo humano interrumpido en Chromium.
- **2026-08-01 — El flete "se comía los ceros"** (PRAGA-139 quedó con flete $154 en
  vez de $1.540.000). Causa: al teclear con puntos de miles a la colombiana
  ("1.540.000"), el input numérico lo pasaba como decimal (parseFloat → 1,54) y los
  costos quedaban absurdos. Desde v5_74, en TRM y flete todo punto/coma es separador
  de miles (`_liqParseEntero`) — verificado tecleando en Chromium es-CO.

- **2026-08-03 — "prompt() is not supported": vetar productos reventaba en TORI.exe.**
  Andrés intentó mandar productos a NO TRAER desde la Orden de Compra y salió el
  error en el panel de diagnóstico. Causa: `window.prompt()` NO existe en Electron
  (en Chrome sí funcionaba — por eso ninguna prueba lo atrapó). Desde v5_79 TODA
  ventana de "escribe un valor" usa `toriPrompt` (ventana propia de TORI, Enter =
  aceptar, Escape = cancelar) y quedó PROHIBIDO usar `prompt()` nativo — el parche
  de cada versión lo verifica (0 usos en toda la app). Regla nueva de pruebas:
  los flujos interactivos se prueban también con `prompt()` LANZANDO el error de
  Electron (`prueba_electron_reabrir.js`), no solo con un prompt que funciona.

- **2026-08-03 — El visor de foto grande era invisible fuera de PI2** (clic "no hacía
  nada"): el #lightbox vivía DENTRO de la pantalla PI2, oculta desde el Motor. La
  lógica corría perfecta — pero nadie la VEÍA. Desde v5_80 es un overlay global.
  Regla: verificar VISIBILIDAD real en Chromium, no solo que la función se ejecute.

- **2026-08-03 — Los Días salían "—" en Producción China y sus Excel**: el macro real
  guarda los días como `diasRaw`, y el código (y las PRUEBAS) usaban `dias` — por eso
  todas las pruebas pasaban y producción fallaba. Desde v5_84 se leen ambos. Regla:
  sembrar pruebas con la FORMA REAL de los datos (diccionario en tori-revision-real §3),
  idealmente con los archivos de `muestras/`.

- **2026-08-03 — El cubicaje "no lo tomaba" aunque estaba en el Liquidador** (caso
  313-147): el lookup miraba UNA sola fuente (el macro). Desde v5_87 todo dato de una
  referencia se resuelve en CASCADA: fila guardada → macro → bases del Motor →
  facturas del Liquidador. Regla: si Andrés ve un dato en una pantalla y no en otra,
  es integración faltante — nunca decirle que el dato no existe sin revisar las 4 fuentes.

- **2026-08-04 — "No aparece la información y ya está en el Liquidador" (pedido
  yugin 147)**: 145 de 190 refs salían con cubicaje 0 en la pestaña 🏭 y su Excel.
  Causa: el macro traía la celda de cubicaje EN 0 y la cascada de fuentes tomaba
  ese 0 como DATO VÁLIDO — se detenía en el macro sin llegar a la factura del
  Liquidador (donde estaba el dato real); los 0 ya guardados en filas de pedidos
  tampoco se sanaban (el refresco solo rellenaba null/''). Desde v5_90: **0 no es
  dato** en cubicaje, unid/caja, cajas ni precio — es hueco y la cascada sigue,
  sin pisar jamás un valor real. Regla para siempre: al revisar las 4 fuentes de
  la cascada, un 0 cuenta como "no está", igual que un vacío.

- **2026-08-04 — El buscador "quedaba congelado" tras mandar refs a fábrica
  (confirm() nativo).** En TORI.exe (Electron), el diálogo nativo de `confirm()`
  roba el foco del teclado de la ventana al cerrarse: los inputs quedan muertos
  hasta cerrar y reabrir la app. En Chrome NO pasa — por eso la simulación no lo
  reproducía (mismo patrón que el `prompt()` de v5_79). Desde v5_97 existe
  `toriConfirm` (ventana propia, Enter/Escape) y los flujos diarios de Producción
  China lo usan. Regla: en flujos que se usan repetidamente, NINGÚN diálogo
  nativo — ni prompt() (revienta) ni confirm() (roba el foco); siempre
  toriPrompt/toriConfirm. Pendiente migrar los confirm de flujos raros.

- **2026-08-04 — "Tarda mucho en guardar / se tilda" al mandar refs a Producción
  China una por una.** Causa medida (no adivinada): cada "Aceptar" corría el
  recálculo+repintado COMPLETO del Motor (0,5–1,7 s por referencia) y además cada
  cambio re-agendaba la escritura del respaldo a disco CON TODAS LAS FOTOS a los
  3 s — mandar refs seguidas = escrituras gigantes repetidas encima del trabajo.
  Desde v5_92: la bóveda (IndexedDB) se guarda al instante como siempre, el
  recálculo se AGRUPA (350 ms tras el último clic) y el archivo de disco espera
  10 s de calma con candado anti-solape. Regla: el archivo de respaldo con fotos
  es pesado — jamás re-escribirlo por cada tecla/clic; agrupar, y verificar la
  completitud del archivo FINAL (no leerlo a mitad de escritura: parece viejo).

- **2026-08-03 — Regla de entrega nueva (pedida por Andrés): REVISAR EN EL ENTORNO
  REAL antes de entregar.** Además de la regresión: Chromium real servido como el
  .exe, clics de usuario sobre lo nuevo, panel de diagnóstico en 0, modo .exe
  (prompt() lanzando error) y cerrar/reabrir para persistencia. El ritual y los
  arneses viven en la skill **tori-revision-real**.

- **2026-08-13 — "Devolver una ref tarda mucho y el Backup se queda cargando"
  (el puente PI2 reescribía TODO el catálogo por cada clic).** `__pi2Bridge`
  corría en CADA recálculo del Motor y reescribía las ~6.400 refs del catálogo
  PI2 (con foto) en IndexedDB aunque NADA hubiera cambiado; miles de escrituras
  quedaban en fila y cualquier LECTURA posterior de esa base (el Backup ⬇) esperaba
  la fila completa — 86–221 s medidos, con el hilo de la interfaz OCIOSO (no era
  cómputo: era la fila de la bóveda). Además ↩/🚫/editar cajas recalculaban todo
  el Motor por clic (el patrón que v5_92 ya había arreglado para el 🏭 masivo, pero
  estos flujos quedaron por fuera). Desde v5_102: todo puente/sincronización masiva
  escribe SOLO deltas (comparar antes de escribir), y los flujos repetibles agrupan
  el recálculo con la UI local repintada al instante. Regla de diagnóstico: si algo
  "se queda cargando" con la interfaz suelta, buscar la FILA de transacciones de
  IndexedDB (espía de puts por store), no el CPU.

- **2026-08-23 — "No puedo buscar por proveedor en el archivo praga china" (la Guía de
  viaje China).** El buscador de la guía descargada solo miraba referencia y nombre:
  teclear "yugin" daba CERO tarjetas (medido con el macro real). La causa de fondo no
  fue un bug nuevo sino una **mejora que no se propagó**: en v5_93 se enseñó a la Orden
  de Compra a buscar por proveedor, y la guía de viaje quedó por fuera. Desde v5_104 la
  guía busca por proveedor y descripción china, el proveedor es un chip tocable y el
  desplegable lleva conteo. Regla: cuando se mejore un BUSCADOR o un FILTRO, revisar
  las OTRAS pantallas que muestran el mismo dato — un arreglo a medias se siente como
  un bug meses después. Los artefactos que salen de TORI (HTML/Excel que Andrés usa
  fuera de la app) se prueban ABRIÉNDOLOS y usándolos, no solo verificando que se
  descargan.

- **2026-09-28 — "Que el CSV agregue la foto".** Un `.csv` es texto plano: no admite
  imágenes, y prometerlo habría sido mentirle a Andrés. Pero el pedido detrás era
  real y legítimo ("quiero VER el producto en el archivo que descargo"). Regla: cuando
  el formato pedido no puede hacer lo que se pide, **no se dice que no y ya** — se dice
  la verdad en una línea y se entrega el formato que sí lo hace (aquí, el mismo
  contenido en .xlsx con la foto), sin quitarle el botón viejo a quien lo usa. Dos
  cuidados que hicieron la diferencia: conservar los NOMBRES de las columnas (los
  parsers de PI2/Motor buscan por nombre, así el archivo nuevo también sirve de
  entrada) y dejar el CSV Completo intacto.

- **2026-10-08 — "TORI no entiende que 225-96 y 225-96/Q168 son el mismo producto."**
  Un contenedor llegó con otro código de fábrica en el empaque y quedó registrado
  en el sistema contable como `225-96/Q168`. TORI comparaba códigos LETRA POR LETRA
  en todas partes, así que lo veía como otro producto: lo pedía dos veces (18
  productos en la macro de octubre), pedía el gemelo de algo que tenía 150 unidades
  en stock, y la regla de "no estar en 2 eslabones" no lo veía. Antes de tocar
  nada se analizó la macro y se debatieron 5 propuestas con Andrés; la regla
  la puso él: **lo de antes de la "/" es el producto, los de 2 barras no aplican**.
  Cuidados que hicieron la diferencia: (1) agrupar por lo de ANTES de la barra —
  PG0024 y PG0025 comparten código de fábrica y NO son el mismo producto; (2) no
  confiar en el nombre ("LAMPARA MARCA IMPRAGA" vs "LAMPARA"); (3) dejar el macro
  guardado CRUDO y unir al clasificar; (4) las bases críticas (Datos China, vetos,
  costos) NUNCA se migran: se LEEN reconociendo al gemelo. Regla para siempre:
  **ninguna búsqueda por código compara el texto completo** — se usa
  `toriRefKey()` (mapas) o `toriDBGet()` (bases clave→dato). Prueba permanente:
  `prueba_browser_v5_106.js` + parte 1b de `probar_motor_dist.js`.

- **2026-12-11 — Dos fallas visibles que ninguna prueba veía (v5_112).** El 🔧 llevaba
  tiempo tapado por el 🩺 y cada Escape dejaba un error: las pruebas de lógica no tocan
  botones ni teclas. Desde ahora, además de la regresión, se corren las dos barreras de
  `tori-revision-real/scripts/`: **`guardia_html.py`** (reglas que bloquean: sintaxis,
  diagnóstico, medidor, versión, secretos, invariantes de TORI y claves del backup) y
  **`recorrer_app.js`** (toca TODOS los botones en PC y celular + Escape, reporta errores
  y botones tapados, y deja el mapa de funciones). Ambas en verde o no se entrega.
  Lección extra: había DOS copias de tori-engineering (la del repo y la de la cuenta de
  Claude) y la de la cuenta seguía con el arnés viejo que se colgaba — la del REPO manda.

- **2026-12-12 — El Excel de Traslado San Benito salía sin cajas ni und/caja.** Tercera
  vez del mismo patrón (313-147, yugin 147): un export que lee UNA sola fuente. El macro
  real trae el empaque en solo 1 de cada 3 refs. Regla reafirmada: **todo dato de empaque
  (und/caja, cubicaje, cajas) se pide a `_pcEmpaqueDe`**, nunca a `r.unidEmpaque` directo;
  al crear o tocar cualquier export, buscar `unidEmpaque`/`cubicaje` leídos a pelo.

- **2026-12-16 — El guardado en la nube agotaba el tiempo de la base y frenaba a Praga Retail.**
  Una sola fila (el historial del Motor, ~3,7 MB de JSON) viajaba entera en un envío. Supabase gratis
  corta toda sentencia a los 8 s: con la base ocupada el envío tardó 20 s, respondió 500 dos veces y
  mientras tanto todas las demás consultas pasaron de milisegundos a 4–11 s. Nadie lo veía: TORI solo
  pone el ☁ en rojo y reintenta con el siguiente cambio. Desde v5_119 las secciones grandes viajan
  comprimidas y cada envío pesa ~1 MB. Reglas: (1) **ningún envío a la nube pasa de ~1 MB** y ninguna
  sección grande viaja sin comprimir; (2) al agregar algo a la nube, medir el peso con datos REALES
  (las pruebas con 2 facturas no ven el problema: `prueba_nube.js` fase I siembra tamaño real);
  (3) TORI y Praga Retail comparten base: lo pesado de uno frena al otro — mirar los registros de
  Supabase (`query_logs`) cuando algo se ponga lento; (4) cambios de formato en la nube se instalan
  primero en la consulta (Netlify) y después en la oficina (.exe); (5) NO subir el tiempo máximo de
  la base como salida.

Cuando aparezca un incidente nuevo: se documenta aquí, se convierte en invariante
en el mapa técnico, y se le crea prueba que lo atrape para siempre.
