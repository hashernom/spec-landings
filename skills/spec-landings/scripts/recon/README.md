# Toolkit de recon (R0)

Scripts portables para ejecutar R0 sin reescribir el scraper. Se corren desde la raíz del
workspace y usan `SPEC_LANDINGS_PLAYWRIGHT` (o `<cwd>/tools/pwcheck`) y
`SPEC_LANDINGS_CHROME`/`CHROME_PATH`.

| Script | Uso |
|---|---|
| `recon-maps.mjs` | Una búsqueda de Maps → `recon/raw/<query>.json` |
| `recon-batch.mjs` | Varias queries `a\|b\|c` → places con ficha. `--db recon/raw/shards/<ola>-NN.json`: un shard por worker (swarm) |
| `recon-place.mjs` | Ficha de un place por URL/place_id |
| `recon-enrich.mjs` | Completa tipo_web/pedido/reserva desde la ficha |
| `build-csv.mjs` | fusiona `recon/raw/places.json` + `recon/raw/shards/*.json` → `recon/candidatos.csv`; conserva estados previos; `--filtro`, `--barrios`, `--zona`, `--reset` |
| `csv-metrics.mjs` | Métricas de A1 (contactabilidad, tipo_web, ruido de categorías) |
| `mark-shortlist.mjs` | Marca shortlist/descartes con razón |
| `scrape-page.mjs` | Renderiza una URL (menú/catálogo SPA) → texto, red y captura; `--out negocios/<slug>/fuentes` |
| `maps-hours.mjs` | Expande el horario de un place |
| `download-material.mjs` | Descarga material listado (fotos/catálogo) a `_material/` |

Orden típico:

```powershell
$env:SPEC_LANDINGS_PLAYWRIGHT="<workspace>/tools/pwcheck"   # o el repo padre
# un worker por consulta, cada uno con su shard (en paralelo)
node <plugin>/skills/spec-landings/scripts/recon/recon-batch.mjs --queries "restaurantes <barrio>" --max 25 --db recon/raw/shards/ola1-01.json
node <plugin>/skills/spec-landings/scripts/recon/recon-batch.mjs --queries "<barrio> gastrobar" --max 25 --db recon/raw/shards/ola1-02.json
# el orquestador fusiona
node <plugin>/skills/spec-landings/scripts/recon/build-csv.mjs --filtro "<municipio>" --barrios "<b1|b2>"
node <plugin>/skills/spec-landings/scripts/recon/csv-metrics.mjs
```

Regla: el alcance (zonas y tope) lo fija el humano al inicio; sin tope, **3–5 candidatos** (express).
