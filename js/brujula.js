/* El Valledor · «Qué hay detrás de cada sierra»: el horizonte-brújula. Contrato: Valledor.brujula.montar(el, {
   movimiento, densidad, webgl }) → { destruir() }. El HTML que ya tiene el (la tabla de distancias) es el respaldo y,
   en la versión sobria, se queda además a la vista.
   - Las mismas cuatro sierras de la portada (#datos-sierras), en una tira de horizonte que se arrastra (ratón y dedo)
     o se gira con las flechas. Cada sitio va clavado en su RUMBO REAL desde la casa, sobre la cumbre que lo tapa.
   - Al elegir un sitio (en el horizonte o en la lista), el horizonte gira hasta él y la ficha da km y minutos por
     carretera (OSRM), por qué carreteras, qué sierra hay delante, el perfil de altura (MDT del IGN) y la ruta en
     Google Maps (otra pestaña).
   - «Tengo 30 min / 1 hora / medio día»: lo que queda dentro se enciende en el horizonte y en la lista. */
(function (w, d) {
  'use strict';
  var V = (w.Valledor = w.Valledor || {});
  var NS = 'http://www.w3.org/2000/svg';
  var FILTROS = [['todo', 'Todo', Infinity], ['30', 'Tengo 30 min', 30], ['60', 'Tengo 1 hora', 60], ['medio', 'Tengo medio día', 90]];
  var num = function (n) { return String(n).replace('.', ','); };
  var kmTxt = function (v) { return v < 30 ? num((Math.round(v * 10) / 10).toFixed(1)).replace(/,0$/, '') : String(Math.round(v)); };
  var tiempoTxt = function (m) { return m >= 60 ? Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') + ' min' : m + ' min'; };
  var miles = function (n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
  var esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); };

  function montar(el, op) {
    var nd = d.getElementById('datos-distancias'), ns = d.getElementById('datos-sierras');
    if (!nd || !ns || !V.pincel) throw new Error('sin datos de distancias o de sierras');
    var PN = V.pincel, S = JSON.parse(nd.textContent), Dd = JSON.parse(ns.textContent);
    Dd.bandas.forEach(function (b) { if (typeof b.visible === 'string') b.visible = b.visible.split('').map(function (c) { return c === '1'; }); });
    var P = PN.preparar(Dd);
    var ids = S.orden.filter(function (id) { return S.sitios[id]; });
    var respaldo = el.innerHTML;
    var tabla = el.querySelector('.brujula__tabla');

    // ---------- el armazón ----------
    var cab = d.createElement('div');
    cab.innerHTML =
      '<div class="brujula__filtros" role="group" aria-label="Cuánto tiempo tienes">' + FILTROS.map(function (f, i) { return '<button type="button" class="filtro" data-filtro="' + f[0] + '" aria-pressed="' + (i === 0) + '">' + f[1] + '</button>'; }).join('') + '</div>' +
      '<div class="brujula__horizonte" tabindex="0" role="slider" aria-label="Girar el horizonte de los sitios" aria-valuemin="0" aria-valuemax="359" aria-describedby="brujula-ayuda">' +
      '<svg class="brujula__svg" aria-hidden="true" focusable="false"><g class="brujula__sierras"></g></svg>' +
      '<div class="brujula__mira" aria-hidden="true"></div><div class="brujula__puntos"></div><p class="brujula__rumbo" aria-hidden="true"></p></div>' +
      '<p class="brujula__ayuda" id="brujula-ayuda">Arrastra el horizonte o usa las flechas para girarlo; al soltar se elige el sitio que queda en el centro. También puedes elegirlo en la lista.</p>' +
      '<div class="brujula__cuerpo"><div class="brujula__lista"></div><article class="bficha" aria-live="polite"></article></div>';
    while (cab.firstChild) el.insertBefore(cab.firstChild, tabla);
    el.classList.add('es-viva');
    var hor = el.querySelector('.brujula__horizonte'), svg = hor.querySelector('svg'), gS = svg.querySelector('g');
    var capaP = hor.querySelector('.brujula__puntos'), rumboP = hor.querySelector('.brujula__rumbo');
    var lista = el.querySelector('.brujula__lista'), ficha = el.querySelector('.bficha');
    var paths = [];
    for (var k = P.bandas.length - 1; k >= 0; k--) { var p = d.createElementNS(NS, 'path'); p.setAttribute('fill', 'var(--sierra-' + (k + 1) + ')'); gS.appendChild(p); paths[k] = p; }
    var marcas = ['N', 'E', 'S', 'O'].map(function (t) { var m = d.createElement('span'); m.className = 'brujula__norte'; m.textContent = t; hor.appendChild(m); return m; });

    // la lista, por grupos
    var grupos = {};
    ids.forEach(function (id) { var g = S.sitios[id].grupo; (grupos[g] = grupos[g] || []).push(id); });
    lista.innerHTML = Object.keys(S.grupos).filter(function (g) { return grupos[g]; }).map(function (g) {
      return '<div class="brujula__grupo"><h3>' + esc(S.grupos[g]) + '</h3><ul>' + grupos[g].map(function (id) {
        var s = S.sitios[id];
        return '<li><button type="button" class="sitio" data-sitio="' + id + '" aria-pressed="false">' + esc(s.nombre) + '<small>' + tiempoTxt(s.minutos) + '</small></button></li>';
      }).join('') + '</ul></div>';
    }).join('');
    // los puntos del horizonte (con el ratón o el dedo; con teclado, la lista)
    var puntos = {};
    ids.forEach(function (id) {
      var b = d.createElement('button');
      b.type = 'button'; b.className = 'bpunto'; b.tabIndex = -1; b.dataset.sitio = id; b.setAttribute('aria-hidden', 'true');
      b.innerHTML = '<span class="bpunto__txt">' + esc(S.sitios[id].nombre) + '<small>' + tiempoTxt(S.sitios[id].minutos) + '</small></span><span class="bpunto__palo"></span><span class="bpunto__pie"></span>';
      capaP.appendChild(b); puntos[id] = b;
    });

    // ---------- geometría y pintura ----------
    var W = 0, H = 0, geo = null, theta = P.vista.rumbo, filtro = Infinity, actual = null;
    function medir() {
      W = hor.clientWidth; H = hor.clientHeight;
      var ancho = W >= 900 ? 120 : W >= 600 ? 90 : 64;
      geo = PN.vista(P, { W: W, H: H, arriba: H * 0.5, abajo: H * 0.86, anchoGrados: ancho });
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    }
    function ySil(r) { var i = Math.round(PN.envolver(r) / P.paso) % P.n; return geo.y(P.silueta[i]); }
    function pintar() {
      if (!geo) return;
      var s = Math.max(0.6, Math.min(1, W / 1200));
      var t = PN.trazos(P, { centro: theta, geo: geo, gruesos: [7 * s + 2, 6 * s + 1.5, 5 * s + 1, 4 * s + 1] });
      for (var k = 0; k < t.length; k++) paths[k].setAttribute('d', t[k]);
      // los puntos: en su rumbo, sobre la cumbre que los tapa; las etiquetas, en carriles para no pisarse
      var vis = [];
      ids.forEach(function (id) {
        var s2 = S.sitios[id], dd = PN.delta(s2.rumbo, theta), x = W / 2 + dd * geo.U, b = puntos[id];
        if (Math.abs(dd) > geo.ancho / 2 + 2) { b.hidden = true; return; }
        b.hidden = false; vis.push({ id: id, x: x, y: ySil(s2.rumbo), ancho: (s2.nombre.length + 8) * 6.6 + 18 });
      });
      vis.sort(function (a, b) { return a.x - b.x; });
      var carriles = [];
      vis.forEach(function (v) {
        var c = 0;
        while (carriles[c] !== undefined && carriles[c] > v.x - v.ancho / 2 - 6) c++;
        carriles[c] = v.x + v.ancho / 2;
        var b = puntos[v.id], palo = 16 + c * 30;
        var tope = 30;                               // que la etiqueta no se salga por arriba
        if (v.y - palo - 26 < tope) palo = Math.max(8, v.y - tope - 26);
        b.style.left = v.x.toFixed(1) + 'px'; b.style.top = (v.y + 5).toFixed(1) + 'px';
        b.querySelector('.bpunto__palo').style.height = palo + 'px';
      });
      marcas.forEach(function (m, i) { var dd = PN.delta(i * 90, theta); m.hidden = Math.abs(dd) > geo.ancho / 2 - 1; m.style.left = (W / 2 + dd * geo.U).toFixed(1) + 'px'; });
      var r = Math.round(PN.envolver(theta));
      rumboP.textContent = PN.rumboTxt(r).charAt(0).toUpperCase() + PN.rumboTxt(r).slice(1) + ' · ' + r + '°';
      hor.setAttribute('aria-valuenow', String(r));
      hor.setAttribute('aria-valuetext', 'Mirando al ' + PN.rumboTxt(r) + ', ' + r + ' grados');
    }

    // ---------- elegir un sitio ----------
    var anim = 0;
    function girarA(r, despues) {
      cancelAnimationFrame(anim);
      var desde = theta, dist = PN.delta(r, desde);
      if (!op.movimiento || Math.abs(dist) < 0.5) { theta = r; pintar(); if (despues) despues(); return; }
      var t0 = performance.now(), dur = Math.min(1100, 380 + Math.abs(dist) * 6);
      (function paso(t) {
        var x = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - x, 3);
        theta = desde + dist * e; pintar();
        if (x < 1) anim = requestAnimationFrame(paso); else if (despues) despues();
      })(t0);
    }
    function detras(s) {
      var i = Math.round(PN.envolver(s.rumbo) / P.paso) % P.n, top = 0;
      for (var k = 1; k < P.bandas.length; k++) if (P.bandas[k].angulos[i] > P.bandas[top].angulos[i]) top = k;
      var b = Dd.bandas[top], km = b.km ? b.km[i] : null;
      var hacia = 'Hacia el ' + PN.rumboTxt(s.rumbo) + ' (' + Math.round(s.rumbo) + '°)';
      if (!km) return hacia + ' desde la casa.';
      var cerca = s.recta < km;
      var banda = String(b.nombre || 'la sierra').replace(/^L/, 'l');
      return hacia + ' desde la casa, lo primero que se ve son ' + esc(banda) + ', a ' + kmTxt(km) + ' km. ' + esc(s.nombre) + ' queda a ' + kmTxt(s.recta) + ' km en línea recta' + (cerca ? ', por delante.' : ': detrás.');
    }
    function perfil(s) {
      var m = s.perfil.m, mn = Math.min.apply(null, m), mx = Math.max.apply(null, m), Wp = 600, Hp = 110;
      var X = function (i) { return (i / (m.length - 1)) * Wp; }, Y = function (v) { return Hp - 6 - ((v - mn) / Math.max(1, mx - mn)) * (Hp - 16); };
      var l = m.map(function (v, i) { return (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); }).join('');
      return '<figure class="bficha__perfil"><svg viewBox="0 0 ' + Wp + ' ' + Hp + '" preserveAspectRatio="none" role="img" aria-label="Perfil de altura de la carretera: sale a ' + miles(m[0]) + ' m, llega a ' + miles(s.perfil.max) + ' m como mucho y acaba a ' + miles(s.perfil.llegada) + ' m"><path class="perfil__area" d="' + l + 'L' + Wp + ' ' + Hp + 'L0 ' + Hp + 'Z"/><path class="perfil__linea" d="' + l + '"/></svg>' +
        '<figcaption>Sale de la casa a <span class="cifra">' + miles(m[0]) + ' m</span>, llega a <span class="cifra">' + miles(s.perfil.max) + ' m</span> en lo más alto y acaba a <span class="cifra">' + miles(s.perfil.llegada) + ' m</span>. Sube <span class="cifra">' + miles(s.perfil.sube) + ' m</span> en total.</figcaption></figure>';
    }
    function rellenar(id) {
      var s = S.sitios[id];
      var mapa = 'https://www.google.com/maps/dir/?api=1&origin=' + S.casa.lat + ',' + S.casa.lon + '&destination=' + s.lat + ',' + s.lon + '&travelmode=driving';
      var foto = '';
      if (s.foto) {
        var f = s.foto, set = function (e) { return f.anchos.map(function (a) { return 'img/fotos/' + f.n + '-' + a + '.' + e + ' ' + a + 'w'; }).join(', '); };
        foto = '<figure class="bficha__foto"><picture><source type="image/webp" srcset="' + set('webp') + '" sizes="(max-width: 899px) 92vw, 40vw"><img src="img/fotos/' + f.n + '-' + f.anchos[0] + '.jpg" srcset="' + set('jpg') + '" sizes="(max-width: 899px) 92vw, 40vw" width="' + f.ancho + '" height="' + f.alto + '" alt="' + esc(s.nombre) + ', en una foto de la casa" loading="lazy" decoding="async"></picture></figure>';
      }
      ficha.innerHTML = '<p class="bficha__tipo">' + esc(s.tipo) + '</p><h3 class="bficha__nombre">' + esc(s.nombre) + '</h3>' +
        '<dl class="bficha__cifras"><div><dt>por carretera</dt><dd>' + kmTxt(s.km) + '<small>km</small></dd></div><div><dt>en coche</dt><dd>' + tiempoTxt(s.minutos).replace(' min', '<small>min</small>').replace(' h ', '<small>h</small> ') + '</dd></div></dl>' +
        '<p class="bficha__detras">' + detras(s) + '</p>' +
        (s.carreteras.length ? '<ul class="bficha__carreteras" aria-label="Carreteras">' + s.carreteras.slice(0, 6).map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul>' : '') +
        perfil(s) + foto +
        '<p class="bficha__acc"><a class="enlace" href="' + esc(mapa) + '" target="_blank" rel="noopener">Ver la ruta en Google Maps<span class="vh"> (se abre en otra pestaña)</span> <svg class="ico" width="18" height="18" aria-hidden="true"><use href="#i-fuera" width="18" height="18"/></svg></a></p>';
    }
    function elegir(id, girar) {
      if (!S.sitios[id]) return;
      actual = id;
      lista.querySelectorAll('.sitio').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.sitio === id)); });
      Object.keys(puntos).forEach(function (k) { puntos[k].setAttribute('aria-pressed', String(k === id)); });
      rellenar(id);
      if (girar) girarA(S.sitios[id].rumbo);
    }
    function aplicarFiltro(min) {
      filtro = min;
      ids.forEach(function (id) {
        var fuera = S.sitios[id].minutos > min;
        puntos[id].classList.toggle('es-fuera', fuera);
        var b = lista.querySelector('.sitio[data-sitio="' + id + '"]');
        if (b) { b.classList.toggle('es-fuera', fuera); b.setAttribute('aria-label', S.sitios[id].nombre + ', ' + tiempoTxt(S.sitios[id].minutos) + (fuera ? ' (más lejos de lo que has elegido)' : '')); }
      });
    }
    function cercano() {
      var mejor = null, dm = 99;
      ids.forEach(function (id) { var dd = Math.abs(PN.delta(S.sitios[id].rumbo, theta)); if (dd < dm) { dm = dd; mejor = id; } });
      return dm <= 6 ? mejor : null;
    }

    // ---------- eventos ----------
    var alClic = function (e) {
      var f = e.target.closest('.filtro');
      if (f) {
        el.querySelectorAll('.filtro').forEach(function (b) { b.setAttribute('aria-pressed', String(b === f)); });
        var def = FILTROS.filter(function (x) { return x[0] === f.dataset.filtro; })[0];
        aplicarFiltro(def[2]);
        // si el elegido queda fuera, se elige el más cercano en tiempo que sí entre
        if (actual && S.sitios[actual].minutos > def[2]) {
          var dentro = ids.filter(function (id) { return S.sitios[id].minutos <= def[2]; }).sort(function (a, b) { return S.sitios[b].minutos - S.sitios[a].minutos; });
          if (dentro.length) elegir(dentro[0], true);
        }
        return;
      }
      var s = e.target.closest('.sitio, .bpunto');
      if (s && !arrastrado) elegir(s.dataset.sitio, true);
    };
    el.addEventListener('click', alClic);
    var ptr = null, arrastrado = false;
    function abajo(e) { if (e.button > 0) return; cancelAnimationFrame(anim); arrastrado = false; ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, th: theta, fijo: false }; }
    function mueve(e) {
      if (!ptr || e.pointerId !== ptr.id) return;
      var dx = e.clientX - ptr.x, dy = e.clientY - ptr.y;
      if (!ptr.fijo) {
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { ptr = null; return; }
        if (Math.abs(dx) < 7) return;
        ptr.fijo = true; arrastrado = true; hor.classList.add('es-arrastre');
        try { hor.setPointerCapture(e.pointerId); } catch (er) { /* nada */ }
      }
      e.preventDefault();
      theta = ptr.th - dx / geo.U; pintar();
    }
    function suelta(e) {
      if (!ptr || (e && e.pointerId !== ptr.id)) return;
      var era = ptr.fijo; ptr = null; hor.classList.remove('es-arrastre');
      if (era) { var c = cercano(); if (c) elegir(c, true); setTimeout(function () { arrastrado = false; }, 0); }
    }
    function tecla(e) {
      var paso = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: 45, PageDown: -45 }[e.key];
      if (e.key === 'Enter' || e.key === ' ') { var c = cercano(); if (c) { e.preventDefault(); elegir(c, true); } return; }
      if (e.key === 'Home') { e.preventDefault(); girarA(P.vista.rumbo); return; }
      if (!paso) return;
      e.preventDefault(); cancelAnimationFrame(anim);
      theta = Math.round(PN.envolver(theta + paso)); pintar();
    }
    hor.addEventListener('pointerdown', abajo);
    hor.addEventListener('pointermove', mueve);
    hor.addEventListener('pointerup', suelta);
    hor.addEventListener('pointercancel', suelta);
    hor.addEventListener('keydown', tecla);

    var anchoV = 0;
    function reajustar(forzar) { var nw = hor.clientWidth; if (!forzar && nw === anchoV) return; anchoV = nw; medir(); pintar(); }
    var ro = 'ResizeObserver' in w ? new ResizeObserver(function () { reajustar(false); }) : null;
    if (ro) ro.observe(hor);
    var onRes = function () { reajustar(true); };
    d.addEventListener('valledor:resize', onRes);

    reajustar(true);
    aplicarFiltro(Infinity);
    // de entrada, el sitio que queda detrás de la sierra de la ventana (la vista de portada)
    var inicial = ids.slice().sort(function (a, b) { return Math.abs(PN.delta(S.sitios[a].rumbo, P.vista.rumbo)) - Math.abs(PN.delta(S.sitios[b].rumbo, P.vista.rumbo)); })[0];
    elegir(inicial, false);
    theta = S.sitios[inicial].rumbo; pintar();
    el.dataset.montado = '1';

    return {
      elegir: elegir,
      estado: function () { return { theta: theta, actual: actual, filtro: filtro, U: geo.U }; },
      destruir: function () {
        cancelAnimationFrame(anim); if (ro) ro.disconnect();
        d.removeEventListener('valledor:resize', onRes);
        el.removeEventListener('click', alClic);
        el.classList.remove('es-viva');
        el.innerHTML = respaldo;
      },
    };
  }
  V.brujula = { montar: montar };
})(window, document);
