#pragma once
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstdint>
#include <functional>
#include <memory>
#include <vector>
#include <string>
#include <thread>
#include <atomic>
#include <algorithm>
using namespace std;
struct v3{float x,y,z;v3(float a=0,float b=0,float c=0):x(a),y(b),z(c){}};
inline v3 operator+(v3 a,v3 b){return{a.x+b.x,a.y+b.y,a.z+b.z};}inline v3 operator-(v3 a,v3 b){return{a.x-b.x,a.y-b.y,a.z-b.z};}
inline v3 operator*(v3 a,float s){return{a.x*s,a.y*s,a.z*s};}inline v3 operator*(v3 a,v3 b){return{a.x*b.x,a.y*b.y,a.z*b.z};}
inline float dot(v3 a,v3 b){return a.x*b.x+a.y*b.y+a.z*b.z;}inline float len(v3 a){return sqrtf(dot(a,a));}inline v3 norm(v3 a){float l=len(a);return a*(1/(l>1e-9f?l:1));}
inline v3 cross(v3 a,v3 b){return{a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
inline float cl(float x,float a=0,float b=1){return x<a?a:x>b?b:x;}inline float mixf(float a,float b,float t){return a+(b-a)*t;}inline v3 mix(v3 a,v3 b,float t){t=cl(t);return a+(b-a)*t;}
inline float sst(float a,float b,float x){float t=cl((x-a)/(b-a));return t*t*(3-2*t);}inline float fr(float x){return x-floorf(x);}
inline float h1(float n){uint32_t x=(uint32_t)(int64_t)(n*131.f)*2654435761u;x^=x>>15;x*=2246822519u;x^=x>>13;x*=3266489917u;x^=x>>16;return(x&0xffffff)/16777216.f;}
inline float hi3(int a,int b,int c){uint32_t x=a*73856093u^b*19349663u^c*83492791u;x^=x>>13;x*=1274126177u;x^=x>>16;x*=2246822519u;x^=x>>13;return(x&0xffffff)/16777216.f;}
inline float vn(v3 p){int i=floorf(p.x),j=floorf(p.y),k=floorf(p.z);float a=p.x-i,b=p.y-j,c=p.z-k;a=a*a*(3-2*a);b=b*b*(3-2*b);c=c*c*(3-2*c);float r=0;
for(int q=0;q<8;q++){int u=q&1,v=q>>1&1,w=q>>2;r+=hi3(i+u,j+v,k+w)*(u?a:1-a)*(v?b:1-b)*(w?c:1-c);}return r;}
inline float fbm(v3 p){return vn(p)*.55f+vn(p*2.03f+v3(7,3,1))*.28f+vn(p*4.1f+v3(1,9,4))*.17f;}
inline float sbox(v3 p,v3 b){v3 q(fabsf(p.x)-b.x,fabsf(p.y)-b.y,fabsf(p.z)-b.z);return len(v3(max(q.x,0.f),max(q.y,0.f),max(q.z,0.f)))+min(max(q.x,max(q.y,q.z)),0.f);}
inline float cap(v3 p,v3 a,v3 b,float r,float s){v3 pa=p-a,ba=b-a;float h=cl(dot(pa,ba)/max(dot(ba,ba),1e-8f));return len(pa-ba*h)-mixf(r,s,h);}
inline float cap(v3 p,v3 a,v3 b,float r){return cap(p,a,b,r,r);}
inline float ell(v3 p,v3 c,v3 r){v3 q=p-c;v3 a(q.x/r.x,q.y/r.y,q.z/r.z);float k=len(a);v3 b(a.x/r.x,a.y/r.y,a.z/r.z);float g=len(b);return g<1e-6f?-min(r.x,min(r.y,r.z)):k*(k-1)/g;}
inline float cyl(v3 p,float r,float h){float d=hypotf(p.x,p.y)-r,e=fabsf(p.z)-h;return min(max(d,e),0.f)+hypotf(max(d,0.f),max(e,0.f));}
inline float smin(float a,float b,float k){float h=max(k-fabsf(a-b),0.f)/k;return min(a,b)-h*h*k*.25f;}
inline v3 rz(v3 p,float a){float c=cosf(a),s=sinf(a);return{c*p.x-s*p.y,s*p.x+c*p.y,p.z};}
inline v3 rx(v3 p,float a){float c=cosf(a),s=sinf(a);return{p.x,c*p.y-s*p.z,s*p.y+c*p.z};}
inline v3 ry(v3 p,float a){float c=cosf(a),s=sinf(a);return{c*p.x+s*p.z,p.y,-s*p.x+c*p.z};}
inline v3 hexc(int h){return v3((h>>16&255)/255.f,(h>>8&255)/255.f,(h&255)/255.f);}
struct Hit{float d;int m;v3 l;float s;Hit(float a=1e9,int b=0,v3 c={},float e=0):d(a),m(b),l(c),s(e){}};
inline void U(Hit&a,const Hit&b){if(b.d<a.d)a=b;}
struct Obj{v3 c;float r;function<Hit(const v3&)>f;float ivy=0;int tag=0;};
// カメラ。右が東、上が北。見下ろす角度は40度
const float SE=.6428f,CE=.7660f;const v3 VD(0,CE,-SE),UP(0,SE,CE);
template<class F>void par(int n,F f){atomic<int>k{0};vector<thread>t;for(int i=0;i<4;i++)t.emplace_back([&]{int j;while((j=k++)<n)f(j);});for(auto&x:t)x.join();}
