# «Las cuatro sierras» · las líneas de cumbres reales que se ven desde la casa de El Valledor (Tremado, Allande).
# Lo primero que entrega el agente Lugar 3D: la portada de Web las dibuja como los cuatro trazos del logo.
#
# Salida: data/lugar-cumbres.json (contrato del ENCARGO)
#   { casa: { lat, lon, cota, fuente, … }, paso: 0.5, vistaPortada: { rumbo, ancho, … },
#     bandas: [{ nombre, desde_km, hasta_km, angulos[720], visible[720] } × 4], cumbres: [{ nombre, rumbo, km, cota, fuente }] }
#
# Cómo se calcula (ver LUGAR.md, «Las cuatro sierras»):
#   - La casa: el edificio del Catastro 000500400PH78B («Tremado 4», uso Ocio y Hostelería, 215 m² «hotelero» en la
#     planta 01 y 86 m² bajo cubierta), el único de Tremado con ese uso; el GPS de Turismo Asturias cae a 27 m y el
#     nodo de OSM a 30 m. El ojo, a ALTURA_OJO sobre el MDT05 en su centro (la ventana de la foto la_casa_4.jpg
#     mira por encima del tejado de pizarra de la casa de abajo: es la planta alta).
#   - Para cada rumbo (cada 0,5°) se recorre el relieve hasta 60 km: MDT05 hasta ~11 km, MDT25 hasta ~50 km y
#     MDT200 más allá. El ángulo de cada punto descuenta la curvatura de la Tierra con refracción normal (k = 0,13).
#     Los primeros CERCA_IGNORA metros no cuentan (la casa y el pueblo: el MDT es el suelo desnudo).
#   - Cada banda guarda, por rumbo, el ángulo máximo del relieve dentro de su anillo de distancias; «visible» dice si
#     ese máximo asoma por encima del de todas las bandas más cercanas (margen VISIBLE_MIN grados).
#   - vistaPortada: el rumbo de la ventana de la foto, hallado casando la silueta de la foto con la calculada.
#   - cumbres: nombres de OpenStreetMap (natural=peak/hill) y del Nomenclátor del IGN (Montaña) cuyo ángulo llega a la
#     línea de su banda (±0,3°) donde esa banda asoma, con la cota del MDT (máximo a menos de 60 m del punto).
#   - sierras (de más, no lo pide el contrato): las «Alineación montañosa» del Nomenclátor del IGN, para rotular.
#
# Uso: python -I -X utf8 scripts/lugar-cumbres.py            (descarga lo que falte a ref/raw/lugar-cache/)
#      python -I -X utf8 scripts/lugar-cumbres.py --explora  (solo imprime la tabla de bandas candidatas)
import json, math, pathlib, runpy, sys, time
import numpy as np

C = runpy.run_path(str(pathlib.Path(__file__).with_name('lugar-comun.py')))
CACHE, DATA, altura_geo, haversine = C['CACHE'], C['DATA'], C['altura_geo'], C['haversine']
destino, rumbo_dist, R_EF = C['destino'], C['rumbo_dist'], C['R_EF']
print = C['print']

RC_CASA = '000500400PH78B'
ALTURA_OJO = 6.0          # m sobre el MDT en el centro de la casa: la planta alta (bajo cubierta)
CERCA_IGNORA = 60.0       # m: la casa y las de alrededor
PASO = 0.5
D_MAX = 60000.0
VISIBLE_MIN = 0.05        # grados que tiene que asomar una banda por encima de las de delante
CRESTA_M = 250.0          # m tras el máximo de una banda en los que el relieve no puede subir más (si no, es ladera, no cresta)
# Bandas (km): ajustadas para que en la vista de portada asomen las cuatro (ver --explora y LUGAR.md)
# (rejilla de --explora --rejilla: con estos cortes las cuatro asoman en la ventana —53 / 58 / 60 / 64 % de sus rumbos— y
# se apilan como los cuatro trazos del logo; con 0–0,8 km la primera banda caía por debajo de la horizontal)
BANDAS = [('Las laderas del valle', 0.0, 2.0), ('Las lomas', 2.0, 2.7), ('Los cordales', 2.7, 3.8), ('Las cumbres', 3.8, 60.0)]

