import { bayer, deepen, opening, placing, shading, travelling, version } from './common.ts'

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
  travelling +
  opening +
  march +
  shading +
  `
uniform sampler3D normals;
uniform float beat;
uniform float mild;
layout(location=0) out vec4 surface;
layout(location=1) out vec4 facing;
float grain(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
void main(){
 if(faded())discard;
 ivec3 cell;vec3 hit,entered;vec4 ink;
 if(!march(cell,hit,entered,ink))discard;
 vec3 world=axes*hit+root;
 if(opening(world,heading())>0.)discard;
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
 }
 float gloss=bake.a;
 // 返り血は塊で付き、足元の泥は低いほど厚い。
 vec3 grid=floor(vec3(cell)*.34)+condition.w;
 float stain=grain(grid)*.65+grain(vec3(cell)+condition.w)*.35;
 if(stain<condition.x*mild){c=mix(c,vec3(.19,.025,.02),.86);gloss=max(gloss,.75);}
 c*=1.-.38*condition.y;
 gloss=max(gloss,.5*condition.y);
 c=mix(c,vec3(.8,.72,.6),condition.z*.4);
 surface=vec4(c,layers(world,n,.35));
 facing=vec4(n*.5+.5,gloss);
}
`
