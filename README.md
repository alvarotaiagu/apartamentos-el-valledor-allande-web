# El Valledor · «Las cuatro sierras»

Propuesta de web para **Apartamentos Rurales El Valledor** (Calle Tremado s/n, 33887 Allande, Asturias; registro
AR0801, 3 llaves): una casa de labranza del siglo XIX restaurada con castaño, roble y pizarra, con tres apartamentos
(Bodega de Sierra, La Parra y El Madroño) en el valle del río Valledor. **No la han encargado.** Una sola página
(`index.html`) más legales y 404. **En local, sin publicar y sin commits.** `noindex, nofollow` en todas las páginas.
Solo castellano.

Encargo: `ENCARGO.md`. Datos: `ref/DATOS-VALLEDOR.md` → `data/valledor.json` (lo que no está ahí, en `PENDIENTES.md`).
El 3D («El valle del oro»), las cumbres (`data/lugar-cumbres.json`) y el río son del agente Lugar 3D: sus notas, en
[`LUGAR.md`](LUGAR.md).

## El concepto

**Su logo hecho real: los cuatro trazos de pincel son las cuatro sierras que se ven desde la casa.**

- **Portada** (`js/sierras.js` con `js/pincel.js`): las cuatro bandas de cumbres reales calculadas por Lugar con el
  relieve del IGN (de cerca a lejos: las laderas del valle, las lomas, los cordales y las cumbres), dibujadas como el
  pincel del logo: grosor que varía (ruido pegado al rumbo, para que no «hierva» al girar), puntas que se afinan y
  **solo los tramos que asoman** por encima de la sierra de delante (`visible[]`). Mira a la **vista de la ventana**
  (rumbo 97°, la sierra del Valledor, casada por Lugar con la foto `la_casa_4.jpg`).
  - «El Valledor» en oro, manuscrito (Caveat Brush en **trazados SVG**, no el logo redibujado) y «apartamentos» con la
    **llave de oro** dibujada en vector y su hilo verde (un trazo del mismo pincel).
  - La **ramita de brezo** del logo, sobre la sierra de delante, con el estado de la estación de hoy (`?fecha=`):
    verde de diciembre a julio, botones a principios de agosto, en flor hasta el 20 de octubre y «pasando la flor»
    hasta final de noviembre. Una frase lo dice («Finales de noviembre: el brezo de la sierra está pasando la flor.»),
    sin fingir dato en vivo.
  - **Gesto**: arrastrar en horizontal (ratón o dedo, `touch-action: pan-y`) **gira el horizonte** los 360° reales; los
    nombres de las 14 cumbres comprobadas (Nomenclátor del IGN / OSM, de Lugar) aparecen en su sitio con su cota y su
    distancia; al soltar vuelve despacio a la ventana. Con teclado es un deslizador (flechas ±5°, Re Pág/Av Pág ±45°,
    Inicio = la ventana).
  - **Al bajar** (con movimiento, versión «Sierras»): la portada se ancla y las cuatro sierras se separan en profundidad
    (la de delante baja 0,78 de la pantalla; la de lejos, 0,14); entre ellas se abre la **foto de la ventana**
    (3200 px, nítida), recortada entre la silueta y la sierra de delante, hasta llenar la pantalla. Sin movimiento, la
    portada es una pantalla quieta y la foto de la ventana va en «La casa».
- **El pie lo cierra**: la portada enseña 36° del horizonte; el pie da **la vuelta entera**, las cuatro sierras en los
  360° con los puntos cardinales, y el logo tal cual (su PNG, con el blanco vuelto transparente).

Lectura de diseño (`design-taste-frontend`): web de alojamiento para quien decide y reserva, lenguaje de marca (el
pincel y el oro del logo) y de dato real (rumbos, km de OSRM, precios); diales 7 / 5 / 3. Un solo tema, claro, de
niebla de valle; `#lugar` es el único tramo oscuro (contrato con el 3D), en el petróleo de su web. Formas: botones y
mandos en **píldora** (la punta redonda del pincel), cajas y fichas 10 px, fotos 4 px. Sin modo oscuro: la portada es
el logo sobre su papel, y el contrato con Lugar fija `#lugar` como el único tramo oscuro.

### Las letras (autoalojadas en `fuentes/`, SIL OFL; `scripts/fuentes.py`)

- **Caveat Brush**: la manuscrita de pincel, estrecha y derecha, más parecida a «El Valledor» del logo (se probaron
  diez: Caveat Brush, Kalam, Playwrite ES, Edu AU, Grape Nuts, Pangolin, Mynerve, Sriracha, Gochi Hand…). Solo en
  trazados (`scripts/rotulo.py` → `data/rotulo.json`): la página no descarga la letra.
