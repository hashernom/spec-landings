# Casos dorados (golden) · Spec Landings

El plugin no trae sitios de referencia propios: cada workspace define los suyos. Un caso
dorado es un sitio terminado que el usuario aprobó y que sirve para calibrar al diseñador, al
constructor y a los revisores.

## Dónde se definen

`docs/pipeline/state/referencias.json` del workspace (lo crea `scaffold.mjs` vacío):

```json
{
  "schemaVersion": 1,
  "referencias": [
    {
      "slug": "<slug>",
      "ruta": "negocios/<slug>/site/",
      "aprobado": "2026-01-01 · usuario",
      "copiar": ["escena compuesta con material real", "landing corta + catálogo aparte", "pedido con mensaje editable"],
      "noCopiar": ["su mundo y su objeto: son de ese negocio"]
    }
  ],
  "externa": "$SPEC_LANDINGS_REFERENCE (opcional: un proyecto fuera del workspace que fijó el estándar de construcción)"
}
```

Agregar un sitio a la lista es decisión del usuario (lo aprobó como estándar). Si la lista
está vacía, el criterio es `references/RUBRIC.md` y `references/EVALS.md`; el agente lo
dice en su reporte en vez de inventar una referencia.

## Cómo se usan

- **Diseñador y constructor:** miran las referencias para el nivel de acabado, la
  arquitectura (`index.html` + `catalogo.html` + `assets/`), el uso del material y el flujo de
  pedido. Nunca copian el mundo, el objeto, la paleta ni el gesto firma de otro negocio: eso
  lo vigila además `portfolio.mjs`.
- **Revisores:** comparan el paquete y el sitio con las referencias para el piso de calidad.
- **Comps de otros negocios del workspace** (`negocios/*/.impeccable/design-package/capturas/`):
  sirven para verificar diferenciación, no como modelo a imitar.

## Criterio de comparación

- **Piso:** el resultado no puede verse como un wireframe coloreado, no puede tener datos
  inventados, no puede tener la carta incompleta ni el móvil roto.
- **Techo:** composición con material real, un primer viewport memorable, tipografía con
  carácter, motion intencional, pedido por WhatsApp impecable.
- **Proceso:** mismos artefactos, mismos gates, mismo estado. La calidad se mide con
  `RUBRIC.md`, no con "se ve lindo".
