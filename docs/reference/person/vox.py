# 点の集まりを高さごとの断面にする。R=色の系列 G=明るさのずれ BA=面の向き、隅の陰は別の絵
import numpy as np,sys
from PIL import Image
K=sys.argv[1];D=sys.argv[2];SC=sys.argv[4] if len(sys.argv)>4 else '';VX=1/float(sys.argv[5]) if SC else 1/144
z=np.load(f'{D}/pt{K}.npz');p,n,m,r,c=[z[k] for k in 'pnmrc'];names=list(z['names']);p=p*np.array([1,1,1.12],'f')  # 見下ろすと縮むぶん縦に伸ばす
SER=['skin','white','iris','black','linen','rope','chain','iron','cord','wrap','veil','hair','brow','wood','leather','bone','rag','cloth','red','brass','strap','blood','mark']
rs=np.random.RandomState(7);G=[rs.rand(32,32,32) for _ in range(3)]
def vn(q,s,k=0):
    q=q*s+k*7.3;i=np.floor(q).astype(int);f=q-i;f=f*f*(3-2*f);g=G[k%3];o=0
    for a in range(8):
        d=np.array([a&1,a>>1&1,a>>2&1]);w=np.prod(np.where(d,f,1-f),axis=1);j=(i+d)&31;o=o+w*g[j[:,0],j[:,1],j[:,2]]
    return o
fb=lambda q,s,k=0:(vn(q,s,k)*.55+vn(q,s*2.1,k+1)*.3+vn(q,s*4.3,k+2)*.15)-.5
name=np.array([SER.index(x) for x in names])[m];tone=np.zeros(len(p));is_=lambda *a:np.isin(name,[SER.index(x) for x in a])
f=is_('linen','veil','rag','cloth','red');tone+=f*(fb(p,9)*.7+fb(p,30,1)*.35);f=is_('wrap');tone+=f*(np.sign(np.sin(p[:,2]*230+p[:,0]*60))*.16+fb(p,25)*.4)
f=is_('iron','chain');tone+=f*fb(p,34)*1.1;f=is_('wood');tone+=f*fb(p*np.array([1,1,.25]),60)*.9;f=is_('leather','strap');tone+=f*fb(p,24)*.7
f=is_('hair');tone+=f*((r[:,0]*7.31%1-.5)*.75-.28*np.clip((p[:,2].max()*0+1.8-p[:,2])/.5,0,1));f=is_('rope');tone+=f*fb(p,40)*.5
# 顔と肌の色（paintの濃さ）
f=is_('skin');lum=c[:,:3].mean(1);lip=f&(c[:,3]>.62)&(c[:,0]>.13)&(c[:,1]>.04);tone-=np.where(f,c[:,3]*(lum<.045)*1.15,0);tone+=np.where(f,fb(p,16)*.35,0)
tone-=is_('linen')*.35+is_('veil')*.25
# 泥と血
low=np.clip((.42-p[:,2])/.42,0,1);dirt=is_('linen','veil','skin','wrap');tone-=dirt*np.clip(low*1.35+fb(p,12)*1.1*low**.5,0,1.1)
b=fb(p*np.array([1,1,.45]),8,2);blood=is_('linen')&((b>.27-.13*np.clip((.75-p[:,2])/.4,0,1))|((np.abs(p[:,2]-.12-b*.5)<.05)));name=np.where(blood,SER.index('blood'),name)
sc=is_('skin')&(r[:,2]>1.15)&(r[:,2]<1.45)&(np.abs(np.sin(r[:,2]*62+r[:,0]*24*np.sign(np.sin(r[:,2]*9))+fb(r,9)*4))<.13)&(fb(r,11,1)>-.02)&(r[:,1]>.0);name=np.where(sc,SER.index('mark'),name);name=np.where(lip,SER.index('mark'),name);tone=np.where(lip,.35,tone)
# 薄い布に穴が開かないよう内側へも置く
th=is_('skin','linen','wood','mark','blood')
P=np.concatenate([p,p-n*VX*.8,(p-n*VX*1.7)[th]]);N=np.concatenate([n,n,n[th]]);X=np.concatenate([name,name,name[th]]);T=np.concatenate([tone,tone,tone[th]]);pr=np.concatenate([np.ones(len(p)),np.full(len(p),.25),np.full(th.sum(),.12)])
pri=np.isin(X,[SER.index(x) for x in('cord','iris','black','brow','mark')])*2.;pr=pr*(1+pri)
lo=P.min(0)-VX*2;lo[2]=0;P=P-lo;sz=np.ceil(P.max(0)/VX).astype(int)+2;W,Hh,Z=[int(v) for v in sz];ix=np.clip((P/VX).astype(int),0,sz-1);k=ix[:,0]+W*(ix[:,1]+Hh*ix[:,2]);tot=W*Hh*Z
C=np.zeros((len(SER),),int);best=np.zeros(tot);ser=np.zeros(tot,int)
for s in range(len(SER)):
    q=X==s
    if q.any(): w=np.bincount(k[q],pr[q],tot);u=w>best;ser[u]=s;best=np.maximum(best,w)
