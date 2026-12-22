# Brief de construcción · <NEGOCIO>

> Etapa R9. Implementas un **paquete de diseño congelado**. No diseñaste este sitio y no lo
> rediseñas. Prompt completo: `prompts/constructor.md`.

## Antes de empezar
- `node <skill>/scripts/freeze.mjs check --slug <slug>` → `ok: true` (si no, no construyas).
- Paquete: `negocios/<slug>/.impeccable/design-package/` (spec, sistema, copy, material-map,
  comps de landing/catálogo/estados, og, capturas).
- Carta: `negocios/<slug>/menu.json` → `menu.mjs js` → `site/assets/js/menu-data.js`.
- Motor: `<skill>/assets/motor/motor.js` + `README.md`.
- Referencia de arquitectura: las referencias del workspace (`docs/pipeline/state/referencias.json`, ver `examples/golden.md`).

## Entregables
- `site/index.html`, `site/catalogo.html`, `site/assets/{css,js,fonts,media,brand}`.
- `og:image` → `assets/og.png` (se genera en la entrega desde `og.html`).
- `.impeccable/defectos-spec.md` si algo del paquete faltó (`- [ ] …`).

## Verificación
- `verify-site.mjs` `ok: true` (index + catálogo; cobertura ≥98 %; precios = `menu.json`).
- `capture-review.mjs --slug <slug>`; detector una vez con triage.
- Capturas comparadas lado a lado con `design-package/capturas/`.
- `freeze.mjs check` sigue en `ok`.

## Reglas duras
- Tokens y textos exactamente del paquete; nada inventado; "(por confirmar)" donde toque.
- Solo escribes en `site/` y `defectos-spec.md`. No tocas el paquete, contratos, `_material/`
  (solo copias), otros negocios. No publicas, no git, no instalas, no navegador compartido.

## Reporte
Construido · archivos y pesos · verificación · defectos del spec · pendientes del dueño · estado.
