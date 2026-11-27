# Lugar 3D · «Las cuatro sierras» y «El valle del oro»

> **Cumbres entregadas, versión 2026-11-27 (1).** `data/lugar-cumbres.json` es el definitivo (esquema del ENCARGO);
> Web puede quitar `data/cumbres-provisional.json`. Después: `data/lugar-rio.json` (2) y el 3D (3).

Ficheros del agente Lugar 3D: `js/lugar.js`, `css/lugar.css`, `data/lugar-cumbres.json`, `data/lugar-rio.json`,
`data/lugar-escena.json`, `img/lugar/` (36 ficheros, 4,2 MB), `vendor/three-0.160.0.module.min.js` (Three.js r160,
MIT, copia propia), `scripts/lugar-*` y `ref/raw/lugar-cache/` (caché de descargas, 182 MB; `ref/` ya está en
`.gitignore`).

**Nadie ha visto el 3D pintado.** No se prueba con Playwright (reglas del PC): lo tiene que mirar Álvaro en su Chrome
(ver «Qué mirar»). Lo comprobado, en «Pruebas».

## 1. Las cuatro sierras (`data/lugar-cumbres.json`) · para la portada y el horizonte-brújula

| Dato | Valor | De dónde sale |
|---|---|---|
| Casa | 43,170272, −6,790332 · **407 m** | centro del edificio `000500400PH78B` del Catastro («Tremado 4», uso **Ocio y Hostelería**: 107 m² de aparcamiento en la planta 00, 215 m² «hotelero» en la 01 y 86 m² bajo cubierta; el único de Tremado con ese uso); cota del MDT05 |
| Ojo | 6 m sobre el suelo (413 m) | la ventana de `la_casa_4.jpg` mira por encima del tejado de la casa de abajo: planta alta |
| `vistaPortada` | **rumbo 97° (este), ancho 36,2°** | la silueta de la foto de la ventana casada con la calculada: error medio 0,13° (la segunda mejor, 0,28°, en otro rumbo y con otra inclinación) |
| Bandas | 0–2 · 2–2,7 · 2,7–3,8 · 3,8–60 km | ajustadas para que en la ventana asomen las cuatro (53 / 58 / 60 / 64 % de sus rumbos) y se apilen como los trazos del logo |
| Cumbres | 14, con nombre del IGN (Nomenclátor) y/o de OSM | cada una llega a la línea de su banda (±0,3°) donde esa banda asoma |

- **La ventana mira a la sierra del Valledor**: el Nomenclátor Geográfico Básico del IGN pone la «Sierra del
  Valledor» (alineación montañosa) a 86,7° y 4,7 km, y el paraje «El Valledor» a 98,9°: los dos dentro de la vista.
  En la ventana asoman, por nombre: Alto de Erañuela (1.254 m), Peña Dereita (1.327 m), Pico la Vieja (1.342 m) y Pico
  Gargalois (1.309 m) en la cresta (banda 4), y el Peñón de Bustelo (892 m, banda 2) delante. Pico Orúa (1.367 m)
  queda justo a la izquierda (72°).
- Cómo se casó la foto: `scripts/lugar-ventana.py` mide en la foto el borde relieve/cielo columna a columna (sin el
  collado del centro, por donde cae la nube y tapa el relieve), pasa píxeles a grados con el campo de un móvil (26 mm
  equivalentes: 67,3° de ancho; la escala se deja libre ±25 %) y prueba todos los rumbos.
- **La cota**: el MDT05 da 407 m en el centro de la casa (403–411 alrededor: está en ladera). El nodo «Tremado» de
  OSM dice 371 m: mal, manda el MDT.
- El GPS de Turismo Asturias cae a 27 m del centro de la casa y el nodo de OSM a 30 m: los dos están en el pueblo, no
  en la casa. En la ortofoto, la planta del Catastro y el tejado a cuatro aguas no casan al metro (2-3 m), lo normal.

### Cómo leerlo (para Web)

- `bandas[k].angulos[i]`: ángulo en grados sobre la horizontal del relieve de esa banda en el rumbo `i · 0,5°`
  (0 = norte, sentido horario). Bandas de cerca (k = 0) a lejos (k = 3).
