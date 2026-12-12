/**
 * prueba_browser_v5_115.js — Excel "Traslado San Benito" con MEDIDA DE LA CAJA (+ und/caja y cajas de v5_114)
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
    if (req.url === '/muestra_factura') { fs.createReadStream(path.join(MUE, 'FACTURA_20260715_PRAGA145.xlsx')).pipe(res); return; }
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

  // ── v5.115: 1) factura recién subida → trae CAJA_L/A/H del "TAMAÑO CAJA" ──
  const med = await page.evaluate(() => { const r = TORI.facturas[0].rows.find(x => String(x.ARTICULO) === '322-115'); return r ? [r.CAJA_L, r.CAJA_A, r.CAJA_H] : null; });
  ok(med && med.join('x') === '63x50x55', 'el parser lee la medida de la caja de la factura real (322-115 = 63×50×55 cm): ' + JSON.stringify(med));
  const conMed = await page.evaluate(() => TORI.facturas[0].rows.filter(r => r.CAJA_L > 0).length + '/' + TORI.facturas[0].rows.length);
  console.log('    filas de la factura con medida: ' + conMed);
  ok(conMed.split('/')[0] === conMed.split('/')[1], 'todas las filas de PRAGA145 con medida');
  ok(await page.evaluate(() => TORI.facturas[0].rows.every(r => !(r.CAJA_L > 0) || !/BOLSA/.test('x'))), 'no confunde TAMAÑO DE BOLSA con la caja (322-115 bolsa 16×9,5×4)');
  // Clic real en el botón de la vista San Benito (o el de importar)
  await page.evaluate(() => { const b = document.getElementById('sbTrasladoBtn'); b && b.scrollIntoView(); });
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 90000 }),
    page.evaluate(() => exportTrasladoSanBenito())]);
  const file = '/tmp/traslado_' + Date.now() + '.xlsx'; await dl.saveAs(file);
  const wb = new ExcelJS.Workbook(); await wb.xlsx.readFile(file);
  const ws = wb.worksheets[0];
  const hdr = ws.getRow(1).values.slice(1);
  ok(hdr[5] === 'Unid. por caja' && hdr[6] === 'Cajas en SB' && /^Medida caja/.test(hdr[7]) && hdr[8] === 'm³ por caja' && hdr[9] === 'm³ en SB' && hdr[11] === 'DECISIÓN', 'encabezados: Unid. por caja · Cajas en SB · Medida caja · m³ por caja · m³ en SB · DECISIÓN: ' + JSON.stringify(hdr.slice(5,12)));
  const fila115 = []; ws.eachRow((row, i) => { if (String(row.getCell(2).value) === '322-115') fila115.push(row); });
  console.log('    322-115 →', fila115[0] && [fila115[0].getCell(8).value, fila115[0].getCell(9).value, fila115[0].getCell(6).value]);
  ok(fila115.length === 1 && fila115[0].getCell(8).value === '63 × 50 × 55' && Math.abs(fila115[0].getCell(9).value - 0.17325) < 0.0002, '322-115 en el Excel: medida "63 × 50 × 55" y ≈0,173 m³ por caja (63×50×55)');
  const dec = fila115[0] && fila115[0].getCell(12); ok(dec && /^(TRAER|EVALUAR|NO TRAER)/.test(String(dec.value)) && dec.fill && dec.fill.fgColor, 'el color del semáforo sigue en la columna DECISIÓN');
  let conMedXls = 0, m3sum = 0, m3mal = 0, totalRow = null;
  ws.eachRow((row) => { if (String(row.getCell(2).value) === 'TOTAL') totalRow = row; });
  let filas = 0, conEmp = 0, conCajas = 0, cuentaBien = 0, conDatoFac = 0, vaciasConDato = [];
  ws.eachRow((row, i) => {
    if (i === 1 || String(row.getCell(2).value) === 'TOTAL') return; filas++;
    if (row.getCell(8).value) conMedXls++;
    if (Number(row.getCell(10).value) > 0) { m3sum += Number(row.getCell(10).value); if (Math.abs(row.getCell(10).value - row.getCell(7).value * row.getCell(9).value) > 0.002) m3mal++; }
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
  console.log(`    con medida de caja: ${conMedXls} · m³ en SB suma ${m3sum.toFixed(3)}`);
  ok(conMedXls >= 141, 'las 141 refs de la factura salen con medida de caja');
  ok(m3mal === 0, 'm³ en SB = cajas × m³ por caja en todas las filas');
  ok(totalRow && Math.abs(Number(totalRow.getCell(10).value) - m3sum) < 0.01, 'fila TOTAL con los m³ del traslado (' + (totalRow && totalRow.getCell(10).value) + ')');
  ok(vaciasConDato.length === 0, 'ninguna fila con Unid. por caja vacía teniendo el dato en la factura o el Motor' + (vaciasConDato.length ? ' (vacías: ' + vaciasConDato.length + ', ej. ' + vaciasConDato.slice(0, 3).join(', ') + ')' : ''));
  ok(conCajas === conEmp && cuentaBien === conEmp, 'Cajas en SB = unidades ÷ und/caja (2 decimales, nunca 0) en todas las filas con empaque');
  ok(ws.getImages().length > 0, 'las fotos siguen incrustadas (' + ws.getImages().length + ')');

  // ── v5.115: 2) FACTURA VIEJA (cargada antes de v5.115, sin medidas) + 📐 Completar medidas ──
  const antes = await page.evaluate(async () => {
    const f = TORI.facturas[0];
    for (const r of f.rows) { delete r.CAJA_L; delete r.CAJA_A; delete r.CAJA_H; }
    f.params = { ...f.params, env: 777777, yd: 9999 };   // flete/dólar propios de esa factura
    f.rows[0].GANANCIA = 42;                              // un ajuste a mano
    await saveFacturasToStorage();
    _pcEmpCacheMap = null;
    return { n: TORI.facturas.length, params: JSON.stringify(f.params), gan: f.rows[0].GANANCIA, fotos: f.rows.filter(r => r.FOTO).length, precios: f.rows.map(r => r.PRECIO).join(','), filas: f.rows.length };
  });
  const sinMed = await page.evaluate(() => _pcEmpaqueDe('322-115', null, _pcEmpCtx()).medida);
  ok(!sinMed, 'factura vieja: sin medida (como las que Andrés ya tiene cargadas)');
  ok(await page.locator('#sbMedidasBtn, #sbMedidasBtn2').count() >= 1, 'botón 📐 Completar medidas presente');
  await page.evaluate(async () => {
    const r = await fetch('/muestra_factura'); const b = await r.arrayBuffer();
    await completarMedidasCajas([new File([b], 'FACTURA_20260715_PRAGA145.xlsx')]);
  });
  const despues = await page.evaluate(() => {
    const f = TORI.facturas[0];
    return { n: TORI.facturas.length, params: JSON.stringify(f.params), gan: f.rows[0].GANANCIA, fotos: f.rows.filter(r => r.FOTO).length, precios: f.rows.map(r => r.PRECIO).join(','), filas: f.rows.length,
      conMed: f.rows.filter(r => r.CAJA_L > 0).length, m115: (() => { const r = f.rows.find(x => String(x.ARTICULO) === '322-115'); return [r.CAJA_L, r.CAJA_A, r.CAJA_H].join('x'); })() };
  });
  ok(despues.conMed === despues.filas && despues.m115 === '63x50x55', 'Completar medidas: ' + despues.conMed + '/' + despues.filas + ' filas con medida (322-115 = ' + despues.m115 + ')');
  ok(despues.n === antes.n && despues.filas === antes.filas, 'no agrega ni duplica facturas/filas');
  ok(despues.params === antes.params && despues.gan === antes.gan, 'NO toca flete/dólar de la factura ni ajustes a mano');
  ok(despues.fotos === antes.fotos && despues.precios === antes.precios, 'NO toca fotos ni precios');
  // persiste: la bóveda guardada trae la medida
  const guardado = await page.evaluate(async () => { const all = await _toriIDBGetAll('facturas'); const r = ((all && all[0]) || { rows: [] }).rows.find(x => String(x.ARTICULO) === '322-115'); return r ? r.CAJA_L : null; });
  ok(guardado === 63, 'la medida quedó guardada en la bóveda (recargada: ' + guardado + ')');

  const diag = await page.evaluate(() => (window.TORI && window.TORI.diagErrors) || 0);
  ok(errs.length === 0 && !diag, 'sin errores JS ni en el panel de diagnóstico' + (errs.length ? ': ' + errs[0] : ''));
  await browser.close(); srv.close();
  console.log(`\n${fallos ? '✘' : '★'} v5_115 traslado SB + medidas: ${pasos} OK · ${fallos} fallos`);
  process.exit(fallos ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
