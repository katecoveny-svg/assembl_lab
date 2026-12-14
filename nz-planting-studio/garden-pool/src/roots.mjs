import * as T from 'three'

// Bake a diffuse ground contact field once per edit. The bounds include
// every editable bed. The soft edge follows the year and the root position.
export function groundShade(items,age){
  const n=512,values=new Uint8Array(n*n).fill(255)
  const sizes={Mamaku:1.07,Hebe:.72,Harakeke:.87,'Harakeke purpureum':.87,'Carex testacea':.55,'Carex comans bronze':.53,'Marlborough rock daisy':.48,
    'Tī kōuka':.44,'Kōhūhū':.64,'Pōhutukawa':.72,'Italian cypress':.49,Bougainvillea:.8}
  for(const {x,z,type} of items){
    if(!sizes[type])continue
    const cx=n*(x/20+.5),cy=n*(z/20+.5),r=sizes[type]*n/20*(.38+.62*Math.sqrt(age/7))
    for(let u=Math.max(0,Math.floor(cx-r));u<=Math.min(n-1,cx+r);u++){
      for(let v=Math.max(0,Math.floor(cy-r));v<=Math.min(n-1,cy+r);v++){
        const weight=Math.max(0,1-((u-cx)**2+(v-cy)**2)/r**2)
        values[v*n+u]=Math.max(37,values[v*n+u]*(1-.82*weight**2))
      }
    }
  }
  const field=new T.DataTexture(values,n,n,T.RedFormat)
  field.magFilter=field.minFilter=T.LinearFilter
  field.needsUpdate=true
  return field
}
