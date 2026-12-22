// Una sola Impeccable para todos los harnesses.
//
// Fuente única: ~/.agents/skills/impeccable (la que mantiene `npx impeccable update --global`).
// Cada harness debe verla a través de un enlace, no de una copia; y las copias de los agentes
// (finish reviewer, documenter, …) que algunos harnesses guardan aparte se regeneran desde la
// fuente. El plugin de Impeccable del marketplace de Claude Code es una vía válida (además trae
// los agentes nativos, como el motion reviewer) mientras tenga la misma versión que la fuente:
// si se atrasa, --fix lo actualiza. Este script nunca desinstala nada.
//
// Uso:
//   node impeccable-sync.mjs                 diagnóstico (no cambia nada)
//   node impeccable-sync.mjs --fix           enlaza, regenera agentes y actualiza el plugin de Claude Code
//   node impeccable-sync.mjs --update --fix  primero `npx impeccable update --global --yes`
//   node impeccable-sync.mjs --json
// Variables: SPEC_LANDINGS_IMPECCABLE_HOME (fuente, por defecto ~/.agents/skills/impeccable).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const opts = Object.fromEntries(process.argv.slice(2).filter(a => a.startsWith('--')).map(a => [a.slice(2), true]));
const HOME = os.homedir();
const SRC = process.env.SPEC_LANDINGS_IMPECCABLE_HOME || path.join(HOME, '.agents', 'skills', 'impeccable');
const BACKUPS = path.join(HOME, '.impeccable', 'backups', new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-'));
const log = [];
const problems = [];
const actions = [];

const exists = (p) => { try { fs.lstatSync(p); return true; } catch { return false; } };
const isLink = (p) => { try { return fs.lstatSync(p).isSymbolicLink(); } catch { return false; } };
const real = (p) => { try { return fs.realpathSync(p); } catch { return null; } };
const versionOf = (dir) => {
  try { return (fs.readFileSync(path.join(dir, 'SKILL.md'), 'utf8').match(/\bversion:\s*["']?(\d+\.\d+\.\d+)/) || [])[1] || null; } catch { return null; }
};
const sh = (cmd, args) => spawnSync(cmd, args, { encoding: 'utf8', shell: process.platform === 'win32', timeout: 300000 });

// 0. actualizar la fuente (opcional)
if (opts.update) {
  const r = sh('npx', ['--yes', 'impeccable', 'update', '--global', '--yes']);
  actions.push('npx impeccable update --global --yes → exit ' + r.status);
  if (r.status !== 0) problems.push('la actualización falló: ' + (r.stderr || r.stdout || '').slice(-300));
}

if (!exists(path.join(SRC, 'SKILL.md'))) {
  console.error('No encuentro la fuente de Impeccable en ' + SRC + '. Instalá con `npx impeccable install --global`.');
  process.exit(1);
}
const srcVersion = versionOf(SRC);
const srcReal = real(SRC);
log.push(`fuente: ${SRC} (v${srcVersion})`);

// 1. carpetas de skills de cada harness → deben ser enlaces a la fuente
const HARNESS_SKILL_DIRS = [
  ['Claude Code', path.join(HOME, '.claude', 'skills')],
  ['opencode', path.join(HOME, '.config', 'opencode', 'skills')],
  ['opencode (legacy)', path.join(HOME, '.opencode', 'skills')],
  ['Codex', path.join(HOME, '.codex', 'skills')],
  ['Cursor', path.join(HOME, '.cursor', 'skills')],
  ['Gemini', path.join(HOME, '.gemini', 'skills')],
];
// plugin del marketplace de Claude Code
let plugin = null;
try {
  const j = JSON.parse(fs.readFileSync(path.join(HOME, '.claude', 'plugins', 'installed_plugins.json'), 'utf8'));
  for (const [id, entries] of Object.entries(j.plugins || j)) {
    if (!/^impeccable@/.test(id)) continue;
    const e = Array.isArray(entries) ? entries[0] : entries;
    plugin = { harness: 'Claude Code (plugin)', id, version: e && e.version, path: e && e.installPath };
  }
} catch { /* sin plugins */ }
const skills = [];
for (const [harness, dir] of HARNESS_SKILL_DIRS) {
  if (!exists(dir)) continue;
  const p = path.join(dir, 'impeccable');
  if (!exists(p) && harness === 'Claude Code') {
    // Claude Code no lee ~/.agents/skills: sin enlace ni plugin se queda sin Impeccable
    if (plugin) { skills.push({ harness, path: p, estado: 'vía plugin ' + plugin.id, version: plugin.version }); continue; }
    skills.push({ harness, path: p, estado: 'SIN IMPECCABLE' });
    problems.push('Claude Code: sin Impeccable (ni enlace en ~/.claude/skills ni plugin)');
    if (opts.fix) relink(p);
    continue;
  }
  if (!exists(p)) { skills.push({ harness, path: p, estado: 'sin instalar (lee ~/.agents/skills si el harness lo soporta)' }); continue; }
  if (isLink(p) || real(p) !== path.resolve(p)) {
    const ok = real(p) === srcReal;
    skills.push({ harness, path: p, estado: ok ? 'enlace a la fuente' : 'enlace a OTRA carpeta: ' + real(p), version: versionOf(p) });
    if (!ok) problems.push(`${harness}: ${p} apunta a ${real(p)}`);
    if (!ok && opts.fix) relink(p);
    continue;
  }
  const v = versionOf(p);
  skills.push({ harness, path: p, estado: 'COPIA', version: v });
  problems.push(`${harness}: ${p} es una copia (v${v}); debería ser enlace a la fuente (v${srcVersion})`);
  if (opts.fix) relink(p);
}
function relink(p) {
  fs.mkdirSync(BACKUPS, { recursive: true });
  const bak = path.join(BACKUPS, path.basename(path.dirname(path.dirname(p))) + '-' + path.basename(path.dirname(p)) + '-impeccable');
  if (isLink(p)) fs.unlinkSync(p); else if (exists(p)) fs.renameSync(p, bak);
  fs.symlinkSync(SRC, p, process.platform === 'win32' ? 'junction' : 'dir');
  actions.push(`enlazado ${p} → ${SRC}${exists(bak) ? ' (copia anterior en ' + bak + ')' : ''}`);
}

// 2. agentes copiados por harness → regenerar desde los .toml de la fuente
const tomlDir = path.join(SRC, 'agents');
const sourceAgents = {};
for (const f of fs.existsSync(tomlDir) ? fs.readdirSync(tomlDir) : []) {
  if (!f.endsWith('.toml')) continue;
  const t = fs.readFileSync(path.join(tomlDir, f), 'utf8');
  const body = (t.match(/developer_instructions\s*=\s*'''([\s\S]*?)'''/) || t.match(/developer_instructions\s*=\s*"""([\s\S]*?)"""/) || [])[1];
  const desc = (t.match(/^description\s*=\s*"((?:[^"\\]|\\.)*)"/m) || [])[1];
  if (body) sourceAgents[f.replace(/\.toml$/, '').replace(/_/g, '-')] = { body: body.trim(), description: desc };
}
const AGENT_DIRS = [
  ['Claude Code', path.join(HOME, '.claude', 'agents')],
  ['opencode', path.join(HOME, '.config', 'opencode', 'agents')],
  ['opencode', path.join(HOME, '.config', 'opencode', 'agent')],
];
// cada harness escribe a su manera la ruta de la skill y omite las notas de otros harnesses
const norm = (s) => s
  .replace(/^Codex:.*$/gm, '')
  .replace(/(?:\$\{CLAUDE_PLUGIN_ROOT\}|\.agents|\.claude|\.\.)\/(?:skills\/impeccable\/)?(?=scripts\/|reference\/)/g, '')
  .trim().replace(/\s+/g, ' ');
const agents = [];
for (const [harness, dir] of AGENT_DIRS) {
  if (!exists(dir)) continue;
  for (const f of fs.readdirSync(dir)) {
    const name = f.replace(/\.md$/, '');
    if (!f.endsWith('.md') || !sourceAgents[name]) continue;
    const p = path.join(dir, f);
    const text = fs.readFileSync(p, 'utf8');
    const m = text.match(/^(---\r?\n[\s\S]*?\r?\n---)\r?\n?([\s\S]*)$/);
    if (!m) { agents.push({ harness, path: p, estado: 'formato desconocido (sin frontmatter)' }); continue; }
    const src = sourceAgents[name];
    const igual = norm(m[2]) === norm(src.body);
    agents.push({ harness, path: p, estado: igual ? 'al día' : 'DESACTUALIZADO' });
    if (igual) continue;
    problems.push(`${harness}: agente ${f} distinto del de la fuente v${srcVersion}`);
    if (opts.fix) {
      fs.mkdirSync(BACKUPS, { recursive: true });
      fs.copyFileSync(p, path.join(BACKUPS, harness.replace(/\W+/g, '-') + '-' + f));
      let fm = m[1];
      if (src.description) fm = fm.replace(/^description:.*$/m, 'description: ' + JSON.parse('"' + src.description + '"'));
      fs.writeFileSync(p, fm + '\n\n' + src.body + '\n', 'utf8');
      actions.push(`regenerado ${p} desde la fuente v${srcVersion}`);
    }
  }
}

// 3. plugin de Claude Code con otra versión que la fuente
if (plugin && plugin.version !== srcVersion) {
  problems.push(`Claude Code: plugin ${plugin.id} v${plugin.version} y fuente v${srcVersion} no coinciden`);
  if (opts.fix) {
    const r = sh('claude', ['plugin', 'update', plugin.id]);
    actions.push(`claude plugin update ${plugin.id} → ${r.status === 0 ? 'ok (reiniciá Claude Code)' : 'falló: ' + (r.stderr || r.stdout || '').trim().slice(0, 200)}`);
  }
}

// 4. compatibilidad con el plugin (references/impeccable-contract.json)
let compat = null;
try {
  const r = spawnSync(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), 'impeccable-compat.mjs'), '--json'], { encoding: 'utf8', timeout: 120000 });
  compat = JSON.parse(r.stdout);
  if (!compat.ok) problems.push(`la versión ${compat.impeccable.version} rompe ${compat.rotos} punto(s) del contrato del plugin (node scripts/impeccable-compat.mjs)`);
} catch { /* sin chequeo */ }
const ok = problems.length === 0;
const summary = { ok, fuente: { path: SRC, version: srcVersion }, skills, agents, plugin, compat: compat && { ok: compat.ok, total: compat.total, rotos: compat.rotos, probadoCon: compat.probadoCon }, problemas: problems, acciones: actions };
if (opts.json) console.log(JSON.stringify(summary, null, 2));
else {
  console.log('Impeccable · una sola fuente para todos los harnesses');
  log.forEach(l => console.log('  ' + l));
  for (const s of skills) console.log(`  [skill ] ${s.harness.padEnd(18)} ${s.estado}${s.version ? ' · v' + s.version : ''}`);
  for (const a of agents) console.log(`  [agente] ${a.harness.padEnd(18)} ${path.basename(a.path).padEnd(36)} ${a.estado}`);
  if (plugin) console.log(`  [plugin] ${plugin.harness.padEnd(18)} ${plugin.id} v${plugin.version}`);
  if (compat) console.log(`  [compat] contrato del plugin   ${compat.ok ? compat.total + '/' + compat.total + ' OK' : compat.rotos + ' ROTO(S)'} (probado con ${compat.probadoCon})`);
  if (actions.length) { console.log('\nAcciones:'); actions.forEach(a => console.log('  ' + a)); }
  if (!ok && !opts.fix) console.log('\nHay diferencias. Corré con --fix para unificar (o --update --fix para actualizar primero).');
  if (ok) console.log('\nTodo apunta a la misma Impeccable.');
}
process.exit(ok || opts.fix ? 0 : 1);
