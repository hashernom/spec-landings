# Revisión · diseño y acabado

> v0.3: hay dos momentos de revisión. (1) **Revisión integral del paquete de diseño** antes de
> congelarlo (selector modo `paquete` + revisor de alma; `PIPELINE.md` §R7b+R8). (2) **Revisión
> del sitio** construido, que se juzga contra el **paquete congelado** (`.impeccable/design-package/`,
> `freeze.mjs check` en `ok`). Donde abajo dice "comp aprobado", léase "paquete congelado".

Tres revisiones independientes: **diseño (alma)**, **acabado** y **movimiento** (las dos últimas,
agentes de Impeccable). Ninguna la hace el constructor ni comparte su historial.

## 0. Compatibilidad con Impeccable

El pipeline usa la versión más reciente de Impeccable (el preflight la verifica; probado desde la 4.8) y es **code-led** (sin generación de
imágenes). Consecuencias para la revisión:

- Los comps de R8 son **HTML propios**, no comps generados. Se pasan al finish reviewer como
  `critique-reference` etiquetado, no como comp-led. No se esperan `.impeccable/mocks/`,
  `.impeccable/build/state.json` ni `spec.json`; si el reviewer los pide, se le indica que el
  build es code-led.
- `comp-diff` **sí** se usa: `fidelidad.mjs` compara los comps congelados con el sitio, capturados
  igual por `capture-review.mjs`. Es evidencia para los revisores, no un veredicto: falla con zonas
  ausentes o contradichas, y una franja desplazada puede salir contradicha sin serlo.
- El finish reviewer es el de la versión instalada: `reference/degraded/finish-reviewer.md` cuando no hay
  subagente, o el agente `impeccable_finish_reviewer` si está disponible. Devuelve
  `disposition` + 5 secciones.
- Aprobaciones: `impeccable serve-question` (decision page) cuando esté disponible; si no,
  chat con registro en `docs/direcciones-elegidas.md` y en `registry.json`.
- `surface-brief write <target> <body-file>` (2 argumentos; el body-file es
  `.impeccable/surface-brief-body.md`).
- El pipeline no usa comp-led ni plates; si en el futuro se genera imagen, aplicar
  `reference/visualize.md` y el build state de Impeccable.

## 1. Evidencia obligatoria

Para ambos revisores, por negocio:

- `site/index.html` y `site/catalogo.html` (rutas).
- Capturas **full-page válidas**: `mobile.png` (390) y `desktop.png` (1440), sin zonas
  negras/vacías, top del documento visible, sin duplicación por límite de textura (si el
  documento supera 16384 px, capturar por bandas < 16384 y stitched).
- Capturas de **viewport puro** del primer viewport: `shots/site-390.png` y `site-1440.png`.
- Capturas de estados: pedido abierto, filtro aplicado, vacío, escritorio.
- Contrato vigente (`contrato-final.md` + enmiendas), `PRODUCT.md`, comp aprobado y su
  captura, `_material/MANIFEST.md`.
- Fidelidad: `fidelidad/resumen.json`, `side-by-side.png` y `fidelidad-triage.md` si aplica.
- Movimiento: `movimiento.json` y `motion/<id>/{normal,reducido}/` (o la razón de `sinMovimiento`).
- Detector Impeccable (`detect --json`) y triage de hallazgos.
- Checker `verify-site.mjs` (JSON `ok`/`problems`, index + catálogo).
- `DESIGN.md` si ya existe (en la primera pasada no).

Regla de captura: el full-page de Playwright con elementos fijos/sticky los dibuja a la
altura del scroll de captura (artefacto conocido); para juzgar el primer viewport se usan
los viewports puros, no el full-page.

## 2. Revisor de diseño (alma)

**Rol:** contexto fresco, sin historial del constructor. No edita nada; devuelve fixes.

**Packet:**
- Petición original y respuestas confirmadas (dirección, estructura, híbridos, material).
- Comp aprobado (390/1440) + capturas.
- Build y capturas.
- Alma: `ficha.md`, `PRODUCT.md`, `menu.md` (para verdad de contenido), contrato.
- `_material/MANIFEST.md` (qué es real, qué falta).
- Criterios: `RUBRIC.md` §D y §E1, `ANTI-PATTERNS.md`, las referencias del workspace.

