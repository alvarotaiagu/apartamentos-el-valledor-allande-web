/* Genera las páginas a partir de sus fuentes *.src.html (arquitectura de ../camin-de-muniellos-web/construir.mjs):
   1. <!--parte:partes/archivo--> → el contenido de ese archivo (si falta, un comentario y la web sigue).
   2. Una sola fuente de datos del negocio: data/valledor.json (de ref/DATOS-VALLEDOR.md).
   3. Las cuatro sierras: data/lugar-cumbres.json (Lugar 3D); si aún no existe, data/cumbres-provisional.json (mismo
      esquema). De ahí salen el dibujo fijo de la portada, los separadores, el horizonte del pie y la brújula de
      distancias, con el MISMO pincel que usa la página en vivo (js/pincel.js, cargado aquí en un vm).
   4. «Qué hay detrás de cada sierra»: data/distancias.json (OSRM + MDT del IGN; scripts/distancias-rutas.mjs y perfiles.py).
   5. <img data-foto="nombre" ...> → <picture> WebP + JPG en los anchos de img/fotos/fotos.json (nunca se amplía).
   6. Los <link>/<script> propios que no existen se quitan con un aviso, SALVO los de Lugar 3D (css/lugar.css,
      js/lugar.js): se dejan siempre, para que en cuanto existan se carguen sin reconstruir.
   7. Ejecuta versionar.mjs (?v=<huella> en CSS y JS).
   Se edita SIEMPRE el *.src.html (o la parte); el .html generado se sobrescribe. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const existe = (f) => fs.existsSync(path.join(RAIZ, f));
const leerJson = (f) => JSON.parse(fs.readFileSync(path.join(RAIZ, f), 'utf8'));
const leerSi = (f) => (existe(f) ? leerJson(f) : null);
const D = leerJson('data/valledor.json');
const FOTOS = new Map(leerJson('img/fotos/fotos.json').map((f) => [f.nombre, f]));
const ROT = leerJson('data/rotulo.json');
const CUM = leerSi('data/lugar-cumbres.json') || leerSi('data/cumbres-provisional.json');
if (!CUM) throw new Error('Faltan las cumbres: ni data/lugar-cumbres.json ni data/cumbres-provisional.json');
if (!existe('data/lugar-cumbres.json')) console.warn('  (aún no está data/lugar-cumbres.json, de Lugar 3D: se usa el provisional)');
const DIST = leerSi('data/distancias.json');

// el pincel de la página, el mismo aquí
const ctx = {}; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(RAIZ, 'js/pincel.js'), 'utf8'), ctx);
const PN = ctx.Valledor.pincel;
const P = PN.preparar(CUM);

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const num = (n) => String(n).replace('.', ',');
const ico = (n, t = 24) => `<svg class="ico" width="${t}" height="${t}" aria-hidden="true"><use href="#i-${n}" width="${t}" height="${t}"/></svg>`;
const kmTxt = (v) => (v < 30 ? num((Math.round(v * 10) / 10).toFixed(1)).replace(/,0$/, '') : String(Math.round(v)));
const tiempoTxt = (m) => (m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min` : `${m} min`);
const miles = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const C = D.contacto;
const TEL = `<a class="cifra" href="tel:${C.telefono.tel}">${C.telefono.texto}</a>`;
const CORREO = `<a href="mailto:${C.correo}">${C.correo}</a>`;
const COLORES = ['var(--sierra-1)', 'var(--sierra-2)', 'var(--sierra-3)', 'var(--sierra-4)'];
const CASA = CUM.casa;

/* ---------- fotos ---------- */
function picture(atrs) {
  const nombre = /data-foto="([^"]+)"/.exec(atrs)[1];
  const f = FOTOS.get(nombre);
  if (!f) throw new Error('Foto desconocida: ' + nombre);
  const hasta = +((/\bdata-hasta="(\d+)"/.exec(atrs) || [, 0])[1]) || Infinity;
  const anchos = f.anchos.filter((w) => w <= hasta);
  const set = (ext) => anchos.map((w) => `img/fotos/${nombre}-${w}.${ext} ${w}w`).join(', ');
  const sizes = (/\bsizes="([^"]+)"/.exec(atrs) || [, '100vw'])[1];
  let resto = atrs.replace(/\s*data-foto="[^"]+"/, '').replace(/\s*\bsizes="[^"]+"/, '').replace(/\s*data-hasta="\d+"/, '');
  if (!/\bloading=/.test(resto)) resto += ' loading="lazy"';
  if (!/\bdecoding=/.test(resto)) resto += ' decoding="async"';
  return `<picture data-foto="${nombre}"><source type="image/webp" srcset="${set('webp')}" sizes="${sizes}"><img src="img/fotos/${nombre}-${anchos[0]}.jpg" srcset="${set('jpg')}" sizes="${sizes}" width="${f.ancho}" height="${f.alto}"${resto}></picture>`;
}

