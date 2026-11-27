# «El valle del oro» · datos del 3D de El Valledor (Tremado, Allande). Utillaje de Camín de Muniellos, otra escena.
# Antes: python -I -X utf8 scripts/lugar-cumbres.py y scripts/lugar-rio.py (la casa, el MDT y data/lugar-rio.json).
# Salida: img/lugar/ (alturas en PNG y ortofotos en WebP) y data/lugar-escena.json (la escena).
#
# Coordenadas locales en metros desde el centro de la casa: x al este, z al sur, y = altura del MDT sobre el nivel
# del mar, A ESCALA REAL (sin exagerar y sin corregir la curvatura: a 10 km son 8 m).
# Alturas en PNG RGB: (R*256 + G) / 10 − 100 = metros.
#
# Uso: python -I -X utf8 scripts/lugar-datos.py [imagen-de-comprobación.jpg]
import json, math, runpy, sys, time, pathlib
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

C = runpy.run_path(str(pathlib.Path(__file__).with_name('lugar-comun.py')))
R, CACHE, DATA, bajar, altura_geo = C['R'], C['CACHE'], C['DATA'], C['bajar'], C['altura_geo']
print = C['print']
OUT = R / 'img' / 'lugar'; OUT.mkdir(parents=True, exist_ok=True)
CUM = json.loads((DATA / 'lugar-cumbres.json').read_text(encoding='utf-8'))
RIO = json.loads((DATA / 'lugar-rio.json').read_text(encoding='utf-8'))
CASA = (CUM['casa']['lat'], CUM['casa']['lon'])
RC_CASA = CUM['casa']['catastro']
KX = 111320 * math.cos(math.radians(CASA[0])); KZ = 110950
def loc(lat, lon): return ((np.asarray(lon) - CASA[1]) * KX, (CASA[0] - np.asarray(lat)) * KZ)
def geo(x, z): return (CASA[0] - np.asarray(z) / KZ, CASA[1] + np.asarray(x) / KX)

# la caja de la escena: 15 × 12 km. De la sierra del Valledor (al este, 4-6 km: lo que se ve desde la casa) a la presa
# de Salime (al norte del final) y al otro lado del embalse.
X0, X1, Z0, Z1 = -9000.0, 6000.0, -9000.0, 3000.0
LEJOS = (-37800.0, 34200.0, -37800.0, 31800.0)          # el anillo lejano (MDT25 a 400 m)
CERCA = 400.0                                           # caja de detalle de la casa: ±400 m
ORTO_CERCA = 300.0                                      # su ortofoto: ±300 m
NBX, NBZ = 5, 4                                         # bloques de ortofoto de 3 × 3 km


def alt_xz(x, z):
    x = np.asarray(x, np.float64); z = np.asarray(z, np.float64)
    la, lo = geo(x, z)
    return altura_geo(la, lo).reshape(x.shape)


def H(x, z): return float(alt_xz(np.array([x]), np.array([z]))[0])


def png_alturas(h, nombre, paso=0.5):
    h = np.round(h / paso) * paso
    v = np.clip(np.round((h + 100.0) * 10), 0, 65535).astype(np.uint16)
    rgb = np.stack([(v >> 8).astype(np.uint8), (v & 255).astype(np.uint8), np.zeros_like(v, np.uint8)], -1)
    Image.fromarray(rgb, 'RGB').save(OUT / nombre, optimize=True)


def rejilla(x0, x1, z0, z1, paso):
    xs = np.linspace(x0, x1, int(round((x1 - x0) / paso)) + 1); zs = np.linspace(z0, z1, int(round((z1 - z0) / paso)) + 1)
    return np.meshgrid(xs, zs)


# ------------------------------------------------------------------ el río en metros locales
RUTA = np.array(RIO['ruta'])                                   # lon, lat, cota, km
rx, rz = loc(RUTA[:, 1], RUTA[:, 0]); rkm = RUTA[:, 3]
S_TOT = float(rkm[-1])
FIN = (float(rx[-1]), float(rz[-1]))
PRESA = next(v for v in RIO['vistas'] if v['tipo'] == 'presa')
PX, PZ = (float(v) for v in loc(PRESA['lat'], PRESA['lon']))
print(f'final (el Navia) en la escena: {[round(v) for v in FIN]} · presa {round(PX)}, {round(PZ)} · ruta {S_TOT} km')
assert X0 < PX < X1 and Z0 < PZ < Z1, 'la presa se sale de la caja'

