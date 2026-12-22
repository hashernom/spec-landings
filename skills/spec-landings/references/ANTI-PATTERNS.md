# Anti-patrones · lo que este repo ya hizo mal y no se repite

Cada anti-patrón tiene nombre, síntoma, causa, regla y cómo se detecta. Son parte del gate:
si aparece uno, el gate falla aunque el checker esté en verde.

---

## A1 · "Wireframe coloreado"
**Síntoma:** la página final tiene la estructura del wireframe, campos de color planos, tipografía encima y huecos vacíos. Se ve como un esquema con la paleta aplicada.
**Causa:** tratar el wireframe (baja fidelidad, cajas y placeholders) como "composición aprobada" y pedirle al constructor que lo implemente literalmente.
**Regla:** el wireframe define **estructura y rol**, nunca layout final. La composición de producción se diseña en un comp nuevo (R8) con material real.
**Detección:** si al tapar el contenido la página se ve como un wireframe, o si el primer viewport es "título + caja", falla el gate D.

## A2 · "Construir sin material"
**Síntoma:** 0 fotos, 0 video, 0 ilustración propia; todo se sostiene con color y tipografía. El resultado es plano aunque el mundo sea bueno.
**Causa:** brief que prohíbe fotos y no exige producción de assets; saltarse la etapa R7.
**Regla:** sin `_material/` con inventario aprobado no se construye. Foto real del negocio primero; ilustración propia cuando no hay foto; stock solo autorizado y etiquetado; huecos rotulados.
**Detección:** `_material/MANIFEST.md` ausente o vacío; el comp no tiene imágenes ni slots rotulados.

## A3 · "Saltar el comp"
**Síntoma:** se pasa del wireframe al HTML de producción sin una referencia visual aprobable.
**Causa:** prisa; creer que el contrato de dirección ya es suficiente.
**Regla:** R8 es obligatoria. El comp es la referencia contra la que se construye y se revisa.
**Detección:** no existe `comp-390.html`/`comp-1440.html` aprobado en `design-proposal/`.

## A4 · "Checker como único gate"
**Síntoma:** páginas funcionalmente correctas, visualmente horribles; todas pasan "ok".
**Causa:** medir solo consola/overflow/WhatsApp/carta.
**Regla:** tres gates: función (RUBRIC §B), alma (D/E1), craft (E2). El checker es necesario, no suficiente.
**Detección:** build con `ok: true` y sin revisión de diseño/finish reviewer registrada.

## A5 · "Monolito de la carta"
**Síntoma:** un solo `index.html` de 100–300 KB con la carta completa adentro y 10.000–31.000 px de scroll.
**Causa:** no separar landing y catálogo.
**Regla:** landing ≈5-6 pantallas + `catalogo.html` aparte con búsqueda/filtros. Assets modulares.
**Detección:** `site/index.html` contiene todas las categorías/platos; no existe `catalogo.html`.

## A6 · "Inventar para rellenar"
**Síntoma:** testimonios, premios, platos, precios o cifras que no están en las fuentes.
**Causa:** huecos de contenido y prisa.
**Regla:** nunca inventar. Solo rating y nº de reseñas de Maps que estén en los archivos. Lo dudoso `(por confirmar)`.
**Detección:** grep de claims contra `menu.md`/`ficha.md`; revisión de `(por confirmar)`.

## A7 · "Cambiar el mundo sin enmienda"
**Síntoma:** un comp o build con otra paleta/tipografía/mundo que el `contrato-final.md`; el revisor juzga contra el contrato viejo.
**Causa:** el usuario aprueba un cambio de dirección (p. ej. de acero a cuero y madera en un steakhouse) y no se actualiza el contrato ni el surface brief.
**Regla:** todo cambio de mundo aprobado se escribe como **enmienda** en `contrato-final.md` y en el surface brief antes de diseñar/construir.
**Detección:** diff entre comp y OWN-WORLD; enmienda ausente.