/* ---------- las sierras dibujadas con el pincel (dibujos fijos) ---------- */
function sierrasSvg({ W, H, arriba, abajo, centro, anchoGrados, gruesos, clase, extra = '', par = 'xMidYMax slice', etiqueta = '', salto = 1 }) {
  const geo = PN.vista(P, { W, H, arriba, abajo, anchoGrados });
  PN.decimales = 0;                       // los dibujos fijos, sin decimales: pesan menos y a esa escala no se nota
  const t = PN.trazos(P, { centro, geo, gruesos, salto });
  PN.decimales = 1;
  // de lejos a cerca: la de delante se pinta la última
  const capas = t.map((d, k) => `<path class="sierra sierra--${k + 1}" d="${d}" fill="${COLORES[k]}"/>`).reverse().join('');
  return `<svg class="${clase}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="${par}" ${etiqueta ? `role="img" aria-label="${esc(etiqueta)}"` : 'aria-hidden="true" focusable="false"'}>${capas}${extra}</svg>`;
}
// la portada (respaldo fijo: sin JS o hasta que js/sierras.js la redibuja); la ventana a 1440 × 900
const sierrasRespaldo = () => sierrasSvg({ W: 1440, H: 900, arriba: 900 * 0.56, abajo: 900 * 0.93, centro: P.vista.rumbo, anchoGrados: P.vista.ancho, gruesos: [17, 13, 10.5, 8.5], clase: 'sierras sierras--respaldo',
  etiqueta: `Las cuatro sierras que se ven desde la casa mirando al ${PN.rumboTxt(P.vista.rumbo)}, dibujadas como los trazos del logo` });
// separadores (densidad «Sierras»): un trozo real del horizonte, cada uno mirando a otro rumbo
const SEPARADORES = { casa: 97, aptos: 172, alrededor: 15, peregrinos: 40, reservar: 300 };
// (los dibuja main.js con el mismo pincel al acercarse: son adorno de la versión «Sierras» y aquí pesarían 80 KB)
const separador = (k) => `<div class="separador" data-rumbo="${SEPARADORES[k]}" aria-hidden="true"></div>`;
// el pie: los 360° (se completa lo que la portada abrió)
function pie360() {
  const W = 2880, H = 260;
  const extra = ['N', 'E', 'S', 'O'].map((t, i) => {
    const x = W / 2 + PN.delta(i * 90, 180) * (W / 360);
    return `<text class="pie360__punto" x="${x.toFixed(0)}" y="${H - 6}" text-anchor="middle">${t}</text>`;
  }).join('');
  return sierrasSvg({ W, H, arriba: 40, abajo: 200, centro: 180, anchoGrados: 360, gruesos: [7, 5.5, 4.5, 3.8], clase: 'pie360', extra, par: 'xMidYMid meet', salto: 2 });
}

/* ---------- el rótulo: «El Valledor» en oro, manuscrito, y «apartamentos» con la llave y su hilo ---------- */
function rotulo(clase = 'rotulo__svg', marca = false) {
  const N = ROT.nombre, A = ROT.apartamentos;
  const ancho = N.x1 + 80, altoN = -N.y0 + 120;
  if (marca) return `<svg class="marca__svg" viewBox="0 ${N.y0 - 40} ${ancho} ${altoN + 40}" aria-hidden="true" focusable="false"><path d="${N.d}"/></svg><span class="marca__sub">apartamentos</span>`;
  // «apartamentos» a 0,42 del tamaño, alineado a la derecha bajo el nombre, como en el logo; la llave a su izquierda
  const s = 0.42, ax = ancho - A.x1 * s - 30, ay = 180 + -A.y0 * s;
  const ky = ay - 120;                       // la llave, a media altura de las letras pequeñas
  const kx1 = ax - 40, kx0 = kx1 - 560;
  const llave = `<g class="rotulo__llave">
    <ellipse cx="${kx0 + 30}" cy="${ky}" rx="50" ry="82" fill="none" stroke-width="26"/>
    <path d="M${kx0 + 80} ${ky}H${kx1}" fill="none" stroke-width="34" stroke-linecap="round"/>
    <path d="M${kx0 + 140} ${ky - 44}V${ky + 44}" fill="none" stroke-width="26" stroke-linecap="round"/>
    <path d="M${kx1 - 96} ${ky}V${ky + 84}H${kx1 - 40}M${kx1 - 8} ${ky}V${ky + 108}" fill="none" stroke-width="28" stroke-linecap="round" stroke-linejoin="round"/>
  </g>`;
  // el hilo verde que sale de la llave hacia la izquierda y se curva, como en el logo (un trazo de pincel)
  const hilo = PN.pincelada([[kx0 - 22, ky, 10], [kx0 - 140, ky + 30, 30], [kx0 - 330, ky + 70, 60], [kx0 - 520, ky + 50, 90], [kx0 - 640, ky - 20, 120], [kx0 - 690, ky - 120, 150]], 34, 2.2, 0.15, 1);
  const alto = 180 + (A.y1 - A.y0) * s + 40;
  const vx0 = Math.min(N.x0 - 20, kx0 - 720);
  return `<svg class="${clase}" viewBox="${vx0} ${N.y0 - 30} ${ancho - vx0} ${alto - N.y0 + 30}" aria-hidden="true" focusable="false">
  <path class="rotulo__nombre" d="${N.d}"/>
  <path class="rotulo__hilo" d="${hilo}"/>
  ${llave}
  <path class="rotulo__apart" transform="translate(${ax.toFixed(0)} ${ay.toFixed(0)}) scale(${s})" d="${A.d}"/>
</svg>`;
}

