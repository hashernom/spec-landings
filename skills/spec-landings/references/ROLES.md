# Roles del pipeline

Un agente puede cubrir varios roles, pero **ningún rol revisa su propia construcción**.
Cada rol tiene entradas, salidas, límites y evidencia. Los roles que exigen juicio de diseño
no se delegan a agentes sin el skill Impeccable cargado.

## Mapa rápido (fases del swarm, ver `SWARM.md`)

| Fase | Roles | Nivel de modelo | Cuántos |
|---|---|---|---|
| Orquestador | R-ORQ | sesión | 1 |
| A · Investigación | R-RECON (W-MAPS, W-ENRICH con vitalidad), R-FUENTES, R-INSTAGRAM, R-RESENAS, R-FICHA, R-CARTA, R-MATERIAL (acopio), R-ESTILO | `volumen` | 1 por unidad, 4–8 en paralelo |
| B · Paquete de diseño | R-DISENADOR (absorbe R-PROD, R-ESTRUCTURA, R-MATERIAL curaduría, R-ARTE) | `criterio` | 1 por negocio |
| C · Construcción | R-BUILD (constructor, **distinto del diseñador**) | `criterio` | 1 por negocio |
| D · Revisión | R-SELECTOR, R-REV-DISENO, R-FINISH, R-DOC | `criterio` | 1 por gate, siempre fresco |
| Humano | alcance al inicio; deploy por lote; envío uno a uno | — | — |

Los niveles se resuelven a un modelo concreto según el harness (`SWARM.md` §0); por defecto
todos heredan el modelo del orquestador. La independencia de los revisores viene del contexto
limpio, no de usar otro modelo.

## R-ORQ · Orquestador (lead)
- **Hace:** dueño del estado (`registry.json`), lanza agentes, aplica gates, coordina
  checkpoints humanos, revisa evidencia, arma galería y entrega.
- **No hace:** diseñar ni construir el sitio de un negocio (salvo excepción explícita del usuario).
- **Salida:** decisiones registradas, estado actualizado, reporte al usuario.
- **Regla:** no avanza una etapa sin gate en verde; no suaviza veredictos de revisores.

## R-RECON · Reconocimiento
- **Entradas:** zona + tipo.
- **Salidas:** filas en `recon/candidatos.csv`, clasificación `tipo_web`, deduplicación.
- **Herramientas:** Google Maps (vista limitada), capturas, JS de extracción (PIPELINE §R0).
- **Gate:** RUBRIC A1.

## R-FUENTES · Lector de links (worker)
- **Entradas:** links del negocio (Maps, linktree, IG bio, Cluvi, ola.click, Drive, PDF).
- **Salidas:** `negocios/<slug>/fuentes/` (PDF, capturas, HTML renderizado, imágenes de la
  plataforma) + `fuentes/INDEX.md`.
- **Herramientas:** `scripts/recon/scrape-page.mjs`, descargas directas, `download-material.mjs`.
- **Regla:** no inicia sesión, no resuelve captchas; lo que no abre queda `pendiente` con el
  código HTTP. Prompt: `prompts/fuentes.md`.

## R-ESTILO · Reconocimiento visual y alma (worker)
- **Entradas:** `ficha.md`, `fuentes/`, `menu.md`.
- **Salidas:** `alma.md` + `alma.json` (paleta medida, tipografía, materiales, rol, ritual,
  voz, temperatura, reconocibles, traiciones, huecos).
- **Herramientas:** `scripts/palette.mjs`, lectura de imágenes.
- **Gate:** RUBRIC A3.5. Prompt: `prompts/estilo.md`.

## R-INSTAGRAM · Instagram (worker)
- **Entradas:** cuenta del negocio.
- **Salidas:** `fuentes/instagram/` (sin sesión) o `fuentes/instagram-sesion/` (respaldo):
  perfil, portadas y fotogramas de destacadas, posts, `INDEX.md`.
- **Regla:** sin sesión por defecto; la sesión del usuario solo si no alcanza, con turno
  exclusivo (`session-lock.mjs`) y solo lectura. Prompt: `prompts/instagram.md`.

