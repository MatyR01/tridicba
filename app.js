const WHATSAPP = '5493516792298';
const VERSION = '27'; // subir este número cuando cambies app.js/styles.css para evitar caché en celulares
const OCULTAR_NAVIDAD = true; // cambiar a false en temporada navideña para volver a mostrar Navidad
const SHEET_CSV = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vSmKznroV7Qwc-5o8PSI3NuwoEqobCMULWFNAIIbA9H2kK5cVBe-rRACgN9gxvpTs2Yood3WPG3tYq5/pub?gid=1643898164&single=true&output=csv';
const VENTAS_WEBHOOK = 'https://script.google.com/macros/s/AKfycbxcIL1eg8_4czHr46AqTrJu8tJ0LgZIQ1W3C7UvBt-lYgtPLwHL_ruWs6pGovY61tDbMg/exec';
const IMG_DEFAULT = 'Fotos/placeholder.svg';
const DESC_DEFAULT = 'Consultanos por medidas, colores y personalización.';

// Fotos: las genera optimizar_fotos.py en public/fotos y las lista en el manifiesto.
const MANIFEST_URL = 'src/data/fotos-manifest.json';
const FOTOS_BASE = 'public'; // el manifiesto guarda rutas "/fotos/..."; en el sitio viven en public/fotos/...
const urlFoto = (u) => (String(u).startsWith('/fotos/') ? FOTOS_BASE + u + '?v=' + VERSION : u);
let manifest = []; // [{ id, nombre, categoria, grupo?, fotos: ['/fotos/...'] }]

// Orden de los botones de categoría (temporada Reyes: Juguetes y Juegos primero; "Otros" siempre última)
const ORDEN_CATEGORIAS = ['Juguetes, Figuras y Coleccionables', 'Juegos de Mesa y Sensoriales', 'Educacion', 'Llaveros y Souvenirs', 'Hogar, Jarras y Vasos', 'Fechas Especiales'];
const esNavidad = (nombre, grupo = '') => norm(grupo) === 'navidad' || /navide|arbolito|pesebre|pecebre|papa noel|jengibre|muneco de nieve/.test(norm(nombre));
const prioCategoria = (c) => (c === 'Juguetes, Figuras y Coleccionables' ? 0 : c === 'Juegos de Mesa y Sensoriales' ? 1 : 2);
// Categoría automática según palabras del nombre (solo si no hay foto en el manifiesto ni columna "categoria" en la planilla). Se evalúa en orden.
const CATEGORIAS_AUTO = [
  ['Llaveros y Souvenirs', ['llavero', 'souvenir']],
  ['Hogar, Jarras y Vasos', ['jarra', 'chopp', 'vaso', 'taza', 'maceta', 'cuadro', 'lampara', 'calendario', 'portarretrato', 'sahumerio', 'organizador', 'cable']],
  ['Fechas Especiales', ['navide', 'mundial', 'copa del mundo', 'halloween', 'pascua', 'dia del', 'reyes']],
  ['Educacion', ['fraccion', 'tabla pitagorica', 'acentua', 'angulo', 'educativ', 'didactic', 'escuela']],
  ['Juegos de Mesa y Sensoriales', ['juego', 'abalone', 'ajedrez', 'tetratower', 'en linea', 'damas', 'tateti', 'ta te ti', 'domino', 'rush hour', 'laberinto', 'puzzle', 'rompecabeza', 'yoyo', 'fidget', 'sensorial', 'clicker', 'memoria', 'senku']],
  ['Juguetes, Figuras y Coleccionables', ['dummy', 'chimuelo', 'figura', 'dinosaurio', 'katana', 'espada', 'minecraft', 'muneco', 'estatua', 'busto', 'pokemon', 'juguete']],
];
function categoriaAuto(nombre) {
  const n = norm(nombre);
  const hit = CATEGORIAS_AUTO.find(([, palabras]) => palabras.some((w) => n.includes(w)));
  return hit ? hit[0] : '';
}
let productos = [];
let categoria = 'Todos';
let texto = '';

const $ = (id) => document.getElementById(id);
const precioFmt = (n) => (n === null || n === undefined || n === '' || !Number.isFinite(Number(n)) ? 'Consultar precio' : '$' + Number(n).toLocaleString('es-AR'));
const portada = (p) => urlFoto(p.fotos[0] || IMG_DEFAULT);
const sel = {};
const opcion = (p) => (p.opciones && p.opciones.length ? p.opciones[sel[p.id] || 0] : null);
const precioDe = (p) => (opcion(p) ? opcion(p).precio : p.precio);
const medidaDe = (p) => (opcion(p) ? opcion(p).etiqueta : p.medidas);
const BTN_ON = 'bg-indigo-600 border-indigo-600 text-white shadow-sm';
const BTN_OFF = 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-indigo-400';
const selectHtml = (p) => !p.opciones ? '' : `<div class="no-print space-y-1.5">
  <span class="block text-xs font-medium text-slate-500 dark:text-slate-400">${esc(p.etiquetaOpciones || 'Elegí medida')}</span>
  <div class="flex flex-wrap gap-1.5" role="group" aria-label="${esc(p.etiquetaOpciones || 'Elegí medida')}">
    ${p.opciones.map((o, i) => {
      const act = i === (sel[p.id] || 0);
      return `<button type="button" data-op-id="${p.id}" data-op-i="${i}" aria-pressed="${act}"
        class="px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${act ? BTN_ON : BTN_OFF}">${esc(o.etiqueta)}</button>`;
    }).join('')}
  </div>
</div>`;
const waLink = (p) => {
  const pr = precioDe(p);
  const prTxt = pr !== null && pr !== undefined && Number.isFinite(Number(pr)) ? ` - ${precioFmt(pr)}` : '';
  const med = medidaDe(p);
  const medTxt = med ? (p.prefijoMedida === '' ? ` (${med})` : ` (medidas: ${med})`) : '';
  return `https://wa.me/${WHATSAPP}?text=` +
    encodeURIComponent(`Hola! Quisiera consultar por "${p.nombre}"${medTxt}${prTxt}. ¿Está disponible?`);
};
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const icons = () => window.lucide && lucide.createIcons();
const alPlaceholder = "this.onerror=null;this.src='" + IMG_DEFAULT + "'";

