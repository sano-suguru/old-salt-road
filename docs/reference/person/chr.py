import sys,time;sys.path.insert(0,sys.argv[1])
from dress import *
K=int(sys.argv[3]);W=int(sys.argv[4]) if len(sys.argv)>4 else 520;SM=int(sys.argv[5]) if len(sys.argv)>5 else 24;T0=time.time()
def log(*a): print('LOG',round(time.time()-T0,1),*a,flush=True)
o,a=person(K);b=a.pose.bones
M=dict(iron=mat('iron',(.09,.09,.1),(.2,.19,.18),(.32,.62),1,14,.35,60,edge=(.5,.48,.45),blood=.25),brass=mat('brass',(.2,.12,.045),(.1,.06,.03),(.35,.6),1,14,.3,60,edge=(.6,.42,.18)),wood=mat('wood',(.05,.03,.02),(.02,.013,.01),(.5,.8),0,20,.4,40),
 wrap=mat('wrap',(.12,.095,.07),(.05,.036,.028),(.8,.95),0,20,.6,60,weave=True,blood=.3),leather=mat('leather',(.028,.02,.017),(.011,.009,.009),(.36,.62),0,8,.35,55,mud=.5,edge=(.12,.075,.045)),strap=mat('strap',(.075,.036,.02),(.03,.016,.011),(.4,.7),0,12,.35,60,edge=(.2,.11,.06)),
 cloth=mat('cloth',(.03,.028,.03),(.014,.013,.015),(.8,.95),0,6,.5,50,mud=.55,weave=True),red=mat('red',(.16,.009,.008),(.05,.004,.005),(.75,.95),0,6,.5,50,mud=.5,weave=True),rag=mat('rag',(.12,.1,.08),(.045,.038,.032),(.85,.97),0,7,.6,45,mud=.6,weave=True,blood=.35),bone=mat('bone',(.5,.42,.3),(.2,.14,.085),(.45,.7),0,16,.5,50),
 iris=flat('iris',(.25,.2,.1),.1),white=flat('white',(.42,.36,.32),.12),black=flat('black',(.004,.004,.004),.25))
# ---- 武器を握る
if K==0: hd=V((.18,.95,.34)).normalized()
elif K==1: hd=V((-.05,.03,1)).normalized()
else: hd=V((.02,-.03,-1)).normalized()
grip(a,'R',hd)
if K==2:
    pr=palm(a,'R');reach(a,'wrist.L','upperarm01.L','lowerarm01.L',b['wrist.L'].head+(pr+V((0,0,.1))-palm(a,'L')),(1,.2,-.5));grip(a,'L',hd)
if K==1: grip(a,'L',(.1,-1,-.2))
if K==0: grip(a,'L',(.3,-1,0))
B=Body(o,a);H=B.R[:,2].max();R,P=B.R,B.P
TB=('spine','breast','clavicle','shoulder','pelvis','root','upperleg','neck');torso=lambda i:B.dom[i].startswith(TB)
col=B.mesh('col',B.faces('helper-tights'),.004);col.hide_render=True;hd0=B.mesh('hcol',B.faces('body',lambda i:R[i][2]>.8*H),.002);hd0.hide_render=True;collide(col,.006);collide(hd0,.004)
pr=palm(a,'R')
# ---- 肌
E0=np.array(a.data.bones['eye.L'].head_local);HB=np.array(a.data.bones['head'].head_local)
def paint(o,kind):
    r=np.empty(len(o.data.vertices)*3,'f');o.data.attributes['rest'].data.foreach_get('vector',r);r=r.reshape(-1,3);c=np.zeros((len(r),4),'f')
    def add(m,col): 
        m=np.clip(m,0,1)[:,None];c[:,:3]=c[:,:3]*(1-m)+np.array(col)*m;c[:,3:]=np.maximum(c[:,3:],m)
    e=np.hypot((np.abs(r[:,0])-E0[0])/1.25,(r[:,2]-E0[2]+.002));f=(r[:,1]<E0[1]+.03)
    add((1-np.clip((e-.007)/.012,0,1))*(.62 if kind==1 else .5)*f,(.05,.016,.016))
    lp=B.W.get('lips',{});ids=sorted(o['ids']);add(np.array([.75 if i in lp else 0 for i in ids]),(.2,.055,.05) if kind==1 else (.17,.075,.06))
    # 頬のこけ
    g=np.hypot((np.abs(r[:,0])-.05)/.8,(r[:,2]-E0[2]+.068)/1.5);add((1-np.clip(g/.022,0,1))*.3*f,(.12,.06,.045))
    if kind==1:
        u=np.array(a.data.bones['upperarm01.L'].head_local);w=np.array(a.data.bones['wrist.L'].head_local);d=w-u;x=r.copy();x[:,0]=np.abs(x[:,0]);t=(x-u)@d/(d@d);n=np.array([mnoise.noise((q[0]*28,q[1]*28,q[2]*28)) for q in x]);arm=np.array([B.dom[i].startswith(('upperarm','lowerarm','wrist','finger','meta')) for i in ids])
        add(np.clip((t-.62+n*.16)*9,0,1)*arm*.93,(.012,.009,.01))
    at=o.data.attributes.new('paint','FLOAT_COLOR','POINT');at.data.foreach_set('color',c.ravel())
