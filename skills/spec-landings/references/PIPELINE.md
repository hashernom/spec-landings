# PIPELINE v2 · Landings "spec" para restaurantes

Runbook canónico y reutilizable. Cualquier agente o persona que siga este documento debe
poder producir una landing al nivel de las referencias del workspace sin depender de la
memoria de la sesión anterior.

- Contexto de negocio: `docs/pipeline-design.md` y `docs/pipeline/BUSINESS.md` (si existe).
- Estado actual de cada negocio: `docs/pipeline/state/registry.json`.
- Rúbrica medible: `docs/pipeline/RUBRIC.md`.
- Lo que nunca se hace: `docs/pipeline/ANTI-PATTERNS.md`.
- Referencia de calidad: las referencias del workspace (`docs/pipeline/state/referencias.json`, ver `examples/golden.md`) y `SPEC_LANDINGS_REFERENCE` si existe.
- Reparto del trabajo (workers, dueño por negocio, revisores): `SWARM.md`.
- Quién decide cada checkpoint según el modo: `MODES.md` (default `autonomous`).
- Alma y reconocimiento visual: `ALMA.md`. Calibración de gusto: `TASTE.md`.

## 0. Principios

1. **Objetivo:** restaurantes y gastrobares SIN web propia, con buena marca en Instagram →
   landing estática personalizada con CTA a WhatsApp → se le ofrece al dueño, ya hecha, por un precio que fija el usuario.
2. **Fuera de alcance:** discotecas y bares de rumba comunes (salvo 2–3 grandes); negocios
   con web propia funcional; grupos con web corporativa (se aparcan como lead de grupo).
3. **Todo el diseño pasa por el plugin Impeccable.** Obligatorio en dirección, craft y
   revisión de acabado.
4. **Nunca inventar** platos, precios, testimonios, premios ni cifras. Solo se citan el
   rating y el número de reseñas de Google Maps que estén en los archivos.
5. **Material real antes que código.** Sin fotos/ilustraciones/material no se diseña ni se
   construye. Lo que falte se rotula "(pendiente del dueño)" y se lista.
5b. **Diseño completo antes que código.** Todo el diseño (comps de landing, catálogo y
   estados, copy, sistema, OG) se decide en la fase B con Impeccable, lo revisa un agente
   fresco y se **congela**; recién entonces otro agente construye.
5c. **La carta es datos.** `menu.json` es la única fuente; el sitio la consume y el checker
   compara cada precio.
6. **La landing vende y el catálogo organiza.** Landing ≈5-6 pantallas; la carta completa
   vive en una página aparte.
7. **El pedido es una conversación, no un carrito:** WhatsApp con mensaje editable.
8. **Autonomía con evidencia:** los checkpoints de diseño los resuelve un selector
   independiente calibrado con reglas de gusto (`MODES.md`, `TASTE.md`, `calibracion.md`); el humano fija el
   alcance al inicio y aprueba publicar y contactar al final.
9. **Un solo gate no basta:** función (checker) + alma (revisor de diseño) + craft
   (finish reviewer) + movimiento (motion reviewer, si hay interacción animada). Todas o no se
   publica.
10. **Estado explícito:** cada negocio vive en `registry.json` con su etapa y bloqueos.
   La memoria del agente no es fuente de verdad.

## 1. Mapa de etapas

