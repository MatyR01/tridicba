#!/usr/bin/env python3
"""
Recorre Fotos/<Categoria>/... y genera:
  - public/fotos/<slug-categoria>/<slug-producto>/1.jpg, 2.jpg, ...  (JPG optimizado, max 1200 px de ancho, calidad 90, sin EXIF)
  - src/data/fotos-manifest.json  (producto -> categoria + lista ordenada de fotos)

Reglas para detectar productos (no toca tus originales):
  * Las carpetas de categoria (primer nivel de Fotos/) siempre son "grupos".
  * Una imagen suelta dentro de un grupo = un producto con 1 foto.
  * Una carpeta que contiene SOLO imagenes = un producto con galeria (una foto por archivo).
  * Una carpeta que contiene subcarpetas, o que figura en CARPETAS_TEMATICAS (Navidad, Mundial), es un grupo
    tematico: se escanea recursivamente.
  * Se ignoran los archivos de la raiz de Fotos/ (logo, placeholder, etc.).

Uso:  python optimizar_fotos.py
Requiere Pillow:  pip install pillow
"""

import json
import re
import shutil
import sys
import unicodedata
from pathlib import Path

from PIL import Image, ImageFilter, ImageOps
try:
    from pillow_heif import register_heif_opener
    register_heif_opener()
except ImportError:
    pass

RAIZ = Path(__file__).resolve().parent
ORIGEN = RAIZ / "Fotos"
DESTINO = RAIZ / "public" / "fotos"
MANIFEST = RAIZ / "src" / "data" / "fotos-manifest.json"

ANCHO_OBJ = 1200
ALTO_OBJ = 900  # 4:3 exacto para que todas las tarjetas y galerías queden parejas sin recortar productos
CALIDAD = 90
EXTENSIONES = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp", ".tif", ".tiff", ".heic", ".heif"}

# Carpetas que agrupan productos distintos aunque solo contengan imagenes (cada imagen = un producto).
# Agregá aca nuevas carpetas tematicas (ej. "Dia del Padre") si solo tienen fotos sueltas.
CARPETAS_TEMATICAS = {"navidad", "mundial"}


def slug(texto: str) -> str:
    s = unicodedata.normalize("NFD", texto)
    s = "".join(c for c in s if unicodedata.category(c) != "Mn").lower()
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    return s or "sin-nombre"


def es_imagen(p: Path) -> bool:
    return p.is_file() and not p.name.startswith(".") and p.suffix.lower() in EXTENSIONES


def clave_natural(texto: str):
    return [int(t) if t.isdigit() else t.lower() for t in re.split(r"(\d+)", texto)]


def ordenar_fotos(archivos: list[Path], nombre_producto: str) -> list[Path]:
    """Portada primero: el archivo que se llama igual que el producto, luego 'X', 'X 2', 'X 3'..., luego el resto."""
    producto = slug(nombre_producto)

    def clave(p: Path):
        m = re.match(r"^(.*?)[\s_-]*(\d{1,3})$", p.stem)
        base, n = (m.group(1), int(m.group(2))) if m else (p.stem, 1)
        return (0 if slug(base) == producto else 1, n, clave_natural(p.stem))

    return sorted(archivos, key=clave)


def bordes_blancos(im: Image.Image) -> bool:
    """Detecta si las esquinas de la imagen son casi blancas (foto con fondo blanco de estudio)."""
    w, h = im.size
    muestras = [
        im.getpixel((2, 2)),
        im.getpixel((max(0, w - 3), 2)),
        im.getpixel((2, max(0, h - 3))),
        im.getpixel((max(0, w - 3), max(0, h - 3))),
    ]
    return sum(1 for r, g, b in muestras if r > 235 and g > 235 and b > 235) >= 3


