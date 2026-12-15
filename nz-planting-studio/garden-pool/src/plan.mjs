import {outline,species,courses,endDeck} from './model.mjs'
import {timber,areaUnder} from './strokes.mjs'
import {mosaic} from './book.mjs'
import {random} from '../../../shared/garden/random.mjs'

// A ground-plane editor when hardware graphics aren't available.
export function plan(canvas){
  const ctx=canvas.getContext('2d')
  let state,scale,ox,oy,mode='Garden'
  function draw(){
    if(!state)return
    const s=state,w=canvas.clientWidth,h=canvas.clientHeight
    const ratio=Math.min(devicePixelRatio,2)
    canvas.width=w*ratio
    canvas.height=h*ratio
    scale=Math.min(w/17,h/17)*(mode==='Pool'?1.65:mode==='Deck'?1.42:mode==='Plan'?.87:1)
    ox=w/2-(mode==='Pool'?s.x*scale:0)
    oy=h/2+(mode==='Deck'?4:mode==='Pool'?-s.z:1.5)*scale
    ctx.setTransform(ratio*scale,0,0,ratio*scale,ratio*ox,ratio*oy)
    const c=ctx,rand=random(51)
    function rect(color,...a){c.fillStyle=color;c.fillRect(...a)}
    function oval(color,x,y,r,b=r,angle=0){
      c.fillStyle=color
      c.beginPath();c.ellipse(x,y,r,b,angle,0,Math.PI*2);c.fill()
    }
    rect('#b0b993',-60,-60,120,120)
    rect('#d0d3a9',-8,-5,16,11)
    c.strokeStyle='#435338a1';c.lineWidth=.045
    c.setLineDash([.17,.10]);c.strokeRect(-8,-5,16,11);c.setLineDash([])
    c.fillStyle='#334c39';c.font='500 .46px "Instrument Sans",sans-serif'
    c.fillText('Garden boundary',-8,6.67)
    for(let i=0;i<23000;i++)rect(rand()<.5?'#fef2bd30':'#84885f25',rand()*34-17,rand()*36-18,.028,.055)
    for(const p of s.items){
      if(!species.includes(p.type))rect(({Lawn:'#a9b475',Moss:'#778c4a',Gravel:'#baaa94',Paving:'#eee4d9',Pond:'#618c88'})[p.type],p.x-.25,p.z-.25,.5,.5)
    }
    
    const w2=s.house/2
    rect('#42332835',-w2-.25,-5-s.span+.2,s.house+.1,s.span+s.deck+.24)
    for(let i=0,n=courses(s).count;i<n;i++)
      rect(timber(s,i),-w2,-5+i*s.deck/n,s.house,s.deck/n-.012)
    rect(({Cedar:'#92532e',Charred:'#302d2c',Rustic:'#e1d6bf'})[s.finish]||'#918578',-w2,-5-s.span,s.house,s.span)
    for(let x=-w2;x<w2;x+=.32)rect('#62645a',x,-5-s.span,.024,s.span)
    rect('#fffbeb',-w2,-5,s.house,.08)
    c.save()
    c.translate(s.x,s.z)
    const {offset,run}=endDeck(s),{count,step:boardPitch}=courses(s,true)
    for(const side of [-1,1])for(let i=0;i<count;i++){
      const centre=side*(offset+boardPitch*(i+.5))
      rect(timber(s,i,true),centre-boardPitch/2,-run/2,boardPitch-.009,run)
    }
    c.beginPath()
    for(const p of outline(s))c.lineTo(...p)
    c.closePath()
    c.lineWidth=.43;c.strokeStyle=s.stone==='Limestone'?'#f5ead6':'#736c62';c.stroke()
    c.clip()
    rect(mosaic[s.lining]?.colour||({Fibreglass:'#93d0d5',Porcelain:'#b6e1e3',Basalt:'#3e6873',Cobalt:'#398bc7'})[s.lining]||'#559e9b',-7,-4,14,8)
    if(s.shape!=='Oval')rect('#99cebd',-s.length/2,-s.width/2,s.shelf,s.width)
    for(let i=0;i<600;i++)rect('#ffffff30',rand()*12-6,rand()*6-3,rand()*.35,.012)
    c.restore()
    const plants=s.items.filter(p=>species.includes(p.type))
    for(const p of plants){
      const tree=['Pōhutukawa','Kōhūhū','Italian cypress','Mamaku'].includes(p.type),shrub=['Hebe','Bougainvillea'].includes(p.type)
      const r=(tree?1.7:shrub?.65:.85)*(.38+.62*Math.sqrt(s.age/7))
      oval('#283c2550',p.x-r*.22,p.z+r*.3,r)
      if(tree||shrub){
        oval('#37543a',p.x,p.z,r*.86)
        for(let j=0;j<230;j++){
          const a=rand()*6.283,d=Math.sqrt(rand())*r
          const x=p.x+d*Math.cos(a),z=p.z+d*Math.sin(a)
          const light=25+rand()*24+(x-p.x-z+p.z)*8/r
          oval('hsl('+(90+rand()*38)+' 29% '+light+'%)',x,z,.13*r,.07*r,a)
          if((s.month===12||s.month<=2)&&rand()<.13)
            oval(tree?'#638447':p.type==='Bougainvillea'?'#dd157c':'#fff2ef',x,z,.064*r)
        }
      }else{
        for(let i=0;i<80;i++){
          const a=i*2.4,d=(.18+rand()*.4)*r
          oval('hsl('+(p.type==='Carex testacea'?38:78+rand()*27)+' 42% '+(24+rand()*32)+'%)',p.x+Math.cos(a)*d,p.z+Math.sin(a)*d,d,.032,a)
        }
      }
    }
    for(const p of s.wild||[]){
      oval('#fef5cc',p.x,p.z,.23)
      c.fillStyle='#26362f';c.font='bold .29px sans-serif'
      c.fillText(p.type,p.x-.1,p.z+.1)
    }
    c.fillStyle='#29221f'
    c.font='.27px sans-serif'
    c.fillText('1 m',-.5,5.65)
    rect('#29221f',-.5,5.78,1,.045)
  }
  new ResizeObserver(draw).observe(canvas)
  return {
    controls:{},get current(){return mode},surface(x,y){return areaUnder(state,this.pick(x,y))},start(s){state=s;draw();canvas.style.visibility='visible'},
    rebuild(s){state=s;draw()},view(name){mode=name;draw()},
    pick(x,y){const r=canvas.getBoundingClientRect();return {x:(x-r.left-ox)/scale,z:(y-r.top-oy)/scale}}
  }
}
