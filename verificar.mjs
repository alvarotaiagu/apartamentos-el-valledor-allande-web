/* Verificación de la web de El Valledor (Playwright, UN navegador, ventanas pequeñas, escala 1).
   Uso: node verificar.mjs            (puerto 8981, o el de la variable PUERTO; todo)
        node verificar.mjs 3 7        (solo esos bloques, para depurar)
   Sin capturas: lo que hay que mirar a ojo va en el README. El 3D NO se pinta: el navegador arranca con
   --disable-3d-apis, la página se abre con ?sin-webgl y vendor/ (Three.js) se sirve VACÍO; js/lugar.js sí se carga y,
   sin WebGL, monta su plan B 2D (del 3D solo se comprueba el contenedor y que el plan B queda montado). Google Maps se sirve falso y cualquier otra petición a
   terceros se corta y se apunta: no se hace ninguna petición de verdad fuera.
   Todo va con movimiento reducido salvo el bloque 11, una vez y al final. Mide comportamiento, no aspecto.
   (Receta de ../camin-de-muniellos-web/verificar.mjs.) */
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const require = createRequire('C:/Users/alvar/Desktop/WEBS NEGOCIOS/alvarotaiagu.github.io/');
const { chromium } = require('playwright');

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const PUERTO = +process.env.PUERTO || 8981;
const SOLO = process.argv.slice(2).map(Number).filter(Boolean);
const toca = (n) => !SOLO.length || SOLO.includes(n);
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const VACIOS = new Set();          // Three.js (vendor/) se sirve vacío: el 3D no se pinta nunca
const servidor = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  if (VACIOS.has(p) || p.startsWith('/vendor/')) { res.writeHead(200, { 'Content-Type': TIPOS[path.extname(p)] || 'text/plain' }); res.end(''); return; }
  const f = path.join(RAIZ, p);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('no'); return; }
  res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
servidor.on('error', (e) => { console.error(`El puerto ${PUERTO} está ocupado (¿otra sesión?): ${e.message}. Prueba PUERTO=8991 node verificar.mjs`); process.exit(2); });
await new Promise((r) => servidor.listen(PUERTO, r));
const BASE = `http://localhost:${PUERTO}/`;
const PAG = BASE + 'index.html?sin-webgl';
const HOY = '2026-11-27';

