/**
 * prueba_nube.js — NUBE v5.111 (Supabase simulado en memoria, sin internet):
 *   A. OFICINA puebla todo → login → sincroniza: sube secciones + facturas SIN fotos (ni una foto en la nube).
 *   B. CONSULTA (online) baja todo: facturas con recuadro gris donde había foto, parámetros, Motor, San Benito,
 *      Producción China, PI2; no toca el disco; los Excel con fotos quedan bloqueados.
 *   C. Online sube una factura NUEVA por el flujo real (handleFacturas) → la oficina la BAJA y la fusiona sin perder
 *      sus fotos; un cambio remoto de una factura existente llega a la oficina conservando las fotos locales.
 *   D. La oficina recarga la MISMA factura con fotos bajo otro nombre de archivo → REEMPLAZA (mismo Nº y proveedor),
 *      la nube recibe la versión nueva y una lápida de la vieja; online la refleja.
 *   E. Borrar en la oficina → lápida → desaparece en online. Online nunca borra nada de la oficina.
 *   F. Oficina herida (sin facturas, pero recuerda que las tenía): NO manda lápidas ni pisa la nube; baja lo que hay.
 *   G. Sin internet / error de red: TORI sigue igual; sesión vencida → se refresca sola.
 *   H. TORI.exe (v5.118): rol oficina por defecto, aviso si se elige consulta, backup en disco al volver a oficina.
 *   I. Secciones grandes (v5_119): viajan comprimidas (gzip + base64) y en envíos de ~1 MB; la consulta las lee,
 *      tolera filas dañadas y filas sin comprimir, y un equipo que venía de la versión anterior se cura solo.
 *
 * Uso:  node prueba_nube.js [dir_bloques]        (default /tmp/tori_bloques)
 */
'use strict';
const path = require('path');
const vm = require('vm');
const { crearEntorno } = require('./entorno_tori');
const { crearNubeFalsa, CLAVE_OK } = require('./nube_falsa');

const FOTO1 = 'data:image/jpeg;base64,/9j/FOTOPRUEBA_A==';
const FOTO2 = 'data:image/jpeg;base64,/9j/FOTOPRUEBA_B==';
const FOTO3 = 'data:image/jpeg;base64,/9j/FOTOPRUEBA_C==';
const URL_NUBE = 'https://falsa.supabase.co';
let ok = true, n = 0;
function check(cond, msg) { n++; console.log((cond ? '✔ ' : '✘ ') + msg); if (!cond) ok = false; return cond; }
const evalCtx = (env, expr) => vm.runInContext(expr, env.ctx);

