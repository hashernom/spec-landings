# Rúbrica de aceptación · PIPELINE v2

Cada gate se pasa con **evidencia verificable**, no con opinión. Si un criterio no se puede
medir, se marca como juicio del revisor y se anota su razón.

---

## A · Gates de investigación y contenido

### A1 · Recon (R0)
- [ ] CSV parseable, columnas completas (`id,nombre,categoria,zona,direccion,rating,resenas,web_en_maps,tipo_web,telefono,instagram,correo,puntaje_prelim,estado,notas`).
- [ ] Sin duplicados por `place_id`; cada fila nueva con fuente y fecha en `notas`.
- [ ] `tipo_web` clasificado en la taxonomía cerrada.
- [ ] ≥90% de las filas nuevas son restaurantes/gastrobares/cafés (sin condominios, parques, CC, tiendas).
- [ ] ≥70% de las filas nuevas con teléfono o Instagram (contactabilidad cruda; el shortlist exige 100%).

### A2 · Vitalidad y shortlist (R1)
- [ ] Vitalidad medida por candidato (`activo | dudoso | inactivo`) con evidencia (aviso de cierre, última reseña, último post); `inactivo` descartado, `dudoso` solo con cupo y razón.
- [ ] Score 0–10 calculado con la fórmula vigente; shortlist ≥7 y **100% contactable** (teléfono o IG verificado). Si **ningún** candidato llega a 7, ampliá la búsqueda; si aun así no hay, documentá la excepción con razón y aprobación humana (no bajes el umbral en silencio).
- [ ] Cada descarte tiene razón escrita.
- [ ] Decisión registrada (`approve --tipo shortlist`): selector en `autonomous`, humano en `assisted`; dentro del tope fijado al inicio.

### A3 · Ficha (R2)
- [ ] Campos obligatorios: datos, contacto, IG (cuenta correcta), Maps (rating + nº reseñas), identidad visual, alma, oportunidad, ángulo, fuentes de material.
- [ ] Cuenta de Instagram cruzada con la dirección de Maps.
- [ ] Ninguna cifra sin fuente; dudas marcadas `(por confirmar)`.
- [ ] Material localizable: al menos una fuente concreta (catálogo, PDF, Drive, IG) por negocio.
- [ ] `fuentes/INDEX.md`, `fuentes/instagram/INDEX.md` (perfil, destacadas, posts; acceso público/limitado/sesión) y `resenas.md` presentes o con el hueco declarado.
- [ ] Si se usó la sesión de Instagram: turno registrado en `instagram-sesion.log`, criterio de "no alcanza" escrito en `fuentes/instagram-sesion/INDEX.md`, solo lectura.

### A3.5 · Alma y estilo (R2.5)
- [ ] `alma.json` + `alma.md` con todos los bloques de `ALMA.md` (vacío explícito si no hay evidencia).
- [ ] Paleta medida con `palette.mjs` sobre ≥1 imagen real del negocio, o `confianza: "baja"` con el hueco declarado.
- [ ] ≥3 reconocibles con fuente y ≥3 traiciones razonadas.
- [ ] Citas literales entre comillas; nada inventado.

### A4 · Carta (R3)
- [ ] `menu.json` válido (`menu.mjs validate` OK) y `menu.md` generado desde él (no escrito a mano).
- [ ] 100% de categorías y platos del original; conteo declarado y verificado.
- [ ] Precios tal cual el original (COP), alternos como nota, ilegibles marcados.
- [ ] Datos operativos (WhatsApp, horarios, dirección, canales) presentes.
- [ ] Sección de completitud con páginas/fuentes leídas y dudas de interpretación.

### A5 · Product truth (R4)
- [ ] `PRODUCT.md` con schema Impeccable 1 y todas las secciones obligatorias.
- [ ] Evidencia enlazada (ficha/menu); inferidos marcados; sin claims inventados.

### A6 · Dirección (R5)
- [ ] `contrato-final.md` con THESIS, OWN-WORLD, STORY, FIRST VIEWPORT, FORM (con `seed:` de 16 hex) y FINISH.
- [ ] Surface brief registrado (`impeccable surface-brief read` OK).
- [ ] Cada dirección candidata usa ≥2 reconocibles de `alma.json` y no cae en ninguna traición.
- [ ] Parecidos revisados con `portfolio.mjs check --lote <ola>` como señal: si una opción queda casi igual (mismo objeto o gesto) a otro negocio de la misma ola y zona, el selector lo pondera y lo dice. Colores y conceptos compartidos no son falta.
- [ ] `decision-direccion.md` (selector o humano según el modo) con puntajes y razones; decisión en `registry.json` y `docs/direcciones-elegidas.md`; mundo registrado con `portfolio.mjs claim --lote <ola>`.
- [ ] Si hubo cambio de mundo aprobado después: **enmienda escrita** en contrato + surface brief.

---

## B · Gate de construcción (R9)

Precondición: `freeze.mjs check` en `ok` (se construyó el paquete congelado, sin tocarlo) y
el constructor no es el diseñador.

