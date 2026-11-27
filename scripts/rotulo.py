# El rótulo de la portada en TRAZADOS (PLIEGO §5 bis, menú: «rótulo propio del hero dibujado y servido como trazado
# SVG»): «El Valledor» y «apartamentos» con la letra Caveat Brush (SIL OFL), la más parecida a la manuscrita del logo.
# No es el logo redibujado (encargo): es el nombre con una letra libre parecida; el logo tal cual va en el pie.
# Así el nombre no depende de que cargue la letra y se pinta entero de una vez (LCP).
#   python -I -X utf8 scripts/rotulo.py      → data/rotulo.json  { nombre: { d, ancho, alto, base }, apartamentos: … }
import json
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

RAIZ = Path(__file__).resolve().parent.parent
f = TTFont(RAIZ / 'ref/raw/fuentes/CaveatBrush-Regular.ttf')
gs = f.getGlyphSet(); cmap = f.getBestCmap(); upm = f['head'].unitsPerEm
hm = f['hmtx']
kern = {}
if 'kern' in f:
    for t in f['kern'].kernTables:
        kern.update(t.kernTable)


def trazar(texto, espacio=1.0, prec=0):
    x = 0; pen = SVGPathPen(gs, ntos=lambda v: ('%.' + str(prec) + 'f') % v)
    previo = None
    ymin, ymax = 0, 0
    for ch in texto:
        g = cmap[ord(ch)]
        if previo and (previo, g) in kern:
            x += kern[(previo, g)]
        # y hacia abajo (SVG): se invierte el eje
        tp = TransformPen(pen, (1, 0, 0, -1, x, 0))
        gs[g].draw(tp)
        x += hm[g][0] * (espacio if ch == ' ' else 1)
        previo = g
    from fontTools.pens.boundsPen import BoundsPen
    bp = BoundsPen(gs)
    xx = 0
    for ch in texto:
        g = cmap[ord(ch)]
        gs[g].draw(TransformPen(bp, (1, 0, 0, -1, xx, 0)))
        xx += hm[g][0] * (espacio if ch == ' ' else 1)
    x0, y0, x1, y1 = bp.bounds
    return {'d': pen.getCommands(), 'x0': round(x0), 'y0': round(y0), 'x1': round(x1), 'y1': round(y1), 'upm': upm}


out = {'fuente': 'Caveat Brush (SIL OFL 1.1), trazados con fontTools', 'nombre': trazar('El Valledor', 0.82), 'apartamentos': trazar('apartamentos')}
(RAIZ / 'data/rotulo.json').write_text(json.dumps(out, ensure_ascii=False), encoding='utf-8')
for k in ('nombre', 'apartamentos'):
    o = out[k]; print(k, 'caja', o['x0'], o['y0'], o['x1'], o['y1'], len(o['d']) // 1024, 'KB')
