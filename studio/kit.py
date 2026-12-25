import bpy,bmesh,math,random,os,sys
from mathutils import Vector,Matrix,Euler
R=random.Random(24)
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATS.clear()
MATS={}
def lin(h):
    h=h.lstrip('#');c=[int(h[i:i+2],16)/255 for i in(0,2,4)]
    return [x/12.92 if x<=.04045 else((x+.055)/1.055)**2.4 for x in c]
def mat(h,rough=.45,metal=0,emit=0,noise=0):
    k=(h,rough,metal,emit)
    if k in MATS: return MATS[k]
    m=bpy.data.materials.new(str(k));m.use_nodes=True;b=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    c=(*lin(h),1);b.inputs['Base Color'].default_value=c;b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
    if emit: b.inputs['Emission Color'].default_value=c;b.inputs['Emission Strength'].default_value=emit
    else:
        # painted-model imperfection: faint brush mottling so nothing is a flat fill
        nt=m.node_tree;n=nt.nodes.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=3.2;n.inputs['Detail'].default_value=8
        g=nt.nodes.new('ShaderNodeNewGeometry');nt.links.new(g.outputs['Position'],n.inputs['Vector'])
        mx=nt.nodes.new('ShaderNodeHueSaturation');mx.inputs['Color'].default_value=c
        mr=nt.nodes.new('ShaderNodeMapRange');mr.inputs['From Min'].default_value=.3;mr.inputs['From Max'].default_value=.7;mr.inputs['To Min'].default_value=.87;mr.inputs['To Max'].default_value=1.1
        nt.links.new(n.outputs[0],mr.inputs[0]);nt.links.new(mr.outputs[0],mx.inputs['Value']);nt.links.new(mx.outputs[0],b.inputs['Base Color'])
    MATS[k]=m;return m
def _ob(bm,name,m,smooth=True):
    me=bpy.data.meshes.new(name);bm.to_mesh(me);bm.free();o=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(o)
    me.materials.append(m)
    for p in me.polygons:p.use_smooth=smooth
    return o
def finish(o,bev=0,seg=2):
    if bev:
        d=o.modifiers.new('b','BEVEL');d.width=bev;d.segments=seg;d.limit_method='ANGLE';d.harden_normals=True
        bpy.context.view_layer.objects.active=o;bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.ops.object.modifier_apply(modifier='b')
    return o
def xf(o,loc=(0,0,0),rot=(0,0,0)):
    o.matrix_world=Matrix.Translation(loc)@Euler([math.radians(a) for a in rot]).to_matrix().to_4x4();return o
def box(x,y,z,w,d,h,m,bev=.025,rot=(0,0,0),name='s',seg=2):
    """x,y centre; z bottom"""
    bm=bmesh.new();bmesh.ops.create_cube(bm,size=1);bmesh.ops.scale(bm,vec=(w,d,h),verts=bm.verts)
    o=_ob(bm,name,m,True);bev=min(bev,w*.45,d*.45,h*.45);finish(o,bev,seg);return xf(o,(x,y,z+h/2),rot)
def cyl(x,y,z,r,h,m,bev=.015,rot=(0,0,0),n=32,r2=None,name='s'):
    bm=bmesh.new();bmesh.ops.create_cone(bm,cap_ends=True,segments=n,radius1=r,radius2=r if r2 is None else r2,depth=h);o=_ob(bm,name,m)
    finish(o,min(bev,r*.4,h*.4));
    M=Euler([math.radians(a) for a in rot]).to_matrix().to_4x4();o.matrix_world=Matrix.Translation((x,y,z+(h/2 if rot==(0,0,0) else 0)))@M;return o
def sph(x,y,z,r,m,s=(1,1,1),name='s',n=24):
    bm=bmesh.new();bmesh.ops.create_uvsphere(bm,u_segments=n,v_segments=n//2,radius=r);bmesh.ops.scale(bm,vec=s,verts=bm.verts);return xf(_ob(bm,name,m),(x,y,z))
def lathe(prof,m,loc=(0,0,0),rot=(0,0,0),n=32,name='s'):
    bm=bmesh.new();vs=[bm.verts.new((r,0,z)) for r,z in prof];es=[bm.edges.new((vs[i],vs[i+1])) for i in range(len(vs)-1)]
    bmesh.ops.spin(bm,geom=vs+es,cent=(0,0,0),axis=(0,0,1),angle=2*math.pi,steps=n,use_duplicate=False);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-4);bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    o=_ob(bm,name,m);return xf(o,loc,rot)