**Salida (formato cerrado):**
```
veredicto: aprobado | fix | rehacer
fidelidad_al_comp: match | desvío | contradicción (por elemento saliente)
alma: ¿el dueño reconocería su negocio? (3-6 líneas con evidencia)
material: real / ilustrado / pendiente (¿coincide con el manifiesto?)
fixes: lista ordenada, máximo 8, cada uno atado a comp/contrato/alma
keep: qué no se debe diluir al corregir
```

## 3. Finish reviewer (Impeccable)

**Rol:** el agente `impeccable_finish_reviewer` (definición en
`~/.agents/skills/impeccable/agents/impeccable_finish_reviewer.toml` o `~/.agents/skills/impeccable/reference/degraded/finish-reviewer.md`).
No tiene navegador: juzga desde los archivos y capturas. No edita.

**Packet:** petición original; respuestas confirmadas; artefacto; capturas requeridas;
contrato (THESIS, OWN-WORLD, STORY, FIRST VIEWPORT, FORM con seed, FINISH); `PRODUCT.md`;
referencia de composición (comp aprobado; code-led sin comp aprobado = el comp de decisión
como referencia); hallazgos del detector; `reference/craft-floor.md`; viewports 390/1440.

**Salida (contrato del agente):** `disposition: recapture | rebuild | fix | ship` +
`persistence`, `fidelity` (matriz con TYPE, MATERIAL, GROUND), `ceiling`, `material_fixes`
(máx. 8), `keep`. Si el check 0 falla: `recapture` + `recapture`.

## 3b. Motion reviewer (Impeccable)

**Rol:** el agente `impeccable_motion_reviewer` (`prompts/motion-reviewer.md`), sin navegador. Juzga
continuidad, tiempos y versión reducida sobre las capturas de `movimiento.mjs`.

**Salida:** `disposition: ship | fix | recapture` + `continuity`, `craft`, `reduced_motion`,
`material_fixes`, `keep`. Se registra con `state.mjs review --movimiento …`; si el paquete no define
interacción animada (`sinMovimiento`), se registra `no-aplica` sin lanzar al revisor.

## 4. Manejo de disposiciones

| Disposición | Qué hacer |
|---|---|
| `ship` | Continuar a documentación/entrega. Es el único pase. |
| `fix` | Un lote de fixes materiales, recapturar las mismas capturas, volver al revisor (verdict pass). Máx. 2 rondas. |
| `rebuild` | Rehacer las regiones nombradas (no parchear), recapturar y revisión completa nueva. |
| `recapture` | La evidencia falló, no el build: recapturar según lo indicado y revisión completa nueva. |

Reglas:
- El constructor no puede autoproclamarse `ship`.
- El orquestador reporta la disposición textual, sin suavizarla.
- Un `ship` cubre los fixes evaluados, no "toda la superficie"; se reporta con su alcance.
- Un fix posterior a `ship` invalida la captura: recapturar y volver a pedir `ship`.

## 5. Registro de revisiones

Cada negocio deja:
- `negocios/<slug>/.impeccable/review/revision-diseno.md` (veredicto del revisor de diseño).
- `negocios/<slug>/.impeccable/review/revision-acabado.md` (disposición del finish reviewer).
- `negocios/<slug>/.impeccable/review/revision-movimiento.md` (disposición del motion reviewer).
- Capturas finales en `negocios/<slug>/.impeccable/review/`.

Y el `registry.json` registra `review: { diseno, acabado, movimiento, ronda, fecha }`.

## 6. Criterios de bloqueo

El build no pasa a entrega si:
- falta cualquiera de los tres veredictos (movimiento puede ser `no-aplica`);
- el veredicto de diseño es `fix` o `rehacer`;
- el finish reviewer o el motion reviewer no dictaron `ship`;
- hay fixes materiales abiertos;
- las capturas no son válidas;
- el contrato no está vigente (cambio de mundo sin enmienda).
