# «El valle del oro» · el recorrido del 3D: de la casa al río del Oro y, río abajo, hasta el embalse de Salime.
# Salida: data/lugar-rio.json (contrato del ENCARGO)
#   { ruta: [[lon, lat, cota, km], …], hitos: [{ nombre, km, lat, lon, cota, tipo }], … }
#
#   casa    la de data/lugar-cumbres.json (Catastro 000500400PH78B)
#   río     el «Río del Oro» de OpenStreetMap (vías 1009068665, 1009068666 y 655238753, en el sentido del agua); el
#           Nomenclátor del IGN lo llama igual («Río del Oro», NGBE). Pasa a ~430 m de la casa, abajo en el valle.
#           Su afluente del sur es el «Río Valledor» de OSM (IGN: «Río Iñaga/Río Valledor»).
#   ruta    casa → bajada en línea recta al punto del río más cercano → río abajo hasta que entra en el embalse
#           (relación 18080578 de OSM, «Embalse de Salime») y, por su cauce anegado, hasta el Navia; cota del MDT05 (en el río, el fondo del valle, sin subir
#           nunca río abajo); km acumulados sobre la geometría
#   hitos   la casa, los pueblos de OSM (place) a menos de DIST_PUEBLO del río con el km del punto más cercano, las
#           juntas con el río Valledor y el río Trabaces, la entrada en el embalse y el Navia (el final)
#   vistas  (de más) la presa de Salime, que se ve desde el final mirando embalse abajo, y los castros de OSM cerca
#
# Uso: python -I -X utf8 scripts/lugar-rio.py     (antes, scripts/lugar-cumbres.py)
import json, math, pathlib, runpy, time
import numpy as np

C = runpy.run_path(str(pathlib.Path(__file__).with_name('lugar-comun.py')))
CACHE, DATA, altura_geo, haversine, dp = C['CACHE'], C['DATA'], C['altura_geo'], C['haversine'], C['dp']
print = C['print']
DIST_PUEBLO = 900          # m del río (los pueblos del valle están en las laderas, no en el fondo)

cum = json.loads((DATA / 'lugar-cumbres.json').read_text(encoding='utf-8'))
CLAT, CLON, COTA = cum['casa']['lat'], cum['casa']['lon'], cum['casa']['cota']
kx = 111320 * math.cos(math.radians(CLAT)); kz = 110950
xy = lambda la, lo: ((lo - CLON) * kx, (la - CLAT) * kz)              # x al este, y al norte (m)
geo = lambda x, y: (CLAT + y / kz, CLON + x / kx)

# ------------------------------------------------------------------ OSM
B = '43.12,-6.92,43.26,-6.70'
valle = C['overpass'](f'''[out:json][timeout:150];
(
  way["waterway"~"river|stream"]({B});
  relation["waterway"]({B});
  nwr["natural"="water"]({B});
  nwr["landuse"="reservoir"]({B});
  node["place"]({B});
  nwr["historic"]({B});
  nwr["man_made"="dam"]({B});
  way["waterway"="dam"]({B});
);
out geom tags;''', 'osm-valle.json')
emb = C['overpass']('[out:json][timeout:120];relation(18080578);out geom(43.12,-6.95,43.26,-6.78);', 'osm-embalse.json')
assert valle and emb, 'Overpass no responde: vuelve a probar más tarde'
E = {(e['type'], e['id']): e for e in valle['elements']}

# el río del Oro, encadenado en el sentido del agua (OSM dibuja los ríos aguas abajo)
VIAS_ORO = [1009068665, 1009068666, 655238753]
pts = []
for wid in VIAS_ORO:
    w = E[('way', wid)]
    assert w['tags'].get('name') == 'Río del Oro', w['tags']
    g = [(p['lat'], p['lon']) for p in w['geometry']]
    if pts:
        assert haversine(*pts[-1], *g[0]) < 1, f'la vía {wid} no empieza donde acaba la anterior'
        g = g[1:]
    pts += g