/* ---------- la ramita de brezo (la de la estación de hoy la pone js/sierras.js; sin JS, la del logo, en flor) ---------- */
function brezo() {
  // un tallo con ramitas; hojas como agujas; flores (campanillas) en la parte alta de cada ramita
  let semilla = 7;
  const azar = () => { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; };
  const ramas = [
    { x0: 60, y0: 230, x1: 34, y1: 40, c: [44, 150] },
    { x0: 62, y0: 230, x1: 70, y1: 18, c: [72, 120] },
    { x0: 64, y0: 230, x1: 104, y1: 58, c: [96, 150] },
    { x0: 61, y0: 230, x1: 128, y1: 120, c: [110, 190] },
  ];
  let tallos = '', hojas = '', flores = '', n = 0;
  ramas.forEach((r, k) => {
    tallos += `<path d="M${r.x0} ${r.y0}Q${r.c[0]} ${r.c[1]} ${r.x1} ${r.y1}"/>`;
    for (let t = 0.18; t <= 1.001; t += 0.055) {
      const m = 1 - t;
      const x = m * m * r.x0 + 2 * m * t * r.c[0] + t * t * r.x1, y = m * m * r.y0 + 2 * m * t * r.c[1] + t * t * r.y1;
      const lado = (Math.round(t * 100) % 2 ? 1 : -1);
      if (t < 0.62) hojas += `<path d="M${x.toFixed(1)} ${y.toFixed(1)}l${(lado * (7 + azar() * 4)).toFixed(1)} ${(-4 - azar() * 4).toFixed(1)}"/>`;
      else {
        const fx = x + lado * (4 + azar() * 4), fy = y + azar() * 3;
        flores += `<ellipse class="flor" data-n="${n++}" cx="${fx.toFixed(1)}" cy="${fy.toFixed(1)}" rx="${(3.6 + azar() * 1.6).toFixed(1)}" ry="${(4.8 + azar() * 1.8).toFixed(1)}" transform="rotate(${(lado * (18 + azar() * 20)).toFixed(0)} ${fx.toFixed(1)} ${fy.toFixed(1)})"/>`;
      }
    }
  });
  return `      <figure class="brezo" id="brezo" data-estado="flor">
        <svg class="brezo__svg" viewBox="0 0 150 240" aria-hidden="true" focusable="false"><g class="brezo__tallos">${tallos}</g><g class="brezo__hojas">${hojas}</g><g class="brezo__flores">${flores}</g></svg>
        <figcaption class="brezo__txt" id="brezo-txt">El brezo de la sierra, como en el logo: florece de finales del verano al otoño y el resto del año es una ramita verde.</figcaption>
      </figure>`;
}

/* ---------- la casa ---------- */
const materiales = () => `        <ul class="materiales">
          <li><span class="materiales__muestra materiales__muestra--castano" aria-hidden="true"></span><b>Castaño y roble</b><small>vigas, puertas y contraventanas</small></li>
          <li><span class="materiales__muestra materiales__muestra--pizarra" aria-hidden="true"></span><b>Pizarra del valle</b><small>esquinas, zócalo y tejado</small></li>
          <li><span class="materiales__muestra materiales__muestra--revoco" aria-hidden="true"></span><b>Revoco</b><small>el color tostado de la fachada</small></li>
        </ul>`;

/* ---------- los tres apartamentos: la casa en corte ---------- */
const EQUIPO = { lavadora: 'Lavadora', lavavajillas: 'Lavavajillas', horno: 'Horno', microondas: 'Microondas', nevera: 'Nevera con congelador', menaje: 'Menaje de cocina', menaje4: 'Menaje para 4', menaje6: 'Menaje para 6' };
const ALT = {
  'bodega-salon': 'Salón cocina de Bodega de Sierra: pared azul, sofá azul, mesa de comedor y ventana con contraventanas de madera',
  'bodega-comedor': 'La mesa de Bodega de Sierra junto a la ventana, con un vasar de madera en la pared azul',
  'bodega-dormitorio': 'Dormitorio de Bodega de Sierra: cama de 1,35 con cabecero de madera y apliques en la pared amarilla',
  'parra-salon': 'Salón de La Parra: sofá morado, televisión y la puerta a la cocina al fondo',
  'parra-chimenea': 'La chimenea de La Parra encendida, junto al sofá morado',
  'parra-cocina': 'Cocina de La Parra: horno, lavavajillas, campana y azulejo con cenefa azul',
  'parra-comedor': 'Comedor de La Parra: mesa redonda junto a dos ventanas con contraventanas',
  'parra-dormitorio': 'Dormitorio de La Parra: cama con colcha de rayas y pared morada',
  'parra-dormitorio-2': 'Segundo dormitorio de La Parra: cama con colcha roja y pared roja',
  'madrono-cocina': 'Cocina de El Madroño, bajo la cubierta, con la mesa puesta para el desayuno',
  'madrono-salon': 'Salón de El Madroño bajo las vigas de madera: chimenea, sofá verde y mesa',
  'madrono-comedor': 'La mesa de El Madroño bajo una ventana del tejado',
  'madrono-bano': 'Baño de El Madroño, con la puerta de entrada al fondo',
  'madrono-dormitorio': 'Dormitorio de El Madroño: cama de 1,35 con cabecero blanco y pared azul',
};
const NOMBRE = Object.fromEntries(D.apartamentos.map((a) => [a.id, a.nombre]));

