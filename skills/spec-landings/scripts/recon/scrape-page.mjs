// Scraper genérico con Playwright: renderiza una URL, captura texto visible, JSON de red
// (para menús de plataformas SPA) y captura de pantalla.
// Uso: node scrape-page.mjs --url <url> --name <nombre> [--out negocios/<slug>/fuentes] [--wait 5000] [--scroll 10]
// Sin --out escribe en recon/raw/pages (compatibilidad).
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
const name = (args.name || 'page').replace(/[^a-z0-9-_]/gi, '-');
const outDir = args.out ? path.resolve(String(args.out)) : path.join('recon', 'raw', 'pages');
fs.mkdirSync(outDir, { recursive: true });
const wait = Number(args.wait || 5000);
const scrolls = Number(args.scroll || 10);

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({
  locale: 'es-CO', timezoneId: 'America/Bogota', viewport: { width: 1440, height: 900 },
  userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
});
const page = await ctx.newPage();
const net = [];
page.on('response', async (res) => {
  try {
    const ct = res.headers()['content-type'] || '';
    if (!/json|javascript/.test(ct)) return;
    if (net.length > 60) return;
    const u = res.url();
    if (!/api|graphql|menu|catalog|product|place|company|store|restaurant/i.test(u)) return;
    const body = await res.text();
    if (body.length > 900000) return;
    net.push({ url: u, status: res.status(), ct, body });
  } catch {}
});
await page.goto(args.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(wait);
for (let i = 0; i < scrolls; i++) {
  await page.evaluate(() => window.scrollBy(0, 1200));
  await page.waitForTimeout(500);
}
await page.waitForTimeout(1500);
const text = await page.evaluate(() => document.body.innerText || '');
const title = await page.title();
const images = await page.evaluate(() => [...document.images].map(i => ({
  src: i.currentSrc || i.src || '',
  w: i.naturalWidth, h: i.naturalHeight,
  alt: i.getAttribute('alt') || '',
  cls: i.className || '',
})).filter(i => i.src));
await page.screenshot({ path: path.join(outDir, name + '.png') });
await browser.close();

fs.writeFileSync(path.join(outDir, name + '.txt'), text, 'utf8');
fs.writeFileSync(path.join(outDir, name + '.images.json'), JSON.stringify(images, null, 2), 'utf8');
fs.writeFileSync(path.join(outDir, name + '.net.json'), JSON.stringify(net.map(n => ({ url: n.url, status: n.status, ct: n.ct, len: n.body.length })), null, 2), 'utf8');
// guarda solo los JSON que parezcan catálogo
const dir = path.join(outDir, name + '.json');
fs.mkdirSync(dir, { recursive: true });
net.forEach((n, i) => fs.writeFileSync(path.join(dir, String(i).padStart(2, '0') + '.json'), n.body, 'utf8'));
console.log(JSON.stringify({ url: args.url, title, textLen: text.length, net: net.length, outDir, preview: text.slice(0, 800) }, null, 2));
