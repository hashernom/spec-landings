// R0 recon batch: busca varias queries en Google Maps y visita cada place para
// extraer dirección, teléfono, web, rating, reseñas y flags de pedido/reserva.
// Uso: node recon-batch.mjs --queries "q1|q2|q3" [--scroll 8] [--max 80] [--db recon/raw/shards/<lote>.json]
// Swarm: cada worker usa su propio --db (un archivo por worker); build-csv.mjs fusiona todos.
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
const queries = String(args.queries || '').split('|').map(s => s.trim()).filter(Boolean);
if (!queries.length) { console.error('falta --queries "a|b"'); process.exit(2); }
const scrolls = Number(args.scroll || 8);
const maxPlaces = Number(args.max || 80);
const rawDir = path.join('recon', 'raw');
fs.mkdirSync(rawDir, { recursive: true });
const dbPath = args.db ? path.resolve(String(args.db)) : path.join(rawDir, 'places.json');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });
const db = fs.existsSync(dbPath) ? JSON.parse(fs.readFileSync(dbPath, 'utf8')) : { places: {} };

const keyOf = (url) => {
  const m = url.match(/19s([^?&/]+)/) || url.match(/!1s([^!]+)/);
  return m ? decodeURIComponent(m[1]).replace(/[^A-Za-z0-9_-]/g, '') : null;
};

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({
  locale: 'es-CO', timezoneId: 'America/Bogota', viewport: { width: 1440, height: 900 },
  userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
});
const page = await ctx.newPage();
const log = (...a) => console.error(...a);

// ---------- 1. búsquedas
const found = [];
for (const q of queries) {
  try {
    await page.goto('https://www.google.com/maps/search/' + encodeURIComponent(q) + '?hl=es&gl=co', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    try {
      const c = page.locator('button:has-text("Aceptar todo"), button:has-text("Accept all")').first();
      if (await c.count()) { await c.click({ timeout: 2500 }).catch(() => {}); await page.waitForTimeout(1500); }
    } catch {}
    for (let i = 0; i < scrolls; i++) {
      await page.evaluate(() => { const f = document.querySelector('div[role=feed]'); f && f.scrollBy(0, 5000); });
      await page.waitForTimeout(1300);
    }
    const items = await page.evaluate(() => {
      const feed = document.querySelector('div[role=feed]');
      if (!feed) return [];
      return [...feed.querySelectorAll(':scope > div')].map(d => {
        const a = d.querySelector('a.hfpxzc');
        if (!a) return null;
        return { name: a.getAttribute('aria-label'), url: a.href.split('?')[0], info: (d.innerText || '').replace(/\n+/g, ' | ').trim().slice(0, 400) };
      }).filter(Boolean);
    });
    log(`[query] ${q} -> ${items.length}`);
    for (const it of items) {
      const k = keyOf(it.url);
      if (!k) continue;
      if (!db.places[k]) db.places[k] = { key: k, name: it.name, url: it.url, queries: [], feedInfo: it.info };
      if (!db.places[k].queries.includes(q)) db.places[k].queries.push(q);
      found.push(k);
    }
  } catch (e) { log('[query FAIL]', q, String(e.message).slice(0, 200)); }
}
const unique = [...new Set(found)];
log(`únicos: ${unique.length}, total db: ${Object.keys(db.places).length}`);

// ---------- 2. detalle por place
let visited = 0, failed = 0;
const toVisit = unique.filter(k => !db.places[k].detail).slice(0, maxPlaces);
for (const k of toVisit) {
  const p = db.places[k];
  try {
    await page.goto(p.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForSelector('h1', { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(1600);
    const d = await page.evaluate(() => {
      const q = (sel) => document.querySelector(sel);
      const qa = (sel) => [...document.querySelectorAll(sel)];
      const attr = (sel, a) => { const e = q(sel); return e ? e.getAttribute(a) : null; };
      const panel = q('div[role="main"]');
      const text = (panel || document.body).innerText || '';
      // rating/reseñas: div.F7nice (clase estable de Maps) o regex tolerante a saltos de línea
      let rating = null, reviews = null;
      const nice = q('div.F7nice');
      if (nice) {
        const nt = nice.innerText.replace(/\s+/g, ' ');
        const m = nt.match(/(\d[.,]\d)\s*\(([\d.,]+)\)/);
        if (m) { rating = Number(m[1].replace(',', '.')); reviews = Number(m[2].replace(/[.,]/g, '')); }
      }
      if (rating === null) {
        const m = text.match(/(\d[.,]\d)\s*\n?\s*\(([\d.,]+)\)/);
        if (m) { rating = Number(m[1].replace(',', '.')); reviews = Number(m[2].replace(/[.,]/g, '')); }
      }
      // categoría: botón DkEaL o la línea "Categoría · ..." del panel
      let category = '';
      const catBtn = q('button.DkEaL, div.DkEaL');
      if (catBtn) category = (catBtn.innerText || '').trim();
      if (!category) {
        const line = text.split('\n').find(l => /·/.test(l) && l.length < 70 && !/^\d/.test(l.trim()));
        if (line) category = line.split('·')[0].trim();
      }
      const menuEl = q('a[data-item-id="menu"]');
      return {
        h1: (q('h1') || {}).innerText || '',
        address: (attr('button[data-item-id="address"]', 'aria-label') || '').replace(/^Dirección:\s*/, '').trim(),
        phone: (attr('button[data-item-id^="phone"]', 'aria-label') || '').replace(/^Teléfono:\s*/, '').trim(),
        website: attr('a[data-item-id="authority"]', 'href'),
        websiteLabel: (attr('a[data-item-id="authority"]', 'aria-label') || '').replace(/^Sitio web:\s*/, '').trim(),
        rating, reviews, category,
        priceLevel: (attr('span[aria-label*="Precio"]', 'aria-label') || '').trim(),
        hours: (attr('button[data-item-id="oh"]', 'aria-label') || '').trim(),
        hasOrder: /Pedir en línea|Pedir online/i.test(text),
        hasReserve: /Reservar mesa|Reservar/i.test(text),
        menuLink: menuEl ? menuEl.href : null,
        photos: qa('button[aria-label*="foto"], button[aria-label*="Foto"]').length,
        plusCode: (attr('button[data-item-id="oloc"]', 'aria-label') || '').replace(/^Código Plus:\s*/, '').trim(),
      };
    });
    p.detail = d;
    p.visitedAt = new Date().toISOString();
    visited++;
    log(`[place ${visited}/${toVisit.length}] ${d.h1 || p.name} | ${d.address.slice(0, 60)}`);
  } catch (e) {
    failed++;
    p.detailError = String(e.message).slice(0, 200);
    log('[place FAIL]', p.name, p.detailError);
  }
  fs.writeFileSync(dbPath, JSON.stringify(db, null, 2), 'utf8');
}
await browser.close();
db.updatedAt = new Date().toISOString();
fs.writeFileSync(dbPath, JSON.stringify(db, null, 2), 'utf8');
console.log(JSON.stringify({ queries, unique: unique.length, db: Object.keys(db.places).length, visited, failed, withDetail: Object.values(db.places).filter(p => p.detail).length, dbPath }, null, 2));
