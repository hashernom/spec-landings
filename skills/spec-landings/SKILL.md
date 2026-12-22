---
name: spec-landings
description: Pipeline reproducible de landings "spec" para restaurantes y negocios reales de cualquier ciudad, pensado para producir en volumen con un swarm de subagentes en cualquier harness. Cubre recon por zonas, vitalidad, fuentes, Instagram (incluidas historias destacadas), reseñas, ficha, carta como datos, alma/estilo visual, paquete de diseño completo con Impeccable y congelado, construcción por un agente aparte con motor común, revisión de alma y acabado, y kit de entrega por WhatsApp. Úsala cuando el usuario quiera buscar/estudiar/filtrar restaurantes, diseñar o construir landings de restaurantes, correr una ola por zona, replicar el estándar de los sitios de referencia del workspace, o convertir el pipeline en un proceso repetible.
---

# Spec Landings

Pipeline para producir muchas landings de restaurantes, cada una original y fiel a su
negocio. Envuelve a **Impeccable** (dirección, sistema, craft, detector, finish review) y
fija etapas, artefactos, gates, fases del swarm, decisiones autónomas, estado y entrega.

## Requisitos (duros)

1. **Impeccable**, versión más reciente (`npx impeccable install` / `npx impeccable update`;
   o `SPEC_LANDINGS_IMPECCABLE` / `IMPECCABLE_CMD` si vive en otra ruta). Sin ella no hay
   R4–R10: el pipeline se detiene y la pide. El preflight muestra la versión instalada, la
   última publicada, si todos los harnesses ven la misma y si cumple el contrato de
   compatibilidad del plugin (`impeccable-compat.mjs`); para actualizar y unificar:
   `node scripts/impeccable-sync.mjs --update --fix`.
2. **Node**, **Chromium** y `playwright-core` locales (recon, verificación, capturas, paleta,
   kit de entrega). ffmpeg es opcional (mp4 del video).
3. **Workspace** con `recon/`, `negocios/`, `docs/pipeline/state/registry.json` y
   `docs/pipeline/state/mundos.json`.
4. **Cloudflare Pages (opcional, para R11):** `wrangler` (`npm i -g wrangler`) y sesión
   (`wrangler login`) o `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID`. Si falta, el
   pipeline corre igual y el negocio queda `listo-para-publicar`; el preflight lo avisa.

Corré `scripts/preflight.mjs` y, si falta el workspace, `scripts/scaffold.mjs`. Si falta
Impeccable, Node, Chromium o playwright, detenete: no empieces una corrida "a medias".

## Arranque

1. **Alcance (única pregunta inicial):** zonas, tope (candidatos y/o negocios a construir),
   si se autoriza stock etiquetado y si se pueden usar fotos de Instagram en los sitios. Si
   el usuario ya lo dijo, no preguntes. Si el preflight avisa `imp-telemetria`, pregunta también
   aquí si acepta compartir datos de uso con Impeccable (sin respuesta, R5 no puede sortear
   direcciones) y corre lo que elija: `impeccable telemetry on|off`. Nunca lo decidas tú. Sin tope → `express` (3–5 candidatos). Se anota en
   `registry.json` → `alcance`.
2. **Modo:** `autonomous` por defecto (`references/MODES.md`). `state.mjs set --mode …`.
3. **Modelos:** por nivel (`volumen`, `criterio`), no por proveedor. Por defecto todos heredan
   tu modelo; mapéalos solo si el harness lo permite (`SWARM.md` §0).
4. **Leé:** `references/SWARM.md`, `PIPELINE.md`, `RUBRIC.md`, `ANTI-PATTERNS.md`,
   `ALMA.md`, `TASTE.md`.
5. **Estado:** `node scripts/state.mjs queue` dice la próxima tarea de cada negocio, la fase,
   el nivel de modelo y el prompt. El registro es la verdad; tu memoria no.

## Fases del swarm (detalle en `references/SWARM.md`)

