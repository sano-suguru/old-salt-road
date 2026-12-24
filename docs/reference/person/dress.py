from pose import *
from mathutils.bvhtree import BVHTree
from mathutils import noise as mnoise
CACHE=sys.argv[2]+'/cache'
SC=lambda:bpy.context.scene
def grip(a,s,d):
    # 指の並びを柄の向きに合わせる。前腕のひねりを先に使う
    b=a.pose.bones;d=V(d).normalized()
    def ac(): return (b['finger5-1.'+s].head-b['finger2-1.'+s].head).normalized()
    if ac().dot(d)<0: d=-d
    f=(b['wrist.'+s].head-b['lowerarm01.'+s].head).normalized();p=(ac()-f*ac().dot(f)).normalized();q=(d-f*d.dot(f));
    if q.length>.15:
        q.normalize();an=math.degrees(math.atan2(p.cross(q).dot(f),p.dot(q)));turn(a,'lowerarm02.'+s,f,an*.8)
    p=ac();ax=p.cross(d)
    if ax.length>1e-4: turn(a,'wrist.'+s,ax,min(48,math.degrees(p.angle(d))))
def palm(a,s):
    b=a.pose.bones;return (b['finger3-1.'+s].head+b['finger3-3.'+s].tail+b['finger4-2.'+s].head+b['finger2-2.'+s].head)/4
class Body:
    def __init__(s,o,a):
        s.o,s.a=o,a;dg=bpy.context.evaluated_depsgraph_get();e=o.evaluated_get(dg).data
        n=len(o.data.vertices);s.P=np.array([v.co for v in e.vertices]);s.N=np.array([v.normal for v in e.vertices])
        k=o.data.shape_keys
        a.data.pose_position='REST';dg.update();e=o.evaluated_get(dg).data;s.R=np.array([v.co for v in e.vertices]);a.data.pose_position='POSE';dg.update()
        s.F=[tuple(p.vertices) for p in o.data.polygons];s.g={x.name:x.index for x in o.vertex_groups};s.W={}
        inv={i:n for n,i in s.g.items()};s.dom=[''] *n;best=[0]*n;bones={x.name for x in a.data.bones}
        for v in o.data.vertices:
            for x in v.groups:
                nm=inv[x.group];s.W.setdefault(nm,{})[v.index]=x.weight
                if nm in bones and x.weight>best[v.index]: best[v.index]=x.weight;s.dom[v.index]=nm
        o.hide_render=True
    def faces(s,grp,fn=lambda i:True):
        G=s.W[grp];return [f for f in s.F if all(i in G and fn(i) for i in f)]
    def mesh(s,name,F,off=0.,mat=None,sub=1,solid=0,bvh=False):
        ids=sorted({i for f in F for i in f});m={i:j for j,i in enumerate(ids)};of=np.array([off(i) if callable(off) else off for i in ids])[:,None]
        co=s.P[ids]+s.N[ids]*of;o=make(name,co,[tuple(m[i] for i in f) for f in F],mat);at=o.data.attributes.new('rest','FLOAT_VECTOR','POINT');at.data.foreach_set('vector',s.R[ids].ravel())
        if solid: q=o.modifiers.new('t','SOLIDIFY');q.thickness=solid;q.offset=1;q.use_even_offset=False
        if sub: q=o.modifiers.new('s','SUBSURF');q.levels=q.render_levels=sub
        return o
def make(name,co,F,mat=None,smooth=True):
    m=bpy.data.meshes.new(name);m.from_pydata([tuple(c) for c in co],[],F);m.update();o=bpy.data.objects.new(name,m);SC().collection.objects.link(o)
    if smooth: m.polygons.foreach_set('use_smooth',[True]*len(m.polygons))
    if mat: m.materials.append(mat)
    return o
def disp(o,size,strength,kind='CLOUDS',depth=3):
    t=bpy.data.textures.new('t',kind)
    t.noise_scale=size
    if kind=='CLOUDS': t.noise_depth=depth
    q=o.modifiers.new('d','DISPLACE');q.texture=t;q.strength=strength;q.mid_level=.5;q.texture_coords='GLOBAL';return q