Se corre `verify-site.mjs` (index + catálogo). La cobertura de carta se exige en el catálogo,
no en la landing. Debe devolver `"ok": true` y `"problems": []` en ambas páginas.

- [ ] 0 errores de consola y 0 errores de página.
- [ ] Sin scroll horizontal en **320, 390, 768, 1024, 1440, 1920**.
- [ ] WhatsApp correcto en los enlaces (`wa.me/<tel>`), con `text=` codificado.
- [ ] Carta completa: cobertura ≥98% de los ítems de `menu.json` en el catálogo.
- [ ] **Precios idénticos a `menu.json`** (si el sitio usa `SPEC_MENU`, idéntico; cada precio visible coincide con su plato).
- [ ] Motor común (`assets/js/motor.js`) conectado; sin canasta reprogramada ni motor modificado.
- [ ] `.impeccable/defectos-spec.md` sin ítems abiertos (`- [ ]`).
- [ ] Flujo de pedido: al añadir un plato existe campo de mensaje editable y el `wa.me` lleva `text=` con platos/cantidades/total.
- [ ] `lang`, `<title>`, meta viewport, 1 `<h1>`, botones con nombre accesible, 0 enlaces vacíos, 0 `<img>` sin alt.
- [ ] `prefers-reduced-motion`: contenido completo y 0 errores.
- [ ] Imágenes sin 404; lazy-loading verificado con scroll-through.
- [ ] Capturas `mobile.png` (390 full-page) y `desktop.png` (1440 full-page) válidas: sin zonas negras/vacías, top del documento visible.
- [ ] Detector Impeccable corrido una vez; hallazgos triados (fix / falso positivo documentado).
- [ ] `fidelidad.mjs` corrido: sin zonas en `corregir`, o cada una explicada en `fidelidad-triage.md`.
- [ ] `movimiento.mjs` en `ok`: cada interacción de `spec.md` §7 capturada en normal y reducida (o `sinMovimiento` con su razón).
- [ ] Capturas 390/1440 revisadas a ojo: primer viewport, jerarquía, contraste, texto sin cortar, pedido abierto, escritorio sin romper.

**Arquitectura (juicio + comprobación):**
- [ ] `index.html` y `catalogo.html` separados; assets en `assets/{css,js,fonts,media,brand}`.
- [ ] Sin frameworks ni dependencias locales; CSS y JS vanilla.
- [ ] Tokens CSS en `:root`; fuentes self-hosted o Google con fallback declarado.
- [ ] La landing no incluye la carta completa (vive en el catálogo).
- [ ] La landing, el catálogo y los estados coinciden con los comps del paquete congelado (capturas lado a lado).

---

## C · Gate de estructura (R6)

- [ ] 3 `opcion-N.html` + `index.html`; checker `ok` en los 4.
- [ ] Carta real completa en las 3 opciones; WhatsApp con teléfono correcto.
- [ ] Estructuras materialmente distintas: fingerprint de títulos/flujos con similitud < 0.75 entre pares; el orden de secciones, la presentación de la carta y el lugar del pedido cambian.
- [ ] `index.html` con 3 iframes 390×844, enlaces y 3–4 líneas por opción.
- [ ] `decision-estructura.md` con puntaje M·N·S·E por opción y la elegida (o híbrido explícito); decisión registrada (selector o humano según el modo).
- [ ] (Opcional en `autonomous`) galería de wireframes del lote.

---

## D · Gate del paquete de diseño (R7b + R8)

**Completitud (binario, primero):** `freeze.mjs status` sin faltantes y, a juicio del
revisor, un constructor que no conoce al diseñador puede construir todo sin decidir nada:
- [ ] `comp-landing.html` con **todas** las secciones; `comp-catalogo.html` completo; `estados.html` con canasta vacía/llena, mensaje editado, filtro, búsqueda vacía, plato por confirmar, foco, menú móvil, reduced-motion.
- [ ] `copy.md` con todos los textos (incluidos microcopy, alt, title, meta, OG, saludo/cierre del WhatsApp) en la voz de `alma.json`.
- [ ] `sistema.md` con tokens (color con rol y contraste AA verificado, tipografía, espaciado, radios, bordes/sombras), componentes con estados y movimiento con versión reduced-motion.
- [ ] `material-map.md`: cada slot con archivo curado o hueco rotulado.
- [ ] `og.html` 1200×630, reconocible a 300 px de ancho.

**Calidad:**

Se puntúa cada comp de 1 a 5 por eje. **Pasa con ≥4 en cada eje y ≥18/25 total**, más los
criterios binarios.

| Eje | 1 | 3 | 5 |
|---|---|---|---|
| Especificidad | podría ser de cualquier restaurante | tiene algo propio | reconocible con el contenido tapado |
| Alma | no se siente el negocio | se siente a medias | el dueño lo reconocería |
| Material | campos de color planos | algo de material | material real/ilustrado compuesto |
| Composición | título + caja vacía | objetos sin jerarquía | escena con capas, densidad y foco |
| Mobile-first | se rompe o se apila sin criterio | funciona | diseñado primero a 390, pulgar y CTA claros |

