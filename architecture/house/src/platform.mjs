// Indicative plan inferred from the photographs. Metres from the gable.
export const pathWidth=1.2
export const pathLength=1.68
export function spanAt(width,depth,z){
  return width-(width-pathWidth)*Math.min(1,z/depth)
}
export function platform(width,depth){
  const end=depth+pathLength
  return [[-width/2,0],[width/2,0],[pathWidth/2,depth],[pathWidth/2,end],[-pathWidth/2,end],[-pathWidth/2,depth]]
}
export function platformArea(width,depth){
  return (width+pathWidth)*depth/2+pathWidth*pathLength
}