function casaEnCorte() {
  // alzado en corte, 520 × 600: tejado de pizarra, tres plantas de revoco con esquinas de pizarra y la ladera que
  // entierra media bodega (la planta «terreira»)
  const X0 = 96, X1 = 424, Y = { pajar: [150, 262], vivienda: [262, 380], bodega: [380, 500] };
  const quoin = (x, y0, y1) => { let s = ''; for (let y = y0, k = 0; y < y1; y += 22, k++) s += `<rect x="${k % 2 ? x - 4 : x}" y="${y}" width="${k % 2 ? 26 : 18}" height="20" rx="1.5"/>`; return s; };
  const ventana = (x, y, w = 34, h = 46) => `<g class="corte__ventana"><rect x="${x}" y="${y}" width="${w}" height="${h}"/><path d="M${x + w / 2} ${y}V${y + h}M${x} ${y + h * 0.45}H${x + w}"/><rect class="corte__dintel" x="${x - 6}" y="${y - 9}" width="${w + 12}" height="7"/></g>`;
  const planta = (id, y0, y1, dentro) => `<g class="corte__planta" data-apto="${id}"><rect class="corte__muro" x="${X0}" y="${y0}" width="${X1 - X0}" height="${y1 - y0}"/>${dentro}<rect class="corte__marca" x="${X0}" y="${y0}" width="${X1 - X0}" height="${y1 - y0}"/></g>`;
  const pizarras = []; for (let y = 64; y < 150; y += 12) pizarras.push(`<path d="M${260 - (y - 40) * 1.95} ${y}H${260 + (y - 40) * 1.95}"/>`);
  return `<svg class="corte__svg" viewBox="0 0 520 600" role="img" aria-label="La casa en corte: abajo, medio enterrada en la ladera, la antigua bodega (Bodega de Sierra); en medio, la planta de la vivienda (La Parra); arriba, bajo el tejado de pizarra, el antiguo pajar (El Madroño)">
    <path class="corte__ladera" d="M0 430C60 432 80 436 ${X0} 438V600H0Z"/>
    <path class="corte__tierra" d="M0 430C60 432 80 436 ${X0} 438L${X1} 470C460 472 490 470 520 468V600H0Z"/>
    <path class="corte__linea-tierra" d="M0 430C60 432 80 436 ${X0} 438M${X1} 470C460 472 490 470 520 468"/>
    ${planta('madrono', ...Y.pajar, ventana(150, 186) + ventana(330, 186) + `<path class="corte__viga" d="M${X0} 172H${X1}"/>`)}
    ${planta('parra', ...Y.vivienda, ventana(140, 296) + ventana(243, 296) + ventana(340, 296))}
    ${planta('bodega', ...Y.bodega, ventana(160, 412, 34, 40) + `<rect class="corte__puerta" x="300" y="420" width="44" height="80" rx="2"/>`)}
    <path class="corte__terreira" d="M${X0} 438V500"/>
    <g class="corte__esquinas">${quoin(X0 - 8, 150, 500)}${quoin(X1 - 10, 150, 500)}</g>
    <path class="corte__tejado" d="M70 152L260 42L450 152Z"/>
    <g class="corte__pizarras">${pizarras.join('')}</g>
    <rect class="corte__chimenea" x="318" y="60" width="26" height="46"/>
    <path class="corte__alero" d="M64 154H456"/>
  </svg>`;
}

