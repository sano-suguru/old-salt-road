#include "base.h"
enum{COB=1,DIRT,STONE,PLAS,TIMB,ROOF,BONE,PLANK,IRON,RED,BLOOD,WIN,DARK,RUB,WAX,CUT,LEAD,CLOTH,GLASS,FIRE,PALE,FLESH,SKIN,ROPE,ROBE,SKULL};
const float K=30;const int W=1280,H=780;const float S0=.2f; // 画面下端の上下座標
int mode=0;const float A=.61f; // 通りの向き 35度
const v3 ax(cosf(A),sinf(A)),nx(-sinf(A),cosf(A));
const v3 mid(20.5,17.2,0); // 通りの中心
v3 st(float a,float b,float z=0){return mid+ax*a+nx*b+v3(0,0,z);}
vector<Obj>O;
struct Op{int face;float u,z,w,h;int t;}; // face 0:手前 1:左 2:奥 3:右  t 0:戸口 1:灯る窓 2:暗い窓 3:破れ窓 4:閉じた戸
struct House{v3 o;float a,hx,hy;int n;float h,jet,pit,sag,seed;v3 plas,roof;vector<Op>op;vector<pair<v3,float>>dam;bool in=false;int tag=0;float ivy=0;float lean=0;bool stoneUp=false;};
float brickd(float u,float z,float bh,float bw,float sd,float&id){float r=floorf(z/bh),k=u/bw+fr(r*.5f+h1(r+sd)*.3f),c=floorf(k);id=hi3(c,r,(int)(sd*7));float fu=fr(k)*bw,fz=(z/bh-r)*bh;float e=min(min(fu,bw-fu),min(fz,bh-fz));return e<.022f?.045f:(id-.5f)*.035f+max(0.f,.05f-e)*.25f;}
Hit house(const House&h,const v3&wp){
 v3 l=rz(wp-h.o,-h.a);l.x+=h.lean*l.z+.05f*sinf(l.z*.8f+h.seed);l.y+=.04f*sinf(l.z*.9f+h.seed*2);
 float top=h.n*h.h;Hit R;float jt=h.jet*(h.n-1);
 float cutz=1e9;bool cutin=false;
 if(mode==2&&h.in){cutz=h.h-.12f;cutin=true;}if(mode==3&&h.in){cutz=2*h.h-.15f;cutin=true;}
 float dmg=1e9;for(auto&q:h.dam)dmg=min(dmg,len(l-q.first)-q.second-(fbm(l*1.7f+v3(h.seed))-.5f)*1.5f);
 for(int i=0;i<h.n;i++){float j=h.jet*i,z0=i*h.h;v3 c=l-v3(0,-j*.5f,z0+h.h*.5f);v3 b(h.hx,h.hy+j*.5f,h.h*.5f);
  float o=sbox(c,b);if(o>R.d+.3f)continue;float in=sbox(c,v3(b.x-.24f,b.y-.24f,b.z+.2f));float wall=max(o,-in);
  int f;float u;{float dx=fabsf(c.x)-b.x,dy=fabsf(c.y)-b.y;if(dx>dy){f=c.x<0?1:3;u=c.y;}else{f=c.y<0?0:2;u=c.x;}}
  float hole=1e9;Hit fil;for(auto&w:h.op)if(w.face==f&&w.z>=z0-.01f&&w.z<z0+h.h){float du=u-w.u,dz=l.z-(w.z+w.h*.5f);float arch=w.t==0||w.t==4?0:0;(void)arch;float q=max(fabsf(du)-w.w*.5f,fabsf(dz)-w.h*.5f);hole=min(hole,q);
    float dep=o; // 外面からの深さ
    float fm=max(max(fabsf(q)-.07f,dep-.07f),-dep-.2f);U(fil,Hit(fm,TIMB,v3(du*3,dz,2),h.seed));
    if(w.t==1||w.t==2){float g=max(q,fabsf(dep+.12f)-.03f);U(fil,Hit(g,w.t==1?WIN:GLASS,v3(du,dz,w.w),w.u));}
    if(w.t==3){v3 r=v3(du,dz,0);float g=max(max(q,fabsf(dep+.1f)-.03f),.05f-fabsf(fr((du*.8f+dz*.5f)*2.2f)-.5f)*.3f);U(fil,Hit(g,PLANK,v3(r.x,r.y,0),w.u));}
    if(w.t==4){float g=max(q,fabsf(dep+.12f)-.05f)+(fabsf(fr(du/.22f)-.5f)>.44f?.02f:0);U(fil,Hit(g,PLANK,v3(dz,du,1),w.u+3));float ir=max(max(q,fabsf(dep+.06f)-.02f),min(fabsf(dz-.55f),fabsf(dz+.55f))-.05f);U(fil,Hit(ir,IRON,l,0));}}
  float t2=1e9;bool stone=i==0||h.stoneUp;
  float ddz=l.z-z0;
  if(!stone){float sp=1.3f;float ex=(f==0||f==2)?b.x:b.y;float pu=fr((u+ex)/sp);float cellw=pu*sp;int cell=floorf((u+ex)/sp);
   t2=min(min(cellw,sp-cellw)-.085f,ex-.17f-fabsf(u)>0?1e9f:-(fabsf(u)-ex+.17f));t2=min(t2,fabsf(ddz-.12f)-.13f);t2=min(t2,fabsf(ddz-h.h+.1f)-.11f);t2=min(t2,fabsf(ddz-1.05f)-.065f);
   float k=(cell&1)?cellw:sp-cellw;if(hi3(cell,i,h.seed*9+f)>.35f){float line=fabsf(k*.78f-(ddz-1.05f)*.62f)*1.0f-.06f;if(ddz>1.05f)t2=min(t2,line);}
   if(hi3(cell,i,h.seed*5+f)>.6f&&ddz<1.05f)t2=min(t2,fabsf(k*.65f-(ddz-.2f)*.76f)-.055f);}
  float dd=wall;int m=PLAS;float sd=h.seed;
  if(stone){float id;dd+=brickd(u+f*3.3f,l.z,.27f,.52f,h.seed+f,id);m=STONE;sd=id;}
  else{dd+=(fbm(l*3.f)-.5f)*.03f;float fall=fbm(v3(u*.9f,ddz*.9f,h.seed*3+f));if(fall>.62f&&o<.05f){dd+=.05f;m=RUB;}}
  dd=max(dd,-hole);
  if(t2<1e8){float tb=max(max(o-.075f,t2),-(o+.2f));tb=max(max(tb,-hole),-in);if(tb<dd){dd=tb;m=TIMB;sd=h.seed+i+floorf(u);}}
  float front=0;if(cutin&&(f==0||f==1)&&i==(mode==3?1:0))front=1;
  Hit w(dd,m,m==TIMB?v3(u,l.z,o):v3(u,l.z,f),sd);U(w,fil);
  float lim=front?(z0+.42f):cutz;if(lim<1e8){float cz=l.z-lim;if(cz>w.d){w.d=cz;w.m=CUT;}else if(cz>-.05f&&w.d<.02f)w.m=CUT;}
  if(dmg<1e8&&-dmg>w.d)w.d=-dmg,w.m=m==STONE?RUB:m;
  if(!cutin){float hy=h.hy+jt*.5f,cy=l.y+jt*.5f,zr=top+hy*tanf(h.pit)-h.sag*(1-powf(cl(fabsf(l.x)/h.hx),2.f));float dp=fabsf(cy)*sinf(h.pit)+(l.z-zr)*cosf(h.pit)+.08f;if(dp>w.d)w.d=dp;}
  U(R,w);}
 // 床
 if(h.in||h.dam.size()){float fl=sbox(l-v3(0,0,.03f),v3(h.hx-.1f,h.hy-.1f,.1f));U(R,Hit(fl+(fr(l.y/.28f)<.12f?.015f:0),PLANK,v3(l.x,l.y,4),floorf(l.y/.28f)));
  for(int i=1;i<h.n;i++){float j=h.jet*i;float s=sbox(l-v3(0,-j*.5f,i*h.h-.06f),v3(h.hx-.05f,h.hy+j*.5f-.05f,.1f));if(h.in)s=max(s,-sbox(l-v3(.9f,h.hy-.75f,i*h.h),v3(1.95f,.62f,1)));s=max(s,-dmg);if(mode==2&&h.in)continue;U(R,Hit(s+(fr(l.y/.28f)<.12f?.015f:0),PLANK,v3(l.x,l.y,4),floorf(l.y/.28f)+i*9));}}
 // 屋根
 if(!cutin){float hy=h.hy+jt*.5f+.28f,cy=l.y+jt*.5f,sa=sinf(h.pit),ca=cosf(h.pit);float zr=top+(hy-.28f)*tanf(h.pit);zr-=h.sag*(1-powf(cl(fabsf(l.x)/h.hx),2.f));
  float ay=fabsf(cy),dp=ay*sa+(l.z-zr)*ca,v=ay*ca-(l.z-zr)*sa;float ends=fabsf(l.x)-(h.hx+.32f),eav=ay-hy;
  if(max(dp,max(ends,eav))<R.d){int row=floorf(v/.27f);float f=fr(v/.27f),k=l.x/.25f+row*.5f+h1(row+h.seed)*.2f;int c=floorf(k);float fu=fr(k);float id=hi3(c,row*2+(cy<0),(int)(h.seed*3));
   float miss=fbm(v3(l.x*.55f,v*.55f+(cy<0)*9,h.seed))>.60f&&id>.3f||id>.965f;float lift=.075f*f+(id-.5f)*.035f-(fu<.09f||fu>.93f?.03f:0);if(miss)lift=-.10f;
   float s=max(max(dp-lift-.03f,-(dp+.13f)),max(ends,eav));float gab=max(max(fabsf(l.x)-h.hx,dp+.1f),max(top-.02f-l.z,-(fabsf(l.x)-(h.hx-.22f))));
   float sd=-dmg;s=max(s,sd);Hit r(s,miss?PLANK:ROOF,miss?v3(l.x,v,5):v3(l.x,v,f),miss?row:id);
   float un=ay;float tg=min(min(fabsf(fr(cy/1.1f+.5f)-.5f)*1.1f-.08f,fabsf(l.z-top-1.05f)-.08f),fabsf(dp+.22f)-.12f);if(tg<0){U(r,Hit(max(gab-.07f,sd),TIMB,v3(cy,l.z,1),h.seed));}else U(r,Hit(max(gab,sd),PLAS,v3(cy,l.z,1),h.seed));(void)un;
   float raf=max(max(fabsf(fr(l.x/.75f)-.5f)*.75f-.07f,fabsf(dp+.25f)-.09f),max(fabsf(l.x)-h.hx,ay-hy+.1f));if(dmg<1e8)raf=max(raf,-(dmg+.9f+h1(floorf(l.x/.75f))*1.3f));U(r,Hit(raf,TIMB,v3(v,l.x,3),floorf(l.x/.75f)));
   float bar=max(max(fabsf(dp+.02f)-.1f,ends-.03f),max(-ends-.12f,eav));U(r,Hit(max(bar,sd),TIMB,v3(v,l.x,3),7));
   float rid=max(hypotf(cy,l.z-zr)-.12f+(fr(l.x/.4f)<.1f?.03f:0),ends);U(r,Hit(max(rid,sd),ROOF,v3(l.x,9,.8f),h1(floorf(l.x/.4f))));
   U(R,r);}
  float chx=h.hx*.55f,chy=.9f;v3 q=l-v3(chx,chy,zr+.1f);if(h.seed<50){float id;float cb=sbox(q,v3(.36f,.36f,1.1f));if(cb<R.d){cb+=brickd(fabsf(q.x)>fabsf(q.y)?q.y:q.x,l.z,.2f,.34f,h.seed,id);U(R,Hit(cb,STONE,v3(q.x,l.z,0),id));U(R,Hit(sbox(q-v3(0,0,1.1f),v3(.44f,.44f,.08f)),STONE,v3(0,0,0),.6f));}}
 }
 return R;}
