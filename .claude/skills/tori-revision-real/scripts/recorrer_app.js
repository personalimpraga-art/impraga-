#!/usr/bin/env node
/*
 recorrer_app.js — "ojos y manos" del agente sobre una herramienta HTML de Praga.
 (Idea del Control Glass + future map: el agente usa la app como un operario,
  arma el MAPA de dónde está cada función y reproduce fallos sin que Andrés lo guíe.)

 Qué hace:
  1. Abre la app en Chromium real (PC y celular), con zona horaria de Colombia.
  2. Recorre TODAS las pestañas y botones visibles, por niveles (pestaña → botones que aparecen).
  3. Toca cada botón seguro (no toca: borrar, eliminar, limpiar, restaurar, reset, vaciar).
  4. Después de cada toque revisa: errores de página, errores de consola, contador del panel de diagnóstico,
     y si el botón quedó tapado por otra pantalla (Playwright falla si algo lo cubre).
  5. Escribe mapa_funciones.md / .json: ruta de toques para llegar a cada función.

 Uso:  node recorrer_app.js APP.html [--salida carpeta] [--niveles 2] [--lib xlsx=/ruta/xlsx.full.min.js]
 Sale con código 1 si algún toque produjo error.
*/
const { chromium, devices } = require(process.env.PW || 'playwright');
const fs = require('fs'), path = require('path');

const args = process.argv.slice(2);
const html = path.resolve(args[0] || '');
if (!args[0] || !fs.existsSync(html)) { console.error('Uso: node recorrer_app.js APP.html'); process.exit(2); }
const opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 ? args[i + 1] : d; };
const salida = path.resolve(opt('salida', path.dirname(html)));
const NIVELES = +opt('niveles', 2);
const libs = {}; args.forEach((a, i) => { if (args[i - 1] === '--lib') { const [k, v] = a.split('='); libs[k] = v; } });

const PELIGRO = /borrar|eliminar|limpiar|vaciar|restaurar|reset|reiniciar|delete|clear|remove|cerrar sesi[oó]n|salir|anular/i;


const SEL_BTN = 'button, [role=tab], .tab, .pill, a[href^="#"], [onclick]';
// Marca el primer elemento VISIBLE cuyo texto normalizado es igual y devuelve su selector.
async function marcar(page, txt) {
  const ok = await page.evaluate(([sel, t]) => {
    document.querySelectorAll('[data-rec-go]').forEach(e => e.removeAttribute('data-rec-go'));
    const norm = e => (e.innerText || e.getAttribute('aria-label') || e.title || e.id || '').trim().replace(/\s+/g, ' ').slice(0, 60);
    const el = [...document.querySelectorAll(sel)].find(e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e);
      return r.width > 0 && r.height > 0 && r.right > 0 && r.left < innerWidth && s.visibility !== 'hidden' && s.display !== 'none' && norm(e) === t; });
    if (!el) return false; el.setAttribute('data-rec-go', '1'); return true;
  }, [SEL_BTN, txt]);
  if (!ok) throw new Error('no se encuentra el botón "' + txt + '" en pantalla');
  return page.locator('[data-rec-go]').first();
}
async function tocar(page, txt, timeout = 2500) { await (await marcar(page, txt)).click({ timeout }); }

async function botonesVisibles(page) {
  return page.$$eval(SEL_BTN, els => els
    .filter(e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e);
      return r.width > 0 && r.height > 0 && r.right > 0 && r.left < innerWidth && r.bottom > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !e.disabled && r.width * r.height < innerWidth * innerHeight * 0.5; })
    .map((e, i) => {
      const txt = (e.innerText || e.getAttribute('aria-label') || e.title || e.id || '').trim().replace(/\s+/g, ' ').slice(0, 60);
      const sel = e.id ? `#${CSS.escape(e.id)}` : null;
      return { txt, sel, tag: e.tagName.toLowerCase() };
    }).filter(b => b.txt));
}

async function contadorDiag(page) {
  return page.evaluate(() => {
    const b = document.querySelector('#diagBtn, .diag-btn, [data-diag], #dg');
    const n = b ? parseInt((b.textContent.match(/\d+/) || ['0'])[0], 10) : 0;
    return isNaN(n) ? 0 : n;
  }).catch(() => 0);
}

