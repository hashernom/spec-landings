// Verifica la landing completa: index.html (función, sin cobertura de carta) y
// catalogo.html (función + cobertura de carta real). Combina ambos resultados.
// Uso:
//   node verify-site.mjs --index negocios/<slug>/site/index.html \
//     --catalog negocios/<slug>/site/catalogo.html \
//     --phone 57... --menu negocios/<slug>/menu.md --slug <slug> \
//     --out <dir> --review-dir <dir>
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { SCRIPT_DIR } from './config.mjs';

const opts = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (!a.startsWith('--')) continue;
  const next = process.argv[i + 1];
  if (next && !next.startsWith('--')) { opts[a.slice(2)] = next; i++; }
  else opts[a.slice(2)] = true;
}

if (!opts.index) {
  console.error('Falta --index <site/index.html>');
  process.exit(2);
}
const checker = path.join(SCRIPT_DIR, 'check-site.mjs');
const outDir = opts.out || path.join(path.dirname(opts.index), '.impeccable', 'verify');
const reviewDir = opts['review-dir'] || outDir;
fs.mkdirSync(outDir, { recursive: true });

function run(args, label) {
  const r = spawnSync(process.execPath, [checker, ...args], { encoding: 'utf8', timeout: 300000 });
  const stdout = r.stdout || '';
  let json = null;
  const start = stdout.indexOf('{');
  if (start !== -1) {
    try { json = JSON.parse(stdout.slice(start)); } catch { json = null; }
  }
  if (!json) {
    console.error(`[${label}] no pude parsear la salida del checker`);
    if (stdout) console.error(stdout.slice(-2000));
    if (r.stderr) console.error(r.stderr.slice(-2000));
    return { ok: false, problems: ['checker sin JSON'], raw: stdout };
  }
  return json;
}

// menu.json junto a menu.md (o --menu-json) activa cobertura exacta y chequeo de precios
const menuJson = opts['menu-json'] || (opts.menu ? path.join(path.dirname(opts.menu), 'menu.json') : null);
const mj = menuJson && fs.existsSync(menuJson) ? ['--menu-json', menuJson] : [];
const common = ['--phone', opts.phone || '', '--slug', opts.slug || 'site', '--out', outDir, '--review-dir', reviewDir];
// en la landing: precios de los platos que muestre (sin exigir cobertura de carta)
const index = run(['--file', opts.index, ...common, ...mj, '--no-coverage'], 'index');
let catalog = null;
if (opts.catalog && fs.existsSync(opts.catalog)) {
  catalog = run([
    '--file', opts.catalog,
    '--phone', opts.phone || '',
    '--menu', opts.menu || '',
    ...mj,
    '--slug', (opts.slug || 'site') + '-catalogo',
    '--out', outDir,
    '--review-dir', reviewDir,
  ], 'catalogo');
}

const ok = index.ok && (!catalog || catalog.ok);
const summary = {
  ok,
  menuJson: mj.length ? menuJson : null,
  index: { ok: index.ok, problems: index.problems || [], menu: index.menu || null, precios: index.precios || null },
  catalog: catalog ? { ok: catalog.ok, problems: catalog.problems || [], menu: catalog.menu || null, precios: catalog.precios || null } : null,
  shots: { index: index.shots || null, catalog: catalog ? catalog.shots || null : null },
};
console.log(JSON.stringify(summary, null, 2));
process.exit(ok ? 0 : 1);
