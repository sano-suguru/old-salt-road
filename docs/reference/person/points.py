# 表面を細かい点にして書き出す（断面に切る前の素材）。胸像は細かく、全身は粗く採る
dg=bpy.context.evaluated_depsgraph_get()
def sample(VX,lo,tag,dens):
    PP=[];NN=[];MM=[];RR=[];CC=[];names=[];rng=np.random.default_rng(1);zk=lo*H
    for ob in list(SC().objects):
        if ob.hide_render or ob.type not in('MESH','CURVES') or ob.name.startswith('Human'): continue
        if ob.type=='CURVES':
            cu=ob.data;q=np.empty(len(cu.points)*3,'f');cu.attributes['position'].data.foreach_get('vector',q);q=q.reshape(-1,3);nm=cu.materials[0].name
            if nm not in names:names.append(nm)
            c=np.array(b['head'].head);n=q-c;n[:,2]*=.35;n/=np.linalg.norm(n,axis=1)[:,None]+1e-6;L=[c_.points_length for c_ in cu.curves];st=np.repeat(np.arange(len(L))//cu.get('per',1),L);al=np.concatenate([np.linspace(0,1,l) for l in L])
            if tag:
                last=np.cumsum(L)-1;k=np.ones(len(q),bool);k[last]=False;I=np.nonzero(k)[0];q=np.concatenate([q[I]+(q[I+1]-q[I])*t for t in(0,.25,.5,.75)]);n=np.tile(n[I],(4,1));st=np.tile(st[I],4);al=np.tile(al[I],4)
            PP.append(q);NN.append(n);MM.append(np.full(len(q),names.index(nm)));RR.append(np.stack([st*.61803%1,al,np.zeros(len(q))],1));CC.append(np.zeros((len(q),4)));continue
        e=ob.evaluated_get(dg);me=e.to_mesh();me.calc_loop_triangles();nt=len(me.loop_triangles)
        if not nt: continue
        X=np.array(ob.matrix_world);co=np.empty(len(me.vertices)*3,'f');me.vertices.foreach_get('co',co);co=co.reshape(-1,3)@X[:3,:3].T+X[:3,3];vn=np.empty(len(me.vertices)*3,'f');me.vertices.foreach_get('normal',vn);vn=vn.reshape(-1,3)@np.linalg.inv(X[:3,:3]);vn/=np.linalg.norm(vn,axis=1)[:,None]+1e-9
        t=np.empty(nt*3,'i');me.loop_triangles.foreach_get('vertices',t);t=t.reshape(-1,3);mi=np.empty(nt,'i');me.loop_triangles.foreach_get('material_index',mi)
        A=np.linalg.norm(np.cross(co[t[:,1]]-co[t[:,0]],co[t[:,2]]-co[t[:,0]]),axis=1)/2*(co[t][:,:,2].max(1)>zk);cnt=(A/VX**2*dens+rng.random(nt)).astype(int)
        if not cnt.sum(): continue
        I=np.repeat(np.arange(nt),cnt);u,v=rng.random((2,len(I)));f=u+v>1;u[f]=1-u[f];v[f]=1-v[f];w=np.stack([1-u-v,u,v],1)
        ip=lambda d:(d[t[I]]*w[:,:,None]).sum(1)
        PP.append(ip(co));n=ip(vn);NN.append(n/(np.linalg.norm(n,axis=1)[:,None]+1e-9))
        ms=[x.name for x in me.materials] or ['iron'];[names.append(x) for x in ms if x not in names];MM.append(np.array([names.index(x) for x in ms])[np.minimum(mi[I],len(ms)-1)]);CC.append(np.zeros((len(I),4)))
        r=me.attributes.get('rest');z=np.zeros((len(I),3))
        if r: q=np.empty(len(me.vertices)*3,'f');r.data.foreach_get('vector',q);z=ip(q.reshape(-1,3))
        RR.append(z);e.to_mesh_clear()
    P_=np.concatenate(PP);k=P_[:,2]>zk
    if tag: k&=np.hypot(P_[:,0]-b['neck01'].head.x,P_[:,1]-b['neck01'].head.y)<np.where(P_[:,2]>b['head'].head.z,.435,.31)  # 胸像では武器と前腕を外す
    c3=lambda x,t:np.concatenate(x)[k].astype(t)
    np.savez(sys.argv[2]+f'/pt{K}{tag}.npz',p=c3(PP,'f'),n=c3(NN,'f'),m=c3(MM,'i'),r=c3(RR,'f'),names=np.array(names),E0=E0,H=H,hip=float(b['upperleg01.L'].head.z),neck=float(b['neck01'].head.z),Q=np.array(Q.to_3x3()),lip=np.mean([R[i] for i in B.W['lips']],0));log('points',tag,int(k.sum()),names)
sample(1/144,-1,'',10);sample(1/300,.74,'f',6)
