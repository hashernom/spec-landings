# Propuesta de diseño · <NEGOCIO> · LEGACY (v0.1)

> Reemplazada por `templates/design-package.md` (paquete completo y congelado). Se conserva
> para leer comps de corridas anteriores en `.impeccable/design-proposal/`.

> Etapa R8. Nada de producción construido. Aprobación del orquestador (y del usuario si hay
> cambio de mundo o de composición relevante) antes de R9.

## 0. Datos
- Slug: `<slug>` · Dirección elegida: `<dirección>` · Estructura elegida: `<opción N — nombre>`.
- Material: `_material/` (ver `MANIFEST.md`) · Estado: <real|parcial|pendiente|ilustración>.
- Referencias: las referencias del workspace (`docs/pipeline/state/referencias.json`, ver `examples/golden.md`), `$SPEC_LANDINGS_REFERENCE` (si existe).

## 1. Veredicto de encaje (5–8 líneas con evidencia de ficha/PRODUCT/menu)
<¿la dirección elegida le hace justicia al alma? Si no, ajuste dentro del contrato.>

## 2. Mundo (del contrato; enmienda si aplica)
- Objeto físico: <…>
- Paleta (tokens CSS): <…>
- Tipografías y roles: <…>
- Material: <foto / ilustración / papel / textil / …>
- Reglas del mundo: <qué sí y qué no>

## 3. Primer viewport (390 y 1440)
<Composición exacta: qué se ve, dónde, a qué escala; capas; CTA al pulgar; motion de entrada.>

## 4. Estructura
### index.html (landing ≈5–6 pantallas)
1. <sección> — <contenido real>
2. …
### catalogo.html (carta completa)
- Categorías y platos: <n> / <n>; búsqueda; filtros; canasta; pliego por categoría.
### Pedido
- Canasta + mensaje editable + `wa.me` con platos/cantidades/total aproximado.

## 5. Interacción firma y motion
- <gesto firma>.
- Un momento orquestado; reduced-motion con todo visible.

## 6. Responsive y estados
- 390 → 768 → 1024 → 1440; hover/focus/active/vacío; teclado; foco visible.

## 7. Inventario de material
| Uso | Archivo | Tipo | Estado |
|---|---|---|---|
| hero | | real/propio/pendiente | |

## 8. Datos "(por confirmar)" y decisiones del dueño
- <…>

## 9. Riesgos y cómo se evitan
- <genericidad, colisión con otro negocio, material faltante, contraste…>

## 10. Entregables de esta etapa
- `comp-390.html` + `comp-1440.html` + capturas `comp-390.png` / `comp-1440.png` (revisadas a ojo).
- `spec.md` (este documento) y reporte al orquestador.