- **Be Vietnam Pro** fina (300): titulares. **Kumbh Sans**: texto. **Bai Jamjuree**: cifras (precios, km, minutos).

Las cuatro tienen €, ñ, tildes, ¡ ¿ y « » (lo comprueba `scripts/fuentes.py`). Ninguna estaba en la cartera.

### Los colores (`css/base.css`; `node scripts/paleta.mjs`: todas las parejas llegan a su mínimo)

| Uso | Color |
|---|---|
| Marca: el nombre, la llave, los detalles | **oro `#D8A800`**, medido en el PNG del logo (216, 168, 0) |
| Botón principal | el oro **con texto de tinta** `#17211D` (7,5:1; APCA Lc 58 frente a 48 del blanco) |
| Oro como texto y foco | `#765A00`, el mismo matiz oscurecido (5,7:1 sobre el fondo) |
| Las cuatro sierras (de cerca a lejos) | `#187E42` verde vivo · `#2A543C` verde oscuro · `#5A6C30` oliva · `#606024` oliva lejana (medidos en el PNG) |
| Brezo | `#7E4677` (el morado del PNG, saturado lo justo) |
| Fondo / alterno / cajas | `#EFF2EC` niebla · `#E4E9E1` · `#F8FAF6` |
| Texto / secundario | `#17211D` · `#4A5650` |
| `#lugar` (oscura) | fondo `#0F2425` (el petróleo `#002627` de su web), texto `#ECF1EC`, oro de texto `#E3B72A` |

El nombre en oro puro de la portada es logotipo (exento de contraste); como texto, el oro siempre va oscurecido.
Ningún texto se apaga con opacidad: se apaga con color (lo mide `verificar.mjs` en el navegador).

## Las secciones

1. **Portada «Las cuatro sierras»** (arriba). Nombre, una frase (≤ 20 palabras) y dos botones: «Ver fechas» y «Los tres
   apartamentos».
2. **La casa**: `La-Casa-2.jpg` grande y nítida (2048 px, nitidez 0,76), siglo XIX, castaño, roble y pizarra con una
   muestra de cada material, el jardín y el cielo de estrellas.
3. **Los tres apartamentos: la casa en corte.** Un alzado en corte dibujado (tejado de pizarra, revoco, esquinas de
   pizarra, la ladera que entierra media bodega): **pajar** (El Madroño) arriba, **vivienda** (La Parra) en medio y
   **bodega «terreira»** (Bodega de Sierra) abajo. Cada planta y su pestaña abren su ficha: lo que fue, cifras grandes
   (precio al día, personas, dormitorios), camas, **la chimenea como punto fuerte**, su nota propia (el vino del río
   Oro, las parras, el madroño y sus borrachines), servicios con icono y tres fotos. Debajo, la cama supletoria (10 €).
   Después, **la galería por estancias** (salones y chimeneas, cocinas, comedores, dormitorios, baño): índice fijo que
   marca la que se ve, fotos sin marco, la misma altura por fila y el apartamento al pie de cada una.
4. **El desayuno, de casa**: kiwi de su huerta, miel del Valledor, mermeladas caseras y galletas; tres fotos suyas.
5. **El valle del oro** (`#lugar`, oscura): el oro de los romanos, el buey de oro y el Valle del Silencio, una frase
   cada uno, y el hueco del 3D (Lugar). Respaldo de la Web: la foto del valle.
6. **Qué hay detrás de cada sierra** (`js/brujula.js`): el **horizonte-brújula**. Las mismas cuatro sierras en una tira
   que se arrastra; los 16 sitios clavados en su **rumbo real desde la casa**, sobre la cumbre que los tapa. Al elegir
   uno (en el horizonte o en la lista), el horizonte gira hasta él y la ficha da km y minutos (OSRM), carreteras, **qué
   sierra lo tapa** («Hacia el norte (15°) desde la casa, lo primero que se ve son las laderas del valle, a 0,3 km.
   Berducedo queda a 7,2 km en línea recta: detrás»), el perfil de altura (MDT del IGN) y la ruta en Google Maps. «Tengo 30 min / 1 hora / medio día».
   Sin JS, una tabla.
7. **Peregrinos del Primitivo**: Berducedo a 14,3 km (17 min), el taxi de ida y vuelta, las dos etapas que acaban en
   Berducedo y su mapa dibujado a mano. Sin precio (el de 21 € es viejo).