- `bandas[k].visible[i]`: esa línea **asoma** por encima de todas las bandas de delante (0,05° o más) **y es una
  cresta**: ni sigue subiendo en los 250 m de detrás (si no, es una ladera cortada por el límite de la banda) ni es
  el suelo de al lado de casa que baja. Solo esos tramos van como trazo, igual que en el logo.
- De más: `bandas[k].km[i]` (distancia del punto que hace la línea), `cumbres[].banda` y `.angulo`, y `sierras[]`
  (las alineaciones montañosas del Nomenclátor del IGN con `aLaVista`: la sierra del Valledor y la de Orúa lo están).
- Detrás de la casa (de 225° a 360°) la ladera sube a 20–24°: en ese lado solo se ve la primera banda, muy alta. Es
  lo que hay: la casa está en la ladera oeste de un valle hondo.
- En la ventana los cuatro trazos van entre ~3° y ~12° sobre la horizontal (el más bajo, las laderas del valle a
  1,5-2 km; el más alto, la cresta de la sierra a 4-5 km).

## 2. El río (`data/lugar-rio.json`) · el recorrido del 3D

| Dato | Valor | De dónde sale |
|---|---|---|
| Río | **Río del Oro** | OSM (vías 1009068665, 1009068666, 655238753, en el sentido del agua) y el Nomenclátor del IGN, con el mismo nombre |
| Recorrido | **9,37 km**: 431 m de ladera de la casa al río y 8,9 km de río | la bajada es una recta de la casa al punto del río más cercano; el río, la geometría de OSM (Douglas-Peucker 3 m, ningún tramo de más de 100 m) |
| Cotas | casa 407 → río 262 → agua 213 m | MDT05; en el río, el fondo del valle suavizado ±30 m y sin subir nunca río abajo (el MDT no ve el agua ni los puentes) |
| Embalse | empieza en el **km 3,93** | primer punto del río dentro de la relación 18080578 de OSM («Embalse de Salime»); de ahí la vía sigue por el cauce anegado hasta el Navia (km 9,37) |
| Presa | a 5,47 km del final, rumbo 16° | OSM way/89754799 «Presa de Salime» (va en `vistas`, no en la ruta) |

- **El «río del valle» es el del Oro**: pasa a 431 m de la casa, abajo. El «Río Valledor» de OSM (en el IGN, «Río
  Iñaga/Río Valledor») es el afluente que baja del sur: se junta en el km 1,79. El río Trabaces se junta aguas arriba
  de la casa y no va como hito.
- Pueblos: nodos `place` de OSM con nombre a menos de 900 m del río, con su sitio de verdad (no el del río) y el km
  del punto más cercano: A Folgueirosa, Collada, San Salvador del Valledor, Cornollo, Bustarel, Boelle, San Bruno,
  Villarpedre y, junto al final, Pasarou, A Tartagueira, A Corula y Penadrada. Los nombres, como los trae OSM
  (`name:es` si lo hay).
- **Salcedo no se rotula**: su nodo de OSM cae en el agua del embalse (el MDT da ahí la lámina de agua).
- `vistas` (de más): la presa y los castros de OSM a menos de 1,5 km (Castro de Tremado, a 120 m de la casa; Castro
  El Cotrullón).
- **Minería romana de oro: no se señala.** Hay estudios (N. Santos Yanguas, *Gerión* 20, 2002; Sánchez-Palencia y
  Suárez, «La minería antigua del oro en Asturias») que hablan del distrito aurífero de Allande y de que los fosos del
  castro de Tremado pudieron hacerse con el agua de las labores, pero los yacimientos con nombre que citan son de otro
  «arroyo del Oro» (el de Berducedo a Bustantigo) y no hay una fuente oficial con su sitio en este valle (ni OSM ni el
  Nomenclátor los tienen). Por la regla del ENCARGO, nada.

## 3. El 3D «El valle del oro» (`js/lugar.js`)

