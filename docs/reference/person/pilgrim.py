# 女: 鞭打ちの苦行をする巡礼者。肩と背の落ちた麻の肌着、荒縄、鎖、頭の薄布と釘の輪
W0=.6*H
M['linen']=flat('linen',(.5,.45,.38));M['veil']=flat('veil',(.4,.37,.33));M['rope']=flat('rope',(.3,.2,.1));M['chain']=flat('chain',(.2,.2,.2));M['cord']=flat('cord',(.5,.02,.02))
top=lambda i:(.738-.012*max(0,1-abs(R[i][0])/.04) if R[i][1]<-.01 else .665)*H
bod=B.mesh('bod',B.faces('helper-tights',lambda i:torso(i) and W0-.03<R[i][2]<top(i)),.007,M['linen'],2,.004);disp(bod,.05,.012);collide(bod,.005)
slp=B.mesh('slip',B.faces('helper-tights',lambda i:torso(i) and .47*H<R[i][2]<W0),.008,M['linen'],1,.004);collide(slp,.005)
skirt(B,'skirt',W0-.01,1.02,M['linen'],gap=(-.05,1.05),flare=.5,pleat=11,amp=.014,off=.009,seed=21,wind=(200,420,0),frames=26,mass=.3,jag=.2)
# 肩から腕へ落ちた袖
for s in 'LR':
    p=V(b['upperarm02.'+s].head);d=(V(b['lowerarm01.'+s].head)-p).normalized();ax=axes(d,(0,-1,0));rows=[]
    for j in range(20):
        v=j/19;r=.049+.035*v;rows.append([tuple(p+d*(-.02+v*(.075+.05*math.sin(i/40*6.28+1)))+(ax@V((math.cos(i/40*6.283),math.sin(i/40*6.283),0)))*(r+.006*math.sin(i*1.9))+V((0,0,-.03*v))) for i in range(40)])
    drape(B,'slv',rows,M['linen'],0,2,frames=26,mass=.3)
# 荒縄を三巻き、端を垂らす
def rope(pts,r,m,tw=2):
    pts=[V(p) for p in pts]
    for k in range(tw):
        for i in range(len(pts)-1):
            t=lambda q:pts[q]+V((math.cos(q*1.1+k*math.pi)*r*.6,math.sin(q*1.1+k*math.pi)*r*.6,math.sin(q*1.1+k*math.pi)*r*.5))
            rod('rp',t(i),t(i+1),r*.75,m,6)
for k in range(2):
    f=belt(W0-.012+k*.017,.013,M['rope'],.004,False);rope([f(i/52*6.2832)+V((0,0,.006*math.sin(i*.5+k))) for i in range(53)],.0062,M['rope'])
f=belt(W0,.03,M['rope'],.003,False)
for t0,L,r in ((-.5,36,.0068),(-.36,25,.0068)):
    p=f(t0);rope([p+V((.012*math.sin(i*.35),-.018-.012*math.sin(i*.1),-i*.016)) for i in range(L)],r,M['rope'])
    for q in (12,19,L-1): bpy.ops.mesh.primitive_uv_sphere_add(segments=8,ring_count=6,radius=.013,location=p+V((.012*math.sin(q*.35),-.02,-q*.016)));bpy.context.object.data.materials.append(M['rope'])
# 背から胸へ渡した鎖と、腰に下げた楔
def chain(pts,m,r=.011):
    for i in range(len(pts)-1):
        a0,b0=V(pts[i]),V(pts[i+1]);bpy.ops.mesh.primitive_torus_add(major_segments=10,minor_segments=5,major_radius=r,minor_radius=.0035,location=(a0+b0)/2);o_=bpy.context.object;o_.rotation_euler=(axes(b0-a0,(0,-1,0))@Matrix.Rotation(math.pi/2,3,'X')@Matrix.Rotation(math.pi/2*(i%2),3,'X' if 0 else 'Y')).to_euler();o_.data.materials.append(m)
bt=tree(bod,slp,col)
def on(p,off): q,n,_,_=bt.find_nearest(V(p));return q+n*off
A0,A1=V(b['clavicle.R'].tail)+V((-.05,-.02,.03)),f(1.0)
chain([on(A0.lerp(A1,i/26)+V((0,-.06,0)),.016) for i in range(27)],M['chain'])
spikes(f(-1.05,-.03),4,.2,(0,0,-1),.034)
# 首の赤い紐と小さな楔
c=V(b['neck01'].head);rope([on(c+V((math.sin(i/30*6.283)*.075,.0-math.cos(i/30*6.283)*.07,.012-.05*max(0,math.cos(i/30*6.283)))),.006) for i in range(31)],.004,M['cord']);q=on(c+V((0,-.09,-.05)),.012);rod('wd',q,q+V((0,-.006,-.055)),.008,M['iron'],4,.002)
# 腕と脛の包帯
for s in 'LR':
    wraps(s,.3 if s=='R' else .5,1.0);q=band(B,'sw','lowerleg01.'+s,.45,1.02,.005,M['wrap'],.003,bones='lowerleg02.'+s,sub=2);disp(q,.018,.007)
