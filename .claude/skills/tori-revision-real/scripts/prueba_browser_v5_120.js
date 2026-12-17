/**
 * prueba_browser_v5_120.js — Mercancía en camino: UN CLIC en la tarjeta de un contenedor
 * muestra qué trae la factura (foto, artículo, descripción, cajas, unidades, m³, ¥, PVP).
 * Factura REAL PRAGA145 de muestras/, clics reales en Chromium.
 * Uso: node prueba_browser_v5_120.js /ruta/TORI_Praga_v5_XX.html [captura.png]
 */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('/home/claude/lib/node_modules/playwright-core');
const HTML = process.argv[2], SHOT = process.argv[3];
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
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: SHOT ? 2 : 1 });
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', e => errs.push(String(e.message || e)));
  // modo .exe: los diálogos nativos no existen
  await page.addInitScript(() => { window.prompt = () => { throw new Error('prompt() is not supported'); }; window.confirm = () => { throw new Error('confirm nativo usado'); }; });
  await page.route('**cdnjs.cloudflare.com/**', r => r.abort());
  await page.goto('http://127.0.0.1:' + srv.address().port + '/tori.html', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.TORI, { timeout: 20000 });
  await page.setInputFiles('#fileFacturas', path.join(MUE, 'FACTURA_20260715_PRAGA145.xlsx'));
  await page.waitForFunction(() => (window.TORI.facturas || []).length > 0, { timeout: 45000 });
  await page.waitForTimeout(1200);
  // segunda factura (copia con otro nombre) para probar el cambio entre tarjetas
  const base = await page.evaluate(() => {
    const f = TORI.facturas[0];
    const g = JSON.parse(JSON.stringify(f)); g.name = "COPIA 'rara' <b> " + f.name; g.rows = g.rows.slice(0, 10);
    TORI.facturas.push(g);
    TORI.enCamino = [f.name, g.name]; _ecInvalidate();
    const fp = f.params || getParams();
    const r0 = f.rows[0], c = calcPVP(r0.PRECIO, r0.TOTAL_CBM, r0.CANTIDAD_TOTAL, fp, r0.GANANCIA);
    return { n: f.rows.length, fotos: f.rows.filter(r => r.FOTO).length, art0: r0.ARTICULO, und0: Math.round(r0.CANTIDAD_TOTAL).toLocaleString('es-CO'), pvp0: '$' + Math.round(c.pvp).toLocaleString('es-CO'),
      snap: JSON.stringify(TORI.facturas[0]).length, ec: JSON.stringify(TORI.enCamino) };
  });
  await page.evaluate(() => openEnCaminoManager());
  ok(await page.locator('.ec-card').count() === 2, '2 tarjetas EN CAMINO visibles');
  ok(await page.locator('#ecDetalleTbody').count() === 0, 'al abrir el modal no hay detalle (nada cambia hasta hacer clic)');

  await page.locator('.ec-card').first().click();             // UN clic real
  await page.waitForSelector('#ecDetalleTbody tr');
  const filas = await page.locator('#ecDetalleTbody tr').count();
  ok(filas === base.n, `un clic muestra las ${base.n} referencias de la factura (salieron ${filas})`);
  ok(await page.locator('#ecDetalleTbody img').count() === base.fotos, `las ${base.fotos} fotos están en la tabla`);
  const t0 = await page.locator('#ecDetalleTbody tr').first().innerText();
  ok(t0.includes(base.art0) && t0.includes(base.und0) && t0.includes(base.pvp0), `primera fila = datos reales (${base.art0} · ${base.und0} und · PVP ${base.pvp0})`);
  ok(await page.locator('#ecDetalleTbody tr').first().isVisible(), 'el detalle quedó a la vista');
  ok((await page.locator('.ec-card').first().innerText()).includes('Ocultar'), 'la tarjeta abierta queda marcada');
  if (SHOT) { await page.waitForTimeout(700); await page.screenshot({ path: SHOT }); }

  // buscador interno: no pierde el foco al teclear
  await page.locator('#ecDetalleSearch').click();
  await page.keyboard.type(base.art0, { delay: 30 });
  const fb = await page.locator('#ecDetalleTbody tr').count();
  ok(fb >= 1 && fb < base.n, `buscar "${base.art0}" filtra (${fb} filas)`);
  ok(await page.evaluate(() => document.activeElement.id === 'ecDetalleSearch'), 'el buscador conserva el foco al teclear');
  ok((await page.locator('#ecDetalleCount').innerText()).startsWith('Mostrando'), 'contador "Mostrando X de Y"');
  await page.locator('#ecDetalleSearch').fill('');
  // foto → visor grande
  await page.locator('#ecDetalleTbody img').first().click();
  ok(await page.locator('#lightbox').isVisible(), 'clic en la foto abre el visor grande encima del modal');
  await page.locator('#lightbox').click();
  ok(!(await page.locator('#lightbox').isVisible()), 'clic cierra el visor');

  // cambiar a la otra tarjeta (nombre con comillas y <b>)
  await page.locator('.ec-card').nth(1).click();
  ok(await page.locator('#ecDetalleTbody tr').count() === 10, 'clic en otra tarjeta cambia al detalle de ESA factura (10 refs)');
  await page.locator('.ec-card').nth(1).click();
  ok(await page.locator('#ecDetalleTbody').count() === 0, 'segundo clic en la misma tarjeta oculta el detalle');

  // la ✕ de la tarjeta sigue quitando el contenedor y NO abre el detalle
  await page.locator('.ec-card').nth(1).locator('button').first().click();
  ok(await page.evaluate(() => TORI.enCamino.length === 1) && await page.locator('#ecDetalleTbody').count() === 0, 'la ✕ sigue quitando el contenedor de EN CAMINO sin abrir el detalle');

  // nada de la factura cambió (solo lectura)
  ok(await page.evaluate(() => JSON.stringify(TORI.facturas[0]).length) === base.snap, 'la factura queda idéntica (el detalle es solo lectura)');

  // Abrir en el Liquidador
  await page.locator('.ec-card').first().click();
  await page.getByText('Abrir en el Liquidador').click();
  ok(await page.evaluate(() => document.getElementById('enCaminoModal').style.display === 'none' && document.getElementById('screen-liq').classList.contains('active')), '"Abrir en el Liquidador" cierra el modal y abre la factura');
  await page.evaluate(() => openEnCaminoManager());
  ok(await page.locator('#ecDetalleTbody').count() === 0, 'al reabrir el modal arranca sin detalle');

  // celular
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('.ec-card').first().click();
  ok(await page.locator('#ecDetalleTbody tr').count() === base.n, 'en celular (390px) el toque también abre el detalle');
  const diag = await page.evaluate(() => (window.__diagErrors || window._diagLog || []).length || 0);
  ok(errs.length === 0, 'cero errores de página' + (errs.length ? ' → ' + errs.join(' | ') : ''));
  const rojo = await page.evaluate(() => { const b = document.getElementById('diagBtn'); return b ? (b.textContent || '') : ''; });
  console.log('  (botón diagnóstico: "' + rojo.trim() + '")');
  await browser.close(); srv.close();
  console.log(fallos ? `\n✘ ${fallos} FALLO(S), ${pasos} ok` : `\n★ PASARON ${pasos}/${pasos}`);
  process.exit(fallos ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
