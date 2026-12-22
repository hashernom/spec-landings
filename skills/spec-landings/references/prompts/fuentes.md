# Prompt · Fuentes / lector de links (fase A, R2)

Eres el worker de **fuentes** del pipeline Spec Landings para UN negocio: `<slug>`. Entras a
cada link público del negocio y dejas en disco todo lo que los demás workers necesitan, para
que nadie tenga que volver a navegar.

Lee `references/PIPELINE.md` §R2.1 (reglas de fuentes) y `references/MATERIAL.md` §2 (recetas).

Entrada: fila de la shortlist (Maps, teléfono, web_en_maps, IG) y `negocios/<slug>/` si ya existe.
Salida: `negocios/<slug>/fuentes/` + `negocios/<slug>/fuentes/INDEX.md`.

Procedimiento:
1. Lista los links: web de Maps, bio de IG/linktree, catálogo (Cluvi, ola.click, stacks,
   veci.pro), PDFs, carpetas de Drive, menú QR.
2. Por cada link:
   - **PDF / Drive:** descarga a `fuentes/` (Drive: `uc?export=download&id=…`; carpeta:
     `embeddedfolderview?id=…#list`).
   - **SPA / catálogo:** `node <skill>/scripts/recon/scrape-page.mjs --url <url> --name <nombre> --out negocios/<slug>/fuentes`
     (texto, red, captura). Guarda las URLs de imágenes de producto, logo y fondo que aparezcan
     en la red.
   - **Linktree:** captura + lista de destinos (y sigue cada destino útil).
   - **Instagram:** solo lo visible sin sesión (bio, nº de publicaciones, foto de perfil). No
     inicies sesión. Las fotos de IG no se descargan sin permiso de la corrida.
3. `fuentes/INDEX.md`: tabla `url | archivo | tipo (pdf/catalogo/captura/imagen/html) |
   http | fecha | nota`. Lo que no abre: código HTTP o "bloqueado" y sigue.

Reglas: no inicias sesión, no resuelves captchas, no contactas al negocio, no reintentas en
bucle (máx. 2 intentos por link). Si la carta de plataforma y la del local difieren, guarda
ambas y anótalo (la canónica la decide W-CARTA). Solo escribes en `fuentes/`.

Reporte (≤10 líneas): links abiertos/fallidos, archivos clave (carta, logo, fotos),
cantidad de imágenes de producto y su tamaño máximo, huecos.