def body(fn,m):
    F=B.faces('body',fn);s=B.mesh('skin',F,0,m,2);s['ids']=sorted({i for f in F for i in f});paint(s,K);return s
tone=[(.3,.17,.115),(.42,.29,.235),(.36,.25,.2)][K];SK=skin('skin',tone,None,None)
arm=('upperarm','lowerarm','wrist','finger','meta','hand')
if K==1: vis=lambda i:B.dom[i].startswith(arm) or R[i][2]>(.735 if R[i][1]<-.01 else .66)*H or R[i][2]<.46*H
else: vis=lambda i:B.dom[i].startswith(('wrist','finger','meta')) or R[i][2]>.8*H
body(vis,SK)
for s,x in (('l',1),('r',-1)):
    ey=B.mesh('eye',B.faces(f'helper-{s}-eye'),0,M['white'],2);r=np.empty(len(ey.data.vertices)*3,'f');ey.data.attributes['rest'].data.foreach_get('vector',r);r=r.reshape(-1,3);c=r.mean(0);ey.data.materials.append(M['iris']);ey.data.materials.append(M['black']);rr=np.hypot(r[:,0]-c[0],r[:,2]-c[2])*(1+9*(r[:,1]>c[1]))
    for p in ey.data.polygons: q=rr[list(p.vertices)].mean();p.material_index=2 if q<.0028 else 1 if q<.0062 else 0
    for n in (1,2): B.mesh('lash',B.faces(f'helper-{s}-eyelashes-{n}'),0,M['black'],1)
log('body')
# ---- 共通の部品
def boots(top,m):
    q=B.mesh('boot',B.faces('helper-tights',lambda i:R[i][2]<top),lambda i:.009+.004*(R[i][2]<.12)+.01*max(0,(R[i][2]-top+.05)/.05),m,2,.006);disp(q,.045,.007)
    for s in 'LR':
        for t0,t1 in ((.2,.27),(.42,.49),(.66,.73)): band(B,'st','lowerleg01.'+s,t0*.9,t1*.9,.019,M['strap'],.004,bones='lowerleg02.'+s)
        for t0,t1 in ((-.13,.16),(.0,.1)): kn=band(B,'kn','lowerleg01.'+s,t0,t1,.026+.005*(t1<.12),M['iron'],.005,bones='lowerleg02.'+s);disp(kn,.05,.004)
        # 靴底
        ids=[i for i in B.W['helper-tights'] if R[i][2]<.035 and (R[i][0]>0)==(s=='L')];q=P[ids];f=[tuple(x) for x in B.faces('helper-tights',lambda i:R[i][2]<.045 and (R[i][0]>0)==(s=='L'))];B.mesh('sole',f,.013,M['leather'],1,.006)
