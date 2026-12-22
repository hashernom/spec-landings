// Lee el horario completo de un place de Google Maps expandiendo el panel de horas.
// Uso: node tools/maps-hours.mjs --url "<place url>"
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const PW_DIR = process.env.SPEC_LANDINGS_PLAYWRIGHT || path.join(process.cwd(), 'tools', 'pwcheck');
const { chromium } = require(PW_DIR + '/node_modules/playwright-core');
const CHROME = process.env.SPEC_LANDINGS_CHROME || process.env.CHROME_PATH ||
  (process.env.LOCALAPPDATA || '') + '/ms-playwright/chromium-1228/chrome-win64/chrome.exe';
const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i]; if (!a.startsWith('--')) continue;
  const n = process.argv[i + 1];
  if (n && !n.startsWith('--')) { args[a.slice(2)] = n; i++; } else args[a.slice(2)] = true;
}
const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ locale: 'es-CO', timezoneId: 'America/Bogota', viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
await page.goto(args.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(3000);
// click en el botón de horario
const btn = page.locator('button[data-item-id="oh"], [aria-label*="Horario"], [aria-label*="horas"]').first();
if (await btn.count()) { await btn.click({ timeout: 5000 }).catch(() => {}); await page.waitForTimeout(1500); }
const data = await page.evaluate(() => {
  const tables = [...document.querySelectorAll('table')].map(t => t.innerText);
  const aria = [...document.querySelectorAll('[aria-label]')].map(e => e.getAttribute('aria-label')).filter(a => a && /horario|a\.m\.|p\.m\.|lunes|martes/i.test(a));
  const text = document.body.innerText;
  const idx = text.search(/Horario|horas/i);
  return { tables, aria: aria.slice(0, 6), around: idx >= 0 ? text.slice(idx, idx + 700) : '' };
});
await browser.close();
console.log(JSON.stringify(data, null, 2));
