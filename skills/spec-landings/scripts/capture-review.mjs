// Captura canónica de evidencia para R10.
// Genera en <business>/.impeccable/review/:
//   mobile.png / desktop.png          landing full-page (390 / 1440)
//   catalogo-mobile.png / catalogo-desktop.png
//   comp/{landing,catalogo}-{390,1440}.png  comps congelados, capturados igual que el sitio
//   shots/site-390.png, site-1440.png, catalogo-390.png, catalogo-1440.png (viewports puros)
// Hace scroll-through para disparar lazy-load/reveal y stitchea en canvas si la página
// supera el límite de textura de Chromium (16384 px).
// Uso: node capture-review.mjs --slug <slug> [--root <workspace>] [--wait 1800]
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { workspaceRoot, loadPlaywright, resolveChrome } from './config.mjs';

const opts = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (!a.startsWith('--')) continue;
  const next = process.argv[i + 1];
  if (next && !next.startsWith('--')) { opts[a.slice(2)] = next; i++; }
  else opts[a.slice(2)] = true;
}
const root = workspaceRoot(opts.root);
const slug = opts.slug;
if (!slug) { console.error('Falta --slug'); process.exit(2); }
const business = path.join(root, 'negocios', slug);
const review = path.join(business, '.impeccable', 'review');
const shots = path.join(review, 'shots');
fs.mkdirSync(shots, { recursive: true });
const wait = Number(opts.wait || 1800);
const LIMIT = 16000;

const { chromium } = loadPlaywright(root);
const chrome = resolveChrome();
const browser = await chromium.launch({ executablePath: chrome, headless: true });

async function settle(page) {
  await page.waitForTimeout(wait);
  await page.evaluate(async () => {
    const imgs = [...document.images].filter(i => !i.complete);
    await Promise.race([
      Promise.all(imgs.map(i => new Promise(r => { i.onload = i.onerror = r; }))),
      new Promise(r => setTimeout(r, 4000)),
    ]);
  }).catch(() => {});
  await page.evaluate(() => { try { document.getAnimations().forEach(a => a.finish()); } catch {} }).catch(() => {});
  // scroll-through para lazy-load / reveal
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < h; y += 600) {
    await page.evaluate(yy => window.scrollTo(0, yy), y);
    await page.waitForTimeout(70);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
  // forzar eager y esperar cargas (solo para la captura, no cambia el sitio)
  await page.evaluate(async () => {
    const imgs = [...document.images];
    imgs.forEach(i => { i.loading = 'eager'; if (!i.complete) { const src = i.src; i.src = src; } });
    await Promise.race([
      Promise.all(imgs.map(i => i.complete ? null : new Promise(r => { i.onload = i.onerror = r; }))),
      new Promise(r => setTimeout(r, 5000)),
    ]);
  }).catch(() => {});
  await page.waitForTimeout(300);
}

async function hideFixed(page) {
  await page.evaluate(() => {
    window.__fixedHidden = [];
    // Ojo: un elemento position:fixed tiene offsetParent === null; no usarlo como filtro.
    // Sólo sale de la captura lo que está FUERA del flujo: la barra fija del pedido y lo
    // marcado con data-capture-hide. Un `sticky` a scroll 0 se dibuja en su sitio natural
    // (la cabecera del catálogo), así que se queda: sacarlo deja un hueco en la evidencia.
    document.querySelectorAll('body *').forEach(el => {
      const s = getComputedStyle(el);
      const fixed = s.position === 'fixed';
      const marked = el.hasAttribute('data-capture-hide');
      const rect = el.getBoundingClientRect();
      if ((fixed || marked) && s.visibility !== 'hidden' && s.display !== 'none' && rect.width > 0 && rect.height > 0) {
        window.__fixedHidden.push(el);
        el.style.visibility = 'hidden';
      }
    });
  });
  await page.waitForTimeout(120);
  // recorte de captura: si el documento desborda 1-3 px, la full-page sale más ancha que el
  // viewport pedido (390 → 393). Se oculta el overflow SOLO durante la captura.
  await page.evaluate(() => {
    window.__prevOverflowX = document.documentElement.style.overflowX;
    document.documentElement.style.overflowX = 'hidden';
    document.body.style.overflowX = 'hidden';
  });
  await page.waitForTimeout(60);
}
async function unhideOverflow(page) {
  await page.evaluate(() => {
    document.documentElement.style.overflowX = window.__prevOverflowX || '';
    document.body.style.overflowX = '';
  }).catch(() => {});
}
async function restoreFixed(page) {
  await page.evaluate(() => { (window.__fixedHidden || []).forEach(el => { el.style.visibility = ''; }); });
}

