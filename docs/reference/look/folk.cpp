#include "base.h"
// 色は m に16進、s が .1 を超えると発光
const float K=30;
inline Hit C(float d,int c,float e=0){return Hit(d,c+0x1000000,v3(),e);}
inline v3 swing(v3 a,float l,float ang,float out=0){return a+v3(sinf(ang)*l,out*l,-cosf(ang)*l);}
const float PI=3.14159f;
// 2節の手足。曲がる向き b
Hit limb(v3 p,v3 a,v3 c,float l1,float l2,float r0,float r1,float r2,v3 b,int k1,int k2){v3 d=c-a;float L=min(len(d),l1+l2-.005f);d=norm(d);c=a+d*L;float x=(L*L+l1*l1-l2*l2)/(2*L),h=sqrtf(max(0.f,l1*l1-x*x));v3 q=norm(b-d*dot(b,d));v3 m=a+d*x+q*h;Hit R=C(cap(p,a,m,r0,r1),k1);U(R,C(cap(p,m,c,r1,r2),k2));return R;}
Hit hero(v3 p,int st,float t){float ph=t*2*PI;Hit R;float bob=st==1?fabsf(sinf(ph))*.035f:st==0?sinf(ph)*.008f:0;float lean=st==1?.10f:0,tw=st==1?sinf(ph)*.13f:0;float sw=0;float cr=0;
 if(st==2){sw=t<.35f?-(t/.35f):t<.55f?mixf(-1,1,(t-.35f)/.2f):mixf(1,.55f,(t-.55f)/.45f);lean=.04f+.26f*max(0.f,sw)-.12f*max(0.f,-sw);cr=.10f*max(0.f,sw);tw=-.35f*sw;}
 float hz=.90f+bob-cr;v3 hip(0,0,hz);v3 ch=hip+v3(sinf(lean)*.36f,0,cosf(lean)*.36f);v3 nk=ch+v3(sinf(lean)*.17f,0,.15f);v3 hd=nk+v3(.035f+lean*.12f,0,.165f);
 const int COAT=0x34466e,CO2=0x26345a,BOOT=0x4a332f,SKIN=0xeab492,HAIR=0xb9bfd6,HR2=0x6f7698,RED=0xc22f3c,LEA=0x6d4736,STL=0x5d6478;
 for(int s=-1;s<2;s+=2){float f=ph+(s>0?0:PI);float fx=st==1?sinf(f)*.30f:s*.07f+(st==2?s*.16f:0),fz=st==1?max(0.f,cosf(f))*.13f:0;v3 a=hip+v3(0,s*.085f,0),c(fx,s*.10f,.09f+fz);U(R,limb(p,a,c,.43f,.42f,.092f,.068f,.052f,v3(1,0,.2f),CO2,BOOT));U(R,C(cap(p,c+v3(-.03f,0,-.035f),c+v3(.12f,s*.02f,-.045f),.055f,.045f),BOOT));}
 v3 lp=rz(p-hip,-tw);
 // 胴と、膝まで広がる外套
 float tor=smin(ell(p,hip+v3(0,0,.05f),v3(.13f,.165f,.13f)),ell(p,ch,v3(.125f,.165f,.19f)),.10f);tor=smin(tor,cap(p,ch+v3(0,-.14f,.10f),ch+v3(0,.14f,.10f),.068f),.05f);U(R,C(tor,COAT));
 {v3 q=p-hip;float dn=cl(-q.z/.50f+.1f);float back=st==1?-.10f*dn-.05f*sinf(ph*2)*dn:-.03f*dn;float rr=.135f+.17f*dn+.02f*sinf(atan2f(q.y,q.x)*7+ph)*dn;float r=hypotf((q.x-back)*1.12f,q.y);float d=max(max(r-rr,-(r-rr+.05f)),max(q.z-.04f,-q.z-.50f-.04f*sinf(atan2f(q.y,q.x)*5)));float slit=fabsf(atan2f(q.y,q.x));if(slit<.32f*dn&&q.x>0)d=max(d,.03f);U(R,C(d*.7f,q.z<-.42f?0x8f7a4e:COAT));}
 U(R,C(max(fabsf(lp.z-.045f)-.035f,hypotf(lp.x,lp.y*.86f)-.158f),LEA));U(R,C(sbox(lp-v3(.15f,0,.045f),v3(.02f,.035f,.035f)),0xd8b25e));U(R,C(cap(lp,v3(.05f,.17f,-.12f),v3(.05f,.17f,.0f),.038f),0x35d8c4,.9f));
 U(R,C(cap(p,ch+v3(.115f,-.12f,.12f),hip+v3(.12f,.13f,.06f),.024f),LEA));
 // 赤い襟巻き
 U(R,C(ell(p,nk+v3(.01f,0,.005f),v3(.125f,.135f,.072f)),RED));{v3 a=nk+v3(-.10f,.03f,0);float w=st==1?.9f:.25f;for(int i=0;i<5;i++){v3 b=a+v3(-.085f*w-.02f,.02f*sinf(ph*2-i*1.1f)*(1+w),-.10f*(1.25f-w)+.045f*sinf(ph*2-i)*w);U(R,C(cap(p,a,b,.05f-.005f*i,.045f-.005f*i),i%2?0x9c2434:RED));a=b;}}
 // 頭。目鼻は影で出す
 U(R,C(ell(p,hd,v3(.102f,.092f,.122f)),SKIN));v3 h=p-hd;U(R,C(max(ell(p,hd+v3(-.030f,0,.030f),v3(.124f,.122f,.128f)),-(ell(p,hd+v3(.125f,0,-.040f),v3(.125f,.092f,.125f)))),HAIR));
 for(int s=-1;s<2;s+=2){U(R,C(ell(p,hd+v3(.094f,s*.042f,-.006f),v3(.020f,.017f,.022f)),0x33243c));U(R,C(cap(p,hd+v3(.015f,s*.112f,.02f),hd+v3(.0f,s*.108f,-.135f),.030f,.018f),HR2));}
 {v3 a=hd+v3(-.115f,0,.03f);for(int i=0;i<4;i++){v3 b=a+v3(-.05f-(st==1?.035f:0),.018f*sinf(ph+i),-.085f+(st==1?.02f:0));U(R,C(cap(p,a,b,.052f-.006f*i,.046f-.008f*i),i%2?HR2:HAIR));a=b;}}(void)h;
 v3 sl=ch+v3(0,.185f,.095f),sr=ch+v3(0,-.185f,.095f);v3 hl,hr;
 if(st==2){float a=sw<0?mixf(.8f,2.75f,-sw):mixf(.8f,-.05f,sw);v3 g=ch+v3(sinf(a)*.40f,-.02f,.05f-cosf(a)*.40f);hl=g+v3(0,.05f,0);hr=g+v3(-.05f,-.05f,-.03f);v3 dir=norm(v3(sinf(a+.5f),-.12f,-cosf(a+.5f)));v3 e=g+dir*.78f;U(R,C(cap(p,g-dir*.25f,e,.022f),LEA));v3 sd=norm(cross(dir,v3(0,1,0)));v3 q=p-e;float u=dot(q,sd),v=dot(q,dir),w=q.y;v3 bq(fabsf(u)-.17f,fabsf(v)-.075f,fabsf(w)-.08f);U(R,C(max(bq.x,max(bq.y,bq.z)),fabsf(u)>.12f?0x8f98ac:STL));}
 else{float f=st==1?sinf(ph):0;hl=sl+v3(.27f+.03f*f,.13f,-.24f+.012f*sinf(ph));hr=sr+v3(st==1?f*.26f:.03f,-.075f,-.46f+(st==1?fabsf(f)*.07f:0));
  // 背の槌
  v3 a=ch+v3(-.17f,.20f,-.36f),b=ch+v3(-.18f,-.20f,.40f);U(R,C(cap(p,a,b,.024f),LEA));v3 dr=norm(b-a);v3 q=p-b;float v=dot(q,dr);v3 sd=norm(cross(dr,v3(1,0,0)));float u=dot(q,sd),w=dot(q,cross(dr,sd));U(R,C(max(fabsf(u)-.17f,max(fabsf(v)-.075f,fabsf(w)-.07f)),fabsf(u)>.12f?0x8f98ac:STL));
  // 角灯
  v3 l=hl+v3(.02f,0,-.17f);U(R,C(cyl(p-l,.055f,.07f),0xffd890,1.6f));U(R,C(cyl(p-l-v3(0,0,.085f),.07f,.018f),0x3a3440));U(R,C(cyl(p-l+v3(0,0,.085f),.07f,.018f),0x3a3440));U(R,C(cap(p,l+v3(0,0,.09f),hl,.012f),0x3a3440));}
 U(R,limb(p,sl,hl,.27f,.25f,.062f,.050f,.040f,v3(-.4f,.5f,-1),COAT,COAT));U(R,limb(p,sr,hr,.27f,.25f,.062f,.050f,.040f,v3(-1,-.4f,-.2f),COAT,COAT));U(R,C(ell(p,hl,v3(.045f,.045f,.05f)),SKIN));U(R,C(ell(p,hr,v3(.045f,.045f,.05f)),SKIN));
 for(int s=0;s<2;s++)U(R,C(ell(p,(s?sr:sl)+v3(0,0,.025f),v3(.085f,.075f,.055f)),STL));return R;}
