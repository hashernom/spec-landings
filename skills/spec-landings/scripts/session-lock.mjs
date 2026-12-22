// Turno exclusivo para recursos compartidos que no admiten agentes en paralelo, en especial
// la sesión AUTENTICADA de Instagram del usuario (ruta de respaldo; por defecto los agentes
// navegan sin sesión y en paralelo). Un solo agente a la vez; el turno caduca solo.
// Uso:
//   node session-lock.mjs [--root <ws>] acquire --who <agente/slug> [--recurso instagram] [--ttl 900]
//   node session-lock.mjs [--root <ws>] release --who <agente/slug> [--recurso instagram]
//   node session-lock.mjs [--root <ws>] status  [--recurso instagram]
//   node session-lock.mjs [--root <ws>] log     [--recurso instagram]     (usos registrados)
// acquire: exit 0 si obtuvo el turno; exit 3 si está ocupado (salida JSON con quién y hasta cuándo).
import path from 'node:path';
import fs from 'node:fs';
import { workspaceRoot } from './config.mjs';

const argv = process.argv.slice(2);
const pos = []; const opts = {};
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (!a.startsWith('--')) { pos.push(a); continue; }
  const n = argv[i + 1];
  if (n !== undefined && !n.startsWith('--')) { opts[a.slice(2)] = n; i++; } else opts[a.slice(2)] = true;
}
const cmd = pos[0] || 'status';
const recurso = String(opts.recurso || 'instagram').replace(/[^a-z0-9-]/gi, '');
const root = workspaceRoot(opts.root);
const dir = path.join(root, 'docs', 'pipeline', 'state');
fs.mkdirSync(dir, { recursive: true });
const lockFile = path.join(dir, `${recurso}.lock`);
const logFile = path.join(dir, `${recurso}-sesion.log`);
const now = () => Date.now();
const read = () => { try { return JSON.parse(fs.readFileSync(lockFile, 'utf8')); } catch { return null; } };
const vigente = (l) => l && l.expira > now();
const log = (line) => fs.appendFileSync(logFile, new Date().toISOString() + ' ' + line + '\n', 'utf8');

if (cmd === 'status') {
  const l = read();
  console.log(JSON.stringify(vigente(l) ? { recurso, ocupado: true, ...l, expiraEn: Math.round((l.expira - now()) / 1000) + 's' } : { recurso, ocupado: false }, null, 2));
  process.exit(0);
}

if (cmd === 'acquire') {
  if (!opts.who) { console.error('falta --who'); process.exit(2); }
  const ttl = Math.max(60, Math.min(3600, Number(opts.ttl || 900))) * 1000;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const fd = fs.openSync(lockFile, 'wx'); // creación atómica: falla si ya existe
      const data = { who: String(opts.who), desde: now(), expira: now() + ttl };
      fs.writeSync(fd, JSON.stringify(data)); fs.closeSync(fd);
      log(`acquire ${data.who}`);
      console.log(JSON.stringify({ recurso, ok: true, ...data }, null, 2));
      process.exit(0);
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      const l = read();
      if (!vigente(l)) { try { fs.unlinkSync(lockFile); log(`expirado ${l && l.who}`); } catch { /* otro lo limpió */ } continue; }
      if (l.who === String(opts.who)) { l.expira = now() + ttl; fs.writeFileSync(lockFile, JSON.stringify(l)); console.log(JSON.stringify({ recurso, ok: true, renovado: true, ...l }, null, 2)); process.exit(0); }
      console.log(JSON.stringify({ recurso, ok: false, ocupadoPor: l.who, expiraEn: Math.round((l.expira - now()) / 1000) + 's' }, null, 2));
      process.exit(3);
    }
  }
  process.exit(3);
}

if (cmd === 'release') {
  const l = read();
  if (l && opts.who && l.who !== String(opts.who) && vigente(l)) { console.error(`el turno es de ${l.who}, no de ${opts.who}`); process.exit(1); }
  try { fs.unlinkSync(lockFile); } catch { /* no había */ }
  log(`release ${opts.who || '?'}`);
  console.log(JSON.stringify({ recurso, ok: true, liberado: true }));
  process.exit(0);
}

if (cmd === 'log') {
  console.log(fs.existsSync(logFile) ? fs.readFileSync(logFile, 'utf8') : '(sin usos)');
  process.exit(0);
}

console.error('Comandos: acquire | release | status | log');
process.exit(1);
