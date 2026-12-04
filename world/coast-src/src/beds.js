// Bed planting lifted from Kate's Landscape & Pool Studio (nz-planting-studio/studio-src/src/engine/plantingEngine.js):
// the helpers, _pickDriftSpecies, createBed/_populateBed, _hasCollision and _addPlant as written; rendering is ours.
import { PLANT_MAP } from '@plant/data/nzPlants.js';
function hash2(ix, iz) {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}
function noise2D(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - fx * 2);
  const uz = fz * fz * (3 - fz * 2);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}
function pointInPolygon(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const zi = poly[i].z;
    const xj = poly[j].x;
    const zj = poly[j].z;
    if (zi > z != zj > z && x < (xj - xi) * (z - zi) / (zj - zi + 1e-9) + xi) {
      inside = !inside;
    }
  }
  return inside;
}
function polygonArea(poly) {
  let area2 = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    area2 += (poly[j].x + poly[i].x) * (poly[j].z - poly[i].z);
  }
  return Math.abs(area2 * 0.5);
}
function polygonPerimeter(poly) {
  let p = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    p += Math.hypot(b.x - a.x, b.z - a.z);
  }
  return p;
}
function pm_(a_, b, t_) {
  let b_2 = 1000000000;
  for (let n_ = 0, i_ = t_.length - 1; n_ < t_.length; i_ = n_++) {
    const r_ = t_[i_].x;
    const o_ = t_[i_].z;
    const l_ = t_[n_].x;
    const c_ = t_[n_].z;
    const u_ = l_ - r_;
    const h_ = c_ - o_;
    const d_ = u_ * u_ + h_ * h_;
    let f_ = d_ > 1e-9 ? ((a_ - r_) * u_ + (b - o_) * h_) / d_ : 0;
    f_ = Math.max(0, Math.min(1, f_));
    const p_ = r_ + u_ * f_;
    const a = o_ + h_ * f_;
    const a_2 = (a_ - p_) * (a_ - p_) + (b - a) * (b - a);
    if (a_2 < b_2) {
      b_2 = a_2;
    }
  }
  return Math.sqrt(b_2);
}
export class BedPlanner {
  constructor(groundY) { this.plants = []; this.beds = []; this.nextBedId = 1; this.nextPlantId = 1; this._groundY = groundY; }
  _hasCollision(x, z, radius, overlapFactor = 0.64) {
    for (let i = 0; i < this.plants.length; i++) {
      const p = this.plants[i];
      const spec = PLANT_MAP[p.speciesId];
      const minDist = (radius + spec.radius) * overlapFactor;
      const dx = p.x - x;
      const dz = p.z - z;
      if (dx * dx + dz * dz < minDist * minDist) {
        return true;
      }
    }
    return false;
  }
  _pickDriftSpecies(x, z, composition, clumping, seed = 1) {
    const list = composition.species;
    if (clumping < 0.08) {
      let r = Math.random();
      let acc = 0;
      for (const s of list) {
        acc += s.weight;
        if (r <= acc) {
          return s.id;
        }
      }
      return list[list.length - 1].id;
    }
    const freq = 0.3 + (1 - clumping) * 0.42;
    let bestId = list[0].id;
    let bestVal = -1000000000;
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      const ox = i * 19.3 + seed * 7.1;
      const oz = i * 31.7 + seed * 11.3;
      const n = noise2D(x * freq + ox, z * freq + oz);
      const val = Math.log(Math.max(0.01, s.weight)) * 0.45 + n * (0.95 + clumping * 0.9) + Math.random() * (0.42 - clumping * 0.28);
      if (val > bestVal) {
        bestVal = val;
        bestId = s.id;
      }
    }
    return bestId;
  }
  createBed(points, composition, edgingId = "corten", densityMult = 1, clumping = 0.72, name = null) {
    const id = this.nextBedId++;
    const area2 = polygonArea(points);
    const perimeter = polygonPerimeter(points);
    const bed = {
      id: id,
      name: name || `${composition.name} Bed ${id}`,
      points: points.map(p => ({
        x: p.x,
        z: p.z
      })),
      compositionId: composition.id,
      edgingId: edgingId,
      densityMult: densityMult,
      clumping: clumping,
      seed: Math.floor(Math.random() * 1000),
      area: area2,
      perimeter: perimeter
    };
    this.beds.push(bed);
    this._populateBed(bed, composition);
    return bed;
  }
  _populateBed(bed, composition) {
    let minX = 1000000000;
    let maxX = -1000000000;
    let minZ = 1000000000;
    let maxZ = -1000000000;
    for (const p of bed.points) {
      if (p.x < minX) {
        minX = p.x;
      }
      if (p.x > maxX) {
        maxX = p.x;
      }
      if (p.z < minZ) {
        minZ = p.z;
      }
      if (p.z > maxZ) {
        maxZ = p.z;
      }
    }
    const targetPlants = Math.min(480, Math.max(16, Math.round(bed.area * composition.density * bed.densityMult)));
    const maxAttempts = targetPlants * 14;
    let placed = 0;
    const cxMean = Math.max(0.5, maxZ - minZ);
    const x = Math.max(1.2, Math.sqrt(bed.area / Math.PI));
    const czMean = composition.species.filter(minZ => {
      const maxZ = PLANT_MAP[minZ.id];
      return minZ.layer === "canopy" || maxZ && maxZ.matureHeight >= 2.8;
    });
    const anchors = composition.species.filter(s => {
      const v_ = PLANT_MAP[s.id];
      return !czMean.includes(s) && (s.layer === "structure" || s.layer === "shrub" || v_ && v_.matureHeight >= 1.15);
    });
    const p_ = composition.species.filter(b_ => !czMean.includes(b_) && !anchors.includes(b_));
    const anchorTarget = czMean.length > 0 ? Math.max(2, Math.round(targetPlants * 0.06)) : 0;
    for (let a = 0; a < anchorTarget * 18 && placed < anchorTarget; a++) {
      const rx = minX + Math.random() * (maxX - minX);
      const rz = minZ + Math.pow(Math.random(), 1.35) * cxMean * 0.68;
      if (!pointInPolygon(rx, rz, bed.points) || pm_(rx, rz, bed.points) < Math.min(1.15, x * 0.3)) {
        continue;
      }
      const S_ = czMean[Math.floor(Math.random() * czMean.length)];
      const M_ = PLANT_MAP[S_.id];
      if (!!M_ && !this._hasCollision(rx, rz, M_.radius, 0.78)) {
        this._addPlant(M_.id, rx, rz, bed.id);
        placed++;
      }
    }
    const rz = anchors.length > 0 ? Math.max(4, Math.round(targetPlants * 0.22)) : 0;
    let placed_2 = 0;
    for (let z = 0; z < rz * 14 && placed_2 < rz && placed < targetPlants; z++) {
      const x_i = minX + Math.random() * (maxX - minX);
      const z = minZ + Math.random() * cxMean;
      if (!pointInPolygon(x_i, z, bed.points) || pm_(x_i, z, bed.points) < Math.min(0.85, x * 0.2)) {
        continue;
      }
      const chosen = anchors[Math.floor(Math.random() * anchors.length)];
      const spec = PLANT_MAP[chosen.id];
      if (!!spec && !this._hasCollision(x_i, z, spec.radius, 0.62)) {
        this._addPlant(spec.id, x_i, z, bed.id);
        placed_2++;
        placed++;
      }
    }
    const y_ = p_.length > 0 ? {
      ...composition,
      species: p_
    } : composition;
    const x_ = anchors.length + p_.length > 0 ? {
      ...composition,
      species: [...anchors, ...p_]
    } : composition;
    for (let i = 0; i < maxAttempts && placed < targetPlants; i++) {
      const x_i = minX + Math.random() * (maxX - minX);
      const z = minZ + Math.random() * (maxZ - minZ);
      if (!pointInPolygon(x_i, z, bed.points)) {
        continue;
      }
      const spId = pm_(x_i, z, bed.points);
      const S_ = (z - minZ) / cxMean;
      const M_ = spId < Math.min(1.05, x * 0.28) || S_ > 0.72;
      const composition = M_ ? y_ : x_;
      const spId_2 = this._pickDriftSpecies(x_i, z, composition, bed.clumping, bed.seed);
      const spec = PLANT_MAP[spId_2];
      if (!spec || M_ && spec.matureHeight > 1.35) {
        continue;
      }
      const overlap = spec.category === "trees" ? 0.82 : spec.radius < 0.42 ? 0.44 : 0.54;
      if (!this._hasCollision(x_i, z, spec.radius, overlap)) {
        this._addPlant(spId_2, x_i, z, bed.id);
        placed++;
      }
    }
  }
  _addPlant(speciesId, x, z, bedId) {
    this.plants.push({
      id: this.nextPlantId++,
      speciesId: speciesId,
      x: x,
      z: z,
      rotY: Math.random() * Math.PI * 2,
      scale: 0.84 + Math.random() * 0.34,
      phase: Math.random(),
      hue: (Math.random() - 0.5) * 2,
      bedId: bedId
    });
  }
}