8. **Elige fechas** (`js/reserva.js`): **simulador marcado** «Demostración: así funcionaría su motor de reservas; no envía
   nada». Los tres apartamentos con sus precios reales, dos meses, días ocupados **de ejemplo** (siempre los mismos),
   personas, cama supletoria, total con IVA y dos salidas de verdad: un `mailto:` con el apartamento y las fechas
   escritas y el teléfono. Supuestos marcados en la propia página: estancia mínima de 2 noches y cuándo se cobra la cama
   supletoria. No pide datos personales.
9. **Cómo llegar y contacto**: sus indicaciones desde Oviedo, Madrid y Lugo con los tiempos de OSRM (2 h 04, 6 h 33 y
   1 h 56), «Tremao» en los carteles (con su foto del cartel), teléfono, correo y Google Maps **solo al pulsar**, en el
   punto de la casa del Catastro.

Legales (`scripts/legales.mjs`) con el titular de DATOS (María del Rosario Blanco Álvarez, NIF 71874416Z). Aviso de
cookies. 404 propia: «Esta página no se ve desde la casa», con las cuatro sierras mirando al noroeste.

## Fotos (regla dura del encargo)

- Solo las suyas (`ref/origen/web/`). Fuera: los banners con texto (La Oferta, The Offer, Peregrinos, Pilgrims, El
  Panorama), `Velas.png`, `Peregrino-2` y `Suroccidente-10` (talla repetida) y las de personas de espaldas (`Home_8`,
  `El-Valledor-18`, `el_valledor_26`). Lo comprueba `verificar.mjs`.
- Nitidez medida antes de usar (`scripts/fotos.py` la imprime): la casa 0,76 y la ventana 0,73.
- **Interiores**: una gradación suave y común (balance a medias hacia neutro, saturación ×0,8, sombras del flash un
  punto arriba, un tono común algo cálido), a 1600 px como mucho, nunca a pantalla completa.
- Rotulados por sitio solo los que se reconocen sin duda: la braña del Campel (el nombre del fichero) y Muniellos (el
  cartel de la Reserva). Lo demás, sin pie de sitio.

## Datos (cómo se rehacen)

```
python -I -X utf8 scripts/fuentes.py     # fuentes/ + css/fuentes.css (+ el TTF de Caveat Brush para el rótulo)
python -I -X utf8 scripts/rotulo.py      # «El Valledor» y «apartamentos» en trazados → data/rotulo.json
python -I -X utf8 scripts/fotos.py       # img/fotos/ (WebP y JPG, nunca amplía; interiores con la gradación) + img/og.jpg
python -I -X utf8 scripts/marca.py       # marca/logo.png (transparente), favicons y manifest
node scripts/iconos.mjs                  # Phosphor «light» (MIT) → partes/iconos.html
node scripts/distancias-rutas.mjs        # sitios (OSM por id) y rutas OSRM desde la casa de Lugar → ref/raw/rutas.json
python -I -X utf8 scripts/perfiles.py    # perfiles de altura (MDT25/MDT200 del IGN) → data/distancias.json
node scripts/legales.mjs                 # *.src.html de las legales y el 404
node scripts/paleta.mjs                  # contraste (sale con 1 si algo no llega)
node construir.mjs                       # partes + datos → *.html; versionar.mjs pone ?v=<huella>
node verificar.mjs                       # Playwright, puerto 8981 (o PUERTO=8991 si está ocupado)
```

- **La casa y las cumbres**: `data/lugar-cumbres.json` (Lugar 3D; la casa, el edificio del Catastro 000500400PH78B).
  Si se rehace, `node construir.mjs` y listo: la portada, la brújula, los separadores, el pie y el 404 salen de ahí
  con el mismo pincel. Si cambia la casa, también `distancias-rutas.mjs` y `perfiles.py`. El provisional
  (`data/cumbres-provisional.json`) no hizo falta: Lugar entregó las cumbres antes de dibujar.
- **Distancias: solo OSRM**, desde la casa del Catastro. Sitios comprobados en OSM (2026-11-27): Berducedo, Pola de
  Allande, San Emiliano, Tejo de Lago, Sobreiral (alcornocal) de Boxo, A Braña de Campel, Castro de San Chuís, Museo
  Etnográfico de Grandas de Salime, Presa de Salime, Castro de Chao Samartín, Cangas del Narcea, Monasterio de Corias,
  Centro de recepción de Muniellos (Tablizas), Oviedo, Aeropuerto de Asturias y Lugo (y Madrid, solo para llegar).
  **La Torre del Valledor no está en OSM**: fuera hasta confirmar dónde está.