| Fase | Qué pasa | Nivel | Prompts |
|---|---|---|---|
| **A · Investigación** | Maps por consulta; vitalidad e identidad por candidato; cada link una vez; Instagram (perfil, destacadas, posts); reseñas; ficha; carta como `menu.json`; acopio de material; alma | `volumen` | `recon`, `fuentes`, `instagram`, `resenas`, `ficha`, `carta`, `material`, `estilo` |
| **B · Paquete de diseño** | 1 diseñador por negocio con Impeccable produce direcciones, estructuras y el **paquete completo** (comps de landing/catálogo/estados, copy, sistema, mapa de material, OG); un revisor fresco elige en cada paso; se **congela** | `criterio` | `disenador-negocio`, `selector`, `revisor-diseno` |
| **C · Construcción** | 1 constructor por negocio, **distinto del diseñador**, implementa el paquete congelado con el motor común y `menu-data.js`; lo que falte es defecto del spec | `criterio` | `constructor` |
| **D · Revisión** | revisor de alma + finish reviewer + motion reviewer frescos, contra el paquete; fixes y re-revisión; documenter | `criterio` | `revisor-diseno`, `finish-reviewer`, `motion-reviewer`, `documenter` |
| **Entrega** | kit de primer contacto (OG, portada, video) + mensaje con gancho | orquestador | `entrega` |

Lanzá en paralelo todo lo que no depende entre sí. Ningún rol revisa su propio trabajo.

## Navegación

Sin sesión por defecto (headless propio o incógnito), muchos agentes en paralelo. La sesión
de Instagram del usuario es **respaldo**: solo cuando la información pública no alcanza, con
turno exclusivo (`session-lock.mjs`), solo lectura del perfil del negocio. Reglas en
`SWARM.md` §5.

## Etapas

| # | Etapa | Artefacto | Gate | Fase |
|---|---|---|---|---|
| R0 | Recon por zona | `recon/raw/shards/*` → `recon/candidatos.csv` | A1 | A |
| R1 | Vitalidad + shortlist | `recon/raw/enrich/*` → `recon/decision-shortlist.md` | A2 | A + revisor |
| R2 | Fuentes, Instagram, reseñas, ficha | `fuentes/`, `fuentes/instagram/`, `resenas.md`, `ficha.md` | A3 | A |
| R3 | Carta como datos | `menu.json` (+ `menu.md` generado) | A4 | A |
| R7a | Acopio de material | `_material/` + `MANIFEST.md` | MATERIAL | A |
| R2.5 | Alma y estilo | `alma.json` + `alma.md` | A3.5 | A |
| R4 | Product truth | `PRODUCT.md` | A5 | B |
| R5 | Dirección | `direcciones.md` → `decision-direccion.md` → `contrato-final.md` | A6 | B + revisor (portafolio como señal) |
| R6 | Estructura | `wireframes/` → `decision-estructura.md` | C | B + revisor |
| R7b+R8 | Paquete de diseño | `.impeccable/design-package/` → `decision-paquete.md` → `FREEZE.json` | D + congelamiento | B + revisores |
| R9 | Construcción | `site/` (motor + `menu-data.js`) | B | C |
| R10 | Revisión | `.impeccable/review/revision-{diseno,acabado,movimiento}.md` | E | D |
| R11 | Documentación y entrega | `DESIGN.md`, galería, `entrega/`, `deploy.url` (`*.pages.dev`) | F | D + humano (sí al deploy) |

## El humano decide dos veces

1. **Al inicio:** alcance (zonas, tope, stock, fotos de Instagram).
2. **Al final:** publicar el lote (un sí por lote) y cada mensaje al dueño (un sí por mensaje).

Todo lo intermedio lo decide un revisor fresco con la rúbrica, `alma.json` y la calibración
de gusto (`TASTE.md` + `calibracion.md`), registrado y reversible. Se escala solo lo que
`MODES.md` §escalado lista, al final y sin frenar al lote.

