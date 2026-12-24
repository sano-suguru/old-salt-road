import numpy as np,math,sys
from PIL import Image
# 1単位=ゲームの1画素。x=見る人の右, y=奥, z=上。人物は手前(-y)を向く
MAT=['skin','hair','red','ink','white','gold','steel','wood','suit','cross','face']
RAMP=dict(skin=['#6a3a4c','#c08478','#ecc3ac'],hair=['#5a6190','#a9b3d8','#f3f5ff'],red=['#3d0a20','#7d142b','#c2243a'],ink=['#0c0d1a','#222845','#3f4a72'],white=['#6a6176','#b0a3a0','#e9dfcd'],
 gold=['#74431f','#cf9336','#ffe48f'],steel=['#36436a','#8a9fc0','#f1fbff'],wood=['#2e1c22','#5d3a2c','#94643c'],suit=['#11142a','#272d4d','#4b5684'],face=['#8f5560','#d79a8b','#f7d6bf'],cross=['#6d0f24','#a51b30','#c2243a'])
hx=lambda h:[int(h[i:i+2],16) for i in(1,3,5)]
P=[];N=[];M=[];C=[]
def add(p,n,m,closed=True):
    p=np.asarray(p,float).reshape(-1,3);n=np.asarray(n,float).reshape(-1,3);n=n/np.maximum(np.linalg.norm(n,axis=1),1e-6)[:,None]
    P.append(p);N.append(n);M.append(np.full(len(p),MAT.index(m)) if isinstance(m,str) else np.asarray(m).ravel());C.append(np.full(len(p),closed))
def spline(K,n):
    K=np.asarray(K,float);t=np.linspace(0,len(K)-1,n);i=np.clip(t.astype(int),0,len(K)-2);f=(t-i)[:,None];g=lambda j:K[np.clip(j,0,len(K)-1)]
    a,b,c,d=g(i-1),g(i),g(i+1),g(i+2);return .5*(2*b+(c-a)*f+(2*a-5*b+4*c-d)*f**2+(3*b-a-3*c+d)*f**3)
def loft(K,m,na=48,up=(0,0,1),step=.25):
    """K: (x,y,z,rx,ry)の列。軸に沿った楕円断面の立体"""
    K=np.asarray(K,float);L=np.linalg.norm(np.diff(K[:,:3],axis=0),axis=1).sum();n=max(8,int(L/step));k=spline(K,n);c=k[:,:3];r=np.maximum(k[:,3:5],.0)
    d=np.gradient(c,axis=0);d/=np.linalg.norm(d,axis=1)[:,None];X=np.array([1.,0,0])-d*d[:,:1];bad=np.linalg.norm(X,axis=1)<.3;X[bad]=np.cross(d[bad],[0,1,0]);X/=np.linalg.norm(X,axis=1)[:,None];Y=np.cross(d,X)
    a=np.linspace(0,2*np.pi,na,endpoint=False);ca,sa=np.cos(a)[None,:,None],np.sin(a)[None,:,None]
    p=c[:,None]+X[:,None]*ca*r[:,None,:1]+Y[:,None]*sa*r[:,None,1:];nn=X[:,None]*ca*r[:,None,1:]+Y[:,None]*sa*r[:,None,:1];slope=np.gradient(r.mean(1))/step;nn=nn/np.maximum(np.linalg.norm(nn,axis=2,keepdims=True),1e-6)-d[:,None]*slope[:,None,None]*.7
    add(p,nn,m);
    for e,s in((0,-1),(-1,1)):
        q=np.linspace(0,1,8)[:,None,None];pp=c[e]+X[e]*ca*r[e,0]*q+Y[e]*sa*r[e,1]*q;add(pp,np.broadcast_to(d[e]*s,pp.shape),m)
def ball(c,r,m,n=40):
    u,v=np.meshgrid(np.linspace(0,np.pi,n),np.linspace(0,2*np.pi,2*n));d=np.stack([np.sin(u)*np.cos(v),np.sin(u)*np.sin(v),np.cos(u)],-1);r=np.asarray(r,float)*np.ones(3);add(np.asarray(c)+d*r,d/r,m)
