import { mat } from './palette'
import { H, W } from './pixels'
import { soot } from './volume'

// 視錐台を二の累乗に広げ、遠い辺で三角形を切り直しても不動の面がずれないようにする。
export const span = 1024
// 日影と天井の深度図。一辺96 m、高さは視点の標高から下8 m、上56 mまで。
export const shadowSide = 1024
export const shadowMetres = 96
export const lampLimit = 12
export const rays = 256

const version = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler3D;
precision highp sampler2DArray;
`

// 画面、日影、天井の三つの投影を同じ式で書く。
const placing = `
uniform vec4 projection;
uniform vec2 offset;
uniform vec3 slant;
uniform vec3 center;
uniform int stage;
vec3 shade3(vec3 world){
 float z=world.z-center.z;
 return vec3((world.xy-center.xy-slant.xy*z)/${shadowMetres}.+.5,1.-(z+8.)/64.);
}
vec4 place(vec3 world){
 if(stage>0)return vec4(shade3(world)*2.-1.,1.);
 vec2 turned=vec2(dot(world.xy,projection.xy),dot(world.xy,vec2(-projection.y,projection.x)));
 vec2 xy=vec2(turned.x*projection.z,turned.y*projection.w-world.z*projection.z*.819152)+offset;
 float near=turned.y*.819152+world.z*.573576;
 return vec4(xy/vec2(${span}.,-${span}.),-near/8192.,1.);
}
`
// 光の来る向き。段階0では画面の奥へ向かう視線。
const travelling = `
vec3 heading(){
 if(stage==1)return -vec3(slant.xy,1.);
 if(stage==2)return vec3(0.,0.,-1.);
 return -vec3(-projection.y*.819152,projection.x*.819152,.573576);
}
`
export const quadVertex =
  version +
  `
layout(location=0) in vec3 origin;
layout(location=1) in vec4 info;
${placing}
out vec3 rel;
out vec3 world;
out vec2 texcoord;
flat out float material;
flat out vec3 tint;
void main(){
 world=origin;
 rel=origin-center;
 gl_Position=place(origin);
 texcoord=info.zw;
 material=info.x;
 if(info.x==${mat.meadow}.||info.x==${mat.water}.||info.x==${mat.scree}.||info.x==${mat.mud}.||info.x==${mat.ash}.)texcoord=origin.xy/8.;
 uint c=uint(info.y);
 tint=vec3(c>>16,(c>>8)&255u,c&255u)/255.;
}
`
const texel = `
in vec2 texcoord;
flat in float material;
uniform sampler2DArray tiles;
vec4 texel(vec2 uv){return texture(tiles,vec3(fract(uv),material));}
`
export const quadShadow =
  version +
  texel +
  `void main(){if(texel(texcoord).a<.5||material==${mat.wick}.||material==${mat.flame}.||material==${mat.glow}.||material==${mat.ring}.||material==${mat.warning}.||material==${mat.blood}.)discard;}`

// 不動の面と動く物で同じ日影と天井を参照する。天井は周囲8点から取り、
// 戸口や窓のそばでは、部屋の奥へ向かって少しずつ暗くなる。
const shading = `
uniform vec3 slant;
uniform vec3 center;
uniform sampler2D sunDepth;
uniform sampler2D skyDepth;
const vec2 ring[8]=vec2[8](vec2(.35,.1),vec2(-.2,.45),vec2(-.7,-.2),vec2(.15,-.8),vec2(1.05,.55),vec2(-.6,1.1),vec2(-1.35,-.55),vec2(.75,-1.3));
float layers(vec3 world,vec3 normal,float bias){
 vec3 p=world+normal*.06;
 float z=p.z-center.z;
 float level=1.-(z+8.)/64.;
 vec2 at=(p.xy-center.xy-slant.xy*z)/${shadowMetres}.+.5;
 float shade=texture(sunDepth,at).r+bias/64.<level?1.:0.;
 vec2 up=(p.xy-center.xy)/${shadowMetres}.+.5;
 float cover=0.;
 for(int i=0;i<8;i++)cover+=texture(skyDepth,up+ring[i]*1.25/${shadowMetres}.).r+.55/64.<level?1.:0.;
 return (1.+shade+2.*floor(cover*15./8.+.5))/255.;
}
`

export const quadColor = (wet: boolean) =>
  version +
  (wet ? '#define WATER\n' : '') +
  texel +
  shading +
  `
