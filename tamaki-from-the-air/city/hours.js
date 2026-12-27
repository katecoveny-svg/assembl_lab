// What the light does for every height of the sun, in degrees: which two skies the page is between, how bright they are, and what is left of the sun
// after its way in through the air. (As on the beach in Waitematā tides, with the golden sky kept for longer.) No page code here, so it can be checked by itself.
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
// [height of the sun, light from the whole sky on the flat, what the sky picture is multiplied by]
const STEPS=[[-18,.10,[.050,.092,.225]],[-12,.115,[.050,.118,.285]],[-8,.18,[.170,.285,.520]],[-5,.29,[.60,.65,.78]],[-2.5,.42,[1.02,.95,.93]],[1,.48,[1.05,1,.97]],[5,.48,[1,1,1]],[12,.46,[1,1,1]],[25,.47,[1,1,1]],[50,.48,[1,1,1]],[90,.48,[1,1,1]]]
export function hour(alt){
 let i=0;while(i<STEPS.length-2&&alt>STEPS[i+1][0])i++
 const a=STEPS[i],b=STEPS[i+1],t=clamp((alt-a[0])/(b[0]-a[0])),up=lerp(a[1],b[1],t),tint=a[2].map((x,k)=>lerp(x,b[2][k],t))
 const h=Math.max(alt,-.6),m=1/(Math.sin(Math.max(h,.02)*Math.PI/180)+.50572*(h+6.07995)**-1.6364),thin=[.050,.105,.230].map((r,k)=>Math.exp(-(r+[.045,.055,.070][k])*Math.min(m,26)))
 // The eye opens as the sun goes down, so the sun never fades as fast as the air alone would make it
 const open=lerp(1.32,3.7,smooth(44,4,alt)),sun=thin.map(x=>x*open*smooth(-1.1,1.6,alt)*1.05)
 const sky=alt>=14?{a:'gold',b:'day',t:smooth(20,34,alt)}:{a:'dusk',b:'gold',t:Math.max(.24,smooth(-3,3.2,alt),smooth(-6.5,-11.5,alt))}
 return {...sky,up,tint,sun,night:smooth(6,-7,alt),low:smooth(18,2,alt)}
}
export const toward=(alt,az)=>{const a=alt*Math.PI/180,z=az*Math.PI/180;return [Math.sin(z)*Math.cos(a),Math.sin(a),-Math.cos(z)*Math.cos(a)]}
