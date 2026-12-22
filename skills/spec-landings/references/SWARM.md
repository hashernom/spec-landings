# Swarm · cómo se reparte el trabajo

El pipeline está pensado para producir muchas landings a la vez y en cualquier harness
(Claude Code, DeepSeek, opencode, DSH…). El trabajo se divide en cuatro fases con reglas
distintas de contexto y escritura, más revisores frescos entre ellas.

```
                             ORQUESTADOR (hilo principal)
          estado · cola · gates · portafolio de mundos · congelamiento · reporte
   │                     │                         │                       │
FASE A                FASE B                    FASE C                  FASE D
INVESTIGACIÓN         PAQUETE DE DISEÑO         CONSTRUCCIÓN            REVISIÓN
workers de volumen,   1 diseñador por negocio   1 constructor por       revisores frescos:
1 unidad cada uno,    + Impeccable; un revisor  negocio (≠ diseñador)   alma + acabado
en paralelo           elige en cada paso;       implementa el paquete   (+ re-revisión)
                      termina CONGELADO         congelado, no inventa
```

## 0. Modelos: niveles, no marcas

El plugin no asume ningún proveedor. Cada rol declara un **nivel**:

| Nivel | Roles | Por defecto |
|---|---|---|
| `volumen` | workers de la fase A | **el mismo modelo del orquestador** |
| `criterio` | diseñador, constructor, selector, revisores, documenter | **el mismo modelo del orquestador** |
| `orquestador` | coordinación | el de la sesión |

Si el harness permite elegir modelo por subagente, se mapea así (opcional):

- variable `SPEC_LANDINGS_MODELS="volumen=haiku,criterio=sonnet"` (Claude Code), o
  `"volumen=deepseek-flash,criterio=deepseek-pro"`, etc.;
- o en `registry.json`: `"modelos": { "volumen": "…", "criterio": "…" }`.

`state.mjs queue` muestra el nivel y el modelo resuelto de cada tarea. Si no hay mapeo, todo
hereda el modelo del orquestador: es la configuración normal en harnesses de un solo modelo.

**La independencia de los revisores no depende del modelo**: viene del **contexto limpio**.
Un revisor es un subagente nuevo que no vio la conversación del diseñador ni del
constructor; recibe solo archivos y evidencia. Con un solo modelo, eso basta.

## 1. Fase A · Investigación (workers de volumen)

Tareas mecánicas, repetitivas o de lectura. Cada worker recibe **una unidad** y devuelve un
archivo y un reporte corto.

| Worker | Unidad | Etapa | Prompt | Escribe |
|---|---|---|---|---|
| W-MAPS | 1 consulta de Maps | R0 | `recon` | `recon/raw/shards/<ola>-NN.json` |
| W-ENRICH | 1 candidato: vitalidad + identidad | R1 | `recon` §enrich | `recon/raw/enrich/<id>.json` |
| W-FUENTES | 1 negocio: cada link público | R2 | `fuentes` | `negocios/<slug>/fuentes/` |
| W-INSTAGRAM | 1 negocio: perfil, destacadas, posts | R2 | `instagram` | `fuentes/instagram/` (o `instagram-sesion/`) |
| W-RESENAS | 1 negocio: reseñas de Google | R2 | `resenas` | `negocios/<slug>/resenas.md` |
| W-FICHA | 1 negocio | R2 | `ficha` | `ficha.md` |
| W-CARTA | 1 fuente de carta | R3 | `carta` | `menu.json` (+ `menu.md` generado) |
| W-MATERIAL | 1 negocio: acopio | R7a | `material` | `_material/` + `MANIFEST.md` |
| W-ESTILO | 1 negocio: alma | R2.5 | `estilo` | `alma.json` + `alma.md` |

Orden dentro de un negocio: **fuentes + instagram + reseñas** (en paralelo) → **ficha +
carta + acopio** (en paralelo) → **estilo** (lee todo lo anterior). Entre negocios, todo en
paralelo.

