# Utillaje común de los scripts lugar-* de Apartamentos El Valledor (agente Lugar 3D).
# No se ejecuta solo: lo cargan lugar-cumbres.py, lugar-rio.py y lugar-datos.py con runpy.
# Sale del de Camín de Muniellos y del horizonte de Alba (mismo utillaje, otra casa).
#
# Fuentes (todas abiertas):
#   - MDT05, MDT25 y MDT200 del IGN por WCS (servicios.idee.es/wcs-inspire/mdt)       CC BY 4.0, © IGN
#   - Ortofoto PNOA por WMTS (www.ign.es/wmts/pnoa-ma)                                 CC BY 4.0, © IGN
#   - Edificios del Catastro INSPIRE (ovc.catastro.meh.es, WFS BU)                     © Dirección General del Catastro
#   - Cumbres, pueblos y ríos de OpenStreetMap (Overpass o la API 0.6)                  ODbL, © colaboradores de OSM
# Todo lo descargado se guarda en ref/raw/lugar-cache/ (no viaja a la web ni al repo: ref/ está en .gitignore).
import functools, json, math, pathlib, re, time, urllib.parse, urllib.request
import numpy as np
from scipy import ndimage
import tifffile

print = functools.partial(print, flush=True)
R = pathlib.Path(__file__).resolve().parent.parent
CACHE = R / 'ref' / 'raw' / 'lugar-cache'; CACHE.mkdir(parents=True, exist_ok=True)
DATA = R / 'data'; DATA.mkdir(exist_ok=True)
UA = {'User-Agent': 'datos-mapa-script/1.0 (uso puntual)'}       # sin datos personales (Overpass da 406 sin UA)

GPS_TURISMO = (43.1700903, -6.7905616)     # ficha de Turismo Asturias
OSM_TREMADO = (43.1700460, -6.7901189)     # nodo 1015192265 «Tremado»
R_TIERRA = 6371008.8
K_REFR = 0.13                              # refracción terrestre normal
R_EF = R_TIERRA / (1 - K_REFR)


