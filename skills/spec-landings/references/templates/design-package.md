# Paquete de diseño · <NEGOCIO>

> Etapa R7b + R8. Vive en `negocios/<slug>/.impeccable/design-package/`. Es el contrato con
> el constructor: si algo no está aquí, no se construye a ojo; vuelve como defecto del spec.
> Lo revisa un agente fresco (selector modo `paquete` + revisor de alma) y luego se congela
> (`freeze.mjs freeze`). Este archivo es `spec.md`.

## 0. Índice del paquete
| Archivo | Estado |
|---|---|
| `spec.md` (este) | |
| `sistema.md` | |
| `copy.md` | |
| `material-map.md` | |
| `comp-landing.html` | |
| `comp-catalogo.html` | |
| `estados.html` | |
| `og.html` | |
| `capturas/` | |

Datos: slug `<slug>` · dirección `<dirección>` (`decision-direccion.md`) · estructura
`<opción/híbrido>` (`decision-estructura.md`) · contrato `contrato-final.md` (+ enmiendas) ·
carta `menu.json` (<n> categorías, <n> ítems) · material `_material/MANIFEST.md`.

## 1. Veredicto de encaje (5–8 líneas)
<¿la dirección le hace justicia al alma? Reconocibles de `alma.json` que usa; traiciones que evita; qué dicen las reseñas que se destaca.>

## 2. Mundo
- Objeto físico · materiales · reglas del mundo (qué sí, qué no).
- Paleta → ver `sistema.md` (tokens con rol).
- Tipografía → ver `sistema.md`.

## 3. Primer viewport (390 y 1440)
<Composición exacta: capas, escala, material real, titular (de `copy.md`), CTA al pulgar, entrada animada y su versión reduced-motion.>

## 4. Landing, sección por sección
| # | Sección | Rol | Contenido (copy.md §) | Material (material-map §) | Interacción | 390 | 1440 |
|---|---|---|---|---|---|---|---|
| 1 | | | | | | | |

## 5. Catálogo
- Navegación de categorías, buscador, filtros, ficha de plato (con y sin foto, con variantes,
  "(por confirmar)"), enlace profundo `#filtro=<cat>`, regreso a la landing.

## 6. Pedido (motor común)
- Dónde vive la canasta en 390 y 1440; cómo se abre y cierra (Esc); qué muestra cada línea.
- Mensaje de WhatsApp: saludo y cierre (de `copy.md`), formato de línea, editable.
- Enlaces directos (reservar/preguntar) con su texto.

## 7. Interacción firma y movimiento
- El gesto firma; curvas y duraciones (de `sistema.md`); versión reduced-motion.
- **Interacciones a revisar en movimiento** (el constructor las pasa a `.impeccable/movimiento.json`):
  control → pieza que se mueve · entrada y salida · duración y curva · versión reducida. O «ninguna».

## 8. Responsive
- 320 / 390 / 768 / 1024 / 1440 / 1920: qué cambia en cada rango.

## 9. Estados (ver `estados.html`)
- Canasta vacía/llena · mensaje editado · filtro · búsqueda sin resultados · plato por
  confirmar · foco de teclado · menú móvil · error de imagen.

## 10. Accesibilidad
- Contrastes verificados (pares texto/fondo), orden de foco, nombres accesibles, alt.

## 11. Metadatos y tarjeta OG
- title, description, og:title, og:description (de `copy.md`); `og.html` 1200×630 legible a
  300 px; favicon; theme-color.

## 12. Datos "(por confirmar)" y pendientes del dueño
- <…>

## 13. Riesgos y cómo se evitan
- Genericidad, colisión con otro negocio del portafolio, material faltante, contraste, peso.

---

## Formato de `sistema.md`
Frontmatter YAML como `DESIGN.md` (colors con rol, typography con familias/pesos/escala,
rounded, spacing, components) + secciones: Color (pares de contraste), Tipografía (fuente,
fallback, carga), Espaciado y ritmo, Bordes/sombras del mundo, Componentes con estados
(default/hover/focus/active/disabled), Iconografía, Movimiento (curvas, duraciones,
reduced-motion).

## Formato de `copy.md`
Por sección del sitio: id de sección · texto exacto. Más: botones, microcopy de la canasta,
mensaje de WhatsApp (saludo, cierre, enlaces directos), estados vacíos/errores, alt de cada
imagen (por slot de `material-map.md`), title, description, OG. Voz de `alma.json`.

## Formato de `material-map.md`
| Slot (sección/elemento) | Archivo curado | Tamaño/recorte | Formato | Alt (copy.md) | Tipo (real/propio/pendiente) |
|---|---|---|---|---|---|