function handleFSA(capturas) {
  return { name: 'TORI_PRAGA_backup.json', kind: 'file',
    queryPermission: async () => 'granted', requestPermission: async () => 'granted',
    createWritable: async () => ({ write: async d => capturas.push(String(d)), close: async () => {} }) };
}
async function bootear(dirBloques, nube, rol, capturas, conSesion) {
  const env = crearEntorno();
  env.ctx.__nubeSinAuto = true;               // sin timers automáticos: la prueba manda
  env.ctx.__nubeSinRecarga = true;
  env.ctx.fetch = nube.fetch;                 // el "internet" de la prueba
  env.idb.sembrar('praga_fsa_v1', 'data', 'fileHandle', handleFSA(capturas));
  env.localStorage.setItem('tori_nube_cfg_v1', JSON.stringify({ url: URL_NUBE, anonKey: 'sb_publishable_prueba', email: 'andres@prueba.com', rol }));
  if (conSesion) env.localStorage.setItem('tori_nube_sesion_v1', JSON.stringify({ access_token: 'tok-andres@prueba.com', refresh_token: 'ref-andres@prueba.com', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: 'u-1', email: 'andres@prueba.com' } }));
  env.cargarBloque(path.join(dirBloques, 'bloque_0.js'));
  env.cargarBloque(path.join(dirBloques, 'bloque_3.js'));
  await env.esperar(400);
  env.ctx.window._toriDatosListos = true;
  env.ctx.window.toriConfirm = async () => true;
  // Lo que en el navegador hace el módulo PI2 al montar (crea sus stores con keyPath 'ref'); el DOM
  // permisivo no tiene <select>.options, así que el repintado del Liquidador se neutraliza.
  env.idb._dbs.PragaPI2 = env.idb._dbs.PragaPI2 || { stores: {} };
  env.idb._dbs.PragaPI2.stores.catalogo = env.idb._dbs.PragaPI2.stores.catalogo || { keyPath: 'ref', data: new Map() };
  env.idb._dbs.PragaPI2.stores.meta = env.idb._dbs.PragaPI2.stores.meta || { keyPath: null, data: new Map() };
  env.ctx.renderLiqScreen = () => {};
  return env;
}
function poblarOficina(env) {
  const T = env.ctx.TORI;
  T.facturas = [
    { name: 'F1', loaded: '2026-01-10T08:00:00.000Z', params: { yd: 7.15, dp: 4150 }, meta: { proveedor: 'PRAGA TRADING CO., LTD', invoiceNo: 'INV-001', contenedor: 'C-101' },
      rows: [{ CAJA: '1', ARTICULO: '210-102', DESCRIPCION: 'BOLSO DAMA CUERO', CANTIDAD_TOTAL: 120, PRECIO: 12, PRECIO_TOTAL: 1440, TOTAL_CBM: 1.2, FOTO: FOTO1 },
             { CAJA: '2', ARTICULO: 'PG0001', DESCRIPCION: 'CORTINA DE BAÑO', CANTIDAD_TOTAL: 60, PRECIO: 8, PRECIO_TOTAL: 480, TOTAL_CBM: 0.5 }] },
    { name: 'F2', loaded: '2026-02-05T08:00:00.000Z', params: { yd: 7.2, dp: 4200 }, meta: { proveedor: 'OTRO CO., LTD', invoiceNo: 'INV-002' },
      rows: [{ CAJA: '1', ARTICULO: 'PG0002', DESCRIPCION: 'RIÑONERA', CANTIDAD_TOTAL: 200, PRECIO: 5, PRECIO_TOTAL: 1000, TOTAL_CBM: 0.9, FOTO: FOTO2 }] },
  ];
  T.enCamino = ['F2'];
  T.sanBenito = { fecha: '2026-03-01', items: { '210-102': { unidades: 50, nombre: 'BOLSO DAMA CUERO' } } };
  T.prodChina = [{ id: 'pc1', fileName: 'PEDIDO_YUGIN.xlsx', origen: 'DISTRIBUIDOR', fecha: '2026-03-10', items: { pg0003: 300 }, nRefs: 1, nUnids: 300, rows: [{ ref: 'PG0003', descripcion: 'BILLETERA', unidades: 300 }] }];
  T.macroRows = [{ REFERENCIA: '210-102', NOMBRE: 'BOLSO DAMA CUERO', STOCK: 15, VENTAS: 40 }, { REFERENCIA: 'PG0001', NOMBRE: 'CORTINA', STOCK: 0, VENTAS: 22 }];
  T.params = Object.assign({}, T.params || {}, { yd: 7.2, dp: 4200, com: 3, env: 2, gan: 30 });
  env.localStorage.setItem('tori_params', JSON.stringify(T.params));
  const ls = {
    praga_cost_db_v1: { '210-102': { costo: 16885 } },
    praga_china_db_v1: { 'PG0001': { descCn: '浴帘', precioRMB: 12.5, proveedor: 'YUGIN' } },
    praga_no_traer_v1: { 'pg0007': { motivo: 'Defectos' } },
    tori_dist_overrides: { BOLSO: 12, 'CORTINA DE BAÑO': 20 },
  };
  for (const [k, v] of Object.entries(ls)) env.localStorage.setItem(k, JSON.stringify(v));
  env.idb.sembrar('PragaPI2', 'catalogo', 'PG0001', { ref: 'PG0001', nombre: 'CORTINA DE BAÑO', precio: 38000, foto: FOTO2 });
  env.idb.sembrar('PragaPI2', 'catalogo', '210-102', { ref: '210-102', nombre: 'BOLSO DAMA', precio: 45000 });
  env.idb.sembrar('PragaPI2', 'meta', 'params', { margen: 1.35 });
}
const FOTO_GRIS = (env) => env.ctx.NUBE_FOTO_OFICINA;