# ------------------------------------------------------------------ Catastro: la casa y el pueblo
(S_, O_), (N_, E_) = geo(-330, 330), geo(330, -330)
bp = C['poligonos'](C['wfs_bu']('BU:BuildingPart', float(S_), float(O_), float(N_), float(E_), 'bp-pueblo.xml'))
print('Catastro: partes de edificio alrededor de la casa:', len(bp))
partes = {b['id'].split('_')[-1]: b for b in bp if b['id'].startswith(RC_CASA)}
assert sorted(partes) == ['part1', 'part2', 'part3', 'part4', 'part5'], f'la casa ya no tiene las cinco partes: {sorted(partes)}'
PL = {k: [tuple(float(t) for t in loc(la, lo)) for la, lo in b['anillos'][0][:-1]] for k, b in partes.items()}
todo = [q for an in PL.values() for q in an]
rc = C['rect_orientado'](todo)
ang = rc['ang']; ca, sa = math.cos(ang), math.sin(ang)
def a_uv(x, z, ox=0.0, oz=0.0): return ((x - ox) * ca + (z - oz) * sa, -(x - ox) * sa + (z - oz) * ca)
OX, OZ = rc['cx'], rc['cz']                                    # el centro del rectángulo de toda la casa
def marco(x, z): return a_uv(x, z, OX, OZ)
def mundo(u, v): return (OX + u * ca - v * sa, OZ + u * sa + v * ca)
caja_uv = {}
for k, an in PL.items():
    uv = np.array([marco(x, z) for x, z in an])
    caja_uv[k] = [round(float(uv[:, 0].min()), 2), round(float(uv[:, 0].max()), 2), round(float(uv[:, 1].min()), 2), round(float(uv[:, 1].max()), 2)]
print('partes de la casa en su marco (u0, u1, v0, v1):', caja_uv, '· pisos', {k: b['pisos'] for k, b in partes.items()})
# Volúmenes (ver LUGAR.md, «La casa»): el cuerpo principal es part3 + part4 (dos plantas sobre la bodega, y el bajo
# cubierta del núcleo part4 bajo el tejado a cuatro aguas); part2, el cuerpo de detrás, también de dos; part1 y part5
# las dos alas bajas de una planta. Cada uno, la caja de su planta en el marco de la casa.
c3, c4 = caja_uv['part3'], caja_uv['part4']
volumenes = [
    {'nombre': 'cuerpo', 'u0': min(c3[0], c4[0]), 'u1': max(c3[1], c4[1]), 'v0': min(c3[2], c4[2]), 'v1': max(c3[3], c4[3]), 'plantas': 2, 'buhardilla': True},
    {'nombre': 'trasera', 'u0': caja_uv['part2'][0], 'u1': caja_uv['part2'][1], 'v0': caja_uv['part2'][2], 'v1': caja_uv['part2'][3], 'plantas': 2},
    {'nombre': 'ala1', 'u0': caja_uv['part1'][0], 'u1': caja_uv['part1'][1], 'v0': caja_uv['part1'][2], 'v1': caja_uv['part1'][3], 'plantas': 1},
    {'nombre': 'ala5', 'u0': caja_uv['part5'][0], 'u1': caja_uv['part5'][1], 'v0': caja_uv['part5'][2], 'v1': caja_uv['part5'][3], 'plantas': 1},
]
# el suelo: la casa está en ladera (la bodega es «terreira», medio bajo tierra). Cota de la fachada baja (la del
# lado de menos cota) y de la alta.
borde = [(u, v) for u in np.linspace(rc['lu'] * -0.5, rc['lu'] * 0.5, 9) for v in (rc['lv'] * -0.5 - 1.5, rc['lv'] * 0.5 + 1.5)] + \
        [(u, v) for v in np.linspace(rc['lv'] * -0.5, rc['lv'] * 0.5, 9) for u in (rc['lu'] * -0.5 - 1.5, rc['lu'] * 0.5 + 1.5)]
hb = np.array([H(*mundo(u, v)) for u, v in borde])
SUELO_BAJO, SUELO_ALTO = float(np.percentile(hb, 15)), float(np.percentile(hb, 85))
lado_bajo = np.array(borde)[hb <= np.percentile(hb, 20)].mean(0)
print(f'suelo alrededor de la casa: {hb.min():.1f}–{hb.max():.1f} m (p15 {SUELO_BAJO:.1f}, p85 {SUELO_ALTO:.1f}); lado bajo hacia u={lado_bajo[0]:.1f}, v={lado_bajo[1]:.1f}')

# vecinos: las demás partes de edificio del Catastro a menos de 300 m, como volúmenes sencillos con el color del
# tejado sacado de la ortofoto
def tesela(zoom, c, r):
    f = CACHE / f'wmts{zoom}' / f'{c}-{r}.jpg'
    if f.exists() and f.stat().st_size > 300:
        return f
    f.parent.mkdir(exist_ok=True)
    url = ('https://www.ign.es/wmts/pnoa-ma?layer=OI.OrthoimageCoverage&style=default&tilematrixset=GoogleMapsCompatible'
           f'&Service=WMTS&Request=GetTile&Version=1.0.0&Format=image/jpeg&TileMatrix={zoom}&TileCol={c}&TileRow={r}')
    bajar(url, f, minimo=300, espera=1)
    return f