Hit furnish(const House&h,const v3&wp){v3 l=rz(wp-h.o,-h.a);Hit R;float hh=h.h;
 if(mode!=3){ // 1階
  v3 q=l-v3(-1.6f,-.7f,0);U(R,Hit(sbox(q-v3(0,0,.86f),v3(.95f,.5f,.05f)),PLANK,v3(q.x,q.y,1),2));for(int i=0;i<4;i++)U(R,Hit(sbox(q-v3(i&1?.8f:-.8f,i&2?.38f:-.38f,.45f),v3(.06f,.06f,.4f)),TIMB,q,1));
  U(R,Hit(cyl(q-v3(.3f,.1f,1.0f),.05f,.12f),WAX,q,0));U(R,Hit(ell(q,v3(.3f,.1f,1.2f),v3(.045f,.045f,.1f)),FIRE,q,0));U(R,Hit(cyl(q-v3(-.35f,-.1f,.95f),.16f,.05f),IRON,q,0));
  U(R,Hit(max(sbox(q-v3(-.1f,-1.05f,.45f),v3(.8f,.17f,.04f)),-1.f),PLANK,q,5));for(int s=-1;s<2;s+=2)U(R,Hit(sbox(q-v3(-.1f+s*.6f,-1.05f,.2f),v3(.05f,.14f,.22f)),TIMB,q,5));
  v3 f=l-v3(-h.hx+.6f,1.2f,0);float ht=max(sbox(f-v3(0,0,1.2f),v3(.55f,.9f,1.2f)),-sbox(f-v3(.4f,0,.6f),v3(.6f,.55f,.55f)));float id;ht+=brickd(f.y,l.z,.24f,.4f,3,id);U(R,Hit(ht,STONE,f,id));U(R,Hit(ell(f,v3(.1f,0,.2f),v3(.3f,.4f,.14f)),RUB,f,0));
  v3 b=l-v3(2.7f,-1.7f,0);U(R,Hit(cyl(b-v3(0,0,.45f),.33f+.06f*cosf((b.z-.45f)*3),.45f)+0,PLANK,v3(b.z,atan2f(b.y,b.x)*.33f,1),4));for(float z:{.15f,.45f,.75f})U(R,Hit(cyl(b-v3(0,0,z),.4f,.03f),IRON,b,0));
  v3 c=l-v3(3.0f,-.6f,.3f);U(R,Hit(sbox(rz(c,.3f),v3(.35f,.3f,.3f)),PLANK,v3(c.x,c.z,1),8));
  v3 s=l-v3(-.4f,h.hy-.48f,1.0f);if(s.x>-2.8f&&s.x<-.6f){U(R,Hit(max(sbox(s-v3(-1.7f,0,0),v3(.8f,.2f,1.0f)),-min(sbox(s-v3(-1.7f,-.1f,.5f),v3(.72f,.2f,.36f)),sbox(s-v3(-1.7f,-.1f,-.4f),v3(.72f,.2f,.36f)))),PLANK,s,9));for(int i=0;i<4;i++)U(R,Hit(cyl(s-v3(-2.2f+i*.33f,0,.25f),.08f+.03f*(i%2),.13f),i%2?RED:WAX,s,0));}}
 // 階段。奥の壁に沿って右から左へ上る
 if(mode!=3)for(int i=0;i<12;i++){float z=(i+1)*hh/12.f;U(R,Hit(sbox(l-v3(2.75f-i*.31f,h.hy-.75f,z-.05f),v3(.17f,.5f,.045f)),PLANK,v3(l.y,l.x,1),i));}
 if(mode!=3)U(R,Hit(cap(l,v3(2.9f,h.hy-1.28f,.15f),v3(-.7f,h.hy-1.28f,hh),.07f),TIMB,l,2));
 if(mode==3||mode==0){float z=hh+.05f;if(mode==3)for(int i=5;i<12;i++){float zz=(i+1)*hh/12.f;U(R,Hit(sbox(l-v3(2.75f-i*.31f,h.hy-.75f,zz-.05f),v3(.17f,.5f,.045f)),PLANK,v3(l.y,l.x,1),i));}
  v3 q=l-v3(2.5f,-1.9f,z);U(R,Hit(sbox(q-v3(0,0,.3f),v3(.95f,.65f,.18f)),TIMB,q,1));U(R,Hit(sbox(q-v3(-.05f,0,.52f),v3(.88f,.58f,.1f))+(fbm(q*4.f)-.5f)*.06f,RED,q,0));U(R,Hit(sbox(q-v3(.7f,0,.66f),v3(.2f,.4f,.08f))-.03f,CLOTH,q,0));U(R,Hit(sbox(q-v3(.98f,0,.6f),v3(.05f,.68f,.6f)),PLANK,v3(q.z,q.y,1),3));
  v3 c=l-v3(-2.9f,-2.2f,z);U(R,Hit(sbox(c-v3(0,0,.3f),v3(.6f,.35f,.3f)),PLANK,v3(c.x,c.z,1),6));U(R,Hit(sbox(c-v3(0,0,.42f),v3(.62f,.37f,.03f)),IRON,c,6));
  U(R,Hit(cyl(c-v3(.2f,0,.7f),.05f,.1f),WAX,c,0));U(R,Hit(ell(c,v3(.2f,0,.88f),v3(.045f,.045f,.1f)),FIRE,c,0));
  v3 r=l-v3(0,-1.0f,z);U(R,Hit(sbox(r,v3(1.2f,.8f,.02f)),RED,v3(r.x,r.y,8),1));
  v3 w=l-v3(-2.6f,1.6f,z);U(R,Hit(ell(w,v3(0,0,.12f),v3(.3f,.85f,.2f))+(fr(w.y/.22f)<.2f?.03f:0),CLOTH,w,1));U(R,Hit(ell(w,v3(0,-.75f,.16f),v3(.17f,.2f,.17f)),CLOTH,w,1));
  for(int s=0;s<3;s++)U(R,Hit(cap(l,v3(-1.15f+s*2.1f,h.hy-1.42f,z),v3(-1.15f+s*2.1f,h.hy-1.42f,z+.95f),.05f),TIMB,l,2));U(R,Hit(cap(l,v3(-1.15f,h.hy-1.42f,z+.95f),v3(3.0f,h.hy-1.42f,z+.95f),.05f),TIMB,l,2));}
 return R;}
Hit ground(const v3&p){v3 r=p-mid;float a=dot(r,ax),b=dot(r,nx);float hh=(fbm(v3(p.x*.35f,p.y*.35f,0))-.5f)*.22f;float half=2.7f+.5f*sinf(a*.45f)+(a>3&&a<11?1.6f:0);float e=fabsf(b)-half+(fbm(v3(p.x*.9f,p.y*.9f,4))-.5f)*1.3f;const float rd=hypotf(a-12.3f,b-1.35f)-2.7f;e=min(e,rd);
 float gut=fabsf(b-.35f*sinf(a*.7f)-.5f);float h=hh;int m=DIRT;float s=0;v3 l(a,b,0);
 // 石畳
 int ci=floorf(a/.34f),cj=floorf(b/.27f);float d1=9,d2=9;int bi=0,bj=0;for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){int u=ci+i,v=cj+j;float x=(u+.5f+(v&1)*.5f*0+(hi3(u,v,1)-.5f)*.55f)*.34f-a,y=(v+.5f+(hi3(u,v,2)-.5f)*.5f)*.27f-b;float d=hypotf(x,y*1.15f);if(d<d1){d2=d1;d1=d;bi=u;bj=v;}else if(d<d2)d2=d;}
 float id=hi3(bi,bj,5);float miss=fbm(v3(p.x*.7f,p.y*.7f,8))-(rd<0?.12f:0);if(e<0&&!(miss>.63f&&id>.35f)){float ed=d2-d1;h+=.05f*sst(.0f,.07f,ed)+(id-.5f)*.05f+.03f;m=COB;s=id;l=v3(ed,b,e);}
 else{h+=(fbm(v3(p.x*3,p.y*3,1))-.5f)*.09f;}
 if(gut<.42f&&e<.5f){h=hh-.10f+.09f*sst(.18f,.42f,gut);float fw=.16f*sst(.30f,.62f,fbm(v3(a*.55f,0,3)))+.05f*vn(v3(a*3,0,0));if(gut<fw){m=BLOOD;h=hh-.07f;l=v3(a,b,gut/fw);}else{m=STONE;s=hi3(floorf(a/.5f),b>0,3);if(fr(a/.5f)<.06f)h-=.04f;}}
 return Hit((p.z-h)*.75f,m,l,s);}
struct Rib{vector<v3>p;vector<float>r;float seed;};
Rib mkrib(v3 a,v3 b,float hgt,float r0,float r1,float sd){Rib R;R.seed=sd;for(int i=0;i<=26;i++){float t=i/26.f;v3 q=mix(a,b,t+.10f*sinf(t*3.14159f));q.z=-1.2f+(hgt+1.2f)*powf(sinf(3.14159f*min(1.f,t*.86f+.02f)),.72f);R.p.push_back(q);R.r.push_back(mixf(r0,r1,t)*(1+.12f*sinf(t*19+sd)));}return R;}
void addrib(Rib R){auto P=make_shared<Rib>(R);for(int s=0;s<26;s+=4){int e=min(s+4,26);v3 c(0,0,0);for(int i=s;i<=e;i++)c=c+R.p[i];c=c*(1.f/(e-s+1));float rr=0;for(int i=s;i<=e;i++)rr=max(rr,len(R.p[i]-c)+R.r[i]+.3f);
 O.push_back({c,rr,[P,s,e](const v3&p){float d=1e9;float bt=0;v3 ba;for(int i=s;i<e;i++){v3 a=P->p[i],b=P->p[i+1];v3 pa=p-a,q=b-a;float h=cl(dot(pa,q)/dot(q,q));float x=len(pa-q*h)-mixf(P->r[i],P->r[i+1],h);if(x<d){d=x;bt=i+h;ba=norm(q);}}
  float al=bt*1.1f;v3 n=norm(p-mix(P->p[(int)bt],P->p[min(26,(int)bt+1)],fr(bt)));float an=atan2f(dot(n,norm(cross(ba,v3(1,.3f,0)))),dot(n,v3(1,.3f,0)));
  d+=(fbm(v3(al*1.4f,an*2.2f,P->seed))-.5f)*.22f+.035f*sinf(an*9+fbm(p*.8f)*5);float cr=fabsf(fbm(v3(al*.8f,an*1.3f,P->seed+5))-.5f);bool ck=cr<.022f;if(ck)d+=.09f;d+=vn(p*5.f)>.8f?.05f:0;{float k=sst(.50f,.60f,fbm(p*.75f+v3(1,5,2))+.16f*sst(5.f,.5f,p.z));d-=k*(.05f+.07f*fbm(p*3.2f));}
  bool gl=ck&&p.z<7.f+2*sinf(P->seed);return Hit(d*.8f,gl?BLOOD:BONE,v3(al,an,cr),P->seed);},.42f,9});}}
