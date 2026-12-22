// Captura el movimiento del sitio para el motion reviewer de Impeccable (R10).
// Lee negocios/<slug>/.impeccable/movimiento.json (lo escribe el constructor):
//   { "tesis": "qué comunica el movimiento (spec.md §7)",
//     "interacciones": [
//       { "id": "abrir-menu", "pagina": "index.html#abrirMenu", "region": [0, 0, 1000, 760], "pasos": [{ "click": "#abrirMenu" }] },
//       { "id": "cerrar-menu", "pagina": "index.html#abrirMenu", "region": "#menu",
//         "preparacion": [{ "click": "#abrirMenu" }], "pasos": [{ "press": "Escape" }] } ] }
//   o { "sinMovimiento": "por qué el paquete no define interacción animada" }
// Pasos: click, hover, press (teclas de navegación) y wait (ms). El viewport de captura es
// 1000×760 (escritorio) y el motor no hace scroll: si el control queda más abajo, `pagina`
// lleva el ancla que lo trae a la vista. `region` es el selector de la pieza que se mueve y
// debe caber en el viewport; si al empezar está cerrada (no mide nada), un rectángulo [x,y,ancho,alto].
// Deja .impeccable/review/motion/<id>/{normal,reducido}/ y .impeccable/review/motion/resumen.json.
//
// Uso: node movimiento.mjs --slug <slug> [--root <workspace>] [--review-dir <dir>]
// Exit 0 = capturado o no aplica · 1 = alguna captura falló · 2 = falta el plan o no es válido.
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { workspaceRoot, parseArgs, runImpeccable, ensureDir, writeJSON } from './config.mjs';

function regionValida(r) {
  if (typeof r === 'string') return Boolean(r.trim()) && !/["%]/.test(r);
  return Array.isArray(r) && r.length === 4 && r.every(Number.isFinite) && r[0] >= 0 && r[1] >= 0 && r[2] > 0 && r[3] > 0 && r[0] + r[2] <= 1000 && r[1] + r[3] <= 760;
}

export function validarPlan(plan) {
  if (plan && typeof plan.sinMovimiento === 'string' && plan.sinMovimiento.trim()) return [];
  const e = [];
  if (!plan || !Array.isArray(plan.interacciones) || !plan.interacciones.length) return ['faltan "interacciones" (o "sinMovimiento" con la razón)'];
  if (!plan.tesis) e.push('falta "tesis"');
  const ids = new Set();
  for (const i of plan.interacciones) {
    const n = i.id || '(sin id)';
    if (!/^[a-z0-9-]+$/.test(i.id || '')) e.push(n + ': id en minúsculas, números y guiones');
    if (ids.has(i.id)) e.push(n + ': id repetido');
    ids.add(i.id);
    if (!/^[\w-]+\.html(#[\w-]+)?$/.test(i.pagina || '')) e.push(n + ': "pagina" debe ser un .html de site/, con ancla opcional');
    if (!regionValida(i.region)) e.push(n + ': "region" es un selector sin comillas dobles ni %, o [x,y,ancho,alto] dentro de 1000×760');
    if (!Array.isArray(i.pasos) || !i.pasos.length) e.push(n + ': faltan "pasos"');
  }
  return e;
}

function capturar(url, i, dir, reducido) {
  fs.rmSync(dir, { recursive: true, force: true });
  ensureDir(dir);
  const pasos = path.join(path.dirname(dir), 'pasos.json');
  writeJSON(pasos, i.pasos);
  const args = ['motion-capture', url, '--steps', pasos, '--region', typeof i.region === 'string' ? i.region : JSON.stringify(i.region), '--out-dir', dir];
  if (i.preparacion) {
    const prep = path.join(path.dirname(dir), 'preparacion.json');
    writeJSON(prep, i.preparacion);
    args.push('--setup', prep);
  }
  if (reducido) args.push('--reduced-motion');
  const r = runImpeccable(args);
  let rep = null;
  try { rep = JSON.parse(fs.readFileSync(path.join(dir, 'report.json'), 'utf8')); } catch { /* sin reporte */ }
  const ok = r.status === 0 && Boolean(rep) && fs.existsSync(path.join(dir, 'filmstrip.png'));
  return { ok, dir, hallazgos: rep ? (rep.findings || []).length : null, ...(ok ? {} : { error: ((r.stderr || '') + (r.stdout || '')).trim().slice(0, 300) || 'exit ' + r.status }) };
}

function main() {
  const opts = parseArgs();
  if (!opts.slug) { console.error('Falta --slug'); process.exit(2); }
  const base = path.join(workspaceRoot(opts.root), 'negocios', opts.slug);
  const planFile = path.join(base, '.impeccable', 'movimiento.json');
  let plan;
  try { plan = JSON.parse(fs.readFileSync(planFile, 'utf8')); } catch (err) { console.error('No pude leer ' + planFile + ': ' + err.message); process.exit(2); }
  const errores = validarPlan(plan);
  for (const i of errores.length ? [] : plan.interacciones || []) {
    if (!fs.existsSync(path.join(base, 'site', i.pagina.split('#')[0]))) errores.push(i.id + ': no existe site/' + i.pagina);
  }
  if (errores.length) { console.error('movimiento.json no es válido:\n  ' + errores.join('\n  ')); process.exit(2); }
  const out = path.join(opts['review-dir'] ? path.resolve(opts['review-dir']) : path.join(base, '.impeccable', 'review'), 'motion');
  const resumen = { slug: opts.slug, fecha: new Date().toISOString(), tesis: plan.tesis || null };
  if (plan.sinMovimiento) Object.assign(resumen, { ok: true, veredicto: 'no-aplica', razon: plan.sinMovimiento });
  else {
    resumen.interacciones = plan.interacciones.map(i => {
      const [archivo, ancla] = i.pagina.split('#');
      const url = pathToFileURL(path.join(base, 'site', archivo)).href + (ancla ? '#' + ancla : '');
      return { id: i.id, pagina: i.pagina, region: i.region, normal: capturar(url, i, path.join(out, i.id, 'normal'), false), reducido: capturar(url, i, path.join(out, i.id, 'reducido'), true) };
    });
    resumen.ok = resumen.interacciones.every(i => i.normal.ok && i.reducido.ok);
  }
  writeJSON(path.join(out, 'resumen.json'), resumen);
  console.log(JSON.stringify(resumen, null, 2));
  process.exit(resumen.ok ? 0 : 1);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
