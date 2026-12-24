# 女: 楔を打つ苦行の巡礼者。「輪と楔の十字」を後光、槌、前垂れで繰り返す
W0=.618*H;u=M
for n in('ink','hide','madder','linen','lining','boot','brass2','cord','nail','hair','cap'): M[n]=flat(n,(.3,.3,.3))
M['iron'],M['brass']=u['nail'],u['brass2'];T=lambda x,y,z:Q@V((x,y,z));N3=mnoise.noise
def rest(o,r): t=o.data.attributes.get('rest') or o.data.attributes.new('rest','FLOAT_VECTOR','POINT');t.data.foreach_set('vector',np.array(r,'f').ravel())
def lerp(A,t): j=min(len(A)-2,int(t));w=t-j;w=w*w*(3-2*w);return A[j]*(1-w)+A[j+1]*w
def trace(p,d,L,n,g,wind,bv,gap,cling=None):
    # 表面に沿って進み、離れたところから垂れる線
    p=V(p);v=V(d).normalized();st=L/n;C=[p.copy()]
    for k in range(n):
        v=(v+V((wind[0],wind[1],wind[2]-g))*st*10).normalized();p=p+v*st;q,nn,_,_=bv.find_nearest(p,.2)
        if q is not None and (p-q).dot(nn)<gap: p=q+nn*gap;v=(v-nn*min(0,v.dot(nn))).normalized()
        if cling and (p-cling[0]).z>cling[1]:
            # 頭に沿う間は、面から離さない
            q,nn,_,ds=cling[2].find_nearest(p);p=q+nn*min(gap,ds) if ds>gap else p;v=(v-nn*v.dot(nn)*.9).normalized()
        C.append(p.copy())
    return C
def tube(pts,r,m,n=6):
    for i in range(len(pts)-1): rod('t',pts[i],pts[i+1],r if not callable(r) else r(i/(len(pts)-1)),m,n)
# ---- 黒い衣装: 革の胴衣、布の袖と脚
bod=B.mesh('bod',B.faces('helper-tights',lambda i:torso(i) and R[i][2]>W0-.05 and R[i][2]<.835*H),.011,u['hide'],2,.004)
B.mesh('sleeve',B.faces('helper-tights',lambda i:B.dom[i].startswith(('upperarm','lowerarm','shoulder','clavicle')) and abs(R[i][0])>.115),.007,u['ink'],2,.003)
B.mesh('leg',B.faces('helper-tights',lambda i:R[i][2]<W0 and not B.dom[i].startswith(arm)),.005,u['ink'],2,.003)
col.modifiers.remove(col.modifiers['c']);col.modifiers['s'].levels=0;collide(col,.013);bc=tree(col)
B.mesh('boot',B.faces('helper-tights',lambda i:R[i][2]<.262*H),.008,u['boot'],2,.004)
for s in 'LR':
    B.mesh('sole',[tuple(x) for x in B.faces('helper-tights',lambda i:R[i][2]<.035 and (R[i][0]>0)==(s=='L'))],.011,u['boot'],1,.004)
    band(B,'cuff','lowerleg01.'+s,.12,.24,.016,u['boot'],.005,bones='lowerleg02.'+s);band(B,'knee','lowerleg01.'+s,-.1,.09,.014,u['nail'],.005,bones='lowerleg02.'+s);band(B,'ank','lowerleg01.'+s,.8,.86,.013,u['brass2'],.004,bones='lowerleg02.'+s)
    band(B,'glv','lowerarm01.'+s,.2,1.,.011,u['boot'],.004,bones='lowerarm02.'+s,sub=2);band(B,'vam','lowerarm01.'+s,.32,.82,.017,u['nail'],.004,bones='lowerarm02.'+s,sub=2)
B.mesh('hand',B.faces('body',lambda i:B.dom[i].startswith(('wrist','finger','meta'))),.003,u['boot'],2,.002)
pauldron('R',3,.074)
# ---- 裾: 前と左を開け、後ろを長くする
skirt(B,'skirt',W0-.005,.84,u['ink'],gap=(-.5,1.05),flare=.2,pleat=4,amp=.022,off=.012,seed=31,wind=(420,330,0),frames=26,mass=.35,jag=.13)
f=belt(W0+.012,.016,u['boot'],.024,False);bk=f(.02)
tube([bk+V((math.sin(i/12*6.283)*.034,-.006,math.cos(i/12*6.283)*.036)) for i in range(13)],.0085,u['brass2'])
f2=belt(W0-.03,.022,u['boot'],.012,False)
for i in range(2): q=f2(-.95-i*.2);rod('wd',q,q+V((-.02,-.01,-.2)),.014,u['nail'],4,.003);rod('wh',q+V((0,0,.012)),q,.02,u['nail'],8)
# ---- 前垂れ: 楔の形に狭まる2枚重ね
def tabard(name,x0,w,L,m,yo,wind,mark):
    p=f(x0);n=24;k=50;rows=[];rr=[]
    for j in range(k):
        v=j/(k-1);r=[]
        for i in range(n):
            t=i/(n-1)*2-1;l=L*(1-.3*abs(t)**1.25);r.append((p.x+t*w*(1+.55*v**.8)+.004*math.sin(t*7),p.y+yo-.02*math.sin(v*1.4)-.009*math.sin(t*6.5+x0*9)*min(1,v*3),p.z-.004-v*l));rr.append((t/2,mark,v))
        rows.append(r)
    o=drape(B,name,rows,m,0,2,closed=False,frames=28,wind=wind,mass=.32,bend=1.2);rest(o,rr)