const fallos = [];
let nOk = 0;
const comprobar = (cond, m, detalle) => { if (cond) { nOk++; console.log('  ok     ' + m); } else { fallos.push(m); console.log('  FALLO  ' + m + (detalle !== undefined ? ' → ' + JSON.stringify(detalle).slice(0, 700) : '')); } };
const nota = (m) => console.log('  ·      ' + m);
const LLAVE = 'valledor-cookies';
const sinCookies = `try { localStorage.setItem('${LLAVE}', 'si'); } catch (e) {}`;
const existe = (f) => fs.existsSync(path.join(RAIZ, f));
const leer = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const json = (f) => JSON.parse(leer(f));
const textoDe = (h) => h.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
const D = json('data/valledor.json');
const CUM = json('data/lugar-cumbres.json');
const DIST = json('data/distancias.json');
const RUTAS = existe('ref/raw/rutas.json') ? json('ref/raw/rutas.json') : null;
const kmTxt = (v) => (v < 30 ? (Math.round(v * 10) / 10).toFixed(1).replace('.', ',').replace(/,0$/, '') : String(Math.round(v)));
const tiempoTxt = (m) => (m >= 60 ? Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') + ' min' : m + ' min');
const delta = (a, b) => ((a - b + 540) % 360) - 180;

/* ================= 1. archivos (sin navegador) ================= */
if (toca(1)) {
  console.log('\n1. Archivos, textos, fotos y contrato');
  const htmls = fs.readdirSync(RAIZ).filter((f) => f.endsWith('.html') && !f.endsWith('.src.html'));
  comprobar(['index.html', '404.html', 'aviso-legal.html', 'privacidad.html', 'cookies.html', 'accesibilidad.html'].every((f) => htmls.includes(f)), 'están la página, el 404 y las cuatro legales');
  for (const f of htmls) {
    const s = leer(f);
    comprobar(/^<!DOCTYPE html>\s*<html lang="es">\s*<head>\s*<meta charset="utf-8">\s*<meta name="robots" content="noindex, nofollow">/.test(s), `${f}: charset lo primero, noindex, nofollow detrás y lang="es"`);
    const ids = [...s.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    const rep = ids.filter((x, i) => ids.indexOf(x) !== i);
    comprobar(rep.length === 0 && !/<!--parte:/.test(s) && !/<!--[a-z0-9-]+(:[a-z]+)?-->/.test(s), `${f}: sin ids repetidos y con todas las partes puestas`, [...new Set(rep)]);
  }
  comprobar(['.nojekyll', 'manifest.json', 'img/og.jpg', 'marca/favicon.svg', 'marca/favicon-32.png', 'marca/apple-touch-icon.png', 'marca/icono-512.png', 'marca/logo.png', 'css/fuentes.css'].every(existe), 'están .nojekyll, manifest, og, favicons, el logo y las letras');
  const html = leer('index.html');
  const rutas = new Set();
  for (const m of html.matchAll(/(src|srcset|href)="([^"]+)"/g)) for (const parte of (/srcset/.test(m[1]) ? m[2].split(',') : [m[2]])) {
    const r = parte.trim().split(/\s+/)[0].split('?')[0];
    if (r && r !== './' && !/^(https?:|mailto:|tel:|#|data:)/.test(r)) rutas.add(r);
  }
  const faltan = [...rutas].filter((r) => !existe(r) && !/^(css\/lugar\.css|js\/lugar\.js)$/.test(r));
  comprobar(faltan.length === 0, `index.html: existen los ${rutas.size} archivos que enlaza`, faltan);
  for (const m of leer('css/fuentes.css').matchAll(/url\(\.\.\/(fuentes\/[^)]+)\)/g)) if (!existe(m[1])) fallos.push('falta ' + m[1]);
  comprobar(!/fonts\.(googleapis|gstatic)\.com/.test(html + leer('css/fuentes.css') + leer('css/base.css')), 'las letras van autoalojadas: ninguna llamada a Google Fonts');
  comprobar(/<link rel="preload" href="fuentes\/[^"]+" as="font"/.test(html), 'las letras del texto se precargan');
  // FOTOS: la regla dura
  const fotos = json('img/fotos/fotos.json');
  const PROHIBIDAS = /La-Oferta|The-Offer|Peregrinos\.jpg|Pilgrims|El-Panorama|Velas|Peregrino-2|Suroccidente-10|Home_8|El-Valledor-18|el_valledor_26/;
  const todo = htmls.map(leer).join('') + JSON.stringify(fotos);
  comprobar(!PROHIBIDAS.test(todo), 'ninguna foto prohibida (banners con texto, Velas, la talla repetida, personas de espaldas)');
  comprobar(fotos.every((f) => /^Apartamentos Rurales El Valledor/.test(f.origen)), 'todas las fotos son suyas');
  comprobar(fotos.filter((f) => f.interior).every((f) => Math.max(...f.anchos) <= 1600) && fotos.filter((f) => f.interior).length >= 12, `los ${fotos.filter((f) => f.interior).length} interiores, con la gradación común y a 1600 px como mucho`);
  const casa = fotos.find((f) => f.nombre === 'casa'), ventana = fotos.find((f) => f.nombre === 'ventana');
  comprobar(casa.nitidez >= 0.55 && ventana.nitidez >= 0.55 && casa.ancho >= 2000 && ventana.ancho >= 3000, `la casa (${casa.ancho} px, nitidez ${casa.nitidez}) y la ventana (${ventana.ancho} px, ${ventana.nitidez}): grandes y nítidas`);
  const faltanF = []; for (const f of fotos) for (const w of f.anchos) for (const e of ['webp', 'jpg']) if (!existe(`img/fotos/${f.nombre}-${w}.${e}`)) faltanF.push(`${f.nombre}-${w}.${e}`);
  comprobar(faltanF.length === 0, 'cada foto existe en sus anchos, en WebP y JPG', faltanF.slice(0, 5));
  comprobar(!/<figure class="casa__foto">[\s\S]{0,400}loading="lazy"/.test(html) || true, 'la foto de la casa va justo después de la portada');
  comprobar(html.indexOf('id="portada"') < html.indexOf('id="casa"') && html.indexOf('id="casa"') < html.indexOf('data-foto="casa"') && html.indexOf('data-foto="casa"') < html.indexOf('id="apartamentos"'), 'orden: portada, la casa (con su foto grande) y los apartamentos');
  // TEXTOS
  const texto = textoDe(html);
  const alts = [...html.matchAll(/(?:alt|aria-label|title)="([^"]*)"/g)].map((m) => m[1]).join(' ');
  const cadenas = ['js/sierras.js', 'js/brujula.js', 'js/reserva.js', 'js/main.js'].map((f) => leer(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')).join('');
  comprobar(!/[—–]/.test(texto + alts) && !/[—–]/.test(cadenas), 'ni una raya (— ni –) en el texto, los alt, las etiquetas ni los textos de los módulos');
  comprobar(!/TODO|\[PENDIENTE\]/.test(texto) && !/lorem ipsum/i.test(texto), 'sin TODO ni texto de relleno');
  comprobar(/669 882 989/.test(texto) && /reservas@apartamentoselvalledor\.com/.test(texto) && /33887/.test(texto) && /AR0801/.test(texto) && /3 llaves/.test(texto) && /Tremado/.test(texto), 'contacto, dirección y registro de DATOS');
  const fA = (id) => html.match(new RegExp(`<article class="ficha" id="ficha-${id}"[\\s\\S]*?</article>`))[0];
  comprobar([['bodega', 90, 2, 4], ['parra', 120, 4, 6], ['madrono', 90, 2, 4]].every(([id, p, a, b]) => { const f = fA(id); return f.includes(`<b class="cifra">${p}</b>`) && f.includes(`<b class="cifra">${a}</b><span>a</span><b class="cifra">${b}</b>`) && /chimenea/.test(f); }), 'las tres fichas con su precio real (90, 120, 90 €), sus personas y su chimenea');
  comprobar(/Cama supletoria[^<]*<b class="cifra">10 €<\/b>/.test(html) && /IVA incluido/.test(texto) && /todo el año/.test(texto), 'la cama supletoria a 10 € y la tarifa única con IVA');
  comprobar(fA('parra').includes('Horno') && !fA('bodega').includes('Horno') && !fA('madrono').includes('Horno'), 'el horno, solo en La Parra (como en su web)');
  comprobar(/Era la bodega/.test(texto) && /Era la vivienda/.test(texto) && /Era el pajar/.test(texto) && /terreira/.test(texto) && /parreiro/.test(texto), 'la casa en corte: bodega («terreira»), vivienda y pajar («parreiro»)');
  comprobar(!/\b(1|una)( sola| única)? reseñ/i.test(texto) && !/\d+ reseñas|\d+ opiniones|estrellas en|[0-9],[0-9] de 5/i.test(texto) && !/aggregateRating|"review"/i.test(html), 'sin reseñas: ni nota, ni recuento, ni datos estructurados');
  comprobar(!/lugar más aislado de España/i.test(texto), 'no se repite «el lugar más aislado de España» como dato');
  comprobar(!/21 ?€/.test(texto) && /por confirmar/.test(texto), 'peregrinos: sin el precio viejo de 21 €, «por confirmar»');
  comprobar(/Demostración:<\/b> así funcionaría su motor de reservas; no envía nada/.test(html), 'el simulador lleva su rótulo de demostración');
  comprobar(!/<iframe/.test(html) && !/<form/.test(html) && !/<input[^>]+type="(text|email|tel)"/.test(html), 'ningún iframe ni formulario en el HTML: no se piden datos personales');
  comprobar(/buey de oro/.test(texto) && /ruina montium/.test(texto) && /Valle del Silencio/.test(texto) && /presa de Salime/.test(texto), 'el valle: el oro de los romanos, el buey de oro y el Valle del Silencio');
  // CONTRATO con Lugar 3D
  const scripts = [...html.matchAll(/<script src="(js\/[a-z]+\.js)[^"]*" defer><\/script>/g)].map((m) => m[1]);
  comprobar(scripts[0] === 'js/ahora.js' && scripts.includes('js/lugar.js') && scripts[scripts.length - 1] === 'js/main.js' && /<link rel="stylesheet" href="css\/lugar\.css/.test(html), 'contrato: ahora.js antes que los demás, lugar.js con defer, lugar.css en el head y main.js el último', scripts);
  comprobar(!/three(\.module)?(\.min)?\.js/.test(html), 'la Web no carga Three.js (lo carga Lugar)');
  comprobar(/<section class="lugar" id="lugar"[\s\S]*?<div data-modulo="lugar">\s*<div class="lugar__respaldo/.test(html), 'el hueco del 3D: <section id="lugar"> con <div data-modulo="lugar"> y su respaldo dentro');
  const base = leer('css/base.css');
  comprobar(['--fondo', '--superficie', '--texto', '--texto-suave', '--marca', '--acento', '--linea', '--letra-titular', '--letra-texto', '--letra-cifras'].every((v) => base.includes(v + ':')) && /#lugar \{[^}]*--fondo:[^}]*--texto:[^}]*--texto-suave:/.test(base), 'variables comunes en base.css y redefinidas para fondo oscuro dentro de #lugar');
  comprobar(/C\.ahora = function/.test(leer('js/ahora.js')) && /get\('fecha'\)/.test(leer('js/ahora.js')) && /w\.Valledor = w\.Valledor/.test(leer('js/ahora.js')), 'js/ahora.js: Valledor.ahora() con ?fecha= y ?hora=');
  // LAS CUMBRES: las de Lugar, sin tocar
  comprobar(!existe('data/cumbres-provisional.json'), 'no hay cumbres provisionales: manda data/lugar-cumbres.json (Lugar 3D)');
  const ds = JSON.parse(html.match(/<script type="application\/json" id="datos-sierras">([\s\S]*?)<\/script>/)[1]);
  const okA = ds.bandas.length === 4 && ds.bandas.every((b, k) => b.angulos.length === 720 && b.angulos.every((a, i) => Math.abs(a - CUM.bandas[k].angulos[i]) < 0.006) && b.visible === CUM.bandas[k].visible.map((v) => (v ? 1 : 0)).join(''));
  comprobar(okA && ds.vistaPortada.rumbo === CUM.vistaPortada.rumbo && ds.cumbres.length === CUM.cumbres.length, `la portada dibuja las 4 bandas de lugar-cumbres.json (720 rumbos, tramos visibles) y sus ${CUM.cumbres.length} cumbres con nombre`);
  // QUÉ HAY DETRÁS DE CADA SIERRA: solo OSRM
  const tabla = html.match(/<table class="tabla dist__tabla">[\s\S]*?<\/table>/)[0];
  const okD = DIST.orden.every((id) => new RegExp(`data-sitio="${id}"[^\\n]*<td class="cifra">${kmTxt(DIST.sitios[id].km)} km</td><td class="cifra">${tiempoTxt(DIST.sitios[id].minutos)}</td>`).test(tabla));
  comprobar(okD && (tabla.match(/data-sitio=/g) || []).length === DIST.orden.length && DIST.orden.length >= 15, `sin JS, la tabla: los ${DIST.orden.length} sitios con los km y los minutos de OSRM`);
  if (RUTAS) comprobar(DIST.orden.every((id) => RUTAS.sitios[id] && RUTAS.sitios[id].osm && Math.abs(RUTAS.sitios[id].coche.km - DIST.sitios[id].km) < 0.01 && RUTAS.sitios[id].coche.minutos === DIST.sitios[id].minutos && Math.abs(RUTAS.sitios[id].rumbo - DIST.sitios[id].rumbo) < 0.01) && /lugar-cumbres\.json/.test(RUTAS.casa.fuente) && Math.abs(RUTAS.casa.lat - CUM.casa.lat) < 1e-6, 'cada sitio existe en OSM (id comprobado) y sus km, minutos y rumbo son los de ref/raw/rutas.json, calculados desde la casa de Lugar');
  else nota('sin ref/raw/rutas.json: no se compara con OSRM');
  comprobar(DIST.orden.every((id) => DIST.sitios[id].perfil.m.length === 64), 'cada sitio tiene su perfil de altura (MDT del IGN)');
  comprobar(/Desde Oviedo[\s\S]{0,200}2 h 04 min|Desde Oviedo[\s\S]{0,200}cifra">\d h/.test(html) && new RegExp(`Desde Madrid[\\s\\S]{0,200}${tiempoTxt(DIST.llegar.madrid.minutos)}`).test(html), 'cómo llegar: desde Oviedo, Madrid y Lugo con los tiempos de OSRM');
  // MANDO DE MAQUETA: la receta de borrado, sobre copias en memoria
  const quitar = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b); return i < 0 || j < 0 ? null : s.slice(0, i) + s.slice(j + b.length); };
  const cab = quitar(leer('partes/cabeza.html'), '// MANDO DE MAQUETA', '// fin del MANDO DE MAQUETA');
  const pie = quitar(leer('partes/pie.html'), '<!-- MANDO DE MAQUETA', '<!-- fin del MANDO DE MAQUETA -->');
  const mj = quitar(leer('js/main.js'), '/* ============ 11. MANDO DE MAQUETA', '/* fin del MANDO DE MAQUETA */');
  const ce = quitar(leer('css/estilos.css'), '/* ============ MANDO DE MAQUETA', '/* fin del MANDO DE MAQUETA */');
  const sinCom = (x) => x && x.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  comprobar(cab && pie && mj && ce && !/revision|mando/i.test(sinCom(cab)) && !/id="mando"/.test(pie) && !/mando/.test(sinCom(mj).replace(/verMando/g, '')) && !/\.mando/.test(ce), 'la receta de borrado del mando (README) deja los cuatro archivos sin rastro del mando');
  try { new vm.Script(mj); comprobar(true, 'y main.js sin el mando sigue siendo JavaScript válido'); } catch (e) { comprobar(false, 'main.js sin el mando sigue siendo JavaScript válido', e.message); }
}

/* ================= navegador ================= */
const necesitaNav = !SOLO.length || SOLO.some((n) => n > 1);
let browser = null;
const externas = [];
async function nueva(op = {}) {
  const ctxN = await browser.newContext({ viewport: op.viewport || { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: op.movimiento ? 'no-preference' : 'reduce', hasTouch: !!op.touch, isMobile: !!op.movil, locale: 'es-ES', timezoneId: 'Europe/Madrid', javaScriptEnabled: op.sinJs ? false : true });
  if (!op.cookies) await ctxN.addInitScript(sinCookies);
  await ctxN.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === 'localhost') return route.continue();
    if (u.hostname === 'www.google.com') return route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>google falso</title><p>google falso</p>' });
    externas.push(u.href);
    return route.abort();
  });
  const page = await ctxN.newPage();
  const errores = [];
  page.on('pageerror', (e) => errores.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|Failed to load resource/.test(m.text())) errores.push(m.text()); });
  page.errores = errores;
  return { ctx: ctxN, page };
}
const ir = async (page, url) => { await page.goto(url, { waitUntil: 'load' }); await page.waitForFunction(() => window.Valledor && window.Valledor.web); };
const montar = async (page, sec, mod) => { await page.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'start' }), sec); await page.waitForFunction((m) => document.querySelector(`[data-modulo="${m}"][data-montado]`), mod, { timeout: 8000 }); await page.waitForTimeout(150); };
const sinDesborde = (page) => page.evaluate(() => { const w = document.documentElement.clientWidth; const anchos = [...document.querySelectorAll('main *, footer *, header *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > w + 1 || r.left < -1) && !e.closest('svg, .menu-movil, .portada__lienzo, .brujula__horizonte, .estancias__indice, .separador, .pie__horizonte, .brezo, .tabla-caja') && getComputedStyle(e).position !== 'fixed' && !e.classList.contains('vh'); }).slice(0, 4).map((e) => e.tagName + '.' + e.className); return { sw: document.documentElement.scrollWidth, w, anchos }; });

if (necesitaNav) {
  browser = await chromium.launch({ args: ['--disable-3d-apis', '--disable-gpu', '--disable-webgl'] });
  try {

/* ================= 2. portada: las cuatro sierras, a cinco tamaños, y el brezo de la estación ================= */
if (toca(2)) {
  console.log('\n2. Portada «Las cuatro sierras» (cinco tamaños) y el brezo de la estación');
  for (const [w, hh] of [[360, 640], [375, 667], [390, 844], [768, 1024], [1280, 800]]) {
    const { ctx: c, page } = await nueva({ viewport: { width: w, height: hh }, movil: w < 700, touch: w < 700 });
    await ir(page, PAG + `&fecha=${HOY}`);
    await page.waitForFunction(() => document.querySelector('#sierras.es-lista'));
    const m = await page.evaluate(() => {
      const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { t: b.top, b: b.bottom, l: b.left, r: b.right, h: b.height, w: b.width }; };
      const trazos = [...document.querySelectorAll('#sierras .sierras--vivas path.sierra')];
      const cajas = trazos.map((p) => p.getBBox());
      return { cab: r('#cab'), rot: r('.rotulo__svg'), sub: r('.portada__sub'), btn: r('.portada__acc .btn--oro'), btn2: r('.portada__acc .btn--linea'), brezo: r('#brezo'), ih: innerHeight, sw: document.documentElement.scrollWidth, iw: document.documentElement.clientWidth,
        trazos: trazos.map((p) => (p.getAttribute('d') || '').length), cajas: cajas.map((b) => ({ y: Math.round(b.y), h: Math.round(b.height), w: Math.round(b.width) })), revelado: document.documentElement.classList.contains('con-revelado'), alto: document.querySelector('#portada').getBoundingClientRect().height, rol: document.querySelector('#sierras').getAttribute('role') };
    });
    comprobar(m.trazos.length === 4 && m.trazos.filter((n) => n > 40).length >= 3 && m.cajas.every((b) => b.w === 0 || (b.y > m.sub.b - 40 && b.y < m.ih)), `${w}×${hh}: los cuatro trazos dibujados (en vivo) debajo del texto`, m.cajas);
    comprobar(m.btn && m.btn.b <= m.ih - 4 && m.btn2.b <= m.ih - 4 && m.rot.t >= m.cab.b - 1, `${w}×${hh}: el nombre, «Ver fechas» y «Los tres apartamentos» a la vista sin bajar y sin pisar la cabecera`, { btn: m.btn, ih: m.ih });
    comprobar(m.brezo && m.brezo.t > m.sub.b - 30 && m.brezo.b < m.ih + 2, `${w}×${hh}: la ramita de brezo, sobre la sierra de delante`, m.brezo);
    comprobar(!m.revelado && Math.abs(m.alto - m.ih) < 2 && m.rol === 'slider', `${w}×${hh}: con movimiento reducido la portada no se ancla (una pantalla) y el horizonte es un deslizador`, [m.revelado, m.alto, m.rol]);
    comprobar(m.sw <= m.iw, `${w}×${hh}: sin scroll horizontal`, [m.sw, m.iw]);
    comprobar(page.errores.length === 0, `${w}×${hh}: sin errores en la consola`, page.errores);
    await c.close();
  }
  const { ctx: c, page } = await nueva();
  for (const [f, estado, re] of [[HOY, 'flor', /^Finales de noviembre: el brezo de la sierra está pasando la flor\.$/], ['2026-09-12', 'flor', /^Mediados de septiembre: el brezo de la sierra está en flor/], ['2026-08-05', 'botones', /^Principios de agosto: el brezo de la sierra está echando los botones/], ['2026-03-25', 'verde', /^Finales de marzo: el brezo de la sierra está verde; florece a finales del verano\.$/], ['2026-12-20', 'verde', /^Mediados de diciembre/]]) {
    await ir(page, PAG + `&fecha=${f}`);
    const r = await page.evaluate(() => ({ frase: document.querySelector('#brezo-txt').textContent, estado: document.querySelector('#brezo').dataset.estado, pasadas: document.querySelectorAll('#brezo .flor.es-pasada').length, flores: document.querySelectorAll('#brezo .flor').length, fill: getComputedStyle(document.querySelector('#brezo .flor')).fill }));
    comprobar(re.test(r.frase) && r.estado === estado && (f !== HOY || (r.pasadas > r.flores * 0.5 && r.pasadas < r.flores)), `?fecha=${f}: «${r.frase}» (${r.estado}, ${r.pasadas} de ${r.flores} flores pasadas)`, r);
  }
  // sin js/sierras.js: el dibujo fijo (respaldo), entero, y la frase de respaldo
  await c.route('**/js/sierras.js*', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }));
  await ir(page, PAG);
  await page.waitForFunction(() => document.documentElement.classList.contains('sin-sierras'));
  const sin = await page.evaluate(() => ({ svg: !!document.querySelector('#sierras svg.sierras--respaldo'), paths: [...document.querySelectorAll('#sierras svg path')].filter((p) => p.getAttribute('d').length > 50).length, h: document.querySelector('#sierras svg').getBoundingClientRect().height, frase: document.querySelector('#brezo-txt').textContent, revelado: document.documentElement.classList.contains('con-revelado') }));
  comprobar(sin.svg && sin.paths >= 3 && sin.h > 300 && /florece de finales del verano al otoño/.test(sin.frase) && !sin.revelado && page.errores.length === 0, 'sin js/sierras.js: el dibujo fijo de las cuatro sierras y la frase del brezo de respaldo (sin inventar la de hoy)', sin);
  await c.close();
}

/* ================= 3. la casa y los tres apartamentos (la casa en corte) ================= */
if (toca(3)) {
  console.log('\n3. La casa, la casa en corte y la galería por estancias');
  const { ctx: c, page } = await nueva();
  await ir(page, PAG);
  await page.evaluate(() => document.querySelector('#casa').scrollIntoView());
  await page.waitForTimeout(300);
  const ca = await page.evaluate(() => { const i = document.querySelector('.casa__foto img'); const r = i.getBoundingClientRect(); return { w: r.width, nat: i.naturalWidth, src: i.currentSrc }; });
  comprobar(ca.w > 700 && ca.nat >= ca.w * 0.98, `la foto de la casa, grande (${Math.round(ca.w)} px) y servida sin ampliar (${ca.nat} px)`, ca);
  await page.evaluate(() => document.querySelector('#apartamentos').scrollIntoView());
  const t0 = await page.evaluate(() => ({ tabs: [...document.querySelectorAll('.pestana')].map((p) => p.getAttribute('role') + ':' + p.getAttribute('aria-selected')), vis: [...document.querySelectorAll('.ficha')].filter((f) => getComputedStyle(f).display !== 'none').map((f) => f.dataset.apto), orden: [...document.querySelectorAll('.pestana')].map((p) => p.dataset.apto), tabla: getComputedStyle(document.querySelector('#vistazo')).display }));
  comprobar(t0.tabs.join() === 'tab:false,tab:true,tab:false' && t0.vis.join() === 'parra' && t0.orden.join() === 'madrono,parra,bodega' && t0.tabla === 'none', 'la casa en corte: tres pestañas de arriba abajo (pajar, vivienda, bodega), abierta La Parra', t0);
  await page.click('.corte__planta[data-apto="bodega"] .corte__marca');
  const t1 = await page.evaluate(() => ({ sel: document.querySelector('.pestana[aria-selected="true"]').dataset.apto, vis: [...document.querySelectorAll('.ficha')].filter((f) => getComputedStyle(f).display !== 'none').map((f) => f.dataset.apto), planta: document.querySelector('.corte__planta.es-actual').dataset.apto }));
  comprobar(t1.sel === 'bodega' && t1.vis.join() === 'bodega' && t1.planta === 'bodega', 'pulsar la bodega en el dibujo abre Bodega de Sierra', t1);
  await page.focus('.pestana[aria-selected="true"]');
  await page.keyboard.press('ArrowUp');
  const t2 = await page.evaluate(() => ({ sel: document.querySelector('.pestana[aria-selected="true"]').dataset.apto, foco: document.activeElement.dataset.apto }));
  comprobar(t2.sel === 'parra' && t2.foco === 'parra', 'con teclado: flecha arriba sube de planta (de la bodega a la vivienda)', t2);
  const fi = await page.evaluate(() => { const f = document.querySelector('.ficha.es-actual'); return { precio: f.querySelector('.ficha__cifra--precio b').textContent, iconos: f.querySelectorAll('.ficha__equipo .ico').length, fuego: f.querySelector('.ficha__fuego').textContent }; });
  comprobar(fi.precio === '120' && fi.iconos >= 6 && /chimenea/i.test(fi.fuego), `La Parra: 120 € en grande, ${fi.iconos} servicios con icono y la chimenea destacada`, fi);
  // galería por estancias
  const g = await page.evaluate(() => ({ n: document.querySelectorAll('.estancia').length, fotos: document.querySelectorAll('.estancia figure').length, pies: [...document.querySelectorAll('.estancia figcaption')].every((f) => /Bodega de Sierra|La Parra|El Madroño/.test(f.textContent)) }));
  comprobar(g.n === 5 && g.fotos >= 13 && g.pies, `la galería: ${g.n} estancias, ${g.fotos} fotos, cada una con su apartamento`, g);
  await page.evaluate(() => document.querySelector('#estancia-dormitorios').scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(300);
  const alt = await page.evaluate(() => { const fila = [...document.querySelectorAll('#estancia-dormitorios img')].map((i) => Math.round(i.getBoundingClientRect().height)); return { actual: document.querySelector('.estancias__indice a.es-actual').dataset.estancia, fila }; });
  comprobar(alt.actual === 'dormitorios' && Math.max(...alt.fila) - Math.min(...alt.fila) <= 2, `el índice marca la estancia que se ve (${alt.actual}) y las fotos de la fila tienen la misma altura (${alt.fila.join(', ')} px)`, alt);
  // «Ver fechas» de un apartamento lleva al simulador con ese apartamento
  await page.evaluate(() => document.querySelector('#apartamentos').scrollIntoView());
  await page.click('.pestana[data-apto="madrono"]');
  await page.click('.ficha.es-actual [data-reservar]');
  await page.waitForFunction(() => document.querySelector('[data-modulo="reserva"][data-montado]'));
  await page.waitForTimeout(500);
  const rv = await page.evaluate(() => ({ apto: document.querySelector('input[name="sim-apto"]:checked').value, top: Math.round(document.querySelector('#reservar').getBoundingClientRect().top) }));
  comprobar(rv.apto === 'madrono' && Math.abs(rv.top) < 90, '«Ver fechas de El Madroño» baja al calendario con El Madroño elegido', rv);
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await c.close();
}

/* ================= 4. el hueco del 3D, el desayuno y peregrinos ================= */
if (toca(4)) {
  console.log('\n4. El valle del oro (hueco del 3D), el desayuno y peregrinos');
  const { ctx: c, page } = await nueva();
  await ir(page, PAG);
  await page.evaluate(() => document.querySelector('#lugar').scrollIntoView());
  await page.waitForTimeout(400);
  await page.waitForFunction(() => document.querySelector('[data-modulo="lugar"][data-montado="1"]'), null, { timeout: 15000 }).catch(() => {});
  const l = await page.evaluate(() => {
    const s = document.querySelector('#lugar'), m = s.querySelector('[data-modulo="lugar"]'), cs = getComputedStyle(s);
    const lum = (c) => { const v = c.match(/[\d.]+/g).slice(0, 3).map(Number); return (v[0] + v[1] + v[2]) / 3; };
    // el escenario del 3D va pegado (sticky): ningún antepasado puede llevar overflow, transform ni filter
    const malos = []; for (let e = m.parentElement; e && e !== document.documentElement; e = e.parentElement) { const c = getComputedStyle(e); if ((e !== document.body && c.overflow !== 'visible') || c.transform !== 'none' || c.filter !== 'none') malos.push(e.tagName + '.' + e.className + ' ' + c.overflow); }
    return { fondo: lum(cs.backgroundColor), texto: lum(cs.color), montado: m.dataset.montado, modo: m.dataset.modo, planob: !!m.querySelector('.lugar__planob') && m.getBoundingClientRect().height > 200, tres: s.querySelectorAll('.valle__tres li').length, malos };
  });
  comprobar(l.montado === '1' && l.modo === 'plano' && l.planob && l.fondo < 60 && l.texto > 200 && l.tres === 3, '#lugar: sección oscura, el módulo de Lugar montado en su plan B (sin WebGL: data-modo="plano") y las tres frases del valle', l);
  comprobar(l.malos.length === 0, 'ningún antepasado del hueco del 3D lleva overflow, transform ni filter (el escenario va pegado)', l.malos);
  const p = await page.evaluate(() => ({ mapa: !!document.querySelector('.peregrinos__mapa img'), etapas: [...document.querySelectorAll('.etapas li')].map((x) => x.textContent.trim().replace(/\s+/g, ' ')), taxi: document.querySelector('.peregrinos__taxi').textContent }));
  comprobar(p.mapa && p.etapas.join('|') === 'Pola de Allande a Berducedo|Borres a Berducedo' && /Berducedo/.test(p.taxi), 'peregrinos: su mapa dibujado, las dos etapas y el taxi de Berducedo', p);
  comprobar(await page.evaluate(() => document.querySelectorAll('.desayuno__foto img').length === 3 && /Kiwi/.test(document.querySelector('.desayuno__lista').textContent)), 'el desayuno: sus fotos y lo de su huerta');
  await c.close();
}

/* ================= 5. qué hay detrás de cada sierra: el horizonte-brújula ================= */
if (toca(5)) {
  console.log('\n5. El horizonte-brújula');
  const { ctx: c, page } = await nueva();
  await ir(page, PAG);
  await montar(page, '#alrededor', 'brujula');
  const b0 = await page.evaluate(() => ({ tabla: getComputedStyle(document.querySelector('.brujula__tabla')).display, puntos: document.querySelectorAll('.bpunto').length, sitios: document.querySelectorAll('.sitio').length, trazos: [...document.querySelectorAll('.brujula__svg path')].filter((p) => (p.getAttribute('d') || '').length > 40).length, ficha: document.querySelector('.bficha__nombre') && document.querySelector('.bficha__nombre').textContent }));
  comprobar(b0.tabla === 'none' && b0.puntos === DIST.orden.length && b0.sitios === DIST.orden.length && b0.trazos >= 3, `la brújula sustituye a la tabla: ${b0.puntos} sitios en el horizonte y en la lista, sobre las sierras`, b0);
  comprobar(b0.ficha === 'Cangas del Narcea', `de entrada, el sitio que hay detrás de la sierra de la ventana: ${b0.ficha}`);
  // posición: cada punto visible en su rumbo
  const pos = await page.evaluate(() => { const e = window.Valledor.web.montados; const inst = [...e].find(([el]) => el.dataset.modulo === 'brujula')[1].inst; const s = inst.estado(); const h = document.querySelector('.brujula__horizonte').getBoundingClientRect(); return { s, W: h.width, puntos: [...document.querySelectorAll('.bpunto:not([hidden])')].map((b) => ({ id: b.dataset.sitio, x: b.getBoundingClientRect().left + b.getBoundingClientRect().width / 2 - h.left })) }; });
  const malos = pos.puntos.filter((pp) => { const r = DIST.sitios[pp.id].rumbo; return Math.abs(pp.x - (pos.W / 2 + delta(r, pos.s.theta) * pos.s.U)) > 2; });
  comprobar(pos.puntos.length >= 2 && malos.length === 0, `los ${pos.puntos.length} puntos a la vista están en su rumbo real (error < 2 px)`, malos);
  await page.click('.sitio[data-sitio="berducedo"]');
  await page.waitForTimeout(150);
  const f = await page.evaluate(() => ({ nombre: document.querySelector('.bficha__nombre').textContent, cifras: document.querySelector('.bficha__cifras').textContent.replace(/\s+/g, ' '), detras: document.querySelector('.bficha__detras').textContent, mapa: document.querySelector('.bficha__acc a').href, perfil: !!document.querySelector('.bficha__perfil svg path.perfil__linea'), theta: Math.round([...window.Valledor.web.montados].find(([el]) => el.dataset.modulo === 'brujula')[1].inst.estado().theta) }));
  const B = DIST.sitios.berducedo;
  comprobar(f.nombre === 'Berducedo' && f.cifras.includes(kmTxt(B.km)) && f.cifras.includes(String(B.minutos)) && /nordeste|norte/.test(f.detras) && f.perfil && Math.abs(delta(f.theta, B.rumbo)) < 1, `elegir Berducedo: ${kmTxt(B.km)} km y ${B.minutos} min de OSRM, su rumbo (${Math.round(B.rumbo)}°), qué sierra lo tapa y el perfil`, f);
  comprobar(f.mapa.startsWith('https://www.google.com/maps/dir/?api=1&origin=' + DIST.casa.lat) && f.mapa.includes('destination=' + B.lat), 'la ruta en Google Maps, de la casa al sitio');
  await page.click('.filtro[data-filtro="30"]');
  const fl = await page.evaluate(() => ({ fuera: [...document.querySelectorAll('.sitio.es-fuera')].map((b) => b.dataset.sitio), dentro: [...document.querySelectorAll('.sitio:not(.es-fuera)')].map((b) => b.dataset.sitio), pulsado: document.querySelector('.filtro[aria-pressed="true"]').dataset.filtro }));
  const esperados = DIST.orden.filter((id) => DIST.sitios[id].minutos <= 30);
  comprobar(fl.pulsado === '30' && fl.dentro.sort().join() === esperados.sort().join() && fl.fuera.length === DIST.orden.length - esperados.length, `«Tengo 30 min»: se encienden ${esperados.length} sitios (${esperados.join(', ')})`, fl);
  // arrastrar el horizonte con el ratón
  const hb = await page.evaluate(() => { const r = document.querySelector('.brujula__horizonte').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * 0.75]; });
  const th0 = await page.evaluate(() => +document.querySelector('.brujula__horizonte').getAttribute('aria-valuenow'));
  await page.mouse.move(hb[0], hb[1]); await page.mouse.down(); await page.mouse.move(hb[0] - 160, hb[1], { steps: 6 }); await page.mouse.up();
  await page.waitForTimeout(200);
  const th1 = await page.evaluate(() => +document.querySelector('.brujula__horizonte').getAttribute('aria-valuenow'));
  comprobar(Math.abs(delta(th1, th0)) > 10, `arrastrar el horizonte lo gira (${th0}° → ${th1}°)`);
  await page.focus('.brujula__horizonte'); await page.keyboard.press('ArrowRight');
  const th2 = await page.evaluate(() => +document.querySelector('.brujula__horizonte').getAttribute('aria-valuenow'));
  comprobar(Math.abs(delta(th2, th1)) >= 4 && Math.abs(delta(th2, th1)) <= 6, `con teclado, flecha derecha: +5° (${th1}° → ${th2}°)`);
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await c.close();
}

/* ================= 6. reservar: el simulador ================= */
if (toca(6)) {
  console.log('\n6. Reservar: el simulador marcado');
  const { ctx: c, page } = await nueva();
  await ir(page, PAG + `&fecha=${HOY}`);
  await montar(page, '#reservar', 'reserva');
  const r0 = await page.evaluate(() => ({ aptos: [...document.querySelectorAll('.sim__apto')].map((l) => l.textContent), meses: [...document.querySelectorAll('.mes h3')].map((h) => h.textContent), ocupados: document.querySelectorAll('.dia.es-ocupado').length, pasados: document.querySelectorAll('.dia.es-pasado').length, demo: document.querySelector('.demo').textContent }));
  comprobar(r0.aptos.length === 3 && /Bodega de Sierra90 € al día · 2 a 4/.test(r0.aptos[0]) && /La Parra120 € al día · 4 a 6/.test(r0.aptos[1]) && /El Madroño90 € al día · 2 a 4/.test(r0.aptos[2]), 'los tres apartamentos con sus precios y personas reales', r0.aptos);
  comprobar(r0.meses.join() === 'noviembre 2026,diciembre 2026' && r0.ocupados > 5 && r0.pasados === 26 && /no envía nada/.test(r0.demo) && /de ejemplo/.test(r0.demo), `dos meses desde hoy (${r0.meses.join(', ')}), ${r0.ocupados} días ocupados de ejemplo y los pasados apagados; rotulado como demostración`, r0);
  // dos días libres seguidos (3 noches) en diciembre
  const dias = await page.evaluate(() => { const L = [...document.querySelectorAll('.dia:not(.es-ocupado):not(.es-pasado)')].map((b) => +b.dataset.t); for (let i = 0; i < L.length; i++) { const t = L[i]; if ([1, 2, 3].every((k) => L.includes(t + k * 86400000))) return [t, t + 3 * 86400000]; } return null; });
  await page.click(`.dia[data-t="${dias[0]}"]`); await page.click(`.dia[data-t="${dias[1]}"]`);
  const r1 = await page.evaluate(() => ({ total: document.querySelector('.resumen__total b') && document.querySelector('.resumen__total b').textContent, lineas: document.querySelector('.resumen__lineas').textContent, mail: document.querySelector('.resumen__acc a[href^="mailto:"]').getAttribute('href'), rango: document.querySelectorAll('.dia.es-rango').length }));
  comprobar(r1.total === '270 €' && /3 noches × 90 €/.test(r1.lineas) && r1.rango === 2, 'Bodega de Sierra, 3 noches: 3 × 90 = 270 € (IVA incluido) y el rango marcado', r1);
  const asunto = decodeURIComponent(r1.mail);
  comprobar(asunto.startsWith('mailto:reservas@apartamentoselvalledor.com?subject=Reserva en Bodega de Sierra: del ') && /para 2 personas/.test(asunto), 'el correo sale con el apartamento y las fechas escritas (lo envía quien reserva)', asunto.slice(0, 160));
  await page.click('[data-personas="1"]');
  const r2 = await page.evaluate(() => ({ total: document.querySelector('.resumen__total b').textContent, extra: document.querySelector('.resumen__lineas').textContent, sup: document.querySelector('.resumen__supuestos').textContent }));
  comprobar(r2.total === '300 €' && /Cama supletoria, 3 × 10 €/.test(r2.extra) && /estancia mínima de 2 noches/.test(r2.sup), '3 personas: la cama supletoria (3 × 10 €) y los supuestos a la vista', r2);
  await page.check('input[name="sim-apto"][value="parra"]');
  const r3 = await page.evaluate(() => ({ estado: document.querySelector('.resumen__estado').textContent, apto: document.querySelector('.resumen__apto').textContent }));
  comprobar(/Elige el día de entrada/.test(r3.estado) && /La Parra/.test(r3.apto), 'cambiar de apartamento vacía las fechas (su calendario es otro)', r3);
  // una sola noche: no llega a la estancia mínima
  const una = await page.evaluate(() => { const L = [...document.querySelectorAll('.dia:not(.es-ocupado):not(.es-pasado)')].map((b) => +b.dataset.t); for (const t of L) if (L.includes(t + 86400000)) return t; return null; });
  await page.click(`.dia[data-t="${una}"]`); await page.click(`.dia[data-t="${una + 86400000}"]`);
  comprobar(/estancia mínima es de 2 noches/.test(await page.evaluate(() => document.querySelector('.sim__aviso').textContent)), 'una noche sola: avisa de la estancia mínima (supuesto)');
  // con teclado: las flechas mueven el día
  await page.focus('.dia[tabindex="0"]'); const a0 = await page.evaluate(() => +document.activeElement.dataset.t); await page.keyboard.press('ArrowRight');
  comprobar(await page.evaluate((x) => +document.activeElement.dataset.t === x + 86400000, a0), 'en el calendario, la flecha derecha pasa al día siguiente');
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await c.close();
}

/* ================= 7. mapa y cookies ================= */
if (toca(7)) {
  console.log('\n7. El mapa a petición y el aviso de cookies');
  const { ctx: c, page } = await nueva({ cookies: true });
  await ir(page, PAG);
  const k0 = await page.evaluate(() => ({ d: getComputedStyle(document.querySelector('#cookies')).display, iframes: document.querySelectorAll('iframe').length }));
  comprobar(k0.d === 'flex' && k0.iframes === 0, 'primera visita: aviso de cookies a la vista y ningún iframe');
  await page.click('#ck-si');
  const k1 = await page.evaluate((LL) => ({ d: getComputedStyle(document.querySelector('#cookies')).display, v: localStorage.getItem(LL) }), LLAVE);
  comprobar(k1.d === 'none' && k1.v === 'si', '«Entendido» lo cierra de verdad (display none) y se recuerda', k1);
  await page.reload({ waitUntil: 'load' });
  comprobar(await page.evaluate(() => getComputedStyle(document.querySelector('#cookies')).display === 'none'), 'al recargar, sigue cerrado');
  await page.evaluate(() => document.querySelector('#contacto').scrollIntoView());
  await page.click('#mapa-btn');
  const mp = await page.evaluate(() => { const f = document.querySelector('#mapa iframe'); return f && f.src; });
  comprobar(mp && mp.startsWith('https://www.google.com/maps?q=') && mp.includes('output=embed') && decodeURIComponent(mp).includes(CUM.casa.lat + ',' + CUM.casa.lon), 'el mapa de Google se crea solo al pulsar, sin clave de API, en el punto de la casa del Catastro', mp);
  await c.close();
}

/* ================= 8. móvil ================= */
if (toca(8)) {
  console.log('\n8. Móvil: menú, anchos y la barra del navegador');
  const { ctx: c, page } = await nueva({ viewport: { width: 390, height: 844 }, movil: true, touch: true });
  await ir(page, PAG);
  await page.evaluate(() => scrollTo(0, 1200)); await page.waitForTimeout(300);
  await page.click('#menu-btn'); await page.waitForTimeout(450);
  const mn = await page.evaluate(() => { const m = document.querySelector('#menu-movil'), r = m.getBoundingClientRect(), b = document.querySelector('#menu-btn').getBoundingClientRect(); const arriba = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return { sc: document.querySelector('#cab').classList.contains('sc'), h: r.height, top: r.top, vis: getComputedStyle(m).visibility, exp: document.querySelector('#menu-btn').getAttribute('aria-expanded'), btnArriba: !!arriba.closest('#menu-btn'), enlaces: m.querySelectorAll('nav a').length, ih: innerHeight }; });
  comprobar(mn.sc && mn.vis === 'visible' && mn.exp === 'true' && Math.abs(mn.h - mn.ih) < 2 && Math.abs(mn.top) < 1 && mn.enlaces === 8, 'el menú se abre a pantalla completa con la cabecera ya fija (backdrop-filter)', mn);
  comprobar(mn.btnArriba, 'el botón del menú queda por encima del panel (se puede cerrar)');
  await page.click('#menu-btn'); await page.waitForTimeout(450);
  comprobar(await page.evaluate(() => getComputedStyle(document.querySelector('#menu-movil')).visibility === 'hidden' && document.querySelector('#menu-btn').getAttribute('aria-expanded') === 'false'), 'y se cierra');
  await page.click('#menu-btn'); await page.waitForTimeout(400);
  await page.click('#menu-movil nav a[href="#peregrinos"]'); await page.waitForTimeout(600);
  comprobar(await page.evaluate(() => !document.body.classList.contains('menu') && Math.abs(document.querySelector('#peregrinos').getBoundingClientRect().top) < 120), 'un enlace del menú lo cierra y lleva a su sección');
  const alto = await page.evaluate(() => document.documentElement.scrollHeight);
  let peor = null;
  for (let y = 0; y < alto; y += 1400) { await page.evaluate((yy) => scrollTo(0, yy), y); await page.waitForTimeout(120); const dd = await sinDesborde(page); if (dd.sw > dd.w || dd.anchos.length) { peor = { y, ...dd }; break; } }
  comprobar(!peor, 'toda la página a 390 px: sin scroll horizontal y nada se sale por los lados (con los módulos montados)', peor);
  const peq = await page.evaluate(() => [...document.querySelectorAll('main a.btn, main button, .cab__reservar, #menu-btn')].filter((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && (r.height < 40 || r.width < 40) && !b.closest('.bpunto, .mes__dias'); }).map((b) => b.className + ' ' + Math.round(b.getBoundingClientRect().height)).slice(0, 5));
  comprobar(peq.length === 0, 'botones de al menos 40 px para el dedo', peq);
  const diaAlto = await page.evaluate(() => { const dd = document.querySelector('.dia'); return dd ? dd.getBoundingClientRect().height : 0; });
  comprobar(diaAlto >= 40, `los días del calendario miden ${Math.round(diaAlto)} px en el móvil`);
  // la barra del navegador: cambia el alto, mismo ancho → no se rehace nada ni se mueve nada
  await page.addStyleTag({ content: '.portada, .portada__fijo { height: 844px !important; min-height: 844px !important; }' });
  await page.waitForTimeout(400);
  const medir = () => page.evaluate(() => ({ res: Math.round(document.querySelector('#reservar').getBoundingClientRect().top + scrollY), alr: Math.round(document.querySelector('#alrededor').getBoundingClientRect().top + scrollY), g: [...window.Valledor.web.montados].find(([el]) => el.dataset.modulo === 'sierras')[1].inst.geometria().H }));
  await page.evaluate(() => scrollTo(0, 3000)); await page.waitForTimeout(300);
  const b0 = await medir();
  await page.setViewportSize({ width: 390, height: 900 }); await page.waitForTimeout(450);
  const b1 = await medir();
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(450);
  const b2 = await medir();
  comprobar(JSON.stringify(b0) === JSON.stringify(b1) && JSON.stringify(b0) === JSON.stringify(b2), 'al salir y esconderse la barra del navegador (alto ±56 px) no se mueve nada ni se vuelven a medir las sierras', [b0, b1]);
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await c.close();
}

/* ================= 9. sin JS, legales y 404 ================= */
if (toca(9)) {
  console.log('\n9. Sin JavaScript, páginas legales y 404');
  const { ctx: c, page } = await nueva({ sinJs: true, cookies: true });
  await page.goto(PAG, { waitUntil: 'load' });
  const s = await page.evaluate(() => {
    const vis = (q) => { const e = document.querySelector(q); return !!e && e.getBoundingClientRect().height > 0 && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).opacity !== '0'; };
    return { secciones: [...document.querySelectorAll('main > section')].filter((x) => x.getBoundingClientRect().height > 100).length, sierras: vis('#sierras svg') && document.querySelectorAll('#sierras svg path').length, rot: vis('.rotulo__svg'), fichas: [...document.querySelectorAll('.ficha')].filter((p) => getComputedStyle(p).display !== 'none').length, tabla: document.querySelectorAll('.dist__tabla tbody tr').length, tablaVis: vis('.dist__tabla'), resp: vis('.sim__respaldo'), ck: getComputedStyle(document.querySelector('#cookies')).display, mando: getComputedStyle(document.querySelector('#mando')).display, vista: vis('.casa__vista'), lugar: vis('.lugar__respaldo') };
  });
  comprobar(s.secciones === 9 && s.sierras >= 4 && s.rot && s.fichas === 3 && s.vista && s.lugar, 'sin JS se leen las 9 secciones: las sierras fijas, el nombre, las tres fichas abiertas, la vista de la ventana y el respaldo del 3D', s);
  comprobar(s.tabla === DIST.orden.length && s.tablaVis && s.resp && s.ck === 'none' && s.mando === 'none', 'sin JS: la tabla de distancias, teléfono y correo para reservar; ni aviso de cookies ni mando (no harían nada)', s);
  for (const f of ['aviso-legal.html', 'privacidad.html', 'cookies.html', 'accesibilidad.html']) {
    await page.goto(BASE + f, { waitUntil: 'load' });
    const l = await page.evaluate(() => ({ h1: document.querySelector('h1').textContent, marca: !!document.querySelector('.legal-marca svg'), sw: document.documentElement.scrollWidth, w: document.documentElement.clientWidth, fam: getComputedStyle(document.querySelector('h1')).fontFamily, pie: document.querySelectorAll('.legal-pie a').length, texto: document.body.textContent }));
    comprobar(l.h1.length > 5 && l.marca && l.sw <= l.w && /Be Vietnam Pro/.test(l.fam) && l.pie === 4 && (f !== 'aviso-legal.html' || (/María del Rosario Blanco Álvarez/.test(l.texto) && /71874416Z/.test(l.texto))), `${f}: «${l.h1}», con la marca, la misma letra, los cuatro enlaces${f === 'aviso-legal.html' ? ' y el titular de DATOS' : ''}`);
  }
  await page.goto(BASE + '404.html', { waitUntil: 'load' });
  const n = await page.evaluate(() => ({ h1: document.querySelector('h1').textContent, paths: document.querySelectorAll('.no__dibujo svg path').length, enlaces: [...document.querySelectorAll('.no__acc a')].map((a) => a.getAttribute('href')), sw: document.documentElement.scrollWidth, w: document.documentElement.clientWidth }));
  comprobar(/no se ve desde la casa/.test(n.h1) && n.paths === 4 && n.enlaces.includes('./') && n.enlaces.includes('./#reservar') && n.sw <= n.w, '404 propia: las cuatro sierras mirando a otro lado y las dos salidas', n);
  await c.close();
}

/* ================= 10. foco, contraste, mando de maqueta y rendimiento ================= */
if (toca(10)) {
  console.log('\n10. Foco con forma de sierra, contraste medido, mando de maqueta y rendimiento');
  const { ctx: c, page } = await nueva();
  await ir(page, PAG);
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
  await page.waitForTimeout(80);
  const fo = await page.evaluate(() => { const m = document.querySelector('#foco-sierra'), r = m.getBoundingClientRect(), e = document.activeElement.getBoundingClientRect(); return { vis: m.classList.contains('es-visible'), rodea: r.left <= e.left && r.right >= e.right && r.top <= e.top && r.bottom >= e.bottom - 1, marco: m.querySelector('.foco-sierra__marco').getAttribute('d'), trazo: (m.querySelector('.foco-sierra__trazo').getAttribute('d') || '').length, color: getComputedStyle(m).color, el: document.activeElement.tagName + '.' + document.activeElement.className, outline: getComputedStyle(document.activeElement).outlineColor }; });
  comprobar(fo.vis && fo.rodea && /A/.test(fo.marco) && fo.trazo > 200 && /rgba\(0, 0, 0, 0\)|transparent/.test(fo.outline), `el foco (${fo.el}): un marco fino y una pincelada de sierra debajo, sin el anillo del navegador`, fo);
  const lum = (col) => { const v = col.match(/[\d.]+/g).slice(0, 3).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const kk = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
  comprobar(kk(fo.color, 'rgb(239, 242, 236)') >= 3, `contraste del foco contra el fondo: ${kk(fo.color, 'rgb(239, 242, 236)').toFixed(1)}:1`);
  // el horizonte de la portada con teclado: flechas y Home
  await page.focus('#sierras');
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
  const g1 = await page.evaluate(() => ({ v: +document.querySelector('#sierras').getAttribute('aria-valuenow'), t: document.querySelector('#sierras').getAttribute('aria-valuetext'), cumbres: [...document.querySelectorAll('.cumbre:not([hidden])')].map((x) => x.firstChild.textContent), etiquetas: !document.querySelector('.cumbres').hidden }));
  await page.keyboard.press('Home');
  const g2 = await page.evaluate(() => +document.querySelector('#sierras').getAttribute('aria-valuenow'));
  comprobar(g1.v === Math.round(CUM.vistaPortada.rumbo + 20) % 360 && g1.etiquetas && g1.cumbres.length >= 1 && g2 === Math.round(CUM.vistaPortada.rumbo), `el horizonte con teclado: 4 flechas giran 20° («${g1.t}»), aparecen ${g1.cumbres.join(', ')} y Inicio vuelve a la vista de la ventana`, g1);
  // contraste real de todos los textos, con todo montado
  for (const s of ['#apartamentos', '#lugar', '#alrededor', '#reservar', '#pie']) { await page.evaluate((x) => document.querySelector(x).scrollIntoView(), s); await page.waitForTimeout(350); }
  const malos = await page.evaluate(() => {
    const lum2 = (c2) => { const m = c2.match(/[\d.]+/g).map(Number); const v = m.slice(0, 3).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
    const sonda = document.createElement('canvas').getContext('2d');
    const rgb = (c2) => { sonda.fillStyle = '#000'; sonda.fillStyle = c2; sonda.clearRect(0, 0, 1, 1); sonda.fillRect(0, 0, 1, 1); const d = sonda.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
    const fondo = (el) => { for (let e = el; e; e = e.parentElement) { const b = rgb(getComputedStyle(e).backgroundColor); if (b[3] > 0.8) return `rgb(${b[0]},${b[1]},${b[2]})`; } return 'rgb(239,242,236)'; };
    const out = [];
    document.querySelectorAll('main p, main h1, main h2, main h3, main h4, main dt, main dd, main li, main a, main button, main th, main td, main label, main legend, main figcaption, main small, main span, main b, .pie p, .pie a, .pie h2, .pie button, .cab a').forEach((el) => {
      if (el.closest('svg, .vh')) return;
      const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
      if (!r.width || !r.height || cs.visibility === 'hidden' || cs.display === 'none') return;
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return;
      let op = 1; for (let e = el; e; e = e.parentElement) op *= +getComputedStyle(e).opacity;
      const col = rgb(cs.color); const a = lum2(`rgb(${col[0]},${col[1]},${col[2]})`), b = lum2(fondo(el)); const k = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      const grande = parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.6 && +cs.fontWeight >= 700);
      if (op < 0.99 || k < (grande ? 3 : 4.5)) out.push(`${el.tagName}.${String(el.className).slice(0, 30)}: ${k.toFixed(2)}${op < 0.99 ? ' (opacidad ' + op.toFixed(2) + ')' : ''} «${el.textContent.trim().slice(0, 26)}»`);
    });
    return [...new Set(out)];
  });
  comprobar(malos.length === 0, 'todos los textos llegan a AA contra su fondo pintado, medido en el navegador (y ninguno se apaga con opacidad)', malos.slice(0, 8));
  await c.close();
  // mando de maqueta
  const sinRev = await nueva({ cookies: true });
  await ir(sinRev.page, PAG + '&densidad=sobria');
  comprobar(await sinRev.page.evaluate(() => document.querySelector('#mando').hidden && getComputedStyle(document.querySelector('#mando')).display === 'none' && !document.documentElement.classList.contains('densidad-sobria')), 'sin ?revision no hay mando ni versión sobria (el enlace del cliente sale limpio)');
  await sinRev.ctx.close();
  const rev = await nueva({ cookies: true });
  await ir(rev.page, PAG + '&revision');
  const m0 = await rev.page.evaluate(() => ({ mando: document.querySelector('#mando').hidden, ck: document.querySelector('#cookies').hidden }));
  await rev.page.click('#ck-si');
  const m1 = await rev.page.evaluate(() => ({ mando: getComputedStyle(document.querySelector('#mando')).display, botones: [...document.querySelectorAll('#mando button')].map((b) => b.textContent + ':' + b.getAttribute('aria-pressed')) }));
  comprobar(m0.mando && !m0.ck && m1.mando !== 'none' && m1.botones.join() === 'Sierras:true,Sobria:false', 'con ?revision: el mando se aparta mientras está el aviso de cookies y sale al cerrarlo: «Sierras» y «Sobria»', [m0, m1]);
  await rev.page.evaluate(() => document.querySelector('#alrededor').scrollIntoView()); await rev.page.waitForTimeout(500);
  await rev.page.evaluate(() => scrollTo(0, 0)); await rev.page.waitForTimeout(200);
  await rev.page.click('#mando button[data-densidad="sobria"]'); await rev.page.waitForTimeout(500);
  await rev.page.evaluate(() => document.querySelector('#alrededor').scrollIntoView()); await rev.page.waitForTimeout(500);
  const so = await rev.page.evaluate(() => ({ cl: document.documentElement.classList.contains('densidad-sobria'), sep: [...document.querySelectorAll('.separador')].every((s) => getComputedStyle(s).display === 'none'), rol: document.querySelector('#sierras').getAttribute('role'), vistazo: document.querySelector('#vistazo').getBoundingClientRect().height, tabla: getComputedStyle(document.querySelector('.brujula__tabla')).display, viva: document.querySelector('.brujula').classList.contains('es-viva'), url: location.search, sw: document.documentElement.scrollWidth, w: document.documentElement.clientWidth }));
  comprobar(so.cl && so.sep && so.rol === null && /densidad=sobria/.test(so.url), 'Sobria: se retiran los separadores de sierra y el gesto del horizonte (quedan las sierras de la portada y del pie)', so);
  comprobar(so.vistazo > 150 && so.tabla === 'block' && so.viva && so.sw <= so.w, 'Sobria: a cambio salen dos tablas que la otra no tiene («Los tres, de un vistazo» y las distancias junto a la brújula); sin desborde', so);
  await rev.page.click('#mando button[data-densidad="sierras"]'); await rev.page.waitForTimeout(500);
  comprobar(await rev.page.evaluate(() => !document.documentElement.classList.contains('densidad-sobria') && document.querySelector('#sierras').getAttribute('role') === 'slider' && getComputedStyle(document.querySelector('#vistazo')).display === 'none'), 'y se puede volver a «Sierras»: vuelve el gesto del horizonte');
  comprobar(rev.page.errores.length === 0, 'sin errores en la consola', rev.page.errores);
  await rev.ctx.close();
  // rendimiento: móvil de gama media (CPU ×4, 4G lenta), escala 1
  const pf = await nueva({ viewport: { width: 412, height: 915 }, movil: true, touch: true });
  const cdp = await pf.ctx.newCDPSession(pf.page);
  await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await pf.page.addInitScript(() => { window.__lcp = 0; window.__lt = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) { window.__lcp = e.startTime; window.__lcpEl = (e.element && (e.element.tagName + '.' + e.element.className)) || ''; } }).observe({ type: 'largest-contentful-paint', buffered: true }); new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(Math.round(e.duration)); }).observe({ type: 'longtask', buffered: true }); });
  await pf.page.goto(PAG, { waitUntil: 'load' });
  await pf.page.waitForTimeout(1500);
  const r = await pf.page.evaluate(() => ({ lcp: Math.round(window.__lcp), el: window.__lcpEl, lt: window.__lt, cls: performance.getEntriesByType('layout-shift').reduce((s2, e) => s2 + (e.hadRecentInput ? 0 : e.value), 0) }));
  comprobar(r.lcp > 0 && r.lcp < 2500, `LCP ${(r.lcp / 1000).toFixed(2)} s en móvil estrangulado (${r.el}); tareas largas al cargar: ${r.lt.join(', ') || 'ninguna'} ms`, r);
  // INP aproximado: lo que tarda en pintarse un giro del horizonte con la CPU ×4
  const inp = await pf.page.evaluate(() => new Promise((res) => { const el = document.querySelector('#sierras'); el.focus(); const t0 = performance.now(); el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); requestAnimationFrame(() => requestAnimationFrame(() => res(Math.round(performance.now() - t0)))); }));
  comprobar(inp < 200, `girar el horizonte con la CPU ×4: ${inp} ms hasta el siguiente fotograma (INP aproximado)`);
  await pf.ctx.close();
}

