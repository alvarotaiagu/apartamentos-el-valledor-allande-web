/* El Valledor · «Las cuatro sierras» · el pincel: convierte las líneas de cumbres reales (data/lugar-cumbres.json, de
   Lugar 3D) en trazos de pincel como los del logo: grosor que varía, puntas que se afinan y SOLO los tramos que asoman
   por encima de la sierra de delante (visible[]). Lo usan la portada (js/sierras.js, en vivo), la brújula de distancias
   (js/brujula.js) y construir.mjs (los dibujos fijos de respaldo, del pie y de los separadores), que lo carga en un vm.
   Sin dependencias. window.Valledor.pincel = { preparar, vista, trazos, silueta, linea, curva, rumboTxt }. */
(function (w) {
  'use strict';
  var V = (w.Valledor = w.Valledor || {});
  var PASO = 0.5;

  // el ruido del grosor va pegado al rumbo (no a la pantalla): al girar, el trazo no «hierve»
  function ruido(i, s) { return 0.62 * Math.sin(i * 0.083 + s * 1.7) + 0.38 * Math.sin(i * 0.031 + s * 4.1 + 1.3); }
  function envolver(r) { return ((r % 360) + 360) % 360; }
  function delta(a, b) { return ((a - b + 540) % 360) - 180; }        // a − b en (−180, 180]

  /* Tramos visibles de cada banda (con la vuelta de 360 a 0). Un tramo de menos de 1,5° no se pinta: es ruido. */
  function preparar(D) {
    var n = D.bandas[0].angulos.length, paso = D.paso || PASO;
    var bandas = D.bandas.map(function (b, k) {
      var vis = b.visible, tramos = [], i0 = -1;
      // empezar a contar desde un rumbo invisible para no partir en dos el tramo que cruza el norte
      var inicio = vis.indexOf(false);
      if (inicio < 0) { tramos.push({ i0: 0, n: n, cerrado: true }); }
      else {
        for (var j = 1; j <= n; j++) {
          var i = (inicio + j) % n;
          if (vis[i] && i0 < 0) i0 = i;
          if ((!vis[i] || j === n) && i0 >= 0) {
            var fin = vis[i] ? i : (i - 1 + n) % n;
            var largo = ((fin - i0 + n) % n) + 1;
            if (largo * paso >= 1.5) tramos.push({ i0: i0, n: largo });
            i0 = -1;
          }
        }
      }
      return { nombre: b.nombre, angulos: b.angulos, km: b.km || null, tramos: tramos, semilla: 1.3 + k * 2.17 };
    });
    // la silueta: el horizonte (la más alta de las cuatro en cada rumbo)
    var sil = [];
    for (var i = 0; i < n; i++) { var m = -90; for (var k = 0; k < bandas.length; k++) m = Math.max(m, bandas[k].angulos[i]); sil.push(m); }
    // el rango de ángulos de la vista de portada (fija la escala vertical para todos los rumbos)
    var vp = D.vistaPortada, amin = 90, amax = -90;
    for (var r = vp.rumbo - vp.ancho / 2; r <= vp.rumbo + vp.ancho / 2; r += paso) {
      var ix = Math.round(envolver(r) / paso) % n;
      for (var q = 0; q < bandas.length; q++) if (D.bandas[q].visible[ix]) { amin = Math.min(amin, bandas[q].angulos[ix]); amax = Math.max(amax, bandas[q].angulos[ix]); }
    }
    return { n: n, paso: paso, bandas: bandas, silueta: sil, amin: amin, amax: amax, vista: vp, cumbres: D.cumbres || [] };
  }

  /* La geometría de la vista: cuántos grados caben a lo ancho y dónde cae cada ángulo en vertical.
     o = { W, H, arriba, abajo (px donde caen el ángulo máximo y el mínimo de la vista de portada), anchoGrados? } */
  function vista(P, o) {
    var ancho = o.anchoGrados || P.vista.ancho * Math.max(0.62, Math.min(1, o.W / (o.H * 1.6)));
    var U = o.W / ancho;
    var rango = Math.max(4, P.amax - P.amin);
    var Vv = (o.abajo - o.arriba) / rango;
    return {
      W: o.W, H: o.H, U: U, ancho: ancho,
      y: function (a) {                        // por encima del máximo de la portada, se comprime (al girar hacia la ladera)
        var b = a > P.amax ? P.amax + (a - P.amax) * 0.5 : a;
        return o.abajo - (b - P.amin) * Vv;
      },
    };
  }

  /* Catmull-Rom → curvas de Bézier: los dos bordes del trazo, suaves */
  function curva(p, cerrar) {
    if (p.length < 2) return '';
    var mult = V.pincel && V.pincel.decimales === 0 ? 1 : 10;            // 0 decimales en los dibujos fijos (pesan menos)
    var f = function (v) { return Math.round(v * mult) / mult; };
    var d = 'M' + f(p[0][0]) + ' ' + f(p[0][1]);
    for (var i = 0; i < p.length - 1; i++) {
      var a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], e = p[Math.min(p.length - 1, i + 2)];
      d += 'C' + f(b[0] + (c[0] - a[0]) / 6) + ' ' + f(b[1] + (c[1] - a[1]) / 6) + ' ' + f(c[0] - (e[0] - b[0]) / 6) + ' ' + f(c[1] - (e[1] - b[1]) / 6) + ' ' + f(c[0]) + ' ' + f(c[1]);
    }
    return d + (cerrar ? 'Z' : '');
  }

  /* Un trazo de pincel a partir de una línea: polígono de grosor variable con las puntas afinadas.
     pts: [[x, y, i]] (i = índice de rumbo, para el ruido), t0/t1: dónde empieza y acaba este trozo dentro del tramo
     entero (0..1), para que la punta solo se afine donde de verdad acaba el trazo. */
  function pincelada(pts, grueso, semilla, t0, t1) {
    var n = pts.length;
    if (n < 2) return '';
    var izq = [], der = [];
    for (var k = 0; k < n; k++) {
      var a = pts[Math.max(0, k - 1)], b = pts[Math.min(n - 1, k + 1)];
      var dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
      var nx = -dy / L, ny = dx / L;
      var t = t0 + (t1 - t0) * (k / (n - 1));
      var sube = Math.min(1, t / 0.1), baja = Math.min(1, (1 - t) / 0.3);
      var punta = Math.pow(Math.sin(Math.max(0, sube) * Math.PI / 2), 0.8) * Math.pow(Math.sin(Math.max(0, baja) * Math.PI / 2), 1.15);
      var g = grueso * (0.08 + 0.92 * punta) * (1 + 0.2 * ruido(pts[k][2], semilla));
      // el pincel carga más por abajo que por arriba (como en el logo)
      izq.push([pts[k][0] + nx * g * 0.42, pts[k][1] + ny * g * 0.42]);
      der.push([pts[k][0] - nx * g * 0.58, pts[k][1] - ny * g * 0.58]);
    }
    var ida = curva(izq, false), vuelta = curva(der.reverse(), false).replace(/^M/, 'L');
    return ida + vuelta + 'Z';
  }

  /* Los trazos de las cuatro bandas en una vista.
     o = { centro (rumbo del medio), geo (de vista()), gruesos [4], desplaza [4] (px hacia abajo por banda) } */
  function trazos(P, o) {
    var G = o.geo, out = [];
    var medio = G.ancho / 2 + 6;
    P.bandas.forEach(function (b, k) {
      var ds = (o.desplaza && o.desplaza[k]) || 0, partes = [];
      b.tramos.forEach(function (tr) {
        var r0 = tr.i0 * P.paso;
        var d0 = delta(r0, o.centro);
        // el tramo entero en grados relativos al centro; si cae fuera, se prueba una vuelta antes o después
        [d0, d0 - 360, d0 + 360].forEach(function (dd) {
          var dfin = dd + (tr.n - 1) * P.paso;
          if (dfin < -medio || dd > medio) return;
          var pts = [], kmin = Math.max(0, Math.floor((-medio - dd) / P.paso)), kmax = Math.min(tr.n - 1, Math.ceil((medio - dd) / P.paso));
          if (kmax - kmin < 1) return;
          var salto = o.salto || 1;
          for (var j = kmin; j <= kmax; j = (j < kmax && j + salto > kmax) ? kmax : j + salto) {
            var i = (tr.i0 + j) % P.n;
            pts.push([G.W / 2 + (dd + j * P.paso) * G.U, G.y(b.angulos[i]) + ds, i]);
          }
          var t0 = kmin / Math.max(1, tr.n - 1), t1 = kmax / Math.max(1, tr.n - 1);
          var gr = o.gruesos[k] * (tr.n * P.paso < 4 ? 0.65 : 1);
          partes.push(pincelada(pts, gr, b.semilla + tr.i0 * 0.01, tr.cerrado ? 0.5 : t0, tr.cerrado ? 0.5 : t1));
        });
      });
      out.push(partes.join(''));
    });
    return out;
  }

  /* Una línea (sin grosor) de un perfil de ángulos en la vista: la silueta, o una banda entera. */
  function linea(P, angulos, o, extra) {
    var G = o.geo, medio = G.ancho / 2 + 2, pts = [];
    for (var d = -medio; d <= medio; d += P.paso) {
      var i = Math.round(envolver(o.centro + d) / P.paso) % P.n;
      pts.push([G.W / 2 + d * G.U, G.y(angulos[i]) + (extra || 0)]);
    }
    return pts;
  }
  function silueta(P, o, dy) { return linea(P, P.silueta, o, dy); }

  var PUNTOS = ['norte', 'nordeste', 'este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste'];
  function rumboTxt(r) { return PUNTOS[Math.round(envolver(r) / 45) % 8]; }

  V.pincel = { preparar: preparar, vista: vista, trazos: trazos, silueta: silueta, linea: linea, curva: curva, pincelada: pincelada, rumboTxt: rumboTxt, envolver: envolver, delta: delta };
})(typeof window !== 'undefined' ? window : globalThis);
