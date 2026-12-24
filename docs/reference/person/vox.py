# 点の集まりを高さごとの断面にする。R=色の系列 G=明るさのずれ BA=面の向き、隅の陰は別の絵
import numpy as np,sys
from PIL import Image
K,D,O=sys.argv[1:4];SC=sys.argv[4] if len(sys.argv)>4 else '';VX=1/{'':144,'g':48,'f':300}[SC]
z=np.load(f"{D}/pt{K}{'f' if SC=='f' else ''}.npz");p,n,m,r=[z[k] for k in 'pnmr'];names=list(z['names']);E0,lip,H,hip,neck=z['E0'],z['lip'],float(z['H']),float(z['hip']),float(z['neck'])
def tall(h): return np.minimum(h,hip)*1.2+np.clip(h-hip,0,neck-hip)*1.1+np.maximum(h-neck,0)*1.06
p=p.copy();h0=p[:,2].copy();p[:,2]=tall(h0)  # 見下ろすと縮むぶん、脚を長めに伸ばす
SER=['skin','white','iris','black','ink','quilt','madder','linen','boot','glove','rope','brass2','cord','nail','hair','brow','wood','mark']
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
# 大きな明暗のまとまりを崩さないよう、むらは低い周波数だけにする
f=is_('ink','madder','linen','quilt');tone+=f*fb(p,5)*.55;f=is_('boot','glove','wood');tone+=f*fb(p*np.array([1,1,.5]),14)*.5;f=is_('nail','brass2');tone+=f*fb(p,26)*.6
f=is_('hair');tone+=f*((r[:,0]-.5)*.7+.25-.55*np.abs(r[:,1]-.35))
f=is_('quilt')&(r[:,2]>0);u1=(r[:,0]*17+r[:,2]*11)%1;u2=(r[:,0]*17-r[:,2]*11)%1;tone-=f*((u1<.11)|(u2<.11))*.75
low=np.clip((.4-p[:,2])/.4,0,1);f=is_('ink','madder','linen');tone-=f*np.clip(low*1.1+fb(p,8)*low,0,.8)
# 前垂れの楔の印
f=(r[:,1]>1.9)&(r[:,1]<2.1);U_,Vv=np.abs(r[:,0]),r[:,2];e=f&((U_<.13*np.clip((.66-Vv)/.34,0,1)*(Vv>.3))|((np.abs(Vv-.37)<.014)&(U_<.27))|((np.abs(Vv-.3)<.02)&(U_<.16)));put(e,'cord');tone-=f*(U_>.44)*.7
b=fb(p,7,2);put(f&(Vv>.72)&(b>.2-.5*(Vv-.72)),'cord');tone-=(f&(Vv>.72))*.35
f=is_('skin')&((r[:,2]>E0[2]+.058)|((r[:,1]>E0[1]+.055)&(r[:,2]>E0[2]-.0)));put(f,'hair');tone-=f*.7
tone+=is_('skin')*.2
# 顔: 眉、まぶた、口を線で締める
f=is_('skin')&(r[:,1]<E0[1]+.03);dx=np.abs(r[:,0])-E0[0];dz=r[:,2]-E0[2];tone+=is_('skin')*fb(p,20)*.1
tone-=f*.22*np.clip(1.3-np.hypot(dx/.02,(dz-.004)/.0135),0,.8);tone-=f*.12*np.clip(1.4-np.hypot((dx-.012)/.02,(dz+.052)/.03),0,.9)
put(f&(np.abs(dz-(.0062-dx*dx*11+.05*dx))<(.0011 if SC=='f' else .0017))&(dx>-.0155)&(dx<.0205),'black');put(f&(np.abs(dz-(.0168+.22*dx-10*np.maximum(0,dx-.008)**2))<.0026-.0001*np.maximum(0,dx*1000))&(dx>-.0165)&(dx<.026),'brow')
lz=r[:,2]-lip[2];lx=np.abs(r[:,0]);k=f&(lx<.0165)&(np.abs(lz)<.0062*(1-(lx/.0175)**2));put(k,'mark');tone+=k*np.where(lz>0,-.45,.15);put(f&(lx<.0175)&(np.abs(lz-.0004)<.0009),'black')
tone-=f*(lx<.009)*(np.abs(dz+.0415)<.0022)*.5
k=f&(lx<.0045)&(dz<.004)&(dz>-.036);tone+=k*.3
if SC=='g': tone*=.45
if SC=='g':
    tone+=is_('nail')*.3+is_('skin')*.75
    # 粗い断面では重なった服が混ざるので、外套のすぐ下にある服を除く
    key=lambda q:q@np.array([1,1000,1000000]);cell=np.floor(p/.03).astype(int)+200;out=np.unique(key(cell[is_('madder')]));near=np.unique(np.concatenate([out+key(np.array(d)) for d in np.ndindex(3,3,3)])-1001001)
    keep=~(is_('quilt')&np.isin(key(cell),near));p,n,r,name,tone=p[keep],n[keep],r[keep],name[keep],tone[keep]
