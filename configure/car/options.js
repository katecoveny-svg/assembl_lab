// assembl configure / car: the catalogue and the schema. No rendering here, so the tests run in Node.
export const PAINTS = [
  { value: 'bronze', label: 'Rose bronze', note: 'Fine metallic, the colour in the film', color: '#6d4a42', metal: 0.82, flake: 1, swatch: 'radial-gradient(circle at 35% 28%, #d9b3a6, #7d5349 48%, #37211d)' },
  { value: 'pearl', label: 'Pearl white', note: 'Warm white with a soft sheen', color: '#e9e4dc', metal: 0.12, flake: 0.35, swatch: 'radial-gradient(circle at 35% 28%, #ffffff, #ece6de 55%, #b9b1a7)' },
  { value: 'silver', label: 'Liquid silver', note: 'Bright metallic that shows every line', color: '#a5a6a7', metal: 0.92, flake: 0.8, swatch: 'radial-gradient(circle at 35% 28%, #ffffff, #a9abad 52%, #4d4f52)' },
  { value: 'harbour', label: 'Harbour blue', note: 'Deep blue metallic', color: '#123a5a', metal: 0.72, flake: 0.8, swatch: 'radial-gradient(circle at 35% 28%, #7fb0d2, #17486f 50%, #071a2a)' },
  { value: 'bush', label: 'Bush green', note: 'Dark green, warm in the light', color: '#1f3d2c', metal: 0.62, flake: 0.7, swatch: 'radial-gradient(circle at 35% 28%, #86ab8d, #254a35 50%, #0c1b13)' },
  { value: 'red', label: 'Signal red', note: 'Solid colour under a deep clear coat', color: '#a3130f', metal: 0.05, flake: 0, swatch: 'radial-gradient(circle at 35% 28%, #ff9d8c, #b71a13 50%, #4d0605)' },
  { value: 'black', label: 'Gloss black', note: 'All reflection', color: '#0a0a0b', metal: 0.2, flake: 0.25, swatch: 'radial-gradient(circle at 35% 28%, #8d8d90, #19191b 46%, #000)' },
];
export const FINISHES = [{ value: 'gloss', label: 'Gloss' }, { value: 'satin', label: 'Satin' }];
export const ROOFLINES = [
  { value: 'paint', label: 'Match the paint' }, { value: 'black', label: 'Gloss black' }, { value: 'alloy', label: 'Brushed alloy' },
];
export const WHEELS = [
  { value: 'twin', label: 'Twin ten', note: 'Ten pairs of slim forged spokes' },
  { value: 'five', label: 'Split five', note: 'Five broad split spokes' },
  { value: 'aero', label: 'Aero', note: 'A smooth dish with 24 swept vanes' },
];
export const RIMS = [
  { value: 'bronze', label: 'Bronze', note: 'Warm forged finish', color: '#76574a', rough: 0.24, swatch: 'radial-gradient(circle at 35% 28%, #f0d3c4, #93705f 50%, #3a2822)' },
  { value: 'silver', label: 'Silver', note: 'Bright machined finish', color: '#b9bbbd', rough: 0.2, swatch: 'radial-gradient(circle at 35% 28%, #fff, #b4b6b9 52%, #5b5d60)' },
  { value: 'black', label: 'Satin black', note: 'Low sheen', color: '#1b1b1d', rough: 0.38, swatch: 'radial-gradient(circle at 35% 28%, #77777b, #1f1f22 50%, #050506)' },
];
export const CALIPERS = [
  { value: 'clay', label: 'Clay', note: 'Burnt red', color: '#a8392a', swatch: '#a8392a' },
  { value: 'black', label: 'Black', note: 'Quiet', color: '#101012', swatch: '#17171a' },
  { value: 'yellow', label: 'Yellow', note: 'Easy to spot', color: '#d9a21b', swatch: '#d9a21b' },
  { value: 'blue', label: 'Blue', note: 'Cool against warm paint', color: '#1f5f96', swatch: '#1f5f96' },
];
export const LIGHTS = [{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }];
export const SETTINGS = [{ value: 'day', label: 'Daylight studio' }, { value: 'night', label: 'Night studio' }];