| # | Etapa | Artefacto principal | Gate | Fase · quién (ver `SWARM.md`) | Decide (autonomous) |
|---|---|---|---|---|---|
| R0 | Recon por zona | `recon/raw/shards/*` → `recon/candidatos.csv` | A1 | A · W-MAPS | orquestador (gate) |
| R1 | Vitalidad + shortlist | `recon/raw/enrich/*` → `recon/decision-shortlist.md` | A2 | A · W-ENRICH → revisor | selector |
| R2 | Fuentes, Instagram, reseñas, ficha | `fuentes/`, `fuentes/instagram/`, `resenas.md`, `ficha.md` | A3 | A · W-FUENTES / W-INSTAGRAM / W-RESENAS / W-FICHA | orquestador (gate) |
| R3 | Carta como datos | `menu.json` (+ `menu.md` generado) | A4 | A · W-CARTA | orquestador (gate) |
| R7a | Acopio de material | `_material/` en bruto + `MANIFEST.md` | MATERIAL | A · W-MATERIAL | orquestador (gate) |
| R2.5 | Alma y estilo | `alma.json` + `alma.md` | A3.5 | A · W-ESTILO | orquestador (gate) |
| R4 | Product truth | `PRODUCT.md` | A5 | B · diseñador T1 | autocheck + orquestador |
| R5 | Dirección | `direcciones.md` → `decision-direccion.md` → `contrato-final.md` | A6 | B · diseñador T1/T2 + revisor | selector + portafolio |
| R6 | Estructura | `wireframes/` → `decision-estructura.md` | C | B · diseñador T2 + revisor | selector |
| R7b + R8 | Paquete de diseño completo | `.impeccable/design-package/` (comps, estados, copy, sistema, mapa de material, OG) → `decision-paquete.md` → `FREEZE.json` | D + CONGELAMIENTO | B · diseñador T3 + revisores | selector modo `paquete` + revisor de alma |
| R9 | Construcción | `site/` (motor común + `menu-data.js`) | B | C · constructor (≠ diseñador) | verify-site + freeze check |
| R10 | Revisión | `revision-diseno.md`, `revision-acabado.md` | E | D · revisores frescos | revisores |
| R11 | Documentación y entrega | `DESIGN.md`, `design.json`, galería, `entrega/` (OG, video, mensaje), `deploy.url` (`*.pages.dev`) | F | documenter + orquestador | humano: sí al deploy por lote (lo ejecuta `deploy-pages`), envío uno a uno |

**Orden.** La fase A corre en paralelo entre negocios. Dentro de un negocio: fuentes +
Instagram + reseñas → ficha + carta + acopio → alma. La fase B empieza cuando A2–A4,
A3.5 y el inventario de material están en verde. **Todo el diseño se decide en la fase B y
se congela; la construcción empieza solo con el paquete congelado** y la hace otro agente.

Ninguna etapa avanza si el gate de la anterior no está en verde. El estado se registra en
`state/registry.json`. `state.mjs queue` dice la próxima tarea de cada negocio.

## 2. Detalle por etapa

### R0 · Recon por zona

**Entrada:** zona(s) y tipo ("restaurantes Cabecera del Llano, Bucaramanga").
**Salida:** filas en `recon/candidatos.csv` (acumulativo entre olas).

1. **Swarm:** el orquestador parte la zona en consultas (`"restaurantes <barrio>"`,
   `"<barrio> gastrobar"`, `"comida <tipo> <barrio>"`…) y lanza un W-MAPS por consulta, cada
   uno con su shard:
   `recon-batch.mjs --queries "<q>" --max <n> --db recon/raw/shards/<ola>-NN.json`.
2. Al terminar la ola, el orquestador fusiona: `build-csv.mjs --filtro "<municipio>"
   --barrios "<b1|b2|…>"` (conserva estados previos) y mide con `csv-metrics.mjs`.
3. **Fallback manual:** Maps sin login; scrollea el feed y extrae `a.hfpxzc`; el `place_id`
   es el segmento `19s<ChIJ…>`. Para la ficha, navega al place, espera 3–4 s y toma captura;
   extrae del DOM sin anclas fijas (el DOM de Maps cambia).
4. Clasifica `tipo_web`: `ninguna`, `linktree`, `solo-instagram`, `menu-plataforma`
   (Cluvi/ola.click/veci.pro/stacks.menu), `whatsapp`, `wix-gratis`, `mini-sitio-reservas`,
   `web-propia` (→ descartar). Filtra ruido (condominios, parques, CC, tiendas).

Columnas: `id,nombre,categoria,zona,direccion,rating,resenas,web_en_maps,tipo_web,telefono,instagram,correo,puntaje_prelim,estado,notas`.

**Presupuesto (obligatorio):** el alcance lo fija el humano al inicio (zonas + tope). Sin tope
explícito, **3–5 candidatos** (`express`). Dentro del tope no se vuelve a preguntar.

