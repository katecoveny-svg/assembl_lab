import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

const {sin,cos}=Math
// One bentwood stool: tapered, splayed legs, stretchers, turned seat base and
// steam-bent wraparound back with a soft wool seat. Every part is added
// through add() (so it lands in root) and the whole stool turns about (X, Z).
// Shared by the Coastal House kitchen and the assembl homepage interior.
export function bentwoodStool({root,room,add,rod,smoke,bronze,veneer,pitch,seatFabric},X,Z,turn){
  const disk=(X,Y,Z,r,b,mat)=>add(new T.CylinderGeometry(r,r,b,48),mat,X,Y,Z)
  const lathe=(X,Y,Z,points,mat)=>add(new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),64),mat,X,Y,Z)
  const start=root.children.length
  room.shade(X,0,Z,1.23,1.09,.65)
  for(const side of [-1,1])for(const end of [-1,1]){
    const foot=new T.Vector3(X+.19*side,.008,Z+.185*end)
    const peak=new T.Vector3(X+.137*side,.6,Z+.131*end)
    const vector=peak.clone().sub(foot)
    const leg=add(new T.CylinderGeometry(.021,.013,vector.length(),18),smoke,...foot.clone().lerp(peak,.5).toArray())
    leg.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),vector.normalize())
    disk(foot.x,.007,foot.z,.014,.014,bronze)
    room.shade(foot.x,0,foot.z,.11,.097,.6)
  }
  for(const side of [-1,1]){
    rod([X+.17*side,.223,Z-.165],[X+.17*side,.223,Z+.165],.009,smoke)
    rod([X-.17,.223,Z+.165*side],[X+.17,.223,Z+.165*side],.009,bronze)
    room.line([[X+.14*side,.572,Z+.131],[X+.172*side,.7,Z+.15],[X+.19*side,.825,Z+.136]],.012,smoke)
  }
  lathe(X,.575,Z,[[0,0],[.156,0],[.199,.012],[.209,.026],[.214,.043],[.211,.048],[0,.048]],smoke)
  room.turn(X,.617,Z,[[.168,0],[.208,.009],[.213,.032],[.196,.054],[.152,.061],[.035,.066],[0,.066]],seatFabric)
  const arc=new RoundedBoxGeometry(.544,.117,.026,6,.011)
  const p=arc.attributes.position,uv=arc.attributes.uv
  for(let j=0;j<p.count;j++){
    const a=p.getX(j)/.225,y=p.getY(j),r=.225+p.getZ(j)+y*.082
    uv.setXY(j,.34+a*.225/pitch,.59+y/pitch)
    p.setXYZ(j,sin(a)*r,y-.039*a*a,cos(a)*r)
  }
  arc.computeVertexNormals()
  add(arc,veneer,X,.85,Z)
  const pivot=new T.Vector3(X,0,Z),up=new T.Vector3(0,1,0)
  for(const obj of root.children.slice(start)){
    obj.position.sub(pivot).applyAxisAngle(up,turn).add(pivot)
    obj.rotateOnWorldAxis(up,turn)
  }
}