Un recorrido que avanza con el scroll (escenario `position: sticky` dentro de una pista de 640 vh, 540 en el móvil;
sin GSAP ni secuestro del scroll: se sale bajando o subiendo, y con **«Saltar el valle»**, lo primero que encuentra el
teclado).

| Scroll | Cámara |
|---|---|
| 0 – 9 % | **La casa**: empieza sobre la calle, del lado bajo (la fachada con la bodega), a 15 m del suelo; se retira |
| 9 – 14 % | se pone detrás de la casa y mira a la **sierra del Valledor** (rumbo 97°, el de la ventana), con las cumbres rotuladas |
| 14 – 90 % | **baja al río y lo sigue** del km 0 al 9,4: unos 430 m por detrás y 260-400 m sobre el río, mirando 400 m por delante; trayectoria suavizada y calculada para que el relieve nunca tape el punto del río en el que se está |
| 90 – 100 % | **el embalse y la presa**: sube sobre el agua y pasa por encima del espolón (584 m) que tapa la presa desde la boca del río (el embalse hace una curva); desde encima, la presa de Salime al fondo, a 3,2 km, en el centro del encuadre y sin relieve delante (la línea de vista pasa a 33 m del suelo como poco) |

- **La casa** (Catastro `000500400PH78B`, en su marco: u a lo largo de la planta, v a lo ancho): cuatro volúmenes de
  las cajas de sus partes del Catastro: el **cuerpo** (part3 + part4, 8,5 × 14,9 m, dos plantas y el bajo cubierta
  del núcleo), la **trasera** (part2, dos plantas) y las dos **alas** de una planta (part1 y part5, más arriba en la
  ladera). Revoco ocre, **zócalo y esquinas de pizarra** (sillarejo a soga y tizón), ventanas de madera con
  **cargadero de madera** y vierteaguas, antepechos de forja en la fachada baja, puerta de la bodega, **tejados de
  pizarra a cuatro aguas** con alero de canecillos, una buhardilla hacia el valle y dos chimeneas forradas de
  pizarra con sombrerete. **De la planta salen los volúmenes y sus medidas; las alturas, los huecos y los colores, a
  ojo de sus fotos** (`La-Casa-1/2/3.jpg`). No lleva contraventanas: en sus fotos no se ven.
- **El suelo bajo la casa** (el único retoque del relieve): el MDT05 sube 8 m de un lado a otro de la planta. Dentro
  de la planta (1 m de margen, 5 de transición) se deja entre la cota de la fachada baja (403,3 m) y 2,6 m por
  encima: la bodega queda medio enterrada por el lado de arriba, que es lo que dice su web («terreira»). Cambia el
  relieve 4,7 m como mucho, en 24 celdas de 4 m.
- **Los vecinos de Tremado**: 58 edificios del Catastro a menos de 300 m, volúmenes con muros claros y tejado a
  cuatro aguas del color de su tejado en la ortofoto.
- **Relieve** a escala real: MDT05 remuestreado a 25 m en una caja de 15 × 12 km (50 m en el móvil y en `?ligera`),
  a 4 m alrededor de la casa y MDT25 a 400 m en un anillo de 72 × 70 km. Malla en teselas de 500 m: a 20 m junto al
  río y la casa, 50, 100 y 250 m al alejarse; un parche a 2,5 m en la casa.
- **Ortofoto PNOA**: una base de toda la caja (z13) y, según se acerca la cámara, la de cada bloque de 3 × 3 km del
  recorrido (14 de 20, z16 a 2,9 m/px; 5,9 en el móvil), de dos en dos; 0,29 m/px alrededor de la casa, con los
  tejados borrados (los edificios van en 3D).
- **El río** es una cinta apoyada en la malla (7 m de ancho, más estrecha cuando la cámara está cerca): lo andado en
  el oro de la marca (`--marca`), lo que queda en claro, y una marca redonda en el km actual.
- **El contador** (km de 9,4, el hito, la cota y «Siguiente: …») y la **tira** del perfil con los hitos como botones
  salen de `lugar-rio.json`. Los **rótulos**: los pueblos y el embalse cuando quedan a menos de 3,2 km por delante (5
  a la vez como mucho, 3 en el móvil) y solo si el relieve no los tapa; en el plano de la casa, las cumbres y la
  sierra del Valledor; al final, la presa.