function fichas() {
  const ficha = (a) => {
    const camas = a.camas.map((c) => `${c.tipo.toLowerCase()} de ${c.medida}`).join(' y ');
    const fotos = a.fotos.slice(0, 3).map((f) => `<figure><img data-foto="${f}" alt="${esc(ALT[f])}" sizes="(max-width: 899px) 44vw, 15vw"></figure>`).join('');
    return `        <article class="ficha" id="ficha-${a.id}" data-apto="${a.id}" role="tabpanel" aria-labelledby="pestana-${a.id}">
          <header class="ficha__cab">
            <p class="ficha__fue">Era ${esc(a.fue)}</p>
            <h3 class="ficha__nombre">${esc(a.nombre)}</h3>
          </header>
          <dl class="ficha__cifras">
            <div class="ficha__cifra ficha__cifra--precio"><dt>Al día, todo el año</dt><dd><b class="cifra">${a.precio}</b><span class="cifra">€</span></dd></div>
            <div class="ficha__cifra"><dt>Personas</dt><dd><b class="cifra">${a.personas[0]}</b><span>a</span><b class="cifra">${a.personas[1]}</b></dd></div>
            <div class="ficha__cifra"><dt>${a.dormitorios === 1 ? 'Dormitorio' : 'Dormitorios'}</dt><dd><b class="cifra">${a.dormitorios}</b></dd></div>
          </dl>
          <p class="ficha__camas">${ico('cama', 22)}<span>${esc(camas.charAt(0).toUpperCase() + camas.slice(1))} (en metros).</span></p>
          <p class="ficha__fuego">${ico('chimenea', 30)}<span><b>${esc(a.salon)}.</b></span></p>
          <p class="ficha__historia">${esc(a.fueLargo)} ${esc(a.nota)}</p>
          <ul class="ficha__equipo" aria-label="Equipamiento de ${esc(a.nombre)}">
${a.equipo.map((e) => `            <li>${ico(e, 26)}<span>${EQUIPO[e]}</span></li>`).join('\n')}
            <li>${ico('bano', 26)}<span>Baño completo</span></li>
          </ul>
          <div class="ficha__fotos">${fotos}</div>
          <p class="ficha__acc"><a class="btn btn--oro" href="#reservar" data-reservar="${a.id}">Ver fechas<span class="vh"> de ${esc(a.nombre)}</span></a> <a class="enlace" href="#estancias">Ver todas las fotos</a></p>
        </article>`;
  };
  // de arriba abajo, como la casa: pajar, vivienda, bodega
  const orden = ['madrono', 'parra', 'bodega'].map((id) => D.apartamentos.find((a) => a.id === id));
  const pest = orden.map((a) => `          <a class="pestana" id="pestana-${a.id}" href="#ficha-${a.id}" data-apto="${a.id}"><span class="pestana__fue">${esc(a.fue.replace(/^la |^el /, ''))}</span><b>${esc(a.nombre)}</b><span class="cifra pestana__precio">${a.precio} €</span></a>`).join('\n');
  return `      <div class="corte" id="corte">
        <div class="corte__dibujo">
          ${casaEnCorte()}
          <nav class="corte__pestanas" aria-label="Los tres apartamentos, planta a planta">
${pest}
          </nav>
        </div>
        <div class="corte__fichas">
${orden.map(ficha).join('\n')}
        </div>
      </div>
      <p class="aptos__extra">${ico('sofa', 22)}<span>Cama supletoria (el sofá cama de 1,35): <b class="cifra">${D.precios.camaExtra} €</b> al día. Precios con IVA incluido, la misma tarifa todo el año.</span></p>`;
}
function vistazo() {
  const A = ['bodega', 'parra', 'madrono'].map((id) => D.apartamentos.find((a) => a.id === id));
  const filas = [['Era', (a) => a.fue], ['Precio al día', (a) => `${a.precio} €`], ['Personas', (a) => `${a.personas[0]} a ${a.personas[1]}`], ['Dormitorios', (a) => a.dormitorios],
    ['Camas', (a) => a.camas.map((c) => `${c.tipo.toLowerCase()} de ${c.medida}`).join(', ')], ['Chimenea', () => 'Sí'], ['Horno', (a) => (a.equipo.includes('horno') ? 'Sí' : 'No')]];
  return `      <div class="vistazo" id="vistazo">
        <h3 class="sub-tit">Los tres, de un vistazo</h3>
        <div class="tabla-caja" role="group" aria-label="Tabla comparativa de los tres apartamentos">
          <table class="tabla">
            <caption class="vh">Los tres apartamentos comparados</caption>
            <thead><tr><th scope="col"><span class="vh">Dato</span></th>${A.map((a) => `<th scope="col">${esc(a.nombre)}</th>`).join('')}</tr></thead>
            <tbody>
${filas.map(([h, f]) => `              <tr><th scope="row">${h}</th>${A.map((a) => `<td>${esc(f(a))}</td>`).join('')}</tr>`).join('\n')}
            </tbody>
          </table>
        </div>
      </div>`;
}
const ESTANCIAS = [
  ['salones', 'Salones y chimeneas', ['parra-salon', 'parra-chimenea', 'madrono-salon', 'bodega-salon']],
  ['cocinas', 'Cocinas', ['parra-cocina', 'madrono-cocina']],
  ['comedores', 'Comedores', ['parra-comedor', 'madrono-comedor', 'bodega-comedor']],
  ['dormitorios', 'Dormitorios', ['bodega-dormitorio', 'parra-dormitorio', 'parra-dormitorio-2', 'madrono-dormitorio']],
  ['banos', 'Baño', ['madrono-bano']],
];
function galeria() {
  const apto = (f) => NOMBRE[f.split('-')[0] === 'madrono' ? 'madrono' : f.split('-')[0]];
  const fila = ([id, titulo, fs]) => `          <section class="estancia" id="estancia-${id}" aria-labelledby="t-estancia-${id}">
            <h4 class="estancia__tit" id="t-estancia-${id}">${titulo}</h4>
            <div class="estancia__fila">
${fs.map((f) => { const F = FOTOS.get(f); return `              <figure style="--a:${(F.ancho / F.alto).toFixed(3)}"><img data-foto="${f}" alt="${esc(ALT[f])}" sizes="(max-width: 899px) 92vw, 30vw" data-hasta="1280"><figcaption>${esc(apto(f))}</figcaption></figure>`; }).join('\n')}
            </div>
          </section>`;
  return `      <div class="estancias" id="estancias">
        <h3 class="sub-tit estancias__tit">Por dentro, estancia a estancia</h3>
        <nav class="estancias__indice" aria-label="Estancias">
          <ol>
${ESTANCIAS.map(([id, t, fs]) => `            <li><a href="#estancia-${id}" data-estancia="${id}">${t}<span class="cifra">${fs.length}</span></a></li>`).join('\n')}
          </ol>
        </nav>
        <div class="estancias__filas">
${ESTANCIAS.map(fila).join('\n')}
          <p class="fino">Fotos de la casa. Las de dentro llevan un retoque suave y común de color para que se vean como lo que son: tres apartamentos de la misma casa.</p>
        </div>
      </div>`;
}

/* ---------- el desayuno ---------- */
const desayuno = () => `      <div class="desayuno__texto">
        <h2 class="sec-tit" id="t-desayuno">El desayuno, de casa</h2>
        <p class="sec-sub">${esc(D.desayuno.texto)} Lo que da la huerta y lo que se hace en la cocina:</p>
        <ul class="desayuno__lista">
          <li>${ico('hoja', 24)}<span>Kiwi de su huerta</span></li>
          <li>${ico('miel', 24)}<span>Miel del Valledor</span></li>
          <li>${ico('menaje', 24)}<span>Mermeladas caseras de arándano y de tomate</span></li>
          <li>${ico('cafe', 24)}<span>Galletas caseras, café, cacao, té y leche</span></li>
        </ul>
      </div>
      <figure class="desayuno__foto desayuno__foto--a"><img data-foto="desayuno-bizcocho" alt="Un bizcocho casero de molde y un tarro de mermelada en la mesa del desayuno" sizes="(max-width: 899px) 92vw, 34vw"></figure>
      <figure class="desayuno__foto desayuno__foto--b"><img data-foto="desayuno-galletas" alt="Magdalenas y rosquillas caseras en una cesta, con naranjas detrás" sizes="(max-width: 899px) 60vw, 22vw"></figure>
      <figure class="desayuno__foto desayuno__foto--c"><img data-foto="desayuno-pan" alt="Un pan de molde casero cortado en rebanadas" sizes="(max-width: 899px) 60vw, 22vw"></figure>`;

