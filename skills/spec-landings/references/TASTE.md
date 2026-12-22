# Calibración de gusto

El modo autónomo reemplaza checkpoints humanos con un selector. Para que decida como lo
haría el usuario, se calibra con reglas de gusto. Hay dos capas:

1. **Este archivo:** reglas generales, sin nombres de negocios. Salieron de un primer lote
   de 8 restaurantes en el que el usuario revisó cada decisión: aceptó la recomendación del
   agente en todos los casos (6 veces la opción del sorteo, 2 veces otra por convergencia)
   y corrigió un mundo una vez.
2. **`docs/pipeline/state/calibracion.md` del workspace:** las decisiones concretas de ese
   usuario (qué se decidió, qué eligió el humano, por qué). **Gana sobre este archivo** en
   caso de conflicto. Cada vez que el usuario revierte una decisión autónoma, el
   orquestador añade una línea.

## Reglas

1. **Reconocimiento antes que originalidad.** La dirección gana si el dueño ve SU logo, SUS
   colores y SU frase convertidos en un objeto. Original sin reconocible pierde.
2. **El sorteo manda salvo razón concreta.** La opción asignada por `concept-seed` suele ser
   la buena. Se cambia por una traición del alma, una alternativa con claramente más
   reconocibles, o porque quedaría casi igual a otro negocio de la misma ola y zona.
3. **Parecidos: se ponderan, no se prohíben.** Negocios de un mismo rubro comparten colores,
   materiales y conceptos de forma natural; eso no se castiga. Solo pesa (−1 en
   especificidad) que dos negocios de la **misma ola** queden con el mismo objeto o gesto
   firma, y algo más si además están en la misma zona (los dueños se conocen). Si el
   parecido nace del alma real del negocio, gana el alma. Olas anteriores no cuentan.
4. **Premium es cálido.** En categorías de lujo o celebración (steakhouse, vinos, cocina de
   autor) se prefieren materiales cálidos y clásicos (cuero, madera, papel, latón mate)
   frente a acero, cromo, rejillas duras o minimalismo frío.
5. **La función del negocio vuelve objeto.** Puntúa alto la interfaz que presta un rol real
   del local: el maître que pregunta el punto, el letrero que dice si está abierto, la
   comanda que se escribe, el mantel donde se sirve.
6. **Material antes que composición.** Ningún comp se aprueba sin material integrado; un
   hero "título + caja vacía" se rehace.
7. **Densidad.** Los fixes más repetidos son "rellenar el vacío" y "subir la densidad del
   centro". Un primer viewport con aire sin objeto se lee como inacabado.
8. **Honestidad visible.** Huecos rotulados ("pendiente del dueño") y `(por confirmar)` se
   aceptan siempre; inventar nunca.

## Cómo la usa el selector

- Puntúa cada opción con los ejes de `prompts/selector.md`; las reglas 1–5 entran como
  bonificación o penalización explícita, citando el número de regla.
- Lee siempre `calibracion.md` del workspace; si contradice estas reglas, manda esa.
- Si dos opciones empatan (±1 punto), gana la del sorteo (regla 2).
