import * as THREE from 'three';
import { createBird, type BirdHandle } from '@manu/engine/bird';
import { NZ_SPECIES } from '@manu/engine/nz/species';
import { createBranch, GRIP_X, PERCH_RANGE, perchFrames } from '@manu/engine/env/branch';
import { dressBranch } from '@manu/engine/nz/flora';
import { LM } from '@manu/engine/nz/shell';
// Perched birds from the lab's Manu engine (measured shells, shingled feathers, a mind that preens and sings).
export function perchedBird(kind: 'tui' | 'kereru' | 'piwakawaka', lengthM: number, lowQ: boolean, seed = 1) {
  const holder = new THREE.Group();
  const { group: branch } = createBranch();
  dressBranch(branch, 'pohutukawa');
  holder.add(branch);
  const sp = { ...NZ_SPECIES[kind], plumage: lowQ ? { density: 0.9, fuzzLayers: 1 } : { density: 0.66, fuzzLayers: 3 } } as any;
  const bird: BirdHandle = createBird({ species: sp, seed });
  bird.root.position.x = GRIP_X;
  try { (bird as any).layer('hop').home = GRIP_X; } catch { /* no hop layer */ }
  bird.setPerch(perchFrames(branch), PERCH_RANGE);
  holder.add(bird.root);
  holder.scale.setScalar(lengthM / LM);
  holder.traverse((o) => { (o as THREE.Mesh).castShadow = !lowQ; });
  return { holder, bird };
}