/* ---------- el valle del oro (#lugar) ---------- */
const valle = () => `      <ul class="valle__tres">
        <li><b>El oro.</b> ${esc(D.valle.oro)}</li>
        <li><b>El buey de oro.</b> ${esc(D.valle.buey)}</li>
        <li><b>El silencio.</b> ${esc(D.valle.silencio)}</li>
      </ul>`;
function lugarRespaldo() {
  const R = leerSi('data/lugar-rio.json');
  const rio = R && R.rio ? `Desde la casa se baja al río del Oro y, a ${num((Math.round(R.kmEmbalse * 10) / 10).toFixed(1))} km de la casa, empieza el embalse de Salime.` : 'Desde la casa, valle abajo, hasta el embalse de Salime.';
  return `      <div class="lugar__respaldo env">
        <figure class="lugar__foto">
          <img data-foto="valle" alt="El valle del Valledor: laderas verdes que bajan en uve hasta el río, con monte bajo y castaños" sizes="(max-width: 899px) 100vw, 80vw">
          <figcaption>El Valledor. ${rio}</figcaption>
        </figure>
      </div>`;
}

/* ---------- qué hay detrás de cada sierra ---------- */
const GRUPOS = { valle: 'Por el Valledor y Allande', alto: 'Por el Alto Navia y Salime', narcea: 'Hacia Cangas y Muniellos', fuera: 'Para llegar y salir' };
const FOTO_SITIO = { campel: 'campel', muniellos: 'muniellos' };
function distancias() {
  if (!DIST) { console.warn('  (sin data/distancias.json: va sin cifras)'); return '      <p class="fino">Las distancias están por confirmar.</p>'; }
  const fecha = new Date(DIST.fecha).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
  const filas = DIST.orden.map((id) => {
    const s = DIST.sitios[id];
    return `              <tr data-sitio="${id}"><th scope="row">${esc(s.nombre)}<small>${esc(s.tipo)}</small></th><td class="cifra">${kmTxt(s.km)} km</td><td class="cifra">${tiempoTxt(s.minutos)}</td><td>al ${PN.rumboTxt(s.rumbo)} (<span class="cifra">${Math.round(s.rumbo)}°</span>)</td><td>${esc(s.carreteras.slice(0, 3).join(', '))}</td></tr>`;
  }).join('\n');
  return `      <div class="brujula" data-modulo="brujula">
        <div class="tabla-caja brujula__tabla" role="group" aria-label="Tabla: a cuánto queda cada sitio">
          <table class="tabla dist__tabla">
            <caption class="vh">Kilómetros y minutos en coche desde la casa, y en qué dirección queda cada sitio</caption>
            <thead><tr><th scope="col">Sitio</th><th scope="col">Distancia</th><th scope="col">En coche</th><th scope="col">Hacia</th><th scope="col">Por</th></tr></thead>
            <tbody>
${filas}
            </tbody>
          </table>
        </div>
      </div>
      <p class="fino">Rutas de OSRM sobre OpenStreetMap, calculadas el ${fecha} desde la casa: tiempos sin tráfico ni paradas, orientativos (en estas carreteras de montaña, cuenta con algo más). Rumbos y cumbres: relieve del IGN. La Torre del Valledor, que también está en su lista, no aparece en OpenStreetMap: queda fuera hasta confirmar dónde está.</p>`;
}

/* ---------- peregrinos ---------- */
function peregrinos() {
  const B = DIST && DIST.sitios.berducedo;
  return `      <div class="peregrinos__texto">
        <h2 class="sec-tit" id="t-peregrinos">Peregrinos del Primitivo</h2>
        <p class="sec-sub">El Camino Primitivo pasa por Berducedo${B ? `, a <span class="cifra">${kmTxt(B.km)} km</span> de la casa por carretera (unos <span class="cifra">${B.minutos} min</span>)` : ''}.</p>
        <p class="peregrinos__taxi">${ico('taxi', 34)}<span><b>Te recogen en Berducedo</b> a la hora que les digas y te devuelven al mismo punto para que sigas tu camino.</span></p>
        <ol class="etapas" aria-label="Etapas que acaban en Berducedo">
${D.peregrinos.etapas.map(([a, b]) => `          <li><span>${esc(a)}</span><i aria-hidden="true"></i><span class="vh"> a </span><b>${esc(b)}</b></li>`).join('\n')}
        </ol>
        <p>${esc(D.peregrinos.desayuno)} Apartamento con cocina y baño completos para descansar entre etapa y etapa.</p>
        <p class="fino">El precio del servicio para peregrinos está por confirmar con la casa.</p>
      </div>
      <figure class="peregrinos__mapa">
        <img data-foto="mapa-ruta" alt="Mapa dibujado a mano de la etapa del Camino por Allande, con los pueblos, las fuentes y los albergues marcados en colores" sizes="(max-width: 899px) 92vw, 46vw">
        <figcaption>Su mapa de la etapa, dibujado a mano, con los puntos de interés del Camino por Allande.</figcaption>
      </figure>
      <figure class="peregrinos__foto"><img data-foto="camino" alt="Un mojón del Camino de Santiago con la concha y una mochila apoyada, entre helechos" sizes="(max-width: 899px) 50vw, 18vw"></figure>`;
}

