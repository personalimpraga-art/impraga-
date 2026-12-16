/**
 * prueba_browser_v5_119.js — NUBE en Chromium REAL: las secciones grandes viajan comprimidas.
 *
 * Caso real (2026-12-16): el historial del Motor (18 fotos × 4.224 refs ≈ 3,6 MB de JSON) subía a
 * Supabase en UN solo envío; la base lo canceló dos veces por tiempo (límite de 8 s) y mientras
 * tanto frenó a Praga Retail. Desde v5_119 las secciones de más de 150 KB viajan con gzip + base64
 * y cada envío pesa ~1 MB como máximo.
 *
 * Qué prueba, con el navegador de verdad (CompressionStream real, localStorage real, fetch real):
 *   A. OFICINA: sincroniza con un historial de tamaño real → ningún envío pasa de 1 MB; en la nube
 *      queda comprimido y, descomprimido en Node (zlib), es IDÉNTICO a lo que hay en la oficina.
 *   B. CONSULTA (otro perfil de navegador): baja, descomprime y queda con el mismo historial.
 *   C. Panel de diagnóstico en 0 y cero errores de página en los dos.
 * En v5_118 esta prueba FALLA (un envío de ~3,5 MB, nada comprimido).
 *
 * Uso:  node prueba_browser_v5_119.js /ruta/TORI_Praga_v5_119.html
 *       (PW=ruta a playwright-core y CHROME=ruta al ejecutable, si no están en las rutas de siempre)
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { chromium } = require(process.env.PW || '/home/claude/lib/node_modules/playwright-core');
const { crearNubeFalsa } = require(path.join(__dirname, '..', '..', 'tori-engineering', 'scripts', 'nube_falsa'));

const HTML_PATH = process.argv[2];
if (!HTML_PATH) { console.error('Uso: node prueba_browser_v5_119.js /ruta/TORI_Praga_v5_XX.html'); process.exit(1); }
const VENDOR = path.join(__dirname, '..', '..', '..', '..', 'desktop', 'vendor');
const CDN = '<script src="https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js"></script>';
const URL_NUBE = 'https://falsa.supabase.co';
const MB = 1024 * 1024;
const K_HIST = 'sec:motor:praga_reorden_history_v1', K_COST = 'sec:motor:praga_cost_db_v1';

let pasos = 0, fallos = 0;
function ok(cond, msg) { if (cond) { pasos++; console.log('  ✔ ' + msg); } else { fallos++; console.log('  ✘ FALLO: ' + msg); } }
const abrir = d => (d && d.__toriGz === 1) ? JSON.parse(zlib.gunzipSync(Buffer.from(d.b64, 'base64')).toString('utf8')) : d;

// Historial y costos con la FORMA real de TORI (saveSnapshot: [codigo, categoria, status, tier, dias, saldo])
function datosGrandes() {
  const cats = ['BOLSOS', 'HOGAR', 'BELLEZA', 'COCINA', 'JUGUETERIA'], sts = ['ORDENAR', 'TIENE_INVENTARIO', 'ROTACION_LENTA', 'NO_TRAER'];
  const hist = [];
  for (let s = 0; s < 18; s++) {
    const rows = [];
    for (let i = 0; i < 4224; i++) rows.push([(200 + (i % 130)) + '-' + (i + 1) + (i % 40 === 0 ? '/Q' + i : ''), cats[i % 5], sts[(i + s) % 4], 'ABC'[i % 3], (i * 7 + s) % 400, (i * 13 + s * 5) % 900]);
    hist.push({ date: '2026-11-' + String(10 + s), ts: 1795000000000 + s * 86400000, fileName: 'MACRO ' + s + ' ñ.xlsx', totalSkus: 4224, totalOrdenar: 940, cubTotal: 512.37 + s, rows });
  }
  const cost = {};
  for (let i = 0; i < 6342; i++) cost[(200 + (i % 130)) + '-' + (i + 1)] = { costo: 1000 + i * 3, nombre: 'BOLSO DAMA CUERO Ñ ' + i, liquidador: { precioSugerido: 2500 + i * 7, factura: 'FACTURA 2026-07-27 PRAGA-141' } };
  return { hist: JSON.stringify(hist), cost: JSON.stringify(cost) };
}

async function abrirTori(browser, base, nube, rol, siembra) {
  const ctx = await browser.newContext();   // perfil propio: su localStorage y su bóveda
  const erroresJs = [];
  await ctx.addInitScript(() => { window.__nubeSinAuto = true; window.__nubeSinRecarga = true; });
  await ctx.route('**cdnjs.cloudflare.com/**', r => r.abort());
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,PUT,OPTIONS' };
  await ctx.route(URL_NUBE + '/**', async route => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const [status, texto] = nube.manejar(req.method(), req.url(), req.headers(), req.postData() || '');
    return route.fulfill({ status, headers: Object.assign({ 'content-type': 'application/json; charset=utf-8' }, cors), body: texto });
  });
  const page = await ctx.newPage();
  page.on('pageerror', e => erroresJs.push(String(e.message || e)));
  await page.goto(base + '/tori.html', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.TORI, null, { timeout: 30000 });
  await page.evaluate(({ url, rol, siembra }) => {
    localStorage.setItem('tori_nube_cfg_v1', JSON.stringify({ url, anonKey: 'sb_publishable_prueba', email: 'andres@prueba.com', rol }));
    localStorage.setItem('tori_nube_sesion_v1', JSON.stringify({ access_token: 'tok-andres@prueba.com', refresh_token: 'ref-andres@prueba.com', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: 'u-1', email: 'andres@prueba.com' } }));
    for (const k of Object.keys(siembra || {})) localStorage.setItem(k, siembra[k]);
  }, { url: URL_NUBE, rol, siembra });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.TORI && window._toriDatosListos === true, null, { timeout: 30000 });
  return { ctx, page, erroresJs };
}
async function diagnostico(t, quien) {
  const diag = await t.page.evaluate(() => ({ errores: TORI.diagErrors || 0, log: (TORI.diagLog || []).filter(e => e.t !== 'manual').map(e => e.msg).slice(0, 3) }));
  ok(diag.errores === 0, quien + ': panel de diagnóstico de TORI en 0' + (diag.errores ? ' — ' + JSON.stringify(diag.log) : ''));
  ok(t.erroresJs.length === 0, quien + ': cero errores de página en Chromium' + (t.erroresJs.length ? ' — ' + t.erroresJs[0] : ''));
}

(async () => {
  const html = fs.readFileSync(HTML_PATH, 'utf-8').split(CDN).join('<script src="/vendor/xlsx.full.min.js"></script>\n' + CDN);
  const srv = http.createServer((req, res) => {
    if (req.url.startsWith('/vendor/')) { res.setHeader('Content-Type', 'application/javascript'); fs.createReadStream(path.join(VENDOR, path.basename(req.url))).pipe(res); return; }
    res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(html);
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' });
  const nube = crearNubeFalsa();
  const D = datosGrandes();
  console.log('Versión bajo prueba: ' + path.basename(HTML_PATH) + ' · historial ' + (D.hist.length / MB).toFixed(2) + ' MB · costos ' + (D.cost.length / MB).toFixed(2) + ' MB de JSON');

  console.log('── A. Oficina (Chromium real) sube el historial grande ──');
  const A = await abrirTori(browser, base, nube, 'oficina', { praga_reorden_history_v1: D.hist, praga_cost_db_v1: D.cost });
  ok(await A.page.evaluate(() => localStorage.getItem('praga_reorden_history_v1').length) === D.hist.length, 'A1: el historial de tamaño real está en la oficina (' + (D.hist.length / MB).toFixed(2) + ' MB)');
  const rA = await A.page.evaluate(async () => { const t0 = performance.now(); const r = await nubeSincronizar('browser-A'); r.ms = Math.round(performance.now() - t0); return r; });
  const posts = nube.log.filter(l => l.metodo === 'POST' && l.ruta === '/rest/v1/tori_nube');
  const mayor = Math.max.apply(null, posts.map(p => p.bytes).concat([0]));
  ok(rA.subidas > 0 && posts.length > 0, `A2: la oficina sincronizó (${rA.subidas} filas en ${posts.length} envío(s), ${rA.ms} ms en el navegador)`);
  ok(mayor > 0 && mayor <= 1 * MB, `A3: ningún envío pasa de 1 MB (el mayor pesa ${(mayor / 1024).toFixed(0)} KB)`);
  const fH = nube.filas[K_HIST], fC = nube.filas[K_COST];
  ok(!!fH && fH.datos && fH.datos.__toriGz === 1 && fH.datos.b64.length < D.hist.length / 3, 'A4: el historial quedó comprimido en la nube (' + (fH && fH.datos && fH.datos.b64 ? (fH.datos.b64.length / 1024).toFixed(0) + ' KB' : 'NO comprimido') + ')');
  ok(!!fH && JSON.stringify(abrir(fH.datos)) === D.hist && !!fC && JSON.stringify(abrir(fC.datos)) === D.cost, 'A5: descomprimido (zlib de Node) es IDÉNTICO a lo de la oficina — historial y costos, carácter por carácter');
  ok(nube.filas['sec:params'] && !nube.filas['sec:params'].datos.__toriGz, 'A6: las secciones pequeñas viajan como siempre');
  const insignia = await A.page.evaluate(() => { const b = document.getElementById('nubeHubSub'); return b ? b.textContent : ''; });
  ok(!/error/i.test(insignia), 'A7: la tarjeta ☁ del Hub no muestra error (“' + insignia.slice(0, 70) + '”)');
  const antes = nube.log.length;
  const rA2 = await A.page.evaluate(() => nubeSincronizar('browser-A2'));
  ok(rA2.subidas === 0 && !nube.log.slice(antes).some(l => l.metodo === 'POST' && l.ruta === '/rest/v1/tori_nube'), 'A8: otra sincronización sin cambios no vuelve a subir nada');
  await diagnostico(A, 'Oficina');

  console.log('── B. Consulta (otro perfil de Chromium) baja y descomprime ──');
  const B = await abrirTori(browser, base, nube, 'online', null);
  const rB = await B.page.evaluate(async () => { const t0 = performance.now(); const r = await nubeSincronizar('browser-B'); r.ms = Math.round(performance.now() - t0); return r; });
  const enB = await B.page.evaluate(() => ({ hist: localStorage.getItem('praga_reorden_history_v1'), cost: localStorage.getItem('praga_cost_db_v1'), formato: (JSON.parse(localStorage.getItem('tori_nube_estado_v1') || '{}')).formato }));
  ok(rB.bajadas > 0 && rB.subidas === 0 && rB.ilegibles === 0, `B1: la consulta bajó ${rB.bajadas} filas, no subió nada y todo fue legible (${rB.ms} ms)`);
  ok(enB.hist === D.hist, 'B2: el historial en la consulta es IDÉNTICO al de la oficina (' + (enB.hist ? JSON.parse(enB.hist).length : 0) + ' fotos)');
  ok(enB.cost === D.cost, 'B3: la base de costos en la consulta es IDÉNTICA a la de la oficina');
  ok(enB.formato === 2, 'B4: la consulta recuerda el formato nuevo');
  await diagnostico(B, 'Consulta');

  await browser.close(); srv.close();
  console.log('');
  if (fallos) { console.log('✘ ' + fallos + ' FALLOS de ' + (pasos + fallos) + ' — NO SE ENTREGA'); process.exit(1); }
  console.log('★ REVISIÓN EN NAVEGADOR REAL: las ' + pasos + ' verificaciones PASARON — se puede entregar');
  process.exit(0);
})().catch(e => { console.error('✘ ERROR FATAL:', e); process.exit(1); });