**Gate A1:** CSV parseable, sin duplicados, con `tipo_web` y estado; fuente/fecha en `notas`;
≥90 % restaurantes/gastrobares/cafés; ≥70 % con teléfono o Instagram.

### R1 · Vitalidad y shortlist

1. **W-ENRICH por candidato** con puntaje preliminar ≥5 (`prompts/recon.md` §enrich):
   - **vitalidad** primero (barato y decisivo): aviso de cierre en Maps, fecha de la última
     reseña y del último post de Instagram, reseñas del último mes → `activo | dudoso |
     inactivo`;
   - identidad: cuenta de IG correcta (cruzada con Maps), logo/fotos propias, destacadas tipo
     Menú/Carta, catálogo publicado, potencial visual.
2. Puntaje 0–10: sin web 3 · IG con identidad 2 · catálogo publicado 1 · contacto directo 2 ·
   tracción (≥100 reseñas y ≥4.3) 1 · potencial visual 1. Banderas que bajan prioridad:
   proveedor web activo, varias sedes o grupo con agencia, ticket bajo, sin material.
3. El selector arma la shortlist.

**Gate A2:** `inactivo` descartado; `dudoso` solo si sobra cupo y con razón; puntaje ≥7;
100 % contactable; razón de descarte para el resto; dentro del tope. Si nadie llega a 7, se
amplía dentro del tope y, si no alcanza, los mejores ≥6 con excepción escrita. Registro:
`state.mjs approve --tipo shortlist`.

### R2 · Fuentes, Instagram, reseñas y ficha

En paralelo, para cada negocio:

- **W-FUENTES** (`prompts/fuentes.md`): entra una vez a cada link público (linktree, PDF,
  Drive, Cluvi, ola.click, web de plataforma) y deja `fuentes/` + `fuentes/INDEX.md`.
- **W-INSTAGRAM** (`prompts/instagram.md`): perfil, destacadas (portadas y cada fotograma),
  9–12 posts, **sin sesión**. Si no alcanza (criterios en `SWARM.md` §5), usa la sesión del
  usuario con **turno exclusivo** (`session-lock.mjs`) y solo lectura.
- **W-RESENAS** (`prompts/resenas.md`): 50–100 reseñas recientes de Maps → platos más
  mencionados, palabras del público, momentos, quejas y vitalidad, en `resenas.md`.

Después, **W-FICHA** (`prompts/ficha.md`) escribe `ficha.md` sobre todo lo anterior.

**Gate A3:** ficha completa; IG cruzado con Maps (error real visto: una cuenta homónima de otra ciudad); ninguna cifra
sin fuente; `fuentes/INDEX.md`, `fuentes/instagram/INDEX.md` y `resenas.md` presentes (o su
hueco declarado).

### R2.1 · Reglas de fuentes (aplican a R2, R3 y R7)

- **Fuente canónica de precios:** carta del local > catálogo propio > historias destacadas
  (con fecha) > plataformas de domicilio. No se mezclan precios de dos fuentes; las
  diferencias se anotan.
- **Multi-sede:** se registra la bandera y se elige **una sede foco**.
- **Links:** verificar que respondan antes de usarlos; si no, pendientes.
- **Copy de plataformas** (DiDi/Rappi/Cluvi) no es identidad de marca.
- **Reseñas:** evidencia de qué destacar y de la voz del público; no se publican como
  testimonios con nombre.

### R3 · Carta como datos (menu.json)

**Salida:** `menu.json` (schema `references/menu.schema.json`) como **única fuente** de la
carta; `menu.md` se genera con `menu.mjs md` y el sitio la consume como
`assets/js/menu-data.js` (`menu.mjs js`). Nadie copia precios a mano.

Reglas: transcripción fiel (erratas tal cual); precios COP enteros; `null` + nota si la fuente
no trae precio; variantes en `precios[]`; vigencia y fuentes declaradas; `firma: true` para
los platos que la carta destaca o que más mencionan las reseñas.

**Gate A4:** `menu.mjs validate` OK; 100 % de categorías y platos del original; conteo
declarado = conteo real; vigencia anotada.

### R7a · Acopio de material

