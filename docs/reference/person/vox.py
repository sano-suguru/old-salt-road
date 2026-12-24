# 点の集まりを高さごとの断面にする。R=色の系列 G=明るさのずれ BA=面の向き、隅の陰は別の絵
import numpy as np,sys
from PIL import Image
K,D,O=sys.argv[1:4];SC=sys.argv[4] if len(sys.argv)>4 else '';VX=1/{'':144,'g':48,'f':300}[SC]
z=np.load(f"{D}/pt{K}{'f' if SC=='f' else ''}.npz");p,n,m,r=[z[k] for k in 'pnmr'];names=list(z['names']);Qm,E0,lip,H,hip,neck=z['Q'],z['E0'],z['lip'],float(z['H']),float(z['hip']),float(z['neck'])
def tall(h): return np.minimum(h,hip)*1.2+np.clip(h-hip,0,neck-hip)*1.1+np.maximum(h-neck,0)*1.15
p=p.copy();h0=p[:,2].copy();p[:,2]=tall(h0)  # 見下ろすと縮むぶん、脚を長めに伸ばす
SER=['skin','white','iris','black','ink','hide','madder','lining','linen','boot','brass2','cord','nail','hair','cap','brow','wood','mark']
rs=np.random.RandomState(7);G=[rs.rand(32,32,32) for _ in range(3)]
def vn(q,s,k=0):
    q=q*s+k*7.3;i=np.floor(q).astype(int);f=q-i;f=f*f*(3-2*f);g=G[k%3];o=0
    for a in range(8):
        d=np.array([a&1,a>>1&1,a>>2&1]);w=np.prod(np.where(d,f,1-f),axis=1);j=(i+d)&31;o=o+w*g[j[:,0],j[:,1],j[:,2]]
    return o
fb=lambda q,s,k=0:(vn(q,s,k)*.55+vn(q,s*2.1,k+1)*.3+vn(q,s*4.3,k+2)*.15)-.5
name=np.array([SER.index(x) for x in names])[m];tone=np.zeros(len(p));is_=lambda *a:np.isin(name,[SER.index(x) for x in a])
def put(k,a): 
    global name
    name=np.where(k,SER.index(a),name)