## R-RESENAS · Reseñas (worker)
- **Entradas:** ficha de Maps.
- **Salidas:** `resenas.md` (platos más mencionados, palabras del público, momentos, quejas,
  vitalidad). Sin autores; no son testimonios. Prompt: `prompts/resenas.md`.

## R-DISENADOR · Diseñador del negocio (fase B)
- **Entradas:** todo lo de la fase A del negocio + decisiones del selector.
- **Salidas:** por tramos: T1 PRODUCT + 3 direcciones; T2 contrato + 3 estructuras; T3
  paquete de diseño completo (`.impeccable/design-package/`); enmiendas.
- **Regla:** produce, no elige; no construye el sitio; escribe en `negocios/<slug>/` hasta el
  congelamiento. Prompt: `prompts/disenador-negocio.md`.

## R-SELECTOR · Selector de decisiones (fase C)
- **Entradas:** opciones del dueño, `alma.json`, `TASTE.md` + `calibracion.md`, rúbrica,
  señal de parecidos de la ola (orientativa), capturas.
- **Salidas:** `decision-{shortlist,direccion,estructura,comp}.md` con puntajes, parecidos y
  elección.
- **Regla:** fresco en cada decisión; no diseña ni corrige; si nada pasa, lo dice y el
  negocio vuelve al dueño o se escala. Prompt: `prompts/selector.md`.

## R-FICHA · Investigador
- **Entradas:** candidato de la shortlist.
- **Salidas:** `negocios/<slug>/ficha.md` con alma, identidad, contacto, Maps, IG, material.
- **Regla:** verificar IG contra Maps; ninguna cifra sin fuente; dudas marcadas.
- **Gate:** RUBRIC A3.

## R-CARTA · Extractor de carta
- **Entradas:** PDF/catálogo/linktree del negocio.
- **Salidas:** `menu.md` completo (categorías, platos, precios, descripciones, operativos).
- **Regla:** transcripción fiel; 100% de cobertura; PDFs a `fuentes/` con permiso.
- **Gate:** RUBRIC A4.

## R-PROD · Producto y dirección (Impeccable)
- **Entradas:** ficha + menu + PRODUCT.
- **Salidas:** `PRODUCT.md` (init), `direcciones.md`, `contrato-borrador.md`, `plan-landing.md`,
  surface brief cuando el usuario elige.
- **Herramientas:** `impeccable context`, `reference/new-work.md §3`, `new-work-world.md`, `mode-persuade.md`,
  `concept-seed --scope direction`.
- **No hace:** construir ni servir la decision page sin usuario.
- **Gate:** RUBRIC A5/A6.

## R-ESTRUCTURA · Estructura / wireframes
- **Entradas:** contrato vigente + PRODUCT + menu + plan.
- **Salidas:** `wireframes/opcion-1..3.html`, `index.html` comparador, `veredictos-wireframes.md`.
- **Herramientas:** `impeccable context --target site/index.html`, `concept-seed --scope surface`,
  `check.mjs`.
- **Gate:** RUBRIC C.

## R-MATERIAL · Productor de material
- **Entradas:** fuentes del negocio (PDF, catálogo, Drive, IG autorizado).
- **Salidas:** `_material/{fotos,pliegos,arte,texturas}/` + `MANIFEST.md` con procedencia.
- **Herramientas:** scripts de extracción (PyMuPDF, descargas, recortes, webp), contact sheets.
- **Reglas:** real > ilustración propia > stock autorizado etiquetado > pendiente rotulado.
  Cada raster con origen y fecha; nada sin fuente.
- **Gate:** RUBRIC (R7 en PIPELINE) + inventario aprobado.

## R-ARTE · Director de arte (global o por negocio)
- **Entradas:** contrato vigente + estructura elegida + `_material/` + alma.
- **Salidas (legacy; en el swarm lo hace R-DISENADOR en el paquete):** `design-proposal/comp-390.html`, `comp-1440.html`, `spec.md`, capturas;
  global `resumen.md`, `contact-sheet.png`, `colisiones.md`.