void lantern(v3 c,int k){O.push_back({c,.6f,[c](const v3&p){v3 q=p-c;Hit R;U(R,Hit(cyl(q-v3(0,0,.22f),.17f,.03f),IRON,q,0));U(R,Hit(cyl(q-v3(0,0,-.2f),.15f,.03f),IRON,q,0));for(int i=0;i<4;i++){float a=i*1.57f+.7f;U(R,Hit(cap(q,v3(cosf(a)*.14f,sinf(a)*.14f,-.2f),v3(cosf(a)*.14f,sinf(a)*.14f,.2f),.025f),IRON,q,0));}U(R,Hit(cyl(q,.1f,.15f),FIRE,q,0));U(R,Hit(cap(q,v3(0,0,.25f),v3(0,0,.42f),.03f),IRON,q,0));return R;},0,k});}
// 遺体。首を原点に、下へ伸びる。arm 0 で垂れ、1 で横へ広がる
Hit corpse(v3 l,float arm,float sd){Hit R;float sw=.06f*sinf(sd*7);v3 hd(.05f,-.07f,.06f);U(R,Hit(ell(l,hd,v3(.10f,.105f,.13f)),SKIN,l,0));U(R,Hit(ell(l,hd+v3(0,-.075f,-.05f),v3(.045f,.05f,.05f)),DARK,l,0));for(int i=0;i<6;i++)U(R,Hit(cap(l,hd+v3(-.07f+i*.028f,.02f,.08f),hd+v3(-.09f+i*.036f,-.05f,-.22f-.08f*h1(i+sd)),.026f,.008f),DARK,l,0));
 float t=smin(cap(l,v3(0,0,-.16f),v3(sw,0,-.60f),.155f,.12f),ell(l,v3(sw,0,-.66f),v3(.16f,.12f,.12f)),.1f);U(R,Hit(t,SKIN,l,0));float e=.16f*vn(v3(l.x*9,sd,2));float a=atan2f(l.y,l.x);float sk=max(max(hypotf(l.x-sw,l.y*1.2f)-.17f-.08f*cl((-l.z-.4f)/.7f)-.018f*sinf(a*7+sd),l.z+.13f),-l.z-1.08f-e);if(fbm(l*5.f+v3(sd))>.60f)sk=max(sk,.04f);U(R,Hit(sk*.7f,CLOTH,l,0));
 for(int s=-1;s<2;s+=2){v3 sh(s*.19f,0,-.17f),el=mix(v3(s*.25f,.02f,-.50f),v3(s*.48f,0,-.08f),arm),hn=mix(v3(s*.23f,-.05f,-.80f),v3(s*.78f,-.02f,.06f),arm);U(R,Hit(cap(l,sh,el,.055f,.045f),SKIN,l,0));U(R,Hit(cap(l,el,hn,.042f,.030f),SKIN,l,0));U(R,Hit(ell(l,hn+v3(0,0,arm>.5f?0:-.06f),v3(.04f,.03f,.075f)),SKIN,l,0));v3 k(sw+s*.10f,-.03f*s,-1.08f),f(sw+s*.09f,.05f,-1.48f);U(R,Hit(cap(l,v3(sw+s*.08f,0,-.70f),k,.085f,.058f),SKIN,l,0));U(R,Hit(cap(l,k,f,.052f,.036f),SKIN,l,0));U(R,Hit(cap(l,f,f+v3(0,-.09f,-.10f),.036f,.022f),SKIN,l,0));}return R;}