# ------------------------------------------------------------------ la casa (Catastro)
la0, lo0 = C['OSM_TREMADO']
bu = C['poligonos'](C['wfs_bu']('BU:Building', la0 - 0.0015, lo0 - 0.002, la0 + 0.0015, lo0 + 0.002, 'bu-building.xml'), r'reference>([^<]+)')
casa = next(b for b in bu if b['id'] == RC_CASA)
CLAT, CLON, AREA = C['centroide_geo'](casa['anillos'][0])
d_tur = float(haversine(*C['GPS_TURISMO'], CLAT, CLON)); d_osm = float(haversine(la0, lo0, CLAT, CLON))
an = np.array(casa['anillos'][0])
suelo = altura_geo(an[:, 0], an[:, 1])
COTA = float(altura_geo([CLAT], [CLON])[0])
OJO = COTA + ALTURA_OJO
print(f'casa {RC_CASA}: {CLAT:.6f}, {CLON:.6f} · {AREA:.0f} m² · MDT05 {COTA:.1f} m (bordes {np.nanmin(suelo):.0f}–{np.nanmax(suelo):.0f}) · '
      f'Turismo a {d_tur:.0f} m, OSM a {d_osm:.0f} m · ojo {OJO:.1f} m')

# ------------------------------------------------------------------ ángulo del relieve por rumbo y distancia
dist = [CERCA_IGNORA]
while dist[-1] < D_MAX:
    dist.append(dist[-1] + (5.0 if dist[-1] < 3000 else dist[-1] * 0.0018))
D = np.array(dist)
AZS = np.arange(0, 360, PASO)
f_mat = CACHE / f'cumbres-angulos-{ALTURA_OJO:g}.npz'
if f_mat.exists():
    z = np.load(f_mat); ANG, HGT = z['ang'], z['h']
    assert ANG.shape == (len(AZS), len(D))
else:
    t0 = time.time()
    ANG = np.zeros((len(AZS), len(D)), np.float32); HGT = np.zeros((len(AZS), len(D)), np.float32)
    for i, a in enumerate(AZS):
        la, lo = destino(CLAT, CLON, math.radians(a), D)
        h = altura_geo(la, lo)
        HGT[i] = h
        ANG[i] = np.degrees(np.arctan2(h - OJO - D * D / (2 * R_EF), D))
    np.savez_compressed(f_mat, ang=ANG, h=HGT)
    print(f'relieve: {len(AZS)} rumbos × {len(D)} puntos en {time.time() - t0:.0f} s')
ANG = np.nan_to_num(ANG, nan=-90)


def bandas(cortes):
    """[(angulos[720], distancia_del_máximo[720], cresta[720])] por banda (cortes en km). «cresta»: el máximo de la banda es
    una cresta de verdad (en los CRESTA_M metros siguientes, aunque ya sean de la banda de detrás, el relieve no sube más).
    Si no, es una ladera cortada por el límite de la banda que sigue subiendo: no es una línea de cumbres."""
    out = []
    for d0, d1 in cortes:
        m = (D >= max(d0 * 1000, CERCA_IGNORA)) & (D < d1 * 1000)
        idx = np.flatnonzero(m)
        sub = ANG[:, m]; k = sub.argmax(1); amax = sub.max(1)
        cresta = np.zeros(len(AZS), bool)
        for i in range(len(AZS)):
            j = idx[k[i]]; dj = D[j]
            sig = (D > dj) & (D <= dj + CRESTA_M)
            ant = (D < dj) & (D >= dj - CRESTA_M) & (D >= CERCA_IGNORA)
            # ni sigue subiendo detrás, ni es el suelo de al lado de casa que baja (sin nada delante: no es cresta)
            cresta[i] = (not sig.any() or ANG[i, sig].max() <= amax[i] + 1e-4) and bool(ant.any())
        out.append((amax, D[idx][k] / 1000, cresta))
    return out


