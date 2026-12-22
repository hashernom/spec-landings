# Spec Landings en otros harnesses

El pipeline vive en este repo. Hay dos piezas:

| Pieza | DSH | Claude Code / opencode / otros |
|---|---|---|
| **Skill** (`skills/spec-landings/`) | La monta el preset del bundle | Se copia/enlaza en la carpeta de skills del harness |
| **Preset** (`cordis.patch.yml`, locale, icono) | Solo DSH | No aplica: el agente usa sus propias herramientas |

La skill es autosuficiente: `SKILL.md` + `references/` + `templates/` + `scripts/`. No depende
de DSH para leerla ni para correr los scripts.

## Requisitos

1. **Node** (para los scripts).
2. **Chromium** + **playwright-core** (para `verify-site`, `capture-review`, `check-wireframes`).
   Se configuran con `SPEC_LANDINGS_CHROME` y `SPEC_LANDINGS_PLAYWRIGHT`, o con
   `<workspace>/tools/pwcheck` (ver `scripts/config.mjs`).
3. **Impeccable** instalada como skill (`~/.agents/skills/impeccable`) para R5–R10
   (dirección, craft, detector y finish review). Sin Impeccable se puede verificar y
   construir, pero no ejecutar el pipeline de diseño completo.
4. **Workspace** con `recon/`, `negocios/`, `docs/pipeline/state/registry.json`.
   Se crea con `node scripts/scaffold.mjs --root <workspace>`.

## Modelos por nivel (cualquier proveedor)

Los roles declaran un nivel, no un modelo: `volumen` (workers de investigación) y
`criterio` (diseñador, constructor, revisores). **Por defecto todos heredan el modelo del
orquestador**, que es lo normal en harnesses de un solo modelo (DeepSeek, opencode, DSH).
Si el harness permite elegir modelo por subagente, mapealo:

```powershell
$env:SPEC_LANDINGS_MODELS = "volumen=haiku,criterio=sonnet"          # Claude Code
$env:SPEC_LANDINGS_MODELS = "volumen=<modelo-rápido>,criterio=<modelo-fuerte>"  # otro harness
```

o en `docs/pipeline/state/registry.json` → `"modelos": { "volumen": "…", "criterio": "…" }`.
`state.mjs queue` muestra el modelo resuelto por tarea. La independencia de los revisores
viene del contexto limpio (subagente nuevo), no de usar otro modelo.

## Impeccable: una sola fuente

Impeccable puede quedar instalada varias veces (la skill que copia `npx impeccable`, los
agentes que algunos harnesses guardan aparte, el plugin del marketplace de Claude Code) y
cada copia se actualiza por su lado. El plugin fija una sola fuente:

| Harness | Cómo ve Impeccable |
|---|---|
| DSH, Codex, otros que leen `~/.agents/skills` | directo en `~/.agents/skills/impeccable` (la fuente) |
| Claude Code | `~/.claude/skills/impeccable` → enlace a la fuente; agentes en `~/.claude/agents/impeccable-*.md` regenerados desde la fuente; o el plugin `impeccable@impeccable`, si está en la misma versión que la fuente |
| opencode | `~/.config/opencode/skills/impeccable` → enlace; agentes en `~/.config/opencode/agents/` regenerados |
| Cursor, Gemini | enlace si la carpeta de skills existe |

```powershell
node skills/spec-landings/scripts/impeccable-sync.mjs                 # diagnóstico
node skills/spec-landings/scripts/impeccable-sync.mjs --update --fix  # actualizar y unificar
```

Las copias que reemplaza quedan en `~/.impeccable/backups/<fecha>/`.

Después de actualizar, el sync corre `impeccable-compat.mjs`: comprueba que la versión nueva
siga cumpliendo `references/impeccable-contract.json` (lo que el plugin usa de Impeccable).
Si algo se rompió, dice qué punto y en qué etapa del pipeline pega.

## Navegador

Por defecto los agentes navegan **sin sesión** (headless propio o incógnito) y en paralelo.
La sesión de Instagram que el usuario tenga abierta en su navegador es solo respaldo, con
turno exclusivo (`scripts/session-lock.mjs`) y solo lectura (`references/SWARM.md` §5). En
cada harness, "el navegador del usuario" es el que comparte sus sesiones (Claude in Chrome,
la extensión de browse, etc.); el resto de la navegación va por Playwright headless.

