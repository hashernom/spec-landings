# Alma · reconocimiento visual y de carácter (R2.5)

La dirección solo es tan buena como lo que sabemos del negocio. En un primer lote de prueba, cada decisión
humana que se aprobó tenía la misma razón: **"el dueño se reconoce al instante"** (su
cornamenta neón, su tricolor, su liebre de cuadros, su teal y "cambiamos de barco"). Esta
etapa convierte esa intuición en un artefacto medible que el diseñador, el selector y el
revisor de alma usan como verdad.

Corre en la fase A (worker W-ESTILO, `prompts/estilo.md`) en cuanto existen `ficha.md` y
`fuentes/`. No diseña: observa, mide y cita.

## 1. Entradas

- `ficha.md` (datos, IG, Maps, lema, público).
- `fuentes/` (PDF de carta, capturas del catálogo, logo y fondo de la plataforma, fotos del
  local si son públicas en su propio canal).
- `fuentes/instagram/` y, si se usó la ruta de respaldo, `fuentes/instagram-sesion/`: perfil,
  **portadas y fotogramas de las historias destacadas** (suelen tener la carta, combos,
  horarios y el sistema visual más vivo del negocio: plantillas, marcos, stickers,
  tipografías), grilla de posts.
- `resenas.md`: platos más mencionados, palabras del público, momentos de uso.
- `menu.md` (qué venden, cuánto cuesta, cómo lo nombran).

## 2. Qué se extrae

| Bloque | Qué | Cómo se evidencia |
|---|---|---|
| **Marca** | logo (forma, tipo de letra, símbolo), wordmark, monograma | archivo en `fuentes/` + descripción |
| **Paleta medida** | 4–8 colores con proporción, sacados de imágenes reales | `node scripts/palette.mjs <imágenes…> --json` (nunca a ojo) |
| **Tipografía observada** | clase (serif didona, script, slab, stencil, grotesca…) y dónde aparece | archivo/captura |
| **Materiales y objetos** | lo físico del local y su servicio: vajilla, mantel, empaque, letrero, delantal, pizarra, carta impresa | captura o post citado |
| **Rol del lugar** | qué papel cumple el local en la vida del cliente (anfitrión de brunch, maître de cortes, puesto de mercado, bar de barrio) | ficha/IG/reseñas citadas |
| **Ritual** | cómo se pide y se come (al gramo, para compartir, por tiempos, domicilio, menú del día) | carta/IG |
| **Voz** | lema textual, palabras que repiten, tuteo/usted, emojis, idioma mezclado | citas literales |
| **Momento y temperatura** | día/noche, cálido/frío, casual/ceremonial, ticket (rango de precios de `menu.md`) | carta + fotos |
| **Reconocibles** | 3–7 cosas que el dueño reconocería como suyas sin leer el nombre | cada una con fuente |
| **Traiciones** | 3–5 cosas que lo harían sentir ajeno (p. ej. "acero frío en un steakhouse cálido", "agencia de viajes en vez de selva") | razonadas desde la evidencia |
| **Sistema de Instagram** | portadas de destacadas, plantillas de historias, cómo fotografían la comida | capturas de `fuentes/instagram*/` |
| **Voz del público** | cómo describen el lugar quienes van (sin autores) | `resenas.md` |
| **Huecos** | lo que no se pudo ver (sin logo vectorial, sin fotos del local, IG privado) | lista |

## 3. Salidas

`negocios/<slug>/alma.md` (lectura humana, ≤1 página) y `negocios/<slug>/alma.json`:

```json
{
  "slug": "san-marzano",
  "fecha": "2026-11-16",
  "marca": { "logo": "liebre con patrón picnic", "archivo": "fuentes/logo.png", "wordmark": "serif redonda" },
  "paleta": [ { "hex": "#E2722B", "peso": 0.34, "fuente": "fuentes/logo.png", "rol": "marca" } ],
  "tipografia": [ { "clase": "serif redonda", "donde": "logo" } ],
  "materiales": [ "mantel de cuadros naranja/café", "vajilla blanca" ],
  "rol": "anfitrión de todos los momentos: brunch, familia, plan de fin de semana",
  "ritual": [ "brunch", "pedido por Cluvi" ],
  "voz": { "lema": "…cita literal…", "registro": "tuteo cálido" },
  "temperatura": { "momento": "día", "calidez": "cálido", "formalidad": "casual", "ticket": "COP 25.000–60.000" },
  "reconocibles": [ { "que": "la liebre de cuadros", "fuente": "IG + logo" } ],
  "traiciones": [ "fondo oscuro de bar nocturno", "minimalismo frío" ],
  "huecos": [ "vector de la liebre" ],
  "confianza": "alta | media | baja"
}
```

## 4. Gate A3.5

- [ ] `alma.json` válido con todos los bloques (vacío explícito si no hay evidencia).
- [ ] Paleta medida con `palette.mjs` desde ≥1 imagen real del negocio (logo, carta o
      catálogo). Si no hay ninguna imagen, `confianza: "baja"` y el hueco declarado.
- [ ] ≥3 reconocibles, cada uno con fuente.
- [ ] ≥3 traiciones razonadas.
- [ ] Ningún dato inventado; citas literales entre comillas.

`confianza: "baja"` no bloquea, pero obliga a que la dirección (R5) priorice lo verificable
(carta, ritual, nombre) y a que el selector lo pondere.

## 5. Cómo se usa después

- **R5 (dueño):** cada dirección candidata declara qué reconocibles usa y que no cae en
  ninguna traición. Una dirección que no usa ningún reconocible no entra al sorteo.
- **Selector:** el eje "reconocimiento" se puntúa contra `reconocibles`/`traiciones`.
- **R8/R10 (revisor de alma):** "¿el dueño lo reconocería?" se responde con la lista, no
  con opinión.
- **Portafolio:** la paleta medida queda registrada en `portfolio.mjs` como dato informativo (los colores nunca bloquean;
  negocios cercanos).
