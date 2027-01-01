import { special } from '../../art/tones.ts'
import { rush } from '../sky.ts'

export const span = 1024
// 日影の図は72 m四方。1画素の長さは、ずらして使い回せるよう固定する。
export const mapSide = 768
export const mapMetres = 72
export const mapScale = mapSide / mapMetres
export const tallest = 256
export const lampLimit = 12
// 床板の隙間から光を漏らす灯りの数。
export const leakLimit = 4
// 鼓動のうねりを1 mごとに渡す数。心臓への道の入口は、心臓から約75 m離れている。
export const ringLimit = 80
export const bodyLimit = 8
export const rays = 256
export const ringMetres = 64

export const version = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler3D;
precision highp sampler2D;
// 見下ろす角度は、縦の縮み（projection.w）に入っている。
#define sinB (projection.w/projection.z)
#define cosB sqrt(1.-sinB*sinB)
`
// 画面と日影の投影を同じ式で書く。stage は0が画面、1が日影や天井の図。
export const placing = `
uniform vec4 projection;
uniform vec2 offset;
uniform vec2 slant;
uniform vec3 mapping;
uniform int stage;
vec4 place(vec3 world){
 if(stage>0)return vec4(((world.xy-slant*world.z)*mapping.z-mapping.xy)/${mapSide / 2}.,-world.z/${tallest / 2}.,1.);
 vec2 turned=vec2(dot(world.xy,projection.xy),dot(world.xy,vec2(-projection.y,projection.x)));
 vec2 xy=vec2(turned.x*projection.z,turned.y*projection.w-world.z*projection.z*cosB)+offset;
 return vec4(xy/vec2(${span}.,-${span}.),-(turned.y*cosB+world.z*sinB)/8192.,1.);
}
`
// 光の来る向き。画面を描く時は奥へ向かう視線。
export const travelling = `
vec3 heading(){
 if(stage>0)return -vec3(slant,1.);
 return -vec3(-projection.y*cosB,projection.x*cosB,sinB);
}
`
// 風でしなる長さ。いちばん大きくしなる所（m）を1とし、描き置いた色の不透明度に、光る面（0から）と照らす面（1から）を分けて入れる。
export const supplest = 1 / 3
export const yields = `
float yields(float a){return a<.47?a/.45:(1.-a)*2.;}
`
// 光線の当たった深さを書き込む。
export const deepen = `
void deepen(vec3 world){
 if(stage>0)gl_FragDepth=.5-world.z/${tallest}.;
 else gl_FragDepth=.5-(dot(world.xy,vec2(-projection.y,projection.x))*cosB+world.z*sinB)/16384.;
}
`
// 部屋の手前の壁と天井、主人公を隠す物を切る。光線がどこから中身を見せるかを距離で返す。
export const opening = `
uniform int cutting;
uniform vec3 nearA,nearB,farA,farB,faceA,faceB;
uniform vec3 levels;
float cross_(vec3 plane,vec3 p,vec3 v){
 float d=dot(plane.xy,v.xy),e=plane.z-dot(plane.xy,p.xy);
 if(abs(d)<1e-3)return e>=0.?-1e6:1e6;
 return e/d;
}
// 切り始める距離。部屋の中身ではなく上の空だけを隠す、手前の家を残すのに使う。
float spare;
float opening(vec3 p,vec3 v){
 spare=-1e6;
 if(cutting==0||stage>0)return -1e6;
 float low=(p.z-levels.x)/sinB;
 if(cutting==2)return min(cross_(nearA,p,v),low);
 float roof=(p.z-levels.y)/sinB;
 float room=max(max(cross_(nearA,p,v),cross_(nearB,p,v)),roof);
 float last=min(low,min(cross_(farA,p,v),cross_(farB,p,v)));
 // 家の外にあって家を隠さない物は、切らずに残す。
 float face=max(cross_(faceA,p,v),cross_(faceB,p,v));
 if(face>last)return -1e6;
 if(roof>last)spare=face-.7;
 return min(room,last);
}
`
// 日影と天井。周囲8点の平均で縁を柔らかくし、戸口や窓のそばから奥へ少しずつ暗くする。
export const shading = `
uniform sampler2D sunDepth;
uniform sampler2D skyDepth;
uniform vec4 sunAt;
uniform vec2 skyAt;
uniform int under;
const vec2 ring[8]=vec2[8](vec2(.35,.1),vec2(-.2,.45),vec2(-.7,-.2),vec2(.15,-.8),vec2(1.05,.55),vec2(-.6,1.1),vec2(-1.35,-.55),vec2(.75,-1.3));
vec2 sampleLayer(vec2 d,vec2 at,vec2 up,float bias,float level){
 return vec2(
  texture(sunDepth,at+d*.2/${mapMetres}.).r+bias/${tallest}.<level?1.:0.,
  texture(skyDepth,up+d*1.25/${mapMetres}.).r+.55/${tallest}.<level?1.:0.);
}
float layers(vec3 world,vec3 normal,float bias){
 if(under>0)return 128./255.;
 vec3 p=world+normal*.06;
 float level=.5-p.z/${tallest}.;
 vec2 at=((p.xy-sunAt.zw*p.z)*${mapScale}-sunAt.xy)/${mapSide}.+.5;
 vec2 up=(p.xy*${mapScale}-skyAt)/${mapSide}.+.5;
 // 4点ずつなら添字を固定できる。8点を一度に展開すると、環境によって丸めが変わり、影の境で隣の画素を拾う。
 vec2 total=vec2(0.);
 for(int i=0;i<2;i++){
  total+=sampleLayer(i==0?ring[0]:ring[4],at,up,bias,level);
  total+=sampleLayer(i==0?ring[1]:ring[5],at,up,bias,level);
  total+=sampleLayer(i==0?ring[2]:ring[6],at,up,bias,level);
  total+=sampleLayer(i==0?ring[3]:ring[7],at,up,bias,level);
 }
 float shade=total.x,cover=total.y;
 return (1.+floor(shade*7./8.+.5)+8.*floor(cover*15./8.+.5))/255.;
}
`
export const screen =
  version + `void main(){gl_Position=vec4(vec2(gl_VertexID%2,gl_VertexID/2)*4.-1.,0.,1.);}`
export const bayer = `const float bayer[16]=float[16](.5,8.5,2.5,10.5,12.5,4.5,14.5,6.5,3.5,11.5,1.5,9.5,15.5,7.5,13.5,5.5);
`
// sky.ts の surge と同じ計算。
export const surge = `float flare(float s,float tail){return s<0.?0.:min(1.,s/${rush.rise})*exp(-s/tail);}
float surge(float t,float tail){float s=mod(t-${rush.first},${rush.long.toFixed(5)});return max(flare(s,tail),.6*flare(s-${rush.gap},tail));}
`
export const lit = { first: special.pane, vein: [special.ember, special.spark] } as const
