const WHATSAPP = '5493516792298';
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
  encodeURIComponent(`Hola Tridi! Quisiera consultar por "${p.nombre}" (medidas: ${medidaDe(p)}) - ${precioFmt(precioDe(p))}. ¿Está disponible?`);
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
          <span class="px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-200">${esc(p.material)}</span>
          <span class="px-2.5 py-1 rounded-full bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200"><span class="chip-medida">${esc(medidaDe(p))}</span></span>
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
    const r = await fetch('productos.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error(r.status);
    productos = await r.json();
    renderFiltros();
    renderGrilla();
  } catch (err) {
    const el = $('error');
    el.textContent = 'No se pudo cargar productos.json. Si abriste el archivo con doble clic, usá un servidor local (ej: "python -m http.server") o publicalo en un hosting estático.';
    el.classList.remove('hidden');
  }
}
init();
