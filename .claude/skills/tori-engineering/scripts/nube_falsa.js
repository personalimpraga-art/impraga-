/**
 * nube_falsa.js — Supabase SIMULADO en memoria para las pruebas de la nube (v5.111).
 * Implementa exactamente los 4 endpoints que usa TORI:
 *   POST /auth/v1/token?grant_type=password|refresh_token
 *   GET  /rest/v1/tori_nube?select=…                (índice sin datos)
 *   POST /rest/v1/rpc/tori_nube_leer  {p_claves}     (filas con datos)
 *   POST /rest/v1/tori_nube?select=clave,updated_at  (upsert por clave, Prefer merge-duplicates)
 * Se puede usar como `fetch` falso dentro del entorno vm o detrás de un servidor http real.
 */
'use strict';
const CLAVE_OK = 'clave-prueba';

function crearNubeFalsa() {
  const filas = {};           // clave → fila completa (con datos)
  const log = [];             // {metodo, ruta}
  let seq = 0;
  const ahora = () => new Date(Date.now() + (++seq)).toISOString();
  const sinDatos = (r) => { const { datos, ...resto } = r; return resto; };

  function manejar(metodo, url, headers, body) {
    const h = {}; Object.keys(headers || {}).forEach(k => { h[k.toLowerCase()] = headers[k]; });
    const u = new URL(url, 'http://falsa.local');
    const ruta = u.pathname;
    log.push({ metodo, ruta, query: u.search, bytes: body ? String(body).length : 0 });
    if (!h.apikey) return [401, JSON.stringify({ message: 'No API key found in request' })];
    if (ruta === '/auth/v1/token' && metodo === 'POST') {
      const b = JSON.parse(body || '{}');
      const grant = u.searchParams.get('grant_type');
      if (grant === 'password') {
        if (!b.email || b.password !== CLAVE_OK) return [400, JSON.stringify({ error: 'invalid_grant', error_description: 'Invalid login credentials' })];
        return [200, JSON.stringify({ access_token: 'tok-' + b.email, refresh_token: 'ref-' + b.email, expires_in: 3600, token_type: 'bearer', user: { id: 'u-1', email: b.email } })];
      }
      if (grant === 'refresh_token') {
        if (!/^ref-/.test(b.refresh_token || '')) return [400, JSON.stringify({ error: 'invalid_grant', error_description: 'Invalid Refresh Token' })];
        return [200, JSON.stringify({ access_token: 'tok-refrescado', refresh_token: b.refresh_token, expires_in: 3600, token_type: 'bearer', user: { id: 'u-1', email: b.refresh_token.slice(4) } })];
      }
      return [400, JSON.stringify({ error: 'unsupported_grant_type' })];
    }
    const auth = h.authorization || '';
    if (!/^Bearer tok-/.test(auth)) return [401, JSON.stringify({ message: 'JWT expired' })];
    if (ruta === '/rest/v1/tori_nube' && metodo === 'GET') {
      return [200, JSON.stringify(Object.values(filas).map(sinDatos).sort((a, b) => a.clave.localeCompare(b.clave)))];
    }
    if (ruta === '/rest/v1/rpc/tori_nube_leer' && metodo === 'POST') {
      const b = JSON.parse(body || '{}');
      return [200, JSON.stringify((b.p_claves || []).filter(k => filas[k]).map(k => filas[k]))];
    }
    if (ruta === '/rest/v1/tori_nube' && metodo === 'POST') {
      const arr = JSON.parse(body || '[]');
      const out = [];
      for (const f of (Array.isArray(arr) ? arr : [arr])) {
        if (!f.clave || !f.tipo || typeof f.hash !== 'string') return [400, JSON.stringify({ message: 'fila inválida' })];
        filas[f.clave] = Object.assign({}, f, { owner: 'u-1', updated_at: ahora() });
        out.push({ clave: f.clave, updated_at: filas[f.clave].updated_at });
      }
      return [201, JSON.stringify(out)];
    }
    return [404, JSON.stringify({ message: 'ruta no simulada: ' + metodo + ' ' + ruta })];
  }

  const nube = {
    filas, log, manejar,
    /** fetch falso para el entorno vm */
    fetch(url, init) {
      init = init || {};
      try {
        const [status, texto] = manejar(init.method || 'GET', String(url), init.headers || {}, init.body);
        return Promise.resolve({ status, ok: status < 300, text: async () => texto, json: async () => JSON.parse(texto) });
      } catch (e) { return Promise.reject(e); }
    },
    /** servidor http real (por si hace falta probar contra red de verdad) */
    servir() {
      const http = require('http');
      return new Promise((res) => {
        const srv = http.createServer((req, resp) => {
          let cuerpo = '';
          req.on('data', d => { cuerpo += d; });
          req.on('end', () => {
            const [status, texto] = manejar(req.method, 'http://falsa.local' + req.url, req.headers, cuerpo);
            resp.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
            resp.end(texto);
          });
        });
        srv.listen(0, '127.0.0.1', () => res({ srv, url: 'http://127.0.0.1:' + srv.address().port }));
      });
    },
    todo() { return JSON.stringify(filas); },
  };
  return nube;
}

module.exports = { crearNubeFalsa, CLAVE_OK };