// よろめく死者。片足を引きずり、首が折れている。歩幅も間も不揃い
Hit dead(v3 p,int st,float t,int kind){float u=t;float s1=u<.30f?u/.30f:1,s2=u<.45f?0:u<.85f?(u-.45f)/.40f:1;s1=s1*s1*(3-2*s1);float drop=-.06f*sinf(PI*cl((u-.28f)/.2f))-.02f*sinf(u*4*PI);float atk=st==1?sinf(PI*t):0;Hit R;
 const int SK=kind==1?0xa3a088:kind==2?0x8a9aa0:0x9aa394,SK2=0x6c7a74,RAG=kind==1?0x7a4a42:kind==2?0x3e5a58:0x5c5a70,RG2=kind==1?0x55302f:kind==2?0x2a403f:0x43425a,BN=0xcfc4ae;float lean=.42f+.10f*sinf(u*2*PI)+atk*.35f;float roll=.16f*sinf(u*2*PI+.6f);
 v3 hip(0,0,.82f+drop);v3 ch=hip+v3(sinf(lean)*.40f,roll*.4f,cosf(lean)*.40f);v3 nk=ch+v3(.12f,roll*.2f,.13f);v3 hd=nk+v3(.11f,.09f+.05f*sinf(u*2*PI),.05f+.02f*sinf(u*6*PI));
 float fa=mixf(-.22f,.26f,s1)-.48f*cl(u-.30f)/.70f,fb=mixf(.02f,-.42f,cl(u/.45f))+.44f*s2;float za=u<.30f?.15f*sinf(PI*u/.3f):0;
 U(R,limb(p,hip+v3(0,.09f,0),v3(fa,.12f,.07f+za),.40f,.40f,.085f,.06f,.045f,v3(1,0,.1f),RG2,SK2));U(R,C(cap(p,v3(fa-.03f,.12f,.05f+za),v3(fa+.12f,.14f,.04f+za),.045f,.035f),SK2));
 U(R,limb(p,hip+v3(0,-.09f,0),v3(fb,-.17f,.06f),.42f,.42f,.08f,.055f,.04f,v3(.2f,-1,.1f),RAG,SK));U(R,C(cap(p,v3(fb,-.17f,.05f),v3(fb-.03f,-.30f,.035f),.04f,.03f),SK));
 v3 m=(hip+ch)*.5f;float tor=smin(ell(p,hip+v3(0,0,.04f),v3(.12f,.15f,.12f)),ell(p,ch,v3(.14f,.18f,.19f)),.12f);U(R,C(tor+.012f*sinf(p.z*42),SK));float rag=tor-.035f-.02f*sinf(atan2f(p.y,p.x)*6);float holes=fbm(p*6.f+v3(kind*4.f));U(R,C(max(rag,(holes>.55f?.05f:-1.f)),RAG));(void)m;
 {v3 q=p-hip;float dn=cl(-q.z/.42f);float r=hypotf(q.x+.03f*dn,q.y),rr=.14f+.09f*dn;float e=.18f*vn(v3(atan2f(q.y,q.x)*2.2f,kind,0));float d=max(max(r-rr,rr-.05f-r),max(q.z-.03f,-q.z-.24f-e));U(R,C(d*.7f,q.z<-.2f?RG2:RAG));}
 for(int i=0;i<4;i++)U(R,C(cap(p,ch+v3(.115f,-.09f,.07f-i*.065f),ch+v3(.135f,.02f,.05f-i*.065f),.017f),BN));
 v3 hc=p-hd;hc=rx(hc,.75f);U(R,C(ell(hc,v3(0,0,.05f),v3(.105f,.09f,.12f)),SK));U(R,C(ell(hc,v3(.055f,0,-.055f),v3(.07f,.06f,.05f)),0x2a1a22));U(R,C(cap(hc,v3(.02f,-.05f,-.10f-.03f*atk),v3(.09f,0,-.11f-.05f*atk),.024f),SK2));for(int s=-1;s<2;s+=2)U(R,C(ell(hc,v3(.088f,s*.038f,.055f),v3(.022f,.02f,.02f)),0x5ff0dc,1.1f));for(int i=0;i<5;i++)U(R,C(cap(hc,v3(-.06f,-.06f+i*.03f,.13f),v3(-.12f+.02f*sinf(i*3.f),-.08f+i*.04f,-.06f),.022f,.01f),0x2e2a34));
 U(R,C(cap(p,ch+v3(.05f,0,.12f),hd,.05f,.045f),SK2));
 v3 sl=ch+v3(.02f,.19f,.08f),sr=ch+v3(.02f,-.19f,.05f);v3 hl=sl+mix(v3(.30f+.06f*sinf(u*2*PI),.02f,-.30f),v3(.52f,-.06f,.05f),atk),hr=sr+mix(v3(-.02f-.10f*sinf(u*2*PI),-.05f,-.60f),v3(.50f,.05f,.10f),atk);
 U(R,limb(p,sl,hl,.31f,.30f,.055f,.042f,.034f,v3(-.2f,.6f,-1),RAG,SK));U(R,limb(p,sr,hr,.31f,.30f,.05f,.038f,.03f,v3(-1,-.2f,0),SK,SK));for(int k=0;k<2;k++){v3 h=k?hr:hl;for(int i=-1;i<2;i++)U(R,C(cap(p,h,h+v3(.07f,i*.035f,-.07f),.018f,.012f),SK2));}
 // 背から生えた神の結晶
 for(int i=0;i<3;i++){v3 b=ch+v3(-.11f,-.08f+i*.08f,.04f+.05f*(i==1));U(R,C(cap(p,b,b+v3(-.13f-.05f*(i==1),(i-1)*.06f,.17f+.06f*(i==1)),.034f,.006f),0x2fc8b8,.7f));}return R;}
