// Fingerprint de estructuras de wireframes: detecta opciones demasiado parecidas.
// Uso: node structure-fingerprint.mjs --dir <wireframes> [--json]
// Compara el conjunto y el orden de los encabezados (h1–h3) de cada opción.
// Falla (exit 1) si un par supera 0.75 de similitud de conjunto y de secuencia.
import fs from 'node:fs';
import path from 'node:path';

const opts = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (!a.startsWith('--')) continue;
  const next = process.argv[i + 1];
  if (next && !next.startsWith('--')) { opts[a.slice(2)] = next; i++; }
  else opts[a.slice(2)] = true;
}

function norm(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z]+;/g, ' ')
    .replace(/[^a-z0-9ñ ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function headings(html) {
  const out = [];
  const re = /<h([1-3])[^>]*>([\s\S]*?)<\/h\1>/gi;
  let m;
  while ((m = re.exec(html))) {
    const t = norm(m[2]);
    if (t && t.length > 2) out.push(t);
  }
  return out;
}

function jaccard(a, b) {
  const A = new Set(a), B = new Set(b);
  let inter = 0;
  for (const x of A) if (B.has(x)) inter++;
  const union = new Set([...A, ...B]).size;
  return union ? inter / union : 0;
}

function lcsRatio(a, b) {
  const n = a.length, m = b.length;
  if (!n || !m) return 0;
  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
    }
  }
  return dp[n][m] / Math.max(n, m);
}

let files = [];
if (opts.dir) {
  for (const n of ['opcion-1.html', 'opcion-2.html', 'opcion-3.html']) {
    const p = path.join(opts.dir, n);
    if (fs.existsSync(p)) files.push(p);
  }
}
if (!files.length) {
  console.error('No encontré opcion-1/2/3.html en --dir');
  process.exit(2);
}

const items = files.map(f => ({ file: path.basename(f), heads: headings(fs.readFileSync(f, 'utf8')) }));
const pairs = [];
const problems = [];
for (let i = 0; i < items.length; i++) {
  for (let j = i + 1; j < items.length; j++) {
    const setSim = jaccard(items[i].heads, items[j].heads);
    const seqSim = lcsRatio(items[i].heads, items[j].heads);
    const collision = setSim > 0.75 && seqSim > 0.75;
    pairs.push({ a: items[i].file, b: items[j].file, setSim: +setSim.toFixed(2), seqSim: +seqSim.toFixed(2), collision });
    if (collision) problems.push(`${items[i].file} vs ${items[j].file}: estructuras demasiado parecidas (set ${setSim.toFixed(2)}, secuencia ${seqSim.toFixed(2)})`);
  }
}

const summary = {
  ok: problems.length === 0,
  options: items.map(i => ({ file: i.file, headings: i.heads.length })),
  pairs,
  problems
};
if (opts.json) console.log(JSON.stringify(summary, null, 2));
else {
  console.log('Estructuras:', items.map(i => `${i.file} (${i.heads.length} encabezados)`).join(' · '));
  for (const p of pairs) console.log(`${p.a} vs ${p.b}: set ${p.setSim} · secuencia ${p.seqSim}${p.collision ? '  ← COLISIÓN' : ''}`);
  console.log(problems.length ? '\nFALLA: ' + problems.join(' | ') : '\nOK: las opciones son materialmente distintas.');
}
process.exit(problems.length ? 1 : 0);
