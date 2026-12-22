# CHANGELOG · Spec Landings


## 0.6.0 — 2026-12-22 · Impeccable 4.13

- **Contrato al día con Impeccable 4.13.20 (motor 0.1.55).** `new-work.md` se reorganizó y el
  preflight bloqueaba las corridas. Se añaden `new-work-world.md`, el motion reviewer y los comandos
  `comp-diff`, `motion-capture`, `first-viewport` y `measure` (38 puntos).
- **Fidelidad medida (R9/R10).** `capture-review.mjs` captura también los comps congelados y
  `fidelidad.mjs` los compara con el sitio. Las zonas marcadas se corrigen o se explican en
  `fidelidad-triage.md`.
- **Revisión de movimiento (R10).** `movimiento.mjs` captura cada interacción de `spec.md` §7 en
  normal y reducida, y un motion reviewer fresco dicta `ship | fix | recapture`
  (`state.mjs review --movimiento`, o `no-aplica`). Lo que ya estaba en R11 no se reabre.
- **`impeccable-sync --fix` ya no desinstala el plugin de Impeccable de Claude Code**: lo acepta si
  está en la misma versión y lo actualiza si no.
- **Telemetría de Impeccable:** el preflight avisa si está sin contestar, porque bloquea el sorteo
  de direcciones (R5). La contesta el usuario al inicio.
- `capture-review.mjs` captura de a 4 páginas (76 s → 24 s en un sitio real).
- `recon/download-material.mjs` y `recon/mark-shortlist.mjs` sirven para cualquier corrida: tenían
  fijos los platos y los negocios de una. Chromium se busca en cualquier versión de `ms-playwright`
  y en Chrome instalado.
- **Instalable como plugin de Claude Code** (`.claude-plugin/`), sin datos personales ni precios en
  las plantillas: la versión propia del mensaje vive en `docs/pipeline/delivery-message.md` del workspace.
- HUD: rol «movimiento» y los dos scripts nuevos en R10.

## 0.5.0 — 2026-11-17 · publicación en Cloudflare Pages

- **Nueva etapa de publicación (R11).** `scripts/deploy-pages.mjs` sube `negocios/<slug>/site/`
  como proyecto estático de Cloudflare Pages (Direct Upload, sin build) y deja el subdominio
  gratuito `https://<slug>.pages.dev`.
  - Absolutiza `og:image`, `og:url`, `twitter:image` y `canonical` antes de subir (idempotente).
  - Verifica en remoto home, `catalogo.html` y la imagen OG (200) y escribe `deploy` en
    `registry.json` (`url`, `proyecto`, `proveedor`, `branch`, `fecha`, `verificado`).
  - **Rellena `{URL}` en `entrega/mensaje.md`** con el dominio publicado; si falta `{PRECIO}`
    el mensaje queda en `borrador` y se reporta.
  - Gates: solo publica con paquete aprobado + revisión de alma `aprobado` + paquete congelado
    (`--force` existe pero exige autorización explícita). `--all` para el lote, `--check` para
    verificar sin subir, `--dry-run` para previsualizar.
- `preflight.mjs` comprueba `wrangler` y sesión/API token (aviso, no bloquea): sin Cloudflare el
  pipeline corre igual y el negocio queda `listo-para-publicar`.
- `delivery-kit.mjs` toma la `--base-url` del `deploy.url` del registro cuando ya existe.
- `state.schema.json`: bloque `deploy`. HUD: `deploy-pages.mjs` mapeado a R11.
- PIPELINE (R11 + Gate F), COMMANDS, DELIVERY, prompt de entrega y SKILL.md actualizados. La
  regla 10 ahora dice: nunca publicar sin el sí humano (el deploy lo ejecuta el script después
  de ese sí).
## 0.3.4 — 2026-11-16 · originalidad sin candados

- `portfolio.mjs` pasa de "veto" a **señal orientativa**: nunca bloquea ni reserva en
  exclusiva. Compara solo dentro del lote/ola en curso (`--lote`; `--todo` para el
  historial), los colores nunca cuentan como choque y los niveles son `libre | parecido |
  muy-parecido` (mismo objeto y misma zona). `claim` ya no rechaza.