def visibles(b):
    """Asoma por encima de todas las bandas de delante (VISIBLE_MIN) y es una cresta."""
    vis = []; delante = np.full(len(AZS), -90.0)
    for a, _, cresta in b:
        vis.append((a > delante + VISIBLE_MIN) & cresta); delante = np.maximum(delante, a)
    return vis


HOR = ANG.max(1)
print(f'horizonte: máx {HOR.max():.2f}° a {AZS[HOR.argmax()]:.1f}°, mín {HOR.min():.2f}° a {AZS[HOR.argmin()]:.1f}°')

# ------------------------------------------------------------------ la vista de la ventana (la_casa_4.jpg)
# La silueta de la foto (ver lugar-ventana.py, que la mide y deja ref/raw/lugar-cache/ventana-silueta.json): lista de
# (x relativo al centro de la ventana, en grados con el campo de la cámara, y ángulo relativo). Se casa con la silueta
# calculada (máximo de todas las bandas) probando rumbos y desfases verticales.
VENTANA = CACHE / 'ventana-silueta.json'


def casa_foto(todos=False):
    """(rumbo, error, desfase) que mejor casan la silueta de la foto con la calculada. La escala horizontal de la foto
    se deja libre ±10 % (el campo de la cámara no se sabe al grado); el desfase vertical absorbe la inclinación."""
    if not VENTANA.exists():
        return None
    v = json.loads(VENTANA.read_text(encoding='utf-8'))
    xs = np.array(v['x_grados']); ys = np.array(v['y_grados'])
    res = []
    for esc in np.arange(0.75, 1.151, 0.025):
        for r in np.arange(0, 360, 0.25):
            ref = np.interp((r + xs * esc) % 360, np.append(AZS, 360), np.append(HOR, HOR[0]))
            off = np.median(ref - ys * esc)
            err = float(np.sqrt(np.mean((ref - ys * esc - off) ** 2)))
            res.append((float(r), err, float(off), float(esc)))
    res.sort(key=lambda t: t[1])
    if todos:
        return res, v
    return res[0], v


if '--explora' in sys.argv:
    cf = casa_foto(True)
    centro = None
    if cf:
        vistos = []
        for t in cf[0]:
            if all(abs((t[0] - u[0] + 180) % 360 - 180) > 8 for u in vistos):
                vistos.append(t)
            if len(vistos) == 6: break
        for t in vistos: print('ventana candidata: rumbo %.2f · error %.2f° · desfase %+.2f° · escala %.3f' % t)
        centro = vistos[0][0]
    for cortes in ([(0, 1.5), (1.5, 5), (5, 15), (15, 60)], [(0, 1.2), (1.2, 3), (3, 4.2), (4.2, 60)], [(0, 1.5), (1.5, 3.2), (3.2, 4.3), (4.3, 60)],
                   [(0, 1.3), (1.3, 3), (3, 4), (4, 60)], [(0, 1.5), (1.5, 3), (3, 4.4), (4.4, 60)], [(0, 1.0), (1.0, 2.8), (2.8, 4.2), (4.2, 60)],
                   [(0, 1.6), (1.6, 3.3), (3.3, 5), (5, 60)], [(0, 2), (2, 3.5), (3.5, 5), (5, 60)]):
        b = bandas(cortes); v = visibles(b)
        fila = ' · '.join(f'{d0:g}-{d1:g}: {v[i].mean() * 100:3.0f} %' for i, (d0, d1) in enumerate(cortes))
        if centro is not None:
            ix = ((np.arange(-20, 20.5, PASO) + centro) % 360 / PASO).astype(int)
            fila += '  | ventana: ' + ' '.join(f'{v[i][ix].mean() * 100:3.0f}' for i in range(4))
        print(fila)
    # búsqueda en rejilla: que las cuatro asomen en la ventana (el peor de los cuatro, lo más alto posible)
    if centro is not None and '--rejilla' in sys.argv:
        ix = ((np.arange(-18, 18.5, PASO) + centro) % 360 / PASO).astype(int)
        res = []
        for c1 in (0.8, 1.2, 1.5, 1.8, 2.0, 2.2):
            for c2 in (2.2, 2.4, 2.7, 3.0, 3.2):
                for c3 in (3.6, 3.8, 4.0, 4.2, 4.5):
                    if not c1 < c2 < c3: continue
                    cortes = [(0, c1), (c1, c2), (c2, c3), (c3, 60)]
                    v = visibles(bandas(cortes)); w = [float(x[ix].mean()) for x in v]; g = [float(x.mean()) for x in v]
                    res.append((min(w), sum(w), cortes, w, g))
        res.sort(key=lambda t: (-t[0], -t[1]))
        for t in res[:10]:
            print('rejilla', t[2], 'ventana', ' '.join(f'{x * 100:3.0f}' for x in t[3]), '· giro', ' '.join(f'{x * 100:3.0f}' for x in t[4]))
    for r in range(0, 360, 15):
        i = int(r / PASO)
        print(f'{r:3d}°  hor {HOR[i]:5.2f}°  a {D[ANG[i].argmax()] / 1000:5.1f} km  cota {HGT[i, ANG[i].argmax()]:5.0f}')
    sys.exit()

