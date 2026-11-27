# Fotos publicables → img/fotos/<nombre>-<ancho>.{webp,jpg} + img/fotos/fotos.json. NUNCA se amplía.
#   python -I -X utf8 scripts/fotos.py          (receta de ../camin-de-muniellos-web/scripts/fotos.py)
# Regla dura del encargo:
# - Solo las SUYAS (ref/origen/web/, de su web y de su biblioteca de medios). No se publican los banners con texto
#   (La-Oferta, The-Offer, Peregrinos, Pilgrims, El-Panorama), Velas.png (de banco), Peregrino-2 ni Suroccidente-10
#   (talla repetida). Personas de espaldas (Home_8, El-Valledor-18, el_valledor_26): no se usan. Ninguna con menores.
# - Interiores (luz de flash y paredes de colores fuertes): una gradación SUAVE Y COMÚN para que parezcan de la misma
#   casa (balance hacia neutro, saturación algo más baja, sombras levantadas un punto). Color, no recorte ni fondo
#   nuevo. Nunca a pantalla completa: se sirven a 1600 px como mucho.
# - Antes de usar una foto grande se mide su nitidez (detalle fino a escala completa frente a la mitad, ≥ 0,5 = no
#   ampliada) y se imprime: la de la casa y la de la ventana tienen que pasar.
# También img/og.jpg (1200×630, de la casa).
import json
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter, ImageEnhance

RAIZ = Path(__file__).resolve().parent.parent
SAL = RAIZ / 'img/fotos'; SAL.mkdir(parents=True, exist_ok=True)
WEB = RAIZ / 'ref/origen/web'
PROHIBIDAS = {'La-Oferta.jpg', 'The-Offer.jpg', 'Peregrinos.jpg', 'Pilgrims.jpg', 'El-Panorama.jpg', 'Velas.png',
              'Peregrino-2.jpg', 'Suroccidente-10.jpg', 'Home_8-scaled.jpg', 'El-Valledor-18.jpg', 'el_valledor_26.jpeg'}

GRANDE = [640, 1024, 1600, 2048]
#           nombre: (fichero, anchos, interior?)
FOTOS = {
    # la casa y el valle
    'casa': ('La-Casa-2.jpg', GRANDE, False),
    'casa-lado': ('La-Casa-1.jpg', [480, 800, 1280], False),
    'ventana': ('la_casa_4.jpg', [640, 1024, 1600, 2400, 3200], False),
    'jardin': ('comunes_1.jpg', [480, 800, 960], False),
    'emparrado': ('Home_7.jpg', [480, 800, 1280], False),
    'valle': ('El-Valledor-6.jpg', [640, 1024, 1600, 2272], False),
    'nubes': ('El-Valledor-15.jpg', [480, 800, 1280], False),
    'tremao': ('el_valledor_7.jpg', [480, 800, 960], False),
    'campel': ('Entorno-Braña-del-Campel.jpg', [480, 800, 1280], False),
    'muniellos': ('Suroccidente-17.jpg', [480, 800, 1280], False),
    'camino': ('Peregrino-1.jpg', [480, 768], False),
    'mapa-ruta': ('maparuta.jpg', [480, 960], False),
    # el desayuno (960 px: se sirven pequeñas)
    'desayuno-bizcocho': ('desayuno_1.jpg', [480, 960], False),
    'desayuno-pan': ('desayuno_2.jpg', [480, 960], False),
    'desayuno-galletas': ('desayuno_3.jpg', [480, 960], False),
    # interiores (gradación común; 1600 como mucho)
    'bodega-dormitorio': ('Bodega-de-Sierra-1.jpg', [480, 800, 1280, 1600], True),
    'bodega-comedor': ('Bodega-de-Sierra-2.jpg', [480, 800, 1280, 1600], True),
    'bodega-salon': ('Bodega-de-Sierra-3.jpg', [480, 800, 1280, 1600], True),
    'parra-salon': ('La-Parra-1.jpg', [480, 800, 1280, 1600], True),
    'parra-cocina': ('La-Parra-2.jpg', [480, 800, 1280, 1600], True),
    'parra-comedor': ('La-Parra-3.jpg', [480, 800, 1280, 1600], True),
    'parra-dormitorio': ('La-Parra-4.jpg', [480, 800, 1280, 1600], True),
    'parra-dormitorio-2': ('La-Parra-5.jpg', [480, 800, 1280, 1600], True),
    'parra-chimenea': ('La-Parra1.jpg', [480, 920], True),
    'madrono-cocina': ('El-Madroño-1.jpg', [480, 800, 1280, 1600], True),
    'madrono-salon': ('El-Madroño-2.jpg', [480, 800, 1280, 1600], True),
    'madrono-comedor': ('El-Madroño-3.jpg', [480, 800, 1280, 1600], True),
    'madrono-bano': ('El-Madroño-4.jpg', [480, 800, 1280, 1600], True),
    'madrono-dormitorio': ('El-Madroño-5.jpg', [480, 800, 1280, 1600], True),
}


