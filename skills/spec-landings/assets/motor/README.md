# Motor común (comportamiento, sin estilos)

Todas las landings comparten **la lógica** del pedido y del catálogo; ninguna comparte
**la piel**. El motor no trae CSS ni crea markup: el constructor escribe el HTML del mundo
del negocio y lo conecta con atributos `data-*`. Así el esfuerzo va al diseño y no a
reprogramar (y romper) la canasta en cada sitio.

## Instalación en un sitio

```powershell
copy <skill>\assets\motor\motor.js negocios\<slug>\site\assets\js\motor.js
node <skill>\scripts\menu.mjs js negocios\<slug>\menu.json --out negocios\<slug>\site\assets\js\menu-data.js
```

```html
<script src="assets/js/menu-data.js" defer></script>
<script src="assets/js/motor.js" defer></script>
<script defer>document.addEventListener('DOMContentLoaded', () => Motor.init({
  // todo opcional: por defecto toma negocio y teléfono de SPEC_MENU
  saludo: 'Hola {negocio}, quiero pedir:',
  cierre: '¿Me confirman el total y el tiempo de entrega? Gracias.'
}));</script>
```

El contenido (nombres, descripciones, precios) se **renderiza desde `window.SPEC_MENU`**
con el JS propio del sitio, o se escribe en el HTML, pero en ese caso `verify-site` compara
cada precio visible contra `menu.json`. Nunca se tipean precios a mano sin esa verificación.

## Atributos

| Atributo | Dónde | Qué hace |
|---|---|---|
| `data-add="<id>"` (+ `data-variante`) | botón | suma 1 del ítem (id de `menu.json`) |
| `data-inc` / `data-dec` / `data-remove="<id>"` | botón | +1 / −1 / quitar |
| `data-qty-of="<id>"` | cualquier elemento | muestra la cantidad del ítem en la canasta |
| `data-in-cart` | (lo pone el motor en cada `data-add`) | `true/false` para estilizar el estado |
| `data-cart-count`, `data-cart-total` | texto | cantidad total / total en COP |
| `data-cart-empty`, `data-cart-filled` | contenedor | se ocultan/muestran según haya ítems |
| `data-cart-list` + `<template data-cart-line>` | lista | una línea por ítem; dentro: `data-field="nombre|cantidad|precio|subtotal|variante"`, botones `data-line-inc|dec|remove` |
| `data-cart-clear` | botón | vacía la canasta |
| `data-wa-message` | `<textarea>` | mensaje generado y **editable**; si el usuario lo edita se respeta hasta que cambie el pedido |
| `data-wa-reset` | botón | vuelve al mensaje generado |
| `data-wa-send` | `<a>` o botón | abre `wa.me/<tel>?text=…` con el texto actual |
| `data-wa-direct` (+ `data-wa-text`) | `<a>` | enlace directo (reservar, preguntar) con texto fijo; `{negocio}` se reemplaza |
| `data-search` | `<input>` | búsqueda sin tildes en el catálogo |
| `data-filter="<catId|todos>"` | botón | filtra por categoría; el motor pone `aria-pressed` |
| `data-item` + `data-cat` (+ `data-search-text`) | ítem del catálogo | lo que se filtra/busca |
| `data-cat-section="<catId>"` | sección | se oculta si no quedan ítems visibles |
| `data-empty-search`, `data-result-count` | texto | estado vacío / número de resultados |

Enlace profundo al catálogo filtrado: `catalogo.html#filtro=<catId>`.

## API

`Motor.init(opts)`, `Motor.add(id, n, variante)`, `Motor.remove(id)`, `Motor.clear()`,
`Motor.cart()` → `{ lines, total, count, incompleto }`, `Motor.message()`, `Motor.waUrl()`,
`Motor.format(n)` → `$32.900`, `Motor.setFilter(cat)`. Evento `motor:change` en `document`
con el resumen en `detail` (para animaciones o contadores propios del mundo).

## Reglas

- La canasta persiste entre `index.html` y `catalogo.html` (localStorage, con fallback en
  memoria si está bloqueado).
- Ítems con `precio: null` entran como "precio por confirmar" y el total se rotula
  aproximado.
- El motor no anima nada: el movimiento es del mundo (y respeta `prefers-reduced-motion`).
- Si el sitio necesita un comportamiento que el motor no tiene, se extiende con el evento
  `motor:change` o la API; no se copia y modifica el motor por negocio.
