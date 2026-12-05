const WHATSAPP = '5493516792298';
const VERSION = '4'; // subir este número cuando cambies app.js/styles.css para evitar caché en celulares
const SHEET_CSV = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vSmKznroV7Qwc-5o8PSI3NuwoEqobCMULWFNAIIbA9H2kK5cVBe-rRACgN9gxvpTs2Yood3WPG3tYq5/pub?gid=1643898164&single=true&output=csv';
const IMG_DEFAULT = 'Fotos/placeholder.svg';
let productos = [];
let categoria = 'Todos';
let texto = '';

const $ = (id) => document.getElementById(id);
const precioFmt = (n) => '$' + Number(n).toLocaleString('es-AR');
const imgSrc = (p) => encodeURI(p.imagen);
const sel = {};
const opcion = (p) => (p.opciones && p.opciones.length ? p.opciones[sel[p.id] || 0] : null);
const precioDe = (p) => (opcion(p) ? opcion(p).precio : p.precio);
const medidaDe = (p) => (opcion(p) ? opcion(p).etiqueta : p.medidas);
const selectHtml = (p) => !p.opciones ? '' : `<label class="no-print block text-xs font-medium text-slate-500 dark:text-slate-400">Elegí tamaño / capacidad
  <select data-sel="${p.id}" class="mt-1 w-full py-2.5 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-base text-slate-800 dark:text-slate-100">
  ${p.opciones.map((o, i) => `<option value="${i}" ${i === (sel[p.id] || 0) ? 'selected' : ''}>${esc(o.etiqueta)} — ${precioFmt(o.precio)}</option>`).join('')}</select></label>`;
const waLink = (p) =>
  `https://wa.me/${WHATSAPP}?text=` +
  encodeURIComponent(`Hola! Quisiera consultar por "${p.nombre}" ${medidaDe(p) ? '(medidas: ' + medidaDe(p) + ') ' : ''}- ${precioFmt(precioDe(p))}. ¿Está disponible?`);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const icons = () => window.lucide && lucide.createIcons();

function renderFiltros() {
  const cats = ['Todos', ...new Set(productos.map((p) => p.categoria))];
  $('filtros').innerHTML = cats.map((c) => {
    const act = c === categoria;
    return `<button type="button" data-cat="${esc(c)}" class="shrink-0 px-4 py-2 rounded-full text-sm font-medium border transition ${
      act ? 'bg-indigo-600 border-indigo-600 text-white'
          : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 hover:border-indigo-400'}">${esc(c)}</button>`;
  }).join('');
}

function renderGrilla() {
  const q = norm(texto.trim());
  const lista = productos
    .filter((p) => (categoria === 'Todos' || p.categoria === categoria) && norm(p.nombre).includes(q))
    .sort((a, b) => Number(b.destacado) - Number(a.destacado));
  $('contador').textContent = `${lista.length} producto${lista.length === 1 ? '' : 's'}`;
  $('vacio').classList.toggle('hidden', lista.length > 0);
  $('grilla').innerHTML = lista.map((p) => `
    <article data-card="${p.id}" class="card bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
      <button type="button" data-id="${p.id}" class="relative block aspect-[4/3] bg-slate-100 dark:bg-slate-800 overflow-hidden group" aria-label="Ver ${esc(p.nombre)}">
        <img src="${esc(imgSrc(p))}" alt="${esc(p.nombre)}" loading="lazy" class="w-full h-full object-cover group-hover:scale-105 transition duration-300">
        ${p.destacado ? '<span class="absolute top-2 left-2 px-2 py-1 text-xs font-bold rounded-full bg-amber-400 text-amber-950">★ Destacado</span>' : ''}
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
          <a data-wa href="${waLink(p)}" target="_blank" rel="noopener" class="no-print flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-green-600 hover:bg-green-700 text-white font-semibold">
            <i data-lucide="message-circle" class="w-5 h-5"></i> Consultar por WhatsApp
          </a>
        </div>
      </div>
    </article>`).join('');
  icons();
}

