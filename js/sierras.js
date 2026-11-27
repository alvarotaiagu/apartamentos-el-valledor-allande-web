/* El Valledor · «Las cuatro sierras» · la portada en vivo. Contrato: Valledor.sierras.montar(el, { movimiento, densidad,
   webgl }) → { destruir() }. El HTML que ya tiene el (el dibujo fijo de construir.mjs) es el respaldo.
   - Dibuja con js/pincel.js las cuatro bandas de cumbres reales (#datos-sierras, de data/lugar-cumbres.json) a la
     medida de la pantalla, mirando a la vista de portada (la ventana de la casa).
   - Gesto (ratón, dedo, teclado): arrastrar en horizontal gira el horizonte los 360° reales; aparecen los nombres de
     las cumbres comprobadas (IGN/OSM) en su sitio; al soltar vuelve despacio a la vista de portada. Con teclado es un
     deslizador (flechas ±5°, Re Pág/Av Pág ±45°, Inicio = vista de portada). touch-action: pan-y.
   - Al bajar (con movimiento y en la versión «Sierras»): las cuatro sierras se separan en profundidad (la de delante
     baja más rápido) y entre ellas aparece la foto de la ventana, nítida, hasta llenar la pantalla.
   - La ramita de brezo: la de la estación de hoy (Valledor.ahora(), ?fecha=), con una frase que lo dice.
   Sin bucle fijo: solo se pinta al girar, al volver y con el scroll mientras la portada está a la vista. */
