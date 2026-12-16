// Original dimensioned studies in mm. MX-01 and LT-01 carry the source
// sheets and prices. Profiles, finishes and room placement are illustrative.
import * as T from 'three'
import {millimetreParts} from '../../../architecture/house/src/interior.mjs'
const mat=(color,roughness,metalness)=>new T.MeshStandardMaterial({color,roughness,metalness})
const {PI}=Math

// Code Interiors PT-32000, March 2026 drawing. The outlet is 188 mm in
// from the centre of the base, over the bowl rather than the stone.
export function gooseneck(add,x,z){
  const {place,block,cut,finish}=millimetreParts(add,x-.548,.935,z-.089,'mixer')
  const pvd=mat(0xcfaa6f,.33,.82),joint=mat(0x302722,.61,.12)
  // Escutcheon Ø50, body Ø42 and spout Ø24.
  place(cut([[0,0],[24,0],[24,1.4],[0,1.4]],32),joint)
  place(cut([[0,1],[24.6,1],[25,1.4],[25,4.1],[24.5,4.8],[21.4,4.8],
    [21,5.2],[21,86.8],[20.5,87.3],[18.9,87.3],[18.9,88.6],
    [21,89],[21,94],[20.5,94.5],[13,94.5],[12,95],[0,95]],40),pvd)
  // A tangent return through the 352 mm crest, rolling into a 15° nozzle.
  // Two cubic arcs keep both the crown and the outlet at exact stations.
  const v=(x,y)=>new T.Vector3(x,y,0)
  const a=PI/12,tx=Math.sin(a),ty=-Math.cos(a)
  const tube=new T.CurvePath()
  tube.add(new T.LineCurve3(v(0,94),v(0,253)))
  tube.add(new T.CubicBezierCurve3(v(0,253),v(0,301),v(37,340),v(87,340)))
  const throat=v(188-23*tx,247-23*ty)
  tube.add(new T.CubicBezierCurve3(v(87,340),v(138,340),v(throat.x-42*tx,throat.y-42*ty),throat))
  // Sample each bend separately so the peak cannot fall between divisions.
  for(const [i,path] of tube.curves.entries()){
    place(new T.TubeGeometry(path,i?16:1,12,20),pvd)
  }
  // The centre of the nozzle face is 247 mm above the stone.
  const nose=(mesh,m)=>place(mesh.rotateZ(a),m,188,247)
  nose(cut([[10,0],[11.8,0],[12.2,.6],[12.2,9],[11.6,9.5],[11.6,11],
    [12.2,11.5],[12.2,22],[12,23],[0,23]],32),pvd)
  nose(cut([[0,1],[10,1],[10,4],[0,4]],24),joint)
  for(const r of [2.5,5,7.5])nose(new T.TorusGeometry(r,.26,4,20).rotateX(PI/2).translate(0,.9,0),pvd)
  // Side spindle, reveal and slim lever. 64 mm overall depth from the
  // far side of the Ø42 body, with a 145 mm high grip.
  const spindle=(profile,m)=>place(cut(profile,28).rotateX(PI/2),m,0,49)
  spindle([[0,10],[15,10],[16,13],[16,23],[15,24],[14,24],[14,29],[0,29]],pvd)
  spindle([[0,23],[14.5,23],[14.5,27],[0,27]],joint)
  spindle([[0,26],[15,26],[16,27],[16,40],[15,41],[0,41]],pvd)
  block(pvd,0,102,39,9,86,8,2.3)
  finish()
}

// CLA STRAND1 and STRAND2 share a Ø400 × 295 mm envelope. Change the
// powder coat on one merged set. The Ø110 × 25 mm roses sit flush at the
// room's 2953 mm ceiling. Cable length is fitted to this island.
export function strand(add,x,z,globe){
  const {place,cut,finish}=millimetreParts(add,x,0,z,'pendant')
  const coat=mat(0x29272a,.44,.13),oak=mat(0xab7750,.55,0),flex=mat(0x272528,.69,.04)
  const rim=1860,top=rim+295,ceiling=2953,rose=ceiling-25
  // A rolled edge ties together the meridians of the open wire cage.
  const path=new T.CubicBezierCurve3(new T.Vector3(22,199,0),new T.Vector3(129,193,0),
    new T.Vector3(198.5,108,0),new T.Vector3(198.5,2,0))
  const wire=new T.TubeGeometry(path,10,1.45,5)
  for(const dx of [-775,0,775]){
    place(cut([[0,0],[54,0],[55,1],[55,25],[0,25]],32),coat,dx,rose)
    place(cut([[0,-13],[6,-13],[7,-12],[7,1],[0,1]],16),coat,dx,rose)
    place(new T.CylinderGeometry(2.5,2.5,rose-top,8),flex,dx,(rose+top)/2)
    place(cut([[0,196],[23,196],[24,198],[24,204],[19,214],[18,290],[16,295],[0,295]],32),oak,dx,rim)
    place(cut([[0,147],[17,147],[18,149],[18,182],[24,183],[24,196],[0,196]],24),coat,dx,rim)
    place(cut([[0,65],[12,67],[21,74],[28,85],[30,97],[29,105],[24,118],[13,133],
      [12,140],[12,149],[0,149]],24),globe,dx,rim)
    place(new T.TorusGeometry(198,2,8,64).rotateX(PI/2),coat,dx,rim+2)
    for(let n=0;n<28;n++)place(new T.BufferGeometry().copy(wire).rotateY(2*PI*n/28),coat,dx,rim)
  }
  wire.dispose()
  finish()
  return coat
}
