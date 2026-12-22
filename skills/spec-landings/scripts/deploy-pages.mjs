// R11 · Publicación en Cloudflare Pages + autollenado del mensaje con el dominio gratis.
//
// Sube `negocios/<slug>/site/` como proyecto estático de Cloudflare Pages (Direct Upload),
// deja el subdominio gratuito `https://<proyecto>.pages.dev`, absolutiza los metadatos
// sociales (og:image/og:url/twitter:image/canonical), verifica que las URLs respondan,
// registra el deploy en `registry.json` y rellena `{URL}` en `entrega/mensaje.md`.
//
// Uso:
//   node deploy-pages.mjs --slug <slug> [--root <ws>] [--project <nombre>]
//   node deploy-pages.mjs --all [--root <ws>]          # todos los negocios con gates en verde
//   node deploy-pages.mjs --slug <slug> --check        # solo verificar el deploy existente
//   Opciones: --branch main  --base-url https://...  --force (salta gates)  --dry-run
//             --no-absolutize  --no-verify
//
// Requisitos: Node 18+, `wrangler` (global o vía npx) y sesión de Cloudflare
// (`wrangler login`) o `CLOUDFLARE_API_TOKEN` (+ `CLOUDFLARE_ACCOUNT_ID`).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { workspaceRoot, registryPath, readJSON, writeJSON, exists, SCRIPT_DIR } from './config.mjs';

const opts = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (!a.startsWith('--')) continue;
  const key = a.slice(2);
  const next = process.argv[i + 1];
  if (next !== undefined && !next.startsWith('--')) { opts[key] = next; i++; } else opts[key] = true;
}

const root = workspaceRoot(opts.root);
const branch = String(opts.branch || 'main');
const dryRun = Boolean(opts['dry-run']);
const doVerify = !opts['no-verify'];
const doAbsolutize = !opts['no-absolutize'];

function fail(msg, extra = {}) {
  console.log(JSON.stringify({ ok: false, error: msg, ...extra }, null, 2));
  process.exit(1);
}

// ---------- wrangler ----------
function run(cmd, args, { timeout = 300000 } = {}) {
  // shell:true en Windows une los argumentos: hay que citar los que llevan espacios (el
  // workspace puede vivir en una ruta con espacios) y pasar un solo string para no disparar
  // el DEP0190 de Node 22+.
  const linea = [cmd, ...args.map((a) => (String(a).includes(' ') ? `"${String(a)}"` : String(a)))].join(' ');
  const r = spawnSync(linea, { shell: true, encoding: 'utf8', timeout });
  return { status: r.status, out: (r.stdout || '') + (r.stderr || ''), error: r.error ? String(r.error.message) : null };
}

let WRANGLER = null;
function resolveWrangler() {
  if (WRANGLER) return WRANGLER;
  const direct = run('wrangler', ['--version'], { timeout: 60000 });
  if (direct.status === 0) { WRANGLER = { cmd: 'wrangler', prefix: [] }; return WRANGLER; }
  const viaNpx = run('npx', ['--yes', 'wrangler@4', '--version'], { timeout: 180000 });
  if (viaNpx.status === 0) { WRANGLER = { cmd: 'npx', prefix: ['--yes', 'wrangler@4'] }; return WRANGLER; }
  fail('wrangler no está disponible. Instalalo con `npm i -g wrangler` (o usá npx).', { detalle: direct.out.slice(-400) });
}
function wrangler(args, o = {}) {
  const w = resolveWrangler();
  return run(w.cmd, [...w.prefix, ...args], o);
}

let AUTH = null;
function authInfo() {
  if (AUTH) return AUTH;
  if (process.env.CLOUDFLARE_API_TOKEN) return (AUTH = { via: 'api-token', accountId: process.env.CLOUDFLARE_ACCOUNT_ID || null });
  const r = wrangler(['whoami'], { timeout: 120000 });
  if (r.status !== 0 || /Not logged in/i.test(r.out)) return (AUTH = { via: null, detalle: r.out.slice(-600) });
  const m = r.out.match(/[│|]\s*[^│|]*\s*[│|]\s*([0-9a-f]{32})\s*[│|]/i);
  return (AUTH = { via: 'oauth', accountId: m ? m[1] : null, detalle: r.out.split('\n').slice(0, 8).join('\n') });
}