## Instalación por harness

Desde la raíz de este repo:

```powershell
# Enlaza la skill en ~/.agents/skills, ~/.claude/skills y ~/.config/opencode/skills
powershell -ExecutionPolicy Bypass -File skills/spec-landings/scripts/install-harness.ps1

# O copia en vez de enlazar (para mandar a otra máquina sin este repo)
powershell -ExecutionPolicy Bypass -File skills/spec-landings/scripts/install-harness.ps1 -Copy -Target "C:\ruta\spec-landings"
```

El script no borra una carpeta real existente: si encuentra algo que no es junction, avisa y
no toca nada. Para desinstalar: `-Remove`.

### DSH

Ya está como bundle `@local/dsh-spec-landings` (preset **Spec Landings** + skill). Si movés el
repo, reinstalá el bundle con `plugin_manager` o copiá la skill a `~/.agents/skills`.

### Claude Code

Como plugin (recomendado): `/plugin marketplace add hashernom/spec-landings` y
`/plugin install spec-landings@spec-landings`. Con el enlace de arriba (no uses las dos vías a la vez):

La skill queda en `~/.claude/skills/spec-landings` (junction a este repo). Se invoca como
cualquier skill: pedile *"cargá la skill `spec-landings` y corré el pipeline para <zona>"*.
También podés crear un comando en `~/.claude/commands/spec-landings.md` con:

```markdown
---
description: Corre el pipeline Spec Landings
---
Cargá la skill `spec-landings` y seguí su runbook. Si falta contexto, preguntá zona/negocio.
```

### opencode

Tres formas de que opencode vea la skill; elegí una:

| Forma | Cuándo |
|---|---|
| `"skills": ["~/spec-landings/skills"]` en `~/.config/opencode/opencode.jsonc` | recomendada: apunta al repo clonado y se actualiza con `git pull` |
| `install-harness.ps1` (arriba) | Windows, si además usás otros harnesses: enlaza la skill en todos |
| copiar `skills/spec-landings/` a `.opencode/skills/` del proyecto | para tenerla solo en ese proyecto |

opencode también lee `~/.agents/skills` y `~/.claude/skills`: si la skill ya está enlazada ahí, no
hace falta nada más. Una ruta relativa en `skills` se resuelve desde la carpeta donde abrís
opencode, así que usá `~/` o una ruta absoluta. Reinicialo después de cambiar la configuración.

**Uso.** *"Usá la skill `spec-landings` y corré el pipeline para <zona>"*. Si preferís un comando,
creá `~/.config/opencode/commands/spec-landings.md` y llamalo con `/spec-landings <zona>`:

```markdown
---
description: Corre el pipeline Spec Landings
---
Cargá la skill `spec-landings` y seguí su runbook para: $ARGUMENTS
Si falta la zona o el tope de negocios, preguntalos.
```

**Modelos.** Todos los subagentes heredan el modelo de la sesión, salvo que definas
`SPEC_LANDINGS_MODELS` (ver «Modelos por nivel») y tu configuración permita elegirlo.

### Otro agente (sin harness con skills)

Pásale la carpeta `skills/spec-landings/` y decile:

> Leé `SKILL.md` y sus `references/`. Tu workspace es `<ruta>`. Seguí el runbook R0–R11;
> los scripts están en `scripts/`. Usá `verify-site.mjs` para verificar y
> `capture-review.mjs` para evidencia. No inventes datos; Impeccable es requisito para R5–R10.

## Verificación rápida

```powershell
node <skill>/scripts/preflight.mjs --root <workspace>
node <skill>/scripts/verify-site.mjs --index <site>/index.html --catalog <site>/catalogo.html `
  --phone 57... --menu <menu.md> --slug <slug> --out <out> --review-dir <review>
node <skill>/scripts/capture-review.mjs --root <workspace> --slug <slug>
node <skill>/scripts/eval.mjs --root <workspace>
```

## Límites

- El preset de DSH no se traduce: en otros harnesses el agente usa sus propias herramientas
  (fs, shell, web, subagentes). La calidad del proceso depende de que las tenga.
- Los scripts están pensados para Windows/PowerShell; en macOS/Linux funcionan con Node, pero
  los defaults de Chromium y las rutas se ajustan por variables de entorno.
- `eval.mjs` valida gates mínimos, no una suite de calidad visual; las evals completas son
  v0.2.
