/**
 * prueba_browser_v5_109.js — columna "% Vendido" en la vista Tiene inventario de la
 * Orden de Compra. Chromium como el .exe (vendor local, CDN bloqueado, prompt()
 * lanzando error), macro REAL de muestras/. Verifica VISIBLE: la columna existe
 * solo en Tiene inventario, la barra se pinta con el ancho y color del %, el
 * número es IDÉNTICO al de Stock y Liquidación fila por fila (misma fórmula),
 * ordena con clic en el encabezado, y el panel de diagnóstico queda en 0.
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('/opt/node22/lib/node_modules/playwright');

const HTML_PATH = process.argv[2] || 'TORI_Praga_v5_109.html';
const VENDOR = '/home/user/impraga-/desktop/vendor';
const CDN = '<script src="https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js"></script>';

let pasos = 0, fallos = 0;
function ok(cond, msg) {
  if (cond) { pasos++; console.log('  ✔ ' + msg); }
  else { fallos++; console.log('  ✘ FALLO: ' + msg); }
}

(async () => {
  const html = fs.readFileSync(HTML_PATH, 'utf-8')
    .split(CDN).join('<script src="/vendor/xlsx.full.min.js"></script>\n' + CDN);
  const srv = http.createServer((req, res) => {
    if (req.url.startsWith('/vendor/')) {
      res.setHeader('Content-Type', 'application/javascript');
      fs.createReadStream(path.join(VENDOR, path.basename(req.url))).pipe(res);
      return;
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(html);
  });
  await new Promise(r => srv.listen(0, r));
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const erroresJs = [];
  page.on('pageerror', e => erroresJs.push(String(e.message || e)));
  page.on('dialog', async d => { await d.accept(); });
  await page.route('**cdnjs.cloudflare.com/**', r => r.abort());
  await page.addInitScript(() => {
    window.prompt = () => { throw new Error('prompt() is not supported.'); };
  });
  await page.goto('http://127.0.0.1:' + srv.address().port + '/tori.html', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.TORI, { timeout: 20000 });
  await page.setInputFiles('#fileMacro', '/home/user/impraga-/muestras/MACRO_INVENTARIO_03082026.xlsx');
  await page.waitForFunction(() => window.STATE && window.STATE.ordenar && window.STATE.ordenar.length > 0, { timeout: 45000 });
  await page.click('.nav-item[data-screen="motor"]');
  await page.click('.motor-tab-btn[data-tab="tabOrden"]');
  await page.waitForTimeout(600);
  const nStock = await page.evaluate(() => window.STATE.excluidos.filter(r => r.status === 'EN_STOCK').length);
  ok(nStock > 0, 'TORI arrancó como el .exe con el macro real · ' + nStock + ' refs en Tiene inventario');

  // 1) En la Orden Sugerida NO hay columna % Vendido
  const headOrden = await page.evaluate(() => document.getElementById('ordenTableHead').innerText);
  ok(!/% Vendido/.test(headOrden), 'Orden sugerida: sin columna % Vendido (no cambia)');

  // 2) Clic REAL en el pill Tiene inventario
  await page.click('#statusPills .pill[data-view="EN_STOCK"]');
  await page.waitForTimeout(500);
  const headStock = await page.evaluate(() => Array.from(document.querySelectorAll('#ordenTableHead th')).map(t => t.innerText.trim()));
  const hs = headStock.map(s => s.toUpperCase());
  ok(hs.indexOf('% VENDIDO') === 5 && hs[4] === 'MOTIVO' && /^DÍAS/.test(hs[6]), 'Tiene inventario: columna "% Vendido" entre Motivo y Días → ' + headStock.join(' | '));
  ok(await page.evaluate(() => !!document.querySelector('#ordenTableHead th[data-sort="pctVendido"]')), 'el encabezado % Vendido es ordenable (data-sort=pctVendido)');

  // 3) Lectura VISIBLE de las celdas: barra, color, texto
  const leer = () => page.evaluate(() => Array.from(document.querySelectorAll('#ordenTableBody tr')).map(tr => {
    const td = tr.querySelector('td.pct-vendido');
    if (!td) return null;
    const cod = tr.querySelector('td.mono b').innerText.trim();
    const fill = td.querySelector('.bar-fill');
    const b = td.querySelector('b');
    const r = td.getBoundingClientRect();
    return {
      cod,
      visible: r.width > 0 && r.height > 0,
      txt: b ? b.innerText.trim() : null,
      pctTxt: b ? parseInt(b.innerText, 10) : null,
      color: b ? getComputedStyle(b).color : null,
      fillW: fill ? parseFloat(fill.style.width) : null,
      fillPx: fill ? fill.getBoundingClientRect().width : null,
      trackPx: fill ? fill.parentElement.getBoundingClientRect().width : null,
      guion: /—/.test(td.innerText),
      quedan: td.innerText,
      title: td.getAttribute('title') || ''
    };
  }));
  const filas = await leer();
  ok(filas.length === nStock && filas.every(Boolean), 'TODAS las filas (' + filas.length + ') traen la celda % Vendido');
  const conPct = filas.filter(f => f.pctTxt != null);
  const sinPct = filas.filter(f => f.pctTxt == null);
  ok(conPct.length > 0, conPct.length + ' filas con % calculado · ' + sinPct.length + ' con "—" (sin última entrada)');
  ok(sinPct.every(f => f.guion && /Sin cantidad de última entrada/.test(f.title)), 'las filas sin dato muestran "—" con tooltip explicativo');
  ok(conPct.every(f => f.visible && f.fillPx != null && f.trackPx > 0), 'barra y número VISIBLES en pantalla (ancho real > 0)');
  // ancho de la barra = % (acotado 0..100), con tolerancia de 1px
  const anchoOK = conPct.filter(f => Math.abs(f.fillPx - f.trackPx * Math.max(0, Math.min(100, f.pctTxt)) / 100) <= 1.5).length;
  ok(anchoOK === conPct.length, 'el ancho de la barra corresponde al % en ' + anchoOK + '/' + conPct.length + ' filas');
  const colorEsperado = p => p >= 70 ? 'rgb(52, 199, 89)' : (p >= 30 ? 'rgb(255, 149, 0)' : 'rgb(255, 59, 48)');
  // el color usa el % CRUDO (29,6 % → texto "30%" pero rojo), igual que Stock y Liquidación
  const crudo = await page.evaluate(() => { const m = {}; window.STATE.excluidos.forEach(r => { if (r.status === 'EN_STOCK' && r.pctVendido != null) m[r.codigo] = r.pctVendido * 100; }); return m; });
  const malColor = conPct.filter(f => f.color !== colorEsperado(crudo[f.cod]));
  ok(malColor.length === 0, 'colores como en Stock y Liquidación: ≥70 verde · ≥30 naranja · <30 rojo' + (malColor.length ? ' · ej: ' + JSON.stringify(malColor.slice(0, 3).map(f => [f.cod, f.pctTxt, f.color])) : ''));
  ok(conPct.every(f => /quedan [\d.]+ de [\d.]+/.test(f.quedan)), 'cada celda dice "quedan X de Y" en formato Colombia');
  const ejemplo = conPct[0];
  console.log('     ejemplo: ' + ejemplo.cod + ' → ' + ejemplo.txt + ' · ' + ejemplo.quedan.replace(/\s+/g, ' ') + ' · tooltip: ' + ejemplo.title);

  // 4) Coherencia NUMÉRICA con Stock y Liquidación (misma fórmula) fila por fila
  const cmp = await page.evaluate(() => {
    const rows = window.STATE.excluidos.filter(r => r.status === 'EN_STOCK');
    let iguales = 0, distintos = [];
    rows.forEach(r => {
      const liq = (r.cantEntrada > 0) ? (r.cantEntrada - r.saldo) / r.cantEntrada : null;  // fórmula de computeStockProjections
      const mismo = (liq == null && r.pctVendido == null) || (liq != null && r.pctVendido != null && Math.abs(liq - r.pctVendido) < 1e-9);
      if (mismo) iguales++; else distintos.push(r.codigo);
    });
    return { total: rows.length, iguales, distintos: distintos.slice(0, 5) };
  });
  ok(cmp.iguales === cmp.total, 'pctVendido idéntico a la fórmula de Stock y Liquidación en ' + cmp.iguales + '/' + cmp.total + ' refs' + (cmp.distintos.length ? ' · distintos: ' + cmp.distintos.join(', ') : ''));
  // y el texto pintado = el dato redondeado
  const textoOK = await page.evaluate(() => {
    const porCod = {};
    window.STATE.excluidos.filter(r => r.status === 'EN_STOCK').forEach(r => { porCod[r.codigo] = r; });
    let bien = 0, total = 0;
    Array.from(document.querySelectorAll('#ordenTableBody tr')).forEach(tr => {
      const cod = tr.querySelector('td.mono b').innerText.trim();
      const b = tr.querySelector('td.pct-vendido b');
      const r = porCod[cod];
      if (!r || r.pctVendido == null) return;
      total++;
      if (b && b.innerText.trim() === (r.pctVendido * 100).toFixed(0) + '%') bien++;
    });
    return { bien, total };
  });
  ok(textoOK.bien === textoOK.total && textoOK.total > 0, 'el % pintado coincide con el dato en ' + textoOK.bien + '/' + textoOK.total + ' filas');
  // Cruce real con la pestaña Stock y Liquidación: una ref al azar, mismo % en las dos pantallas
  const cruce = await page.evaluate(() => {
    const r = window.STATE.excluidos.find(x => x.status === 'EN_STOCK' && x.pctVendido != null && x.pctVendido > 0.1);
    return r ? { cod: r.codigo, pct: (r.pctVendido * 100).toFixed(0) + '%' } : null;
  });
  await page.click('.motor-tab-btn[data-tab="tabLiq"]');
  await page.waitForTimeout(300);
  await page.click('#liqViewPills .pill[data-view="TODO"]').catch(() => {});
  await page.fill('#liqSearchInput', cruce.cod);
  await page.waitForTimeout(300);
  const liqTxt = await page.evaluate(() => {
    const tr = document.querySelector('#liqTableBody tr');
    return tr ? tr.querySelectorAll('td')[5].innerText.trim() : null;
  });
  ok(liqTxt === cruce.pct, 'cruce real: ' + cruce.cod + ' muestra ' + cruce.pct + ' en Tiene inventario y ' + liqTxt + ' en Stock y Liquidación');
  await page.click('.motor-tab-btn[data-tab="tabOrden"]');
  await page.waitForTimeout(300);

  // 5) Ordenar con clic en el encabezado (▲ luego ▼)
  await page.click('#ordenTableHead th[data-sort="pctVendido"]');
  await page.waitForTimeout(400);
  let f1 = (await leer()).filter(f => f.pctTxt != null).map(f => f.pctTxt);
  const asc = f1.every((v, i) => i === 0 || f1[i - 1] <= v);
  const flecha1 = await page.evaluate(() => (document.querySelector('#ordenTableHead th[data-sort="pctVendido"] .sort-arrow') || {}).innerText);
  ok(asc && flecha1 === '▲', 'clic 1 en "% Vendido": ascendente ▲ (' + f1[0] + '% … ' + f1[f1.length - 1] + '%), sin dato de últimos');
  await page.click('#ordenTableHead th[data-sort="pctVendido"]');
  await page.waitForTimeout(400);
  let f2 = (await leer()).filter(f => f.pctTxt != null).map(f => f.pctTxt);
  const desc = f2.every((v, i) => i === 0 || f2[i - 1] >= v);
  const flecha2 = await page.evaluate(() => (document.querySelector('#ordenTableHead th[data-sort="pctVendido"] .sort-arrow') || {}).innerText);
  ok(desc && flecha2 === '▼', 'clic 2: descendente ▼ (' + f2[0] + '% … ' + f2[f2.length - 1] + '%)');

  // 6) El buscador sigue vivo y la columna se mantiene
  await page.fill('#searchInput', filas[0].cod);
  await page.waitForTimeout(400);
  const fil = await leer();
  ok(fil.length >= 1 && fil.every(f => f && f.cod.indexOf(filas[0].cod.split('/')[0]) === 0), 'buscar "' + filas[0].cod + '" filtra y la columna sigue (' + fil.length + ' fila/s)');
  await page.fill('#searchInput', '');
  await page.waitForTimeout(300);

  // 7) Las otras vistas excluidas NO llevan la columna
  for (const v of ['ROTACION_LENTA', 'DATO_INCOMPLETO', 'BODEGA_SB']) {
    const hay = await page.evaluate(() => !!document.querySelector('#statusPills .pill[data-view="' + arguments[0] + '"]'), v).catch(() => false);
    const existe = await page.$('#statusPills .pill[data-view="' + v + '"]');
    if (!existe) continue;
    await existe.click();
    await page.waitForTimeout(300);
    const h = await page.evaluate(() => document.getElementById('ordenTableHead').innerText);
    const celdas = await page.evaluate(() => document.querySelectorAll('#ordenTableBody td.pct-vendido').length);
    ok(!/% Vendido/.test(h) && celdas === 0, 'vista ' + v + ': sin columna % Vendido (encabezado y celdas)');
  }
  await page.click('#statusPills .pill[data-view="ORDEN"]');
  await page.waitForTimeout(300);
  const cols = await page.evaluate(() => document.querySelectorAll('#ordenTableHead th').length);
  ok(cols === 19, 'Orden sugerida de vuelta con sus 19 columnas de siempre');

  // 8) Captura para Andrés + diagnóstico en 0
  await page.click('#statusPills .pill[data-view="EN_STOCK"]');
  await page.waitForTimeout(400);
  await page.screenshot({ path: '/home/claude/work/captura_v5_109_tiene_inventario.png', clip: { x: 230, y: 0, width: 1370, height: 760 } });
  const diag = await page.evaluate(() => (document.getElementById('diagCount') || {}).innerText || '');
  ok(erroresJs.length === 0, 'cero errores JS en la página (pageerror)');
  ok(diag.trim() === '' || diag.trim() === '0', 'panel de diagnóstico en 0 (contador: "' + diag.trim() + '")');

  await browser.close();
  srv.close();
  console.log('\n' + (fallos ? '✘ ' + fallos + ' FALLO(S) · ' : '★ TODO EN VERDE · ') + pasos + ' verificaciones OK');
  process.exit(fallos ? 1 : 0);
})().catch(e => { console.error('ERROR FATAL', e); process.exit(2); });