tabard('tab2',.24,.075,.66,u['lining'],.004,(380,-60,0),4);tabard('tab',.02,.082,.86,u['linen'],-.012,(230,-90,0),2)
# ---- 立ち襟: 後ろが高く、前の角が外へ開く
nc=V(b['neck01'].head);nd=V(b['neck03'].tail)-nc;co=[];n=64;R_=[(-.035,.08),(.015,.066),(.055,.066),(.09,.08),(.112,.1)]
for h,r in R_:
    c=nc+nd*(h/nd.length)*.8
    for i in range(n):
        q=math.radians(30+300*i/(n-1));bk_=(1-math.cos(q))/2;e=max(0,math.cos(q))*max(0,h-.05)*8;co.append(c+V((math.sin(q)*r*(1+.25*e),-math.cos(q)*r+.008-.03*e,(.03*bk_-.03*e)*(h>.04))))
cl=make('collar',co,[(j*n+i,j*n+i+1,(j+1)*n+i+1,(j+1)*n+i) for j in range(len(R_)-1) for i in range(n-1)],u['madder']);finish(cl,.007,2)
# ---- 外套: 左肩を覆い、背から左後ろへ流す
key=[V(x)+nc for x in((.005,-.105,-.075),(.075,-.075,-.03),(.1,-.005,.0),(.07,.07,.0),(.0,.092,.0),(-.075,.07,.0),(-.105,.02,-.008))]
dr=[V(x) for x in((.6,-.5,-.55),(1,-.5,-.2),(1,.12,-.02),(.75,.75,-.02),(.1,1,-.05),(-.6,.8,-.05),(-1,.5,-.1))];ln=[.12,.31,.47,1.0,1.2,.8,.2]
n=97;m_=60;g=np.zeros((m_,n,3))
for i in range(n):
    t=i/(n-1)*6;L=lerp(ln,t)*(1-.1*abs(math.sin(t*3.1+.6)));w=max(0,min(1,(t-2)/1.2));g[:,i]=trace(lerp(key,t),lerp(dr,t),L,m_-1,.62,(.24*w,.16*w,0),bc,.022)
for _ in range(5): g[2:,1:-1]=g[2:,1:-1]*.5+(g[2:,:-2]+g[2:,2:])*.25
for i in range(n):
    t=i/(n-1)*6;L=lerp(ln,t);ph=t*3.1;tri=2*abs((ph/math.pi)%1*2-1)-1;h=np.array([*(lerp(dr,t).normalized().xy),0])
    for j in range(m_): s=j/(m_-1)*L;g[j,i]+=h*(tri*.05*min(1,s/.8)**1.1+.012*math.sin(ph*2.3+s*4)*min(1,s/.5))
for j in range(m_):
    for i in range(n):
        p=V(g[j,i]);q,nn,_,_=bc.find_nearest(p,.1)
        if q is not None and (p-q).dot(nn)<.018: g[j,i]=q+nn*.018