# むらは低い周波数だけにして、大きな明暗のまとまりを崩さない
f=is_('ink','madder','linen','lining','hide');tone+=f*fb(p,4)*.4;tone+=is_('boot','wood')*fb(p,9)*.4;tone+=is_('nail','brass2')*fb(p,18)*.3
f=is_('hair');tone+=f*((r[:,0]-.5)*.7+.75*np.exp(-((r[:,1]-.24)/.1)**2)-.7*np.clip((r[:,1]-.6)/.4,0,1)-1.1*(np.abs(r[:,2])>.8));tone-=is_('cap')*.6
low=np.clip((.4-p[:,2])/.4,0,1);tone-=is_('ink','linen','lining')*low*.6
# 胴衣の縦の縫い目と合わせ
f=is_('hide')&(r[:,1]<.0);ax_=np.abs(r[:,0]);sm_=.055+.03*np.clip((r[:,2]-1.12)/.2,0,1);tone-=f*(np.abs(ax_-sm_)<.0035)*1.3;tone+=f*(np.abs(ax_-sm_-.007)<.0035)*.7;tone-=f*(ax_<.0035)*1.3
k=f&(np.hypot(r[:,0]-.013,(r[:,2]%.045)-.022)<.0062)&(SC!='g')
put(k,'brass2');tone+=k*.8
# 前垂れの印: 裾まで伸びる楔と横木
f=(r[:,1]>1.9)&(r[:,1]<2.1);U_,Vv=np.abs(r[:,0]),r[:,2];e=f&((U_<.085*np.clip((.86-Vv)/.6,0,1)**.7*(Vv>.09))|((np.abs(Vv-.25)<.02+.045*U_)&(U_<.34)));put(e,'cord');tone-=f*(U_>.45)*.8
# 顔: 写実の凹凸をそのまま照らさず、整えた面に光を当てる。目、眉、口は線と面で描く
dx=np.abs(r[:,0])-E0[0];dz=r[:,2]-E0[2];lz=r[:,2]-lip[2];lx=np.abs(r[:,0]);face=is_('skin','white','iris','black')&(r[:,1]<E0[1]+.05)&(dz>-.125)
put(face,'skin');px=lambda w,q=.5:max(w,q*VX)
c=r-np.array([0,E0[1]+.085,E0[2]-.02]);q=c/np.array([.062,.1,.115])**2;q/=np.linalg.norm(q,axis=1)[:,None]+1e-9
k=(lx<.0115)&(dz<-.004)&(dz>-.043);q[k,0]+=np.sign(r[k,0])*np.clip((lx[k]-.0025)/.006,0,1)*.9;q/=np.linalg.norm(q,axis=1)[:,None]+1e-9
n=n.copy();n[face]=(q@Qm.T)[face];fw=face.astype(float);tone+=face*.1-(is_('skin')&~face)*1.
if SC!='g':
    a=.0185;u=(dx+.001)/a;tilt=.27*dx;up=.0074*np.clip(1-u*u,0,1)**.75+tilt;dn=-.0054*np.clip(1-u*u,0,1)**.8+tilt;eye=face&(np.abs(u)<1)&(dz<up)&(dz>dn)
    tone-=face*(np.abs(u)<1.1)*(dz>up)*(dz<up+.0075)*.45
    put(eye,'white');tone-=eye*(dz>up-.0028)*.5
    put(eye&(np.abs(dx+.0005)<px(.0062,.6)),'iris');put(eye&(np.hypot(dx+.0005,dz-.0008)<.0026)&(SC=='f'),'black');tone-=eye*is_('iris')*1.2
    put(face&(u>-.8)&(dx<a+.0055)&(np.abs(dz-np.where(u<1,up,a*.27+(dx-a)*.6)-.0008)<px(.0021)*np.where(u>1,.7,1)),'black')
    k=face&(u>.1)&(u<1.05)&(np.abs(dz-dn)<px(.0009,.4));tone-=k*1.1
    bz=.0185+.36*(dx+.012)*(dx<.012)+(.0086-.2*(dx-.012))*(dx>=.012);put(face&(dx>-.0165)&(dx<.0265)&(np.abs(dz-bz)<px(.0032,.5)*np.clip((.03-dx)/.03,.35,1)),'brow')
    m_=-.0016*(lx/.0155)**2;put(face&(lx<.0155)&(np.abs(lz-m_)<px(.0014,.6)),'mark');tone-=(face&(lx<.0155)&(np.abs(lz-m_)<px(.0014,.6)))*.7;k=face&(lx<.0125)&(lz>m_)&(lz<.0062-.0042*(lx/.0125)**2);put(k,'mark');tone+=k*.5;k=face&(lx<.0095)&(lz<m_-.0014)&(lz>-.0075+.004*(lx/.0095)**2);put(k,'mark');tone+=k*1.3;tone-=(face&(lx<.0075)&(np.abs(lz+.0105)<px(.0016,.5)))*1.
    # 鼻は影になる側の細い面と鼻先の下だけで示す
    t_=np.clip((-.006-dz)/.038,0,1);tone-=face*(dz<-.006)*(dz>-.046)*(r[:,0]>.0015+.003*t_)*(r[:,0]<.0055+.0075*t_)*1.
    tone-=face*(r[:,0]>-.006)*(r[:,0]<.0115)*(np.abs(dz+.0475)<px(.0024,.5))*1.7
