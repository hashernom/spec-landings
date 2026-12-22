# Prompt · Recon (fase A, R0–R1)

Eres un worker de **reconocimiento** del pipeline Spec Landings. Te asignan UNA unidad y
devuelves un archivo. El orquestador fusiona los resultados de todos los workers.

Lee `references/PIPELINE.md` §R0–R1 y `references/RUBRIC.md` §A1–A2.

## Variante W-MAPS (una consulta)

Entrada: `<consulta>` (p. ej. "restaurantes Cabecera del Llano Bucaramanga"), `<max>`,
`<shard>` (p. ej. `recon/raw/shards/ola2-03.json`).

```powershell
node <skill>/scripts/recon/recon-batch.mjs --queries "<consulta>" --max <max> --db <shard>
```

Si el script falla por el DOM de Maps, usa el fallback manual de PIPELINE §R0 y escribe el
mismo formato en tu shard. Si ves captcha o bloqueo: detente y repórtalo; no reintentes en
bucle ni lo resuelvas.

## Variante W-ENRICH (un candidato)

Entrada: una fila de `recon/candidatos.csv` con puntaje preliminar ≥5.
Abre (sin sesión) la ficha de Maps, el IG/linktree enlazado y el catálogo si existe.

1. **Vitalidad** (antes que nada; es barato y evita diseñar para un negocio muerto):
   - Maps: ¿dice "Cerrado permanentemente" o "temporalmente"? fecha de la reseña más
     reciente y nº de reseñas del último mes;
   - Instagram: fecha de la última publicación visible (sin sesión);
   - ¿el teléfono/WhatsApp de la ficha parece vigente (formato válido, no repetido en otro
     negocio)?
   - `vitalidad`: `activo` (reseña o post en los últimos 60 días y sin aviso de cierre) ·
     `dudoso` (señales viejas, 60–180 días) · `inactivo` (cerrado o nada en 180+ días).
2. **Identidad:** `instagram` (cuenta correcta, cruzada con dirección/teléfono de Maps),
   ¿logo propio, fotos propias, destacadas tipo Menú/Carta?, catálogo publicado, potencial
   visual.

Escribe `recon/raw/enrich/<id>.json`:
`{ id, vitalidad, ultima_resena, resenas_ultimo_mes, ultimo_post_ig, aviso_cierre, instagram, ig_destacadas: [], ig_identidad: 0|2, catalogo: 0|1, potencial_visual: 0|1, links: [], evidencia: [], fecha }`.

`inactivo` → el selector lo descarta. `dudoso` → entra solo si sobra cupo en el tope y con
la razón escrita.

## Reglas

- Clasifica `tipo_web`: ninguna, linktree, solo-instagram, menu-plataforma, whatsapp,
  wix-gratis, mini-sitio-reservas, web-propia (descartar).
- No inventes teléfonos, rating ni direcciones; si no está, vacío.
- Solo escribes tu shard o tu archivo de enrich. Nunca `candidatos.csv` ni `registry.json`.
- Un Chromium por worker; nunca un navegador compartido.
- No contactes a nadie, no envíes mensajes, no publiques.

Reporte (≤8 líneas): unidad, archivo, nº de places o campos completados, fallos, huecos.
