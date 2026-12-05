// A worked example garden, painted with the same brushes a person uses.
import { GROUNDCOVER_MIX } from './ui.mjs';
export function paintExample(st, mixes, { skipNear = [] } = {}) {
  const ok = (x, z) => !skipNear.some(b => x > b.x0 - 1 && x < b.x1 + 1 && z > b.z0 - 1 && z < b.z1 + 1);
  const stroke = (tool, pts, r, opt = {}) => { for (let i = 0; i < pts.length - 1; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[i + 1]; const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / (r * 0.45))); for (let k = 0; k <= n; k++) { const x = x0 + (x1 - x0) * k / n, z = z0 + (z1 - z0) * k / n; if (ok(x, z)) st.dab(tool, x, z, r, opt); } } };
  const mix = id => mixes.find(m => m.id === id)?.mix;
  // lawn heart
  for (let z = -5; z <= 6; z += 2.2) stroke('lawn', [[-8, z], [8, z]], 2.4);
  // curving path
  stroke('path', [[-19, 9], [-12, 7.5], [-6, 9.5], [1, 9], [7, 11], [13, 9.5], [19, 10]], 0.75);
  // gravel terrace
  stroke('gravel', [[10, -9], [16, -9]], 2.2); stroke('gravel', [[10, -6], [16, -6]], 2.2);
  // pond
  stroke('water', [[-13.5, -4.5], [-11.5, -6.5]], 1.7);
  // beds
  stroke('mix', [[-18, -12.5], [-6, -12.5], [6, -13]], 2.2, { mix: mix('coastal_native') });
  stroke('mix', [[-18.5, -4], [-18.5, 6]], 1.8, { mix: mix('bush_understory') });
  stroke('mix', [[11, -1], [17, 2], [17.5, 6]], 2.0, { mix: mix('tui_sanctuary') });
  stroke('mix', [[-9, 13], [4, 13.2]], 1.4, { mix: mix('otago_tussock') });
  stroke('groundcover', [[-14, -1.5], [-11, 0.5]], 1.2, { mix: GROUNDCOVER_MIX });
  // trees
  const trees = [['pohutukawa', -13, -13], ['pohutukawa', 3, -13.5], ['kowhai', 15, 3], ['tikouka', -17.5, 3], ['nikau', -16.5, -9.6], ['ponga', -18.6, -1.5], ['manuka', 12, -1], ['tikouka', 10, 13], ['kowhai', -6, -13]];
  for (const [id, x, z] of trees) if (ok(x, z)) st.dab('tree', x, z, 1.2, { species: id });
  st.rebuildAll();
}
