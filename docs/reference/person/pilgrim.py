# 女: 楔を打つ苦行の巡礼者。墨色の綿入れ、茜の片外套、骨色の前垂れ、釘の後光
W0=.612*H
C=lambda n:M.setdefault(n,flat(n,(.3,.3,.3)))
for n in('ink','madder','lining','linen','boot','glove','rope','brass2','cord','nail','quilt'): C(n)
u=M
bod=B.mesh('bod',B.faces('helper-tights',lambda i:(torso(i) or B.dom[i].startswith(('upperarm','lowerarm'))) and R[i][2]>W0-.03 and R[i][2]<.835*H),.011,u['quilt'],2,.004)
leg=B.mesh('leg',B.faces('helper-tights',lambda i:R[i][2]<W0 and not B.dom[i].startswith(arm)),.006,u['ink'],2,.003);col.modifiers.remove(col.modifiers['c']);col.modifiers['s'].levels=0;collide(col,.013)
# 膝上の長靴と折り返し
def flare(bone,end,rows,m,n=36):
    p=V(b[bone].head);e=V(b[end].head);ax=axes(e-p,(0,-1,0));I=[i for i in B.W['helper-tights'] if B.dom[i][:-2] in (bone[:-2],bone[:-3]+'2',end[:-2]) and B.dom[i][-1]==bone[-1]];Lc=(P[I]-np.array(p))@np.array(ax);L=(e-p).length;co=[]
    for t,off in rows:
        k=np.abs(Lc[:,2]-t*L)<.03;c=Lc[k][:,:2].mean(0) if k.any() else np.zeros(2)
        for i in range(n):
            q=i/n*6.28319;d=np.array([math.cos(q),math.sin(q)]);r=(np.percentile((Lc[k][:,:2]-c)@d,96) if k.any() else .05)+off;co.append(p+ax@V((*(c+d*r),t*L)))
    F=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(len(rows)-1) for i in range(n)];o=make('fl',co,F,m);finish(o,.004,1);return o
bt=B.mesh('boot',B.faces('helper-tights',lambda i:R[i][2]<.335*H),lambda i:.009,u['boot'],2,.004)
for s in 'LR':
    B.mesh('sole',[tuple(x) for x in B.faces('helper-tights',lambda i:R[i][2]<.04 and (R[i][0]>0)==(s=='L'))],.011,u['boot'],1,.004)
    flare('upperleg02.'+s,'lowerleg01.'+s,[(.42,.036),(.6,.028),(.8,.017),(.98,.014)] if s=='L' else [(.62,.012),(.8,.011),(.98,.01)],u['boot'])
    flare('lowerarm01.'+s,'wrist.'+s,[(.3,.034),(.42,.024),(.6,.013),(.85,.008),(1.0,.009)],u['glove'])
B.mesh('hand',B.faces('body',lambda i:B.dom[i].startswith(('wrist','finger','meta'))),.004,u['glove'],2,.002)
# 腰から下: 前を開けた長い裾
skirt(B,'skirt',W0-.005,.8,u['ink'],gap=(-.3,.95),flare=.42,pleat=5,amp=.026,off=.012,seed=31,wind=(330,300,0),frames=26,mass=.35,jag=.16)
# 荒縄と留め具
def rope(pts,r,m,tw=2):
    pts=[V(p) for p in pts]
    for k in range(tw):
        for i in range(len(pts)-1):
            t=lambda q:pts[q]+V((math.cos(q*1.1+k*math.pi)*r*.6,math.sin(q*1.1+k*math.pi)*r*.6,math.sin(q*1.1+k*math.pi)*r*.5))
            rod('rp',t(i),t(i+1),r*.75,m,6)
belt(W0+.012,.017,u['boot'],.03,False)
for k in range(2):
    f=belt(W0+.002+k*.02,.017,u['rope'],.004,False);rope([f(i/52*6.2832)+V((0,0,.005*math.sin(i*.5+k))) for i in range(53)],.0075,u['rope'])