Hit skull(v3 l,float s){float d=smin(ell(l,v3(0,.02f,.02f),v3(.105f,.125f,.105f)),sbox(l-v3(0,-.07f,-.075f),v3(.045f,.035f,.035f))-.02f,.04f);for(int k=-1;k<2;k+=2)d=max(d,-ell(l,v3(k*.042f,-.115f,-.01f),v3(.030f,.05f,.033f)));return Hit(d,SKULL,l,s);}
void rope(v3 a,v3 b,float sag,int k){v3 c=(a+b)*.5f-v3(0,0,sag*.5f);O.push_back({c,len(b-a)*.5f+sag+1.f,[=](const v3&p){v3 q=b-a;float t=cl(dot(p-a,q)/dot(q,q));auto P=[&](float t){return a+q*t-v3(0,0,sag*4*t*(1-t));};Hit R;U(R,Hit((len(p-P(t))-.03f)*.7f,ROPE,v3(t*len(q),0,0),0));float L=len(q);int n=L/.36f,c0=(int)floorf(t*n);for(int i=max(1,c0-1);i<=min(n-1,c0+2);i++){v3 g=p-P((i+.0f)/n);float s=h1(i*3.f+k),ln=.28f+.5f*h1(i*5.f+k);v3 u=rz(g,-(A+s*.8f-.4f));if(s<.62f){u.y+=.05f*sinf(u.z*5+i);float d=max(sbox(u-v3(0,0,-ln*.5f),v3(.075f,.012f,ln*.5f)),-ln+.10f*fabsf(u.x)*10-u.z);U(R,Hit(d*.7f,s<.34f?RED:CLOTH,v3(u.x,u.z,0),0));}else if(s<.82f){U(R,Hit(cap(g,v3(),v3(0,0,-ln*.6f),.012f),ROPE,g,0));Hit h=skull((u+v3(0,0,ln*.6f+.1f))*(1/.8f),.2f);h.d*=.8f;U(R,h);}else{U(R,Hit(cap(g,v3(),v3(0,0,-ln*.3f),.012f),ROPE,g,0));U(R,Hit(min(cap(g,v3(.0f,0,-ln*.3f),v3(.03f,0,-ln*.3f-.3f),.022f),min(ell(g,v3(0,0,-ln*.3f),v3(.04f,.03f,.035f)),ell(g,v3(.03f,0,-ln*.3f-.3f),v3(.045f,.03f,.035f)))),SKULL,g,.2f));}}return R;},0,8});}
struct Tree{v3 o;float k,s;int c;float dens;};vector<Tree>TR={{st(-9.6f,-7.6f),.95f,0,1,.30f},{st(8.8f,-5.4f),1.0f,1.9f,0,.9f},{st(-13.2f,11.8f),1.15f,3.1f,0,1},{st(1.8f,-12.6f),1.05f,4.4f,1,.7f},{st(17.2f,-11.6f),1.1f,2.4f,0,1},{st(-20.f,-1.8f),.9f,5.2f,1,.45f},{st(5.6f,14.6f),1.2f,.9f,0,1},{st(23.5f,4.6f),.95f,3.7f,1,.25f}};
const v3 RIT0=st(12.3f,1.35f);const float RR0=2.05f;
void build(){
 O.push_back({mid,200,ground,0,1});
 auto add=[&](House h){auto P=make_shared<House>(h);float top=h.n*h.h+(h.hy+1)*tanf(h.pit)+1.6f;float ex=hypotf(h.hx,h.hy+h.jet*h.n)+.6f;float r=hypotf(ex,top*.5f);O.push_back({h.o+v3(0,0,top*.5f),r,[P](const v3&p){Hit R=house(*P,p);if(P->in&&R.d>-.1f)U(R,furnish(*P,p));return R;},h.ivy,h.tag});};
 House h;h.a=A;h.o=st(-8.6f,6.4f);h.hx=3.8f;h.hy=2.9f;h.n=2;h.h=2.75f;h.jet=.45f;h.pit=.86f;h.sag=.35f;h.seed=1.3f;h.plas=hexc(0x9a8f86);h.op={{0,.6f,.1f,1.05f,2.05f,0},{0,-1.9f,1.0f,1.1f,.95f,3},{0,-2.1f,3.65f,.95f,1.1f,1},{0,1.6f,3.65f,.95f,1.1f,2},{1,0,3.6f,.9f,1.1f,2},{1,-.9f,1.0f,.8f,.9f,2}};h.in=true;h.tag=2;h.ivy=.30f;add(h);
 h=House();h.a=A+.05f;h.o=st(.9f,7.1f);h.hx=2.5f;h.hy=3.1f;h.n=3;h.h=2.6f;h.jet=.5f;h.pit=1.0f;h.sag=.15f;h.seed=4.7f;h.lean=.035f;h.op={{0,-.9f,.1f,1.0f,2.0f,4},{0,1.1f,.95f,.9f,.9f,2},{0,-.75f,3.45f,.85f,1.05f,2},{0,1.05f,3.45f,.85f,1.05f,1},{0,.1f,6.05f,.85f,1.05f,3},{1,.2f,3.45f,.9f,1.1f,3},{1,-.4f,6.0f,.8f,1.0f,2}};h.tag=3;h.ivy=.2f;h.dam={{v3(2.0f,-1.2f,9.6f),2.0f}};add(h);
 h=House();h.a=A-.03f;h.o=st(17.5f,7.6f);h.hx=4.2f;h.hy=3.0f;h.n=2;h.h=2.9f;h.jet=.4f;h.pit=.9f;h.sag=.5f;h.seed=9.1f;h.op={{0,-2.3f,.95f,1.0f,1.0f,1},{0,-.3f,.1f,1.1f,2.0f,4},{0,-2.2f,3.7f,.9f,1.1f,2},{0,.4f,3.7f,.9f,1.1f,2},{1,0,3.7f,.9f,1.1f,2}};h.tag=4;h.ivy=.24f;add(h);
 // 通りの手前で崩れた家
 h=House();h.a=A+.06f;h.o=st(1.5f,-7.2f);h.hx=4.1f;h.hy=3.2f;h.n=2;h.h=2.7f;h.jet=0;h.pit=.8f;h.sag=.2f;h.seed=62;h.dam={{v3(-1.2f,1.4f,5.6f),4.3f},{v3(3.0f,-1.5f,5.8f),3.6f},{v3(-4.f,2.6f,2.6f),1.7f}};h.op={{2,.8f,.1f,1.1f,2.0f,0},{1,-.8f,.9f,.9f,1.0f,3},{0,-1.6f,.9f,.9f,1.0f,2}};h.tag=5;h.ivy=.42f;add(h);
 h=House();h.a=A;h.o=st(-14.8f,-5.0f);h.hx=3.4f;h.hy=2.6f;h.n=1;h.h=2.5f;h.jet=0;h.pit=.8f;h.sag=.5f;h.seed=13;h.op={{1,0,.9f,.8f,.9f,2}};h.tag=6;h.ivy=.36f;add(h);
 h=House();h.a=A+.22f;h.o=st(-7.8f,15.2f);h.hx=3.6f;h.hy=2.8f;h.n=2;h.h=2.6f;h.jet=.4f;h.pit=.95f;h.sag=.3f;h.seed=17;h.op={{0,-1.6f,3.5f,.9f,1.1f,2},{0,1.3f,3.5f,.9f,1.1f,1},{1,0,3.4f,.9f,1.1f,2}};h.tag=9;h.ivy=.3f;add(h);
 h=House();h.a=A-1.42f;h.o=st(-17.6f,8.4f);h.hx=2.9f;h.hy=2.5f;h.n=2;h.h=2.6f;h.jet=.35f;h.pit=.9f;h.sag=.4f;h.seed=23;h.op={{0,0,3.5f,.9f,1.1f,3},{1,.2f,3.5f,.9f,1.1f,2}};h.dam={{v3(-1.4f,-1.6f,6.6f),2.4f}};h.tag=9;h.ivy=.36f;add(h);
 h=House();h.a=A+.12f;h.o=st(12.6f,-8.4f);h.hx=3.4f;h.hy=2.7f;h.n=2;h.h=2.5f;h.jet=.35f;h.pit=.95f;h.sag=.45f;h.seed=31;h.op={{0,-1.4f,3.4f,.9f,1.1f,1},{0,1.2f,3.4f,.9f,1.1f,2},{1,0,3.3f,.9f,1.1f,2},{0,.2f,.1f,1.0f,2.0f,4}};h.tag=9;h.ivy=.34f;add(h);
 h=House();h.a=A-.16f;h.o=st(21.5f,-6.6f);h.hx=3.2f;h.hy=2.8f;h.n=2;h.h=2.7f;h.jet=.4f;h.pit=.85f;h.sag=.3f;h.seed=37;h.op={{0,0,3.6f,.9f,1.1f,2},{1,0,3.5f,.9f,1.1f,1}};h.tag=9;h.ivy=.3f;add(h);
 h=House();h.a=A+1.35f;h.o=st(-3.2f,-14.6f);h.hx=3.0f;h.hy=2.5f;h.n=1;h.h=2.6f;h.jet=0;h.pit=.95f;h.sag=.5f;h.seed=41;h.op={{0,0,.9f,.9f,.9f,2},{1,0,.1f,1.0f,1.9f,4}};h.dam={{v3(1.8f,1.2f,4.6f),2.2f}};h.tag=9;h.ivy=.4f;add(h);
 h=House();h.a=A+.3f;h.o=st(27.f,9.f);h.hx=3.4f;h.hy=2.8f;h.n=2;h.h=2.7f;h.jet=.4f;h.pit=.9f;h.sag=.3f;h.seed=43;h.op={{0,0,3.6f,.9f,1.1f,2}};h.tag=9;h.ivy=.3f;add(h);
 // 崩れた塀
 for(int k=0;k<4;k++){v3 a=k==0?st(6.6f,-6.2f):k==1?st(-9.5f,-9.2f):k==2?st(3.6f,-13.f):st(-14.5f,5.2f),b=k==0?st(9.0f,-10.5f):k==1?st(-5.2f,-10.6f):k==2?st(9.8f,-13.8f):st(-13.2f,9.5f);v3 c=(a+b)*.5f;float L=len(b-a)*.5f,an=atan2f(b.y-a.y,b.x-a.x);O.push_back({c+v3(0,0,.7f),L+1.2f,[c,L,an,k](const v3&p){v3 l=rz(p-c,-an);float id;float top=1.5f+(fbm(v3(l.x*.7f,k*4.f,0))-.5f)*2.6f;float d=max(sbox(l-v3(0,0,.6f),v3(L,.22f,1.2f)),(l.z-top)*.7f);d+=brickd(fabsf(l.y)>.18f?l.x:l.y,l.z,.25f,.46f,k+50,id);return Hit(d,STONE,v3(l.x,l.z,0),id);},.36f,11});}
 // 墓
 for(int i=0;i<15;i++){v3 o=st(4.4f+(i%5)*1.25f+h1(i*2.f)*.5f,-10.6f-(i/5)*1.35f-h1(i*3.f)*.4f,0);float t=(h1(i*5.f)-.5f)*.5f;int ty=i%3;O.push_back({o+v3(0,0,.5f),1.2f,[o,t,ty,i](const v3&p){v3 l=ry(rz(p-o,-A-.1f*i),t);Hit R;if(ty){float d=ty==1?max(sbox(l-v3(0,0,.4f),v3(.27f,.07f,.55f)),hypotf(l.x,max(0.f,l.z-.62f))-.27f):min(sbox(l-v3(0,0,.45f),v3(.07f,.07f,.6f)),sbox(l-v3(0,0,.72f),v3(.27f,.06f,.07f)));if(ty==1&&l.y<0){float e=min(max(fabsf(l.x)-.025f,fabsf(l.z-.55f)-.16f),max(fabsf(l.z-.6f)-.025f,fabsf(l.x)-.1f));if(e<0)d+=.03f;}U(R,Hit(d+(fbm(l*4.f)-.5f)*.03f,STONE,v3(l.x,l.z,0),h1(i*7.f)));}else{U(R,Hit(cap(l,v3(0,0,0),v3(0,0,.95f),.05f),TIMB,l,1));U(R,Hit(cap(l,v3(-.3f,0,.68f),v3(.3f,0,.74f),.045f),TIMB,l,1));}U(R,Hit(ell(p-o,rz(v3(0,-.75f,-.05f),A),v3(.42f,.6f,.2f))+(fbm(p*4.f)-.5f)*.08f,DIRT,l,0));return R;},.1f,8});}
 // 屋台
 {v3 o=st(-15.4f,4.3f);O.push_back({o+v3(0,0,1.2f),2.6f,[o](const v3&p){v3 l=rz(p-o,-A-.08f);Hit R;for(int i=0;i<4;i++)U(R,Hit(cap(l,v3(i&1?1.35f:-1.35f,i&2?.7f:-.8f,0),v3(i&1?1.35f:-1.35f,i&2?.7f:-.8f,i&2?2.5f:2.0f),.055f),TIMB,l,1));U(R,Hit(sbox(l-v3(0,-.35f,.85f),v3(1.35f,.42f,.05f)),PLANK,v3(l.x,l.y,1),4));U(R,Hit(sbox(l-v3(0,-.72f,.45f),v3(1.3f,.04f,.38f)),PLANK,v3(l.x,l.z,1),6));float zz=2.28f+l.y*.32f-.16f*(1-powf(l.x/1.5f,2))*(1-powf(fabsf(l.y)/1.2f,2));float te=fbm(v3(l.x*1.6f,l.y*1.6f,7));float a=max(fabsf(l.z-zz)-.03f,max(fabsf(l.x)-1.6f,fabsf(l.y)-1.1f-.1f*sinf(l.x*9)));if(te>.64f)a=max(a,.05f);U(R,Hit(a*.7f,fr(l.x/.8f)<.5f?ROBE:CLOTH,l,0));for(int i=0;i<6;i++){v3 c=l-v3(-1.05f+i*.42f,-.35f+.12f*(i%2),1.0f);U(R,Hit(i%3?ell(c,v3(0,0,.02f),v3(.13f,.12f,.14f)):cyl(c,.1f,.14f),i%3==1?PALE:i%3?RUB:WAX,c,0));}return R;},0,8});}
 // 奥の聖堂の壁と塔
 {v3 o=st(9.0f,9.2f);O.push_back({o+v3(0,0,6),9.f,[o](const v3&p){v3 l=rz(p-o,-A);Hit R;float id;float w=max(sbox(l-v3(0,0,3.8f),v3(3.0f,.45f,3.8f)),-1e9f);float ar=max(fabsf(l.x)-.95f,l.z>4.2f?hypotf(fabsf(l.x)+.75f,l.z-4.2f)-1.7f:-1.f);ar=max(ar,.9f-l.z);float win=max(ar,fabsf(l.y)-.6f);
   float dm=l.z-7.2f+(fbm(v3(l.x*.8f,3,1))-.5f)*3.4f;w=max(max(w,-win),dm);w+=brickd(l.x,l.z,.36f,.7f,21,id);U(R,Hit(w,STONE,v3(l.x,l.z,0),id));float fr0=max(fabsf(ar)-.13f,fabsf(l.y)-.55f);U(R,Hit(max(fr0,dm),STONE,v3(l.x,l.z,0),.75f));
   float mul=min(fabsf(fabsf(l.x)-.33f)-.05f,min(fabsf(l.z-2.3f),fabsf(l.z-3.9f))-.05f);U(R,Hit(max(max(mul,ar),fabsf(l.y)-.12f),STONE,l,.7f));float brk=vn(v3(l.x*2.2f,l.z*2.2f,3));U(R,Hit(max(max(ar,fabsf(l.y)-.04f),brk>.62f?.05f:-1.f),LEAD,v3(l.x,l.z,0),0));
   for(int s=-1;s<2;s+=2){v3 q=l-v3(s*2.9f,-.75f,0);float b=sbox(q-v3(0,q.z*.05f,2.6f),v3(.38f,.55f,2.6f));b+=brickd(q.x,q.z,.36f,.6f,s+4,id);U(R,Hit(b,STONE,v3(l.x,l.z,0),id));}
   v3 t=l-v3(4.6f,.9f,0);float tw=sbox(t-v3(0,0,5.6f),v3(1.7f,1.7f,5.6f));tw=max(tw,-max(max(fabsf(t.x)-.45f,-1.f),max(fabsf(t.z-8.6f)-1.1f,t.y)));tw=max(tw,t.z-9.9f+(fbm(v3(t.x*.9f,t.y*.9f,6))-.5f)*4);tw+=brickd(fabsf(t.x)>fabsf(t.y)?t.y:t.x,t.z,.36f,.66f,31,id);U(R,Hit(tw,STONE,v3(t.x,t.z,0),id));return R;},.26f,7});}
 // 神の肋骨
 addrib(mkrib(st(5.6f,-4.6f),st(7.6f,15.5f),12.5f,1.05f,.42f,1));addrib(mkrib(st(-4.9f,-6.6f),st(-1.6f,14.5f),12.8f,1.15f,.45f,2.6f));addrib(mkrib(st(15.6f,-4.4f),st(18.2f,16),12,.95f,.4f,4.2f));
 // 偶像。獣の頭骨と枝角、開いた肋の中に釘を打った心臓
 {v3 o=st(11.9f,4.9f);O.push_back({o+v3(0,0,2.0f),2.8f,[o](const v3&p){v3 l=rz(p-o,-A);Hit R;float b=sbox(l-v3(0,0,.35f),v3(.85f,.8f,.35f));b=min(b,sbox(l-v3(0,0,.85f),v3(.6f,.55f,.2f)));U(R,Hit(b+(fbm(l*4.f)-.5f)*.07f,STONE,v3(l.x,l.z,0),.4f));v3 q=l-v3(0,0,1.0f);
   U(R,Hit(cap(q,v3(0,.10f,0),v3(0,.10f,2.1f),.09f,.07f),TIMB,v3(q.z,q.x,1),1));float r=hypotf(q.x,q.y),a=atan2f(q.y,q.x);float sk=max(fabsf(r-.26f-.20f*cl((1.05f-q.z)/1.05f)-.03f*sinf(a*8))-.03f,max(q.z-1.02f,-q.z+.06f*sinf(a*5)));U(R,Hit(sk*.65f,ROBE,q,0));
   for(int i=0;i<5;i++)for(int s=-1;s<2;s+=2){float z=1.78f-i*.15f,w=.32f-.02f*i;v3 A0(0,.10f,z+.05f),B(s*w,.0f,z),C(s*w*.75f,-.30f,z-.06f),D(s*.13f,-.36f,z-.12f);U(R,Hit(min(cap(q,A0,B,.034f),min(cap(q,B,C,.032f),cap(q,C,D,.030f,.014f))),SKULL,q,.3f));}
   float ht=smin(ell(q,v3(-.03f,-.12f,1.45f),v3(.14f,.12f,.18f)),ell(q,v3(.07f,-.12f,1.56f),v3(.09f,.09f,.10f)),.06f)+(fbm(q*9.f)-.5f)*.03f;U(R,Hit(ht,FLESH,q,0));for(int i=0;i<4;i++){v3 e(-.12f+i*.08f,-.42f,1.34f+.09f*(i*2%3));U(R,Hit(cap(q,mix(e,v3(0,-.12f,1.47f),.75f),e,.012f,.020f),IRON,q,0));}
   v3 h=rx(q-v3(0,-.10f,2.18f),-.30f);float sn=smin(ell(h,v3(0,.02f,.05f),v3(.15f,.19f,.16f)),cap(h,v3(0,-.10f,0),v3(0,-.34f,-.20f),.105f,.055f),.08f);for(int s=-1;s<2;s+=2){sn=max(sn,-ell(h,v3(s*.10f,-.13f,.05f),v3(.05f,.06f,.045f)));U(R,Hit(cap(q,v3(s*.10f,0,2.28f),v3(s*.40f,.06f,2.62f),.045f,.036f),TIMB,q,1));U(R,Hit(cap(q,v3(s*.40f,.06f,2.62f),v3(s*.46f,.02f,3.12f),.036f,.012f),TIMB,q,1));U(R,Hit(cap(q,v3(s*.27f,.04f,2.47f),v3(s*.24f,-.10f,2.86f),.028f,.010f),TIMB,q,1));U(R,Hit(cap(q,v3(s*.42f,.05f,2.74f),v3(s*.68f,.0f,2.98f),.028f,.010f),TIMB,q,1));
    v3 a1(s*.62f,-.22f,1.62f);U(R,Hit(cap(q,v3(s*.08f,.10f,1.86f),a1,.045f),TIMB,q,1));for(int k=-1;k<2;k++)U(R,Hit(cap(q,a1,a1+v3(s*.05f+k*.06f,-.10f,.20f),.018f,.008f),SKULL,q,.3f));U(R,Hit(max(sbox(rz(q-a1+v3(0,-.02f,.32f),.0f),v3(.10f,.015f,.30f)),(fbm(q*6.f)>.58f?.04f:-1.f))*.7f,RED,v3(q.x,q.z,0),0));}U(R,Hit(sn,SKULL,h,.1f));
   for(int i=0;i<15;i++){float a=h1(i*3.1f)*3.14f+3.14f;float r=.66f+.28f*h1(i*7.f);v3 c(cosf(a)*r,sinf(a)*r,r>.84f?.1f:.76f);float hh=.05f+.12f*h1(i*5.f);U(R,Hit(cyl(l-c-v3(0,0,hh),.045f,hh),WAX,l,0));if(i%3)U(R,Hit(ell(l,c+v3(0,0,hh*2+.07f),v3(.035f,.035f,.07f)),FIRE,l,0));}return R;},0,8});}
 // 祈った姿のまま死んだ信徒
 {const float W2[][2]={{25,2.85f},{52,2.75f},{128,2.75f},{156,2.85f},{212,2.8f},{-30,2.9f}};int i=0;for(auto&w:W2){float a=w[0]*.01745f;v3 o=RIT0+ax*(cosf(a)*w[1])+nx*(sinf(a)*w[1]);float an=A+a+3.14159f+1.5708f+.0f;float sd=i++*1.7f+.3f;O.push_back({o+v3(0,0,.5f),1.25f,[o,an,sd](const v3&p){v3 l=rz(p-o,-an);Hit R;float a=atan2f(l.x,l.y);float t=smin(ell(l,v3(0,.14f,.22f),v3(.30f,.38f,.26f)),cap(l,v3(0,.06f,.34f),v3(0,-.10f,.74f),.22f,.17f),.14f);t=smin(t,ell(l,v3(0,-.22f,.90f),v3(.135f,.155f,.155f)),.07f);t=max(t,-ell(l,v3(0,-.37f,.86f),v3(.085f,.10f,.10f)));t+=.016f*sinf(a*9+sd)*cl(1.2f-l.z)+(fbm(l*4.f+v3(sd))-.5f)*.03f;U(R,Hit(t*.85f,ROBE,l,0));U(R,Hit(ell(l,v3(0,-.27f,.87f),v3(.075f,.085f,.09f)),SKULL,l,.8f));for(int s=-1;s<2;s+=2){U(R,Hit(cap(l,v3(s*.19f,-.10f,.66f),v3(s*.17f,-.36f,.46f),.075f,.075f),ROBE,l,0));U(R,Hit(cap(l,v3(s*.15f,-.36f,.46f),v3(s*.02f,-.46f,.66f),.032f,.026f),SKIN,l,0));}return R;},0,8});}}
 // 円を囲む蝋燭
 for(int i=0;i<21;i++){float a=(i+.3f*h1(i*3.f))*6.2832f/21,r=RR0+.22f+.16f*h1(i*5.f);v3 o=RIT0+ax*(cosf(a)*r)+nx*(sinf(a)*r)+v3(0,0,.03f);float hh=.04f+.09f*h1(i*7.f);bool on=h1(i*11.f)>.25f;O.push_back({o+v3(0,0,.1f),.35f,[o,hh,on](const v3&p){v3 l=p-o;Hit R(cyl(l-v3(0,0,hh),.045f,hh),WAX,l,0);U(R,Hit(ell(l,v3(0,0,0),v3(.10f,.09f,.03f)),WAX,l,0));if(on)U(R,Hit(ell(l,v3(0,0,hh*2+.06f),v3(.032f,.032f,.065f)),FIRE,l,0));return R;},0,8});}
 // 頭蓋の山
 for(int k=0;k<3;k++){v3 c=k==0?st(6.9f,-3.7f):k==1?st(13.6f,4.3f):st(-3.5f,-4.1f);int N=k==1?16:34;for(int i=0;i<N;i++){float a=h1(i*3.f+k)*6.283f,q=sqrtf(h1(i*5.f+k*7))*(k==1?.55f:1.0f);v3 o=c+v3(cosf(a)*q,sinf(a)*q*.8f,.08f+.42f*cl(1-q)*h1(i*9.f+k));float t=h1(i*13.f)*6.283f,u=(h1(i*17.f)-.5f)*1.4f,s=h1(i*19.f);O.push_back({o,.24f,[=](const v3&p){return skull(rx(rz(p-o,t),u),s);},0,8});}}
 // 肋から吊られた遺体
 {const float HG[][5]={{0,.20f,4.3f,0,1},{0,.33f,3.6f,1,2},{0,.43f,5.2f,0,3},{1,.36f,4.9f,0,5},{1,.52f,5.8f,1,6},{2,.30f,4.6f,0,7}};Rib rb[3]={mkrib(st(5.6f,-4.6f),st(7.6f,15.5f),12.5f,1.05f,.42f,1),mkrib(st(-4.9f,-6.6f),st(-1.6f,14.5f),12.8f,1.15f,.45f,2.6f),mkrib(st(15.6f,-4.4f),st(18.2f,16),12,.95f,.4f,4.2f)};for(auto&g:HG){int i=g[1]*26;v3 t=rb[(int)g[0]].p[i];v3 o(t.x,t.y,g[2]);bool up=g[3]>0;float sd=g[4];O.push_back({(o+t)*.5f-v3(0,0,.8f),(t.z-g[2])*.5f+1.4f,[=](const v3&p){v3 l=p-o;Hit R(cap(p,o,t,.028f),ROPE,v3(p.z,0,0),0);v3 q=rz(l,sd*1.7f);if(up)q=rz(v3(q.x,-q.y,-q.z-1.55f),0);U(R,corpse(q,up?.0f:0,sd));return R;},0,8});}}
 // 杭に掛けられた遺体
 {const float SK[][3]={{9.4f,3.7f,.25f},{14.9f,4.6f,-.2f},{-11.0f,-2.9f,.2f}};for(auto&k:SK){v3 o=st(k[0],k[1]);float t=k[2];O.push_back({o+v3(0,0,1.9f),2.6f,[o,t](const v3&p){v3 l=rz(p-o,-A-t);Hit R(cap(l,v3(0,.14f,0),v3(.05f,.14f,3.6f),.085f,.05f),TIMB,v3(l.z,l.x,1),1);U(R,Hit(cap(l,v3(-.95f,.12f,2.72f),v3(.95f,.12f,2.62f),.055f),TIMB,v3(l.x,l.z,1),1));U(R,corpse(l-v3(0,-.02f,2.62f),1,t*9));for(int i=0;i<3;i++)U(R,Hit(cap(l,v3(-.05f+.05f*i,-.35f-.05f*i,1.75f+.14f*i),v3(0,.05f,1.9f+.1f*i),.016f),IRON,l,0));return R;},0,8});}}
 // 神の筋が地面を這う
 {const float F[][2]={{5.7f,-4.2f},{-4.8f,-6.0f},{15.6f,-4.0f}};for(int k=0;k<3;k++)for(int i=0;i<9;i++){auto P=make_shared<vector<v3>>();v3 o=st(F[k][0],F[k][1]);float a=i*.698f+h1(i*3.f+k);v3 c;for(int j=0;j<9;j++){P->push_back(o+v3(0,0,.35f*cl(1-j*.3f)+.03f));o=o+v3(cosf(a),sinf(a),0)*.42f;a+=(h1(i*7.f+j*3.f+k)-.5f)*1.5f;}for(auto&q:*P)c=c+q;c=c*(1/9.f);float r=0;for(auto&q:*P)r=max(r,len(q-c)+.3f);O.push_back({c,r,[P](const v3&p){float d=1e9;for(int j=0;j<8;j++)d=smin(d,cap(p,(*P)[j],(*P)[j+1],.20f-.021f*j,.20f-.021f*(j+1)),.06f);return Hit((d+(fbm(p*5.f)-.5f)*.07f)*.8f,FLESH,p,0);},0,8});}}
 // 路地に渡した縄と布と骨
 rope(st(-15.6f,6.4f,4.4f),st(-14.2f,-2.6f,3.7f),.9f,1);rope(st(-1.0f,3.6f,5.6f),st(5.4f,-3.4f,4.7f),1.1f,40);rope(st(20.6f,4.2f,5.4f),st(17.4f,-4.6f,5.2f),1.0f,80);
 // 街灯と吊り灯
 {v3 o=st(-6.1f,2.95f);O.push_back({o+v3(0,0,1.6f),2.4f,[o](const v3&p){v3 l=rz(p-o,-A);Hit R;U(R,Hit(cap(l,v3(0,0,0),v3(.05f,0,3.1f),.09f),TIMB,v3(l.z,l.x,1),1));U(R,Hit(cap(l,v3(0,0,3.0f),v3(0,-.95f,3.05f),.06f),TIMB,l,1));U(R,Hit(cap(l,v3(0,0,2.4f),v3(0,-.55f,3.0f),.045f),TIMB,l,1));return R;},0,8});lantern(o+nx*-.9f+v3(0,0,2.55f),8);}
 {v3 o=st(16.0f,3.0f);O.push_back({o+v3(0,0,1),1.8f,[o](const v3&p){v3 l=p-o;Hit R;for(int i=0;i<3;i++){float a=i*2.09f+.4f;U(R,Hit(cap(l,v3(cosf(a)*.5f,sinf(a)*.5f,0),v3(cosf(a)*.12f,sinf(a)*.12f,1.0f),.04f),IRON,l,0));}U(R,Hit(max(cap(l,v3(0,0,1.1f),v3(0,0,1.2f),.36f),l.z-1.25f),IRON,l,0));U(R,Hit(ell(l,v3(0,0,1.24f),v3(.27f,.27f,.09f))+(vn(l*9.f)-.5f)*.12f,FIRE,l,0));return R;},0,8});}
 // 吊り籠
 {v3 o=st(-1.6f,-2.9f);O.push_back({o+v3(0,0,2.6f),3.4f,[o](const v3&p){v3 l=rz(p-o,-A);Hit R;U(R,Hit(cap(l,v3(0,0,0),v3(0,0,5.0f),.12f,.1f),TIMB,v3(l.z,l.x,1),1));U(R,Hit(cap(l,v3(0,0,4.8f),v3(0,1.6f,4.95f),.08f),TIMB,l,1));U(R,Hit(cap(l,v3(0,0,4.1f),v3(0,.8f,4.85f),.06f),TIMB,l,1));v3 c=l-v3(0,1.45f,3.1f);U(R,Hit(cap(c,v3(0,0,.95f),v3(0,0,1.8f),.03f),IRON,l,0));float r=hypotf(c.x,c.y),a=atan2f(c.y,c.x);float sh=.34f-(c.z>.5f?(c.z-.5f)*.55f:0);float cg=max(max(fabsf(r-sh)-.03f,fabsf(fr(a*8/6.283f)-.5f)*r*.785f-.03f),fabsf(c.z)-1.0f);U(R,Hit(cg,IRON,l,0));for(float z:{-.95f,-.2f,.5f})U(R,Hit(max(fabsf(r-sh)-.045f,fabsf(c.z-z)-.035f),IRON,l,0));
   U(R,Hit(cap(c,v3(.05f,0,-.4f),v3(0,0,.1f),.1f,.14f)+(fr(c.z/.1f)<.4f?.03f:0),BONE,c,0));U(R,Hit(ell(c,v3(-.08f,-.05f,.34f),v3(.12f,.13f,.15f)),BONE,c,0));U(R,Hit(cap(c,v3(.05f,0,-.4f),v3(.2f,-.2f,-.85f),.05f),BONE,c,0));U(R,Hit(cap(c,v3(.1f,0,.1f),v3(.36f,-.1f,-.5f),.04f),BONE,c,0));return R;},.15f,8});}
 // 荷車、樽、箱、包まれた遺体
 {v3 o=st(-5.7f,-2.6f);O.push_back({o+v3(0,0,.7f),2.4f,[o](const v3&p){v3 l=rz(p-o,-A-.5f);Hit R;v3 q=ry(l-v3(0,0,.75f),.26f);float b=max(sbox(q,v3(1.3f,.65f,.3f)),-sbox(q-v3(0,0,.1f),v3(1.2f,.57f,.32f)));U(R,Hit(b+(fr(q.x/.24f)<.12f?.02f:0),PLANK,v3(q.y,q.x,1),floorf(q.x/.24f)));U(R,Hit(cap(q,v3(-1.2f,-.45f,-.2f),v3(-2.3f,-.4f,-.25f),.05f),TIMB,q,1));U(R,Hit(cap(q,v3(-1.2f,.45f,-.2f),v3(-2.3f,.4f,-.25f),.05f),TIMB,q,1));
   for(int s=-1;s<2;s+=2){v3 w=l-v3(.25f,s*.82f,.55f);float r=hypotf(w.x,w.z);float wh=max(fabsf(r-.5f)-.06f,fabsf(w.y)-.05f);float a=atan2f(w.z,w.x);wh=min(wh,max(max(fabsf(fr(a*8/6.283f)-.5f)*r*.785f-.035f,r-.5f),fabsf(w.y)-.035f));wh=min(wh,max(r-.1f,fabsf(w.y)-.1f));U(R,Hit(wh,TIMB,w,1));}
   for(int i=0;i<3;i++){v3 c=q-v3(i%2?-.80f:.82f,-.34f+.33f*i,.14f+.15f*(i==1));v3 u=i%2?v3(c.y,c.z,-c.x):v3(-c.y,c.z,c.x);u.y=-u.y;U(R,corpse(u,i==0?.55f:0,i*2.3f+1));}return R;},0,8});}
 auto barrel=[&](v3 o,float t){O.push_back({o+v3(0,0,.5f),.9f,[o,t](const v3&p){v3 l=p-o;Hit R;float rr=.31f+.07f*cosf((l.z-.5f)*2.8f);float a=atan2f(l.y,l.x);float d=max(max(hypotf(l.x,l.y)-rr,fabsf(l.z-.5f)-.5f),-max(hypotf(l.x,l.y)-.26f,.88f-l.z));if(fr(a*2.2f)<.08f)d+=.02f;U(R,Hit(d,PLANK,v3(l.z,a*.35f,1),t));for(float z:{.14f,.38f,.66f,.9f})U(R,Hit(max(fabsf(hypotf(l.x,l.y)-.31f-.07f*cosf((z-.5f)*2.8f))-.03f,fabsf(l.z-z)-.03f),IRON,l,0));return R;},0,8});};
 barrel(st(-12.6f,3.2f),1);barrel(st(-11.9f,2.9f),2);barrel(st(3.9f,-3.6f),3);barrel(st(18.0f,3.7f),4);
 auto crate=[&](v3 o,float an,float s){O.push_back({o+v3(0,0,s),s*2,[o,an,s](const v3&p){v3 l=rz(p-o-v3(0,0,s),an);Hit R;float d=sbox(l,v3(s*.92f,s*.92f,s*.92f));U(R,Hit(d+(fr(l.z/.2f)<.1f?.015f:0),PLANK,v3(l.x+l.y,l.z,1),floorf(l.z/.2f)));float f=max(sbox(l,v3(s,s,s)),-max(min(max(fabsf(l.x),fabsf(l.z)),min(max(fabsf(l.y),fabsf(l.z)),max(fabsf(l.x),fabsf(l.y))))-s*.8f,-1.f));U(R,Hit(f,TIMB,l,1));return R;},0,8});};
 crate(st(-12.9f,2.2f),.3f,.36f);crate(st(-11.6f,2.1f),1.0f,.28f);crate(st(18.5f,2.9f),.5f,.38f);
 // 瓦礫と落ちた梁
 for(int i=0;i<46;i++){float a=1.5f+(h1(i*1.7f)-.5f)*11,b=-4.1f+(h1(i*2.9f)-.6f)*4.5f;if(i>34){a=.5f+h1(i*3.f)*5;b=3.4f+h1(i*4.f)*.9f;}v3 o=st(a,b,.02f);float s=.09f+.2f*h1(i*4.1f)*h1(i*6.f);O.push_back({o,s*2.2f,[o,s,i](const v3&p){v3 l=rx(rz(p-o,i*1.3f),i*.7f);return Hit(sbox(l,v3(s,s*.75f,s*.6f))-.02f+(fbm(l*5.f)-.5f)*.05f,i%4==0?ROOF:STONE,v3(l.x,l.z,.5f),h1(i*9.f));},0,8});}
 for(int i=0;i<7;i++){v3 a=st(-2.5f+i*1.25f+h1(i)*.8f,-6.0f+h1(i*3.f)*2.4f,.15f),b=a+rz(v3(1.7f+h1(i*2.f),0,.5f+1.2f*h1(i*5.f)),h1(i*7.f)*6);O.push_back({(a+b)*.5f,len(b-a)*.5f+.3f,[a,b,i](const v3&p){return Hit(cap(p,a,b,.10f),TIMB,v3(dot(p-a,norm(b-a)),p.z,1),i);},0,8});}
 // 赤い旗。塔から垂れる
 for(int i=0;i<2;i++){v3 o=i?st(1.3f,3.35f,6.9f):st(9.0f,8.55f,7.2f);float w=i?.42f:.0f,hh=i?1.5f:0;if(!i)continue;O.push_back({o-v3(0,0,1),2.6f,[o,w,hh](const v3&p){v3 l=rz(p-o,-A);l.y+=.1f*sinf(l.z*2.4f+l.x*1.5f);float tear=fbm(v3(l.x*3,l.z*2,2));float d=max(sbox(l-v3(0,0,-hh),v3(w,.035f,hh)),(tear>.6f&&l.z<-1.6f)?.06f:-1.f);Hit R(d*.8f,RED,v3(l.x,l.z,3),1);U(R,Hit(cap(l,v3(-.55f,0,.02f),v3(.55f,0,.02f),.04f),TIMB,l,1));return R;},0,8});}
 for(auto&t:TR){v3 o=t.o;float k=t.k,q=t.s;auto P=[=](float x,float y,float z){return o+rz(v3(x,y,z)*k,q);};v3 a=o-v3(0,0,.2f),b=P(.4f,.2f,1.6f),c=P(-.1f,.3f,3.0f),d=P(.9f,.1f,4.3f),e=P(-1.4f,.4f,4.1f),f=P(1.9f,-.2f,3.4f),g=P(.4f,.5f,5.3f);
  O.push_back({o+v3(.2f,0,2.6f*k),3.6f*k,[=](const v3&p){float t=cap(p,a,b,.30f*k,.22f*k);t=smin(t,cap(p,b,c,.22f*k,.17f*k),.15f);t=smin(t,cap(p,c,d,.15f*k,.05f),.12f);t=smin(t,cap(p,c,e,.13f*k,.05f),.12f);t=smin(t,cap(p,b,f,.12f*k,.05f),.12f);t=smin(t,cap(p,c,g,.1f*k,.03f),.1f);t+=(fbm(p*3.f)-.5f)*.1f;return Hit(t*.8f,TIMB,v3(p.z,atan2f(p.y-o.y,p.x-o.x),1),2);},.12f,10});}
}
Hit scene(const v3&p,const vector<int>*L=nullptr){Hit R;int n=L?L->size():O.size();for(int q=0;q<n;q++){const Obj&o=O[L?(*L)[q]:q];if(o.r<100){float lb=len(p-o.c)-o.r;if(lb>R.d)continue;if(lb>.6f){if(lb<R.d)R.d=lb,R.m=0;continue;}}Hit h=o.f(p);if(h.d<R.d){R=h;R.s=h.s;}}
 if(mode==1&&p.z-.9f>R.d){R.d=p.z-.9f;R.m=CUT;}return R;}
