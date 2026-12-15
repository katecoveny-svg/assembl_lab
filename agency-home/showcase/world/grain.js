// CPU WebGL only. Store a periodic volume of gradient noise once for the
// cave, shore and sky. This keeps the fine octaves while avoiding hundreds of
// integer hash evaluations per pixel on a software driver.
export async function makeGrain(THREE, pause) {
  const cells = 24, samples = 4, size = cells * samples;
  const field = new Uint32Array(cells ** 3);
  const data = new Uint8ClampedArray(4 * size ** 3);
  const rot = (v, k) => (v << k) | (v >>> (32 - k));
  const at = (x, y, z) => x % cells + cells * (y % cells + cells * (z % cells));
  // Jenkins lookup3 final mix, using the same gradient directions as
  // MaterialX. Wrap the lattice at the volume boundaries.
  function hash(x, y, z, seed) {
    let a = seed + x, b = seed + y, c = seed + z;
    c = (c ^ b) - rot(b, 14);
    a = (a ^ c) - rot(c, 11);
    b = (b ^ a) - rot(a, 25);
    c = (c ^ b) - rot(b, 16);
    a = (a ^ c) - rot(c, 4);
    b = (b ^ a) - rot(a, 14);
    return (c ^ b) - rot(b, 24);
  }
  for (let z = 0; z < cells; z++) for (let y = 0; y < cells; y++) for (let x = 0; x < cells; x++) {
    field[at(x, y, z)] = hash(x, y, z, 0xdeadbeef + 25);
  }
  function gradient(hash, x, y, z) {
    const h = hash & 15, u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z;
    return (h & 1 ? -u : u) + (h & 2 ? -v : v);
  }
  const fade = t => t * t * t * (t * (6 * t - 15) + 10);
  const mix = (a, b, t) => a + (b - a) * t;
  let i = 0, last = performance.now();
  for (let k = 0; k < size; k++) {
    const z = Math.floor(k / samples), w = (k + .5) / samples - z, fz = fade(w);
    for (let j = 0; j < size; j++) {
      const y = Math.floor(j / samples), v = (j + .5) / samples - y, fy = fade(v);
      for (let l = 0; l < size; l++) {
        const x = Math.floor(l / samples), u = (l + .5) / samples - x, fx = fade(u);
        const a = field[at(x,y,z)], b = field[at(x+1,y,z)], c = field[at(x,y+1,z)], d = field[at(x+1,y+1,z)];
        const e = field[at(x,y,z+1)], f = field[at(x+1,y,z+1)], g = field[at(x,y+1,z+1)], h = field[at(x+1,y+1,z+1)];
        for (let s = 0; s < 24; s += 8) {
          const lo = mix(mix(gradient(a>>s,u,v,w), gradient(b>>s,u-1,v,w), fx),
            mix(gradient(c>>s,u,v-1,w), gradient(d>>s,u-1,v-1,w), fx), fy);
          const hi = mix(mix(gradient(e>>s,u,v,w-1), gradient(f>>s,u-1,v,w-1), fx),
            mix(gradient(g>>s,u,v-1,w-1), gradient(h>>s,u-1,v-1,w-1), fx), fy);
          data[i++] = 127.5 * (1 + .982 * mix(lo, hi, fz));
        }
        data[i++] = 255;
      }
    }
    if (performance.now() - last > 8) { await pause(); last = performance.now(); }
  }
  const volume = new THREE.Data3DTexture(new Uint8Array(data.buffer), size, size, size);
  volume.minFilter = volume.magFilter = THREE.LinearFilter;
  volume.wrapS = volume.wrapT = volume.wrapR = THREE.RepeatWrapping;
  volume.needsUpdate = true;
  const grain = p => THREE.TSL.texture3D(volume, p.div(cells)).rgb.mul(2).sub(1);
  // The garden uses planar grain, with a longer repeat along the shore.
  const span = 128, side = span * 6;
  const sheet = new Uint8ClampedArray(side * side);
  function plane(x, y, u, v) {
    const h = hash(x % span, y % span, 0, 0xdeadbeef + 21) & 7;
    return (h & 1 ? -1 : 1) * (h < 4 ? u : v) + (h & 2 ? -2 : 2) * (h < 4 ? v : u);
  }
  for (let j = 0; j < side; j++) {
    const y = Math.floor(j / 6), v = (j + .5) / 6 - y, fy = fade(v);
    for (let l = 0; l < side; l++) {
      const x = Math.floor(l / 6), u = (l + .5) / 6 - x, fx = fade(u);
      const lo = mix(plane(x,y,u,v), plane(x+1,y,u-1,v), fx);
      const hi = mix(plane(x,y+1,u,v-1), plane(x+1,y+1,u-1,v-1), fx);
      sheet[j * side + l] = 127.5 * (1 + .6616 * mix(lo, hi, fy));
    }
    if (performance.now() - last > 8) { await pause(); last = performance.now(); }
  }
  const flat = new THREE.DataTexture(new Uint8Array(sheet.buffer), side, side, THREE.RedFormat);
  flat.minFilter = flat.magFilter = THREE.LinearFilter;
  flat.wrapS = flat.wrapT = THREE.RepeatWrapping;
  flat.needsUpdate = true;
  const planeSample = p => THREE.TSL.texture(flat, p.div(span)).r.mul(2).sub(1);
  return { vector: grain, scalar: p => grain(p).x, plane: planeSample };
}
