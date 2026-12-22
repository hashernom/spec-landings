# Modos de operación

El modo se elige al arrancar y se registra en `registry.json` (`mode`). **El modo por
defecto es `autonomous`**: el plugin existe para producir volumen, y en un primer lote de prueba el humano
aprobó prácticamente todas las recomendaciones del agente (ver `TASTE.md`). Lo que se
automatiza son las decisiones de diseño; lo que nunca se automatiza es publicar y contactar.

## Resumen

| Decisión | `autonomous` (default) | `hybrid` | `assisted` | `express` |
|---|---|---|---|---|
| Zona(s) y tope de la corrida | **humano, al inicio** | humano | humano | humano (3–5 candidatos) |
| R1 shortlist | selector + fórmula | selector | humano | selector |
| R5 dirección | selector (calibrado) | humano | humano | selector |
| R6 estructura | selector | selector | humano | selector |
| R8 paquete de diseño (antes de congelar) | selector + revisor de alma | igual; humano si hay cambio de mundo | humano | selector |
| R10 ship | finish reviewer + revisor de alma | igual | igual + humano | — |
| R11 deploy | **humano, una vez por lote** | humano | humano | — |
| R11 envío al dueño | **humano, uno a uno** | humano | humano | — |

## `autonomous` (default para producción)

El humano interviene **dos veces**: al inicio (alcance) y al final (publicar y enviar). En
medio, cada checkpoint lo resuelve un **selector independiente** (`prompts/selector.md`) que
no es el diseñador del negocio, puntúa con la rúbrica + `ALMA` + `TASTE`, y deja la decisión
registrada con evidencia:

```json
{ "tipo": "direccion", "fecha": "…", "por": "selector", "criterio": "RUBRIC A6 + TASTE 1,2; 21/25", "evidencia": "negocios/<slug>/decision-direccion.md" }
```

Reglas:
1. **R1:** shortlist = puntaje ≥7 + contactable + dentro del tope. Si ninguno llega a 7, el
   orquestador amplía la búsqueda dentro del tope; si sigue sin haber, toma los 2 mejores
   ≥6 con la excepción escrita (no baja el umbral en silencio).
2. **R5:** el diseñador propone 3 direcciones; el orquestador anota posibles parecidos dentro
   de la ola (`portfolio.mjs check --lote <ola>`, orientativo, nunca veta); el selector elige y
   escribe `decision-direccion.md`. El diseñador escribe `contrato-final.md` en T2 a partir de
   esa decisión, y el orquestador registra el mundo (`portfolio.mjs claim --lote <ola>`).
3. **R6:** el selector elige la estructura con mejor M·N·S·E y puede ordenar un híbrido
   ("base opción 1 + buscador de la 2") como hacen los mejores veredictos de estructura.
4. **R8:** el paquete completo pasa con la completitud y el gate D (≥4 por eje, ≥18/25,
   binarios); con `Aprobado` el orquestador lo congela. `Condicional` o `Rechazado` vuelven al
   diseñador con los fixes.
5. **R10:** nadie autoproclama `ship`. El revisor de alma debe terminar en `aprobado`
   (re-revisión tras los fixes) y el finish reviewer en `ship`.
6. **R11:** documentación, galería, configuración de deploy y borradores de mensajes se
   preparan solos. Publicar requiere un **sí del humano por lote** (lista de negocios + URL
   destino); cada mensaje al dueño requiere su **sí individual**. Ver `DELIVERY.md`.

### Escalado (cuándo se vuelve a preguntar)

El orquestador detiene **ese negocio** (no la corrida) y lo marca `bloqueado` con la razón
en estos casos; al final de la corrida los presenta juntos al humano:

- dos `rehacer`/`Rechazado` seguidos en el mismo gate creativo;
- ninguna dirección supera 18/25 en el selector;
- `alma.json` con `confianza: "baja"` **y** sin material real (no hay qué reconocer);
- dato crítico contradictorio que cambia la página (dirección/sede, precios por gramo,
  ¿hace domicilios?) sin forma de resolverlo desde las fuentes;
- permiso de material dudoso (fotos de terceros, IG privado).

Escalar no es fallar: el resto del lote sigue.

### Revertir

Toda decisión autónoma queda en `registry.json` y en el reporte final. Si el humano revierte
una, el orquestador registra la corrección en `docs/pipeline/state/calibracion.md` (qué
decidió el selector, qué eligió el humano, por qué) y, si cambia el mundo, escribe la
enmienda (`templates/direction-amendment.md`).

## `hybrid`

Igual que `autonomous`, pero la **dirección (R5)** la elige el humano a partir de la página
de decisión del selector (las 3 opciones puntuadas con su recomendación). Útil para las
primeras olas en una ciudad o categoría nueva, hasta que `calibracion.md` acumule decisiones.

## `assisted`

El agente se detiene en R1, R5, R6, R8 y R10 y espera respuesta. Si no hay humano, el negocio
queda `bloqueado` en ese checkpoint; no se inventa la decisión. Para clientes que pagan por
participar del diseño.

## `express` (validación rápida)

- R0/R1: 3–5 candidatos; shortlist con la fórmula (excepción documentada si ninguno llega
  a 7).
- R2/R3/R2.5: ficha, carta completa y alma del elegido.
- R5/R6: proceso normal, decide el selector.
- R7/R8: material mínimo y comp del primer viewport (no se exige el paquete completo).
- R9–R11 **no se ejecutan**. Resultado: go/no-go de diseño. `mode: "express"`,
  `alcance: "validacion"`.

## Qué nunca se automatiza

- Inventar datos.
- Publicar un sitio o enviar un mensaje sin el sí humano correspondiente.
- Cambiar el mundo visual sin enmienda.
- Saltarse un gate porque "ya se ve bien".
- Resolver captchas, iniciar sesión en cuentas del negocio o usar fotos de terceros sin
  permiso.
