// Kit de primer contacto (R11): lo que el dueño ve ANTES de abrir la landing.
//   entrega/og.png            tarjeta de vista previa 1200×630 (la que muestra WhatsApp)
//   entrega/recorrido.webm    video vertical 390×844 recorriendo la landing (≈12 s)
//   entrega/recorrido.mp4     (si hay ffmpeg completo: SPEC_LANDINGS_FFMPEG o en PATH)
//   entrega/portada-390.png   primer viewport, para mandar como imagen
//   entrega/KIT.md            resumen + chequeo de etiquetas OG/meta
// La tarjeta OG se DISEÑA en la fase de diseño (.impeccable/design-package/og.html, parte del
// paquete congelado). Si no existe, se usa el primer viewport a 1200×630 y se marca como
// provisional.
// Uso: node delivery-kit.mjs --slug <slug> [--root <ws>] [--base-url https://<slug>.dominio.co] [--seconds 12]
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { workspaceRoot, loadPlaywright, resolveChrome, registryPath, readJSON, exists } from './config.mjs';

const opts = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (!a.startsWith('--')) continue;
  const n = process.argv[i + 1];
  if (n !== undefined && !n.startsWith('--')) { opts[a.slice(2)] = n; i++; } else opts[a.slice(2)] = true;
}
if (!opts.slug) { console.error('Uso: node delivery-kit.mjs --slug <slug> [--root <ws>] [--base-url <url>]'); process.exit(2); }
const root = workspaceRoot(opts.root);
// Si el negocio ya está publicado, el kit toma la URL del registro (la escribe deploy-pages).
if (!opts['base-url'] && exists(registryPath(root))) {
  const b = (readJSON(registryPath(root)).businesses || []).find((x) => x.slug === opts.slug);
  if (b && b.deploy && b.deploy.url) opts['base-url'] = b.deploy.url;
}
const base = path.join(root, 'negocios', opts.slug);
const index = path.join(base, 'site', 'index.html');
if (!fs.existsSync(index)) { console.error('no existe ' + index); process.exit(1); }
const out = path.join(base, 'entrega');
fs.mkdirSync(out, { recursive: true });
const seconds = Math.max(6, Math.min(30, Number(opts.seconds || 12)));
const problems = []; const notes = [];

const { chromium } = loadPlaywright(root);
const browser = await chromium.launch({ executablePath: resolveChrome(), headless: true });

// 1. tarjeta OG
const ogSrc = path.join(base, '.impeccable', 'design-package', 'og.html');
const ogPage = await browser.newPage({ viewport: { width: 1200, height: 630 } });
if (fs.existsSync(ogSrc)) {
  await ogPage.goto(pathToFileURL(ogSrc).href, { waitUntil: 'load' });
  notes.push('og.png desde el diseño del paquete (og.html)');
} else {
  await ogPage.goto(pathToFileURL(index).href, { waitUntil: 'load' });
  problems.push('og.html no existe en el paquete de diseño: og.png provisional (primer viewport a 1200×630)');
}
await ogPage.waitForTimeout(1200);
await ogPage.screenshot({ path: path.join(out, 'og.png') });
await ogPage.close();

// 2. metadatos de la landing
const meta = await (async () => {
  const p = await browser.newPage();
  await p.goto(pathToFileURL(index).href, { waitUntil: 'load' });
  const m = await p.evaluate(() => {
    const g = (sel) => { const e = document.querySelector(sel); return e ? (e.getAttribute('content') || e.getAttribute('href') || '') : null; };
    return {
      title: document.title, description: g('meta[name="description"]'),
      ogTitle: g('meta[property="og:title"]'), ogDescription: g('meta[property="og:description"]'),
      ogImage: g('meta[property="og:image"]'), ogUrl: g('meta[property="og:url"]'),
      ogType: g('meta[property="og:type"]'), favicon: g('link[rel~="icon"]'), themeColor: g('meta[name="theme-color"]'),
    };
  });
  await p.close();
  return m;
})();
for (const k of ['description', 'ogTitle', 'ogDescription', 'ogImage', 'favicon']) if (!meta[k]) problems.push('falta ' + k + ' en index.html');
if (meta.ogImage && !/^https?:\/\//.test(meta.ogImage)) {
  if (opts['base-url']) problems.push(`og:image es relativa (${meta.ogImage}); WhatsApp exige URL absoluta: ${opts['base-url'].replace(/\/$/, '')}/${meta.ogImage.replace(/^\.?\//, '')}`);
  else notes.push('og:image relativa: al hacer deploy debe quedar absoluta (pasar --base-url para verificarlo)');
}
if (meta.ogImage && !opts['base-url']) notes.push('copiar entrega/og.png a site/assets/ (o donde apunte og:image) antes del deploy');