function renderFiltros() {
  const presentes = [...new Set(productos.map((p) => p.categoria))];
  const rank = (c) => (c === 'Otros' ? 999 : ORDEN_CATEGORIAS.indexOf(c) === -1 ? 500 : ORDEN_CATEGORIAS.indexOf(c));
  const cats = ['Todos', ...presentes.sort((a, b) => rank(a) - rank(b))];
  $('filtros').innerHTML = cats.map((c) => {
    const act = c === categoria;
    return `<button type="button" data-cat="${esc(c)}" class="shrink-0 px-4 py-2 rounded-full text-sm font-medium border transition ${
      act ? 'bg-indigo-600 border-indigo-600 text-white'
          : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 hover:border-indigo-400'}">${esc(c)}</button>`;
  }).join('');
  const cont = $('filtros');
  const actBtn = [...cont.children].find((el) => el.dataset.cat === categoria);
  if (actBtn) cont.scrollLeft = Math.max(0, actBtn.offsetLeft - cont.clientWidth / 2 + actBtn.offsetWidth / 2);
}

function irAlInicioCatalogo() {
  const zona = $('zona-catalogo');
  const navH = ($('navbar') && $('navbar').offsetHeight) || 64;
  const top = zona ? Math.max(0, zona.offsetTop - navH) : 0;
  if (window.scrollY > top) window.scrollTo({ top, behavior: 'smooth' });
}

function renderGrilla() {
  const q = norm(texto.trim());
  const lista = productos
    .filter((p) => (categoria === 'Todos' || p.categoria === categoria) && norm(p.nombre).includes(q))
    .sort((a, b) => (Number(b.destacado) - Number(a.destacado)) || (prioCategoria(a.categoria) - prioCategoria(b.categoria)));
  $('contador').textContent = `${lista.length} producto${lista.length === 1 ? '' : 's'}`;
  $('vacio').classList.toggle('hidden', lista.length > 0);
  $('grilla').innerHTML = lista.map((p) => `
    <article data-card="${p.id}" class="card bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
      <button type="button" data-id="${p.id}" class="relative block aspect-[4/3] bg-slate-100 dark:bg-slate-800 overflow-hidden group" aria-label="Ver ${esc(p.nombre)}">
        <img src="${esc(portada(p))}" alt="${esc(p.nombre)}" loading="lazy" onerror="${alPlaceholder}" class="w-full h-full object-cover group-hover:scale-105 transition duration-300">
        ${p.destacado ? '<span class="absolute top-2 left-2 px-2 py-1 text-xs font-bold rounded-full bg-amber-400 text-amber-950">★ Destacado</span>' : ''}
        ${p.fotos.length > 1 ? `<span class="no-print absolute bottom-2 right-2 inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-full bg-black/70 text-white backdrop-blur-sm"><i data-lucide="images" class="w-3.5 h-3.5"></i>${p.fotos.length} fotos</span>` : ''}
      </button>
      <div class="p-4 flex flex-col gap-2 flex-1">
        <span class="text-xs font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">${esc(p.categoria)}</span>
        <h3 class="font-bold text-lg leading-snug">${esc(p.nombre)}</h3>
        <div class="flex flex-wrap gap-2 text-xs">
          ${p.material ? `<span class="px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-200">${esc(p.material)}</span>` : ''}
          ${medidaDe(p) ? `<span class="px-2.5 py-1 rounded-full bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200"><span class="chip-medida">${esc(medidaDe(p))}</span></span>` : ''}
        </div>
        ${selectHtml(p)}
        <p class="desc text-sm text-slate-600 dark:text-slate-400 line-clamp-2">${esc(p.descripcion)}</p>
        <div class="mt-auto pt-2">
          <p class="precio text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 mb-3">${precioFmt(precioDe(p))}</p>
          <div class="no-print flex gap-2">
            <button type="button" data-add="${p.id}" class="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm transition">
              <i data-lucide="shopping-bag" class="w-4 h-4"></i> <span>Agregar</span>
            </button>
            <a data-wa href="${waLink(p)}" target="_blank" rel="noopener" aria-label="Consultar ${esc(p.nombre)} por WhatsApp"
              class="shrink-0 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-green-600 hover:bg-green-700 text-white font-semibold text-sm transition">
              <i data-lucide="message-circle" class="w-4 h-4"></i>
            </a>
          </div>
        </div>
      </div>
    </article>`).join('');
  icons();
  renderCarrito();
}

// ===== Galería del modal =====
const galeria = { fotos: [], i: 0 };