/* ---------- reservar ---------- */
const reserva = () => `      <p class="demo" role="note">${ico('info', 22)}<span><b>Demostración:</b> así funcionaría su motor de reservas; no envía nada. Los días ocupados son de ejemplo.</span></p>
      <div class="sim" data-modulo="reserva">
        <div class="sim__respaldo">
          <p>Para reservar, la casa atiende por teléfono y por correo: dinos fechas, apartamento y cuántos sois.</p>
          <p class="sim__otra">${TEL} · ${CORREO}</p>
        </div>
      </div>`;

/* ---------- cómo llegar y contacto ---------- */
function contacto() {
  const ruta = (r) => {
    const s = r.sitio && DIST ? DIST.sitios[r.sitio] : (DIST && DIST.llegar && DIST.llegar[r.desde.toLowerCase()]) || null;
    return `          <div class="llegar__ruta"><dt>Desde ${esc(r.desde)}</dt><dd>${s ? `<span class="llegar__t cifra">${tiempoTxt(s.minutos)}</span><span class="llegar__km cifra">${kmTxt(s.km)} km</span>` : ''}<p>${esc(r.texto)}</p></dd></div>`;
  };
  // el punto: el centro de la casa en el Catastro (data/lugar-cumbres.json); el GPS de Turismo Asturias y OSM caen a 30 m
  const q = `${CASA.lat},${CASA.lon} (${D.nombre}, ${D.lugar.pueblo}, ${D.lugar.municipio})`;
  return `    <div class="env contacto__in">
      <div class="contacto__texto">
        <h2 class="sec-tit" id="t-contacto">Cómo llegar</h2>
        <p class="contacto__dir">${esc(D.lugar.calle)}, ${esc(D.lugar.pueblo)}<br><span class="cifra">${D.lugar.cp}</span> ${esc(D.lugar.municipio)}, ${esc(D.lugar.provincia)}</p>
        <p class="sec-sub">En los carteles y en el habla del valle, Tremado es «Tremao».</p>
        <dl class="llegar">
${D.llegar.map(ruta).join('\n')}
        </dl>
        <p class="fino">Tiempos y kilómetros de OSRM hasta la casa, sin tráfico ni paradas. Las indicaciones son las de la casa.</p>
      </div>
      <div class="contacto__lado">
        <figure class="contacto__cartel"><img data-foto="tremao" alt="Cartel de madera con la palabra «Tremao» al borde de la carretera, con el valle verde detrás" sizes="(max-width: 899px) 92vw, 36vw"><figcaption>Al final, el cartel de Tremao.</figcaption></figure>
        <ul class="contacto__medios">
          <li>${ico('tel', 24)}${TEL}<small>Teléfono</small></li>
          <li>${ico('correo', 24)}${CORREO}<small>Correo</small></li>
        </ul>
        <div class="mapa" id="mapa" data-q="${esc(q)}">
          <button class="mapa__btn" type="button" id="mapa-btn">${ico('mapa', 34)}<b>Ver el mapa</b><small>Se carga Google Maps, que puede poner sus cookies.</small></button>
        </div>
      </div>
    </div>`;
}

function creditos() {
  return `    <div class="pie__creditos">
      <h2 class="pie__h">Fotos y datos</h2>
      <p>Fotos y logotipo: los de la propia casa en su web; las de dentro llevan un retoque de color común. Cumbres, relieve y alturas: © Instituto Geográfico Nacional (MDT y Nomenclátor Geográfico Básico, CC BY 4.0). Carreteras, sitios y río: © colaboradores de OpenStreetMap (ODbL), rutas con OSRM. La casa, situada sobre el Catastro (Dirección General del Catastro). Iconos: Phosphor (MIT). Letras: Caveat Brush, Be Vietnam Pro, Kumbh Sans y Bai Jamjuree (SIL OFL).</p>
    </div>`;
}

