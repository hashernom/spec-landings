// Calcula métricas de R0/A1 sobre candidatos.csv.
import fs from 'node:fs';
const text = fs.readFileSync('recon/candidatos.csv', 'utf8').replace(/^\uFEFF/, '');
const lines = text.split(/\r?\n/).filter(Boolean);
const header = lines[0].split(',');
function parse(line) {
  const out = []; let cur = ''; let q = false;
  for (const ch of line) { if (ch === '"') { q = !q; continue; } if (ch === ',' && !q) { out.push(cur); cur = ''; continue; } cur += ch; }
  out.push(cur); return out;
}
const rows = lines.slice(1).map(l => { const c = parse(l); const o = {}; header.forEach((h, i) => o[h.trim()] = c[i]); return o; });
const contactable = rows.filter(r => (r.telefono || '').trim() || /instagram/i.test(r.web_en_maps || ''));
const conWeb = rows.filter(r => r.tipo_web === 'web-propia').length;
const tipos = rows.reduce((a, r) => (a[r.tipo_web] = (a[r.tipo_web] || 0) + 1, a), {});
const shortlist = rows.filter(r => r.estado === 'shortlist').map(r => r.nombre);
const sinPuntaje = rows.filter(r => !r.puntaje_prelim).length;
console.log(JSON.stringify({
  filas: rows.length,
  contactables: contactable.length,
  pctContactables: Math.round(1000 * contactable.length / rows.length) / 10,
  descartadosWebPropia: conWeb,
  tipos,
  shortlist,
  filasSinPuntaje: sinPuntaje,
}, null, 2));
