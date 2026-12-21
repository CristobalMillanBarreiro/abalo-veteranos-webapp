(function () {
  "use strict";
  var D = window.ABALO_DATA;
  function el(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  // Las tarjetas ya traen su icono en los datos (🟨 … · 🟥 …):
  // una línea por tipo, sin anteponer iconos genéricos.
  function lineasTarjetas(texto) {
    if (!texto) return "";
    return String(texto).split("·").map(function (parte) {
      parte = parte.trim();
      return parte ? "<p>" + esc(parte) + "</p>" : "";
    }).join("");
  }
  function table(headers, rows) {
    var h = "<table><thead><tr>" + headers.map(function (x) {
      return '<th class="' + (x.num ? "num" : x.center ? "center" : "") + '">' +
        (x.html ? x.html : esc(x.t)) + "</th>";
    }).join("") + "</tr></thead><tbody>" + rows.join("") + "</tbody></table>";
    return h;
  }
  // Escudo delante del nombre (próximo partido y comparador), reutilizando
  // icons/equipos de la clasificación; si falta o falla, iniciales.
  function equipoConEscudoNombre(nombre, clase, textoVisible) {
    var escudo = escudoEquipo(nombre);
    var img = escudo
      ? '<img class="team-crest ' + clase + '-crest" src="' + esc(escudo) +
        '" alt="Escudo de ' + esc(nombre) + '" loading="lazy" onerror="this.outerHTML=\'<span class=&quot;team-crest team-crest-fallback ' +
        clase + '-crest&quot; aria-hidden=&quot;true&quot;>' + esc(iniciales(nombre)) + '</span>\'">'
      : '<span class="team-crest team-crest-fallback ' + clase +
        '-crest" aria-hidden="true">' + esc(iniciales(nombre)) + "</span>";
    return '<span class="' + clase + '-team">' + img +
      '<span class="' + clase + '-name">' + esc(textoVisible || nombre) + "</span></span>";
  }

  el("competicion").textContent = D.competicion + " · " + D.temporada;
  el("actualizado").textContent = "Datos actualizados: " + D.actualizado +
    " · " + D.equipo.posicion + "º con " + D.equipo.puntos + " puntos · " + D.equipo.racha;

  // Próximo partido
  var p = D.proximoPartido;
  el("proximo").innerHTML =
    '<p class="match-teams">' + equipoConEscudoNombre(p.local, "match") +
    '<span class="match-vs">vs</span>' + equipoConEscudoNombre(p.visitante, "match") + "</p>" +
    '<div class="match-meta">' +
    "<div><span>📅 Fecha</span>" + esc(p.fechaTexto) + "</div>" +
    "<div><span>🕖 Hora</span>" + esc(p.hora ? p.hora : p.horaTexto) + "</div>" +
    '<div><span>📍 Campo</span><span class="campo-nombre">' + esc(p.campo) + '</span>' +
    '<a class="maps-chip" href="https://www.google.com/maps/search/?api=1&query=' +
    encodeURIComponent(p.campo + " " + (p.lat != null && p.lon != null ? p.lat + "," + p.lon : "")) +
    '" target="_blank" rel="noopener noreferrer" aria-label="Cómo llegar a ' + esc(p.campo) +
    ' en Google Maps">🗺️ Cómo llegar</a></div>' +
    "<div><span>👕 Equipación</span>" + esc(p.equipacion) + "</div>" +
    "<div><span>🏟️ Jornada</span>" + esc(p.jornada) + "</div>" +
    '<div class="tiempo-box" aria-label="Tiempo previsto a la hora del partido"><span class="tiempo-hora" id="tiempo-hora">…</span></div>' +
    "</div><p>" + esc(p.resumen) + "</p>";

  // Último partido, forma reciente y aviso de apercibidos: todo se deriva
  // del calendario jugado y de las tarjetas/sanciones, para que al
  // registrar una jornada nueva se actualice sin tocar este código.
  function normalizarNombre(x) {
    return String(x || "").toLowerCase().normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]/g, " ")
      .replace(/\s+/g, " ").trim();
  }
  function escudoEquipo(nombre) {
    var n = normalizarNombre(nombre);
    var filas = D.clasificacionCompleta || D.clasificacion || [];
    for (var i = 0; i < filas.length; i++) {
      var e = normalizarNombre(filas[i].equipo);
      if (e === n || e.indexOf(n) === 0 || n.indexOf(e) === 0) return filas[i].escudo || null;
    }
    return null;
  }
  function equipoMini(nombre) {
    var escudo = escudoEquipo(nombre);
    var img = escudo
      ? '<img class="team-crest ultimo-crest" src="' + esc(escudo) + '" alt="Escudo de ' +
        esc(nombre) + '" loading="lazy">'
      : '<span class="team-crest team-crest-fallback ultimo-crest" aria-hidden="true">' +
        esc(iniciales(nombre)) + "</span>";
    return '<span class="ultimo-team">' + img + "<span>" + esc(nombre) + "</span></span>";
  }
  var jugados = (D.calendario || []).filter(function (m) { return m.jugado; })
    .slice().sort(function (a, b) { return a.jornada - b.jornada; });
  var ultimo = jugados[jugados.length - 1];
  if (ultimo) {
    el("ultimo-partido").innerHTML =
      '<div class="ultimo-card"><p class="ultimo-score">' + equipoMini(ultimo.local) +
      '<strong>' + ultimo.golesLocal + "-" + ultimo.golesVisitante + "</strong>" +
      equipoMini(ultimo.visitante) + "</p>" +
      '<p class="note">J' + ultimo.jornada + (ultimo.fecha ? " · " + esc(ultimo.fecha) : "") +
      (ultimo.campo ? " · " + esc(ultimo.campo) : "") + "</p>" +
      (ultimo.goleadores ? "<p>⚽ " + esc(ultimo.goleadores) + "</p>" : "") +
      lineasTarjetas(ultimo.tarjetas) +
      (!ultimo.goleadores && !ultimo.tarjetas
        ? '<p class="note">Detalle del acta pendiente de registrar.</p>' : "") +
      "</div>";
  }
  var ultimos5Forma = jugados.slice(-5);
  el("forma-reciente").innerHTML =
    '<div class="forma-chips" role="group" aria-label="Últimos 5 partidos">' +
    ultimos5Forma.map(function (m) {
      var esLocal = m.local === "Abalo Veteranos";
      var gf = esLocal ? m.golesLocal : m.golesVisitante;
      var gc = esLocal ? m.golesVisitante : m.golesLocal;
      var res = gf > gc ? "G" : (gf < gc ? "P" : "E");
      var rival = esLocal ? m.visitante : m.local;
      var texto = "J" + m.jornada + " · " + m.local + " " + m.golesLocal + "-" +
        m.golesVisitante + " " + m.visitante;
      return '<button type="button" class="forma-chip forma-' + res.toLowerCase() +
        '" title="' + esc(texto) + '" aria-label="' + esc(texto) +
        '" data-detalle="' + esc(texto) + '">' + res +
        '<small>J' + m.jornada + "</small></button>";
    }).join("") + "</div>" +
    '<p class="note" id="forma-detalle">Pincha una letra para ver el rival y el resultado.</p>';
  document.querySelectorAll(".forma-chip").forEach(function (chip) {
    chip.addEventListener("click", function () {
      document.querySelectorAll(".forma-chip").forEach(function (c) {
        c.classList.toggle("forma-activa", c === chip);
      });
      el("forma-detalle").textContent = chip.getAttribute("data-detalle");
    });
  });
  var apercibidosProximo = (D.tarjetas || []).filter(function (t) { return t.ciclo === 4; });
  var sancionadosCiclo = (D.tarjetas || []).filter(function (t) { return t.ciclo >= 5; });
  var sancionadosFormales = (D.sanciones || []).filter(function (s) {
    if (!s.jugador || s.jugador === "—") return false;
    if (s.sancionadoProximo || s.proximoPartido) return true;
    var d = String(s.descripcion || "").toLowerCase();
    return /suspensi|sancionad/.test(d) && !/cumplid/.test(d) &&
      (d.indexOf("j" + p.jornada) >= 0 || d.indexOf("próximo") >= 0 ||
       d.indexOf("proximo") >= 0 || d.indexOf("siguiente") >= 0);
  });
  var sancionadosProximo = sancionadosCiclo.map(function (t) { return t.jugador; })
    .concat(sancionadosFormales.map(function (s) { return s.jugador; }))
    .filter(function (n, i, a) { return a.indexOf(n) === i; });
  if (sancionadosProximo.length || apercibidosProximo.length) {
    el("aviso-apercibidos").innerHTML = '<div class="aviso-destacado" role="alert">' +
      "<strong>⚠️ Aviso para la J" + p.jornada + ":</strong>" +
      (sancionadosProximo.length
        ? "<p>🚫 Sancionado(s): " + sancionadosProximo.map(esc).join(", ") + "</p>" : "") +
      (apercibidosProximo.length
        ? "<p>🟨 Apercibido(s), a una amarilla de sanción: " +
          apercibidosProximo.map(function (t) {
            return esc(t.jugador) + " (" + t.ciclo + "/5)";
          }).join(", ") + "</p>" : "") +
      "</div>";
  } else {
    var masCercano = (D.tarjetas || []).slice()
      .sort(function (a, b) { return b.ciclo - a.ciclo; })[0];
    el("aviso-apercibidos").innerHTML = '<p class="aviso-discreto">✅ Sin sancionados ni ' +
      "apercibidos para la J" + p.jornada + "." +
      (masCercano && masCercano.ciclo > 0
        ? " El más cercano al ciclo es " + esc(masCercano.jugador) +
          " (" + masCercano.ciclo + "/5)."
        : "") + "</p>";
  }

  // Tiempo con Open-Meteo (sin clave). Si falla, queda el aviso.
  var codes = {0:"despejado",1:"mayormente despejado",2:"parcialmente nublado",3:"nublado",45:"niebla",48:"niebla",51:"llovizna ligera",53:"llovizna",55:"llovizna intensa",56:"llovizna helada",57:"llovizna helada intensa",61:"lluvia ligera",63:"lluvia",65:"lluvia intensa",66:"lluvia helada",67:"lluvia helada intensa",71:"nieve ligera",73:"nieve",75:"nieve intensa",77:"granos de nieve",80:"chubascos ligeros",81:"chubascos",82:"chubascos fuertes",85:"chubascos de nieve",86:"chubascos de nieve fuertes",95:"tormenta",96:"tormenta con granizo",99:"tormenta con granizo fuerte"};
  var url = "https://api.open-meteo.com/v1/forecast?latitude=" + p.lat + "&longitude=" + p.lon +
    "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max" +
    "&hourly=temperature_2m,weather_code,precipitation_probability" +
    "&timezone=Europe%2FMadrid&start_date=" + p.fecha + "&end_date=" + p.fecha;
  fetch(url).then(function (r) { return r.json(); }).then(function (j) {
    var d = j.daily;
    if (!d || !d.time || !d.time.length) throw new Error("sin datos");
    el("tiempo").innerHTML = "<strong>🌦 Tiempo previsto en " + esc(p.localidadTiempo || "Catoira") + " el día del partido:</strong> " +
      esc(codes[d.weather_code[0]] || "variable") + ", " +
      Math.round(d.temperature_2m_min[0]) + "–" + Math.round(d.temperature_2m_max[0]) + " °C, " +
      "probabilidad de lluvia " + d.precipitation_probability_max[0] + " % (" +
      d.precipitation_sum[0] + " mm), viento máx. " + Math.round(d.wind_speed_10m_max[0]) + " km/h. " +
      '<span class="note">Fuente: Open-Meteo, se actualiza al abrir la página.</span>';
    // Caja breve: símbolo del día del partido. Si consta la hora, código y
    // temperatura horarios de esa hora exacta; si no, código diario del día
    // del partido y temperatura de mediodía (representativa del día).
    var iconos = {0:"☀️",1:"🌤️",2:"⛅",3:"☁️",45:"🌫️",48:"🌫️",51:"🌦️",53:"🌦️",55:"🌦️",56:"🌧️",57:"🌧️",61:"🌧️",63:"🌧️",65:"🌧️",66:"🌧️",67:"🌧️",71:"🌨️",73:"🌨️",75:"🌨️",77:"🌨️",80:"🌦️",81:"🌦️",82:"🌦️",85:"🌨️",86:"🌨️",95:"⛈️",96:"⛈️",99:"⛈️"};
    var h = j.hourly;
    function indiceHora(hh) {
      if (!h || !h.time) return -1;
      var buscada = p.fecha + "T" + (hh < 10 ? "0" : "") + hh + ":00";
      return h.time.indexOf(buscada);
    }
    var cod = null, temp = null, descripcion = "";
    var mHora = p.hora ? String(p.hora).match(/^(\d{1,2}):(\d{2})/) : null;
    if (mHora) {
      var iHora = indiceHora(parseInt(mHora[1], 10));
      if (iHora >= 0 && h.weather_code && h.temperature_2m) {
        cod = h.weather_code[iHora];
        temp = h.temperature_2m[iHora];
        descripcion = "Tiempo previsto a la hora del partido (" + p.hora + "): " +
          (codes[cod] || "variable") + ", " + Math.round(temp) + "°C";
      }
    }
    if (cod == null) {
      cod = d.weather_code[0];
      var iMediodia = indiceHora(12);
      temp = (iMediodia >= 0 && h.temperature_2m)
        ? h.temperature_2m[iMediodia]
        : (d.temperature_2m_min[0] + d.temperature_2m_max[0]) / 2;
      descripcion = "Tiempo previsto el día del partido: " +
        (codes[cod] || "variable") + ", " + Math.round(temp) + "°C";
    }
    var cajaTiempo = el("tiempo-hora");
    cajaTiempo.textContent = (iconos[cod] || "🌦️") + " " + Math.round(temp) + "°";
    cajaTiempo.setAttribute("aria-label", descripcion);
    cajaTiempo.title = descripcion;
  }).catch(function () {
    var th = el("tiempo-hora"); if (th) th.textContent = "🌦️ —";
    el("tiempo").innerHTML = "<strong>🌦 Tiempo:</strong> predicción no disponible ahora mismo para el " +
      esc(p.fechaTexto) + " en " + esc(p.localidadTiempo || "Catoira") + ". Vuelve a abrir la página más cerca del partido.";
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
  // data.json, sin mostrar ya el listado de resultados.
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
    function escudoDe(nombre) {
      function norm(x) {
        return String(x || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
          .replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
      }
      var n = norm(nombre), filas = D.clasificacionCompleta || D.clasificacion || [];
      for (var i = 0; i < filas.length; i++) {
        var e = norm(filas[i].equipo);
        if (e === n || e.indexOf(n) === 0 || n.indexOf(e) === 0) return filas[i].escudo || null;
      }
      return null;
    }
    function nombreCorto(nombre) {
      return String(nombre || "")
        .replace(/\bAbalo Veteranos\b/g, "Abalo")
        .replace(/\bMar del Norte Veteranos\b/g, "Mar del Norte")
        .replace(/\bNewport Cats FC\b/g, "Newport Cats");
    }
    function nombreConEscudo(nombre) {
      var escudo = escudoDe(nombre);
      var img = escudo
        ? '<img class="team-crest record-crest" src="' + esc(escudo) + '" alt="Escudo de ' + esc(nombre) + '" loading="lazy">'
        : '<span class="team-crest team-crest-fallback record-crest" aria-hidden="true">' + esc(iniciales(nombre)) + "</span>";
      return '<span class="record-team">' + img + "<span>" + esc(nombreCorto(nombre)) + "</span></span>";
    }
    function partidoConEscudos(partido) {
      var m = String(partido || "").match(/^(.+?)\s+(\d+\s*-\s*\d+)\s+(.+)$/);
      if (!m) return esc(partido);
      return '<span class="record-match">' + nombreConEscudo(m[1]) +
        '<strong class="record-score">' + esc(m[2]) + "</strong>" + nombreConEscudo(m[3]) + "</span>";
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
        partidoConEscudos(mayorVictoria.partido) + "</p></div>" : "") +
      (peorDerrota ? '<div class="result record-destacado"><div class="r-head"><strong>📉 Peor derrota</strong><span class="r-date">J' +
        peorDerrota.jornada + " · " + esc(peorDerrota.fecha) + "</span></div><p>" +
        partidoConEscudos(peorDerrota.partido) + "</p></div>" : "") +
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


  // Compartir WhatsApp + próximos 3 + comparador
  var textoWA = "⚽ *" + p.local.toUpperCase() + " vs " + p.visitante.toUpperCase() + "*\n📅 " +
    p.fechaTexto + "\n🕖 " + (p.hora || "Hora aún sin publicar") + "\n📍 " + p.campo +
    "\n👕 Equipación: " + p.equipacion;
  el("compartir").innerHTML = '<a class="whatsapp-btn" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=' +
    encodeURIComponent(textoWA) + '">💬 Compartir por WhatsApp</a>';
  var cal = (D.calendario || []).slice().sort(function(a,b){return a.jornada-b.jornada;});
  function rivalDe(m){ return m.local === "Abalo Veteranos" ? m.visitante : m.local; }
  function fechaCorta(m){ return m.fecha ? m.fecha : "Fecha por confirmar"; }
  el("proximos3").innerHTML = cal.filter(function(m){return !m.jugado;}).slice(0,3).map(function(m){
    return '<div class="mini-match"><strong>J'+m.jornada+'</strong><span>'+esc(m.local)+' vs '+esc(m.visitante)+
      '</span><small>'+esc(fechaCorta(m))+(m.hora?' · '+esc(m.hora):'')+(m.campo?' · '+esc(m.campo):'')+'</small></div>';
  }).join("");
  if (D.comparador) {
    var c=D.comparador, A=c.abalo, V=c.rivalDatos || c.vilanova;
    function filaCmp(et,a,v){return '<tr><td>'+et+'</td><td class="num"><strong>'+a+'</strong></td><td class="num">'+v+'</td></tr>';}
    // Últimos 5 como chips de colores (verde G, amarillo E, rojo/rosa P),
    // centrados en su celda, como en el comparador de la app RFGF. La forma
    // del rival se registra a mano en data.json (comparador.*.ultimos5 /
    // racha); si no consta, se muestra "—" sin inventar resultados.
    function chipsUltimos5(datos,equipo){
      var letras=(datos&&Array.isArray(datos.ultimos5)&&datos.ultimos5.length)
        ? datos.ultimos5
        : String((datos&&datos.racha)||"").toUpperCase().match(/[GEP]/g)||[];
      letras=letras.filter(function(x){return x==="G"||x==="E"||x==="P";}).slice(-5);
      if(!letras.length) return "—";
      var nombres={G:"ganado",E:"empatado",P:"perdido"};
      return '<span class="cmp-forma" role="img" aria-label="Últimos 5 de '+esc(equipo)+': '+
        letras.map(function(x){return nombres[x];}).join(", ")+'">'+
        letras.map(function(x){
          return '<span class="cmp-chip cmp-chip-'+x.toLowerCase()+'" aria-hidden="true">'+x+'</span>';
        }).join("")+"</span>";
    }
    function filaCmpForma(){
      return '<tr><td>Últimos 5</td><td class="cmp-forma-cell">'+chipsUltimos5(A,"Abalo Veteranos")+
        '</td><td class="cmp-forma-cell">'+chipsUltimos5(V,c.rival)+"</td></tr>";
    }
    el("comparador").innerHTML = table([{t:""},
      {t:"Abalo",num:1,html:equipoConEscudoNombre("Abalo Veteranos","cmp","Abalo")},
      {t:c.rival,num:1,html:equipoConEscudoNombre(c.rival,"cmp")}],[
      filaCmp("Posición",A.pos+"º",V.pos+"º"),filaCmp("Puntos",A.pts,V.pts),
      filaCmp("% victorias",Math.round(A.g/A.pj*100)+" %",Math.round(V.g/V.pj*100)+" %"),
      filaCmp("G-E-P",A.g+"-"+A.e+"-"+A.p,V.g+"-"+V.e+"-"+V.p),
      filaCmp("Goles favor/contra",A.gf+"/"+A.gc,V.gf+"/"+V.gc),
      filaCmpForma()]);
  }
  // Calendario: visibles las 5 jornadas de la más nueva a la más antigua
  // alrededor del próximo partido (p. ej. J15-J11); desplegable con la
  // temporada completa en orden J30 -> J1.
  var calDesc = cal.slice().sort(function(a,b){return b.jornada-a.jornada;});
  var proximaJornada = (cal.filter(function(m){return !m.jugado;})[0] || cal[cal.length-1] || {}).jornada || 1;
  var primeraVisible = Math.min(Math.max(proximaJornada + 2, 5), cal.length);
  var jornadasVisibles = {};
  for (var jv = primeraVisible; jv > primeraVisible - 5 && jv >= 1; jv--) jornadasVisibles[jv] = true;
  el("lista-calendario").innerHTML = calDesc.map(function(m){
    var extraCal = !jornadasVisibles[m.jornada];
    var jugado=m.jugado, marcador=jugado?m.golesLocal+"-"+m.golesVisitante:"vs";
    var ida=cal.filter(function(x){return x.jornada!==m.jornada && rivalDe(x)===rivalDe(m);})[0];
    var hist=ida?(ida.jugado?"Ida/vuelta J"+ida.jornada+": "+ida.local+" "+ida.golesLocal+"-"+ida.golesVisitante+" "+ida.visitante
      :"El otro duelo contra "+rivalDe(m)+" es la J"+ida.jornada+(ida.fecha?" ("+ida.fecha+")":" (fecha por confirmar)")):"";
    var detalle="";
    if(jugado){
      detalle="<p><strong>Marcador:</strong> "+esc(m.local)+" "+marcador+" "+esc(m.visitante)+"</p>"+
        (m.goleadores?"<p>⚽ "+esc(m.goleadores)+"</p>":"")+
        lineasTarjetas(m.tarjetas)+
        (!m.goleadores&&!m.tarjetas?"<p class='note'>Detalle del acta pendiente de registrar.</p>":"");
    } else {
      var esLocal=m.local==="Abalo Veteranos";
      detalle="<p>"+(m.fecha?"📅 "+esc(m.fecha):"📅 Fecha por confirmar")+" · 🕖 "+esc(m.hora||"Hora aún sin publicar")+"</p>"+
        "<p>👕 Equipación: "+(esLocal?"Principal (roja/negra)":"Pendiente de confirmar según rival")+"</p>"+
        (m.campo?'<p>📍 '+esc(m.campo)+' <a class="maps-chip" target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/search/?api=1&query='+
          encodeURIComponent(m.campo)+'">🗺️ Cómo llegar</a></p>':"<p>📍 Campo por confirmar</p>");
    }
    return '<div class="cal-item' + (extraCal ? " fila-extra" : "") + '"' + (extraCal ? " hidden" : "") +
      '><button type="button" class="cal-head" aria-expanded="false">'+
      '<span class="cal-j">J'+m.jornada+'</span><span class="cal-teams">'+esc(m.local)+' <strong>'+marcador+'</strong> '+esc(m.visitante)+
      '<small>'+esc(fechaCorta(m))+(m.hora?' · '+esc(m.hora):'')+(m.campo?' · '+esc(m.campo):'')+'</small></span><span aria-hidden="true">▾</span></button>'+
      '<div class="cal-detail" hidden>'+detalle+(hist?'<p class="note">🔁 '+esc(hist)+'</p>':'')+'</div></div>';
  }).join("") +
    (cal.length > 5
      ? '<button type="button" class="toggle-btn" id="toggle-calendario" aria-expanded="false" aria-controls="lista-calendario">Ver calendario completo</button>'
      : "");
  // Plantilla desplegable
  var plantilla=(D.plantilla||[]).slice().sort(function(a,b){
    return String(a.jugador).localeCompare(String(b.jugador), "es", {sensitivity:"base"});
  });
  el("lista-plantilla").innerHTML=plantilla.map(function(j, idxPlantilla){
    var estado=j.ciclo>=4?"Apercibido":(j.ciclo===3?"A 2 del ciclo":"Sin riesgo");
    var totalPartidos=D.partidosEquipo||12; var pctAsistencia=totalPartidos?Math.round((j.pj/totalPartidos)*100):0;
    return '<div class="cal-item' + (idxPlantilla >= 5 ? " fila-extra" : "") + '"' +
      (idxPlantilla >= 5 ? " hidden" : "") +
      '><button type="button" class="cal-head" aria-expanded="false">'+
      '<span class="cal-teams"><strong>'+esc(j.jugador)+'</strong><small>Asistencia '+j.pj+'/'+totalPartidos+' · '+pctAsistencia+'% · '+j.goles+' goles · '+j.amarillas+'🟨 '+j.rojas+'🟥</small></span><span aria-hidden="true">▾</span></button>'+
      '<div class="cal-detail" hidden><div class="player-grid">'+
      '<div><strong>'+j.pj+'/'+totalPartidos+'</strong><span>Asistencia · '+pctAsistencia+'%</span></div><div><strong>'+(j.titular==null?"—":j.titular)+'</strong><span>Titular</span></div>'+
      '<div><strong>'+j.goles+'</strong><span>Goles</span></div><div><strong>'+j.penaltis+'</strong><span>Penaltis</span></div>'+
      '<div><strong>'+j.amarillas+'</strong><span>Amarillas</span></div><div><strong>'+j.rojas+'</strong><span>Rojas</span></div>'+
      '<div><strong>'+j.ciclo+'/5</strong><span>Ciclo</span></div><div><strong>'+estado+'</strong><span>Estado</span></div></div>'+
      (j.nota?'<p class="note">'+esc(j.nota)+'</p>':'')+'</div></div>';
  }).join("") +
    (plantilla.length > 5
      ? '<button type="button" class="toggle-btn" id="toggle-plantilla" aria-expanded="false" aria-controls="lista-plantilla">Ver toda la plantilla</button>'
      : "");
  document.querySelectorAll(".cal-head").forEach(function(btn){
    btn.addEventListener("click",function(){
      var det=btn.nextElementSibling, abierto=btn.getAttribute("aria-expanded")==="true";
      det.hidden=abierto; btn.setAttribute("aria-expanded",String(!abierto));
    });
  });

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
  prepararToggle("toggle-calendario", "lista-calendario",
    "Ver calendario completo", "Ver solo 5 jornadas");
  prepararToggle("toggle-plantilla", "lista-plantilla",
    "Ver toda la plantilla", "Ver solo 5 jugadores");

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

  // Botón de recarga: si hay red, comprueba que la página responde, limpia
  // la caché del service worker y lo desregistra para cargar todo de nuevo;
  // sin red conserva la caché y recarga desde ella. Siempre vuelve a
  // Partido y arriba (el script temprano de index.html lee #partido).
  var btnRecargar = el("recargar-app");
  if (btnRecargar) {
    btnRecargar.addEventListener("click", function () {
      if (btnRecargar.disabled) return;
      btnRecargar.disabled = true;
      btnRecargar.classList.add("girando");
      var destino = location.pathname + "?r=" + Date.now() + "#partido";
      function recargar() { location.replace(destino); }
      function recargarDesdeCache() {
        // Sin parámetro nuevo, para que el service worker encuentre la
        // copia guardada si no hay red.
        history.replaceState(null, "", location.pathname + "#partido");
        location.reload();
      }
      if (!navigator.onLine || location.protocol.indexOf("http") !== 0) {
        recargarDesdeCache();
        return;
      }
      fetch(location.pathname + "?r=" + Date.now(), { cache: "no-store" })
        .then(function (res) {
          if (!res.ok) throw new Error("sin respuesta válida");
          var tareas = [];
          if ("caches" in window) {
            tareas.push(caches.keys().then(function (claves) {
              return Promise.all(claves.map(function (k) { return caches.delete(k); }));
            }));
          }
          if ("serviceWorker" in navigator) {
            tareas.push(navigator.serviceWorker.getRegistrations().then(function (regs) {
              return Promise.all(regs.map(function (r) { return r.unregister(); }));
            }));
          }
          return Promise.all(tareas);
        })
        .then(recargar, recargarDesdeCache);
    });
  }


  // Pestañas: solo se muestra el apartado activo; hash #apartado funciona
  // sin que el navegador salte al ancla ni restaure un scroll anterior.
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  var tabsNav = document.querySelector(".tabs");
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.tabs [role="tab"]'));
  function irArriba() {
    window.scrollTo(0, 0);
    if (document.documentElement) document.documentElement.scrollTop = 0;
    if (document.body) document.body.scrollTop = 0;
  }
  // Safari/iOS puede restaurar el scroll o saltar al ancla #partido ya
  // pintada la página, y el contenido asíncrono (tiempo, escudos) puede
  // desplazarla con el anclaje de scroll. Repetimos arriba unos instantes
  // tras abrir, salvo que Cristóbal toque o desplace antes.
  var usuarioDesplazo = false;
  ["touchstart", "wheel", "keydown"].forEach(function (ev) {
    window.addEventListener(ev, function () { usuarioDesplazo = true; }, { passive: true, once: true });
  });
  function fijarArribaAlAbrir() {
    irArriba();
    [0, 50, 150, 300, 600].forEach(function (ms) {
      setTimeout(function () { if (!usuarioDesplazo) irArriba(); }, ms);
    });
    if (window.requestAnimationFrame) {
      window.requestAnimationFrame(function () {
        if (!usuarioDesplazo) irArriba();
        window.requestAnimationFrame(function () { if (!usuarioDesplazo) irArriba(); });
      });
    }
  }
  function activarTab(id, enfocar, actualizarHash) {
    var existe = tabs.some(function (t) { return t.getAttribute("data-tab") === id; });
    if (!existe) id = "partido";
    tabs.forEach(function (t) {
      var activo = t.getAttribute("data-tab") === id;
      t.setAttribute("aria-selected", String(activo));
      t.tabIndex = activo ? 0 : -1;
      var panel = el(t.getAttribute("aria-controls"));
      if (panel) panel.hidden = !activo;
      if (activo) {
        // Solo desplazamiento horizontal de la barra de pestañas; nunca
        // scrollIntoView, que movía toda la página hacia abajo.
        if (tabsNav) {
          tabsNav.scrollLeft = Math.max(0,
            t.offsetLeft - (tabsNav.clientWidth - t.offsetWidth) / 2);
        }
        if (enfocar) t.focus({ preventScroll: true });
      }
    });
    // Al abrir no escribimos #partido: el navegador podría saltar al
    // ancla con ese id y dejar el apartado desplazado hacia abajo.
    // Solo se actualiza el hash cuando Cristóbal cambia de pestaña.
    if (actualizarHash === false) {
      if (location.hash) history.replaceState(null, "", location.pathname + location.search);
    } else if (location.hash !== "#" + id) {
      history.replaceState(null, "", "#" + id);
    }
    irArriba();
    if (window.requestAnimationFrame) {
      window.requestAnimationFrame(function () {
        irArriba();
        window.requestAnimationFrame(irArriba);
      });
    }
  }
  tabs.forEach(function (t, i) {
    t.addEventListener("click", function (e) {
      e.preventDefault();
      activarTab(t.getAttribute("data-tab"), false, true);
    });
    t.addEventListener("keydown", function (e) {
      var j = null;
      if (e.key === "ArrowRight") j = (i + 1) % tabs.length;
      if (e.key === "ArrowLeft") j = (i - 1 + tabs.length) % tabs.length;
      if (e.key === "Home") j = 0;
      if (e.key === "End") j = tabs.length - 1;
      if (j !== null) { e.preventDefault(); activarTab(tabs[j].getAttribute("data-tab"), true, true); }
    });
  });
  window.addEventListener("hashchange", function () {
    activarTab(location.hash.replace("#", ""), false, true);
  });
  // La pestaña inicial puede venir del script temprano de index.html, que
  // limpia el hash antes de pintar para que no haya salto al ancla.
  activarTab(window.__ABALO_TAB_INICIAL || location.hash.replace("#", "") || "partido", false, false);
  fijarArribaAlAbrir();
  document.addEventListener("DOMContentLoaded", fijarArribaAlAbrir);
  window.addEventListener("load", fijarArribaAlAbrir);
  window.addEventListener("pageshow", fijarArribaAlAbrir);

  if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) {
    navigator.serviceWorker.register("sw.js").catch(function () {});
  }
})();