def bajar(url, destino, intentos=5, minimo=2000, espera=3, datos=None):
    if destino.exists() and destino.stat().st_size > minimo:
        return destino.read_bytes()
    for k in range(intentos):
        try:
            req = urllib.request.Request(url, data=datos, headers=UA)
            b = urllib.request.urlopen(req, timeout=180).read()
            if len(b) < minimo and b'<' in b[:200]:
                raise IOError(b[:120])
            destino.write_bytes(b); print('bajado', destino.name, len(b) // 1024, 'KB'); return b
        except Exception as e:
            print('falla', destino.name, str(e)[:90]); time.sleep(espera + 4 * k)
    raise SystemExit('No se pudo bajar ' + destino.name)


class Raster:
    """Un GeoTIFF del WCS con su caja leída de las etiquetas (no se supone la pedida)."""
    def __init__(self, f):
        t = tifffile.TiffFile(f); p = t.pages[0]
        self.a = p.asarray().astype(np.float32)
        sx, sy = p.tags['ModelPixelScaleTag'].value[:2]
        tp = p.tags['ModelTiepointTag'].value
        self.O, self.N = tp[3], tp[4]; self.sx, self.sy = sx, sy
        self.E = self.O + sx * self.a.shape[1]; self.S = self.N - sy * self.a.shape[0]
        self.a[self.a < -100] = np.nan
        t.close()

    def dentro(self, lat, lon, margen=2):
        return ((lat > self.S + margen * self.sy) & (lat < self.N - margen * self.sy) &
                (lon > self.O + margen * self.sx) & (lon < self.E - margen * self.sx))

    def muestrea(self, lat, lon, orden=1):
        fil = (self.N - lat) / self.sy - 0.5; col = (lon - self.O) / self.sx - 0.5
        return ndimage.map_coordinates(self.a, [fil, col], order=orden, mode='nearest', prefilter=False)


def wcs(cov, S, N, O, E, nombre):
    url = ('https://servicios.idee.es/wcs-inspire/mdt?SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCoverage'
           f'&COVERAGEID={cov}&FORMAT=image/tiff&SUBSET=Lat({S},{N})&SUBSET=Long({O},{E})')
    bajar(url, CACHE / nombre)
    return Raster(CACHE / nombre)


def teselas(cov, S, N, O, E, nx, ny, base):
    out = []
    for i in range(nx):
        for j in range(ny):
            o, e = O + (E - O) * i / nx, O + (E - O) * (i + 1) / nx
            s, n = S + (N - S) * j / ny, S + (N - S) * (j + 1) / ny
            # solape de 0,004° para que el muestreo bilineal no caiga en el borde
            out.append(wcs(cov, round(s - 0.004, 5), round(n + 0.004, 5), round(o - 0.004, 5), round(e + 0.004, 5), f'{base}-{i}{j}.tif'))
    return out


# Las capas del relieve, alrededor de Tremado. La caja del MDT05 cubre la casa, el valle entero y Salime.
CAJA5 = dict(S=43.075, N=43.265, O=-6.935, E=-6.665)          # ≈ 22 × 21 km
_CAPAS = None


def capas():
    global _CAPAS
    if _CAPAS is None:
        c = CAJA5
        la, lo = OSM_TREMADO
        m5 = teselas('Elevacion4258_5', c['S'], c['N'], c['O'], c['E'], 3, 3, 'mdt5')
        m25 = teselas('Elevacion4258_25', la - 0.48, la + 0.48, lo - 0.66, lo + 0.66, 2, 2, 'mdt25')      # ≈ 107 × 107 km
        m200 = [wcs('Elevacion4258_200', round(la - 1.5, 3), round(la + 1.5, 3), round(lo - 2.05, 3), round(lo + 2.05, 3), 'mdt200.tif')]
        _CAPAS = [m5, m25, m200]
    return _CAPAS


def altura_geo(lat, lon, desde=0):
    """Altura (m) del MDT más fino que cubra cada punto (MDT05, MDT25, MDT200). desde: saltarse capas finas."""
    lat = np.asarray(lat, np.float64).ravel(); lon = np.asarray(lon, np.float64).ravel()
    h = np.full(lat.shape, np.nan)
    for capa in capas()[desde:]:
        for r in capa:
            pend = np.isnan(h)
            if not pend.any():
                return h
            m = pend & r.dentro(lat, lon)
            if m.any():
                h[m] = r.muestrea(lat[m], lon[m])
    return h


def haversine(lat1, lon1, lat2, lon2):
    p1, p2 = np.radians(lat1), np.radians(lat2)
    a = np.sin((p2 - p1) / 2) ** 2 + np.cos(p1) * np.cos(p2) * np.sin(np.radians(lon2 - lon1) / 2) ** 2
    return 2 * R_TIERRA * np.arcsin(np.sqrt(a))


def destino(lat0, lon0, az, d):
    """Punto a distancia d (m) y rumbo az (rad) sobre la esfera."""
    p0, l0 = math.radians(lat0), math.radians(lon0)
    dr = np.asarray(d) / R_TIERRA
    p = np.arcsin(np.sin(p0) * np.cos(dr) + np.cos(p0) * np.sin(dr) * np.cos(az))
    l = l0 + np.arctan2(np.sin(az) * np.sin(dr) * np.cos(p0), np.cos(dr) - np.sin(p0) * np.sin(p))
    return np.degrees(p), np.degrees(l)


def rumbo_dist(lat0, lon0, lat, lon):
    """Rumbo (°, 0 = norte, horario) y distancia (m) de (lat0, lon0) a un punto (esfera)."""
    p1, p2 = math.radians(lat0), math.radians(lat); dl = math.radians(lon - lon0)
    y = math.sin(dl) * math.cos(p2); x = math.cos(p1) * math.sin(p2) - math.sin(p1) * math.cos(p2) * math.cos(dl)
    az = (math.degrees(math.atan2(y, x)) + 360) % 360
    c = math.sin(p1) * math.sin(p2) + math.cos(p1) * math.cos(p2) * math.cos(dl)
    return az, R_TIERRA * math.acos(min(1.0, c))


# ------------------------------------------------------------------ Catastro
def wfs_bu(tipo, S, O, N, E, nombre):
    url = (f'https://ovc.catastro.meh.es/INSPIRE/wfsBU.aspx?service=WFS&version=2.0.0&request=GetFeature'
           f'&typenames={tipo}&srsname=EPSG::4258&bbox={S},{O},{N},{E}')
    return bajar(url, CACHE / nombre, minimo=600).decode('latin-1')


def poligonos(xml, patron_id=r'localId>([^<]+)'):
    """[{id, pisos, bajo, anillos: [[(lat, lon), …]]}] de un GML de edificios del Catastro."""
    out = []
    for m in re.finditer(r'<(?:gml:featureMember|wfs:member|member)>(.*?)</(?:gml:featureMember|wfs:member|member)>', xml, re.S):
        f = m.group(1)
        lid = re.search(patron_id, f)
        pis = re.search(r'numberOfFloorsAboveGround>(\d+)', f); baj = re.search(r'numberOfFloorsBelowGround>(\d+)', f)
        ano = re.search(r'<bu-core2d:beginning>(\d{4})', f) or re.search(r'dateOfConstruction.*?(\d{4})', f, re.S)
        uso = re.search(r'currentUse>([^<]+)', f)
        anillos = []
        for pl in re.findall(r'<gml:posList[^>]*>([^<]+)</gml:posList>', f):
            v = list(map(float, pl.split()))
            anillos.append([(v[i], v[i + 1]) for i in range(0, len(v), 2)])
        out.append({'id': lid.group(1) if lid else '?', 'pisos': int(pis.group(1)) if pis else None,
                    'bajo': int(baj.group(1)) if baj else 0, 'anillos': anillos,
                    'ano': ano.group(1) if ano else None, 'uso': uso.group(1) if uso else None})
    return out


def centroide_geo(anillo):
    """Centroide de área de un anillo lat/lon (en metros locales y de vuelta) y su área (m²)."""
    la0, lo0 = anillo[0]
    kx = 111320 * math.cos(math.radians(la0)); kz = 110950
    P = [((lo - lo0) * kx, (la - la0) * kz) for la, lo in anillo]
    if P[0] != P[-1]: P.append(P[0])
    A = cx = cy = 0.0
    for i in range(len(P) - 1):
        x0, y0 = P[i]; x1, y1 = P[i + 1]; c = x0 * y1 - x1 * y0
        A += c; cx += (x0 + x1) * c; cy += (y0 + y1) * c
    A /= 2; cx /= 6 * A; cy /= 6 * A
    return la0 + cy / kz, lo0 + cx / kx, abs(A)


def dentro_poligono(lat, lon, anillo):
    c = False; n = len(anillo)
    for i in range(n):
        y1, x1 = anillo[i]; y2, x2 = anillo[i - 1]
        if (y1 > lat) != (y2 > lat) and lon < (x2 - x1) * (lat - y1) / (y2 - y1) + x1:
            c = not c
    return c


# ------------------------------------------------------------------ OpenStreetMap
ESPEJOS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter',
           'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter']