async function stitch(page, file, width, height) {
  const bandH = 8000;
  const bands = [];
  for (let y = 0; y < height; y += bandH) {
    const h = Math.min(bandH, height - y);
    const p = file + '.band' + bands.length + '.png';
    await page.screenshot({ path: p, fullPage: true, clip: { x: 0, y, width, height: h } });
    bands.push(p);
  }
  const b64 = bands.map(p => fs.readFileSync(p).toString('base64'));
  const dataUrl = await page.evaluate(async ({ b64, width, height, bandH }) => {
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext('2d');
    for (let i = 0; i < b64.length; i++) {
      const img = new Image();
      img.src = 'data:image/png;base64,' + b64[i];
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; });
      ctx.drawImage(img, 0, i * bandH);
    }
    return canvas.toDataURL('image/png');
  }, { b64, width, height, bandH });
  fs.writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));
  for (const p of bands) { try { fs.unlinkSync(p); } catch {} }
  return { stitched: true, bands: b64.length };
}

async function capturePage(file, width, height, fullPath, viewportPath) {
  if (!fs.existsSync(file)) return null;
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(file).href, { waitUntil: 'load', timeout: 60000 });
  await settle(page);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: viewportPath, fullPage: false });
  await hideFixed(page);
  const dims = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight }));
  let meta = { fullPage: true };
  if (dims.h > LIMIT) {
    meta = await stitch(page, fullPath, Math.min(dims.w, width), dims.h);
  } else {
    await page.screenshot({ path: fullPath, fullPage: true });
  }
  await restoreFixed(page);
  await unhideOverflow(page);
  await page.close();
  return { path: fullPath, viewport: viewportPath, ...dims, ...meta };
}

const index = path.join(business, 'site', 'index.html');
const catalog = path.join(business, 'site', 'catalogo.html');

// los comps del paquete, con el mismo navegador y viewport: así fidelidad.mjs compara lo mismo
const comps = path.join(review, 'comp');
const pkg = path.join(business, '.impeccable', 'design-package');
fs.mkdirSync(path.join(comps, 'viewport'), { recursive: true });
const tareas = [
  ['index390', index, 390, 844, path.join(review, 'mobile.png'), path.join(shots, 'site-390.png')],
  ['index1440', index, 1440, 900, path.join(review, 'desktop.png'), path.join(shots, 'site-1440.png')],
  ['catalog390', catalog, 390, 844, path.join(review, 'catalogo-mobile.png'), path.join(shots, 'catalogo-390.png')],
  ['catalog1440', catalog, 1440, 900, path.join(review, 'catalogo-desktop.png'), path.join(shots, 'catalogo-1440.png')],
];
for (const pagina of ['landing', 'catalogo']) for (const [w, h] of [[390, 844], [1440, 900]]) {
  const n = `${pagina}-${w}`;
  tareas.push(['comp:' + n, path.join(pkg, `comp-${pagina}.html`), w, h, path.join(comps, n + '.png'), path.join(comps, 'viewport', n + '.png')]);
}
// de a 4 páginas a la vez, en el mismo navegador
const hechas = {};
const cola = [...tareas];
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let t; (t = cola.shift());) hechas[t[0]] = await capturePage(...t.slice(1));
}));
const result = { slug, comp: {} };
for (const [n] of tareas) {
  if (n.startsWith('comp:')) result.comp[n.slice(5)] = hechas[n];
  else result[n] = hechas[n];
}
await browser.close();
console.log(JSON.stringify(result, null, 2));