function mostrarFoto(i) {
  const n = galeria.fotos.length;
  if (!n) return;
  galeria.i = ((i % n) + n) % n;
  $('m-img').src = urlFoto(galeria.fotos[galeria.i]);
  $('g-count').textContent = `${galeria.i + 1} / ${n}`;
  document.querySelectorAll('#g-thumbs [data-thumb]').forEach((b) => {
    const activa = Number(b.dataset.thumb) === galeria.i;
    b.classList.toggle('ring-2', activa);
    b.classList.toggle('ring-indigo-500', activa);
    b.classList.toggle('opacity-60', !activa);
    if (activa) b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
  if (n > 1) new Image().src = urlFoto(galeria.fotos[(galeria.i + 1) % n]); // precarga la siguiente
}

function armarGaleria(p) {
  galeria.fotos = p.fotos.length ? p.fotos : [IMG_DEFAULT];
  const varias = galeria.fotos.length > 1;
  ['g-prev', 'g-next', 'g-count', 'g-thumbs'].forEach((id) => $(id).classList.toggle('hidden', !varias));
  $('g-thumbs').innerHTML = varias ? galeria.fotos.map((f, i) =>
    `<button type="button" data-thumb="${i}" aria-label="Ver foto ${i + 1}" class="shrink-0 w-16 h-16 rounded-lg overflow-hidden bg-slate-200 dark:bg-slate-700 transition">
      <img src="${esc(urlFoto(f))}" alt="" loading="lazy" onerror="${alPlaceholder}" class="w-full h-full object-cover"></button>`).join('') : '';
  $('m-img').alt = p.nombre;
  mostrarFoto(0);
}

function abrirModal(id) {
  const p = productos.find((x) => x.id === id);
  if (!p) return;
  armarGaleria(p);
  $('m-cat').textContent = p.categoria;
  $('m-nombre').textContent = p.nombre;
  $('m-material').textContent = 'Material: ' + p.material;
  $('m-material').classList.toggle('hidden', !p.material);
  $('m-desc').textContent = p.descripcion;
  $('m-sel').innerHTML = selectHtml(p);
  modalId = id;
  modalQty = 1;
  $('m-qty').textContent = '1';
  refrescarModal(p);
  $('modal').classList.remove('hidden');
  document.body.classList.add('overflow-hidden');
  $('modal').scrollTop = 0;
}
let modalId = null;
let modalQty = 1;
function refrescarModal(p) {
  $('m-precio').textContent = precioFmt(precioDe(p));
  $('m-medidas').textContent = (p.prefijoMedida === '' ? '' : 'Medidas: ') + medidaDe(p);
  $('m-medidas').classList.toggle('hidden', !medidaDe(p));
  $('m-wa').href = waLink(p);
}
function cambiarOpcion(id, i) {
  sel[id] = Number(i);
  const p = productos.find((x) => x.id === id);
  if (!p) return;
  const card = document.querySelector(`[data-card="${id}"]`);
  if (card) {
    const chip = card.querySelector('.chip-medida');
    if (chip) chip.textContent = medidaDe(p);
    card.querySelector('.precio').textContent = precioFmt(precioDe(p));
    card.querySelector('[data-wa]').href = waLink(p);
  }
  document.querySelectorAll(`[data-op-id="${id}"]`).forEach((b) => {
    const act = Number(b.dataset.opI) === sel[id];
    b.setAttribute('aria-pressed', String(act));
    b.className = `px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${act ? BTN_ON : BTN_OFF}`;
  });
  if (modalId === id) refrescarModal(p);
}
function cerrarModal() {
  modalId = null;
  $('modal').classList.add('hidden');
  if ($('carrito-drawer').classList.contains('hidden')) document.body.classList.remove('overflow-hidden');
}

// ===== Carrito de pedido por WhatsApp =====
let carrito = [];
try { carrito = JSON.parse(localStorage.getItem('tridi-carrito') || '[]') || []; } catch (e) { carrito = []; }
const guardarCarrito = () => { try { localStorage.setItem('tridi-carrito', JSON.stringify(carrito)); } catch (e) {} };

function agregarAlCarrito(id, cant = 1, btnEl = null) {
  const p = productos.find((x) => x.id === id);
  if (!p) return;
  const op = opcion(p) ? opcion(p).etiqueta : '';
  const key = `${p.id}|${op}`;
  const precio = precioDe(p);
  const existente = carrito.find((x) => x.key === key);
  if (existente) {
    existente.cant += cant;
    existente.precio = precio;
  } else {
    carrito.push({ key, id: p.id, nombre: p.nombre, opcion: op, precio, imagen: portada(p), cant });
  }
  guardarCarrito();
  renderCarrito();
  if (btnEl) {
    const orig = btnEl.innerHTML;
    btnEl.classList.remove('bg-indigo-600', 'hover:bg-indigo-700');
    btnEl.classList.add('bg-emerald-600');
    btnEl.innerHTML = '<span>✓ Agregado</span>';
    setTimeout(() => {
      btnEl.classList.remove('bg-emerald-600');
      btnEl.classList.add('bg-indigo-600', 'hover:bg-indigo-700');
      btnEl.innerHTML = orig;
      icons();
    }, 900);
  }
}

function cambiarCantCarrito(key, delta) {
  const item = carrito.find((x) => x.key === key);
  if (!item) return;
  item.cant += delta;
  if (item.cant <= 0) carrito = carrito.filter((x) => x.key !== key);
  guardarCarrito();
  renderCarrito();
}

function vaciarCarrito() {
  carrito = [];
  guardarCarrito();
  renderCarrito();
}

function waLinkCarrito() {
  let total = 0, hayConsultar = false;
  const lineas = carrito.map((it) => {
    const etq = it.opcion ? ` (${it.opcion})` : '';
    const tienePrecio = it.precio !== null && it.precio !== undefined && Number.isFinite(Number(it.precio));
    if (tienePrecio) {
      const sub = Number(it.precio) * it.cant;
      total += sub;
      return `• ${it.cant}x ${it.nombre}${etq} — ${precioFmt(sub)}`;
    }
    hayConsultar = true;
    return `• ${it.cant}x ${it.nombre}${etq} — A consultar`;
  });
  const pieTotal = total > 0 ? `\n\nTotal estimado: ${precioFmt(total)}${hayConsultar ? ' (+ artículos a consultar)' : ''}` : '';
  const msg = `Hola Tridi! Quiero hacer el siguiente pedido:\n\n${lineas.join('\n')}${pieTotal}\n\n¿Cómo coordinamos el pago y la entrega?`;
  return `https://wa.me/${WHATSAPP}?text=` + encodeURIComponent(msg);
}

function renderCarrito() {
  const totalCant = carrito.reduce((acc, it) => acc + it.cant, 0);
  const totalPesos = carrito.reduce((acc, it) => acc + (Number.isFinite(Number(it.precio)) && it.precio !== null ? Number(it.precio) * it.cant : 0), 0);
  const hayConsultar = carrito.some((it) => it.precio === null || it.precio === undefined || !Number.isFinite(Number(it.precio)));

  $('badge-top').textContent = String(totalCant);
  $('badge-top').classList.toggle('hidden', totalCant === 0);
  $('badge-fab').textContent = String(totalCant);
  $('fab-texto').textContent = totalPesos > 0 ? precioFmt(totalPesos) : 'Mi pedido';
  $('btn-carrito-fab').classList.toggle('hidden', totalCant === 0);
  $('btn-carrito-fab').classList.toggle('inline-flex', totalCant > 0);

  const vacio = carrito.length === 0;
  $('carrito-vacio').classList.toggle('hidden', !vacio);
  $('carrito-lista').classList.toggle('hidden', vacio);
  $('carrito-pie').classList.toggle('hidden', vacio);
  if (vacio) return;

  $('carrito-lista').innerHTML = carrito.map((it) => {
    const tienePrecio = it.precio !== null && it.precio !== undefined && Number.isFinite(Number(it.precio));
    const sub = tienePrecio ? precioFmt(Number(it.precio) * it.cant) : 'Consultar';
    return `<div class="flex gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
      <img src="${esc(it.imagen || IMG_DEFAULT)}" alt="" onerror="${alPlaceholder}" class="w-16 h-16 rounded-xl object-cover shrink-0 bg-slate-200 dark:bg-slate-700">
      <div class="flex-1 min-w-0">
        <p class="font-bold text-sm leading-snug truncate">${esc(it.nombre)}</p>
        ${it.opcion ? `<p class="text-xs text-indigo-600 dark:text-indigo-400 font-medium">${esc(it.opcion)}</p>` : ''}
        <p class="text-sm font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5">${sub}</p>
        <div class="mt-2 flex items-center justify-between">
          <div class="inline-flex items-center rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm">
            <button type="button" data-c-dec="${esc(it.key)}" aria-label="Quitar uno" class="px-2.5 py-0.5 font-bold hover:text-indigo-600">−</button>
            <span class="px-2 font-bold">${it.cant}</span>
            <button type="button" data-c-inc="${esc(it.key)}" aria-label="Sumar uno" class="px-2.5 py-0.5 font-bold hover:text-indigo-600">+</button>
          </div>
          <button type="button" data-c-del="${esc(it.key)}" aria-label="Eliminar ${esc(it.nombre)}" class="p-1.5 text-slate-400 hover:text-red-500">
            <i data-lucide="trash-2" class="w-4 h-4"></i>
          </button>
        </div>
      </div>
    </div>`;
  }).join('');

  $('carrito-total').textContent = totalPesos > 0 ? precioFmt(totalPesos) : 'A consultar';
  $('carrito-nota').classList.toggle('hidden', !hayConsultar);
  $('carrito-wa').href = waLinkCarrito();
  icons();
}

function abrirCarrito() {
  renderCarrito();
  $('carrito-drawer').classList.remove('hidden');
  document.body.classList.add('overflow-hidden');
}
function cerrarCarrito() {
  $('carrito-drawer').classList.add('hidden');
  if (modalId === null) document.body.classList.remove('overflow-hidden');
}

// ===== Registro automático de pedidos web en Google Sheets =====
function registrarVenta(datos) {
  if (!VENTAS_WEBHOOK) return;
  try {
    fetch(VENTAS_WEBHOOK, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ canal: 'Web', pago: 'Transferencia', ...datos }),
      keepalive: true,
    }).catch(() => {});
  } catch (e) {}
}