in vec3 rel;
in vec3 world;
flat in vec3 tint;
uniform float waterTime;
uniform vec4 projection;
layout(location=0) out vec4 surface;
layout(location=1) out vec4 facing;
float luma(vec4 c){return dot(c.rgb,vec3(.3,.5,.2));}
void main(){
 vec2 uv=texcoord;
 vec3 side=dFdx(rel),down=dFdy(rel);
 vec3 toward=vec3(-projection.y*.819152,projection.x*.819152,.573576);
 vec3 n=normalize(cross(side,down));
 if(dot(n,toward)<0.)n=-n;
 #ifdef WATER
 uv.x+=waterTime;
 #endif
 if(material==${mat.outcrop}.){
  vec3 a=abs(n);
  uv=(a.z>max(a.x,a.y)?world.xy:vec2(a.x>a.y?world.y:world.x,world.z))/8.;
 }
 // 8 m角の模様に、斜めに広がる湿りと踏み跡を重ねる。どちらも世界の1/16 mに固定。
 float patchy=0.;
 bool earth=material==${mat.meadow}.||material==${mat.mud}.||material==${mat.ash}.;
 if(earth){
  vec2 grain=floor(uv*128.);
  vec4 land=texel((floor(mat2(.215,-.097,.121,.149)*grain)+.5)/128.);
  patchy=land.a*2.-1.5;
  uv=(grain+floor(vec2(patchy*39.,(land.g-.5)*18.))+.5)/128.;
 }
 vec4 tile=texel(uv);
 if(tile.a==0.)discard;
 float gloss=.06;
 if(earth){
  // 低い所ほど水を含んで暗い。艶は泥の水気だけに残し、乾いた土には灯りの照り返しを作らない。
  tile.rgb*=1.+patchy*vec3(.5,.42,.34);
  gloss=material==${mat.mud}.?clamp(.12-patchy*.6,.03,.55):.03;
  tile.a=1.;
 }
 vec3 c=tile.rgb*tint;
 if(material==${mat.outcrop}.){
  float ore=tile.a+abs(texcoord.x)*.31;
  if(ore>1.){
   vec3 pigment=texcoord.x>0.?vec3(.23,.45,.37):vec3(.62,.44,.2);
   c=mix(c,pigment*tile.rgb,ore>1.07?1.:.67);
   gloss=.6;
  }
  tile.a=1.;
 }
 if(material==${mat.wick}.||material==${mat.flame}.||material==${mat.glow}.||material==${mat.ring}.||material==${mat.warning}.){
  surface=vec4(c,0.);
  // 炎の面だけは、視界の外でも遠くから見える印を付ける。
  facing=vec4(.5,.5,1.,material==${mat.ring}.||material==${mat.warning}.?0.:.25);
  return;
 }
 float grey=dot(c,vec3(.3,.5,.2));
 c=mix(grey*vec3(${soot.cast.join(',')}),c,${soot.keep})*${soot.dim};
 bool leafy=material==${mat.leaf}.||material==${mat.fringe}.||material==${mat.grass}.;
 if(leafy)n=vec3(0.,0.,1.);
 #ifdef WATER
 float row=floor(dot(vec2(-projection.y,projection.x),world.xy)*6.);
 float swell=sin(row*2.72+waterTime*32.)+.47*sin(row*1.1+waterTime*17.+floor(world.x*3.));
 n=normalize(vec3(.12*swell*projection.xy+vec2(.05*sin(world.x*5.+waterTime*20.)),1.));
 gloss=1.;
 #else
 if(!leafy&&material!=0.&&!earth){
  // 模様の明暗を浅い凹凸として読み、目地や木目の縁にも灯りを当てる。
  vec2 e=vec2(1./128.,0.);
  float dx=luma(texel(uv+e.xy))-luma(texel(uv-e.xy)),dy=luma(texel(uv+e.yx))-luma(texel(uv-e.yx));
  vec2 du=dFdx(texcoord),dv=dFdy(texcoord);
  float det=du.x*dv.y-du.y*dv.x;
  if(abs(det)>1e-9){
   vec3 t=(side*dv.y-down*du.y)*sign(det),b=(down*du.x-side*dv.x)*sign(det);
   n=normalize(n-.9*(dx*normalize(t)+dy*normalize(b)));
  }
 }
 if(material==${mat.stone}.||material==${mat.tile}.)gloss=.2;
 if(material==${mat.blood}.)gloss=.9;
 #endif
 float bias=.35;
 if(material==${mat.outcrop}.||material==${mat.grass}.)bias=.8;
 surface=vec4(c,layers(world,n,bias));
 facing=vec4(n*.5+.5,gloss);
}
`

export const volumeVertex =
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
// 断面を一画素ずつ進む。最初に当たった画素の位置から、深度と影を求める。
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
const float bayer[16]=float[16](.5,8.5,2.5,10.5,12.5,4.5,14.5,6.5,3.5,11.5,1.5,9.5,15.5,7.5,13.5,5.5);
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
 for(int i=0;i<160;i++){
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
export const volumeShadow =
  version +
  march +
  `
