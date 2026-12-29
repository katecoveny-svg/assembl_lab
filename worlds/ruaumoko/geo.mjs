export const endpoint = 'https://api.geonet.org.nz/quake?MMI=2';
export const width = 17.6, length = 7.6, km = 111, base = 650 / km;
// Local equirectangular map rotated NE, matching the two baked elevation rasters.
export function position(lon, lat) {
  const a = ((lon < 0 ? lon + 360 : lon) - 173) * .75, b = -lat - 41;
  return [.59*a - .807*b, .807*a + .59*b + .58];
}
export function eventsForBlock(data) {
  if (data?.type !== 'FeatureCollection' || !Array.isArray(data.features)) throw Error('Not a GeoNet collection');
  const events = new Map();
  for(const f of data.features) {
    const p=f?.properties, c=f?.geometry?.coordinates;
    if (f?.geometry?.type!=='Point' || !Array.isArray(c) || !/^[A-Za-z0-9_-]+$/.test(p?.publicID||'')) continue;
    const [lon,lat]=c;
    if (![lon,lat,p.depth,p.magnitude,Date.parse(p.time)].every(Number.isFinite) ||
        Math.abs(lon)>180 || Math.abs(lat)>90 || p.depth<0 || p.depth>650 ||
        !['automatic','preliminary','best'].includes(p.quality)) continue;
    const [x,z]=position(lon,lat);
    if (Math.abs(x)>width/2 || Math.abs(z)>length/2) continue;
    events.set(p.publicID,{id:p.publicID,x,z,y:-p.depth/km,mag:p.magnitude,depth:p.depth,
      locality:mi(p.locality||'Location not supplied'),time:p.time,quality:p.quality});
  }
  return [...events.values()].sort((a,b)=>Date.parse(b.time)-Date.parse(a.time));
}

// GeoNet's feed leaves the macrons off place names. These are the ones whose spelling is settled.
const MACRONS=('Hāwera Kaikōura Pōrangahau Ruatōria Taupō Kūiti Tūrangi Whakatāne Whangārei Ōpōtiki Wānaka Ōtaki Ōpunake Kāpiti Manapōuri Ōmārama Ōtorohanga Kāwhia '+
  'Maketū Paekākāriki Tāneatua Whangamatā Waihī Ōkārito Ōtira Ōhope Ōmokoroa Tākaka Tūtira Nūhaka Māhia Ōhura Pātea Ōkato Ōwhango Ōrewa Pāuanui Mākara Waiōuru Ōakura Kāeo Rāwene Ōmāpere').split(' ');
const plain=w=>w.normalize('NFD').replace(/\u0304/g,'');
const BY=new Map(MACRONS.map(w=>[plain(w),w]));
export function mi(name){return String(name).replace(/[A-Z][a-z]+/g,w=>BY.get(w)??w)}
