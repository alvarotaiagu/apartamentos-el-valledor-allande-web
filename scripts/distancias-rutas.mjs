// «Qué hay detrás de cada sierra»: rutas REALES desde la casa con OSRM (servidor público, perfil coche). Datos de
// © colaboradores de OpenStreetMap (ODbL). Nada a ojo y nada de las distancias de su web.
//   node scripts/distancias-rutas.mjs   → ref/raw/rutas.json  (rumbo desde la casa, geometría, km, minutos, carreteras)
// Los sitios se buscaron en OSM por nombre (Overpass, 2026-11-27) y se fijan aquí por su id; el script vuelve a pedir a
// OSM sus coordenadas y su nombre (si un id desaparece, ese sitio queda «por confirmar» y no sale en la brújula).
// La casa: la de data/lugar-cumbres.json (Lugar 3D, comprobada sobre el Catastro) si ya existe; si no, el GPS de
// Turismo Asturias de ref/DATOS-VALLEDOR.md. Receta de ../camin-de-muniellos-web/scripts/distancias-rutas.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { overpass, ruta, dormir, hav } from './distancias-util.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let CASA = { lat: 43.1700903, lon: -6.7905616, fuente: 'GPS de Turismo Asturias (ref/DATOS-VALLEDOR.md), sin comprobar sobre el Catastro' };
try {
  const L = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/lugar-cumbres.json'), 'utf8'));
  if (Number.isFinite(L.casa.lat) && Number.isFinite(L.casa.lon)) CASA = { lat: L.casa.lat, lon: L.casa.lon, fuente: 'data/lugar-cumbres.json (Lugar 3D, comprobada sobre el Catastro)' };
} catch (e) { /* aún sin el fichero de Lugar */ }

// grupo: valle (el Valledor y Allande), alto (el Alto Navia y Salime), narcea (Cangas y Muniellos), fuera (llegar y salir),
// llegar (solo para «Cómo llegar»)
// tipo: lo que es, en una frase corta (de su web y de la ficha de OSM). Las listas de «qué ver» son las de su web.
const SITIOS = [
  { id: 'berducedo', nombre: 'Berducedo', tipo: 'Pueblo del Camino Primitivo', grupo: 'valle', osm: 'node/209305770' },
  { id: 'pola', nombre: 'Pola de Allande', tipo: 'La capital del concejo', grupo: 'valle', osm: 'node/248235986' },
  { id: 'emiliano', nombre: 'San Emiliano', tipo: 'Conjunto etnográfico, Bien de Interés Cultural', grupo: 'valle', osm: 'node/1013975734' },
  { id: 'tejo', nombre: 'Tejo de Lago', tipo: 'Tejo junto a la iglesia de Santa María de Lago', grupo: 'valle', osm: 'node/6071788852' },
  { id: 'boxo', nombre: 'Alcornocal del Boxu', tipo: 'Alcornocal (sobreiral) del Boxu', grupo: 'valle', osm: 'node/13186035663' },
  { id: 'campel', nombre: 'Braña del Campel', tipo: 'Braña de cabanas de piedra', grupo: 'valle', osm: 'node/1242823802' },
  { id: 'chuis', nombre: 'Castro de San Chuís', tipo: 'Castro prerromano y romano', grupo: 'valle', osm: 'way/281074821' },
  { id: 'grandas', nombre: 'Museo Etnográfico de Grandas de Salime', tipo: 'Museo de la vida en el campo', grupo: 'alto', osm: 'way/375665356' },
  { id: 'presa', nombre: 'Presa de Salime', tipo: 'La presa de los años 50, con los murales de Vaquero Turcios', grupo: 'alto', osm: 'way/89754799' },
  { id: 'chao', nombre: 'Castro de Chao Samartín', tipo: 'Castro con museo', grupo: 'alto', osm: 'way/903219498' },
  { id: 'cangas', nombre: 'Cangas del Narcea', tipo: 'La villa más cercana', grupo: 'narcea', osm: 'node/1996612913' },
  { id: 'corias', nombre: 'Monasterio de Corias', tipo: 'Monasterio, hoy Parador', grupo: 'narcea', osm: 'node/2682093491' },
  { id: 'muniellos', nombre: 'Muniellos', tipo: 'Centro de recepción de la Reserva, en Tablizas: la entrada', grupo: 'narcea', osm: 'way/412929021' },
  { id: 'oviedo', nombre: 'Oviedo', tipo: 'Ciudad', grupo: 'fuera', buscar: 'node(43.30,-5.90,43.40,-5.80)["place"="city"];out;', re: /oviedo/i },
  { id: 'aeropuerto', nombre: 'Aeropuerto de Asturias', tipo: 'Aeropuerto', grupo: 'fuera', osm: 'way/35951935' },
  { id: 'lugo', nombre: 'Lugo', tipo: 'Ciudad', grupo: 'fuera', osm: 'node/181290810' },
  // solo para «Cómo llegar» (no sale en la brújula: está fuera del relieve medido)
  { id: 'madrid', nombre: 'Madrid', tipo: 'Ciudad', grupo: 'llegar', buscar: 'node(40.38,-3.75,40.45,-3.66)["place"="city"];out;', re: /madrid/i },
];
// Por confirmar: «Torre del Valledor» (s. XVI, BIC, en su web) no aparece en OSM con ese nombre (búsqueda del
// 2026-11-27): no sale en la brújula hasta que se sepa dónde está.

