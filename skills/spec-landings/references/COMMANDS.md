# Comandos y recetas por etapa

Comandos y prompts listos para copiar. Sustituye `<slug>`, `<NEGOCIO>`, `<tel>` y rutas.
El detalle de gates está en `RUBRIC.md`; el procedimiento, en `PIPELINE.md`.

## 0 · Preflight (obligatorio)

```powershell
node <plugin>/skills/spec-landings/scripts/preflight.mjs --root <workspace>
```

Falla si falta Impeccable, Node, Chromium, playwright o el registro. No arranques sin esto.

## 0.1 · Preparar el workspace

```powershell
node <plugin>/skills/spec-landings/scripts/scaffold.mjs --root "<workspace>"
```

Crea `recon/`, `negocios/`, `docs/pipeline/state/registry.json`, copia plantillas y verifica
Node/Chromium/playwright. Para sincronizar plantillas desde el plugin:
`scaffold.mjs --sync`.

## 0.2 · Modo, alcance y cola

```powershell
node <skill>/scripts/state.mjs --root <workspace> set --mode autonomous
node <skill>/scripts/state.mjs --root <workspace> queue        # qué lanzar ahora, por negocio
node <skill>/scripts/portfolio.mjs --root <workspace> list     # mundos registrados por lote
```

El alcance (zonas, topes, stock) se anota en `registry.json` → `alcance`.

## R0 · Recon por zona (swarm)

Un W-MAPS por consulta, cada uno con su shard (en paralelo, 4–8 a la vez):

```powershell
node <skill>/scripts/recon/recon-batch.mjs --queries "restaurantes <barrio>" --max 25 --db recon/raw/shards/<ola>-01.json
node <skill>/scripts/recon/recon-batch.mjs --queries "<barrio> gastrobar" --max 25 --db recon/raw/shards/<ola>-02.json
```

Al terminar la ola, el orquestador fusiona (conserva estados previos) y mide:

```powershell
node <skill>/scripts/recon/build-csv.mjs --filtro "<municipio>" --barrios "<b1|b2|b3>"
node <skill>/scripts/recon/csv-metrics.mjs
```

## R1 · Vitalidad y shortlist

W-ENRICH por candidato ≥5 → `recon/raw/enrich/<id>.json` (vitalidad + identidad). El
selector escribe `recon/decision-shortlist.md`; el orquestador marca el CSV
(`mark-shortlist.mjs`), crea cada negocio (`state.mjs add --slug … --zona …`) y registra
`approve --tipo shortlist`.

## R2 · Fuentes, Instagram, reseñas, ficha

En paralelo por negocio: W-FUENTES (`prompts/fuentes.md`), W-INSTAGRAM (`prompts/instagram.md`),
W-RESENAS (`prompts/resenas.md`); después W-FICHA.

```powershell
node <skill>/scripts/recon/scrape-page.mjs --url <url> --name <nombre> --out negocios/<slug>/fuentes
# solo si la vía sin sesión no alcanzó (SWARM.md §5):
node <skill>/scripts/session-lock.mjs acquire --who <slug> --recurso instagram
#   … leer el perfil en el navegador con sesión, guardar en fuentes/instagram-sesion/ …
node <skill>/scripts/session-lock.mjs release --who <slug> --recurso instagram
```

## R3 · Carta como datos

```powershell
node <skill>/scripts/menu.mjs validate negocios/<slug>/menu.json
node <skill>/scripts/menu.mjs md negocios/<slug>/menu.json
node <skill>/scripts/menu.mjs stats negocios/<slug>/menu.json
```

## R7a · Acopio · R2.5 · Alma

W-MATERIAL (`prompts/material.md`) → `_material/` + `MANIFEST.md`. W-ESTILO (`prompts/estilo.md`):

```powershell
node <skill>/scripts/palette.mjs negocios/<slug>/fuentes/logo.png negocios/<slug>/fuentes/instagram/destacadas/portadas/*.png --colors 8 --json
```

## R4–R5 · Producto y dirección (diseñador T1 → revisor)

```powershell
impeccable.cmd init --target site/index.html          # desde negocios/<slug>/
impeccable.cmd context --target site/index.html
impeccable.cmd concept-seed --scope direction --mode persuade
node <skill>/scripts/portfolio.mjs check --slug <slug> --file negocios/<slug>/direcciones.md --lote <ola>   # orientativo
# selector (prompts/selector.md, modo direccion) → negocios/<slug>/decision-direccion.md
node <skill>/scripts/state.mjs approve --slug <slug> --tipo direccion --por selector --evidencia negocios/<slug>/decision-direccion.md --confianza alta
node <skill>/scripts/portfolio.mjs claim --slug <slug> --lote <ola> --nombre "<Nombre>" --zona "<zona>" --objeto "…" --mundo "…" --paleta "#…,#…" --gesto "…"
impeccable.cmd surface-brief write site/index.html .impeccable/surface-brief-body.md   # diseñador T2
```

## R6 · Estructura (diseñador T2 → revisor)

