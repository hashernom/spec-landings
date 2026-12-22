# Material · sourcing, extracción y procedencia

La calidad visual depende sobre todo del material real. Este documento fija cómo se consigue,
cómo se guarda, cómo se verifica y qué se hace cuando no hay.

## 1. Jerarquía de material (de mayor a menor calidad)

1. **Material real del negocio:** fotos de su carta/PDF, catálogo de pedidos, Drive, web,
   redes (con permiso). Es el piso del estándar.
2. **Ilustración vectorial propia:** SVG autorado para objetos, etiquetas, personajes o
   patrones que el mundo necesita y no existen como foto. Nunca "generada por IA" en este
   pipeline.
3. **Stock autorizado:** solo si el usuario lo autoriza y va **etiquetado como demostración**
   ("imagen de referencia, se reemplaza por la del restaurante"). Nunca presentado como real.
4. **Hueco rotulado:** slot de foto/video con etiqueta "pendiente del dueño" y entrada en
   el manifiesto. Es preferible a inventar.

## 2. Fuentes y recetas

### 2.1 PDF de carta (la mejor fuente)
```python
import pymupdf
doc = pymupdf.open("menu.pdf")
# páginas renderizadas (para ver el diseño real del menú)
doc[pno].get_pixmap(dpi=90).save("page.png")
# imágenes embebidas (fotos de platos)
for img in doc.get_page_images(pno, full=True):
    info = doc.extract_image(img[0])
    open(f"img-{img[0]}.{info['ext']}", "wb").write(info["image"])
```
- Si las imágenes son páginas enteras diseñadas (caso frecuente en cartas en PDF), se recortan por plato con
  PIL: cuadrantes + inset para evitar tags de texto; verificar a ojo con contact sheet.
- Guardar las páginas completas como `pliegos/` (sirven de artefacto de autenticidad).

### 2.2 Catálogo de pedidos (ola.click / Cluvi)
- ola.click: las URLs de producto viven en el HTML/API (`assets.olaclick.app/companies/products/images/<size>/…`).
  Suele haber 150 px; tamaños mayores pueden dar 403. 150 px sirve para sellos/miniaturas,
  no para hero.
- Cluvi: SPA; inspeccionar red con Playwright para encontrar el endpoint de productos y sus
  imágenes; si no se puede, usar logo/fondo y pasar a ilustración propia.
- Logo y fondo del negocio suelen estar en `assets.<plataforma>/companies/logos|backgrounds`.

### 2.3 Google Drive
- Carpeta pública: `https://drive.google.com/embeddedfolderview?id=<ID>#list` devuelve HTML con
  nombres y file ids; descargar con `https://drive.google.com/uc?export=download&id=<ID>`.
- Archivo único: `https://drive.google.com/uc?export=download&id=<ID>`.

### 2.4 Instagram / Google Maps
- **Analizar** el estilo (capturas de perfil, destacadas y posts) siempre se puede: es
  evidencia para `alma.json`. Navegación sin sesión por defecto; la sesión del usuario solo
  como respaldo con turno exclusivo (`SWARM.md` §5).
- **Usar** fotos de Instagram en el sitio solo si la corrida lo autoriza
  (`alcance.fotosInstagram: true`), con procedencia en el manifiesto.
- Google Maps: fotos de terceros; no usar sin autorización. El rating y el nº de reseñas sí
  se citan (dato público de la ficha).

### 2.5 Ilustración propia (SVG)
- Objetos del mundo: etiquetas, sellos, patrones, personajes, texturas geométricas.
- Reglas del craft floor: nada de SVG imitando fotos; geometría que se puede especificar
  (formas, líneas, patrones). Nada de `feTurbulence` como sustituto de material.
- Autorar en `arte/` con nombre descriptivo y procedencia "autorado en el proyecto".

## 3. Estructura y manifiesto

```
negocios/<slug>/_material/
  fotos/        fotos reales (webp/jpg) listas para uso
  pliegos/      páginas de carta reales (artefacto)
  arte/         ilustraciones a línea, texturas, SVG propios
  texturas/     textiles/patrones recortados o autorados
  MANIFEST.md   inventario con procedencia y estado
```

`MANIFEST.md` (plantilla `templates/material-manifest.md`) lista cada archivo:
`archivo | tipo (real/propio/stock/pendiente) | origen (URL/ruta/fecha) | uso previsto |
estado (listo/optimizado/pendiente) | nota de derechos`.

## 4. Reglas de calidad

- **Hero:** ≥1200 px de ancho para foto; si solo hay 150 px, no va al hero: va como sello,
  miniatura o se sustituye por ilustración.
- **Fichas de plato:** ≥600 px de ancho; recorte limpio, sin texto de menú encima cuando se
  pueda evitar.
- **Peso:** landing ≤ 2,5 MB de assets críticos; catálogo con `loading="lazy"`; pliegos a
  ~560 px de ancho y calidad 74–80.
- **Formatos:** webp para fotos; SVG para arte; fuentes woff2 (self-hosted o Google con
  fallback). Nada de PNG gigante si puede ser webp.
- **Sin upscaling:** una foto de 150 px no se estira a 800.
- **Logos:** si no hay archivo vectorial, se usa un provisional tipográfico marcado como tal
  o se dibuja si la marca es geométrica simple; nunca se inventa el logo como si fuera real.

## 5. Verificación del material

- [ ] Contact sheet revisada a ojo: se reconoce cada plato/objeto; no hay recortes con texto
      de menú encima (salvo decisión de diseño explícita).
- [ ] Ninguna imagen rota ni 404 (el checker de sitios lo verifica al construir).
- [ ] Cada archivo del manifiesto tiene origen y fecha.
- [ ] Huecos pendientes listados y rotulados en la página.
- [ ] Pesos dentro de presupuesto; lazy-loading probado con scroll-through.

## 5.1 Sin conversores de imagen

Si no hay `cwebp`, ImageMagick ni Python/Pillow/PyMuPDF en el entorno, no bloquees la
corrida: usá SVG propio (arte), dejá las fotos en su formato original si el peso lo permite,
o marca el material como pendiente. Anotá la limitación en `MANIFEST.md` y en el reporte.

## 6. Cuando no hay material (decisión del usuario)

Opciones válidas, en orden:
1. **Ilustración-led:** el mundo se sostiene con objetos y tipografía (válido cuando el negocio tiene identidad gráfica fuerte y pocas fotos).
2. **Stock etiquetado:** solo con autorización y etiqueta de demostración.
3. **Esperar al dueño:** construir con huecos rotulados y no publicar la demo hasta tener
   material real.

La opción se registra en `registry.json` (campo `material`) y en el comp/spec.
