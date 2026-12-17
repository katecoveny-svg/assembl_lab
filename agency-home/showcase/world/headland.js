// Temperate scrub along the sheltered side of the inlet. Metres, y-up.
// A few fork and leaf patterns form hundreds of small crowns.
// Only the leaflets use coverage. Trunks, branching fans and their facing all
// stay fixed in the world as the camera moves. There are no camera sprites.
import * as THREE from '/pavilion/vendor/three.webgpu.min.js';

const stream = seed => () => ((seed = Math.imul(1664525, seed) + 1013904223 | 0) >>> 0) / 4294967296;
const clamp = x => Math.max(0,Math.min(1,x));
const ease = (lo,hi,x) => { const t=clamp((x-lo)/(hi-lo)); return t*t*(3-2*t); };

// Concentrate mesh rows at the two water edges. Both ground meshes must
// share every sample on the join. The top of the submerged bed is unbroken.
export const bankColumns = low => low ? 102 : 210;
export function bankX(u) {
  const v=Math.abs(u);
  return Math.sign(u)*(v < .73 ? 37*v-15*v*v :
    19.0165 + (v-.73)*(15.1+1329.307270233196*(v-.73)));
}

// A 512px monochrome atlas generated once. The 3D fan is 0.6–1.5 m across
// at the water’s edge. Leaflets form clusters on twigs, with larger blades
// on the broadleaf sprays and fine tufts on the salt-pruned kānuka.
function sprays() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const c=canvas.getContext('2d'), r=stream(477);
  const gray=t=>'rgb('+t+','+t+','+t+')';
  for(let k=0;k<4;k++){
    c.save();
    c.translate((k%2)*256,Math.floor(k/2)*256);
    c.beginPath(); c.rect(2,2,252,252); c.clip();
    // A live rachis from the attachment through every tuft. The length
    // and curved shoulder differ between fine leaders and the broad sprays.
    const fork=(x,y,fx,fy,w,shade)=>{
      c.lineCap='round'; c.lineWidth=w; c.strokeStyle=gray(shade);
      c.beginPath();c.moveTo(x,y);
      c.quadraticCurveTo(x*.67+fx*.33,y*.42+fy*.58,fx,fy);c.stroke();
    };
    fork(128,255,128,182,7,68);
    for(let b=0;b<15;b++){
      const a=b*2.39996+k*.47, scale=.45+r()*.49;
      const x=128+Math.sin(a)*(k===1?74:95)*scale;
      const y=108+Math.cos(a)*(k===2?62:84)*scale;
      fork(128,220,x,y,2+r()*2.4,64);
      // Individual twigs have a dark belly and catch stronger light on the
      // outside. Group their leaflets by value to keep canvas setup small.
      for(let j=0;j<4;j++){
        const tx=x+(r()-.5)*39,ty=y+(r()-.5)*35;
        fork(x,y,tx,ty,1.7,90);
        const values=Array.from({length:5},()=>new Path2D());
        const light=86+64*r()+42*(1-ty/250);
        const width=14+r()*25, inclination=(r()-.5)*.86;
        for(let i=0;i<45;i++){
          const dir=6.28319*r(),rad=Math.sqrt(r());
          const dx=Math.sin(dir)*rad,dy=Math.cos(dir)*rad;
          const u=tx+width*dx, v=ty+width*(dy*.72+dx*inclination);
          const size=(k===1?1.55:1.97)+r()*3.55;
          const m=values[Math.max(0,Math.min(4,Math.floor(1.4-1.7*dy+r()*2.1)))];
          m.moveTo(u,v);
          m.ellipse(u,v,size*(.29+.36*r()),size,.8*dx+(r()-.5)*2.1,0,6.28319);
        }
        for(let h=0;h<5;h++){
          c.fillStyle=gray(Math.round(Math.min(255,light-66+h*35)));
          c.fill(values[h]);
        }
      }
    }
    c.restore();
  }
  c.fillStyle='#fff'; c.fillRect(0,0,9,9);
  const atlas=new THREE.CanvasTexture(canvas);
  atlas.name='Inlet · coastal sprays';
  atlas.colorSpace=THREE.NoColorSpace;
  return atlas;
}