Reglas:
1. **Una unidad, un archivo.** El worker solo escribe en su ruta. Nunca en `registry.json`,
   `candidatos.csv`, `mundos.json` ni en archivos de otro negocio.
2. **Idempotente:** si su salida ya existe y está completa, lo reporta y no la rehace.
3. **Evidencia:** cada dato con URL/archivo y fecha. Lo que no se ve, vacío.
4. **Navegación sin sesión por defecto** (ver §5). Cada worker usa su propio navegador
   headless o una ventana incógnito: así pueden ir muchos en paralelo, sin colas.
5. **Tamaño de ola:** 4–8 workers a la vez (ajustable al tope). Captcha o bloqueo → se
   detiene y lo reporta; nunca lo resuelve ni reintenta en bucle.
6. **Reporte** (≤15 líneas): `unidad · archivo · ok/parcial/falló · huecos`.

## 2. Fase B · Paquete de diseño (diseñador + revisor que elige)

**Todo el diseño se decide antes de escribir una línea del sitio.** Un **diseñador** por
negocio (`prompts/disenador-negocio.md`, nivel `criterio`, con Impeccable) produce; un
**revisor fresco** (`prompts/selector.md`) elige o aprueba en cada paso. El diseñador nunca
elige entre sus propias opciones.

| Tramo | Produce el diseñador | Decide el revisor |
|---|---|---|
| T1 | `PRODUCT.md` + 3 direcciones + contratos borrador | dirección (con la señal de parecidos de la ola) |
| T2 | `contrato-final.md` + surface brief + 3 estructuras (wireframes) | estructura (o híbrido) |
| T3 | **paquete completo**: material curado, comp de la landing completa y del catálogo, estados, copy, sistema de diseño, mapa de material, tarjeta OG | revisión integral (selector modo `paquete` + revisor de alma + portafolio) |

Si la revisión integral aprueba, el orquestador **congela** el paquete
(`freeze.mjs freeze`): queda una huella de cada archivo y desde ese momento el diseño no se
toca sin enmienda (`freeze.mjs unfreeze --motivo …` → diseñador corrige → nueva revisión
integral → nuevo congelamiento).

## 3. Fase C · Construcción (constructor ≠ diseñador)

Un **constructor** por negocio (`prompts/constructor.md`, nivel `criterio`), **distinto del
diseñador**, implementa el paquete congelado con el motor común (`assets/motor/`) y la carta
generada desde `menu.json`. No reinterpreta ni inventa.

Si para construir tiene que decidir algo que el paquete no dice (un estado no diseñado, un
texto que falta, un tamaño ambiguo), **no lo inventa**: lo anota en
`.impeccable/defectos-spec.md` como `- [ ] …` y sigue con lo demás. Un defecto abierto
devuelve el negocio al diseñador por enmienda. Así se mide si el paquete era realmente
sólido, y el diseñador aprende qué le falta especificar.

## 4. Fase D · Revisión

Revisores frescos (`revisor-diseno`, `finish-reviewer` y, si hay interacción animada, `motion-reviewer`) comparan **el sitio contra el
paquete congelado** (no contra el wireframe ni contra su gusto). Los fixes los aplica el
constructor en un lote; vuelven los revisores (frescos otra vez) hasta `aprobado` +
`ship` + movimiento `ship`. Máximo 2 rondas; a la tercera, se escala. Luego DOCUMENTER y kit de entrega.

## 5. Navegación y la sesión de Instagram del usuario

**Regla por defecto: navegar sin sesión.** Todos los agentes navegan en un navegador
headless propio o en una ventana incógnito, sin cuentas iniciadas. Así trabajan en paralelo
sin turnos y sin tocar cuentas del usuario.

**Ruta de respaldo: la sesión autenticada del usuario.** El navegador del usuario tiene
Instagram con sesión iniciada. Un agente puede usarla **solo** cuando la vía sin sesión no
alcanzó para entender el negocio. Criterios de "no alcanza" (cualquiera):

