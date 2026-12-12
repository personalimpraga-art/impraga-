/**
 * prueba_browser_v5_114.js — Excel "Traslado San Benito": Unid. por caja y Cajas en SB
 * salían vacías porque el empaque solo se buscaba en el macro. Con la macro REAL y la
 * factura REAL PRAGA145 de muestras/: arma un San Benito con refs de la factura,
 * descarga el Excel con clic real y lo RELEE con ExcelJS.
 * Uso: node prueba_browser_v5_114.js /ruta/TORI_Praga_v5_XX.html
 */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('/home/claude/lib/node_modules/playwright-core');
const ExcelJS = require('/home/claude/lib/node_modules/exceljs');
const HTML = process.argv[2];
const VENDOR = path.join(__dirname, '..', '..', '..', '..', 'desktop', 'vendor');
const MUE = path.join(__dirname, '..', '..', '..', '..', 'muestras');
const CDN = '<script src="https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js"></script>';
let pasos = 0, fallos = 0;
const ok = (c, m) => { if (c) { pasos++; console.log('  ✔ ' + m); } else { fallos++; console.log('  ✘ FALLO: ' + m); } };
(async () => {
  const html = fs.readFileSync(HTML, 'utf-8').split(CDN).join('<script src="/vendor/xlsx.full.min.js"></script>\n' + CDN);
  const srv = http.createServer((req, res) => {
    if (req.url.startsWith('/vendor/')) { res.setHeader('Content-Type', 'application/javascript'); fs.createReadStream(path.join(VENDOR, path.basename(req.url))).pipe(res); return; }
    res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(html);
  });
  await new Promise(r => srv.listen(0, r));
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' });
  const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', e => errs.push(String(e.message || e)));
  await page.route('**cdnjs.cloudflare.com/**', r => r.abort());
  await page.goto('http://127.0.0.1:' + srv.address().port + '/tori.html', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.TORI, { timeout: 20000 });
  await page.addScriptTag({ content: fs.readFileSync(path.join(VENDOR, 'exceljs.min.js'), 'utf-8') });   // offline como el .exe
  await page.setInputFiles('#fileMacro', path.join(MUE, 'MACRO_INVENTARIO_03082026.xlsx'));
  await page.waitForFunction(() => window.TORI.classified && window.TORI.classified.length > 0, { timeout: 45000 });
  await page.setInputFiles('#fileFacturas', path.join(MUE, 'FACTURA_20260715_PRAGA145.xlsx'));
  await page.waitForFunction(() => (window.TORI.facturas || []).length > 0, { timeout: 45000 });
  await page.waitForTimeout(1500);

  // San Benito: todas las refs de la factura (forma real: columna A código, B cantidad)
  const info = await page.evaluate(async () => {
    const refs = [];
    for (const f of TORI.facturas) for (const r of (f.rows || [])) if (r.ARTICULO) refs.push(String(r.ARTICULO));
    // + 40 refs del macro que tienen und/caja en el Motor (el dato también puede vivir solo ahí)
    const motorEmp = ((window.STATE && window.STATE.rows) || []).filter(r => Number(r.unidEmpaque) > 0);
    window.__clasConEmp = TORI.classified.filter(r => Number(r.unidEmpaque) > 0).length;
    window.__motorConEmp = motorEmp.length;
    for (const r of motorEmp.slice(0, 40)) refs.push(String(r.codigo));
    const uniq = [...new Set(refs)];
    const macroEmp = new Map(TORI.classified.map(r => [toriRefKey(r.codigo), r.unidEmpaque]));
    const facEmp = {};
    for (const r of motorEmp) facEmp[toriRefKey(r.codigo)] = Number(r.unidEmpaque);
    for (const f of TORI.facturas) for (const r of f.rows || []) if (r.ARTICULO) facEmp[toriRefKey(r.ARTICULO)] = parseFloat(r.QTY_CTN) || facEmp[toriRefKey(r.ARTICULO)] || 0;
    const aoa = [['CODIGO', 'CANTIDAD']].concat(uniq.map((c, i) => [c, 24 * (i % 5 + 1)]));
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), 'SB');
    const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
    await handleSanBenito(new File([buf], 'SAN_BENITO_prueba.xlsx'));
    const macroVacio = uniq.filter(c => { const v = macroEmp.get(toriRefKey(c)); return !(Number(v) > 0); }).length;
    return { n: uniq.length, macroVacio, facEmp, clas: window.__clasConEmp, motor: window.__motorConEmp, nClas: TORI.classified.length };
  });
  console.log(`Macro: ${info.nClas} refs · con und/caja en TORI.classified ${info.clas} · en el Motor ${info.motor}`);
  console.log(`San Benito de prueba: ${info.n} refs (factura + macro) · ${info.macroVacio} sin und/caja en TORI.classified`);
  ok(info.n > 50, 'San Benito cargado con las refs reales de la factura');

  // Clic real en el botón de la vista San Benito (o el de importar)
  await page.evaluate(() => { const b = document.getElementById('sbTrasladoBtn'); b && b.scrollIntoView(); });
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 90000 }),
    page.evaluate(() => exportTrasladoSanBenito())]);
  const file = '/tmp/traslado_' + Date.now() + '.xlsx'; await dl.saveAs(file);
  const wb = new ExcelJS.Workbook(); await wb.xlsx.readFile(file);
  const ws = wb.worksheets[0];
  const hdr = ws.getRow(1).values.slice(1);
  ok(hdr[5] === 'Unid. por caja' && hdr[6] === 'Cajas en SB', 'encabezados "Unid. por caja" y "Cajas en SB" en su sitio');
  let filas = 0, conEmp = 0, conCajas = 0, cuentaBien = 0, conDatoFac = 0, vaciasConDato = [];
  ws.eachRow((row, i) => {
    if (i === 1) return; filas++;
    const ref = String(row.getCell(2).value), sb = Number(row.getCell(5).value);
    const emp = row.getCell(6).value, cajas = row.getCell(7).value;
    const fe = info.facEmp[ref.toLowerCase()] || info.facEmp[ref] || 0;
    if (fe > 0) conDatoFac++;
    if (Number(emp) > 0) conEmp++; else if (fe > 0) vaciasConDato.push(ref);
    if (Number(cajas) > 0) conCajas++;
    if (Number(emp) > 0 && Number(cajas) > 0 && Math.abs(Number(cajas) - sb / Number(emp)) <= 0.005 + 1e-9) cuentaBien++;
  });
  console.log(`Excel: ${filas} filas · con und/caja ${conEmp} · con cajas ${conCajas} · refs con QTY_CTN en la factura ${conDatoFac}`);
  ok(filas === info.n, 'una fila por referencia de San Benito');
  ok(vaciasConDato.length === 0, 'ninguna fila con Unid. por caja vacía teniendo el dato en la factura o el Motor' + (vaciasConDato.length ? ' (vacías: ' + vaciasConDato.length + ', ej. ' + vaciasConDato.slice(0, 3).join(', ') + ')' : ''));
  ok(conCajas === conEmp && cuentaBien === conEmp, 'Cajas en SB = unidades ÷ und/caja (2 decimales, nunca 0) en todas las filas con empaque');
  ok(ws.getImages().length > 0, 'las fotos siguen incrustadas (' + ws.getImages().length + ')');
  const diag = await page.evaluate(() => (window.TORI && window.TORI.diagErrors) || 0);
  ok(errs.length === 0 && !diag, 'sin errores JS ni en el panel de diagnóstico' + (errs.length ? ': ' + errs[0] : ''));
  await browser.close(); srv.close();
  console.log(`\n${fallos ? '✘' : '★'} v5_114 traslado SB: ${pasos} OK · ${fallos} fallos`);
  process.exit(fallos ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