mt=make('mantle',g.reshape(-1,3),[(j*n+i,j*n+i+1,(j+1)*n+i+1,(j+1)*n+i) for j in range(m_-1) for i in range(n-1)],u['madder']);finish(mt,.006,1)
# 肩の留め金。小さな輪と楔
bv0=tree(bod,mt);q=bv0.find_nearest(nc+V((.012,-.14,-.085)));q0=q[0]+q[1]*.008
tube([q0+V((math.sin(i/12*6.283)*.024,-.004,math.cos(i/12*6.283)*.024)) for i in range(13)],.0065,u['brass2']);rod('cl',q0+V((0,-.008,.036)),q0+V((0,-.008,-.06)),.0085,u['brass2'],4,.003)
log('cloth')
# ---- 髪: 前髪、横髪、後ろ髪を、とがった大きな束で作る
bh=tree(hd0);bv=tree(hd0,cl,mt,bod);hc=T(0,HB[1]+.012,E0[2]+.03)
sc=lambda x,y,z:(lambda h:h[0] if h[0] else hc)(bh.ray_cast(hc+(Q.to_3x3()@V((x,y,z))).normalized()*.3,-(Q.to_3x3()@V((x,y,z)))))
B.mesh('cap',[f_ for f_ in B.faces('body',lambda i:i in B.W['scalp'])],.007,u['cap'],2,.004)
def lock(root,d,L,w,g=.4,wind=(0,0,0),gap=.012,k=26,flat_=.3,hold=.12,m=None,stay=-.05,tip=1.6):
    C=trace(sc(*root),Q.to_3x3()@V(d),L,k,g,wind,bv,gap,(hc,stay,bh));n=8;lo=[Q.inverted()@p for p in C]
    # 顎の下や胸の中央へ回り込む束は使わない
    if any(p.z<E0[2]-.1 and p.y<HB[1]-.02 and p.x*(root[0] or 1)<.05*abs(root[0] or 1) for p in lo): log('skip',[round(v,2) for v in root]);return
    co=[];rr=[];idn=len(SC().objects)*.61803%1
    for i,p in enumerate(C):
        t=i/k;tg=(C[min(k,i+1)]-C[max(0,i-1)]).normalized();o=p-hc;o.z*=.25;s=tg.cross(o).normalized();nn=s.cross(tg).normalized();ww=w*min(1,.4+t/hold*.6)*(1-max(0,(t-.4)/.6)**tip)+.0008
        for q in range(n): e=q/n*6.2832;co.append(p+s*math.cos(e)*ww+nn*math.sin(e)*ww*flat_);rr.append((idn,t,math.cos(e)))
    F=[(i*n+q,i*n+(q+1)%n,(i+1)*n+(q+1)%n,(i+1)*n+q) for i in range(k) for q in range(n)]+[tuple(range(n-1,-1,-1)),tuple(range(k*n,k*n+n))];h=make('lock',co,F,m or u['hair']);rest(h,rr);return h
# 頭頂の流れ（分け目は左寄り）。頭の丸みに沿わせる
for i,y in enumerate((-.62,-.38,-.12,.15,.45,.8)):
    lock((.13,y,1),(-1,-.1+.12*i,-.02),.24+.012*i,.02,.55,(0,.05*i,0),.012);lock((.19,y,1),(1,-.1+.12*i,-.02),.21+.012*i,.019,.55,(0,.05*i,0),.012)
# 前髪: 右へ大きく流して額を斜めに切り、細い束を眉間へ落とす。左は短く払う
lock((.2,-.8,1),(-.95,-.6,.0),.19,.0165,.5,(-.02,-.06,0),.014,stay=-.02);lock((.16,-.9,1),(-.8,-.75,-.05),.155,.013,.55,(-.02,-.06,0),.017,stay=-.01);lock((.12,-.85,1),(-.3,-1,-.1),.13,.0085,.5,(.0,-.05,0),.018,stay=0.);lock((.24,-.85,1),(.95,-.5,-.05),.15,.013,.55,(.02,-.05,0),.015,stay=-.01)
# 横髪: 頬に沿い、鎖骨の手前で終わる。長いと遠目にひげへ見える。細い束を重ね、左右で長さを変える
for x,y,L,w,wx in((-.8,-.5,.25,.0125,-.02),(-.88,-.3,.21,.012,-.03),(-.78,-.56,.17,.0075,-.04),(.82,-.5,.18,.0115,.02),(.9,-.28,.23,.0125,.04),(.8,-.56,.13,.007,.03)):
    lock((x,y,.45),(x*.1,-.12,-1),L,w,.35,(wx,-.03,0),.012,30,.28,stay=.0)
# 後ろ髪: 暗い下地の面に束を重ね、毛先だけ左へなびかせる
for i,e_ in enumerate((-66,-40,-14,14,40,66)): e=math.radians(e_);lock((math.sin(e),math.cos(e),.5),(math.sin(e)*.25,math.cos(e)*.3,-1),.4+.05*math.cos(e),.044,.45,(.05-.07*(e_<-30),.03+.09*(abs(e_)>30),0),.012,26,.2,.1,u['cap'],-.01,3)
for i in range(15):
    e=math.radians(-72+11*i);lock((math.sin(e),math.cos(e),.35+.3*(i%2)),(math.sin(e)*.25,math.cos(e)*.3,-1),.4+.09*math.cos(e*.8)+.04*(i*2%3),.026-.007*(i%2),.42,((.05,.12,0) if i>10 else (.065,.03,0) if i>4 else (-.02,.13,0)),.021+.004*(i%2),30,.24,stay=-.01,tip=2.4)