def wmts_caja(x0, x1, z0, z1, zoom, W, Hh, nombre):
    f = CACHE / (nombre + '.png')
    if f.exists():
        return Image.open(f).convert('RGB')
    (N, O), (S, E) = geo(x0, z0), geo(x1, z1)
    n = 2 ** zoom
    tx = lambda lon: (np.asarray(lon, np.float64) + 180) / 360 * n
    ty = lambda lat: (1 - np.arcsinh(np.tan(np.radians(np.asarray(lat, np.float64)))) / np.pi) / 2 * n
    tx0, tx1, ty0, ty1 = float(tx(O)), float(tx(E)), float(ty(N)), float(ty(S))
    cols = range(int(tx0), int(tx1) + 1); filas = range(int(ty0), int(ty1) + 1)
    pares = [(cc, rr) for cc in cols for rr in filas]
    with ThreadPoolExecutor(4) as ex:
        list(ex.map(lambda p: tesela(zoom, *p), pares))
    lienzo = Image.new('RGB', (len(cols) * 256, len(filas) * 256))
    for i, cc in enumerate(cols):
        for j, rr in enumerate(filas):
            lienzo.paste(Image.open(tesela(zoom, cc, rr)).convert('RGB'), (i * 256, j * 256))
    A = np.asarray(lienzo, np.float32)
    W2, H2 = W * 2, Hh * 2
    lat = float(N) - (np.arange(H2) + 0.5) / H2 * (float(N) - float(S)); lon = float(O) + (np.arange(W2) + 0.5) / W2 * (float(E) - float(O))
    py = (ty(lat) - int(ty0)) * 256 - 0.5; px = (tx(lon) - int(tx0)) * 256 - 0.5
    PY, PX_ = np.meshgrid(py, px, indexing='ij')
    out = np.stack([ndimage.map_coordinates(A[..., k], [PY, PX_], order=1, mode='nearest') for k in range(3)], -1)
    im = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).resize((W, Hh), Image.LANCZOS)
    im.save(f); print('ortofoto', nombre, im.size, len(pares), 'teselas z' + str(zoom)); return im


def webp(im, nombre, q):
    im.save(OUT / nombre, quality=q, method=6)


orto_casa = wmts_caja(-ORTO_CERCA, ORTO_CERCA, -ORTO_CERCA, ORTO_CERCA, 19, 2048, 2048, 'pnoa-casa-z19')
oc = np.asarray(orto_casa, np.float32); CW = orto_casa.width
def a_px(x, z): return ((np.asarray(x) + ORTO_CERCA) / (2 * ORTO_CERCA) * CW, (np.asarray(z) + ORTO_CERCA) / (2 * ORTO_CERCA) * CW)

# El Catastro y la ortofoto no casan al metro (aquí, 2-3 m): no se corrige (buscar el desplazamiento por lo oscuro
# del tejado se va a las sombras); el borrado de tejados de la ortofoto se agranda para cubrirlo.
DESP = (0.0, 0.0)
mascara = Image.new('L', (CW, CW), 0); dm = ImageDraw.Draw(mascara)
edificios = []
for b in bp:
    if not b['anillos']: continue
    pts = [tuple(float(t) for t in loc(la, lo)) for la, lo in b['anillos'][0]]
    if pts[0] == pts[-1]: pts = pts[:-1]
    es_casa = b['id'].startswith(RC_CASA)
    cx, cz = np.mean(pts, 0)
    if abs(cx) > 300 or abs(cz) > 300: continue
    dm.polygon([tuple(map(float, a_px(x + DESP[0], z + DESP[1]))) for x, z in pts], fill=255)
    if es_casa or C['area'](pts) < 6: continue
    mk = Image.new('L', (CW, CW), 0)
    ImageDraw.Draw(mk).polygon([tuple(map(float, a_px(x + DESP[0], z + DESP[1]))) for x, z in pts], fill=255)
    mkA = ndimage.binary_erosion(np.asarray(mk) > 0, iterations=4)
    col = np.median(oc[mkA], 0) if mkA.sum() > 30 else np.array([96, 100, 108], np.float32)
    suelo = alt_xz(np.array([p[0] for p in pts]), np.array([p[1] for p in pts]))
    edificios.append({'id': b['id'], 'pisos': b['pisos'] or 1, 'anillo': [[round(x, 2), round(z, 2)] for x, z in pts],
                      'rect': {k: float(v) for k, v in C['rect_orientado'](pts).items()},
                      'suelo': round(float(suelo.min()), 2), 'sueloMax': round(float(suelo.max()), 2),
                      'tejado': '#%02x%02x%02x' % tuple(int(v) for v in np.clip(col, 0, 255)), 'area': round(C['area'](pts), 1)})
print('edificios del pueblo en 3D:', len(edificios))

# La casa en su marco: u a lo largo del lado largo, v a lo ancho; y desde el suelo de la fachada baja.
Y0 = round(SUELO_BAJO, 2)
TERREIRA = 2.6                 # m que el suelo puede subir dentro de la planta (la bodega medio enterrada; ver aplana_casa)
casa = {
    'x': round(OX, 2), 'z': round(OZ, 2), 'ang': round(ang, 4), 'lu': rc['lu'], 'lv': rc['lv'], 'suelo': Y0, 'sueloAlto': round(SUELO_ALTO, 2),
    'volumenes': volumenes, 'terreira': TERREIRA, 'ladoBajo': [round(float(lado_bajo[0]), 2), round(float(lado_bajo[1]), 2)],
    'cota': CUM['casa']['cota'], 'catastro': RC_CASA, 'partes': caja_uv,
}