## A8 · "La misma plantilla con otro color"
**Síntoma:** los negocios comparten layout, gesto firma o material dominante.
**Causa:** delegar en serie sin control de convergencia.
**Regla:** control de convergencia en R5/R6/R8; prueba de silueta con contenido tapado; `colisiones.md` al día.
**Detección:** contact sheet de los comps; similitud de fingerprints.

## A9 · "El mismo objeto para todos en la misma ola"
**Síntoma:** dos negocios de la misma ola (y peor si son de la misma zona) quedan con el mismo objeto o gesto firma porque el agente reutilizó lo que funcionó, no porque lo pida su alma.
**Causa:** reutilizar el mundo que funcionó.
**Regla:** el objeto sale del alma de cada negocio. Compartir colores, materiales o rubro es normal y no se castiga; repetir el mismo objeto y gesto dentro de una ola se pondera (TASTE 3). Las olas anteriores no condicionan.
**Detección:** `portfolio.mjs check --lote <ola>` como señal antes de elegir dirección.

## A10 · "Kicker sobre el titular"
**Síntoma:** etiqueta pequeña en mayúsculas encima del h1 ("ELITE STEAK HOUSE ·…").
**Causa:** hábito de diseño.
**Regla:** prohibido por craft floor; ningún brief lo recupera. El titular carga solo.
**Detección:** detector Impeccable + revisión visual.

## A11 · "Sombras duras y chrome genérico"
**Síntoma:** `box-shadow: 0 6px 0`, gradient text, iconos glifo, caras de sistema como display, glass decorativo.
**Causa:** copiar el look de otra categoría.
**Regla:** el craft floor manda. La profundidad se declara una vez (borde o sombra suave), desde el material del mundo.
**Detección:** detector + revisión.

## A12 · "Stock sin etiquetar"
**Síntoma:** fotos de banco de imágenes presentadas como si fueran del restaurante.
**Causa:** no hay material propio y se rellena.
**Regla:** stock solo con autorización del usuario y etiquetado como demostración; el dueño reemplaza.
**Detección:** `MANIFEST.md` sin procedencia; fotos sin origen.

## A13 · "Evidencia inválida"
**Síntoma:** capturas full-page duplicadas por el límite de textura (16384 px), barras fijas "pegadas" a media página, capturas negras o de otra sección.
**Causa:** capturar sin validar.
**Regla:** capturas por bandas < 16384 px y stitched, o viewports; validar antes de mandar al revisor. Full-page con fixed/sticky es artefacto conocido: usar viewports puros para el primer viewport.
**Detección:** check 0 del finish reviewer; muestreo de filas repetidas.

## A14 · "Revisores que heredan el contexto del constructor"
**Síntoma:** el revisor aprueba porque "sabe" lo que el constructor quiso hacer.
**Causa:** revisar en el mismo hilo/contexto.
**Regla:** revisores frescos, con packet de evidencia; no comparten historial con el constructor.
**Detección:** revisión hecha por el mismo agente/rama que construyó.

## A15 · "Estado en la cabeza"
**Síntoma:** nadie sabe en qué etapa está cada negocio; se repiten pasos o se saltan.
**Causa:** no registrar.
**Regla:** `registry.json` es la fuente de verdad; cada transición actualiza etapa/estado/artefactos.
**Detección:** registry desactualizado o inexistente.

## A16 · "Aprobar por opinión"
**Síntoma:** "quedó lindo" sin evidencia ni rúbrica.
**Causa:** gate subjetivo.
**Regla:** toda aprobación referencia criterios de `RUBRIC.md` y evidencia (capturas, checker, detector, comparación con comp).
**Detección:** acta de revisión sin criterios ni evidencia.

## A17 · "Ignorar reduced-motion, teclado o contraste"
**Síntoma:** animaciones que ocultan contenido, foco invisible, texto ilegible.
**Causa:** craft decorativo sin verificación.
**Regla:** `prefers-reduced-motion` con contenido completo; foco visible; contraste AA; teclado completo.
**Detección:** checker (reduced motion) + revisión manual de foco/contraste.
