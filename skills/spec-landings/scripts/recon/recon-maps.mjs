// R0 recon: scraper de Google Maps (sin login) para Spec Landings.
// Uso: node recon-maps.mjs --query "restaurantes Cañaveral Floridablanca" --out recon/raw/query.json [--scroll 8] [--probe]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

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
const query = args.query;
if (!query) { console.error('falta --query'); process.exit(2); }
const scrolls = Number(args.scroll || 8);
const out = args.out || path.join('recon', 'raw', 'query.json');
fs.mkdirSync(path.dirname(out), { recursive: true });

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({
  locale: 'es-CO', timezoneId: 'America/Bogota',
  viewport: { width: 1440, height: 900 },
  userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
});
const page = await ctx.newPage();
const url = 'https://www.google.com/maps/search/' + encodeURIComponent(query) + '?hl=es&gl=co';
await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(4000);

// consentimiento (por si aparece)
try {
  const consent = page.locator('button:has-text("Aceptar todo"), button:has-text("Accept all")').first();
  if (await consent.count()) { await consent.click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(2000); }
} catch {}

const feed = await page.$('div[role="feed"]');
for (let i = 0; i < scrolls && feed; i++) {
  await page.evaluate(() => { const f = document.querySelector('div[role=feed]'); f && f.scrollBy(0, 5000); });
  await page.waitForTimeout(1400);
}
await page.waitForTimeout(1200);

const items = await page.evaluate(() => {
  const feed = document.querySelector('div[role=feed]');
  if (!feed) return [];
  return [...feed.querySelectorAll(':scope > div')].map(d => {
    const a = d.querySelector('a.hfpxzc');
    if (!a) return null;
    const text = (d.innerText || '').replace(/\n+/g, ' | ').trim();
    return { name: a.getAttribute('aria-label'), url: a.href.split('?')[0], info: text.slice(0, 400) };
  }).filter(Boolean);
});
await page.screenshot({ path: path.join(path.dirname(out), 'maps-' + (args.shot || 'probe') + '.png') });
const title = await page.title();
const bodyLen = (await page.evaluate(() => document.body.innerText.length));
await browser.close();

fs.writeFileSync(out, JSON.stringify({ query, url, title, bodyLen, items }, null, 2), 'utf8');
console.log(JSON.stringify({ query, title, bodyLen, count: items.length, out, sample: items.slice(0, 3) }, null, 2));