ok=X==ser[k];w=pr*ok;ws=np.bincount(k,w,tot)+1e-9;t=np.bincount(k,w*T,tot)/ws;nn=np.stack([np.bincount(k,w*N[:,i],tot)/ws for i in range(3)],1);nn/=np.linalg.norm(nn,axis=1)[:,None]+1e-9;occ=best>(2.6 if SC else .3)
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
F3=np.zeros((*o.shape,3),'f');F3[zz,yy,xx]=nz;sm=np.stack([blur(F3[...,i],max(.55,1.0*q)) for i in range(3)],-1)[zz,yy,xx];nz=sm/(np.linalg.norm(sm,axis=1)[:,None]+1e-6)*.75+gr*.25;nz/=np.linalg.norm(nz,axis=1)[:,None]+1e-6
tt=np.zeros(o.shape,'f');tt[zz,yy,xx]=t[occ];den=blur(o,.6)+1e-6;t[occ]=(blur(tt,.6)/den)[zz,yy,xx]*.6+t[occ]*.4
def smp(a,d): return a[np.clip((zz+nz[:,2]*d).round().astype(int),0,Z-1),np.clip((yy+nz[:,1]*d).round().astype(int),0,Hh-1),np.clip((xx+nz[:,0]*d).round().astype(int),0,W-1)]
ao=np.clip(1.12-smp(b2,2.5*q)*1.5-smp(b6,6*q)*1.5,0,1)
cols=int(np.ceil(np.sqrt(Z*Hh/W)));rows=int(np.ceil(Z/cols));A=np.zeros((rows*Hh,cols*W,4),'u1');E=np.zeros((rows*Hh,cols*W,3),'u1');ay=zz//cols*Hh+yy;axx=zz%cols*W+xx
u=nz/np.abs(nz).sum(1)[:,None];neg=u[:,2]<0;ox=np.where(neg,(1-np.abs(u[:,1]))*np.where(u[:,0]>=0,1,-1),u[:,0]);oy=np.where(neg,(1-np.abs(u[:,0]))*np.where(u[:,1]>=0,1,-1),u[:,1])
A[ay,axx]=np.stack([ser[occ]+1,np.clip(128+t[occ]*100,0,255),np.clip(ox*127+128,0,255),np.clip(oy*127+128,1,255)],1).astype('u1');E[ay,axx,0]=(ao*255).astype('u1')
# 透明度を使うと色が失われるので、2枚の不透明な絵に分ける
O=sys.argv[3];Image.fromarray(A[:,:,:3]).save(f'{O}/s{K}{SC}a.webp',lossless=True,quality=80);E[:,:,1]=A[:,:,3];Image.fromarray(E).save(f'{O}/s{K}{SC}b.webp',lossless=True,quality=80)
import json;json.dump(dict(w=W,h=Hh,z=Z,cols=cols,rows=rows,x=float(lo[0]),y=float(lo[1]),v=VX,ser=SER),open(f'{O}/s{K}{SC}.json','w'));print(W,Hh,Z,occ.sum())
