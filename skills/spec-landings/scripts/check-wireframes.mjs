// Wireframe verifier: renders HTML files in headless Chromium and reports
// console errors, horizontal scroll at 390px and 1440px, WhatsApp links,
// real <img> sources (not allowed in wireframes) and takes first-viewport shots.
//
// Usage:
//   node check.mjs --dir "negocios/<slug>/wireframes" --phone 573XXXXXXXXX
//   node check.mjs --file a.html --file b.html --phone 573XXXXXXXXX
// Options:
//   --dir <path>        folder with opcion-1.html opcion-2.html opcion-3.html index.html
//   --file <path>       explicit file (repeatable)
//   --phone <digits>    expected WhatsApp number, digits only (57...)
//   --out <path>        screenshot folder (default: <dir>/_verificacion)
//   --shots full        also save full-page screenshots
//   --quiet             only JSON summary
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadPlaywright, resolveChrome } from './config.mjs';

const { chromium } = loadPlaywright();
const CHROME_CANDIDATES = [resolveChrome()];

function parseArgs(argv) {
  const out = { files: [], dir: null, phone: null, out: null, shots: 'viewport', quiet: false };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dir') out.dir = argv[++i];
    else if (a === '--file') out.files.push(argv[++i]);
    else if (a === '--phone') out.phone = String(argv[++i]).replace(/\D/g, '');
    else if (a === '--out') out.out = argv[++i];
    else if (a === '--menu') out.menu = argv[++i];
    else if (a === '--shots') out.shots = argv[++i];
    else if (a === '--quiet') out.quiet = true;
    else if (a === '--help' || a === '-h') { console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').slice(0, 900)); process.exit(0); }
  }
  return out;
}

function discover(opts) {
  let files = [...opts.files];
  if (opts.dir) {
    for (const n of ['opcion-1.html', 'opcion-2.html', 'opcion-3.html', 'index.html']) {
      const p = path.join(opts.dir, n);
      if (fs.existsSync(p)) files.push(p);
    }
  }
  const seen = new Set();
  return files.filter(f => {
    const r = path.resolve(f);
    if (seen.has(r)) return false;
    seen.add(r);
    return true;
  });
}

function pickChrome() {
  for (const c of CHROME_CANDIDATES) if (c && fs.existsSync(c)) return c;
  throw new Error('No chromium found. Set CHROME_PATH.');
}

const norm = s => String(s || '')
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
    if (cells.length < 3) continue;
    const name = cells[0];
    if (!name || /^plato$/i.test(name) || /^[-: ]+$/.test(name)) continue;
    dishes.push(name);
  }
  return dishes;
}

const PHONE_RE = /(?:wa\.me\/|api\.whatsapp\.com\/send\?phone=|whatsapp\.com\/send\?phone=)(\d{8,15})/gi;