function abrirModal(id) {
  const p = productos.find((x) => x.id === id);
  if (!p) return;
  $('m-img').src = imgSrc(p);
  $('m-img').alt = p.nombre;
  $('m-cat').textContent = p.categoria;
  $('m-nombre').textContent = p.nombre;
  $('m-material').textContent = 'Material: ' + p.material;
  $('m-material').classList.toggle('hidden', !p.material);
  $('m-desc').textContent = p.descripcion;
  $('m-sel').innerHTML = selectHtml(p);
  modalId = id;
  refrescarModal(p);
  $('modal').classList.remove('hidden');
  document.body.classList.add('overflow-hidden');
}
let modalId = null;
function refrescarModal(p) {
  $('m-precio').textContent = precioFmt(precioDe(p));
  $('m-medidas').textContent = 'Medidas: ' + medidaDe(p);
  $('m-medidas').classList.toggle('hidden', !medidaDe(p));
  $('m-wa').href = waLink(p);
}
function cambiarOpcion(id, i) {
  sel[id] = Number(i);
  const p = productos.find((x) => x.id === id);
  const card = document.querySelector(`[data-card="${id}"]`);
  if (card) {
    card.querySelector('.chip-medida').textContent = medidaDe(p);
    card.querySelector('.precio').textContent = precioFmt(precioDe(p));
    card.querySelector('[data-wa]').href = waLink(p);
    card.querySelector('select').value = i;
  }
  if (modalId === id) { refrescarModal(p); $('m-sel').querySelector('select').value = i; }
}
function cerrarModal() {
  modalId = null;
  $('modal').classList.add('hidden');
  document.body.classList.remove('overflow-hidden');
}

async function init() {
  $('anio').textContent = new Date().getFullYear();
  $('tema').addEventListener('click', () => {
    const dark = document.documentElement.classList.toggle('dark');
    localStorage.setItem('tridi-tema', dark ? 'dark' : 'light');
  });
  $('buscar').addEventListener('input', (e) => { texto = e.target.value; renderGrilla(); });
  $('filtros').addEventListener('click', (e) => {
    const b = e.target.closest('[data-cat]');
    if (!b) return;
    categoria = b.dataset.cat; renderFiltros(); renderGrilla();
  });
  $('grilla').addEventListener('click', (e) => {
    const b = e.target.closest('[data-id]');
    if (b) abrirModal(Number(b.dataset.id));
  });
  document.addEventListener('change', (e) => {
    const t = e.target.closest('[data-sel]');
    if (t) cambiarOpcion(Number(t.dataset.sel), t.value);
  });
  $('cerrar').addEventListener('click', cerrarModal);
  $('modal').addEventListener('click', (e) => { if (e.target === e.currentTarget || e.target.parentElement === e.currentTarget) cerrarModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrarModal(); });
  icons();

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
  const limpio = String(s || '').replace(/[^0-9,.-]/g, '').replace(/\./g, '').replace(',', '.');
  const n = parseFloat(limpio);
  return Number.isFinite(n) ? n : null;
}

function campoDe(h) {
  const k = norm(h).trim();
  if (k.startsWith('nombre')) return 'nombre';
  if (k.startsWith('precio')) return 'precio';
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

async function cargarRespaldo() {
  const r = await fetch('productos.json?v=' + VERSION, { cache: 'no-cache' });
  if (!r.ok) throw new Error('productos.json ' + r.status);
  return r.json();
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
    filas.slice(1).forEach((f) => {
      const d = {};
      cols.forEach((c, i) => { if (c) d[c] = (f[i] || '').trim(); });
      if (!d.nombre || norm(d.nombre).startsWith('presupuesto')) return;
      if ('visible' in d && norm(d.visible) === 'no') return;
      const precio = parsePrecioAR(d.precio);
      if (precio === null) return;
      const n = norm(d.nombre).trim();
      const base = ref.find((x) => norm(x.nombre).trim() === n) || {};
      const p = {
        id: base.id || 1000 + out.length,
        nombre: d.nombre,
        categoria: d.categoria || base.categoria || 'Otros',
        medidas: d.medidas || base.medidas || '',
        material: d.material || base.material || '',
        descripcion: d.descripcion || base.descripcion || 'Consultanos por medidas, colores y personalización.',
        imagen: d.imagen || base.imagen || IMG_DEFAULT,
        destacado: 'destacado' in d ? esSi(d.destacado) : !!base.destacado,
        precio,
      };
      if (p.imagen && !/^(https?:|Fotos\/|\/)/i.test(p.imagen)) p.imagen = 'Fotos/' + p.imagen;
      out.push(p);
    });
    if (!out.length) throw new Error('CSV sin productos válidos');
    return out;
  } finally { clearTimeout(t); }
}

async function cargarProductos() {
  try { return await cargarDesdeSheet(); }
  catch (e) {
    console.warn('Google Sheets no disponible, uso productos.json:', e);
    return cargarRespaldo();
  }
}
init();
