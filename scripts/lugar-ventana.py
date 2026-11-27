# La silueta de las sierras en la foto de la ventana (ref/origen/web/la_casa_4.jpg), para saber hacia dónde mira.
# Mide, columna a columna dentro del hueco de la ventana, la primera fila que no es cielo ni nube; descarta las
# columnas donde la nube cae por el collado y tapa el relieve, y pasa píxeles a grados con el campo de la
# cámara de un móvil (26 mm equivalentes en 4:3, el recorte 16:9 conserva el ancho: 67,3° de ancho).
# Salida: ref/raw/lugar-cache/ventana-silueta.json  { x_grados[], y_grados[], ancho_grados, … }
# La usa lugar-cumbres.py para casar la silueta con el relieve calculado y sacar vistaPortada.rumbo.
# Uso: python -I -X utf8 scripts/lugar-ventana.py [--dibuja salida.jpg]
import json, math, pathlib, sys
import numpy as np
from PIL import Image, ImageDraw

R = pathlib.Path(__file__).resolve().parent.parent
FOTO = R / 'ref' / 'origen' / 'web' / 'la_casa_4.jpg'
SAL = R / 'ref' / 'raw' / 'lugar-cache' / 'ventana-silueta.json'
X0, X1 = 720, 2945          # hueco de la ventana (px de la foto de 4032 × 2268), medido sobre la foto
Y_MIN, Y_MAX = 320, 1350    # por encima, el cerco de la ventana; por debajo, los árboles del primer plano
HFOV = 67.3                 # grados de ancho de la cámara
# La nube que cae por el collado del centro de la foto tapa el relieve de abajo arriba: esas columnas no sirven. En el
# resto, la nube va POR DETRÁS de las crestas (la cresta se recorta sobre ella), así que el borde relieve/nube vale.
NUBE_CAIDA = (1450, 2140)

im = np.asarray(Image.open(FOTO).convert('RGB')).astype(np.int16)
H, W, _ = im.shape
f = (W / 2) / math.tan(math.radians(HFOV / 2))
r, g, b = im[..., 0], im[..., 1], im[..., 2]
cielo = (b > 236) & (g > 178) & (r < 175) & (b - r > 80)
nube = (r > 185) & (g > 190) & (b > 195)
xs, ys = [], []
for x in range(X0, X1, 6):
    col_c = cielo[Y_MIN:Y_MAX, x]; col_n = nube[Y_MIN:Y_MAX, x]
    otro = ~(col_c | col_n)
    # primera fila con 6 píxeles seguidos que no son cielo ni nube
    run = np.convolve(otro.astype(int), np.ones(6, int), 'valid')
    k = np.flatnonzero(run == 6)
    if not len(k):
        continue
    y = int(k[0])
    if y == 0 or NUBE_CAIDA[0] <= x <= NUBE_CAIDA[1]:
        continue
    xs.append(x); ys.append(y + Y_MIN)
xs = np.array(xs); ys = np.array(ys)
# grados respecto al centro de la ventana (x) y a la horizontal de la cámara (y)
xc = (X0 + X1) / 2
ax = np.degrees(np.arctan((xs - W / 2) / f)) - math.degrees(math.atan((xc - W / 2) / f))
ay = np.degrees(np.arctan((H / 2 - ys) / f))
ancho = math.degrees(math.atan((X1 - W / 2) / f)) - math.degrees(math.atan((X0 - W / 2) / f))
SAL.write_text(json.dumps({'x_grados': [round(float(v), 3) for v in ax], 'y_grados': [round(float(v), 3) for v in ay],
                           'ancho_grados': round(ancho, 2), 'columnas': len(xs), 'hfov': HFOV, 'foto': FOTO.name}), encoding='utf-8')
print(f'silueta: {len(xs)} columnas útiles de {len(range(X0, X1, 6))}; ancho de la ventana {ancho:.1f}°; '
      f'altura {ay.min():.2f}…{ay.max():.2f}°')
if '--dibuja' in sys.argv:
    out = Image.open(FOTO).convert('RGB'); d = ImageDraw.Draw(out)
    for x, y in zip(xs, ys):
        d.ellipse([x - 5, y - 5, x + 5, y + 5], fill=(255, 0, 0))
    out = out.crop((X0 - 50, 300, X1 + 50, 1500)); out.thumbnail((1400, 1400))
    out.save(sys.argv[sys.argv.index('--dibuja') + 1])
