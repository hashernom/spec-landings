// Descarga imágenes públicas del negocio a _material/, con procedencia en descargas.json.
// Entrada: el JSON de imágenes de scrape-page.mjs ([{ "src", "alt" }]).
// Uso: node download-material.mjs --slug <slug> --images recon/raw/pages/<slug>.images.json
//      [--root <workspace>] [--fuente <url de la página>] [--picks "Plato A|Plato B"] [--max 40]
// Sin --picks baja todas las que tienen alt (hasta --max).
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs, workspaceRoot } from '../config.mjs';

const args = parseArgs();
if (!args.slug || !args.images) { console.error('Faltan --slug y/o --images'); process.exit(2); }
const imgs = JSON.parse(fs.readFileSync(args.images, 'utf8'));
const base = path.join(workspaceRoot(args.root), 'negocios', args.slug, '_material');
for (const d of ['fotos', 'pliegos', 'arte', 'texturas', 'brand']) fs.mkdirSync(path.join(base, d), { recursive: true });

const picks = args.picks ? String(args.picks).split('|').map(s => s.trim()) : null;
const esMarca = (i) => /\/brands?\/|logo/i.test(i.src);
const elegidas = imgs.filter(i => /^https?:/.test(i.src) && i.alt && !esMarca(i) && (!picks || picks.includes(i.alt))).slice(0, Number(args.max || 40));
const marca = imgs.find(i => /^https?:/.test(i.src) && esMarca(i));
const headers = { 'user-agent': 'Mozilla/5.0', ...(args.fuente ? { referer: args.fuente } : {}) };
const EXT = { 'image/webp': '.webp', 'image/jpeg': '.jpg', 'image/png': '.png', 'image/avif': '.avif', 'image/svg+xml': '.svg', 'image/gif': '.gif' };
const nombre = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'imagen';

async function bajar(src) {
  const res = await fetch(src, { headers });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const ext = EXT[(res.headers.get('content-type') || '').split(';')[0].trim()];
  if (!ext) throw new Error('no es una imagen: ' + res.headers.get('content-type'));
  return { src, ext, buf: Buffer.from(await res.arrayBuffer()) };
}
const out = [], usados = new Set();
async function guardar(img, carpeta, id) {
  try {
    // algunos menús digitales publican miniaturas con una versión grande al lado
    const grande = img.src.replace(/-thumbnail(\.\w+)$/, '-large$1');
    const r = await bajar(grande).catch(e => { if (grande === img.src) throw e; return bajar(img.src); });
    let n = id;
    for (let k = 2; usados.has(carpeta + n); k++) n = id + '-' + k;
    usados.add(carpeta + n);
    const rel = carpeta + '/' + n + r.ext;
    fs.writeFileSync(path.join(base, rel), r.buf);
    out.push({ archivo: rel, origen: r.src, bytes: r.buf.length, alt: img.alt || 'logo' });
    console.log('OK', rel, r.buf.length, 'bytes');
  } catch (e) { console.log('FAIL', img.alt || img.src, e.message); }
}
for (const i of elegidas) await guardar(i, 'fotos', nombre(i.alt));
if (marca) await guardar(marca, 'brand', args.slug + '-logo');
fs.writeFileSync(path.join(base, 'descargas.json'), JSON.stringify({ fuente: args.fuente || null, fecha: new Date().toISOString().slice(0, 10), archivos: out }, null, 2), 'utf8');
console.log('descargados:', out.length, 'de', elegidas.length + (marca ? 1 : 0));
process.exit(out.length ? 0 : 1);
