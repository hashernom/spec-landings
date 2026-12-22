# Mensaje de WhatsApp al dueño · plantilla (molde)

> Lo llena un agente o una persona con los datos únicos de cada negocio y se guarda en
> `negocios/<slug>/entrega/mensaje.md`. Se envía solo con aprobación del usuario, uno a uno,
> y solo a contactos que el negocio publica (Ley 1581). Tono: cercano, cordial, directo,
> en "ustedes".
>
> **Si el workspace tiene `docs/pipeline/delivery-message.md`, manda esa versión** (con la
> presentación, la firma y las condiciones de quien envía). Esta es la base genérica. Largo: **≈210–230 palabras** contando saludo, link y firma; el gancho, máx. 2 frases.

## Campos a llenar

| Campo | Qué va | De dónde sale (nunca inventado) |
|---|---|---|
| `{NEGOCIO}` | nombre como lo escribe el negocio | `ficha.md` |
| `{GANCHO}` | 1–2 frases sobre lo que nos gustó de su identidad: su lema citado, su logo/colores, su forma de vender, lo que más celebran sus clientes | `alma.json` (reconocibles, voz), `resenas.md`, `ficha.md` |
| `{MUNDO}` | la idea visual de la página en 4–12 palabras (el objeto del contrato) | `contrato-final.md` / `decision-direccion.md` |
| `{URL}` | link de la página publicada | deploy aprobado |
| `{PRECIO}` | **lo pone el usuario** (no se llena automáticamente) | — |
| `{REMITENTE}` | nombre de quien envía | el usuario |
| `{PERFIL}` | link donde el dueño puede ver quién es (LinkedIn, portafolio) | el usuario |
| `{FUENTE_CONTACTO}` | dónde encontramos el número (Google Maps, su Instagram) | `ficha.md` / `recon/candidatos.csv` |

Reglas del gancho: algo que **solo ese dueño** reconocería; una cita literal entre comillas si
existe; nada de elogios genéricos ("me encanta su comida"); ningún dato que no esté en los
archivos. Si no hay evidencia para un gancho, el mensaje queda `bloqueado` y se reporta.
Escribirlo como lo diría una persona: hechos concretos, sin cierres que remachen ("eso no lo
tiene cualquiera"), sin "esencia", "soluciones" ni "experiencia única". Antes de aprobar, el
mensaje completo pasa por la skill `humanizer` (si el harness la tiene) o por su checklist.

## Orden del envío

1. Imagen o video primero: `entrega/portada-390.png` o `entrega/recorrido.mp4` (`.webm`).
2. Luego el texto, con el link en su propia línea para que WhatsApp muestre la tarjeta OG.

## Texto

---

Cordial saludo, equipo de {NEGOCIO} 👋

Me llamo {REMITENTE} y soy desarrollador de software independiente. Me gustó
mucho su negocio: {GANCHO}

Con eso en mente armé una página para {NEGOCIO}: un catálogo inspirado en {MUNDO}, para que
sus clientes reconozcan la marca apenas la abran. También sirve de menú, porque tiene su carta
y su WhatsApp: el cliente elige y a ustedes les llega el pedido ya escrito.

👉 {URL}

La dejé publicada de forma temporal, como cortesía, mientras deciden si se quedan con ella. Si
les gusta, es suya por {PRECIO}, y puedo encargarme de actualizar el menú, del mantenimiento
mensual si lo necesitan y de cotizarles un dominio propio, todo a un precio muy accesible. Si
no les interesa, no pasa nada: la bajo y borro el material.

Por si quieren saber quién soy: {PERFIL}

Tomé su número de sus canales públicos. Si prefieren que no les vuelva a escribir, me dicen y
listo. ¡Gracias por su tiempo!

{REMITENTE}

---

## Variantes

- **Sin respuesta a los 5–7 días:** un solo recordatorio breve: "Hola, equipo de {NEGOCIO},
  ¿alcanzaron a ver la página? Quedo atento, sin compromiso." Después, no insistir.
- **Respuesta "no":** "¡Gracias por responder! Bajo la página hoy mismo. Mucho éxito." Marcar
  `no-contactar` en `registry.json` y bajar la página.
- **Respuesta "¿cuánto?" o "¿qué incluye?":** precio y qué incluye (la página con su carta y
  pedido por WhatsApp, actualización del menú, mantenimiento opcional, cotización de dominio),
  sin regatear por WhatsApp.

## Formato de `entrega/mensaje.md`

```
# Mensaje · <NEGOCIO>
estado: borrador (falta {URL} y {PRECIO}) | listo-para-aprobar | aprobado | enviado
contacto: <número> · fuente: <Google Maps / Instagram>
adjunto: entrega/portada-390.png (o recorrido.mp4)
fuentes del gancho: <archivo: línea o cita>

<texto>
```
