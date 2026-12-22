// Genera una galería HTML con los sitios y comps del workspace.
// Uso: node gallery.mjs --root <workspace> [--out sitios-galeria.html] [--comps]
import path from 'node:path';
import fs from 'node:fs';
import { workspaceRoot, registryPath, readJSON, exists } from './config.mjs';

const opts = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (!a.startsWith('--')) continue;
  const next = process.argv[i + 1];
  if (next && !next.startsWith('--')) { opts[a.slice(2)] = next; i++; }
  else opts[a.slice(2)] = true;
}
const root = workspaceRoot(opts.root);
const reg = exists(registryPath(root)) ? readJSON(registryPath(root)) : { businesses: [] };
const out = path.resolve(root, opts.out || 'sitios-galeria.html');
const includeComps = Boolean(opts.comps);
const includeWireframes = Boolean(opts.wireframes);

const cards = [];
for (const b of reg.businesses || []) {
  const base = path.join(root, 'negocios', b.slug);
  const site = path.join(base, 'site', 'index.html');
  const comp = path.join(base, '.impeccable', 'design-proposal', 'comp-390.html');
  const cap = ['mobile.png', 'desktop.png'].map(f => path.join(base, '.impeccable', 'review', f)).find(exists);
  const compCap = path.join(base, '.impeccable', 'design-proposal', 'comp-390.png');
  const wf = path.join(base, 'wireframes', 'index.html');
  const wfOne = path.join(base, 'wireframes', 'opcion-1.html');
  const wfCap = path.join(base, 'wireframes', '_verificacion', 'opcion-1-390.png');
  if (!exists(site) && !(includeComps && exists(comp)) && !(includeWireframes && exists(wfOne))) continue;
  const rel = p => path.relative(root, p).replace(/\\/g, '/');
  const img = cap ? rel(cap) : (includeComps && exists(compCap) ? rel(compCap) : (includeWireframes && exists(wfCap) ? rel(wfCap) : null));
  cards.push({
    slug: b.slug,
    nombre: b.nombre || b.slug,
    etapa: b.etapa,
    estado: b.estado,
    site: exists(site) ? rel(site) : null,
    catalog: exists(path.join(base, 'site', 'catalogo.html')) ? rel(path.join(base, 'site', 'catalogo.html')) : null,
    comp: includeComps && exists(comp) ? rel(comp) : null,
    wireframes: includeWireframes && exists(wfOne) ? rel(exists(wf) ? wf : wfOne) : null,
    img
  });
}

const html = `<!doctype html>
<html lang="es">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Spec Landings · galería</title>
<style>
  :root { --bg:#FBF1DC; --ink:#2B0F0C; --orange:#F26A1B; --card:#fff; --muted:#6b5a50; }
  * { box-sizing: border-box; }
  body { margin:0; background:var(--bg); color:var(--ink); font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; }
  header { padding:48px 24px 24px; max-width:1200px; margin:0 auto; }
  h1 { font-size:clamp(28px,4vw,48px); margin:0 0 8px; letter-spacing:-0.02em; }
  header p { margin:0; color:var(--muted); }
  main { max-width:1200px; margin:0 auto; padding:0 24px 64px; display:grid; gap:24px; grid-template-columns:repeat(auto-fill,minmax(260px,1fr)); }
  .card { background:var(--card); border:1px solid #e7d6b8; border-radius:16px; overflow:hidden; display:flex; flex-direction:column; }
  .shot { aspect-ratio:390/844; background:#eee; display:block; overflow:hidden; }
  .shot img { width:100%; height:100%; object-fit:cover; object-position:top; display:block; }
  .body { padding:14px 16px 18px; display:flex; flex-direction:column; gap:8px; }
  .body b { font-size:1.05rem; }
  .meta { color:var(--muted); font-size:.85rem; }
  .links { display:flex; flex-wrap:wrap; gap:10px; margin-top:4px; }
  .links a { color:var(--orange); font-weight:600; text-decoration:none; font-size:.9rem; }
  .empty { grid-column:1/-1; color:var(--muted); }
</style>
<header>
  <h1>Spec Landings · galería</h1>
  <p>${cards.length} negocio(s) con sitio o comp. Estado: ${reg.updatedAt || 'sin fecha'}.</p>
</header>
<main>
${cards.length === 0 ? '<p class="empty">Todavía no hay sitios ni comps en el workspace.</p>' : cards.map(c => `
  <article class="card">
    ${c.img ? `<a class="shot" href="${c.site || c.comp}"><img src="${c.img}" alt="Captura de ${c.nombre}" loading="lazy"></a>` : '<div class="shot"></div>'}
    <div class="body">
      <b>${c.nombre}</b>
      <span class="meta">${c.slug} · ${c.etapa} · ${c.estado}</span>
      <div class="links">
        ${c.site ? `<a href="${c.site}">Landing</a>` : ''}
        ${c.catalog ? `<a href="${c.catalog}">Catálogo</a>` : ''}
        ${c.comp ? `<a href="${c.comp}">Comp</a>` : ''}
        ${c.wireframes ? `<a href="${c.wireframes}">Wireframes</a>` : ''}
      </div>
    </div>
  </article>`).join('\n')}
</main>
</html>`;

fs.writeFileSync(out, html, 'utf8');
console.log('Galería:', out, '(' + cards.length + ' tarjetas)');