else:
    # 1/48 mでは、目と眉を1つの切れ長の点にまとめる
    k=face&(np.abs(dx-.001)<.0125)&(np.abs(dz-.006)<.0125);put(k,'black')
    # 前髪が目の点を隠すと顔に見えないので、目の前だけ髪を除く
    veil=np.zeros(len(p),bool);fd=Qm@np.array([0,-.86,.5])
    for sx in(-1,1):
        v=p-p[k&(r[:,0]*sx>0)].mean(0);al=v@fd;veil|=is_('hair','cap')&(al>-.01)&(np.linalg.norm(v-al[:,None]*fd,axis=1)<.017)
if SC=='g':
    tone+=is_('nail')*.3
    # 粗い断面では重なった服が混ざるので、外套のすぐ下にある服を除く
    key=lambda q:q@np.array([1,1000,1000000]);cell=np.floor(p/.03).astype(int)+200;out=np.unique(key(cell[is_('madder')]));near=np.unique(np.concatenate([out+key(np.array(d)) for d in np.ndindex(3,3,3)])-1001001)
    keep=~(is_('hide','ink')&np.isin(key(cell),near)|veil);p,n,r,name,tone,fw=p[keep],n[keep],r[keep],name[keep],tone[keep],fw[keep]
# 薄い布に穴が開かないよう内側へも置く
th=is_('skin','wood','mark','hide','ink','boot','black','brow','white','iris')
P=np.concatenate([p,p-n*VX*.8,(p-n*VX*1.7)[th]]);N=np.concatenate([n,n,n[th]]);X=np.concatenate([name,name,name[th]]);T=np.concatenate([tone,tone,tone[th]]);FW=np.concatenate([fw,fw,fw[th]]);pr=np.concatenate([np.ones(len(p)),np.full(len(p),.25),np.full(th.sum(),.12)])
pri=np.isin(X,[SER.index(x) for x in('cord','iris','white','black','brow','mark','nail','brass2')])*2.
pri[X==SER.index('black')]=5.
if SC=='g': pri+=(X==SER.index('madder'))*2.5+(X==SER.index('skin'))*2.;pri[X==SER.index('black')]=5.
pr=pr*(1+pri)
lo=P.min(0)-VX*2;lo[2]=P[:,2].min() if SC=='f' else 0;P=P-lo;sz=np.ceil(P.max(0)/VX).astype(int)+2;W,Hh,Z=[int(v) for v in sz];ix=np.clip((P/VX).astype(int),0,sz-1);k=ix[:,0]+W*(ix[:,1]+Hh*ix[:,2]);tot=W*Hh*Z
C=np.zeros((len(SER),),int);best=np.zeros(tot);ser=np.zeros(tot,int)
for s in range(len(SER)):
    q=X==s
    if q.any(): w=np.bincount(k[q],pr[q],tot);u=w>best;ser[u]=s;best=np.maximum(best,w)
ok=X==ser[k];w=pr*ok;ws=np.bincount(k,w,tot)+1e-9;t=np.bincount(k,w*T,tot)/ws;fv=np.bincount(k,w*FW,tot)/ws;nn=np.stack([np.bincount(k,w*N[:,i],tot)/ws for i in range(3)],1);nn/=np.linalg.norm(nn,axis=1)[:,None]+1e-9;occ=best>{'':.3,'g':2.4,'f':.2}[SC]
o=occ.reshape(Z,Hh,W).astype('f')
def blur(a,s):
    x=np.arange(-int(s*2.5),int(s*2.5)+1);g=np.exp(-x*x/(2*s*s));g/=g.sum()
    for ax in range(3): a=np.apply_along_axis(lambda v:np.convolve(v,g,'same'),ax,a)
    return a
q=VX*96;b2,b6=blur(o,2.2*q),blur(o,6.5*q);zz,yy,xx=np.unravel_index(np.nonzero(occ)[0],o.shape)
# 体の内側を埋めた形の傾きで面の外側を決め、近くの向きをならす
sd=o.copy()
for _ in range(1): 
    free=np.zeros(o.shape,bool);free[[0,-1]]=free[:,[0,-1]]=free[:,:,[0,-1]]=True;free&=~occ.reshape(o.shape)
    while True:
        g=free.copy()
        for ax in range(3): g|=np.roll(free,1,ax)|np.roll(free,-1,ax)
        g&=~occ.reshape(o.shape)
        if (g==free).all(): break
        free=g
