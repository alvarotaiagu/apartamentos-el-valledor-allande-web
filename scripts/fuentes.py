# Letras AUTOALOJADAS (encargo: «manuscrita libre (SIL OFL) parecida a la del logo, autoalojada»). Baja de Google Fonts
# los woff2 de los subconjuntos latin y latin-ext y escribe css/fuentes.css. Las cuatro son SIL Open Font License.
#   python -I -X utf8 scripts/fuentes.py        (receta de ../camin-de-muniellos-web/scripts/fuentes.py)
# - Caveat Brush: la manuscrita de pincel, estrecha y derecha, más parecida a la de «El Valledor» del logo (se probaron
#   diez; ver README). El nombre de la portada va en TRAZADOS (scripts/rotulo.py); como letra, solo en notas cortas.
# - Be Vietnam Pro (titulares), Kumbh Sans (texto) y Bai Jamjuree (cifras: precios, km, minutos, personas).
# También baja el TTF de Caveat Brush a ref/raw/fuentes/ para que scripts/rotulo.py convierta el nombre en trazados, y
# comprueba que las cuatro tienen €, ñ, tildes, ¡ ¿ y « ».
import re, sys, time, urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
DEST = RAIZ / 'fuentes'
DEST.mkdir(exist_ok=True)
RAW = RAIZ / 'ref/raw/fuentes'
RAW.mkdir(parents=True, exist_ok=True)
UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'
FAMILIAS = [
    ('Be Vietnam Pro', 'family=Be+Vietnam+Pro:wght@300;400;500;600', 'be-vietnam-pro'),
    ('Kumbh Sans', 'family=Kumbh+Sans:wght@300..700', 'kumbh-sans'),
    ('Bai Jamjuree', 'family=Bai+Jamjuree:wght@400;500;600', 'bai-jamjuree'),
    ('Caveat Brush', 'family=Caveat+Brush', 'caveat-brush'),
]
TTF = {'CaveatBrush-Regular.ttf': 'https://raw.githubusercontent.com/google/fonts/main/ofl/caveatbrush/CaveatBrush-Regular.ttf'}


def pedir(url):
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


css = ['/* Letras autoalojadas (scripts/fuentes.py). SIL Open Font License 1.1: Caveat Brush, Be Vietnam Pro, Kumbh Sans y\n   Bai Jamjuree. Subconjuntos latin y latin-ext de Google Fonts. */']
for nombre, consulta, corto in FAMILIAS:
    hoja = pedir('https://fonts.googleapis.com/css2?' + consulta + '&display=swap').decode('utf-8')
    n = 0
    for sub, bloque in re.findall(r'/\* ([a-z-]+) \*/\s*(@font-face \{.*?\})', hoja, re.S):
        if sub not in ('latin', 'latin-ext'):
            continue
        url = re.search(r'url\((https://[^)]+\.woff2)\)', bloque).group(1)
        estilo = re.search(r'font-style: (\w+)', bloque).group(1)
        peso = re.search(r'font-weight: ([\d ]+)', bloque).group(1).strip()
        rango = re.search(r'unicode-range: ([^;]+);', bloque).group(1)
        f = f'{corto}-{sub}{"-cursiva" if estilo == "italic" else ""}{"" if "300..700" in consulta or ";" not in consulta else "-" + peso}.woff2'
        if not (DEST / f).exists():
            (DEST / f).write_bytes(pedir(url)); time.sleep(0.4)
        css.append(f'@font-face {{ font-family: "{nombre}"; font-style: {estilo}; font-weight: {peso}; font-display: swap; src: url(../fuentes/{f}) format("woff2"); unicode-range: {rango}; }}')
        n += 1
    print(nombre, n, 'ficheros')
# letras de reserva con las mismas proporciones (evita el salto al cargar)
css.append('@font-face { font-family: "Vietnam reserva"; src: local("Arial"); size-adjust: 106%; ascent-override: 98%; descent-override: 24%; line-gap-override: 0%; }')
css.append('@font-face { font-family: "Kumbh reserva"; src: local("Arial"); size-adjust: 100%; ascent-override: 98%; descent-override: 26%; line-gap-override: 0%; }')
(RAIZ / 'css').mkdir(exist_ok=True)
(RAIZ / 'css/fuentes.css').write_text('\n'.join(css) + '\n', encoding='utf-8')
for f, url in TTF.items():
    if not (RAW / f).exists():
        (RAW / f).write_bytes(pedir(url))

# glifos que hacen falta en castellano
from fontTools.ttLib import TTFont
NECESARIOS = '€ñÑáéíóúüÁÉÍÓÚ¡¿«»º·’'
for f in sorted(DEST.glob('*-latin*.woff2')):
    if '-ext' in f.name: continue
    try:
        cmap = TTFont(f).getBestCmap()
    except Exception as e:
        print(' ', f.name, 'no se puede abrir (¿falta brotli?):', e); continue
    faltan = [c for c in NECESARIOS if ord(c) not in cmap]
    print(' ', f.name, f.stat().st_size // 1024, 'KB', 'faltan: ' + ' '.join(faltan) if faltan else 'glifos bien')
print('→ css/fuentes.css, fuentes/*.woff2')