function crowns(rig) {
  const { Fn,attribute,texture,uv,vec3,dot,normalize,positionWorld,cameraPosition,
    smoothstep,mix,clamp,length }=THREE.TSL;
  const tex=texture(sprays(),uv()), tint=attribute('tint','vec4').rgb, facing=attribute('normal','vec3');
  const mat=new THREE.MeshBasicNodeMaterial({side:THREE.DoubleSide});
  mat.name='Kānuka · broadleaf · understorey';
  mat.alphaTest=.32;
  mat.alphaToCoverage=true;
  mat.opacityNode=tex.a;
  mat.colorNode=Fn(()=>{
    const u=rig.u, n=normalize(facing);
    const key=smoothstep(-.25,.88,dot(n,u.sunDir));
    const shift=clamp(n.y.mul(.56).add(.48),0,1);
    // The centre of each spray sees mostly cool skylight. Pale leaf tips
    // catch the grazing sun on the outer, windward side of the canopy.
    const room=mix(vec3(.14,.18,.22),vec3(.63,.74,.83),shift);
    const edge=smoothstep(.58,.95,tex.r).mul(shift);
    const lit=room.add(u.sunCol.mul(key.mul(1.12).add(edge.mul(.32))));
    const foliage=tint.mul(tex.r.mul(1.18)).mul(lit).mul(u.day.mul(.88).add(.12));
    // Cool the distant ridge but leave the near trunks dark.
    const air=smoothstep(9,54,length(cameraPosition.sub(positionWorld))).mul(.116);
    return mix(foliage,u.haze.mul(.64),air);
  })();
  return mat;
}

// Use a triangular interpolation of the geometry just built. Close trees are
// planted into faces of the displayed mesh, including the reduced phone grid.
function groundAt(geom,x,z,nx) {
  const p=geom.attributes.position, stride=nx+1;
  const row=Math.min(p.count/stride-2,Math.max(0,Math.floor((z-p.getZ(0))/(p.getZ(p.count-1)-p.getZ(0))*(p.count/stride-1))));
  let i=0,j=nx;
  while(i+1<j){const k=(i+j)>>1;if(p.getX(k)<x)i=k;else j=k;}
  const a=i+row*stride, b=a+stride;
  const s=clamp((x-p.getX(a))/(p.getX(a+1)-p.getX(a))),t=clamp((z-p.getZ(a))/(p.getZ(b)-p.getZ(a)));
  return s+t<=1 ? p.getY(a)*(1-s-t)+p.getY(a+1)*s+p.getY(b)*t :
    p.getY(b+1)*(s+t-1)+p.getY(a+1)*(1-t)+p.getY(b)*(1-s);
}