solid=(~free).astype('f');bs=blur(solid,max(.9,2.*q));gz,gy,gx=np.gradient(-bs);gr=np.stack([gx,gy,gz],-1).reshape(-1,3)[occ];gr/=np.linalg.norm(gr,axis=1)[:,None]+1e-6
nz=nn[occ];nz=nz*np.where((nz*gr).sum(1)<-.15,-1,1)[:,None]
F3=np.zeros((*o.shape,3),'f');F3[zz,yy,xx]=nz;sm=np.stack([blur(F3[...,i],{'':2.,'g':1.25,'f':2.2}[SC]) for i in range(3)],-1)[zz,yy,xx];fv=fv[occ];hr=np.isin(ser[occ],[SER.index('hair'),SER.index('nail'),SER.index('brass2')])[:,None]*.6;sm=sm/(np.linalg.norm(sm,axis=1)[:,None]+1e-6);nz=sm*(1-hr)+nz*hr;nz=nz+gr*.25*(1-fv)[:,None];nz/=np.linalg.norm(nz,axis=1)[:,None]+1e-6
tt=np.zeros(o.shape,'f');tt[zz,yy,xx]=t[occ];g_=.6 if SC=='g' else .9;t[occ]=(blur(tt,g_)/(blur(o,g_)+1e-6))[zz,yy,xx]*.75+t[occ]*.25
def smp(a,d): return a[np.clip((zz+nz[:,2]*d).round().astype(int),0,Z-1),np.clip((yy+nz[:,1]*d).round().astype(int),0,Hh-1),np.clip((xx+nz[:,0]*d).round().astype(int),0,W-1)]
ao=np.clip(1.12-smp(b2,2.5*q)*1.5-smp(b6,6*q)*1.6,0,1)
aa=np.zeros(o.shape,'f');aa[zz,yy,xx]=ao;gs={'':1.3,'g':.7,'f':1.8}[SC];ao=(blur(aa,gs)/(blur(o,gs)+1e-6))[zz,yy,xx]
ao=ao*(1-fv)+.74*fv
cols=int(np.ceil(np.sqrt(Z*Hh/W)));rows=int(np.ceil(Z/cols));A=np.zeros((rows*Hh,cols*W,4),'u1');E=np.zeros((rows*Hh,cols*W,3),'u1');ay=zz//cols*Hh+yy;axx=zz%cols*W+xx
u=nz/np.abs(nz).sum(1)[:,None];neg=u[:,2]<0;ox=np.where(neg,(1-np.abs(u[:,1]))*np.where(u[:,0]>=0,1,-1),u[:,0]);oy=np.where(neg,(1-np.abs(u[:,0]))*np.where(u[:,1]>=0,1,-1),u[:,1])
A[ay,axx]=np.stack([ser[occ]+1,np.clip(128+t[occ]*100,0,255),np.clip(ox*127+128,0,255),np.clip(oy*127+128,1,255)],1).astype('u1');E[ay,axx,0]=(ao*255).astype('u1')
# 透明度を使うと色が失われるので、2枚の不透明な絵に分ける
Image.fromarray(A[:,:,:3]).save(f'{O}/s{K}{SC}a.webp',lossless=True,quality=80);E[:,:,1]=A[:,:,3];Image.fromarray(E).save(f'{O}/s{K}{SC}b.webp',lossless=True,quality=80)
import json;json.dump(dict(w=W,h=Hh,z=Z,cols=cols,rows=rows,x=float(lo[0]),y=float(lo[1]),v=VX,z0=float(lo[2]),ser=SER),open(f'{O}/s{K}{SC}.json','w'));print(W,Hh,Z,occ.sum())
