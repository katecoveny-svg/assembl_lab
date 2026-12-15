// Kiwi Summer camera positions in model metres. Keep the approach inside the
// bush line when the deck changes, then frame the subject with the lens.
// Eye, focus point and vertical field of view are shared with the walk.
export function summerView(s,label,aspect){
  const {width:w,length:d,height:h=3.15,deck}=s
  const phone=aspect<1,fit=deck>=2.7
  const canopy=-.235*w,grill=-.435*w,kitchen=-.043*w
  const island=-Math.min(d-2.25,Math.max(5.15,d*.66))
  if(!fit&&label==='Joinery')label='Kitchen'
  if(!fit&&(label==='Terrace'||label==='Arrival'))label='Exterior'
  switch(label){
    case 'Arrival':
      return [[phone?1.82:2.82,2.44,deck+8.05],
        [canopy-(phone?.23:0),1.18,deck*.65],phone?63:42]
    case 'Terrace':
      return [[canopy-.29,1.56,deck+3.19],
        [canopy-.42,1.18,deck*.58],phone?65:44]
    case 'Joinery':
      return [[grill+.86,1.41,deck*.49+(phone?2.14:1.68)],
        [grill+.4,1.14,deck*.49],phone?87:49]
    case 'Kitchen':
      return [[kitchen-(phone?.59:1.16),1.465,island+(phone?3.28:3.64)],
        [kitchen+.08,1.16,island-.525],phone?66:42]
    case 'Doorway':
      return [[w*.049,1.54,-.3],[.35,.78,deck+.6],phone?76:56]
    case 'Shade':
      return [[w*.049,1.47,deck*.51],
        fit?[canopy-.32,1.36,deck*.61]:[-w*.17,.61,deck+3.25],phone?75:53]
    case 'Pool':
      return [[.62,1.29,deck+.65],[-.33,-.21,deck+3.84],phone?78:57]
    case 'Shelf':
      return [[-1.18,.52,deck+1.48],[-1.7,-.51,deck+3.26],phone?70:51]
    case 'Bloom':
      return [[-2.14,.81,deck+2.01],[-3.34,.56,deck+3.61],phone?61:42]
    case 'Exterior':
      return [[.6,2.5,deck+8.05],[w*.086,1.07,deck*.53],phone?61:52]
    case 'Living':
      return [[w*.043,1.235,-.41],[w*.19+.17,.945,-2.81],phone?73:52]
    case 'Inside':
      return [[-w*(phone?.267:.202),phone?1.38:1.26,phone?-.245:-.54],[-w*(phone?.366:.356),phone?.865:.96,-2.86],phone?80:51]
    case 'Outlook':
      return [[w*.19+.78,1.65,-4.04],[w*.05,1,-.09],phone?75:51]
    case 'Grove':
      return [[-4.1,3.4,deck+7.2],[1.1,1.22,deck*.56],phone?59:49]
    case 'Profile':
      // A low side-on view passes through the windbreak. Look over it.
      return [[-w*.5-7.9,Math.max(h+7.65,6.96+(w*.5-.1)*.56),deck+5.34],[0,h*.36,-d*.09],phone?72:44]
    case 'Plan':{
      const far=-d-.62,near=deck+5.91,z=(near+far)/2
      const span=Math.max((w+1.6)/aspect,near-far)
      const altitude=Math.min(41,h+.85+1.04*span)
      const fov=360/Math.PI*Math.atan2(.54*span,altitude-h-.85)
      return [[0,altitude,z+.01],[0,0,z],fov]
    }
  }
}
