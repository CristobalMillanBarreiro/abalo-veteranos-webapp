# Abalo Veteranos — web-app gratuita

PWA estática (sin backend ni cuentas de pago) para compartir con la plantilla:
próximo partido con tiempo, clasificación, goleadores, tarjetas con ciclo de
amarillas y avisos, sanciones (confirmadas vs. posibles), asistencia con % y
resultados. Se puede guardar en la pantalla de inicio del móvil como una app.

## Archivos

- `index.html`, `styles.css`, `app.js` — la app.
- `data.json` — datos editables (fuente de verdad). `data.js` se genera desde él.
- `manifest.webmanifest`, `sw.js`, `icons/` — PWA; `icons/escudo.png` es el
  escudo real recortado, y los `icon-*.png` son los iconos de instalación.
- `scripts/update_basegol.py` — actualiza desde la página pública de BaseGol.
- `.github/workflows/update.yml` — actualización automática gratuita.
- `_headers` — cabeceras para Cloudflare Pages (datos siempre frescos).

## Publicar gratis (elegir una)

### Opción A: Cloudflare Pages → `abaloveteranos.pages.dev` (si está libre)
1. Crear cuenta gratuita en Cloudflare (la crea Cristóbal; no compartir claves).
2. Workers & Pages → Create → Pages → conectar el repositorio de GitHub o
   subir esta carpeta (Direct Upload).
3. Nombre del proyecto: `abaloveteranos` → enlace `abaloveteranos.pages.dev`.
   Si está ocupado, probar `veteranos-abalo` o `abalo-veteranos`.
4. Sin comando de build; directorio de salida: la raíz de esta carpeta.

### Opción B: GitHub Pages
1. Subir esta carpeta a un repositorio público de GitHub.
2. Settings → Pages → Deploy from branch (`main`, raíz).
3. Enlace tipo `usuario.github.io/abalo-veteranos`.

Con GitHub como origen, cada commit del workflow de actualización republica
la web sola, tanto en GitHub Pages como en Cloudflare Pages conectado al repo.

## Actualización automática

El workflow corre lunes-miércoles por la mañana (horarios), sábado por la
noche y domingo por la mañana (acta), ejecuta `scripts/update_basegol.py` y
commitea `data.json`/`data.js` solo si cambian. No usa credenciales ni la
intranet futgal: solo la página pública de BaseGol del equipo.

Limitaciones conocidas de la fuente pública:
- BaseGol solo muestra el top-5 de goleadores y los porteros; la plantilla
  completa y la asistencia de todos exigen login o revisar acta a acta.
- Tarjetas, ciclo y sanciones se conservan en `data.json` y se actualizan a
  mano tras cada acta; las sanciones formales se marcan «confirmada» solo
  cuando Cristóbal las confirma en la intranet futgal (acceso del club).
- Si BaseGol cambia su HTML, el script no sobrescribe nada y hay que ajustar
  el parser.

El tiempo se pide en vivo a Open-Meteo (sin clave) para Catoira al abrir la
página, así que no necesita actualización programada.

## Editar datos a mano

Editar `data.json` y regenerar `data.js`:

```bash
python3 -c "import json,pathlib; d=json.loads(pathlib.Path('data.json').read_text()); pathlib.Path('data.js').write_text('window.ABALO_DATA = '+json.dumps(d,ensure_ascii=False,indent=2)+';\n')"
```

## Probar en local

```bash
python3 -m http.server 8000
# abrir http://localhost:8000
```
