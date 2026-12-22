# Evaluación y reproducibilidad

La pregunta que responde este documento: **¿otro agente, con solo este plugin, produce un
resultado equivalente a las referencias del workspace?** v0.1 define el protocolo y los gates; la suite completa
llega cuando haya más corridas.

## Criterio de "estandarizado"

Un agente fresco, en una zona nueva y sin acceso a la conversación original:

1. Corre R0–R11 con los artefactos y gates del pipeline.
2. Pasa `eval.mjs` sin errores críticos.
3. Produce un comp que pasa el gate §D y un build con `verify-site` `ok` (index + catálogo).
4. Pasa la revisión de alma y el finish reviewer (`ship`).
5. Su resultado es **equivalente en nivel**, no idéntico: mismo piso de calidad y misma
   estructura de proceso.

Dos corridas distintas deben cumplir 1–5 en dos zonas distintas para declarar el pipeline
estandarizado.

## Casos dorados (golden)

- **Referencias del workspace:** `docs/pipeline/state/referencias.json` (sitios aprobados por el usuario). Son la referencia de
  composición, material, pedido y documentación.
- **Referencia de construcción:** la referencia de construcción en `SPEC_LANDINGS_REFERENCE` (si existe).
- **Comps:** los 7 comps con material de `negocios/*/.impeccable/design-proposal/` como
  ejemplos de siete mundos distintos (si están en el workspace).

## Qué mide `eval.mjs` (v0.1)

Por negocio, según su etapa:
- [ ] `ficha.md`, `menu.md`, `PRODUCT.md`, `contrato-final.md` existen y no están vacíos.
- [ ] `_material/MANIFEST.md` existe con inventario y pendientes.
- [ ] Paquete de diseño congelado (`.impeccable/design-package/` + `FREEZE.json`) o, en corridas v0.1, `design-proposal/comp-390.html` + `spec.md`.
- [ ] `menu.json` válido; `resenas.md`; `fuentes/instagram/`; `decision-*.md`; `entrega/` (OG, mensaje).
- [ ] `site/index.html` + `site/catalogo.html` existen.
- [ ] `.impeccable/review/` tiene revisión de alma y de acabado (o marca `pendiente`).
- [ ] `DESIGN.md` + `.impeccable/design.json` existen al final.
- [ ] `registry.json` válido y con etapa/estado.

No mide belleza: eso lo hacen los gates §D/E.

## Protocolo de prueba de reproducibilidad

1. Prepara un workspace vacío con `scaffold.mjs`.
2. Da al agente **solo** el plugin y una zona/negocio nuevo.
3. Ejecuta en `autonomous` (el selector decide) y, en paralelo y a ciegas, pide a un humano
   que elija dirección y estructura sobre las mismas `direcciones.md`/wireframes. La tasa
   de coincidencia selector↔humano es la métrica de calibración (objetivo ≥75 %); cada
   desacuerdo va a `calibracion.md`.
4. Mide: etapas completadas, gates pasados, incidencias de anti-patrones, tiempo, y
   comparación ciega del paquete/sitio contra las referencias del workspace (2 revisores).
5. Registra el resultado en `docs/pipeline/evals/<fecha>-<zona>.md`.
6. Si falla, el hueco va al pipeline (no al agente): plantilla, gate o instrucción.

## Métricas mínimas por corrida

| Métrica | Objetivo |
|---|---|
| Gates pasados a la primera | ≥70 % |
| Anti-patrones detectados | 0 en build final |
| Cobertura de carta | ≥98 % |
| Checker `ok` en ambas páginas | sí |
| Revisión de alma | aprobado |
| Finish reviewer | `ship` |
| Datos inventados | 0 |
| Tiempo hasta comp aprobado | registrar para calibrar |
| Coincidencia selector↔humano (dirección/estructura) | ≥75 % |
| Pares de la misma ola con mismo objeto y gesto | registrar (debería ser raro) |
| Rondas de fixes por negocio | ≤2 |
| Negocios escalados al humano | registrar (debería bajar con la calibración) |