f=belt(W0,.028,u['rope'],.003,False)
# 骨色の前垂れ。楔の印を入れる
p=f(.02);n=22;rows=[[(p.x+(-.085+.17*i/(n-1))*(1+.28*j/45),p.y-.004-.035*math.sin(j/45*1.5),p.z-.005-j*.0158*(1-.1*abs(mnoise.noise((i*.8,3,0))))) for i in range(n)] for j in range(46)]
tab=drape(B,'tab',rows,u['linen'],0,2,closed=False,frames=26,wind=(210,-40,0),mass=.35)
at=tab.data.attributes.new('rest','FLOAT_VECTOR','POINT');at.data.foreach_set('vector',np.array([(i/(n-1)-.5,2,j/45) for j in range(46) for i in range(n)],'f').ravel())
p=f(-.6);rope([p+V((.01*math.sin(i*.35),-.022-.01*math.sin(i*.1),-i*.017)) for i in range(26)],.008,u['rope'])
for i in range(3): q=f(.95+i*.14)+V((0,0,-.01));rod('wd',q,q+V((.03,-.02,-.2)),.0145,u['nail'],4,.004);rod('wh',q+V((0,0,.012)),q,.02,u['nail'],8)
# 立ち襟
nc=V(b['neck01'].head);nt_=V(b['neck03'].tail);nd=(nt_-nc);co=[];n=60;R_=[(-.03,.082),(.02,.068),(.06,.064),(.1,.072),(.115,.083)]
for h,r in R_:
    c=nc+nd*(h/nd.length)*.8
    for i in range(n):
        q=math.radians(24+312*i/(n-1));w=1-.35*max(0,math.cos(q))*(h>.05);co.append(c+V((math.sin(q)*r,-math.cos(q)*r*1.02+.006,h*.35*(1 if 0 else 0)+(.022*(1-math.cos(q))/2 if h>.05 else 0)-(1-w)*.06)))
col_=make('collar',co,[(j*n+i,j*n+i+1,(j+1)*n+i+1,(j+1)*n+i) for j in range(len(R_)-1) for i in range(n-1)],u['madder']);finish(col_,.007,2)
# 左肩から背へ流す茜の片外套
P0=V(b['upperarm01.R'].head);P1=V(b['upperarm01.L'].head);key=[nc+V((-.035,-.095,-.055)),nc+V((-.1,-.03,-.012)),nc+V((-.075,.07,.0)),nc+V((.03,.09,.0)),nc+V((.1,.03,.0)),nc+V((.095,-.06,-.03)),nc+V((.02,-.11,-.075))]
dr=[V((-.35,-.6,-.7)),V((-1,-.05,-.18)),V((-.62,.75,-.1)),V((.25,1,-.1)),V((1,.3,-.05)),V((.95,-.55,-.15)),V((.35,-.9,-.35))];ln=[.07,.17,.52,.82,1.08,.42,.12];n=76;m_=48;rows=[]
def lp(A,t): j=min(len(A)-2,int(t));w=t-j;w=w*w*(3-2*w);return A[j]*(1-w)+A[j+1]*w if not isinstance(A[0],Vector) else A[j].lerp(A[j+1],w)
for j in range(m_):
    r=[];v=j/(m_-1)
    for i in range(n):
        t=i/(n-1)*6;L=lp(ln,t)*(1-.13*(.5+.5*mnoise.noise((i*.17,5,0)))-.06*abs(mnoise.noise((i*.8,9,0))));s=v*L;d=lp(dr,t).normalized();ot=min(s,.2);r.append(lp(key,t)+d*ot+V((d.x*.3+.12,d.y*.42+.05,-.86))*max(0,s-.2)+V((0,.0,.02+.012*math.sin(i*.72)*min(1,s*3))))
    rows.append([tuple(x) for x in r])
mt=drape(B,'mantle',rows,u['madder'],0,2,closed=False,frames=28,wind=(520,260,0),mass=.45,bend=1.6,qual=4)
# 胸の留め具と鎖
bv0=tree(bod,mt);on=lambda p,o:(lambda q:q[0]+q[1]*o)(bv0.find_nearest(V(p)))
q0=on(nc+V((.03,-.14,-.085)),.012);q1=on(nc+V((-.075,-.12,-.075)),.012)
for q in(q0,q1): rod('cl',q,q+V((0,-.012,.002)),.021,u['brass2'],8);rod('cl',q,q+V((0,-.018,.003)),.01,u['brass2'],8)
for i in range(9): t=i/8;q=q0.lerp(q1,t)+V((0,-.012,-.03*math.sin(t*3.14)));rod('ch',q,q+V((.004,0,.005)),.006,u['brass2'],6)
log('cloth')
# 髪: 分け目から大きな束で流す
T=lambda x,y,z:Q@V((x,y,z))
bv=tree(hd0,col_,mt);m=hairmat('hair',(.5,.5,.5));Qi=Q.inverted()
def gate(p):
    # 顔の前へ垂れた毛を左右へよける
    q=Qi@V(p);w=.056+.012*max(0,min(1,(E0[2]-q.z)/.08))-(.05*max(0,min(1,(q.z-E0[2]-.028)/.04)))
    if q.y<E0[1]+.05 and w>0 and abs(q.x)<w: q.x=w if q.x>0 else -w;q.y=max(q.y,E0[1]+.012);return np.array(Q@q)
    return p