(function (w, d) {
  'use strict';
  var V = (w.Valledor = w.Valledor || {});
  var NS = 'http://www.w3.org/2000/svg';
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var suave = function (a, b, x) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  /* ---------- el brezo de la estación (contenido: también con movimiento reducido) ---------- */
  function estacionBrezo(fecha) {
    var m = V.madrid ? V.madrid(fecha) : { mes: fecha.getMonth() + 1, dia: fecha.getDate() };
    var dia = m.dia, mes = m.mes;
    var parte = dia <= 10 ? 'Principios' : dia <= 20 ? 'Mediados' : 'Finales';
    var cuando = parte + ' de ' + MESES[mes - 1];
    var estado, pasado = 0, frase;
    var ord = mes * 100 + dia;
    if (ord >= 801 && ord <= 820) { estado = 'botones'; frase = 'el brezo de la sierra está echando los botones.'; }
    else if (ord > 820 && ord <= 1020) { estado = 'flor'; frase = 'el brezo de la sierra está en flor, como en el logo.'; }
    else if (ord > 1020 && ord <= 1130) { estado = 'flor'; pasado = Math.min(0.85, 0.25 + (ord > 1100 ? (ord - 1100 + 11) : (ord - 1020)) / 40 * 0.6); frase = 'el brezo de la sierra está pasando la flor.'; }
    else { estado = 'verde'; frase = 'el brezo de la sierra está verde; florece a finales del verano.'; }
    return { estado: estado, pasado: pasado, frase: cuando + ': ' + frase };
  }
  function pintarBrezo(fig, fecha) {
    if (!fig) return;
    var e = estacionBrezo(fecha);
    fig.setAttribute('data-estado', e.estado);
    var flores = fig.querySelectorAll('.flor');
    for (var i = 0; i < flores.length; i++) {
      // un orden fijo pero salteado: las primeras en pasarse son las de abajo de cada ramita
      var k = ((i * 11 + 3) % flores.length) / flores.length;      // 11: primo con el número de flores
      flores[i].classList.toggle('es-pasada', e.pasado > 0 && k < e.pasado);
      flores[i].classList.toggle('es-sin', e.pasado > 0.5 && k < e.pasado - 0.45);
    }
    var t = fig.querySelector('.brezo__txt');
    if (t) t.textContent = e.frase;
  }
  V.estacionBrezo = estacionBrezo;

  function montar(el, op) {
    var nodo = d.getElementById('datos-sierras');
    if (!nodo || !V.pincel) throw new Error('sin datos de las sierras o sin pincel');
    var PN = V.pincel;
    var D = JSON.parse(nodo.textContent);
    D.bandas.forEach(function (b) { if (typeof b.visible === 'string') b.visible = b.visible.split('').map(function (c) { return c === '1'; }); });
    var P = PN.preparar(D);
    var HOME = P.vista.rumbo;
    var raiz = d.documentElement;
    var fijo = el.parentNode;
    var portada = d.getElementById('portada');
    var texto = d.getElementById('portada-texto');
    var brezo = d.getElementById('brezo');
    var giro = d.getElementById('giro'), giroRumbo = d.getElementById('giro-rumbo');
    var pieFoto = d.getElementById('pie-ventana');
    var sobria = op.densidad === 'sobria';
    var conGesto = !sobria;
    var conRevelado = !!op.movimiento && !sobria;

    pintarBrezo(brezo, V.ahora ? V.ahora() : new Date());

    // el lienzo vivo (sustituye al dibujo fijo)
    var svg = d.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'sierras sierras--vivas');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.setAttribute('preserveAspectRatio', 'none');
    var defs = d.createElementNS(NS, 'defs'), clip = d.createElementNS(NS, 'clipPath'), clipPath = d.createElementNS(NS, 'path');
    var idClip = 'corte-ventana';
    clip.setAttribute('id', idClip); clip.appendChild(clipPath); defs.appendChild(clip); svg.appendChild(defs);
    var foto = d.createElementNS(NS, 'image');
    foto.setAttribute('class', 'sierras__foto');
    foto.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    foto.setAttribute('clip-path', 'url(#' + idClip + ')');
    if (conRevelado) svg.appendChild(foto);
    var grupo = d.createElementNS(NS, 'g');
    var trazos = [];
    for (var k = P.bandas.length - 1; k >= 0; k--) {
      var p = d.createElementNS(NS, 'path');
      p.setAttribute('class', 'sierra sierra--' + (k + 1));
      p.setAttribute('fill', 'var(--sierra-' + (k + 1) + ')');
      grupo.appendChild(p); trazos[k] = p;
    }
    svg.appendChild(grupo);
    var etiquetas = d.createElement('div');
    etiquetas.className = 'cumbres';
    etiquetas.setAttribute('aria-hidden', 'true');
    var respaldo = el.innerHTML;
    el.innerHTML = '';
    el.appendChild(svg);
    el.appendChild(etiquetas);
    // lo que oyen los lectores de pantalla: el deslizador lo dice con su valor
    var desc = d.createElement('p');
    desc.className = 'vh';
    desc.id = 'sierras-desc';
    desc.textContent = 'Las cuatro sierras que se ven desde la casa, dibujadas como los trazos del logo. ' + (conGesto ? 'Con las flechas se gira el horizonte de cinco en cinco grados; Inicio vuelve a la vista de la ventana.' : '');
    el.appendChild(desc);

    // ---------- geometría ----------
    var W = 0, H = 0, geo = null, gruesos = [17, 13, 10.5, 8.5];
    function medir() {
      W = el.clientWidth; H = el.clientHeight;
      var tb = texto ? texto.offsetTop + texto.offsetHeight : H * 0.45;
      var abajo = H - Math.max(26, H * 0.065);
      var arriba = Math.min(abajo - H * 0.24, Math.max(H * 0.5, tb + 22));
      geo = PN.vista(P, { W: W, H: H, arriba: arriba, abajo: abajo });
      var s = Math.max(0.72, Math.min(1.25, Math.min(W / 1440, H / 900) * 1.12));
      gruesos = [17 * s, 13 * s, 10.5 * s, 8.5 * s];
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      foto.setAttribute('width', W); foto.setAttribute('height', H);
    }

    // ---------- pintar ----------
    var theta = HOME, prog = 0, girando = false;
    function pintar() {
      if (!geo) return;
      var des = [prog * H * 0.78, prog * H * 0.5, prog * H * 0.3, prog * H * 0.14];
      var t = PN.trazos(P, { centro: theta, geo: geo, gruesos: gruesos, desplaza: des });
      for (var k = 0; k < t.length; k++) trazos[k].setAttribute('d', t[k]);
      grupo.style.opacity = prog > 0.72 ? String(1 - suave(0.72, 0.98, prog)) : '';
      if (conRevelado) {
        var opf = suave(0.02, 0.28, prog);
        foto.style.opacity = String(opf);
        if (prog >= 0.97) { clipPath.setAttribute('d', 'M0 0H' + W + 'V' + H + 'H0Z'); }
        else if (opf > 0) {
          var o = { centro: theta, geo: geo };
          var arr = PN.silueta(P, o, -prog * H * 0.95), ab = PN.linea(P, P.bandas[0].angulos, o, des[0]);
          clipPath.setAttribute('d', PN.curva(arr, false) + PN.curva(ab.reverse(), false).replace(/^M/, 'L') + 'Z');
        }
        if (texto) {
          texto.style.transform = prog > 0 ? 'translateY(' + (-prog * H * 0.55).toFixed(1) + 'px)' : '';
          texto.style.opacity = prog > 0.18 ? String(1 - suave(0.18, 0.42, prog)) : '';
        }
        if (pieFoto) pieFoto.classList.toggle('es-visible', prog > 0.86);
      }
      ponerBrezo(des);
      ponerCumbres(des);
      if (conGesto) {
        var r = Math.round(PN.envolver(theta));
        el.setAttribute('aria-valuenow', String(r));
        el.setAttribute('aria-valuetext', valorTxt(r));
        if (giroRumbo) giroRumbo.textContent = Math.abs(PN.delta(theta, HOME)) > 1.5 ? cap(PN.rumboTxt(theta)) + ' · ' + r + '°' : '';
      }
    }
    var cap = function (s) { return s.charAt(0).toUpperCase() + s.slice(1); };
    function valorTxt(r) {
      if (Math.abs(PN.delta(r, HOME)) < 1.5) return 'Mirando al ' + PN.rumboTxt(r) + ', ' + r + ' grados: la vista de la ventana de la casa';
      var cerca = null, dm = 99;
      P.cumbres.forEach(function (c) { var dd = Math.abs(PN.delta(c.rumbo, r)); if (dd < dm) { dm = dd; cerca = c; } });
      return 'Mirando al ' + PN.rumboTxt(r) + ', ' + r + ' grados' + (cerca && dm < 4 ? ': ' + cerca.nombre + ', a ' + String(cerca.km).replace('.', ',') + ' km' : '');
    }
    // la ramita, en su sitio del logo: sobre la sierra de delante, a la izquierda del centro de la vista de portada
    var rumboBrezo = PN.envolver(HOME - P.vista.ancho * 0.19);
    function ponerBrezo(des) {
      if (!brezo || !geo) return;
      var dd = PN.delta(rumboBrezo, theta), x = W / 2 + dd * geo.U;
      var i = Math.round(rumboBrezo / P.paso) % P.n;
      var y = geo.y(P.bandas[0].angulos[i]) + des[0];
      var bw = brezo.offsetWidth || 60, bh = bw * 1.6;
      brezo.style.left = (x - bw * 0.4).toFixed(1) + 'px';
      brezo.style.top = (y - bh * 0.96).toFixed(1) + 'px';
      brezo.style.visibility = x < -bw || x > W + bw ? 'hidden' : '';
    }
    var spans = [];
    function ponerCumbres(des) {
      var ver = girando || Math.abs(PN.delta(theta, HOME)) > 1.5;
      etiquetas.hidden = !ver || prog > 0.05;
      if (etiquetas.hidden) return;
      var medio = geo.ancho / 2 - 0.6;
      P.cumbres.forEach(function (c, j) {
        var s = spans[j];
        if (!s) {
          s = spans[j] = d.createElement('span');
          s.className = 'cumbre';
          s.innerHTML = '<span></span><small></small>';
          s.firstChild.textContent = c.nombre;
          s.lastChild.textContent = String(c.cota).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' m · ' + String(c.km).replace('.', ',') + ' km';
          etiquetas.appendChild(s);
        }
        var dd = PN.delta(c.rumbo, theta);
        if (Math.abs(dd) > medio) { s.hidden = true; return; }
        var i = Math.round(PN.envolver(c.rumbo) / P.paso) % P.n, b = Math.max(0, Math.min(P.bandas.length - 1, c.banda || 0));
        var a = Math.max(P.bandas[b].angulos[i], -10);
        s.hidden = false;
        s.style.left = (W / 2 + dd * geo.U).toFixed(1) + 'px';
        s.style.top = (geo.y(a) + des[b] - 6).toFixed(1) + 'px';
      });
    }

    // ---------- el gesto ----------
    var anim = 0;
    function volver(lento) {
      cancelAnimationFrame(anim);
      if (!op.movimiento || !lento) { theta = HOME; girando = false; pintar(); return; }
      var desde = theta, dist = PN.delta(HOME, desde), t0 = performance.now(), dur = Math.min(2600, 900 + Math.abs(dist) * 14);
      (function paso(t) {
        var x = Math.min(1, (t - t0) / dur), e = x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
        theta = desde + dist * e;
        if (x < 1) { anim = requestAnimationFrame(paso); } else { theta = HOME; girando = false; }
        pintar();
      })(t0);
    }
    var ptr = null;
    function abajo(e) {
      if (!conGesto || e.button > 0 || prog > 0.04) return;
      if (e.target.closest && e.target.closest('a, button')) return;
      cancelAnimationFrame(anim);
      ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, th: theta, fijo: false, tipo: e.pointerType };
    }
    function mueve(e) {
      if (!ptr || e.pointerId !== ptr.id) return;
      var dx = e.clientX - ptr.x, dy = e.clientY - ptr.y;
      if (!ptr.fijo) {
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { ptr = null; return; }      // es scroll vertical
        if (Math.abs(dx) < 7) return;
        ptr.fijo = true; girando = true;
        try { el.setPointerCapture(e.pointerId); } catch (er) { /* nada */ }
        raiz.classList.add('girando');
      }
      e.preventDefault();
      theta = ptr.th - dx / geo.U;
      pintar();
    }
    function suelta(e) {
      if (!ptr || (e && e.pointerId !== ptr.id)) return;
      var era = ptr.fijo; ptr = null;
      raiz.classList.remove('girando');
      if (era) volver(true);
    }
    // con el dedo, el navegador captura el puntero en lo tocado (el svg); al pasárselo a el, ese hijo «pierde» la
    // captura y el evento sube hasta aquí: solo cuenta si la pierde el propio lienzo
    function perdida(e) { if (e.target === el) suelta(e); }
    function tecla(e) {
      if (!conGesto) return;
      var paso = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: 45, PageDown: -45 }[e.key];
      if (e.key === 'Home') { e.preventDefault(); cancelAnimationFrame(anim); theta = HOME; girando = false; pintar(); return; }
      if (e.key === 'End') { e.preventDefault(); cancelAnimationFrame(anim); theta = HOME + 180; girando = true; pintar(); return; }
      if (!paso) return;
      e.preventDefault(); cancelAnimationFrame(anim);
      theta = Math.round(PN.envolver(theta + paso)); girando = true; pintar();
    }
    if (conGesto) {
      el.tabIndex = 0;
      el.setAttribute('role', 'slider');
      el.setAttribute('aria-label', 'Girar el horizonte desde la casa');
      el.setAttribute('aria-describedby', 'sierras-desc');
      el.setAttribute('aria-valuemin', '0');
      el.setAttribute('aria-valuemax', '359');
      el.setAttribute('aria-orientation', 'horizontal');
      el.addEventListener('pointerdown', abajo);
      el.addEventListener('pointermove', mueve);
      el.addEventListener('pointerup', suelta);
      el.addEventListener('pointercancel', suelta);
      el.addEventListener('lostpointercapture', perdida);
      el.addEventListener('keydown', tecla);
      if (giro) giro.hidden = false;
    }

    // ---------- el scroll: separar las sierras y dejar ver la ventana ----------
    var visible = true, pend = 0, fotoPuesta = false;
    function ponerFoto() {
      if (fotoPuesta || !conRevelado) return;
      fotoPuesta = true;
      var dpr = Math.min(2, w.devicePixelRatio || 1), need = Math.max(W, H * 16 / 9) * dpr;
      var a = D.ventana.anchos.filter(function (x) { return x >= need; })[0] || D.ventana.anchos[D.ventana.anchos.length - 1];
      foto.setAttribute('href', 'img/fotos/' + D.ventana.foto + '-' + a + '.webp');
    }
    function alScroll() {
      pend = 0;
      if (!conRevelado || !portada) return;
      var r = portada.getBoundingClientRect(), recorrido = Math.max(1, r.height - H);
      var np = Math.min(1, Math.max(0, -r.top / recorrido));
      if (np > 0) ponerFoto();
      if (Math.abs(np - prog) < 0.0005) return;
      prog = np;
      if (prog > 0.04 && girando) { cancelAnimationFrame(anim); theta = HOME; girando = false; }
      pintar();
    }
    var onScroll = function () { if (visible && !pend) pend = requestAnimationFrame(alScroll); };
    var io = null;
    if (conRevelado) {
      raiz.classList.add('con-revelado');
      if ('IntersectionObserver' in w) {
        io = new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) onScroll(); });
        io.observe(portada);
      }
      w.addEventListener('scroll', onScroll, { passive: true });
      // la foto, en cuanto la página está quieta (para que al bajar ya esté)
      var tFoto = setTimeout(function () { (w.requestIdleCallback || function (f) { return setTimeout(f, 1); })(ponerFoto); }, 2500);
    }

    // ---------- tamaño: solo los cambios de verdad (no la barra del móvil) ----------
    var anchoV = 0, altoV = 0;
    function reajustar(forzar) {
      var nw = el.clientWidth, nh = el.clientHeight;
      if (!forzar && nw === anchoV && Math.abs(nh - altoV) < 160) return;
      anchoV = nw; altoV = nh;
      medir(); alScroll(); pintar();
    }
    var ro = 'ResizeObserver' in w ? new ResizeObserver(function () { reajustar(false); }) : null;
    if (ro) ro.observe(el);
    var onRes = function () { reajustar(true); };
    d.addEventListener('valledor:resize', onRes);
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(function () { reajustar(true); });

    reajustar(true);
    el.classList.add('es-lista');

    return {
      geometria: function () { return { W: W, H: H, U: geo.U, ancho: geo.ancho, theta: theta, prog: prog, home: HOME }; },
      girar: function (r) { theta = r; girando = Math.abs(PN.delta(r, HOME)) > 1.5; pintar(); },
      destruir: function () {
        cancelAnimationFrame(anim); cancelAnimationFrame(pend);
        if (typeof tFoto !== 'undefined') clearTimeout(tFoto);
        if (io) io.disconnect(); if (ro) ro.disconnect();
        w.removeEventListener('scroll', onScroll);
        d.removeEventListener('valledor:resize', onRes);
        ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture', 'keydown'].forEach(function (t) { el.removeEventListener(t, { pointerdown: abajo, pointermove: mueve, pointerup: suelta, pointercancel: suelta, lostpointercapture: perdida, keydown: tecla }[t]); });
        ['tabindex', 'role', 'aria-label', 'aria-describedby', 'aria-valuemin', 'aria-valuemax', 'aria-valuenow', 'aria-valuetext', 'aria-orientation'].forEach(function (a) { el.removeAttribute(a); });
        raiz.classList.remove('con-revelado', 'girando');
        if (texto) { texto.style.transform = ''; texto.style.opacity = ''; }
        if (giro) giro.hidden = true;
        if (brezo) { brezo.style.left = ''; brezo.style.top = ''; brezo.style.visibility = ''; }
        el.classList.remove('es-lista');
        el.innerHTML = respaldo;
      },
    };
  }

  V.sierras = { montar: montar, estacionBrezo: estacionBrezo };
  // el brezo es contenido: aunque el módulo no se monte, la ramita dice la estación de hoy
  d.addEventListener('DOMContentLoaded', function () { pintarBrezo(d.getElementById('brezo'), V.ahora ? V.ahora() : new Date()); });
})(window, document);