def wraps(s,t0,t1,m=None):
    q=band(B,'wr','lowerarm01.'+s,t0,t1,.004,m or M['wrap'],.003,bones='lowerarm02.'+s,sub=2);disp(q,.018,.006);return q
def bracer(s):
    q=band(B,'br','lowerarm01.'+s,.12,.98,.009,M['leather'],.005,bones='lowerarm02.'+s,sub=2);disp(q,.05,.004)
    for t0,t1 in ((.2,.42),(.45,.67),(.7,.95)): q=band(B,'br','lowerarm01.'+s,t0,t1,.016,M['iron'],.004,bones='lowerarm02.'+s,sub=2);disp(q,.04,.004)
def pauldron(s,n=4,r=.105,sp=0):
    # 肩に重ねる板
    x=1 if s=='L' else -1;p=b['upperarm01.'+s].head.copy();e=b['lowerarm01.'+s].head.copy();d=(e-p).normalized();out=V((x,-.1,.55)).normalized();ax=axes(d,out)
    for j in range(n):
        c=p+d*(.045*j-.035)+out*.004*(n-j);co=[];F=[];nu,nv=20,7;rr=r*(1-.05*j)
        for v in range(nv):
            for u in range(nu+1):
                th=math.radians(-112+224*u/nu);f=v/(nv-1);rad=rr*(.35+.65*math.sin(f*1.5+.07)) if j==0 else rr*(.93+.09*f);q=ax@V((0,0,(f*.085 if j else f*.1-.03)));co.append(c+q+(out*math.cos(th)+d.cross(out)*math.sin(th)*1.05)*rad)
        for v in range(nv-1):
            for u in range(nu): F.append((v*(nu+1)+u,v*(nu+1)+u+1,(v+1)*(nu+1)+u+1,(v+1)*(nu+1)+u))
        q=make('pl',co,F,M['iron']);t=q.modifiers.new('t','SOLIDIFY');t.thickness=.006;t.offset=1;t=q.modifiers.new('b','BEVEL');t.width=.002;t.limit_method='ANGLE';t=q.modifiers.new('s','SUBSURF');t.levels=t.render_levels=2;disp(q,.045,.007)
        rim=[co[(nv-1)*(nu+1)+u] for u in range(nu+1)]
        for u in range(nu): rod('rim',rim[u],rim[u+1],.0045,M['brass'],6)
def ring_neck(rs):
    c=b['neck01'].head;out=[]
    for rad,dz,dy,wob,sx in rs:
        l=[]
        for i in range(96):
            t=2*math.pi*i/96;w=1+wob*mnoise.noise((math.sin(t)*2.2+dz*17,math.cos(t)*2.2,rad*30));l.append((c.x+math.sin(t)*rad*sx*w,c.y+dy-math.cos(t)*rad*w,c.z+dz+wob*.05*mnoise.noise((t*2,dz*30,1))))
        out.append(l)
    return out
def belt(z,off,m,h=.022,buckle=True):
    p=slab(B,z);c=p[:,:2].mean(0);co=[];n=64
    for e in (-h,h):
        for i in range(n):
            t=2*math.pi*i/n;d=np.array([math.sin(t),-math.cos(t)]);r=np.percentile((p[:,:2]-c)@d,99)+off;co.append((*(c+d*r),z+e+.012*math.sin(t+.6)))
    q=make('belt',co,[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],m);t=q.modifiers.new('t','SOLIDIFY');t.thickness=.008;t=q.modifiers.new('s','SUBSURF');t.levels=t.render_levels=1
    if buckle: f=V(co[0]);box('bk',Matrix.Translation((f.x,f.y-.006,z+.006)),(.06,.014,.065),M['brass'],.004,.003)
    return lambda t,dz=0:V((*(c+np.array([math.sin(t),-math.cos(t)])*(np.percentile((p[:,:2]-c)@np.array([math.sin(t),-math.cos(t)]),99)+off+.012)),z+dz))
