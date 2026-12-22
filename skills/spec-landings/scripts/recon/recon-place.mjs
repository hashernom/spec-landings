// R0 recon: detalle de un place de Google Maps (rating, reseñas, dirección, teléfono, web).
// Uso: node recon-place.mjs --url "<place url>" [--out dir]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const PW_DIR = process.env.SPEC_LANDINGS_PLAYWRIGHT || path.join(process.cwd(), 'tools', 'pwcheck');
const { chromium } = require(path.join(PW_DIR, 'node_modules', 'playwright-core'));
const CHROME = process.env.SPEC_LANDINGS_CHROME || process.env.CHROME_PATH ||
  path.join(process.env.LOCALAPPDATA || '', 'ms-playwright', 'chromium-1228', 'chrome-win64', 'chrome.exe');

const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (!a.startsWith('--')) continue;
  const next = process.argv[i + 1];
  if (next && !next.startsWith('--')) { args[a.slice(2)] = next; i++; } else args[a.slice(2)] = true;
}
if (!args.url) { console.error('falta --url'); process.exit(2); }

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({
  locale: 'es-CO', timezoneId: 'America/Bogota', viewport: { width: 1440, height: 900 },
  userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
});
const page = await ctx.newPage();
await page.goto(args.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(3500);
// panel: asegurar que cargó
await page.waitForTimeout(1500);

const data = await page.evaluate(() => {
  const pick = (sel) => document.querySelector(sel);
  const attr = (sel, a) => { const e = pick(sel); return e ? e.getAttribute(a) : null; };
  const panel = pick('div[role="main"]');
  const body = (panel || document.body).innerText || '';
  const links = [...document.querySelectorAll('a[data-item-id], a[aria-label]')]
    .map(a => ({ item: a.getAttribute('data-item-id'), label: a.getAttribute('aria-label'), href: a.href }))
    .filter(l => l.href && !/google\.com\/maps/.test(l.href));
  const buttons = [...document.querySelectorAll('button[data-item-id], button[aria-label]')]
    .map(b => ({ item: b.getAttribute('data-item-id'), label: b.getAttribute('aria-label') }));
  return {
    title: document.title,
    bodyText: body.slice(0, 3000),
    links,
    buttons,
    h1: (pick('h1') || {}).innerText || '',
    address: attr('button[data-item-id="address"]', 'aria-label'),
    phone: attr('button[data-item-id^="phone"]', 'aria-label'),
    website: attr('a[data-item-id="authority"]', 'href'),
    plusCode: attr('button[data-item-id="oloc"]', 'aria-label'),
  };
});
await page.screenshot({ path: path.join('recon', 'raw', 'place-' + (args.shot || Date.now()) + '.png') });
await browser.close();

const out = { url: args.url, ...data };
if (args.out) {
  fs.mkdirSync(args.out, { recursive: true });
  fs.writeFileSync(path.join(args.out, (args.name || 'place') + '.json'), JSON.stringify(out, null, 2), 'utf8');
}
console.log(JSON.stringify({
  title: out.title, h1: out.h1, address: out.address, phone: out.phone, website: out.website,
  links: out.links.slice(0, 8), buttons: out.buttons.slice(0, 8),
  text: out.bodyText.slice(0, 900)
}, null, 2));
