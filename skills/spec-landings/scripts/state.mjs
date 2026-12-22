// Lee y actualiza el registro de estado de Spec Landings. Solo el orquestador lo escribe.
// Uso:
//   node state.mjs [--root <ws>] list [--json]
//   node state.mjs [--root <ws>] validate [--json]
//   node state.mjs [--root <ws>] queue [--json]            próxima tarea por negocio (despacho del swarm)
//   node state.mjs [--root <ws>] add --slug <slug> [--nombre "Nombre"] [--zona "Zona"]
//   node state.mjs [--root <ws>] set --slug <slug> [--stage R9] [--status en-curso] [--note "..."] [--dueno <id>]
//   node state.mjs [--root <ws>] set --mode autonomous      (modo de la corrida, sin --slug)
//   node state.mjs [--root <ws>] approve --slug <slug> --tipo direccion [--por selector] [--nota "..."] [--evidencia <ruta>] [--confianza media]
//   node state.mjs [--root <ws>] review --slug <slug> [--diseno aprobado|fix|rehacer] [--acabado ship|fix|rebuild|recapture] [--movimiento ship|fix|recapture|no-aplica]
//   node state.mjs [--root <ws>] block|unblock --slug <slug> --motivo "..."
import path from 'node:path';
import fs from 'node:fs';
import { workspaceRoot, registryPath, readJSON, writeJSON, exists, SKILL_DIR, modelMap } from './config.mjs';

const schema = readJSON(path.join(SKILL_DIR, 'references', 'state.schema.json'));
const bizProps = schema.properties.businesses.items.properties;
const STAGES = bizProps.etapa.enum;
const STATUS = bizProps.estado.enum;
const MODES = schema.properties.mode.enum;
const LEADS = bizProps.lead.enum;
const DISENO = ['aprobado', 'fix', 'rehacer'];
const ACABADO = ['ship', 'fix', 'rebuild', 'recapture'];
const MOVIMIENTO = ['ship', 'fix', 'recapture', 'no-aplica'];

const argv = process.argv.slice(2);
const positionals = [];
const opts = {};
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (!a.startsWith('--')) { positionals.push(a); continue; }
  const next = argv[i + 1];
  if (next !== undefined && !next.startsWith('--')) { opts[a.slice(2)] = next; i++; }
  else opts[a.slice(2)] = true;
}
const cmd = positionals[0] || 'list';
const root = workspaceRoot(opts.root);
const regPath = registryPath(root);

if (!exists(regPath)) {
  console.error('No existe ' + regPath + '. Crea el workspace con scaffold.mjs.');
  process.exit(1);
}
const reg = readJSON(regPath);
reg.businesses = reg.businesses || [];
const now = () => new Date().toISOString();
const save = () => { reg.updatedAt = now(); writeJSON(regPath, reg); };
const die = (m) => { console.error(m); process.exit(1); };
const findBiz = () => {
  const slug = String(opts.slug || '').trim();
  const b = reg.businesses.find(x => x.slug === slug);
  if (!b) die('no existe ' + (slug || '(falta --slug)'));
  return b;
};