v3 grad(const v3&p){const float e=.012f;auto f=[&](v3 q){return scene(q).d;};v3 a(1,-1,-1),b(-1,-1,1),c(-1,1,-1),d(1,1,1);return norm(a*f(p+a*e)+b*f(p+b*e)+c*f(p+c*e)+d*f(p+d*e));}
struct Px{v3 a,n;float z,ao,wet,em;v3 l;int m;float ivy;float sh[8];int tag;};
bool indoor(v3 p){v3 l=rz(p-st(-8.6f,6.4f),-A);return mode>1&&fabsf(l.x)<3.62f&&l.y<2.72f&&l.y>(p.z>2.7f?-3.15f:-2.70f)&&p.z>-.05f&&p.z<5.5f;}
const v3 RIT=st(12.3f,1.35f);const float RR=2.05f;
// 信徒の印。貫かれた心臓を表す輪と縦線。内側が負
float sigil(float x,float y){float d=fabsf(hypotf(x,y)-.34f)-.05f;d=min(d,max(fabsf(x)-.045f,fabsf(y+.18f)-.95f));for(int i=0;i<3;i++)d=min(d,max(fabsf(y+.62f+i*.17f)-.035f,fabsf(x)-.21f+i*.045f));return d;}
void paint(v3 p,v3&c,float&wet,float&em){v3 r=p-RIT;float x=dot(r,ax),y=dot(r,nx),d=hypotf(x,y),a=atan2f(y,x);if(d>4.6f)return;float w=(fbm(p*3.f)-.5f)*.16f;float q=min(fabsf(d-RR+w)-.075f,fabsf(d-RR*.80f+w)-.04f);for(int i=0;i<7;i++){float t=i*6.2832f/7,u=(i*3%7)*6.2832f/7;v3 A(cosf(t)*RR*.8f,sinf(t)*RR*.8f,0),B(cosf(t+3*6.2832f/7)*RR*.8f,sinf(t+3*6.2832f/7)*RR*.8f,0);(void)u;q=min(q,cap(v3(x,y,0),A,B,.032f)+w*.4f);}float f=fr(a/6.2832f*21);if(d>RR*.83f&&d<RR*.96f)q=min(q,fabsf(f-.5f)*.55f-.07f*hi3(floorf(a/6.2832f*21),1,1));if(d<.55f)q=min(q,sigil(x/.85f,y/.85f+.12f)*.85f);
 float sp=sst(.60f,.66f,fbm(p*2.1f+v3(4,0,2))+.10f*cl(1-fabsf(d-RR)));float k=max(q<0?.92f:0.f,sp*.85f);c=mix(c,mix(hexc(0x220508),hexc(0x510d0c),fbm(p*4.f)),k);wet=max(wet,k*.95f);if(q<-.012f&&fbm(p*3.f)>.44f)em=.13f;}
