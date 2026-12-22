// R0: fusiona los shards de recon (recon/raw/places.json + recon/raw/shards/*.json) en
// recon/candidatos.csv con la taxonomía del pipeline.
// Uso: node build-csv.mjs [--filtro "bucaramanga|floridablanca"] [--barrios "Cabecera|Sotomayor|San Pío"]
//                         [--zona "Bucaramanga"] [--reset]
// - Conserva estado y notas de filas ya existentes en candidatos.csv (shortlist, ficha,
//   descartes): el CSV es acumulativo entre olas. --reset lo regenera desde cero.
// - --filtro: regex (case-insensitive) que debe cumplir la dirección; sin filtro entran todas.
// - --barrios: lista "a|b|c"; la zona de cada fila es el primer barrio que aparezca en la
//   dirección; si ninguno, --zona o el municipio deducido de la dirección.
import fs from 'node:fs';
import path from 'node:path';

const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (!a.startsWith('--')) continue;
  const next = process.argv[i + 1];
  if (next && !next.startsWith('--')) { args[a.slice(2)] = next; i++; } else args[a.slice(2)] = true;
}

const rawDir = path.join('recon', 'raw');
const shardFiles = [path.join(rawDir, 'places.json')];
const shardDir = path.join(rawDir, 'shards');
if (fs.existsSync(shardDir)) {
  for (const f of fs.readdirSync(shardDir)) if (f.endsWith('.json')) shardFiles.push(path.join(shardDir, f));
}
const db = { places: {} };
for (const f of shardFiles) {
  if (!fs.existsSync(f)) continue;
  const part = JSON.parse(fs.readFileSync(f, 'utf8'));
  for (const [k, p] of Object.entries(part.places || {})) {
    const prev = db.places[k];
    // gana el registro con ficha visitada; si ambos, el más reciente
    if (!prev || (!prev.detail && p.detail) || (p.detail && prev.detail && String(p.visitedAt) > String(prev.visitedAt))) {
      db.places[k] = { ...p, queries: [...new Set([...(prev?.queries || []), ...(p.queries || [])])] };
    }
  }
}
if (!Object.keys(db.places).length) { console.error('No hay places en recon/raw/places.json ni recon/raw/shards/*.json'); process.exit(1); }
const today = new Date().toISOString().slice(0, 10);
const filtro = args.filtro ? new RegExp(String(args.filtro), 'i') : null;
const barrios = String(args.barrios || '').split('|').map(s => s.trim()).filter(Boolean);

const CLOSED = ['ninguna', 'linktree', 'solo-instagram', 'menu-plataforma', 'whatsapp', 'wix-gratis', 'mini-sitio-reservas', 'web-propia'];

function classify(website, feedInfo, hasOrder, hasReserve) {
  const w = (website || '').toLowerCase();
  if (!w) {
    if (hasOrder) return { tipo: 'menu-plataforma', why: 'sin web en Maps; botón "Pedir en línea" (plataforma no identificada)' };
    if (hasReserve) return { tipo: 'mini-sitio-reservas', why: 'sin web en Maps; botón "Reservar mesa" (plataforma no identificada)' };
    return { tipo: 'ninguna', why: 'sin sitio web en la ficha de Maps' };
  }
  if (/instagram\.com/.test(w)) return { tipo: 'solo-instagram', why: 'Maps enlaza Instagram como sitio web' };
  if (/linktr\.ee|linkr\.bio|bio\.link|linkin\.bio|linktree/.test(w)) return { tipo: 'linktree', why: 'linktree/linkr en la ficha' };
  if (/cluvi\.co|ola\.click|apparta|domicilios\.com|rappi\.com|ifood|pedidosya/.test(w)) return { tipo: 'menu-plataforma', why: 'plataforma de menú/pedidos: ' + w };
  if (/wa\.me|whatsapp\.com|api\.whatsapp/.test(w)) return { tipo: 'whatsapp', why: 'WhatsApp como web' };
  if (/wixsite\.com|wix\.com/.test(w)) return { tipo: 'wix-gratis', why: 'Wix gratuito' };
  if (/vercel\.app|netlify\.app|web\.app|github\.io|sites\.google\.com|square\.site|carrd\.co/.test(w)) return { tipo: 'mini-sitio-reservas', why: 'mini-sitio/hosting gratuito: ' + w };
  return { tipo: 'web-propia', why: 'dominio propio: ' + w };
}

function zoneOf(addr) {
  const a = (addr || '').toLowerCase();
  for (const b of barrios) if (a.includes(b.toLowerCase())) return b;
  if (args.zona) return String(args.zona);
  // "Cra. 34 #44-70, Cabecera del Llano, Bucaramanga, Santander" → penúltimo/antepenúltimo segmento
  const parts = (addr || '').split(',').map(s => s.trim()).filter(Boolean);
  return parts.length >= 3 ? parts[parts.length - 2] : (parts[1] || '(por confirmar)');
}