## Reglas duras

1. **Nunca inventar** platos, precios, testimonios, premios ni cifras. Lo dudoso `(por confirmar)`.
2. **Alma antes que dirección:** sin `alma.json` no hay R5; cada dirección usa ≥2
   reconocibles y ninguna traición.
3. **Diseño completo y congelado antes de código:** sin `FREEZE.json` activo no se construye;
   un cambio después del congelamiento es una enmienda (`freeze.mjs unfreeze`).
4. **Quien produce no elige; quien diseña no construye; quien construye no revisa.**
5. **La carta es datos:** `menu.json` es la fuente única; el checker compara cada precio.
6. **Material antes que comp.** Real del negocio > ilustración propia > stock autorizado y
   etiquetado > hueco rotulado.
7. **Motor común invisible:** la lógica del pedido y del catálogo se comparte
   (`assets/motor/`); la piel nunca.
8. **Originalidad sin candados.** Cada diseño sale del alma de SU negocio. El portafolio
   (`portfolio.mjs check --lote <ola>`) es una señal orientativa para no repetir el mismo objeto
   o gesto en negocios de la misma ola y zona; nunca bloquea colores ni conceptos, y los
   negocios de olas anteriores no condicionan a los nuevos.
9. **Cuatro gates:** función (`verify-site`), alma (revisor fresco con re-revisión), craft
   (finish reviewer `ship`), movimiento (motion reviewer `ship`, o `no-aplica`).
10. **Nunca** publicar ni enviar mensajes sin el sí humano explícito: el deploy a Pages se
    ejecuta (`deploy-pages.mjs`) **después** de que el humano lo apruebe por lote, y cada
    mensaje al dueño se aprueba uno a uno. Prohibido interactuar con cuentas del usuario o del
    negocio, escribir contraseñas y resolver captchas.

## Herramientas (`scripts/`)

`preflight` · `impeccable-sync` · `impeccable-compat` · `scaffold` · `state` (`list|validate|queue|add|set|approve|review|block|unblock`)
· `portfolio` · `palette` · `menu` (`validate|md|js|stats`) · `freeze`
(`status|freeze|check|unfreeze`) · `session-lock` (`acquire|release|status|log`) ·
`recon/*` · `check-wireframes` · `structure-fingerprint` · `verify-site` (cobertura + precios)
· `capture-review` · `fidelidad` · `movimiento` · `delivery-kit` · `deploy-pages` (Cloudflare Pages: sube, absolutiza OG,
verifica y rellena `{URL}`) · `gallery` · `eval`. Motor común en `assets/motor/`.
Comandos por etapa en `references/COMMANDS.md`.

## Entregables por negocio

`fuentes/` (+ `instagram/`), `resenas.md`, `ficha.md`, `menu.json` + `menu.md`, `alma.*`,
`_material/`, `PRODUCT.md`, `direcciones.md`, `decision-*.md`, `contrato-final.md`,
`wireframes/`, `.impeccable/design-package/` + `FREEZE.json`, `site/`, `.impeccable/review/`,
`DESIGN.md` + `design.json`, `entrega/` (OG, portada, video, mensaje).
Global: `registry.json`, `mundos.json`, galería, reporte final (decisiones autónomas con su
confianza, escalados, lo que espera el sí humano).

## Referencia de calidad

Las referencias del workspace (`docs/pipeline/state/referencias.json`, ver `examples/golden.md`) y
`SPEC_LANDINGS_REFERENCE` si existe. Sin referencias, `RUBRIC.md` y `EVALS.md`.

## Límites

- Probado en Windows con Node y Chromium locales; rutas por `SPEC_LANDINGS_*`.
- La calibración autónoma parte de reglas generales (`TASTE.md`) y mejora con cada corrección
  humana en `calibracion.md` del workspace.
- Sin ffmpeg completo el video queda en webm (sin duración en metadatos); para WhatsApp
  conviene mp4.
