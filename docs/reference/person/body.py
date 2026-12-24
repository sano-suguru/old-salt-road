# 人体を作り、骨を入れる
import bpy,sys,math,importlib
from mathutils import Vector,Matrix,Euler,Quaternion
def boot():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.preferences.addon_enable(module='bl_ext.user_default.mpfb')
    b='bl_ext.user_default.mpfb.services.'
    return importlib.import_module(b+'humanservice').HumanService,importlib.import_module(b+'targetservice').TargetService
def human(macro,targets,rig='default'):
    HS,TS=boot()
    d=TS.get_default_macro_info_dict();r=d['race'];d.update(macro);d['race']=dict(r,**macro.get('race',{}))
    o=HS.create_human(mask_helpers=False,macro_detail_dict=d)
    for n,v in targets.items():
        for q in ([n] if not n.startswith('*') else ['l-'+n[1:],'r-'+n[1:]]):
            p=TS.target_full_path(q)
            if not p: print('NO TARGET',q);continue
            TS.load_target(o,p,weight=v,name=q)
    a=HS.add_builtin_rig(o,rig)
    return o,a
def render(path,w,h,cam,tgt,ortho,samples=16):
    s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=samples;s.cycles.use_denoising=True;s.render.resolution_x=w;s.render.resolution_y=h;s.render.film_transparent=True
    c=bpy.data.objects.new('cam',bpy.data.cameras.new('cam'));bpy.context.scene.collection.objects.link(c);c.data.type='ORTHO';c.data.ortho_scale=ortho;c.location=cam;c.rotation_euler=(Vector(tgt)-Vector(cam)).to_track_quat('-Z','Y').to_euler();s.camera=c
    s.render.filepath=path;bpy.ops.render.render(write_still=True)
def sun(d,col,e,ang=.1):
    l=bpy.data.objects.new('sun',bpy.data.lights.new('sun','SUN'));bpy.context.scene.collection.objects.link(l);l.data.energy=e;l.data.color=col;l.data.angle=ang;l.rotation_euler=(-Vector(d)).to_track_quat('-Z','Y').to_euler();return l