function validate(reg) {
  const errors = [];
  const warnings = [];
  if (reg.schemaVersion !== 1) errors.push('schemaVersion debe ser 1');
  if (reg.mode !== undefined && !MODES.includes(reg.mode)) errors.push('mode inválido: ' + reg.mode);
  const seen = new Set();
  for (const b of reg.businesses) {
    if (!/^[a-z0-9-]+$/.test(b.slug || '')) errors.push('slug inválido: ' + b.slug);
    if (seen.has(b.slug)) errors.push('slug duplicado: ' + b.slug);
    seen.add(b.slug);
    if (!STAGES.includes(b.etapa)) errors.push(b.slug + ': etapa inválida ' + b.etapa);
    if (!STATUS.includes(b.estado)) errors.push(b.slug + ': estado inválido ' + b.estado);
    if (b.lead !== undefined && !LEADS.includes(b.lead)) errors.push(b.slug + ': lead inválido ' + b.lead);
    for (const a of b.aprobaciones || []) {
      if (!a.tipo || !a.fecha || !a.por) errors.push(b.slug + ': aprobación sin tipo/fecha/por');
    }
    if (b.estado === 'bloqueado' && !(b.bloqueos || []).length) warnings.push(b.slug + ': bloqueado sin motivo en bloqueos[]');
    if (b.dueno && b.build && b.build.agente && b.dueno === b.build.agente) warnings.push(b.slug + ': el constructor es el mismo agente que el diseñador (deben ser distintos)');
    const idx = STAGES.indexOf(b.etapa);
    const rv = b.review || {};
    if (idx >= STAGES.indexOf('R11') && rv.acabado && !/^ship|aprobado/.test(String(rv.acabado))) {
      warnings.push(b.slug + ': en R11 sin ship del finish reviewer (' + rv.acabado + ')');
    }
    if (idx >= STAGES.indexOf('R11') && /^(fix|recapture)$/.test(String(rv.movimiento))) {
      warnings.push(b.slug + ': en R11 con revisión de movimiento abierta (' + rv.movimiento + ')');
    }
    if (idx >= STAGES.indexOf('R11') && rv.diseno && !/^aprobado/.test(String(rv.diseno))) {
      warnings.push(b.slug + ': en R11 con revisión de alma "' + rv.diseno + '" sin re-revisión que cierre en aprobado (gate E1 v0.2)');
    }
  }
  return { errors, warnings };
}