```powershell
impeccable.cmd concept-seed --scope surface --mode persuade
node <skill>/scripts/check-wireframes.mjs --dir negocios/<slug>/wireframes --phone <tel> --menu negocios/<slug>/menu.md
node <skill>/scripts/structure-fingerprint.mjs --dir negocios/<slug>/wireframes
# selector modo estructura → decision-estructura.md → approve --tipo estructura
```

## R7b + R8 · Paquete de diseño y congelamiento (diseñador T3 → revisores)

```powershell
node <skill>/scripts/freeze.mjs status --slug <slug>        # qué falta del paquete
# selector modo paquete + revisor de alma → decision-paquete.md
node <skill>/scripts/state.mjs approve --slug <slug> --tipo paquete --por selector --evidencia negocios/<slug>/decision-paquete.md
node <skill>/scripts/freeze.mjs freeze --slug <slug> --por selector
# enmienda (defecto del spec o cambio de mundo):
node <skill>/scripts/freeze.mjs unfreeze --slug <slug> --motivo "defecto: estado de error sin diseñar"
```

## R9 · Construcción (constructor ≠ diseñador)

```powershell
node <skill>/scripts/freeze.mjs check --slug <slug>
node <skill>/scripts/menu.mjs js negocios/<slug>/menu.json --out negocios/<slug>/site/assets/js/menu-data.js
copy <skill>\assets\motor\motor.js negocios\<slug>\site\assets\js\motor.js
node <skill>/scripts/verify-site.mjs --index negocios/<slug>/site/index.html --catalog negocios/<slug>/site/catalogo.html --phone <tel> --menu negocios/<slug>/menu.md --slug <slug> --review-dir negocios/<slug>/.impeccable/review
```

`verify-site` toma `menu.json` junto a `menu.md` y compara precios; debe dar `"ok": true`.

## R10 · Revisión

```powershell
node <skill>/scripts/capture-review.mjs --slug <slug> --root <workspace>   # sitio + comps congelados
node <skill>/scripts/fidelidad.mjs --slug <slug>     # comp-diff sobre esas capturas
node <skill>/scripts/movimiento.mjs --slug <slug>    # motion-capture según .impeccable/movimiento.json
node <skill>/scripts/state.mjs review --slug <slug> --diseno fix --acabado fix --movimiento ship   # ronda 1
node <skill>/scripts/state.mjs review --slug <slug> --fixes-aplicados          # tras los fixes del constructor
node <skill>/scripts/state.mjs review --slug <slug> --nueva-ronda --diseno aprobado --acabado ship --movimiento ship
```

## R11 · Documentación y entrega

- Documenter Impeccable (scan) → `DESIGN.md` + `.impeccable/design.json`.
- Galería: `node <skill>/scripts/gallery.mjs --root <workspace>`.
- Kit: `node <skill>/scripts/delivery-kit.mjs --slug <slug> [--base-url https://…]` → `entrega/`
  (OG desde `og.html`, portada, video, `KIT.md`); copiar `entrega/og.png` a `site/assets/`.
- **Publicación (Cloudflare Pages)**, solo con el sí humano al deploy del lote:
  ```powershell
  # una vez en la máquina (o usar CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID en CI)
  npm i -g wrangler
  wrangler login

  # un negocio: crea el proyecto, sube site/, absolutiza OG/canonical, verifica y rellena {URL}
  node <skill>/scripts/deploy-pages.mjs --slug <slug> --root <workspace>
  # lote completo (solo negocios con paquete aprobado + alma aprobada + paquete congelado)
  node <skill>/scripts/deploy-pages.mjs --all --root <workspace>
  # verificar un deploy existente sin subir nada
  node <skill>/scripts/deploy-pages.mjs --slug <slug> --check
  # previsualizar sin tocar la red ni los archivos
  node <skill>/scripts/deploy-pages.mjs --slug <slug> --dry-run
  ```
  Deja `https://<slug>.pages.dev` en `registry.json` → `deploy.url` y rellena `{URL}` en
  `entrega/mensaje.md` (si falta `{PRECIO}`, el mensaje queda en `borrador`). Opciones:
  `--project`, `--branch`, `--base-url`, `--force` (salta gates: solo con autorización
  explícita), `--no-verify`, `--no-absolutize`.
- Mensaje con gancho en `entrega/mensaje.md` (`templates/delivery-message.md`). El humano
  aprueba el deploy **por lote** y cada envío **uno a uno** (Ley 1581).

## Estado

```powershell
node <plugin>/skills/spec-landings/scripts/state.mjs --root <workspace> list
node <plugin>/skills/spec-landings/scripts/state.mjs --root <workspace> set --slug <slug> --stage R9 --status en-curso
node <plugin>/skills/spec-landings/scripts/state.mjs --root <workspace> validate
```

## Evaluación de una corrida

```powershell
node <plugin>/skills/spec-landings/scripts/eval.mjs --root <workspace>
```

Revisa gates mínimos (artefactos por etapa, comps, capturas, checker, estado). Ver
`EVALS.md`.
