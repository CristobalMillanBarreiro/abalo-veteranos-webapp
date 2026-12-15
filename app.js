(function () {
  "use strict";
  var D = window.ABALO_DATA;
  function el(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function table(headers, rows) {
    var h = "<table><thead><tr>" + headers.map(function (x) {
      return '<th class="' + (x.num ? "num" : x.center ? "center" : "") + '">' + esc(x.t) + "</th>";
    }).join("") + "</tr></thead><tbody>" + rows.join("") + "</tbody></table>";
    return h;
  }

  el("competicion").textContent = D.competicion + " · " + D.temporada;
  el("actualizado").textContent = "Datos actualizados: " + D.actualizado +
    " · " + D.equipo.posicion + "º con " + D.equipo.puntos + " puntos · " + D.equipo.racha;

  // Próximo partido
  var p = D.proximoPartido;
  el("proximo").innerHTML =
    '<p class="match-teams">' + esc(p.local) + " vs " + esc(p.visitante) + "</p>" +
    '<div class="match-meta">' +
    "<div><span>📅 Fecha</span>" + esc(p.fechaTexto) + "</div>" +
    "<div><span>🕖 Hora</span>" + esc(p.hora ? p.hora : p.horaTexto) + "</div>" +
    '<div><span>📍 Campo</span><a class="maps-link" href="https://www.google.com/maps/search/?api=1&query=' +
    encodeURIComponent(p.campo + " " + (p.lat != null && p.lon != null ? p.lat + "," + p.lon : "")) +
    '" target="_blank" rel="noopener noreferrer" aria-label="Cómo llegar a ' + esc(p.campo) +
    ' en Google Maps">' + esc(p.campo) + " 🗺️ Cómo llegar</a></div>" +
    "<div><span>👕 Equipación</span>" + esc(p.equipacion) + "</div>" +
    "<div><span>🏟️ Jornada</span>" + esc(p.jornada) + "</div>" +
    '<div><span>🌦 Tiempo al partido</span><span class="tiempo-hora" id="tiempo-hora">Cargando…</span></div>' +
    "</div><p>" + esc(p.resumen) + "</p>";

  // Tiempo con Open-Meteo (sin clave). Si falla, queda el aviso.
  var codes = {0:"despejado",1:"mayormente despejado",2:"parcialmente nublado",3:"nublado",45:"niebla",48:"niebla",51:"llovizna ligera",53:"llovizna",55:"llovizna intensa",61:"lluvia ligera",63:"lluvia",65:"lluvia intensa",80:"chubascos ligeros",81:"chubascos",82:"chubascos fuertes",95:"tormenta"};
  var url = "https://api.open-meteo.com/v1/forecast?latitude=" + p.lat + "&longitude=" + p.lon +
    "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max" +
    "&hourly=temperature_2m,weather_code,precipitation_probability" +
    "&timezone=Europe%2FMadrid&start_date=" + p.fecha + "&end_date=" + p.fecha;
  fetch(url).then(function (r) { return r.json(); }).then(function (j) {
    var d = j.daily;
    if (!d || !d.time || !d.time.length) throw new Error("sin datos");
    el("tiempo").innerHTML = "<strong>🌦 Tiempo previsto en Catoira el día del partido:</strong> " +
      esc(codes[d.weather_code[0]] || "variable") + ", " +
      Math.round(d.temperature_2m_min[0]) + "–" + Math.round(d.temperature_2m_max[0]) + " °C, " +
      "probabilidad de lluvia " + d.precipitation_probability_max[0] + " % (" +
      d.precipitation_sum[0] + " mm), viento máx. " + Math.round(d.wind_speed_10m_max[0]) + " km/h. " +
      '<span class="note">Fuente: Open-Meteo, se actualiza al abrir la página.</span>';
    // Caja breve: hora del partido si consta; si no, franja 17-20 h.
    var iconos = {0:"☀️",1:"🌤️",2:"⛅",3:"☁️",45:"🌫️",48:"🌫️",51:"🌦️",53:"🌦️",55:"🌧️",61:"🌧️",63:"🌧️",65:"🌧️",80:"🌦️",81:"🌧️",82:"⛈️",95:"⛈️"};
    var h = j.hourly, idx = [];
    if (h && h.time) {
      var horaNum = p.hora ? parseInt(String(p.hora).split(":")[0], 10) : null;
      h.time.forEach(function (t, i) {
        var hh = parseInt(t.slice(11, 13), 10);
        if (horaNum != null ? hh === horaNum : (hh >= 17 && hh <= 20)) idx.push(i);
      });
    }
    if (idx.length) {
      var temps = idx.map(function (i) { return h.temperature_2m[i]; });
      var probs = idx.map(function (i) { return h.precipitation_probability[i] || 0; });
      var cod = h.weather_code[idx[Math.floor(idx.length / 2)]];
      var tempTxt = idx.length > 1
        ? Math.round(Math.min.apply(null, temps)) + "–" + Math.round(Math.max.apply(null, temps)) + " °C"
        : Math.round(temps[0]) + " °C";
      el("tiempo-hora").innerHTML = (iconos[cod] || "🌦️") + " " + esc(tempTxt) +
        " · lluvia " + Math.max.apply(null, probs) + " %" +
        (p.hora ? "" : '<br><span class="note">tarde 17–20 h, hora sin publicar</span>');
    } else { el("tiempo-hora").textContent = "Sin previsión"; }
  }).catch(function () {
    var th = el("tiempo-hora"); if (th) th.textContent = "Sin previsión";
    el("tiempo").innerHTML = "<strong>🌦 Tiempo:</strong> predicción no disponible ahora mismo para el " +
      esc(p.fechaTexto) + " en Catoira. Vuelve a abrir la página más cerca del partido.";
  });

  // Clasificación
  function iniciales(nombre) {
    return String(nombre || "?").split(/\s+/).filter(Boolean).slice(0, 2)
      .map(function (w) { return w.charAt(0).toUpperCase(); }).join("");
  }
  function equipoConEscudo(r) {
    var img = r.escudo
      ? '<img class="team-crest" src="' + esc(r.escudo) + '" alt="Escudo de ' + esc(r.equipo) +
        '" loading="lazy" onerror="this.outerHTML=\'<span class=&quot;team-crest team-crest-fallback&quot; aria-hidden=&quot;true&quot;>' +
        esc(iniciales(r.equipo)) + '</span>\'">'
      : '<span class="team-crest team-crest-fallback" aria-hidden="true">' + esc(iniciales(r.equipo)) + "</span>";
    return '<span class="team-cell">' + img + "<span>" + esc(r.equipo) + "</span></span>";
  }
  var clasCompleta = (D.clasificacionCompleta && D.clasificacionCompleta.length)
    ? D.clasificacionCompleta : D.clasificacion;
  function filaClasificacion(r, extra) {
    var gep = (r.g != null && r.e != null && r.p != null) ? r.g + "-" + r.e + "-" + r.p : "—";
    var pctVict = (r.g != null && r.pj) ? Math.round((r.g / r.pj) * 100) + " %" : "—";
    return '<tr class="' + (r.propio ? "propio " : "") + (extra ? "fila-extra" : "") + '"' +
      (extra ? ' hidden' : '') + '><td>' + r.pos + "</td><td>" + equipoConEscudo(r) +
      '</td><td class="num"><strong>' + r.pts + '</strong></td><td class="num">' +
      (r.pj == null ? "—" : r.pj) + '</td><td class="num">' + gep +
      '</td><td class="num">' + pctVict + "</td></tr>";
  }
  el("tabla-clasificacion").innerHTML = table(
    [{ t: "#" }, { t: "Equipo" }, { t: "Pts", num: 1 }, { t: "PJ", num: 1 },
     { t: "G-E-P", num: 1 }, { t: "% vict.", num: 1 }],
    clasCompleta.map(function (r, i) { return filaClasificacion(r, i >= 5); })) +
    (clasCompleta.length > 5
      ? '<button type="button" class="toggle-btn" id="toggle-clasificacion" aria-expanded="false" aria-controls="tabla-clasificacion">Ver clasificación completa</button>'
      : "") +
    (D.notaClasificacion ? '<p class="note">' + esc(D.notaClasificacion) + "</p>" : "") +
    (D.clasificacionCompletaNota ? '<p class="note">' + esc(D.clasificacionCompletaNota) + "</p>" : "");

  // Goleadores
  el("tabla-goleadores").innerHTML = table(
    [{ t: "#" }, { t: "Jugador" }, { t: "PJ", num: 1 }, { t: "Pen.", num: 1 }, { t: "Goles", num: 1 }],
    D.goleadores.map(function (g, i) {
      return '<tr class="' + (i === 0 ? "lider-goleador " : "") + (i >= 5 ? "fila-extra" : "") + '"' + (i >= 5 ? " hidden" : "") + '><td>' + (i + 1) + "</td><td>" + (i === 0 ? '<span class="icono" title="Máximo goleador" aria-label="Máximo goleador">🏆</span> ' : "") + esc(g.jugador) + '</td><td class="num">' +
        (g.pj == null ? "—" : g.pj) + '</td><td class="num">' + (g.penaltis || 0) +
        '</td><td class="num"><strong>' + g.goles + "</strong></td></tr>";
    })) +
    (D.goleadores.length > 5
      ? '<button type="button" class="toggle-btn" id="toggle-goleadores" aria-expanded="false" aria-controls="tabla-goleadores">Ver todos los goleadores</button>'
      : "");
  el("nota-goleadores").textContent = D.notaGoleadores || "";

  // Tarjetas + ciclo
  function cycleDots(n) {
    var s = '<span class="cycle" title="Ciclo vigente: ' + n + ' de 5">';
    for (var i = 0; i < 5; i++) s += '<i class="' + (i < n ? "on" : "") + '"></i>';
    return s + "</span>";
  }
  function estadoCiclo(t) {
    if (t.ciclo >= 5) return '<span class="badge warn">Cumple ciclo</span>';
    if (t.ciclo === 4) return '<span class="badge amber">Apercibido</span>';
    if (t.ciclo === 3) return '<span class="badge violet">A 2 del ciclo</span>';
    return '<span class="badge ok">Sin riesgo</span>';
  }
  var apercibidos = D.tarjetas.filter(function (t) { return t.ciclo >= 4; });
  el("avisos-ciclo").innerHTML = apercibidos.length
    ? '<p><span class="badge warn">Aviso</span> ' + apercibidos.map(function (t) {
        return esc(t.jugador) + " (" + t.ciclo + "/5)";
      }).join(", ") + "</p>"
    : '<p><span class="badge ok">Sin apercibidos</span> Nadie está a una amarilla de cumplir ciclo para el próximo partido.</p>';

  el("tabla-tarjetas").innerHTML = table(
    [{ t: "Jugador" }, { t: "🟨", num: 1 }, { t: "🟥", num: 1 }, { t: "Ciclo" }, { t: "Estado", center: 1 }],
    D.tarjetas.map(function (t, i) {
      return '<tr class="' + (i >= 5 ? "fila-extra" : "") + '"' + (i >= 5 ? " hidden" : "") + "><td>" + esc(t.jugador) +
        (t.nota ? '<br><span class="note">' + esc(t.nota) + "</span>" : "") +
        '</td><td class="num">' + t.amarillas + '</td><td class="num">' + t.rojas +
        "</td><td>" + cycleDots(t.ciclo) + " " + t.ciclo + '/5</td><td class="estado-cell">' + estadoCiclo(t) + "</td></tr>";
    })) +
    (D.tarjetas.length > 5
      ? '<button type="button" class="toggle-btn" id="toggle-tarjetas" aria-expanded="false" aria-controls="tabla-tarjetas">Ver todas las tarjetas</button>'
      : "") +
    '<p class="note">Total equipo hasta la J' + D.tarjetasTotal.hastaJornada + ": " +
    D.tarjetasTotal.amarillas + " amarillas y " + D.tarjetasTotal.rojas + " rojas.</p>";

  // Sanciones
  el("lista-sanciones").innerHTML = D.sanciones.map(function (s, i) {
    var badge = s.estado === "confirmada"
      ? '<span class="badge ok">Confirmada</span>'
      : '<span class="badge amber">Posible / por confirmar</span>';
    return '<div class="result' + (i >= 1 ? " fila-extra" : "") + '"' + (i >= 1 ? " hidden" : "") +
      '><div class="r-head"><strong>' + esc(s.jugador) + "</strong>" + badge +
      "</div><p>" + esc(s.descripcion) + "</p></div>";
  }).join("") +
    (D.sanciones.length > 1
      ? '<button type="button" class="toggle-btn" id="toggle-sanciones" aria-expanded="false" aria-controls="lista-sanciones">Ver sanciones por jugador</button>'
      : "");

  // Asistencia
  var total = D.partidosEquipo || 12;
  var asistencia = D.asistencia.slice().sort(function (a, b) { return b.pj - a.pj; });
  el("tabla-asistencia").innerHTML = table(
    [{ t: "Jugador" }, { t: "Partidos", num: 1 }, { t: "%", num: 1 }, { t: "" }],
    asistencia.map(function (a, i) {
      var pct = Math.round((a.pj / total) * 100);
      return '<tr class="' + (i >= 5 ? "fila-extra" : "") + '"' + (i >= 5 ? " hidden" : "") + "><td>" + esc(a.jugador) +
        (a.nota ? '<br><span class="note">' + esc(a.nota) + "</span>" : "") +
        '</td><td class="num">' + a.pj + "/" + total + '</td><td class="num">' + pct +
        '%</td><td><div class="bar"><i style="width:' + pct + '%"></i></div></td></tr>';
    })) +
    (asistencia.length > 5
      ? '<button type="button" class="toggle-btn" id="toggle-asistencia" aria-expanded="false" aria-controls="tabla-asistencia">Ver toda la asistencia</button>'
      : "");
  el("nota-asistencia").textContent = D.notaAsistencia || "";

  // Récord y rachas: se calculan desde los resultados registrados en
  // data.json (J1-J12), sin mostrar ya el listado de resultados.
  function parseResultado(r) {
    var m = String(r.partido || "").match(/(\d+)\s*-\s*(\d+)/);
    if (!m) return null;
    var local = /^Abalo Veteranos\b/.test(r.partido);
    var gf = local ? +m[1] : +m[2];
    var gc = local ? +m[2] : +m[1];
    return { jornada: r.jornada, fecha: r.fecha, partido: r.partido, local: local,
      gf: gf, gc: gc, res: gf > gc ? "G" : (gf < gc ? "P" : "E") };
  }
  var partidos = (D.resultados || []).map(parseResultado).filter(Boolean)
    .sort(function (a, b) { return a.jornada - b.jornada; });
  function rachaActual(pred) {
    var n = 0;
    for (var i = partidos.length - 1; i >= 0 && pred(partidos[i]); i--) n++;
    return n;
  }
  function rachaMaxima(pred) {
    var n = 0, max = 0;
    partidos.forEach(function (x) { n = pred(x) ? n + 1 : 0; if (n > max) max = n; });
    return max;
  }
  function resumen(lista) {
    var r = { pj: lista.length, g: 0, e: 0, p: 0, gf: 0, gc: 0, pts: 0 };
    lista.forEach(function (x) {
      r.gf += x.gf; r.gc += x.gc;
      if (x.res === "G") { r.g++; r.pts += 3; }
      else if (x.res === "E") { r.e++; r.pts += 1; }
      else r.p++;
    });
    return r;
  }
  function fmtResumen(r) {
    return r.g + "G · " + r.e + "E · " + r.p + "P";
  }
  if (partidos.length) {
    var total = resumen(partidos);
    var casa = resumen(partidos.filter(function (x) { return x.local; }));
    var fuera = resumen(partidos.filter(function (x) { return !x.local; }));
    var ultimos5 = resumen(partidos.slice(-5));
    var mayorVictoria = partidos.filter(function (x) { return x.res === "G"; })
      .sort(function (a, b) { return (b.gf - b.gc) - (a.gf - a.gc) || b.gf - a.gf; })[0];
    var peorDerrota = partidos.filter(function (x) { return x.res === "P"; })
      .sort(function (a, b) { return (b.gc - b.gf) - (a.gc - a.gf) || b.gc - a.gc; })[0];
    var porteriasCero = partidos.filter(function (x) { return x.gc === 0; }).length;
    var dg = total.gf - total.gc;
    function stat(icono, valor, etiqueta, detalle) {
      return '<div class="record-stat"><span class="record-icon" aria-hidden="true">' + icono +
        "</span><strong>" + esc(valor) + "</strong><span>" +
        esc(etiqueta) + "</span>" + (detalle ? "<small>" + esc(detalle) + "</small>" : "") + "</div>";
    }
    el("record-rachas").innerHTML =
      '<p class="record-lead"><strong>' + total.pj + " partidos · " + fmtResumen(total) +
      " · " + total.pts + " puntos</strong><br>" + total.gf + " goles a favor · " +
      total.gc + " en contra · diferencia " + (dg > 0 ? "+" : "") + dg + "</p>" +
      '<div class="record-grid">' +
      stat("🔥", rachaActual(function (x) { return x.res === "G"; }), "victorias seguidas", "racha actual") +
      stat("🛡️", rachaActual(function (x) { return x.res !== "P"; }), "sin perder", "racha actual") +
      stat("⚽", rachaActual(function (x) { return x.gf > 0; }), "marcando gol", "partidos seguidos") +
      stat("📈", ultimos5.pts + "/15", "últimos 5 partidos", fmtResumen(ultimos5)) +
      stat("🧤", porteriasCero, "porterías a cero", "") +
      stat("🎯", (total.gf / total.pj).toFixed(1).replace(".", ","), "goles por partido", "") +
      stat("🥅", (total.gc / total.pj).toFixed(1).replace(".", ","), "encajados por partido", "") +
      stat("🏅", rachaMaxima(function (x) { return x.res === "G"; }), "mejor racha de victorias", "esta temporada") +
      "</div>" +
      '<div class="record-list">' +
      (mayorVictoria ? '<div class="result record-destacado"><div class="r-head"><strong>🔥 Mayor victoria</strong><span class="r-date">J' +
        mayorVictoria.jornada + " · " + esc(mayorVictoria.fecha) + "</span></div><p>" +
        esc(mayorVictoria.partido) + "</p></div>" : "") +
      (peorDerrota ? '<div class="result record-destacado"><div class="r-head"><strong>📉 Peor derrota</strong><span class="r-date">J' +
        peorDerrota.jornada + " · " + esc(peorDerrota.fecha) + "</span></div><p>" +
        esc(peorDerrota.partido) + "</p></div>" : "") +
      "</div>" +
      table(
        [{ t: "" }, { t: "PJ", num: 1 }, { t: "G-E-P", num: 1 }, { t: "GF", num: 1 },
         { t: "GC", num: 1 }, { t: "Pts", num: 1 }],
        [["🏠 En casa", casa], ["🚌 Fuera", fuera]].map(function (fila) {
          var r = fila[1];
          return "<tr><td><strong>" + fila[0] + '</strong></td><td class="num">' + r.pj +
            '</td><td class="num">' + r.g + "-" + r.e + "-" + r.p + '</td><td class="num">' +
            r.gf + '</td><td class="num">' + r.gc + '</td><td class="num">' + r.pts + "</td></tr>";
        }));
  }

  // Desplegables: clasificación completa y todos los goleadores
  function prepararToggle(idBtn, idContenedor, textoAbrir, textoCerrar) {
    var btn = el(idBtn);
    if (!btn) return;
    btn.addEventListener("click", function () {
      var abierto = btn.getAttribute("aria-expanded") === "true";
      var filas = el(idContenedor).querySelectorAll(".fila-extra");
      filas.forEach(function (f) { f.hidden = abierto; });
      btn.setAttribute("aria-expanded", String(!abierto));
      btn.textContent = abierto ? textoAbrir : textoCerrar;
    });
  }
  prepararToggle("toggle-clasificacion", "tabla-clasificacion",
    "Ver clasificación completa", "Ver solo los 5 primeros");
  prepararToggle("toggle-goleadores", "tabla-goleadores",
    "Ver todos los goleadores", "Ver solo los 5 primeros");
  prepararToggle("toggle-tarjetas", "tabla-tarjetas",
    "Ver todas las tarjetas", "Ver solo los 5 primeros");
  prepararToggle("toggle-sanciones", "lista-sanciones",
    "Ver sanciones por jugador", "Ocultar sanciones por jugador");
  prepararToggle("toggle-asistencia", "tabla-asistencia",
    "Ver toda la asistencia", "Ver solo los 5 primeros");

  // Botón de cierre: en iOS una PWA instalada no siempre se puede cerrar
  // con window.close(); si sigue abierta, se muestra la ayuda para salir.
  var btnCerrar = el("cerrar-app"), ayudaCerrar = el("ayuda-cerrar");
  if (btnCerrar && ayudaCerrar) {
    btnCerrar.addEventListener("click", function () {
      try { window.close(); } catch (e) {}
      setTimeout(function () {
        ayudaCerrar.hidden = false;
        ayudaCerrar.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }, 350);
    });
    el("cerrar-ayuda").addEventListener("click", function () { ayudaCerrar.hidden = true; });
  }

  if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) {
    navigator.serviceWorker.register("sw.js").catch(function () {});
  }
})();
