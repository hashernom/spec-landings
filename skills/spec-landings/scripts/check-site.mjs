// Verifier for FINAL landing sites (site/index.html): console errors, overflow at
// 6 widths, WhatsApp links, real-menu coverage, order flow (add -> message ->
// wa.me text), a11y basics, reduced motion, and review screenshots.
// Usage:
//   node check-site.mjs --file negocios/<slug>/site/index.html --phone 57... \
//     --menu negocios/<slug>/menu.md --slug <slug> --out <dir> --review-dir <dir>
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadPlaywright, resolveChrome } from './config.mjs';

const { chromium } = loadPlaywright();
const CHROME = resolveChrome();

function args() {
  const a = process.argv.slice(2);
  const o = { file: null, phone: null, menu: null, menuJson: null, coverage: true, slug: 'site', out: null, reviewDir: null };
  for (let i = 0; i < a.length; i++) {
    const k = a[i];
    if (k === '--file') o.file = a[++i];
    else if (k === '--phone') o.phone = String(a[++i]).replace(/\D/g, '');
    else if (k === '--menu') o.menu = a[++i];
    else if (k === '--menu-json') o.menuJson = a[++i];
    else if (k === '--no-coverage') o.coverage = false;
    else if (k === '--slug') o.slug = a[++i];
    else if (k === '--out') o.out = a[++i];
    else if (k === '--review-dir') o.reviewDir = a[++i];
  }
  return o;
}

const norm = s =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9ñ ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

function parseMenu(md) {
  const dishes = [];
  for (const line of md.split(/\r?\n/)) {
    if (!line.startsWith('|')) continue;
    const cells = line.split('|').slice(1, -1).map(c => c.trim());
    if (cells.length < 2) continue;
    const name = cells[0];
    if (!name || /^plato$/i.test(name) || /^[-: ]+$/.test(name)) continue;
    if (name.length < 3 || name.length > 120) continue;
    if (/^(acompañamientos|adicion|nota|total|producto)/i.test(name)) continue;
    const clean = norm(name);
    if (clean.length < 3) continue;
    dishes.push(clean.slice(0, 70));
  }
  return [...new Set(dishes)];
}

const opts = args();
if (!opts.file || !fs.existsSync(opts.file)) {
  console.error('missing --file');
  process.exit(2);
}
const outDir = opts.out || path.dirname(path.resolve(opts.file));
fs.mkdirSync(outDir, { recursive: true });
if (opts.reviewDir) fs.mkdirSync(opts.reviewDir, { recursive: true });
// menu.json (fuente única) gana sobre menu.md: cobertura por nombre + precios exactos
let menuJson = null;
if (opts.menuJson && fs.existsSync(opts.menuJson)) {
  try { menuJson = JSON.parse(fs.readFileSync(opts.menuJson, 'utf8')); } catch { menuJson = null; }
}
const jsonItems = menuJson ? (menuJson.categorias || []).flatMap(c => (c.items || []).map(it => ({
  id: it.id, nombre: it.nombre, key: norm(it.nombre).slice(0, 70),
  precios: [it.precio, ...((it.precios || []).map(v => v.precio))].filter(n => Number.isInteger(n)),
}))) : [];
const dishes = !opts.coverage ? [] : jsonItems.length ? [...new Set(jsonItems.map(i => i.key).filter(k => k.length >= 3))]
  : (opts.menu && fs.existsSync(opts.menu) ? parseMenu(fs.readFileSync(opts.menu, 'utf8')) : []);
const url = pathToFileURL(path.resolve(opts.file)).href;

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const problems = [];
const result = { file: path.resolve(opts.file), slug: opts.slug, widths: {}, consoleErrors: [], pageErrors: [], a11y: {}, menu: null, order: null, shots: {} };

// --- main context
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const consoleErrors = [];
const pageErrors = [];
page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()); });
page.on('pageerror', e => pageErrors.push(String(e && e.message || e)));
await page.goto(url, { waitUntil: 'load', timeout: 45000 });
await page.waitForTimeout(900);
// scroll-through: dispara lazy-loading y reveals antes de medir/capturar
const docH = await page.evaluate(() => document.documentElement.scrollHeight);
for (let y = 0; y < docH + 900; y += 600) {
  await page.evaluate(v => window.scrollTo(0, v), y);
  await page.waitForTimeout(70);
}
await page.evaluate(() => {
  // fuerza la carga de las lazy para poder verificarlas
  document.querySelectorAll('img[loading="lazy"]').forEach(i => { i.loading = 'eager'; });
});
await page.waitForTimeout(1200);
await page.evaluate(() => window.scrollTo(0, 0));
// espera a que terminen de cargar las imágenes lazy (máx. 8 s)
await page.evaluate(() => new Promise(resolve => {
  const imgs = [...document.images].filter(i => !i.complete);
  if (!imgs.length) return resolve(true);
  let left = imgs.length;
  const done = () => { if (--left <= 0) resolve(true); };
  imgs.forEach(i => {
    i.addEventListener('load', done, { once: true });
    i.addEventListener('error', done, { once: true });
  });
  setTimeout(() => resolve(true), 8000);
}));
await page.waitForTimeout(400);

