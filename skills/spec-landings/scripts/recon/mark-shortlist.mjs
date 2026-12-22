// Marca filas de recon/candidatos.csv con un estado (por defecto, shortlist).
// Uso: node mark-shortlist.mjs --nombres "Negocio Uno|Negocio Dos" [--ids "ChIJ…|ChIJ…"]
//      [--estado shortlist] [--root <workspace>]
// El nombre se compara por contenido, sin distinguir mayúsculas.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs, workspaceRoot } from '../config.mjs';

const args = parseArgs();
const lista = (v) => (typeof v === 'string' ? v.split('|').map(s => s.trim()).filter(Boolean) : []);
const nombres = lista(args.nombres).map(s => s.toLowerCase());
const ids = lista(args.ids);
if (!nombres.length && !ids.length) { console.error('Faltan --nombres o --ids'); process.exit(2); }
const file = path.join(workspaceRoot(args.root), 'recon', 'candidatos.csv');
const lines = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean);
const header = lines[0].split(',');
const col = (n) => header.indexOf(n);

function parse(line) {
  const out = []; let cur = ''; let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; continue; }
    if (ch === ',' && !q) { out.push(cur); cur = ''; continue; }
    cur += ch;
  }
  out.push(cur); return out;
}
const vistos = new Set();
let marcadas = 0;
const rows = lines.slice(1).map(l => {
  const cells = parse(l);
  const nombre = (cells[col('nombre')] || '').toLowerCase();
  const por = [...nombres.filter(n => nombre.includes(n)), ...ids.filter(i => i === cells[col('id')])];
  if (por.length) { cells[col('estado')] = args.estado || 'shortlist'; marcadas++; por.forEach(p => vistos.add(p)); }
  return cells.map(c => '"' + c.replace(/"/g, '""') + '"').join(',');
});
fs.writeFileSync(file, header.join(',') + '\n' + rows.join('\n') + '\n', 'utf8');
console.log('filas marcadas:', marcadas);
const sin = [...nombres, ...ids].filter(n => !vistos.has(n));
if (sin.length) { console.error('sin coincidencia: ' + sin.join(' | ')); process.exit(1); }