W-MATERIAL (`prompts/material.md`) descarga, extrae e inventaría el material real en
`_material/` + `MANIFEST.md` en cuanto existen las fuentes. Recetas en `MATERIAL.md`. Real
del negocio > ilustración propia > stock autorizado (`alcance.stockAutorizado`) y etiquetado
> hueco rotulado. Fotos de Instagram en el sitio solo si la corrida lo autoriza
(`alcance.fotosInstagram`).

**Gate MATERIAL (inventario):** cada archivo con tipo, origen, fecha y estado; huecos listados.

### R2.5 · Alma y estilo

W-ESTILO (`prompts/estilo.md`), procedimiento y gate en `ALMA.md`. Lee fuentes, Instagram
(incluidas destacadas y plantillas de historias), reseñas y carta; mide la paleta real con
`palette.mjs`; describe tipografía, materiales, rol del lugar, ritual, voz, temperatura,
**reconocibles** y **traiciones**. Si queda con `confianza: baja`, el orquestador manda
W-INSTAGRAM por la ruta con sesión y repite esta etapa.

**Gate A3.5:** ver `ALMA.md` §4.

### R4 · Product truth (PRODUCT.md)

Diseñador, tramo T1. Con `reference/init.md` de Impeccable, schema 1: platform, stack, users, purpose,
positioning, operating context, capabilities/constraints, brand commitments, evidence,
principles y accessibility. Lo inferido va marcado *(inferido)*.

**Gate A5:** schema válido; evidencia enlazada a ficha/menu/alma/reseñas; sin claims inventados.

### R5 · Dirección visual

**Diseñador, T1** (`prompts/disenador-negocio.md`): `impeccable context`; `new-work.md` §3,
`new-work-world.md` y `mode-persuade.md`; 7 candidatos atados a ≥2 **reconocibles** de `alma.json` y sin
**traiciones**; `concept-seed --scope direction --mode persuade`; retadores; `direcciones.md`
con 3 opciones (A sorteo, B pick, C competitiva) + contratos borrador + `plan-landing.md` +
una línea `objeto · mundo · paleta · gesto` por opción.

**Decisión:** el orquestador corre `portfolio.mjs check --lote <ola>` (señal orientativa: marca si una
opción quedaría con el mismo objeto o gesto que otro negocio de la misma ola; nunca veta); el selector (modo `direccion`) puntúa con `ALMA` + `TASTE` y escribe
`decision-direccion.md`; el orquestador registra (`approve --tipo direccion`), reserva el
mundo en el portafolio de la ola (`portfolio.mjs claim --lote <ola>`) y lo anota en `docs/direcciones-elegidas.md`. En
`hybrid`/`assisted` elige el humano sobre esa misma página.

**Diseñador, T2:** `contrato-final.md` de la opción elegida + surface brief
(`impeccable surface-brief write site/index.html .impeccable/surface-brief-body.md`).
Un cambio de mundo posterior se escribe como **enmienda** (contrato + surface brief +
`mundos.json`) antes de seguir diseñando.

**Gate A6:** contrato con 6 bloques y `seed:` de 16 hex; surface brief; convergencia
verificada; decisión registrada con evidencia.

### R6 · Estructura (wireframes)

**Diseñador, T2:** `impeccable context --target site/index.html` → 5–7 estructuras →
`concept-seed --scope surface --mode persuade` → 3 sorteadas → `wireframes/opcion-1..3.html`
+ `index.html` comparador (iframes 390×844), con carta real y WhatsApp real. Cambian
estructura (orden, presentación de la carta, lugar del pedido, navegación), no piel.

**Decisión:** el selector (modo `estructura`) puntúa marca · negocio · software · experiencia
y escribe `decision-estructura.md` (puede ordenar un híbrido explícito).

**Gate C:** 3 opciones + comparador; `check-wireframes` ok; carta completa;
`structure-fingerprint` < 0.75 entre pares; decisión registrada.

### R7b + R8 · Paquete de diseño completo y congelamiento

**Diseñador, T3.** Todo el diseño que el constructor necesita, en
`.impeccable/design-package/` (plantilla `templates/design-package.md`):