// Bedding planes dip down to the channel. Their landward lips and all
// lower faces are cut into the sampled triangular bed, including on phones.
function reefs(group,low,stone,sample) {
  const p=[],random=stream(21047),v=()=>random()-.5;
  const face=(a,b,c,d)=>{
    p.push(...a,...b,...c,...a,...c,...d);
  };
  let count=0,minBite=10;
  for(const side of [-1,1]){
    // Find the actual contact at this tide instead of a nominal channel width.
    function contour(z,height){
      let a=7,b=17;
      for(let i=0;i<10;i++){
        const x=(a+b)*.5;
        if(sample(x*side,z)<height)a=x;else b=x;
      }
      return (a+b)*.5;
    }
    for(let z=36.15+random();z<67.8;z+=2.1+random()*2.9){
      // Close-packed strata on projecting noses. Leave the occasional
      // softer cove open to shingle and small foreground rocks.
      const nose=.5+.5*Math.sin(.58*z+side*2.1);
      const length=2.5+random()*2.26, layers=(low?3:4)+Math.round(2*nose);
      const skew=.31*Math.sin(.26*z+side*2.6)+v()*.21;
      const toe=contour(z,-.49);
      const shoulder=sample(side*(toe+3.58),z);
      const rise=Math.min(1.68+.52*nose,Math.max(.69,shoulder+.12));
      for(let layer=0;layer<layers;layer++){
        const fraction=layer/layers, h=-.51+fraction*rise+v()*.095;
        const axis=z+layer*skew*.64+v()*.34,radius=length*(.82+v()*.32-.2*fraction);
        const mid=contour(axis,h);
        if(mid>=16.92||Math.abs(mid-toe)>3.64)continue;
        const depth=(.92+nose*.28+v()*.27)*(1-fraction*.33);
        const steps=[[-.58,-.22],[-.38,-.87],[-.19,-1.02],[.06,-.89],[.21,-1.04],[.38,-.85],[.53,-.29],[.35,.65],[-.49,.57]];
        const lowRim=[],seam=[],rim=[],top=[];
        for(const [along,out] of steps){
          const tz=axis+along*radius+v()*.16;
          const ax=mid+out*depth+along*skew+v()*.09;
          const level=h+.233+along*skew*.93+out*.112+v()*.081;
          const foot=(ax-out*.046)*side, bed=sample(foot,tz);
          const buried=Math.min(bed-.11,level-.42);
          minBite=Math.min(minBite,bed-buried);
          // Differential erosion undercuts the leading lip. Every
          // fracture still meets the underlying triangulated shore.
          lowRim.push([foot,buried,tz]);
          seam.push([(ax-out*(.09+random()*.1))*side,level-.29+v()*.057,tz+v()*.055]);
          rim.push([ax*side,level-.09,tz]);
          top.push([(ax-out*.083)*side,level,tz-along*.11]);
        }
        if(side===-1){lowRim.reverse();seam.reverse();rim.reverse();top.reverse();}
        const cap=[mid*side,h+.266,axis];
        // Positive y faces the sky on both banks. Keep individual bedding
        // edges sharp, so a sun graze catches each break in the wet rock.
        for(let i=0;i<rim.length;i++){
          const j=(i+1)%rim.length;
          face(lowRim[i],lowRim[j],seam[j],seam[i]);
          face(seam[i],seam[j],rim[j],rim[i]);
          face(rim[i],rim[j],top[j],top[i]);
          p.push(...top[i],...top[j],...cap);
        }
        count++;
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  geo.computeVertexNormals();geo.computeBoundingSphere();
  const mesh=new THREE.Mesh(geo,stone);
  mesh.name='headland-bedding';
  mesh.receiveShadow=true;
  mesh.userData.land={blocks:count,minBite};
  group.add(mesh);
}

export function plantBanks(group,rig,low,ground,boundary,stone) {
  const material=crowns(rig), nx=bankColumns(low);
  // Olive coastal scrub, grey mānuka tips, darker broadleaf, pale new growth.
  const palette=[0x334031,0x354837,0x474938,0x525e39,0x5e6e4e,0x26382f,0x3f5033,0x5e6339].map(x=>new THREE.Color(x));
  const bark=new THREE.Color(0x352f29);
  const sample=(x,z)=>groundAt(z>=41?boundary:ground,x,z,nx);
  reefs(group,low,stone,sample);
  for(const side of [-1,1]){
    const r=stream(side===1?2731:5276);
    const pos=[],cols=[],norm=[],uv=[],ix=[];
    let rooted=0,minEmbed=10;
    function quad(x,y,z,dx,dy,dz,width,nx,ny,nz,tint,f,cell,slant=0) {
      const k=pos.length/3, len=Math.hypot(dx,dz)||1,rx=dz/len*width*.5,rz=-dx/len*width*.5;
      const d=cell<0?.48:.95, sy=slant*width;
      pos.push(x-rx,y-sy,z-rz,x+rx,y+sy,z+rz,x+dx+rx*d,y+dy+sy,z+dz+rz*d,x+dx-rx*d,y+dy-sy,z+dz-rz*d);
      if(cell<0)uv.push(.008,.992,.008,.992,.008,.992,.008,.992);
      else {
        const a=(cell%2)*.5+.006, b=.506-Math.floor(cell/2)*.5;
        uv.push(a,b,a+.488,b,a+.488,b+.488,a,b+.488);
      }
      for(let i=0;i<4;i++){
        const q=(i<2?.33:1.02)*f;
        cols.push(Math.round(tint.r*q*255),Math.round(tint.g*q*255),Math.round(tint.b*q*255),255);norm.push(nx,ny+(i<2?-.35:.26),nz);
      }
      ix.push(k,k+1,k+2,k,k+2,k+3);
    }
    function tree(ax,z,h,spread,near) {
      const x=side*ax,y=sample(x,z);
      if(y<.08||z>71||z<12.6||ax<10.4)return;
      const base=y-.12-h*.09, cell=(r()*4)|0, colour=palette[(r()*palette.length)|0];
      const lean=(.3+r()*.23)*-side, ty=h*(.105+.164*r()), tx=lean*ty, tz=(r()-.5)*ty;
      const count=near ? (low?5:8) : (low?4:5);
      const radius=spread*(.62+r()*.39), flux=.64+r()*.56;
      const angle=r()*6.28;
      quad(x,base,z,tx,ty-base+y,tz,h*.055,0,.3,1,bark,.47,-1);
      rooted++;minEmbed=Math.min(minEmbed,y-base);
      for(let b=0;b<count;b++){
        const a=angle+b*2.39996+r()*.6,lobe=.26+.65*Math.sqrt(r());
        const u=Math.sin(a), v=Math.cos(a);
        const dx=(u*lobe+lean*.33)*radius,dz=v*lobe*radius,dy=h*(.47+.31*r()-.39*lobe);
        const bx=x+tx,by=y+ty,bz=z+tz;
        quad(bx,by,bz,dx,dy,dz,h*.029,u,.35,v,bark,.45,-1);
        const leaf= r()<.17?palette[(r()*palette.length)|0]:colour;
        // Stagger the tips and wrap each fan across the crown. This breaks
        // straight rows and gives overlapping shoots a dark, grounded heart.
        const n=near?(low?3:4):3;
        for(let j=0;j<n;j++){
          const az=a+j*2.4, ca=Math.sin(az),sa=Math.cos(az);
          const reach=radius*(.37+.39*r()), height=h*(.28+.27*r())*(j===1?1.18:1);
          quad(bx+dx*.74,by+dy*.74,bz+dz*.74,ca*reach+lean*.14, height,sa*reach,
            radius*(.87+.56*r()),u*.59+ca*.29,.35+.4*r(),v*.59+sa*.29,
            leaf,flux*(.64+.68*r()),j===0?cell:(r()*4)|0,(r()-.5)*.49);
        }
      }
    }
    // Eroded low scrub folds around each point. Taller groves occur in
    // hollows and taper off on the exposed ridge. No trees in the paint beds.
    for(let z=14;z<70;z+=low?2.3:1.72){
      const tz=z+r()*1.7, start=tz<27?13.75:10.53;
      for(let ax=start;ax<39;){
        const near=ax<19.3;
        const x=ax+r()*(near?1.25:2.8), zz=tz+(r()-.5)*(near?2.1:4.5);
        const outcrop=Math.sin(x*.87+zz*.37+side)*.48+Math.sin(x*.31-zz*.54)*.52;
        const grow=ease(.09,2.75,sample(x*side,zz));
        const h=(.78+3.20*grow)*(.65+r()*.63)*(.88+.24*outcrop);
        if((near||r()>.13)&&zz>13&&zz<=70&&grow>.015)
          tree(x,zz,h,Math.max(.67,h*(near?.59:.79)),near);
        ax+=(near?1.57:3.35)*(low?1.26:1)+r()*.68;
      }
    }
    // Lower tier of wiry salt-tolerant scrub under the old trunks.
    // Start each tuft below the actual face; keep the sand and path clear.
    for(let i=0;i<(low?175:383);i++){
      const z=30+39*r(),ax=10.35+Math.pow(r(),1.24)*6.3,x=ax*side,y=sample(x,z);
      if(y<-.28||y>3.6||Math.sin(z*.67+ax*.34)>r()*1.7)continue;
      const h=(.57+.7*r())*(.72+.52*ease(-.22,1.6,y)),a=6.28*r(),base=y-.156;
      const tint=palette[(r()*palette.length)|0];
      for(let j=0;j<(low?3:4);j++){
        const v=Math.cos(a+j*2.4),u=Math.sin(a+j*2.4);
        quad(x,base,z,h*(v*.54-.26*side),h*(.6+.61*r()),h*u*.57,
          h*(.87+.33*r()),v,.62,u,tint,.68+r()*.32,(r()*4)|0,(r()-.5)*.39);
      }
      rooted++;minEmbed=Math.min(minEmbed,y-base);
    }
    const g=new THREE.BufferGeometry();
    const attr=(name,a,n=3)=>g.setAttribute(name,new THREE.Float32BufferAttribute(a,n));
    attr('position',pos);attr('normal',norm);
    g.setAttribute('tint',new THREE.Uint8BufferAttribute(cols,4,true));
    g.setAttribute('uv',new THREE.Uint16BufferAttribute(uv.map(u=>Math.round(u*65535)),2,true));
    g.setIndex(ix);g.computeBoundingSphere();
    const mesh=new THREE.Mesh(g,material);
    mesh.name='headland-'+(side===1?'east':'west');
    mesh.userData.land={rooted,minEmbed};
    group.add(mesh);
  }
}