struct Mk{float a,z,r;};const Mk MK[]={{-8.75f,4.15f,.95f},{.55f,4.35f,.8f},{16.5f,4.35f,.95f},{-7.0f,1.35f,.55f},{12.6f,5.4f,1.3f}};
void wall(v3 p,v3 n,v3&c,float&wet){v3 r=p-mid;float a=dot(r,ax),b=dot(r,nx);if(dot(n,nx)<-.5f&&b>1&&b<10)for(auto&m:MK){float x=(a-m.a)/m.r,y=(p.z-m.z)/m.r;if(fabsf(x)>1||fabsf(y)>2.4f)continue;float d=sigil(x,y)+(fbm(p*5.f)-.5f)*.10f;float run=vn(v3(a*11,3,1));float dr=y<-.2f&&y>-.3f-1.7f*run*run&&run>.6f&&fabsf(x)<.42f?-.01f:1;d=min(d,dr);if(d<0){c=mix(c,mix(hexc(0x35070a),hexc(0x7d1713),fbm(p*5.f)),.92f);wet=.7f;}}
 // 神の血管が壁を這う
 float k=sst(.50f,.62f,fbm(p*.42f+v3(2,7,1)));if(k>0){float v=fabsf(fbm(p*1.25f+v3(8,1,3))-.5f),u=fabsf(fbm(p*2.6f+v3(1,1,9))-.5f);if(v<.018f*k||u<.010f*k){c=mix(hexc(0x35100f),hexc(0x6b2320),fbm(p*7.f));wet=.8f;}}}
