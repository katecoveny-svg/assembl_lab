// Nīkau, in metres. A continuous ringed trunk carries the crownshaft, stems
// and three ranks of fronds. Each folded leaflet can thin independently.
import * as T from '/pavilion/vendor/three.webgpu.min.js';

export function nikau(seed) {
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const { sin, cos, PI, pow } = Math;
  const xyz = [], wood = [], growth = [], rgb = [], idx = [];
  function v(x, y, z, c, f, stem = false, flex = 0) {
    xyz.push(x, y, z); rgb.push(c.r * f, c.g * f, c.b * f); wood.push(stem ? 1 : 0);
    // Ring scars on a nīkau are smoother than the fissured bark of
    // tī kōuka. Keep the green crownshaft and leaf stems clear of bark.
    growth.push(flex, c === bark ? .27 : 0);
    return wood.length - 1;
  }
  const quad = (a, b, c, d) => idx.push(a, b, c, b, d, c);
  const bark = new T.Color(0x908579), shaft = new T.Color(0x788139), ridge = new T.Color(0x929444);
  const H = 2.26 + rand() * 0.68, lean = (rand() - 0.43) * 0.51, crown = H + 0.58;
  const X = (y) => lean * sin(1.52 * y / crown), Z = (y) => 0.087 * sin(y * 2.1);
  let prev = -1;
  const N = 16, phase=rand()*2*PI;
  function ring(y, r, c, shade) {
    const start = wood.length;
    for (let j = 0; j < N; j++) {
      const a = j * 2 * PI / N;
      // Each old sheath runs around the shaft on a slight bias. Carry
      // the same irregular profile through every ring, including its lip.
      const scar=.014*sin(a+phase+y*1.27)+.004*sin(3*a+y*2.8);
      const foot=pow(Math.max(0,1-Math.max(0,y)/.57),2);
      const flute=.5+.5*sin(6*a+phase+.8*y);
      const radius=r*(1+.025*sin(3*a+phase+y)+foot*.16*flute);
      const py=y+scar;
      const grain=.89+.18*rand()+.06*cos(a+phase+.53*y)+foot*.13*flute;
      v(X(py) + radius*cos(a), py, Z(py) + radius*sin(a), c, shade*grain, true);
    }
    if (prev >= 0) for (let j = 0; j < N; j++) {
      const k = (j + 1) % N;
      quad(prev + j, start + j, prev + k, start + k);
    }
    prev = start;
  }
  ring(-0.27, 0.197, bark, 0.51);
  // Leaf scars have a narrow raised lip and a sheltered darker underside.
  for (let j = 0; j < 20; j++) {
    const t = (j+.22*sin(j*2.4+phase)*(j?1:0)) / 20, y = t * H;
    const r = 0.106 + 0.076 * pow(1 - t, 9) + 0.021 * pow(t, 8);
    ring(y, r, bark, .58 + rand()*.19);
    ring(y+.009, r+.0042, bark, 1.12);
    ring(y+.024, r, bark, .97);
  }
  for (const [t, r, f] of [[0, .126, .67], [.16, .161, .86], [.52, .189, .99], [.81, .175, 1.13], [.93, .136, 1.18], [1, .076, .78]]) {
    ring(H + t * 0.58, r, shaft, f);
  }
  const blade = [0x456436, 0x537c3b, 0x728949, 0x829e4f].map(c => new T.Color(c));
  for (let j = 0; j < 19; j++) {
    const age = j / 18, a = 2.39996 * j + rand() * .32;
    const dx = cos(a), dz = sin(a), rise = 1.2 + rand() * .38 + age * .34;
    const reach = (.31 + 1.32 * age) * (.95 + rand() * .13);
    const drop = .15 + 1.95 * age ** 2 + .26 * rand();
    const offset = crown - .05 - age * .153;
    const P = (t, w = 0, dh = 0, advance = 0) => {
      const radius = t * reach + advance, bend = .114 * sin(t * PI) + w;
      return [X(offset) + dx * radius - dz * bend, offset + rise * t - drop * t * t + dh, Z(offset) + dz * radius + dx * bend];
    };
    let last;
    for (let i = 0; i <= 12; i++) {
      const t = i / 12, r = .033 * (1.08 - t);
      const s = [v(...P(t, -r), ridge, .7, true), v(...P(t, 0, r), ridge, 1, true), v(...P(t, r), ridge, .67, true)];
      if (i) for (let k = 0; k < 2; k++) quad(last[k], s[k], last[k + 1], s[k + 1]);
      last = s;
    }
    for (const side of [-1, 1]) for (let i = 0; i < 24; i++) {
      const t = .17 + .81 * (i + rand() * .57) / 24;
      const len = (.163 + .52 * sin(PI * t) ** .74) * (.81 + .28 * rand());
      const span = len * (0.61 + .29 * age), sag = len * (.25 + .86 * age + .21 * rand());
      const lift = len * (.49 + rand() * .56), c = blade[Math.floor(rand() * blade.length)];
      const light = (.55 + rand() * .35) * (1.22 - .34 * age);
      let last;
      for (let s = 0; s <= 4; s++) {
        const u = s / 4, w = .025 * (.12 + sin(PI * u) ** .75);
        const h = u * (lift - sag * u), run = len * u * .63;
        const row = [-1, 0, 1].map(k => v(...P(t, side * span * u, h + (k ? 0 : w * .51), run + w * k), c, light * (k === 0 ? 1.27 : (k > 0 ? .88 : .69)), false, u));
        if (s) for (let k = 0; k < 2; k++) quad(last[k], row[k], last[k + 1], row[k + 1]);
        last = row;
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
  g.setAttribute('wood', new T.Float32BufferAttribute(wood, 1));
  g.setAttribute('growth', new T.Float32BufferAttribute(growth, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