- **El sol y la luna de ahora** (`Valledor.ahora()`, con `?fecha=` y `?hora=`): posición con las fórmulas de la NOAA
  (contra JPL Horizons: ±0,011°), color del cielo y de la luz según su altura, sol y luna dibujados en su sitio con su
  fase, estrellas de noche y las ventanas de arriba de la casa encendidas (halo dibujado, sin bloom). **Las sombras del
  relieve** se calculan en el navegador, sin GPU, en una rejilla de 360 × 288 (42 m; la mitad en el móvil) marchando
  hacia el sol por las alturas; se rehacen por tandas de 9 ms solo cuando el sol cambia (cada minuto). Junto a la casa,
  además, un mapa de sombras normal (±45 m). De noche, la sombra es la de la luna.

### Plan B (en el mismo hueco)

**El perfil real del recorrido** (SVG): la bajada y el río con sus cotas del MDT05, el agua del embalse desde el km
3,9, los 16 hitos como mojones con su nombre y su km, ejes de km y de cota (alturas exageradas, dicho en el pie),
cuatro cifras (9,4 km · 407 → 213 m · km 3,9 empieza el embalse · 12 pueblos), una **regla «Baja por el valle»**
(deslizador con teclado; también se arrastra sobre el perfil) que dice «km 7,0 · 213 m · sobre el agua del embalse,
a 1,3 km de Villarpedre», la lista de hitos (cada uno, un botón) y **la planta** del río con el norte arriba, el
tramo de embalse y la presa.

| Caso | Qué se ve |
|---|---|
| Escritorio con WebGL2 | la pista del 3D desde el principio; mientras carga, **el perfil dentro del escenario**; se enseña el 3D cuando han llegado la base, la ortofoto de la casa y la primera sombra (o a los 8 s) |
| Móvil (≤ 820 px o puntero grueso) o ahorro de datos | plan B + botón **«Ver el valle en 3D»** (Three.js y las imágenes no se piden hasta pulsar) |
| `?ligera` | el 3D con la calidad del móvil (relieve a 50 m, ortofotos pequeñas, sin antialias) |
| `prefers-reduced-motion`, `movimiento: false`, `densidad: 'sobria'`, sin WebGL2, `?sin-webgl` | plan B, sin botón |
| `navigator.webdriver` (Playwright) | plan B siempre; `?lugar=3d` lo fuerza (no usarlo con WebGL de verdad en pruebas) |
| En 3D | botones «Saltar el valle» y «Ver el perfil» |
| Si falla la carga o se pierde el contexto | vuelve solo al plan B |

## Para Web

1. **Cargar** (ya lo hace `index.src.html`): `css/lugar.css` en el `<head>` y `js/lugar.js` con `defer`, después de
   `js/ahora.js`. **Three.js no lo cargas tú**: `lugar.js` lo pide con `import()` a
   `vendor/three-0.160.0.module.min.js` solo cuando hace falta. Sin import map, sin CDN, sin nada de fuera.
2. **Montar**: `Valledor.lugar.montar(el, { movimiento, densidad, webgl })` → `{ destruir(), estado(), ver3d(),
   verPlano(), irA(km) }`. Escucha `valledor:densidad` (con «sobria» pasa al plan B). El resize lo vigila él mismo con
   un `ResizeObserver` e ignora los cambios de alto de la barra del móvil.
3. **Al montar, el plan B sustituye a tu respaldo** dentro del mismo div (y lo repone al destruir). Para comprobar
   en `verificar.mjs` que el hueco está bien sin pintar WebGL: `[data-modulo="lugar"]` con `data-montado="1"`,
   `data-modo="plano"` (con `navigator.webdriver` siempre es el plan B) y `.lugar__planob` visible; sin JS, tu respaldo.
4. **Clases**: la raíz es `.lugar-mod` (en el `[data-modulo="lugar"]`) y todo lo mío lleva prefijo `lugar__`. Tú usas
   `.lugar` y `.lugar__cab`: no chocan. El contenido del div se guarda y se repone al destruir.