const ids = { node: new Set(), way: new Set(), relation: new Set() };
for (const s of SITIOS) if (s.osm) { const [t, i] = s.osm.split('/'); ids[t].add(i); }
const q = '[out:json][timeout:90];(' + Object.entries(ids).filter(([, v]) => v.size).map(([t, v]) => `${t}(id:${[...v].join(',')});`).join('') + ');out center tags;';
const J = await overpass(q);
const porId = new Map(J.elements.map((e) => [`${e.type}/${e.id}`, e]));
const punto = (e) => (Number.isFinite(e.lat) ? { lat: e.lat, lon: e.lon } : { lat: e.center.lat, lon: e.center.lon });
const nombreOsm = (e) => e.tags && (e.tags['name:es'] || e.tags.name);
const r5 = (v) => Math.round(v * 1e5) / 1e5;
// rumbo (de 0 = norte, en el sentido del reloj) de la casa al sitio, sobre la esfera
function rumbo(a, b) {
  const r = Math.PI / 180, f1 = a.lat * r, f2 = b.lat * r, dl = (b.lon - a.lon) * r;
  const y = Math.sin(dl) * Math.cos(f2), x = Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl);
  return (Math.atan2(y, x) / r + 360) % 360;
}

function resumen(j) {
  const r = j.routes[0];
  const carreteras = [];
  for (const leg of r.legs) for (const s of leg.steps) { const ref = (s.ref || '').split(';')[0].trim(); if (ref && s.distance > 400 && !carreteras.includes(ref)) carreteras.push(ref); }
  return {
    km: +(r.distance / 1000).toFixed(2),
    minutos: Math.max(1, Math.round(r.duration / 60)),
    carreteras,
    snap_origen_m: Math.round(j.waypoints[0].distance),
    snap_destino_m: Math.round(j.waypoints[1].distance),
    geometria: r.geometry.coordinates.map(([lo, la]) => [r5(lo), r5(la)]),
  };
}

const salida = {
  fuente: 'OSRM: router.project-osrm.org (coche); datos de © colaboradores de OpenStreetMap, ODbL',
  fecha: new Date().toISOString().slice(0, 10),
  nota: 'Tiempos de OSRM con velocidades teóricas, sin tráfico ni paradas: orientativos. rumbo = grados desde el norte, de la casa al sitio. snap_*_m = distancia del punto pedido a la carretera donde empieza o acaba la ruta.',
  casa: CASA,
  orden: SITIOS.map((s) => s.id),
  sitios: {},
};

for (const s of SITIOS) {
  const d = { nombre: s.nombre, tipo: s.tipo, grupo: s.grupo };
  try {
    let e = s.osm ? porId.get(s.osm) : null;
    if (!e && s.buscar) { const jj = await overpass('[out:json][timeout:40];' + s.buscar); e = jj.elements.find((x) => s.re.test(nombreOsm(x) || '')); }
    if (!e) throw new Error('no está en OSM: ' + (s.osm || s.buscar));
    const pt = punto(e);
    Object.assign(d, { osm: `${e.type}/${e.id}`, osm_nombre: nombreOsm(e), lat: r5(pt.lat), lon: r5(pt.lon), wikidata: (e.tags && e.tags.wikidata) || null });
    d.recta_km = +(hav(CASA, d) / 1000).toFixed(2);
    d.rumbo = +rumbo(CASA, d).toFixed(1);
    d.coche = resumen(await ruta(CASA, pt, 'coche'));
    await dormir(1300);
  } catch (er) { d.error = er.message; }
  salida.sitios[s.id] = d;
  const t = (x) => (x ? `${x.km} km ${x.minutos} min ${x.carreteras.join('>')} (snap ${x.snap_origen_m}/${x.snap_destino_m} m)` : '-');
  console.log(s.id.padEnd(11), (d.osm || '').padEnd(18), (d.osm_nombre || '').padEnd(44), '| rumbo', d.rumbo, '| recta', d.recta_km, '|', t(d.coche), d.error || '');
}
fs.mkdirSync(path.join(RAIZ, 'ref/raw'), { recursive: true });
fs.writeFileSync(path.join(RAIZ, 'ref/raw/rutas.json'), JSON.stringify(salida));
console.log('→ ref/raw/rutas.json · casa:', CASA.fuente);