/* ---------- los datos que leen los módulos ---------- */
function datos() {
  const json = (id, o) => `<script type="application/json" id="${id}">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
  const r2 = (v) => Math.round(v * 100) / 100;
  const sierras = {
    paso: CUM.paso, vistaPortada: { rumbo: CUM.vistaPortada.rumbo, ancho: CUM.vistaPortada.ancho },
    casa: { lat: CASA.lat, lon: CASA.lon, cota: CASA.cota },
    bandas: CUM.bandas.map((b) => ({ nombre: b.nombre, desde_km: b.desde_km, hasta_km: b.hasta_km, angulos: b.angulos.map(r2), visible: b.visible.map((v) => (v ? 1 : 0)).join(''), km: b.km ? b.km.map((k) => Math.round(k * 10) / 10) : null })),
    cumbres: (CUM.cumbres || []).map((c) => ({ nombre: c.nombre, rumbo: c.rumbo, km: c.km, cota: c.cota, banda: c.banda })),
    provisional: !!CUM.provisional,
    ventana: { foto: 'ventana', anchos: FOTOS.get('ventana').anchos, ancho: FOTOS.get('ventana').ancho, alto: FOTOS.get('ventana').alto },
  };
  const dist = DIST ? { fecha: DIST.fecha, casa: DIST.casa, grupos: GRUPOS, orden: DIST.orden, sitios: Object.fromEntries(DIST.orden.map((id) => {
    const s = DIST.sitios[id]; const f = FOTO_SITIO[id] && FOTOS.get(FOTO_SITIO[id]);
    return [id, { nombre: s.nombre, tipo: s.tipo, grupo: s.grupo, lat: s.lat, lon: s.lon, rumbo: s.rumbo, recta: s.recta_km, km: s.km, minutos: s.minutos, carreteras: s.carreteras, perfil: s.perfil, foto: f ? { n: f.nombre, anchos: f.anchos, ancho: f.ancho, alto: f.alto } : null }];
  })) } : null;
  const res = { contacto: { tel: C.telefono.tel, telTxt: C.telefono.texto, correo: C.correo }, camaExtra: D.precios.camaExtra,
    apartamentos: ['bodega', 'parra', 'madrono'].map((id) => { const a = D.apartamentos.find((x) => x.id === id); return { id: a.id, nombre: a.nombre, precio: a.precio, personas: a.personas, base: a.id === 'parra' ? 4 : 2 }; }),
    supuestos: { minimoNoches: 2 } };
  return [json('datos-sierras', sierras), dist ? json('datos-distancias', dist) : '', json('datos-reserva', res)].join('\n');
}

/* ---------- partes y ausentes ---------- */
const partes = (html, prof = 0) => html.replace(/<!--parte:([^\s>]+)\s*-->/g, (m, ruta) => {
  const f = path.join(RAIZ, ruta);
  if (!fs.existsSync(f)) { console.warn('  (falta ' + ruta + ')'); return `<!-- sin ${ruta} -->`; }
  if (prof > 3) throw new Error('Partes anidadas de más: ' + ruta);
  return partes(fs.readFileSync(f, 'utf8').trim(), prof + 1);
});
const DE_LUGAR = new Set(['css/lugar.css', 'js/lugar.js']);
const quitarAusentes = (html) => html
  .replace(/[ \t]*<link rel="stylesheet" href="(css\/[^"?]+)"[^>]*>\r?\n?/g, (m, r) => (DE_LUGAR.has(r) || existe(r) ? m : (console.warn('  (sin ' + r + ': se quita su <link>)'), '')))
  .replace(/[ \t]*<script src="(js\/[^"?]+)"[^>]*><\/script>\r?\n?/g, (m, r) => (DE_LUGAR.has(r) || existe(r) ? m : (console.warn('  (sin ' + r + ': se quita su <script>)'), '')));
for (const r of DE_LUGAR) if (!existe(r)) console.warn(`  (aún no está ${r}, de Lugar 3D: la etiqueta se queda y la página usa el respaldo)`);

const fuentes = fs.readdirSync(RAIZ).filter((f) => f.endsWith('.src.html'));
for (const src of fuentes) {
  let html = quitarAusentes(partes(fs.readFileSync(path.join(RAIZ, src), 'utf8')));
  const rep = (marca, fn) => { if (html.includes(marca)) html = html.split(marca).join(fn()); };
  rep('<!--sierras-respaldo-->', sierrasRespaldo);
  rep('<!--rotulo-->', () => rotulo());
  rep('<!--marca-->', () => rotulo('', true));
  rep('<!--brezo-->', brezo);
  rep('<!--sierras-404-->', () => sierrasSvg({ W: 1440, H: 420, arriba: 60, abajo: 390, centro: 300, anchoGrados: 70, gruesos: [16, 12, 10, 8], clase: 'sierras-404', par: 'xMidYMid meet', etiqueta: 'Las cuatro sierras, mirando hacia el noroeste: la ladera que hay detrás de la casa' }));
  for (const k of Object.keys(SEPARADORES)) rep(`<!--separador:${k}-->`, () => separador(k));
  rep('<!--materiales-->', materiales);
  rep('<!--corte-->', fichas);
  rep('<!--vistazo-->', vistazo);
  rep('<!--galeria-->', galeria);
  rep('<!--desayuno-->', desayuno);
  rep('<!--valle-->', valle);
  rep('<!--lugar-respaldo-->', lugarRespaldo);
  rep('<!--distancias-->', distancias);
  rep('<!--peregrinos-->', peregrinos);
  rep('<!--reserva-->', reserva);
  rep('<!--contacto-->', contacto);
  rep('<!--pie-360-->', pie360);
  rep('<!--creditos-->', creditos);
  rep('<!--menu-contacto-->', () => `${TEL}${CORREO}`);
  rep('<!--pie-donde-->', () => `${esc(D.lugar.calle)}, ${esc(D.lugar.pueblo)}<br><span class="cifra">${D.lugar.cp}</span> ${esc(D.lugar.municipio)}, ${esc(D.lugar.provincia)}`);
  rep('<!--pie-contacto-->', () => `${TEL}<br>${CORREO}`);
  rep('<!--pie-titular-->', () => `© <span id="anno">${new Date().getFullYear()}</span> ${esc(D.nombre)} · Registro de turismo <span class="cifra">${D.registro}</span> · ${esc(D.categoria)}`);
  rep('<!--datos-->', datos);
  html = html.replace(/<img\b([^>]*\bdata-foto="[^"]+"[^>]*)>/g, (m, a) => picture(a.replace(/\s*\/$/, '')));
  const destino = src.replace('.src.html', '.html');
  fs.writeFileSync(path.join(RAIZ, destino), html);
  console.log(`${src} → ${destino} (${(html.length / 1024).toFixed(0)} KB)`);
}
execFileSync(process.execPath, [path.join(RAIZ, 'versionar.mjs')], { stdio: 'inherit' });