- Instagram muestra muro de inicio de sesión y no se ven las destacadas ni los posts;
- `alma.json` quedó con `confianza: "baja"`;
- la carta no aparece en ninguna fuente pública pero el perfil tiene destacadas tipo
  "Menú/Carta/Combos/Precios";
- no hay logo legible ni ≥6 imágenes propias del negocio en las fuentes públicas.

Cómo se usa (sin excepciones):
1. Pedir turno: `node scripts/session-lock.mjs acquire --who <slug> --recurso instagram`.
   Si responde ocupado (exit 3), seguir con otra tarea y reintentar después; **nunca** dos
   agentes en la sesión a la vez.
2. Solo **lectura** del perfil del negocio: bio, destacadas (cada fotograma), posts. Prohibido
   dar like, seguir, comentar, enviar mensajes, ver historias de cuentas personales o
   cambiar cualquier ajuste. Nunca escribir ni ver contraseñas o códigos.
3. Volumen bajo: un perfil por turno, sin recorrer cuentas ajenas al negocio.
4. Guardar en `fuentes/instagram-sesion/` (separado de lo público) con fecha.
5. Liberar el turno: `session-lock.mjs release --who <slug>`. El turno caduca solo (15 min).
6. Si Instagram pide verificación, captcha o algo raro en la cuenta: detenerse, liberar el
   turno y reportarlo al orquestador (se escala al usuario).

Riesgo conocido: automatizar la lectura con una cuenta iniciada puede contrariar los
términos de Instagram y llevar a restricciones de la cuenta. Por eso es respaldo, de bajo
volumen y en turno exclusivo. El uso queda registrado en
`docs/pipeline/state/instagram-sesion.log`.

## 6. El orquestador

- Único que escribe `registry.json`, `candidatos.csv` (vía script), `mundos.json`,
  `calibracion.md`, `direcciones-elegidas.md`, los `FREEZE.json` (vía `freeze.mjs`) y la galería.
- Despacha desde `state.mjs queue`: lanza en paralelo todo lo que no depende entre sí.
- Señal de parecidos entre negocios de la **misma ola** (`portfolio.mjs check --lote <ola>`),
  que le pasa al selector, no al diseñador. **No le da al diseñador la lista de mundos de otros
  negocios ni de olas anteriores**: el diseñador trabaja desde el alma de su negocio, sin
  restricciones heredadas.
- Asigna diseñador y constructor **distintos** por negocio y lo registra
  (`state.mjs set --slug … --dueno <id-diseñador>`; el constructor va en `build.agente`).
- No diseña ni construye. No suaviza veredictos.

## 7. Concurrencia

| Recurso | Dueño único |
|---|---|
| `recon/raw/shards/<archivo>`, `recon/raw/enrich/<id>.json` | su worker |
| `negocios/<slug>/fuentes/`, `resenas.md`, `ficha.md`, `menu.json`, `alma.*`, `_material/` en bruto | workers de fase A (antes de T1) |
| `negocios/<slug>/` (diseño, `.impeccable/design-package/`) | diseñador, hasta el congelamiento |
| `negocios/<slug>/site/`, `.impeccable/defectos-spec.md` | constructor |
| `.impeccable/review/revision-*.md`, `decision-*.md` | el revisor correspondiente |
| `docs/pipeline/state/*`, galería, `FREEZE.json` | orquestador |
| sesión autenticada de Instagram | quien tenga el turno (`session-lock.mjs`) |

## 8. Escalado y presupuesto

- El usuario fija al arrancar **zona(s) y tope**. Dentro del tope no se vuelve a preguntar.
- Sin tope explícito: R0 se limita a 3–5 candidatos (`express`).
- Embudo típico por ola: 30–60 candidatos → filtro de vitalidad → 8–15 en shortlist → todos
  investigados → los que tienen material suficiente pasan a diseño.
- Un worker que falla dos veces en la misma unidad la marca `por-verificar` y se sigue. Un
  negocio que falla dos veces un gate creativo se escala al final (`MODES.md`), sin frenar el
  lote.