def overpass(Q, nombre, vueltas=3):
    f = CACHE / nombre
    if f.exists() and f.stat().st_size > 200:
        return json.loads(f.read_text(encoding='utf-8'))
    datos = urllib.parse.urlencode({'data': Q}).encode()
    espera = 4
    for vuelta in range(vueltas):
        for url in ESPEJOS:
            try:
                req = urllib.request.Request(url, data=datos, headers=UA)
                j = json.loads(urllib.request.urlopen(req, timeout=90).read())
                if 'elements' in j and j['elements']:
                    print('OSM', url.split('/')[2], len(j['elements']), 'elementos →', nombre)
                    f.write_text(json.dumps(j, ensure_ascii=False), encoding='utf-8')
                    return j
                print('vacío', url)
            except Exception as e:
                print('falla', url.split('/')[2], str(e)[:80])
        time.sleep(espera); espera *= 2
    return None


def dp(P, eps):
    """Douglas-Peucker en metros: máscara de puntos que se quedan."""
    keep = np.zeros(len(P), bool); keep[0] = keep[-1] = True; pila = [(0, len(P) - 1)]
    while pila:
        a, b = pila.pop()
        if b <= a + 1: continue
        ab = P[b] - P[a]; L = np.hypot(*ab)
        d = np.abs(ab[0] * (P[a + 1:b, 1] - P[a, 1]) - ab[1] * (P[a + 1:b, 0] - P[a, 0])) / L if L > 0 else np.hypot(*(P[a + 1:b] - P[a]).T)
        i = int(d.argmax())
        if d[i] > eps:
            keep[a + 1 + i] = True; pila += [(a, a + 1 + i), (a + 1 + i, b)]
    return keep


def area(pts):
    return 0.5 * abs(sum(pts[i][0] * pts[i - 1][1] - pts[i - 1][0] * pts[i][1] for i in range(len(pts))))


def rect_orientado(pts):
    """El rectángulo de área mínima (lado largo «lu» a lo largo de «ang», medido desde +x hacia +z)."""
    P = np.array(pts); mejor = None
    for g in np.radians(np.arange(0, 180, 0.25)):
        c, s = math.cos(g), math.sin(g)
        u = P[:, 0] * c + P[:, 1] * s; v = -P[:, 0] * s + P[:, 1] * c
        a = (u.max() - u.min()) * (v.max() - v.min())
        if (mejor is None or a < mejor[0] - 1e-6) and (u.max() - u.min()) >= (v.max() - v.min()):
            mejor = (a, g, (u.max() + u.min()) / 2, (v.max() + v.min()) / 2, u.max() - u.min(), v.max() - v.min())
    a, g, uc, vc, lu, lv = mejor
    c, s = math.cos(g), math.sin(g)
    return {'cx': round(uc * c - vc * s, 2), 'cz': round(uc * s + vc * c, 2), 'lu': round(lu, 2), 'lv': round(lv, 2), 'ang': round(g, 4)}
