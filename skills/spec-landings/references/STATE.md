# Estado del pipeline

Fuentes de verdad (en el workspace, `docs/pipeline/state/`):

| Archivo | Qué guarda | Quién escribe |
|---|---|---|
| `registry.json` | modo, alcance de la corrida, un registro por negocio | orquestador (`state.mjs`) |
| `mundos.json` | mundos/objetos/paletas por lote (señal de parecidos, no reserva) | orquestador (`portfolio.mjs`) |
| `calibracion.md` | correcciones humanas a decisiones autónomas | orquestador |
| `recon/candidatos.csv` | embudo de recon acumulativo | orquestador (`build-csv.mjs`) |

Los subagentes **reportan**; el orquestador registra. La memoria del agente no es fuente de
verdad.

## Reglas

1. Cada negocio tiene **una etapa** (`R0`–`R11`) y un **estado**:
   `pendiente · en-curso · bloqueado · listo-para-gate · aprobado · documentado ·
   pendiente-aprobacion · entregado · descartado` (enum en `state.schema.json`).
2. Ningún negocio avanza de etapa sin pasar el gate (`RUBRIC.md`), dejar el artefacto en su
   ruta canónica y registrar la transición.
3. `bloqueado` exige el motivo en `bloqueos[]` y la acción que lo destraba en `proximo[]`.
4. Las decisiones (selector o humano) se registran con
   `state.mjs approve --slug <s> --tipo <shortlist|direccion|estructura|paquete|deploy|envio>
   --por <selector|usuario> --evidencia <decision-*.md> --confianza <alta|media|baja>`.
5. Las revisiones se registran por ronda con `state.mjs review` (`--diseno`, `--acabado`,
   `--fixes-aplicados`, `--nueva-ronda`). R10 cierra solo con `aprobado` + `ship` en la misma
   ronda.
6. `state.mjs queue` deriva la próxima tarea de cada negocio (capa, tarea, prompt) a partir de
   etapa, decisiones registradas y artefactos en disco. El orquestador despacha desde ahí.

## Ciclo de un negocio en la cola

```
A  fuentes + instagram + reseñas → ficha + carta(menu.json) + acopio → alma
   (alma con confianza baja → instagram con sesión, turno exclusivo → alma de nuevo)
B  T1 PRODUCT + 3 direcciones → selector (con señal de parecidos de la ola)
   T2 contrato + 3 estructuras → selector
   T3 paquete completo → revisión integral (selector paquete + revisor de alma)
   → freeze.mjs freeze  (enmienda: unfreeze → diseñador → revisión → freeze)
C  constructor (≠ diseñador) construye el paquete congelado
   (defecto del spec → unfreeze → diseñador)
D  revisión alma + acabado → [fixes del constructor → re-revisión]×≤2
→  documentar → kit de entrega (OG, portada, video, mensaje con gancho)
→  humano: deploy del lote, envío uno a uno → seguimiento del lead
```

## Ejemplo de registro

```json
{
  "slug": "fogon-giron",
  "nombre": "Fogón Girón",
  "zona": "Casco Antiguo, Girón",
  "etapa": "R10",
  "estado": "en-curso",
  "dueno": "agent-7f3c",
  "alma": "alta",
  "material": "real (PDF de carta, 14 fotos ≥900 px, logo png)",
  "comp": { "estado": "aprobado con fixes", "fecha": "2026-11-20" },
  "build": { "estado": "built", "checker": "ok" },
  "review": { "diseno": "fix", "acabado": "fix", "ronda": 1, "fixesAplicados": true },
  "aprobaciones": [
    { "tipo": "shortlist", "fecha": "…", "por": "selector", "criterio": "8/10" },
    { "tipo": "direccion", "fecha": "…", "por": "selector", "criterio": "22/25; TASTE 1,2", "evidencia": "negocios/fogon-giron/decision-direccion.md", "confianza": "alta" }
  ],
  "bloqueos": [],
  "proximo": ["re-revisión ronda 2"],
  "lead": null
}
```

## Corridas anteriores (v0.1)

Los negocios hechos con versiones anteriores del plugin no tienen `fuentes/`, `alma.json` ni `decision-*.md`, y varias
revisiones de alma quedaron en `fix` sin re-revisión. `validate`/`eval` lo muestran como
**avisos**, no errores; la cola no los regresa a etapas anteriores.
