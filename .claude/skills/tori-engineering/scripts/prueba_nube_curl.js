/**
 * prueba_nube_curl.js — Transporte CURL de la nube (v5.111), el que usa TORI dentro de la app de
 * escritorio de Claude (la CSP del artefacto bloquea fetch a otros hosts).
 * Levanta el Supabase simulado como servidor HTTP REAL y le da a TORI un `desktop` falso cuyo
 * childProcess.exec / fs / os son los de Node en ESTA máquina: el comando curl que arma TORI corre de
 * verdad en cmd.exe (mismo intérprete que la app) contra el servidor local.
 *   1. Oficina (sin fetch) → login + sube todo por curl.   2. Consulta (sin fetch) → baja todo por curl.
 *   3. Nombres con ñ, comillas, &, % y chino sobreviven el viaje (van en archivos JSON, nunca en la URL).
 * Solo Windows (curl.exe + cmd.exe). Uso: node prueba_nube_curl.js [dir_bloques]
 */
'use strict';
const path = require('path');
const fs = require('fs');
const os = require('os');
const cp = require('child_process');
const { crearEntorno } = require('./entorno_tori');
const { crearNubeFalsa, CLAVE_OK } = require('./nube_falsa');

let ok = true, n = 0;
function check(cond, msg) { n++; console.log((cond ? '✔ ' : '✘ ') + msg); if (!cond) ok = false; }

function desktopFalso(registro) {
  return {
    fs: {
      mkdir: (p, o) => fs.promises.mkdir(p, o),
      writeFile: (p, d) => fs.promises.writeFile(p, d, 'utf8'),
      readFile: (p) => fs.promises.readFile(p, 'utf8'),
      rm: (p, o) => fs.promises.rm(p, o),
    },
    os: { tmpdir: async () => os.tmpdir(), platform: async () => process.platform },
    childProcess: {
      exec: (cmd, opts) => new Promise((res) => {
        registro.push(cmd);
        cp.exec(cmd, { timeout: (opts && opts.timeout) || 60000, windowsHide: true, maxBuffer: 50 * 1024 * 1024 }, (err, stdout, stderr) => {
          res({ stdout: String(stdout || ''), stderr: String(stderr || ''), code: err ? (err.code || 1) : 0, signal: null, truncated: false });
        });
      }),
    },
  };
}
async function bootear(dirBloques, url, rol, registro) {
  const env = crearEntorno();
  env.ctx.__nubeSinAuto = true; env.ctx.__nubeSinRecarga = true;
  env.ctx.fetch = undefined;                                   // como en el artefacto: fetch no sirve
  env.ctx.claude = { use: async (nombre) => nombre === 'desktop' ? desktopFalso(registro) : null };
  env.localStorage.setItem('tori_nube_cfg_v1', JSON.stringify({ url, anonKey: 'sb_publishable_prueba', email: 'andres@prueba.com', rol }));
  env.cargarBloque(path.join(dirBloques, 'bloque_0.js'));
  env.cargarBloque(path.join(dirBloques, 'bloque_3.js'));
  await env.esperar(400);
  env.ctx.window._toriDatosListos = true;
  env.idb._dbs.PragaPI2 = { stores: { catalogo: { keyPath: 'ref', data: new Map() }, meta: { keyPath: null, data: new Map() } } };
  env.ctx.renderLiqScreen = () => {};
  return env;
}

async function main() {
  if (process.platform !== 'win32') { console.log('· prueba_nube_curl: solo aplica en Windows (curl.exe + cmd.exe) — omitida'); process.exit(0); }
  const dirBloques = process.argv[2] || '/tmp/tori_bloques';
  const nube = crearNubeFalsa();
  const { srv, url } = await nube.servir();
  const comandos = [];
  try {
    const A = await bootear(dirBloques, url, 'oficina', comandos);
    const NOMBRE_RARO = 'Factura ñ 100% & "cómo" 发票 2026';
    A.ctx.TORI.facturas = [
      { name: NOMBRE_RARO, loaded: '2026-01-10T08:00:00.000Z', params: { yd: 7.1, dp: 4100 }, meta: { proveedor: 'A CO., LTD', invoiceNo: 'INV-9' },
        rows: [{ CAJA: '1', ARTICULO: '210-102', DESCRIPCION: 'BOLSO "DAMA" & CUERO 50%', CANTIDAD_TOTAL: 10, PRECIO: 1, PRECIO_TOTAL: 10, TOTAL_CBM: 0.1, FOTO: 'data:image/jpeg;base64,/9j/FOTOPRUEBA_X==' }] },
    ];
    A.ctx.TORI.params = Object.assign({}, A.ctx.TORI.params, { yd: 7.1 });
    A.localStorage.setItem('praga_china_db_v1', JSON.stringify({ 'PG0001': { descCn: '浴帘', proveedor: 'YUGIN' } }));
    await A.ctx.nubeLogin('andres@prueba.com', CLAVE_OK);
    check(!!A.localStorage.getItem('tori_nube_sesion_v1') && comandos.length >= 1 && /curl\.exe/.test(comandos[0]), '1: login por curl.exe (cmd.exe real) → sesión guardada');
    const r = await A.ctx.nubeSincronizar('curl-A');
    check(r.subidas >= 3 && r.bajadas === 0, `2: la oficina subió ${r.subidas} filas por curl`);
    check(!!nube.filas['fac:' + NOMBRE_RARO] && nube.filas['fac:' + NOMBRE_RARO].datos.rows[0].DESCRIPCION === 'BOLSO "DAMA" & CUERO 50%', '3: nombre y textos con ñ, %, &, comillas y chino llegaron intactos (viajan en archivo JSON)');
    check(!nube.todo().includes('FOTOPRUEBA') && nube.filas['fac:' + NOMBRE_RARO].datos.rows[0]._fotoOficina === true, '4: sin fotos en la nube, fila marcada');
    check(comandos.every(c => /-D "[^"]+" -o "[^"]+"/.test(c) && !/%/.test(c.replace(/--data-binary "@[^"]+"/, ''))), '5: cada comando curl escribe respuesta y encabezados a archivo y no lleva % (cmd.exe los expandiría)');
    const B = await bootear(dirBloques, url, 'online', comandos);
    B.localStorage.setItem('tori_nube_sesion_v1', A.localStorage.getItem('tori_nube_sesion_v1'));
    const r2 = await B.ctx.nubeSincronizar('curl-B');
    const f = B.ctx.TORI.facturas[0];
    check(B.ctx.TORI.facturas.length === 1 && f.name === NOMBRE_RARO && f.rows[0].FOTO === B.ctx.NUBE_FOTO_OFICINA, `6: la consulta bajó ${r2.bajadas} filas por curl; la factura llega con recuadro gris`);
    check(JSON.parse(B.localStorage.getItem('praga_china_db_v1'))['PG0001'].descCn === '浴帘' && B.ctx.TORI.params.yd === 7.1, '7: secciones (Datos China, params) aplicadas en la consulta');
    const tmp = path.join(os.tmpdir(), 'tori_nube');
    const sobrantes = fs.existsSync(tmp) ? fs.readdirSync(tmp) : [];
    check(sobrantes.length === 0, '8: los archivos temporales de curl se limpiaron (' + sobrantes.length + ' sobrantes)');
  } finally { srv.close(); }
  console.log(ok ? `\n★ NUBE · TRANSPORTE CURL: PASARON ${n}/${n}` : `\n★ NUBE · TRANSPORTE CURL: FALLARON`);
  process.exit(ok ? 0 : 1);
}
main().catch(e => { console.error('ERROR FATAL:', e); process.exit(1); });