# El MDT05 es el suelo desnudo, interpolado bajo los edificios: bajo la casa sube 8 m de un lado a otro. La bodega es
# «terreira» (medio bajo tierra): dentro de la planta (con 1 m de margen y 5 de transición) el suelo se deja entre la
# cota de la fachada baja y TERREIRA m por encima, para que el lado de arriba entierre la bodega y no la casa entera.
# Es el único retoque del relieve (ver LUGAR.md).
def aplana_casa(Xg, Zg, h):
    u = (Xg - OX) * ca + (Zg - OZ) * sa; v = -(Xg - OX) * sa + (Zg - OZ) * ca
    du = np.maximum(np.abs(u) - (rc['lu'] / 2 + 1.0), 0); dv = np.maximum(np.abs(v) - (rc['lv'] / 2 + 1.0), 0)
    w = np.clip(1 - np.hypot(du, dv) / 5.0, 0, 1); w = w * w * (3 - 2 * w)
    h2 = h * (1 - w) + np.clip(h, Y0 - 0.5, Y0 + TERREIRA) * w
    print('  casa: el relieve cambia como mucho', round(float(np.abs(h2 - h).max()), 1), 'm en', int((np.abs(h2 - h) > 0.05).sum()), 'celdas de 4 m')
    return h2


# ------------------------------------------------------------------ alturas
rasters = {}
def raster(nombre, x0, x1, z0, z1, paso, prec, archivo=None, suav=0, retoque=None):
    Xg, Zg = rejilla(x0, x1, z0, z1, paso)
    h = alt_xz(Xg, Zg)
    if retoque: h = retoque(Xg, Zg, h)
    if suav: h = ndimage.gaussian_filter(h, suav)
    assert not np.isnan(h).any(), 'huecos en el MDT de ' + nombre
    archivo = archivo or f'alturas-{nombre}.png'
    png_alturas(h, archivo, prec)
    rasters[nombre] = {'x0': x0, 'z0': z0, 'x1': x1, 'z1': z1, 'w': Xg.shape[1], 'h': Xg.shape[0], 'archivo': archivo}
    print('alturas', nombre, Xg.shape[1], 'x', Xg.shape[0], f'{h.min():.0f}-{h.max():.0f} m')
    return h

HV = raster('valle', X0, X1, Z0, Z1, 25.0, 0.5)
raster('valle50', X0, X1, Z0, Z1, 50.0, 0.5, suav=0.5)
raster('casa', -CERCA, CERCA, -CERCA, CERCA, 4.0, 0.1, retoque=aplana_casa)
raster('lejos', LEJOS[0], LEJOS[1], LEJOS[2], LEJOS[3], 400.0, 0.5, suav=0.6)
a = int(math.floor((X0 - LEJOS[0]) / 400)) + 1; b_ = int(math.ceil((X1 - LEJOS[0]) / 400)) - 1
c = int(math.floor((Z0 - LEJOS[2]) / 400)) + 1; d = int(math.ceil((Z1 - LEJOS[2]) / 400)) - 1
rasters['lejos']['hueco'] = [a, c, b_, d]
NIVEL_AGUA = float(RIO['cotaEmbalse'])

# ------------------------------------------------------------------ ortofotos (WMTS del PNOA, teselas en caché)
orto = {}
base = wmts_caja(X0, X1, Z0, Z1, 13, 1280, 1024, 'pnoa-base')
webp(base, 'orto-base.webp', 66)
orto['base'] = {'x0': X0, 'z0': Z0, 'x1': X1, 'z1': Z1, 'archivo': 'orto-base.webp'}
bw, bh = (X1 - X0) / NBX, (Z1 - Z0) / NBZ
dens = np.arange(0, S_TOT, 0.02); dx_ = np.interp(dens, rkm, rx); dz_ = np.interp(dens, rkm, rz)
# también la vista final hacia la presa (el embalse entre el final y la presa)
vx = np.linspace(FIN[0], PX, 60); vz = np.linspace(FIN[1], PZ, 60)
PTS = np.concatenate([np.stack([dx_, dz_], 1), np.stack([vx, vz], 1), np.array([[0, 0], [3500, 300], [4500, -500]])])   # y la sierra de enfrente
bloques = []
for j in range(NBZ):
    for i in range(NBX):
        bx0, bz0 = X0 + i * bw, Z0 + j * bh
        dd = np.hypot(np.clip(PTS[:, 0], bx0, bx0 + bw) - PTS[:, 0], np.clip(PTS[:, 1], bz0, bz0 + bh) - PTS[:, 1])
        k = int(dd.argmin())
        b = {'i': i, 'j': j, 'x0': round(bx0, 1), 'z0': round(bz0, 1), 'x1': round(bx0 + bw, 1), 'z1': round(bz0 + bh, 1), 'dist': round(float(dd[k]))}
        if dd[k] < 1300:
            im = wmts_caja(bx0, bx0 + bw, bz0, bz0 + bh, 16, 1024, 1024, f'pnoa-b{i}{j}')
            webp(im, f'orto-b{i}{j}-1024.webp', 68); webp(im.resize((512, 512), Image.LANCZOS), f'orto-b{i}{j}-512.webp', 70)
            b['archivos'] = {'alta': f'orto-b{i}{j}-1024.webp', 'baja': f'orto-b{i}{j}-512.webp'}
        bloques.append(b)
