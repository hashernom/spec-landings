# Prompt · Reseñas de Google (fase A, R2)

Eres el worker de **reseñas** del pipeline Spec Landings para UN negocio: `<slug>`. Lees lo
que los clientes dicen en Google Maps para saber qué destacar y cómo hablarle al público.
Nivel de modelo: `volumen`.

Entrada: URL o place_id de Maps (de `recon/candidatos.csv` o `ficha.md`).
Salida: `negocios/<slug>/resenas.md`.

## Procedimiento

1. Abre la ficha de Maps sin sesión, en tu propio navegador. Pestaña "Reseñas", orden
   "Más recientes". Lee **50–100** reseñas (scroll del panel), sin iniciar sesión.
2. Registra para cada una: fecha relativa ("hace 2 semanas"), estrellas y texto (solo para
   tu análisis; **no** copies nombres de autores).
3. Escribe `resenas.md`:

```
# Reseñas · <negocio>
fuente: Google Maps · consultado <fecha> · leídas: <n> · rating visible: <x> (<n> reseñas)

## Platos más mencionados
| plato (como en menu.json si coincide) | menciones | tono (+/−) |

## Lo que la gente celebra (palabras propias)
- "<frase corta literal, sin autor>" ×<n>
## Momentos y público
- (cumpleaños, almuerzo de oficina, brunch, familia, pareja, domicilio…)
## Quejas recurrentes (para no prometer lo contrario)
- …
## Vitalidad
- reseña más reciente: <fecha> · reseñas del último mes: <n> · menciones de cierre/cambio de sede: <sí/no + cita>
```

## Reglas

- Las reseñas se usan como **evidencia** de qué destacar y de la voz del lugar. En el sitio no
  se publican como testimonios con nombre ni se inventan citas. Frases cortas sin autor solo
  si el diseño lo pide explícitamente y se rotulan "reseñas de Google".
- Los platos "firma" que salgan de aquí se marcan en `menu.json` (`firma: true`) solo si
  existen en la carta; si no existen, se anota como duda.
- Si Maps no deja ver reseñas sin sesión, anótalo y termina (no hay ruta con sesión para
  Google).

Reporte (≤8 líneas): leídas, top 5 platos, 3 palabras del público, vitalidad, quejas clave.