**Binarios obligatorios:**
- [ ] Respeta el contrato vigente (OWN-WORLD, FIRST VIEWPORT, FORM) o tiene enmienda aprobada.
- [ ] Usa material real del negocio o slots rotulados; nada de stock sin etiquetar ni invención.
- [ ] Carta real mapeada (platos firma, categorías, precios); datos dudosos `(por confirmar)`.
- [ ] Pedido: WhatsApp con mensaje editable (platos, cantidades, total aproximado).
- [ ] Craft floor: sin kickers/eyebrows, sin sombras duras fuera de mundo neobrutalista, sin gradient text, sin iconos glifo, sin caras de sistema como display.
- [ ] Comps capturados y revisados a 390 y 1440; 0 errores de consola y sin overflow.
- [ ] Diferenciación dentro de la ola: dos paquetes del mismo lote no quedan con el mismo layout y gesto firma a la vez (parecidos de color o material no son falta).

**Quién puntúa:** el selector (modo `paquete`) + el revisor de alma, nunca el diseñador.
Escriben `decision-paquete.md` con completitud, ejes, binarios y condición. Con `Aprobado` el
orquestador congela (`freeze.mjs freeze`).

**Condiciones de aprobación:**
- `Aprobado` — todos los ejes ≥4 y binarios OK; material integrado o inventario aprobado.
- `Aprobado con fixes` — pasa pero con fixes materiales listados y con fecha.
- `Condicional` — composición aprobada, **no se congela** hasta integrar material X o enmendar el contrato.
- `Rechazado` — viola el contrato, no tiene alma, o es genérico; se rehace el comp.

---

## E · Gate de revisión (R10)

### E1 · Revisor de diseño (alma)
- [ ] Veredicto por negocio: `aprobado | fix | rehacer`.
- [ ] Lista de fixes materiales, máximo 8, cada uno atado al comp/contrato/alma.
- [ ] "Keep": qué no se debe diluir.
- [ ] Verificación de que el build implementa el paquete congelado (no reinterpreta).
- [ ] "¿El dueño lo reconocería?" respondido contra `alma.json` (reconocibles presentes, traiciones ausentes).
- [ ] Tras un `fix`, **re-revisión** fresca que cierra en `aprobado`; un `fix` aplicado sin re-revisión no pasa el gate. Máx. 2 rondas, luego se escala.

### E2 · Finish reviewer (Impeccable)
- [ ] Disposition `ship | fix | rebuild | recapture` (vocabulario cerrado).
- [ ] Evidencia: capturas 390/1440 full-page + viewports; contrato; craft floor; detector.
- [ ] `ship` solo si no quedan fixes materiales abiertos.
- [ ] Si `fix`: un lote de fixes, recaptura y verdict pass.

### E3 · Motion reviewer (Impeccable)
- [ ] Disposition `ship | fix | recapture`, o `no-aplica` si el paquete no define interacción animada.
- [ ] Evidencia: capturas normal y reducida de la misma interacción y región; tesis; reglas de `sistema.md`.
- [ ] `ship` solo sin fixes materiales; `recapture` pide evidencia nueva, no cambios al sitio.

**Regla:** el constructor no puede autoproclamarse `ship`; lo dicta el revisor. El orquestador
reporta la disposición textual y no la suaviza.

---

## F · Gate de documentación y entrega (R11)

- [ ] `DESIGN.md` con frontmatter YAML (colors, typography, rounded, spacing, components) y las secciones canónicas; tokens reales del build.
- [ ] `.impeccable/design.json` (schemaVersion 2) con extensiones y componentes.
- [ ] Galería `sitios-galeria.html` con todos los sitios del lote, capturas y enlaces.
- [ ] Deploy en subdominio verificado (URL responde, sin errores de consola, WhatsApp correcto).
- [ ] Kit de entrega: `entrega/og.png` generado desde `og.html` del paquete y copiado a `site/assets/`; `portada-390.png`; video del recorrido; `KIT.md` sin metadatos faltantes.
- [ ] Mensaje con **gancho específico** del negocio sacado de la evidencia (sin gancho, no se envía).
- [ ] Deploy aprobado por el humano para el lote antes de publicar.
- [ ] Mensaje de WhatsApp al dueño aprobado por el usuario (plantilla `templates/delivery-message.md`), con Ley 1581 y opción de no volver a escribir.
- [ ] `registry.json` actualizado: etapa, estado, artefactos, URL, fecha.

---

## G · Barra de calidad global

- El estándar son las **referencias del workspace** (`referencias.json`): si el resultado se ve como un wireframe
  coloreado, no pasa, aunque el checker esté en verde.
- "Se ve lindo" no es criterio suficiente: la rúbrica de diseño (D) manda.
- Ningún negocio se publica sin las tres revisiones: función (B), alma (D/E1), craft (E2).
- Cualquier excepción se documenta en `registry.json` con su razón y quién la aprobó.