# ---- 後光: 上が太い三日月の輪に、長短の楔を放射する。左下は折れている
Xh,Zh=(Q.to_3x3()@V((1,0,0))).normalized(),(Q.to_3x3()@V((0,.2,1))).normalized();o0=T(0,HB[1]+.1,E0[2]+.075);at_=lambda d,r:o0+(Xh*math.sin(math.radians(d))+Zh*math.cos(math.radians(d)))*r;Yh=Xh.cross(Zh)
def blade(d,r0,r1,w):
    # 根元に肩のある平たい楔
    c=[at_(d,r0),at_(d,r0+(r1-r0)*.2),at_(d,r1)];s=(at_(d+90,1)-o0);co=[c[0]+s*w*.45,c[0]+Yh*w*.35,c[0]-s*w*.45,c[0]-Yh*w*.35,c[1]+s*w,c[1]+Yh*w*.5,c[1]-s*w,c[1]-Yh*w*.5,c[2]];make('bl',co,[(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,8),(5,6,8),(6,7,8),(7,4,8),(3,2,1,0)],u['nail'],False)
tube([at_(-142+i*4.6,.2) for i in range(56)],lambda t:.0065+.0095*max(0,math.sin(min(1,t*1.08)*3.1416))**.7,u['brass2'],8);tube([at_(-125+i*4.6,.163) for i in range(50)],.0048,u['brass2'])
for d,l,w in((0,.2,.021),(-24,.07,.0105),(24,.07,.0105),(-48,.13,.017),(48,.13,.017),(-72,.055,.01),(72,.055,.01),(-96,.1,.015),(96,.1,.015),(-120,.05,.011)): blade(d,.205,.21+l,w)
rod('cb',at_(-13,.31),at_(13,.31),.009,u['nail'],6)
for d in(-112,108): rod('hs',at_(d,.19),T(math.copysign(.07,d),HB[1]+.05,E0[2]+.01),.005,u['nail'],6)
# ---- 槌: 輪のある十字。片腕が打つ面、反対が楔
g0=pr.z;L=g0/hd.z;hf=pr-hd*L;he=pr+hd*(H*1.1-g0);x=V((.96,.28,0));x=(x-hd*x.dot(hd)).normalized();y=hd.cross(x);rod('haft',hf,he,.0135,u['wood'],10)
ring=lambda c,r:[c+(x*math.sin(i/28*6.2832)+hd*math.cos(i/28*6.2832))*r for i in range(29)];tube(ring(he,.098),.0115,u['brass2'],8)
def wedge(p,d,L,w0,h0,w1,h1,m): 
    s=y;v=d.cross(s);co=[p+d*k*L+s*a_*w+v*b_*h for k,w,h in((0,w0,h0),(1,w1,h1)) for a_,b_ in((-1,-1),(1,-1),(1,1),(-1,1))];make('we',co,[(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)],m,False)
wedge(he-x*.02,-x,.13,.024,.026,.03,.034,u['nail']);wedge(he-x*.15,-x,.06,.046,.055,.052,.062,u['nail']);wedge(he+x*.02,x,.26,.026,.032,.004,.003,u['nail']);wedge(he-hd*.03,hd,.3,.024,.028,.003,.003,u['nail']);wedge(he+hd*.02,-hd,.16,.026,.028,.019,.019,u['nail'])
rod('bo',he-y*.036,he+y*.036,.03,u['brass2'],8);wedge(hf+hd*.12,-hd,.13,.018,.018,.003,.003,u['nail'])
tube([pr-hd*(.1-i*.02) for i in range(11)],.0185,u['cord'],10);rod('w',he-hd*.17,he-hd*.14,.021,u['cord'],10)
# 槌に結んだ布
for k,(l,w) in enumerate(((.3,.02),(.2,.016))):
    c=he-hd*.155;co=[];n=18
    for i in range(n): t=i/(n-1);p=c+V((.06*t+.1*t*t+.02*math.sin(t*6+k*2),.05*t,-l*t+.012*math.sin(t*7+k)));ww=w*(1-.25*t);co+=[p-V((ww*.7,ww*.7,0)),p+V((ww*.7,ww*.7,0))]
    finish(make('rib',co,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(n-1)],u['cord']),.004,1)
# 左手の楔
pl=palm(a,'L');dw=V((-.1,-1,-.35)).normalized();rod('hs',pl-dw*.05,pl+dw*.24,.017,u['nail'],4,.003);rod('hh',pl-dw*.065,pl-dw*.05,.027,u['nail'],8)