r,nn,rr=scalp(n=150,seed=11);d=np.array([V((np.sign(x[0]+.022)*(.8 if x[1]<HB[1] else .35),.35 if x[1]<HB[1]-.03 else .8,.3)) for x in rr])
h_=strands('hair',r,d,m,.235,22,46,.009,.0008,.3,.5,bv,(.05,.07,0),seed=11,clump=.85,gap=.008,gate=gate);h_.data['per']=46
r,nn,rr=scalp(lambda r,n:r[1]<HB[1]-.035 and abs(r[0]+.02)>.03 and r[2]>E0[2]+.03,n=9,seed=5);d=np.array([V((np.sign(x[0]+.02)*.95,-.35,.1)) for x in rr]);h_=strands('lock',r,d,m,.21,22,40,.0055,.0008,.45,.5,bv,(.03,-.01,0),seed=5,clump=.88,gap=.008,gate=gate);h_.data['per']=40
# 釘の後光: 割れた鉄の輪を、長さの違う釘が貫く
X_,Z_=(Q.to_3x3()@V((1,0,0))).normalized(),(Q.to_3x3()@V((0,.22,1))).normalized();o0=T(0,HB[1]+.085,E0[2]+.055);at_=lambda d,r:o0+(X_*math.sin(math.radians(d))+Z_*math.cos(math.radians(d)))*r
arc=[at_(-128+(i/44)*238,.178) for i in range(45)]
for i in range(44): rod('ar',arc[i],arc[i+1],.0125,u['nail'],6)
for i in range(2,43): rod('ai',arc[i].lerp(o0,.1),arc[i+1].lerp(o0,.1),.0055,u['brass2'],6)
for d,i0,i1 in((0,.135,.40),(-42,.14,.29),(42,.14,.31),(-88,.14,.265),(84,.14,.25)): rod('nl',at_(d,i0),at_(d,i1),.0165,u['nail'],4,.003);rod('nh',at_(d,i0-.012),at_(d,i0+.004),.025,u['nail'],6)
for d in(-105,95): rod('ns',at_(d,.17),T(math.copysign(.07,d),HB[1]+.03,E0[2]+.02),.007,u['nail'],6)
# 長い木槌
g0=pr.z;L=g0/hd.z;hf=pr-hd*L;he=pr+hd*(H*1.09-g0);rod('haft',hf,he,.0155,u['wood'],10);x=V((.95,.42,0));x=(x-hd*x.dot(hd)).normalized()
rod('mh',he-x*.12,he+x*.12,.057,u['wood'],8)
for t in(-.112,.112): rod('mb',he+x*(t-.026),he+x*(t+.026),.066,u['nail'],8)
for t in(-.07,.07): rod('mc',he+x*(t-.008),he+x*(t+.008),.063,u['brass2'],8)
rod('tp',he+hd*.03,he+hd*.17,.024,u['nail'],4,.003);rod('tip',hf,hf+hd*.13,.021,u['nail'],8)
for i in range(6): rod('w',pr-hd*(.08-i*.03),pr-hd*(.055-i*.03),.0195,u['cord'],10)
n=10;rows=[[tuple(he-hd*(.09)+V((-.015+.03*i/9+.0,.02+.002*j,-.012*j)))for i in range(n)] for j in range(30)];drape(B,'rib',rows,u['cord'],0,1,closed=False,frames=26,wind=(420,200,0),mass=.15);rod('w',he-hd*.11,he-hd*.075,.021,u['cord'],10)
pl=palm(a,'L');dw=V((-.35,-.8,.5)).normalized();rod('hs',pl-dw*.1,pl+dw*.12,.014,u['nail'],4,.012);rod('hs',pl+dw*.12,pl+dw*.135,.024,u['nail'],8)
