import { special, steps } from '../../art/tones.ts'
import {
  bayer,
  deepen,
  opening,
  placing,
  shading,
  supplest,
  travelling,
  version,
} from './common.ts'

// 建物と小物の断面。塊の表は部品ごとに一度だけ送り、置き方だけを毎回渡す。
export const brickVertex =
  version +
  `
layout(location=0) in vec3 corner;
layout(location=1) in vec3 low;
layout(location=2) in vec3 size;
layout(location=3) in vec3 seat;
uniform mat3 axes;
uniform vec3 root;
${placing}
out vec3 local;
flat out vec3 start;
flat out ivec3 from;
flat out ivec3 dims;
void main(){
 local=corner*size;
 start=low;
 from=ivec3(seat);
 dims=ivec3(size);
 gl_Position=place(axes*(low+local)+root);
}
`
// 空の升に入れた距離の分だけ、升の境へ一度に進む。
const march = `
uniform sampler3D bricks;
uniform mat3 axes;
uniform vec3 root;
uniform vec3 ray;
in vec3 local;
flat in vec3 start;
flat in ivec3 from;
flat in ivec3 dims;
bool sliced;
bool march(out ivec3 cell,out vec3 hit,out vec3 entered,out vec4 ink){
 vec3 size=vec3(dims);
 vec3 dir=mix(ray,vec3(1e-6),lessThan(abs(ray),vec3(1e-6)));
 vec3 inv=1./dir;
 vec3 a=-local*inv,b=(size-local)*inv;
 vec3 lo=min(a,b),hi=max(a,b);
 float t=max(max(lo.x,lo.y),lo.z),end=min(min(hi.x,hi.y),hi.z);
 entered=vec3(lo.x==t,lo.y==t,lo.z==t);
 float open=opening(axes*(start+local)+root,heading());
 sliced=open>t&&t>spare;
 if(sliced){t=open;if(t>=end-1e-4)return false;}
 cell=clamp(ivec3(floor(local+dir*(t+1e-5))),ivec3(0),dims-1);
 bvec3 up=greaterThan(dir,vec3(0.));
 for(int i=0;i<64;i++){
  ink=texelFetch(bricks,from+cell,0);
  if(ink.r>0.){hit=local+dir*t;return true;}
  sliced=false;
  int reach=int(ink.g*255.+.5);
  ivec3 first=cell-reach+1,last=cell+reach-1;
  vec3 edge=(mix(vec3(first),vec3(last+1),up)-local)*inv;
  t=min(min(edge.x,edge.y),edge.z);
  cell=clamp(ivec3(floor(local+dir*t)),first,last);
  if(edge.x==t){cell.x=up.x?last.x+1:first.x-1;entered=vec3(1.,0.,0.);}
  else if(edge.y==t){cell.y=up.y?last.y+1:first.y-1;entered=vec3(0.,1.,0.);}
  else{cell.z=up.z?last.z+1:first.z-1;entered=vec3(0.,0.,1.);}
  if(any(lessThan(cell,ivec3(0)))||any(greaterThanEqual(cell,dims)))return false;
 }
 return false;
}
`
export const brickShadow =
  version +
  placing +
  travelling +
  deepen +
  opening +
  march +
  `
void main(){
 ivec3 cell;vec3 hit,entered;vec4 ink;
 if(!march(cell,hit,entered,ink))discard;
 deepen(axes*(start+hit)+root);
}
`
// moving を付けた方は、動く物として日影もその場で求める。
export const brickColor = (moving: boolean) =>
  version +
  placing +
  travelling +
  deepen +
  opening +
  march +
  (moving ? shading : '') +
  `
uniform sampler2D swatch;
uniform int row;
uniform float ghost;
${
  moving
    ? `uniform vec3 hole;uniform vec4 front;\n${bayer}`
    : `// しなり始める高さ、1 mにつき動く長さ（吊った物は負）、吊った物の下の端と、しなる色の帯。
uniform vec3 limber;
uniform uint supple;
float give(vec3 world,int which){
 if(limber.y==0.||((supple>>uint((which-1)/${steps}))&1u)==0u||(limber.y<0.&&world.z<limber.z))return 0.;
 return clamp((world.z-limber.x)*limber.y/${supplest},0.,1.);
}`
}
layout(location=0) out vec4 surface;
layout(location=1) out vec4 facing;
void main(){
 ivec3 cell;vec3 hit,entered;vec4 ink;
 if(!march(cell,hit,entered,ink))discard;
 vec3 world=axes*(start+hit)+root;
 ${
   moving
     ? `// 主人公の手前にある戸板などを、背景と同じ丸さで抜く。
 if(hole.z>0.&&world.z>front.w&&dot(world.xy,front.xy)>front.z){
  vec2 d=(gl_FragCoord.xy-hole.xy)*vec2(1.,.86);
  ivec2 q=ivec2(gl_FragCoord.xy)&3;
  if(length(d)+(bayer[q.x+4*q.y]/16.-.5)*hole.z*.4<hole.z)discard;
 }`
     : ''
 }
 deepen(world);
 int which=int(ink.r*255.+.5);
 if(sliced){
  // 切り口は暗く塗り、どこで切ったかを読めるようにする。
  vec4 c=texelFetch(swatch,ivec2(which,row),0);
  surface=vec4(mix(vec3(.05,.043,.075),c.rgb,.16),${moving ? 'layers(world,vec3(0.,0.,1.),.7)' : '1.'});
  facing=vec4(.5,.5,1.,0.);
  return;
 }
 vec4 c=texelFetch(swatch,ivec2(which,row),0);
 if(c.a>.99){
  surface=vec4(c.rgb,${moving ? '0.' : '.45*give(world,which)'});
  facing=vec4(.5,.5,1.,which>=${special.ember}&&which<=${special.spark}?.35:.25);
  return;
 }
 vec3 face=-entered*sign(ray);
 int way=int(ink.g*255.+.5);
 vec3 n=face;
 if(way>0){
  vec2 q=vec2(way&15,way>>4)/7.5-1.;
  vec3 v=vec3(q,1.-abs(q.x)-abs(q.y));
  if(v.z<0.)v.xy=(1.-abs(v.yx))*vec2(v.x<0.?-1.:1.,v.y<0.?-1.:1.);
  n=normalize(v)+face*.12;
 }
 n=normalize(axes*n);
 surface=vec4(c.rgb,${moving ? 'layers(world+n*.32,n,.7+1.1*step(.2,n.z)*step(n.z,.78))' : '1.-.5*give(world,which)'});
 facing=vec4(n*.5+.5,c.a);
}
`