// ---------- metadatos absolutos ----------
function absolutize(file, baseUrl, { write = true } = {}) {
  if (!exists(file)) return { file, cambios: [] };
  const before = fs.readFileSync(file, 'utf8');
  let html = before;
  const cambios = [];
  const dir = path.posix.dirname(file.split(path.sep).join('/'));
  const relToUrl = (u) => {
    if (/^https?:\/\//i.test(u) || /^(data:|mailto:|tel:|#)/i.test(u)) return u;
    return baseUrl.replace(/\/$/, '') + '/' + u.replace(/^\.?\//, '');
  };
  // og:image / twitter:image
  for (const prop of ['og:image', 'twitter:image']) {
    const re = new RegExp(`(<meta\\s+(?:property|name)="${prop}"\\s+content=")([^"]+)(")`, 'gi');
    html = html.replace(re, (m0, a, url, c) => {
      const abs = relToUrl(url);
      if (abs !== url) cambios.push(`${prop} → ${abs}`);
      return a + abs + c;
    });
  }
  // og:url (crear si falta, después de og:image)
  const pageUrl = baseUrl.replace(/\/$/, '') + '/' + path.basename(file).replace(/^index\.html$/, '');
  if (/property="og:url"/i.test(html)) {
    html = html.replace(/(<meta\s+property="og:url"\s+content=")([^"]+)(")/i, (m0, a, u, c) => {
      if (u !== pageUrl) cambios.push(`og:url → ${pageUrl}`);
      return a + pageUrl + c;
    });
  } else if (/property="og:image"/i.test(html)) {
    html = html.replace(/(<meta\s+property="og:image"[^>]*>)/i, `$1\n  <meta property="og:url" content="${pageUrl}">`);
    cambios.push(`og:url añadido → ${pageUrl}`);
  }
  // canonical (crear si falta, antes de </head>)
  if (/rel="canonical"/i.test(html)) {
    html = html.replace(/(<link\s+rel="canonical"\s+href=")([^"]+)(")/i, (m0, a, u, c) => {
      if (u !== pageUrl) cambios.push(`canonical → ${pageUrl}`);
      return a + pageUrl + c;
    });
  } else if (html.includes('</head>')) {
    html = html.replace('</head>', `  <link rel="canonical" href="${pageUrl}">\n</head>`);
    cambios.push(`canonical añadido → ${pageUrl}`);
  }
  if (html !== before && write) fs.writeFileSync(file, html, 'utf8');
  return { file, cambios };
}

// ---------- gates ----------
function gateCheck(b) {
  const aprob = (b.aprobaciones || []).some((a) => a.tipo === 'paquete');
  const diseno = b.review && b.review.diseno;
  const issues = [];
  if (!aprob) issues.push('falta aprobación del paquete de diseño (`state.mjs approve --tipo paquete`)');
  if (diseno !== 'aprobado') issues.push(`revisión de alma no aprobada (review.diseno = ${diseno || 'null'})`);
  return { ok: issues.length === 0, issues };
}

function freezeCheck(slug) {
  const r = run(process.execPath, [path.join(SCRIPT_DIR, 'freeze.mjs'), '--root', root, 'check', '--slug', slug], { timeout: 120000 });
  let json = null;
  try { json = JSON.parse(r.out.slice(r.out.indexOf('{'))); } catch { /* ignore */ }
  return { ok: Boolean(json && json.ok), detalle: json };
}

