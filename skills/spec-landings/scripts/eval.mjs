// Evalúa una corrida de Spec Landings contra los gates mínimos del pipeline.
// Uso: node eval.mjs --root <workspace> [--slug <slug>] [--json]
import path from 'node:path';
import fs from 'node:fs';
import { workspaceRoot, registryPath, readJSON, exists, impeccableInfo } from './config.mjs';

const opts = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (!a.startsWith('--')) continue;
  const next = process.argv[i + 1];
  if (next && !next.startsWith('--')) { opts[a.slice(2)] = next; i++; }
  else opts[a.slice(2)] = true;
}
const root = workspaceRoot(opts.root);
const regPath = registryPath(root);
if (!exists(regPath)) { console.error('Falta ' + regPath); process.exit(1); }
const reg = readJSON(regPath);

const STAGE_ORDER = ['R0','R1','R2','R3','R4','R5','R6','R7','R8','R9','R10','R11'];
const REQUIRED = {
  R2: ['ficha.md'],
  R3: ['menu.md'],
  R4: ['PRODUCT.md'],
  R5: ['contrato-final.md', '.impeccable'],
  R6: ['wireframes/opcion-1.html', 'wireframes/index.html'],
  R7: ['_material/MANIFEST.md'],
  // v0.3: paquete de diseño congelado; v0.1/v0.2: design-proposal (se acepta cualquiera)
  R8: [['.impeccable/design-package/FREEZE.json', '.impeccable/design-proposal/comp-390.html'], ['.impeccable/design-package/spec.md', '.impeccable/design-proposal/spec.md']],
  R9: ['site/index.html', 'site/catalogo.html'],
  R10: ['.impeccable/review/revision-diseno.md', '.impeccable/review/revision-acabado.md'],
  R11: ['DESIGN.md', '.impeccable/design.json']
};
// Artefactos introducidos en v0.2 (swarm autónomo): faltan en corridas anteriores, así que
// son advertencias, no errores. En una corrida nueva el orquestador los trata como gate.
const REQUIRED_V2 = {
  R2: ['fuentes', 'fuentes/instagram', 'resenas.md'],
  R3: ['menu.json'],
  R4: ['alma.json'],
  R5: ['decision-direccion.md'],
  R6: ['decision-estructura.md'],
  R8: ['decision-paquete.md', '.impeccable/design-package/FREEZE.json'],
  R11: ['entrega/og.png', 'entrega/mensaje.md'],
};

function stageIndex(s) { return STAGE_ORDER.indexOf(s); }
const results = [];
const businesses = opts.slug ? reg.businesses.filter(b => b.slug === opts.slug) : reg.businesses;

for (const b of businesses) {
  const base = path.join(root, 'negocios', b.slug);
  const checks = [];
  const upTo = stageIndex(b.etapa);
  const compNoAplica = b.comp && /no aplica/i.test(b.comp.estado || '');
  const warn = [];
  for (const [stage, files] of Object.entries(REQUIRED_V2)) {
    if (stageIndex(stage) > upTo) continue;
    for (const f of files) {
      if (compNoAplica && stage === 'R8') continue;
      if (!exists(path.join(base, f))) warn.push(stage + ':' + f);
    }
  }
  for (const [stage, files] of Object.entries(REQUIRED)) {
    if (stageIndex(stage) > upTo) continue;
    if (stage === 'R8' && compNoAplica) continue; // corridas v0.1: el comp no aplicó (registrado)
    if (stage === 'R10' && /usuario|piloto/i.test(JSON.stringify(b.review || {}))) {
      // revisión registrada como aprobación humana directa: sin actas en disco
      for (const f of files) if (!exists(path.join(base, f))) warn.push('R10:' + f + ' (aprobado por el usuario, sin acta)');
      continue;
    }
    if (stage === 'R7' && /real|ilustraci|listo/i.test(b.material || '') && !exists(path.join(base, '_material'))) {
      checks.push({ stage, file: '_material/MANIFEST.md (material registrado como "' + b.material + '" sin carpeta)', ok: true, warnOnly: true });
      warn.push('R7:_material/MANIFEST.md');
      continue;
    }
    for (const entry of files) {
      // una entrada puede ser una lista de alternativas (vale cualquiera)
      const alts = Array.isArray(entry) ? entry : [entry];
      const okAlt = alts.find(f => {
        try { const st = fs.statSync(path.join(base, f)); return st.isDirectory() || st.size > 0; } catch { return false; }
      });
      checks.push({ stage, file: okAlt || alts.join(' | '), ok: Boolean(okAlt) });
    }
  }
  const failed = checks.filter(c => !c.ok);
  const rv = b.review || {};
  if (upTo >= stageIndex('R11')) {
    if (rv.diseno && !/^aprobado/.test(String(rv.diseno))) warn.push('E1: revisión de alma "' + rv.diseno + '" sin re-revisión que cierre en aprobado');
    if (rv.acabado && !/^(ship|aprobado)/.test(String(rv.acabado))) warn.push('E2: finish reviewer "' + rv.acabado + '" (se requiere ship)');
  }
  results.push({ slug: b.slug, etapa: b.etapa, estado: b.estado, checks, failed, warn });
}