# 頭の薄布: 一枚の布を頭に掛ける
T=lambda x,y,z:Q@V((x,y,z));zt=B.R[:,2].max()+.012;n=70;m_=64;co=[];F=[]
for j in range(m_):
    for i in range(n):
        s=(i/(n-1)-.5)*.46;t=j/(m_-1)*.66-.03;r=.098;y=E0[1]+.095+t
        x=math.sin(min(1.45,abs(s)/r))*r*np.sign(s)+(np.sign(s)*max(0,abs(s)-1.45*r)*.16);z=zt-(1-math.cos(min(1.45,abs(s)/r)))*r*1.05-max(0,abs(s)-1.45*r)*.97
        bk=max(0,t-.17);
        if bk>0: y=y-bk*.86;z-=bk*.93*(1-min(1,abs(s)/.3)*.55)
        co.append(T(x,y,z+.004*math.sin(i*.7)*0))
for j in range(m_-1):
    for i in range(n-1): F.append((j*n+i,j*n+i+1,(j+1)*n+i+1,(j+1)*n+i))
for k_,o_ in enumerate((None,)):
    ve=make('veil',co,F,M['veil']);collide(slp);cloth(ve,{j*n+i:1 for j in range(1,14) for i in range(n) if abs((i/(n-1)-.5)*.5)<.1},frames=40,mass=.3,wind=(60,200,0));finish(ve,.004,1)
# 釘の輪
r0=[T(math.sin(i/36*6.283)*.083,HB[1]+.012-math.cos(i/36*6.283)*.103,E0[2]+.062+.012*math.cos(i/36*6.283)) for i in range(37)];rope(r0,.0065,M['iron'])
o0=T(0,HB[1]+.03,E0[2]+.05);X_,Z_=(Q.to_3x3()@V((1,0,0))),(Q.to_3x3()@V((0,.38,1))).normalized()
for k in range(11):
    an=math.radians(-88+17.6*k);d=X_*math.sin(an)+Z_*math.cos(an);L=.2-.05*(k%2)-.03*abs(math.sin(an));q=o0+d*.093;rod('nl',q,q+d*L,.0085,M['iron'],4,.0015);rod('nh',q-d*.004,q+d*.008,.014,M['iron'],6)
log('cloth')
bv=tree(hd0,bod,col);m=hairmat('hair',(.5,.47,.42));r,nn,rr=scalp(n=150,seed=4)
d=np.array([V((np.sign(x[0]-.012)*.6,.62,.1)) for x in rr]);strands('hair',r,d,m,.44,30,36,.005,.0008,.32,.45,bv,(0,.07,0),seed=4,clump=.75,gap=.004)
# 顔の両脇に落ちる毛束だけ前へ出す
r,nn,rr=scalp(lambda r,n:r[1]<HB[1]-.0 and abs(r[0])>.045,n=14,seed=6);d=np.array([V((np.sign(x[0])*.5,-.3,-.5)) for x in rr]);strands('lock',r,d,m,.3,26,26,.003,.0008,.45,.5,bv,(.01,0,0),seed=6,clump=.8,gap=.005)
facehair('brow',lambda r,n:.011<abs(r[0])-E0[0]+.029<.045 and .014<r[2]-E0[2]<.0205 and r[1]<E0[1]+.03,hairmat('brow',(.1,.08,.07)),.012,8,70,(0,-.1,.2),.0004,.0018,.02)
# 細身の長い木槌
g0=pr.z;L=g0/hd.z;hf=pr-hd*L;he=pr+hd*(1.98*1.0-g0)
rod('haft',hf,he,.0145,M['wood'],10)
ax=axes(hd);x=ax@V((.9,.43,0));x.normalize();rod('mh',he-x*.12,he+x*.12,.052,M['wood'],16)
for t in (-.1,.1): rod('mb',he+x*(t-.018),he+x*(t+.018),.058,M['iron'],16)
rod('tip',hf,hf+hd*.12,.019,M['iron'],8)
for i in range(7): rod('w',pr-hd*(.09-i*.03),pr-hd*(.072-i*.03),.019,M['wrap'],10)
for i in range(3): rod('w',he-hd*(.12+i*.03),he-hd*(.14+i*.03),.019,M['cord'],10)
pl=palm(a,'L');dw=V((.1,-1,-.25)).normalized();rod('hs',pl-dw*.08,pl+dw*.17,.015,M['iron'],4,.003);rod('hs',pl-dw*.1,pl-dw*.08,.024,M['iron'],8)
