// What the light is doing for every height of the sun, in degrees: which two skies the page is between, how bright they are, and what is
// left of the sun after its way in through the air. No page code in here, so it can be checked by itself.
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
// [height of the sun, light from the whole sky on the flat, what the sky picture is multiplied by, how bright the picture as a whole is]
const STEPS=[[-18,.085,[.050,.092,.225],1],[-12,.10,[.072,.125,.285],1],[-8,.165,[.25,.31,.52],1],[-5,.27,[.70,.67,.76],1],[-2.5,.38,[1.02,.95,.93],1],[1,.42,[1.05,1,.97],1],[5,.38,[1,1,1],1],[12,.32,[1,1,1],1],[25,.26,[1,1,1],1],[50,.24,[1,1,1],1],[90,.24,[1,1,1],1]]
export function hour(alt){
 let i=0;while(i<STEPS.length-2&&alt>STEPS[i+1][0])i++
 const a=STEPS[i],b=STEPS[i+1],t=clamp((alt-a[0])/(b[0]-a[0])),up=lerp(a[1],b[1],t),tint=a[2].map((x,k)=>lerp(x,b[2][k],t))
 // Kasten and Young's air mass, with light thinned by the air itself and a little sea haze
 const h=Math.max(alt,-.6),m=1/(Math.sin(Math.max(h,.02)*Math.PI/180)+.50572*(h+6.07995)**-1.6364),thin=[.050,.105,.230].map((r,k)=>Math.exp(-(r+[.045,.055,.070][k])*Math.min(m,26)))
 // The eye opens as the sun goes down, so the sun never fades as fast as the air alone would make it
 const open=lerp(1.05,3.6,smooth(34,3,alt)),sun=thin.map(x=>x*open*smooth(-1.1,1.6,alt)*1.02)
 const sky=alt>=10?{a:'gold',b:'day',t:smooth(10,21,alt)}:{a:'dusk',b:'gold',t:Math.max(.24,smooth(-3,3.2,alt),smooth(-6.5,-11.5,alt))}
 return {...sky,up,tint,sun,night:smooth(-5.5,-12,alt),low:smooth(16,2,alt)}
}
export const toward=(alt,az,bearing=50)=>{const a=alt*Math.PI/180,z=(az-bearing)*Math.PI/180;return [Math.sin(z)*Math.cos(a),Math.sin(a),-Math.cos(z)*Math.cos(a)]}
