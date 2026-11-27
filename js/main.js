/* ------------------------------------------------------------------
   El Valledor · «Las cuatro sierras» · lo común de la página (receta de ../camin-de-muniellos-web/js/main.js)
   - Monta los módulos con su respaldo: las sierras de la portada al cargar; el 3D (Valledor.lugar, de Lugar 3D), la
     brújula de distancias y el simulador de reservas al acercarse (IntersectionObserver, 900 px). Contrato:
     Valledor.<mod>.montar(el, { movimiento, densidad, webgl }) → { destruir() }. Si un módulo falla, vuelve su respaldo.
   - Cabecera, menú móvil, la casa en corte (pestañas de los tres apartamentos), el índice de la galería por estancias,
     «Ver fechas» de cada apartamento, el mapa a petición, cookies, el foco con forma de sierra y el mando de maqueta
     (bloque 11; no viaja al cliente).
   Sin GSAP ni Lenis: transiciones CSS y un rAF por fotograma de scroll.
   ------------------------------------------------------------------ */
(function () {
  'use strict';

  const raiz = document.documentElement;
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const motion = !quieto;
  const sobria = () => raiz.classList.contains('densidad-sobria');
  const $ = (s, c) => (c || document).querySelector(s);
  const $$ = (s, c) => Array.from((c || document).querySelectorAll(s));
  const V = (window.Valledor = window.Valledor || {});
  const anno = $('#anno');
  if (anno) anno.textContent = (V.ahora ? V.ahora() : new Date()).getFullYear();

  // el resize de la barra del móvil (mismo ancho, poca altura) no rehace NADA (checklist punto 10)
  let anchoVista = innerWidth, altoVista = innerHeight;
  const esBarra = () => innerWidth === anchoVista && Math.abs(innerHeight - altoVista) < 160;

  /* ============ 1. ir a un sitio ============ */
  const cabAlto = () => parseFloat(getComputedStyle(raiz).getPropertyValue('--cabecera')) || 68;
  let viaje = 0, tocado = false;
  ['wheel', 'touchstart', 'keydown'].forEach((ev) => addEventListener(ev, () => { tocado = true; viaje++; setTimeout(() => { tocado = false; }, 50); }, { passive: true }));
  const irA = (sel) => {
    const el = typeof sel === 'string' ? $(sel) : sel;
    if (!el) return;
    const margen = Math.max(cabAlto() + 8, parseFloat(getComputedStyle(el).scrollMarginTop) || 0);
    const esSeccion = el.matches('main > section');
    const y = el.getBoundingClientRect().top + scrollY - (esSeccion ? 0 : margen);
    scrollTo({ top: Math.max(0, y), behavior: quieto || sobria() ? 'auto' : 'smooth' });
    // al llegar se montan módulos por encima y la página crece: se comprueba el sitio un par de veces y se corrige
    const marca = ++viaje, tope = esSeccion ? 0 : margen;
    [quieto || sobria() ? 260 : 1000, quieto || sobria() ? 700 : 1600].forEach((ms) => setTimeout(() => {
      if (marca !== viaje || tocado) return;
      const dd = el.getBoundingClientRect().top - tope;
      if (Math.abs(dd) > 6) scrollTo({ top: Math.max(0, scrollY + dd), behavior: 'auto' });
    }, ms));
  };

  /* ============ 2. cabecera: fondo al bajar y el enlace de la sección que se ve ============ */
  const cab = $('#cab');
  const enlaces = $$('.cab__nav a');
  const secciones = enlaces.map((a) => $(a.getAttribute('href'))).filter(Boolean);
  let actual = null;
  function pintarCabecera() {
    cab.classList.toggle('sc', scrollY > 24);
    const y = cabAlto() + altoVista * 0.25;
    let sec = null;
    for (const s of secciones) { const r = s.getBoundingClientRect(); if (r.top <= y && r.bottom > y) sec = s; }
    if (sec !== actual) {
      actual = sec;
      enlaces.forEach((a) => { if (sec && a.getAttribute('href') === '#' + sec.id) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
    }
  }

  /* ============ 3. módulos ============ */
  const montados = new Map();
  const esperando = new Set();
  const modulo = (el) => { const m = V[el.dataset.modulo]; return m && typeof m.montar === 'function' ? m : null; };
  const opciones = () => ({ movimiento: motion, densidad: sobria() ? 'sobria' : 'sierras', webgl: !raiz.classList.contains('sin-webgl') });
  function fallo(el, respaldo, er) {
    console.warn('Módulo ' + el.dataset.modulo + ': se queda el respaldo', er);
    if (el.innerHTML !== respaldo) el.innerHTML = respaldo;
    delete el.dataset.montado;
    el.classList.add('sin-modulo');
    raiz.classList.add('sin-' + el.dataset.modulo);
    if (el.dataset.modulo === 'sierras') raiz.classList.remove('con-revelado');
  }
  function montarModulo(el) {
    if (montados.has(el)) return;
    const mod = modulo(el);
    if (!mod) { esperando.add(el); if (document.readyState === 'complete') { el.classList.add('sin-modulo'); raiz.classList.add('sin-' + el.dataset.modulo); } return; }
    esperando.delete(el);
    el.classList.remove('sin-modulo');
    raiz.classList.remove('sin-' + el.dataset.modulo);
    const respaldo = el.innerHTML;
    try {
      const inst = mod.montar(el, opciones());
      montados.set(el, { inst, respaldo });
      if (!el.dataset.montado && el.dataset.modulo !== 'lugar') el.dataset.montado = '1';
      if (inst && inst.listo && typeof inst.listo.catch === 'function') inst.listo.catch((er) => { try { inst.destruir && inst.destruir(); } catch (e) { /* nada */ } fallo(el, respaldo, er); });
    } catch (er) {
      fallo(el, respaldo, er);
      montados.set(el, { inst: null, respaldo });
    }
  }
  const reintentar = () => { if (esperando.size) [...esperando].forEach(montarModulo); };
  addEventListener('load', () => { reintentar(); esperando.forEach((el) => { el.classList.add('sin-modulo'); raiz.classList.add('sin-' + el.dataset.modulo); }); });
  function remontarTodos() {
    [...montados].forEach(([el, { inst, respaldo }]) => {
      try { inst && inst.destruir && inst.destruir(); } catch (er) { console.warn(er); }
      el.innerHTML = respaldo;
      el.classList.remove('sin-modulo', 'es-montado');
      delete el.dataset.montado;
      montados.delete(el);
      montarModulo(el);
    });
  }
  const alCargar = $$('[data-modulo="sierras"]');
  alCargar.forEach(montarModulo);
  const resto = $$('[data-modulo]').filter((el) => !alCargar.includes(el));
  if ('IntersectionObserver' in window) {
    const ioMod = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { ioMod.unobserve(e.target); montarModulo(e.target); }
    }), { rootMargin: '900px 0px' });
    resto.forEach((el) => ioMod.observe(el));
  } else resto.forEach(montarModulo);
  // los clics dentro del 3D montado son del módulo
  const deModulo = (t) => !!t.closest('[data-modulo="lugar"][data-montado]');

  /* ============ 4. menú ============ */
  const btnMenu = $('#menu-btn'), menu = $('#menu-movil');
  const cerrarMenu = () => { document.body.classList.remove('menu'); btnMenu.setAttribute('aria-expanded', 'false'); menu.setAttribute('aria-hidden', 'true'); };
  btnMenu.addEventListener('click', () => {
    const abierto = document.body.classList.toggle('menu');
    btnMenu.setAttribute('aria-expanded', String(abierto));
    menu.setAttribute('aria-hidden', String(!abierto));
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('menu')) { cerrarMenu(); btnMenu.focus(); } });

  /* ============ 5. la casa en corte: una pestaña por planta (y cada planta del dibujo, también) ============ */
  const corte = $('#corte');
  const pestanas = corte ? $$('.pestana', corte) : [];
  const fichas = corte ? $$('.ficha', corte) : [];
  const plantas = corte ? $$('.corte__planta', corte) : [];
  function abrirApto(id, conFoco) {
    if (!corte) return;
    pestanas.forEach((p) => { const si = p.dataset.apto === id; p.setAttribute('aria-selected', String(si)); p.tabIndex = si ? 0 : -1; });
    fichas.forEach((f) => f.classList.toggle('es-actual', f.dataset.apto === id));
    plantas.forEach((g) => g.classList.toggle('es-actual', g.dataset.apto === id));
    if (conFoco) { const p = pestanas.find((x) => x.dataset.apto === id); if (p) p.focus(); }
  }
  if (corte) {
    const nav = $('.corte__pestanas', corte);
    nav.setAttribute('role', 'tablist');
    nav.setAttribute('aria-orientation', 'vertical');
    pestanas.forEach((p) => { p.setAttribute('role', 'tab'); p.setAttribute('aria-controls', 'ficha-' + p.dataset.apto); });
    corte.classList.add('es-pestanas');
    corte.addEventListener('click', (e) => {
      const p = e.target.closest('.pestana, .corte__planta');
      if (!p) return;
      e.preventDefault();
      abrirApto(p.dataset.apto, false);
    });
    nav.addEventListener('keydown', (e) => {
      const i = pestanas.findIndex((p) => p.getAttribute('aria-selected') === 'true');
      const paso = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); abrirApto(pestanas[e.key === 'Home' ? 0 : pestanas.length - 1].dataset.apto, true); return; }
      if (!paso) return;
      e.preventDefault();
      abrirApto(pestanas[(i + paso + pestanas.length) % pestanas.length].dataset.apto, true);
    });
    abrirApto('parra', false);
  }
  V.abrirApto = abrirApto;

  /* ============ 6. la galería por estancias: el índice marca la que se ve (contenido: también sin movimiento) ============ */
  const indice = $$('.estancias__indice a');
  if (indice.length && 'IntersectionObserver' in window) {
    const marcar = (id) => indice.forEach((a) => { if (a.dataset.estancia === id) a.classList.add('es-actual'); else a.classList.remove('es-actual'); });
    // la que se ve: la última cuyo principio ya ha pasado el 38 % de la pantalla
    const filas = $$('.estancia');
    const cual = () => { let id = filas[0].id; for (const f of filas) if (f.getBoundingClientRect().top <= innerHeight * 0.38) id = f.id; marcar(id.replace('estancia-', '')); };
    const ioE = new IntersectionObserver(cual, { rootMargin: '-30% 0px -60% 0px' });
    filas.forEach((s) => ioE.observe(s));
    marcar(indice[0].dataset.estancia);
  }

  /* ============ 7. enlaces internos y «Ver fechas» de cada apartamento ============ */
  const reservaInst = () => { const el = $('[data-modulo="reserva"]'); const m = el && montados.get(el); return m && m.inst; };
  V.reservar = function (apto) {
    const el = $('[data-modulo="reserva"]');
    if (el && !montados.has(el)) montarModulo(el);
    const r = reservaInst();
    if (apto && r && r.apto) r.apto(apto);
    cerrarMenu();
    irA('#reservar');
  };
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || deModulo(e.target)) return;
    const r = e.target.closest('[data-reservar]');
    if (r) { e.preventDefault(); V.reservar(r.getAttribute('data-reservar')); return; }
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.closest('.corte__pestanas')) return;
    const destino = a.getAttribute('href');
    if (destino.length < 2 || !$(destino)) return;
    e.preventDefault();
    cerrarMenu();
    irA(destino);
    setTimeout(() => { const t = $(destino); if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); }, quieto ? 50 : 900);
  });

  /* ============ 8. cookies (y el mando se aparta mientras están) ============ */
  const ck = $('#cookies');
  const LLAVE = 'valledor-cookies';
  const leer = () => { try { return localStorage.getItem(LLAVE); } catch (e) { return null; } };
  const guardar = (v) => { try { localStorage.setItem(LLAVE, v); } catch (e) { /* sin almacenamiento */ } };
  let verMando = () => {};
  const cerrarCk = (v) => { guardar(v); ck.hidden = true; verMando(); };
  $('#ck-si').addEventListener('click', () => cerrarCk('si'));
  $('#ck-no').addEventListener('click', () => cerrarCk('no'));
  $('#abrir-cookies').addEventListener('click', () => { ck.hidden = false; verMando(); $('#ck-si').focus(); });
  if (!leer()) ck.hidden = false;

  /* ============ 9. mapa de Google solo al pedirlo (sin clave de API) ============ */
  const mapaBtn = $('#mapa-btn');
  if (mapaBtn) mapaBtn.addEventListener('click', () => {
    const marco = document.createElement('iframe');
    marco.src = 'https://www.google.com/maps?q=' + encodeURIComponent($('#mapa').dataset.q) + '&z=13&output=embed';
    marco.loading = 'lazy';
    marco.title = 'Mapa con Tremado (Allande) y los apartamentos';
    marco.referrerPolicy = 'no-referrer-when-downgrade';
    $('#mapa').appendChild(marco);
    mapaBtn.remove();
  });

  /* ============ 10. el foco del teclado: un marco fino y, debajo, una pincelada de sierra que se afina ============ */
  const marco = $('#foco-sierra');
  const marcoPath = marco && $('.foco-sierra__marco', marco);
  const trazoPath = marco && $('.foco-sierra__trazo', marco);
  if (marco) raiz.classList.add('foco-propio');
  let enfocado = null;
  function ponerMarco() {
    if (!marco) return;
    const el = enfocado;
    if (!el || !document.contains(el)) { marco.classList.remove('es-visible'); return; }
    const r = el.getBoundingClientRect();
    if (!r.width) { marco.classList.remove('es-visible'); return; }
    let fijo = false;
    for (let e = el; e && e !== document.body; e = e.parentElement) if (getComputedStyle(e).position === 'fixed') { fijo = true; break; }
    const m = 4, w = Math.round(r.width + 2 * m), h = Math.round(r.height + 2 * m);
    const rad = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) + m || 6, h / 2, w / 2);
    marco.classList.toggle('es-fijo', fijo);
    marco.style.left = (r.left - m + (fijo ? 0 : scrollX)) + 'px';
    marco.style.top = (r.top - m + (fijo ? 0 : scrollY)) + 'px';
    marco.style.width = w + 'px'; marco.style.height = h + 'px';
    marco.setAttribute('viewBox', `0 0 ${w} ${h}`);
    marcoPath.setAttribute('d', `M${rad} .75H${w - rad}A${rad - .75} ${rad - .75} 0 0 1 ${w - .75} ${rad}V${h - rad}A${rad - .75} ${rad - .75} 0 0 1 ${w - rad} ${h - .75}H${rad}A${rad - .75} ${rad - .75} 0 0 1 .75 ${h - rad}V${rad}A${rad - .75} ${rad - .75} 0 0 1 ${rad} .75Z`);
    // debajo, una sierra: dos lomas que se afinan en las puntas, como un trazo del logo
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24, x = -8 + t * (w + 16);
      pts.push([x, h + 6 - 5 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.6)), 2) * (t < 0.62 ? 1 : 0) - 3.5 * Math.pow(Math.sin(Math.PI * Math.max(0, (t - 0.45) / 0.55)), 2), i * 9]);
    }
    trazoPath.setAttribute('d', V.pincel ? V.pincel.pincelada(pts, 4.2, 3.1, 0, 1) : '');
    marco.style.color = el.closest('#lugar, .cookies') ? '#E3B72A' : '';
    marco.classList.add('es-visible');
  }
  let tFoco = 0;
  const mirarFoco = () => {
    clearTimeout(tFoco);
    tFoco = setTimeout(() => {
      const el = document.activeElement;
      let visible = false;
      try { visible = !!el && el !== document.body && el.matches(':focus-visible') && !el.closest('dialog'); } catch (er) { /* navegador viejo */ }
      enfocado = visible ? el : null;
      ponerMarco();
    }, 0);
  };
  document.addEventListener('focusin', mirarFoco);
  document.addEventListener('focusout', mirarFoco);

  /* ============ 10 bis. separadores (versión «Sierras»): un trozo real del horizonte, otro rumbo en cada sección ============ */
  const seps = $$('.separador[data-rumbo]');
  let datosS = null;
  function pintarSeparador(el) {
    if (sobria() || el.firstChild || !V.pincel) return;
    try {
      if (!datosS) {
        const D = JSON.parse($('#datos-sierras').textContent);
        D.bandas.forEach((b) => { if (typeof b.visible === 'string') b.visible = b.visible.split('').map((c) => c === '1'); });
        datosS = V.pincel.preparar(D);
      }
      const Wd = 1440, Hd = 150, geo = V.pincel.vista(datosS, { W: Wd, H: Hd, arriba: 22, abajo: 138, anchoGrados: 70 });
      const t = V.pincel.trazos(datosS, { centro: +el.dataset.rumbo, geo, gruesos: [7, 5.5, 4.5, 3.5], salto: 2 });
      el.innerHTML = `<svg class="separador__svg" viewBox="0 0 ${Wd} ${Hd}" preserveAspectRatio="xMidYMid slice" focusable="false">${t.map((dd, k) => `<path d="${dd}" fill="var(--sierra-${k + 1})"/>`).reverse().join('')}</svg>`;
    } catch (er) { console.warn('separador', er); }
  }
  if ('IntersectionObserver' in window) {
    const ioS = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { ioS.unobserve(e.target); pintarSeparador(e.target); } }), { rootMargin: '600px 0px' });
    seps.forEach((x) => ioS.observe(x));
  } else seps.forEach(pintarSeparador);
  document.addEventListener('valledor:densidad', () => seps.forEach(pintarSeparador));

  /* ============ con el scroll (un rAF por fotograma, pasivo) ============ */
  let pend = 0;
  function alScroll() { pend = 0; pintarCabecera(); reintentar(); if (enfocado && marco && marco.classList.contains('es-fijo')) ponerMarco(); }
  addEventListener('scroll', () => { if (!pend) pend = requestAnimationFrame(alScroll); }, { passive: true });
  pintarCabecera();

  /* ============ 11. MANDO DE MAQUETA (no viaja al cliente) ============ */
  const mando = $('#mando');
  if (mando && raiz.classList.contains('revision')) {
    verMando = () => { mando.hidden = !ck.hidden; };
    const botones = $$('button[data-densidad]', mando);
    const pintarMando = () => botones.forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.densidad === 'sobria') === sobria())));
    botones.forEach((b) => b.addEventListener('click', () => {
      const antes = sobria();
      raiz.classList.toggle('densidad-sobria', b.dataset.densidad === 'sobria');
      const u = new URL(location.href);
      if (b.dataset.densidad === 'sobria') u.searchParams.set('densidad', 'sobria'); else u.searchParams.delete('densidad');
      history.replaceState(null, '', u);
      pintarMando();
      if (antes === sobria()) return;
      remontarTodos();
      document.dispatchEvent(new CustomEvent('valledor:densidad', { detail: sobria() ? 'sobria' : 'sierras' }));
    }));
    pintarMando();
    verMando();
  }
  /* fin del MANDO DE MAQUETA */

  /* ============ 12. resize de verdad (no el de la barra del móvil) ============ */
  let tRes = 0;
  addEventListener('resize', () => {
    if (esBarra()) return;
    clearTimeout(tRes);
    tRes = setTimeout(() => {
      anchoVista = innerWidth; altoVista = innerHeight;
      document.dispatchEvent(new CustomEvent('valledor:resize'));
      alScroll();
      ponerMarco();
    }, 200);
  });

  // recargar a media página: se entra arriba (checklist 12)
  addEventListener('pageshow', () => { if (!location.hash && scrollY > 0) scrollTo(0, 0); });

  // lo que pueden usar los módulos y las pruebas
  V.web = { motion, quieto, sobria, irA, montados, get altoVista() { return altoVista; } };
  document.dispatchEvent(new CustomEvent('valledor:web'));
})();