| Archivo | Qué define |
|---|---|
| `material-map.md` | cada slot del diseño → archivo curado (recorte, tamaño, webp), alt; huecos rotulados (R7b) |
| `sistema.md` | tokens (color con roles y contraste AA, tipografía con escala fluida y fallback, espaciado, radios, bordes/sombras del mundo), componentes con estados, iconografía, movimiento y su versión reduced-motion; compatible con `DESIGN.md` |
| `copy.md` | todos los textos finales en la voz del negocio: secciones, botones, microcopy de canasta/mensaje/vacíos/errores, alt, title, meta y OG, saludo y cierre del WhatsApp |
| `comp-landing.html` | **la landing completa**, todas las secciones, 390 → 1440, con material real, tokens y copy final |
| `comp-catalogo.html` | el catálogo completo, con navegación, buscador y filtros |
| `estados.html` | canasta vacía/llena, mensaje armado y editado, filtro, búsqueda vacía, plato por confirmar, foco de teclado, menú móvil, reduced-motion del momento firma |
| `og.html` | tarjeta de vista previa 1200×630 (lo primero que ve el dueño en WhatsApp) |
| `spec.md` | encaje, mundo, estructura sección por sección, interacción firma, motion, responsive, estados, accesibilidad, por confirmar, riesgos, índice del paquete |
| `capturas/` | cada comp y estado a 390 y 1440 |

El primer viewport es una escena del mundo con material real (nada de "título + caja vacía").
`freeze.mjs status --slug <slug>` dice qué falta.

**Revisión integral (revisores frescos):** selector modo `paquete` (completitud: ¿se puede
construir sin decidir nada?; calidad RUBRIC §D; OG legible a 300 px; portafolio) + revisor de
alma. Resultado en `decision-paquete.md`: `Aprobado` | `Aprobado con fixes` | `Rechazado`.

**Congelamiento:** con `Aprobado` (o fixes menores aplicados), el orquestador registra
`approve --tipo paquete` y corre `freeze.mjs freeze --slug <slug> --por revisor`. Desde ahí
el paquete no se toca sin enmienda (`freeze.mjs unfreeze --motivo …` → diseñador → nueva
revisión integral → nuevo congelamiento).

**Gate D + CONGELAMIENTO:** RUBRIC §D (≥4 por eje, ≥18/25, binarios) + paquete completo
(`freeze.mjs status` sin faltantes) + `FREEZE.json` activo.

En lotes, después de cada ola de paquetes el orquestador arma un contact sheet
(`gallery.mjs`) y `docs/pipeline/colisiones.md`; las colisiones vuelven como fixes.

### R9 · Construcción

**Constructor** (`prompts/constructor.md`), **distinto del diseñador**. Entrada: paquete
congelado (`freeze.mjs check` en `ok`), `menu.json`, `_material/`, contrato.

- `site/index.html` + `site/catalogo.html` + `assets/{css,js,fonts,media,brand}`; vanilla.
- Tokens, tipografía y textos **exactamente** del paquete (`sistema.md`, `copy.md`).
- Carta desde datos: `menu.mjs js menu.json --out site/assets/js/menu-data.js`.
- **Motor común** (`assets/motor/motor.js`): canasta, mensaje editable, `wa.me`, buscador y
  filtros por atributos `data-*`; sin estilos propios, toda la piel es del negocio.
- Metadatos (title, description, OG, favicon, theme-color) desde el paquete.
- Accesibilidad: semántica, foco, teclado, Esc, reduced-motion, contraste AA.
- **Defectos del spec:** lo que el paquete no define no se inventa; se anota en
  `.impeccable/defectos-spec.md` (`- [ ] …`) y el negocio vuelve al diseñador por enmienda.

**Gate B (RUBRIC §B):** `verify-site` `ok` en index y catálogo (cobertura ≥98 % en el
catálogo y **precios idénticos a `menu.json`**); `freeze.mjs check` en `ok`; sin defectos del
spec abiertos; capturas válidas; detector triado; fidelidad al paquete medida (`fidelidad.mjs`) y
interacciones capturadas (`movimiento.mjs`).

### R10 · Revisión