float rot(v3 p){return sst(.50f,.60f,fbm(p*.75f+v3(1,5,2))+.16f*sst(5.f,.5f,p.z));}
v3 alb(const Hit&h,v3 p,v3 n,float&wet,float&em){v3 l=h.l;float g=fbm(p*1.1f),f=fbm(p*5.f),s=h.s;wet=.15f;em=0;v3 c;
 switch(h.m){
 case COB:c=mix(hexc(0x45474c),hexc(0x74706c),s*.8f+f*.3f);if(s>.8f)c=mix(c,hexc(0x7d675a),.5f);c=mix(c,hexc(0x1b1a1e),l.x<.035f?.85f:0);wet=.55f+.4f*(g>.5f);c=mix(c,hexc(0x414a34),sst(.55f,.70f,fbm(p*.9f+v3(3,3,0)))*.7f);paint(p,c,wet,em);break;
 case DIRT:c=mix(hexc(0x352e2d),hexc(0x54463c),f);c=mix(c,hexc(0x363f2a),sst(.45f,.63f,g)*.75f);wet=.35f;paint(p,c,wet,em);break;
 case STONE:c=mix(hexc(0x505258),hexc(0x88837e),s*.75f+f*.35f);if(s>.82f)c=mix(c,hexc(0x8d7565),.55f);wall(p,n,c,wet);break;
 case PLAS:c=mix(hexc(0x7c7269),hexc(0xaa9a82),f*1.1f);c=mix(c,hexc(0x37322f),sst(.40f,.70f,fbm(v3(p.x*2.3f+p.y*2.3f,1,p.z*.35f)))*.85f);wall(p,n,c,wet);break;
 case TIMB:c=mix(hexc(0x33262c),hexc(0x5c4438),vn(v3(l.x*2,l.y*16,s))*.7f+f*.3f);break;
 case ROOF:c=mix(hexc(0x2f3238),hexc(0x5b5d62),s*.9f+f*.2f);if(s>.72f)c=mix(c,hexc(0x5e3f38),.65f);wet=.55f;c=mix(c,hexc(0x17171c),l.z>.86f?.6f:0);break;
 case BONE:{c=mix(hexc(0x7a6c5a),hexc(0xc9b894),f*.9f+.1f);c=mix(c,hexc(0x3b2c28),sst(.06f,.0f,fabsf(l.z))*.85f);float k=rot(p);c=mix(c,mix(hexc(0x3a1214),hexc(0x7d2a26),f*1.2f-.1f+.35f*(fabsf(fr(l.y*5.f+f)-.5f)<.12f)),k);wet=.2f+.7f*k;break;}
 case PLANK:c=mix(hexc(0x4a3835),hexc(0x86634c),h1(s*3.7f+1)*.55f+vn(v3(l.x*2,l.y*14,s))*.5f);break;
 case IRON:c=mix(hexc(0x33353f),hexc(0x6b5a55),f);wet=.8f;break;
 case RED:c=mix(hexc(0x6e1f30),hexc(0xb0363c),f);if(l.z==8){float q=max(fabsf(l.x)/1.2f,fabsf(l.y)/.8f);if(q>.82f&&q<.9f||fabsf(fabsf(l.x)+fabsf(l.y)-.5f)<.06f)c=hexc(0xc99a4e);}if(l.z==3&&(hypotf(l.x,l.y+1.1f)<.24f&&hypotf(l.x,l.y+1.1f)>.15f||fabsf(l.x)<.045f&&l.y<-.6f&&l.y>-2.f))c=hexc(0xd8b878);break;
 case BLOOD:{float k=vn(v3(p.x*7,p.y*7,p.z*7)),q=fbm(p*2.6f);c=mix(hexc(0x1e0407),hexc(0x5c0c10),k*.7f+q*.35f);if(k>.76f&&q>.5f)c=hexc(0x8e1d18);em=k*.6f+q*.5f>.62f?.22f:0;wet=1;break;}
 case FLESH:{float k=fbm(p*6.f);c=mix(hexc(0x34100f),hexc(0x8a332c),k*1.25f-.1f);if(k>.62f)c=mix(c,hexc(0xb98a72),.55f);wet=.95f;break;}
 case SKIN:c=mix(hexc(0x7f7a68),hexc(0xb5a98e),f);c=mix(c,hexc(0x4d3a3c),sst(.5f,.7f,fbm(p*4.f+v3(2,2,2)))*.6f);wet=.3f;break;
 case ROPE:c=fr(l.x*9.f)<.5f?hexc(0x6a5840):hexc(0x43372a);break;
 case ROBE:c=mix(hexc(0x1f1114),hexc(0x5a1a1e),f*1.1f-.05f);c=mix(c,hexc(0x2a2420),sst(.5f,.7f,g)*.6f);break;
 case SKULL:c=mix(hexc(0x8b7a60),hexc(0xd0c09a),f);if(s>.6f)c=c*.75f;break;
 case WIN:{float a=fabsf(fr(l.x*4.4f+.5f)-.5f),b=fabsf(fr(l.y*4.4f+.5f)-.5f);bool k=a<.09f||b<.09f;c=k?hexc(0x2c2026):mix(hexc(0xe08a3c),hexc(0xffd98a),vn(v3(l.x*3,l.y*2,s)));em=k?.05f:1;break;}
 case GLASS:{float a=fabsf(fr(l.x*4.4f+.5f)-.5f),b=fabsf(fr(l.y*4.4f+.5f)-.5f);bool k=a<.09f||b<.09f;c=k?hexc(0x3a3138):vn(v3(floorf(l.x*4.4f+.5f),floorf(l.y*4.4f+.5f),s*7))>.62f?hexc(0x0c0b14):hexc(0x39466a);wet=k?.1f:1;break;}
 case LEAD:{int i=floorf(l.x/.24f+((int)floorf(l.y/.3f)&1)*.5f),j=floorf(l.y/.3f);float q=hi3(i,j,4);float a=fr(l.x/.24f+(j&1)*.5f),b=fr(l.y/.3f);bool k=a<.13f||b<.11f;c=k?hexc(0x1c1a28):q<.40f?hexc(0x7e1218):q<.62f?hexc(0xb8321f):q<.80f?hexc(0xc07a26):q<.9f?hexc(0x2e3f66):hexc(0x9c9a78);em=k?0:.34f;wet=.8f;break;}
 case RUB:c=mix(hexc(0x4a3c3c),hexc(0x6f5b50),f);break;
 case WAX:c=hexc(0xd9cba6);em=.12f;break;case FIRE:{float k=vn(p*9.f);c=k<.4f?hexc(0xf08a38):hexc(0xffc668);em=.95f;break;}
 case CUT:c=hexc(0x15131d);wet=0;break;
 case CLOTH:c=mix(hexc(0x6e665a),hexc(0xaa9c82),f);c=mix(c,hexc(0x521214),sst(.48f,.60f,fbm(p*2.7f+v3(1,8,2)))*.85f);break;
 case PALE:c=mix(hexc(0x5e5c58),hexc(0x9c968a),f);c=mix(c,hexc(0x4a0c10),sst(.45f,.6f,fbm(v3(p.x*5,p.y*5,p.z*.8f)))*.8f);break;default:c=hexc(0x202028);}
 if(em<.1f&&!indoor(p)&&h.m!=CUT&&h.m!=IRON&&h.m!=GLASS&&h.m!=CLOTH&&h.m<FLESH&&h.m!=BLOOD){ // 苔、湿り、カビ
  float up=cl(n.z);float ms=sst(.46f,.62f,fbm(p*.8f+v3(9,1,2)))*sst(.35f,.8f,up);float ko=(h.m==ROOF?.95f:h.m==COB||h.m==PLANK?.35f:h.m==BONE?.7f:.8f);c=mix(c,mix(hexc(0x2b3524),hexc(0x5c6438),f*1.2f-.1f),ms*ko*.82f);
  if(up<.6f&&h.m!=COB&&h.m!=DIRT){float dp=sst(1.3f,.0f,p.z+(fbm(p*1.6f)-.5f)*1.6f);c=mix(c,hexc(0x23231f),dp*.65f);float mo=sst(.62f,.72f,fbm(p*2.2f+v3(5,5,5)));c=mix(c,hexc(0x2f332a),mo*.6f);}}
 return c;}
