# 表面を細かい点にして書き出す（断面に切る前の素材）
VX=1/144;dg=bpy.context.evaluated_depsgraph_get();PP=[];NN=[];MM=[];RR=[];CC=[];names=[]
rng=np.random.default_rng(1)
for ob in list(SC().objects):
    if ob.hide_render or ob.type not in('MESH','CURVES') or ob.name.startswith('Human'): continue
    if ob.type=='CURVES':
        cu=ob.data;q=np.empty(len(cu.points)*3,'f');cu.attributes['position'].data.foreach_get('vector',q);q=q.reshape(-1,3);nm=cu.materials[0].name
        if nm not in names:names.append(nm)
        c=np.array(b['head'].head);n=q-c;n[:,2]*=.35;n/=np.linalg.norm(n,axis=1)[:,None]+1e-6;st=np.concatenate([np.full(c_.points_length,k%997) for k,c_ in enumerate(cu.curves)])
        PP.append(q);NN.append(n);MM.append(np.full(len(q),names.index(nm)));RR.append(np.stack([st/997,np.zeros(len(q)),np.zeros(len(q))],1));CC.append(np.zeros((len(q),4)));continue
    e=ob.evaluated_get(dg);me=e.to_mesh();me.calc_loop_triangles();nt=len(me.loop_triangles)
    if not nt: continue
    X=np.array(ob.matrix_world);co=np.empty(len(me.vertices)*3,'f');me.vertices.foreach_get('co',co);co=co.reshape(-1,3)@X[:3,:3].T+X[:3,3];vn=np.empty(len(me.vertices)*3,'f');me.vertices.foreach_get('normal',vn);vn=vn.reshape(-1,3)@np.linalg.inv(X[:3,:3]);vn/=np.linalg.norm(vn,axis=1)[:,None]+1e-9
    t=np.empty(nt*3,'i');me.loop_triangles.foreach_get('vertices',t);t=t.reshape(-1,3);mi=np.empty(nt,'i');me.loop_triangles.foreach_get('material_index',mi)
    A=np.linalg.norm(np.cross(co[t[:,1]]-co[t[:,0]],co[t[:,2]]-co[t[:,0]]),axis=1)/2;num=A/VX**2*10;cnt=(num+rng.random(nt)).astype(int);I=np.repeat(np.arange(nt),cnt);u,v=rng.random((2,len(I)));f=u+v>1;u[f]=1-u[f];v[f]=1-v[f];w=np.stack([1-u-v,u,v],1)
    ip=lambda d:(d[t[I]]*w[:,:,None]).sum(1)
    PP.append(ip(co));n=ip(vn);NN.append(n/(np.linalg.norm(n,axis=1)[:,None]+1e-9))
    ms=[x.name for x in me.materials] or ['iron'];[names.append(x) for x in ms if x not in names];MM.append(np.array([names.index(x) for x in ms])[np.minimum(mi[I],len(ms)-1)])
    pa=me.attributes.get('paint');c=np.zeros((len(I),4))
    if pa: q=np.empty(len(me.vertices)*4,'f');pa.data.foreach_get('color',q);c=ip(q.reshape(-1,4))
    CC.append(c);r=me.attributes.get('rest');z=np.zeros((len(I),3))
    if r: q=np.empty(len(me.vertices)*3,'f');r.data.foreach_get('vector',q);z=ip(q.reshape(-1,3))
    RR.append(z);e.to_mesh_clear()
np.savez(sys.argv[2]+f'/pt{K}.npz',p=np.concatenate(PP).astype('f'),n=np.concatenate(NN).astype('f'),m=np.concatenate(MM).astype('i'),r=np.concatenate(RR).astype('f'),c=np.concatenate(CC).astype('f'),names=np.array(names));log('points',sum(map(len,PP)),names)