def tor(x,y,z,R_,r,m,rot=(0,0,0),name='s',a=32,b=10):
    bm=bmesh.new();rows=[]
    for i in range(a):
        t=2*math.pi*i/a;rows.append([bm.verts.new(((R_+r*math.cos(2*math.pi*j/b))*math.cos(t),(R_+r*math.cos(2*math.pi*j/b))*math.sin(t),r*math.sin(2*math.pi*j/b))) for j in range(b)])
    for i in range(a):
        for j in range(b): bm.faces.new((rows[i][j],rows[(i+1)%a][j],rows[(i+1)%a][(j+1)%b],rows[i][(j+1)%b]))
    return xf(_ob(bm,name,m),(x,y,z),rot)
def tube(pts,r,m,name='s',res=4,cyc=False,bevres=3):
    cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='3D';cu.bevel_depth=r;cu.bevel_resolution=bevres;cu.resolution_u=res;cu.use_fill_caps=True
    s=cu.splines.new('BEZIER');s.bezier_points.add(len(pts)-1);s.use_cyclic_u=cyc
    for p,q in zip(s.bezier_points,pts): p.co=q;p.handle_left_type=p.handle_right_type='AUTO'
    return _conv(cu,m,name)
def _conv(cu,m,name):
    o=bpy.data.objects.new(name,cu);bpy.context.scene.collection.objects.link(o);cu.materials.append(m)
    bpy.context.view_layer.update();me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()));n=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(n);n.matrix_world=o.matrix_world.copy();bpy.data.objects.remove(o)
    return n
FONT=None
def text(s,x,y,z,size,m,depth=.02,align='CENTER',rot=(90,0,0),name='s',sp=1.0):
    global FONT
    f=bpy.data.fonts.load('/home/claude/t/sign.ttf',check_existing=True)
    cu=bpy.data.curves.new(name,'FONT');cu.body=s;cu.font=f;cu.size=size;cu.extrude=depth;cu.align_x=align;cu.align_y='CENTER';cu.resolution_u=3;cu.space_character=sp
    o=_conv(cu,m,name);return xf(o,(x,y,z),rot)
def area(x,y,z,sx,sy,power,col,rot=(0,0,0)):
    l=bpy.data.lights.new('l','AREA');l.shape='RECTANGLE';l.size=sx;l.size_y=sy;l.energy=power;l.color=lin(col);o=bpy.data.objects.new('l',l);bpy.context.scene.collection.objects.link(o);return xf(o,(x,y,z),rot)
def point(x,y,z,power,col,r=.1):
    l=bpy.data.lights.new('l','POINT');l.energy=power;l.color=lin(col);l.shadow_soft_size=r;o=bpy.data.objects.new('l',l);bpy.context.scene.collection.objects.link(o);o.location=(x,y,z);return o
def spot(x,y,z,power,col,ang,rot=(0,0,0),r=.08,blend=.4):
    l=bpy.data.lights.new('l','SPOT');l.energy=power;l.color=lin(col);l.shadow_soft_size=r;l.spot_size=math.radians(ang);l.spot_blend=blend;o=bpy.data.objects.new('l',l);bpy.context.scene.collection.objects.link(o);return xf(o,(x,y,z),rot)
def world(col,s):
    w=bpy.data.worlds.new('w');bpy.context.scene.world=w;w.use_nodes=True;b=w.node_tree.nodes['Background'];b.inputs[0].default_value=(*lin(col),1);b.inputs[1].default_value=s
def join(obs,name,origin=None):
    bpy.context.view_layer.update();bpy.ops.object.select_all(action='DESELECT')
    for o in obs:o.select_set(True)
    bpy.context.view_layer.objects.active=obs[0];bpy.ops.object.join();o=bpy.context.view_layer.objects.active;o.name=name
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    if origin is not None:
        o.data.transform(Matrix.Translation(-Vector(origin)));o.location=origin
    return o