// ---------- verificación remota ----------
async function verifyRemote(baseUrl, slug) {
  const checks = [];
  const get = async (url) => {
    try {
      const res = await fetch(url, { redirect: 'follow' });
      const text = res.ok ? await res.text() : '';
      return { url, status: res.status, ok: res.ok, text, type: res.headers.get('content-type') || '' };
    } catch (e) { return { url, status: 0, ok: false, error: String(e.message || e) }; }
  };
  const home = await get(baseUrl);
  checks.push({ que: 'home', url: home.url, status: home.status, ok: home.ok && /<title>/i.test(home.text || '') });
  const cat = await get(baseUrl.replace(/\/$/, '') + '/catalogo.html');
  checks.push({ que: 'catalogo', url: cat.url, status: cat.status, ok: cat.ok && /<title>/i.test(cat.text || '') });
  const ogm = (home.text || '').match(/property="og:image"\s+content="([^"]+)"/i);
  if (ogm) {
    const og = await get(ogm[1]);
    checks.push({ que: 'og:image', url: ogm[1], status: og.status, ok: og.ok && /^image\//.test(og.type || '') });
  } else checks.push({ que: 'og:image', ok: false, error: 'no encontrada en la home' });
  return { ok: checks.every((c) => c.ok), checks };
}

// ---------- mensaje ----------
function fillMessage(slug, url) {
  const p = path.join(root, 'negocios', slug, 'entrega', 'mensaje.md');
  if (!exists(p)) return { archivo: p, estado: 'sin-mensaje' };
  let md = fs.readFileSync(p, 'utf8');
  const teniaUrl = /\{URL\}/.test(md);
  md = md.replace(/\{URL\}/g, url);
  const faltaPrecio = /\{PRECIO\}/.test(md);
  const estado = faltaPrecio ? '**borrador** (falta `{PRECIO}`: lo pone el usuario antes de aprobar)' : '**listo-para-aprobar**';
  md = md.replace(/^estado:.*$/m, `estado: ${estado}`);
  if (!/^deploy:/m.test(md)) {
    md = md.replace(/^(estado:.*)$/m, `$1\ndeploy: ${url} · ${new Date().toISOString().slice(0, 10)} · cloudflare-pages`);
  } else {
    md = md.replace(/^deploy:.*$/m, `deploy: ${url} · ${new Date().toISOString().slice(0, 10)} · cloudflare-pages`);
  }
  fs.writeFileSync(p, md, 'utf8');
  return { archivo: p, urlReemplazada: teniaUrl, faltaPrecio, estado: faltaPrecio ? 'borrador' : 'listo-para-aprobar' };
}

// ---------- deploy de un negocio ----------
async function deployOne(slug) {
  const b = (readJSON(registryPath(root)).businesses || []).find((x) => x.slug === slug);
  if (!b) fail(`no existe el negocio "${slug}" en registry.json`);
  const base = path.join(root, 'negocios', slug);
  const siteDir = path.join(base, 'site');
  if (!exists(path.join(siteDir, 'index.html'))) fail(`falta ${path.join('negocios', slug, 'site', 'index.html')}`);

  const gate = gateCheck(b);
  if (!gate.ok && !opts.force) {
    fail(`"${slug}" no está aprobado para publicar`, { issues: gate.issues, pista: 'usá --force solo si el humano lo autorizó explícitamente' });
  }
  const fz = freezeCheck(slug);
  if (!fz.ok && !opts.force) fail(`"${slug}": el paquete de diseño no está congelado o cambió`, { freeze: fz.detalle });

  const project = String(opts.project || b.deploy?.proyecto || slug).toLowerCase().replace(/[^a-z0-9-]/g, '-');
  const baseUrl = String(opts['base-url'] || b.deploy?.url || `https://${project}.pages.dev`).replace(/\/$/, '');

  const auth = authInfo();
  if (!auth.via) fail('sin sesión de Cloudflare: corré `wrangler login` o definí CLOUDFLARE_API_TOKEN', { detalle: auth.detalle });

  const abs = [];
  if (doAbsolutize) {
    const write = !dryRun && !opts.check;
    abs.push(absolutize(path.join(siteDir, 'index.html'), baseUrl, { write }));
    abs.push(absolutize(path.join(siteDir, 'catalogo.html'), baseUrl, { write }));
  }

  if (opts.check) {
    const ver = doVerify ? await verifyRemote(baseUrl, slug) : { ok: null, checks: [] };
    return { ok: ver.ok !== false, slug, project, url: baseUrl, modo: 'check', auth: auth.via, verify: ver };
  }

  if (dryRun) return { ok: true, slug, project, url: baseUrl, modo: 'dry-run', auth: auth.via, absolutizado: abs };

  // proyecto: crear si no existe (idempotente). Si el deploy dice que falta, se crea y se
  // reintenta una vez: `pages project create` puede fallar sin ruido en el primer intento.
  const crearProyecto = () => wrangler(['pages', 'project', 'create', project, '--production-branch', branch], { timeout: 180000 });
  const crear = crearProyecto();
  const deployArgs = ['pages', 'deploy', siteDir, '--project-name', project, '--branch', branch, '--commit-dirty=true'];
  let dep = wrangler(deployArgs, { timeout: 600000 });
  if (dep.status !== 0 && /does not exist/i.test(dep.out)) {
    crearProyecto();
    dep = wrangler(deployArgs, { timeout: 600000 });
  }
  const depUrl = (dep.out.match(/https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.pages\.dev/i) || [])[0] || null;
  if (dep.status !== 0) {
    return { ok: false, slug, project, url: baseUrl, error: 'el deploy falló', salida: dep.out.slice(-1500), creacion: crear.out.slice(-400), auth: auth.via };
  }

  const ver = doVerify ? await verifyRemote(baseUrl, slug) : { ok: null, checks: [] };

  // registro
  const reg = readJSON(registryPath(root));
  const rb = (reg.businesses || []).find((x) => x.slug === slug);
  if (rb) {
    rb.deploy = { url: baseUrl, proyecto: project, proveedor: 'cloudflare-pages', branch, fecha: new Date().toISOString(), por: 'deploy-pages', verificado: ver.ok === true, deployment: depUrl };
    rb.etapa = 'R11';
    rb.estado = 'pendiente-aprobacion';
    reg.updatedAt = new Date().toISOString();
    writeJSON(registryPath(root), reg);
  }

  const msg = fillMessage(slug, baseUrl);

  return { ok: ver.ok !== false, slug, project, url: baseUrl, deployment: depUrl, auth: auth.via, absolutizado: abs, verify: ver, mensaje: msg, gates: { aprobado: gate.ok, freeze: fz.ok } };
}

// ---------- main ----------
const auth = authInfo();
if (!auth.via) fail('sin sesión de Cloudflare: corré `wrangler login` o definí CLOUDFLARE_API_TOKEN', { detalle: auth.detalle });

if (opts.all) {
  const reg = readJSON(registryPath(root));
  const candidatos = (reg.businesses || [])
    .filter((b) => exists(path.join(root, 'negocios', b.slug, 'site', 'index.html')))
    .filter((b) => gateCheck(b).ok || opts.force);
  const results = [];
  for (const b of candidatos) results.push(await deployOne(b.slug));
  console.log(JSON.stringify({ ok: results.every((r) => r.ok), total: results.length, results }, null, 2));
  process.exit(results.every((r) => r.ok) ? 0 : 1);
}

if (!opts.slug) fail('falta --slug <slug> o --all');
const result = await deployOne(String(opts.slug));
console.log(JSON.stringify(result, null, 2));
process.exit(result.ok ? 0 : 1);
