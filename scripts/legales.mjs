/* Genera los *.src.html de las páginas legales y el 404 con una plantilla común (receta de ../camin-de-muniellos-web).
   Uso: node scripts/legales.mjs  (después, node construir.mjs)
   Titular: el de ref/DATOS-VALLEDOR.md (data/valledor.json), sacado del aviso legal de su web. Solo castellano;
   noindex en todas. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const D = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/valledor.json'), 'utf8'));
const T = D.titular, C = D.contacto;
const TEL = `<a href="tel:${C.telefono.tel}">${C.telefono.texto}</a>`;
const CORREO = `<a href="mailto:${C.correo}">${C.correo}</a>`;

const TITULAR = `<dl>
  <dt>Titular</dt><dd>${T.nombre}</dd>
  <dt>NIF</dt><dd>${T.nif}</dd>
  <dt>Domicilio</dt><dd>${T.domicilio}</dd>
  <dt>Nombre comercial</dt><dd>${D.nombre}</dd>
  <dt>Teléfono</dt><dd>${TEL}</dd>
  <dt>Correo</dt><dd>${CORREO}</dd>
  <dt>Registro de turismo</dt><dd>${D.registro} (${D.categoria})</dd>
</dl>
<p class="aviso">PENDIENTE: revisar estos textos con la casa antes de publicar. Esta web es una propuesta que nadie ha encargado todavía; los datos del titular son los del aviso legal de su web actual.</p>`;

const paginas = {
  'aviso-legal': {
    titulo: 'Aviso legal',
    cuerpo: `
<p>En cumplimiento del artículo 10 de la Ley 34/2002, de Servicios de la Sociedad de la Información y de Comercio Electrónico (LSSI-CE), estos son los datos del titular de esta web:</p>
${TITULAR}
<h2>Uso de la web</h2>
<p>Esta web informa sobre ${D.nombre}, tres apartamentos rurales en Tremado (Allande, Asturias). Los precios son los que publica la casa (tarifa única todo el año, IVA incluido); el precio final, la disponibilidad y las condiciones de cada estancia los confirma la casa por teléfono o por correo.</p>
<p>El calendario de «Elige fechas» es una <b>demostración</b> de cómo funcionaría un motor de reservas: los días ocupados son de ejemplo, no reserva nada, no envía nada y no pide datos personales. El botón «Escribir con estas fechas» solo abre tu programa de correo con un mensaje ya escrito; lo envías tú si quieres.</p>
<h2>Propiedad intelectual</h2>
<p>Los textos son de esta web y de la casa. El logotipo y las fotos son los que la casa publica en su web; las fotos de dentro llevan un retoque de color común. El nombre de la portada está escrito con una letra libre parecida a la del logotipo.</p>
<p class="aviso">PENDIENTE: confirmar con la casa el uso de sus fotos y de su logotipo, y pedirle las fotos originales.</p>
<p>Las cumbres, el relieve y las alturas salen del Modelo Digital del Terreno y del Nomenclátor Geográfico Básico del Instituto Geográfico Nacional: «© Instituto Geográfico Nacional», CC BY 4.0. Las carreteras, los sitios y las rutas son de OpenStreetMap (© colaboradores de OpenStreetMap, ODbL, <a href="https://www.openstreetmap.org/copyright">openstreetmap.org/copyright</a>), con el enrutador OSRM. La casa está situada sobre la cartografía del Catastro (Dirección General del Catastro).</p>
<p>Las letras Caveat Brush, Be Vietnam Pro, Kumbh Sans y Bai Jamjuree se usan con su licencia libre (SIL Open Font License) y van alojadas en esta misma web. Los iconos son de Phosphor (licencia MIT).</p>
<h2>Enlaces</h2>
<p>Los enlaces a Google Maps se abren en otra pestaña y llevan a servicios que no dependen de esta web.</p>`,
  },
  privacidad: {
    titulo: 'Política de privacidad',
    cuerpo: `
<h2>Quién es el responsable</h2>
${TITULAR}
<h2>Qué datos se tratan</h2>
<p>Esta web no tiene formularios, no pide datos personales y no los guarda. Si llamas o escribes a la casa, los datos que des (nombre, teléfono, correo, fechas) se usan solo para contestarte y, si reservas, para gestionar la estancia.</p>
<h2>Por qué y durante cuánto tiempo</h2>
<p>Para atender tu consulta o tu reserva (base legal: tu petición y, si reservas, el contrato). Se guardan mientras dure la relación y lo que obligue la ley.</p>
<h2>Con quién se comparten</h2>
<p>Con nadie, salvo lo que obliga la ley (el registro de viajeros).</p>
<h2>Tus derechos</h2>
<p>Puedes pedir el acceso, la rectificación, la supresión, la oposición, la limitación o la portabilidad de tus datos escribiendo a ${CORREO} o llamando al ${TEL}. Si crees que no se han respetado, puedes reclamar ante la Agencia Española de Protección de Datos (<a href="https://www.aepd.es">aepd.es</a>).</p>
<h2>Lo que guarda esta web en tu navegador</h2>
<p>Una sola cosa: <code>valledor-cookies</code> en el almacenamiento local, para recordar que ya has visto el aviso de cookies. Más detalles en <a href="cookies.html">cookies</a>.</p>
<p class="aviso">PENDIENTE: revisar con la casa (y con quien lleve su protección de datos) antes de publicar.</p>`,
  },
  cookies: {
    titulo: 'Política de cookies',
    cuerpo: `
<p>Esta web no usa cookies propias de análisis ni de publicidad.</p>
<h2>Lo que se guarda en tu navegador</h2>
<ul>
  <li><b>valledor-cookies</b> (almacenamiento local): recuerda que has visto el aviso, para no enseñártelo en cada visita. Es técnica y no caduca sola; puedes borrarla desde tu navegador.</li>
</ul>
<h2>Servicios de terceros</h2>
<ul>
  <li><b>Google Maps</b>: el mapa de «Cómo llegar» solo se carga si pulsas «Ver el mapa». A partir de ese momento, Google puede poner sus cookies.</li>
  <li><b>Rutas en Google Maps</b>: «Ver la ruta en Google Maps», en «Qué hay detrás de cada sierra», abre Google Maps en otra pestaña; hasta que lo pulsas, no se carga nada suyo.</li>
</ul>
<h2>Las letras, los dibujos y el 3D</h2>
<p>Las letras, las sierras de la portada, la brújula de distancias, el calendario y la escena en 3D se sirven desde esta misma web y se dibujan en tu navegador: no ponen cookies ni llaman a otros servidores.</p>
<p>Puedes volver a ver el aviso desde «Preferencias de cookies», en el pie de la página.</p>
<p class="aviso">PENDIENTE: si la escena en 3D de «El valle del oro» pide datos a otro servicio, añadirlo aquí. Ver LUGAR.md.</p>`,
  },
  accesibilidad: {
    titulo: 'Declaración de accesibilidad',
    cuerpo: `
<p>El titular se compromete a que esta web sea accesible conforme a la norma UNE-EN 301 549 (nivel AA de las WCAG 2.1).</p>
<h2>Situación de cumplimiento</h2>
<p class="aviso">PENDIENTE: completar tras la revisión de accesibilidad previa a la publicación.</p>
<p>La web se ha construido para poder usarse entera con el teclado y con lector de pantalla: contrastes de al menos 4,5:1 en el texto, foco visible, textos alternativos en las fotos, el horizonte de la portada y la brújula como deslizadores con flechas, el calendario con flechas, y animaciones que se quitan si tu sistema pide reducir el movimiento. Las sierras, la brújula y el 3D son un apoyo: la información está también en el texto y en tablas. El nombre de la casa en oro de la portada es su logotipo.</p>
<h2>Contenido de terceros</h2>
<p>El mapa de Google no depende de esta web: su accesibilidad es la de su servicio.</p>
<h2>Contacto</h2>
<p>Si encuentras una barrera, llama al ${TEL} o escribe a ${CORREO}. Te daremos la información en un formato accesible.</p>`,
  },
};

const cabeza = (titulo) => `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex, nofollow">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titulo} · El Valledor</title>
<link rel="stylesheet" href="css/fuentes.css">
<link rel="stylesheet" href="css/base.css">
<link rel="stylesheet" href="css/legal.css">
<link rel="icon" href="marca/favicon.svg" type="image/svg+xml">
<link rel="icon" href="marca/favicon-32.png" sizes="32x32" type="image/png">
</head>`;
const MARCA = `<a class="legal-marca" href="./" aria-label="El Valledor, apartamentos rurales: a la portada"><!--marca--></a>`;

for (const [nombre, p] of Object.entries(paginas)) {
  fs.writeFileSync(path.join(RAIZ, `${nombre}.src.html`), `${cabeza(p.titulo)}
<body>
<header class="legal-cab">
  <div class="env">
    ${MARCA}
    <a class="volver" href="./">Volver a la portada</a>
  </div>
</header>
<main class="legal">
  <div class="env">
    <h1>${p.titulo}</h1>
${p.cuerpo}
  </div>
</main>
<footer class="legal-pie">
  <div class="env">
    <a href="aviso-legal.html">Aviso legal</a>
    <a href="privacidad.html">Privacidad</a>
    <a href="cookies.html">Cookies</a>
    <a href="accesibilidad.html">Accesibilidad</a>
  </div>
</footer>
</body>
</html>
`);
  console.log(`${nombre}.src.html`);
}
// el 404: las cuatro sierras mirando a otro lado (el norte, la ladera de detrás de la casa) y la vuelta a la portada
fs.writeFileSync(path.join(RAIZ, '404.src.html'), `${cabeza('Página no encontrada')}
<body class="no-hay">
  <main class="no">
    <div class="no__dibujo">
<!--sierras-404-->
    </div>
    <h1>Esta página no se ve desde la casa</h1>
    <p>La que buscas no existe o ha cambiado de sitio. Las cuatro sierras siguen donde estaban, en Tremado, en el valle del río Valledor.</p>
    <p class="no__acc"><a class="btn btn--oro" href="./#reservar">Ver fechas</a><a class="btn btn--linea" href="./">Volver a la portada</a></p>
  </main>
</body>
</html>
`);
console.log('404.src.html');