const imp = impeccableInfo();
const gatesRojos = [];
for (const [stage, data] of Object.entries(reg.stages || {})) {
  if (data && data.resultado === 'no-pasa') gatesRojos.push(stage);
}
const invalid = [];
for (const b of businesses) {
  const idx = stageIndex(b.etapa);
  for (const g of gatesRojos) {
    if (stageIndex(g) < idx) invalid.push(`${b.slug}: gate ${g} en rojo y el negocio avanzó a ${b.etapa}`);
  }
  if (['autonomous', 'hybrid', 'express'].includes(reg.mode) && idx > stageIndex('R5')) {
    const tipos = (b.aprobaciones || []).map(a => a.tipo);
    if (!tipos.includes('direccion')) invalid.push(`${b.slug}: modo ${reg.mode} sin decisión de dirección registrada`);
    if (idx > stageIndex('R6') && !tipos.includes('estructura')) invalid.push(`${b.slug}: modo ${reg.mode} sin decisión de estructura registrada`);
  }
}
if (!imp.cmd && !imp.skill) invalid.push('impeccable (requisito R5–R10)');
if (reg.schemaVersion !== 1) invalid.push('schemaVersion');
if (!Array.isArray(reg.businesses)) invalid.push('businesses');

const summary = {
  ok: invalid.length === 0 && results.every(r => r.failed.length === 0),
  registryErrors: invalid,
  gatesRojos,
  impeccable: { detected: Boolean(imp.cmd || imp.skill), path: imp.cmd || imp.skill || null },
  businesses: results.map(r => ({
    slug: r.slug, etapa: r.etapa, estado: r.estado,
    ok: r.failed.length === 0,
    failed: r.failed.map(f => f.stage + ':' + f.file),
    warnings: r.warn
  }))
};

if (opts.json) console.log(JSON.stringify(summary, null, 2));
else {
  console.log('Spec Landings · evaluación de gates mínimos');
  console.log('Impeccable:', imp.cmd || imp.skill || 'FALTA (requisito R5–R10)');
  for (const r of results) {
    const mark = r.failed.length === 0 ? 'OK ' : 'FALTA';
    console.log(`\n[${mark}] ${r.slug} · ${r.etapa} · ${r.estado}`);
    for (const f of r.failed) console.log('   falta ' + f.stage + ': ' + f.file);
    for (const w of r.warn) console.log('   aviso ' + w);
  }
  if (summary.registryErrors.length) {
    console.log('\nErrores de registro/gates:');
    for (const e of summary.registryErrors) console.log('   ' + e);
  }
  console.log('\nResultado:', summary.ok ? 'OK' : 'revisar faltantes');
}
process.exit(summary.ok ? 0 : 1);