- **Herramientas:** Impeccable (context, new-work §6–7, craft-floor, polish/animate), navegador
  local para capturas, referencias del workspace y `SPEC_LANDINGS_REFERENCE`.
- **No hace:** construir producción; cambiar la dirección sin enmienda aprobada.
- **Gate:** RUBRIC D.

## R-BUILD · Constructor (fase C, distinto del diseñador)
- **Entradas:** paquete congelado + `menu.json` + `_material/` + contrato + motor común.
- **Salidas:** `site/index.html`, `site/catalogo.html`, `assets/…`.
- **Herramientas:** `verify-site.mjs` (index + catálogo), detector, `capture-review.mjs`, `fidelidad.mjs`, `movimiento.mjs`; arquitectura de las referencias del workspace.
- **No hace:** reinterpretar el diseño, inventar datos, tocar el paquete, publicar. Lo que el
  paquete no define va a `.impeccable/defectos-spec.md`.
- **Gate:** RUBRIC B; luego revisión.

## R-REV-DISENO · Revisor de diseño (alma)
- **Entradas:** comp aprobado, build, capturas, contrato, alma (ficha/PRODUCT/menu).
- **Salidas:** veredicto por negocio (`aprobado | fix | rehacer`), fixes materiales (máx. 8),
  "keep" y verificación de que el build implementa el comp.
- **Regla:** contexto fresco, sin historial del constructor; evidencia visual obligatoria.
- **Gate:** RUBRIC E1.

## R-FINISH · Finish reviewer (Impeccable)
- **Entradas:** packet de `REVIEW.md` (capturas, contrato, PRODUCT, craft floor, detector,
  referencia de composición), build.
- **Salidas:** `disposition: ship | fix | rebuild | recapture` + secciones del agente
  `impeccable_finish_reviewer`.
- **Regla:** sin navegador; juzga evidencia; su palabra no se suaviza.
- **Gate:** RUBRIC E2.

## R-MOTION · Motion reviewer (Impeccable)
- **Entradas:** tesis y plan (`movimiento.json`), capturas normal/reducido, reglas de `sistema.md`, craft floor.
- **Salidas:** `disposition: ship | fix | recapture` + secciones del agente
  `impeccable_motion_reviewer` → `revision-movimiento.md`.
- **Regla:** sin navegador; no aplica si el paquete no define interacción animada.
- **Gate:** RUBRIC E3.

## R-DOC · Documenter
- **Entradas:** build aprobado, contrato, PRODUCT.
- **Salidas:** `DESIGN.md` (frontmatter tokens + secciones canónicas) y
  `.impeccable/design.json` (schemaVersion 2).
- **Regla:** tokens reales del build; no inventar sistema.
- **Gate:** RUBRIC F.

## R-ENTREGA · Entrega y venta
- **Entradas:** sitio aprobado + documentado.
- **Salidas:** deploy en subdominio verificado, galería, mensaje de WhatsApp al dueño
  (plantilla), estado del lead actualizado.
- **Regla:** mensaje aprobado por el usuario antes de enviar; Ley 1581; opción de no volver
  a escribir; nunca enviar sin permiso.
- **Gate:** RUBRIC F.

---

## Reglas de convivencia entre roles

1. **Un escritor por carpeta:** un solo agente escribe `site/`; otro escribe
   `design-proposal/`; nadie escribe en la carpeta de otro sin pedirlo.
2. **Independencia de revisión:** el revisor no es el constructor ni comparte su hilo.
3. **Evidencia:** cada entrega incluye rutas de artefactos y capturas; sin evidencia no hay gate.
4. **Estado:** cada transición se registra en `registry.json` con fecha y aprobador.
5. **Checkpoints:** según `MODES.md`. En `autonomous` el selector decide R1/R5/R6/R8 y el
   humano solo fija el alcance y aprueba deploy (por lote) y envíos (uno a uno).