def spikes(at,n,L=.2,dirz=(.1,0,-1),sp=.032):
    for i in range(n):
        p=at+V((i*sp,-.005*i,0));d=(V(dirz)+V((.06*(i-n/2),0,0))).normalized();rod('sp',p,p+d*L,.0105,M['iron'],4,.002);rod('sh',p-d*.012,p,.019,M['iron'],8)
def scalp(pred=lambda r,n:True,n=170,seed=0):
    rng=np.random.default_rng(seed);I=[i for i in B.W['scalp'] if i in B.W['body'] and pred(R[i],B.N[i])];I=rng.choice(I,min(n,len(I)),replace=False);return P[I]+B.N[I]*.002,B.N[I],R[I]
def facehair(name,pred,m,L,per,n,d,rad=.0005,spread=.004,grav=.1,seed=3):
    I=[i for i in B.W['body'] if pred(R[i],B.N[i])];rng=np.random.default_rng(seed);I=rng.choice(I,n,replace=len(I)<n);q=np.array([V(d)+V(B.N[i])*.6 for i in I]);return strands(name,P[I],q,m,L,8,per,spread,rad,grav,.4,None,(0,0,0),0,seed,.3)
CAM=((0,-5.4,.62),(.0,0,.98),80)
def lamp(p,s=1):
    c=V(p);rod('h',c+V((0,0,.02)),c,.004,M['iron'],6)
    for z,r in ((-.02,.035),(-.045,.05),(-.215,.05)): rod('lt',c+V((0,0,z)),c+V((0,0,z-.018)),r*.75 if z>-.03 else r,M['iron'],8)
    for i in range(6): t=i*math.pi/3;d=V((math.cos(t)*.044,math.sin(t)*.044,0));rod('lr',c+d+V((0,0,-.05)),c+d+V((0,0,-.22)),.0045,M['iron'],6)
    rod('fl',c+V((0,0,-.2)),c+V((0,0,-.12)),.017,flat('fl',(1,.42,.12),.5,14),8,.002)
    l=bpy.data.objects.new('ll',bpy.data.lights.new('ll','POINT'));SC().collection.objects.link(l);l.data.energy=9;l.data.color=(1,.5,.2);l.data.shadow_soft_size=.05;l.location=c+V((0,-.0,-.14))
Q=a.pose.bones['head'].matrix@a.data.bones['head'].matrix_local.inverted()
def hoodie(m,front=.075,r=.128,th=.005,seed=0,drop=.0):
    # 頭の骨に付けた頭巾。前の縁は顔より前へ出す
    c=V((0,HB[1]-.0,E0[2]+.012));co=[];F=[];nu,nv=56,22
    for j in range(nv):
        v=j/(nv-1);y=E0[1]-front+(.29+front)*v;rr=r*(1.04-.1*math.sin(v*3)*0)*math.sqrt(max(.03,1-max(0,(v-.45)/.55)**2.4))
        for i in range(nu):
            t=math.radians(-158+316*i/(nu-1));x=math.sin(t)*rr*(.86+.1*max(0,-math.cos(t)));z=math.cos(t)*rr*1.13+.035*math.exp(-(t/.5)**2)*(1-v)-.05*max(0,-math.cos(t))+.0
            yy=y+.05*max(0,-math.cos(t))*(1-v)+.03*math.cos(t)*0;f=.009*mnoise.noise((t*2.3,v*3,seed))+.006*mnoise.noise((t*7,v*2,seed+4))
            co.append(Q@(c+V((x*(1+f*6),yy-c.y-HB[1]*0,z+f*2))+V((0,HB[1]*0,0))) )
    for j in range(nv-1):
        for i in range(nu-1): F.append((j*nu+i,j*nu+i+1,(j+1)*nu+i+1,(j+1)*nu+i))
    o=make('hood',co,F,m);disp(o,.07,.018);finish(o,th,2);return o
exec(open(sys.argv[1]+'/pilgrim.py').read())
exec(open(sys.argv[1]+'/points.py').read())
