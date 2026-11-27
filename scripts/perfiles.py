# «Qué hay detrás de cada sierra»: el PERFIL DE ALTURA de cada ruta de OSRM, medido sobre el MDT del IGN, y
# data/distancias.json (lo que lee construir.mjs). No toca el 3D (es de Lugar).
# Fuentes: MDT25 y MDT200 del IGN por WCS (servicios.idee.es/wcs-inspire/mdt), CC BY 4.0 «© Instituto Geográfico
# Nacional»; rutas y sitios de OpenStreetMap con OSRM (ref/raw/rutas.json, de scripts/distancias-rutas.mjs), ODbL.
# User-Agent genérico, sin datos personales.   python -I -X utf8 scripts/perfiles.py
# (receta de ../camin-de-muniellos-web/scripts/relieve.py)
import json, math, time, urllib.request
from pathlib import Path
import numpy as np
import tifffile
from scipy import ndimage

RAIZ = Path(__file__).resolve().parent.parent
CACHE = RAIZ / 'ref/raw/relieve-cache'
CACHE.mkdir(parents=True, exist_ok=True)
UA = 'datos-mapa-script/1.0 (uso puntual)'
rutas = json.loads((RAIZ / 'ref/raw/rutas.json').read_text(encoding='utf-8'))


def bajar(url, f):
    if f.exists() and f.stat().st_size > 1000:
        return
    for i in range(4):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA})
            with urllib.request.urlopen(req, timeout=240) as r:
                data = r.read()
            if len(data) > 1000:
                f.write_bytes(data); return
        except Exception as e:
            print('  reintento', i, e)
        time.sleep(4 * (i + 1))
    raise SystemExit('no baja ' + url)


def wcs(cov, S, N, O, E, nombre):
    url = ('https://servicios.idee.es/wcs-inspire/mdt?SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCoverage'
           f'&COVERAGEID={cov}&FORMAT=image/tiff&SUBSET=Lat({S},{N})&SUBSET=Long({O},{E})')
    f = CACHE / nombre
    bajar(url, f)
    with tifffile.TiffFile(f) as t:
        a = t.pages[0].asarray().astype(np.float32)
        escala = t.pages[0].tags['ModelPixelScaleTag'].value
        tie = t.pages[0].tags['ModelTiepointTag'].value
    a[a < -1000] = np.nan
    return {'z': a, 'lon0': tie[3], 'lat0': tie[4], 'dlon': escala[0], 'dlat': escala[1],
            'S': tie[4] - a.shape[0] * escala[1], 'N': tie[4], 'O': tie[3], 'E': tie[3] + a.shape[1] * escala[0]}


def muestrear(M, lat, lon):
    fy = (M['lat0'] - lat) / M['dlat'] - 0.5
    fx = (lon - M['lon0']) / M['dlon'] - 0.5
    return ndimage.map_coordinates(np.nan_to_num(M['z'], nan=0.0), [np.atleast_1d(fy), np.atleast_1d(fx)], order=1, mode='nearest')


print('MDT25 (Allande, el Alto Navia y Cangas)…')
M25 = wcs('Elevacion4258_25', 42.98, 43.37, -7.00, -6.48, 'mdt25-allande.tif')
print('  ', M25['z'].shape)
print('MDT200 (Oviedo, el aeropuerto y Lugo)…')
M200 = wcs('Elevacion4258_200', 42.90, 43.64, -7.65, -5.75, 'mdt200-occidente.tif')
print('  ', M200['z'].shape)
dentro25 = lambda la, lo: (la > M25['S'] + 0.002) & (la < M25['N'] - 0.002) & (lo > M25['O'] + 0.002) & (lo < M25['E'] - 0.002)


def cota(la, lo):
    la, lo = np.atleast_1d(la), np.atleast_1d(lo)
    z = muestrear(M200, la, lo)
    m = dentro25(la, lo)
    if m.any():
        z[m] = muestrear(M25, la[m], lo[m])
    return z


def hav(a, b):
    r = math.pi / 180
    dx = (b[0] - a[0]) * r * math.cos((a[1] + b[1]) / 2 * r); dy = (b[1] - a[1]) * r
    return 6371000 * math.hypot(dx, dy)


casa = rutas['casa']
cota_casa = float(cota(casa['lat'], casa['lon'])[0])
print('cota de la casa en el MDT25:', round(cota_casa, 1), 'm')
N = 64
salida = {'fecha': rutas['fecha'], 'fuente': rutas['fuente'], 'nota': rutas['nota'], 'casa': {**casa, 'cota': round(cota_casa)},
          'relieve': '© Instituto Geográfico Nacional: MDT25 (Allande, Alto Navia, Cangas) y MDT200 (Oviedo, aeropuerto, Lugo), CC BY 4.0',
          'orden': [], 'sitios': {}}
for sid in rutas['orden']:
    s = rutas['sitios'][sid]
    if 'coche' not in s:
        print('  sin ruta:', sid, s.get('error')); continue
    if s['grupo'] == 'llegar':                                    # fuera del MDT medido: solo km y minutos
        salida['llegar'] = salida.get('llegar', {})
        salida['llegar'][sid] = {'nombre': s['nombre'], 'osm': s['osm'], 'km': s['coche']['km'], 'minutos': s['coche']['minutos'], 'carreteras': s['coche']['carreteras']}
        print(sid.ljust(11), f"{s['coche']['km']:7.2f} km {s['coche']['minutos']:4d} min (solo para llegar)"); continue
    g = s['coche']['geometria']
    acum = [0.0]
    for a, b in zip(g, g[1:]):
        acum.append(acum[-1] + hav(a, b))
    L = acum[-1]
    # cada ~100 m a lo largo de la ruta, y luego N puntos para dibujar
    d = np.linspace(0, L, max(N, int(L / 100)))
    lo = np.interp(d, acum, [p[0] for p in g]); la = np.interp(d, acum, [p[1] for p in g])
    z = cota(la, lo)
    z = ndimage.uniform_filter1d(z, 5, mode='nearest')            # el MDT sobre la carretera tiene ruido de taludes
    sube = float(np.clip(np.diff(z), 0, None).sum()); baja = float(np.clip(-np.diff(z), 0, None).sum())
    dn = np.linspace(0, L, N)
    zn = np.interp(dn, d, z)
    salida['orden'].append(sid)
    salida['sitios'][sid] = {
        'nombre': s['nombre'], 'tipo': s['tipo'], 'grupo': s['grupo'], 'osm': s['osm'], 'osm_nombre': s['osm_nombre'],
        'lat': s['lat'], 'lon': s['lon'], 'rumbo': s['rumbo'], 'recta_km': s['recta_km'],
        'km': s['coche']['km'], 'minutos': s['coche']['minutos'], 'carreteras': s['coche']['carreteras'],
        'perfil': {'m': [round(float(v)) for v in zn], 'max': round(float(z.max())), 'min': round(float(z.min())),
                   'sube': round(sube / 10) * 10, 'baja': round(baja / 10) * 10, 'llegada': round(float(z[-1]))},
    }
    print(sid.ljust(11), f"{s['coche']['km']:7.2f} km {s['coche']['minutos']:4d} min  rumbo {s['rumbo']:6.1f}  cota {round(float(z.min()))}-{round(float(z.max()))} m  sube {round(sube)} m")
(RAIZ / 'data/distancias.json').write_text(json.dumps(salida, ensure_ascii=False), encoding='utf-8')
print('→ data/distancias.json')