uniform vec3 center;
void main(){
 ivec3 cell;vec3 hit,entered;vec4 ink;
 if(fade<.5||!march(cell,hit,entered,ink))discard;
 gl_FragDepth=1.-((axes*hit+root).z-center.z+8.)/64.;
}
`
export const volumeColor =
  version +
  march +
  shading +
  `
uniform sampler3D normals;
uniform vec4 projection;
uniform bool silhouette;
uniform vec3 ghost;
layout(location=0) out vec4 surface;
layout(location=1) out vec4 facing;
float grain(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
void main(){
 if(faded())discard;
 ivec3 cell;vec3 hit,entered;vec4 ink;
 if(!march(cell,hit,entered,ink))discard;
 vec3 world=axes*hit+root;
 gl_FragDepth=.5-(dot(world.xy,vec2(-projection.y,projection.x))*.819152+world.z*.573576)/16384.;
 if(silhouette){
  if(mod(gl_FragCoord.x+gl_FragCoord.y,2.)<1.)discard;
  surface=vec4(ghost,0.);
  facing=vec4(.5,.5,1.,1.);
  return;
 }
 vec4 bake=texelFetch(normals,from+cell,0);
 vec3 face=-entered*sign(ray);
 vec3 soft=bake.xyz*2.-1.;
 vec3 n=normalize(axes*(dot(soft,soft)<.2?face:normalize(soft)+face*.45));
 int which=int(ink.a*255.+.5);
 vec3 c=ink.rgb;
 if(which<255){
  uint dye=uint(paint[which-1]);
  c*=1.6*vec3(dye>>16,(dye>>8)&255u,dye&255u)/255.;
 }
 float gloss=bake.a;
 // 返り血は塊で付き、足元の泥は低いほど厚い。
 vec3 grid=floor(vec3(cell)*.34)+condition.w;
 float stain=grain(grid)*.65+grain(vec3(cell)+condition.w)*.35;
 if(stain<condition.x){c=mix(c,vec3(.19,.025,.02),.86);gloss=max(gloss,.75);}
 c*=1.-.38*condition.y;
 gloss=max(gloss,.5*condition.y);
 c=mix(c,vec3(.8,.72,.6),condition.z*.4);
 surface=vec4(c,layers(world,n,.35));
 facing=vec4(n*.5+.5,gloss);
}
`

export const screen =
  version + `void main(){gl_Position=vec4(vec2(gl_VertexID%2,gl_VertexID/2)*4.-1.,0.,1.);}`

// 不動の面を余白付きの画像から写す。
export const copy =
  version +
  `
uniform sampler2D albedo,bearing,depth;
uniform ivec2 origin;
layout(location=0) out vec4 surface;
layout(location=1) out vec4 facing;
void main(){
 ivec2 at=ivec2(gl_FragCoord.xy)+origin;
 surface=texelFetch(albedo,at,0);
 facing=texelFetch(bearing,at,0);
 gl_FragDepth=texelFetch(depth,at,0).r;
}
`

// 視界と灯り。表示だけに使い、敵の判定へは戻さない。
const seeing = `
uniform sampler2D reach;
uniform sampler2D memory;
uniform vec4 eye;
uniform vec4 gaze;
uniform vec4 chart;
float wall(int row,vec2 d,out float axis){
 bool alongX=abs(d.x)>=abs(d.y);
 axis=alongX?d.x:d.y;
 float slope=(alongX?d.y:d.x)/max(.0001,abs(axis));
 int face=(alongX?0:2)+(axis<0.?1:0);
 float s=(slope+1.)*${rays / 2}.;
 int bin=clamp(int(s),0,${rays - 1});
 axis=abs(axis);
 return texelFetch(reach,ivec2(face*${rays}+bin,row),0).r;
}
// 近くの足元は背後でも分かる。高い屋根は手前の壁に隠れない。
// 視野の縁は土の粒で崩し、灯りを向けたような直線にしない。
float seen(vec3 p){
 vec2 d=p.xy-eye.xy;
 float r=max(length(d),.001);
 float rag=fract(sin(dot(floor(p.xy*5.),vec2(12.9898,78.233)))*43758.5453)-.5;
 float cone=smoothstep(gaze.z-.2,gaze.z+.08,dot(d/r,gaze.xy)+rag*.07);
 cone=max(cone,smoothstep(2.5,1.2,r)*mix(.72,1.,smoothstep(1.3,.2,r)));
 float axis;
 float stop=wall(${lampLimit},d,axis);
 float open=max(smoothstep(.42,.24,axis-stop),smoothstep(.95,.6,r));
 if(p.z>eye.z+2.35)open=max(open,eye.w);
 return cone*open*smoothstep(gaze.w,gaze.w*.82,r);
}
// 火は、向いていない側でも、視界の倍の先でも見える。壁の向こうの火は見えない。
float shines(vec3 p){
 vec2 d=p.xy-eye.xy;
 float r=max(length(d),.001),axis;
 float stop=wall(${lampLimit},d,axis);
 return smoothstep(.42,.24,axis-stop)*smoothstep(gaze.w*2.4,gaze.w*1.4,r);
}
// 室内を知らない家でも、外から見た屋根は覚えている。
float known(vec3 p,float open){
 vec2 m=texture(memory,(p.xy-chart.xy)/chart.z).rg;
 return max(m.r,m.g*open*smoothstep(1.9,2.3,p.z-eye.z));
}
`
const lamping = `
uniform vec4 lamps[${lampLimit}];
uniform vec4 hues[${lampLimit}];
uniform int lampCount;
float beam(int i,vec3 d){
 float r=hues[i].w;
 float fall=1.-dot(d,d)/(r*r);
 if(fall<=0.)return 0.;
 float axis;
 float stop=wall(i,d.xy,axis);
 return fall*fall*lamps[i].w*smoothstep(.12,.02,axis-stop);
}
`
export const light =
  version +
  `
uniform sampler2D albedo,bearing,depth,moving;
uniform vec2 offset;
uniform vec4 projection;
uniform vec3 slant;
uniform vec3 center;
uniform vec3 sunColor;
uniform vec3 skyColor;
uniform vec3 fogColor;
uniform vec4 night;
uniform float fog;
uniform vec2 clouds;
${seeing}
${lamping}
out vec4 outputColor;
void main(){
 ivec2 at=ivec2(gl_FragCoord.xy);
 vec4 tile=texelFetch(albedo,at,0);
 float z=(.5-texelFetch(depth,at,0).r)*16384.;
 vec2 q=(gl_FragCoord.xy*vec2(1.,-1.)+vec2(-${W / 2}.,${H / 2}.)-offset)/projection.z;
 // 画面の縦位置と奥行きから、回した面での位置と高さを解く。
 float v=q.y*.573576+z*.819152,h=z*.573576-q.y*.819152;
 vec3 p=vec3(projection.x*q.x-projection.y*v,projection.y*q.x+projection.x*v,h);
 vec4 b=texelFetch(bearing,at,0);
 int flags=int(tile.a*255.+.5);
 if(flags==0){
  outputColor=vec4(tile.rgb*(b.a>.5?1.:b.a>.1?max(seen(p),.8*shines(p)):seen(p)),1.);
  return;
 }
 float shade=float((flags-1)&1),cover=float((flags-1)>>1)/15.;
 vec3 n=normalize(b.xyz*2.-1.);
 float view=seen(p);
 vec3 toEye=vec3(-projection.y*.819152,projection.x*.819152,.573576);
 float level=1.-(p.z-center.z+8.)/64.;
 vec2 spot=(p.xy-center.xy-slant.xy*(p.z-center.z))/${shadowMetres}.+.5;
 vec2 near=(spot-.5)*4.+.5;
 // 中央の外は描いていない。縁に掛かった影を外まで引き伸ばさない。
 float walk=all(lessThan(abs(near-.5),vec2(.498)))&&texture(moving,near).r+.2/64.<level?1.:0.;
 vec3 sunDir=normalize(vec3(slant.xy,1.));
 float day=max(0.,dot(n,sunDir))*(1.-max(shade,walk));
 if(clouds.y>0.){
  vec2 w=p.xy*vec2(.19,.13)-clouds.x*vec2(10.,4.);
  day*=1.-.9*clouds.y*smoothstep(-.8,.84,sin(w.x+sin(w.y))+cos(w.y*1.7)+.32*cos(2.2*w.x-w.y));
 }
 float open=1.-cover;
 float dim=mix(night.w,1.,open*open);
 vec3 lit=sunColor*day+skyColor*dim*(.62+.38*n.z)*(1.-.35*walk);
 vec3 spark=sunColor*day*b.a*.5*step(.93,dot(n,normalize(sunDir+toEye)));
 float r=distance(p.xy,eye.xy);
 // 灯りのない夜は、慣れた目で足元の数mだけが分かる。昼の屋内は窓の明かりで部屋の奥まで分かる。
 float noon=min(1.,skyColor.g*1.9);
 lit+=mix(night.rgb,max(night.rgb,vec3(.64,.68,.8)),cover)*smoothstep(8.+5.*noon,3.,r)*(.6+.4*n.z);
 for(int i=0;i<lampCount;i++){
  vec3 d=lamps[i].xyz-p;
  float power=beam(i,-d);
  if(power<=0.)continue;
  vec3 dir=normalize(d+vec3(0.,0.,.35));
  // 軒下の灯りは、その屋根の上へ抜けない。
  power*=1.-smoothstep(.7,1.5,-d.z)*step(.3,n.z);
  lit+=hues[i].rgb*power*(.22+.95*max(0.,dot(n,dir)));
  spark+=hues[i].rgb*power*b.a*1.3*smoothstep(mix(.7,.93,b.a),1.,dot(n,normalize(dir+toEye)));
 }
 vec3 c=tile.rgb*lit+spark;
 float air=1.-exp(-r*fog);
 c=mix(c,fogColor*mix(.25,1.,open),air);
 // 視界の外では、一度見た地形だけを冷たく暗い輪郭で残す。
 float grey=dot(tile.rgb,vec3(.35,.5,.15));
 float familiar=known(p,open);
 vec3 past=grey*mix(vec3(.36,.4,.46),vec3(.43,.42,.41),noon)*(.3+.7*max(n.z,.3+.35*max(0.,-n.x+n.y)))*(.08+.92*familiar)*(.58+2.1*skyColor.g*open);
 // 昼の屋外では、まだ見ていない先も黒い穴にせず、煤の靄に沈める。
 past+=eye.w*fogColor*(.36+.6*grey*open)*mix(.5,1.,open)*(1.-familiar);
 outputColor=vec4(mix(past,c,view),1.);
}
`
// 炎、煙、雨。奥から順に重ね、視界の外では描かない。
export const airColor =
  version +
  texel +
  `
in vec3 rel;
in vec3 world;
flat in vec3 tint;
uniform vec3 skyColor;
uniform vec3 night;
${seeing}
${lamping}
layout(location=0) out vec4 outputColor;
void main(){
 vec4 tile=texel(texcoord);
 if(tile.a==0.)discard;
 vec3 c=tile.rgb*tint;
 float view=seen(world);
 if(material==${mat.beastShadow}.){outputColor=vec4(.01,.01,.015,.5)*tile.a*view;return;}
 if(material==${mat.wick}.||material==${mat.flame}.||material==${mat.glow}.)view=max(view,.8*shines(world));
 else if(material!=${mat.ring}.&&material!=${mat.warning}.){
  vec3 lit=skyColor*1.1+night*.8;
  for(int i=0;i<lampCount;i++)lit+=hues[i].rgb*beam(i,world-lamps[i].xyz)*.8;
  c*=lit;
 }
 outputColor=vec4(c,1.)*tile.a*view;
}
`
// 仕上げ。色数を落として隣の段と市松に混ぜ、体の傷みと幻を画面に重ねる。
export const finish =
  version +
  `
uniform sampler2D picture;
uniform sampler2D previous;
uniform vec4 mood;
uniform vec4 pulse;
uniform float blend;
uniform ivec2 origin;
out vec4 outputColor;
const float bayer[16]=float[16](.5,8.5,2.5,10.5,12.5,4.5,14.5,6.5,3.5,11.5,1.5,9.5,15.5,7.5,13.5,5.5);
float grain(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){
 ivec2 at=ivec2(gl_FragCoord.xy);
 vec2 uv=gl_FragCoord.xy/vec2(${W}.,${H}.);
 vec2 from=uv-.5;
 ivec2 look=at;
 // 疲れと暗闇が続くと、画面の端から像がゆがむ。
 if(mood.w>0.){
  float wave=sin(uv.y*31.+pulse.w*1.7)*sin(uv.y*7.-pulse.w);
  look.x=clamp(look.x+int(wave*mood.w*5.*smoothstep(.12,.5,length(from))),0,${W - 1});
 }
 vec3 c=texelFetch(picture,look,0).rgb;
 float grey=dot(c,vec3(.3,.55,.15));
 c=mix(vec3(grey),c,mood.y);
 c=pow(max(c,0.),vec3(1.04,1.05,1.02))*mood.x;
 float edge=smoothstep(.34,.78,length(from*vec2(1.,.92)));
 c*=1.-.58*edge;
 c=mix(c,vec3(.2,.012,.01),mood.z*smoothstep(.2,.72,length(from))*pulse.x);
 // 冷えは縁から色と明るさを奪う。白い靄で夜の闇を薄めない。
 c=mix(c,vec3(.5,.62,.8)*grey*.55,pulse.y*smoothstep(.22,.7,length(from)+.12*grain(floor(gl_FragCoord.xy/3.))));
 // 網点とざらつきは地面に留め、歩いても画面の上を流さない。
 ivec2 spot=(at+origin)&255;
 c+=(grain(vec2(spot)+floor(pulse.w*12.)*pulse.z)-.5)*.018;
 ivec2 q=spot&3;
 c=floor(max(c,0.)*40.+bayer[q.x+4*q.y]/16.)/40.;
 // 倍率を変える間だけ、前の画面を市松に溶かす。
 if(blend>0.&&bayer[q.x+4*q.y]/16.<blend)c=texelFetch(previous,at,0).rgb;
 outputColor=vec4(c,1.);
}
`
