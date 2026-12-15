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
      return '<th class="' + (x.num ? "num" : "") + '">' + esc(x.t) + "</th>";
    }).join("") + "</tr></thead><tbody>" + rows.join("") + "</tbody></table>";
    return h;
  }

  el("competicion").textContent = D.competicion + " · " + D.temporada;
  el("actualizado").textContent = "Datos actualizados: " + D.actualizado +
    " · " + D.equipo.posicion + "º con " + D.equipo.puntos + " puntos · " + D.equipo.racha;
  el("fuente").href = D.fuente;

  // Próximo partido
  var p = D.proximoPartido;
  el("proximo").innerHTML =
    '<p class="match-teams">' + esc(p.local) + " vs " + esc(p.visitante) + "</p>" +
    '<div class="match-meta">' +
    "<div><span>Fecha</span>" + esc(p.fechaTexto) + "</div>" +
    "<div><span>Hora</span>" + esc(p.hora ? p.hora : p.horaTexto) + "</div>" +
    "<div><span>Campo</span>" + esc(p.campo) + "</div>" +
    "<div><span>Equipación</span>" + esc(p.equipacion) + "</div>" +
    "<div><span>Jornada</span>" + esc(p.jornada) + "</div>" +
    "</div><p>" + esc(p.resumen) + "</p>";

  // Tiempo con Open-Meteo (sin clave). Si falla, queda el aviso.
  var codes = {0:"despejado",1:"mayormente despejado",2:"parcialmente nublado",3:"nublado",45:"niebla",48:"niebla",51:"llovizna ligera",53:"llovizna",55:"llovizna intensa",61:"lluvia ligera",63:"lluvia",65:"lluvia intensa",80:"chubascos ligeros",81:"chubascos",82:"chubascos fuertes",95:"tormenta"};
  var url = "https://api.open-meteo.com/v1/forecast?latitude=" + p.lat + "&longitude=" + p.lon +
    "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max" +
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
  }).catch(function () {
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
  el("tabla-clasificacion").innerHTML = table(
    [{ t: "#" }, { t: "Equipo" }, { t: "PJ", num: 1 }, { t: "DG", num: 1 }, { t: "Pts", num: 1 }],
    D.clasificacion.map(function (r) {
      return '<tr class="' + (r.propio ? "propio" : "") + '"><td>' + r.pos + "</td><td>" +
        equipoConEscudo(r) + '</td><td class="num">' + r.pj + '</td><td class="num">' + esc(r.dg) +
        '</td><td class="num">' + r.pts + "</td></tr>";
    }));

  // Goleadores
  el("tabla-goleadores").innerHTML = table(
    [{ t: "#" }, { t: "Jugador" }, { t: "PJ", num: 1 }, { t: "Pen.", num: 1 }, { t: "Goles", num: 1 }],
    D.goleadores.map(function (g, i) {
      return "<tr><td>" + (i + 1) + "</td><td>" + esc(g.jugador) + '</td><td class="num">' +
        (g.pj == null ? "—" : g.pj) + '</td><td class="num">' + (g.penaltis || 0) +
        '</td><td class="num"><strong>' + g.goles + "</strong></td></tr>";
    }));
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
    [{ t: "Jugador" }, { t: "🟨", num: 1 }, { t: "🟥", num: 1 }, { t: "Ciclo" }, { t: "Estado" }],
    D.tarjetas.map(function (t) {
      return "<tr><td>" + esc(t.jugador) +
        (t.nota ? '<br><span class="note">' + esc(t.nota) + "</span>" : "") +
        '</td><td class="num">' + t.amarillas + '</td><td class="num">' + t.rojas +
        "</td><td>" + cycleDots(t.ciclo) + " " + t.ciclo + "/5</td><td>" + estadoCiclo(t) + "</td></tr>";
    })) +
    '<p class="note">Total equipo hasta la J' + D.tarjetasTotal.hastaJornada + ": " +
    D.tarjetasTotal.amarillas + " amarillas y " + D.tarjetasTotal.rojas + " rojas.</p>";

  // Sanciones
  el("lista-sanciones").innerHTML = D.sanciones.map(function (s) {
    var badge = s.estado === "confirmada"
      ? '<span class="badge ok">Confirmada</span>'
      : '<span class="badge amber">Posible / por confirmar</span>';
    return '<div class="result"><div class="r-head"><strong>' + esc(s.jugador) + "</strong>" + badge +
      "</div><p>" + esc(s.descripcion) + "</p></div>";
  }).join("");

  // Asistencia
  var total = D.partidosEquipo || 12;
  var asistencia = D.asistencia.slice().sort(function (a, b) { return b.pj - a.pj; });
  el("tabla-asistencia").innerHTML = table(
    [{ t: "Jugador" }, { t: "Partidos", num: 1 }, { t: "%", num: 1 }, { t: "" }],
    asistencia.map(function (a) {
      var pct = Math.round((a.pj / total) * 100);
      return "<tr><td>" + esc(a.jugador) +
        (a.nota ? '<br><span class="note">' + esc(a.nota) + "</span>" : "") +
        '</td><td class="num">' + a.pj + "/" + total + '</td><td class="num">' + pct +
        '%</td><td><div class="bar"><i style="width:' + pct + '%"></i></div></td></tr>';
    }));
  el("nota-asistencia").textContent = D.notaAsistencia || "";

  // Resultados
  el("lista-resultados").innerHTML = D.resultados.map(function (r) {
    return '<div class="result"><div class="r-head"><strong>J' + r.jornada + " · " + esc(r.partido) +
      '</strong><span class="r-date">' + esc(r.fecha) + "</span></div>" +
      (r.detalle ? "<p>" + esc(r.detalle) + "</p>" : "") + "</div>";
  }).join("");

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