- El orquestador no le pasa al diseñador la lista de mundos de otros negocios ni de olas
  anteriores: el diseño sale del alma de su negocio. La señal de parecidos va solo al
  selector, que la pondera (TASTE 3: −1 en especificidad, gana el alma si el parecido nace
  del negocio real).
- RUBRIC A6/D, TASTE 2–3, ANTI-PATTERNS A9, SWARM, MODES, PIPELINE, prompts y plantillas
  actualizados en ese sentido.

## 0.4.1 — 2026-11-16 · abrir desde el HUD y leer las trece etapas

- **El HUD abre la pestaña correcta.** Usaba `sidebarRight.open(...)` (no existe) y
  `layout.openRightbar(...)` (solo cambia la presentación del asiento), así que el clic bajo
  el compositor no hacía nada. Ahora llama al controlador de navegación,
  `sidebarRight.openTab('spec-landings-pipeline')`, que expande la columna y abre o enfoca la
  pestaña; si el controlador no está o lanza, cae en `toggleExpanded()` y después en
  `openRightbar`. Los servicios se resuelven por `ctx.get(name)` o por propiedad, así que
  funciona con cualquiera de las dos formas del contexto.
- **Se ve cuál etapa es cuál.** La escala del recorrido (vista *Proceso*) y la de cada negocio
  (vista *Negocios*) muestran el id de las trece etapas alineado con su barra o celda, más la
  leyenda de fases del runbook: **A** investigación, **B** diseño, **C** construcción, **D**
  revisión y entrega. Cada barra y cada celda llevan su nombre en el tooltip.
- **Cada negocio dice en qué fase está:** la ficha muestra el nombre de la etapa alcanzada
  («Construcción»), el paso del recorrido («paso 11/13»), el rol que lo tocó, y escrituras y
  decisiones en singular o plural. Un negocio sin etapa dice «sin etapa» en vez de dejar el
  hueco.
- **Pruebas del cliente sin navegador** (`test/panel.test.mjs`, 15 casos): registros de las
  tres ranuras, apertura desde el HUD con las tres variantes de servicio, tolerancia a un
  controlador que lanza, render con y sin actividad sin huecos, escala, capas, leyenda y
  fichas. Los componentes se exportan además de registrarse para poder ejercitarlos sueltos.

## 0.4.0 — 2026-11-16 · visualizador en vivo del pipeline

- **Panel Pipeline en la barra lateral derecha** (`client.js`): pestaña con guía propia y una
  franja de estado sobre el compositor. Tres vistas —**Proceso**, **Negocios**,
  **Decisiones**— con: recorrido R0→R11 en el orden real del pipeline (recon, shortlist,
  fuentes, carta, material, alma, product, dirección, estructura, paquete, construcción,
  revisión, entrega) e intensidad por etapa; pulso de los últimos 30 minutos; roster de
  subagentes con rol, negocio y duración; fichas por negocio con etapa alcanzada, rol, y
  conteo de escrituras y decisiones; feed de actividad; verificaciones con su estado; y
  problemas.
- **Proyección `specLandings`** (`index.js`): pliega el registro durable de la sesión
  (`tool/call`, `tool/result`, turnos y pasos) a ese estado. Clasifica etapa por etapa
  declarada (`--etapa R9`) → script ejecutado (`node …/freeze.mjs`) → ruta escrita → token
  suelto solo en textos cortos; negocio por `negocios/<slug>` o primer argumento de
  `state.mjs`; rol por la descripción del subagente y, si no alcanza, por el prompt; gates por
  script; decisiones por artefacto escrito o aprobación registrada. Un evento ajeno al
  pipeline devuelve el mismo estado (no republica ni se cachea), y feed, roster, negocios y
  llamadas están acotados.