function registrarProductoDirecto(p, cant = 1, origen = 'Catálogo web') {
  if (!p) return;
  const op = opcion(p) ? ` (${opcion(p).etiqueta})` : '';
  const pr = precioDe(p);
  const total = pr !== null && pr !== undefined && Number.isFinite(Number(pr)) ? Number(pr) * cant : '';
  registrarVenta({
    productos: `${cant}x ${p.nombre}${op}`,
    cantidad: cant,
    total,
    notas: origen,
  });
}

// ===== Navegación (menú móvil + sección activa) =====
function initNavegacion() {
  const menu = $('menu-movil'), btn = $('btn-menu');
  const setMenu = (abierto) => {
    menu.classList.toggle('hidden', !abierto);
    btn.setAttribute('aria-expanded', String(abierto));
    $('ico-menu').classList.toggle('hidden', abierto);
    $('ico-cerrar-menu').classList.toggle('hidden', !abierto);
  };
  btn.addEventListener('click', () => setMenu(menu.classList.contains('hidden')));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });

  const ids = ['inicio', 'catalogo', 'personalizado', 'nosotros', 'faq'];
  const marcar = (id) => document.querySelectorAll('[data-nav]').forEach((a) => a.classList.toggle('activo', a.dataset.nav === id));
  const onScroll = () => {
    const y = window.scrollY + 140;
    let actual = 'inicio';
    for (const id of ids) { const el = document.getElementById(id); if (el && el.offsetTop <= y) actual = id; }
    if (window.innerHeight + window.scrollY >= document.body.scrollHeight - 4) actual = 'faq';
    marcar(actual);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

// ===== Formulario de pedido personalizado -> WhatsApp =====
function initFormPersonalizado() {
  $('form-personalizado').addEventListener('submit', (e) => {
    e.preventDefault();
    const idea = $('p-idea').value.trim();
    if (!idea) return;
    const lineas = [`Hola Tridi! Quiero pedir un presupuesto personalizado:`, '', `• Qué quiero: ${idea}`];
    if ($('p-medida').value.trim()) lineas.push(`• Medida aprox.: ${$('p-medida').value.trim()}`);
    lineas.push(`• Cantidad: ${$('p-cant').value || 1}`);
    if ($('p-color').value.trim()) lineas.push(`• Color(es): ${$('p-color').value.trim()}`);
    if ($('p-archivo').checked) lineas.push('• Ya tengo el archivo STL/3MF (te lo envío por acá)');
    const notas = [
      $('p-medida').value.trim() ? `Medida: ${$('p-medida').value.trim()}` : '',
      $('p-color').value.trim() ? `Color: ${$('p-color').value.trim()}` : '',
      $('p-archivo').checked ? 'Tiene STL/3MF' : '',
    ].filter(Boolean).join(' · ');
    registrarVenta({
      productos: `Personalizado: ${idea}`,
      cantidad: Number($('p-cant').value) || 1,
      total: '',
      notas: notas || 'Formulario personalizado',
    });
    window.open(`https://wa.me/${WHATSAPP}?text=` + encodeURIComponent(lineas.join('\n')), '_blank', 'noopener');
  });
}

async function init() {
  initNavegacion();
  initFormPersonalizado();
  $('anio').textContent = new Date().getFullYear();
  $('tema').addEventListener('click', () => {
    const dark = document.documentElement.classList.toggle('dark');
    localStorage.setItem('tridi-tema', dark ? 'dark' : 'light');
  });
  $('buscar').addEventListener('input', (e) => { texto = e.target.value; renderGrilla(); irAlInicioCatalogo(); });
  $('filtros').addEventListener('click', (e) => {
    const b = e.target.closest('[data-cat]');
    if (!b) return;
    categoria = b.dataset.cat; renderFiltros(); renderGrilla(); irAlInicioCatalogo();
  });
  $('grilla').addEventListener('click', (e) => {
    const b = e.target.closest('[data-id]');
    if (b) abrirModal(Number(b.dataset.id));
  });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-op-id]');
    if (b) return cambiarOpcion(Number(b.dataset.opId), Number(b.dataset.opI));
    const add = e.target.closest('[data-add]');
    if (add) return agregarAlCarrito(Number(add.dataset.add), 1, add);
    const dec = e.target.closest('[data-c-dec]');
    if (dec) return cambiarCantCarrito(dec.dataset.cDec, -1);
    const inc = e.target.closest('[data-c-inc]');
    if (inc) return cambiarCantCarrito(inc.dataset.cInc, 1);
    const del = e.target.closest('[data-c-del]');
    if (del) return cambiarCantCarrito(del.dataset.cDel, -9999);
    const waCard = e.target.closest('[data-card] [data-wa]');
    if (waCard) {
      const id = Number(waCard.closest('[data-card]').dataset.card);
      registrarProductoDirecto(productos.find((x) => x.id === id), 1, 'Consulta directa desde tarjeta');
    }
  });
  $('m-wa').addEventListener('click', () => {
    if (modalId !== null) registrarProductoDirecto(productos.find((x) => x.id === modalId), modalQty, 'Pedido directo desde detalle');
  });
  $('carrito-wa').addEventListener('click', () => {
    if (!carrito.length) return;
    const totalCant = carrito.reduce((acc, it) => acc + it.cant, 0);
    const totalPesos = carrito.reduce((acc, it) => acc + (Number.isFinite(Number(it.precio)) && it.precio !== null ? Number(it.precio) * it.cant : 0), 0);
    const detalle = carrito.map((it) => `${it.cant}x ${it.nombre}${it.opcion ? ` (${it.opcion})` : ''}`).join(', ');
    registrarVenta({
      productos: detalle,
      cantidad: totalCant,
      total: totalPesos > 0 ? totalPesos : '',
      notas: 'Pedido desde Mi pedido (Web)',
    });
  });
  $('m-qty-dec').addEventListener('click', () => { modalQty = Math.max(1, modalQty - 1); $('m-qty').textContent = String(modalQty); });
  $('m-qty-inc').addEventListener('click', () => { modalQty = Math.min(99, modalQty + 1); $('m-qty').textContent = String(modalQty); });
  $('m-add').addEventListener('click', (e) => { if (modalId !== null) agregarAlCarrito(modalId, modalQty, e.currentTarget); });
  $('btn-carrito-top').addEventListener('click', abrirCarrito);
  $('btn-carrito-fab').addEventListener('click', abrirCarrito);
  $('cerrar-carrito').addEventListener('click', cerrarCarrito);
  $('carrito-vaciar').addEventListener('click', vaciarCarrito);
  $('carrito-drawer').addEventListener('click', (e) => { if (e.target === e.currentTarget) cerrarCarrito(); });
  $('cerrar').addEventListener('click', cerrarModal);
  $('modal').addEventListener('click', (e) => {
    if (e.target === e.currentTarget || e.target.parentElement === e.currentTarget) return cerrarModal();
    if (e.target.closest('#g-prev')) return mostrarFoto(galeria.i - 1);
    if (e.target.closest('#g-next')) return mostrarFoto(galeria.i + 1);
    const th = e.target.closest('[data-thumb]');
    if (th) mostrarFoto(Number(th.dataset.thumb));
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { cerrarModal(); cerrarCarrito(); }
    if (modalId !== null && galeria.fotos.length > 1) {
      if (e.key === 'ArrowLeft') mostrarFoto(galeria.i - 1);
      if (e.key === 'ArrowRight') mostrarFoto(galeria.i + 1);
    }
  });
  // Deslizar con el dedo en celulares
  let x0 = null;
  const wrap = $('g-wrap');
  wrap.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  wrap.addEventListener('touchend', (e) => {
    if (x0 === null || galeria.fotos.length < 2) return;
    const dx = e.changedTouches[0].clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 40) mostrarFoto(galeria.i + (dx < 0 ? 1 : -1));
  }, { passive: true });
  icons();
  renderCarrito();

  try {
    productos = await cargarProductos();
    renderFiltros();
    renderGrilla();
  } catch (err) {
    const el = $('error');
    el.textContent = 'No se pudo cargar el catálogo. Si abriste el archivo con doble clic, usá un servidor local (ej: "python -m http.server") o publicalo en un hosting estático.';
    el.classList.remove('hidden');
  }
}