class grp:
    """collect every object made inside the block into one named mover"""
    def __init__(s,name,origin):s.n=name;s.o=origin
    def __enter__(s):s.b=set(bpy.data.objects)
    def __exit__(s,*a):
        n=[o for o in bpy.data.objects if o not in s.b and o.type=='MESH']
        for o in n:o['mv']=1
        j=join(n,s.n,s.o);j['mv']=1
SKIN='#f2c4a0'
def doll(x,y,z,coat,name,hat='#fbf4e4',sc=1.,face=0,extra=None,skin=SKIN):
    with grp(name,(x,y,z)):
        k=sc
        lathe([(0,0),(.2*k,0),(.23*k,.03*k),(.225*k,.12*k),(.19*k,.36*k),(.13*k,.5*k),(.09*k,.56*k),(0,.57*k)],mat(coat,.4),(x,y,z))
        sph(x,y,z+.7*k,.175*k,mat(skin,.4),(1,1,1.02))
        a=math.radians(face);fx=lambda u,v:(x+math.sin(a)*v*k+math.cos(a)*u*k,y-math.cos(a)*v*k+math.sin(a)*u*k)
        for u in(-.062,.062): p=fx(u,.162);sph(p[0],p[1],z+.715*k,.019*k,mat('#1d1a26',.2),n=12)
        for u in(-.1,.1): p=fx(u,.135);sph(p[0],p[1],z+.66*k,.03*k,mat('#ee8d7c',.6),(1,.6,.7),n=12)
        p=fx(0,.18);sph(p[0],p[1],z+.685*k,.02*k,mat('#eaa98a',.4),n=12)
        if hat=='elf':
            tube([(x,y,z+.8*k),(x+.01,y,z+1.0*k),(x+.09*k,y,z+1.16*k)],.02,mat(coat,.6));lathe([(.178*k,0),(.185*k,.04*k),(.15*k,.16*k),(.07*k,.32*k),(0,.4*k)],mat(coat,.6),(x,y,z+.76*k),(0,6,0));tor(x,y,z+.79*k,.165*k,.035*k,mat('#fff8ea',.9));sph(x+.05*k,y,z+1.17*k,.045*k,mat('#fff8ea',.9),n=12)
        elif hat=='cap':
            cyl(x,y,z+.8*k,.17*k,.1*k,mat(coat,.5),r2=.19*k);p=fx(0,.14);box(p[0],p[1],z+.79*k,.24*k,.16*k,.02*k,mat('#1d1a26',.3))
        elif hat=='bun': 
            lathe([(.182*k,0),(.185*k,.06*k),(.13*k,.14*k),(0,.17*k)],mat('#5a3423',.5),(x,y,z+.72*k));sph(x,y,z+.93*k,.075*k,mat('#5a3423',.5))
        if extra:extra(x,y,z,k)
def diana(x,y,z,name,sc=1.):
    k=sc;H=mat('#e3ae52',.35);P=mat('#f08ab4',.45);K=mat('#22182b',.2)
    with grp(name,(x,y,z)):
        lathe([(0,0),(.27*k,0),(.285*k,.03*k),(.21*k,.24*k),(.12*k,.46*k),(.09*k,.56*k),(0,.57*k)],P,(x,y,z))
        for i in range(34):
            t=(i+.5)/34;h=.04+.44*t;r=.285-(.165)*min(1,(h/.46))**.9;a=i*2.39996;sph(x+r*k*math.cos(a),y+r*k*math.sin(a),z+h*k,.016*k,K,n=8)
        sph(x,y,z+.7*k,.175*k,mat('#f6cdb0',.4),(1,1,1.02))
        for u in(-.062,.062): sph(x+u*k,y-.162*k,z+.715*k,.019*k,K,n=12)
        for u in(-.1,.1): sph(x+u*k,y-.135*k,z+.66*k,.03*k,mat('#ee8d7c',.6),(1,.6,.7),n=12)
        tube([(x-.035*k,y-.172*k,z+.635*k),(x,y-.18*k,z+.622*k),(x+.035*k,y-.172*k,z+.635*k)],.006*k,mat('#b9313f',.4))
        sph(x,y+.03*k,z+.745*k,.19*k,H,(1.03,1,.98));
        for s in(-1,1): tube([(x+s*.03*k,y-.13*k,z+.885*k),(x+s*.13*k,y-.105*k,z+.8*k),(x+s*.172*k,y-.05*k,z+.66*k),(x+s*.165*k,y-.03*k,z+.5*k),(x+s*.15*k,y-.05*k,z+.36*k)],.052*k,H)
        for u in(-.1,0,.1): tube([(x+u*k,y+.14*k,z+.85*k),(x+u*1.3*k,y+.2*k,z+.6*k),(x+u*1.2*k,y+.17*k,z+.38*k)],.06*k,H)
        for s in(-1,1): box(x+s*.075*k,y-.125*k,z+.86*k,.12*k,.035*k,.065*k,K,.015*k,rot=(-28,0,0))
        box(x,y-.135*k,z+.885*k,.05*k,.02*k,.015*k,K,.004)