RIO = np.array([xy(la, lo) for la, lo in pts])
# la entrada en el embalse: el primer punto del río dentro del polígono (anillo exterior recortado a la caja)
anillo = [(p['lat'], p['lon']) for mb in emb['elements'][0]['members'] if mb.get('role') == 'outer' for p in (mb.get('geometry') or []) if p]
dentro = [C['dentro_poligono'](la, lo, anillo) for la, lo in pts]
i_emb = next(i for i, d in enumerate(dentro) if d and i > len(pts) // 2)
i_fin = len(pts) - 1          # la vía sigue por el cauce anegado hasta el Navia, en medio del embalse
# el punto del río más cercano a la casa
d_casa = np.hypot(RIO[:, 0], RIO[:, 1]); i0 = int(d_casa.argmin())
print(f'río del Oro: {len(pts)} puntos; el más cercano a la casa a {d_casa[i0]:.0f} m (índice {i0}); entra en el embalse en el {i_emb}')

# ------------------------------------------------------------------ la ruta
# 1) bajada de la casa al río: recta, cada 20 m
n_baj = max(2, int(math.ceil(d_casa[i0] / 20)))
bajada = [(RIO[i0, 0] * t, RIO[i0, 1] * t) for t in np.linspace(0, 1, n_baj + 1)]
# 2) el río, de i0 a la entrada en el embalse (incluida)
rio = [tuple(p) for p in RIO[i0 + 1:i_fin + 1]]
P = np.array(bajada + rio)
seg = np.hypot(*np.diff(P, axis=0).T); KM = np.concatenate([[0], np.cumsum(seg)]) / 1000
# cotas: MDT05 cada 10 m; en el río, suavizado ±30 m y sin subir río abajo (el MDT no ve el agua ni los puentes)
dens = np.arange(0, KM[-1], 0.01)
dx = np.interp(dens, KM, P[:, 0]); dy = np.interp(dens, KM, P[:, 1])
dla, dlo = geo(dx, dy)
dh = altura_geo(dla, dlo)
k_rio = KM[len(bajada) - 1]
en_rio = dens >= k_rio
dh_s = dh.copy()
w = np.ones(7) / 7
dh_s[en_rio] = np.convolve(np.pad(dh[en_rio], 3, mode='edge'), w, mode='valid')
dh_s[en_rio] = np.minimum.accumulate(dh_s[en_rio])
dh_s[0] = COTA
cota_en = lambda km: float(np.interp(km, dens, dh_s))
# adelgazar (Douglas-Peucker 3 m) y que ningún tramo pase de 100 m
keep = dp(P, 3.0); keep[len(bajada) - 1] = True
kms = [float(KM[i]) for i in np.flatnonzero(keep)]
todos = [kms[0]]
for a, b in zip(kms[:-1], kms[1:]):
    n = int(math.ceil((b - a) / 0.1))
    todos += [a + (b - a) * (i + 1) / n for i in range(n)]
xs = lambda km: float(np.interp(km, KM, P[:, 0])); ys = lambda km: float(np.interp(km, KM, P[:, 1]))
RUTA = []
for k in todos:
    la, lo = geo(xs(k), ys(k))
    RUTA.append([round(lo, 6), round(la, 6), round(cota_en(k), 1), round(k, 3)])
largo_ad = sum(float(haversine(a[1], a[0], b[1], b[0])) for a, b in zip(RUTA[:-1], RUTA[1:])) / 1000
print(f'ruta: {len(RUTA)} puntos · {KM[-1]:.3f} km (bajada {k_rio * 1000:.0f} m + río {KM[-1] - k_rio:.3f} km); adelgazada suma {largo_ad:.3f} km · '
      f'cota {COTA} → río {cota_en(k_rio):.0f} → embalse {cota_en(KM[-1]):.0f} m')


def proyecta(x, y):
    """(distancia en m a la ruta, km en ese punto)."""
    a, b = P[:-1], P[1:]; ab = b - a
    t = np.clip(((x - a[:, 0]) * ab[:, 0] + (y - a[:, 1]) * ab[:, 1]) / np.maximum((ab ** 2).sum(1), 1e-9), 0, 1)
    d = np.hypot(a[:, 0] + ab[:, 0] * t - x, a[:, 1] + ab[:, 1] * t - y); i = int(d.argmin())
    return float(d[i]), float(KM[i] + (KM[i + 1] - KM[i]) * t[i])


def cota_de(la, lo):
    return round(float(altura_geo([la], [lo])[0]))


# ------------------------------------------------------------------ hitos
hitos = [dict(nombre='El Valledor', km=0, lat=CLAT, lon=CLON, cota=COTA, tipo='casa', lugar='Tremado',
              detalle='Apartamentos Rurales El Valledor, en Tremado', fuente='Catastro 000500400PH78B')]
# pueblos: nodos place de OSM con nombre a menos de DIST_PUEBLO de la ruta (con su sitio de verdad, no el del río)
anegados = []
for e in valle['elements']:
    t = e.get('tags', {})
    if e['type'] != 'node' or t.get('place') not in ('village', 'hamlet', 'town', 'isolated_dwelling') or not t.get('name'):
        continue
    x, y = xy(e['lat'], e['lon'])
    d, km = proyecta(x, y)
    if d > DIST_PUEBLO or t['name'] == 'Tremado':
        continue
    # pasado el final (su punto más cercano es el último): solo los de la orilla, a menos de 300 m
    if km > KM[-1] - 0.02 and d > 300:
        continue
    cota_p = cota_de(e['lat'], e['lon'])
    # bajo el agua del embalse (el MDT da la lámina de agua): el pueblo anegado no se rotula como pueblo
    if cota_p <= cota_en(KM[-1]) + 3:
        anegados.append(t['name']); continue
    h = dict(nombre=t.get('name:es') or t['name'], km=round(km, 2), lat=round(e['lat'], 6), lon=round(e['lon'], 6),
             cota=cota_p, tipo='pueblo', aMetros=round(d), osm=f"node/{e['id']}", lugarOsm=t['place'])
    if t.get('name:es') and t['name:es'] != t['name']: h['nombreOsm'] = t['name']
    hitos.append(h)
# juntas de afluentes: el último punto de su vía, si cae sobre el río del Oro aguas abajo de la casa
for nombre, wid, ign in (('Río Valledor', 655238754, 'Río Iñaga/Río Valledor'), ('Río Trabaces', 657037841, 'Río Trabaces')):
    w = E.get(('way', wid))
    if not w: continue
    la, lo = w['geometry'][-1]['lat'], w['geometry'][-1]['lon']
    d, km = proyecta(*xy(la, lo))
    if d < 40 and km > k_rio:
        hitos.append(dict(nombre=f'Junta con el río {nombre[4:]}', km=round(km, 2), lat=round(la, 6), lon=round(lo, 6),
                          cota=round(cota_en(km)), tipo='rio', rio=nombre, osm=f'way/{wid}', ign=ign))
    else:
        print(f'  ({nombre}: su final cae a {d:.0f} m de la ruta, km {km:.2f}: no va como hito)')
_, k_emb = proyecta(*RIO[i_emb])
la, lo = geo(xs(k_emb), ys(k_emb))
hitos.append(dict(nombre='Embalse de Salime', km=round(k_emb, 2), lat=round(la, 6), lon=round(lo, 6), cota=round(cota_en(k_emb)),
                  tipo='embalse', detalle='Aquí el río del Oro entra en el embalse (la orilla cambia con el nivel del agua)',
                  osm='relation/18080578', nombreOsm='Encoro de Salime / Embalse de Salime'))
la, lo = geo(xs(KM[-1]), ys(KM[-1]))
hitos.append(dict(nombre='El Navia', km=round(float(KM[-1]), 2), lat=round(la, 6), lon=round(lo, 6), cota=round(cota_en(KM[-1])),
                  tipo='embalse', detalle='Bajo el agua, el río del Oro llega al Navia: el cuerpo grande del embalse',
                  osm='relation/2827450', nombreOsm='Río Navia'))
hitos.sort(key=lambda h: (h['km'], h['tipo'] != 'casa'))
if anegados: print('  sin rotular (su nodo de OSM cae en el agua del embalse):', ', '.join(anegados))
# la presa: no está en el río, se ve desde el final mirando embalse abajo
presa = E[('way', 89754799)]
pg = np.array([(p['lat'], p['lon']) for p in presa['geometry']])
pla, plo = float(pg[:, 0].mean()), float(pg[:, 1].mean())
d_presa = float(haversine(la, lo, pla, plo))
rp, _ = C['rumbo_dist'](la, lo, pla, plo)
vistas = [dict(nombre='Presa de Salime', lat=round(pla, 6), lon=round(plo, 6), cota=cota_de(pla, plo), tipo='presa',
               desdeFinalKm=round(d_presa / 1000, 2), rumboDesdeFinal=round(rp, 1), osm='way/89754799',
               detalle='Presa de los años cincuenta sobre el Navia; aguas arriba quedaron pueblos bajo el agua')]
# cosas que se ven por el camino (de más): castros de OSM a menos de 1,5 km de la ruta
for e in valle['elements']:
    t = e.get('tags', {})
    if e['type'] == 'node' and t.get('historic') == 'archaeological_site' and t.get('name', '').startswith('Castro'):
        x, y = xy(e['lat'], e['lon']); d, km = proyecta(x, y)
        if d < 1500:
            vistas.append(dict(nombre=t['name'], lat=round(e['lat'], 6), lon=round(e['lon'], 6), cota=cota_de(e['lat'], e['lon']), tipo='castro',
                               km=round(km, 2), aMetros=round(d), osm=f"node/{e['id']}"))

rio_json = {
    'casa': {'lat': CLAT, 'lon': CLON, 'cota': COTA, 'catastro': cum['casa'].get('catastro')},
    'rio': {'nombre': 'Río del Oro', 'osm': [f'way/{w}' for w in VIAS_ORO], 'ign': 'Río del Oro (Nomenclátor Geográfico Básico)',
            'kmBajada': round(k_rio, 3), 'aMetrosDeCasa': round(float(d_casa[i0]))},
    'kmTotal': round(float(KM[-1]), 2),
    'cotaRio': round(cota_en(k_rio)), 'cotaEmbalse': round(cota_en(KM[-1])), 'kmEmbalse': round(k_emb, 2),
    'ruta': RUTA,
    'hitos': hitos,
    'vistas': vistas,
    'fuente': {'rio': '© colaboradores de OpenStreetMap (ODbL); nombre comprobado en el Nomenclátor del IGN',
               'cotas': 'MDT05 del IGN (CC BY 4.0): en el río, el fondo del valle suavizado ±30 m y sin subir río abajo',
               'casa': 'Dirección General del Catastro', 'script': 'scripts/lugar-rio.py', 'fecha': time.strftime('%Y-%m-%d')},
}
(DATA / 'lugar-rio.json').write_text(json.dumps(rio_json, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print('escrito data/lugar-rio.json', (DATA / 'lugar-rio.json').stat().st_size // 1024, 'KB ·', len(RUTA), 'puntos ·', len(hitos), 'hitos')
for h in hitos:
    print(f"  km {h['km']:5.2f} · {h['cota']:4d} m · {h['tipo']:7s} · {h['nombre']}" + (f"  (a {h['aMetros']} m)" if 'aMetros' in h else ''))
for v in vistas:
    print('  vista:', v['nombre'], {k: v[k] for k in v if k in ('km', 'aMetros', 'desdeFinalKm', 'rumboDesdeFinal', 'cota')})
