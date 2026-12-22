// Carta como datos: menu.json es la fuente única.
// Uso:
//   node menu.mjs validate negocios/<slug>/menu.json [--json]
//   node menu.mjs md       negocios/<slug>/menu.json [--out negocios/<slug>/menu.md]
//   node menu.mjs js       negocios/<slug>/menu.json --out negocios/<slug>/site/assets/js/menu-data.js
//   node menu.mjs stats    negocios/<slug>/menu.json
// `js` emite `window.SPEC_MENU = {...}` (congelado) para el motor común y para que
// verify-site compare precios exactos contra esta fuente.
import fs from 'node:fs';
import path from 'node:path';

const argv = process.argv.slice(2);
const pos = []; const opts = {};
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (!a.startsWith('--')) { pos.push(a); continue; }
  const n = argv[i + 1];
  if (n !== undefined && !n.startsWith('--')) { opts[a.slice(2)] = n; i++; } else opts[a.slice(2)] = true;
}
const [cmd, file] = pos;
if (!cmd || !file) { console.error('Uso: node menu.mjs <validate|md|js|stats> <menu.json> [--out <ruta>]'); process.exit(2); }
if (!fs.existsSync(file)) { console.error('no existe ' + file); process.exit(1); }
let menu;
try { menu = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { console.error('JSON inválido: ' + e.message); process.exit(1); }

const SLUG = /^[a-z0-9-]+$/;
export function validateMenu(m) {
  const errors = []; const warnings = [];
  if (m.schemaVersion !== 1) errors.push('schemaVersion debe ser 1');
  if (!SLUG.test(m.slug || '')) errors.push('slug inválido');
  if (!m.negocio) errors.push('falta negocio');
  if (m.moneda !== 'COP') errors.push('moneda debe ser COP');
  if (m.telefonoWhatsApp !== undefined && !/^[0-9]{10,15}$/.test(m.telefonoWhatsApp)) errors.push('telefonoWhatsApp: solo dígitos con indicativo (57…)');
  if (!m.telefonoWhatsApp) warnings.push('sin telefonoWhatsApp: el pedido no tendrá destino');
  if (!m.vigencia) warnings.push('sin vigencia de la carta');
  if (!(m.fuentes || []).length) errors.push('sin fuentes: cada carta cita de dónde sale');
  const cats = m.categorias || [];
  if (!cats.length) errors.push('sin categorías');
  const catIds = new Set(); const itemIds = new Set();
  let items = 0;
  for (const c of cats) {
    if (!SLUG.test(c.id || '')) errors.push(`categoría con id inválido: "${c.id}"`);
    if (catIds.has(c.id)) errors.push('id de categoría duplicado: ' + c.id);
    catIds.add(c.id);
    if (!c.nombre) errors.push(`categoría ${c.id} sin nombre`);
    if (!(c.items || []).length) warnings.push(`categoría ${c.id} vacía`);
    for (const it of c.items || []) {
      items++;
      const where = `${c.id}/${it.id}`;
      if (!SLUG.test(it.id || '')) errors.push(`item con id inválido: "${it.id}" (${c.id})`);
      if (itemIds.has(it.id)) errors.push('id de item duplicado: ' + it.id);
      itemIds.add(it.id);
      if (!it.nombre) errors.push(where + ' sin nombre');
      if (it.precio === undefined) errors.push(where + ' sin campo precio (usa null si la fuente no lo trae)');
      else if (it.precio !== null && (!Number.isInteger(it.precio) || it.precio <= 0)) errors.push(where + ` precio inválido (${it.precio}): entero COP > 0`);
      if (it.precio === null && !it.porConfirmar && !it.nota) errors.push(where + ' precio null sin nota ni porConfirmar');
      if (it.precio !== null && it.precio < 500) warnings.push(where + ` precio ${it.precio} sospechoso (¿miles omitidos?)`);
      for (const v of it.precios || []) {
        if (!v.etiqueta || !Number.isInteger(v.precio) || v.precio <= 0) errors.push(where + ' variante inválida');
      }
    }
  }
  const comp = m.completitud || {};
  if (comp.categorias !== cats.length) errors.push(`completitud.categorias=${comp.categorias} pero hay ${cats.length}`);
  if (comp.items !== items) errors.push(`completitud.items=${comp.items} pero hay ${items}`);
  return { ok: errors.length === 0, errors, warnings, categorias: cats.length, items };
}

const cop = (n) => n == null ? '(sin precio)' : '$' + Number(n).toLocaleString('es-CO').replace(/,/g, '.');
const esc = (s) => String(s || '').replace(/\|/g, '/').replace(/\r?\n/g, ' ');

if (cmd === 'validate') {
  const r = validateMenu(menu);
  if (opts.json) console.log(JSON.stringify(r, null, 2));
  else {
    console.log(`${r.ok ? 'OK' : 'ERROR'} · ${r.categorias} categorías · ${r.items} items`);
    r.errors.forEach(e => console.log('  ERROR ' + e));
    r.warnings.forEach(w => console.log('  aviso ' + w));
  }
  process.exit(r.ok ? 0 : 1);
}

if (cmd === 'stats') {
  const all = (menu.categorias || []).flatMap(c => c.items || []);
  const precios = all.map(i => i.precio).filter(p => Number.isInteger(p));
  console.log(JSON.stringify({
    categorias: (menu.categorias || []).length, items: all.length,
    conFoto: all.filter(i => i.foto).length, firma: all.filter(i => i.firma).map(i => i.nombre),
    porConfirmar: all.filter(i => i.porConfirmar).length,
    rango: precios.length ? [Math.min(...precios), Math.max(...precios)] : null,
  }, null, 2));
  process.exit(0);
}

const r = validateMenu(menu);
if (!r.ok) { console.error('menu.json no valida; corre `menu.mjs validate` primero'); r.errors.forEach(e => console.error('  ' + e)); process.exit(1); }

if (cmd === 'md') {
  const L = [];
  L.push(`# Carta · ${menu.negocio}`, '');
  L.push('> Generado desde `menu.json` (fuente única). No editar a mano: editar menu.json y regenerar.', '');
  const op = menu.operativos || {};
  L.push('## Datos operativos', '');
  if (menu.telefonoWhatsApp) L.push(`- WhatsApp: ${menu.telefonoWhatsApp}`);
  for (const k of ['direccion', 'horarios', 'domicilio', 'reservas', 'pagos']) if (op[k]) L.push(`- ${k[0].toUpperCase() + k.slice(1)}: ${op[k]}`);
  if (menu.vigencia) L.push(`- Vigencia de la carta: ${menu.vigencia}`);
  for (const p of op.porConfirmar || []) L.push(`- (por confirmar) ${p}`);
  L.push('');
  for (const c of menu.categorias) {
    L.push(`## ${c.nombre}`, '');
    if (c.nota) L.push(`_${c.nota}_`, '');
    L.push('| Plato | Descripción | Precio |', '|---|---|---|');
    for (const it of c.items) {
      const precio = it.precios?.length ? it.precios.map(v => `${v.etiqueta}: ${cop(v.precio)}${v.unidad ? ' ' + v.unidad : ''}`).join(' · ') : cop(it.precio);
      const flags = [it.porConfirmar ? '(por confirmar)' : '', it.nota || ''].filter(Boolean).join(' ');
      L.push(`| ${esc(it.nombre)} | ${esc(it.descripcion)}${flags ? ' ' + esc(flags) : ''} | ${precio} |`);
    }
    L.push('');
  }
  const comp = menu.completitud;
  L.push('## Completitud', '', `- Categorías: ${comp.categorias} · Items: ${comp.items}`);
  if (comp.paginasLeidas) L.push(`- Páginas/fuentes leídas: ${comp.paginasLeidas}`);
  for (const d of comp.dudas || []) L.push(`- Duda: ${d}`);
  L.push('', '## Fuentes', '');
  for (const f of menu.fuentes) L.push(`- ${f.tipo}: ${f.archivo}${f.url ? ' (' + f.url + ')' : ''}${f.fecha ? ' · ' + f.fecha : ''}${f.canonica ? ' · canónica' : ''}`);
  const out = opts.out || path.join(path.dirname(file), 'menu.md');
  fs.writeFileSync(out, L.join('\n') + '\n', 'utf8');
  console.log('escrito ' + out + ` (${r.items} items)`);
  process.exit(0);
}

if (cmd === 'js') {
  if (!opts.out) { console.error('falta --out <site/assets/js/menu-data.js>'); process.exit(2); }
  const data = {
    slug: menu.slug, negocio: menu.negocio, moneda: menu.moneda,
    telefonoWhatsApp: menu.telefonoWhatsApp || null, vigencia: menu.vigencia || null,
    operativos: menu.operativos || {},
    categorias: menu.categorias.map(c => ({
      id: c.id, nombre: c.nombre, nota: c.nota || null,
      items: c.items.map(it => ({
        id: it.id, nombre: it.nombre, descripcion: it.descripcion || '', precio: it.precio,
        precios: it.precios || null, porConfirmar: Boolean(it.porConfirmar), nota: it.nota || null,
        foto: it.foto || null, firma: Boolean(it.firma),
      })),
    })),
  };
  fs.mkdirSync(path.dirname(opts.out), { recursive: true });
  const body = `/* Generado por spec-landings menu.mjs desde menu.json. No editar a mano. */\n` +
    `(function (d) { function f(o) { if (o && typeof o === 'object') { Object.values(o).forEach(f); Object.freeze(o); } return o; } window.SPEC_MENU = f(d); })(${JSON.stringify(data)});\n`;
  fs.writeFileSync(opts.out, body, 'utf8');
  console.log('escrito ' + opts.out + ` (${r.items} items)`);
  process.exit(0);
}

console.error('Comandos: validate | md | js | stats');
process.exit(1);