for (const w of [320, 390, 768, 1024, 1440, 1920]) {
  await page.setViewportSize({ width: w, height: w < 500 ? 844 : 900 });
  await page.waitForTimeout(200);
  const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  result.widths[w] = { scrollWidth: m.sw, innerWidth: m.iw, hScroll: m.sw > m.iw + 1 };
  if (m.sw > m.iw + 1) problems.push(`horizontal scroll at ${w}px (${m.sw} > ${m.iw})`);
}

// content + links + a11y (at 390)
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(200);
const dom = await page.evaluate(() => {
  const text = (document.body.textContent || '').replace(/\s+/g, ' ');
  const links = [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href') || '');
  const wa = links.filter(h => /wa\.me|api\.whatsapp\.com|whatsapp\.com\/send/i.test(h));
  const imgs = [...document.images];
  const btns = [...document.querySelectorAll('button')];
  const nameOf = el => (el.getAttribute('aria-label') || el.textContent || '').trim();
  return {
    title: document.title || '',
    lang: document.documentElement.lang || '',
    metaViewport: !!document.querySelector('meta[name="viewport"]'),
    h1: document.querySelectorAll('h1').length,
    textLength: text.length,
    text,
    waLinks: wa,
    waCount: wa.length,
    waPhones: [...new Set((wa.join(' ') + ' ' + text).match(/57\d{8,12}/g) || [])],
    imgs: imgs.map(i => ({ src: i.getAttribute('src') || '', ok: i.complete && i.naturalWidth > 0, alt: i.getAttribute('alt') })),
    buttonsNoName: btns.filter(b => !nameOf(b)).length,
    linksEmpty: links.filter(h => !h || h === '#').length,
    imgsNoAlt: imgs.filter(i => i.getAttribute('alt') === null).length,
    textareas: document.querySelectorAll('textarea, [contenteditable="true"]').length,
    addControls: document.querySelectorAll('[data-add],[data-agregar],button.add,[class*="btn-add"],[class*="add-btn"],[class*="btn-mas"],button[aria-label*="Agregar"],button[aria-label*="ñadir"]').length,
  };
});
result.a11y = { title: dom.title, lang: dom.lang, metaViewport: dom.metaViewport, h1: dom.h1, buttonsNoName: dom.buttonsNoName, linksEmpty: dom.linksEmpty, imgsNoAlt: dom.imgsNoAlt };
result.consoleErrors = consoleErrors;
result.pageErrors = pageErrors;
if (consoleErrors.length) problems.push(`${consoleErrors.length} console error(s): ${consoleErrors[0].slice(0, 160)}`);
if (pageErrors.length) problems.push(`${pageErrors.length} page error(s): ${pageErrors[0].slice(0, 160)}`);
if (!dom.title) problems.push('sin <title>');
if (!dom.lang) problems.push('sin lang en <html>');
if (!dom.metaViewport) problems.push('sin meta viewport');
if (dom.h1 !== 1) problems.push(`h1 count = ${dom.h1} (esperado 1)`);
if (dom.textLength < 2500) problems.push(`poco texto (${dom.textLength})`);
if (!dom.waCount) problems.push('sin enlaces de WhatsApp');
if (opts.phone && !dom.waLinks.join(' ').replace(/\D/g, '').includes(opts.phone)) problems.push(`WhatsApp ${opts.phone} no encontrado en enlaces`);
if (dom.buttonsNoName) problems.push(`${dom.buttonsNoName} botón(es) sin nombre accesible`);
if (dom.imgsNoAlt) problems.push(`${dom.imgsNoAlt} <img> sin alt`);
const brokenImgs = dom.imgs.filter(i => i.src && !i.ok);
if (brokenImgs.length) problems.push(`${brokenImgs.length} imagen(es) rota(s): ${brokenImgs.slice(0, 3).map(i => i.src).join(', ')}`);

// menu coverage
if (dishes.length) {
  const textNorm = norm(dom.text);
  const found = dishes.filter(d => textNorm.includes(d));
  const pct = Math.round((100 * found.length) / dishes.length);
  result.menu = { total: dishes.length, found: found.length, pct, missing: dishes.filter(d => !textNorm.includes(d)).slice(0, 8) };
  if (pct < 98) problems.push(`carta: ${found.length}/${dishes.length} (${pct}%) — se exige ≥98%`);
}

// precios: (a) si el sitio usa window.SPEC_MENU, debe ser idéntico a menu.json;
// (b) cada plato visible debe mostrar un precio que exista en menu.json para ese plato,
//     dentro de su propio bloque (estructura) o, si no hay bloque, cerca del nombre.
if (jsonItems.length) {
  const priceCheck = await page.evaluate((items) => {
    const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9ñ ]+/g, ' ').replace(/\s+/g, ' ').trim();
    const digits = s => (String(s).match(/\d[\d.,]*\d|\d/g) || []).map(x => x.replace(/[.,]/g, '')).filter(x => x.length >= 3);
    const spec = window.SPEC_MENU || null;
    const specIds = {};
    if (spec && spec.categorias) spec.categorias.forEach(c => (c.items || []).forEach(it => { specIds[it.id] = it; }));
    // la canasta y el mensaje repiten nombres y totales: no cuentan como "el plato en la página"
    const skip = e => ['SCRIPT', 'STYLE', 'TEMPLATE', 'NOSCRIPT', 'TEXTAREA'].includes(e.tagName) ||
      e.closest('[data-cart-list],[data-wa-message],[data-cart-filled],textarea');
    const els = [...document.body.querySelectorAll('*')].filter(e => !skip(e));
    const keys = items.map(i => i.key).filter(k => k && k.length >= 3);
    const res = { visibles: 0, conPrecioOk: 0, mal: [], sinPrecioCerca: [], specDiff: [] };
    for (const it of items) {
      if (spec) {
        const s = specIds[it.id];
        const sp = s ? [s.precio, ...((s.precios || []).map(v => v.precio))].filter(n => Number.isInteger(n)) : null;
        if (!s) res.specDiff.push(it.id + ': falta en SPEC_MENU');
        else if (JSON.stringify(sp) !== JSON.stringify(it.precios)) res.specDiff.push(it.id + `: ${JSON.stringify(sp)} ≠ ${JSON.stringify(it.precios)}`);
      }
      if (!it.key || it.key.length < 3 || !it.precios.length) continue;
      // elemento más pequeño cuyo texto contiene el nombre
      let host = null;
      for (const e of els) {
        const t = norm(e.textContent);
        if (t.length > 400 || !t.includes(it.key)) continue;
        if (!host || e.textContent.length < host.textContent.length) host = e;
      }
      if (!host) continue;
      res.visibles++;
      // el precio se verifica por ESTRUCTURA: si el plato tiene su bloque propio
      // (data-item / data-plato / article / li / tr) y ese bloque no mezcla otro plato,
      // el precio puede vivir en su columna o su renglón; da igual dónde caiga.
      // Sólo si no hay bloque reconocible se sube por ancestros (proximidad, layout).
      const BLOCK = '[data-item],[data-plato],[data-producto],article,li,tr';
      let found = null;
      const block = host.closest(BLOCK);
      if (block) {
        // «mezcla otro plato» se mide sobre los NOMBRES del bloque, no sobre su texto entero:
        // una descripción puede nombrar otro plato («…acompañado con galletas de soda») sin
        // mezclarlo, y leer el texto suelto hacía fallar la estructura correcta del paquete
        // (spec.md §5 · T4: el precio vive en su columna, no anidado en el nombre).
        const nombres = [...block.querySelectorAll('h1,h2,h3,h4,.cat-n,.n,.nombre')].map(e => norm(e.textContent));
        const otros = keys.filter(k => k !== it.key && !it.key.includes(k) && !k.includes(it.key));
        const ajeno = nombres.length
          ? nombres.some(t => otros.some(k => t.includes(k)))
          : otros.some(k => norm(block.textContent).includes(k));
        if (!ajeno) { const d = digits(block.textContent); if (d.length) found = d; }
      }
      if (!found) {
        let node = host, near = [];
        for (let up = 0; up < 4 && node; up++, node = node.parentElement) {
          const nt = norm(node.textContent);
          // si el ancestro ya contiene otro plato, salimos del bloque de este plato
          if (up > 0 && keys.some(k => k !== it.key && !it.key.includes(k) && !k.includes(it.key) && nt.includes(k))) break;
          near = digits(node.textContent);
          if (near.length) { found = near; break; }
        }
      }
      if (!found) { res.sinPrecioCerca.push(it.nombre); continue; }
      const ok = it.precios.some(p => found.includes(String(p)));
      if (ok) res.conPrecioOk++;
      else res.mal.push(`${it.nombre}: visto ${found.slice(0, 3).join('/')} · fuente ${it.precios.join('/')}`);
    }
    return { ...res, usaSpecMenu: Boolean(spec) };
  }, jsonItems);
  result.precios = priceCheck;
  if (priceCheck.specDiff.length) problems.push(`SPEC_MENU difiere de menu.json (${priceCheck.specDiff.length}): ${priceCheck.specDiff.slice(0, 3).join('; ')}`);
  if (priceCheck.mal.length) problems.push(`precios que no coinciden con menu.json (${priceCheck.mal.length}): ${priceCheck.mal.slice(0, 3).join('; ')}`);
}