// ===== Fotos: vincular cada producto con su carpeta (manifiesto) =====
async function cargarManifest() {
  try {
    const r = await fetch(MANIFEST_URL + '?v=' + VERSION, { cache: 'no-cache' });
    if (!r.ok) throw new Error('manifiesto ' + r.status);
    manifest = (await r.json()).productos || [];
  } catch (e) {
    console.warn('Sin manifiesto de fotos, se usan imágenes por defecto:', e);
    manifest = [];
  }
}

const PALABRAS_VACIAS = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'y', 'para', 'con', 'en', 'un', 'una', 'por']);
const ALIAS_PALABRA = { arbolito: 'arbol', arbolitos: 'arbol', calendaio: 'calendario', helicopero: 'helicoptero' };
const palabras = (s) => new Set(norm(s).replace(/[^a-z0-9\s]/g, ' ').split(/\s+/)
  .filter((t) => t && !PALABRAS_VACIAS.has(t) && !/^\d+(cm|mm|ml|gr?|kg)$/.test(t))
  .map((t) => ALIAS_PALABRA[t] || (t.length > 3 && t.endsWith('s') ? t.slice(0, -1) : t))); // jarras = jarra

// 1) "pista" (columna imagen/foto de la planilla) con el nombre o id del manifiesto
// 2) nombre igual; 3) todas las palabras de uno están en el otro (gana el más parecido)
function buscarEnManifest(nombre, pista) {
  if (!manifest.length) return null;
  if (pista) {
    const k = norm(pista).trim();
    const hit = manifest.find((m) => m.id === k || m.id.split('/').pop() === k || norm(m.nombre).trim() === k);
    if (hit) return hit;
  }
  const t = palabras(nombre);
  if (!t.size) return null;
  let mejor = null, score = null;
  for (const m of manifest) {
    const mt = palabras(m.nombre);
    const comunes = [...t].filter((x) => mt.has(x)).length;
    if (!comunes || (comunes !== t.size && comunes !== mt.size)) continue;
    const sc = [comunes, -((mt.size - comunes) + (t.size - comunes))];
    if (!score || sc[0] > score[0] || (sc[0] === score[0] && sc[1] > score[1])) { mejor = m; score = sc; }
  }
  return mejor;
}

