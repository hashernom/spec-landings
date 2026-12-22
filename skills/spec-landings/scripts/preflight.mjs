// Preflight de Spec Landings: verifica que el entorno puede correr el pipeline.
// Uso: node preflight.mjs [--root <workspace>] [--json]
// Falla (exit 1) si falta Impeccable, Node, Chromium o playwright-core.
// Compara la versión instalada de Impeccable con la última publicada (GitHub) y avisa si hay
// una más nueva. --require-latest convierte ese aviso en fallo; --offline no consulta la red.
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { SCRIPT_DIR, workspaceRoot, envReport, impeccableInfo, impeccableLatest, cmpVersion, registryPath, exists, wranglerInfo, runImpeccable } from './config.mjs';

const opts = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (!a.startsWith('--')) continue;
  const next = process.argv[i + 1];
  if (next && !next.startsWith('--')) { opts[a.slice(2)] = next; i++; }
  else opts[a.slice(2)] = true;
}
const root = workspaceRoot(opts.root);
const env = envReport(root);
const imp = impeccableInfo();
const strict = Boolean(opts.strict);
if (opts.offline) process.env.SPEC_LANDINGS_OFFLINE = '1';
const latest = await impeccableLatest({ force: Boolean(opts.refresh) });
const installed = imp.version;
let verDetail, verOk = true;
if (!installed) { verDetail = 'versión instalada desconocida'; }
else if (!latest.ok) { verDetail = `instalada ${installed} · no se pudo consultar la última (${latest.reason})`; }
else if (cmpVersion(installed, latest.skill) < 0) {
  verOk = false;
  verDetail = `instalada ${installed} · última ${latest.skill} → actualizar: node scripts/impeccable-sync.mjs --update --fix`;
} else { verDetail = `instalada ${installed} · al día (última ${latest.skill})`; }
// ¿todos los harnesses ven la misma Impeccable? (skill enlazada, agentes al día, sin plugins duplicados)
let syncDetail = 'no verificado', syncOk = true;
try {
  const r = spawnSync(process.execPath, [path.join(SCRIPT_DIR, 'impeccable-sync.mjs'), '--json'], { encoding: 'utf8', timeout: 30000 });
  const j = JSON.parse(r.stdout);
  syncOk = j.ok;
  syncDetail = j.ok ? 'una sola fuente en todos los harnesses' : `${j.problemas.length} diferencia(s) → node scripts/impeccable-sync.mjs --fix`;
} catch { /* sin diagnóstico */ }
// ¿esta Impeccable sigue cumpliendo lo que el plugin usa? (references/impeccable-contract.json)
let compatDetail = 'no verificado', compatOk = true;
if (imp.skill) {
  try {
    const r = spawnSync(process.execPath, [path.join(SCRIPT_DIR, 'impeccable-compat.mjs'), '--json'], { encoding: 'utf8', timeout: 120000 });
    const j = JSON.parse(r.stdout);
    compatOk = j.ok;
    compatDetail = j.ok
      ? `${j.total}/${j.total} puntos del contrato OK (probado con ${j.probadoCon}${j.estadoVersion === 'más nueva que la probada' ? '; esta es más nueva: validar con una corrida' : ''})`
      : `${j.rotos} punto(s) rotos → node scripts/impeccable-compat.mjs`;
  } catch { compatDetail = 'no se pudo correr impeccable-compat.mjs'; }
}
// Impeccable no sortea direcciones (concept-seed, R5) hasta que el usuario conteste su pregunta de telemetría
let telDetail = 'no verificado', telOk = true;
try {
  const r = runImpeccable(['telemetry', 'status'], { timeout: 20000 });
  const t = ((r.stdout || '') + (r.stderr || '')).trim();
  telOk = !/not set yet/i.test(t);
  telDetail = telOk ? (t.split(/\r?\n/)[0].slice(0, 100) || 'sin respuesta del motor') : 'sin contestar: bloquea R5 → preguntale al usuario y corré `impeccable telemetry on` u `off`';
} catch { /* sin motor: ya lo dice el check de Impeccable */ }
const cf = wranglerInfo();
const checks = [
  { id: 'node', ok: Boolean(env.node), detail: env.node, hard: true },
  { id: 'impeccable', ok: Boolean(imp.cmd || imp.skill), detail: imp.skill || imp.cmd || 'FALTA', hard: true },
  { id: 'imp-version', ok: verOk, detail: verDetail + (imp.engine ? ` · motor ${imp.engine}${latest.ok && latest.engine ? ' (último ' + latest.engine + ')' : ''}` : ''), hard: Boolean(opts['require-latest']) },
  { id: 'imp-compat', ok: compatOk, detail: compatDetail, hard: true },
  { id: 'imp-telemetria', ok: telOk, detail: telDetail, hard: false },
  { id: 'imp-sync', ok: syncOk, detail: syncDetail, hard: Boolean(opts['require-latest']) },
  { id: 'playwright', ok: env.playwright === 'ok', detail: env.playwright, hard: true },
  { id: 'chromium', ok: !String(env.chrome).startsWith('FALTA'), detail: env.chrome, hard: true },
  { id: 'workspace', ok: exists(root), detail: root, hard: strict },
  { id: 'registry', ok: exists(registryPath(root)), detail: registryPath(root), hard: strict },
  { id: 'cloudflare', ok: Boolean(cf.auth), detail: cf.auth ? [cf.cmd, cf.version, cf.auth, cf.accountId ? cf.accountId.slice(0, 8) + '…' : ''].filter(Boolean).join(' · ') : (cf.error || 'sin credenciales'), hard: false },
];
const ok = checks.filter(c => c.hard).every(c => c.ok);
const summary = { ok, workspace: root, checks, env, impeccable: { installed, engine: imp.engine, latest, installs: imp.installs } };
if (opts.json) console.log(JSON.stringify(summary, null, 2));
else {
  console.log('Spec Landings · preflight');
  for (const c of checks) {
    const mark = c.ok ? 'OK  ' : (c.hard ? 'FALTA' : 'WARN');
    console.log(`[${mark}] ${c.id.padEnd(14)} ${c.detail}`);
  }
  if (!ok) {
    console.log('\nEl pipeline NO puede correr completo. Corregí lo que falta y repetí.');
    console.log('Impeccable: npx impeccable install (o definí SPEC_LANDINGS_IMPECCABLE si vive en otra ruta).');
    if (!compatOk) console.log('Impeccable instalada no cumple el contrato del plugin: `node scripts/impeccable-compat.mjs` dice qué se rompió. Volvé a la versión anterior (~/.impeccable/backups/) o ajustá el plugin.');
    console.log('Playwright/Chromium: ver README del plugin (SPEC_LANDINGS_PLAYWRIGHT, SPEC_LANDINGS_CHROME).');
  } else {
    console.log('\nEntorno listo. Siguiente: scaffold/estado y R0–R11.');
    if (!verOk) console.log('Hay una versión más nueva de Impeccable: `node scripts/impeccable-sync.mjs --update --fix` (actualiza y sincroniza todos los harnesses). No bloquea; con --require-latest sí.');
    if (!syncOk) console.log('Los harnesses no ven la misma Impeccable: `node scripts/impeccable-sync.mjs --fix`.');
    if (!cf.auth) console.log('Publicación en Pages deshabilitada (' + (cf.error || 'sin credenciales') + '): `npm i -g wrangler` + `wrangler login` o `CLOUDFLARE_API_TOKEN`. El pipeline corre igual; los negocios quedan `listo-para-publicar`.');
    if (!exists(root) || !exists(registryPath(root))) {
      console.log('Workspace/registro todavía no existen (normal antes del scaffold): corré scaffold.mjs y repetí el preflight.');
    }
  }
}
process.exit(ok ? 0 : 1);
