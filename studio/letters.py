import sys;sys.path.insert(0,'/home/claude/t')
from kit import *
reset();L=mat('#ffffff')
with grp('letters_b',(0,0,0)): text('HAPPY BIRTHDAY,',0,0,.52,.8,L,.05,sp=1.04);text('DIANA',0,0,-.42,1.08,L,.05,sp=1.1)
for o in bpy.data.objects:o.data.materials.clear();o.select_set(True)
bpy.ops.export_scene.gltf(filepath='/home/claude/t/letters.glb',export_format='GLB',use_selection=True,export_materials='NONE')
