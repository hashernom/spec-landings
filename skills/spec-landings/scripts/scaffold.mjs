// Crea o sincroniza un workspace de Spec Landings.
// Uso: node scaffold.mjs --root <workspace> [--sync]
import path from 'node:path';
import fs from 'node:fs';
import { SKILL_DIR, workspaceRoot, exists, ensureDir, envReport } from './config.mjs';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, arr) => {
    if (!a.startsWith('--')) return acc;
    const next = arr[i + 1];
    if (next && !next.startsWith('--')) { acc.push([a.slice(2), next]); }
    else acc.push([a.slice(2), true]);
    return acc;
  }, [])
);
const root = workspaceRoot(args.root);
const sync = Boolean(args.sync);

const dirs = [
  'recon',
  'negocios',
  'docs/pipeline/state',
  'docs/pipeline/templates',
  'docs/pipeline/evals',
  'recon/raw/shards',
  'recon/raw/enrich',
];
for (const d of dirs) ensureDir(path.join(root, d));

function copyIfMissing(src, dest, overwrite = false) {
  if (!exists(src)) return false;
  if (exists(dest) && !overwrite) return false;
  fs.copyFileSync(src, dest);
  return true;
}

const refDir = path.join(SKILL_DIR, 'references');
const tplDir = path.join(refDir, 'templates');
const pipelineDir = path.join(root, 'docs', 'pipeline');
let copied = 0;

for (const f of fs.readdirSync(refDir)) {
  if (!/\.(md|json)$/.test(f)) continue;
  if (f === 'state.schema.json') continue;
  if (copyIfMissing(path.join(refDir, f), path.join(pipelineDir, f), sync)) copied++;
}
for (const f of fs.readdirSync(tplDir)) {
  if (copyIfMissing(path.join(tplDir, f), path.join(pipelineDir, 'templates', f), sync)) copied++;
}
const schema = path.join(refDir, 'state.schema.json');
if (exists(schema)) copyIfMissing(schema, path.join(pipelineDir, 'state.schema.json'), sync);

const csv = path.join(root, 'recon', 'candidatos.csv');
if (!exists(csv)) {
  fs.writeFileSync(csv, 'id,nombre,categoria,zona,direccion,rating,resenas,web_en_maps,tipo_web,telefono,instagram,correo,puntaje_prelim,estado,notas\n', 'utf8');
  copied++;
}

const dirSel = path.join(root, 'docs', 'direcciones-elegidas.md');
if (!exists(dirSel)) {
  fs.writeFileSync(dirSel, '# Direcciones elegidas\n\n| Negocio | Dirección | Opción | Decidió | Contrato | Fecha |\n|---|---|---|---|---|---|\n', 'utf8');
  copied++;
}

const reg = path.join(root, 'docs', 'pipeline', 'state', 'registry.json');
if (!exists(reg)) {
  const now = new Date().toISOString();
  fs.writeFileSync(reg, JSON.stringify({
    schemaVersion: 1,
    updatedAt: now,
    mode: 'autonomous',
    businesses: []
  }, null, 2) + '\n', 'utf8');
  copied++;
}

const mundos = path.join(root, 'docs', 'pipeline', 'state', 'mundos.json');
if (!exists(mundos)) {
  fs.writeFileSync(mundos, JSON.stringify({ schemaVersion: 1, updatedAt: new Date().toISOString(), mundos: [] }, null, 2) + '\n', 'utf8');
  copied++;
}

const refs = path.join(root, 'docs', 'pipeline', 'state', 'referencias.json');
if (!exists(refs)) {
  fs.writeFileSync(refs, JSON.stringify({ schemaVersion: 1, referencias: [], externa: null }, null, 2) + String.fromCharCode(10), 'utf8');
  copied++;
}

const calib = path.join(root, 'docs', 'pipeline', 'state', 'calibracion.md');
if (!exists(calib)) {
  fs.writeFileSync(calib, '# Calibración del workspace\n\nSe suma a `TASTE.md` del plugin y gana en caso de conflicto. Una línea por corrección humana:\n\n| Fecha | Negocio | Decidió el selector | Eligió el humano | Por qué |\n|---|---|---|---|---|\n', 'utf8');
  copied++;
}

console.log(`Workspace: ${root}`);
console.log(`Archivos creados/actualizados: ${copied}`);
console.log('Entorno:', JSON.stringify(envReport(root), null, 2));
if (String(envReport(root).playwright).startsWith('FALTA')) {
  console.log('Playwright: instalá playwright-core en <workspace>/tools/pwcheck o definí SPEC_LANDINGS_PLAYWRIGHT.');
}
console.log('\nSiguiente paso: R0 recon → recon/candidatos.csv, o R2 ficha de un negocio existente.');
