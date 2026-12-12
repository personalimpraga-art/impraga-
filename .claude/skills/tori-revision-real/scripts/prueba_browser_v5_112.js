// prueba_browser_v5_112.js HTML — 🔧 destapado + menú cajón en celular. Correr con v5_111 para ver el ANTES.
const { chromium, devices } = require('/opt/node22/lib/node_modules/playwright');
const path = require('path'); const HTML = path.resolve(process.argv[2]);
const VENDOR = '/home/user/impraga-/desktop/vendor/';
let ok = 0, mal = 0; const chk = (c, m) => { c ? ok++ : mal++; console.log((c ? '✔ ' : '✘ ') + m); };
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' });
  for (const [nom, perfil] of [['PC', { viewport: { width: 1366, height: 800 } }], ['Celular', devices['Pixel 7']]]) {
    const ctx = await b.newContext({ ...perfil, timezoneId: 'America/Bogota' });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.route('**/*', r => { const u = r.request().url();
      if (u.includes('xlsx.full.min.js')) return r.fulfill({ path: VENDOR + 'xlsx.full.min.js', contentType: 'application/javascript' });
      if (u.startsWith('file:') || u.startsWith('data:') || u.startsWith('blob:')) return r.continue(); return r.abort(); });
    await p.goto('file://' + HTML); await p.waitForTimeout(1500);
    // 1. 🔧 se puede tocar y abre el panel
    let tocado = true; try { await p.locator('#diagBtn').click({ timeout: 2000 }); } catch (e) { tocado = false; }
    chk(tocado, `[${nom}] el botón 🔧 se puede tocar (no lo tapa el 🩺)`);
    if (tocado) { await p.waitForTimeout(300); chk(await p.evaluate(() => /No hay errores|DIAGN/.test(document.body.innerText)), `[${nom}] el 🔧 responde (aviso de diagnóstico visible)`); }
    const r = await p.evaluate(() => { const a = document.getElementById('diagBtn').getBoundingClientRect(); return { x: a.x, y: a.y, w: a.width, vw: innerWidth, vh: innerHeight }; });
    chk(r.x >= 0 && r.x + r.w <= r.vw && r.y + r.w <= r.vh, `[${nom}] 🔧 dentro de la pantalla`);
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    chk(!errs.some(e => /closeLiqAllFacs/.test(e)), `[${nom}] presionar Escape no deja error`);
    const sb = await p.evaluate(() => { const s = document.querySelector('.sidebar').getBoundingClientRect(); const m = document.querySelector('.main').getBoundingClientRect(); return { sx: s.x + s.width, mw: m.width, vw: innerWidth, btn: document.querySelector('.menu-btn') ? getComputedStyle(document.querySelector('.menu-btn')).display : 'no existe' }; });
    if (nom === 'PC') {
      chk(sb.sx > 0 && sb.btn === 'none', '[PC] menú lateral fijo como siempre, sin ☰');
      await p.locator('.nav-item[data-screen="liq"]').click(); await p.waitForTimeout(300);
      chk(await p.evaluate(() => document.getElementById('screen-liq')?.classList.contains('active')), '[PC] Liquidador abre desde el menú');
    } else {
      chk(sb.sx <= 1 && sb.mw >= sb.vw - 2, '[Celular] el contenido usa todo el ancho (menú escondido)');
      try { await p.locator('.menu-btn').click({ timeout: 2000 }); } catch (e) {} await p.waitForTimeout(350);
      chk(await p.evaluate(() => document.querySelector('.sidebar').getBoundingClientRect().x >= -1), '[Celular] ☰ abre el menú');
      try { await p.locator('.nav-item[data-screen="liq"]').click({ timeout: 2000 }); } catch (e) {} await p.waitForTimeout(400);
      chk(await p.evaluate(() => document.getElementById('screen-liq')?.classList.contains('active')), '[Celular] tocar Liquidador abre el Liquidador');
      chk(await p.evaluate(() => document.querySelector('.sidebar').getBoundingClientRect().right <= 1), '[Celular] el menú se cierra solo al elegir');
      try { await p.locator('.menu-btn').click({ timeout: 2000 }); } catch (e) {} await p.waitForTimeout(350);
      await p.mouse.click(sb.vw - 20, 300); await p.waitForTimeout(350);
      chk(await p.evaluate(() => document.querySelector('.sidebar').getBoundingClientRect().right <= 1), '[Celular] tocar afuera cierra el menú');
    }
    const de = await p.evaluate(() => (window.TORI && TORI.diagErrors) || 0);
    chk(errs.length === 0 && de === 0, `[${nom}] 0 errores de página y panel de diagnóstico en 0 ${errs.join(' | ')}`);
    await ctx.close();
  }
  await b.close(); console.log(`\n${ok} bien · ${mal} mal`); process.exit(mal ? 1 : 0);
})();