// Próxima tarea de cada negocio según etapa + artefactos en disco.
// Fases: A investigación (workers) → B paquete de diseño (diseñador + selector) →
// congelamiento → C construcción (constructor ≠ diseñador) → D revisión → entrega.
function nextTask(b) {
  const base = path.join(root, 'negocios', b.slug);
  const has = (rel) => { try { const s = fs.statSync(path.join(base, rel)); return s.isDirectory() ? fs.readdirSync(path.join(base, rel)).length > 0 : s.size > 0; } catch { return false; } };
  const read = (rel) => { try { return fs.readFileSync(path.join(base, rel), 'utf8'); } catch { return ''; } };
  const tipos = new Set((b.aprobaciones || []).map(a => a.tipo));
  if (b.estado === 'descartado') return null;
  if (b.estado === 'bloqueado') return { capa: 'humano/orq', tarea: 'desbloquear: ' + (b.bloqueos || []).join('; '), prompt: '-' };
  const idx = STAGES.indexOf(b.etapa);
  const past = (st) => idx > STAGES.indexOf(st); // corridas v0.1 no tienen las decisiones/artefactos nuevos
  const M = modelMap(reg);
  const A = (tarea, prompt) => ({ capa: `A · worker [volumen:${M.volumen}]`, tarea, prompt });
  const AP = (items) => ({ capa: `A · workers en paralelo [volumen:${M.volumen}]`, tarea: items.map(i => i[0]).join(' + '), prompt: items.map(i => i[1]).join(', ') });
  const B = (tarea) => ({ capa: `B · diseñador del negocio [criterio:${M.criterio}]`, tarea, prompt: 'disenador-negocio' });
  const R = (tarea, prompt) => ({ capa: `revisor fresco [criterio:${M.criterio}]`, tarea, prompt });
  const C = (tarea) => ({ capa: `C · constructor (≠ diseñador) [criterio:${M.criterio}]`, tarea, prompt: 'constructor' });
  const ORQ = (tarea, prompt = '-') => ({ capa: 'orquestador', tarea, prompt });

  // R0–R1
  if (idx <= STAGES.indexOf('R1')) return tipos.has('shortlist') ? A('fuentes', 'fuentes') : R('shortlist (exige vitalidad activa)', 'selector');

  // Fase A · investigación (solo negocios que aún no entraron a diseño)
  if (idx < STAGES.indexOf('R4')) {
    const paso1 = [];
    if (!has('fuentes/INDEX.md')) paso1.push(['fuentes', 'fuentes']);
    if (!has('fuentes/instagram')) paso1.push(['instagram sin sesión', 'instagram']);
    if (!has('resenas.md')) paso1.push(['reseñas', 'resenas']);
    if (paso1.length) return AP(paso1);
    const paso2 = [];
    if (!has('ficha.md')) paso2.push(['ficha', 'ficha']);
    if (!has('menu.json')) paso2.push(['carta (menu.json)', 'carta']);
    if (!has('_material/MANIFEST.md')) paso2.push(['acopio', 'material']);
    if (paso2.length) return AP(paso2);
    if (!has('alma.json')) return A('alma y estilo', 'estilo');
    const alma = read('alma.json');
    if (/"confianza"\s*:\s*"baja"/.test(alma) && !has('fuentes/instagram-sesion')) return A('instagram con sesión (respaldo, turno exclusivo)', 'instagram');
    return ORQ('gates A3/A3.5/A4/MATERIAL + vitalidad → pasar a R4');
  }

  // Fase B · paquete de diseño
  if (!has('direcciones.md')) return B('T1 PRODUCT + 3 direcciones');
  if (!tipos.has('direccion') && !past('R5')) return R('elegir dirección (tras portfolio.mjs check)', 'selector');
  if (!has('contrato-final.md') || (!has('wireframes/opcion-1.html') && !past('R6'))) return B('T2 contrato + 3 estructuras');
  if (!tipos.has('estructura') && !past('R6')) return R('elegir estructura', 'selector');
  const legacyComp = has('.impeccable/design-proposal/comp-390.html') || (b.comp && /no aplica/i.test(b.comp.estado || ''));
  if (!past('R8') && !legacyComp) {
    const defectos = (read('.impeccable/defectos-spec.md').match(/^\s*- \[ \]/gm) || []).length;
    const freeze = read('.impeccable/design-package/FREEZE.json');
    const congelado = /"activo"\s*:\s*true/.test(freeze);
    if (defectos && !congelado) return B(`resolver ${defectos} defecto(s) del spec (enmienda)`);
    if (!has('.impeccable/design-package/comp-landing.html') || !has('.impeccable/design-package/og.html') || !has('.impeccable/design-package/copy.md')) return B('T3 paquete completo: material curado, comps, estados, copy, sistema, OG');
    // tras una enmienda (unfreeze), la aprobación anterior del paquete ya no vale
    let ultDescongelado = '';
    try { const h = JSON.parse(freeze).historial || []; ultDescongelado = h.length ? h[h.length - 1].descongelado : ''; } catch { /* sin freeze */ }
    const ultAprob = (b.aprobaciones || []).filter(a => a.tipo === 'paquete').map(a => a.fecha).sort().pop() || '';
    const aprobVigente = tipos.has('paquete') && (!ultDescongelado || ultAprob > ultDescongelado);
    if (!congelado) return aprobVigente
      ? ORQ('congelar: freeze.mjs freeze --slug ' + b.slug + ' --por revisor')
      : R('revisión integral del paquete (selector modo paquete + revisor de alma + portafolio)', 'selector, revisor-diseno');
    if (defectos) return ORQ(`constructor reportó ${defectos} defecto(s): unfreeze → diseñador`);
  }

  // Fase C · construcción
  if (!has('site/index.html') || !has('site/catalogo.html')) return C('construir el paquete congelado (motor común + menu-data.js)');

  // Fase D · revisión
  const rv = b.review || {};
  // el gate de movimiento rige desde R10; lo entregado antes de que existiera no se reabre
  const movOk = /^(ship|no-aplica)$/.test(String(rv.movimiento)) || (past('R10') && !rv.movimiento);
  if (!rv.diseno || !rv.acabado) return R('revisión de alma + finish reviewer' + (movOk ? '' : ' + movimiento'), 'revisor-diseno, finish-reviewer' + (movOk ? '' : ', motion-reviewer'));
  const disenoOk = /^aprobado/.test(String(rv.diseno));
  const acabadoOk = /^(ship|aprobado)/.test(String(rv.acabado));
  if (disenoOk && acabadoOk && !rv.movimiento && !movOk) return R('revisión de movimiento', 'motion-reviewer');
  if (disenoOk && acabadoOk && rv.movimiento === 'recapture') return ORQ('recapturar el movimiento (movimiento.mjs) y repetir su revisión', 'motion-reviewer');
  if ((!disenoOk || !acabadoOk || !movOk) && !(past('R10') && acabadoOk && movOk)) { // v0.1 ya en R11 con ship: lo avisa validate/eval
    if ((rv.ronda || 1) >= 3) return { capa: 'humano', tarea: 'escalar: 2 rondas de fixes sin cierre', prompt: '-' };
    if (rv.fixesAplicados) return R('re-revisión (ronda ' + ((rv.ronda || 1) + 1) + ')', 'revisor-diseno, finish-reviewer' + (rv.movimiento === 'no-aplica' || (movOk && !rv.movimiento) ? '' : ', motion-reviewer'));
    return C('fixes de revisión (ronda ' + (rv.ronda || 1) + ')');
  }

  // Entrega
  if (!has('DESIGN.md')) return R('documentar', 'documenter');
  if (!has('entrega/og.png') || !has('entrega/mensaje.md')) return ORQ('kit de entrega: delivery-kit.mjs + mensaje personalizado', 'entrega');
  if (!b.lead || b.lead === 'pagina-lista') return { capa: 'humano', tarea: 'aprobar deploy del lote y envío uno a uno', prompt: '-' };
  return { capa: 'seguimiento', tarea: 'lead: ' + b.lead, prompt: '-' };
}