// 3. portada + video del recorrido
// Sin depender del ffmpeg de Playwright: se capturan cuadros JPEG del recorrido y se
// codifican a webm (VP8/VP9) con el MediaRecorder del propio Chromium.
const FPS = 20;
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
await page.goto(pathToFileURL(index).href, { waitUntil: 'load' });
await page.waitForTimeout(1500);
await page.screenshot({ path: path.join(out, 'portada-390.png') });
const H = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
const frames = [];
const grab = async () => frames.push((await page.screenshot({ type: 'jpeg', quality: 80 })).toString('base64'));
const hold = async (sec) => { const f = frames[frames.length - 1]; for (let i = 0; i < Math.round(sec * FPS); i++) frames.push(f); };
await grab(); await hold(1.2);                                   // pausa en el primer viewport
const down = Math.round(seconds * 0.7 * FPS);
for (let i = 1; i <= down; i++) {
  const t = i / down; const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  await page.evaluate(y => window.scrollTo(0, y), Math.round(H * ease));
  await page.waitForTimeout(40);
  await grab();
}
await hold(0.8);
const up = Math.round(seconds * 0.12 * FPS);
for (let i = 1; i <= up; i++) {
  await page.evaluate(y => window.scrollTo(0, y), Math.round(H * (1 - i / up)));
  await page.waitForTimeout(25);
  await grab();
}
await hold(1);
await ctx.close();

const enc = await browser.newPage();
await enc.setContent('<canvas id="c" width="780" height="1688"></canvas>');
await enc.evaluate(() => { window.__frames = []; });
for (let i = 0; i < frames.length; i += 20) {
  await enc.evaluate(async (chunk) => {
    for (const b64 of chunk) {
      const blob = await (await fetch('data:image/jpeg;base64,' + b64)).blob();
      window.__frames.push(await createImageBitmap(blob));
    }
  }, frames.slice(i, i + 20));
}
const webmB64 = await enc.evaluate(async (fps) => {
  const c = document.getElementById('c'); const g = c.getContext('2d');
  const type = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t));
  if (!type) return null;
  const rec = new MediaRecorder(c.captureStream(fps), { mimeType: type, videoBitsPerSecond: 5_000_000 });
  const chunks = []; rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  const done = new Promise(r => { rec.onstop = r; });
  g.drawImage(window.__frames[0], 0, 0);
  rec.start();
  for (const f of window.__frames) { g.drawImage(f, 0, 0); await new Promise(r => setTimeout(r, 1000 / fps)); }
  rec.stop(); await done;
  const buf = await new Blob(chunks, { type }).arrayBuffer();
  let s = ''; const u = new Uint8Array(buf);
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
}, FPS);
const webm = path.join(out, 'recorrido.webm');
if (webmB64) fs.writeFileSync(webm, Buffer.from(webmB64, 'base64'));
else notes.push('este Chromium no soporta MediaRecorder webm: sin video');
await browser.close();

// 4. mp4 (WhatsApp lo prefiere) si hay ffmpeg completo
const ffmpeg = process.env.SPEC_LANDINGS_FFMPEG || 'ffmpeg';
let mp4 = null;
if (fs.existsSync(webm)) {
  const r = spawnSync(ffmpeg, ['-y', '-loglevel', 'error', '-i', webm, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', path.join(out, 'recorrido.mp4')], { encoding: 'utf8' });
  if (r.status === 0) mp4 = path.join(out, 'recorrido.mp4');
  else notes.push('sin ffmpeg completo: quedó recorrido.webm. Para mp4: `ffmpeg -i recorrido.webm -c:v libx264 -pix_fmt yuv420p -movflags +faststart recorrido.mp4` o definir SPEC_LANDINGS_FFMPEG');
} else problems.push('no se pudo grabar el video');

const kit = [
  `# Kit de entrega · ${opts.slug}`, '',
  `Generado: ${new Date().toISOString()}`, '',
  '| Pieza | Archivo |', '|---|---|',
  '| Vista previa (WhatsApp/OG) | `entrega/og.png` |',
  '| Primer viewport | `entrega/portada-390.png` |',
  `| Video vertical | \`entrega/${mp4 ? 'recorrido.mp4' : 'recorrido.webm'}\` |`,
  '| Mensaje | `entrega/mensaje.md` |', '',
  '## Metadatos de index.html', '', '```json', JSON.stringify(meta, null, 2), '```', '',
  '## Problemas', '', ...(problems.length ? problems.map(p => '- ' + p) : ['- ninguno']), '',
  '## Notas', '', ...(notes.length ? notes.map(n => '- ' + n) : ['- —']), '',
];
fs.writeFileSync(path.join(out, 'KIT.md'), kit.join('\n'), 'utf8');
const summary = { ok: problems.length === 0, slug: opts.slug, out, og: path.join(out, 'og.png'), video: mp4 || (fs.existsSync(webm) ? webm : null), meta, problems, notes };
console.log(JSON.stringify(summary, null, 2));
process.exit(summary.ok ? 0 : 1);
