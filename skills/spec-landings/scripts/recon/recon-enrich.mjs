// Re-visita places ya vistos (o no) con extracción robusta y fusiona el detalle.
// Uso: node tools/recon-enrich.mjs --names "Donde Nahún|Filo Angus|Il Piccolo" [--max 10]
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
  const n = process.argv[i + 1];
  if (n && !n.startsWith('--')) { args[a.slice(2)] = n; i++; } else args[a.slice(2)] = true;
}
const patterns = String(args.names || '').split('|').map(s => s.trim()).filter(Boolean).map(s => new RegExp(s, 'i'));
if (!patterns.length) { console.error('falta --names "a|b"'); process.exit(2); }
const dbPath = path.join('recon', 'raw', 'places.json');
const db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
const targets = Object.values(db.places).filter(p => patterns.some(re => re.test(p.name) || re.test((p.detail || {}).h1 || '')));
console.log('objetivos:', targets.map(t => t.name).join(' | '));

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({
  locale: 'es-CO', timezoneId: 'America/Bogota', viewport: { width: 1440, height: 900 },
  userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
});
const page = await ctx.newPage();
let n = 0;
for (const p of targets.slice(0, Number(args.max || 12))) {
  try {
    await page.goto(p.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForSelector('h1', { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(1800);
    const d = await page.evaluate(() => {
      const q = (sel) => document.querySelector(sel);
      const qa = (sel) => [...document.querySelectorAll(sel)];
      const attr = (sel, a) => { const e = q(sel); return e ? e.getAttribute(a) : null; };
      const panel = q('div[role="main"]');
      const text = (panel || document.body).innerText || '';
      let rating = null, reviews = null;
      const nice = q('div.F7nice');
      if (nice) {
        const m = nice.innerText.replace(/\s+/g, ' ').match(/(\d[.,]\d)\s*\(([\d.,]+)\)/);
        if (m) { rating = Number(m[1].replace(',', '.')); reviews = Number(m[2].replace(/[.,]/g, '')); }
      }
      if (rating === null) {
        const m = text.match(/(\d[.,]\d)\s*\n?\s*\(([\d.,]+)\)/);
        if (m) { rating = Number(m[1].replace(',', '.')); reviews = Number(m[2].replace(/[.,]/g, '')); }
      }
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
        plusCode: (attr('button[data-item-id="oloc"]', 'aria-label') || '').replace(/^Código Plus:\s*/, '').trim(),
      };
    });
    p.detail = { ...(p.detail || {}), ...d };
    p.enrichedAt = new Date().toISOString();
    n++;
    console.log(`[${n}] ${d.h1} | ${d.rating}(${d.reviews}) | ${d.category} | ${d.phone} | ${(d.website || 'sin web').slice(0, 60)} | ${d.hours ? 'horario sí' : 'sin horario'}`);
  } catch (e) { console.error('[FAIL]', p.name, String(e.message).slice(0, 120)); }
  fs.writeFileSync(dbPath, JSON.stringify(db, null, 2), 'utf8');
}
await browser.close();
console.log('enriquecidos:', n);