if (cmd === 'list') {
  const rows = reg.businesses.map(b => ({
    slug: b.slug, etapa: b.etapa, estado: b.estado, material: b.material || '', proximo: (b.proximo || []).join('; ')
  }));
  if (opts.json) console.log(JSON.stringify({ updatedAt: reg.updatedAt, mode: reg.mode || 'autonomous', rows }, null, 2));
  else {
    console.log('updatedAt:', reg.updatedAt, '| mode:', reg.mode || 'autonomous (default)');
    for (const r of rows) console.log(`${r.slug.padEnd(28)} ${r.etapa.padEnd(4)} ${r.estado.padEnd(20)} ${r.proximo}`);
  }
  process.exit(0);
}

if (cmd === 'validate') {
  const { errors, warnings } = validate(reg);
  if (opts.json) console.log(JSON.stringify({ ok: errors.length === 0, errors, warnings }, null, 2));
  else {
    if (errors.length === 0) console.log('registry OK (' + reg.businesses.length + ' negocios)');
    errors.forEach(e => console.error('ERROR', e));
    warnings.forEach(w => console.error('WARN ', w));
  }
  process.exit(errors.length === 0 ? 0 : 1);
}

if (cmd === 'queue') {
  const rows = reg.businesses.map(b => ({ slug: b.slug, etapa: b.etapa, ...(nextTask(b) || { capa: '-', tarea: 'descartado', prompt: '-' }) }));
  if (opts.json) console.log(JSON.stringify({ mode: reg.mode || 'autonomous', rows }, null, 2));
  else {
    const mm = modelMap(reg);
    console.log('Cola · modo ' + (reg.mode || 'autonomous') + ' · modelos ' + Object.entries(mm).map(([k, v]) => k + '=' + v).join(' ') + ' (lanzá en paralelo las filas de la misma capa)');
    for (const r of rows) console.log(`${r.slug.padEnd(28)} ${r.etapa.padEnd(4)} ${r.capa.padEnd(32)} ${r.tarea}  [${r.prompt}]`);
  }
  process.exit(0);
}

if (cmd === 'add') {
  const slug = String(opts.slug || '').trim();
  if (!/^[a-z0-9-]+$/.test(slug)) die('--slug inválido');
  if (reg.businesses.some(b => b.slug === slug)) die('ya existe');
  reg.businesses.push({
    slug,
    nombre: opts.nombre || slug,
    zona: opts.zona || '',
    etapa: 'R2',
    estado: 'pendiente',
    dueno: null,
    alma: 'pendiente',
    material: 'pendiente',
    comp: {},
    build: {},
    review: { diseno: null, acabado: null, ronda: 0 },
    aprobaciones: [],
    bloqueos: [],
    proximo: ['R2 fuentes'],
    lead: null,
    notas: ''
  });
  save();
  console.log('agregado', slug, '(etapa R2: viene de una shortlist aprobada)');
  process.exit(0);
}