const rows = [];
for (const p of Object.values(db.places)) {
  const d = p.detail || {};
  const addr = d.address || '';
  if (filtro && !filtro.test(addr) && !filtro.test(p.feedInfo || '')) continue;
  const cls = classify(d.website, p.feedInfo, d.hasOrder, d.hasReserve);
  const cat = (d.category || '').replace(/\s+/g, ' ').trim() ||
    (p.feedInfo || '').split('|').map(s => s.trim()).filter(s => s && !/^\d/.test(s) && !/·/.test(s))[2] || '';
  const tipo = cls.tipo;
  const phone = d.phone || '';
  const rating = d.rating ?? '';
  const reviews = d.reviews ?? '';
  const catLower = cat.toLowerCase();
  let estado = 'candidato';
  let notaExtra = '';
  if (/discoteca|night club|bar de copas/.test(catLower)) { estado = 'fuera-de-alcance'; notaExtra = 'Discoteca/bar de rumba común (fuera de alcance §0.2).'; }
  else if (/\bpub\b|\bbar\b|cervecer|cocteler/.test(catLower)) { estado = 'por-verificar'; notaExtra = 'Categoría bar/pub/coctelería: confirmar si es gastrobar (sí) o bar de rumba (no).'; }
  if (tipo === 'web-propia') { estado = 'descartado'; notaExtra = (notaExtra + ' Tiene web propia funcional → descartar (R0 §0.2).').trim(); }

  // puntaje prelimininar (fórmula R1) con lo verificable en Maps; IG y potencial visual quedan (por confirmar)
  let score = 0;
  if (CLOSED.slice(0, 6).includes(tipo)) score += 3; // sin web propia
  if (phone) score += 2; // contacto directo
  if (d.hasOrder || tipo === 'menu-plataforma' || tipo === 'linktree') score += 1; // catálogo publicado
  if (Number(reviews) >= 100 && Number(rating) >= 4.3) score += 1; // tracción
  const flags = [d.hasOrder ? 'Pedir en línea' : null, d.hasReserve ? 'Reservar mesa' : null].filter(Boolean).join(' + ') || 'sin botones de pedido/reserva';

  const notas = [
    `Fuente: Google Maps (${(p.queries || [])[0] || 'place'}), consultado ${(p.visitedAt || '').slice(0, 10) || today}.`,
    `web_en_maps: ${d.website ? d.website : 'no'}`,
    `señales: ${flags}`,
    cls.why,
    notaExtra,
    'IG y potencial visual sin verificar (fase R2).'
  ].filter(Boolean).join(' ');

  rows.push({
    id: p.key,
    nombre: d.h1 || p.name,
    categoria: cat || '(por confirmar)',
    zona: zoneOf(addr),
    direccion: addr,
    rating,
    resenas: reviews,
    web_en_maps: d.website || 'no',
    tipo_web: tipo,
    telefono: phone,
    instagram: '',
    correo: '',
    puntaje_prelim: score,
    estado,
    notas,
    _plusCode: d.plusCode || '',
    _websiteLabel: d.websiteLabel || '',
  });
}

// dedupe por nombre+dirección (Google puede devolver el mismo place con keys distintas)
const seen = new Set();
const unique = rows.filter(r => {
  const k = (r.nombre + '|' + r.direccion).toLowerCase().replace(/\s+/g, ' ');
  if (seen.has(k)) return false;
  seen.add(k);
  return true;
});
unique.sort((a, b) => b.puntaje_prelim - a.puntaje_prelim || (b.resenas || 0) - (a.resenas || 0));

// conservar estado/notas/IG/correo de filas existentes y filas que ya no están en los shards
const csvPath = 'recon/candidatos.csv';
const NL = String.fromCharCode(10), CR = String.fromCharCode(13);
function parseCsv(text) {
  const out = []; let row = []; let cell = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === NL || ch === CR) { if (ch === CR && text[i + 1] === NL) i++; row.push(cell); cell = ''; if (row.some(c => c !== '')) out.push(row); row = []; }
    else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); out.push(row); }
  return out;
}
let preserved = 0, kept = 0;
if (!args.reset && fs.existsSync(csvPath)) {
  const [hdr, ...data] = parseCsv(fs.readFileSync(csvPath, 'utf8'));
  const prev = new Map(data.map(c => { const o = {}; hdr.forEach((h, i) => o[h.trim()] = c[i] ?? ''); return [o.id, o]; }));
  for (const r of unique) {
    const o = prev.get(r.id);
    if (!o) continue;
    if (o.estado && o.estado !== 'candidato') r.estado = o.estado;
    if (o.instagram) r.instagram = o.instagram;
    if (o.correo) r.correo = o.correo;
    if (o.notas && o.notas !== r.notas) r.notas = o.notas;
    if (o.puntaje_prelim && Number(o.puntaje_prelim) > Number(r.puntaje_prelim)) r.puntaje_prelim = Number(o.puntaje_prelim);
    prev.delete(r.id); preserved++;
  }
  for (const o of prev.values()) { unique.push({ ...o, puntaje_prelim: Number(o.puntaje_prelim) || 0 }); kept++; }
}

const header = 'id,nombre,categoria,zona,direccion,rating,resenas,web_en_maps,tipo_web,telefono,instagram,correo,puntaje_prelim,estado,notas';
const esc = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
const lines = [header, ...unique.map(r => [
  r.id, r.nombre, r.categoria, r.zona, r.direccion, r.rating, r.resenas, r.web_en_maps, r.tipo_web,
  r.telefono, r.instagram, r.correo, r.puntaje_prelim, r.estado, r.notas
].map(esc).join(','))];
fs.writeFileSync(csvPath, lines.join('\n') + '\n', 'utf8');

const stats = {
  total: unique.length,
  porTipo: unique.reduce((a, r) => (a[r.tipo_web] = (a[r.tipo_web] || 0) + 1, a), {}),
  porEstado: unique.reduce((a, r) => (a[r.estado] = (a[r.estado] || 0) + 1, a), {}),
  porZona: unique.reduce((a, r) => (a[r.zona] = (a[r.zona] || 0) + 1, a), {}),
  contactables: unique.filter(r => r.telefono).length,
  shards: shardFiles.filter(f => fs.existsSync(f)).length,
  estadosConservados: preserved,
  filasPrevias: kept,
};
console.log(JSON.stringify(stats, null, 2));
console.log('top:', unique.slice(0, 12).map(r => `${r.puntaje_prelim} | ${r.nombre} | ${r.tipo_web} | ${r.rating}(${r.resenas}) | ${r.categoria}`).join('\n'));
