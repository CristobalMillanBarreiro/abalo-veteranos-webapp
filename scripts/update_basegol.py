#!/usr/bin/env python3
"""Actualiza data.json/data.js desde la página pública de BaseGol de Abalo.

Sin credenciales y sin intranet futgal. Es conservador: si BaseGol cambia el
HTML o responde mal, no sobrescribe nada y sale con error. Conserva tarjetas,
sanciones y asistencia ya registrados (las sanciones formales se confirman a
mano desde la intranet del club) y actualiza lo que la página pública del
equipo sí muestra: resumen, clasificación (top), goleadores (top público)
y la hora del próximo partido si ya consta. Si se jugó una jornada nueva,
marca como pendientes de revisar las notas de las secciones acta a acta
para no presentar datos anteriores como actuales.

Uso:
  python3 scripts/update_basegol.py            # descarga y actualiza
  python3 scripts/update_basegol.py --check    # solo comprueba que parsea
  python3 scripts/update_basegol.py --html f.html
"""
import argparse
import json
import re
import sys
import urllib.request
from datetime import date
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TEAM_URL = "https://www.basegol.com/galicia/equipo/abalo-veteranos/veteranos-segunda-galicia"


class TableParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tables, self._table, self._row, self._cell = [], None, None, None
        self.text = []

    def handle_starttag(self, tag, attrs):
        if tag == "table":
            self._table = []
        elif tag == "tr" and self._table is not None:
            self._row = []
        elif tag in ("td", "th") and self._row is not None:
            self._cell = []

    def handle_endtag(self, tag):
        if tag in ("td", "th") and self._cell is not None:
            self._row.append(" ".join("".join(self._cell).split()))
            self._cell = None
        elif tag == "tr" and self._row is not None:
            if self._row:
                self._table.append(self._row)
            self._row = None
        elif tag == "table" and self._table is not None:
            self.tables.append(self._table)
            self._table = None

    def handle_data(self, data):
        if self._cell is not None:
            self._cell.append(data)
        if data.strip():
            self.text.append(data.strip())


def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": "AbaloVeteranosWeb/1.0 (+actualizacion semanal)"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode("utf-8", "replace")


def ints(s):
    return [int(x) for x in re.findall(r"-?\d+", s or "")]


def parse(html):
    p = TableParser()
    p.feed(html)
    text = "\n".join(p.text)
    out = {}

    m = re.search(r"Partidos,\s*(\d+),\s*Ganados,\s*(\d+),\s*Empatados,\s*(\d+),\s*Perdidos,\s*(\d+),"
                  r"\s*Goles a favor,\s*(\d+),\s*Goles en contra,\s*(\d+),\s*Puesto,\s*(\d+).*?Puntos,\s*(\d+)", text, re.S)
    if m:
        pj, g, e, per, gf, gc, pos, pts = map(int, m.groups())
        out["equipo"] = {"jugados": pj, "ganados": g, "empatados": e, "perdidos": per,
                         "golesFavor": gf, "golesContra": gc, "posicion": pos, "puntos": pts}

    for table in p.tables:
        flat = " ".join(" ".join(r) for r in table)
        # Clasificación: filas con posición, equipo, PJ ... DG, Pts
        if "ABALO VETERANOS" in flat and "Pts" in flat and "clasificacion" not in out:
            rows = []
            for r in table[1:]:
                n = ints(" ".join(r))
                if len(r) >= 5 and n and 1 <= n[0] <= 20:
                    rows.append({"pos": n[0], "equipo": r[1].title(), "pj": n[1],
                                 "dg": ("+" if n[-2] > 0 else "") + str(n[-2]), "pts": n[-1],
                                 **({"propio": True} if "ABALO" in r[1].upper() else {})})
            if rows:
                out["clasificacion"] = rows[:5]
        # Goleadores: tabla con PJ, Pen, G
        if "Pen" in flat and "G/PJ" in flat and "goleadores" not in out:
            rows = []
            for r in table[1:]:
                n = ints(" ".join(r[2:]))
                if len(r) >= 4 and n:
                    rows.append({"jugador": r[1], "pj": n[0], "penaltis": n[1] if len(n) > 1 else 0,
                                 "goles": n[-1]})
            if rows:
                out["goleadores"] = rows

    # Próximo partido: primer encabezado "· J13" seguido de hora o de "—"
    # (sin hora publicada). Los partidos ya jugados llevan "Casa/Fuera"
    # tras la jornada, así que no coinciden con este patrón.
    m = re.search(r"·\s*J(\d+)\s+(\d{1,2}:\d{2}|—|–|-)\s+", text)
    if m:
        out["proximo"] = {"jornada": int(m.group(1)),
                          "hora": m.group(2) if ":" in m.group(2) else None}
    return out



