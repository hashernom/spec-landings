# Entrega y venta · de landing aprobada a propuesta enviada

El pipeline no termina en el HTML: termina cuando el dueño recibe la propuesta y el lead
queda registrado. Todo lo preparatorio se hace solo; publicar y contactar exigen el sí
humano: **el deploy se aprueba una vez por lote** (lista de negocios + destino) y **cada
mensaje se aprueba uno a uno**. Así un lote de 20 sitios cuesta 1 + 20 decisiones rápidas,
no un ida y vuelta por etapa.

## 1. Cierre técnico (R11)

1. **Documentación:** `DESIGN.md` + `.impeccable/design.json` (documenter Impeccable, scan
   mode). Tokens reales del build; sin inventar sistema.
2. **Galería:** `sitios-galeria.html` con los 8 sitios, capturas 390/1440 y enlaces a
   `site/index.html`, `site/catalogo.html` y `DESIGN.md`.
3. **Publicación:** Cloudflare Pages por defecto (`deploy-pages.mjs`), subdominio gratuito
   `https://<slug>.pages.dev`, sin build step (Direct Upload de `site/`). El script
   absolutiza `og:image`/`og:url`/`twitter:image`/`canonical`, verifica home + catálogo + OG
   en 200, escribe `deploy` en `registry.json` y rellena `{URL}` en el mensaje. Alternativas
   equivalentes (Vercel/Netlify) solo si el humano lo pide; el pipeline asume Pages.
4. **Checklist de publicación:** `_headers`/caché si aplica; OG tags **absolutos**; favicon;
   peso; `robots`; sin datos privados; "(por confirmar)" visibles; links externos con
   `rel="noopener"`; `https` y sin mixed content.

## 2. Mensaje al dueño (WhatsApp)

- Uno a uno, desde el WhatsApp del desarrollador, tono cercano y breve (es un desarrollador
  independiente, no una agencia).
- Estructura: saludo con el nombre del negocio + qué se hizo (landing con su carta real,
  su marca, pedido por WhatsApp) + link + una pregunta concreta (¿le gustaría que la
  ajustemos/publicarla?) + oferta de precio (`{PRECIO}`, lo fija el usuario) + opción de no volver a
  escribir.
- Plantilla: `docs/pipeline/delivery-message.md` del workspace si existe; si no,
  `templates/delivery-message.md`.
- **Ley 1581 (Colombia):** contactar solo por canales que el negocio publica; decir de dónde
  sale el contacto; ofrecer no volver a escribir; no insistir tras un no.
- No enviar nada sin aprobación del usuario; no hacer pedidos ni iniciar sesión en cuentas
  del negocio.

## 3. Seguimiento del lead

Estados en `registry.json` (`lead`):
`pagina-lista → enviado → respondio → reunion → vendido | descartado | no-contactar`.

Registrar fecha de cada transición y la respuesta (sin copiar datos sensibles innecesarios).
Si el dueño pide cambios, vuelve a R8/R9 con el mismo gate (no se parchea en producción sin
pasar revisión).

## 4. Qué se entrega si compra

- `site/` completo (HTML/CSS/JS + assets), listo para su dominio.
- `DESIGN.md` para que cualquier agente futuro respete la marca.
- Lista de material pendiente que él debe entregar (logo vector, fotos propias, video,
  horarios definitivos, permisos).
- Guía mínima de mantenimiento: dónde cambiar precios (data.js o el archivo que el build
  defina), cómo publicar, a quién escribir.
- La demo se retira o se redirige si no compra (acordado con el usuario).

## 5. Gate de entrega (RUBRIC §F)

- [ ] `DESIGN.md` + `design.json` con tokens reales.
- [ ] Galería generada y navegable.
- [ ] URL pública verificada (`deploy-pages.mjs`: home, catálogo y OG en 200) y registrada en
      `registry.json` → `deploy.url`; `{URL}` rellena en `entrega/mensaje.md`.
- [ ] Si no hay credenciales de Cloudflare: negocio marcado `listo-para-publicar` y el hueco
      declarado en el reporte (no se publica sin el sí humano).
- [ ] Mensaje aprobado por el usuario y enviado solo a contactos públicos.
- [ ] `registry.json` actualizado (etapa, URL, lead, fecha).
- [ ] Material pendiente del dueño listado y visible en la página.
