import bpy,sys,json
import numpy as np
bpy.ops.wm.open_mainfile(filepath=sys.argv[-2], use_scripts=False)
out=sys.argv[-1]
o=bpy.data.objects["Plane.006"]
dg=bpy.context.evaluated_depsgraph_get()
oe=o.evaluated_get(dg)
g=oe.evaluated_geometry() if hasattr(oe,'evaluated_geometry') else None
print("geom", g)
if g:
    for comp in ():
        c=getattr(g,comp,None); print(comp, c, c and (len(c.points) if hasattr(c,'points') else len(c.vertices)))
    pc=g.pointcloud
    n=len(pc.points)
    pos=np.empty(n*3,np.float32); pc.attributes['position'].data.foreach_get('vector',pos)
    print("attrs",[(a.name,a.data_type,a.domain) for a in pc.attributes])
    rad=np.empty(n,np.float32); pc.attributes['radius'].data.foreach_get('value',rad)
    data={'n':n}
    m=o.matrix_world
    pos=pos.reshape(-1,3)
    print("pos range",pos.min(0),pos.max(0),"rad",rad.min(),rad.max(),rad.mean())
    cols={}
    for a in pc.attributes:
        if a.name in ('position','radius'): continue
        if a.data_type in ('FLOAT_COLOR','BYTE_COLOR'):
            v=np.empty(n*4,np.float32); a.data.foreach_get('color',v); cols[a.name]=v.reshape(-1,4)
        elif a.data_type=='FLOAT':
            v=np.empty(n,np.float32); a.data.foreach_get('value',v); cols[a.name]=v
        elif a.data_type=='FLOAT_VECTOR':
            v=np.empty(n*3,np.float32); a.data.foreach_get('vector',v); cols[a.name]=v.reshape(-1,3)
    for k,v in cols.items(): print(k, v.shape, v.min(0), v.max(0))
    np.savez(out, pos=pos, rad=rad, **cols)
# material details
mt=bpy.data.materials['SA']
for nd in mt.node_tree.nodes:
    if nd.type=='VALTORGB': print('ramp',nd.name,[(round(e.position,3),tuple(round(c,3) for c in e.color)) for e in nd.color_ramp.elements])
    if nd.type=='ATTRIBUTE': print('attr', nd.attribute_name)
    if nd.type=='BSDF_PRINCIPLED':
        for i in nd.inputs:
            if i.is_linked: print('  linked',i.name)
        print('  rough',nd.inputs['Roughness'].default_value,'emis',tuple(nd.inputs['Emission Color'].default_value), nd.inputs['Emission Strength'].default_value, 'trans', nd.inputs['Transmission Weight'].default_value)
for l in [x for x in bpy.data.objects if x.type=='LIGHT']: print('light',l.name,l.data.type,l.data.energy,tuple(l.data.color))
cam=bpy.data.objects['Camera.005']; print('cam lens',cam.data.lens, tuple(cam.rotation_euler), cam.data.dof.use_dof, cam.data.dof.aperture_fstop, cam.data.dof.focus_distance)
w=bpy.context.scene.world
for nd in w.node_tree.nodes: print('world',nd.type,[ (i.name, tuple(i.default_value) if hasattr(i.default_value,'__len__') else i.default_value) for i in nd.inputs if hasattr(i,'default_value')][:4])