async function abrir(browser, perfil) {
  const ctx = await browser.newContext({ ...perfil, timezoneId: 'America/Bogota', locale: 'es-CO', acceptDownloads: true });
  const page = await ctx.newPage();
  const errores = [];
  page.on('pageerror', e => errores.push('Error de página: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR_|ERR_FAILED|Failed to fetch/.test(m.text())) errores.push('Consola: ' + m.text().slice(0, 200)); });
  page.on('dialog', d => d.accept().catch(() => {}));
  await page.route('**/*', r => {
    const u = r.request().url();
    for (const [k, v] of Object.entries(libs)) if (u.includes(k)) return r.fulfill({ path: v, contentType: 'application/javascript' });
    if (u.startsWith('file:') || u.startsWith('data:') || u.startsWith('blob:')) return r.continue();
    return r.abort(); // sin internet en pruebas: lo que dependa de la red debe fallar con aviso, no romper la app
  });
  await page.goto('file://' + html);
  await page.waitForTimeout(800);
  return { ctx, page, errores };
}

(async () => {
  const browser = await chromium.launch();
  const reporte = { app: path.basename(html), fecha: new Date().toISOString(), perfiles: {} };
  let fallos = 0;
  for (const [nombre, perfil] of [['PC', { viewport: { width: 1366, height: 800 } }], ['Celular', devices['Pixel 7']]]) {
    const { ctx, page, errores } = await abrir(browser, perfil);
    // Teclas comunes (Escape, Enter en el cuerpo): en v5_111 de TORI un Escape dejaba error.
    await page.keyboard.press('Escape').catch(() => {}); await page.waitForTimeout(150);
    const arranque = [...errores];
    const mapa = []; const visto = new Set();
    let cola = [{ ruta: [] }];
    for (let nivel = 0; nivel < NIVELES && cola.length; nivel++) {
      const siguiente = [];
      for (const { ruta } of cola) {
        // volver al estado de esa ruta: recargar y repetir los toques
        await page.goto('file://' + html); await page.waitForTimeout(400);
        let ok = true;
        for (const t of ruta) { try { await tocar(page, t, 2000); await page.waitForTimeout(250); } catch { ok = false; break; } }
        if (!ok) continue;
        for (const b of await botonesVisibles(page)) {
          const clave = b.txt;
          if (visto.has(clave)) continue; visto.add(clave);
          const entrada = { funcion: b.txt, ruta: [...ruta, b.txt].join(' → '), id: b.sel || '', tocado: false, resultado: '' };
          mapa.push(entrada);
          if (PELIGRO.test(b.txt)) { entrada.resultado = 'no se toca (borra o reinicia)'; continue; }
          const antesErr = errores.length, antesDiag = await contadorDiag(page);
          const antesBtns = new Set((await botonesVisibles(page)).map(x => x.txt));
          try {
            const loc = await marcar(page, b.txt);
            await loc.click({ timeout: 2500 });
            await page.waitForTimeout(350);
            entrada.tocado = true;
            const nuevos = (await botonesVisibles(page)).map(x => x.txt).filter(t => !antesBtns.has(t));
            const errs = errores.slice(antesErr), diag = (await contadorDiag(page)) - antesDiag;
            if (errs.length || diag > 0) { fallos++; entrada.resultado = '✗ ' + (errs[0] || `panel de diagnóstico +${diag}`); }
            else entrada.resultado = nuevos.length ? `abre: ${nuevos.slice(0, 6).join(', ')}` : 'ok';
            if (nuevos.length) siguiente.push({ ruta: [...ruta, b.txt] });
            // volver al punto de partida de este nivel
            await page.goto('file://' + html); await page.waitForTimeout(300);
            for (const t of ruta) { await tocar(page, t, 2000).catch(() => {}); await page.waitForTimeout(350); }
          } catch (e) {
            fallos++;
            entrada.resultado = /intercepts pointer|not visible|outside of the viewport/.test(e.message)
              ? '✗ el botón está tapado por otra pantalla o fuera de la vista' : '✗ no responde: ' + e.message.split('\n')[0].slice(0, 120);
            await page.goto('file://' + html).catch(() => {});
            for (const t of ruta) { await tocar(page, t, 2000).catch(() => {}); await page.waitForTimeout(350); }
          }
        }
      }
      cola = siguiente;
    }
    if (arranque.length) fallos += arranque.length;
    reporte.perfiles[nombre] = { errores_al_abrir: arranque, funciones: mapa };
    await ctx.close();
  }
  await browser.close();

  fs.mkdirSync(salida, { recursive: true });
  const base = path.join(salida, 'mapa_funciones_' + path.basename(html, '.html'));
  fs.writeFileSync(base + '.json', JSON.stringify(reporte, null, 1));
  let md = `# Mapa de funciones · ${reporte.app}\n\nCómo llegar a cada función tocando la app (generado automáticamente).\n`;
  for (const [n, p] of Object.entries(reporte.perfiles)) {
    md += `\n## ${n}\n`;
    if (p.errores_al_abrir.length) md += `\n**Errores al abrir:** ${p.errores_al_abrir.join(' | ')}\n`;
    md += `\n| Función | Cómo llegar | Resultado |\n|---|---|---|\n`;
    for (const f of p.funciones) md += `| ${f.funcion} | ${f.ruta} | ${f.resultado} |\n`;
  }
  fs.writeFileSync(base + '.md', md);
  const total = Object.values(reporte.perfiles).reduce((s, p) => s + p.funciones.filter(f => f.tocado).length, 0);
  console.log(`Recorrido: ${total} toques en PC y celular · ${fallos} con falla`);
  for (const [n, p] of Object.entries(reporte.perfiles)) {
    p.errores_al_abrir.forEach(e => console.log(`✗ [${n}] al abrir: ${e}`));
    p.funciones.filter(f => f.resultado.startsWith('✗')).forEach(f => console.log(`✗ [${n}] ${f.ruta}: ${f.resultado}`));
  }
  console.log('Mapa: ' + base + '.md');
  process.exit(fallos ? 1 : 0);
})();