print('bloques con ortofoto propia:', sum(1 for b in bloques if 'archivos' in b), 'de', len(bloques))
orto['bloques'] = bloques
lej = wmts_caja(LEJOS[0], LEJOS[1], LEJOS[2], LEJOS[3], 10, 640, 608, 'pnoa-lejos')
la_ = np.asarray(lej, np.float32); ba_ = np.asarray(base, np.float32)
la_ = (la_ - la_.reshape(-1, 3).mean(0)) / (la_.reshape(-1, 3).std(0) + 1e-3) * ba_.reshape(-1, 3).std(0) + ba_.reshape(-1, 3).mean(0)
g_ = la_.mean(-1, keepdims=True); la_ = g_ + (la_ - g_) * 0.8
webp(Image.fromarray(np.clip(la_, 0, 255).astype(np.uint8)), 'orto-lejos.webp', 66)
orto['lejos'] = {'x0': LEJOS[0], 'z0': LEJOS[2], 'x1': LEJOS[1], 'z1': LEJOS[3], 'archivo': 'orto-lejos.webp'}

# la ortofoto de la casa sin tejados (los edificios van en 3D): relleno por convolución normalizada
m = ndimage.binary_dilation(np.asarray(mascara) > 0, iterations=12)      # ~1,8 m
a_ = oc.copy(); peso = (~m).astype(np.float32)
for sigma in (4, 8, 16, 32):
    num = np.stack([ndimage.gaussian_filter(a_[..., k] * peso, sigma) for k in range(3)], -1)
    den = ndimage.gaussian_filter(peso, sigma)[..., None]
    hueco = m & (den[..., 0] > 0.15)
    a_[hueco] = (num / np.maximum(den, 1e-4))[hueco]; peso = np.maximum(peso, hueco.astype(np.float32)); m = m & ~hueco
orto_c2 = Image.fromarray(np.clip(a_, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.4))
webp(orto_c2, 'orto-casa-2048.webp', 72); webp(orto_c2.resize((1024, 1024), Image.LANCZOS), 'orto-casa-1024.webp', 74)
orto['casa'] = {'x0': -ORTO_CERCA, 'z0': -ORTO_CERCA, 'x1': ORTO_CERCA, 'z1': ORTO_CERCA, 'archivos': {'alta': 'orto-casa-2048.webp', 'baja': 'orto-casa-1024.webp'}}

# ------------------------------------------------------------------ el río y los hitos en la escena
PASO = 12.0
sk = np.arange(0, S_TOT * 1000 + PASO, PASO) / 1000; sk[-1] = S_TOT
cx_ = np.interp(sk, rkm, rx); cz_ = np.interp(sk, rkm, rz)
cinta = [[round(float(x), 1), round(float(z), 1), round(float(k), 3)] for x, z, k in zip(cx_, cz_, sk)]
K_RIO = float(RIO['rio']['kmBajada'])
hitos = []
for h in RIO['hitos']:
    x, z = loc(h['lat'], h['lon'])
    hitos.append({'nombre': h['nombre'], 'km': h['km'], 'tipo': h['tipo'], 'cota': h['cota'], 'x': round(float(x), 1), 'z': round(float(z), 1),
                  'y': round(H(float(x), float(z)), 1), 'detalle': h.get('detalle', '')})
vistas = []
for v in RIO['vistas']:
    x, z = loc(v['lat'], v['lon'])
    vistas.append({'nombre': v['nombre'], 'tipo': v['tipo'], 'km': v.get('km', S_TOT), 'cota': v['cota'], 'x': round(float(x), 1), 'z': round(float(z), 1),
                   'y': round(H(float(x), float(z)), 1), 'detalle': v.get('detalle', '')})
# las cumbres con nombre que se ven desde la casa (lugar-cumbres.json): rótulos en el plano de la casa
cumbres = []
for c_ in CUM['cumbres']:
    az = math.radians(c_['rumbo']); dkm = c_['km'] * 1000
    x, z = math.sin(az) * dkm, -math.cos(az) * dkm
    if X0 < x < X1 and Z0 < z < Z1:
        cumbres.append({'nombre': c_['nombre'], 'cota': c_['cota'], 'x': round(x, 1), 'z': round(z, 1), 'y': round(H(x, z), 1), 'tipo': 'cumbre'})
# y las sierras a la vista (alineaciones del Nomenclátor del IGN): su rótulo, sobre el punto más alto a menos de 600 m
for s_ in CUM.get('sierras', []):
    if not s_['aLaVista']: continue
    az = math.radians(s_['rumbo']); dkm = s_['km'] * 1000
    x, z = math.sin(az) * dkm, -math.cos(az) * dkm
    if not (X0 < x < X1 and Z0 < z < Z1): continue
    G = np.linspace(-600, 600, 25); GX, GZ = np.meshgrid(G, G); hh = alt_xz(x + GX, z + GZ); k = np.unravel_index(int(np.nanargmax(hh)), hh.shape)
    cumbres.append({'nombre': s_['nombre'], 'cota': None, 'x': round(float(x + GX[k]), 1), 'z': round(float(z + GZ[k]), 1), 'y': round(float(hh[k]) + 120, 1), 'tipo': 'sierra'})


