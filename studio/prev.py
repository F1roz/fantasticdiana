import sys;sys.path.insert(0,'/home/claude/t')
from rooms import *
def setcyc(s):
    sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=s;sc.cycles.use_denoising=True;sc.cycles.max_bounces=6;sc.cycles.diffuse_bounces=4;sc.cycles.glossy_bounces=3;sc.cycles.caustics_reflective=False;sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Punchy';sc.view_settings.exposure=.75;return sc
if __name__=='__main__':
    for n in sys.argv[1:]:
        reset();SC[n]();env(n);sc=setcyc(24)
        c=bpy.data.cameras.new('c');c.lens=50;o=bpy.data.objects.new('c',c);sc.collection.objects.link(o);xf(o,(0,-6.4,2.3),(88.2,0,0));sc.camera=o
        if n=='ext': xf(o,(-3,-46,17),(89,0,-4.5));c.lens=42
        if n=='cab': xf(o,(.6,-5.4,1.4),(88,0,6))
        sc.render.resolution_x=760;sc.render.resolution_y=680 if n!='ext' else 1000;sc.render.filepath=f'/home/claude/t/p_{n}.png';bpy.ops.render.render(write_still=True)
        print(n,sum(len(o.data.polygons) for o in bpy.data.objects if o.type=='MESH'))
