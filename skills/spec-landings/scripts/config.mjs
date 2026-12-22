// Configuración compartida de los scripts del plugin Spec Landings.
// Resuelve workspace, Node, Chromium y playwright-core sin dependencias externas.
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
export const SKILL_DIR = path.resolve(SCRIPT_DIR, '..');
export const PLUGIN_ROOT = path.resolve(SKILL_DIR, '..', '..');

export function workspaceRoot(explicit) {
  return path.resolve(explicit || process.env.SPEC_LANDINGS_ROOT || process.cwd());
}

export function exists(p) {
  try { return fs.existsSync(p); } catch { return false; }
}

export function readJSON(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

export function writeJSON(p, data) {
  // escritura atómica: un lector concurrente nunca ve un JSON a medio escribir
  fs.mkdirSync(path.dirname(p), { recursive: true });
  const tmp = p + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', 'utf8');
  fs.renameSync(tmp, p);
}

export function mundosPath(root) {
  return path.join(root, 'docs', 'pipeline', 'state', 'mundos.json');
}

// Niveles de modelo, independientes del proveedor. Por defecto todos heredan el modelo del
// orquestador (sirve en cualquier harness). Se puede mapear por harness con
// SPEC_LANDINGS_MODELS="volumen=haiku,criterio=sonnet" o con registry.json → "modelos".
export const TIERS = ['volumen', 'criterio', 'orquestador'];
export function modelMap(registry = null) {
  const map = { volumen: 'heredado', criterio: 'heredado', orquestador: 'sesión' };
  if (registry && registry.modelos && typeof registry.modelos === 'object') Object.assign(map, registry.modelos);
  const env = process.env.SPEC_LANDINGS_MODELS;
  if (env) for (const pair of env.split(',')) {
    const [k, v] = pair.split('=').map(s => (s || '').trim());
    if (TIERS.includes(k) && v) map[k] = v;
  }
  return map;
}
export function modelFor(tier, registry = null) {
  return modelMap(registry)[tier] || 'heredado';
}

export function registryPath(root) {
  return path.join(root, 'docs', 'pipeline', 'state', 'registry.json');
}

function tryRequirePlaywright(dir) {
  try {
    const req = createRequire(pathToFileURL(path.join(dir, '__spec_landings_probe__.js')));
    return req('playwright-core');
  } catch {
    return null;
  }
}

function ancestors(start) {
  const out = [];
  let dir = path.resolve(start);
  for (let i = 0; i < 5; i++) {
    out.push(dir);
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return out;
}

export function loadPlaywright(root = workspaceRoot()) {
  const candidates = [
    process.env.SPEC_LANDINGS_PLAYWRIGHT,
    ...ancestors(root).flatMap(dir => [path.join(dir, 'tools', 'pwcheck'), path.join(dir, 'node_modules')]),
    ...ancestors(process.cwd()).flatMap(dir => [path.join(dir, 'tools', 'pwcheck'), path.join(dir, 'node_modules')]),
    path.join(PLUGIN_ROOT, 'node_modules'),
  ].filter(Boolean);
  for (const dir of candidates) {
    if (!exists(dir)) continue;
    const pw = tryRequirePlaywright(dir);
    if (pw) return pw;
  }
  // último recurso: resolución normal desde el script
  return createRequire(import.meta.url)('playwright-core');
}

// Chromium que instaló Playwright, de la versión más nueva a la más vieja
function playwrightChromes(local) {
  const bases = [process.env.PLAYWRIGHT_BROWSERS_PATH, path.join(local, 'ms-playwright'),
    path.join(os.homedir(), 'Library', 'Caches', 'ms-playwright'), path.join(os.homedir(), '.cache', 'ms-playwright')];
  const rutas = [['chrome-win64', 'chrome.exe'], ['chrome-win', 'chrome.exe'], ['chrome-linux64', 'chrome'], ['chrome-linux', 'chrome'],
    ...['chrome-mac-arm64', 'chrome-mac-x64'].map(d => [d, 'Google Chrome for Testing.app', 'Contents', 'MacOS', 'Google Chrome for Testing']),
    ...['chrome-mac-arm64', 'chrome-mac'].map(d => [d, 'Chromium.app', 'Contents', 'MacOS', 'Chromium'])];
  return bases.filter(b => b && exists(b)).flatMap(b => fs.readdirSync(b)
    .filter(d => /^chromium-\d+$/.test(d)).sort((x, y) => Number(y.slice(9)) - Number(x.slice(9)))
    .flatMap(d => rutas.map(r => path.join(b, d, ...r))));
}

export function resolveChrome() {
  const local = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  const candidates = [
    process.env.SPEC_LANDINGS_CHROME,
    process.env.CHROME_PATH,
    ...playwrightChromes(local),
    ...[process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], local].filter(Boolean)
      .map(d => path.join(d, 'Google', 'Chrome', 'Application', 'chrome.exe')),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);
  const found = candidates.find(p => exists(p));
  if (!found) {
    throw new Error(
      'No encontré Chromium. Definí SPEC_LANDINGS_CHROME o CHROME_PATH apuntando al ejecutable ' +
      'de Chromium/Chrome. Buscados: ' + candidates.join(' | ')
    );
  }
  return found;
}

export function envReport(root) {
  return {
    workspace: root,
    node: process.execPath,
    impeccable: (() => {
      const info = impeccableInfo();
      return info.cmd || info.skill || 'FALTA: instalá Impeccable en ~/.agents/skills/impeccable';
    })(),
    playwright: (() => { try { loadPlaywright(root); return 'ok'; } catch (e) { return 'FALTA: ' + e.message; } })(),
    chrome: (() => { try { return resolveChrome(); } catch (e) { return 'FALTA: ' + e.message; } })(),
  };
}

// Impeccable es requisito duro del pipeline: dirección, estructura, craft,
// detector y finish review salen de esa skill. Devuelve cmd y skill si existen.
export function impeccableInfo() {
  const home = os.homedir();
  const cmdCandidates = [
    process.env.SPEC_LANDINGS_IMPECCABLE,
    process.env.IMPECCABLE_CMD,
    path.join(home, '.agents', 'skills', 'impeccable', 'scripts', 'impeccable.cmd'),
    path.join(home, '.agents', 'skills', 'impeccable', 'scripts', 'impeccable'),
    path.join(home, '.claude', 'skills', 'impeccable', 'scripts', 'impeccable.cmd'),
    path.join(home, '.claude', 'skills', 'impeccable', 'scripts', 'impeccable'),
    path.join(process.cwd(), '.agents', 'skills', 'impeccable', 'scripts', 'impeccable.cmd'),
  ].filter(Boolean);
  const skillCandidates = [
    process.env.SPEC_LANDINGS_IMPECCABLE_SKILL,
    path.join(home, '.agents', 'skills', 'impeccable', 'SKILL.md'),
    path.join(home, '.claude', 'skills', 'impeccable', 'SKILL.md'),
    path.join(process.cwd(), '.agents', 'skills', 'impeccable', 'SKILL.md'),
  ].filter(Boolean);
  // instalaciones como plugin de Claude Code (cache/<versión>/skills/impeccable/SKILL.md)
  const pluginCache = path.join(home, '.claude', 'plugins', 'cache', 'impeccable', 'impeccable');
  if (exists(pluginCache)) {
    for (const v of fs.readdirSync(pluginCache)) skillCandidates.push(path.join(pluginCache, v, 'skills', 'impeccable', 'SKILL.md'));
  }
  // de todas las instalaciones encontradas, la de versión más alta
  const installs = [...new Set(skillCandidates.filter(exists))].map(skill => ({
    skill,
    version: skillVersion(skill),
    engine: readTrim(path.join(path.dirname(skill), 'scripts', 'VERSION')),
  })).sort((a, b) => cmpVersion(b.version, a.version));
  const best = installs[0] || null;
  return {
    cmd: cmdCandidates.find(exists) || null,
    skill: best ? best.skill : null,
    version: best ? best.version : null,
    engine: best ? best.engine : null,
    installs,
  };
}

function readTrim(p) { try { return fs.readFileSync(p, 'utf8').trim() || null; } catch { return null; } }
function skillVersion(skillMd) {
  const head = readTrim(skillMd) || '';
  const m = head.match(/^---[\s\S]*?\bversion:\s*["']?(\d+\.\d+\.\d+)/m);
  return m ? m[1] : null;
}
export function cmpVersion(a, b) {
  const pa = String(a || '0').split('.').map(Number), pb = String(b || '0').split('.').map(Number);
  for (let i = 0; i < 3; i++) { const d = (pa[i] || 0) - (pb[i] || 0); if (d) return d; }
  return 0;
}

// Última versión publicada de Impeccable (releases de GitHub: skill-vX y engine-vX).
// Caché de 12 h en el temp del sistema; SPEC_LANDINGS_OFFLINE=1 lo desactiva.
export async function impeccableLatest({ timeoutMs = 6000, force = false } = {}) {
  if (process.env.SPEC_LANDINGS_OFFLINE === '1') return { ok: false, reason: 'offline (SPEC_LANDINGS_OFFLINE=1)' };
  const cacheFile = path.join(os.tmpdir(), 'spec-landings-impeccable-latest.json');
  if (!force) {
    try {
      const c = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
      if (Date.now() - c.at < 12 * 3600 * 1000) return { ...c.data, cached: true };
    } catch { /* sin caché */ }
  }
  const repo = process.env.SPEC_LANDINGS_IMPECCABLE_REPO || 'pbakaus/impeccable';
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeoutMs);
    const res = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=50`, {
      headers: { 'Accept': 'application/vnd.github+json', 'User-Agent': 'spec-landings-preflight' },
      signal: ctrl.signal,
    });
    clearTimeout(t);
    if (!res.ok) return { ok: false, reason: `GitHub respondió ${res.status}` };
    const tags = (await res.json()).filter(r => !r.draft && !r.prerelease).map(r => r.tag_name);
    const max = (prefix) => tags.filter(t2 => t2.startsWith(prefix)).map(t2 => t2.slice(prefix.length))
      .filter(v => /^\d+\.\d+\.\d+$/.test(v)).sort((a, b) => cmpVersion(b, a))[0] || null;
    const data = { ok: true, repo, skill: max('skill-v'), engine: max('engine-v'), cli: max('cli-v') };
    try { fs.writeFileSync(cacheFile, JSON.stringify({ at: Date.now(), data })); } catch { /* sin caché */ }
    return data;
  } catch (e) {
    return { ok: false, reason: e.name === 'AbortError' ? 'sin respuesta de GitHub (timeout)' : String(e.message || e) };
  }
}

export function requireImpeccable() {
  const info = impeccableInfo();
  if (!info.cmd && !info.skill) {
    throw new Error(
      'Impeccable no está instalada. El pipeline Spec Landings la necesita para R5–R10 ' +
      '(dirección, estructura, comp, craft, detector y finish review). Instalala en ' +
      '~/.agents/skills/impeccable (o definí SPEC_LANDINGS_IMPECCABLE / IMPECCABLE_CMD).'
    );
  }
  return info;
}

// Corre el motor de Impeccable. En Windows el lanzador es un .cmd: los argumentos van entre
// comillas dobles, así que ninguno puede contenerlas (los selectores usan comillas simples).
export function runImpeccable(args, { cwd, timeout = 120000 } = {}) {
  const { cmd } = requireImpeccable();
  if (!cmd) throw new Error('No encontré el lanzador del motor de Impeccable (scripts/impeccable).');
  if (process.platform !== 'win32') return spawnSync(cmd, args, { cwd, encoding: 'utf8', timeout, maxBuffer: 64e6 });
  const malo = args.find(a => /["%\r\n]/.test(a));
  if (malo) throw new Error('argumento con comillas dobles, % o salto de línea: ' + malo);
  const linea = [cmd, ...args].map(a => `"${a}"`).join(' ');
  return spawnSync('cmd.exe', ['/d', '/s', '/c', `"${linea}"`], { cwd, encoding: 'utf8', timeout, maxBuffer: 64e6, windowsVerbatimArguments: true });
}

export function parseArgs(argv = process.argv.slice(2)) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const key = a.slice(2);
    const next = argv[i + 1];
    if (next && !next.startsWith('--')) { out[key] = next; i++; }
    else out[key] = true;
  }
  return out;
}

export function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
}

// ---------- Cloudflare Pages (R11 · publicación) ----------
// La publicación es opcional: si no hay wrangler ni credenciales, el pipeline termina en
// "listo para publicar" y lo reporta. Nunca se publica sin aprobación humana.
export function wranglerInfo() {
  const out = { cmd: null, version: null, auth: null, accountId: null, error: null };
  if (process.env.CLOUDFLARE_API_TOKEN) {
    out.auth = 'api-token';
    out.accountId = process.env.CLOUDFLARE_ACCOUNT_ID || null;
  }
  const tryCmd = (cmd, args) => {
    try {
      // shell en Windows para resolver .cmd; un solo string evita el DEP0190 de Node 22+
      const linea = [cmd, ...args].join(' ');
      const r = spawnSync(linea, { encoding: 'utf8', timeout: 60000, shell: process.platform === 'win32' });
      const text = `${r.stdout || ''}${r.stderr || ''}`;
      if (r.status === 0) return { cmd, text };
    } catch { /* sigue */ }
    return null;
  };
  const direct = tryCmd('wrangler', ['--version']);
  if (direct) { out.cmd = 'wrangler'; out.version = (direct.text.match(/(\d+\.\d+\.\d+)/) || [])[1] || null; }
  else {
    const npx = tryCmd('npx', ['--yes', 'wrangler@4', '--version']);
    if (npx) { out.cmd = 'npx wrangler@4'; out.version = (npx.text.match(/(\d+\.\d+\.\d+)/) || [])[1] || null; }
  }
  if (!out.auth && out.cmd) {
    const who = tryCmd(out.cmd === 'wrangler' ? 'wrangler' : 'npx', out.cmd === 'wrangler' ? ['whoami'] : ['--yes', 'wrangler@4', 'whoami']);
    if (who && !/Not logged in/i.test(who.text)) {
      out.auth = 'oauth';
      out.accountId = (who.text.match(/\b([0-9a-f]{32})\b/i) || [])[1] || null;
    }
  }
  if (!out.cmd) out.error = 'wrangler no instalado (npm i -g wrangler)';
  else if (!out.auth) out.error = 'sin sesión de Cloudflare (wrangler login) ni CLOUDFLARE_API_TOKEN';
  return out;
}