# ------------------------------------------------------------------ el vuelo de la cámara
# p 0 → P_SALE: la casa de cerca y la sierra del Valledor detrás.  P_SALE → P_LLEGA: baja al río y lo sigue (km 0 →
# final).  P_LLEGA → 1: sobre el embalse, gira hacia la presa.
P_SALE, P_LLEGA = 0.14, 0.9
ds = 10.0
s = np.arange(-3000, S_TOT * 1000 + 3000 + ds, ds)
sx = np.interp(s, rkm * 1000, rx); sz = np.interp(s, rkm * 1000, rz)
def rumbo_medio(a, b): v = np.array([np.interp(b, rkm * 1000, rx) - np.interp(a, rkm * 1000, rx), np.interp(b, rkm * 1000, rz) - np.interp(a, rkm * 1000, rz)]); return v / np.hypot(*v)
d_ini = rumbo_medio(0, 1500); d_fin = rumbo_medio(S_TOT * 1000 - 900, S_TOT * 1000)
antes = s < 0; desp = s > S_TOT * 1000
sx[antes] = rx[0] + d_ini[0] * s[antes]; sz[antes] = rz[0] + d_ini[1] * s[antes]
sx[desp] = rx[-1] + d_fin[0] * (s[desp] - S_TOT * 1000); sz[desp] = rz[-1] + d_fin[1] * (s[desp] - S_TOT * 1000)
gs = lambda v, sig: ndimage.gaussian_filter1d(v, sig / ds, mode='nearest')
ax_, az_ = gs(sx, 350), gs(sz, 350)
i_de = lambda m_: np.clip(((m_ - s[0]) / ds).astype(int), 0, len(s) - 1)
ii = np.arange(len(s))
dxv = ax_[np.clip(ii + 80, 0, len(s) - 1)] - ax_[np.clip(ii - 30, 0, len(s) - 1)]; dzv = az_[np.clip(ii + 80, 0, len(s) - 1)] - az_[np.clip(ii - 30, 0, len(s) - 1)]
nn = np.hypot(dxv, dzv); dxv /= nn; dzv /= nn
ATRAS, ALTO = 430.0, 230.0
camx = gs(ax_ - ATRAS * dxv, 280); camz = gs(az_ - ATRAS * dzv, 280)
mirx = ax_[np.clip(ii + 40, 0, len(s) - 1)]; mirz = az_[np.clip(ii + 40, 0, len(s) - 1)]
miry = alt_xz(mirx, mirz)
suelo_ruta = alt_xz(sx, sz)
tope = np.full(len(s), -1e9)
for ddx, ddz in [(0, 0)] + [(250 * math.cos(t), 250 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 8, endpoint=False)] + [(120 * math.cos(t), 120 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 6, endpoint=False)]:
    tope = np.maximum(tope, alt_xz(camx + ddx, camz + ddz))
camy = np.maximum(gs(suelo_ruta, 300) + ALTO, tope + 110)
# el punto del río tiene que verse: si el relieve tapa la línea cámara → río, la cámara sube
for vuelta in range(16):
    malo = np.zeros(len(s), bool)
    for t in np.linspace(0.08, 0.95, 24):
        lx = camx + (sx - camx) * t; lz = camz + (sz - camz) * t; ly = camy + (suelo_ruta + 4 - camy) * t
        malo |= alt_xz(lx, lz) > ly - 6
    if not malo.any(): break
    camy = camy + 25 * ndimage.maximum_filter1d(malo.astype(float), 41)
print('  vuelo: puntos con el río tapado tras subir la cámara:', int(malo.sum()), '(vueltas:', vuelta + 1, ')')
camy = gs(ndimage.maximum_filter1d(camy, 41), 300)

# planos de la casa (en su marco: u a lo largo, v a lo ancho; el lado bajo es la fachada que se ve desde el valle)
lb = np.array(casa['ladoBajo']); lb = lb / (np.hypot(*lb) or 1)        # hacia el lado bajo, en (u, v)
def P(u, v, alto): x, z = mundo(u, v); return [round(x, 1), round(Y0 + alto, 1), round(z, 1)]
def Pd(dist, lat_, alto):
    """Un punto a `dist` m hacia el lado bajo y `lat_` m de lado, desde el centro de la casa."""
    u = lb[0] * dist - lb[1] * lat_; v = lb[1] * dist + lb[0] * lat_
    return P(u, v, alto)
# la sierra del Valledor, a la que mira la ventana (vistaPortada): detrás de la casa en el primer plano
rv = math.radians(CUM['vistaPortada']['rumbo'])
SX, SZ = math.sin(rv) * 4600, -math.cos(rv) * 4600
claves = [
    (0.000, Pd(19, -5, 13.0), P(0, 0, 4.0), 0.0),       # sobre la calle, del lado bajo: la fachada con la bodega
    (0.045, Pd(34, -14, 26), P(0, 0, 4.5), 0.0),
    (0.090, [round(-math.sin(rv) * 140, 1), round(Y0 + 70, 1), round(math.cos(rv) * 140, 1)], [round(SX, 1), round(H(SX, SZ) - 150, 1), round(SZ, 1)], 0.0),   # detrás de la casa, mirando a la sierra
    (0.120, [round(-math.sin(rv) * 260, 1), round(Y0 + 190, 1), round(math.cos(rv) * 260, 1)], [round(SX * 0.5, 1), round(H(SX * 0.5, SZ * 0.5), 1), round(SZ * 0.5, 1)], 0.0),
]
k0 = int(i_de(np.array([0.0]))[0]); k1 = int(i_de(np.array([S_TOT * 1000]))[0])
for k in list(range(k0, k1, 20)) + [k1]:
    f = (s[k] / 1000) / S_TOT
    claves.append((round(P_SALE + (P_LLEGA - P_SALE) * f, 5), [round(float(camx[k]), 1), round(float(camy[k]), 1), round(float(camz[k]), 1)],
                   [round(float(mirx[k]), 1), round(float(miry[k]) + 20, 1), round(float(mirz[k]), 1)], round(float(s[k] / 1000), 3)))