def encuadrar_4_3(im: Image.Image, era_transparente: bool) -> Image.Image:
    """Encuadra cualquier foto en 1200x900 (4:3) sin recortar productos verticales/cuadrados."""
    ratio = im.width / im.height
    # Si ya está cerca de 4:3 (1.20 a 1.50), ajuste directo a pantalla completa
    if 1.20 <= ratio <= 1.50:
        return ImageOps.fit(im, (ANCHO_OBJ, ALTO_OBJ), method=Image.LANCZOS, centering=(0.5, 0.5))

    # Foto vertical, cuadrada o muy panorámica: mantener el producto 100% entero centrado
    if era_transparente or bordes_blancos(im):
        fondo = Image.new("RGB", (ANCHO_OBJ, ALTO_OBJ), (255, 255, 255))
        margen = 0.92  # respiro prolijo sobre fondo blanco
    else:
        # Fondo difuminado con los propios colores de la foto (efecto estudio, sin franjas negras)
        fondo = ImageOps.fit(im, (ANCHO_OBJ, ALTO_OBJ), method=Image.LANCZOS, centering=(0.5, 0.5))
        fondo = fondo.filter(ImageFilter.GaussianBlur(radius=36))
        margen = 1.0

    max_w = int(ANCHO_OBJ * margen)
    max_h = int(ALTO_OBJ * margen)
    escala = min(max_w / im.width, max_h / im.height)
    nw = max(1, round(im.width * escala))
    nh = max(1, round(im.height * escala))
    pieza = im.resize((nw, nh), Image.LANCZOS)
    fondo.paste(pieza, ((ANCHO_OBJ - nw) // 2, (ALTO_OBJ - nh) // 2))
    return fondo


def optimizar(origen: Path, destino: Path) -> None:
    with Image.open(origen) as im:
        im = ImageOps.exif_transpose(im)  # respeta la rotacion del celular antes de borrar el EXIF
        era_transparente = im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info)
        if era_transparente:
            im = im.convert("RGBA")
            fondo = Image.new("RGB", im.size, (255, 255, 255))
            fondo.paste(im, mask=im.split()[-1])
            im = fondo
        else:
            im = im.convert("RGB")
        im = encuadrar_4_3(im, era_transparente)
        destino.parent.mkdir(parents=True, exist_ok=True)
        im.save(destino, "JPEG", quality=CALIDAD, optimize=True, progressive=True)  # sin exif= -> no se copian metadatos


def detectar(carpeta: Path, categoria: str, grupo: str, productos: list, es_categoria: bool = False) -> None:
    hijos = sorted(carpeta.iterdir(), key=lambda p: clave_natural(p.name))
    imagenes = [p for p in hijos if es_imagen(p)]
    subcarpetas = [p for p in hijos if p.is_dir() and not p.name.startswith(".")]

    es_tema = slug(carpeta.name) in CARPETAS_TEMATICAS
    if not es_categoria and not es_tema and imagenes and not subcarpetas:
        productos.append({"nombre": carpeta.name, "categoria": categoria, "grupo": grupo, "origen": imagenes})
        return

    # Grupo: cada imagen suelta es un producto; las subcarpetas se analizan recursivamente
    for img in imagenes:
        productos.append({"nombre": img.stem, "categoria": categoria, "grupo": grupo, "origen": [img]})
    for sub in subcarpetas:
        es_grupo = slug(sub.name) in CARPETAS_TEMATICAS or any(p.is_dir() and not p.name.startswith(".") for p in sub.iterdir())
        detectar(sub, categoria, sub.name if es_grupo else grupo, productos)


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    if not ORIGEN.is_dir():
        print(f"No existe {ORIGEN}", file=sys.stderr)
        return 1

    productos: list[dict] = []
    categorias = [d for d in sorted(ORIGEN.iterdir(), key=lambda p: clave_natural(p.name)) if d.is_dir() and not d.name.startswith(".")]
    for cat in categorias:
        detectar(cat, cat.name, "", productos, es_categoria=True)

    # Regenerar public/fotos desde cero (es una carpeta 100% generada)
    if DESTINO.exists():
        shutil.rmtree(DESTINO)

    usados: set[str] = set()
    manifest_productos = []
    peso_antes = peso_despues = fotos_total = 0
    for p in productos:
        cat_slug = slug(p["categoria"])
        prod_slug = slug(p["nombre"])
        if f"{cat_slug}/{prod_slug}" in usados:  # evita pisar productos con el mismo nombre
            prod_slug = f"{prod_slug}-{slug(p['grupo']) or 'otro'}"
            n = 2
            while f"{cat_slug}/{prod_slug}" in usados:
                prod_slug, n = f"{prod_slug}-{n}", n + 1
        usados.add(f"{cat_slug}/{prod_slug}")

        fotos = []
        for i, archivo in enumerate(ordenar_fotos(p["origen"], p["nombre"]), start=1):
            salida = DESTINO / cat_slug / prod_slug / f"{i}.jpg"
            try:
                optimizar(archivo, salida)
            except Exception as exc:  # imagen corrupta / formato no soportado
                print(f"  ! Se omite {archivo.relative_to(ORIGEN)}: {exc}", file=sys.stderr)
                continue
            fotos.append(f"/fotos/{cat_slug}/{prod_slug}/{i}.jpg")
            peso_antes += archivo.stat().st_size
            peso_despues += salida.stat().st_size
            fotos_total += 1
        if not fotos:
            continue
        entrada = {"id": f"{cat_slug}/{prod_slug}", "nombre": p["nombre"], "categoria": p["categoria"]}
        if p["grupo"]:
            entrada["grupo"] = p["grupo"]
        entrada["fotos"] = fotos
        manifest_productos.append(entrada)

    MANIFEST.parent.mkdir(parents=True, exist_ok=True)
    manifest = {"productos": manifest_productos}
    MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print(f"{len(manifest_productos)} productos, {fotos_total} fotos -> {DESTINO}")
    print(f"Peso: {peso_antes / 1e6:.1f} MB originales -> {peso_despues / 1e6:.1f} MB optimizados")
    print(f"Manifiesto: {MANIFEST}\n")
    actual = None
    for m in manifest_productos:
        if m["categoria"] != actual:
            actual = m["categoria"]
            print(f"[{actual}]")
        extra = f"  (grupo: {m['grupo']})" if m.get("grupo") else ""
        print(f"  - {m['nombre']}: {len(m['fotos'])} foto(s){extra}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