async function main() {
  const dirBloques = process.argv[2] || '/tmp/tori_bloques';
  const nube = crearNubeFalsa();
  const sinFotos = () => { const t = nube.todo(); return !t.includes('FOTOPRUEBA') && !t.includes('data:image'); };

  /* ── A. OFICINA ── */
  console.log('── A. Oficina sube todo sin fotos ──');
  const capA = [];
  const A = await bootear(dirBloques, nube, 'oficina', capA, false);
  poblarOficina(A);
  let falloLogin = null; try { await A.ctx.nubeLogin('andres@prueba.com', 'mala'); } catch (e) { falloLogin = e.message; }
  check(/credentials|Invalid/i.test(falloLogin || ''), 'A1: contraseña mala → error claro, sin sesión (' + falloLogin + ')');
  await A.ctx.nubeLogin('andres@prueba.com', CLAVE_OK);
  check(!!JSON.parse(A.localStorage.getItem('tori_nube_sesion_v1') || 'null'), 'A2: login guarda la sesión en localStorage');
  check(!!A.ctx.window.__nubeActiva(), 'A3: la nube queda activa (config + sesión)');
  let r = await A.ctx.nubeSincronizar('prueba-A');
  const nSecc = Object.keys(nube.filas).filter(k => k.startsWith('sec:')).length;
  check(r.subidas === nSecc + 2 && r.bajadas === 0, `A4: primera sincronización sube ${r.subidas} filas (${nSecc} secciones + 2 facturas), baja 0`);
  check(nube.filas['fac:F1'] && nube.filas['fac:F2'] && nube.filas['fac:F1'].origen === 'oficina', 'A5: las 2 facturas están en la nube con origen oficina');
  const f1n = nube.filas['fac:F1'].datos;
  check(f1n.rows[0]._fotoOficina === true && !('FOTO' in f1n.rows[0]) && !f1n.rows[1]._fotoOficina, 'A6: la fila con foto va marcada _fotoOficina y SIN la foto; la fila sin foto va limpia');
  check(f1n.meta && f1n.meta.invoiceNo === 'INV-001' && f1n.params.yd === 7.15, 'A7: meta y params de la factura viajan completos ({...f})');
  check(sinFotos(), 'A8: NI UNA foto en la nube (ni facturas ni PI2)');
  check(nube.filas['sec:motor:praga_china_db_v1'] && nube.filas['sec:motor:tori_macro_live'] && nube.filas['sec:sanBenito'] && nube.filas['sec:prodChina'] && nube.filas['sec:params'] && nube.filas['sec:enCamino'], 'A9: secciones del backup presentes (Datos China, macro, San Benito, Producción China, params, en camino)');
  const cat = nube.filas['sec:pi2:catalogo'].datos;
  check(cat.length === 2 && cat.find(p => p.ref === 'PG0001')._fotoOficina === true && cat.find(p => p.ref === 'PG0001').foto === null, 'A10: catálogo PI2 sube sin fotos pero marcado');
  check(!nube.filas['sec:motor:tori_nube_cfg_v1'] && !nube.filas['sec:motor:tori_nube_estado_v1'] && !nube.todo().includes('tori_nube_sesion'), 'A11: la configuración/estado/sesión de la nube NO se suben');
  r = await A.ctx.nubeSincronizar('prueba-A2');
  check(r.subidas === 0 && r.bajadas === 0, 'A12: segunda sincronización sin cambios → no sube ni baja nada');
  const estA = JSON.parse(A.localStorage.getItem('tori_nube_estado_v1'));
  check(estA.conocidos['fac:F1'] && estA.conocidos['fac:F1'].hash === nube.filas['fac:F1'].hash && !!estA.ultimaSync, 'A13: el estado local recuerda hash y fecha de cada fila (viaja en el backup)');
  // un cambio real dispara el autosave → la nube se agenda (debounce) y al sincronizar sube SOLO esa factura
  A.ctx.TORI.facturas[0].params.yd = 7.77;
  A.ctx.triggerAutosave('liq-params');
  check(evalCtx(A, '_nubeTimer') != null, 'A14: triggerAutosave agenda la sincronización con la nube (debounce)');
  evalCtx(A, 'clearTimeout(_nubeTimer); _nubeTimer = null;');
  const hashAntes = nube.filas['fac:F1'].hash;
  r = await A.ctx.nubeSincronizar('prueba-A3');
  check(r.subidas === 1 && nube.filas['fac:F1'].hash !== hashAntes && nube.filas['fac:F1'].datos.params.yd === 7.77, 'A15: cambió una factura → sube SOLO esa (1 fila), con hash nuevo');
  check(sinFotos(), 'A16: sigue sin fotos en la nube');

  /* ── B. CONSULTA (online) ── */
  console.log('── B. Equipo de consulta baja todo ──');
  const capB = [];
  const B = await bootear(dirBloques, nube, 'online', capB, true);
  check(B.ctx.window.__nubeEsOnline() === true, 'B1: el equipo arranca en modo consulta');
  r = await B.ctx.nubeSincronizar('prueba-B');
  const TB = B.ctx.TORI;
  check(TB.facturas.length === 2 && r.subidas === 0, `B2: bajó las 2 facturas y no subió nada (bajadas ${r.bajadas})`);
  const f1b = TB.facturas.find(f => f.name === 'F1');
  check(f1b && f1b.rows[0].FOTO === FOTO_GRIS(B) && !f1b.rows[1].FOTO, 'B3: donde había foto va el recuadro gris "foto solo en el PC de la oficina"; donde no, nada');
  check(f1b.params.yd === 7.77 && f1b.meta.invoiceNo === 'INV-001', 'B4: la factura llega con el último cambio de la oficina (yd 7.77) y su meta');
  check(TB.params.yd === 7.2 && TB.params.gan === 30, 'B5: parámetros del Liquidador aplicados');
  check(JSON.parse(B.localStorage.getItem('praga_china_db_v1'))['PG0001'].proveedor === 'YUGIN' && JSON.parse(B.localStorage.getItem('praga_no_traer_v1'))['pg0007'], 'B6: bases del Motor (Datos China, NO TRAER) aplicadas en localStorage');
  check(TB.sanBenito && TB.sanBenito.items['210-102'].unidades === 50 && TB.prodChina.length === 1 && TB.enCamino.includes('F2') && TB.macroRows.length === 2, 'B7: San Benito, Producción China, En camino y macro aplicados');
  const catB = B.idb.leer("PragaPI2", "catalogo", "PG0001"); 
  check(catB && catB.foto === FOTO_GRIS(B) && B.idb.leer("PragaPI2", "meta", "params").margen === 1.35, 'B8: PI2 restaurado con recuadro gris en la foto y su meta');
  check(evalCtx(B, '_fsaHandle') == null && capB.length === 0, 'B9: en consulta NO se toca el archivo de disco (handle ignorado, 0 escrituras)');
  // ExcelJS falso con la forma real (Workbook.prototype.addImage / addWorksheet): en consulta el recuadro gris no se incrusta
  const FakeWB = function () {}; FakeWB.prototype.addImage = function () { return 7; };
  FakeWB.prototype.addWorksheet = function () { return { puestas: 0, addImage: function (id) { this.puestas++; return id; } }; };
  B.ctx.window.ExcelJS = { Workbook: FakeWB };
  let excelOK = false;
  try {
    const X = await B.ctx._loadExcelJS(); const wb = new X.Workbook(); const ws = wb.addWorksheet('x');
    const gris = wb.addImage({ base64: FOTO_GRIS(B), extension: 'jpeg' }); const real = wb.addImage({ base64: 'data:image/jpeg;base64,AAAA', extension: 'jpeg' });
    ws.addImage(gris, {}); ws.addImage(real, {});
    const thumb = await B.ctx._fotoThumbForExport(FOTO_GRIS(B), 480, 0.78);
    excelOK = gris === -1 && real === 7 && ws.puestas === 1 && thumb === FOTO_GRIS(B);
  } catch (e) { console.log('   (B10 error: ' + e.message + ')'); }
  check(excelOK, 'B10: en consulta los Excel salen SIN fotos (el recuadro gris no se incrusta, una foto real sí, el recuadro no pasa por canvas)');
  check(evalCtx(B, "document.getElementById('nubeBannerOnline') != null"), 'B11: el banner de modo consulta está puesto');
  // Online sube una factura NUEVA por el flujo REAL de importación (parseInvoiceFile sustituido: sin XLSX)
  B.ctx.parseInvoiceFile = async () => ({ name: 'NUEVA', loaded: '2026-04-01T08:00:00.000Z', meta: { proveedor: 'YUGIN TRADING CO., LTD', invoiceNo: 'INV-777', contenedor: '' },
    rows: [{ CAJA: '1', ARTICULO: 'PG0010', DESCRIPCION: 'MORRAL ESCOLAR', CANTIDAD_TOTAL: 90, PRECIO: 20, PRECIO_TOTAL: 1800, TOTAL_CBM: 0.7, QTY_CTN: 30, CTNS: 3 }] });
  await B.ctx.handleFacturas([{ name: 'NUEVA.xlsx' }]);
  await B.esperar(200);
  check(TB.facturas.length === 3 && TB.facturas.some(f => f.name === 'NUEVA'), 'B12: handleFacturas real añadió la factura NUEVA en el equipo de consulta');
  evalCtx(B, 'clearTimeout(_nubeTimer); _nubeTimer = null;');
  r = await B.ctx.nubeSincronizar('prueba-B2');
  check(r.subidas === 1 && nube.filas['fac:NUEVA'] && nube.filas['fac:NUEVA'].origen === 'online' && !nube.filas['fac:NUEVA'].borrada, 'B13: la factura nueva subió a la nube con origen online (y nada más)');
  check(!nube.filas['sec:params'] || nube.filas['sec:params'].origen === 'oficina', 'B14: el equipo de consulta NUNCA sube secciones (siguen siendo de la oficina)');
  r = await B.ctx.nubeSincronizar('prueba-B3');
  check(r.subidas === 0 && r.bajadas === 0, 'B15: otra sincronización en consulta → nada que subir ni bajar');

  /* ── C. La oficina baja la factura online y fusiona ── */
  console.log('── C. La oficina fusiona lo que llegó de online ──');
  // además, simular que la factura F2 cambió en la nube (otro equipo de la oficina): la oficina debe bajarla sin perder su foto
  const f2n = nube.filas['fac:F2']; f2n.datos.params.dp = 4444; f2n.hash = 'h-remoto-nuevo'; f2n.updated_at = new Date(Date.now() + 5000).toISOString();
  r = await A.ctx.nubeSincronizar('prueba-C');
  const TA = A.ctx.TORI;
  check(r.bajadas === 2 && r.facturasNuevas.includes('NUEVA') && TA.facturas.length === 3, 'C1: la oficina bajó la factura online (y el cambio remoto de F2) sin perder las suyas');
  const nuevaA = TA.facturas.find(f => f.name === 'NUEVA');
  check(nuevaA && !nuevaA.rows[0].FOTO && nuevaA.meta.invoiceNo === 'INV-777', 'C2: la factura online está en la oficina sin foto (todavía)');
  const f2a = TA.facturas.find(f => f.name === 'F2');
  check(f2a.params.dp === 4444 && f2a.rows[0].FOTO === FOTO2, 'C3: el cambio remoto de F2 llegó Y la oficina conservó SU foto');
  check(TA.facturas.find(f => f.name === 'F1').rows[0].FOTO === FOTO1, 'C4: F1 intacta con su foto');
  await A.ctx._fsaWriteNow(); await A.esperar(200);
  const disco = JSON.parse(capA[capA.length - 1]);
  const fd = disco.secciones.liquidador.facturas;
  check(fd.some(f => f.name === 'NUEVA') && fd.find(f => f.name === 'F1').rows[0].FOTO === FOTO1 && fd.find(f => f.name === 'F2').rows[0].FOTO === FOTO2, 'C5: el archivo de disco de la oficina lleva la factura online y TODAS las fotos');
  check(sinFotos(), 'C6: la nube sigue sin fotos');

  /* ── D. La oficina recarga la MISMA factura con fotos, con otro nombre de archivo ── */
  console.log('── D. Recarga con fotos en la oficina: reemplaza, no duplica ──');
  A.ctx.parseInvoiceFile = async () => ({ name: 'NUEVA_con_fotos', loaded: '2026-04-02T08:00:00.000Z', meta: { proveedor: 'YUGIN TRADING CO., LTD', invoiceNo: 'INV-777', contenedor: 'C-777' },
    rows: [{ CAJA: '1', ARTICULO: 'PG0010', DESCRIPCION: 'MORRAL ESCOLAR', CANTIDAD_TOTAL: 90, PRECIO: 20, PRECIO_TOTAL: 1800, TOTAL_CBM: 0.7, QTY_CTN: 30, CTNS: 3, FOTO: FOTO3, _fotoComp: true }] });
  await A.ctx.handleFacturas([{ name: 'NUEVA_con_fotos.xlsx' }]);
  await A.esperar(200);
  check(TA.facturas.length === 3 && !TA.facturas.some(f => f.name === 'NUEVA') && TA.facturas.find(f => f.name === 'NUEVA_con_fotos').rows[0].FOTO === FOTO3, 'D1: misma factura (Nº INV-777, mismo proveedor) con otro nombre → REEMPLAZADA con fotos, sin duplicar (siguen 3)');
  evalCtx(A, 'clearTimeout(_nubeTimer); _nubeTimer = null;');
  r = await A.ctx.nubeSincronizar('prueba-D');
  check(nube.filas['fac:NUEVA'].borrada === true && nube.filas['fac:NUEVA_con_fotos'] && !nube.filas['fac:NUEVA_con_fotos'].borrada && nube.filas['fac:NUEVA_con_fotos'].datos.rows[0]._fotoOficina === true, 'D2: la nube recibe la versión nueva (marcada con foto en oficina) y una lápida de la vieja');
  check(sinFotos(), 'D3: la foto nueva NO subió a la nube');
  r = await B.ctx.nubeSincronizar('prueba-D2');
  check(!TB.facturas.some(f => f.name === 'NUEVA') && TB.facturas.find(f => f.name === 'NUEVA_con_fotos').rows[0].FOTO === FOTO_GRIS(B), 'D4: en consulta la vieja desaparece y la nueva llega con recuadro gris');
  // la misma factura con distinto proveedor NO se confunde
  check(!A.ctx._nubeMismaFactura({ meta: { invoiceNo: 'INV-777', proveedor: 'A CO' } }, { meta: { invoiceNo: 'INV-777', proveedor: 'B CO' } }) && !A.ctx._nubeMismaFactura({ meta: { invoiceNo: '' } }, { meta: { invoiceNo: '' } }), 'D5: mismo Nº con otro proveedor, o sin Nº, NO se toman por la misma factura');

  /* ── E. Borrar en la oficina → lápida → online la quita ── */
  console.log('── E. Borrado en la oficina ──');
  await A.ctx.deleteLiqFactura('F2'); await A.esperar(200);
  evalCtx(A, 'clearTimeout(_nubeTimer); _nubeTimer = null;');
  r = await A.ctx.nubeSincronizar('prueba-E');
  check(!TA.facturas.some(f => f.name === 'F2') && nube.filas['fac:F2'].borrada === true, 'E1: F2 borrada en la oficina → lápida en la nube');
  r = await B.ctx.nubeSincronizar('prueba-E2');
  check(!TB.facturas.some(f => f.name === 'F2') && r.borradasLocal === 1, 'E2: en consulta F2 desaparece');
  // online NO puede borrar nada de la oficina: aunque quite una factura localmente, la oficina no la pierde
  const iF1 = TB.facturas.findIndex(f => f.name === 'F1'); TB.facturas.splice(iF1, 1);
  r = await B.ctx.nubeSincronizar('prueba-E3');
  check(!nube.filas['fac:F1'].borrada && TB.facturas.some(f => f.name === 'F1'), 'E3: si en consulta se pierde una factura, NO manda lápida: vuelve a bajarla de la nube');

  /* ── F. Oficina herida: sin facturas pero con memoria de haberlas tenido ── */
  console.log('── F. Oficina sin facturas (arranque herido) ──');
  const capC = [];
  const C = await bootear(dirBloques, nube, 'oficina', capC, true);
  C.localStorage.setItem('tori_nube_estado_v1', A.localStorage.getItem('tori_nube_estado_v1'));
  const nCatAntes = nube.filas['sec:pi2:catalogo'].datos.length, hashMacroAntes = nube.filas['sec:motor:tori_macro_live'].hash;
  r = await C.ctx.nubeSincronizar('prueba-F');
  check(r.recuperacion === true && r.subidas === 0, 'F1: oficina sin facturas → modo recuperación: NO sube nada');
  check(!nube.filas['fac:F1'].borrada && !nube.filas['fac:NUEVA_con_fotos'].borrada, 'F2: no mandó lápidas de las facturas que "recuerda"');
  check(nube.filas['sec:pi2:catalogo'].datos.length === nCatAntes && nube.filas['sec:motor:tori_macro_live'].hash === hashMacroAntes, 'F3: no pisó las secciones de la nube con datos vacíos');
  check(C.ctx.TORI.facturas.length === 2, 'F4: bajó las facturas vivas de la nube (' + C.ctx.TORI.facturas.map(f => f.name).join(', ') + ')');

  /* ── G. Sin internet / error / sesión vencida ── */
  console.log('── G. Resiliencia ──');
  A.ctx.navigator.onLine = false;
  r = await A.ctx.nubeSincronizar('prueba-G');
  check(r.omitido === 'sin-internet' && TA.facturas.length === 2, 'G1: sin internet → se omite sin tocar nada');
  A.ctx.navigator.onLine = true;
  A.ctx.fetch = () => Promise.reject(new TypeError('Failed to fetch'));
  let errRed = null; try { await A.ctx.nubeSincronizar('prueba-G2'); } catch (e) { errRed = e.message; }
  check(/conexión/i.test(errRed || '') && TA.facturas.length === 2 && TA.facturas.find(f => f.name === 'F1').rows[0].FOTO === FOTO1, 'G2: red caída → error claro, datos locales intactos');
  A.ctx.fetch = nube.fetch;
  const ses = JSON.parse(A.localStorage.getItem('tori_nube_sesion_v1')); ses.expires_at = 1; A.localStorage.setItem('tori_nube_sesion_v1', JSON.stringify(ses));
  const logAntes = nube.log.length;
  r = await A.ctx.nubeSincronizar('prueba-G3');
  check(nube.log.slice(logAntes).some(l => l.query.includes('refresh_token')) && JSON.parse(A.localStorage.getItem('tori_nube_sesion_v1')).access_token === 'tok-refrescado' && !r.omitido, 'G3: sesión vencida → se refresca sola y sincroniza');
  check(evalCtx(A, "typeof _nubeHttpCurl === 'undefined' && typeof _nubeExcelSinFotos === 'function' && typeof nubeAbrirConfig === 'function'"), 'G4: sin transporte curl (decisión 2026-12-10), Excel sin fotos online y pantalla de configuración presentes');


  /* ── H. TORI.exe (v5.118): rol oficina por defecto, aviso si se elige consulta, backup vuelve al cambiar a oficina ── */
  console.log('── H. TORI.exe: blindaje del rol (v5.118) ──');
  const capH = [];
  const H = await bootear(dirBloques, nube, 'online', capH, true);
  H.localStorage.removeItem('tori_nube_cfg_v1');                      // sin configuración previa
  H.ctx.location.protocol = 'tori:';                                  // el esquema propio de TORI.exe
  check(evalCtx(H, '_nubeEsExe()'), 'H0: con esquema tori:// TORI se reconoce como TORI.exe');
  const creados = []; const origCreate = H.doc.createElement.bind(H.doc);
  H.doc.createElement = tag => { const el = origCreate(tag); creados.push(el); return el; };
  H.ctx.nubeAbrirConfig();
  const ov = creados.find(e => e.id === 'nubeCfgOverlay');
  check(!!ov && /value="oficina" checked/.test(ov.innerHTML) && !/value="online" checked/.test(ov.innerHTML), 'H1: en TORI.exe sin configurar, el modal marca "El PC de la oficina" por defecto');
  let preguntas = 0; H.ctx.window.toriConfirm = async () => { preguntas++; return false; };
  let rolElegido = 'online';
  H.doc.querySelector = sel => (String(sel).includes('nubeCfgRol')) ? { value: rolElegido, checked: false } : null;
  const setH = (id, v) => { H.doc.getElementById(id).value = v; };
  setH('nubeCfgUrl', URL_NUBE); setH('nubeCfgKey', 'sb_publishable_prueba'); setH('nubeCfgEmail', 'andres@prueba.com'); setH('nubeCfgPass', CLAVE_OK);
  await H.ctx.__nubeCfgGuardar();
  check(preguntas === 1 && !H.localStorage.getItem('tori_nube_cfg_v1'), 'H2: elegir consulta en TORI.exe pregunta antes y, al decir que no, no guarda la configuración');
  H.localStorage.setItem('tori_nube_cfg_v1', JSON.stringify({ url: URL_NUBE, anonKey: 'sb_publishable_prueba', email: 'andres@prueba.com', rol: 'online' }));
  let fsaInits = 0; H.ctx._fsaInit = () => { fsaInits++; };
  rolElegido = 'oficina';
  await H.ctx.__nubeCfgGuardar();
  const cfgH = JSON.parse(H.localStorage.getItem('tori_nube_cfg_v1') || '{}');
  check(cfgH.rol === 'oficina' && fsaInits === 1 && preguntas === 1, 'H3: al pasar de consulta a oficina no pregunta, guarda el rol y vuelve el backup en disco sin reiniciar');


  /* ── I. Secciones grandes (v5_119): viajan comprimidas y en envíos de ~1 MB ──
     Caso real 2026-12-16: el historial del Motor (18 fotos × 4.224 refs ≈ 3,7 MB) subía en UN envío que
     tardó 20–23 s y la base lo canceló dos veces (límite de 8 s), frenando de paso a Praga Retail. */
  console.log('── I. Secciones grandes comprimidas y envíos pequeños (v5_119) ──');
  const zlib = require('zlib');
  const abrir = d => (d && d.__toriGz === 1) ? JSON.parse(zlib.gunzipSync(Buffer.from(d.b64, 'base64')).toString('utf8')) : d;
  const MB = 1024 * 1024, K_HIST = 'sec:motor:praga_reorden_history_v1', K_COST = 'sec:motor:praga_cost_db_v1';
  const nubeI = crearNubeFalsa();
  const I = await bootear(dirBloques, nubeI, 'oficina', [], true);
  poblarOficina(I);
  const cats = ['BOLSOS', 'HOGAR', 'BELLEZA', 'COCINA', 'JUGUETERIA'], sts = ['ORDENAR', 'TIENE_INVENTARIO', 'ROTACION_LENTA', 'NO_TRAER'];
  const histGrande = [];
  for (let s = 0; s < 18; s++) {
    const rows = [];
    for (let i = 0; i < 4224; i++) rows.push([(200 + (i % 130)) + '-' + (i + 1) + (i % 40 === 0 ? '/Q' + i : ''), cats[i % 5], sts[(i + s) % 4], 'ABC'[i % 3], (i * 7 + s) % 400, (i * 13 + s * 5) % 900]);
    histGrande.push({ date: '2026-11-' + String(10 + s), ts: 1795000000000 + s * 86400000, fileName: 'MACRO ' + s + ' ñ.xlsx', totalSkus: 4224, totalOrdenar: 940, cubTotal: 512.37 + s, rows });
  }
  const costGrande = {};
  for (let i = 0; i < 6342; i++) costGrande[(200 + (i % 130)) + '-' + (i + 1)] = { costo: 1000 + i * 3, nombre: 'BOLSO DAMA CUERO Ñ ' + i, liquidador: { precioSugerido: 2500 + i * 7, factura: 'FACTURA 2026-07-27 PRAGA-141', fecha: '2026-07-27' }, historial: [{ f: '2026-01-10', c: 900 + i }, { f: '2026-05-02', c: 950 + i }] };
  I.localStorage.setItem('praga_reorden_history_v1', JSON.stringify(histGrande));
  I.localStorage.setItem('praga_cost_db_v1', JSON.stringify(costGrande));
  const pesoHist = JSON.stringify(histGrande).length, pesoCost = JSON.stringify(costGrande).length;
  const postsDesde = desde => nubeI.log.slice(desde).filter(l => l.metodo === 'POST' && l.ruta === '/rest/v1/tori_nube');
  let desdeI = nubeI.log.length;
  r = await I.ctx.nubeSincronizar('prueba-I');
  let posts = postsDesde(desdeI);
  const maxPost = Math.max.apply(null, posts.map(p => p.bytes));
  check(pesoHist > 3 * MB && pesoCost > 1 * MB, `I0: datos de tamaño real sembrados (historial ${(pesoHist / MB).toFixed(2)} MB, costos ${(pesoCost / MB).toFixed(2)} MB de JSON)`);
  check(posts.length >= 1 && maxPost <= 1 * MB && r.envios === posts.length, `I1: ningún envío pasa de 1 MB (el mayor: ${(maxPost / 1024).toFixed(0)} KB en ${posts.length} envío(s); antes un solo envío llevaba ${(pesoHist / MB).toFixed(2)} MB)`);
  const filaH = nubeI.filas[K_HIST], filaC = nubeI.filas[K_COST];
  check(filaH.datos.__toriGz === 1 && filaH.datos.n === pesoHist && filaH.datos.b64.length < pesoHist / 4, `I2: el historial viaja comprimido (${(filaH.datos.b64.length / 1024).toFixed(0)} KB en vez de ${(pesoHist / 1024).toFixed(0)} KB)`);
  check(JSON.stringify(abrir(filaH.datos)) === JSON.stringify(histGrande) && JSON.stringify(abrir(filaC.datos)) === JSON.stringify(costGrande), 'I3: al descomprimir sale EXACTAMENTE lo mismo que hay en la oficina (historial y costos, carácter por carácter)');
  check(filaH.hash === evalCtx(I, '_nubeHash(_nubeCanon(JSON.parse(localStorage.getItem("praga_reorden_history_v1"))))'), 'I4: el hash se calcula sobre el dato original (la comparación local/nube no cambia)');
  check(!nubeI.filas['sec:params'].datos.__toriGz && !nubeI.filas['sec:sanBenito'].datos.__toriGz && !nubeI.filas['fac:F1'].datos.__toriGz && nubeI.filas['fac:F1'].datos.name === 'F1', 'I5: las secciones pequeñas y las facturas siguen viajando igual que antes (sin comprimir)');
  const todoAbierto = JSON.stringify(Object.values(nubeI.filas).map(f => abrir(f.datos)));
  check(!todoAbierto.includes('FOTOPRUEBA') && !todoAbierto.includes('data:image'), 'I6: ni una foto en la nube, tampoco DENTRO de lo comprimido');
  desdeI = nubeI.log.length;
  r = await I.ctx.nubeSincronizar('prueba-I2');
  check(r.subidas === 0 && r.envios === 0 && postsDesde(desdeI).length === 0, 'I7: segunda sincronización sin cambios → 0 envíos (lo comprimido no se vuelve a subir)');
  // la foto de hoy se actualiza (mismo archivo, mismo día) → cambia SOLO el historial
  const hist2 = JSON.parse(JSON.stringify(histGrande)); hist2[17].rows[5][5] = 12345; hist2[17].ts += 1000;
  I.localStorage.setItem('praga_reorden_history_v1', JSON.stringify(hist2));
  desdeI = nubeI.log.length;
  r = await I.ctx.nubeSincronizar('prueba-I3');
  posts = postsDesde(desdeI);
  check(r.subidas === 1 && posts.length === 1 && posts[0].bytes <= 1 * MB && abrir(nubeI.filas[K_HIST].datos)[17].rows[5][5] === 12345, `I8: cambia el historial → sube SOLO esa fila en un envío de ${(posts[0] ? posts[0].bytes / 1024 : 0).toFixed(0)} KB`);

  // Consulta nueva: baja lo comprimido y queda idéntico a la oficina
  const J = await bootear(dirBloques, nubeI, 'online', [], true);
  r = await J.ctx.nubeSincronizar('prueba-I4');
  check(J.localStorage.getItem('praga_reorden_history_v1') === JSON.stringify(hist2) && J.localStorage.getItem('praga_cost_db_v1') === JSON.stringify(costGrande) && r.ilegibles === 0, 'I9: el equipo de consulta descomprime y queda con el historial y los costos IDÉNTICOS a los de la oficina');
  check(JSON.parse(J.localStorage.getItem('tori_nube_estado_v1')).formato === 2 && J.ctx.TORI.facturas.length === 2, 'I10: la consulta recuerda el formato nuevo y bajó también las facturas');
  // Fila dañada en la nube: no se aplica, no se recuerda y lo local queda intacto
  const filaCBuena = Object.assign({}, nubeI.filas[K_COST]);
  nubeI.filas[K_COST] = Object.assign({}, filaCBuena, { datos: { __toriGz: 1, n: 10, b64: 'QUJDREVGRw==' }, hash: 'hash-danado' });
  let errI = null; try { r = await J.ctx.nubeSincronizar('prueba-I5'); } catch (e) { errI = e.message; }
  const estJ = JSON.parse(J.localStorage.getItem('tori_nube_estado_v1'));
  check(!errI && r.ilegibles === 1 && J.localStorage.getItem('praga_cost_db_v1') === JSON.stringify(costGrande) && estJ.conocidos[K_COST].hash !== 'hash-danado', 'I11: una fila comprimida dañada NO se aplica ni se da por vista: lo local queda intacto y se reintenta después');
  nubeI.filas[K_COST] = filaCBuena;
  // Compatibilidad hacia atrás: una oficina que aún no se actualizó sube el historial SIN comprimir → la consulta nueva lo lee igual
  const hist3 = JSON.parse(JSON.stringify(hist2)); hist3[0].totalOrdenar = 777;
  nubeI.filas[K_HIST] = Object.assign({}, nubeI.filas[K_HIST], { datos: hist3, hash: 'hash-plano-viejo', updated_at: new Date(Date.now() + 5000).toISOString() });
  r = await J.ctx.nubeSincronizar('prueba-I6');
  check(JSON.parse(J.localStorage.getItem('praga_reorden_history_v1'))[0].totalOrdenar === 777 && r.ilegibles === 0, 'I12: una fila grande SIN comprimir (oficina aún en la versión anterior) se sigue leyendo bien');
  // Consulta que venía de la versión anterior: guardó el envoltorio comprimido como si fuera el dato → se cura sola
  desdeI = nubeI.log.length;
  r = await I.ctx.nubeSincronizar('prueba-I7');   // la oficina (dueña de las secciones) vuelve a dejar su historial, comprimido
  check(nubeI.filas[K_HIST].datos.__toriGz === 1 && JSON.stringify(abrir(nubeI.filas[K_HIST].datos)) === JSON.stringify(hist2), 'I13: la oficina gana el conflicto de la sección y la deja otra vez comprimida');
  const Kc = await bootear(dirBloques, nubeI, 'online', [], true);
  const conocidosViejos = {}; Object.values(nubeI.filas).forEach(f => { conocidosViejos[f.clave] = { hash: f.hash, updated_at: f.updated_at }; });
  Kc.localStorage.setItem('tori_nube_estado_v1', JSON.stringify({ conocidos: conocidosViejos, primeraCargaHecha: true }));   // sin "formato": venía de antes
  Kc.localStorage.setItem('praga_reorden_history_v1', JSON.stringify(nubeI.filas[K_HIST].datos));                          // el envoltorio, mal guardado
  r = await Kc.ctx.nubeSincronizar('prueba-I8');
  check(Kc.localStorage.getItem('praga_reorden_history_v1') === JSON.stringify(hist2) && JSON.parse(Kc.localStorage.getItem('tori_nube_estado_v1')).formato === 2, 'I14: un equipo de consulta que venía de la versión anterior vuelve a bajar las secciones UNA vez y queda sano');
  const antesK = nubeI.log.length;
  r = await Kc.ctx.nubeSincronizar('prueba-I9');
  check(r.bajadas === 0 && !nubeI.log.slice(antesK).some(l => l.ruta.includes('tori_nube_leer')), 'I15: …y a la siguiente ya no baja nada (no se queda bajando todo cada vez)');
  // Navegador sin compresión: la oficina sube como antes (no se rompe)
  const nubeL = crearNubeFalsa();
  const L = await bootear(dirBloques, nubeL, 'oficina', [], true);
  poblarOficina(L);
  L.ctx.CompressionStream = undefined;
  L.localStorage.setItem('praga_cost_db_v1', JSON.stringify(costGrande));
  r = await L.ctx.nubeSincronizar('prueba-I10');
  check(!nubeL.filas[K_COST].datos.__toriGz && Object.keys(nubeL.filas[K_COST].datos).length === 6342 && r.subidas > 0, 'I16: en un navegador sin compresión la sección sube sin comprimir, como antes (nada se rompe)');

  console.log(ok ? `\n★ NUBE: PASARON ${n}/${n} verificaciones` : `\n★ NUBE: FALLARON (${n} verificaciones)`);
  process.exit(ok ? 0 : 1);
}
main().catch(e => { console.error('ERROR FATAL:', e); process.exit(1); });
