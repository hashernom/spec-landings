/*!
 * Spec Landings · motor común v1
 * Comportamiento compartido de todas las landings: canasta, mensaje de WhatsApp editable,
 * enlaces wa.me, buscador y filtros del catálogo, persistencia entre landing y catálogo.
 * NO trae estilos ni crea markup propio: todo lo visual es del negocio. Se conecta por
 * atributos data-* (ver README.md). Vanilla, sin dependencias, ~8 KB.
 */
(function () {
  'use strict';

  var cfg = null;
  var lines = [];        // [{ id, variante, cantidad }]
  var dirty = false;     // el usuario editó el mensaje a mano
  var index = {};        // id -> item del menú
  var root = document;

  // ---------- utilidades
  function $all(sel, ctx) { return Array.prototype.slice.call((ctx || root).querySelectorAll(sel)); }
  function norm(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9ñ ]+/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function format(n) {
    if (n == null || isNaN(n)) return '';
    return '$' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }
  function store(op, value) {
    try {
      if (op === 'get') return JSON.parse(window.localStorage.getItem(cfg.storageKey) || '[]');
      window.localStorage.setItem(cfg.storageKey, JSON.stringify(value));
    } catch (e) { /* modo privado / bloqueado: la canasta vive solo en memoria */ }
    return [];
  }
  function tpl(str, vars) {
    return String(str || '').replace(/\{(\w+)\}/g, function (_, k) { return vars[k] != null ? vars[k] : ''; });
  }

  // ---------- items y precios
  function itemOf(id, el) {
    if (index[id]) return index[id];
    // fallback sin menú: atributos del botón (data-nombre, data-precio)
    var src = el || root.querySelector('[data-add="' + cssEsc(id) + '"]');
    if (!src) return null;
    var p = src.getAttribute('data-precio');
    return { id: id, nombre: src.getAttribute('data-nombre') || id, precio: p ? Number(p) : null, precios: null };
  }
  function cssEsc(s) { return String(s).replace(/["\\]/g, '\\$&'); }
  function unitPrice(item, variante) {
    if (!item) return null;
    if (variante && item.precios) {
      for (var i = 0; i < item.precios.length; i++) if (item.precios[i].etiqueta === variante) return item.precios[i].precio;
    }
    return item.precio;
  }
  function find(id, variante) {
    for (var i = 0; i < lines.length; i++) if (lines[i].id === id && (lines[i].variante || null) === (variante || null)) return lines[i];
    return null;
  }

  // ---------- estado
  function summary() {
    var total = 0, count = 0, incompleto = false;
    var detail = lines.map(function (l) {
      var it = itemOf(l.id);
      var unit = unitPrice(it, l.variante);
      var sub = unit == null ? null : unit * l.cantidad;
      if (sub == null) incompleto = true; else total += sub;
      count += l.cantidad;
      return { id: l.id, nombre: it ? it.nombre : l.id, variante: l.variante || null, cantidad: l.cantidad, precio: unit, subtotal: sub };
    });
    return { lines: detail, total: total, count: count, incompleto: incompleto };
  }
  function message() {
    var s = summary();
    if (!s.count) return tpl(cfg.vacio, { negocio: cfg.negocio });
    var out = [tpl(cfg.saludo, { negocio: cfg.negocio })];
    s.lines.forEach(function (l) {
      out.push(cfg.formatoLinea
        ? cfg.formatoLinea(l, format)
        : '• ' + l.cantidad + ' × ' + l.nombre + (l.variante ? ' (' + l.variante + ')' : '') +
          (l.subtotal != null ? ' — ' + format(l.subtotal) : ' — precio por confirmar'));
    });
    out.push((s.incompleto ? 'Total aproximado (sin los ítems por confirmar): ' : 'Total aproximado: ') + format(s.total));
    if (cfg.cierre) out.push(tpl(cfg.cierre, { negocio: cfg.negocio }));
    return out.join('\n');
  }
  function waUrl(text) {
    return 'https://wa.me/' + cfg.telefono + (text ? '?text=' + encodeURIComponent(text) : '');
  }

  function add(id, n, variante, el) {
    n = n == null ? 1 : n;
    var it = itemOf(id, el);
    if (!it) { if (window.console) console.warn('[motor] item desconocido: ' + id); return; }
    if (it.precios && it.precios.length && !variante) variante = it.precios[0].etiqueta;
    var l = find(id, variante);
    if (!l) { if (n <= 0) return; l = { id: id, variante: variante || null, cantidad: 0 }; lines.push(l); }
    l.cantidad += n;
    if (l.cantidad <= 0) lines.splice(lines.indexOf(l), 1);
    changed();
  }
  function remove(id, variante) {
    var l = find(id, variante);
    if (l) { lines.splice(lines.indexOf(l), 1); changed(); }
  }
  function clear() { lines = []; changed(); }

  function changed() {
    dirty = false; // el pedido cambió: el mensaje se regenera
    store('set', lines);
    render();
    try { document.dispatchEvent(new CustomEvent('motor:change', { detail: summary() })); } catch (e) { /* IE */ }
  }

  // ---------- render (solo texto/atributos sobre el markup del negocio)
  function render() {
    var s = summary();
    $all('[data-cart-count]').forEach(function (el) { el.textContent = s.count; });
    $all('[data-cart-total]').forEach(function (el) { el.textContent = format(s.total); });
    $all('[data-cart-empty]').forEach(function (el) { el.hidden = s.count > 0; });
    $all('[data-cart-filled]').forEach(function (el) { el.hidden = s.count === 0; });
    $all('[data-qty-of]').forEach(function (el) {
      var id = el.getAttribute('data-qty-of'), q = 0;
      lines.forEach(function (l) { if (l.id === id) q += l.cantidad; });
      el.textContent = q;
      el.setAttribute('data-qty', q);
    });
    $all('[data-add]').forEach(function (el) {
      var id = el.getAttribute('data-add'), q = 0;
      lines.forEach(function (l) { if (l.id === id) q += l.cantidad; });
      el.setAttribute('data-in-cart', q > 0 ? 'true' : 'false');
    });
    $all('[data-cart-list]').forEach(function (list) {
      var t = list.querySelector('template[data-cart-line]') || root.querySelector('template[data-cart-line]');
      $all('[data-line]', list).forEach(function (n) { n.remove(); });
      if (!t) return;
      s.lines.forEach(function (l) {
        var frag = t.content.cloneNode(true);
        var node = frag.firstElementChild;
        if (!node) return;
        node.setAttribute('data-line', l.id);
        if (l.variante) node.setAttribute('data-line-variante', l.variante);
        $all('[data-field]', node).forEach(function (f) {
          var k = f.getAttribute('data-field');
          var v = k === 'precio' ? format(l.precio) : k === 'subtotal' ? (l.subtotal == null ? 'por confirmar' : format(l.subtotal)) : l[k];
          f.textContent = v == null ? '' : v;
        });
        list.appendChild(node);
      });
    });
    var msg = message();
    $all('[data-wa-message]').forEach(function (ta) {
      if (!dirty) { if ('value' in ta) ta.value = msg; else ta.textContent = msg; }
    });
    syncSend();
  }
  function currentText() {
    var ta = root.querySelector('[data-wa-message]');
    if (ta) return 'value' in ta ? ta.value : ta.textContent;
    return message();
  }
  function syncSend() {
    var text = currentText();
    $all('[data-wa-send]').forEach(function (el) {
      if (el.tagName === 'A') {
        el.href = waUrl(text);
        el.target = el.target || '_blank';
        el.rel = 'noopener';
      }
      el.setAttribute('aria-disabled', summary().count ? 'false' : 'true');
    });
  }

  // ---------- catálogo: búsqueda y filtros
  var filtro = 'todos';
  function applyFilter() {
    var q = norm((root.querySelector('[data-search]') || {}).value || '');
    var visibles = 0;
    var porCat = {};
    $all('[data-item]').forEach(function (el) {
      var cat = el.getAttribute('data-cat') || '';
      var hay = el.getAttribute('data-search-text');
      if (hay == null) { hay = norm(el.textContent); el.setAttribute('data-search-text', hay); }
      var ok = (filtro === 'todos' || cat === filtro) && (!q || hay.indexOf(q) !== -1);
      el.hidden = !ok;
      if (ok) { visibles++; porCat[cat] = (porCat[cat] || 0) + 1; }
    });
    $all('[data-cat-section]').forEach(function (sec) { sec.hidden = !porCat[sec.getAttribute('data-cat-section')]; });
    $all('[data-empty-search]').forEach(function (el) { el.hidden = visibles > 0; });
    $all('[data-result-count]').forEach(function (el) { el.textContent = visibles; });
    $all('[data-filter]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-filter') === filtro ? 'true' : 'false'); });
  }
  function setFilter(cat) { filtro = cat || 'todos'; applyFilter(); }

  // ---------- eventos (delegados: sirven para markup que el negocio agregue después)
  function onClick(e) {
    var t = e.target.closest ? e.target : e.target.parentElement;
    if (!t || !t.closest) return;
    var el;
    if ((el = t.closest('[data-add]'))) { e.preventDefault(); add(el.getAttribute('data-add'), 1, el.getAttribute('data-variante'), el); return; }
    if ((el = t.closest('[data-inc]'))) { e.preventDefault(); add(el.getAttribute('data-inc'), 1, el.getAttribute('data-variante')); return; }
    if ((el = t.closest('[data-dec]'))) { e.preventDefault(); add(el.getAttribute('data-dec'), -1, el.getAttribute('data-variante')); return; }
    if ((el = t.closest('[data-remove]'))) { e.preventDefault(); remove(el.getAttribute('data-remove'), el.getAttribute('data-variante')); return; }
    var line = t.closest('[data-line]');
    if (line) {
      var id = line.getAttribute('data-line'), v = line.getAttribute('data-line-variante');
      if (t.closest('[data-line-inc]')) { e.preventDefault(); add(id, 1, v); return; }
      if (t.closest('[data-line-dec]')) { e.preventDefault(); add(id, -1, v); return; }
      if (t.closest('[data-line-remove]')) { e.preventDefault(); remove(id, v); return; }
    }
    if ((el = t.closest('[data-cart-clear]'))) { e.preventDefault(); clear(); return; }
    if ((el = t.closest('[data-wa-reset]'))) { e.preventDefault(); dirty = false; render(); return; }
    if ((el = t.closest('[data-filter]'))) { e.preventDefault(); setFilter(el.getAttribute('data-filter')); return; }
    if ((el = t.closest('[data-wa-send]')) && el.tagName !== 'A') {
      e.preventDefault();
      if (!summary().count && !dirty) return;
      window.open(waUrl(currentText()), '_blank', 'noopener');
    }
  }
  function onInput(e) {
    var t = e.target;
    if (t.matches && t.matches('[data-wa-message]')) { dirty = true; syncSend(); }
    if (t.matches && t.matches('[data-search]')) applyFilter();
  }

  // ---------- init
  function init(options) {
    options = options || {};
    var menu = options.menu || window.SPEC_MENU || null;
    index = {};
    if (menu && menu.categorias) menu.categorias.forEach(function (c) { (c.items || []).forEach(function (it) { index[it.id] = it; }); });
    root = options.root || document;
    cfg = {
      telefono: String(options.telefono || (menu && menu.telefonoWhatsApp) || '').replace(/\D/g, ''),
      negocio: options.negocio || (menu && menu.negocio) || '',
      saludo: options.saludo || 'Hola {negocio}, quiero hacer este pedido:',
      cierre: options.cierre == null ? '¿Me confirman disponibilidad y el total? Gracias.' : options.cierre,
      vacio: options.vacio || 'Hola {negocio}, quiero hacer un pedido.',
      formatoLinea: options.formatoLinea || null,
      storageKey: options.storageKey || ('spec-cart-' + ((menu && menu.slug) || location.pathname)),
    };
    if (!cfg.telefono && window.console) console.warn('[motor] sin teléfono de WhatsApp');
    lines = store('get').filter(function (l) { return l && l.id && l.cantidad > 0 && itemOf(l.id); });
    // enlaces directos (reservar, preguntar): data-wa-direct + data-wa-text opcional
    $all('[data-wa-direct]').forEach(function (a) {
      a.href = waUrl(tpl(a.getAttribute('data-wa-text') || '', { negocio: cfg.negocio }));
      a.rel = 'noopener';
      if (!a.target) a.target = '_blank';
    });
    $all('[data-cart-count]').forEach(function (el) { if (!el.hasAttribute('aria-live')) el.setAttribute('aria-live', 'polite'); });
    if (!init.bound) {
      document.addEventListener('click', onClick);
      document.addEventListener('input', onInput);
      window.addEventListener('storage', function (e) { if (cfg && e.key === cfg.storageKey) { lines = store('get'); dirty = false; render(); } });
      init.bound = true;
    }
    var m = /filtro=([a-z0-9-]+)/.exec(location.hash);
    if (root.querySelector('[data-item]')) setFilter(m ? m[1] : 'todos');
    render();
    return api;
  }

  var api = {
    init: init,
    add: function (id, n, variante) { add(id, n, variante); },
    remove: remove,
    clear: clear,
    cart: summary,
    message: message,
    waUrl: function (text) { return waUrl(text == null ? currentText() : text); },
    format: format,
    setFilter: setFilter,
    version: '1',
  };
  window.Motor = api;
})();
