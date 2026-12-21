// Assembl rendering kit. Receiver position in metres relative to water level.
// Host shaders retain their own shoreline masks, sun, shadow and clock.
const fl = x => x.toFixed(8);

// Wavelength in metres, amplitude in metres, azimuth in radians, starting phase.
// The first waves move vertices. Unresolved small waves affect only shading.
const spectra = {
  pool: [
    [1.89,.0042,.45,.3], [1.28,.0034,1.78,2.63], [.93,.0031,3.34,5.71],
    [.63,.0028,-.65,1.2], [.48,.0021,1.31,3.76], [.37,.0019,2.67,.97],
    [.29,.0017,.35,5.1], [.227,.00112,-1.72,4.23], [.193,.00078,2.12,3.6],
    [.14,.00049,.86,5.89], [.088,.00027,1.62,2.41], [.062,.00017,-.4,.93]
  ],
  marine: [
    [11.8,.085,.74,5.3], [6.9,.057,.32,2.6], [4.7,.034,1.85,4.6],
    [2.95,.026,-.36,2.7], [1.73,.013,.95,.89], [.93,.0062,.08,5.3],
    [.79,.0044,2.45,2.5], [.57,.0035,1.5,.36], [.41,.0027,.61,3.5],
    [.27,.00165,-.93,1.9], [.164,.00088,1.2,4.6], [.093,.00047,.19,2.2]
  ]
};
function waveCode(mode, quality, waterDepth) {
  const waves = quality !== 'mobile' ? spectra[mode] :
    mode === 'marine' ? [0,1,2,4,6,8,10,11].map(i => spectra.marine[i]) : spectra.pool.slice(0,8);
  const terms = [];
  for (const [length, amplitude, angle, phase] of waves) {
    // The finest ripples are averaged over the refracted solar disc.
    if (length < (mode === 'pool' ? .16 : .39)) continue;
    const k = 2 * Math.PI / length;
    const w = Math.sqrt(9.81 * k * Math.tanh(k * waterDepth));
    const p = `vec2(${fl(k*Math.cos(angle))},${fl(k*Math.sin(angle))})`;
    // A transverse phase perturbation breaks up parallel trains. Include
    // its derivatives in the gradient and Hessian, even at low quality.
    const bend = Math.min(2.2, .83 / length);
    terms.push(`{
      vec2 k = ${p};
      vec2 q = vec2(-k.y,k.x) * ${fl(.165 + .031*Math.sin(phase))};
      float a = ${fl(amplitude)} * awStrength;
      float crossPhase = dot(q,p) + ${fl(2.6*phase)} - ${fl(.141*w)} * awTime;
      float shift = ${fl(bend)} * sin(crossPhase);
      float phase = dot(k,p) + ${fl(phase)} + shift - ${fl(w)} * awTime;
      a *= 1.0 - smoothstep(1.05, 3.05, pixel * ${fl(k)});
      vec2 grad = k + q * (${fl(bend)} * cos(crossPhase));
      value -= a * (sin(phase)*mat2(grad*grad.x,grad*grad.y) + shift*cos(phase)*mat2(q*q.x,q*q.y));
    }`);
  }
  return `
    mat2 aw_curvature(vec2 p, float pixel, float awTime, float awStrength) {
      mat2 value = mat2(0.0);
      ${terms.join('\n')}
      return value;
    }
  `;
}
export function causticGLSL({mode='pool',quality='high',waterDepth=mode==='pool'?1.45:3.5}={}) {
  if (!Object.hasOwn(spectra,mode)) throw new RangeError('Unknown water mode');
  if (!['high','mobile'].includes(quality)) throw new RangeError('Unknown quality');
  if (!(waterDepth>0)) throw new RangeError('Invalid depth');
  return waveCode(mode, quality, waterDepth) + `
    float awFocus(vec3 hit, float pixel, vec3 awSun, float awTime, float awStrength) {
      float h = -hit.y;
      float beam = smoothstep(0.0, .15, awSun.y)
        * smoothstep(0.0,.08,h) * (1.0 - smoothstep(.028,.12,pixel));
      if (beam <= .0001 || awStrength == 0.0) return 1.0;

      // Flat-interface inverse ray, followed by the first derivative of
      // Snell refraction with respect to surface slope. The footprint of
      // the refracted rays compresses where their Jacobian approaches zero.
      const float eta = 1.0 / 1.333;
      float cy = sqrt(1.0 - eta*eta*(1.0-awSun.y*awSun.y));
      vec2 v = -eta * awSun.xz / cy;
      vec2 entry = hit.xz - h * v;
      mat2 bend = (1.0 - eta * awSun.y / cy) * (mat2(1.0) + mat2(v*v.x,v*v.y));
      mat2 J = mat2(1.0) + h * bend * aw_curvature(entry, pixel, awTime, awStrength);
      float area = abs(J[0].x*J[1].y - J[0].y*J[1].x);
      // Bound the caustic near folds, reduce flickering as detail recedes.
      float focus = sqrt(1.021) / sqrt(.021 + area*area + pixel*pixel*18.0);
      return clamp(1.0 + (focus-1.0) * beam * .56, .25, 4.2);
    }
  `;
}