- **Verificación**: `test/projection.test.mjs` (13 pruebas del pliegue, sin Harness) y
  reproducción de una sesión real de 4.797 eventos (35 ms, las trece etapas, diez negocios,
  roster y gates). Registro comprobado en vivo: `conversation.composer.dock`
  (`spec-landings-hud`), `sidebar.right.pane.tab` y `sidebar.right.pane.tab.title`
  (`@local/dsh-spec-landings`).
- `package.json` suma `"."`, `"./client"` y la sección `dsh.client`; el patch inserta la fila
  `spec-landings-pipeline` (opcional: sin ella el preset y la skill siguen igual). Metadatos y
  documento de detalle describen el panel.
- README: ejemplo de `scaffold.mjs` con la ruta del workspace bien escrita.

## 0.3.3 — 2026-11-16 · chequeo de compatibilidad con Impeccable

- `references/impeccable-contract.json`: los 29 puntos que el plugin usa de Impeccable
  (13 archivos de referencia y agentes, 6 encabezados de `new-work.md`, vocabulario del
  finish reviewer, `product-schema 1`, `design.json` schemaVersion 2, 6 comandos del motor
  con sus argumentos) y la versión probada (4.9.1, motor 0.1.24).
- `scripts/impeccable-compat.mjs`: comprueba el contrato contra la instalación; ante un fallo
  dice qué punto se rompió y en qué etapa pega. Probado contra 4.9.1 (29/29), 4.8.0 (29/29)
  y una copia alterada a propósito (3 roturas detectadas, exit 1).
- `preflight.mjs` lo corre siempre (`imp-compat`, bloqueante); `impeccable-sync.mjs` lo corre
  después de actualizar.

## 0.3.2 — 2026-11-16 · una sola Impeccable para todos los harnesses

- `scripts/impeccable-sync.mjs`: fuente única en `~/.agents/skills/impeccable`. Diagnostica y,
  con `--fix`, enlaza las carpetas de skills de cada harness, regenera desde la fuente los
  agentes que Claude Code y opencode guardan aparte (quedaban en versiones viejas aunque la
  skill se actualizara) y desinstala instalaciones paralelas como el plugin
  `impeccable@impeccable` del marketplace de Claude Code. `--update` actualiza la fuente antes.
  Respaldos en `~/.impeccable/backups/`.
- `preflight.mjs` agrega el chequeo `imp-sync` y recomienda `impeccable-sync.mjs --update --fix`.

## 0.3.1 — 2026-11-16 · plugin genérico + versión de Impeccable

- **Sin datos del piloto dentro del plugin.** Se quitaron los nombres de negocios, las rutas
  a sus sitios y la ruta a un proyecto externo. Las referencias de calidad ahora las define
  cada workspace en `docs/pipeline/state/referencias.json` (`examples/golden.md` explica el
  formato; `scaffold.mjs` lo crea vacío). Las decisiones concretas de un usuario viven en
  `calibracion.md` del workspace; `TASTE.md` queda con reglas generales. La regla "la comanda
  es de un negocio" pasa a ser la regla general del portafolio (`mundos.json`).
- **Impeccable: se detecta y se compara la versión.** `preflight.mjs` busca todas las
  instalaciones (`~/.agents/skills`, `~/.claude/skills`, plugins de Claude Code), usa la de
  versión más alta, consulta la última publicada en GitHub (`pbakaus/impeccable`, caché 12 h)
  y avisa si hay una más nueva con el comando para actualizar (`npx impeccable update`).
  `--require-latest` la exige; `--offline` no consulta la red.
- README neutral de harness (antes decía "plugin DSH" y exigía Impeccable 4.8.0).

## 0.3.0 — 2026-11-16 · diseño congelado, motor común, multi-harness

- **Cuatro fases.** A investigación → B **paquete de diseño completo** → congelamiento →
  C construcción → D revisión. Todo el diseño (comps de la landing completa, del catálogo y de
  los estados; copy; sistema de diseño; mapa de material; tarjeta OG) se hace con Impeccable
  antes de escribir el sitio. Quien produce no elige: un revisor fresco elige dirección,
  estructura y aprueba el paquete (`prompts/selector.md` modo `paquete`). Con la aprobación,
  `freeze.mjs` congela el paquete con huellas por archivo; un cambio posterior es enmienda.