# ------------------------------------------------------------------ bandas definitivas
B = bandas([(d0, d1) for _, d0, d1 in BANDAS])
VIS = visibles(B)
cf = casa_foto()
assert cf, 'falta la silueta de la ventana: python -I -X utf8 scripts/lugar-ventana.py'
(RUMBO_V, ERR_V, OFF_V, ESC_V), vinfo = cf
ANCHO_V = round(float(vinfo['ancho_grados']) * ESC_V, 1)
print(f'ventana: rumbo {RUMBO_V:.2f}° (error {ERR_V:.2f}°, desfase {OFF_V:+.2f}°), ancho {ANCHO_V}°')
ix = ((np.arange(-ANCHO_V / 2, ANCHO_V / 2 + 0.01, PASO) + RUMBO_V) % 360 / PASO).round().astype(int) % len(AZS)
for (n, d0, d1), (a, dk, _), v in zip(BANDAS, B, VIS):
    print(f'  {n:<28} {d0:4.1f}–{d1:4.1f} km · visible {v.mean() * 100:3.0f} % del giro, {v[ix].mean() * 100:3.0f} % en la ventana · '
          f'ángulo {a.min():5.2f}…{a.max():5.2f}°')
assert all(v[ix].any() for v in VIS), 'alguna banda no asoma en la vista de portada: ajusta BANDAS'

# ------------------------------------------------------------------ cumbres con nombre (OSM e IGN), comprobadas con el MDT
# Dos fuentes de nombres: los nodos natural=peak/hill de OpenStreetMap (hasta 60 km) y las «Montaña» del Nomenclátor
# Geográfico Básico del IGN (NGBE, ±10 km: es la que nombra las cumbres de la sierra del Valledor, que OSM no tiene).
# Cada nombre se lleva al punto más alto del MDT a menos de 60 m (los puntos no siempre caen en la cima) y entra si su
# ángulo llega a la línea de su banda (±0,3°) en un rumbo en el que esa banda asoma.
import re
NGBE_CAJA = (43.10, -6.92, 43.26, -6.66)
ngbe_xml = C['bajar']('https://www.ign.es/wfs-inspire/ngbe?service=WFS&version=2.0.0&request=GetFeature&typenames=GN:NamedPlace'
                      '&srsName=urn:ogc:def:crs:EPSG::4258&bbox=%s,%s,%s,%s,urn:ogc:def:crs:EPSG::4258&count=5000' % NGBE_CAJA,
                      CACHE / 'ngbe-valle.xml').decode('utf-8')
NGBE = []
for m in re.finditer(r'<wfs:member>(.*?)</wfs:member>', ngbe_xml, re.S):
    f = m.group(1)
    t = re.search(r'<gn:localType>.*?>([^<]+)</gmd', f, re.S)
    pos = re.search(r'<gml:pos[^>]*>([^<]+)</gml:pos>', f)
    gid = re.search(r'gml:id="ES\.IGN\.NGBE\.(\d+)"', f)
    if not (t and pos): continue
    la_, lo_ = map(float, pos.group(1).split()[:2])
    NGBE.append({'tipo': t.group(1), 'nombre': re.findall(r'<gn:text>([^<]+)</gn:text>', f)[0], 'lat': la_, 'lon': lo_,
                 'id': gid.group(1) if gid else '?'})