## Módulos y contrato

| Módulo | Agente | Hueco | Ficheros |
|---|---|---|---|
| `sierras` | Web | `#sierras` (respaldo: el dibujo fijo de la ventana) | `js/sierras.js`, `js/pincel.js`, `<script id="datos-sierras">` |
| `lugar` | Lugar 3D | `#lugar [data-modulo="lugar"]` (respaldo: la foto del valle) | `js/lugar.js`, `css/lugar.css`, `img/lugar/`, `data/lugar*.json` |
| `brujula` | Web | `[data-modulo="brujula"]` (respaldo: la tabla) | `js/brujula.js`, `<script id="datos-distancias">` |
| `reserva` | Web | `[data-modulo="reserva"]` (respaldo: teléfono y correo) | `js/reserva.js`, `<script id="datos-reserva">` |

`Valledor.<mod>.montar(el, { movimiento, densidad, webgl })` → `{ destruir() }`. `main.js` monta las sierras al cargar
y el resto al acercarse (900 px); si un módulo falla, vuelve su respaldo. `js/ahora.js` va el primero:
`Valledor.ahora()` con `?fecha=` y `?hora=`. Eventos: `valledor:resize` (resizes de verdad, no la barra del móvil) y
`valledor:densidad`. La Web no carga Three.js. Sin GSAP ni Lenis.

## Mando de densidades (solo con `?revision`)

`index.html?revision` enseña «Versión: **Sierras** / **Sobria**» abajo a la izquierda (se aparta mientras está el aviso
de cookies). Sin `?revision` no existe.

- **Sierras** (cargada): el gesto del horizonte, la separación al bajar con la foto de la ventana y un **separador** al
  principio de cada sección, cada uno un trozo real del horizonte mirando a otro rumbo (97°, 172°, 15°, 40°, 300°).
- **Sobria**: las sierras solo donde significan algo (la portada, quieta, y el pie), sin gesto ni separación, y
  **añade** dos tablas: «Los tres, de un vistazo» y la tabla de distancias junto a la brújula.

### Receta de borrado (antes de enseñársela al cliente como web suya)

1. `partes/cabeza.html`: borrar desde `// MANDO DE MAQUETA` hasta `// fin del MANDO DE MAQUETA`.
2. `partes/pie.html`: borrar desde `<!-- MANDO DE MAQUETA` hasta `<!-- fin del MANDO DE MAQUETA -->`.
3. `js/main.js`: borrar el bloque `/* ============ 11. MANDO DE MAQUETA` … `/* fin del MANDO DE MAQUETA */`.
4. `css/estilos.css`: borrar desde `/* ============ MANDO DE MAQUETA` hasta `/* fin del MANDO DE MAQUETA */`.
5. `node construir.mjs && node verificar.mjs` (el bloque 1 comprueba esta receta sobre copias en memoria).

## Nivel (§5 bis) y «no repetir» (§3 bis)

- **Fórmula rota**: sin cortina, sin pila sticky, sin marquesina, sin cursor propio, sin letra a letra, sin botones
  magnéticos, sin GSAP ni Lenis. **Piezas propias**: el pincel que convierte las cumbres reales en los trazos del
  logo, el horizonte que gira, la casa en corte y la brújula de rumbos reales.
- **Gesto táctil del hero**: arrastrar el horizonte (probado con toques reales por CDP, bloque 11).
- **El objeto se completa en el pie**: los 360° de las cuatro sierras.
- **Foco con forma propia**: un marco fino y, debajo, una pincelada de sierra (dos lomas que se afinan en las puntas),
  hecha con el mismo pincel; en `#lugar` y en el aviso de cookies, en el oro claro.
- **Menú §5 bis**: rótulo del hero en trazados SVG.