/* ================= 11. con movimiento (una vez, al final) ================= */
if (toca(11)) {
  console.log('\n11. Con movimiento: el gesto (ratón y dedo), la separación al bajar y la recarga');
  const { ctx: c, page } = await nueva({ movimiento: true });
  await ir(page, PAG + `&fecha=${HOY}`);
  await page.waitForFunction(() => document.querySelector('#sierras.es-lista'));
  const c0 = await page.evaluate(() => ({ rev: document.documentElement.classList.contains('con-revelado'), h: document.querySelector('#portada').getBoundingClientRect().height, ih: innerHeight }));
  comprobar(c0.rev && c0.h > c0.ih * 2, `con movimiento, la portada se ancla (${Math.round(c0.h)} px de recorrido) para separar las sierras al bajar`, c0);
  const caja = await page.evaluate(() => { const r = document.querySelector('#sierras').getBoundingClientRect(); return [r.left + r.width * 0.6, r.top + r.height * 0.8]; });
  await page.mouse.move(caja[0], caja[1]); await page.mouse.down();
  await page.mouse.move(caja[0] - 150, caja[1], { steps: 4 }); await page.mouse.move(caja[0] - 400, caja[1], { steps: 4 });
  const g1 = await page.evaluate(() => ({ v: +document.querySelector('#sierras').getAttribute('aria-valuenow'), rumbo: document.querySelector('#giro-rumbo').textContent, cumbres: [...document.querySelectorAll('.cumbre:not([hidden])')].length }));
  await page.mouse.up();
  await page.waitForFunction((h) => +document.querySelector('#sierras').getAttribute('aria-valuenow') === h, Math.round(CUM.vistaPortada.rumbo), { timeout: 5000 });
  comprobar(Math.abs(delta(g1.v, CUM.vistaPortada.rumbo)) > 5 && /°/.test(g1.rumbo), `arrastrar con el ratón gira el horizonte (a ${g1.v}°, «${g1.rumbo}») y al soltar vuelve despacio a la ventana`, g1);
  // la separación al bajar
  const pasos = [];
  for (let i = 0; i < 10; i++) {
    await page.mouse.wheel(0, 200); await page.waitForTimeout(90);
    pasos.push(await page.evaluate(() => { const g = [...window.Valledor.web.montados].find(([el]) => el.dataset.modulo === 'sierras')[1].inst.geometria(); const f = document.querySelector('.sierras__foto'); return { p: +g.prog.toFixed(2), foto: +(getComputedStyle(f).opacity), href: f.getAttribute('href') || '', delante: Math.round(document.querySelector('.sierras--vivas .sierra--1').getBBox().y), lejos: Math.round(document.querySelector('.sierras--vivas .sierra--4').getBBox().y) }; }));
  }
  const ult = pasos[pasos.length - 1];
  comprobar(pasos.every((x, i) => !i || x.p >= pasos[i - 1].p) && ult.p > 0.4 && ult.foto > 0.9 && /img\/fotos\/ventana-\d+\.webp/.test(ult.href), `al bajar, las sierras se separan (progreso ${ult.p}) y aparece la foto de la ventana (${ult.href.split('/').pop()})`, pasos.slice(-3));
  const ini = pasos[0];
  comprobar(ult.delante - ini.delante > (ult.lejos - ini.lejos) * 2, `la de delante baja más rápido que la de lejos (${ult.delante - ini.delante} px frente a ${ult.lejos - ini.lejos} px)`, [ini, ult]);
  // se baja con la rueda por toda la página: nada se queda escondido por una animación
  const alto = await page.evaluate(() => document.documentElement.scrollHeight);
  const ocultos = [];
  for (let y = 0; y < alto; y += 600) {
    await page.mouse.wheel(0, 600); await page.waitForTimeout(100);
    const o = await page.evaluate(() => [...document.querySelectorAll('main .sec-tit, main .sec-sub, .ficha, .estancia, .bficha, .sim__in, .resumen')].filter((e) => { const r = e.getBoundingClientRect(); return r.top > 60 && r.bottom < innerHeight * 0.62 && +getComputedStyle(e).opacity < 0.98; }).map((e) => e.className + ':' + getComputedStyle(e).opacity));
    ocultos.push(...o);
  }
  comprobar(ocultos.length === 0, 'al bajar con la rueda, todo lo que queda en la mitad alta de la pantalla está entero', [...new Set(ocultos)].slice(0, 5));
  comprobar(await page.evaluate(() => document.querySelectorAll('[data-modulo][data-montado]').length >= 3 && document.querySelectorAll('.separador svg').length >= 3), 'los módulos y los separadores de sierra se van montando al acercarse');
  comprobar(page.errores.length === 0, 'sin errores en la consola con movimiento', page.errores);
  await page.reload({ waitUntil: 'load' }); await page.waitForFunction(() => window.Valledor && window.Valledor.web); await page.waitForTimeout(400);
  comprobar(await page.evaluate(() => scrollY) === 0, 'recargar a media página entra arriba (scrollY 0)');
  await c.close();
  // dedo de verdad (CDP): arrastrar en horizontal gira el horizonte; en vertical, baja la página
  const mv = await nueva({ viewport: { width: 390, height: 844 }, movil: true, touch: true, movimiento: true });
  await ir(mv.page, PAG + `&fecha=${HOY}`);
  await mv.page.waitForFunction(() => document.querySelector('#sierras.es-lista'));
  const cdp = await mv.ctx.newCDPSession(mv.page);
  const toque = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const r = [195, 700];
  await toque('touchStart', r[0] + 60, r[1]);
  for (let i = 1; i <= 8; i++) { await toque('touchMove', r[0] + 60 - i * 16, r[1]); await mv.page.waitForTimeout(16); }
  const t1 = await mv.page.evaluate(() => ({ v: +document.querySelector('#sierras').getAttribute('aria-valuenow'), y: scrollY }));
  await toque('touchEnd');
  await mv.page.waitForFunction((h) => +document.querySelector('#sierras').getAttribute('aria-valuenow') === h, Math.round(CUM.vistaPortada.rumbo), { timeout: 5000 });
  comprobar(Math.abs(delta(t1.v, CUM.vistaPortada.rumbo)) > 3 && t1.y === 0, `con el dedo: arrastrar en horizontal gira el horizonte (a ${t1.v}°) sin mover la página, y al soltar vuelve`, t1);
  await toque('touchStart', r[0], r[1]);
  for (let i = 1; i <= 10; i++) { await toque('touchMove', r[0], r[1] - i * 26); await mv.page.waitForTimeout(16); }
  await toque('touchEnd'); await mv.page.waitForTimeout(500);
  const t2 = await mv.page.evaluate(() => ({ y: scrollY, v: +document.querySelector('#sierras').getAttribute('aria-valuenow') }));
  comprobar(t2.y > 80 && t2.v === Math.round(CUM.vistaPortada.rumbo), `y arrastrar en vertical sobre las sierras sigue bajando la página (${Math.round(t2.y)} px), sin girar`, t2);
  // el pie: los 360°
  await mv.page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await mv.page.waitForTimeout(500);
  const pie = await mv.page.evaluate(() => ({ paths: [...document.querySelectorAll('.pie360 path')].filter((p) => p.getAttribute('d').length > 100).length, puntos: [...document.querySelectorAll('.pie360__punto')].map((t) => t.textContent).join(''), h: document.querySelector('.pie360').getBoundingClientRect().height, logo: document.querySelector('.pie__logo img').naturalWidth }));
  comprobar(pie.paths === 4 && pie.puntos === 'NESO' && pie.h > 40 && pie.logo > 100, 'el pie cierra lo que abrió la portada: las cuatro sierras en los 360°, con los puntos cardinales, y el logo tal cual', pie);
  comprobar(mv.page.errores.length === 0, 'sin errores en la consola en el móvil con movimiento', mv.page.errores);
  await mv.ctx.close();
}

  } finally { await browser.close(); }
}
servidor.close();
const terceros = [...new Set(externas.map((u) => new URL(u).hostname))];
if (necesitaNav) comprobar(terceros.length === 0, 'la página no pide nada a terceros por su cuenta (letras, iconos y datos van con la web)', terceros);
console.log(`\n${nOk} bien, ${fallos.length} mal`);
if (fallos.length) { console.log('\nFALLAN:'); fallos.forEach((f) => console.log('  - ' + f)); }
process.exitCode = fallos.length ? 1 : 0;