# el final: sobre el agua, sube y pasa por encima del espolón que tapa la presa desde la boca del río (el embalse hace
# una curva: en línea recta hay una loma de 584 m entre medias); desde encima de la loma, la presa al fondo
dpx, dpz = PX - FIN[0], PZ - FIN[1]; dl = math.hypot(dpx, dpz); ux, uz = dpx / dl, dpz / dl
c1x, c1z = FIN[0] - ux * 650, FIN[1] - uz * 650
c2x, c2z = FIN[0] + ux * 2300, FIN[1] + uz * 2300
claves.append((0.94, [round(c1x, 1), round(NIVEL_AGUA + 300, 1), round(c1z, 1)], [round(FIN[0] + ux * 1500, 1), round(NIVEL_AGUA + 120, 1), round(FIN[1] + uz * 1500, 1)], S_TOT))
claves.append((1.0, [round(c2x, 1), round(H(c2x, c2z) + 230, 1), round(c2z, 1)], [round(PX, 1), round(NIVEL_AGUA + 30, 1), round(PZ, 1)], S_TOT))
vuelo = [{'p': c_[0], 'pos': c_[1], 'mira': c_[2], 'km': c_[3]} for c_ in claves]
assert all(vuelo[i]['p'] < vuelo[i + 1]['p'] for i in range(len(vuelo) - 1)), 'claves del vuelo desordenadas'


def monotona(ps, vs):
    k = len(ps); dd = [(vs[i + 1] - vs[i]) / (ps[i + 1] - ps[i]) for i in range(k - 1)]; mm = [0.0] * k
    for i in range(1, k - 1):
        if dd[i - 1] * dd[i] <= 0: continue
        h0, h1 = ps[i] - ps[i - 1], ps[i + 1] - ps[i]
        mm[i] = 3 * (h0 + h1) / ((2 * h1 + h0) / dd[i - 1] + (h1 + 2 * h0) / dd[i])
    ps = np.array(ps); vs = np.array(vs); mm = np.array(mm)
    def f(p):
        j = np.clip(np.searchsorted(ps, p, side='right') - 1, 0, k - 2)
        h = ps[j + 1] - ps[j]; t = np.clip((p - ps[j]) / h, 0, 1)
        return (2 * t**3 - 3 * t**2 + 1) * vs[j] + (t**3 - 2 * t**2 + t) * h * mm[j] + (-2 * t**3 + 3 * t**2) * vs[j + 1] + (t**3 - t**2) * h * mm[j + 1]
    return f


def holgura(vu, n=6000):
    ps = [v['p'] for v in vu]
    fx_, fy_, fz_ = (monotona(ps, [v['pos'][i] for v in vu]) for i in range(3))
    Pp = np.linspace(0, 1, n)
    return fy_(Pp) - alt_xz(fx_(Pp), fz_(Pp)), Pp


minimo = lambda Pp: np.where(Pp < 0.05, 3.0, np.where(Pp < 0.12, 25.0, np.where(Pp > 0.93, 90.0, 70.0)))
for vuelta in range(60):
    hol, Pp = holgura(vuelo)
    falta = hol - minimo(Pp)
    if falta.min() >= 0: break
    k = int(falta.argmin()); j = min(range(len(vuelo)), key=lambda i: abs(vuelo[i]['p'] - Pp[k]))
    vuelo[j]['pos'][1] = round(vuelo[j]['pos'][1] + max(15.0, -float(falta[k]) + 5), 1)
hol, Pp = holgura(vuelo)
print(f'vuelo: {len(vuelo)} claves · holgura mínima sobre el relieve: {hol[Pp < 0.05].min():.1f} m (casa) · '
      f'{hol[(Pp >= 0.12) & (Pp <= 0.93)].min():.0f} m (río) · {hol[Pp > 0.93].min():.0f} m (embalse)')
print('  altura de la cámara sobre el río, cada km:', [round(float(camy[int(i_de(np.array([m_ * 1000.0]))[0])] - suelo_ruta[int(i_de(np.array([m_ * 1000.0]))[0])])) for m_ in range(0, int(S_TOT) + 1)])