Revisores frescos, contra el **paquete congelado**:
1. **Revisor de alma** (`prompts/revisor-diseno.md`): fidelidad al paquete por elemento,
   reconocibles presentes y traiciones ausentes, material; `aprobado | fix | rehacer`.
2. **Finish reviewer de Impeccable** (`prompts/finish-reviewer.md`): `ship | fix | rebuild |
   recapture` sobre capturas, contrato, craft floor y detector.
3. **Motion reviewer de Impeccable** (`prompts/motion-reviewer.md`): `ship | fix | recapture` sobre
   las capturas de `movimiento.mjs`; `no-aplica` si el paquete no define interacción animada.

El constructor aplica los fixes de todos en un lote, recaptura (`capture-review.mjs`,
`fidelidad.mjs`, `movimiento.mjs`) y vuelven los revisores (frescos otra vez). Registro por ronda con `state.mjs review`.
Máximo 2 rondas; a la tercera se escala.

**Gate E:** `aprobado` + `ship` + movimiento `ship` o `no-aplica` en la misma ronda; sin fixes materiales abiertos; evidencia
válida.

### R11 · Documentación y entrega

- `DESIGN.md` + `.impeccable/design.json` (documenter de Impeccable, scan del sitio real).
- Galería del lote (`gallery.mjs`).
- **Kit de primer contacto** (`delivery-kit.mjs --slug <slug>`): `entrega/og.png` (desde
  `og.html`), `entrega/portada-390.png`, `entrega/recorrido.webm` (y `.mp4` si hay ffmpeg),
  `entrega/KIT.md` con el chequeo de metadatos. `og.png` se copia a `site/assets/`.
- **Mensaje personalizado** en `entrega/mensaje.md` (`templates/delivery-message.md`): un
  gancho que solo ese dueño reconocería (de `alma.json`, `resenas.md`, `menu.json`), qué se
  hizo, link, pregunta concreta, precio, de dónde salió el contacto (Ley 1581) y opción de no
  volver a escribir. Se envía con la portada o el video y luego el link.
- **Publicación en Cloudflare Pages** (`deploy-pages.mjs --slug <slug>`), una vez que el
  negocio está **aprobado** (paquete congelado + revisión de alma `aprobado`) y con el sí
  humano al deploy del lote:
  1. Sube `site/` como proyecto estático (Direct Upload, sin build) y deja el subdominio
     gratuito `https://<proyecto>.pages.dev` (el proyecto es el slug; se crea solo).
  2. **Absolutiza los metadatos sociales** antes de subir: `og:image`, `og:url`,
     `twitter:image` y `canonical` pasan de relativos a la URL pública (idempotente).
  3. Verifica en remoto: home, `catalogo.html` y la imagen OG responden 200.
  4. Escribe `deploy` en `registry.json` (`url`, `proyecto`, `proveedor`, `branch`, `fecha`,
     `verificado`) y **rellena `{URL}` en `entrega/mensaje.md`** (si queda `{PRECIO}`, el
     mensaje sigue en `borrador`).
  Si no hay `wrangler` ni credenciales, el negocio queda `listo-para-publicar` y se reporta:
  el pipeline nunca falla por no poder publicar.
- **Humano:** aprueba el deploy **una vez por lote** y cada envío **uno a uno**. El agente no
  publica por su cuenta: la publicación es el paso que ejecuta el sí humano.
- Lead en `registry.json`: `pagina-lista → enviado → respondio → reunion → vendido |
  descartado | no-contactar`.

**Gate F:** `DESIGN.md` con tokens reales; galería; kit completo (OG desde el paquete, video,
metadatos sin faltantes); **deploy publicado y verificado** (`deploy-pages.mjs` → home,
catálogo y OG en 200; `deploy.url` en `registry.json`; `{URL}` rellena en el mensaje) **o**
hueco declarado `listo-para-publicar` si no hay credenciales de Cloudflare; mensaje aprobado;
lead registrado.

## 3. Checkpoints humanos

En `autonomous` (default) el humano decide solo dos cosas: **el alcance al inicio** (zonas,
tope, si se autoriza stock) y **la salida al mundo al final** (deploy por lote, envío uno a
uno). Todo lo demás lo decide el selector con evidencia y queda reversible. Los casos que se
escalan y los demás modos están en `MODES.md`.

