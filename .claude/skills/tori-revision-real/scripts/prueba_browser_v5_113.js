const { chromium } = require('/home/claude/lib/node_modules/playwright-core');
(async()=>{
  const br = await chromium.launch({executablePath:'/opt/pw-browsers/chromium-1194/chrome-linux/chrome'});
  for (const [v,w] of [['112',1440],['113',1440],['113',390]]) {
    const pg = await br.newPage({viewport:{width:w,height:880}});
    const errs=[]; pg.on('pageerror',e=>errs.push(e.message));
    await pg.goto('file:///home/user/impraga-/TORI_Praga_v5_'+v+'.html'); await pg.waitForTimeout(2500);
    await pg.evaluate(()=>{ window.__nubeEsOnline=()=>true; _nubeAplicarModo(); });
    await pg.waitForTimeout(400);
    const r = await pg.evaluate(()=>{
      const b=document.getElementById('nubeBannerOnline').getBoundingClientRect();
      const t=document.querySelector('.main > .topbar').getBoundingClientRect();
      const s=document.querySelector('.screen.active').getBoundingClientRect();
      const brand=document.querySelector('.brand').getBoundingClientRect();
      return {banner:[b.top,b.bottom,b.left], topbarBottom:t.bottom, screenTop:s.top, screenBottom:s.bottom, vh:innerHeight,
        tapaContenido: b.bottom > s.top+1, tapaBarra: b.top < t.bottom-1, tapaMenu: b.left < brand.right-1 && w>800};
      function w(){} 
    });
    r.tapaMenu = r.banner[2] < 200 && w>800;
    console.log('v5.'+v, w+'px', JSON.stringify(r), 'errores:', errs.length);
    await pg.screenshot({path:`v${v}_${w}.png`});
    // quitar modo consulta: debe desaparecer
    await pg.evaluate(()=>{ window.__nubeEsOnline=()=>false; _nubeAplicarModo(); });
    console.log('   al salir de consulta, banner existe:', await pg.evaluate(()=>!!document.getElementById('nubeBannerOnline')));
    await pg.close();
  }
  await br.close();
})();