function fotosDe(nombre, imagen) {
  const m = buscarEnManifest(nombre, imagen);
  if (m) return { fotos: m.fotos, categoria: m.categoria, grupo: m.grupo || '', manifestId: m.id };
  if (imagen) return { fotos: [/^(https?:|Fotos\/|public\/|\/)/i.test(imagen) ? imagen : 'Fotos/' + imagen], categoria: '', grupo: '', manifestId: null };
  return { fotos: [IMG_DEFAULT], categoria: '', grupo: '', manifestId: null };
}

// Agrega productos del manifiesto de categorías que queremos mostrar aunque todavía no tengan fila en el Sheet (evita duplicados si ya matchearon)
const CATEGORIAS_DESDE_FOTOS = new Set(['Educacion']);
const IDS_DESDE_FOTOS = new Set(['hogar-jarras-y-vasos/organizador-de-cable', 'llaveros-y-souvenirs/llaveros-clicker', 'llaveros-y-souvenirs/llaveros-varios']);
// Agrupa productos que comparten nombre base y solo difieren en su altura/medida final (ej. "Arbolito Pino 9cm", "13cm", "17cm")
function agruparPorMedida(lista) {
  const reMedida = /^(.+?)\s+(\d+(?:[.,]\d+)?)\s*(cm|mm|ml|l)$/i;
  const grupos = new Map();
  const orden = [];
  for (const p of lista) {
    const m = !p.opciones && p.nombre.match(reMedida);
    if (!m) { orden.push({ tipo: 'unico', p }); continue; }
    const base = m[1].trim();
    const num = parseFloat(m[2].replace(',', '.'));
    const unidad = m[3].toLowerCase();
    const clave = norm(base) + '|' + unidad;
    if (!grupos.has(clave)) {
      const g = { base, unidad, items: [] };
      grupos.set(clave, g);
      orden.push({ tipo: 'grupo', g });
    }
    grupos.get(clave).items.push({ p, num, etiqueta: `${m[2].replace('.', ',')} ${unidad}` });
  }
  const res = [];
  for (const item of orden) {
    if (item.tipo === 'unico') { res.push(item.p); continue; }
    const { base, unidad, items } = item.g;
    if (items.length < 2) { res.push(items[0].p); continue; }
    items.sort((a, b) => a.num - b.num);
    const primero = items[0].p;
    res.push({
      ...primero,
      nombre: base,
      medidas: items.map((x) => x.etiqueta).join(' / '),
      etiquetaOpciones: unidad === 'ml' || unidad === 'l' ? 'Elegí capacidad' : 'Elegí altura',
      opciones: items.map((x) => ({ etiqueta: x.etiqueta, precio: x.p.precio })),
      destacado: items.some((x) => x.p.destacado),
    });
  }
  // 2) Agrupar variantes con adicional "+ ..." (ej. "Tetratower" + "Tetratower + Caja")
  const porNombre = new Map();
  res.forEach((p, idx) => porNombre.set(norm(p.nombre).trim(), idx));
  const absorbidos = new Set();
  res.forEach((p, idx) => {
    if (p.opciones) return;
    const m = p.nombre.match(/^(.+?)\s*\+\s*(.+)$/);
    if (!m) return;
    const baseIdx = porNombre.get(norm(m[1]).trim());
    if (baseIdx === undefined || baseIdx === idx || res[baseIdx].opciones) return;
    const baseProd = res[baseIdx];
    const extra = m[2].trim();
    const fotos = [...new Set([...(baseProd.fotos || []), ...(p.fotos || [])].filter((f) => f !== IMG_DEFAULT))];
    res[baseIdx] = {
      ...baseProd,
      fotos: fotos.length ? fotos : [IMG_DEFAULT],
      medidas: `Sin ${extra.toLowerCase()} / + ${extra}`,
      etiquetaOpciones: 'Elegí opción',
      prefijoMedida: '',
      opciones: [
        { etiqueta: `Sin ${extra.toLowerCase()}`, precio: baseProd.precio },
        { etiqueta: `+ ${extra}`, precio: p.precio },
      ],
      destacado: baseProd.destacado || p.destacado,
    };
    absorbidos.add(idx);
  });
  const sinPlus = res.filter((_, idx) => !absorbidos.has(idx));

  // 3) Agrupar variantes entre paréntesis (ej. "Organizador de Cables (pequeño)" + "Organizador de Cables (grande)")
  const gPar = new Map();
  const ordenPar = [];
  for (const p of sinPlus) {
    const m = !p.opciones && p.nombre.match(/^(.+?)\s*\(([^()]+)\)$/);
    if (!m) { ordenPar.push({ tipo: 'unico', p }); continue; }
    const base = m[1].trim();
    const etq = m[2].trim();
    const etqCap = etq.charAt(0).toUpperCase() + etq.slice(1);
    const clave = norm(base);
    if (!gPar.has(clave)) {
      const g = { base, items: [] };
      gPar.set(clave, g);
      ordenPar.push({ tipo: 'grupo', g });
    }
    gPar.get(clave).items.push({ p, etiqueta: etqCap });
  }
  const finalRes = [];
  for (const item of ordenPar) {
    if (item.tipo === 'unico') { finalRes.push(item.p); continue; }
    const { base, items } = item.g;
    if (items.length < 2) { finalRes.push(items[0].p); continue; }
    items.sort((a, b) => (a.p.precio ?? 1e12) - (b.p.precio ?? 1e12));
    const primero = items[0].p;
    const baseRef = (refGlobal || []).find((x) => { const a = palabras(x.nombre), b = palabras(base); return a.size && a.size === b.size && [...a].every((w) => b.has(w)); }) || {};
    finalRes.push({
      ...primero,
      nombre: base,
      descripcion: primero.descripcion !== DESC_DEFAULT ? primero.descripcion : (baseRef.descripcion || DESC_DEFAULT),
      medidas: items.map((x) => x.etiqueta).join(' / '),
      etiquetaOpciones: 'Elegí tamaño',
      prefijoMedida: '',
      opciones: items.map((x) => ({ etiqueta: x.etiqueta, precio: x.p.precio })),
      destacado: items.some((x) => x.p.destacado),
    });
  }
  return finalRes;
}