// order flow: add one dish, read the message, check wa.me text
try {
  const addSel = '[data-add],[data-agregar],button.add,[class*="btn-add"],[class*="add-btn"],[class*="btn-mas"],button[aria-label*="Agregar"],button[aria-label*="ñadir"],button[aria-label*="Agregar al pedido"]';
  let clicked = false;
  const candidates = [
    page.locator(addSel).first(),
    page.getByRole('button', { name: /^\s*\+\s*$/ }).first(),
    page.getByRole('button', { name: /añadir|agregar|añádelo|lo quiero/i }).first(),
  ];
  for (const c of candidates) {
    if ((await c.count()) === 0) continue;
    try {
      await c.click({ timeout: 4000 });
      clicked = true;
      break;
    } catch {
      try { await c.click({ force: true, timeout: 3000 }); clicked = true; break; } catch { /* next */ }
    }
  }
  if (clicked) {
    await page.waitForTimeout(600);
    // if the message field is not present yet, try opening the order panel
    const hasField = async () => (await page.locator('textarea, [contenteditable="true"]').count()) > 0;
    if (!(await hasField())) {
      const openers = [
        page.getByRole('button', { name: /pedido|mensaje|ver pedido|tu pedido|mi pedido|carrito|canasta|bolsa|itinerario|comanda/i }).first(),
        page.locator('[data-pedido],[data-abrir],[data-cajon],[class*="pedido"] button, [class*="franja"]').first(),
      ];
      for (const o of openers) {
        if ((await o.count()) === 0) continue;
        try { await o.click({ timeout: 3000 }); await page.waitForTimeout(500); break; } catch { /* next */ }
      }
    }
    const order = await page.evaluate(() => {
      const ta = document.querySelector('textarea, [contenteditable="true"]');
      const msg = ta ? (ta.value !== undefined ? ta.value : ta.textContent) : '';
      const links = [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href') || '');
      const wa = links.filter(h => /wa\.me|api\.whatsapp\.com|whatsapp\.com\/send/i.test(h));
      return { hasField: !!ta, message: (msg || '').trim(), waWithText: wa.filter(h => /[?&]text=/.test(h)).length, wa: wa };
    });
    result.order = {
      hasField: order.hasField,
      messageLength: order.message.length,
      messageHasNumber: /\d/.test(order.message),
      waWithText: order.waWithText,
      sample: order.message.slice(0, 160),
    };
    if (!order.hasField) problems.push('flujo de pedido: no se encontró campo de mensaje editable tras añadir');
    if (order.message.length < 20) problems.push(`flujo de pedido: mensaje vacío o muy corto (${order.message.length})`);
    if (!order.waWithText) problems.push('flujo de pedido: ningún enlace wa.me con text=');
  } else {
    problems.push('flujo de pedido: no se encontró control para añadir platos');
  }
} catch (e) {
  problems.push('flujo de pedido: ' + String(e.message || e).slice(0, 160));
}

// screenshots: viewport + full page
result.shots.mobile = path.join(outDir, `${opts.slug}-390.png`);
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(300);
await page.screenshot({ path: result.shots.mobile });
if (opts.reviewDir) {
  await page.screenshot({ path: path.join(opts.reviewDir, 'mobile.png'), fullPage: true });
}
await page.setViewportSize({ width: 1440, height: 900 });
await page.waitForTimeout(400);
result.shots.desktop = path.join(outDir, `${opts.slug}-1440.png`);
await page.screenshot({ path: result.shots.desktop });
if (opts.reviewDir) {
  await page.screenshot({ path: path.join(opts.reviewDir, 'desktop.png'), fullPage: true });
}

// reduced motion
const ctxRM = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
const rm = await ctxRM.newPage();
const rmErrors = [];
rm.on('pageerror', e => rmErrors.push(String(e)));
await rm.goto(url, { waitUntil: 'load', timeout: 45000 });
await rm.waitForTimeout(800);
const rmState = await rm.evaluate(() => ({ text: (document.body.textContent || '').length, h: document.documentElement.scrollHeight }));
result.reducedMotion = { errors: rmErrors.length, textLength: rmState.text, height: rmState.h };
if (rmErrors.length) problems.push('reduced-motion: errores de página');
if (rmState.text < 2500) problems.push('reduced-motion: contenido ausente');

await browser.close();

const ok = problems.length === 0;
const summary = { slug: opts.slug, ok, problems, ...result };
console.log(JSON.stringify(summary, null, 2));
process.exitCode = ok ? 0 : 1;



