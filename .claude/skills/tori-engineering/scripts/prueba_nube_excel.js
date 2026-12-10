/**
 * prueba_nube_excel.js — Modo consulta (online): los Excel de ExcelJS salen SIN fotos.
 * Extrae _nubeExcelSinFotos del bloque 3 y la aplica al ExcelJS REAL (desktop/vendor/exceljs.min.js,
 * realm host — pitfall de realms §6): un recuadro gris (SVG) NO se incrusta, una foto real (PNG) sí.
 * Uso: node prueba_nube_excel.js [dirBloques]
 */
const fs = require('fs'), path = require('path');
const dirBloques = process.argv[2] || '/tmp/tori_bloques';
const raiz = path.resolve(__dirname, '..', '..', '..', '..');
const ExcelJS = require(path.join(raiz, 'desktop', 'vendor', 'exceljs.min.js'));
const b3 = fs.readFileSync(path.join(dirBloques, 'bloque_3.js'), 'utf8');
const m = b3.match(/function _nubeExcelSinFotos\(ExcelJS\) \{[\s\S]*?\r?\n\}\r?\n/);   // los bloques traen CRLF
if (!m) { console.log('✘ no se encontró _nubeExcelSinFotos en el bloque 3'); process.exit(1); }
const SVG = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="#ccc"/></svg>');
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
global.window = { NUBE_FOTO_OFICINA: SVG };
const _nubeExcelSinFotos = new Function('ExcelJS', 'window', m[0] + '\nreturn _nubeExcelSinFotos;')(ExcelJS, global.window);
let ok = true, n = 0;
const check = (c, t) => { n++; ok = ok && !!c; console.log((c ? '✔ ' : '✘ ') + t); };
(async () => {
  _nubeExcelSinFotos(ExcelJS); _nubeExcelSinFotos(ExcelJS);   // idempotente
  const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('Liq');
  ws.addRow(['ART', 'FOTO']); ws.addRow(['PG0001', '']); ws.addRow(['PG0002', '']);
  const idGris = wb.addImage({ base64: SVG, extension: 'jpeg' });
  ws.addImage(idGris, { tl: { col: 1, row: 1 }, br: { col: 2, row: 2 } });
  const idReal = wb.addImage({ base64: PNG, extension: 'png' });
  ws.addImage(idReal, { tl: { col: 1, row: 2 }, br: { col: 2, row: 3 } });
  check(idGris === -1, '1: el recuadro gris (SVG) no se registra como imagen (id -1)');
  check(typeof idReal === 'number' && idReal >= 0, '2: una foto real (PNG) sí se registra');
  const buf = await wb.xlsx.writeBuffer();
  const wb2 = new ExcelJS.Workbook(); await wb2.xlsx.load(buf);
  const ws2 = wb2.getWorksheet('Liq');
  check(ws2 && ws2.getImages().length === 1, `3: el archivo releído tiene exactamente 1 imagen (la real), tiene ${ws2 && ws2.getImages().length}`);
  check(ws2.getCell('A2').value === 'PG0001' && ws2.getCell('A3').value === 'PG0002', '4: las celdas de datos quedan intactas');
  console.log(ok ? `\n★ NUBE · EXCEL SIN FOTOS: PASARON ${n}/${n}` : '\n★ NUBE · EXCEL SIN FOTOS: FALLARON');
  process.exit(ok ? 0 : 1);
})().catch(e => { console.error('ERROR FATAL:', e); process.exit(1); });