function completarDesdeManifest(lista, usadosManifest) {
  let nextId = 3000;
  for (const m of manifest) {
    if ((!CATEGORIAS_DESDE_FOTOS.has(m.categoria) && !IDS_DESDE_FOTOS.has(m.id)) || usadosManifest.has(m.id)) continue;
    const base = (refGlobal || []).find((x) => { const a = palabras(x.nombre), b = palabras(m.nombre); return a.size && a.size === b.size && [...a].every((w) => b.has(w)); }) || {};
    lista.push({
      id: nextId++,
      nombre: base.nombre || m.nombre,
      categoria: m.categoria,
      medidas: base.medidas || '',
      material: base.material || '',
      descripcion: base.descripcion || DESC_DEFAULT,
      fotos: m.fotos,
      destacado: false,
      precio: null,
    });
  }
  return lista;
}

// ===== Carga de datos: Google Sheets (CSV) con respaldo en productos.json =====
function parseCSV(texto) {
  const filas = [];
  let fila = [], campo = '', comillas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (comillas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') comillas = false;
      else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === ',') { fila.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && texto[i + 1] === '\n') i++;
      fila.push(campo); campo = ''; filas.push(fila); fila = [];
    } else campo += c;
  }
  if (campo !== '' || fila.length) { fila.push(campo); filas.push(fila); }
  return filas.filter((f) => f.some((x) => x.trim() !== ''));
}