- **Constructor distinto del diseñador** (`prompts/constructor.md`). Lo que el paquete no
  define va a `.impeccable/defectos-spec.md` y vuelve al diseñador (mide la solidez del spec).
  `prompts/dueno-negocio.md` → `prompts/disenador-negocio.md`.
- **Modelos por nivel, no por proveedor** (`volumen`, `criterio`, `orquestador`); por defecto
  heredan el modelo del orquestador. Mapeo opcional con `SPEC_LANDINGS_MODELS` o
  `registry.modelos`. Funciona igual en DeepSeek, opencode, DSH o Claude Code.
- **Instagram** (`prompts/instagram.md`): perfil, portadas y fotogramas de historias
  destacadas (carta en historias, plantillas, colores, logos), posts. Sin sesión por defecto y
  en paralelo; la sesión del usuario solo como respaldo cuando no alcanza, con turno exclusivo
  (`session-lock.mjs`) y solo lectura.
- **Reseñas de Google** (`prompts/resenas.md`): platos más mencionados, palabras del público,
  momentos y vitalidad → alma, platos firma y copy.
- **Vitalidad** en el enrich de R1: negocios cerrados o inactivos se descartan antes de
  invertir diseño.
- **Carta como datos**: `menu.json` (schema `references/menu.schema.json`) es la fuente única;
  `menu.mjs` genera `menu.md` y `menu-data.js`. `check-site`/`verify-site` comparan **cada
  precio** contra `menu.json` y exigen cobertura ≥98 % (antes 90 %, inconsistente con la
  rúbrica).
- **Motor común** (`assets/motor/motor.js`): canasta, variantes, precios por confirmar,
  mensaje editable, `wa.me`, enlaces directos, buscador, filtros y persistencia entre páginas,
  conectado por atributos `data-*`, sin estilos. Probado en Chromium (0 errores).
- **Kit de entrega** (`delivery-kit.mjs`): tarjeta OG 1200×630 desde `og.html` del paquete,
  portada 390, video vertical del recorrido (webm vía MediaRecorder de Chromium; mp4 si hay
  ffmpeg) y chequeo de metadatos. Mensaje al dueño con **gancho específico** obligatorio.
- `state.mjs queue` reescrita para las fases nuevas (incluye el ciclo de enmienda: tras un
  `unfreeze` la aprobación anterior del paquete deja de valer). `validate` avisa si diseñador
  y constructor son el mismo agente. `eval.mjs` acepta paquete o comp v0.1.

## 0.2.0 — 2026-11-16 · swarm autónomo

**Objetivo:** producción en volumen con la menor intervención humana posible, sin perder
especificidad por negocio.

- **Modo `autonomous` por defecto.** El humano decide dos veces: alcance al inicio y salida
  al mundo al final (deploy aprobado por lote, cada mensaje uno a uno). Shortlist,
  dirección, estructura y comp los decide un **selector** fresco (`prompts/selector.md`),
  calibrado con las decisiones reales del piloto (`TASTE.md`: el humano aprobó la
  recomendación en 8/8; 6/8 fue la opción del sorteo) y con `calibracion.md` del workspace.
  Casos dudosos se escalan al final sin frenar el lote (`MODES.md` §escalado).
- **Capas del swarm** (`SWARM.md`): fase A con workers `haiku` por unidad (consulta de Maps,
  place, links/PDF, ficha, carta, estilo, acopio); fase B con **un dueño por negocio**
  (`prompts/dueno-negocio.md`, tramos T1–T4, R4→R9); fase C con revisores frescos. Reglas de
  escritura por carpeta y modelos por capa.
- **Nueva etapa R2.5 · alma y estilo** (`ALMA.md`, `prompts/estilo.md`): paleta medida de
  imágenes reales, tipografía, materiales, rol del lugar, ritual, voz, temperatura,
  **reconocibles** y **traiciones** en `alma.json`. Cada dirección debe usar ≥2
  reconocibles; el selector y el revisor de alma juzgan contra esa lista.
