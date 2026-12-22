// Congelamiento del paquete de diseño (fin de R8). Después de congelar, nadie cambia el
// diseño sin una enmienda; el constructor y los revisores trabajan contra esta versión.
// Uso:
//   node freeze.mjs [--root <ws>] status   --slug <slug>        ¿qué falta para congelar?
//   node freeze.mjs [--root <ws>] freeze   --slug <slug> --por <revisor|usuario> [--nota "…"]
//   node freeze.mjs [--root <ws>] check    --slug <slug>        ¿el paquete cambió desde el congelamiento?
//   node freeze.mjs [--root <ws>] unfreeze --slug <slug> --motivo "enmienda: …"
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { workspaceRoot, readJSON, writeJSON, exists } from './config.mjs';

const argv = process.argv.slice(2);
const pos = []; const opts = {};
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (!a.startsWith('--')) { pos.push(a); continue; }
  const n = argv[i + 1];
  if (n !== undefined && !n.startsWith('--')) { opts[a.slice(2)] = n; i++; } else opts[a.slice(2)] = true;
}
const cmd = pos[0] || 'status';
if (!opts.slug) { console.error('falta --slug'); process.exit(2); }
const root = workspaceRoot(opts.root);
const base = path.join(root, 'negocios', String(opts.slug));
const pkg = path.join(base, '.impeccable', 'design-package');
const freezeFile = path.join(pkg, 'FREEZE.json');

// Lo que compone el paquete. Las rutas son relativas a negocios/<slug>/.
export const REQUIRED = [
  'PRODUCT.md', 'alma.json', 'menu.json', 'contrato-final.md',
  'decision-direccion.md', 'decision-estructura.md', '_material/MANIFEST.md',
  '.impeccable/design-package/comp-landing.html',   // landing completa, responsive 390→1440
  '.impeccable/design-package/comp-catalogo.html',  // catálogo completo
  '.impeccable/design-package/estados.html',        // canasta, mensaje, filtro, búsqueda vacía, error
  '.impeccable/design-package/spec.md',
  '.impeccable/design-package/copy.md',
  '.impeccable/design-package/sistema.md',
  '.impeccable/design-package/material-map.md',
  '.impeccable/design-package/og.html',
  '.impeccable/design-package/capturas',
];

const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex').slice(0, 16);
function listFiles(rel) {
  const abs = path.join(base, rel);
  if (!exists(abs)) return [];
  const st = fs.statSync(abs);
  if (st.isFile()) return [rel];
  const out = [];
  for (const f of fs.readdirSync(abs)) {
    if (f === 'FREEZE.json') continue;
    out.push(...listFiles(path.join(rel, f)));
  }
  return out;
}
function inventory() {
  const files = new Set();
  for (const r of REQUIRED) for (const f of listFiles(r)) files.add(f.split(path.sep).join('/'));
  for (const f of listFiles('.impeccable/design-package')) files.add(f.split(path.sep).join('/'));
  const map = {};
  for (const f of [...files].sort()) map[f] = sha(path.join(base, f));
  return map;
}
function missing() {
  return REQUIRED.filter(r => {
    const abs = path.join(base, r);
    if (!exists(abs)) return true;
    const st = fs.statSync(abs);
    return st.isDirectory() ? fs.readdirSync(abs).length === 0 : st.size === 0;
  });
}
function openDefects() {
  const f = path.join(base, '.impeccable', 'defectos-spec.md');
  if (!exists(f)) return 0;
  return (fs.readFileSync(f, 'utf8').match(/^\s*- \[ \]/gm) || []).length;
}

if (cmd === 'status') {
  const m = missing();
  const frozen = exists(freezeFile) ? readJSON(freezeFile) : null;
  console.log(JSON.stringify({ slug: opts.slug, listo: m.length === 0, faltan: m, congelado: Boolean(frozen && frozen.activo), defectosAbiertos: openDefects() }, null, 2));
  process.exit(m.length === 0 ? 0 : 1);
}

if (cmd === 'freeze') {
  const m = missing();
  if (m.length) { console.error('No se puede congelar; falta:\n  ' + m.join('\n  ')); process.exit(1); }
  if (!opts.por) { console.error('falta --por (quién aprobó el paquete)'); process.exit(2); }
  const prev = exists(freezeFile) ? readJSON(freezeFile) : { historial: [] };
  const version = (prev.version || 0) + 1;
  const data = {
    activo: true, version, fecha: new Date().toISOString(), por: String(opts.por), nota: opts.nota || '',
    archivos: inventory(), historial: prev.historial || [],
  };
  writeJSON(freezeFile, data);
  console.log(`${opts.slug}: paquete de diseño congelado v${version} (${Object.keys(data.archivos).length} archivos)`);
  process.exit(0);
}

if (cmd === 'check') {
  if (!exists(freezeFile) || !readJSON(freezeFile).activo) { console.error(`${opts.slug}: el paquete NO está congelado; no se construye`); process.exit(1); }
  const f = readJSON(freezeFile);
  const now = inventory();
  const changed = [], gone = [], added = [];
  for (const [k, v] of Object.entries(f.archivos)) { if (!(k in now)) gone.push(k); else if (now[k] !== v) changed.push(k); }
  for (const k of Object.keys(now)) if (!(k in f.archivos)) added.push(k);
  const ok = !changed.length && !gone.length && !added.length;
  console.log(JSON.stringify({ slug: opts.slug, ok, version: f.version, cambiados: changed, borrados: gone, nuevos: added, defectosAbiertos: openDefects() }, null, 2));
  if (!ok) console.error('El paquete cambió después del congelamiento: eso exige enmienda (unfreeze → corregir → revisión → freeze).');
  process.exit(ok ? 0 : 1);
}

if (cmd === 'unfreeze') {
  if (!opts.motivo) { console.error('falta --motivo'); process.exit(2); }
  if (!exists(freezeFile)) { console.error('no estaba congelado'); process.exit(1); }
  const f = readJSON(freezeFile);
  f.historial = [...(f.historial || []), { version: f.version, fecha: f.fecha, por: f.por, descongelado: new Date().toISOString(), motivo: String(opts.motivo) }];
  f.activo = false;
  writeJSON(freezeFile, f);
  console.log(`${opts.slug}: paquete descongelado (${opts.motivo}). Vuelve a revisión integral antes de congelar v${f.version + 1}.`);
  process.exit(0);
}

console.error('Comandos: status | freeze | check | unfreeze');
process.exit(1);