5. **A sangre**: el módulo ocupa todo el ancho; el plan B y las fuentes se alinean solos con tu titular
   (`max-width: var(--ancho)`, `padding-inline: var(--gutter)`).
6. **Sticky**: `top: var(--lugar-arriba)`, que por defecto es tu `var(--cabecera)`. Ningún antepasado de
   `[data-modulo="lugar"]` puede llevar `overflow` (salvo el `overflow-x: clip` de `html` y `body`) ni
   `transform`/`filter`: se rompería el escenario pegado.
7. **Variables que lee** (las de `#lugar`): `--fondo`, `--superficie`, `--texto`, `--texto-suave`, `--marca` (el río
   andado, el perfil, la casa; se puede cambiar solo aquí con `--lugar-trazo`), `--linea`, `--foco`, `--gutter`,
   `--ancho`, `--cabecera`, `--letra-titular`, `--letra-texto`, `--letra-cifras`. El texto sobre el oro va en tinta
   (`#1a1505`). **Dentro del escenario del 3D los colores son fijos** (texto claro con velos sobre la imagen).
8. **Los datos para tus textos**: el río es el **río del Oro**; de la casa al embalse, 3,9 km; el recorrido entero,
   9,4 km; la presa, a 5,5 km del final. La sierra de la ventana es la **sierra del Valledor** (Nomenclátor del IGN).
9. **Privacidad**: el módulo no pide nada fuera de la web. Créditos a la vista en el pie del módulo: IGN (CC BY 4.0),
   OpenStreetMap (ODbL), Nomenclátor del IGN y Catastro. Conviene repetirlos en el aviso legal.
10. **Caché**: los `fetch` de `lugar.js` llevan la misma `?v=` que le ponga `versionar.mjs` al `<script>`. Si se
   rehacen solo los JSON o las imágenes, tocar `lugar.js` para que cambie la huella.

| Qué | Peso |
|---|---|
| Plan B (`lugar-rio.json` + `lugar-escena.json`) | **51 KB** |
| 3D escritorio, antes de enseñarse (Three.js 655 KB, alturas, base, lejos y la ortofoto de la casa) | **1,77 MB** |
| 3D escritorio, todo el recorrido (más 14 bloques de ortofoto, según avanza) | **3,95 MB** |
| 3D móvil, todo el recorrido | **1,81 MB** |
| `img/lugar/` entero (las dos calidades) | 4,2 MB |
| `lugar-cumbres.json` (lo usa Web) | 46 KB |

## Datos (cómo se rehacen)

```
python -I -X utf8 scripts/lugar-ventana.py          # la silueta de la foto de la ventana (una vez)
python -I -X utf8 scripts/lugar-cumbres.py          # Catastro, MDT05/25/200, OSM, IGN → data/lugar-cumbres.json
python -I -X utf8 scripts/lugar-cumbres.py --explora --rejilla   # tabla de bandas candidatas (para reajustarlas)
python -I -X utf8 scripts/lugar-rio.py              # OSM (río, pueblos, embalse, presa) + MDT → data/lugar-rio.json
python -I -X utf8 scripts/lugar-datos.py [compr.jpg] # alturas, ortofotos, casa, vecinos y el vuelo → img/lugar/, data/lugar-escena.json
node scripts/lugar-sol.mjs                          # el sol contra JPL Horizons
node scripts/lugar-prueba.mjs                       # pruebas (ver abajo); --sin-navegador: solo las de Node
```

`scripts/lugar-comun.py` es el utillaje común (de Camín de Muniellos y del horizonte de Alba). User-Agent genérico
`datos-mapa-script/1.0 (uso puntual)`, sin datos personales. Coordenadas locales en metros desde el centro de la
casa: x al este, z al sur, y = cota del MDT. Alturas en PNG RGB: `(R·256 + G) / 10 − 100` m. Si se cambia la caja de
la escena hay que borrar `ref/raw/lugar-cache/pnoa-*.png` (los mosaicos se guardan por nombre).