def gift(x,y,z,w,h,c,r,name=None,rot=0):
    def f():
        box(x,y,z,w,w,h*.78,mat(c,.4),.02,(0,0,rot));box(x,y,z+h*.76,w*1.08,w*1.08,h*.24,mat(c,.4),.02,(0,0,rot))
        box(x,y,z-.001,w*.2,w*1.1,h*1.012,mat(r,.35),.01,(0,0,rot));box(x,y,z-.001,w*1.1,w*.2,h*1.012,mat(r,.35),.01,(0,0,rot))
        for s in(-1,1): tor(x+s*w*.17,y,z+h+w*.1,w*.13,w*.045,mat(r,.35),(90,0,0),a=20,b=8)
        sph(x,y,z+h+w*.05,w*.07,mat(r,.35),n=12)
    if name:
        with grp(name,(x,y,z)):f()
    else:f()
W,DP,HT=4.6,3.2,4.0
def shell(wall,floor,ceil,skirt,tile=None,dado=None):
    w=mat(wall,.7);t=.14
    box(0,DP+t/2,0,W+2*t,t,HT,w,.0);box(-W/2-t/2,DP/2,0,t,DP,HT,w,.0);box(W/2+t/2,DP/2,0,t,DP,HT,w,0)
    box(0,DP/2,HT,W+2*t,DP+t,.12,mat(ceil,.7),0)
    if tile:
        n=8;s=W/n
        for i in range(n):
            for j in range(int(DP/s)+1):
                d=min(s,DP-j*s)
                if d>.02: box(-W/2+s*(i+.5),j*s+d/2,-.1,s-.012,d-.012,.1,mat(floor if(i+j)%2 else tile,.25),.008,seg=1)
        box(0,DP/2,-.16,W,DP,.07,mat(skirt),0)
    else:
        n=9
        for i in range(n): box(-W/2+W/n*(i+.5),DP/2,-.1,W/n-.012,DP,.1,mat(floor,.35),.008,seg=1)
    for a in((0,DP-.03,W,.06),(-W/2+.03,DP/2,.06,DP),(W/2-.03,DP/2,.06,DP)): box(a[0],a[1],0,a[2],a[3],.2,mat(skirt,.4),.015)
    if dado:
        for a in((0,DP-.02,W,.04),(-W/2+.02,DP/2,.04,DP),(W/2-.02,DP/2,.04,DP)): box(a[0],a[1],1.35,a[2],a[3],.07,mat(skirt,.4),.012)
        n=14
        for i in range(n): box(-W/2+W/n*(i+.5),DP-.012,.2,W/n-.03,.024,1.15,mat(dado,.5),.01,seg=1)
def bulb(x,y,z,p,col='#ffd9a0',shade=None,drop=.7):
    tube([(x,y,z+drop),(x,y,z+.1)],.012,mat('#1d1a26'))
    if shade: lathe([(.05,.16),(.09,.15),(.3,-.02),(.315,-.05),(.29,-.045),(.08,.12)],mat(shade,.3),(x,y,z))
    sph(x,y,z-.02,.075,mat('#fff0cf',.3,0,14),n=16);point(x,y,z-.16,p,col,.09)
