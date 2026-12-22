// Portafolio de mundos: señal ORIENTATIVA de parecido entre negocios del mismo lote.
// Nunca bloquea ni reserva nada en exclusiva: los negocios comparten colores y conceptos por
// naturaleza. Sirve para que el selector note cuándo dos negocios de la misma ola (y sobre todo
// de la misma zona, donde los dueños se conocen) quedarían con el mismo objeto o gesto.
//
// Uso:
//   node portfolio.mjs [--root <ws>] list [--json]
//   node portfolio.mjs [--root <ws>] check --slug <slug> --file negocios/<slug>/direcciones.md --lote <ola> [--zona "…"] [--json]
//   node portfolio.mjs [--root <ws>] check --slug <slug> --objeto "…" --mundo "…" --paleta "#…,#…" --gesto "…" --lote <ola>
//   node portfolio.mjs [--root <ws>] claim --slug <slug> --lote <ola> --nombre "…" --zona "…" --objeto "…" --mundo "…" --paleta "…" --gesto "…"
//   node portfolio.mjs [--root <ws>] release --slug <slug>
// --lote limita la comparación a la ola en curso (recomendado). --todo compara contra todo el historial.
// check devuelve por opción: libre | parecido | muy-parecido (mismo objeto y misma zona). Exit 0 siempre.
import fs from 'node:fs';
import path from 'node:path';
import { workspaceRoot, readJSON, writeJSON, exists, mundosPath } from './config.mjs';

const argv = process.argv.slice(2);
const pos = []; const opts = {};
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (!a.startsWith('--')) { pos.push(a); continue; }
  const n = argv[i + 1];
  if (n !== undefined && !n.startsWith('--')) { opts[a.slice(2)] = n; i++; } else opts[a.slice(2)] = true;
}
const cmd = pos[0] || 'list';
const root = workspaceRoot(opts.root);
const file = mundosPath(root);
const db = exists(file) ? readJSON(file) : { schemaVersion: 1, mundos: [] };
db.mundos = db.mundos || [];