def nitidez(im):
    """Detalle fino a escala completa frente a la mitad (≈1 nítida; ≲0,5 ampliada)."""
    g = np.asarray(im.convert('L').resize((min(im.width, 2048), round(im.height * min(im.width, 2048) / im.width))), dtype=np.float32)
    lap = lambda a: np.abs(a[1:-1, 2:] + a[1:-1, :-2] + a[2:, 1:-1] + a[:-2, 1:-1] - 4 * a[1:-1, 1:-1]).mean()
    h = Image.fromarray(g.astype(np.uint8)).resize((g.shape[1] // 2, g.shape[0] // 2), Image.LANCZOS)
    return float(lap(g) / max(1e-6, lap(np.asarray(h, dtype=np.float32))))


def gradar(im):
    """La gradación común de los interiores: balance a medias hacia neutro, menos saturación, sombras un punto arriba
    y un tono algo cálido común. Suave: tiene que seguir pareciendo la misma foto."""
    a = np.asarray(im.convert('RGB'), dtype=np.float32) / 255
    medio = a.reshape(-1, 3).mean(0)
    gris = medio.mean()
    a = a * (1 + 0.45 * (gris / np.maximum(medio, 1e-3) - 1))          # 45 % hacia el gris medio
    lum = (a @ np.array([0.2126, 0.7152, 0.0722]))[..., None]
    a = lum + (a - lum) * 0.8                                           # saturación ×0,8 (paredes moradas, azules)
    a = a + 0.06 * (1 - a) * (1 - np.clip(lum * 2, 0, 1))               # sombras del flash, un punto arriba
    a = a * np.array([1.015, 1.0, 0.975])                               # tono común, algo cálido
    return Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8))


lista = []
for nombre, (f, anchos, interior) in FOTOS.items():
    assert f not in PROHIBIDAS, f
    im = Image.open(WEB / f).convert('RGB')
    w0, h0 = im.size
    n = nitidez(im)
    if interior:
        im = gradar(im)
    hechos = []
    for w in sorted(set(min(a, w0) for a in anchos)):
        r = im if w == w0 else im.resize((w, round(h0 * w / w0)), Image.LANCZOS)
        r.save(SAL / f'{nombre}-{w}.webp', 'WEBP', quality=80, method=6)
        r.save(SAL / f'{nombre}-{w}.jpg', 'JPEG', quality=82, optimize=True, progressive=True)
        hechos.append(w)
    lista.append({'nombre': nombre, 'ancho': max(hechos), 'alto': round(h0 * max(hechos) / w0), 'anchos': hechos,
                  'origen': 'Apartamentos Rurales El Valledor (su web)', 'fuente': f, 'interior': interior, 'nitidez': round(n, 2)})
    print(nombre.ljust(20), f.ljust(30), max(hechos), 'x', round(h0 * max(hechos) / w0), 'nitidez', round(n, 2), '(gradada)' if interior else '')
(SAL / 'fotos.json').write_text(json.dumps(lista, ensure_ascii=False, indent=1), encoding='utf-8')
vivos = {f'{d["nombre"]}-{w}.{e}' for d in lista for w in d['anchos'] for e in ('webp', 'jpg')} | {'fotos.json'}
for p in SAL.iterdir():
    if p.name not in vivos:
        p.unlink(); print('  fuera', p.name)
# og:image: la casa, 1200×630
im = Image.open(WEB / 'La-Casa-2.jpg').convert('RGB')
w, h = im.size; alto = round(w * 630 / 1200); y = round(h * 0.12)
im.crop((0, y, w, y + alto)).resize((1200, 630), Image.LANCZOS).save(RAIZ / 'img/og.jpg', 'JPEG', quality=84, optimize=True)
print('→ img/fotos/fotos.json, img/og.jpg')