def sheet(rows,m,nu=90,nv=120,paint=None):
    """rows: 上から下への輪郭の列。各行は横に並ぶ点"""
    R=np.array([spline(r,nu) for r in rows]);G=np.stack([spline(R[:,i],nv) for i in range(nu)],1);n=np.cross(np.gradient(G,axis=1),np.gradient(G,axis=0));mm=m
    if paint is not None:
        U,V=np.meshgrid(np.linspace(-1,1,nu),np.linspace(0,1,nv));mm=np.where(paint(U,V),MAT.index('cross'),MAT.index(m))
    add(G,n,mm,False)
def limb(a,b,L1,L2,bend):
    """付け根aから先端bへ、関節をbendの向きへ曲げる"""
    a,b,bend=(np.asarray(v,float) for v in(a,b,bend));d=b-a;D=min(np.linalg.norm(d),L1+L2-.05);u=d/np.linalg.norm(d);x=(D*D+L1*L1-L2*L2)/(2*D);h=math.sqrt(max(L1*L1-x*x,0));w=bend-u*(bend@u);w/=np.linalg.norm(w);return a+u*x+w*h,a+u*D
def figure(walk=None,idle=0.,bare=True):
    sk='skin' if bare else 'suit';P.clear();N.clear();M.clear();C.clear();v=lambda *a:np.array(a,float);tau=2*np.pi
    if walk is None:
        b=.35*math.sin(idle*tau);hip=v(.7,0,27.5);fr,fl=v(3.0,1.2,1.6),v(-4.6,-2.6,1.6);sw=lambda k:.7*math.sin(idle*tau-k*1.1);lean=0;tw=0
    else:
        w=walk*tau;b=.8*abs(math.cos(w))-.5;hip=v(.3*math.sin(w),0,27.2+b);f=lambda q:v(0,-6.2*math.cos(q),1.6+3.4*max(0,-math.sin(q)));fr,fl=f(w)+v(1.7,0,0),f(w+np.pi)+v(-1.7,0,0);sw=lambda k:1.3*math.sin(2*w-k*1.2);lean=1.3;tw=math.sin(w)
    # 脚: 腿だけ少し太く、膝から下は長靴でまっすぐ細く
    for s,ft in((1,fr),(-1,fl)):
        h=hip+v(2.0*s,0,-.6);kn,an=limb(h,ft,12.6,13.6,(.1*s,-1,0));m=lambda t:h+(kn-h)*t;q=lambda t:kn+(an-kn)*t
        loft([(*h,2.5,2.6),(*m(.5),2.25,2.3),(*m(1),1.7,1.8)],sk);loft([(*m(.72),2.1,2.15),(*q(.0),1.75,1.85),(*q(.35),1.75,1.95),(*q(.75),1.2,1.3),(*q(1),1.2,1.35)],'ink');loft([(*an,1.2,1.3),(*(an+v(0,-3,-.9)),.95,.7)],'ink')
        for t in(.06,.6): ball(q(t)+v(.3*s,-1.75+.75*t,0),.66,'steel',14)
    B=lambda x,y,z:v(x,y-lean*max(0,z-28)/20,z+b*.9)
    lo=lambda K,m,*a:loft([(*B(*k[:3]),*k[3:]) for k in K],m,*a);ba=lambda c,r,m:ball(B(*c),r,m)
    lo([(.5,0,25.3,3.0,2.6),(.6,0,27.8,4.3,3.0),(.35,0,30.5,3.5,2.6),(0,0,33.5,2.4,2.0),(-.3,-.2,36.5,3.0,2.4),(-.5,-.5,39.2,3.8,2.9),(-.5,-.1,42,3.6,2.0),(-.4,0,43.6,2.0,1.5)],'suit')
    for s in(-1,1): ba((-.5+1.65*s,-1.9,39.2),(1.7,1.4,1.6),'suit')
    lo([(.2,0,31.2,3.6,2.75),(.15,0,32.3,3.1,2.5)],'gold')
    lo([(-.4,0,42.5,1.7,1.4),(-.3,-.2,46.4,1.2,1.2)],'skin');lo([(-4.5,0,42,1.4,1.4),(-.4,0,43.1,1.8,1.4),(3.5,0,41.7,1.4,1.4)],sk)
    # 槌: 柄を握る手の位置から決める
    g=B(-12.6,-3.6-1.2*tw,38.5+.4*tw);ax=v(-.05,.02,1);ax/=np.linalg.norm(ax);K=lambda t:g+ax*t;lo2=37 if walk is None else 25;hi=21 if walk is None else 25
    loft([(*K(-lo2),.75,.75),(*K(hi+2),.75,.75)],'wood',16);loft([(*K(-lo2),.3,.3),(*K(-lo2+3),1.1,1.1)],'steel',16);h=K(hi)
    loft([(*(h+v(-6.4,-.6,-.4)),2.8,2.8),(*(h+v(-4.4,-.4,-.3)),2.5,2.5),(*(h+v(-4,-.4,-.3)),1.5,1.5),(*(h+v(1,0,0)),1.5,1.5),(*(h+v(4,.3,.2)),1.0,1.0),(*(h+v(7.4,.6,-.6)),.1,.1)],'steel',28);loft([(*h,1.2,1.2),(*(h+v(-.2,0,6)),.15,.15)],'steel',16);ball(h+v(0,-1.2,0),1.25,'gold')
    loft([(*K(hi-2),1.15,1.15),(*K(hi-6),1.1,1.1)],'red',16);loft([(*K(hi-4),.8,.8),(*(K(hi-7)+v(2.2,1.5,0)),.7,.7),(*(K(hi-9.5)+v(3.6+sw(1),2,0)),.2,.2)],'red',16)
    r=B(3.7,0,41.6);l=B(-4.7,0,42);lh=B(7.4,-2.4+4*tw,28.6+.8*abs(tw)) if walk is not None else B(7.6,-1.8,28)
    e,q=limb(l,g,7,8,(-.3,.5,-1));loft([(*l,1.6,1.6),(*(l+(e-l)*.7),1.3,1.3)],sk);loft([(*(l+(e-l)*.55),1.55,1.55),(*e,1.35,1.35),(*g,1.2,1.2)],'ink');ball(g,1.5,'ink')
    e,q=limb(r,lh,7.2,7.6,(.6,1,0));loft([(*r,1.6,1.6),(*(r+(e-r)*.7),1.3,1.3)],sk);loft([(*(r+(e-r)*.5),1.55,1.55),(*e,1.3,1.3),(*q,1.1,1.1)],'ink');ball(q,1.35,'ink')
    # 頭: 顔は平らな明るい一面だけで、目鼻は描かない
    ba((-.35,-.7,49.2),(2.8,2.9,3.6),'face');ba((-.2,.7,50.4),(3.8,3.7,4.0),'hair')
    lo([(-2.9,-1.6,51.8,1.0,1.6),(-3.6,-1.7,48.5,.95,1.5),(-3.9,-1.6,44.5,.6,1.0),(-3.7,-1.8,41.5,.1,.1)],'hair');lo([(2.6,-1.6,51.8,1.0,1.6),(3.1,-1.6,48.8,.9,1.4),(3.3,-1.4,45.6,.1,.1)],'hair');lo([(1.8,-2.6,53,.9,1.1),(-.6,-3.5,51.8,1.2,.8),(-2.6,-2.9,49.9,.2,.3)],'hair')
    lo([(0,2.4,52,3.4,2.2),(.6,4.2,47,3.6,2.0),(2+.4*sw(1),5.8,41,3.3,1.7),(4.2+sw(1.6),7.4,35,2.3,1.3),(7+1.5*sw(2.2),9,30.5,.2,.2)],'hair')
    S=lambda rows,m,**k:sheet([[B(*p) if p[2]>28 else v(*p)+v(0,0,b*.5) for p in r] for r in rows],m,**k)
    # 外套: 左肩から後ろへ流れる1枚。裾は折れて尖る
    d1,d2,d3=sw(1),sw(2),sw(3)
    S([[(-3.4,1.8,42.8),(0,2.6,43.4),(4.6,1.6,42.8),(5.6,-.8,41.6)],[(-3.2,3.6,36),(1,5,36),(6.2,3.8,36.4),(8,.6,37)],[(-2.6+d1,5.8,26),(1.6+d1,9.4,27),(8+d1,7.2,28),(11.2+d1,3.2,30)],[(-1+d2,7.4,14),(4+d2,12.6,16),(10+d2,10,19),(15+d2,6.4,22.5)],[(2+d3,8,3),(4.6+d3,14.6,10.5),(12+d3,12,9.5),(19.6+1.4*d3,9.8,19)]],'red')
    ba((4.2,-.4,42.4),(2.3,2.2,1.5),'red');ba((2.3,-2.1,42.2),1.05,'gold')
    # 黒い裾: 体重を乗せた側と後ろだけを覆い、踏み出す脚は見せる
    sy=0 if walk is None else 1.6*tw
    S([[(1.4,-2.9,31.6),(3.7,-1.4,31.6),(3.5,1.8,31.6),(0,3,31.6),(-2.6,1.8,31.6)],[(2.2,-4,25),(5.4,-1.8,25),(5,2.8,25),(0,4.6,25),(-4,2.8,25)],[(3.0,-4-sy,18),(6.4,-1.8-sy,18),(6,4,18),(.4,6+sy,18),(-4.6,4+sy,18)],[(4.6,-3-sy,11.5),(7+.4*d1,-1.2-sy,13),(6.4+.4*d2,5,10),(1+.5*d2,7.6+sy,12.5),(-3.6+.5*d1,6+sy,10)]],'ink')
    cr=lambda U,V:((np.abs(U)<.36)&(V>.14)&(V<.78))|((np.abs(V-.3)<.055)&(np.abs(U)<.9))
    k=-1.6*abs(tw)
    S([[(-2.1,-2.9,31.6),(0,-3.4,31.6),(2.1,-2.9,31.6)],[(-2.4,-3.9+k*.5,25),(-.2,-4.5+k*.5,25),(2.1,-3.8+k*.5,25)],[(-2.7+.3*d1,-4.7+k,17),(-.6+.3*d1,-5.3+k,16.5),(1.7+.3*d1,-4.5+k,17)],[(-1.6+.5*d2,-5+k*1.2,9.5),(-1.0+.5*d2,-5.3+k*1.2,8.4),(-.4+.5*d2,-5+k*1.2,9.5)]],'white',paint=cr)
    # 後光
    hc=B(-.2,4.2,53.4);R0=7.9;tl=.12;a=np.linspace(-.64*np.pi,.64*np.pi,60);pt=lambda t,r:hc+v(math.sin(t)*r,math.cos(t)*r*tl,math.cos(t)*r)
    loft([(*pt(t,R0),.85,.85) for t in a],'gold',16)
    for t,l in((-.6,2.6),(-.42,3.8),(-.21,3),(0,7),(.21,3),(.42,3.8),(.6,2.6)): t*=np.pi;loft([(*pt(t,R0+.4),1.0,1.0),(*pt(t,R0+l*.55),.75,.75),(*pt(t,R0+l+.6),.15,.15)],'steel',16)