// ---------- similitud
const STOP = new Set('de del la las el los un una unos unas y o en con sin sobre para por al a que se su sus como mas muy lo le es'.split(' '));
// familias de objetos: dos palabras de la misma familia cuentan como la misma
const FAMILIAS = [
  ['comanda', 'talonario', 'ticket', 'boleto', 'orden', 'pedido', 'recibo', 'factura'],
  ['pasaporte', 'visa', 'sello', 'itinerario', 'embarque'],
  ['letrero', 'aviso', 'neon', 'segmentos', 'tablero', 'pantalla', 'marquesina'],
  ['mantel', 'servilleta', 'picnic', 'cuadros'],
  ['caja', 'empaque', 'paquete', 'pacchetto', 'envase'],
  ['pizarra', 'tablero', 'tiza'],
  ['carta', 'menu', 'libro', 'cuaderno', 'libreta'],
  ['barco', 'popa', 'casco', 'muelle', 'puerto'],
  ['acero', 'metal', 'cuchillo', 'hoja', 'grabado'],
  ['cuero', 'piel', 'costura'],
  ['herbario', 'lamina', 'botanica'],
  ['mercado', 'puesto', 'plaza'],
];
const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ');
function tokens(t) {
  const out = new Set();
  for (const w of norm(t).split(/\s+/)) {
    if (!w || w.length < 3 || STOP.has(w)) continue;
    const stem = w.replace(/(es|s)$/, '');
    const fam = FAMILIAS.findIndex(f => f.some(x => stem === x || stem === x.replace(/(es|s)$/, '')));
    out.add(fam >= 0 ? 'fam' + fam : stem);
  }
  return out;
}
// familias demasiado genéricas para vetar solas (todo restaurante tiene "carta")
const GENERIC_FAM = new Set(['fam' + FAMILIAS.findIndex(f => f.includes('carta'))]);
function sameFamily(a, b) {
  const A = tokens(a), B = tokens(b);
  for (const x of A) if (x.startsWith('fam') && !GENERIC_FAM.has(x) && B.has(x)) return true;
  return false;
}
function jaccard(a, b) {
  const A = tokens(a), B = tokens(b);
  if (!A.size || !B.size) return 0;
  let inter = 0; for (const x of A) if (B.has(x)) inter++;
  return inter / Math.min(A.size, B.size); // overlap: un objeto corto contenido en otro cuenta
}
function hexToLab(hex) {
  const m = String(hex).replace('#', '').match(/^([0-9a-f]{6})$/i);
  if (!m) return null;
  let [r, g, b] = [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16) / 255)
    .map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  let x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047;
  let y = (r * 0.2126 + g * 0.7152 + b * 0.0722);
  let z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
  const f = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  [x, y, z] = [f(x), f(y), f(z)];
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
const dE = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const parsePaleta = (p) => (Array.isArray(p) ? p : String(p || '').split(/[,\s]+/)).filter(h => /^#?[0-9a-f]{6}$/i.test(h)).map(h => h.startsWith('#') ? h : '#' + h);
function paletteClash(p1, p2) {
  // pares de colores cromáticos (no casi-negros/blancos/grises) a ΔE < 12
  const chroma = (lab) => Math.hypot(lab[1], lab[2]) > 18 && lab[0] > 12 && lab[0] < 92;
  const L1 = parsePaleta(p1).map(hexToLab).filter(Boolean).filter(chroma);
  const L2 = parsePaleta(p2).map(hexToLab).filter(Boolean).filter(chroma);
  let close = 0;
  for (const a of L1) if (L2.some(b => dE(a, b) < 12)) close++;
  return close;
}

// Orientativo, nunca bloquea. Solo compara contra el MISMO lote (la ola en curso) salvo
// --todo: negocios de olas anteriores no condicionan a los nuevos. La paleta nunca es choque
// (los negocios comparten colores por naturaleza); se informa solo si además hay otro parecido.
// Niveles: libre · parecido (señal para el selector) · muy-parecido (mismo objeto + misma zona).
function evaluate(opt, selfSlug, zona, lote) {
  const hits = [];
  for (const m of db.mundos) {
    if (m.slug === selfSlug) continue;
    if (!opts.todo && lote && (m.lote || 'sin-lote') !== lote) continue;
    const mismaZona = zona && m.zona && norm(m.zona).split(' ').some(w => w.length > 3 && norm(zona).includes(w));
    const sObj = sameFamily(opt.objeto, m.objeto) ? 1 : jaccard(opt.objeto, m.objeto);
    const sMun = jaccard(opt.mundo, m.mundo);
    const sGes = jaccard(opt.gesto, m.gesto);
    const pal = paletteClash(opt.paleta, m.paleta);
    const motivos = [];
    if (sObj >= 0.5) motivos.push(`objeto ~ "${m.objeto}"`);
    if (sMun >= 0.6) motivos.push(`mundo ~ "${m.mundo}"`);
    if (sGes >= 0.6) motivos.push(`gesto ~ "${m.gesto}"`);
    if (!motivos.length) continue;
    if (pal >= 2) motivos.push(`además ${pal} colores de acento parecidos`);
    const nivel = sObj >= 0.5 && mismaZona ? 'muy-parecido' : 'parecido';
    hits.push({ contra: m.slug, nivel, mismaZona: Boolean(mismaZona), motivos });
  }
  const nivel = hits.some(h => h.nivel === 'muy-parecido') ? 'muy-parecido' : hits.length ? 'parecido' : 'libre';
  return { nivel, choques: hits };
}

function parseDirecciones(text) {
  const out = [];
  let current = null;
  for (const line of text.split(/\r?\n/)) {
    const h = line.match(/opci[oó]n\s+([ABC])/i);
    if (h) current = h[1].toUpperCase();
    const m = line.match(/objeto:\s*(.+?)\s*·\s*mundo:\s*(.+?)\s*·\s*paleta:\s*(.+?)\s*·\s*gesto:\s*(.+)$/i);
    if (m) out.push({ opcion: current || String.fromCharCode(65 + out.length), objeto: m[1], mundo: m[2], paleta: m[3], gesto: m[4].replace(/`/g, '') });
  }
  return out;
}

if (cmd === 'list') {
  if (opts.json) console.log(JSON.stringify(db, null, 2));
  else {
    console.log(`mundos reservados: ${db.mundos.length} (${file})`);
    for (const m of db.mundos) console.log(`${m.slug.padEnd(26)} ${String(m.zona || '').padEnd(22)} ${m.objeto} · ${m.mundo}`);
  }
  process.exit(0);
}

if (cmd === 'check') {
  const slug = String(opts.slug || '');
  let opciones;
  if (opts.file) {
    const f = path.resolve(root, String(opts.file));
    if (!exists(f)) { console.error('no existe ' + f); process.exit(1); }
    opciones = parseDirecciones(fs.readFileSync(f, 'utf8'));
    if (!opciones.length) { console.error('No encontré líneas "objeto: … · mundo: … · paleta: … · gesto: …" en ' + f); process.exit(1); }
  } else {
    opciones = [{ opcion: opts.opcion || '-', objeto: opts.objeto, mundo: opts.mundo, paleta: opts.paleta, gesto: opts.gesto }];
  }
  const zona = opts.zona || (db.mundos.find(m => m.slug === slug) || {}).zona || '';
  const lote = opts.lote || null;
  const res = opciones.map(o => ({ ...o, ...evaluate(o, slug, zona, lote) }));
  const summary = { slug, verificable: db.mundos.length > 0, reservados: db.mundos.length, opciones: res };
  if (opts.json) console.log(JSON.stringify(summary, null, 2));
  else {
    console.log(`Señal orientativa (no bloquea) · compara contra ${opts.todo ? 'todo el historial' : lote ? 'el lote ' + lote : 'todo (pasá --lote <id> para acotar a la ola actual)'}`);
    for (const r of res) {
      console.log(`opción ${r.opcion}: ${r.nivel.toUpperCase()}  (${r.objeto})`);
      for (const c of r.choques) console.log(`   ${c.nivel} vs ${c.contra}${c.mismaZona ? ' [misma zona]' : ''}: ${c.motivos.join('; ')}`);
    }
  }
  process.exit(0);
}

if (cmd === 'claim') {
  const slug = String(opts.slug || '').trim();
  if (!/^[a-z0-9-]+$/.test(slug)) { console.error('--slug inválido'); process.exit(1); }
  for (const k of ['objeto', 'mundo']) if (!opts[k]) { console.error('falta --' + k); process.exit(1); }
  const entry = {
    slug, nombre: opts.nombre || slug, zona: opts.zona || '',
    objeto: String(opts.objeto), mundo: String(opts.mundo),
    paleta: parsePaleta(opts.paleta), gesto: String(opts.gesto || ''),
    lote: opts.lote ? String(opts.lote) : 'sin-lote',
    estado: 'registrado', fecha: new Date().toISOString(),
  };
  const conflict = evaluate(entry, slug, entry.zona, entry.lote);
  db.mundos = db.mundos.filter(m => m.slug !== slug);
  db.mundos.push(entry);
  db.updatedAt = entry.fecha;
  writeJSON(file, db);
  console.log(`${slug}: mundo registrado en el lote ${entry.lote} (${entry.objeto})${conflict.nivel !== 'libre' ? ' · parecido a: ' + conflict.choques.map(c => c.contra).join(', ') : ''}`);
  process.exit(0);
}

if (cmd === 'release') {
  const slug = String(opts.slug || '');
  const before = db.mundos.length;
  db.mundos = db.mundos.filter(m => m.slug !== slug);
  db.updatedAt = new Date().toISOString();
  writeJSON(file, db);
  console.log(`${slug}: ${before === db.mundos.length ? 'no estaba reservado' : 'liberado'}`);
  process.exit(0);
}

console.error('Comandos: list | check | claim | release');
process.exit(1);