// 長いもの。腕で地面を探って歩く
Hit lank(v3 p,float t){float ph=t*2*PI;Hit R;const int SK=0xa79aa4,S2=0x6f6478,HA=0x231f30;v3 hip(-.25f,.04f*sinf(ph),1.38f+.05f*sinf(ph*2));v3 ch=hip+v3(.62f,.05f*sinf(ph+1),.62f);v3 nk=ch+v3(.24f,0,.05f);v3 hd=nk+v3(.24f,.07f*sinf(ph),-.20f+.03f*sinf(ph*2+1));
 for(int s=-1;s<2;s+=2){float f=ph+(s>0?0:PI);v3 c(-.25f+sinf(f)*.38f,s*.17f,.06f+max(0.f,cosf(f))*.22f);U(R,limb(p,hip+v3(0,s*.09f,0),c,.74f,.72f,.075f,.05f,.035f,v3(1,s*.35f,.4f),SK,S2));U(R,C(cap(p,c,c+v3(.20f,s*.03f,-.03f),.035f,.02f),S2));
  float g=f+2.2f;v3 h(.78f+sinf(g)*.45f,s*.36f,.07f+max(0.f,cosf(g))*.42f);v3 sh=ch+v3(.05f,s*.20f,.04f);U(R,limb(p,sh,h,1.02f,1.05f,.062f,.045f,.032f,v3(-.5f,s*.9f,.9f),SK,S2));for(int i=-2;i<3;i++)U(R,C(cap(p,h,h+v3(.20f,i*.065f,-.03f),.02f,.008f),S2));}
 float b=smin(ell(p,hip,v3(.15f,.13f,.14f)),cap(p,hip,ch,.09f,.10f),.1f);b=smin(b,ell(p,ch,v3(.22f,.19f,.17f)),.12f);U(R,C(b,SK));for(int i=0;i<7;i++){v3 c=mix(hip,ch,i/6.f)+v3(-.06f,0,.09f);U(R,C(ell(p,c,v3(.045f,.035f,.055f)),0xd8ccba));}for(int i=0;i<4;i++)for(int s=-1;s<2;s+=2){v3 c=mix(hip,ch,.62f+i*.13f);U(R,C(cap(p,c+v3(-.02f,s*.05f,.07f),c+v3(.10f,s*.16f,-.09f),.018f),0xd8ccba));}
 U(R,C(cap(p,ch,nk,.07f,.05f),SK));U(R,C(cap(p,nk,hd,.05f,.045f),S2));U(R,C(ell(p,hd+v3(.03f,0,-.02f),v3(.10f,.095f,.17f)),0xd6cdc4));U(R,C(ell(p,hd+v3(.10f,0,-.07f),v3(.045f,.05f,.075f)),0x0d0a14));for(int s=-1;s<2;s+=2)U(R,C(ell(p,hd+v3(.105f,s*.045f,.045f),v3(.03f,.026f,.032f)),0x0d0a14));
 for(int i=0;i<13;i++){float a=(i/12.f-.5f)*3.6f+PI;v3 r=hd+v3(cosf(a)*.08f,sinf(a)*.10f,.08f);v3 e=r+v3(cosf(a)*.07f-.05f*sinf(ph),sinf(a)*.09f,-.62f-.3f*h1(i*3.f));U(R,C(cap(p,r,e,.034f,.008f),i%3?HA:0x3a3350));}return R;}