`node ../plantillas-negocios-web/scripts/repeticion.mjs ../apartamentos-el-valledor-allande-web` (2026-11-27): en las
últimas diez webs no domina ninguna pieza; «apartamentos-el-valledor-allande-web usa: ninguna del kit (crema + acento
chillón: fondo #EFF2EC)» → **Repite 0 de las dominantes (tope 2)**. El fondo es una niebla fría verdosa, no crema.

## Rendimiento

Medido el 2026-11-27 en `verificar.mjs` (bloque 10: 412×915, escala 1, CPU ×4, 4G lenta 1,6 Mb/s y 150 ms, 3D vacío):
**LCP 1,35 s** (el texto de la portada, `.portada__sub`: el nombre va en trazados SVG) y **dos tareas largas al cargar,
de 124 y 233 ms** (montar las sierras y la página, con la CPU estrangulada); **girar el horizonte con teclado: 36 ms**
hasta el siguiente fotograma (INP aproximado; el de un móvil real, sin medir). Sin canvas ni WebGL en la parte de la Web (el 3D tiene su presupuesto en `LUGAR.md`): todo es SVG
vectorial (nítido a cualquier tamaño y densidad, sin tope de DPR que fijar). **Sin bucle fijo**: la portada solo se
repinta al girar, al volver a la ventana y con el scroll mientras está a la vista (IntersectionObserver); la foto de
la ventana se pide al empezar a bajar o con el navegador en reposo, al ancho justo (DPR ≤ 2). Los separadores se
dibujan al acercarse. `index.html` pesa 196 KB (29 de cumbres en línea, 20 del rótulo en trazados, 18 de iconos).

## Verificación

`node verificar.mjs` (2026-11-27, puerto 8981, una sola pasada final): **162 bien, 0 mal**. Once bloques: archivos,
textos, fotos, contrato y receta de borrado del mando; portada a cinco tamaños y el brezo en cinco fechas (y sin
`js/sierras.js`); la casa, la casa en corte y la galería; el hueco del 3D (el módulo de Lugar montado en su plan B, sin
WebGL, y ningún antepasado con overflow, transform ni filter), el desayuno y peregrinos; la brújula (puntos en su rumbo,
filtros, arrastre y teclado); el simulador; mapa y cookies; móvil (menú, anchos, la barra del navegador); sin JS,
legales y 404; foco, contraste medido en el navegador, mando y rendimiento; y, con movimiento, el gesto con ratón y con
dedo (CDP), la separación al bajar y el pie. El 3D no se pinta (Three.js se sirve vacío). Antes de la pasada final,
los bloques se pasaron sueltos mientras se escribían: cayeron y se arreglaron el orden de las flores pasadas del brezo
(todas a la vez), el índice de la galería (marcaba la estancia de arriba), el contraste de los días pasados del
calendario y el gesto con el dedo (la captura implícita del navegador soltaba el arrastre al primer movimiento).

## Qué mirar en Chrome

**Nadie ha visto la web pintada**: las pruebas miden comportamiento, no aspecto (sin capturas, por las reglas del PC).
Lo único mirado son imágenes de prueba hechas con Python, sin navegador: los trazos de la portada a 1440×900 y
390×844 y el rótulo con la llave.

1. **La portada**: que los cuatro trazos se lean como los del logo (grosor, puntas) y no como un gráfico; que el oro
   del nombre aguante sobre la niebla; la ramita de brezo en su sitio (`?fecha=2026-09-12` en flor,
   `?fecha=2026-03-25` verde).
2. **Girar el horizonte** (ratón y dedo): que los nombres de las cumbres no se monten y que la vuelta a la ventana sea
   «despacio» pero no pesada. Detrás de la casa (225° a 360°) la ladera sube a 24°: se ve un solo trazo muy alto (es lo
   real).
3. **Bajar desde la portada**: que la foto de la ventana se abra entre las sierras sin cortes raros y que el texto se
   vaya a tiempo.
4. **La casa en corte**: proporciones del dibujo y que las pestañas caigan a la altura de su planta.
5. **La brújula**: arrastrar, «Tengo 30 min», elegir Berducedo, Muniellos y Oviedo; que las etiquetas no se pisen.
6. **El calendario**: elegir fechas, personas y «Escribir con estas fechas».
7. **El pie**: los 360°. Y `?revision` → **Sobria**, y el **foco** con Tab.

## Decisiones tomadas (y por qué)

- **Tema claro de niebla** (no crema): las sierras y el oro del logo viven sobre su papel; el oro como texto, oscurecido.
- **Botón de oro con texto de tinta**, no oro oscurecido con blanco: APCA da más contraste a la tinta y el botón sigue
  siendo el oro del logo.
- **La foto que aparece al bajar es la de la ventana** (`la_casa_4.jpg`): es la vista que dibujan los cuatro trazos
  (Lugar casó su silueta con el relieve), así que se ve de dónde salen.
- **El precio de la portada no va**: la portada es el logo; las cifras grandes están en la casa en corte.
- **El brezo** sigue el calendario que dice el encargo (florece de finales de verano a otoño), aunque el brezo rojo de
  Asturias también florece en primavera: ver PENDIENTES.
- **La Torre del Valledor** no sale en la brújula (no está en OSM).
- **Sin modo oscuro**: un solo tema claro; `#lugar` oscuro por contrato.
