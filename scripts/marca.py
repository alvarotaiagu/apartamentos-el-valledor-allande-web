# Marca pequeña: el LOGO TAL CUAL (su PNG de 512 px, ref/origen/web/cropped-logo.png) donde hace falta (pie, iconos
# de la pantalla de inicio) y, para la pestaña del navegador, un favicon SVG con las cuatro sierras (a 16 px el logo
# entero no se lee). El logo no se redibuja (encargo).
#   python -I -X utf8 scripts/marca.py   → marca/logo.png (fondo transparente), marca/favicon.svg, marca/*.png, manifest.json
import json
from pathlib import Path
import numpy as np
from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent
(RAIZ / 'marca').mkdir(exist_ok=True)
FONDO = '#EFF2EC'
logo = Image.open(RAIZ / 'ref/origen/web/cropped-logo.png').convert('RGBA')

# el logo con el blanco de su fondo vuelto transparente (alfa = cuánto se aparta del blanco), para el pie
a = np.asarray(logo).astype(np.float32)
lejos = 255 - a[..., :3].min(axis=2)                       # 0 en el blanco puro
alfa = np.clip(lejos / 70, 0, 1)
rgb = np.where(alfa[..., None] > 0, (a[..., :3] - 255 * (1 - alfa[..., None])) / np.maximum(alfa[..., None], 1e-3), 255)
sal = np.dstack([np.clip(rgb, 0, 255), alfa * 255 * (a[..., 3] / 255)]).astype(np.uint8)
caja = Image.fromarray(sal, 'RGBA').getbbox()
recorte = Image.fromarray(sal, 'RGBA').crop(caja)
lado = max(recorte.size)
cuad = Image.new('RGBA', (lado, lado), (0, 0, 0, 0)); cuad.paste(recorte, ((lado - recorte.width) // 2, (lado - recorte.height) // 2))
cuad.resize((440, 440), Image.LANCZOS).save(RAIZ / 'marca/logo.png', optimize=True)

# iconos de la pantalla de inicio: el logo entero sobre el fondo de la web
def icono(lado, f, margen):
    im = Image.new('RGB', (lado, lado), FONDO)
    n = round(lado * (1 - 2 * margen))
    im.paste(cuad.resize((n, n), Image.LANCZOS), (round(lado * margen), round(lado * margen)), cuad.resize((n, n), Image.LANCZOS))
    im.save(RAIZ / 'marca' / f, optimize=True)
icono(180, 'apple-touch-icon.png', 0.04); icono(512, 'icono-512.png', 0.06)

# favicon: las cuatro sierras (los colores medidos en el PNG del logo) y el oro, a lo que se lee a 16-32 px
SVG = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="{FONDO}"/>
<g fill="none" stroke-linecap="round">
<path d="M11 9.5C14 6.8 17 6.6 20.5 9" stroke="#606024" stroke-width="2.2"/>
<path d="M17.5 12.5C21 9.6 25 10 28.5 14" stroke="#5A6C30" stroke-width="2.4"/>
<path d="M3.5 19C7 13 11 11 16.5 17" stroke="#2A543C" stroke-width="2.8"/>
<path d="M12 22.5C18 17.5 23 17.3 29 20.5" stroke="#187E42" stroke-width="2.8"/>
<path d="M5 26.5H27" stroke="#D8A800" stroke-width="2.6"/>
</g></svg>
'''
(RAIZ / 'marca/favicon.svg').write_text(SVG, encoding='utf-8')
# el PNG de 32 px, del mismo dibujo (se pinta a 8× y se reduce)
from PIL import ImageDraw
def bez(p0, p1, p2, p3, m=24):
    return [((1 - t) ** 3 * p0[0] + 3 * (1 - t) ** 2 * t * p1[0] + 3 * (1 - t) * t * t * p2[0] + t ** 3 * p3[0], (1 - t) ** 3 * p0[1] + 3 * (1 - t) ** 2 * t * p1[1] + 3 * (1 - t) * t * t * p2[1] + t ** 3 * p3[1]) for t in [i / m for i in range(m + 1)]]
E = 8; im = Image.new('RGB', (32 * E, 32 * E), FONDO); dr = ImageDraw.Draw(im)
for (p0, p1, p2, p3), col, w in [(((11, 9.5), (14, 6.8), (17, 6.6), (20.5, 9)), '#606024', 2.2), (((17.5, 12.5), (21, 9.6), (25, 10), (28.5, 14)), '#5A6C30', 2.4),
                                  (((3.5, 19), (7, 13), (11, 11), (16.5, 17)), '#2A543C', 2.8), (((12, 22.5), (18, 17.5), (23, 17.3), (29, 20.5)), '#187E42', 2.8),
                                  (((5, 26.5), (12, 26.5), (20, 26.5), (27, 26.5)), '#D8A800', 2.6)]:
    dr.line([(x * E, y * E) for x, y in bez(p0, p1, p2, p3)], fill=col, width=round(w * E), joint='curve')
im.resize((32, 32), Image.LANCZOS).save(RAIZ / 'marca/favicon-32.png')
(RAIZ / 'manifest.json').write_text(json.dumps({'name': 'El Valledor · Apartamentos rurales', 'short_name': 'El Valledor', 'lang': 'es', 'start_url': './', 'display': 'browser', 'background_color': FONDO, 'theme_color': FONDO,
    'icons': [{'src': 'marca/icono-512.png', 'sizes': '512x512', 'type': 'image/png'}, {'src': 'marca/apple-touch-icon.png', 'sizes': '180x180', 'type': 'image/png'}]}, ensure_ascii=False, indent=1), encoding='utf-8')
print('→ marca/logo.png, marca/favicon.svg, marca/*.png, manifest.json')
