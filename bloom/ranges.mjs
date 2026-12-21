// The lake is level in world space. Each ridge has a separate depth profile,
// so walking across the bank changes the sight line along both valley walls.
// Contours in source pixels, measured on alpine.jpg (1942 x 809).
const gold=[161,191,201,261,374,453,492,441,370,319,271,203,177]
const forest=[251,325,379,411,439,481,522,519,470,432,409,350,298]
const {sin,cos,abs,min,max}=Math
function contour(heights,u){
 const v=u*(heights.length-1),i=min(Math.floor(v),heights.length-2)
 return heights[i]+(heights[i+1]-heights[i])*(v-i)
}
export function ranges(T,scene,image,wind,compact){
 const coord=[],uv=[],index=[]
 const steps=compact?176:256
 const level=-.62
 image.wrapS=T.MirroredRepeatWrapping
 for(let i=0;i<=steps;i++){
   const a=(i/steps-.5)*5.28
   const u=.54+a/(2.18+.76*max(0,abs(a)-.73))
   const s=1-abs(1-abs(u))
   const summit=139+16*cos(a*11)+7*sin(a*24)
   const ridge=78+11*sin(a*8)-7*cos(a*5)
   const shore=42+3*cos(a*7.3)+1.6*sin(a*18)+.33*cos(a*69)
   const g=contour(gold,s),f=contour(forest,s)
   // Weight by radius to keep the mapping continuous between steep slopes.
   const X=sin(a),Z=-cos(a),start=coord.length/3
   function ring(p,r,y=level+r*(558-p)*.00061){
     coord.push(X*r,y,3.5+Z*r)
     uv.push(u*r,(1-p/809)*r,r)
   }
   ring(-1090,184)
   ring(0,184)
   ring(126,summit+9)
   // In the valley, leave the ice fields high above the near slopes.
   ring(min(216,g-14),summit)
   ring(g-6,ridge+20)
   ring(g+6,ridge)
   ring((g+f)*.5,ridge*.89)
   ring(f,ridge*.80)
   ring(f+.48*(558-f),shore+9)
   ring(547,shore+2,level+.0069*shore)
   ring(558,shore,level)
   for(const t of [.84,.64,.46,.32,.19,0]){
     const r=4+(shore-4)*t
     ring(558+251*(1-t)*12/r,r,level)
   }
   const count=coord.length/3-start
   if(i)for(let j=start;j<start+count-1;j++){
     index.push(j-count,j,j+1,j-count,j+1,j-count+1)
   }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(coord,3))
 geo.setAttribute('mapPoint',new T.Float32BufferAttribute(uv,3))
 geo.setIndex(index)
 const day={value:0}
 const material=new T.ShaderMaterial({
   side:T.DoubleSide,uniforms:{alpine:{value:image},seconds:wind,hour:day},
   vertexShader:`attribute vec3 mapPoint;
     varying vec3 coord;
     varying vec3 world;
     void main(){
       coord=mapPoint;world=position;
       gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
     }`,
   fragmentShader:`uniform sampler2D alpine;
     uniform float seconds,hour;
     varying vec3 coord;
     varying vec3 world;
     void main(){
       vec3 d=world-cameraPosition;
       vec3 sight=normalize(d);
       vec2 atlas=coord.xy/coord.z;
       vec2 st=atlas;
       float lake=1.-step(.31025,atlas.y);
       float extent=length(d.xz);
       float glitter=0.;
       if(lake>.5){
         // Fine broken reflections grow narrower with distance. Keep the
         // physical shoreline pinned even as the wind crosses the water.
         vec2 p=world.xz;
         float wave=sin(p.y*46.+seconds*2.5+3.*sin(p.x*5.+p.y));
         wave+=.6*sin(p.y*23.-seconds*1.6+6.*sin(p.x*3.+.21*seconds));
         st+=vec2(.0018,-.007)*wave*smoothstep(0.,.06,.31025-st.y);
         glitter=smoothstep(1.16,1.59,wave)*smoothstep(.48,.98,1.-abs(sight.x-.35));
       }
       // Keep colour continuous above the upper edge of the photographed sky.
       float cap=smoothstep(.88,1.17,st.y);
       st.y=clamp(st.y,.002,.998);
       vec3 c=texture2D(alpine,st).rgb;
       float l=dot(c,vec3(.2126,.7152,.0722));
       float sky=smoothstep(.18,.36,sight.y);
       c=mix(vec3(l),c,.72-.18*sky-.14*lake)*vec3(1.12,1.,.83);
       c=mix(c,vec3(.19,.38,.60),cap);
       float depth=smoothstep(29.,147.,extent);
       float valley=1.-smoothstep(.017,.139,abs(sight.y-.078));
       float mist=depth*(.132+.29*valley)+.074+.022*lake;
       c=mix(c,vec3(.54,.62,.69),mist);
       c+=vec3(1.,.84,.53)*(.085*glitter+.18*pow(max(0.,dot(sight,vec3(.71,.49,-.505))),6.));
       if(hour>.5)c*=hour<1.5?vec3(.95,.67,.46):vec3(.102,.156,.238);
       gl_FragColor=vec4(c,1.);
       #include <colorspace_fragment>
     }`
 })
 const range=new T.Mesh(geo,material)
 range.renderOrder=9
 range.name='Southern Alps'
 scene.add(range)
 return day
}