// 這う死者。腰から下がない
Hit crawl(v3 p,float t){float ph=t*2*PI;Hit R;const int SK=0x97a08e,S2=0x68756c,RA=0x5a3a4a;float g=sinf(ph);v3 hip(-.32f,0,.13f),ch(.06f+.03f*g,.03f*g,.21f+.03f*fabsf(g)),hd=ch+v3(.24f,.03f*g,.12f);U(R,C(smin(cap(p,hip,ch,.11f,.14f),ell(p,ch,v3(.16f,.19f,.13f)),.1f)+.010f*sinf(p.x*50),SK));float rg=cap(p,hip,ch,.135f,.165f);U(R,C(max(rg,fbm(p*6.f)>.5f?.05f:-1.f),RA));
 for(int i=0;i<4;i++){v3 a=hip+v3(-.08f,(i-1.5f)*.05f,-.02f);U(R,C(cap(p,a,a+v3(-.38f-.08f*i,(i-1.5f)*.10f+.05f*sinf(ph+i),-.07f),.03f,.014f),i%2?0x8c2030:0x5c1624));}for(int i=0;i<4;i++)U(R,C(ell(p,mix(hip,ch,i/3.f)+v3(0,0,.12f),v3(.03f,.025f,.03f)),0xcfc4ae));
 for(int s=-1;s<2;s+=2){float f=ph+(s>0?0:PI);v3 h(.34f+.26f*sinf(f),s*.27f,.04f+max(0.f,cosf(f))*.16f);U(R,limb(p,ch+v3(.02f,s*.17f,.02f),h,.32f,.31f,.055f,.042f,.032f,v3(-.2f,s*.6f,1),SK,S2));for(int i=-1;i<2;i++)U(R,C(cap(p,h,h+v3(.09f,i*.035f,-.02f),.018f,.01f),S2));}
 U(R,C(ell(p,hd,v3(.115f,.095f,.10f)),SK));U(R,C(ell(p,hd+v3(.08f,0,-.055f),v3(.05f,.055f,.035f)),0x20131c));for(int s=-1;s<2;s+=2)U(R,C(ell(p,hd+v3(.095f,s*.04f,.015f),v3(.022f,.02f,.02f)),0x5ff0dc,1.1f));for(int i=0;i<4;i++)U(R,C(cap(p,hd+v3(-.05f,-.05f+i*.035f,.07f),hd+v3(-.14f,-.09f+i*.06f,-.05f),.026f,.01f),0x2b2632));return R;}
