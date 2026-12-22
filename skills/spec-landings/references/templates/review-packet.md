# Review packet · <NEGOCIO>

Para el revisor de diseño, el finish reviewer y/o el motion reviewer. Sin este packet no hay revisión.

## Petición y decisiones
- Petición original: landing spec para <NEGOCIO> (negocio sin web, <ciudad>).
- Acción principal: WhatsApp (pedir/reservar) con mensaje editable.
- Dirección elegida: <…> (contrato `contrato-final.md` + enmiendas).
- Estructura elegida: <opción N — nombre>.
- Híbridos/decisiones confirmadas: <…>.
- Material: `_material/MANIFEST.md` (real/propio/pendiente).

## Artefactos
- Build: `negocios/<slug>/site/index.html`, `site/catalogo.html`.
- Paquete de diseño congelado: `.impeccable/design-package/` (comps de landing, catálogo y estados, copy, sistema, material-map, og, capturas) + `freeze.mjs check` en `ok`. (Corridas v0.1: `design-proposal/comp-390.html`, `comp-1440.html`.)
- Capturas del build: `.impeccable/review/mobile.png` (390 full-page),
  `desktop.png` (1440 full-page), `shots/site-390.png`, `shots/site-1440.png`.
- Capturas de estados: pedido abierto, filtro, vacío, escritorio.
- Contrato: `contrato-final.md` (+ enmiendas). PRODUCT: `PRODUCT.md`.
- Detector: `detect --json` (hallazgos + triage).
- Checker: `verify-site.mjs` (JSON).
- Fidelidad medida: `.impeccable/review/fidelidad/resumen.json` + `side-by-side.png` por página y
  ancho, y `fidelidad-triage.md` si alguna zona marcada se dio por buena.
- Movimiento: `.impeccable/movimiento.json` y `.impeccable/review/motion/` (normal y reducido).
- Referencia de calidad: las referencias del workspace (`docs/pipeline/state/referencias.json`, ver `examples/golden.md`) + `$SPEC_LANDINGS_REFERENCE` (si existe).

## Evidencia válida
- Full-page sin zonas negras/vacías, top visible, sin duplicación >16384 px (bandas si aplica).
- Viewports puros para el primer viewport (el full-page dibuja fixed/sticky en el scroll de captura).
- Capturas revisadas: cada archivo muestra lo que su nombre dice.

## Contrato de salida
- Revisor de diseño: `veredicto`, `fidelidad_al_comp`, `alma`, `material`, `fixes` (máx. 8), `keep`.
- Finish reviewer: `disposition: recapture|rebuild|fix|ship` + `persistence`, `fidelity`
  (matriz con TYPE/MATERIAL/GROUND), `ceiling`, `material_fixes`, `keep`.
- Motion reviewer: `disposition: recapture|fix|ship` + `continuity`, `craft`, `reduced_motion`,
  `material_fixes`, `keep`.