// Formato argentino: "$18.000,00" -> 18000 (punto = miles, coma = decimales)
function parsePrecioAR(s) {
  const txt = String(s || '').trim();
  if (!txt || txt.startsWith('#')) return null;
  const limpio = txt.replace(/[^0-9,.-]/g, '').replace(/\./g, '').replace(',', '.');
  const n = parseFloat(limpio);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function campoDe(h) {
  const k = norm(h).trim();
  if (k.startsWith('nombre')) return 'nombre';
  if (k.startsWith('precio') && !k.includes('reventa')) return 'precio';
  if (k.startsWith('categoria')) return 'categoria';
  if (k.startsWith('medida') || k.startsWith('capacidad')) return 'medidas';
  if (k.startsWith('material')) return 'material';
  if (k.startsWith('descripcion')) return 'descripcion';
  if (k.startsWith('imagen') || k.startsWith('foto')) return 'imagen';
  if (k.startsWith('destacado')) return 'destacado';
  if (k.startsWith('visible')) return 'visible';
  return null;
}
const esSi = (v) => ['si', 'sí', 'true', '1', 'x', 'yes'].includes(norm(String(v || '')).trim());

let refGlobal = [];
async function cargarRespaldo() {
  const r = await fetch('productos.json?v=' + VERSION, { cache: 'no-cache' });
  if (!r.ok) throw new Error('productos.json ' + r.status);
  refGlobal = await r.json();
  return refGlobal;
}

async function cargarDesdeSheet() {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetch(SHEET_CSV + '&t=' + Date.now(), { cache: 'no-store', signal: ctl.signal });
    if (!r.ok) throw new Error('CSV ' + r.status);
    const filas = parseCSV(await r.text());
    if (filas.length < 2) throw new Error('CSV vacío');
    const cols = filas[0].map(campoDe);
    if (!cols.includes('nombre') || !cols.includes('precio')) throw new Error('CSV sin columnas nombre/precio');
    let ref = [];
    try { ref = await cargarRespaldo(); } catch (e) { /* sin datos de referencia */ }
    const out = [];
    const usados = new Set();
    filas.slice(1).forEach((f) => {
      const d = {};
      cols.forEach((c, i) => { if (c && !(c in d)) d[c] = (f[i] || '').trim(); });
      if (!d.nombre || d.nombre.startsWith('#') || norm(d.nombre).startsWith('presupuesto')) return;
      if ('visible' in d && norm(d.visible) === 'no') return;
      const precio = parsePrecioAR(d.precio);
      const n = norm(d.nombre).trim();
      const base = ref.find((x) => norm(x.nombre).trim() === n)
        || ref.find((x) => { const a = palabras(x.nombre), b = palabras(d.nombre); return a.size && a.size === b.size && [...a].every((w) => b.has(w)); })
        || {};
      const fo = fotosDe(d.nombre, d.imagen || base.imagen);
      if (OCULTAR_NAVIDAD && esNavidad(d.nombre, fo.grupo)) return;
      if (fo.manifestId) usados.add(fo.manifestId);
      out.push({
        id: base.id || 1000 + out.length,
        nombre: d.nombre,
        categoria: d.categoria || fo.categoria || base.categoria || categoriaAuto(d.nombre) || 'Otros',
        medidas: d.medidas || base.medidas || '',
        material: d.material || base.material || '',
        descripcion: d.descripcion || base.descripcion || DESC_DEFAULT,
        fotos: fo.fotos,
        destacado: 'destacado' in d ? esSi(d.destacado) : !!base.destacado,
        precio,
      });
    });
    if (!out.length) throw new Error('CSV sin productos válidos');
    return agruparPorMedida(completarDesdeManifest(out, usados));
  } finally { clearTimeout(t); }
}

async function productosDeRespaldo() {
  const lista = await cargarRespaldo();
  const usados = new Set();
  const out = [];
  lista.forEach((p, i) => {
    const fo = fotosDe(p.nombre, p.imagen);
    if (OCULTAR_NAVIDAD && esNavidad(p.nombre, fo.grupo)) return;
    if (fo.manifestId) usados.add(fo.manifestId);
    out.push({
      ...p,
      id: p.id ?? 2000 + i,
      categoria: p.categoria || fo.categoria || categoriaAuto(p.nombre) || 'Otros',
      medidas: p.medidas || '',
      material: p.material || '',
      descripcion: p.descripcion || DESC_DEFAULT,
      fotos: fo.fotos,
      destacado: !!p.destacado,
    });
  });
  return agruparPorMedida(completarDesdeManifest(out, usados));
}

async function cargarProductos() {
  await cargarManifest();
  try { return await cargarDesdeSheet(); }
  catch (e) {
    console.warn('Google Sheets no disponible, uso productos.json:', e);
    return productosDeRespaldo();
  }
}
init();
