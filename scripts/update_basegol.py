#!/usr/bin/env python3
"""Actualiza data.json/data.js desde la página pública de BaseGol de Abalo.

Sin credenciales y sin intranet futgal. Es conservador: si BaseGol cambia el
HTML o responde mal, no sobrescribe nada y sale con error. Conserva tarjetas,
sanciones y asistencia ya registrados (las sanciones formales se confirman a
mano desde la intranet del club) y actualiza lo que la página pública del
equipo sí muestra: resumen, clasificación (top), goleadores (top público),
resultados recientes y próximo partido si consta hora.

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
    return out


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
    data["equipo"].update(parsed["equipo"])
    # Guardia anti-regresión: la clasificación oficial (intranet, J12) tiene
    # 4º Villalonga (27) y 5º Celtiga (24). La página pública de BaseGol
    # llegó a mostrar un top-5 erróneo con Chispa/Newport 4º/5º; si el
    # parseo vuelve a traer eso sin Villalonga/Celtiga, no se sobrescribe
    # la clasificación oficial guardada.
    parsed_names = {r["equipo"].upper() for r in parsed.get("clasificacion", [])}
    official_names = {r["equipo"].upper() for r in data.get("clasificacion", [])}
    if parsed.get("clasificacion") and {"VILLALONGA", "CELTIGA"} <= official_names \
            and not ({"VILLALONGA", "CELTIGA"} & parsed_names):
        print("AVISO: clasificación BaseGol sin Villalonga/Celtiga; se conserva la oficial.")
        parsed.pop("clasificacion", None)
    if parsed.get("clasificacion"):
        # Conserva los escudos locales (icons/equipos/) ya asignados por equipo;
        # BaseGol no expone escudos en su página pública. Los equipos nuevos
        # sin escudo se renderizan con iniciales como fallback en app.js.
        escudos = {r["equipo"].upper(): r["escudo"] for r in data.get("clasificacion", []) if r.get("escudo")}
        escudos.update({
            "O REVEL": "icons/equipos/o-revel.png",
            "CULTURAL CLUB DE FÚTBOL VETERANOS O REVEL": "icons/equipos/o-revel.png",
            "VILANOVA F.C.": "icons/equipos/vilanova-fc.png",
            "ABALO VETERANOS": "icons/equipos/abalo-veteranos.png",
            "CHISPA SEGURPINCHE": "icons/equipos/chispa-segurpinche.png",
            "NEWPORT CATS FC": "icons/equipos/newport-cats-fc.png",
            "VILLALONGA": "icons/equipos/villalonga.png",
            "VILLALONGA F.C.": "icons/equipos/villalonga.png",
            "CELTIGA": "icons/equipos/celtiga.png",
            "CELTIGA F.C.": "icons/equipos/celtiga.png",
            "CÉLTIGA F.C.": "icons/equipos/celtiga.png",
        })
        for row in parsed["clasificacion"]:
            escudo = escudos.get(row["equipo"].upper())
            if escudo:
                row["escudo"] = escudo
        data["clasificacion"] = parsed["clasificacion"]
    if parsed.get("goleadores"):
        # Conserva goleadores conocidos fuera del top público (p. ej. con 2 goles)
        known = {g["jugador"]: g for g in data.get("goleadores", [])}
        merged = {g["jugador"]: g for g in parsed["goleadores"]}
        for name, g in known.items():
            merged.setdefault(name, g)
        data["goleadores"] = sorted(merged.values(), key=lambda g: -g["goles"])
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