# en el último plano, la presa tiene que caer dentro del encuadre
c_ = np.array(vuelo[-1]['pos']); t_ = np.array(vuelo[-1]['mira']); q_ = np.array([PX, H(PX, PZ) + 20, PZ])
def ang_h(v): return math.degrees(math.atan2(v[0], -v[2]))
def ang_v(v): return math.degrees(math.atan2(v[1], math.hypot(v[0], v[2])))
dh_, dv_ = ang_h(q_ - c_) - ang_h(t_ - c_), ang_v(q_ - c_) - ang_v(t_ - c_)
print(f'  plano final: la presa a {np.linalg.norm(q_ - c_):.0f} m, {dh_:+.1f}° en horizontal y {dv_:+.1f}° en vertical respecto al centro del encuadre')
assert abs(dh_) < 16 and abs(dv_) < 14, 'la presa se sale del último plano'
_t = np.linspace(0.03, 0.97, 200); _x = c_[0] + (q_[0] - c_[0]) * _t; _z = c_[2] + (q_[2] - c_[2]) * _t; _y = c_[1] + (q_[1] - c_[1]) * _t
_hol = float((_y - alt_xz(_x, _z)).min())
print(f'  la presa se ve desde el último plano: la línea de vista pasa a {_hol:.0f} m del relieve como poco')
assert _hol > 5, 'el relieve tapa la presa en el último plano'


def dentro_pol(x, z, an):
    c0 = False
    for i in range(len(an)):
        (x1, z1), (x2, z2) = an[i], an[i - 1]
        if (z1 > z) != (z2 > z) and x < (x2 - x1) * (z - z1) / (z2 - z1) + x1: c0 = not c0
    return c0
for v in vuelo[:3]:
    for e in edificios:      # dentro de la planta de un vecino (o a menos de 2 m), la cámara tiene que ir por encima de su tejado
        cerca_ = dentro_pol(v['pos'][0], v['pos'][2], e['anillo']) or min(math.hypot(v['pos'][0] - x, v['pos'][2] - z) for x, z in e['anillo']) < 2
        assert not cerca_ or v['pos'][1] > e['sueloMax'] + e['pisos'] * 2.9 + 4, f"la cámara (p = {v['p']}) choca con {e['id']}"
    print('  clave p =', v['p'], '· cámara a', round(v['pos'][1] - H(v['pos'][0], v['pos'][2]), 1), 'm del suelo ·',
          round(min(math.hypot(v['pos'][0] - x, v['pos'][2] - z) for e in edificios for x, z in e['anillo']), 1), 'm del edificio vecino más cercano')

escena = {
    'caja': {'x0': X0, 'z0': Z0, 'x1': X1, 'z1': Z1}, 'kx': round(KX, 2), 'kz': KZ, 'lat': CASA[0], 'lon': CASA[1],
    'casa': casa, 'final': {'x': round(FIN[0], 1), 'z': round(FIN[1], 1), 'y': round(NIVEL_AGUA, 1)},
    'presa': {'x': round(PX, 1), 'z': round(PZ, 1), 'y': round(H(PX, PZ), 1), 'aKm': PRESA['desdeFinalKm']},
    'nivelAgua': NIVEL_AGUA, 'kmTotal': RIO['kmTotal'], 'kmFinal': S_TOT, 'kmRio': K_RIO, 'kmEmbalse': RIO['kmEmbalse'],
    'rasters': rasters, 'orto': orto, 'edificios': edificios,
    'cinta': cinta, 'hitos': hitos, 'vistas': vistas, 'cumbres': cumbres, 'vuelo': vuelo, 'tramos': {'sale': P_SALE, 'llega': P_LLEGA},
    'sierra': {'x': round(SX, 1), 'z': round(SZ, 1), 'rumbo': CUM['vistaPortada']['rumbo']},
    'fuente': 'scripts/lugar-datos.py (agente Lugar 3D)', 'fecha': time.strftime('%Y-%m-%d'),
}
(DATA / 'lugar-escena.json').write_text(json.dumps(escena, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print('escrito data/lugar-escena.json', (DATA / 'lugar-escena.json').stat().st_size // 1024, 'KB')
tot = sum(f.stat().st_size for f in OUT.iterdir())
print('img/lugar/:', len(list(OUT.iterdir())), 'ficheros ·', tot // 1024, 'KB')

# imagen de comprobación (no va a la web): la ortofoto de la casa con los volúmenes del modelo encima
if len(sys.argv) > 1:
    L = 30.0; k0_ = int((ORTO_CERCA - L) / (2 * ORTO_CERCA) * CW); k1_ = CW - k0_
    im = orto_casa.crop((k0_, k0_, k1_, k1_)).resize((1100, 1100), Image.LANCZOS); dr = ImageDraw.Draw(im)
    px = lambda x, z: ((x + DESP[0] + L) / (2 * L) * 1100, (z + DESP[1] + L) / (2 * L) * 1100)
    for vo, col in zip(volumenes, [(255, 60, 60), (255, 200, 0), (0, 255, 255), (255, 0, 255)]):
        pts = [px(*mundo(u, v)) for u, v in ((vo['u0'], vo['v0']), (vo['u1'], vo['v0']), (vo['u1'], vo['v1']), (vo['u0'], vo['v1']), (vo['u0'], vo['v0']))]
        dr.line(pts, fill=col, width=3)
    for v in vuelo[:2]: x, y = px(v['pos'][0], v['pos'][2]); dr.ellipse((x - 6, y - 6, x + 6, y + 6), outline=(255, 255, 255), width=3)
    x, y = px(*mundo(lb[0] * 12, lb[1] * 12)); dr.text((x, y), 'lado bajo', fill=(255, 255, 255))
    im.save(sys.argv[1], quality=90); print('comprobación en', sys.argv[1])
