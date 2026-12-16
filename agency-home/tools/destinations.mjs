// @ts-check
// These anchors are generated at build time and also ship in source HTML for
// local review without JavaScript. The embed reuses the same full-screen URL.
/** @satisfies {Record<string, `https://lab.assembl.co.nz/${string}` | '/work/'>} */
export const destinations = Object.freeze({
  "studio": "https://lab.assembl.co.nz/showrooms/coastal-house/specification/",
  "room": "https://lab.assembl.co.nz/showrooms/coastal-house/",
  "garden": "https://lab.assembl.co.nz/nz-planting-studio/garden-pool/?hero=1",
  "bloom": "https://lab.assembl.co.nz/bloom/",
  "nativegarden": "https://lab.assembl.co.nz/landscape/?stage=garden",
  "gardenpaint": "https://lab.assembl.co.nz/nz-planting-studio/paint-studio.html?studio=landscape",
  "pool": "https://lab.assembl.co.nz/nz-planting-studio/garden-pool/?view=pool",
  "yacht": "https://lab.assembl.co.nz/architecture/yacht/?hero=1",
  "house": "https://lab.assembl.co.nz/architecture/house/?house=coastal",
  "cave": "https://lab.assembl.co.nz/nz-planting-studio/waitomo-glowworm-caves",
  "plan": "https://lab.assembl.co.nz/plan-studio/twins/drop/",
  "lighting": "https://lab.assembl.co.nz/architecture/house/?house=pavilion&view=living&time=dusk&study=lighting",
  "joinery": "https://lab.assembl.co.nz/architecture/house/?house=coastal&study=summer&view=joinery",
  "ocean": "https://lab.assembl.co.nz/ocean/?mode=reef&fish=maomao",
  "catalogue": "https://lab.assembl.co.nz/catalogue/#everything",
  "tent": "https://lab.assembl.co.nz/architecture/house/?house=tent&view=exterior&brief=tent",
  "build": "https://lab.assembl.co.nz/showrooms/studies/?scene=build",
  "bedroom": "https://lab.assembl.co.nz/architecture/house/?house=coastal&study=summer&view=inside",
  "terrace": "https://lab.assembl.co.nz/architecture/house/?house=coastal&study=summer&view=terrace",
  "lab": "https://lab.assembl.co.nz/",
  "fireworks": "https://lab.assembl.co.nz/auckland/fireworks/",
  "gallery": "/work/"
});

/** @param {string} source */
export function resolveDestinations(source) {
  return source.replace(/data-destination="([a-z]+)" href="[^"]+"/g, (_, key) => {
    if (!Object.hasOwn(destinations, key)) throw new Error('Unknown destination ' + key);
    const href = destinations[/** @type {keyof typeof destinations} */(key)];
    return 'data-destination="' + key + '" href="' + href.replaceAll('&', '&amp;') + '"';
  });
}