def build(**k):
    global PP,NN,MM,CC
    figure(**k);PP,NN,MM,CC=map(np.concatenate,(P,N,M,C))
def render(rot,W=76,H=92,pitch=27,flat=False,ss=3,foot=(38,84)):
    c,s=math.cos(rot),math.sin(rot);R=np.array([[c,-s,0],[s,c,0],[0,0,1]]);p=PP@R.T;n=NN@R.T;sp,cp=math.sin(math.radians(pitch)),math.cos(math.radians(pitch))
    vd=n@np.array([0,-cp,sp]);n=np.where((~CC&(vd<0))[:,None],-n,n);ok=(vd>-.05)|~CC;p,n,m=p[ok],n[ok],MM[ok]
    X=np.floor((p[:,0]+foot[0])*ss).astype(int);Y=np.floor((foot[1]-p[:,2]*cp-p[:,1]*sp)*ss).astype(int);D=-p[:,1]*cp+p[:,2]*sp
    ok=(X>=0)&(Y>=0)&(X<W*ss)&(Y<H*ss);X,Y,D,m,n=X[ok],Y[ok],D[ok],m[ok],n[ok];o=np.argsort(D);Mb=np.full((H*ss,W*ss),-1);Nb=np.zeros((H*ss,W*ss,3));Db=np.full((H*ss,W*ss),-99.);Mb[Y[o],X[o]]=m[o];Nb[Y[o],X[o]]=n[o];Db[Y[o],X[o]]=D[o]
    # 1画素に入る材質を多数決で1つに決め、その材質の面の向きだけで明るさを選ぶ
    B=lambda a:a.reshape(H,ss,W,ss,*a.shape[2:]).swapaxes(1,2).reshape(H,W,ss*ss,*a.shape[2:]);mb,nb,db=B(Mb),B(Nb),B(Db);wt=np.array([1.2,1,1,1,1,1.5,1.35,1.3,1,1.4,1.15]);cnt=np.stack([(mb==i).sum(-1)*wt[i] for i in range(len(MAT))],-1);A=(mb>=0).sum(-1)>=ss*ss*.45;mi=cnt.argmax(-1)
    k=(mb==mi[...,None]);nn=(nb*k[...,None]).sum(2);nn/=np.maximum(np.linalg.norm(nn,axis=-1,keepdims=True),1e-6);dd=np.where(k,db,-99).max(-1)
    l=nn@(np.array([-.62,-.38,.69]));t=np.where(l>.62,2,np.where(l>.05,1,0))
    # 肌と髪は影を1段に。暗い服は光を当てすぎない
    name=np.array(MAT)[mi];t=np.where(name=='skin',np.where(l>-.05,2,1),t);t=np.where(name=='face',2,t);t=np.where(name=='hair',np.where(l>.42,2,np.where(l>-.2,1,0)),t);t=np.where((name=='ink')&(l<.8),np.minimum(t,1),t);t=np.where(name=='white',np.where(l>.1,2,1),t);t=np.where(name=='cross',np.where(l>.1,1,0),t)
    # 手前の物の縁が奥へ落とす1画素の影
    pad=lambda a,v:np.pad(a,1,constant_values=v);d2=pad(np.where(A,dd,-99),-99);oc=np.zeros((H,W),bool)
    for dy,dx in((0,-1),(-1,0)): oc|=d2[1+dy:H+1+dy,1+dx:W+1+dx]>dd+2.6
    t=np.where(oc&A&(name!='face'),np.maximum(t-1,0),t)
    # 孤立した1画素を周りへまとめる
    for _ in range(2):
        q=pad(np.where(A,mi*3+t,-1),-1);nb4=np.stack([q[:-2,1:-1],q[2:,1:-1],q[1:-1,:-2],q[1:-1,2:]],-1);me=mi*3+t;al=(nb4!=me[...,None]).all(-1)&A&~np.isin(name,['gold','steel']);same=(nb4//3==mi[...,None])&(nb4>=0);j=same.argmax(-1);v=np.take_along_axis(nb4,j[...,None],-1)[...,0];t=np.where(al&same.any(-1),v%3,t)
    pal=np.array([[hx(c) for c in RAMP[m]] for m in MAT]);out=np.zeros((H,W,4),np.uint8);out[...,:3]=pal[mi,t];out[...,3]=A*255
    if flat: out[...,:3]=8
    return out
def bg(im,c): b=Image.new('RGBA',im.size,c);b.alpha_composite(im);return b
def ground(W,H,seed=3):
    r=np.random.default_rng(seed);y,x=np.mgrid[0:H,0:W].astype(float);u,w=x/2+y,x/2-y;row=np.floor(u/9);uu=(u%9);ww=(w+row%2*8+r.uniform(-2,2,4000)[row.astype(int)%4000]);col=np.floor(ww/16);ww=ww%16
    h=np.sin(row*12.9898+col*78.233)*43758.5;h-=np.floor(h);t=np.where((uu<1)|(ww<1),0,np.where(h<.25,1,np.where(h<.8,2,3)));t=np.where((uu>=1)&(uu<2)&(t>0),np.minimum(t+1,4),t)
    moss=np.sin(x*.05+2)+np.sin(y*.09+x*.02)+r.normal(0,.35,(H,W));g=moss>1.25
    return np.where(g[...,None],np.array([[14,22,24],[22,36,32],[30,50,38],[38,62,42],[52,78,46]])[t],np.array([[13,12,22],[24,23,37],[31,30,46],[39,37,54],[54,50,68]])[t]).astype(float)
def scene(fig,feet,W=240,H=135,t=0.):
    im=ground(W,H);y,x=np.mgrid[0:H,0:W].astype(float);lx,ly=62,64
    d=np.hypot(x-lx,(y-ly)*1.7);fl=1+.05*math.sin(t*6.28*2);warm=np.clip(1.25-d/(95*fl),0,1);q=np.floor(warm*5)/5;im=im*(.42+q[...,None]*np.array([2.3,1.35,.75]))
    for a,(fx,fy) in zip(fig,feet):
        e=((x-fx-3)/11)**2+((y-fy)/4.2)**2<1;im[e]*=.35
        x0,y0=fx-38,fy-84;h,w=a.shape[:2];ys,xs=np.nonzero(a[...,3]);Y,X=ys+y0,xs+x0;ok=(Y>=0)&(Y<H)&(X>=0)&(X<W);k=np.floor(np.clip(1.25-np.hypot(fx-lx,(fy-ly)*1.7)/(95*fl),0,1)*5)/5;im[Y[ok],X[ok]]=a[ys[ok],xs[ok],:3]*(np.array([.66,.68,.82])+k*np.array([.5,.36,.1]))
    # 火の籠
    for dy in range(16): im[ly-dy,lx-1:lx+1]=[52,34,34]
    im[ly-19:ly-15,lx-3:lx+3]=[70,46,42]
    for i in range(9): w=max(0,3-abs(i-2)//2);o=round(math.sin(t*12.6+i)*.8);im[ly-20-i,lx-w+o:lx+w+o]=[[255,240,170],[255,190,80],[238,110,42],[180,52,36]][min(3,i//2)]
    return Image.fromarray(np.clip(im,0,255).astype(np.uint8))
if __name__=='__main__':
    O=sys.argv[1];A0=math.radians(-20);D=(16,15,26,255);S=Image.new('RGBA',(76*8,92*3));V={}
    for j,bare in enumerate((True,False)):
        build(bare=bare)
        for i in range(8): V[j,i]=render(A0+i*math.pi/4);S.paste(bg(Image.fromarray(V[j,i]),D),(76*i,92*j))
    build()
    for i in range(8): S.paste(bg(Image.fromarray(render(A0+i*math.pi/4,flat=True)),(158,148,132,255)),(76*i,184))
    S.resize((S.width*3,S.height*3),0).save(f'{O}/sheet.png')
    b=Image.new('RGBA',(76*4,92));[b.paste(bg(Image.fromarray(V[k]),D),(76*i,0)) for i,k in enumerate(((0,0),(0,3),(1,0),(1,3)))];b.resize((b.width*6,b.height*6),0).save(f'{O}/big.png')
    scene([V[0,0],V[1,4]],[(100,100),(165,118)]).resize((1440,810),0).save(f'{O}/scene.png')
    F=[]
    for n in range(48):
        p=n/48;build(walk=(n%12)/12);a=p*2*math.pi;fx,fy=round(128+52*math.cos(a)),round(98+20*math.sin(a));face=math.atan2(20*math.cos(a)*1.7,-52*math.sin(a));rot=round((face-math.pi/2)/(math.pi/8))*(math.pi/8)
        F.append(scene([render(-rot)],[(fx,fy)],t=p*4).resize((960,540),0))
    F[0].save(f'{O}/walk.gif',save_all=True,append_images=F[1:],duration=80,loop=0);[F[i].save(f'{O}/f{i}.png') for i in(0,9,18,27,36,45)]