if (cmd === 'approve') {
  const b = findBiz();
  const tipo = String(opts.tipo || '').trim();
  if (!tipo) die('falta --tipo (shortlist|direccion|estructura|paquete|deploy|envio)');
  b.aprobaciones = b.aprobaciones || [];
  const entry = { tipo, fecha: now(), por: opts.por || 'selector', criterio: opts.nota || '' };
  if (opts.evidencia) entry.evidencia = String(opts.evidencia);
  if (opts.confianza) {
    if (!['alta', 'media', 'baja'].includes(opts.confianza)) die('--confianza alta|media|baja');
    entry.confianza = opts.confianza;
  }
  b.aprobaciones.push(entry);
  b.updatedAt = now();
  save();
  console.log(`${b.slug}: aprobación "${tipo}" registrada (por ${entry.por})`);
  process.exit(0);
}

if (cmd === 'review') {
  const b = findBiz();
  b.review = b.review || {};
  if (opts.diseno !== undefined) {
    if (!DISENO.includes(opts.diseno)) die('--diseno ' + DISENO.join('|'));
    b.review.diseno = opts.diseno;
  }
  if (opts.acabado !== undefined) {
    if (!ACABADO.includes(opts.acabado)) die('--acabado ' + ACABADO.join('|'));
    b.review.acabado = opts.acabado;
  }
  if (opts.movimiento !== undefined) {
    if (!MOVIMIENTO.includes(opts.movimiento)) die('--movimiento ' + MOVIMIENTO.join('|'));
    b.review.movimiento = opts.movimiento;
  }
  if (opts['fixes-aplicados']) { b.review.fixesAplicados = true; }
  if (opts['nueva-ronda']) { b.review.ronda = (b.review.ronda || 1) + 1; b.review.fixesAplicados = false; }
  if (!b.review.ronda) b.review.ronda = 1;
  b.review.fecha = now();
  b.updatedAt = now();
  save();
  console.log(`${b.slug}: review ronda ${b.review.ronda} · alma ${b.review.diseno} · acabado ${b.review.acabado} · movimiento ${b.review.movimiento || 'sin revisar'}`);
  process.exit(0);
}

if (cmd === 'block') {
  const b = findBiz();
  const motivo = String(opts.motivo || opts.nota || '').trim();
  if (!motivo) die('falta --motivo');
  b.bloqueos = b.bloqueos || [];
  if (!b.bloqueos.includes(motivo)) b.bloqueos.push(motivo);
  b.estado = 'bloqueado'; b.updatedAt = now();
  save();
  console.log(`${b.slug}: bloqueado (${motivo})`);
  process.exit(0);
}

if (cmd === 'unblock') {
  const b = findBiz();
  const motivo = String(opts.motivo || '').trim();
  b.bloqueos = motivo ? (b.bloqueos || []).filter(x => x !== motivo) : [];
  if (!b.bloqueos.length && b.estado === 'bloqueado') b.estado = 'en-curso';
  b.updatedAt = now();
  save();
  console.log(`${b.slug}: desbloqueado${motivo ? ' (' + motivo + ')' : ''}`);
  process.exit(0);
}

if (cmd === 'set') {
  if (opts.mode !== undefined) {
    if (!MODES.includes(opts.mode)) die('modo inválido: ' + MODES.join('|'));
    reg.mode = opts.mode;
  }
  if (opts.slug === undefined) {
    if (opts.mode === undefined) die('falta --slug o --mode');
    save();
    console.log('modo de la corrida:', reg.mode);
    process.exit(0);
  }
  const b = findBiz();
  if (opts.stage !== undefined) {
    if (!STAGES.includes(opts.stage)) die('etapa inválida');
    b.etapa = opts.stage;
  }
  if (opts.status !== undefined) {
    if (!STATUS.includes(opts.status)) die('estado inválido: ' + STATUS.join('|'));
    b.estado = opts.status;
  }
  if (opts.lead !== undefined) {
    const lead = opts.lead === 'null' ? null : opts.lead;
    if (!LEADS.includes(lead)) die('lead inválido');
    b.lead = lead;
  }
  if (opts.dueno !== undefined) b.dueno = String(opts.dueno);
  if (opts.note !== undefined) b.notas = String(opts.note);
  b.updatedAt = now();
  save();
  console.log(`${b.slug}: etapa ${b.etapa}, estado ${b.estado}`);
  process.exit(0);
}

die('Comandos: list | validate | queue | add | set | approve | review | block | unblock');