def _forma_valida(datos):
    """True si ultimos5/racha trae resultados G/E/P (no "—" ni vacío)."""
    if not isinstance(datos, dict):
        return False
    letras = datos.get("ultimos5") or re.findall(r"[GEP]", str(datos.get("racha") or "").upper())
    return any(x in ("G", "E", "P") for x in letras)


def preservar_forma_comparador(data, comparador_previo):
    """La forma (Últimos 5) del comparador se registra a mano (app RFGF /
    acta); BaseGol no la trae en su página pública. Si la actualización
    automática dejara la forma del rival (o de Abalo) vacía o en "—",
    se restaura la registrada, para no borrarla. Solo se sustituye por
    una forma nueva cuando esta sí trae resultados G/E/P."""
    if not isinstance(comparador_previo, dict):
        return
    comparador = data.setdefault("comparador", {})
    for clave in ("abalo", "rivalDatos", "vilanova"):
        previo = comparador_previo.get(clave)
        if not _forma_valida(previo):
            continue
        actual = comparador.setdefault(clave, {})
        if not _forma_valida(actual):
            for campo in ("ultimos5", "racha"):
                if previo.get(campo):
                    actual[campo] = previo[campo]
    if comparador_previo.get("formaFuente") and not comparador.get("formaFuente"):
        comparador["formaFuente"] = comparador_previo["formaFuente"]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--html")
    args = ap.parse_args()

    html = Path(args.html).read_text(encoding="utf-8") if args.html else fetch(TEAM_URL)
    parsed = parse(html)
    if "equipo" not in parsed:
        print("ERROR: no se reconoció la página de BaseGol; no se toca nada.", file=sys.stderr)
        return 1
    print("Parseado:", json.dumps(parsed, ensure_ascii=False)[:500])
    if args.check:
        return 0

    data = json.loads((ROOT / "data.json").read_text(encoding="utf-8"))
    comparador_previo = json.loads(json.dumps(data.get("comparador") or {}))
    # clasificacionCompleta (16 equipos, revisada a mano) se conserva tal
    # cual: el top público de BaseGol no debe borrarla.
    data["equipo"].update(parsed["equipo"])
    if parsed.get("clasificacion"):
        # Conserva los escudos locales (icons/equipos/) ya asignados por equipo;
        # BaseGol no expone escudos en su página pública. Los equipos nuevos
        # sin escudo se renderizan con iniciales como fallback en app.js.
        escudos = {r["equipo"].upper(): r["escudo"]
                   for r in data.get("clasificacion", []) + data.get("clasificacionCompleta", [])
                   if r.get("escudo")}
        gep = {r["equipo"].upper(): r for r in data.get("clasificacionCompleta", [])}
        escudos.update({
            "O REVEL": "icons/equipos/o-revel.png",
            "CULTURAL CLUB DE FÚTBOL VETERANOS O REVEL": "icons/equipos/o-revel.png",
            "VILANOVA F.C.": "icons/equipos/vilanova-fc.png",
            "ABALO VETERANOS": "icons/equipos/abalo-veteranos.png",
            "CHISPA SEGURPINCHE": "icons/equipos/chispa-segurpinche.png",
            "NEWPORT CATS FC": "icons/equipos/newport-cats-fc.png",
            "MEAÑO F.C.- BAR LAGE": "icons/equipos/meano-fc-bar-lage.png",
            "UNIÓN DENA C.F. VETERANOS": "icons/equipos/union-dena.png",
            "C.D. MOSTEIRO-BAR MAYPA": "icons/equipos/mosteiro.png",
            "SAN ANTONIÑO C.F.V.": "icons/equipos/san-antonino.png",
            "S.D. PUENTEARNELAS": "icons/equipos/puentearnelas.png",
            "MAR DEL NORTE VETERANOS": "icons/equipos/mar-del-norte.png",
            "ARMENTEIRA VETERANOS": "icons/equipos/armenteira.png",
            "C.D. PORTAS VET.": "icons/equipos/portas.png",
            "ZACANDE-TERRAS DE CURRO": "icons/equipos/zacande.png",
            "MORAÑA C.F.": "icons/equipos/morana.png",
            "DORRÓN C.F. VETERANOS": "icons/equipos/dorron.png",
        })
        for row in parsed["clasificacion"]:
            escudo = escudos.get(row["equipo"].upper())
            if escudo:
                row["escudo"] = escudo
            # G/E/P para el % de victorias: conserva los conocidos si el
            # parseo público no los trae.
            ref = gep.get(row["equipo"].upper())
            if ref:
                for k in ("g", "e", "p"):
                    row.setdefault(k, ref.get(k))
        data["clasificacion"] = parsed["clasificacion"]
    if parsed.get("goleadores"):
        # Conserva goleadores conocidos fuera del top público (p. ej. con 2 goles)
        known = {g["jugador"]: g for g in data.get("goleadores", [])}
        merged = {g["jugador"]: g for g in parsed["goleadores"]}
        for name, g in known.items():
            merged.setdefault(name, g)
        data["goleadores"] = sorted(merged.values(), key=lambda g: -g["goles"])

    # Hora del próximo partido: solo se escribe si BaseGol ya la publicó
    # para la misma jornada que consta en la app. Si BaseGol aún no trae
    # hora ("—"), NO se toca la hora ya registrada (p. ej. la confirmada
    # en la app de la RFGF): ni se borra ni se pone "sin publicar".
    proximo = parsed.get("proximo") or {}
    if (proximo.get("hora")
            and data.get("proximoPartido", {}).get("jornada") == proximo.get("jornada")):
        data["proximoPartido"]["hora"] = proximo["hora"]
        data["proximoPartido"]["horaTexto"] = proximo["hora"]
        for partido in data.get("calendario", []):
            if partido.get("jornada") == proximo.get("jornada"):
                partido["hora"] = proximo["hora"]

    # Si ya se jugó una jornada nueva, las secciones revisadas acta a acta
    # (asistencia, tarjetas, sanciones, récord) quedan hasta la jornada
    # registrada. Marcarlo en las notas para no presentar datos de la
    # jornada anterior como si fueran actuales.
    jugados = parsed["equipo"]["jugados"]
    registrados = data.get("partidosEquipo") or 0
    if jugados > registrados:
        if data.get("clasificacionCompleta"):
            data["clasificacionCompletaNota"] = (
                f"Clasificación completa hasta la J{registrados}, pendiente "
                f"de actualizar con la J{jugados}.")
        data["notaGoleadores"] = (
            f"Top público actualizado tras la J{jugados}; el desglose completo "
            f"consta hasta la J{registrados}, pendiente de revisar el acta. "
            "PJ = convocatorias en acta.")
        data["notaAsistencia"] = (
            f"Convocatorias en acta hasta la J{registrados}, pendientes de "
            f"actualizar con la J{jugados}. Las actas no registran "
            "sustituciones, así que no constan minutos reales.")
        sanciones = data.get("sanciones") or []
        if sanciones and sanciones[0].get("jugador") == "—":
            sanciones[0]["estado"] = "pendiente"
            sanciones[0]["descripcion"] = (
                f"Pendiente de revisar tras la J{jugados}: aún no consta "
                "qué jugadores están sancionados o apercibidos para el "
                "siguiente partido.")
        # Calendario/plantilla/comparador se conservan; quedan marcados
        # como pendientes hasta revisar el acta de la jornada nueva.
        data.pop("notaCalendario", None)
        if data.get("proximoPartido", {}).get("jornada", 0) <= jugados:
            data["proximoPartido"]["resumen"] = (
                f"La J{data['proximoPartido']['jornada']} ya se jugó; el "
                "próximo partido está pendiente de actualizar.")
    preservar_forma_comparador(data, comparador_previo)
    data["actualizado"] = date.today().isoformat()

    (ROOT / "data.json").write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (ROOT / "data.js").write_text(
        "// Generado desde data.json por scripts/update_basegol.py. Edita data.json.\n"
        "window.ABALO_DATA = " + json.dumps(data, ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8")
    print("data.json y data.js actualizados.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