| Fuente | Servicio | Uso | Licencia |
|---|---|---|---|
| MDT05 / MDT25 / MDT200 IGN | WCS `servicios.idee.es/wcs-inspire/mdt` (`Elevacion4258_5`, `_25`, `_200`) | horizonte, cotas y relieve | CC BY 4.0, © IGN |
| PNOA | WMTS `www.ign.es/wmts/pnoa-ma` (z10, z13, z16, z19) y WMS para las comprobaciones | suelo | CC BY 4.0, © IGN |
| Nomenclátor Geográfico Básico | WFS `www.ign.es/wfs-inspire/ngbe` | nombres de cumbres, sierras y del río | CC BY 4.0, © IGN |
| Catastro | INSPIRE `wfsBU` y `Consulta_DNPRC` | la casa (uso y superficies) y los vecinos | © Dirección General del Catastro |
| OSM | Overpass (con espejos) | cumbres, río, pueblos, embalse, presa, castros | ODbL, © colaboradores de OpenStreetMap |
| JPL Horizons | API pública | solo validar el sol (no lo usa la web) | — |

## Pruebas

`node scripts/lugar-prueba.mjs` (servidor propio en el **8982**, un solo Chromium **con WebGL desactivado**,
1280×800 y 390×844, escala 1; se cierra al acabar; se niega a arrancar si hay otra prueba de Playwright en marcha).
Página de prueba: `scripts/lugar-prueba.html`. **Última pasada (2026-11-27, con el código final): 87 bien, 0 mal.**
Comprueba:

1. **Node**: el sol (21-jun a mediodía: 70,27°; **contra JPL Horizons, 48 instantes de 2026: ±0,011°** en acimut y
   altura, también con refracción), la frase del cielo, la interpolación del vuelo, el hito de cada km y la sombra
   del relieve con un muro inventado.
2. **Datos**: el contrato de `lugar-cumbres.json` (4 bandas × 720, las cuatro asoman en la ventana, «visible» sin
   contradicciones, cumbres sobre su línea, la casa a ≤ 35 m de los dos GPS, la sierra del Valledor en la vista) y de
   `lugar-rio.json` (km crecientes, suma de la geometría, el río no sube, hitos en orden y con su nodo de OSM, la
   presa), la escena, `img/lugar` sin ficheros de más y los pesos.
3. **Plan B** (escritorio y móvil): sin lienzo y sin pedir Three.js; el perfil con los 16 hitos; cifras; la regla;
   la lista; el cielo de `?fecha&hora`; créditos; sin scroll horizontal; sin errores; `destruir()`; y las cotas
   leídas de los PNG que usa el 3D (la casa, el agua del final, los hitos).
4. **Escena con un `WebGLRenderer` falso** (Three.js real, no pinta): monta sin NaN ni índices fuera de rango; la
   casa con sus piezas; contador, hito, siguiente y rótulos en seis km, en el 0, en la sierra y en el 1; la cinta
   apoyada en la malla; la cámara sobre el relieve; la sombra del relieve (21-jun a mediodía, 21-dic al atardecer, de
   noche); «Saltar el valle» con teclado; fuera de pantalla no pinta; «Ver el perfil»; `destruir()`; y el móvil (plan B
   con botón, sin pedir nada hasta pulsar; después, relieve a 50 m y ortofotos pequeñas).
5. **Three.js de verdad contra un contexto WebGL de pega** (sin GPU, no pinta): el `WebGLRenderer` auténtico recorre
   la escena entera sin errores ni avisos, y se guarda el texto final de cada shader en
   `ref/raw/lugar-cache/shaders/` para revisarlo.

**No comprobado**: nada se ha pintado con WebGL. Los shaders están revisados como texto, no compilados; ni la casa
vista, ni las sombras en la escena, ni los colores, ni los fps. Un error de GLSL solo se vería en Chrome (consola:
`THREE.WebGLProgram: Shader Error`).

## Rendimiento