export const LEATHERS = [
  { value: 'tan', label: 'Tan', note: 'Warm saddle leather, pale stitching', color: '#6f3a22', thread: '#d8c4ae', rough: 0.56, swatch: 'radial-gradient(circle at 35% 28%, #d39a77, #8f4d2f 55%, #4d2413)' },
  { value: 'black', label: 'Black', note: 'With clay stitching', color: '#121010', thread: '#b0583f', rough: 0.54, swatch: 'radial-gradient(circle at 35% 28%, #6d6766, #211d1d 52%, #070606)' },
  { value: 'ivory', label: 'Ivory', note: 'Light and calm, tan stitching', color: '#b9ad9c', thread: '#94694a', rough: 0.6, swatch: 'radial-gradient(circle at 35% 28%, #fffaf2, #d6cbbb 55%, #9d9180)' },
  { value: 'red', label: 'Deep red', note: 'Dark cherry, tonal stitching', color: '#5b1513', thread: '#9a3b34', rough: 0.52, swatch: 'radial-gradient(circle at 35% 28%, #b45a53, #611816 55%, #290706)' },
];
export const INLAYS = [
  { value: 'walnut', label: 'Walnut', note: 'Open-pore veneer', file: 'walnut_veneer', color: '#b9a090', swatch: 'linear-gradient(100deg, #5e4030, #7c5842 40%, #56392a 70%, #6d4b38)' },
  { value: 'oak', label: 'Oak', note: 'Pale veneer', file: 'oak_veneer_01', color: '#f1e6d6', swatch: 'linear-gradient(100deg, #c9a578, #dcbd93 45%, #bd976a 72%, #d3b185)' },
  { value: 'alloy', label: 'Brushed alloy', note: 'Fine horizontal grain', color: '#a9a9ab', swatch: 'linear-gradient(100deg, #eee, #9c9da0 45%, #d8d9db 70%, #8a8b8e)' },
  { value: 'black', label: 'Gloss black', note: 'Lacquered', color: '#08080a', swatch: 'radial-gradient(circle at 35% 28%, #8d8d90, #19191b 46%, #000)' },
];
export const METALS = [
  { value: 'bronze', label: 'Bronze', note: 'Warm machined metal', color: '#a87562', swatch: 'radial-gradient(circle at 35% 28%, #f6d9cb, #a87562 50%, #4a2e25)' },
  { value: 'silver', label: 'Silver', note: 'Bright machined metal', color: '#c4c6c8', swatch: 'radial-gradient(circle at 35% 28%, #fff, #b4b6b9 52%, #5b5d60)' },
  { value: 'black', label: 'Black', note: 'Dark anodised', color: '#2a2a2d', swatch: 'radial-gradient(circle at 35% 28%, #77777b, #1f1f22 50%, #050506)' },
];
// angle: where the selector's index line points, anticlockwise from the nose of the car
export const MODES = [{ value: 'quiet', label: 'Quiet', angle: -150 }, { value: 'tour', label: 'Tour', angle: -90 }, { value: 'sport', label: 'Sport', angle: -30 }];

export const byValue = (list, v) => list.find((o) => o.value === v) || list[0];
// the axles, as the model was drawn (metres; see build/car.py)
export const AXLES = { front: 1.44, rear: -1.42, height: 0.352, trackFront: 0.772, trackRear: 0.8 };
export const wheelbase = () => AXLES.front - AXLES.rear;

export const schema = {
  groups: [
    { id: 'paint', label: 'Paint', camera: 'paint', controls: [
      { key: 'paint', type: 'swatch', label: 'Paint', hideLabel: true, options: PAINTS, default: 'bronze' },
      { key: 'finish', type: 'segmented', label: 'Finish', options: FINISHES, default: 'gloss' } ] },
    { id: 'roof', label: 'Roofline', camera: 'roof', controls: [{ key: 'roof', type: 'segmented', label: 'Roofline', hideLabel: true, options: ROOFLINES, default: 'paint' }] },
    { id: 'wheels', label: 'Wheels', camera: 'wheel', controls: [
      { key: 'wheel', type: 'segmented', label: 'Design', showName: true, options: WHEELS, default: 'twin' },
      { key: 'rim', type: 'swatch', label: 'Finish', options: RIMS, default: 'bronze' } ] },
    { id: 'brakes', label: 'Brakes', camera: 'brake', controls: [{ key: 'caliper', type: 'swatch', label: 'Brake calipers', hideLabel: true, options: CALIPERS, default: 'clay' }] },
    { id: 'cabin', label: 'Cabin', camera: 'cabin', controls: [
      { key: 'leather', type: 'swatch', label: 'Leather', options: LEATHERS, default: 'tan' },
      { key: 'inlay', type: 'swatch', label: 'Inlay', options: INLAYS, default: 'walnut' },
      { key: 'metal', type: 'swatch', label: 'Metal', options: METALS, default: 'bronze' },
      { key: 'mode', type: 'segmented', label: 'Drive selector', options: MODES, default: 'tour' } ],
      describe: (v) => `${byValue(LEATHERS, v.leather).label} · ${byValue(INLAYS, v.inlay).label} · ${byValue(METALS, v.metal).label}` },
    { id: 'lights', label: 'Lights', camera: 'tail', controls: [{ key: 'lights', type: 'segmented', label: 'Lights', hideLabel: true, options: LIGHTS, default: 'on' }] },
    { id: 'setting', label: 'Studio', camera: 'hero', controls: [{ key: 'setting', type: 'segmented', label: 'Studio', hideLabel: true, options: SETTINGS, default: 'day' }] },
  ],
};
