import bpy,sys,numpy as np
from pyoidn import denoise
from PIL import Image
OUT='/home/claude/fantasticdiana/public/world/'
import os;os.makedirs(OUT,exist_ok=True)
for n in sys.argv[1:]:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    im=bpy.data.images.load(f'/home/claude/t/bk_{n}.exr');im.colorspace_settings.name='Non-Color';w,h=im.size
    a=np.empty(w*h*4,'float32');im.pixels.foreach_get(a);a=a.reshape(h,w,4);x=a[...,:3];x=np.where(x<=.04045,x/12.92,((np.maximum(x,0)+.055)/1.055)**2.4);c=np.ascontiguousarray(np.minimum(x,40).astype('float32'))
    d=np.asarray(denoise(c,hdr=True)) if 'hdr' in denoise.__code__.co_varnames else np.asarray(denoise(c))
    a[...,:3]=d;a[...,3]=1;o=bpy.data.images.new('o',w,h,float_buffer=True);print(o.colorspace_settings.name);o.pixels.foreach_set(a.ravel())
    s=bpy.context.scene;s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Punchy';s.view_settings.exposure=.75 if n!='ext' else 1.0
    s.render.image_settings.file_format='PNG';s.render.image_settings.color_depth='8';o.save_render(f'/home/claude/t/tx_{n}.png',scene=s)
    p=Image.open(f'/home/claude/t/tx_{n}.png').convert('RGB');p.save(OUT+n+'.webp',quality=88,method=5)
    if w>2048: p.resize((2048,2048),Image.LANCZOS).save(OUT+n+'_s.webp',quality=86,method=5)
    print(n,os.path.getsize(OUT+n+'.webp')//1024,'KB')