fuentes = []
_B = f'{la0 - 0.45},{lo0 - 0.62},{la0 + 0.45},{lo0 + 0.62}'      # ≈ 100 × 100 km
osm_c = C['overpass'](f'''[out:json][timeout:150];
(
  node["natural"~"peak|saddle|hill"]["name"]({_B});
  way["natural"~"ridge|arete"]["name"]({_B});
  relation["natural"~"ridge|mountain_range"]["name"]({_B});
  node["mountain_pass"="yes"]["name"]({_B});
);
out geom tags;''', 'osm-cumbres.json')
assert osm_c, 'Overpass no responde: vuelve a probar más tarde'
for e in osm_c['elements']:
    t = e.get('tags', {})
    if e['type'] == 'node' and t.get('name') and t.get('natural') in ('peak', 'hill'):
        fuentes.append({'nombre': t.get('name:es') or t['name'], 'lat': e['lat'], 'lon': e['lon'], 'ele': t.get('ele'),
                        'fuente': f"OpenStreetMap node/{e['id']}" + (f" (ele {t['ele']})" if t.get('ele') else '')})
for g in NGBE:
    if g['tipo'] == 'Montaña':
        fuentes.append({'nombre': g['nombre'], 'lat': g['lat'], 'lon': g['lon'], 'ele': None, 'fuente': f"IGN, Nomenclátor Geográfico Básico {g['id']}"})
kx = 111320 * math.cos(math.radians(CLAT)); kz = 110950
off = np.linspace(-60, 60, 13); OX, OZ = np.meshgrid(off, off); OX = OX.ravel(); OZ = OZ.ravel()
cand = []
for e in fuentes:
    _, d0 = rumbo_dist(CLAT, CLON, e['lat'], e['lon'])
    if d0 < 300 or d0 > D_MAX:
        continue
    hh = altura_geo(e['lat'] + OZ / kz, e['lon'] + OX / kx); k = int(np.nanargmax(hh)); hm = float(hh[k])
    pla, plo = e['lat'] + OZ[k] / kz, e['lon'] + OX[k] / kx
    az, d = rumbo_dist(CLAT, CLON, pla, plo)
    ang = math.degrees(math.atan2(hm - OJO - d * d / (2 * R_EF), d))
    ib = next(k for k, (_, d0_, d1_) in enumerate(BANDAS) if d0_ * 1000 <= d < d1_ * 1000)
    i = int(round(az / PASO)) % len(AZS)
    vec = [(i + k) % len(AZS) for k in (-1, 0, 1)]
    linea = float(max(B[ib][0][j] for j in vec)); vis = bool(any(VIS[ib][j] for j in vec))
    cand.append(dict(nombre=e['nombre'], rumbo=round(az, 1), km=round(d / 1000, 2), cota=round(hm), angulo=round(ang, 2), banda=ib,
                     sobraBanda=round(ang - linea, 2), visible=vis, fuente=e['fuente'], ele=e['ele'], lat=round(pla, 6), lon=round(plo, 6)))
