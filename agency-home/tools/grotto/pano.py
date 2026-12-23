exec(open('cove.py').read())
# one wide path-traced panorama of the cove from the middle of the glide, plus its depth
C0=(8.0,4.2,-24.0)
which=sys.argv[1];W_=int(sys.argv[2]);spp=int(sys.argv[3])
LON=(-74,74);LAT=(-7,23)
seg=sys.argv[4] if len(sys.argv)>4 and sys.argv[4][0]!='-' else ''
if which=='far':
    for o in list(S.collection.objects):
        if o.type=='MESH': o.hide_render=True
    far()
    LAT=(-1.2,10)
full=W_
if seg:
    k,n_=map(int,seg.split('/'));ov=1.0;a0,a1=LON;st=(a1-a0)/n_;LON=(max(a0,a0+k*st-ov),min(a1,a0+(k+1)*st+ov))
ppd=full/148;W_=round((LON[1]-LON[0])*ppd)
c=cam(W(*C0),W(C0[0],C0[1],C0[2]-10),50);d=c.data;d.type='PANO'
tgt=d if hasattr(d,'panorama_type') else d.cycles
tgt.panorama_type='EQUIRECTANGULAR';tgt.longitude_min=math.radians(LON[0]);tgt.longitude_max=math.radians(LON[1]);tgt.latitude_min=math.radians(LAT[0]);tgt.latitude_max=math.radians(LAT[1])
cycles(W_,round(W_*(LAT[1]-LAT[0])/(LON[1]-LON[0])),spp,film=True)
S.cycles.adaptive_threshold=.025;S.render.use_persistent_data=False
v=S.view_layers[0];v.use_pass_z=True
S.render.image_settings.media_type='MULTI_LAYER_IMAGE' if hasattr(S.render.image_settings,'media_type') else S.render.image_settings.media_type
S.render.image_settings.file_format='OPEN_EXR_MULTILAYER';S.render.image_settings.color_depth='32'
S.render.filepath=os.path.abspath(f'out/{which}_{full}'+('_'+seg.replace('/','of') if seg else '')+'.exr');t=time.time();bpy.ops.render.render(write_still=True);print('SHOT',S.render.filepath,round(time.time()-t))
