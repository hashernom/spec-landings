// Chequeo de compatibilidad Spec Landings ↔ Impeccable.
// Comprueba, contra la Impeccable instalada, cada punto que el plugin usa: archivos de
// referencia citados por los prompts, encabezados de sección, vocabulario del finish
// reviewer, versiones de schema y comandos del motor con sus argumentos. El contrato vive en
// references/impeccable-contract.json.
//
// Uso:
//   node impeccable-compat.mjs [--skill <dir de la skill>] [--json]
// Exit 0 = compatible · 1 = algo del contrato no está · 2 = no se encontró Impeccable.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { SKILL_DIR, impeccableInfo, cmpVersion } from './config.mjs';

const argv = process.argv.slice(2);
const opts = {};
for (let i = 0; i < argv.length; i++) {
  if (!argv[i].startsWith('--')) continue;
  const n = argv[i + 1];
  if (n !== undefined && !n.startsWith('--')) { opts[argv[i].slice(2)] = n; i++; } else opts[argv[i].slice(2)] = true;
}
const contract = JSON.parse(fs.readFileSync(path.join(SKILL_DIR, 'references', 'impeccable-contract.json'), 'utf8'));
const info = impeccableInfo();
const skillDir = opts.skill ? path.resolve(opts.skill) : (info.skill ? path.dirname(info.skill) : null);
if (!skillDir || !fs.existsSync(path.join(skillDir, 'SKILL.md'))) {
  console.error('No encontré Impeccable. Instalá con `npx impeccable install --global` o pasá --skill <dir>.');
  process.exit(2);
}
const read = (rel) => { try { return fs.readFileSync(path.join(skillDir, rel), 'utf8'); } catch { return null; } };
const version = ((read('SKILL.md') || '').match(/\bversion:\s*["']?(\d+\.\d+\.\d+)/) || [])[1] || null;
const engine = (read('scripts/VERSION') || '').trim() || null;
const results = [];
const add = (tipo, que, ok, detalle, usadoEn, opcional = false) => results.push({ tipo, que, ok, detalle, usadoEn, opcional });

// 1. archivos
for (const f of contract.archivos) {
  const ok = fs.existsSync(path.join(skillDir, f.ruta));
  add('archivo', f.ruta, ok, ok ? 'existe' : 'no existe', f.usadoEn, Boolean(f.opcional));
}
// 2. encabezados de sección
for (const s of contract.secciones || []) {
  const t = read(s.ruta);
  for (const h of s.encabezados) {
    const ok = Boolean(t) && t.split(/\r?\n/).some(l => l.trim() === h);
    add('sección', `${s.ruta} → ${h}`, ok, ok ? 'presente' : 'no encontrada (¿renombrada o renumerada?)', s.usadoEn);
  }
}
// 3. textos que deben seguir apareciendo
for (const x of contract.textos || []) {
  const t = read(x.ruta);
  const faltan = t ? x.contiene.filter(w => !t.includes(w)) : x.contiene;
  add('texto', `${x.ruta} (${x.contiene.length} términos)`, faltan.length === 0,
    faltan.length ? 'faltan: ' + faltan.join(', ') : 'todos presentes', x.usadoEn);
}
// 4. comandos del motor, en una carpeta temporal vacía (sin PRODUCT.md)
const cmd = info.cmd && fs.existsSync(info.cmd) ? info.cmd : path.join(skillDir, 'scripts', process.platform === 'win32' ? 'impeccable.cmd' : 'impeccable');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-landings-compat-'));
const html = path.join(tmp, 'compat.html');
fs.writeFileSync(html, '<!doctype html><html lang="es"><head><meta charset="utf-8"><title>compat</title></head><body><h1>Compat</h1><p>texto</p></body></html>');
for (const c of contract.comandos || []) {
  const args = c.args.map(a => a === '{HTML}' ? html : a);
  const r = process.platform === 'win32'
    ? spawnSync('cmd.exe', ['/d', '/s', '/c', `"${cmd}" ${args.map(a => /\s/.test(a) ? `"${a}"` : a).join(' ')}`], { cwd: tmp, encoding: 'utf8', timeout: 60000, windowsVerbatimArguments: true })
    : spawnSync(cmd, args, { cwd: tmp, encoding: 'utf8', timeout: 60000 });
  const out = ((r.stdout || '') + '\n' + (r.stderr || '')).trim();
  let ok = new RegExp(c.esperar, 'm').test(out) && !/Unknown command/i.test(out);
  if (ok && c.json) { try { JSON.parse(r.stdout); } catch { ok = false; } }
  add('comando', 'impeccable ' + c.args.join(' '), ok,
    ok ? 'responde como se espera' : `respuesta inesperada (exit ${r.status}): ${out.replace(/\s+/g, ' ').slice(0, 160)}`, c.usadoEn);
}
try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* temp */ }

const rotos = results.filter(r => !r.ok && !r.opcional);
const avisos = results.filter(r => !r.ok && r.opcional);
const probado = contract.probadoCon;
const masNueva = version && cmpVersion(version, probado) > 0;
const masVieja = version && cmpVersion(version, probado) < 0;
const summary = {
  ok: rotos.length === 0,
  impeccable: { skill: skillDir, version, engine, motorUsado: cmd },
  probadoCon: probado,
  estadoVersion: !version ? 'desconocida' : masNueva ? 'más nueva que la probada' : masVieja ? 'más vieja que la probada' : 'la probada',
  total: results.length, rotos: rotos.length, avisos: avisos.length,
  resultados: results,
};

if (opts.json) console.log(JSON.stringify(summary, null, 2));
else {
  console.log(`Compatibilidad Spec Landings ↔ Impeccable ${version || '?'} (motor ${engine || '?'}) · probado con ${probado}`);
  if (opts.skill) console.log(`(comandos probados con el motor instalado: ${cmd})`);
  for (const r of results) {
    const mark = r.ok ? 'OK  ' : r.opcional ? 'WARN' : 'ROTO';
    if (!r.ok || opts.verbose) console.log(`[${mark}] ${r.tipo.padEnd(8)} ${r.que}\n         ${r.detalle} · usado en: ${r.usadoEn}`);
  }
  console.log(`\n${results.length - rotos.length - avisos.length}/${results.length} puntos OK${avisos.length ? `, ${avisos.length} aviso(s)` : ''}${rotos.length ? `, ${rotos.length} ROTO(S)` : ''}.`);
  if (rotos.length) console.log('Esta versión de Impeccable rompe partes del plugin. Volvé a la anterior (respaldo en ~/.impeccable/backups/) o ajustá el plugin y actualizá references/impeccable-contract.json.');
  else if (masNueva) console.log(`Compatible. Es más nueva que la probada (${probado}): conviene una corrida de prueba y luego actualizar "probadoCon" en el contrato.`);
  else console.log('Compatible.');
}
process.exit(rotos.length ? 1 : 0);