json.dump(cand, open(CACHE / 'cumbres-candidatas.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
dentro = [c for c in cand if c['sobraBanda'] > -0.3 and c['visible']]
# el mismo monte en las dos fuentes (a menos de 250 m): uno, con las dos fuentes (manda el nombre del IGN)
CUM = []
for c in sorted(dentro, key=lambda c: (0 if c['fuente'].startswith('IGN') else 1, c['km'])):
    igual = next((u for u in CUM if C['haversine'](u['lat'], u['lon'], c['lat'], c['lon']) < 250), None)
    if igual:
        if c['fuente'] not in igual['fuente']:
            igual['fuente'] += ' · ' + c['fuente'] + (f" «{c['nombre']}»" if c['nombre'] != igual['nombre'] else '')
        continue
    CUM.append(dict(c))
CUM.sort(key=lambda c: c['rumbo'])
print(f'nombres de cumbres (OSM e IGN) a menos de {D_MAX / 1000:g} km: {len(cand)}; sobre su línea y a la vista: {len(CUM)}')
for c in CUM:
    print(f"  {c['nombre']:<30} {c['rumbo']:6.1f}°  {c['km']:6.2f} km  {c['cota']:5d} m  banda {c['banda'] + 1}  {c['angulo']:5.2f}°  {c['sobraBanda']:+.2f}  {c['fuente']}")
# las sierras (alineaciones montañosas del IGN): su punto del nomenclátor no es una cima, así que no se comprueba la
# línea; van con su rumbo y su distancia para rotular, y «aLaVista» si alguna banda asoma en ese rumbo a menos de
# 1,5 km de esa distancia.
SIERRAS = []
for g in NGBE:
    if g['tipo'] != 'Alineación montañosa': continue
    az, d = rumbo_dist(CLAT, CLON, g['lat'], g['lon'])
    i = int(round(az / PASO)) % len(AZS)
    vista = any(VIS[k][i] and abs(B[k][1][i] - d / 1000) < 1.5 for k in range(len(BANDAS)))
    SIERRAS.append({'nombre': g['nombre'], 'rumbo': round(az, 1), 'km': round(d / 1000, 2), 'aLaVista': bool(vista),
                    'fuente': f"IGN, Nomenclátor Geográfico Básico {g['id']}"})
SIERRAS.sort(key=lambda s_: s_['km'])
for s_ in SIERRAS: print(f"  sierra: {s_['nombre']:<28} {s_['rumbo']:6.1f}°  {s_['km']:5.2f} km  {'a la vista' if s_['aLaVista'] else ''}")

# ------------------------------------------------------------------ salida
salida = {
    'casa': {'lat': round(CLAT, 6), 'lon': round(CLON, 6), 'cota': round(COTA), 'alturaOjo': ALTURA_OJO,
             'fuente': (f'Centro del edificio {RC_CASA} del Catastro («Tremado 4», uso Ocio y Hostelería); cota del MDT05 del IGN. '
                        f'El GPS de Turismo Asturias cae a {d_tur:.0f} m y el nodo «Tremado» de OSM a {d_osm:.0f} m.'),
             'catastro': RC_CASA},
    'paso': PASO,
    'vistaPortada': {'rumbo': round(RUMBO_V, 1), 'ancho': ANCHO_V,
                     'fuente': f'la ventana de la foto la_casa_4.jpg: su silueta casada con la calculada (error medio {ERR_V:.2f}°)'},
    'bandas': [{'nombre': n, 'desde_km': d0, 'hasta_km': d1,
                'angulos': [round(float(x), 2) for x in a], 'visible': [bool(x) for x in v],
                'km': [round(float(x), 1) for x in dk]}
               for (n, d0, d1), (a, dk, _), v in zip(BANDAS, B, VIS)],
    'cumbres': [{'nombre': c['nombre'], 'rumbo': c['rumbo'], 'km': c['km'], 'cota': c['cota'], 'banda': c['banda'], 'angulo': c['angulo'],
                 'fuente': c['fuente'] + ' · cota del MDT del IGN'} for c in CUM],
    'sierras': SIERRAS,
    'nota': ('Ángulos en grados sobre la horizontal vistos desde la casa (ojo a ' f'{ALTURA_OJO:g} m sobre el suelo), rumbo 0 = norte en sentido '
             'horario, cada 0,5° (índice i → rumbo i·0,5). MDT05/MDT25/MDT200 del IGN (CC BY 4.0) hasta 60 km, con curvatura de la Tierra '
             'y refracción k = 0,13. El MDT es el suelo desnudo: no ve árboles ni casas. «km» de cada banda: distancia del punto que hace la '
             'línea en ese rumbo. Cumbres: nombres de OpenStreetMap (ODbL) comprobados contra el relieve.'),
    'fuente': 'scripts/lugar-cumbres.py (agente Lugar 3D)', 'version': time.strftime('%Y-%m-%d'),
}
(DATA / 'lugar-cumbres.json').write_text(json.dumps(salida, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print('escrito data/lugar-cumbres.json', (DATA / 'lugar-cumbres.json').stat().st_size // 1024, 'KB')