v3 moon=norm(v3(-.62f,-.30f,.72f));
struct Lt{v3 p;};vector<Lt>LT;
float shadow(v3 p,v3 n,v3 to,bool dir){v3 d=dir?to:to-p;float mx=dir?26:len(d)-.32f;d=norm(d);if(dot(d,n)<=0)return 0;float t=.07f;p=p+n*.05f;float k=1;for(int i=0;i<90&&t<mx;i++){float h=scene(p+d*t).d;if(h<.012f)return 0;k=min(k,14*h/t);t+=max(h*.9f,.03f);if(p.z+d.z*t>16)break;}return cl(k);}
void png(const char*fn,int w,int h,vector<uint8_t>&d){string t=string(fn)+".ppm";FILE*f=fopen(t.c_str(),"wb");fprintf(f,"P6\n%d %d\n255\n",w,h);fwrite(d.data(),1,d.size(),f);fclose(f);}
int main(int c,char**v){string out=v[1];mode=atoi(v[2]);int X0=0,Y0=0,X1=W,Y1=H;if(c>6){X0=atoi(v[3]);Y0=atoi(v[4]);X1=atoi(v[5]);Y1=atoi(v[6]);}build();
 v3 ln=st(-6.1f,2.95f)+nx*-.9f+v3(0,0,2.55f);House q;q.o=st(-8.6f,6.4f);auto hl=[&](v3 l){return q.o+rz(l,A);};
 LT={{ln},{st(16.0f,3.0f,1.6f)},{st(11.9f,4.9f)+rz(v3(0,-1.1f,1.1f),A)},{hl(v3(-1.3f,-.6f,1.45f))},{hl(v3(-2.7f,-2.2f,3.9f))},{st(5.4f,-3.3f,1.0f)},{st(9.0f,7.0f,3.2f)}};
 if(mode==9){ // 当たり判定。10cm刻みで階ごとに
  int gw=440,gh=420;vector<uint8_t>d(gw*gh*3);par(gh,[&](int j){for(int i=0;i<gw;i++){v3 p(i*.1f+.05f,j*.1f+.05f,0);mode=0;auto bl=[&](float z){float m=1e9;for(float dz:{.45f,.9f,1.4f}){v3 r(p.x,p.y,z+dz);m=min(m,scene(r).d);}return m;};uint8_t*o=&d[(j*gw+i)*3];o[0]=cl(bl(.0f)*.25f+.5f)*255;o[1]=cl(bl(2.8f)*.25f+.5f)*255;o[2]=0;}});png(out.c_str(),gw,gh,d);return 0;}
 int w=X1-X0,h=Y1-Y0;vector<Px>P(w*h);
 par(h,[&](int j){for(int i=0;i<w;i++){float sx=(i+X0+.5f)/K,su=(H-(j+Y0)-.5f)/K+S0;// 画面上の上下座標 su=y*SE+z*CE
   v3 o=v3(sx,0,0)+UP*su;o=o-VD*(40.f);vector<int>L;for(size_t q=0;q<O.size();q++){v3 r=O[q].c-o;float t=dot(r,VD);if(len(r-VD*t)<O[q].r)L.push_back(q);}
   float t=0;{float zt=14.5f;t=(o.z-zt)/SE;}Hit hh;v3 p;for(int k=0;k<400;k++){p=o+VD*t;hh=scene(p,&L);if(hh.d<.006f&&hh.m)break;t+=max(hh.d*.8f,.006f);if(p.z<-1)break;}
   Px&x=P[j*w+i];x.m=hh.m;x.z=p.z;x.l=hh.l;v3 n=grad(p);if(dot(n,VD)>0)n=n-VD*dot(n,VD);n=norm(n);x.n=n;x.a=alb(hh,p,n,x.wet,x.em);
   float ao=0,wt=0;for(float e:{.08f,.2f,.45f,.9f,1.8f}){float q=scene(p+n*e+v3(0,0,e*.25f)).d;ao+=cl(q/e)*1;wt+=1;}x.ao=ao/wt;
   x.sh[0]=shadow(p,n,moon,true);for(int q=0;q<7;q++)x.sh[q+1]=len(LT[q].p-p)<15?shadow(p,n,LT[q].p,false):0;
   x.ivy=0;x.tag=0;float bd=1e9;for(int q:L){float lb=len(p-O[q].c)-O[q].r;if(lb>.1f)continue;float d=O[q].f(p).d;if(d<bd){bd=d;x.tag=O[q].tag;x.ivy=O[q].ivy;}}}});
 // 輪郭。奥側を暗く、上を向く縁を明るく
 vector<v3>A2(w*h);for(int j=0;j<h;j++)for(int i=0;i<w;i++){Px&x=P[j*w+i];v3 a=x.a;auto at=[&](int u,int v)->Px&{return P[min(max(v,0),h-1)*w+min(max(u,0),w-1)];};float dk=0;for(auto&o:{at(i-1,j),at(i+1,j),at(i,j-1),at(i,j+1)}){float dz=o.z-x.z;if(dz>.16f)dk=max(dk,sst(.16f,.5f,dz));}Px&u=at(i,j-1);bool top=x.z-u.z>.10f||(u.n.y>.1f&&x.n.y<-.2f)||(u.n.z<x.n.z-.45f);if(x.em<.1f){if(dk>0)a=a*(1-.55f*dk);else if(top&&x.n.z>-.2f)a=mix(a*1.38f,hexc(0xb9b4c4),.12f);}A2[j*w+i]=a;}
 for(int i=0;i<w*h;i++)P[i].a=A2[i];
 // 葉と草を1枚ずつ置く
 auto put=[&](int i,int j,float z,v3 c,v3 n,Px&s,bool force=false){if(i<0||j<0||i>=w||j>=h)return;Px&x=P[j*w+i];if(!force&&z<x.z-.02f)return;Px y=x;y.a=c;y.z=z;y.n=n;y.em=0;y.wet=.35f;y.ao=max(s.ao,.5f);for(int q=0;q<8;q++)y.sh[q]=s.sh[q];y.m=99;P[j*w+i]=y;};
 vector<Px>Q=P;const v3 gr[5]={hexc(0x1a2119),hexc(0x2f3a26),hexc(0x4b4f2e),hexc(0x6e6a3a),hexc(0x5e1f1c)};
 for(int j=0;j<h;j++)for(int i=0;i<w;i++){Px&s=Q[j*w+i];if(s.m==CUT||s.em>.3f)continue;{float q=(H-(j+Y0)-.5f)/K+S0;if(indoor(v3((i+X0+.5f)/K,(q-s.z*CE)/SE,s.z)))continue;}float su=(H-(j+Y0)-.5f)/K+S0;v3 p((i+X0+.5f)/K,(su-s.z*CE)/SE,s.z);uint32_t r=(uint32_t)(hi3(i+X0,j+Y0,77)*1e6);float rr=hi3(i+X0,j+Y0,78);
  if(s.ivy>0&&s.m!=PLANK&&s.m!=WIN&&s.m!=IRON&&s.m!=FIRE&&s.m!=CLOTH){float dn=fbm(v3(p.x*.75f,p.y*.75f,p.z*.55f)+v3(s.tag*3.f))+s.ivy-.30f*sst(0,8,p.z)-(s.m==ROOF?.06f:0);if(dn>.76f&&rr<cl((dn-.74f)*2.4f)){float t=hi3(i+X0,j+Y0,79);int k=t<.32f?0:t<.68f?1:t<.9f?2:t<.965f?3:4;v3 n=norm(s.n+v3(hi3(i,j,3)-.5f,-.35f,hi3(i,j,4)-.1f));put(i,j,s.z+.05f,gr[k],n,s);put(i+1,j,s.z+.05f,gr[k]*.85f,n,s);if(r&1)put(i+(r>>1&1),j-1,s.z+.05f,gr[min(k+1,3)],n,s);if(r&4)put(i+1,j+1,s.z+.05f,gr[max(k-1,0)],n,s);}}
  if(len(v3(p.x,p.y,0)-RIT)>2.5f)if(s.m==DIRT||(s.m==COB&&s.a.y>s.a.x*1.08f)||s.m==RUB){float gd=fbm(v3(p.x*.6f,p.y*.6f,12));if(gd>.44f&&rr<(gd-.42f)*(s.m==COB?.16f:.62f)){int hh=2+(int)(hi3(i,j,9)*7*gd);float ln2=(hi3(i,j,10)-.5f)*1.2f;bool dry=vn(v3(p.x*.8f,p.y*.8f,31))>.62f;for(int k=0;k<hh;k++){v3 c=dry?mix(hexc(0x4a3f33),hexc(0xa08a56),k/(float)hh):mix(gr[0],k>hh*.6f?gr[3]:gr[2],k/(float)hh);put(i+(int)lroundf(ln2*k*k/hh),j-k,s.z+k/K/CE+.02f,c,norm(v3(ln2*.4f,-.6f,.7f)),s);}}
   if(rr>.9985f&&gd>.4f){v3 c=hexc(r&1?0x8d2a24:0xa08a62);for(int a=-1;a<2;a++)put(i+a,j-3,s.z+.13f,c,v3(0,-.4f,.9f),s);put(i,j-4,s.z+.16f,c*1.2f,v3(0,0,1),s);put(i,j-2,s.z+.08f,hexc(0xb7a98f),v3(0,-1,0),s);put(i,j-1,s.z+.04f,hexc(0xb7a98f),v3(0,-1,0),s);}
   if(rr<.006f){v3 c=hexc(r%3?0x9a4a34:0xb58a42);put(i,j,s.z+.02f,c,s.n,s);put(i+1,j,s.z+.02f,c*.8f,s.n,s);}}}
 // 葉のかたまり。奥から順に置く
 if(mode!=1)for(auto&t:TR){v3 cs[]={v3(.9f,.1f,4.4f),v3(-1.4f,.4f,4.2f),v3(1.9f,-.2f,3.5f),v3(.4f,.5f,5.2f),v3(-.4f,-.2f,3.6f),v3(.2f,-.7f,4.3f)};int N=9000*t.k*t.k;for(int i=0;i<N;i++){int k=i%6;v3 d(h1(i*1.13f+t.s)-.5f,h1(i*2.31f+t.s)-.5f,h1(i*3.77f+t.s)-.5f);float r=len(d)*2;if(r>1)continue;v3 q=cs[k]*t.k;v3 p=t.o+rz(q,t.s)+d*v3(2.1f,1.9f,1.35f)*t.k;if(fbm(p*1.9f)<.62f-.2f*t.dens)continue;int sx=(int)floorf(p.x*K)-X0,sy=(int)floorf(H-(p.y*SE+p.z*CE-S0)*K)-Y0;Px s=Px();s.ao=.55f+.45f*cl(d.z+.5f);float sh=cl(d.z*1.1f+.45f-d.y*.4f);for(float&u:s.sh)u=.35f+.65f*sh;float u=h1(i*5.f)*.42f+sh*.62f;v3 c;if(t.c)c=u<.35f?hexc(0x2a0f12):u<.62f?hexc(0x56191a):u<.85f?hexc(0x86291f):hexc(0xa8502c);else c=u<.35f?hexc(0x141d1a):u<.62f?hexc(0x28382a):u<.85f?hexc(0x47522f):hexc(0x757044);v3 n=norm(d+v3(0,-.2f,.3f));put(sx,sy,p.z,c,n,s);put(sx+1,sy,p.z,c*.85f,n,s);if(i%2)put(sx,sy+1,p.z,c*.72f,n,s);if(i%5==0)put(sx+1,sy-1,p.z,c*1.1f,n,s);}}
 auto by=[](float v){return(uint8_t)(cl(v)*255+.5f);};
 vector<uint8_t>a(w*h*3),n(w*h*3),d(w*h*3),e(w*h*3),f(w*h*3),g(w*h*3);
 for(int i=0;i<w*h;i++){Px&x=P[i];int q=i*3;v3 right(1,0,0);float vx=x.n.x,vy=dot(x.n,UP);a[q]=by(x.a.x);a[q+1]=by(x.a.y);a[q+2]=by(x.a.z);auto qn=[&](float v){return by(roundf((v*.5f+.5f)*63)/63);};n[q]=qn(vx);n[q+1]=qn(vy);n[q+2]=by(roundf(x.ao*31)/31);int z=cl((x.z+2)/32.f)*65535;d[q]=z>>8;d[q+1]=(z&255)&0xf0;d[q+2]=x.em>.1f?128+min(127,(int)(x.em*80)):(int)(roundf(x.wet*15)*8);auto qs=[&](float v){return by(roundf(v*7)/7);};e[q]=qs(x.sh[0]);e[q+1]=qs(x.sh[1]);e[q+2]=qs(x.sh[2]);f[q]=qs(x.sh[3]);f[q+1]=qs(x.sh[4]);f[q+2]=qs(x.sh[5]);g[q]=qs(x.sh[6]);g[q+1]=qs(x.sh[7]);g[q+2]=(mode==0||mode>1)&&x.tag==2?255:0;}
 png((out+"a").c_str(),w,h,a);png((out+"n").c_str(),w,h,n);png((out+"d").c_str(),w,h,d);png((out+"e").c_str(),w,h,e);png((out+"f").c_str(),w,h,f);png((out+"g").c_str(),w,h,g);}
