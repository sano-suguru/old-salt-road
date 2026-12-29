import { bayer, deepen, placing, shading, travelling, version } from './common.ts'

// 人物と敵の部位。関節で曲げた断面の箱を、画素ごとに一升ずつ進む。
export const bodyVertex =
  version +
  `
layout(location=0) in vec3 corner;
layout(location=1) in vec4 mx;
layout(location=2) in vec4 my;
layout(location=3) in vec4 mz;
layout(location=4) in vec4 seat;
layout(location=5) in vec4 extent;
layout(location=6) in vec4 dyes;
layout(location=7) in vec4 state;
${placing}
${travelling}
out vec3 local;
flat out vec3 ray;
flat out mat3 axes;
flat out vec3 root;
flat out ivec3 from;
flat out ivec3 dims;
flat out vec4 paint;
flat out vec4 condition;
flat out float fade;
void main(){
 axes=mat3(mx.xyz,my.xyz,mz.xyz);
 root=vec3(mx.w,my.w,mz.w);
 local=corner*extent.xyz;
 ray=inverse(axes)*heading();
 from=ivec3(seat.xyz);
 dims=ivec3(extent.xyz);
 paint=dyes;
 condition=state;
 fade=extent.w;
 gl_Position=place(axes*local+root);
}
`
const march = `
uniform sampler3D colors;
in vec3 local;
flat in vec3 ray;
flat in mat3 axes;
flat in vec3 root;
flat in ivec3 from;
flat in ivec3 dims;
flat in vec4 paint;
flat in vec4 condition;
flat in float fade;
${bayer}
bool march(out ivec3 cell,out vec3 hit,out vec3 entered,out vec4 ink){
 vec3 size=vec3(dims);
 vec3 dir=mix(ray,vec3(1e-6),lessThan(abs(ray),vec3(1e-6)));
 vec3 inv=1./dir;
 vec3 a=-local*inv,b=(size-local)*inv;
 vec3 lo=min(a,b),hi=max(a,b);
 float t=max(max(lo.x,lo.y),lo.z),end=min(min(hi.x,hi.y),hi.z);
 if(t>=end)return false;
 entered=vec3(lo.x==t,lo.y==t,lo.z==t);
 cell=clamp(ivec3(floor(local+dir*(t+1e-5))),ivec3(0),dims-1);
 ivec3 go=ivec3(sign(dir));
 vec3 next=(vec3(cell+max(go,ivec3(0)))-local)*inv,leap=abs(inv);
 for(int i=0;i<640;i++){
  ink=texelFetch(colors,from+cell,0);
  if(ink.a>0.){hit=local+dir*t;return true;}
  if(next.x<next.y&&next.x<next.z){t=next.x;next.x+=leap.x;cell.x+=go.x;entered=vec3(1.,0.,0.);if(cell.x<0||cell.x>=dims.x)return false;}
  else if(next.y<next.z){t=next.y;next.y+=leap.y;cell.y+=go.y;entered=vec3(0.,1.,0.);if(cell.y<0||cell.y>=dims.y)return false;}
  else{t=next.z;next.z+=leap.z;cell.z+=go.z;entered=vec3(0.,0.,1.);if(cell.z<0||cell.z>=dims.z)return false;}
 }
 return false;
}
bool faded(){
 ivec2 q=ivec2(gl_FragCoord.xy)&3;
 return fade<1.&&fade*16.<bayer[q.x+4*q.y];
}
`
export const bodyShadow =
  version +
  placing +
  deepen +
  march +
  `
void main(){
 ivec3 cell;vec3 hit,entered;vec4 ink;
 if(fade<.5||!march(cell,hit,entered,ink))discard;
 deepen(axes*hit+root);
}
`
export const bodyColor =
  version +
  placing +
  deepen +
  march +
  shading +
  `
uniform sampler3D normals;
uniform float beat;
uniform float mild;
uniform float mine;
layout(location=0) out vec4 surface;
layout(location=1) out vec4 facing;
float grain(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
float smear(vec3 p){
 vec3 i=floor(p),f=p-i;
 f=f*f*(3.-2.*f);
 vec4 a=vec4(grain(i),grain(i+vec3(1,0,0)),grain(i+vec3(0,1,0)),grain(i+vec3(1,1,0)));
 vec4 b=vec4(grain(i+vec3(0,0,1)),grain(i+vec3(1,0,1)),grain(i+vec3(0,1,1)),grain(i+vec3(1,1,1)));
 vec4 c=mix(a,b,f.z);
 vec2 d=mix(c.xz,c.yw,f.x);
 return mix(d.x,d.y,f.y);
}
void main(){
 if(faded())discard;
 ivec3 cell;vec3 hit,entered;vec4 ink;
 if(!march(cell,hit,entered,ink))discard;
 vec3 world=axes*hit+root;
 deepen(world);
 vec4 bake=texelFetch(normals,from+cell,0);
 vec3 face=-entered*sign(ray);
 vec3 soft=bake.xyz*2.-1.;
 vec3 n=normalize(axes*(dot(soft,soft)<.2?face:normalize(soft)+face*.45));
 int which=int(ink.a*255.+.5);
 vec3 c=ink.rgb;
 if(which==5){surface=vec4(c,0.);facing=vec4(.5,.5,1.,.353);return;}
 if(which<255){
  uint dye=uint(paint[which-1]);
  c*=1.6*vec3(dye>>16,(dye>>8)&255u,dye&255u)/255.;
 }else if(mild<1.&&max(c.g,c.b)<.42*c.r&&c.b>.9*c.g){
  // 血を控えめにした時は、肉と切り口の赤だけをくすんだ茶にする。明るさは残し、形は読めるようにする。
  c=mix(c,vec3(1.1,.88,.72)*dot(c,vec3(.5,.3,.2)),.85);
 }
 float gloss=bake.a;
 // 返り血は大きな塊で付き、縁から下へ細く垂れる。1点ずつ散らすと、服と肌の形が読めなくなる。
 if(condition.x*mild>0.){
  vec3 at=vec3(cell)+condition.w*17.;
  float pool=smear(at*vec3(.13,.13,.1)),drip=smear(at*vec3(.42,.42,.045));
  float dry=mix(.2,.62,min(1.,condition.x*mild*1.7))-(pool*.72+drip*.28);
  if(dry>0.){
   c=mix(c,mix(vec3(.2,.03,.025),vec3(.12,.014,.014),smoothstep(0.,.12,dry)),.86);
   gloss=max(gloss,.75);
  }
 }
 if(condition.y<0.){
  // 焼けた体は炭になり、割れ目と縁に灰が残る。元の色は、形が読める分だけ残す。
  float ash=smear(vec3(cell)*.2+condition.w*17.),crack=abs(smear(vec3(cell)*vec3(.34,.34,.22)+condition.w*7.)-.5);
  vec3 coal=mix(vec3(.035,.03,.032),vec3(.3,.28,.27),smoothstep(.62,.8,ash));
  coal=mix(vec3(.11,.045,.025),coal,smoothstep(.0,.07,crack));
  c=mix(c,coal+c*.12,min(1.,-condition.y));
  gloss=0.;
 }else{
  c*=1.-.38*condition.y;
  gloss=max(gloss,.5*condition.y);
 }
 c=mix(c,vec3(.8,.72,.6),max(0.,condition.z)*.4);
 // 主人公の体には印を付け、群れの中でも輪郭を引けるようにする。
 surface=vec4(c,min(1.,layers(world,n,.35)+mine*128./255.));
 // 攻撃を溜めている者は、艶の代わりに溜めの強さを渡し、光を当てる所で輪郭を引く。
 facing=vec4(n*.5+.5,condition.z<0.?mix(.9,.98,-condition.z):gloss);
}
`
