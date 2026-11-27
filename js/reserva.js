/* El Valledor · «Elige fechas»: el SIMULADOR de reservas (no tienen motor). Contrato: Valledor.reserva.montar(el, {
   movimiento, densidad, webgl }) → { destruir(), apto(id) }. El HTML que ya tiene el (teléfono y correo) es el respaldo.
   DEMOSTRACIÓN, marcada en la página: los días ocupados son de ejemplo (siempre los mismos para cada apartamento y mes),
   no envía nada y no pide datos personales. Lo que sí es real: los tres apartamentos, sus precios (90 / 120 / 90 € al
   día, tarifa única todo el año, IVA incluido), las personas de cada uno y la cama supletoria de 10 €.
   Supuestos marcados (a PENDIENTES.md): estancia mínima de 2 noches y que la cama supletoria se cobra cuando se pasa de
   2 personas (4 en La Parra). Para pedir de verdad: un mailto con las fechas escritas, o el teléfono. */
(function (w, d) {
  'use strict';
  var V = (w.Valledor = w.Valledor || {});
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  var SEM = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  var DIA = 86400000;
  var clave = function (t) { var f = new Date(t); return f.getUTCFullYear() + '-' + String(f.getUTCMonth() + 1).padStart(2, '0') + '-' + String(f.getUTCDate()).padStart(2, '0'); };
  var largo = function (t) { var f = new Date(t); return DIAS[f.getUTCDay()] + ' ' + f.getUTCDate() + ' de ' + MESES[f.getUTCMonth()]; };
  var corto = function (t) { var f = new Date(t); return f.getUTCDate() + ' de ' + MESES[f.getUTCMonth()]; };
  var euros = function (n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' €'; };

  /* ocupación de EJEMPLO: estancias de 2 a 6 noches con huecos de 2 a 12 días, sembradas por apartamento y mes
     (siempre las mismas: la demostración no cambia al recargar) */
  function ejemplo(id, desde, hasta) {
    var sem = 0; for (var i = 0; i < id.length; i++) sem = (sem * 31 + id.charCodeAt(i)) % 2147483647;
    var azar = function () { sem = (sem * 16807) % 2147483647; return sem / 2147483647; };
    var oc = {}, t = desde - 20 * DIA;
    t += Math.floor(azar() * 5) * DIA;
    while (t < hasta) {
      var f = new Date(t), finde = f.getUTCDay() === 5 || f.getUTCDay() === 6, verano = f.getUTCMonth() === 7;
      var noches = 2 + Math.floor(azar() * (verano ? 6 : 4));
      for (var k = 0; k < noches; k++) oc[clave(t + k * DIA)] = 1;
      t += (noches + (verano ? 1 : finde ? 3 : 2) + Math.floor(azar() * (verano ? 4 : 10))) * DIA;
    }
    return oc;
  }

  function montar(el, op) {
    var nodo = d.getElementById('datos-reserva');
    if (!nodo) throw new Error('sin datos de la reserva');
    var R = JSON.parse(nodo.textContent);
    var respaldo = el.innerHTML;
    var hoyD = V.ahora ? V.ahora() : new Date();
    var m = V.madrid ? V.madrid(hoyD) : { anio: hoyD.getFullYear(), mes: hoyD.getMonth() + 1, dia: hoyD.getDate() };
    var HOY = Date.UTC(m.anio, m.mes - 1, m.dia);
    var LIMITE = Date.UTC(m.anio, m.mes - 1 + 12, 1);
    var ocup = {};
    R.apartamentos.forEach(function (a) { ocup[a.id] = ejemplo(a.id, HOY, LIMITE + 40 * DIA); });
    var est = { apto: R.apartamentos[0].id, mes0: Date.UTC(m.anio, m.mes - 1, 1), entrada: null, salida: null, personas: 2, aviso: '' };
    var ap = function () { return R.apartamentos.filter(function (a) { return a.id === est.apto; })[0]; };

    var raiz = d.createElement('div');
    raiz.className = 'sim__in';
    raiz.innerHTML =
      '<div class="sim__cal">' +
      '<fieldset class="sim__aptos"><legend>Apartamento</legend>' + R.apartamentos.map(function (a, i) {
        return '<label class="sim__apto"><input type="radio" name="sim-apto" value="' + a.id + '"' + (i === 0 ? ' checked' : '') + '><b>' + a.nombre + '</b><span>' + a.precio + ' € al día · ' + a.personas[0] + ' a ' + a.personas[1] + ' personas</span></label>';
      }).join('') + '</fieldset>' +
      '<div class="sim__nav"><button type="button" data-mes="-1" aria-label="Mes anterior"><svg class="ico" width="20" height="20" aria-hidden="true" style="transform:scaleX(-1)"><use href="#i-flecha" width="20" height="20"/></svg></button>' +
      '<p class="sim__aviso" aria-live="polite"></p>' +
      '<button type="button" data-mes="1" aria-label="Mes siguiente"><svg class="ico" width="20" height="20" aria-hidden="true"><use href="#i-flecha" width="20" height="20"/></svg></button></div>' +
      '<div class="sim__meses"></div>' +
      '<p class="sim__leyenda"><span><i class="l-libre"></i>Libre</span><span><i class="l-ocupado"></i>Ocupado (de ejemplo)</span><span><i class="l-elegido"></i>Tus fechas</span></p>' +
      '</div>' +
      '<aside class="resumen" aria-labelledby="t-resumen"><h3 id="t-resumen">Tu estancia</h3><div class="resumen__cuerpo" aria-live="polite"></div></aside>';
    el.appendChild(raiz);
    el.classList.add('es-vivo');
    var meses = raiz.querySelector('.sim__meses'), aviso = raiz.querySelector('.sim__aviso'), cuerpo = raiz.querySelector('.resumen__cuerpo');
    var focoDia = null;

    function libre(t) { return t >= HOY && !ocup[est.apto][clave(t)]; }
    function nochesLibres(a, b) { for (var t = a; t < b; t += DIA) if (!libre(t)) return false; return true; }
    function mesHtml(m0) {
      var f = new Date(m0), anio = f.getUTCFullYear(), mes = f.getUTCMonth();
      var primero = (new Date(Date.UTC(anio, mes, 1)).getUTCDay() + 6) % 7, dias = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate();
      var h = '<div class="mes"><h3>' + MESES[mes] + ' ' + anio + '</h3><div class="mes__sem" aria-hidden="true">' + SEM.map(function (s) { return '<span>' + s + '</span>'; }).join('') + '</div><div class="mes__dias" role="group" aria-label="' + MESES[mes] + ' de ' + anio + '">';
      for (var i = 0; i < primero; i++) h += '<span aria-hidden="true"></span>';
      for (var dd = 1; dd <= dias; dd++) {
        var t = Date.UTC(anio, mes, dd), k = clave(t);
        var pasado = t < HOY, ocupado = !pasado && ocup[est.apto][k];
        var cls = 'dia', estado = 'libre';
        if (pasado) { cls += ' es-pasado'; estado = 'ya pasó'; }
        else if (ocupado) { cls += ' es-ocupado'; estado = 'ocupado (de ejemplo)'; }
        if (t === HOY) cls += ' es-hoy';
        if (est.entrada === t) { cls += ' es-entrada'; estado += ', tu entrada'; }
        if (est.salida === t) { cls += ' es-salida'; estado += ', tu salida'; }
        if (est.entrada && est.salida && t > est.entrada && t < est.salida) cls += ' es-rango';
        var dis = pasado || (ocupado && !(est.entrada && !est.salida && t > est.entrada && nochesLibres(est.entrada, t)));
        h += '<button type="button" class="' + cls + '" data-t="' + t + '" tabindex="-1"' + (dis ? ' aria-disabled="true"' : '') + ' aria-label="' + largo(t) + ': ' + estado + '">' + dd + '</button>';
      }
      return h + '</div></div>';
    }
    function pintarMeses() {
      var m2 = Date.UTC(new Date(est.mes0).getUTCFullYear(), new Date(est.mes0).getUTCMonth() + 1, 1);
      meses.innerHTML = mesHtml(est.mes0) + mesHtml(m2);
      var ant = raiz.querySelector('[data-mes="-1"]'), sig = raiz.querySelector('[data-mes="1"]');
      ant.disabled = est.mes0 <= Date.UTC(m.anio, m.mes - 1, 1);
      sig.disabled = m2 >= LIMITE - DIA;
      // el día que recibe el foco del teclado (los demás, con las flechas)
      var cand = meses.querySelector('.dia.es-entrada') || meses.querySelector('.dia:not([aria-disabled])');
      if (cand) cand.tabIndex = 0;
      if (focoDia) { var b = meses.querySelector('.dia[data-t="' + focoDia + '"]'); if (b) { meses.querySelectorAll('.dia').forEach(function (x) { x.tabIndex = -1; }); b.tabIndex = 0; b.focus(); } focoDia = null; }
    }
    function pintarResumen() {
      var a = ap(), n = est.entrada && est.salida ? Math.round((est.salida - est.entrada) / DIA) : 0;
      var extra = est.personas > a.base;
      var lineas = '', total = 0;
      if (n) {
        total = n * a.precio + (extra ? n * R.camaExtra : 0);
        lineas = '<dl class="resumen__lineas"><div><dt>' + n + ' noches × ' + a.precio + ' €</dt><dd>' + euros(n * a.precio) + '</dd></div>' +
          (extra ? '<div><dt>Cama supletoria, ' + n + ' × ' + R.camaExtra + ' €</dt><dd>' + euros(n * R.camaExtra) + '</dd></div>' : '') + '</dl>' +
          '<p class="resumen__total"><span>Total, IVA incluido</span><b>' + euros(total) + '</b></p>';
      }
      var estado = !est.entrada ? 'Elige el día de entrada en el calendario.' : !est.salida ? 'Entrada el ' + largo(est.entrada) + '. Ahora, el día de salida.' : 'Del ' + largo(est.entrada) + ' al ' + largo(est.salida) + '.';
      var asunto = 'Reserva en ' + a.nombre + (n ? ': del ' + corto(est.entrada) + ' al ' + corto(est.salida) : '');
      var texto = 'Hola. Me gustaría reservar ' + a.nombre + (n ? ' del ' + largo(est.entrada) + ' al ' + largo(est.salida) + ' (' + n + ' noches)' : '') + ' para ' + est.personas + (est.personas === 1 ? ' persona' : ' personas') + '. ¿Está libre?';
      var mail = 'mailto:' + R.contacto.correo + '?subject=' + encodeURIComponent(asunto) + '&body=' + encodeURIComponent(texto);
      cuerpo.innerHTML = '<p class="resumen__apto"><b>' + a.nombre + '</b> · ' + a.precio + ' € al día</p>' +
        '<p class="resumen__estado">' + estado + '</p>' +
        '<div class="resumen__personas"><span id="t-personas">Personas</span><span class="paso"><button type="button" data-personas="-1" aria-label="Una persona menos"' + (est.personas <= 1 ? ' disabled' : '') + '>−</button><output aria-labelledby="t-personas">' + est.personas + '</output><button type="button" data-personas="1" aria-label="Una persona más"' + (est.personas >= a.personas[1] ? ' disabled' : '') + '>+</button></span></div>' +
        lineas +
        '<ul class="resumen__supuestos"><li>estancia mínima de ' + R.supuestos.minimoNoches + ' noches.</li><li>la cama supletoria (' + R.camaExtra + ' € al día) se cobra a partir de ' + (a.base + 1) + ' personas.</li></ul>' +
        '<p class="resumen__acc"><a class="btn btn--oro" href="' + mail + '">Escribir con estas fechas</a><a class="btn btn--linea" href="tel:' + R.contacto.tel + '">Llamar al ' + R.contacto.telTxt + '</a></p>' +
        '<p class="fino">El correo se abre en tu programa de correo, con las fechas ya escritas: lo envías tú. Esta página no guarda ni envía nada.</p>';
    }
    function pintar() { pintarMeses(); pintarResumen(); aviso.textContent = est.aviso; }

    function elegirDia(t) {
      est.aviso = '';
      if (t < HOY) return;
      if (!est.entrada || est.salida || t <= est.entrada) {
        if (!libre(t)) { est.aviso = 'Ese día está ocupado (de ejemplo): elige otro.'; pintar(); return; }
        est.entrada = t; est.salida = null;
      } else {
        if (!nochesLibres(est.entrada, t)) { est.aviso = 'Entre esas fechas hay noches ocupadas (de ejemplo).'; est.entrada = libre(t) ? t : est.entrada; pintar(); return; }
        var n = Math.round((t - est.entrada) / DIA);
        if (n < R.supuestos.minimoNoches) { est.aviso = 'La estancia mínima es de ' + R.supuestos.minimoNoches + ' noches (supuesto).'; pintar(); return; }
        est.salida = t;
      }
      pintar();
    }
    function cambiarApto(id, conAviso) {
      est.apto = id; est.entrada = null; est.salida = null;
      var a = ap(); est.personas = Math.min(Math.max(est.personas, 1), a.personas[1]);
      raiz.querySelectorAll('input[name="sim-apto"]').forEach(function (i) { i.checked = i.value === id; });
      est.aviso = conAviso ? 'Calendario de ' + a.nombre + '.' : '';
      pintar();
    }

    var alClic = function (e) {
      var b = e.target.closest('.dia');
      if (b && b.getAttribute('aria-disabled') !== 'true') { focoDia = +b.dataset.t; elegirDia(+b.dataset.t); return; }
      var mm = e.target.closest('[data-mes]');
      if (mm && !mm.disabled) { var f = new Date(est.mes0); est.mes0 = Date.UTC(f.getUTCFullYear(), f.getUTCMonth() + +mm.dataset.mes, 1); pintar(); return; }
      var p = e.target.closest('[data-personas]');
      if (p && !p.disabled) { est.personas += +p.dataset.personas; pintarResumen(); cuerpo.querySelector('[data-personas="' + p.dataset.personas + '"]').focus(); }
    };
    var alCambio = function (e) { if (e.target.name === 'sim-apto') cambiarApto(e.target.value, true); };
    var alTecla = function (e) {
      var b = e.target.closest('.dia');
      if (!b) return;
      var paso = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
      if (!paso) return;
      e.preventDefault();
      var todos = Array.prototype.slice.call(meses.querySelectorAll('.dia'));
      var i = todos.indexOf(b) + paso;
      if (i < 0 || i >= todos.length) return;
      b.tabIndex = -1; todos[i].tabIndex = 0; todos[i].focus();
    };
    el.addEventListener('click', alClic);
    el.addEventListener('change', alCambio);
    el.addEventListener('keydown', alTecla);
    pintar();
    el.dataset.montado = '1';

    return {
      apto: function (id) { if (R.apartamentos.some(function (a) { return a.id === id; })) cambiarApto(id, true); },
      estado: function () { return { apto: est.apto, entrada: est.entrada && clave(est.entrada), salida: est.salida && clave(est.salida), personas: est.personas }; },
      destruir: function () { el.removeEventListener('click', alClic); el.removeEventListener('change', alCambio); el.removeEventListener('keydown', alTecla); el.classList.remove('es-vivo'); el.innerHTML = respaldo; },
    };
  }
  V.reserva = { montar: montar };
})(window, document);
