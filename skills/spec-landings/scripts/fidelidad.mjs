// Mide la fidelidad del sitio al paquete congelado (R9/R10) con `impeccable comp-diff`.
// Compara las capturas de capture-review.mjs: comps y sitio, mismo navegador y viewport.
// Deja en negocios/<slug>/.impeccable/review/fidelidad/: resumen.json y, por página y ancho,
// report.json, side-by-side.png, heatmap.png y regions/.
//
// Uso: node fidelidad.mjs --slug <slug> [--root <workspace>] [--review-dir <dir>]
// Exit 0 = ninguna zona ausente ni contradicha · 1 = hay zonas que corregir · 2 = falta evidencia.
// `drift` no falla: un cambio de alto arriba desplaza lo de abajo. Se mira en side-by-side.png.
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { workspaceRoot, parseArgs, runImpeccable, ensureDir, writeJSON } from './config.mjs';

export const PARES = [
  ['landing-390', 'mobile.png'],
  ['landing-1440', 'desktop.png'],
  ['catalogo-390', 'catalogo-mobile.png'],
  ['catalogo-1440', 'catalogo-desktop.png'],
];

export function resumir(par, reporte) {
  if (!reporte || !Array.isArray(reporte.regions)) return { par, ok: false, veredicto: 'sin-medicion', similitud: null, corregir: [], revisar: [] };
  const zona = (r) => ({ id: r.id, veredicto: r.verdict, similitud: r.score && r.score.overall, desde: Math.round(r.y * 100) + '%', hasta: Math.round((r.y + r.h) * 100) + '%' });
  const malas = reporte.regions.filter(r => !['match', 'drift'].includes(r.verdict));
  return {
    par,
    ok: malas.length === 0 && ['match', 'drift'].includes(reporte.verdict),
    veredicto: reporte.verdict,
    similitud: reporte.overall,
    corregir: malas.map(zona),
    revisar: reporte.regions.filter(r => r.verdict === 'drift').map(zona),
  };
}

function main() {
  const opts = parseArgs();
  if (!opts.slug) { console.error('Falta --slug'); process.exit(2); }
  const review = opts['review-dir'] ? path.resolve(opts['review-dir']) : path.join(workspaceRoot(opts.root), 'negocios', opts.slug, '.impeccable', 'review');
  const faltan = PARES.flatMap(([par, sitio]) => [path.join(review, 'comp', par + '.png'), path.join(review, sitio)]).filter(f => !fs.existsSync(f));
  if (faltan.length) {
    console.error('Faltan capturas; corré antes capture-review.mjs --slug ' + opts.slug + '\n  ' + faltan.join('\n  '));
    process.exit(2);
  }
  const out = path.join(review, 'fidelidad');
  const pares = PARES.map(([par, sitio]) => {
    const dir = path.join(out, par);
    fs.rmSync(dir, { recursive: true, force: true }); // que nunca quede un reporte de otra corrida
    ensureDir(dir);
    const r = runImpeccable(['comp-diff', '--comp', path.join(review, 'comp', par + '.png'), '--build', path.join(review, sitio), '--out-dir', dir, '--label', par, '--json']);
    let rep = null;
    try { rep = JSON.parse(fs.readFileSync(path.join(dir, 'report.json'), 'utf8')); } catch { /* sin reporte */ }
    const s = resumir(par, rep);
    if (!rep) s.error = ((r.stderr || '') + (r.stdout || '')).trim().slice(0, 300) || String(r.error || 'exit ' + r.status);
    return s;
  });
  const resumen = { slug: opts.slug, fecha: new Date().toISOString(), ok: pares.every(p => p.ok), pares };
  writeJSON(path.join(out, 'resumen.json'), resumen);
  console.log(JSON.stringify(resumen, null, 2));
  process.exit(pares.some(p => p.error) ? 2 : resumen.ok ? 0 : 1);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