- **R7 se parte:** acopio de material en fase A (antes de la dirección) y curaduría en T2.
- **Nuevo worker de fuentes** (`prompts/fuentes.md`): entra a cada link una sola vez y deja
  `fuentes/` + `INDEX.md` para los demás.
- **R10 con re-revisión obligatoria:** un `fix` aplicado sin re-revisión ya no cuenta como
  aprobado (en el piloto 6/7 quedaron en `fix`). Máx. 2 rondas.
- **Scripts nuevos:** `portfolio.mjs` (mundos reservados, `check`/`claim`; reproduce el veto
  de una comanda), `palette.mjs` (colores dominantes vía Chromium), `state.mjs queue`
  (despacho por negocio: capa, tarea, prompt) y `state.mjs review` (rondas).
- **Bugs corregidos:**
  - `build-csv.mjs` filtraba solo direcciones de **Floridablanca** (zona fija en código) y
    reescribía el CSV borrando shortlists previas → ahora fusiona shards, conserva estados y
    acepta `--filtro/--barrios/--zona`.
  - `recon-batch.mjs` escribía un único `places.json` (workers en paralelo se pisaban) →
    `--db` por worker.
  - `state.schema.json`/`state.mjs` no aceptaban `documentado` (el registro del piloto fallaba
    `validate`); los estados ahora salen del schema.
  - `eval.mjs` buscaba el comp en `design-proposal/` en vez de `.impeccable/design-proposal/`
    (7 falsos "falta").
  - `pipeline.json` y plantillas tenían rutas personales (la referencia de construcción, node de
    DSH) → variables `SPEC_LANDINGS_*`.
  - Escritura atómica de JSON de estado; `scrape-page.mjs --out`.
- Workspace: `scaffold.mjs` crea `mundos.json`, `calibracion.md`, `recon/raw/shards`, y el
  registro nuevo arranca en `autonomous`.

## 0.1.2 — 2026-11-16

- **Skill portable a Claude Code y opencode:** `HARNESS.md` con requisitos y uso por harness,
  `install-harness.ps1` (junctions/copia en `~/.agents/skills`, `~/.claude/skills` y
  `~/.config/opencode/skills`) y paquete `dist/spec-landings-portable.zip`.
- Rutas absolutas de la skill neutralizadas (`SPEC_LANDINGS_REFERENCE`, Impeccable en
  `~/.agents/skills`), para que funcione fuera de esta máquina.
- Comando `/spec-landings` para Claude Code y aviso de trigger en `CLAUDE.md`/`AGENTS.md`.

## 0.1.1 — 2026-11-16

- **Impeccable pasa a ser requisito explícito y verificado**: `preflight.mjs` detecta la
  skill/CLI, `envReport` la reporta y el pipeline se detiene si falta. README, SKILL,
  COMMANDS y persona del preset lo declaran.
- Añadido `verify-site.mjs` (index + catálogo; cobertura de carta en el catálogo) para
  eliminar el falso negativo de cobertura del checker de una sola página.

### Hallazgos del simulacro (Floridablanca, 2026-11-16)

- `loadPlaywright` ahora busca `tools/pwcheck` y `node_modules` en el workspace y en sus
  ancestros (antes un workspace hijo no encontraba el playwright del repo padre).
- `scaffold.mjs` ya no crea un `tools/pwcheck` vacío que parecía válido; avisa si falta
  playwright y sugiere `SPEC_LANDINGS_PLAYWRIGHT`.
- `MATERIAL.md` documenta el caso sin conversores de imagen (SVG propio o pendiente).

- Añadido modo **`express`** para mini pruebas/validación: 3–5 candidatos, 1 negocio, hasta
  comp; no sustituye una corrida de entrega.
- Preflight: workspace/registro ya no son hard-fail (avisan antes del scaffold); la búsqueda
  de `playwright-core` sube por los directorios padre.

