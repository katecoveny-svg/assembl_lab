import sys; import os; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
from car import *; import cabin as C
import time, os
ease=lambda t: t*t*(3-2*t)
def carbase(floor_r=0.16):
    s=reset(); M=mats(); root,sp=build(M)
    fl=pbsdf('floor',(0.010,0.010,0.011),rough=floor_r,spec=0.5); mesh('floor',[(-30,-30,0),(30,-30,0),(30,30,0),(-30,30,0)],[(0,1,2,3)],fl)
    # tail bar lights up from the centre outwards
    nt=M['tail'].node_tree; N,L=nt.nodes,nt.links; tc=N.new('ShaderNodeTexCoord'); sx=N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Object'],sx.inputs[0])
    ab=N.new('ShaderNodeMath'); ab.operation='ABSOLUTE'; L.new(sx.outputs[1],ab.inputs[0]); mr=N.new('ShaderNodeMapRange'); mr.interpolation_type='SMOOTHSTEP'; L.new(ab.outputs[0],mr.inputs[0]); mr.inputs[1].default_value=0.0; mr.inputs[2].default_value=0.1; mr.inputs[3].default_value=1; mr.inputs[4].default_value=0
    mu=N.new('ShaderNodeMath'); mu.operation='MULTIPLY'; L.new(mr.outputs[0],mu.inputs[0]); mu.inputs[1].default_value=9; L.new(mu.outputs[0],M['tail_e'].inputs[1])
    def tail(reach,st): mr.inputs[1].default_value=reach-0.10; mr.inputs[2].default_value=reach+0.001; mu.inputs[1].default_value=st
    tail(-1,0); M['front_e'].inputs[1].default_value=0
    return s,M,root,sp,tail
def S1():
    s,M,root,sp,tail=carbase(); k=area('k',(0,2.0,2.3),(0,0.6,0.6),0.55,130,(1,0.94,0.89),sizey=3.4); k2=area('k2',(-1,4.8,0.5),(-0.5,0,0.6),5.0,30,(1,0.86,0.78),sizey=0.16); area('r',(-4.2,-1.5,2.4),(-1.4,0.3,0.8),2.2,45,(1,0.95,0.92),sizey=0.4)
    c=camera((-3.4,2.7,1.02),(-0.7,0.75,0.72),88,5.6,(-1.2,0.95,0.75))
    def pose(t):
        x=-2.9+4.4*ease(t); k.location=(x,1.9,2.25); k.rotation_euler=(Vector((x+0.35,0.4,0.7))-Vector(k.location)).to_track_quat('-Z','Y').to_euler()
        aim(c,(-3.45+0.28*t,2.75-0.10*t,1.03-0.03*t),(-0.85+0.20*t,0.72,0.70))
    return s,pose,24
def S2():
    s,M,root,sp,tail=carbase(); k=area('k',(1.4,2.6,1.6),(1.44,0.8,0.36),1.7,70,(1,0.95,0.90),sizey=0.22); area('r',(3.0,1.9,0.5),(1.5,0.85,0.35),0.7,14,(1,0.82,0.72),sizey=0.25); area('f',(0.2,2.3,0.9),(1.4,0.85,0.35),0.9,9,(1,0.95,0.92),sizey=0.3)
    c=camera((2.0,2.1,0.42),(1.42,0.86,0.36),58,5.6,(1.44,0.90,0.352))
    def pose(t):
        for h in sp: h.rotation_euler=(0,2.1*(1-(1-t)**2),0)
        x=0.2+2.5*ease(t); k.location=(x,2.3,1.45); k.rotation_euler=(Vector((1.44,0.85,0.40))-Vector(k.location)).to_track_quat('-Z','Y').to_euler()
        aim(c,(2.10-0.16*t,2.12-0.12*t,0.44),(1.36+0.03*t,0.86,0.365))
    return s,pose,24
def S3():
    s=reset(); M=C.cmats(); md={}; M['mode']={}
    for n in ('QUIET','TOUR','SPORT'): M['mode'][n],md[n]=emitter('m'+n,(1,0.80,0.68),0.5)
    r,k=C.console(M); ky=area('key',(-0.35,0.30,0.38),(0,0,0),0.42,2.6,(1,0.93,0.87),sizey=0.07); area('rim',(0.42,-0.14,0.22),(0,0,0),0.35,2.6,(1,0.84,0.74),sizey=0.06)
    c=camera((-0.09,-0.27,0.165),(0.012,0.006,0.008),62,5.6,(0,-0.018,0.018))
    def pose(t):
        a=ease(float(np.clip((t-0.22)/0.40,0,1))); a=a+0.018*math.sin(a*math.pi*3)*(1-a); k.rotation_euler=(0,0,math.radians(90-60*a))
        on=float(ss(0.56,0.66,t))
        for n,st in (('TOUR',1-on),('SPORT',on),('QUIET',0)): md[n].inputs[0].default_value=(*lerp((1,0.80,0.68),(1,0.36,0.27),st),1); md[n].inputs[1].default_value=0.35+2.4*st
        M['rose_e'].inputs[1].default_value=1.5+2.2*on
        aim(c,(-0.105+0.035*t,-0.262+0.010*t,0.172-0.018*t),(0.016,0.008,0.006)); c.data.dof.focus_distance=(Vector((0,-0.018,0.016))-c.location).length
    return s,pose,24
