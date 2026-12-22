![Pipeline Spec Landings: cinco etapas conectadas, de la tienda al pedido por WhatsApp](preview.svg)

## Qué hace

Este bundle monta el pipeline **Spec Landings** en DSH y le agrega un **visualizador en vivo**
del propio pipeline. Tres piezas:

- La **skill** `spec-landings` (runbook, rúbrica, roles, prompts, plantillas y scripts).
- El **preset** *Spec Landings*: un orquestador con shell, archivos, web, subagentes,
  workflow y skills.
- El **panel Pipeline**: una pestaña de la barra lateral derecha más una franja sobre el
  compositor, que muestran qué está haciendo el pipeline mientras lo hace.

## El visualizador

**Dónde vive.** Una pestaña **Pipeline** en la barra lateral derecha (se abre desde la
guía de la barra, o haciendo clic en la franja) y una **franja** de una línea debajo del
compositor, siempre a la vista mientras conversás.

**Qué muestra.**

- **Recorrido.** Trece barras, una por etapa en el orden real del pipeline (R0 recon, R1
  shortlist, R2 fuentes, R3 carta, R7a material, R2.5 alma, R4 product, R5 dirección, R6
  estructura, R8 paquete, R9 construcción, R10 revisión, R11 entrega). La altura es la
  intensidad de uso; la etapa actual queda marcada. Debajo, la **escala** nombra las trece
  etapas alineadas con sus barras y la **leyenda de fases** del runbook: **A** investigación,
  **B** diseño, **C** construcción, **D** revisión y entrega.
- **Pulso.** Un histograma de los últimos 30 minutos: se ve si el pipeline está trabajando
  o parado.
- **Subagentes.** Quién está trabajando ahora, con qué rol, en qué negocio y desde cuándo.
- **Negocios.** Una ficha por negocio tocado, sobre la misma escala: en qué paso va («paso
  11/13»), con qué nombre de fase («Construcción»), el rol que lo tocó por última vez y sus
  escrituras y decisiones. Cada celda dice su etapa al pasar el puntero.
- **Decisiones.** Los artefactos que el pipeline registró (`decision-direccion.md`,
  `decision-estructura.md`, `decision-paquete.md`, `contrato-final.md`, `FREEZE.json`,
  `menu.json`, `DESIGN.md`…) y las preguntas al humano.
- **Verificaciones.** Los gates que corrieron (`verify-site`, `check-site`,
  `check-wireframes`, `freeze check`, `menu validate`, `preflight`, `eval`) con su estado.
- **Problemas.** Los fallos de herramienta, con negocio y hora.

**De dónde salen los datos.** De la proyección `specLandings`, que el Host calcula
plegando el registro durable de la sesión: llamadas a herramientas, rutas, prompts de
subagentes y resultados. No lee archivos del workspace ni inventa nada; si el registro no
lo dice, el panel no lo muestra. El feed, el roster y las fichas están acotados, y un
evento ajeno al pipeline no republica estado.

## Uso

1. Elegí el preset **Spec Landings** para la sesión y pedí el pipeline para una zona.
2. Abrí la pestaña **Pipeline** en la barra lateral derecha (o mirá la franja del compositor).
3. El panel se llena solo en cuanto el orquestador corre `state.mjs`, despacha subagentes o
   escribe artefactos.

Sin actividad del pipeline, el panel muestra un estado vacío con los comandos de arranque
(`preflight.mjs`, `scaffold.mjs`, `state.mjs queue`).

## Límites

- El panel describe **la sesión en la que estás**. Lo que hace cada subagente vive en su
  propia sesión: acá se ve el despacho, el rol, el negocio y lo que el orquestador toca.
- La clasificación por etapa es heurística: manda la etapa declarada (`--etapa R9`), después
  el script que corre (`node …/freeze.mjs`) o la ruta escrita, y solo en textos cortos un
  token suelto (`R9`).
- El visualizador es opcional: si se quita la fila `spec-landings-pipeline` del patch, el
  preset y la skill siguen funcionando igual.
- El pipeline exige **Impeccable** al día y Node + Chromium locales; el panel no los verifica,
  solo muestra lo que la sesión hace.

## Herramientas del pipeline

`preflight` · `impeccable-sync` · `impeccable-compat` · `scaffold` · `state`
(`list|validate|queue|add|set|approve|review|block|unblock`) · `portfolio` · `palette` ·
`menu` · `freeze` · `session-lock` · `recon/*` · `check-wireframes` ·
`structure-fingerprint` · `verify-site` · `check-site` · `capture-review` · `delivery-kit` ·
`gallery` · `eval`. El detalle está en la skill, en `references/COMMANDS.md`.
