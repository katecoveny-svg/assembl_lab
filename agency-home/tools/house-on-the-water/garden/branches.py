import bpy,numpy as np
a='island_tree_02';bpy.ops.wm.open_mainfile(filepath=f'/home/claude/ph/assets/{a}/{a}.blend');o={}
for q in'abcd':
    m=bpy.data.objects[f'{a}_branches_{q}_LOD1'].data;m.calc_loop_triangles();o[q+'_p']=np.array([v.co[:] for v in m.vertices],np.float32);o[q+'_n']=np.array([v.normal[:] for v in m.vertices],np.float32);o[q+'_t']=np.array([t.vertices[:] for t in m.loop_triangles],np.int32)
np.savez('/home/claude/ph/branches.npz',**o)
