const WHATSAPP = '5493516792298';
const VERSION = '8'; // subir este número cuando cambies app.js/styles.css para evitar caché en celulares
const SHEET_CSV = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vSmKznroV7Qwc-5o8PSI3NuwoEqobCMULWFNAIIbA9H2kK5cVBe-rRACgN9gxvpTs2Yood3WPG3tYq5/pub?gid=1643898164&single=true&output=csv';
const IMG_DEFAULT = 'Fotos/placeholder.svg';
const DESC_DEFAULT = 'Consultanos por medidas, colores y personalización.';

// Fotos: las genera optimizar_fotos.py en public/fotos y las lista en el manifiesto.
const MANIFEST_URL = 'src/data/fotos-manifest.json';
const FOTOS_BASE = 'public'; // el manifiesto guarda rutas "/fotos/..."; en el sitio viven en public/fotos/...
const urlFoto = (u) => (String(u).startsWith('/fotos/') ? FOTOS_BASE + u : u);
let manifest = []; // [{ id, nombre, categoria, grupo?, fotos: ['/fotos/...'] }]

// Orden de los botones de categoría = carpetas de /Fotos ("Otros" siempre última)
const ORDEN_CATEGORIAS = ['Educacion', 'Fechas Especiales', 'Figuras y Coleccionables', 'Hogar, Jarras y Vasos', 'Juegos de Mesa y Sensoriales', 'Llaveros y Souvenirs'];
// Categoría automática según palabras del nombre (solo si no hay foto en el manifiesto ni columna "categoria" en la planilla). Se evalúa en orden.
const CATEGORIAS_AUTO = [
  ['Llaveros y Souvenirs', ['llavero', 'souvenir']],
  ['Hogar, Jarras y Vasos', ['jarra', 'chopp', 'vaso', 'taza', 'maceta', 'cuadro', 'lampara', 'calendario', 'portarretrato']],
  ['Fechas Especiales', ['navide', 'mundial', 'copa del mundo', 'halloween', 'pascua', 'dia del', 'reyes']],
  ['Educacion', ['fraccion', 'tabla pitagorica', 'acentua', 'angulo', 'educativ', 'didactic', 'escuela']],
  ['Juegos de Mesa y Sensoriales', ['juego', 'abalone', 'ajedrez', 'tetratower', 'en linea', 'damas', 'tateti', 'ta te ti', 'domino', 'rush hour', 'laberinto', 'puzzle', 'rompecabeza', 'yoyo', 'fidget', 'sensorial', 'clicker', 'memoria']],
  ['Figuras y Coleccionables', ['dummy', 'chimuelo', 'senku', 'figura', 'dinosaurio', 'katana', 'espada', 'minecraft', 'muneco', 'estatua', 'busto', 'pokemon']],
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
const selectHtml = (p) => !p.opciones ? '' : `<label class="no-print block text-xs font-medium text-slate-500 dark:text-slate-400">Elegí tamaño / capacidad
  <select data-sel="${p.id}" class="mt-1 w-full py-2.5 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-base text-slate-800 dark:text-slate-100">
  ${p.opciones.map((o, i) => `<option value="${i}" ${i === (sel[p.id] || 0) ? 'selected' : ''}>${esc(o.etiqueta)} — ${precioFmt(o.precio)}</option>`).join('')}</select></label>`;
const waLink = (p) => {
  const pr = precioDe(p);
  const prTxt = pr !== null && pr !== undefined && Number.isFinite(Number(pr)) ? ` - ${precioFmt(pr)}` : '';
  return `https://wa.me/${WHATSAPP}?text=` +
    encodeURIComponent(`Hola! Quisiera consultar por "${p.nombre}"${medidaDe(p) ? ' (medidas: ' + medidaDe(p) + ')' : ''}${prTxt}. ¿Está disponible?`);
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
        <img src="${esc(portada(p))}" alt="${esc(p.nombre)}" loading="lazy" onerror="${alPlaceholder}" class="w-full h-full object-cover group-hover:scale-105 transition duration-300">
        ${p.destacado ? '<span class="absolute top-2 left-2 px-2 py-1 text-xs font-bold rounded-full bg-amber-400 text-amber-950">★ Destacado</span>' : ''}
        ${p.fotos.length > 1 ? `<span class="no-print absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-full bg-black/60 text-white"><i data-lucide="images" class="w-3.5 h-3.5"></i>${p.fotos.length}</span>` : ''}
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
  refrescarModal(p);
  $('modal').classList.remove('hidden');
  document.body.classList.add('overflow-hidden');
  $('modal').scrollTop = 0;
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
  $('modal').addEventListener('click', (e) => {
    if (e.target === e.currentTarget || e.target.parentElement === e.currentTarget) return cerrarModal();
    if (e.target.closest('#g-prev')) return mostrarFoto(galeria.i - 1);
    if (e.target.closest('#g-next')) return mostrarFoto(galeria.i + 1);
    const th = e.target.closest('[data-thumb]');
    if (th) mostrarFoto(Number(th.dataset.thumb));
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') cerrarModal();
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
const ALIAS_PALABRA = { arbolito: 'arbol', arbolitos: 'arbol' };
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
  if (m) return { fotos: m.fotos, categoria: m.categoria, manifestId: m.id };
  if (imagen) return { fotos: [/^(https?:|Fotos\/|public\/|\/)/i.test(imagen) ? imagen : 'Fotos/' + imagen], categoria: '', manifestId: null };
  return { fotos: [IMG_DEFAULT], categoria: '', manifestId: null };
}

// Agrega productos del manifiesto de categorías que queremos mostrar aunque todavía no tengan fila en el Sheet (evita duplicados si ya matchearon)
const CATEGORIAS_DESDE_FOTOS = new Set(['Educacion']);
function completarDesdeManifest(lista, usadosManifest) {
  let nextId = 3000;
  for (const m of manifest) {
    if (!CATEGORIAS_DESDE_FOTOS.has(m.categoria) || usadosManifest.has(m.id)) continue;
    lista.push({
      id: nextId++,
      nombre: m.nombre,
      categoria: m.categoria,
      medidas: '',
      material: '',
      descripcion: DESC_DEFAULT,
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
    const usados = new Set();
    filas.slice(1).forEach((f) => {
      const d = {};
      cols.forEach((c, i) => { if (c && !(c in d)) d[c] = (f[i] || '').trim(); });
      if (!d.nombre || d.nombre.startsWith('#') || norm(d.nombre).startsWith('presupuesto')) return;
      if ('visible' in d && norm(d.visible) === 'no') return;
      const precio = parsePrecioAR(d.precio);
      const n = norm(d.nombre).trim();
      const base = ref.find((x) => norm(x.nombre).trim() === n) || {};
      const fo = fotosDe(d.nombre, d.imagen || base.imagen);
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
    return completarDesdeManifest(out, usados);
  } finally { clearTimeout(t); }
}

async function productosDeRespaldo() {
  const lista = await cargarRespaldo();
  const usados = new Set();
  const out = lista.map((p, i) => {
    const fo = fotosDe(p.nombre, p.imagen);
    if (fo.manifestId) usados.add(fo.manifestId);
    return {
      ...p,
      id: p.id ?? 2000 + i,
      categoria: p.categoria || fo.categoria || categoriaAuto(p.nombre) || 'Otros',
      medidas: p.medidas || '',
      material: p.material || '',
      descripcion: p.descripcion || DESC_DEFAULT,
      fotos: fo.fotos,
      destacado: !!p.destacado,
    };
  });
  return completarDesdeManifest(out, usados);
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
