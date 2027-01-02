import { H, W } from '../screen.ts'
import {
  bayer,
  lampLimit,
  mapScale,
  mapSide,
  ringLimit,
  tallest,
  version,
  yields,
} from './common.ts'
import { lamping, locate, seeing } from './light.ts'

// 不動の面を余白付きの画像から写す。主人公を隠す物は、体の周りだけ抜く。
export const copy =
  version +
  `
uniform sampler2D albedo,bearing,depth,shade;
uniform sampler2D bareAlbedo,bareBearing,bareDepth,bareShade;
uniform ivec2 origin;
uniform ivec2 bareFrom;
// 鼓動でうねる中心と縮尺、1 mごとの持ち上がり（画素）。
uniform vec3 pit;
uniform float rings[${ringLimit}];
uniform vec3 hole;
uniform float keep;
// 風と、踏み分けた跡。画面の画素から地面の位置を求める原点と、右と奥へ1画素進んだ時の動き。
uniform sampler2D breeze;
uniform vec2 rooted;
uniform vec2 quiver;
uniform mat2 across;
// 世界の向きから、画面の画素への変換。
uniform mat2 pushed;
uniform float seconds;
uniform int windy;
layout(location=0) out vec4 surface;
layout(location=1) out vec4 facing;
${bayer}
${yields}
// 今ここに見えるべき画素を、風上へたどって探す。描き直さず、描き置いた画素をずらして写す。
ivec2 swayed(ivec2 at,out float sheen){
 vec2 g=rooted+across*gl_FragCoord.xy;
 vec4 f=texture(breeze,g);
 vec2 push=(f.xy*255.-128.)/100.;
 // 葉先の細かな震え。
 push+=vec2(.9,.4)*f.z*.3*sin(dot(quiver+across*gl_FragCoord.xy,vec2(1130.,790.))+seconds*7.);
 sheen=f.z;
 vec2 d=pushed*push;
 float far=length(d);
 if(far<.5)return at;
 vec2 way=d/far;
 int most=min(int(far+.5),9);
 ivec2 best=at;
 float near=2.;
 for(int i=0;i<=most;i++){
  ivec2 from=at-ivec2(floor(way*float(i)+.5));
  if(int(yields(texelFetch(albedo,from,0).a)*far+.5)!=i)continue;
  float z=texelFetch(depth,from,0).r;
  if(z<near){near=z;best=from;}
 }
 if(near<2.)return best;
 // しなって空いた所には、後ろの景色を見せる。
 float own=texelFetch(depth,at,0).r;
 for(int i=1;i<=most;i++){
  ivec2 from=at+ivec2(floor(way*float(i)+.5));
  if(yields(texelFetch(albedo,from,0).a)*far<.5||texelFetch(depth,from,0).r>own)return from;
 }
 return at;
}
void main(){
 ivec2 lift=ivec2(0);
 if(pit.z>0.){
  vec2 d=(gl_FragCoord.xy-pit.xy)*vec2(1.,1./.573576);
  float far=max(length(d),1.),r=min(far/pit.z,${ringLimit - 1}.);
  int i=int(r);
  float up=mix(rings[i],rings[min(i+1,${ringLimit - 1})],fract(r));
  lift=ivec2(floor(vec2(d.x/far*.6,1.)*up+.5));
 }
 // 写す元をずらすと床の奥行きも一緒にずれ、立っている者の足が隠れる。床の傾きの分を戻す。
 float back=pit.z>0.?float(lift.y)/pit.z*1.428148/16384.:0.;
 ivec2 at=ivec2(gl_FragCoord.xy)+origin;
 if(hole.z>0.){
  vec2 d=(gl_FragCoord.xy-hole.xy)*vec2(1.,.86);
  ivec2 q=at&3;
  float dotAt=bayer[q.x+4*q.y]/16.;
  if(dotAt>=keep && length(d)+(dotAt-.5)*hole.z*.4<hole.z){
   ivec2 to=ivec2(gl_FragCoord.xy)-bareFrom-lift;
   surface=vec4(texelFetch(bareAlbedo,to,0).rgb,texelFetch(bareShade,to,0).r);
   facing=texelFetch(bareBearing,to,0);
   gl_FragDepth=texelFetch(bareDepth,to,0).r-back;
   return;
  }
 }
 at-=lift;
 float sheen=0.;
 if(windy>0)at=swayed(at,sheen);
 vec4 c=texelFetch(albedo,at,0);
 // 風の波が渡る所は、葉の裏が返って少し明るい。
 if(sheen>0.&&c.a>=.47&&c.a<.999)c.rgb*=1.+.34*(sheen-.3)*min(1.,(1.-c.a)*8.);
 surface=vec4(c.rgb,texelFetch(shade,at,0).r);
 facing=texelFetch(bearing,at,0);
 gl_FragDepth=texelFetch(depth,at,0).r-back;
}
`
// 数コマに一度だけ描いた、風に揺れる物を重ねる。主人公の手前に来た所は、背景と同じ丸さで抜く。
export const overlay =
  version +
  locate +
  `
uniform sampler2D albedo,bearing,depth;
uniform ivec2 origin;
uniform vec3 hole;
uniform vec4 ahead;
layout(location=0) out vec4 surface;
layout(location=1) out vec4 facing;
${bayer}
void main(){
 ivec2 at=ivec2(gl_FragCoord.xy)+origin;
 float deep=texelFetch(depth,at,0).r;
 if(deep==1.)discard;
 vec2 d=(gl_FragCoord.xy-hole.xy)*vec2(1.,.86);
 ivec2 q=ivec2(gl_FragCoord.xy)&3;
 if(length(d)+(bayer[q.x+4*q.y]/16.-.5)*hole.z*.4<hole.z){
  vec3 p=locate(gl_FragCoord.xy,(.5-deep)*16384.);
  if(p.z>ahead.w&&dot(p.xy,ahead.xy)>ahead.z)discard;
 }
 surface=texelFetch(albedo,at,0);
 facing=texelFetch(bearing,at,0);
 gl_FragDepth=deep;
}
`
// 前の画像をずらして写す。
export const shift =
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
export const shiftOne =
  version +
  `
uniform sampler2D shade;
uniform ivec2 origin;
out vec4 outputColor;
void main(){outputColor=texelFetch(shade,ivec2(gl_FragCoord.xy)+origin,0);}
`
export const shiftDepth =
  version +
  `
uniform sampler2D depth;
uniform ivec2 origin;
void main(){gl_FragDepth=texelFetch(depth,ivec2(gl_FragCoord.xy)+origin,0).r;}
`
// 炎、煙、雨、灰。1画素を画面の1画素に合わせた絵を置く。
export const spriteVertex =
  version +
  `
layout(location=0) in vec2 corner;
layout(location=1) in vec4 anchor;
layout(location=2) in vec4 frame;
layout(location=3) in vec4 tint;
layout(location=4) in vec4 more;
uniform vec4 projection;
uniform vec2 offset;
out vec2 spot;
flat out vec4 colour;
flat out vec4 kind;
flat out vec3 world;
flat out float nearness;
void main(){
 vec2 turned=vec2(dot(anchor.xy,projection.xy),dot(anchor.xy,vec2(-projection.y,projection.x)));
 vec2 xy=floor(vec2(turned.x*projection.z,turned.y*projection.w-anchor.z*projection.z*cosB)+offset+more.xy+.5);
 xy+=vec2(corner.x*frame.z,corner.y*frame.w);
 spot=frame.xy+corner*frame.zw;
 colour=tint;kind=more;world=anchor.xyz;
 nearness=turned.y*cosB+anchor.z*sinB+anchor.w;
 gl_Position=vec4(xy/vec2(${W / 2}.,-${H / 2}.),0.,1.);
}
`
export const spriteColor =
  version +
  locate +
  seeing +
  lamping +
  `
uniform sampler2D sprites;
uniform sampler2D depth;
uniform vec3 skyColor;
uniform vec3 night;
uniform float beat;
in vec2 spot;
flat in vec4 colour;
flat in vec4 kind;
flat in vec3 world;
flat in float nearness;
out vec4 outputColor;
void main(){
 vec4 tile=texelFetch(sprites,ivec2(spot),0);
 if(tile.a==0.||front(depth,ivec2(gl_FragCoord.xy))>nearness)discard;
 vec3 c=tile.rgb*colour.rgb;
 float view=kind.z>1.5?1.:kind.z>.5?max(seen(world,0.),.8*shines(world)):seen(world,0.);
 if(kind.z<.5||kind.z>2.5){
  vec3 lit=skyColor*1.1+night*.8;
  for(int i=0;i<lampCount;i++)lit+=hues[i].rgb*beam(i,world-lamps[i].xyz,world.z,0.)*.8;
  c*=lit;
 }
 if(kind.w>0.)c*=mix(.6,1.6,beat);
 float a=tile.a*colour.a*view;
 outputColor=vec4(c*a,kind.z>.5&&kind.z<1.5?a*.9:a);
}
`
// 足跡と血痕。画素ごとに地面の位置を解き、起伏に沿って地面の色だけを変える。
export const scuffVertex =
  version +
  `
layout(location=0) in vec2 corner;
layout(location=1) in vec4 anchor;
layout(location=2) in vec4 frame;
layout(location=3) in vec4 tint;
layout(location=4) in vec4 more;
uniform vec4 projection;
uniform vec2 offset;
flat out vec4 seat;
flat out vec4 tile;
flat out vec4 colour;
flat out vec4 kind;
void main(){
 vec2 turned=vec2(dot(anchor.xy,projection.xy),dot(anchor.xy,vec2(-projection.y,projection.x)));
 float half_=length(frame.zw)/48.*more.x+.08;
 vec2 xy=vec2(turned.x*projection.z,turned.y*projection.w-anchor.z*projection.z*cosB)+offset;
 xy+=(corner*2.-1.)*vec2(half_,half_*sinB+.2)*projection.z;
 seat=anchor;tile=frame;colour=tint;kind=more;
 gl_Position=vec4(xy/vec2(${W / 2}.,-${H / 2}.),0.,1.);
}
`
export const scuffColor =
  version +
  locate +
  seeing +
  `
uniform sampler2D sprites;
uniform sampler2D depth;
uniform sampler2D bearing;
flat in vec4 seat;
flat in vec4 tile;
flat in vec4 colour;
flat in vec4 kind;
out vec4 outputColor;
float ink(vec2 d){
 vec2 way=vec2(cos(seat.w),sin(seat.w));
 vec2 q=vec2(dot(d,way),dot(d,vec2(-way.y,way.x))*kind.y)/kind.x*24.+tile.zw*.5;
 if(any(lessThan(q,vec2(0.)))||any(greaterThanEqual(q,tile.zw)))return 0.;
 return texelFetch(sprites,ivec2(tile.xy+q),0).a;
}
void main(){
 ivec2 at=ivec2(gl_FragCoord.xy);
 vec3 p=locate(gl_FragCoord.xy,front(depth,at));
 if(abs(p.z-seat.z)>(kind.z<0.?3.:.22))discard;
 vec4 face=texelFetch(bearing,at,0);
 // 水面と、立った面には付けない。
 if(abs(face.a*255.-150.)<2.||face.z<.62)discard;
 vec2 d=p.xy-eye.xy;
 float r=max(length(d),.001),axis,stop=wall(${lampLimit},d,axis);
 float view=max(smoothstep(.42,.24,axis-stop),smoothstep(.95,.6,r))*smoothstep(kind.w,kind.w*.7,r);
 if(view<=0.)discard;
 vec2 off=p.xy-seat.xy;
 float a=ink(off)*colour.a*view;
 // 押し出された泥の縁が、手前側だけ光を拾う。
 float lip=a>0.||kind.z<=0.?0.:ink(off-vec2(-projection.y,projection.x)*1.5/24.)*kind.z*view;
 if(a+lip<=0.)discard;
 outputColor=vec4(colour.rgb*a+vec3(lip),a);
}
`
// 沖を見る場面だけで使う部分。遊ぶ間の版には入れない。
const water = `
uniform sampler2D far;
// 秒、輪郭に当たる月明かり。
uniform vec2 offing;
// 舳先の灯りの、画面の位置と明るさ。
uniform vec3 lantern;
// 話す人の、画面の位置と、周りを暗くする強さ。
uniform vec3 spot;
float shade(){
 // 話す人がいないタイトルでは、舳先の灯りから離れた船体を闇へ沈める。
 if(spot.z<=0.)return 1.-.62*smoothstep(28.,190.,length(gl_FragCoord.xy-vec2(lantern.x,${H}.-lantern.y)));
 float d=length(gl_FragCoord.xy-vec2(spot.x,${H}.-spot.y));
 float lit=smoothstep(70.,14.,length(gl_FragCoord.xy-vec2(lantern.x,${H}.-lantern.y)))*step(.01,lantern.z);
 return 1.-.7*spot.z*smoothstep(52.,135.,d)*(1.-.85*lit);
}
vec3 halo(){
 float d=length(gl_FragCoord.xy-vec2(lantern.x,${H}.-lantern.y));
 return lantern.z*(vec3(.62,.30,.10)*pow(max(1.-d/92.,0.),2.6)+vec3(.8,.55,.26)*pow(max(1.-d/15.,0.),2.));
}
bool open(ivec2 at){
 at=clamp(at,ivec2(0),ivec2(${W - 1},${H - 1}));
 return abs(texelFetch(bearing,at,0).a*255.-150.)<2.||deep(at)<-8000.;
}
`
const mirror = `
 if(open(q)){
  // 舟と人の影を、揺れる水面へ崩して映す。
  own=texelFetch(far,q,0).rgb;
  if(deep(q)<-8000.){outputColor=vec4(own,1.);return;}
  float z=deep(q);
  for(int i=1;i<96;i++){
   ivec2 to=q+ivec2(int(floor(sin(float(i)*.9+float(q.y)*.35+offing.x*1.6)*float(i)*.05+.5)),i);
   if(to.y>${H - 1})break;
   if(open(to))continue;
   // 水面からの高さの2倍だけ上にある物だけが映る。枠の向こうの水には、手前の物を映さない。
   float tall=(deep(to)-z)*sinB*projection.z+float(i)*cosB;
   if(float(i)<tall*2.*cosB-3.)continue;
   ivec2 from=clamp(to+ivec2(0,i),ivec2(0),ivec2(${W - 1},${H - 1}));
   vec3 seen=open(from)?texelFetch(far,q,0).rgb:pick(from)*.5;
   own=mix(own,seen,.82*exp(-float(i)/44.));
   break;
  }
  outputColor=vec4(own,1.);return;
 }
 if(offing.y>0.){
  if(open(q+ivec2(0,1)))own+=vec3(.20,.225,.27)*offing.y;
  else if(open(q+ivec2(-1,0)))own+=vec3(.12,.13,.15)*offing.y;
 }
`
// 水面との高さの差を2倍して投影すると、像が映る行までの距離になる。
const reflectionHeight = `
float rise(float front,int y){
 return front*(sinB*projection.z*2.*cosB)+float(y)*(2.*cosB*cosB);
}
`
// 同じ列の水面から最長112行を調べる。区間ごとに、いちばん高い物の値を共有する。
export const rows = 16
export const highest =
  version +
  `
uniform sampler2D depth;
uniform vec4 projection;
layout(location=0) out highp uint outputHeight;
${reflectionHeight}
void main(){
 ivec2 at=ivec2(gl_FragCoord.xy)*ivec2(1,${rows});
 float high=-1.e10;
 for(int i=0;i<${rows};i++){
  int y=min(at.y+i,${H - 1});
  float front=(.5-texelFetch(depth,ivec2(at.x,y),0).r)*16384.;
  high=max(high,rise(front,y));
 }
 outputHeight=floatBitsToUint(high);
}
`
const reflection = `
 vec4 face=texelFetch(bearing,q,0);
 if(abs(face.a*255.-150.)<2.){
  // 水面から測った高さの2倍だけ上にある画素を探し、上下を返した像にする。重なれば手前の物を映す。
  float z=deep(q),near=-1e6,was=0.,past=z;
  int offsetY=0,limit=min(112,${H}-q.y);
  // 最も高い物でも区間の先頭に像が届かなければ、同じ高さの水だけが続く所もまとめて省ける。
  // 許容幅1.6画素に丸めの余裕を持たせ、区間をまたいで符号が変わる場合に備えて次の1行は残す。
  float base=rise(z,q.y);
  for(int j=(q.y+limit-1)/${rows};j>=q.y/${rows};j--){
   float high=uintBitsToFloat(texelFetch(highest,ivec2(q.x,j),0).r);
   if(float(max(2,j*${rows}-q.y))+base-high<1.8)break;
   limit=j*${rows}-q.y+1;
  }
  for(int i=2;i<limit;i+=4){
   vec4 front=vec4(deep(q+ivec2(0,i)),deep(q+ivec2(0,i+1)),deep(q+ivec2(0,i+2)),deep(q+ivec2(0,i+3)));
   vec4 offset=float(i)+vec4(0.,1.,2.,3.);
   vec4 tall=(front-z)*sinB*projection.z+offset*cosB;
   vec4 miss=offset-tall*2.*cosB;
   vec4 last=vec4(was,miss.xyz),prev=vec4(past,front.xyz);
   bvec4 close=lessThan(abs(miss),vec4(1.6)),side=lessThan(miss*last,vec4(0.));
   // 深さは4行ずつ比べる。わずかな差なら先の像が残るので、候補は元の順で選ぶ。
   if(any(close)||any(side)){
    for(int j=0;j<4;j++){
     if(i+j<limit&&(close[j]||side[j]&&abs(front[j]-prev[j])<.35)&&front[j]>near+.02){near=front[j];offsetY=i+j;}
    }
   }
   was=miss.w;past=front.w;
  }
  vec3 seen=vec3(0.);float hit=0.;
  if(offsetY>0){seen=pick(q+ivec2(0,offsetY));hit=1.;}
  own=mix(own,seen*vec3(.8,.86,1.),.72*hit);
  outputColor=vec4(own,1.);return;
 }
`
const glow = `
 ivec2 q=ivec2(gl_FragCoord.xy);
 bool behind=open(q);
 // 明暗は、輪郭をならした後に掛ける。
 outputColor.rgb=outputColor.rgb*(behind?1.:shade())+halo()*(behind?1.:.6);
`
// 物の輪郭と長い線だけを中間の色でならし、面の中の模様はくっきり残す。水面には周りを映す。
export const trim = (sea: boolean) =>
  version +
  `
uniform sampler2D picture,depth,bearing,albedo;
uniform vec4 projection;
out vec4 outputColor;
float deep(ivec2 at){return (.5-texelFetch(depth,clamp(at,ivec2(0),ivec2(${W - 1},${H - 1})),0).r)*16384.;}
vec3 pick(ivec2 at){return texelFetch(picture,clamp(at,ivec2(0),ivec2(${W - 1},${H - 1})),0).rgb;}
float luma(vec3 c){return sqrt(dot(c,vec3(.3,.55,.15)));}
float at(ivec2 q){return luma(pick(q));}
${sea ? water : 'uniform highp usampler2D highest;' + reflectionHeight}void draw(){
 ivec2 q=ivec2(gl_FragCoord.xy);
 vec3 own=pick(q);
 ${sea ? mirror : reflection}
 float m=luma(own),n=at(q+ivec2(0,1)),s=at(q-ivec2(0,1)),e=at(q+ivec2(1,0)),w=at(q-ivec2(1,0));
 float low=min(m,min(min(n,s),min(e,w))),high=max(m,max(max(n,s),max(e,w)));
 float range=high-low;
 if(range<max(.06,high*.17)){outputColor=vec4(own,1.);return;}
 float ne=at(q+ivec2(1,1)),nw=at(q+ivec2(-1,1)),se=at(q+ivec2(1,-1)),sw=at(q+ivec2(-1,-1));
 // 周りの8画素より飛び抜けて明るい点は、いちばん明るい隣にそろえる。光る物と、宙に置いた火花や目の点は残す。
 float peak=max(max(max(n,s),max(e,w)),max(max(ne,nw),max(se,sw)));
 if(m>peak*1.12&&texelFetch(albedo,q,0).a>0.&&texelFetch(picture,q,0).a>.9){
  ivec2 to=peak==n?ivec2(0,1):peak==s?ivec2(0,-1):peak==e?ivec2(1,0):peak==w?ivec2(-1,0):peak==ne?ivec2(1,1):peak==nw?ivec2(-1,1):peak==se?ivec2(1,-1):ivec2(-1,-1);
  outputColor=vec4(pick(q+to),1.);return;
 }
 bool flat_=abs(nw+sw-2.*w)+2.*abs(n+s-2.*m)+abs(ne+se-2.*e)>=abs(nw+ne-2.*n)+2.*abs(w+e-2.*m)+abs(sw+se-2.*s);
 float a=flat_?s:w,b=flat_?n:e;
 bool down=abs(a-m)>=abs(b-m);
 ivec2 across=(flat_?ivec2(0,1):ivec2(1,0))*(down?-1:1),along=flat_?ivec2(1,0):ivec2(0,1);
 float other=down?a:b,middle=.5*(m+other),steep=.25*abs(other-m);
 bool rim=abs(deep(q)-deep(q+across))>.16;
 float ahead=6.,behind=6.,
  endA=.5*((flat_?e:n)+(down?(flat_?se:nw):ne))-middle,endB=.5*((flat_?w:s)+(down?sw:(flat_?nw:se)))-middle;
 bool openA=abs(endA)<steep,openB=abs(endB)<steep;
 // 両側がすぐ途切れる所は、混ぜる割合が0になる。
 if(!rim&&!openA&&!openB){outputColor=vec4(own,1.);return;}
 if(!openA)ahead=1.;
 if(!openB)behind=1.;
 for(int i=2;i<6&&(openA||openB);i++){
  if(openA){endA=.5*(at(q+along*i)+at(q+along*i+across))-middle;if(abs(endA)>=steep){ahead=float(i);openA=false;}else endA=0.;}
  if(openB){endB=.5*(at(q-along*i)+at(q-along*i+across))-middle;if(abs(endB)>=steep){behind=float(i);openB=false;}else endB=0.;}
 }
 float close=min(ahead,behind),end=ahead<behind?endA:endB;
 float slide=(m<middle)!=(end<0.)?.5-close/(ahead+behind):0.;
 if(!rim&&ahead+behind<7.)slide=0.;
 outputColor=vec4(mix(own,pick(q+across),slide),1.);
}
void main(){
 draw();
 ${sea ? glow : ''}
}
`
// 4分の1の大きさで、明るい所のにじみ、霞を通る日差しの帯、灯りの周りの光を集める。
export const gather =
  version +
  locate +
  seeing +
  lamping +
  `
uniform sampler2D picture,depth,sunDepth;
uniform vec4 sunAt;
uniform vec3 sunColor;
uniform vec3 haze;
out vec4 outputColor;
${bayer}
void main(){
 ivec2 q=ivec2(gl_FragCoord.xy);
 vec3 sum=vec3(0.);
 for(int j=0;j<4;j++)for(int i=0;i<4;i++){
  vec3 c=texelFetch(picture,q*4+ivec2(i,j),0).rgb;
  sum+=c*smoothstep(.5,.95,max(c.r,c.g));
 }
 sum*=haze.y/16.;
 ivec2 at=q*4+2;
 vec3 p=locate(vec2(at)+.5,front(depth,at));
 vec3 up=vec3(-projection.y*cosB,projection.x*cosB,sinB);
 // 地面を描く範囲の外にも、同じ高さの地面が続くとみなして霞を掛ける。
 if(front(depth,at)<-8000.)p+=up*((eye.z-6.-p.z)/up.z);
 float reach=clamp((10.-(p.z-eye.z))/sinB,0.,18.);
 float start=bayer[(q.x&3)+4*(q.y&3)]/16.,total=0.;
 if(haze.x>0.)for(int i=0;i<12;i++){
  vec3 w=p+up*reach*(float(i)+start)/12.;
  vec2 spot=((w.xy-sunAt.zw*w.z)*${mapScale}-sunAt.xy)/${mapSide}.+.5;
  bool shaded=all(lessThan(abs(spot-.5),vec2(.498)))&&texture(sunDepth,spot).r+.3/${tallest}.<.5-w.z/${tallest}.;
  total+=(shaded?0.:1.)*exp(-max(w.z-eye.z,0.)*.16);
 }
 sum+=sunColor*total*reach/12.*haze.x;
 for(int i=0;i<lampCount;i++){
  vec3 d=lamps[i].xyz-p;
  float t=max(0.,dot(d,up));
  if(dot(d,up)<-.6)continue;
  vec3 near=d-up*t;
  float far=dot(near,near);
  sum+=hues[i].rgb*lamps[i].w*haze.z*(.75/(1.+far*7.)+.25/(1.+far*.9))*smoothstep(26.,4.,far);
  if(cones[i].w==0.)continue;
  // 一方を照らす光は、塵の中に筋として見える。
  float dust=0.;
  for(int j=0;j<12;j++){
   vec3 w=p+up*7.4*(float(j)+start)/12.;
   dust+=shaft(i,w.xy-lamps[i].xy,w.z);
  }
  sum+=hues[i].rgb*lamps[i].w*dust*.012;
 }
 outputColor=vec4(sum,1.);
}
`
export const blur =
  version +
  `
uniform sampler2D aura;
uniform ivec2 way;
out vec4 outputColor;
void main(){
 ivec2 q=ivec2(gl_FragCoord.xy),end=ivec2(${W / 4 - 1},${H / 4 - 1});
 vec3 sum=vec3(0.);float weight=0.;
 for(int i=-5;i<6;i++){
  float w=exp(-float(i*i)/9.);
  ivec2 to=clamp(q+way*i,ivec2(0),end);
  sum+=texelFetch(aura,to,0).rgb*w;weight+=w;
 }
 outputColor=vec4(sum/weight,1.);
}
`
// にじみを、縦横2倍へ滑らかに広げる。残りの拡大は、仕上げの線形の補間で足りる。
export const widen =
  version +
  `
uniform sampler2D aura;
out vec4 outputColor;
void main(){
 vec2 size=vec2(${W / 4}.,${H / 4}.);
 vec2 p=gl_FragCoord.xy/2.-.5,f=fract(p),a=f*f,b=a*f;
 p-=f;
 vec2 w0=(1.-3.*f+3.*a-b)/6.,w1=(4.-6.*a+3.*b)/6.,w3=b/6.,w2=1.-w0-w1-w3;
 vec2 g0=w0+w1,g1=w2+w3,h0=(p-.5+w1/g0)/size,h1=(p+1.5+w3/g1)/size;
 // 画面の端では弱める。ここで掛けると、写す時に全部の画素で求めずに済む。
 vec2 from=gl_FragCoord.xy/vec2(${W / 2}.,${H / 2}.)-.5;
 // 8ビットへ丸める前に細かな差を足し、暗い所のにじみに段を出さない。
 float grain=fract(52.98292*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
 outputColor=vec4(((texture(aura,h0).rgb*g0.x+texture(aura,vec2(h1.x,h0.y)).rgb*g1.x)*g0.y
  +(texture(aura,vec2(h0.x,h1.y)).rgb*g0.x+texture(aura,h1).rgb*g1.x)*g1.y)*(1.-.58*smoothstep(.34,.78,length(from*vec2(1.,.92))))+grain/255.,1.);
}
`
// 元の画素の色を混ぜずに拡大し、にじみと光の帯だけを画面の解像度で滑らかに重ねる。写してから重ねるより、1回で描く方が速い。
export const show =
  version +
  `
uniform sampler2D picture,aura;
uniform vec4 view;
uniform float mood;
out vec4 outputColor;
void main(){
 vec2 to=gl_FragCoord.xy-view.xy,uv=to/view.zw;
 vec3 c=texelFetch(picture,ivec2(uv*vec2(${W}.,${H}.)),0).rgb;
 if(mood>0.){
  // 隣の画素とずらした細かな差で、暗い所に段を出さない。
  float grain=fract(52.98292*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
  vec3 veil=texture(aura,uv).rgb*mood+grain/255.;
  c+=max(veil,0.)*(1.-c);
 }
 outputColor=vec4(c,1.);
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
// 前の絵を残す割合。
uniform float blend;
// 今の絵と前の絵の、画面の中央からのずれと縮尺。
uniform vec3 here;
uniform vec3 gone;
uniform float swarm;
// 主人公のいる所と、その周りの半径（画素）。
uniform vec3 self;
uniform ivec2 origin;
out vec4 outputColor;
${bayer}
float grain(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){
 ivec2 at=ivec2(gl_FragCoord.xy);
 vec2 uv=gl_FragCoord.xy/vec2(${W}.,${H}.);
 vec2 from=uv-.5;
 // 拡大率を変える間は、前後の絵を同じ大きさに合わせながら寄り、二重に見せない。
 vec2 mid=vec2(${W}.,${H}.)*.5;
 ivec2 look=ivec2(floor(mid+(gl_FragCoord.xy-mid)*here.z+here.xy)),past=ivec2(floor(mid+(gl_FragCoord.xy-mid)*gone.z+gone.xy));
 bvec2 lost=bvec2(any(lessThan(look,ivec2(0)))||look.x>=${W}||look.y>=${H},any(lessThan(past,ivec2(0)))||past.x>=${W}||past.y>=${H});
 // 疲れと暗闇が続くと、画面の端から像がゆがむ。
 if(mood.w>0.){
  float wave=sin(uv.y*31.+pulse.w*1.7)*sin(uv.y*7.-pulse.w);
  look.x=clamp(look.x+int(wave*mood.w*5.*smoothstep(.12,.5,length(from))),0,${W - 1});
 }
 vec3 c=texelFetch(picture,look,0).rgb;
 float grey=dot(c,vec3(.3,.55,.15));
 // 青と緑を沈め、火と血の色だけを残す。
 float high=max(c.r,max(c.g,c.b));
 c=mix(vec3(grey),c,mood.y*mix(.62,1.,smoothstep(.04,.34,(c.r-max(c.g,c.b))/max(high,.004))));
 c=pow(max(c,0.),vec3(1.04,1.05,1.02))*mood.x;
 float edge=smoothstep(.34,.78,length(from*vec2(1.,.92)));
 c*=1.-.58*edge;
 // 傷の赤は、明るさの差を残したまま染める。塗りつぶすと、画面の端から来る敵が見えない。
 float harm=mood.z*smoothstep(.36,.8,length(from))*pulse.x;
 c=mix(c,dot(c,vec3(.3,.55,.15))*vec3(1.9,.34,.28)+vec3(.05,.002,.002),harm);
 // 群がる虫。目の周りを回る小さな粒を縁ほど密にし、中央だけを残して塞ぐ。
 if(swarm>.01){
  vec2 d=gl_FragCoord.xy-vec2(${W}.,${H}.)*.5;
  float r=length(d*vec2(.72,1.))/${H}.,veil=0.;
  for(int i=0;i<5;i++){
   float n=float(i),a=pulse.w*(i%2==0?.55:-.42)*(1.+.22*n)+n*1.3,q=cos(a),e=sin(a);
   vec2 w=vec2(d.x*q-d.y*e,d.x*e+d.y*q)/(5.+mod(n,2.)),cell=floor(w);
   // 粒は塊になって流れ、一匹ごとに細かく震える。
   float crowd=.5+.5*sin(cell.x*.23+n*2.+1.7*sin(cell.y*.19+n+pulse.w*.8));
   vec2 at=.5+.3*vec2(sin(pulse.w*9.+grain(cell)*40.),cos(pulse.w*11.+grain(cell+9.)*40.));
   float many=swarm*smoothstep(.13,.6,r)*(.35+.9*crowd);
   veil=max(veil,step(grain(cell+n*31.),many)*step(length(w-cell-at),.32));
  }
  c*=1.-swarm*.74*smoothstep(.17,.5,r);
  c=mix(c,vec3(.005,.005,.007),veil*.95);
 }
 // 冷えは縁から色と明るさを奪う。白い靄で夜の闇を薄めない。
 c=mix(c,vec3(.5,.62,.8)*grey*.55,pulse.y*smoothstep(.22,.7,length(from)+.12*grain(floor(gl_FragCoord.xy/3.))));
 // 網点とざらつきは地面に留め、歩いても画面の上を流さない。
 ivec2 spot=(at+origin)&255;
 c+=(grain(vec2(spot)+floor(pulse.w*12.)*pulse.z)-.5)*.004;
 ivec2 q=spot&3;
 // 暗い所の段を細かくし、闇に市松の粒を浮かせない。
 c=floor(sqrt(max(c,0.))*60.+bayer[q.x+4*q.y]/16.)/60.;c*=c;
 // 歩いている主人公は前の絵とずれるので、周りだけは今の絵にして二重に見せない。
 float keep=blend*smoothstep(.6,1.,distance(gl_FragCoord.xy,self.xy)/self.z);
 if(blend>0.)c=mix(c,texelFetch(previous,past,0).rgb,lost.x?1.:lost.y?0.:keep);
 outputColor=vec4(c,1.);
}
`
