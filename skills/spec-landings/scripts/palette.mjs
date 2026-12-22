// Paleta medida: colores dominantes de imágenes reales del negocio (logo, carta, catálogo).
// Usa el Chromium local (canvas) — sin dependencias de imagen.
// Uso: node palette.mjs <img1> [img2 …] [--colors 8] [--json] [--root <ws>]
// Salida por imagen y combinada: [{ hex, peso }] ordenado por peso. Ignora píxeles
// transparentes. Formatos: png, jpg, webp, gif, svg, avif (lo que abra Chromium).
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { workspaceRoot, loadPlaywright, resolveChrome } from './config.mjs';

const argv = process.argv.slice(2);
const files = []; const opts = {};
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (!a.startsWith('--')) { files.push(a); continue; }
  const n = argv[i + 1];
  if (n !== undefined && !n.startsWith('--')) { opts[a.slice(2)] = n; i++; } else opts[a.slice(2)] = true;
}
if (!files.length) { console.error('Uso: node palette.mjs <img…> [--colors 8] [--json]'); process.exit(2); }
const K = Math.max(2, Math.min(16, Number(opts.colors || 8)));
const root = workspaceRoot(opts.root);
const { chromium } = loadPlaywright(root);
const browser = await chromium.launch({ executablePath: resolveChrome(), headless: true });
const page = await browser.newPage();
await page.setContent('<html><body></body></html>');

// k-means en el navegador sobre una muestra de ≤160 px de lado
async function analyze(file) {
  const abs = path.resolve(file);
  if (!fs.existsSync(abs)) return { file, error: 'no existe' };
  if (fs.statSync(abs).isDirectory()) return { file, error: 'es una carpeta' };
  const buf = fs.readFileSync(abs);
  const ext = path.extname(abs).slice(1).toLowerCase().replace('jpg', 'jpeg').replace('svg', 'svg+xml');
  const dataUrl = `data:image/${ext};base64,${buf.toString('base64')}`;
  return page.evaluate(async ({ dataUrl, K }) => {
    const img = new Image();
    img.src = dataUrl;
    try { await img.decode(); } catch { return { error: 'no se pudo decodificar' }; }
    const s = Math.min(1, 160 / Math.max(img.naturalWidth || 160, img.naturalHeight || 160));
    const w = Math.max(1, Math.round((img.naturalWidth || 160) * s)), h = Math.max(1, Math.round((img.naturalHeight || 160) * s));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0, w, h);
    const d = ctx.getImageData(0, 0, w, h).data;
    const px = [];
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) px.push([d[i], d[i + 1], d[i + 2]]);
    if (!px.length) return { error: 'imagen transparente' };
    // init k-means++ determinista
    const cents = [px[Math.floor(px.length / 2)]];
    while (cents.length < Math.min(K, px.length)) {
      let best = null, bd = -1;
      for (let i = 0; i < px.length; i += 7) {
        const p = px[i];
        const md = Math.min(...cents.map(q => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2));
        if (md > bd) { bd = md; best = p; }
      }
      if (bd <= 0) break;
      cents.push(best);
    }
    let assign = new Array(px.length).fill(0);
    for (let it = 0; it < 12; it++) {
      const sum = cents.map(() => [0, 0, 0, 0]);
      for (let i = 0; i < px.length; i++) {
        const p = px[i]; let bi = 0, bd = Infinity;
        for (let k = 0; k < cents.length; k++) { const q = cents[k]; const dd = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2; if (dd < bd) { bd = dd; bi = k; } }
        assign[i] = bi; const s2 = sum[bi]; s2[0] += p[0]; s2[1] += p[1]; s2[2] += p[2]; s2[3]++;
      }
      for (let k = 0; k < cents.length; k++) if (sum[k][3]) cents[k] = [sum[k][0] / sum[k][3], sum[k][1] / sum[k][3], sum[k][2] / sum[k][3]];
    }
    const counts = cents.map(() => 0); for (const a of assign) counts[a]++;
    const hex = (c) => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
    return {
      size: [img.naturalWidth, img.naturalHeight],
      colores: cents.map((c, k) => ({ hex: hex(c), rgb: c.map(Math.round), peso: +(counts[k] / px.length).toFixed(3) }))
        .filter(x => x.peso > 0).sort((a, b) => b.peso - a.peso),
    };
  }, { dataUrl, K }).then(r => ({ file, ...r }));
}

const results = [];
for (const f of files) results.push(await analyze(f));
await browser.close();

// combinada: fusiona colores casi iguales (distancia RGB < 24), peso promedio por imagen
const merged = [];
const valid = results.filter(r => r.colores);
for (const r of valid) for (const c of r.colores) {
  const m = merged.find(x => Math.hypot(...x.rgb.map((v, i) => v - c.rgb[i])) < 24);
  if (m) { m.peso += c.peso / valid.length; m.fuentes.add(path.basename(r.file)); }
  else merged.push({ hex: c.hex, rgb: c.rgb, peso: c.peso / valid.length, fuentes: new Set([path.basename(r.file)]) });
}
const combinada = merged.sort((a, b) => b.peso - a.peso).slice(0, K)
  .map(x => ({ hex: x.hex, peso: +x.peso.toFixed(3), fuentes: [...x.fuentes] }));

const out = { k: K, imagenes: results.map(r => ({ file: r.file, size: r.size, error: r.error, colores: (r.colores || []).map(({ hex, peso }) => ({ hex, peso })) })), combinada };
if (opts.json) console.log(JSON.stringify(out, null, 2));
else {
  for (const r of out.imagenes) {
    console.log(`\n${r.file}${r.size ? ' (' + r.size.join('×') + ')' : ''}${r.error ? ' — ' + r.error : ''}`);
    for (const c of r.colores) console.log(`  ${c.hex}  ${(c.peso * 100).toFixed(1).padStart(5)}%`);
  }
  console.log('\ncombinada:');
  for (const c of combinada) console.log(`  ${c.hex}  ${(c.peso * 100).toFixed(1).padStart(5)}%  ${c.fuentes.join(', ')}`);
}
process.exit(valid.length ? 0 : 1);