## 4. Roles y capas

Ver `ROLES.md` y `SWARM.md`. Fase A (workers de volumen: recon, vitalidad, fuentes,
Instagram, reseñas, ficha, carta, material, estilo), fase B (un diseñador por negocio, R4–R8,
con un revisor que elige en cada paso), fase C (un constructor por negocio, distinto del
diseñador), fase D (revisores frescos). Modelos por nivel (`volumen`, `criterio`), no por
proveedor. Ningún rol revisa su propio trabajo.

## 5. Herramientas

Todas en `<skill>/scripts/` (sin dependencias propias; usan Node + Chromium + playwright-core
configurados en `config.mjs`):

- Impeccable: `impeccable` en PATH o `SPEC_LANDINGS_IMPECCABLE` / `IMPECCABLE_CMD`
  (`context`, `concept-seed`, `detect`, `surface-brief`, `critique-storage`, etc.).
- Recon: `scripts/recon/*` (batch con shards, build-csv, métricas, scrape-page, descargas).
- Estado y cola: `state.mjs` (`list`, `validate`, `queue`, `approve`, `set`, `review`).
- Carta: `menu.mjs` (`validate`, `md`, `js`, `stats`). Motor común: `assets/motor/`.
- Congelamiento del paquete: `freeze.mjs` (`status`, `freeze`, `check`, `unfreeze`).
- Turno de la sesión de Instagram: `session-lock.mjs` (`acquire`, `release`, `status`, `log`).
- Kit de entrega: `delivery-kit.mjs` (OG, portada, video, metadatos).
- Publicación: `deploy-pages.mjs` (Cloudflare Pages: sube `site/`, deja `<slug>.pages.dev`,
  absolutiza OG/canonical, verifica en remoto, registra `deploy` y rellena `{URL}` del mensaje).
- Portafolio de mundos: `portfolio.mjs` (`list`, `check`, `claim`, `release`).
- Paleta medida: `palette.mjs` (colores dominantes de imágenes reales).
- Wireframes: `check-wireframes.mjs` + `structure-fingerprint.mjs`.
- Sitios: `verify-site.mjs` (index + catálogo) o `check-site.mjs` por página.
- Revisión: `capture-review.mjs` (capturas de sitio y comps), `fidelidad.mjs` (`comp-diff`),
  `movimiento.mjs` (`motion-capture`). Galería: `gallery.mjs`.
- Evaluación de corrida: `eval.mjs`.
- Navegador: sin sesión por defecto (headless propio o incógnito), uno por agente. La sesión
  autenticada de Instagram del usuario es respaldo con turno exclusivo (`SWARM.md` §5).

## 6. Estado

`docs/pipeline/state/registry.json` es la fuente de verdad. Campos por negocio:
`slug, nombre, zona, etapa (R0..R11), estado, alma, material, comp, build, review,
aprobaciones, bloqueos, proximo, lead, notas` (schema en `state.schema.json`, explicación en
`STATE.md`). Solo el orquestador escribe el registro; los subagentes reportan. Ningún
negocio cambia de etapa sin pasar el gate. `state.mjs queue` deriva la próxima tarea de
cada negocio a partir de su etapa y de los artefactos en disco.

## 7. Escalado por zonas

Zonas y olas en `recon/COBERTURA-Y-ESCALADO.md`. Cada ola repite R0–R11 con el mismo
estándar. `candidatos.csv` y `registry.json` son acumulativos. `mundos.json` guarda el lote
de cada mundo: el control de parecidos compara dentro de la ola en curso; las olas anteriores
no condicionan a las nuevas.

## 8. Referencias de calidad

- **Sitios dorados del workspace:** `docs/pipeline/state/referencias.json` (los define el
  usuario; ver `examples/golden.md`). Si está vacío, el criterio es la rúbrica.
- **Proyecto externo** que fijó el estándar de construcción: `SPEC_LANDINGS_REFERENCE`
  (opcional).
- **Rúbrica:** `RUBRIC.md`. **Anti-patrones:** `ANTI-PATTERNS.md`. **Gusto:** `TASTE.md` +
  `calibracion.md` del workspace.
