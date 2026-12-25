import sys,time;sys.path.insert(0,'/home/claude/t')
from prev import *
import numpy as np
n=sys.argv[1];RES=int(sys.argv[2]);S=int(sys.argv[3]);t0=time.time()
reset();SC[n]();env(n);sc=setcyc(S);sc.view_settings.exposure=.75
c=bpy.data.cameras.new('c');o=bpy.data.objects.new('c',c);sc.collection.objects.link(o);xf(o,(0,-7.5,2.3) if n!='ext' else (0,-30,14),(88,0,0));sc.camera=o
bpy.context.view_layer.update()
RT=('screen','photo','letters','win')
st=[o for o in bpy.data.objects if o.type=='MESH' and not o.get('mv')]
if st:
    s=join(st,'static');bm=bmesh.new();bm.from_mesh(s.data);bm.normal_update()
    kill=[f for f in bm.faces if f.normal.y>.8 or (n=='ext' and f.normal.z<-.7 and f.calc_center_median().z<20)]
    bmesh.ops.delete(bm,geom=kill,context='FACES');bm.to_mesh(s.data);bm.free()
obs=[o for o in bpy.data.objects if o.type=='MESH']
bk=[o for o in obs if not o.name.startswith(RT)]
bpy.ops.object.select_all(action='DESELECT')
for o in bk:
    for u in list(o.data.uv_layers): o.data.uv_layers.remove(u)
    o.data.uv_layers.new(name='uv');o.select_set(True)
bpy.context.view_layer.objects.active=bk[0]
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(62),island_margin=0,area_weight=0,scale_to_bounds=False)
if n=='ext':
    bpy.ops.object.mode_set(mode='OBJECT')
    for o in bk:
        bm=bmesh.new();bm.from_mesh(o.data);uv=bm.loops.layers.uv.active;seen=set();mw=o.matrix_world;bm.faces.ensure_lookup_table()
        for f0 in bm.faces:
            if f0.index in seen: continue
            comp=[];q=[f0];seen.add(f0.index)
            while q:
                f=q.pop();comp.append(f)
                for e in f.edges:
                    for g in e.link_faces:
                        if g.index not in seen: seen.add(g.index);q.append(g)
            vs=[mw@v.co for f in comp for v in f.verts];xs=[v.x for v in vs];ys=[v.y for v in vs];zs=[v.z for v in vs]
            cx=(min(xs)+max(xs))/2;w_=max(xs)-min(xs);front=min(ys)
            far=max(0,cx-4.6,-3.4-cx)
            k=1.0
            if front<-.1 and max(zs)-min(zs)<.6 and w_>.05 and far==0: k=1.7   # enamel plates and lettering
            if w_>30: k=.16
            elif far>0 or min(ys)>4.5: k=max(.2,.6-far*.05)
            elif max(zs)>22.3: k=.8
            for f in comp:
                for l in f.loops: l[uv].uv=l[uv].uv*k
        bm.to_mesh(o.data);bm.free()
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.select_all(action='SELECT');bpy.ops.uv.pack_islands(rotate=True,margin_method='FRACTION',margin=2.2/RES,shape_method='AABB')
bpy.ops.object.mode_set(mode='OBJECT');print('uv',time.time()-t0,flush=True)
img=bpy.data.images.new('bake',RES,RES,float_buffer=True,alpha=True)
for m in bpy.data.materials:
    if m.use_nodes:
        q=m.node_tree.nodes.new('ShaderNodeTexImage');q.image=img;m.node_tree.nodes.active=q
sc.render.bake.view_from='ACTIVE_CAMERA';sc.render.bake.margin=3;sc.render.bake.margin_type='EXTEND'
bpy.ops.object.bake(type='COMBINED',use_clear=True);print('bake',time.time()-t0,flush=True)
a=np.empty(RES*RES*4,'float32');img.pixels.foreach_get(a);a=a.reshape(RES,RES,4);print('cover',(a[...,3]>0).mean())
img.filepath_raw=f'/home/claude/t/bk_{n}.exr';img.file_format='OPEN_EXR';img.save()
bpy.ops.object.select_all(action='DESELECT')
for o in obs:
    if n!='x' and o.name.startswith(('screen',)):
        for u in list(o.data.uv_layers): o.data.uv_layers.remove(u)
        u=o.data.uv_layers.new(name='uv')
        for p in o.data.polygons:
            for li in p.loop_indices:
                v=o.data.vertices[o.data.loops[li].vertex_index].co;u.data[li].uv=(v.x+.5,v.z/.76+.5)
    if o.name.startswith('photo'):
        for u in list(o.data.uv_layers): o.data.uv_layers.remove(u)
        u=o.data.uv_layers.new(name='uv');th={'0':-5,'1':4,'2':2}[o.name[5]]
        for p in o.data.polygons:
            for li in p.loop_indices:
                v=o.data.vertices[o.data.loops[li].vertex_index].co;q=math.radians(th);x=v.x;z=v.z-.03
                # undo the pin angle
                X=x*math.cos(q)-z*math.sin(q);Z=x*math.sin(q)+z*math.cos(q);u.data[li].uv=(X/.53+.5,Z/.55+.5)
    o.data.materials.clear();o.select_set(True)
bpy.ops.export_scene.gltf(filepath=f'/home/claude/t/{n}.glb',export_format='GLB',use_selection=True,export_materials='NONE',export_normals=(n in('cab',)),export_apply=False,export_yup=True,export_extras=False)
# denoise + tonemap through the compositor-free path
import subprocess
sc.view_settings.look='AgX - Punchy'
print('done',time.time()-t0)