# 薄い布に穴が開かないよう内側へも置く
th=is_('skin','wood','mark','quilt','boot','glove','black','brow')
P=np.concatenate([p,p-n*VX*.8,(p-n*VX*1.7)[th]]);N=np.concatenate([n,n,n[th]]);X=np.concatenate([name,name,name[th]]);T=np.concatenate([tone,tone,tone[th]]);pr=np.concatenate([np.ones(len(p)),np.full(len(p),.25),np.full(th.sum(),.12)])
pri=np.isin(X,[SER.index(x) for x in('cord','iris','black','brow','mark','nail')])*2.;pri[np.isin(X,[SER.index('black'),SER.index('brow')])]*=.45 if SC=='g' else 1;pr=pr*(1+pri+(X==SER.index('skin'))*(1.5 if SC=='g' else 0)+(X==SER.index('madder'))*(2.5 if SC=='g' else 0)-(X==SER.index('quilt'))*(.5 if SC=='g' else 0))
lo=P.min(0)-VX*2;lo[2]=P[:,2].min() if SC=='f' else 0;P=P-lo;sz=np.ceil(P.max(0)/VX).astype(int)+2;W,Hh,Z=[int(v) for v in sz];ix=np.clip((P/VX).astype(int),0,sz-1);k=ix[:,0]+W*(ix[:,1]+Hh*ix[:,2]);tot=W*Hh*Z
C=np.zeros((len(SER),),int);best=np.zeros(tot);ser=np.zeros(tot,int)
for s in range(len(SER)):
    q=X==s
    if q.any(): w=np.bincount(k[q],pr[q],tot);u=w>best;ser[u]=s;best=np.maximum(best,w)
ok=X==ser[k];w=pr*ok;ws=np.bincount(k,w,tot)+1e-9;t=np.bincount(k,w*T,tot)/ws;nn=np.stack([np.bincount(k,w*N[:,i],tot)/ws for i in range(3)],1);nn/=np.linalg.norm(nn,axis=1)[:,None]+1e-9;occ=best>{'':.3,'g':2.4,'f':.2}[SC]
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
F3=np.zeros((*o.shape,3),'f');F3[zz,yy,xx]=nz;sm=np.stack([blur(F3[...,i],{'':2.,'g':1.25,'f':2.2}[SC]) for i in range(3)],-1)[zz,yy,xx];nz=sm/(np.linalg.norm(sm,axis=1)[:,None]+1e-6)*.75+gr*.25;nz/=np.linalg.norm(nz,axis=1)[:,None]+1e-6
tt=np.zeros(o.shape,'f');tt[zz,yy,xx]=t[occ];g_=.6 if SC=='g' else .9;t[occ]=(blur(tt,g_)/(blur(o,g_)+1e-6))[zz,yy,xx]*.75+t[occ]*.25
def smp(a,d): return a[np.clip((zz+nz[:,2]*d).round().astype(int),0,Z-1),np.clip((yy+nz[:,1]*d).round().astype(int),0,Hh-1),np.clip((xx+nz[:,0]*d).round().astype(int),0,W-1)]
ao=np.clip(1.12-smp(b2,2.5*q)*1.5-smp(b6,6*q)*1.6,0,1)
aa=np.zeros(o.shape,'f');aa[zz,yy,xx]=ao;gs={'':1.3,'g':.7,'f':1.8}[SC];ao=(blur(aa,gs)/(blur(o,gs)+1e-6))[zz,yy,xx]
cols=int(np.ceil(np.sqrt(Z*Hh/W)));rows=int(np.ceil(Z/cols));A=np.zeros((rows*Hh,cols*W,4),'u1');E=np.zeros((rows*Hh,cols*W,3),'u1');ay=zz//cols*Hh+yy;axx=zz%cols*W+xx
u=nz/np.abs(nz).sum(1)[:,None];neg=u[:,2]<0;ox=np.where(neg,(1-np.abs(u[:,1]))*np.where(u[:,0]>=0,1,-1),u[:,0]);oy=np.where(neg,(1-np.abs(u[:,0]))*np.where(u[:,1]>=0,1,-1),u[:,1])
A[ay,axx]=np.stack([ser[occ]+1,np.clip(128+t[occ]*100,0,255),np.clip(ox*127+128,0,255),np.clip(oy*127+128,1,255)],1).astype('u1');E[ay,axx,0]=(ao*255).astype('u1')
# 透明度を使うと色が失われるので、2枚の不透明な絵に分ける
Image.fromarray(A[:,:,:3]).save(f'{O}/s{K}{SC}a.webp',lossless=True,quality=80);E[:,:,1]=A[:,:,3];Image.fromarray(E).save(f'{O}/s{K}{SC}b.webp',lossless=True,quality=80)
import json;json.dump(dict(w=W,h=Hh,z=Z,cols=cols,rows=rows,x=float(lo[0]),y=float(lo[1]),v=VX,z0=float(lo[2]),ser=SER),open(f'{O}/s{K}{SC}.json','w'));print(W,Hh,Z,occ.sum())