// 歩く鐘楼
float bk(float u,float z,float bh,float bw){float r=floorf(z/bh),k=u/bw+fr(r*.5f),fu=fr(k)*bw,fz=fr(z/bh)*bh;return min(min(fu,bw-fu),min(fz,bh-fz))<.03f?.05f:(hi3(floorf(k),r,3)-.5f)*.05f;}
Hit tower(v3 p,float t){float ph=t*2*PI;Hit R;float sway=.05f*sinf(ph);v3 b(0,.18f*sinf(ph),5.4f+.14f*sinf(ph*2));const int ST=0x757a94,S2=0x4a4d66,BO=0xc9bda8,B2=0x857a86,RF=0x4a4f7c,RG=0x8e2c3e;
 for(int i=0;i<4;i++){int sx=i&1?1:-1,sy=i&2?1:-1;float f=ph+(i==0||i==3?0:PI)+(i>1?.5f:0);v3 ft(sx*1.35f+sinf(f)*1.0f,sy*1.45f,max(0.f,cosf(f))*1.0f);v3 a=b+v3(sx*.85f,sy*.85f,.1f);v3 bd(sx*.9f,sy*1.1f,.9f);Hit L=limb(p,a,ft+v3(0,0,.12f),3.3f,3.5f,.30f,.21f,.13f,bd,BO,BO);if(L.d<.3f){L.d+=(fbm(p*2.6f)-.5f)*.16f+.02f*sinf(p.z*9);if(fbm(p*2.2f+v3(4,0,0))>.56f)L.m=0x1000000+B2;}U(R,L);for(int k=-1;k<3;k++){float an=k*.75f-.35f;U(R,C(cap(p,ft+v3(0,0,.16f),ft+v3(cosf(an)*.62f,sinf(an)*.62f,.04f),.13f,.05f),B2));}}
 v3 q=ry(rx(p-b,sway),-.04f);float u=fabsf(q.x)>fabsf(q.y)?q.y:q.x;
 float bs=sbox(q-v3(0,0,.35f),v3(1.25f,1.25f,.40f));U(R,C(bs+bk(u,q.z,.3f,.55f),ST));
 float bf=sbox(q-v3(0,0,1.95f),v3(1.1f,1.1f,1.25f));auto ar=[&](float w){return max(fabsf(w)-.58f,q.z>2.2f?hypotf(w,q.z-2.2f)-.58f:.95f-q.z);};bf=max(bf,-min(max(ar(q.x),fabsf(q.y)-2),max(ar(q.y),fabsf(q.x)-2)));U(R,C(bf+bk(u,q.z,.3f,.55f),ST));U(R,C(sbox(q-v3(0,0,3.25f),v3(1.32f,1.32f,.12f)),S2));
 {float s=q.z-3.35f;float w=1.38f*(1-s/2.9f);float d=(max(fabsf(q.x),fabsf(q.y))-w)*.88f;float row=floorf(s/.26f),fv=fr(s/.26f);d+=-.07f*(1-fv)+(fr(u/.25f+row*.5f)<.1f?.03f:0);d=max(d,-s);d=max(d,-(len(q-v3(.5f,-.7f,5.1f))-.75f-(fbm(q*2.f)-.5f)));U(R,C(d*.8f,hi3(floorf(u/.25f+row*.5f),row,2)>.7f?0x6d4a5c:RF));}
 {float a=.55f*sinf(ph*1.f+.7f);v3 c=rx(q-v3(0,0,2.75f),a);float z=-c.z;float r=hypotf(c.x,c.y);float w=.20f+.10f*z+.32f*powf(cl(z/.95f),3);U(R,C(max(max(r-w,-(r-w+.06f)),max(-z,z-.95f))*.7f,0xa8843e));U(R,C(cap(c,v3(0,0,-.3f),v3(0,0,-1.0f),.06f,.11f),0x4be0cc,1.f));}U(R,C(ell(q,v3(0,0,1.05f),v3(.5f,.5f,.16f)),0x2fc8b8,.9f));
 for(int i=0;i<4;i++){float a=i*PI/2;v3 c=rz(q,a)-v3(1.24f,.0f,.2f);float wv=.12f*sinf(q.z*1.7f+ph+i);float d=sbox(c-v3(wv,0,-1.1f),v3(.035f,.62f-.12f*(c.z<-1.4f),1.25f));if(fbm(v3(c.y*3,c.z*1.7f,i))>.60f)d=max(d,.06f);U(R,C(d*.7f,(fabsf(c.y)<.07f||fabsf(c.z+.7f)<.07f&&fabsf(c.y)<.3f)?0xd3b06a:RG));}
 for(int i=0;i<5;i++){float a=i*1.26f+.4f;v3 c=b+v3(cosf(a)*.8f,sinf(a)*.8f,0);float L=1.0f+h1(i*3.f)*1.4f;v3 e=c+v3(.16f*sinf(ph+i),.16f*cosf(ph+i),-L);U(R,C(cap(p,c,e,.025f),0x6b5a4a));U(R,C(smin(cap(p,e+v3(0,0,-.15f),e+v3(0,0,-.95f),.15f,.08f),ell(p,e+v3(.03f,0,-.02f),v3(.11f,.11f,.14f)),.06f)+(fr(p.z/.16f)<.2f?.02f:0),i%2?0x9c9288:0x7d7680));}
 return R;}