async function inspect(page, file, shotDir, shots) {
  const url = pathToFileURL(path.resolve(file)).href;
  const consoleErrors = [];
  const consoleWarnings = [];
  const pageErrors = [];
  const onConsole = msg => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
    else if (msg.type() === 'warning') consoleWarnings.push(msg.text());
  };
  const onPageError = err => pageErrors.push(String(err && err.message || err));
  page.on('console', onConsole);
  page.on('pageerror', onPageError);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(url, { waitUntil: 'load', timeout: 30000 });
  await page.waitForTimeout(600);

  const m390 = await page.evaluate(() => {
    const de = document.documentElement;
    const links = [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href') || '');
    const wa = links.filter(h => /wa\.me|api\.whatsapp\.com|whatsapp\.com\/send/i.test(h));
    const imgs = [...document.images].filter(i => {
      const s = i.getAttribute('src') || '';
      return s && !s.startsWith('data:');
    }).map(i => i.getAttribute('src'));
    return {
      title: document.title,
      lang: de.lang || '',
      scrollWidth: de.scrollWidth,
      clientWidth: de.clientWidth,
      innerWidth: window.innerWidth,
      bodyTextLength: (document.body?.innerText || '').length,
      bodyText: document.body?.innerText || '',
      waLinks: wa,
      waPhones: wa.join(' ').match(/57\d{8,12}|\d{10,15}/g) || [],
      realImgs: imgs,
      iframes: [...document.querySelectorAll('iframe')].map(f => f.getAttribute('src') || ''),
      sections: document.querySelectorAll('section, [data-section]').length,
      hasFixedFooter: !!document.querySelector('[class*="fixed"], [style*="position: fixed"], [style*="position:fixed"]'),
    };
  });

  const shotName = path.basename(file, '.html') + '-390.png';
  const shotPath = path.join(shotDir, shotName);
  await page.screenshot({ path: shotPath, fullPage: false });
  let fullShot = null;
  if (shots === 'full') {
    fullShot = path.join(shotDir, path.basename(file, '.html') + '-full.png');
    await page.screenshot({ path: fullShot, fullPage: true });
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(250);
  const m1440 = await page.evaluate(() => {
    const de = document.documentElement;
    return { scrollWidth: de.scrollWidth, clientWidth: de.clientWidth, innerWidth: window.innerWidth };
  });
  const shotDesktop = path.join(shotDir, path.basename(file, '.html') + '-1440.png');
  await page.screenshot({ path: shotDesktop, fullPage: false });

  page.off('console', onConsole);
  page.off('pageerror', onPageError);

  return {
    file: path.resolve(file),
    url,
    title: m390.title,
    lang: m390.lang,
    consoleErrors,
    consoleWarnings: consoleWarnings.slice(0, 10),
    pageErrors,
    hScroll390: m390.scrollWidth > m390.innerWidth + 1,
    width390: { scrollWidth: m390.scrollWidth, innerWidth: m390.innerWidth },
    hScroll1440: m1440.scrollWidth > m1440.innerWidth + 1,
    width1440: { scrollWidth: m1440.scrollWidth, innerWidth: m1440.innerWidth },
    bodyTextLength: m390.bodyTextLength,
    bodyText: m390.bodyText,
    waLinks: m390.waLinks,
    waPhones: [...new Set(m390.waPhones)],
    realImgs: m390.realImgs,
    iframes: m390.iframes,
    sections: m390.sections,
    hasFixedFooter: m390.hasFixedFooter,
    screenshots: { mobile: shotPath, desktop: shotDesktop, full: fullShot },
  };
}

async function main() {
  const opts = parseArgs(process.argv);
  const files = discover(opts);
  if (!files.length) {
    console.error('No files found. Use --dir or --file.');
    process.exit(2);
  }
  const dishes = opts.menu && fs.existsSync(opts.menu) ? parseMenu(fs.readFileSync(opts.menu, 'utf8')) : [];
  const shotDir = opts.out || (opts.dir ? path.join(opts.dir, '_verificacion') : path.join(path.dirname(files[0]), '_verificacion'));
  fs.mkdirSync(shotDir, { recursive: true });

  const browser = await chromium.launch({ executablePath: pickChrome(), headless: true });
  const context = await browser.newContext({ deviceScaleFactor: 1 });
  const page = await context.newPage();
  const results = [];
  for (const f of files) {
    try {
      results.push(await inspect(page, f, shotDir, opts.shots));
    } catch (e) {
      results.push({ file: path.resolve(f), fatal: String(e && e.message || e) });
    }
  }
  await browser.close();

  const phoneOk = r => {
    if (!opts.phone) return null;
    const digits = (r.waLinks || []).join(' ').replace(/\D/g, '');
    return digits.includes(opts.phone);
  };
  const problems = [];
  for (const r of results) {
    const name = path.basename(r.file);
    if (r.fatal) { problems.push(`${name}: FATAL ${r.fatal}`); continue; }
    if (r.consoleErrors.length) problems.push(`${name}: ${r.consoleErrors.length} console error(s): ${r.consoleErrors[0].slice(0, 160)}`);
    if (r.pageErrors.length) problems.push(`${name}: page error: ${r.pageErrors[0].slice(0, 160)}`);
    if (r.hScroll390) problems.push(`${name}: horizontal scroll at 390px (${r.width390.scrollWidth} > ${r.width390.innerWidth})`);
    if (r.hScroll1440) problems.push(`${name}: horizontal scroll at 1440px (${r.width1440.scrollWidth} > ${r.width1440.innerWidth})`);
    if (r.realImgs.length) problems.push(`${name}: ${r.realImgs.length} real <img> src (wireframes must use labelled boxes): ${r.realImgs.slice(0, 3).join(', ')}`);
    if (opts.phone && !name.startsWith('index') && !phoneOk(r)) problems.push(`${name}: WhatsApp number ${opts.phone} not found in links (found: ${(r.waPhones || []).join(',') || 'none'})`);
    if (!name.startsWith('index') && !r.waLinks.length) problems.push(`${name}: no WhatsApp link at all`);
    if (name.startsWith('index') && r.iframes.length < 3) problems.push(`${name}: expected 3 iframes, found ${r.iframes.length}`);
    if (r.bodyTextLength < 800 && !name.startsWith('index')) problems.push(`${name}: suspiciously little text (${r.bodyTextLength} chars)`);
    if (dishes.length && !name.startsWith('index')) {
      const text = norm(r.bodyText || '');
      const found = dishes.filter(d => text.includes(norm(d)));
      r.menu = { total: dishes.length, found: found.length, pct: Math.round(100 * found.length / dishes.length) };
      if (r.menu.pct < 98) problems.push(`${name}: carta ${r.menu.found}/${r.menu.total} (${r.menu.pct}%)`);
    }
  }

  const summary = {
    checked: results.length,
    phone: opts.phone || null,
    menu: opts.menu || null,
    shotDir: path.resolve(shotDir),
    ok: problems.length === 0,
    problems,
    results: results.map(r => ({
      file: path.basename(r.file),
      fatal: r.fatal || null,
      title: r.title,
      consoleErrors: r.consoleErrors || [],
      pageErrors: r.pageErrors || [],
      hScroll390: r.hScroll390 ?? null,
      hScroll1440: r.hScroll1440 ?? null,
      waPhones: r.waPhones || [],
      waLinks: (r.waLinks || []).length,
      realImgs: (r.realImgs || []).length,
      iframes: (r.iframes || []).length,
      bodyTextLength: r.bodyTextLength ?? null,
      sections: r.sections ?? null,
      menu: r.menu || null,
      screenshots: r.screenshots || null,
    })),
  };
  console.log(JSON.stringify(summary, null, 2));
  if (problems.length) process.exitCode = 1;
}

main().catch(e => { console.error('CHECKER FAILED:', e); process.exit(3); });