def S4():
    s=reset(); M=C.cmats(); sg=[emitter('s%d'%k,(1,0.8,0.7),0.05) for k in range(40)]; M['seg']=[a for a,_ in sg]; se=[b for _,b in sg]
    p=bpy.data.objects.new('p',None); link(p); p.rotation_euler=(math.radians(66),0,0); nd,num=C.dial(M,p); C.binnacle(M,p)
    ky=area('key',(-0.25,-0.10,0.42),(0,0,0),0.34,1.9,(1,0.93,0.87),sizey=0.05); area('rim',(0.35,0.12,0.22),(0,0,0),0.28,1.6,(1,0.86,0.78),sizey=0.04); area('fill',(0,-0.5,0.25),(0,0,0),0.4,0.15)
    c=camera((0.15,-0.29,0.12),(0.012,0,0.0),62,4.0,(0,-0.012,0.004))
    def pose(t):
        u=float(ss(0.16,0.92,t)); v=100*u; nd.rotation_euler=(0,0,C.ang(v)); num.data.body=str(int(round(v)))
        lit=26*float(ss(0.02,0.40,t))
        for k,e in enumerate(se):
            q=float(np.clip(lit-k,0,1)); e.inputs[0].default_value=(*lerp((1,0.8,0.7),(1,0.36,0.27),q),1); e.inputs[1].default_value=0.05+1.7*q
        w=float(ss(0.0,0.14,t)); M['ivory_e'].inputs[1].default_value=0.05+1.15*w; M['dim_e'].inputs[1].default_value=0.03+0.30*w; ky.data.energy=0.5+1.5*w
        aim(c,(0.165-0.035*t,-0.300+0.030*t,0.125-0.012*t),(0.014-0.004*t,0,0.0)); c.data.dof.focus_distance=(Vector((-0.004,-0.012,0.006))-c.location).length
    return s,pose,24
def S5():
    s,M,root,sp,tail=carbase(); lo=area('lo',(-4.4,0.6,0.25),(-2.2,0.3,0.6),2.6,7,(1,0.80,0.72),sizey=0.12); k=area('k',(-2.6,0.2,2.6),(-1.9,0,0.8),2.4,30,(1,0.94,0.89),sizey=0.5); area('r',(-3.5,-3.8,1.0),(-2,0,0.7),1.6,28,(1,0.88,0.82),sizey=0.3)
    c=camera((-4.3,1.9,1.05),(-2.1,0.25,0.74),75,5.6,(-2.25,0.45,0.76))
    def pose(t):
        r=float(ss(0.10,0.62,t)); fl=1 if t>0.62 else 0.75; tail(-0.05+1.12*r,8.0*fl if t>0.08 else 0)
        aim(c,(-4.40+0.12*t,2.00-0.22*t,1.06-0.03*t),(-2.12,0.24+0.04*t,0.735))
    return s,pose,24
def S6():
    s,M,root,sp,tail=carbase(0.14); tp=area('top',(0,0,3.3),(0,0,0),5.0,0,(1,0.96,0.92),sizey=1.7); sl=area('sideL',(0.6,5.8,2.0),(0,0,0.7),6,0,(1,0.94,0.90),sizey=0.6); sr=area('sideR',(-2.5,-5.0,2.0),(0,0,0.6),5,0,(1,0.93,0.89),sizey=0.7)
    no=area('nose',(4.6,2.6,1.7),(2.1,0.2,0.5),1.8,0,(1,0.94,0.90),sizey=0.4)
    c=camera((-6,5,1.2),(0,0,0.6),58)
    def pose(t):
        w=float(ss(0,0.45,t)); tp.data.energy=330*w; sl.data.energy=125*w**1.5; sr.data.energy=110*w; no.data.energy=42*w; tail(3,9); M['front_e'].inputs[1].default_value=12*float(ss(0.42,0.5,t))
        a=math.radians(142-46*ease(t)*0.92); R=8.9+0.5*t; aim(c,(R*math.cos(a),R*math.sin(a),1.28-0.32*t),(-0.10+0.10*t,0,0.60+0.02*t))
    return s,pose,24
SH={'S1':(S1,54),'S2':(S2,54),'S3':(S3,58),'S4':(S4,66),'S5':(S5,46),'S6':(S6,96)}
if __name__=='__main__':
    name=sys.argv[1]; mode=sys.argv[2]; f,n=SH[name]; s,pose,_=f(); spp=int(os.environ.get('SPP','24')); W_,H_=map(int,os.environ.get('RES','1280x536').split('x')); setup(s,W_,H_,spp); s.cycles.adaptive_threshold=float(os.environ.get('AT','0.05'))
    s.cycles.denoising_quality='BALANCED'; s.cycles.denoising_prefilter='FAST'
    s.cycles.max_bounces=5; s.cycles.glossy_bounces=4; s.cycles.transparent_max_bounces=6
    os.makedirs('fr',exist_ok=True)
    if os.environ.get('DN')=='0': s.cycles.use_denoising=False
    if mode=='test':
        for t in map(float,sys.argv[3:]):
            pose(t); s.render.filepath=f'k_{name}_{int(t*100):03d}.png'; q=time.time(); bpy.ops.render.render(write_still=True); print(name,t,round(time.time()-q,1),flush=True)
    else:
        a,b=(int(v) for v in sys.argv[3:5]) if len(sys.argv)>4 else (0,n)
        for i in range(a,min(b,n)):
            p=f'fr/{name}_{i:04d}.png'
            if os.path.exists(p): continue
            pose(i/(n-1)); s.render.filepath=p[:-4]+'.tmp.png'; bpy.ops.render.render(write_still=True); os.rename(p[:-4]+'.tmp.png',p); print(name,i,flush=True)