struct Set{const char*n;int w,h,cx,cy,dirs,fr;float d0;float rad;function<Hit(v3,int,int)>f;};
int main(int c,char**v){vector<Set>S={
 {"hero",80,88,40,74,8,20,0,1.7f,[](v3 p,int d,int f){return f<4?hero(p,0,f/4.f):f<12?hero(p,1,(f-4)/8.f):hero(p,2,(f-12)/7.f);}},
 {"dead",72,72,36,60,8,18,0,1.7f,[](v3 p,int d,int f){return f<12?dead(p,0,f/12.f,0):dead(p,1,(f-12)/6.f,0);}},
 {"deadb",72,72,36,60,8,18,0,1.7f,[](v3 p,int d,int f){v3 q(p.x/1.24f,p.y/1.36f,p.z/.93f);if(p.z>.75f&&p.z<1.2f){float b=1+.25f*sinf((p.z-.75f)/.45f*3.14159f);q.x/=b;q.y/=b;}Hit h=f<12?dead(q,0,f/12.f,1):dead(q,1,(f-12)/6.f,1);h.d*=.8f;return h;}},
 {"deadc",72,80,36,68,8,18,0,2.0f,[](v3 p,int d,int f){v3 q(p.x/.92f,p.y/.80f,p.z/1.17f);Hit h=f<12?dead(q,0,f/12.f,2):dead(q,1,(f-12)/6.f,2);h.d*=.78f;return h;}},
 {"lank",116,116,58,92,8,12,0,2.7f,[](v3 p,int d,int f){return lank(p,f/12.f);}},
 {"crawl",72,56,36,40,8,10,0,1.3f,[](v3 p,int d,int f){return crawl(p,f/10.f);}},
 {"tower",250,360,125,300,2,12,0,12.f,[](v3 p,int d,int f){return tower(p,f/12.f);}}};
 for(auto&s:S){if(c>2&&string(v[2])!=s.n)continue;int W=s.w*s.fr,H=s.h*s.dirs;vector<uint8_t>A(W*H*3),N(W*H*3),D(W*H*3);
  par(s.fr*s.dirs,[&](int q){int f=q%s.fr,d=q/s.fr;float an=s.dirs==2?(d?.61f:.61f+PI):d*PI/4;auto sc=[&](v3 p){return s.f(rz(p,-an),d,f);};struct P{v3 a,n;float z,em,ao;bool on;};vector<P>B(s.w*s.h);
   for(int j=0;j<s.h;j++)for(int i=0;i<s.w;i++){P&x=B[j*s.w+i];x.on=false;v3 o=v3((i+.5f-s.cx)/K,0,0)+UP*((s.cy-j-.5f)/K)-VD*s.rad*1.4f;float t=0;Hit h;v3 p;for(int k=0;k<140;k++){p=o+VD*t;h=sc(p);if(h.d<.004f)break;t+=max(h.d*.8f,.004f);if(t>s.rad*2.8f)break;}if(h.d>=.004f)continue;x.on=true;const float e=.012f;v3 a(1,-1,-1),b(-1,-1,1),cc(-1,1,-1),dd(1,1,1);v3 n=norm(a*sc(p+a*e).d+b*sc(p+b*e).d+cc*sc(p+cc*e).d+dd*sc(p+dd*e).d);x.n=n;x.z=p.z;x.a=hexc(h.m&0xffffff)*(.86f+.28f*vn(rz(p,-an)*11.f));x.em=h.s;float ao=0;for(float g:{.05f,.12f,.25f})ao+=cl(sc(p+n*g).d/g);x.ao=ao/3;}
   for(int j=0;j<s.h;j++)for(int i=0;i<s.w;i++){P&x=B[j*s.w+i];if(!x.on)continue;auto at=[&](int u,int v)->P*{return u<0||v<0||u>=s.w||v>=s.h||!B[v*s.w+u].on?nullptr:&B[v*s.w+u];};v3 a=x.a;float zz=s.rad>5?.25f:.09f;P*up=at(i,j-1),*dn=at(i,j+1),*l=at(i-1,j),*r=at(i+1,j);bool edge=!dn||!l||!r;bool ins=false;for(P*o:{up,dn,l,r})if(o&&o->z-x.z>zz)ins=true;if(x.em<.1f){if(ins)a=a*.55f;else if(!up||x.z-up->z>zz)a=mix(a*1.35f,hexc(0xcfcbe0),.12f);else if(edge)a=a*.62f;}
    int o=((d*s.h+j)*W+f*s.w+i)*3;auto by=[](float v){return(uint8_t)(cl(v)*255+.5f);};A[o]=by(a.x);A[o+1]=by(a.y);A[o+2]=by(a.z);N[o]=by(x.n.x*.5f+.5f);N[o+1]=by(dot(x.n,UP)*.5f+.5f);N[o+2]=by(x.ao);int z=cl((x.z+2)/32.f)*65535;D[o]=z>>8;D[o+1]=z&255;D[o+2]=x.em>.1f?128+min(127,(int)(x.em*80)):40;}});
  int k=0;for(auto*b:{&A,&N,&D}){string t=string(v[1])+"/"+s.n+"_"+"and"[k++]+".ppm";FILE*f=fopen(t.c_str(),"wb");fprintf(f,"P6\n%d %d\n255\n",W,H);fwrite(b->data(),1,b->size(),f);fclose(f);}}
}