# ---- 材質
def mat(name,c1,c2,rough=(.5,.8),metal=0,scale=9,bump=.25,fine=70,mud=.0,blood=.0,weave=False,edge=None,sss=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;t=m.node_tree;N,L=t.nodes,t.links;b=N['Principled BSDF'] if 'Principled BSDF' in N else next(x for x in N if x.type=='BSDF_PRINCIPLED')
    ge=N.new('ShaderNodeNewGeometry');po=ge.outputs['Position']
    def ns(s,d=6,dist=0.):
        n=N.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=s;n.inputs['Detail'].default_value=d;n.inputs['Distortion'].default_value=dist;L.new(po,n.inputs['Vector']);return n.outputs[0]
    def ramp(v,a,b_):
        r=N.new('ShaderNodeMapRange');r.inputs[1].default_value=a;r.inputs[2].default_value=b_;r.interpolation_type='SMOOTHSTEP';L.new(v,r.inputs[0]);return r.outputs[0]
    def mix(f,a,b_):
        x=N.new('ShaderNodeMix');x.data_type='RGBA'
        L.new(f,x.inputs[0]) if not isinstance(f,float) else setattr(x.inputs[0],'default_value',f)
        for v,i in ((a,6),(b_,7)):
            if isinstance(v,tuple): x.inputs[i].default_value=(*v,1)
            else: L.new(v,x.inputs[i])
        return x.outputs[2]
    def mul(a,b_,op='MULTIPLY'):
        x=N.new('ShaderNodeMath');x.operation=op
        for v,i in ((a,0),(b_,1)):
            if isinstance(v,(int,float)): x.inputs[i].default_value=v
            else: L.new(v,x.inputs[i])
        return x.outputs[0]
    col=mix(ramp(ns(scale,8,.6),.35,.68),c1,c2)
    if edge:
        pt=ramp(ge.outputs['Pointiness'],.52,.6);col=mix(mul(pt,ramp(ns(22),.35,.6)),col,edge)
    if mud:
        sp=N.new('ShaderNodeSeparateXYZ');L.new(po,sp.inputs[0]);h=N.new('ShaderNodeMapRange');h.inputs[1].default_value=mud;h.inputs[2].default_value=.05;L.new(sp.outputs[2],h.inputs[0]);col=mix(mul(h.outputs[0],ramp(ns(14,8),.3,.6)),col,(.045,.034,.026))
    if blood: col=mix(mul(ramp(ns(5.5,9,1.2),.66-blood*.2,.7-blood*.2),.85),col,(.05,.004,.004))
    L.new(col,b.inputs['Base Color']);r=N.new('ShaderNodeMapRange');r.inputs[3].default_value,r.inputs[4].default_value=rough;L.new(ns(scale*2.3),r.inputs[0]);L.new(r.outputs[0],b.inputs['Roughness']);b.inputs['Metallic'].default_value=metal
    hgt=ns(fine,8)
    if weave:
        w=N.new('ShaderNodeTexWave');w.inputs['Scale'].default_value=60;w.inputs['Distortion'].default_value=2;w.bands_direction='DIAGONAL';L.new(po,w.inputs['Vector']);hgt=mul(hgt,mul(w.outputs[1],.6),'ADD')
    hgt=mul(hgt,mul(ns(scale*1.7,4),1.6),'ADD');bp=N.new('ShaderNodeBump');bp.inputs['Strength'].default_value=bump;bp.inputs['Distance'].default_value=.01;L.new(hgt,bp.inputs['Height']);L.new(bp.outputs[0],b.inputs['Normal'])
    if sss: b.inputs['Subsurface Weight'].default_value=sss;b.inputs['Subsurface Radius'].default_value=(.012,.004,.002)
    m['b']=b.name;return m
def skin(name,base,marks,eyes,dirt=.5,sigil=False):
    # 頂点色（rest座標で塗る）を掛ける
    m=mat(name,base,tuple(c*.72 for c in base),(.38,.62),0,7,.12,160,0,0,sss=.12);t=m.node_tree;b=t.nodes[m['b']];l=b.inputs['Base Color'].links[0].from_socket
    at=t.nodes.new('ShaderNodeAttribute');at.attribute_name='paint';x=t.nodes.new('ShaderNodeMix');x.data_type='RGBA';t.links.new(at.outputs['Alpha'],x.inputs[0]);t.links.new(l,x.inputs[6]);t.links.new(at.outputs['Color'],x.inputs[7]);t.links.new(x.outputs[2],b.inputs['Base Color']);return m
def flat(name,c,rough=.4,emit=0,metal=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;b=next(x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED');b.inputs['Base Color'].default_value=(*c,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
    if emit: b.inputs['Emission Color'].default_value=(*c,1);b.inputs['Emission Strength'].default_value=emit
    return m
# ---- 布
def collide(o,th=.004):
    q=o.modifiers.new('c','COLLISION');o.collision.thickness_outer=th;o.collision.cloth_friction=12
def cloth(o,pin,frames=45,wind=(0,0,0),mass=.4,bend=.6,shrink=0,grav=1,qual=6,press=0):
    import hashlib,os
    v0=np.array([v.co for v in o.data.vertices]);key=hashlib.md5(repr((v0.round(4).tobytes(),[tuple(q.vertices) for q in o.data.polygons][::97],sorted(pin.items())[::17],frames,wind,mass,bend,shrink,grav,qual,press)).encode()).hexdigest();cf=CACHE+'/'+key+'.npy'
    if os.path.exists(cf): o.data.vertices.foreach_set('co',np.load(cf).ravel());o.data.update();return o
    g=o.vertex_groups.new(name='pin')
    for i,w in pin.items(): g.add([i],w,'REPLACE')
    q=o.modifiers.new('cl','CLOTH');s=q.settings;s.vertex_group_mass='pin';s.quality=qual;s.mass=mass;s.bending_stiffness=bend;s.tension_stiffness=20;s.compression_stiffness=20;s.shear_stiffness=8;s.shrink_min=shrink;s.air_damping=2;s.effector_weights.gravity=grav
    if press: s.use_pressure=True;s.uniform_pressure_force=press
    q.collision_settings.distance_min=.006;q.collision_settings.collision_quality=2;q.collision_settings.use_self_collision=False
    q.point_cache.frame_start=1;q.point_cache.frame_end=frames;w=None
    if any(wind):
        bpy.ops.object.effector_add(type='WIND');w=bpy.context.object;w.field.strength=V(wind).length;w.field.noise=1.5;w.rotation_euler=V(wind).to_track_quat('Z','Y').to_euler()
    for f in range(1,frames+1): SC().frame_set(f)
    dg=bpy.context.evaluated_depsgraph_get();me=bpy.data.meshes.new_from_object(o.evaluated_get(dg));o.modifiers.clear();o.data=me;SC().frame_set(1);np.save(cf,np.array([v.co for v in me.vertices],'f'))
    if w: bpy.data.objects.remove(w)
    return o
def finish(o,th=.004,sub=1):
    q=o.modifiers.new('t','SOLIDIFY');q.thickness=th;q.offset=0
    if sub: q=o.modifiers.new('s','SUBSURF');q.levels=q.render_levels=sub
def slab(B,z,half=.03):
    # 腰の高さでの体の輪郭（腕を除く）
    I=[i for i in B.W['helper-tights'] if abs(B.P[i][2]-z)<half and not B.dom[i].startswith(('upperarm','lowerarm','wrist','finger','hand'))];return B.P[I]
def skirt(B,name,z,L,mat,gap=(-.5,.5),flare=.35,pleat=9,amp=.02,off=.02,nu=150,nv=56,jag=.12,seed=0,hold=None,**k):
    # gap: 正面(-Y)を0とした開きの角度
    p=slab(B,z);c=p[:,:2].mean(0);U=[]
    for i in range(nu+1):
        t=gap[1]+(2*math.pi-(gap[1]-gap[0]))*i/nu;d=np.array([math.sin(t),-math.cos(t)]);r=np.percentile((p[:,:2]-c)@d,99)+off;U.append((t,d,r))
    co=[];F=[]
    for j in range(nv+1):
        v=j/nv
        for i,(t,d,r) in enumerate(U):
            l=L*(1-jag*(.5+.5*mnoise.noise((t*3.1,seed,0)))-jag*.6*abs(mnoise.noise((t*13,seed,3))))
            q=r+flare*v*l+amp*math.sin(t*pleat*2+seed)*min(1,v*4);xy=c+d*q;co.append((xy[0],xy[1],z-v*l*.96))
    n=nu+1
    for j in range(nv):
        for i in range(nu): F.append((j*n+i,j*n+i+1,(j+1)*n+i+1,(j+1)*n+i))
    # 裾を裂く
    F=[f for f in F if not(f[0]//n>nv*.45 and mnoise.noise(((f[0]%n)*.21,seed+9,(f[0]//n)*.03))>.42+.5*(1-(f[0]//n)/nv))]
    o=make(name,co,F,mat);cloth(o,{i:1 for i in range(n)}|{n+i:.9 for i in range(n)},**k);finish(o);return o
def drape(B,name,ring,mat,rings,pin=2,**k):
    # 同じ点数の輪を重ねた布
    co=[];F=[];n=len(ring[0]);closed=k.pop('closed',True)
    for r in ring: co+=list(r)
    for j in range(len(ring)-1):
        for i in range(n if closed else n-1): F.append((j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i))
    o=make(name,co,F,mat);cloth(o,{j*n+i:1 for j in range(pin) for i in range(n)},**k);finish(o);return o
def band(B,name,bone,t0,t1,off,mat,th=.004,grp='helper-tights',bones=None,sub=1):
    # 骨に沿った t0..t1 の区間を巻く帯
    a=B.a.data.bones[bone];h=np.array(a.head_local);e=np.array(a.tail_local) if bones is None else np.array(B.a.data.bones[bones].tail_local);d=e-h;l=d@d;s=bone.split('.')[-1]
    side=(lambda i:B.R[i][0]>0) if s=='L' else (lambda i:B.R[i][0]<0) if s=='R' else (lambda i:True)
    limb=('upperarm','lowerarm','wrist','finger','meta','hand') if 'arm' in bone else ('upperleg','lowerleg','foot','toe')
    return B.mesh(name,B.faces(grp,lambda i:side(i) and B.dom[i].startswith(limb) and t0<=(B.R[i]-h)@d/l<=t1),off,mat,sub,th)
def rod(name,a,b,r,mat,n=14,r2=None):
    a,b=V(a),V(b);R=axes(b-a) if (b-a).length>1e-6 else Matrix.Identity(3);r2=r if r2 is None else r2
    co=[p+R@V((math.cos(i/n*6.28319)*q,math.sin(i/n*6.28319)*q,0)) for p,q in ((a,r),(b,r2)) for i in range(n)]
    o=make(name,co,[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]+[tuple(range(n-1,-1,-1)),tuple(range(n,2*n))],mat);o.data.polygons.foreach_set('use_smooth',[k<n for k in range(n+2)]);return o
def box(name,M,size,mat,bev=.01,dsp=.004):
    bpy.ops.mesh.primitive_cube_add(size=1);o=bpy.context.object;o.matrix_world=M@Matrix.Diagonal((*size,1));bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(mat)
    q=o.modifiers.new('b','BEVEL');q.width=bev;q.segments=3
    if dsp: q=o.modifiers.new('s','SUBSURF');q.subdivision_type='SIMPLE';q.levels=q.render_levels=4;disp(o,.05,dsp)
    return o
def axes(d,up=(0,0,1)):
    z=V(d).normalized();x=V(up).cross(z);x=x.normalized() if x.length>.01 else V((1,0,0));y=z.cross(x);return Matrix((x,y,z)).transposed()
def hammer(p,d,L0,L1,M,roll=0,size=1):
    # 柄を p を通して d 向き（頭の側）に置く
    p,d=V(p),V(d).normalized();h=p+d*L1;R=(axes(d)@Matrix.Rotation(roll,3,'Z')).to_4x4()
    rod('haft',p-d*L0,h+d*.05,.0165,M['wood']);T=lambda x,y,z:Matrix.Translation(h)@R@Matrix.Translation((x,y,z))
    s=size;box('head',T(0,0,0),(.27*s,.125*s,.135*s),M['iron'],.014,.012);box('face',T(.15*s,0,0),(.055*s,.155*s,.165*s),M['iron'],.012,.01);box('ba',T(.055*s,0,0),(.022,.14*s,.15*s),M['brass'],.004,.002);box('bb',T(-.075*s,0,0),(.022,.14*s,.15*s),M['brass'],.004,.002)
    e=h+R.to_3x3()@V((-.13*s,0,0));rod('spike',e,e+R.to_3x3()@V((-.24*s,0,-.05)),.052*s,M['iron'],4,.004)
    for i in range(9): rod('w',p-d*(L0*.9-i*.022),p-d*(L0*.9-i*.022-.018),.0205,M['wrap'],12)
    for i in range(5): rod('w',h-d*(.1+i*.02),h-d*(.115+i*.02),.022,M['wrap'],12)
    rod('cap',p-d*(L0+.03),p-d*(L0-.02),.022,M['iron'],10);return h
def strands(name,roots,dirs,mat,L=.4,steps=26,per=30,spread=.012,rad=.0011,grav=.09,noise=.35,bvh=None,wind=(0,0,0),curl=0,seed=1,clump=.75,taper=1,gap=.006,gate=None):
    rng=np.random.default_rng(seed);P=[];n=0
    for r,d in zip(roots,dirs):
        l=L*(rng.uniform(.65,1.1));p=np.array(r,float);v=np.array(d,float);v/=np.linalg.norm(v)+1e-9;st=l/steps;C=[p.copy()];ph=rng.uniform(0,6.28);sd=rng.uniform(0,99)
        for k in range(steps):
            v=v+np.array((wind[0],wind[1],wind[2]-grav*(1+k*.12)))+noise*.12*np.array(mnoise.noise_vector((p[0]*9+sd,p[1]*9,p[2]*5)));v/=np.linalg.norm(v);p=p+v*st
            if bvh:
                q,nn,_,ds=bvh.find_nearest(V(p),.12)
                if q is not None:
                    s=(V(p)-q).dot(nn)
                    if s<gap: p=np.array(q+nn*gap);w=v-np.array(nn)*min(0,v@np.array(nn));v=w/(np.linalg.norm(w)+1e-9)
            if gate: p=gate(p)
            C.append(p.copy())
        C=np.array(C);T=np.linspace(0,1,steps+1)[:,None]
        for _ in range(per):
            o=rng.normal(0,1,3)*spread;e=rng.normal(0,1,3)*spread*.45;w=o*(1-T)**.6*(1-clump*T)+e*T;ln=rng.uniform(.72,1);wv=np.array([mnoise.noise_vector((sd+_*.13,t*5,0)) for t in T[:,0]])*spread*.5*T
            Q=C+w+wv
            if gate: Q=np.array([gate(x) for x in Q])
            m=max(4,int((steps+1)*ln));P.append(Q[:m])
    cu=bpy.data.hair_curves.new(name);cu.add_curves([len(p) for p in P]);cu.attributes['position'].data.foreach_set('vector',np.concatenate(P).astype('f').ravel())
    ra=cu.attributes.get('radius') or cu.attributes.new('radius','FLOAT','POINT');ra.data.foreach_set('value',np.concatenate([rad*(1-taper*.8*np.linspace(0,1,len(p))**2) for p in P]).astype('f'));o=bpy.data.objects.new(name,cu);SC().collection.objects.link(o);cu.materials.append(mat);return o
def hairmat(name,c,rough=.32):
    m=bpy.data.materials.new(name);m.use_nodes=True;t=m.node_tree;b=next(x for x in t.nodes if x.type=='BSDF_PRINCIPLED');h=t.nodes.new('ShaderNodeBsdfHairPrincipled');h.parametrization='COLOR';h.inputs['Color'].default_value=(*c,1);h.inputs['Roughness'].default_value=rough;h.inputs['Radial Roughness'].default_value=.4;h.inputs['Random Roughness'].default_value=.3;o=next(x for x in t.nodes if x.type=='OUTPUT_MATERIAL');t.links.new(h.outputs[0],o.inputs[0]);return m
def tree(*obs):
    dg=bpy.context.evaluated_depsgraph_get();co=[];F=[]
    for o in obs:
        e=o.evaluated_get(dg);me=e.to_mesh();n=len(co);co+=[o.matrix_world@v.co for v in me.vertices];F+=[tuple(n+i for i in p.vertices) for p in me.polygons]
    return BVHTree.FromPolygons(co,F)
