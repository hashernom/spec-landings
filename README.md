<p align="center"><img src="docs/banner.svg" alt="Spec Landings: de un restaurante sin web a una landing hecha para él" width="100%"></p>

# Spec Landings

Plugin para Claude Code y opencode que busca restaurantes sin web, estudia cada negocio y le
construye una landing propia, con su carta completa y pedido por WhatsApp. Está hecho para desarrolladores
independientes que quieren llegarle al dueño con la página ya terminada.

Un grupo de subagentes hace el trabajo y se revisa entre sí. Tú decides dos cosas: el alcance al
empezar, y qué se publica y se envía al final.

## Instalación

### Claude Code

```text
/plugin marketplace add hashernom/spec-landings
/plugin install spec-landings@spec-landings
```

### opencode

1. Clona el repo en tu carpeta de usuario:

   ```bash
   cd ~
   git clone https://github.com/hashernom/spec-landings.git
   ```

2. Agrega su carpeta `skills` a `~/.config/opencode/opencode.jsonc`. Si el archivo ya existe, suma
   solo la línea `skills`:

   ```jsonc
   {
     "$schema": "https://opencode.ai/config.json",
     "skills": ["~/spec-landings/skills"]
   }
   ```

3. Reinicia opencode. Para actualizar, corre `git pull` dentro de `~/spec-landings`.

Probado con opencode 2.6. Hay más opciones en [HARNESS.md](skills/spec-landings/HARNESS.md#opencode).

### Requisitos para los dos

Necesitas además [Impeccable](https://impeccable.style), que es el motor de diseño, y Playwright
con Chromium para verificar y capturar los sitios:

```bash
npx impeccable install --global
```

```bash
# en la carpeta donde vas a trabajar
npm install playwright-core
npx playwright-core install chromium
```

Para publicar en Cloudflare Pages hace falta `wrangler` con sesión iniciada. Es opcional: sin él,
los sitios quedan listos para publicar.

## Uso

Pídelo en tus palabras, igual en Claude Code que en opencode:

> Corre el pipeline Spec Landings en el centro de mi ciudad: 5 candidatos, construye 1.

El agente comprueba el entorno, prepara la carpeta de trabajo y te pregunta el alcance si falta.
Una corrida completa lanza muchos subagentes y gasta bastantes tokens, así que empieza con un tope bajo.

## Cómo trabaja

```mermaid
flowchart LR
  A["<b>Investigar</b><br/>Maps, Instagram, reseñas,<br/>carta, identidad"] --> B["<b>Diseñar</b><br/>3 direcciones, 3 estructuras,<br/>diseño completo"]
  B --> F{{"Diseño<br/>congelado"}}
  F --> C["<b>Construir</b><br/>otro agente,<br/>sin rediseñar"]
  C --> D["<b>Revisar</b><br/>identidad, acabado,<br/>movimiento"]
  D -- correcciones --> C
  D --> E["<b>Entregar</b><br/>tarjeta, video y mensaje<br/>con tu aprobación"]
```

- **Primero la identidad.** Antes de diseñar se registra qué hace reconocible al negocio y qué lo
  traicionaría. Las direcciones de diseño salen de ahí.
- **Nada inventado.** La carta es un archivo de datos y cada precio del sitio se compara con él. Lo
  dudoso queda marcado «(por confirmar)».
- **Nadie aprueba su propio trabajo.** Quien diseña no elige, quien construye no diseñó, y los
  revisores llegan sin conocer el historial.
- **El resultado se mide.** Se comprueban el pedido, los precios, los anchos de 320 a 1920 px y la
  fidelidad al diseño aprobado.

## Qué obtienes por negocio

| Archivo | Contenido |
|---|---|
| `site/` | landing y catálogo en HTML, CSS y JS, sin frameworks |
| `menu.json` | la carta completa como datos |
| `alma.json` | identidad: colores medidos, voz, qué lo hace reconocible |
| `DESIGN.md` | el sistema de diseño del sitio |
| `entrega/` | tarjeta para compartir, portada, video del recorrido y borrador del mensaje |

## Privacidad y uso responsable

- Los agentes usan información pública y navegan sin sesión. Si no alcanza, pueden leer Instagram
  con la tuya, solo lectura y un agente a la vez.
- No publica ni envía mensajes sin tu aprobación. Cada mensaje se aprueba uno por uno.
- La plantilla del mensaje dice de dónde salió el contacto y ofrece no volver a escribir, pensando
  en la Ley 1581 de Colombia. Revisa las normas de tu país.
- Las fotos y marcas son de cada negocio. Si el dueño no quiere la página, bájala.

## Estado y límites

- Se desarrolla y se prueba en Windows. En macOS y Linux los scripts de Node deberían funcionar, pero no
  se han probado.
- Los prompts y los sitios están en español, con precios en pesos colombianos.
- La calidad visual depende del material que el negocio tenga publicado.
- Las comprobaciones automáticas no lo ven todo: abre cada sitio antes de publicarlo.

## Más detalle

- [Runbook de la skill](skills/spec-landings/SKILL.md) y [etapas y gates](skills/spec-landings/references/PIPELINE.md)
- [Comandos por etapa](skills/spec-landings/references/COMMANDS.md)
- [Otros harnesses](skills/spec-landings/HARNESS.md): opencode, Codex, DSH
- [Cambios por versión](CHANGELOG.md)

Para comprobar el entorno a mano desde una copia del repo:

```bash
node skills/spec-landings/scripts/preflight.mjs
```

## Licencia

[MIT](LICENSE). Impeccable es un proyecto aparte, con su propia licencia, y no viene incluido.