Sin `transmission`, sin `RectAreaLight`, sin bloom (halos dibujados), colores en sRGB (`'#hex'`), sin ningún
`ShaderMaterial` propio (el cielo es una cúpula con el degradado en los vértices; el único GLSL añadido son doce
líneas en el Lambert de Three.js), DPR ≤ 1,5 (1,25 en el móvil) con bajada automática (DPR 1; luego sin mapa de
sombras y DPR 0,8 si los fotogramas pasan de 30 ms), mapa de sombras solo junto a la casa y recalculado solo cuando
cambia el sol, **se pinta solo cuando algo cambia** y nada fuera de pantalla. `?fps` enseña fps, calidad, DPR, altura
de la cámara, triángulos, llamadas, bloques y el sol.

## Qué mirar (Álvaro, en su Chrome)

Servidor en la carpeta de la web (`python -m http.server 8982`) y abrir
**`http://localhost:8982/scripts/lugar-prueba.html?fps`** (solo el módulo) o la página de Web. Lo primero:

1. **Que se pinte** y la consola sin `Shader Error`. Con `?fps`, si la calidad baja sola a 1 o 2, va justo.
2. **La casa** (primer 9 % del scroll): revoco ocre, esquinas y zócalo de pizarra, tejados de pizarra a cuatro aguas,
   la buhardilla hacia el valle. Las alturas y los huecos son a ojo: decir qué no se parece, con una captura.
3. **La sierra** (9-14 %): detrás de la casa, la sierra del Valledor con sus cumbres rotuladas; tiene que parecerse a
   la foto de la ventana (`la_casa_4.jpg`).
4. **El río**: que la cámara baje al río y lo siga sin marear ni meterse en el monte, que la cinta dorada no se hunda
   ni flote, y que los pueblos caigan en su sitio y no se monten. El valle es estrecho: mirar sobre todo los km 1-3.
5. **El embalse y la presa** (último 10 %): el agua (es la de la ortofoto), el paso por encima de la loma y la presa
   rotulada al fondo.
6. **La luz**: `?fecha=2026-12-21&hora=16:40` (el valle casi entero en sombra), `?hora=13:00` y `?hora=23:00`
   (estrellas, luna, ventanas encendidas).
7. **Móvil real**: el plan B, el botón «Ver el valle en 3D», que el scroll no se trabe y que los botones no tapen el
   contador. `?ligera` en escritorio da la misma calidad que el móvil.
8. Si va a menos de 5 fps: Chrome sin aceleración por hardware (`chrome://settings/system`).

## Trampas (de esta escena)

- **Overpass `out geom tags` no trae los miembros de una relación**: el embalse (relación multipolígono) se pide
  aparte con `out geom(caja)`; los puntos fuera de la caja vienen como `null`.
- **El nodo de un pueblo puede estar bajo el agua** (Salcedo): se filtra por la cota del MDT contra el nivel del agua.
- **El «arroyo del Oro» de la bibliografía minera no es este río del Oro**: no fiarse del nombre.
- **Buscar el desplazamiento Catastro → ortofoto por lo oscuro del tejado se va a las sombras** (que también son
  oscuras): no se corrige; se agranda el borrado de tejados.
- **Con bandas por distancia en un valle hondo, la banda lejana no asoma nunca** (a 15-60 km, 0 %): las bandas se
  ajustan a lo que se ve desde la ventana, no a distancias redondas.
- **Una banda puede tener su máximo en el borde** (una ladera que sigue subiendo): sin la prueba de «cresta» salen
  trazos falsos pegados debajo del de detrás.

## Pendiente

- Que Álvaro lo vea pintado (nadie lo ha visto).
- Las alturas, huecos y colores de la casa son a ojo de sus fotos; el reparto de plantas por volumen sale del
  Catastro y puede no ser exacto (el Catastro cuenta la bodega como planta 00).
- Las coordenadas de Turismo Asturias y OSM no caen en la casa (27 y 30 m): si Web pone un mapa, usar las de
  `lugar-cumbres.json` (Catastro).
- Minería romana: sin fuente oficial con su sitio en el valle, no se señala; si el dueño tiene una (la Carta
  Arqueológica de Allande del Principado), se podría añadir.