- **Presupuesto de recon:** si el usuario no pide una zona completa, R0 se limita a 3–5
  candidatos y valida antes de seguir (hallazgo del simulacro: un agente con una instrucción
  simple scrapeó ~100 fichas sin frenar).

## 0.1.1 · hallazgos del simulacro Floridablanca (2026-11-16)

Corrida de un agente fresco con una instrucción mínima ("corré el plugin en Floridablanca").
Llegó de R0 a R6 con artefactos canónicos; el veredicto fue "proceso sí, herramienta no
todavía". Correcciones aplicadas:

- **R0 ejecutable:** toolkit `scripts/recon/` (Maps batch, build-csv, csv-metrics, scrape-page,
  maps-hours, mark-shortlist, download-material) copiado y portabilizado; R0 ya no depende de
  un snippet de JS desactualizado.
- **A1/A2 realistas:** contactabilidad cruda ≥70% (shortlist 100%), filtro de categorías
  (fuera condominios/parques/CC/tiendas), presupuesto de 3–5 candidatos si el usuario no pidió
  la zona completa.
- **`surface-brief write`** documentado con sus 2 argumentos (`<target> <body-file>`).
- **Impeccable 4.8.0 / code-led:** REVIEW.md aclara que los comps de R8 son HTML propios y se
  pasan como `critique-reference`; no se esperan mocks/build-state/comp-diff.
- **`eval.mjs`**: falla si un gate quedó `no-pasa` y el negocio avanzó, y si en `autonomous`
  faltan aprobaciones de dirección/estructura.
- **`scaffold.mjs`** crea `docs/direcciones-elegidas.md`; **`state.mjs`** suma
  `approve`, `block`, `unblock`.
- **`check-wireframes.mjs --menu`**: cobertura de carta en wireframes.
- **`gallery.mjs --wireframes`**: incluye negocios con wireframes.
- **`structure-fingerprint.mjs`**: detecta opciones demasiado parecidas (set + secuencia).
- **Reglas nuevas:** fuente canónica de precios (local vs domicilio), multi-sede, links de
  material vivos, copy de plataformas no es identidad.

- **`capture-review.mjs`**: evidencia canónica R10 (landing vs catálogo, scroll-through para
  lazy/reveal, stitching en canvas para páginas >16000 px). Hallazgo del batch de revisión:
  los builders guardaban el catálogo como `review/mobile.png` y el finish reviewer recibía
  evidencia inválida.

## 0.1.0 — 2026-11-16

Primera versión empaquetada del pipeline como bundle de DSH.

### Añadido
- Preset **Spec Landings** (orquestador con fs, shell, web, subagentes, workflow, skills).
- Skill `spec-landings` con el runbook completo: `PIPELINE.md`, `RUBRIC.md`,
  `ANTI-PATTERNS.md`, `ROLES.md`, `MATERIAL.md`, `REVIEW.md`, `DELIVERY.md`, `MODES.md`,
  `EVALS.md`, `COMMANDS.md`, schema de estado y 10 plantillas.
- Prompts por rol para subagentes (recon, ficha, carta, estructura, director de arte,
  constructor, revisor de alma, finish reviewer, documenter, entrega, material).
- Scripts: `scaffold.mjs`, `state.mjs`, `eval.mjs`, `gallery.mjs`, `verify-site.mjs`
  (index + catálogo, cobertura de carta en el catálogo), `check-site.mjs`,
  `check-wireframes.mjs` (con resolución portable de playwright/Chromium).
- Metadatos de display (locale en/es, icono y documento de detalle).

### Base
- Runbook v2 del repo `docs/pipeline/` (2026-11-16), con la lección de los 8 builds
  fallidos y el piloto aprobado.
- Estándar de calidad: el piloto aprobado y un proyecto externo de referencia.

### Pendiente para 0.2
- Presets por rol (art director, builder, reviewers) además del orquestador.
- Evals ejecutables con casos dorados y comparación ciega contra el piloto.
- Sincronización automática entre `docs/pipeline/` del repo y las referencias del plugin.
- Comandos de UI (`/spec ...`) si DSH los expone para el perfil.
