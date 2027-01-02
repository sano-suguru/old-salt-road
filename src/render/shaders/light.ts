import {
  bodyLimit,
  lampLimit,
  leakLimit,
  mapScale,
  mapSide,
  rays,
  surge,
  tallest,
  version,
} from './common.ts'
import { rush } from '../sky.ts'
import type { Shot } from '../stage.ts'

// 画素の位置と奥行きから、世界での位置を解く。
export const locate = `
uniform vec4 projection;
uniform vec2 offset;
uniform vec2 extent;
float front(sampler2D from,ivec2 at){return (.5-texelFetch(from,at,0).r)*16384.;}
vec3 locate(vec2 frag,float z){
 vec2 q=(frag*vec2(1.,-1.)+vec2(-extent.x,extent.y)*.5-offset)/projection.z;
 float v=q.y*sinB+z*cosB,h=z*sinB-q.y*cosB;
 return vec3(projection.x*q.x-projection.y*v,projection.y*q.x+projection.x*v,h);
}
`
// 主人公のすぐ外の背景が、どれだけ斑か。1画素の絵に少しずつ重ね、歩く間に値が細かく揺れないようにする。
// 主人公の色は比べない。傷を受けて白く光る間に値が飛び、輪郭が点滅する。
export const clutter =
  version +
  `
uniform sampler2D albedo;
uniform vec3 sunColor;
uniform float day;
// 体の中央の画素と、1 m の画素数。
uniform vec3 subject;
uniform float ease;
out vec4 color;
void main(){
 const vec3 weigh=vec3(.35,.5,.15);
 float sky=mix(.4,.6,day),sun=.8*dot(sunColor,weigh);
 vec3 sum=vec3(0.);
 for(int j=0;j<32;j++)for(int i=0;i<20;i++){
  vec4 o=texelFetch(albedo,ivec2(subject.xy+(vec2(i,j)/vec2(19.,31.)-.5)*vec2(1.7,2.7)*subject.z),0);
  int flags=int(o.a*255.+.5);
  if(flags>128)continue;
  float tone=dot(o.rgb,weigh)*(sky+sun*(1.-float((flags-1)&7)/7.));
  sum+=vec3(tone,tone*tone,1.);
 }
 sum/=max(sum.z,1.);
 color=vec4(smoothstep(.22,.38,sqrt(max(sum.y-sum.x*sum.x,0.))/(sum.x+.02))*ease,0.,0.,ease);
}`
// 視界と灯り。表示だけに使い、敵の判定へは戻さない。
export const seeing = `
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
 int bin=clamp(int((slope+1.)*${rays / 2}.),0,${rays - 1});
 axis=abs(axis);
 return texelFetch(reach,ivec2(face*${rays}+bin,row),0).r;
}
float ray(int row,vec2 d,float lo,float hi){
 float axis,stop=wall(row,d,axis);
 return smoothstep(hi,lo,axis-stop);
}
// 遮る物の縁から遠いほど、影の境を広くぼかす。blur が負の壁の面では、隣の面に触れただけの光を影に数えない。
float clear(int row,vec2 d,float blur,float lo,float hi){
 float free=ray(row,d,lo,hi);
 if(blur==0.)return free;
 if(blur<0.){lo=.35;hi=.8;}
 // 中央と両端がそろえば残りの4点は調べない。
 vec2 turn=vec2(-d.y,d.x);
 free+=ray(row,d-turn*blur,lo,hi);
 free+=ray(row,d+turn*blur,lo,hi);
 if(free==0.||free==3.)return free/3.;
 free+=ray(row,d-turn*(2./3.*blur),lo,hi);
 free+=ray(row,d+turn*(2./3.*blur),lo,hi);
 free+=ray(row,d-turn*(1./3.*blur),lo,hi);
 free+=ray(row,d+turn*(1./3.*blur),lo,hi);
 return free/7.;
}
// 近くの足元は背後でも分かる。高い屋根は手前の壁に隠れない。
float seen(vec3 p,float blur,float least){
 vec2 d=p.xy-eye.xy;
 float r=max(length(d),.001),axis;
 // 壁や葦は視界を狭める。距離だけで下限に届かなければ、遮りの表を読む必要はない。
 float limit=smoothstep(gaze.w,gaze.w*gaze.z,r);
 if(least>=limit)return least;
 float open=max(clear(${lampLimit},d,blur,.24,.42),smoothstep(.95,.6,r));
 if(p.z>eye.z+2.35)open=max(open,eye.w);
 // 葦の向こうは、目より低い所だけがぼんやり沈む。
 float grass=wall(${lampLimit + 1},d,axis);
 open*=1.-.62*smoothstep(-.4,2.6,axis-grass)*smoothstep(eye.z+3.,eye.z+1.6,p.z);
 return max(least,open*limit);
}
float seen(vec3 p,float blur){return seen(p,blur,0.);}
// 火は、視界の倍の先でも見える。壁の向こうの火は見えない。
float shines(vec3 p){
 vec2 d=p.xy-eye.xy;
 float r=max(length(d),.001),axis;
 float stop=wall(${lampLimit},d,axis);
 return max(smoothstep(.42,.24,axis-stop),eye.w*step(eye.z+2.35,p.z))*smoothstep(gaze.w*2.4,gaze.w*1.4,r);
}
float known(vec3 p,float open){
 vec2 m=texture(memory,(p.xy-chart.xy)/chart.z).rg;
 return max(m.r,m.g*open*smoothstep(1.9,2.3,p.z-eye.z));
}
`
const sources = (pointsOnly: boolean) => `
uniform vec4 lamps[${lampLimit}];
uniform vec4 hues[${lampLimit}];
// 光の届く下と上の高さと、遮る物の表の行。
uniform vec3 storeys[${lampLimit}];
uniform vec4 cones[${lampLimit}];
uniform int lampCount;
bool directed(int i){return ${pointsOnly ? 'false' : 'cones[i].w>0.'};}
// 一方だけを照らす光。遠くまで弱まらず、縁と上の端だけがぼける。
float shaft(int i,vec2 d,float z){
 float r=hues[i].w,far=length(d);
 if(far>r||z<storeys[i].x||z>storeys[i].y)return 0.;
 float edge=dot(d,cones[i].xy)/max(far,.01),soft=(1.-cones[i].z)*.4;
 if(edge<cones[i].z)return 0.;
 float axis,stop=wall(int(storeys[i].z),d,axis);
 return smoothstep(cones[i].z,cones[i].z+soft,edge)*smoothstep(storeys[i].y,storeys[i].y-1.4,z)*smoothstep(r,r*.8,far)*mix(1.,.6,far/r)*smoothstep(.12,.02,axis-stop);
}
float beam(int i,vec3 d,float z,float blur){
 if(directed(i))return lamps[i].w*shaft(i,d.xy,z);
 float r=hues[i].w;
 float fall=1.-dot(d,d)/(r*r);
 if(fall<=0.||z<storeys[i].x||z>storeys[i].y)return 0.;
 return fall*fall*lamps[i].w*clear(int(storeys[i].z),d.xy,blur,.02,.12);
}
`
export const lamping = sources(false)

// 乾いた地上と地下でシェーダーを共用し、通路を抜けた直後に初回の準備で待たせない。
export function modeFor(
  s: Pick<Shot, 'sky' | 'ripple' | 'heave' | 'taint' | 'layer' | 'leaks' | 'sight'>,
) {
  if (s.sky.blood || s.ripple || s.heave || s.taint) return 'light'
  const general = s.sky.wet ? 'light' : 'dry'
  if (s.leaks || (s.sky.wet && (s.layer || s.sky.mist))) return general
  const { count, cones, lamps } = s.sight
  for (let i = 3; i < count * 4; i += 4) if (lamps[i]! > 0 && cones[i]) return general
  return s.sky.wet ? 'rain' : 'points'
}

// 使わない効果の強さを定数にし、その計算をコンパイル時に省く。
export function light(mode: ReturnType<typeof modeFor>) {
  const pointsOnly = mode === 'points' || mode === 'rain'
  return (
    version +
    locate +
    seeing +
    sources(pointsOnly) +
    `
uniform sampler2D albedo,bearing,depth,moving;
// 囲む者を抑える度合いと、主人公の輪郭を引く度合い。
uniform vec2 pressed;
uniform sampler2D cluttered;
uniform vec3 subject;
uniform float aided;
uniform vec2 slant;
uniform vec3 moveAt;
uniform vec3 sunColor;
uniform vec3 skyColor;
uniform float day;
uniform vec3 fogColor;
uniform vec4 night;
uniform vec3 dim;
${mode === 'rain' ? 'const int cave=0;' : 'uniform int cave;'}
${pointsOnly ? 'const ivec2 leaking=ivec2(0);' : 'uniform ivec2 leaking;'}
${mode === 'rain' || mode === 'light' ? 'uniform float rainy;' : 'const float rainy=0.;'}
${
  mode !== 'light'
    ? `const float blood=0.,rippling=0.;
const vec4 ripple=vec4(0.),heave=vec4(0.),taint=vec4(0.);`
    : `uniform float blood,rippling;
uniform vec4 ripple,heave,taint;`
}
uniform vec3 quelled[4];
uniform vec4 boards;
uniform vec2 boardsAt;
uniform vec4 leaks[${leakLimit}];
uniform vec2 shades[${leakLimit}];
uniform float fog;
uniform vec2 clouds;
uniform vec3 mist;
// 心臓の位置と、そこで光が出る時計、強さ。gush は大きな鼓動からの秒数と、現れ始めの強さ。
uniform vec4 flow;
uniform vec2 gush;
uniform vec4 bodies[${bodyLimit}];
uniform int bodyCount;
uniform vec3 nearA,nearB;
uniform int cutting;
out vec4 outputColor;
float dust(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float roll(vec2 p){
 vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);
 return mix(mix(dust(i),dust(i+vec2(1,0)),f.x),mix(dust(i+vec2(0,1)),dust(i+1.),f.x),f.y);
}
// 水面の高さ。海は、風に直角な長いうねりに細かいさざ波を重ねる。rough は海が1、沼や川が0に近い。
// 沼や川は筋を付けず、丸いむらがゆっくり動く静かな面にする。
float swell(vec2 p,float t,float rough){
 if(rough<.01)return .5+.34*(roll(p*.33+vec2(t*.04,3.))*.7+roll(p*1.15-vec2(t*.09,t*.05))*.3-.5);
 vec2 q=vec2(dot(p,vec2(.86,.51)),dot(p,vec2(-.51,.86)));
 q.x+=1.6*roll(p*.21+7.);
 float big=roll(vec2(q.x*.62-t*.42,q.y*.17+t*.03)),mid=roll(vec2(q.x*1.7-t*.66,q.y*.5-t*.08)+11.);
 float fine=roll(vec2(q.x*4.6-t*.9,q.y*1.5+t*.2)+23.);
 return mix(mid*.45+fine*.55,big*.5+mid*.32+fine*.18,rough);
}
// 神の血の明るさ。心臓から外へ、鼓動の光が順に通る。
${surge}float coursing(vec2 q){
 if(flow.w<0.)return -.5;
 float lag=distance(q,flow.xy)/${rush.speed}.,s=gush.x-lag;
 float thud=s>0.&&s<3.4?max(0.,sin(s*5.))*exp(-s*1.1):0.;
 return min(1.,surge(flow.z-lag,.3)*flow.w+thud*gush.y);
}
float stilled(vec2 q){
 float still=0.;
 for(int i=0;i<4;i++)still=max(still,1.-smoothstep(quelled[i].z*.8,quelled[i].z+.01,distance(q,quelled[i].xy)));
 return still;
}
void main(){
 ivec2 at=ivec2(gl_FragCoord.xy);
 vec4 tile=texelFetch(albedo,at,0);
 float z=front(depth,at);
 vec3 p=locate(gl_FragCoord.xy,z);
 vec4 b=texelFetch(bearing,at,0);
 float alarm=b.a>.885&&b.a<.99?clamp((b.a-.9)/.08,.01,1.):0.;
 if(alarm>0.)b.a=0.;
 int flags=int(tile.a*255.+.5);
 bool self=flags>128;
 if(self)flags-=128;
 // 地面を描く範囲の外は、遠くの靄に溶かす。
 vec3 beyond=fogColor*vec3(1.25,1.06,.84)*mix(.4,.8,eye.w*day);
 if(z<-8000.){outputColor=vec4(beyond,1.);return;}
 if(flags==0){
  // 地面の下の鼓動に合わせて、血だけが明滅する。
  if(b.a>.3&&b.a<.4){
   // 楔を打ち直した所の血は冷えて固まる。
   float still=stilled(p.xy);
   // 夜の地上では、光が通り過ぎた後を暗く沈め、走る先頭を見せる。
   float rest=cave==0?mix(.3,.62,day):.62;
   tile.rgb*=mix(max(.25,mix(rest,1.35,coursing(p.xy))),.14,still);
   // 昼は乾いた血の色に留め、夜は内側から熾火のように光らせる。
   if(cave==0)tile.rgb*=mix(vec3(1.),vec3(2.1,2.7,1.8),(1.-day)*(1.-still));
  }
  // 光る物は、陰になっても黒い穴にせず、沈んだ色で残す。
  float past=max(known(p,1.),cave>0?0.:.85);
  outputColor=vec4(tile.rgb*max(max(seen(p,0.),b.a>.1?.8*shines(p):0.),(b.a>.1?.4:.1)*past),1.);
  return;
 }
 float shade=float((flags-1)&7)/7.,cover=float((flags-1)>>3)/15.;
 vec3 n=normalize(b.xyz*2.-1.);
 // 右、左、上、下の画素の奥行き。輪郭を調べる所で使い回す。
 vec4 by=vec4(front(depth,at+ivec2(1,0)),front(depth,at-ivec2(1,0)),front(depth,at+ivec2(0,1)),front(depth,at-ivec2(0,1)));
 float crest=0.;
 vec3 ichor=vec3(0.);
 bool water=abs(b.a*255.-150.)<2.;
 float rough=0.;
 if(water){
  float t=mist.z,deep=b.x*4.;
  rough=smoothstep(.3,.05,abs(p.z));
  vec2 w=floor(p.xy*24.)/24.;
  // 波の式が3か所に展開されないよう、中心と傾きを調べる2点を順に計算する。
  vec3 wave=vec3(0.);
  for(int i=0;i<3;i++){
   vec2 q=i==0?w:i==1?w+vec2(.12,0.):w+vec2(0.,.12);
   wave=vec3(wave.yz,swell(q,t,rough));
  }
  float h=wave.x,u=h-wave.y,v=h-wave.z;
  float lift=0.;
  vec3 spill=vec3(0.);
  if(heave.w>0.){
   // 楔に押された血が、輪になって重くうねる。輪は少し歪ませ、的のような同心円に見せない。
   vec2 d=w-heave.xy;
   float back=heave.z-length(d)+.5*(roll(w*.9)-.5);
   lift=back<0.?0.:heave.w*sin(min(back*4.2,14.))*exp(-back*.6);
   h+=.42*lift;
   vec2 slope=d/max(length(d),.1)*lift*.5;
   u+=slope.x;v+=slope.y;
  }
  n=normalize(vec3(u*1.5,v*1.5,1.));
  // うねりの高さを数段の色に分け、いちばん高い所だけに細い波頭を引く。
  float band=floor(h*6.+(dust(w*24.)-.5)*.3)/6.;
  if(rough>0.&&h>=mix(.75,.71,rough)&&abs(u)+abs(v)>=.012)
   crest=step(.42,roll(w*2.7+t*.15)*.6+roll(w*7.)*.4)*rough;
  tile.rgb*=.62+band*.95;
  // 空の青をそのまま映すと、水が人物より鮮やかになる。
  // 静かな水の浅い所では空を弱く映し、底の土を見せる。深さは数段に分ける。
  float bed=mix(floor(smoothstep(.0,.6,deep*.9+.2*(roll(w*1.7)-.5))*4.+.5)/4.,1.,rough);
  tile.rgb+=mix(vec3(dot(skyColor,vec3(.35,.5,.15))),skyColor,mix(.9,.45,rough))*mix(vec3(1.,1.55,2.1),vec3(1.),rough)*(.05+.13*band*band)*mix(.1,1.,bed);
  tile.rgb=mix(vec3(dot(tile.rgb,vec3(.35,.5,.15))),tile.rgb,mix(.9,.7,rough));
  // 静かな水には、画面と平行な短い照り返しだけを、まばらに走らせる。
  if(rough<1.){
   vec2 s=vec2(dot(p.xy,projection.xy),dot(p.xy,vec2(-projection.y,projection.x)));
   float calm=1.-rough,row=floor(s.y*4.);
   float way=s.x*1.5+dust(vec2(row,3.))*40.+t*.1;
   float dash=smoothstep(.74,.9,roll(vec2(way,row*7.3)))*step(.62,roll(w*.3+9.))*step(abs(fract(s.y*4.)-.5),.13)*step(.3,dust(floor(vec2(way*9.,row))));
   tile.rgb+=calm*dash*vec3(dot(skyColor,vec3(.35,.5,.15)))*.2;
   // さざ波の陰。画面と平行に伸ばし、広い面が一色の霧に見えないようにする。
   float scum=step(.6,roll(vec2(s.x*.4+t*.02,s.y*1.5))*.6+roll(vec2(s.x*1.5,s.y*5.))*.4);
   tile.rgb*=1.-calm*.14*scum;
  }
  // 岸へ寄せて砕ける波。
  float foam=0.;
  if(deep<1.5&&rough>0.){
   float tide=deep*2.6+t*.16+1.3*roll(w*.7)+.5*roll(w*2.6);
   float reachIn=rough*smoothstep(1.5,.0,deep);
   foam=reachIn*smoothstep(.2*reachIn,.0,fract(tide))*step(.34,roll(w*5.+t*.1));
  }
  if(deep<.09)foam=max(foam,smoothstep(.09,.0,deep)*mix(.35,.8,rough)*step(.3,roll(w*7.+t*.25)));
  tile.rgb=mix(tile.rgb,vec3(.62,.66,.64),clamp(foam+crest*.3,0.,.9)*(1.-blood));
  // 神の血は、沈んだ所ほど暗く赤く、盛り上がった所が金色に光る。
  if(taint.z>0.&&blood<.5){
   // 水へ溶けた血。むらのある縁が、ゆっくり動く。
   float far=distance(w,taint.xy)+1.7*(roll(w*.9+t*.04)-.5)+.6*(roll(w*3.1-t*.06)-.5);
   float thick=floor(smoothstep(taint.z,taint.z*.6,far)*5.+.5)/5.;
   tile.rgb=mix(tile.rgb,mix(vec3(.15,.016,.013),vec3(.05,.014,.013),taint.w)*(.65+.8*band),.94*thick);
   float seam=step(abs(roll(w*1.3+vec2(t*.03,3.))-.5),.022)*step(.55,roll(w*.8+7.))*thick;
   spill=seam*(1.-taint.w)*vec3(.95,.24,.05)*mix(.5,1.1,coursing(p.xy));
  }
  ichor=blood*mix(vec3(.2,.012,.012),vec3(1.05,.42,.08),clamp(band*band*.9+.5*crest+.25*foam,0.,1.))*mix(.75,1.35,coursing(p.xy));
  if(blood>0.)ichor*=mix(1.,.2,stilled(p.xy));
  // 押された輪の背は、奥の光を透かす。
  ichor+=blood*max(lift,0.)*vec3(.5,.13,.02);
  tile.rgb=mix(tile.rgb,ichor,blood);
  ichor+=spill;
 }
 // 雨に濡れた面は色が深くなり、平らな所には水たまりができる。
 float damp=water?0.:rainy*(1.-cover)*(1.-cover),pool=0.,shore=0.,bare=0.;
 vec3 ring=vec3(0.);
 if(damp>0.){
  vec2 q=floor(p.xy*24.)/24.;
  float level=smoothstep(.93,.985,n.z)*step(abs(p.z-eye.z),3.);
  // 草の根元には溜まらず、土と石の窪みに溜まる。
  bare=smoothstep(.012,-.006,tile.g-max(tile.r,tile.b));
  float dip=roll(q*.58+31.)*.6+roll(q*1.7)*.28+roll(q*5.3)*.12;
  pool=damp*level*bare*smoothstep(.595,.615,dip);
  shore=pool*smoothstep(.655,.62,dip);
  tile.rgb*=mix(1.,mix(1.,.9,day),damp);
  tile.rgb=mix(tile.rgb,tile.rgb*tile.rgb*1.5,.3*damp);
  if(pool>0.){
   n=normalize(mix(n,vec3(0.,0.,1.),pool));
   tile.rgb*=mix(1.,.42,pool);
   // 粒が落ちるたびに、小さな輪が広がる。
   vec2 cell=floor(q*1.9),from=fract(q*1.9)-.5;
   float phase=fract(mist.z*1.4+dust(cell)),away=length(from-.24*(vec2(dust(cell+3.),dust(cell+7.))-.5));
   ring=vec3(.5,.6,.72)*step(abs(away-phase*.42),.035)*(1.-phase)*pool*rainy;
  }
 }
 // 床と地面の影だけをぼかす。
 float blur=n.z>.6?.075:-.045;
 // 屋外の水面は地形を隠さないので、家の陰でも色を変えない。明るい扇形が水の上に出るのを防ぐ。
 float view=seen(p,max(blur,0.),water?.92*eye.w*(1.-cover):0.);
 // 低く切った手前の壁は、戸口や窓の筋を付けず、一様に沈める。
 if(cutting==1){
  float before=min(dot(nearA.xy,p.xy)-nearA.z,dot(nearB.xy,p.xy)-nearB.z);
  if(before<.02&&before>-.75)view=mix(view,.34,smoothstep(.02,-.04,before)*smoothstep(-.75,-.5,before));
 }
 float tall=p.z-eye.z;
 vec3 toEye=vec3(-projection.y*cosB,projection.x*cosB,sinB);
 vec2 spot=((p.xy-slant*p.z)*moveAt.z-moveAt.xy)/${mapSide}.+.5;
 // 中央の外は描いていない。縁に掛かった影を外まで引き伸ばさない。
 float walk=all(lessThan(abs(spot-.5),vec2(.498)))&&texture(moving,spot).r+.2/${tallest}.<.5-p.z/${tallest}.?1.:0.;
 vec3 sunDir=normalize(vec3(slant,1.));
 // 光と平行に近い屋根は、瓦1枚ごとの向きで明暗を割らず、なだらかに暗くする。
 float facing=dot(n,sunDir);
 float direct=max(0.,facing-.12)*1.12*(1.-max(shade,walk));
 // 雲の切れ間の光。画面に明るい所と暗い所が両方入る大きさにする。
 float veil=0.;
 if(clouds.y>0.){
  vec2 w=p.xy*vec2(.36,.27)-clouds.x*vec2(10.,4.);
  veil=clouds.y*smoothstep(-.25,.95,sin(w.x+sin(w.y))+cos(w.y*1.7)+.32*cos(2.2*w.x-w.y));
  direct*=1.-.9*veil;
 }
 float open=1.-cover;
 float outer=mix(night.w,1.,open*open);
 vec3 lit=sunColor*direct+skyColor*outer*(.62+.38*n.z)*(1.-.35*walk)*(1.-.32*veil);
 float shine=dot(n,normalize(sunDir+toEye));
 float glintSun=water&&shine>=.985?step(.55,dust(floor(p.xy*24.)+floor(mist.z*3.))):0.;
 vec3 spark=water?sunColor*direct*(crest*.22+.5*glintSun):sunColor*direct*b.a*.5*step(.93,shine);
 // 水たまりは空の明るさを映す。
 if(pool>0.){
  // ゆっくり流れる雲と、縁に集まる光。
  float drift=roll(p.xy*.42+vec2(mist.z*.05,p.z))*.65+roll(p.xy*1.5-vec2(mist.z*.12,0.))*.35;
  float glance=floor(smoothstep(.3,.72,drift)*4.+.5)/4.;
  spark+=pool*(vec3(dot(skyColor,vec3(.35,.5,.15)))*vec3(.86,.94,1.08)*(.05+.17*glance+.16*shore)+ring*(.12+.3*day));
 }
 float r=distance(p.xy,eye.xy);
 // 灯りのない夜は、慣れた目で周りだけが分かる。昼の屋内は窓の明かりで部屋の奥まで分かる。
 lit+=mix(night.rgb,max(night.rgb,vec3(.64,.68,.8)*day),cover)*smoothstep(max(12.5*cover,9.5+4.*max(day,eye.w)),3.,r)*(.6+.4*n.z);
 float ahead=dot(p.xy-eye.xy,vec2(-projection.y,projection.x));
 if(eye.w>0.){
  // 遠い所ほど空の光を落とし、手前の高い屋根は影絵に沈める。
  lit*=mix(1.,mix(.34,.8,day),smoothstep(5.,16.,r));
  lit*=mix(1.,mix(.42,.95,day),smoothstep(1.5,6.,ahead)*smoothstep(1.2,3.6,tall));
  // 昼は地面からの照り返しで、日陰の壁と屋根の裏にも色を残す。
  lit+=day*vec3(.4,.39,.42)*(.72+.28*dot(n.xy,vec2(.8,.6)))*smoothstep(.2,2.4,tall);
 }
 // 人物の足元は暗くし、輪郭の光は金属と濡れた物だけに乗せる。布と肌は艶を出さず、面の明るさで地面から離す。
 float slick=smoothstep(.22,.62,b.a);
 // 体が重なる所では、いちばん近い体の光だけを使い、群れを一つの塊に見せない。
 float edge=0.,near=0.,own=1.,nearest=9.;vec3 cold=vec3(0.);
 for(int i=0;i<bodyCount;i++){
  vec3 q=p-bodies[i].xyz;
  float far=length(q.xy),wide=max(.8,bodies[i].w*.46);
  if(far>wide+.3)continue;
  // 背の低い者は、足元とみなす高さも低くする。ネズミが影に埋もれないようにする。
  float low=min(1.,bodies[i].w*.9);
  // 足元の影。背後にいる者の大きさは、この影だけで伝わる。
  if(q.z<.1*low&&q.z>-.3)lit*=mix(.3,1.,smoothstep(.12,.54*clamp(bodies[i].w/1.9,1.,3.),far));
  else if(far<wide&&q.z>0.&&q.z<bodies[i].w+.3){
   near=1.;
   if(far<nearest){
    nearest=far;own=i==0?1.:0.;
    cold=i==0?vec3(0.):mix(vec3(.4,.4,.38),vec3(.34,.43,.46),slick)*mix(1.,1.3,day)*(mix(.72,.42,slick)+1.1*slick*pow(1.-abs(dot(n,toEye)),1.4))*smoothstep(.06*low,.3*low,q.z)*smoothstep(wide,wide*.7,far)*(1.-.5*direct)*mix(.4,1.,smoothstep(.5,1.6,r));
   }
   edge=max(edge,max(step(.5*low,z-by.y),step(.5*low,z-by.z))*(i==0?1.:.8));
  }
 }
 lit+=cold;
 // 主人公の体だけに弱い光を足し、暗い地面から輪郭を離す。
 lit+=mix(.25,1.,own)*vec3(.6,.6,.62)*mix(1.,.9,day)*(mix(.5,.12,slick)+.8*slick*pow(1.-abs(dot(n,toEye)),1.5))*smoothstep(.06,.22,tall)*smoothstep(2.3,2.,tall)*smoothstep(.95,.6,r)*(1.-.55*direct);
 // 角と上の縁に、当たっている光の色で1画素の照り返しを入れる。人物には専用の縁取りがある。
 float rim=0.;
 if(near==0.&&b.a>.1/255.&&!water){
  float under=texelFetch(bearing,at-ivec2(0,1),0).z*2.-1.;
  rim=.8*max(step(.14,z-by.z),max(step(.2,z-by.y),step(.2,z-by.x)));
  rim=max(rim,.8*step(.55,n.z)*step(under,.35)*step(abs(by.w-z),.12));
 }
 // 遮りの表と同じ順で、届いた灯りから色を加える。
 float fire=0.,search=0.;
 float haze=${mode === 'rain' ? '0.' : 'mist.x'};
 vec3 tint=fogColor*2.1+night.rgb*.12;
 if(lampCount>0)for(int i=0;i<lampCount;i++){
  if(distance(p.xy,lamps[i].xy)>=hues[i].w)continue;
  float power=beam(i,p-lamps[i].xyz,p.z,blur);
  if(power<=0.)continue;
  vec3 d=lamps[i].xyz-p;
  // 霧は人物の影を掛ける前の灯りで染める。
  if(haze>0.)tint+=hues[i].rgb*power*.16;
  if(directed(i))search+=power;
  else fire+=power;
  // 人物は灯りを遮り、その向こうへ長い影を落とす。
  for(int j=0;j<bodyCount;j++){
   vec2 a=bodies[j].xy-lamps[i].xy,w=-d.xy;
   float len=dot(w,w);
   if(dot(a,a)<.7||len<.01)continue;
   float t=dot(a,w)/len;
   if(t<=0.||t>=.985)continue;
   float high=mix(lamps[i].z,p.z,t)-bodies[j].z;
   if(high>bodies[j].w||high<0.)continue;
   float wide=length(a-w*t),soft=.05+.12*(1.-t);
   power*=1.-.9*smoothstep(.24+soft,.24-soft*.5,wide)*smoothstep(bodies[j].w,bodies[j].w-.3,high);
  }
  vec3 dir=normalize(d+vec3(0.,0.,.35));
  // 炎に近い所は黄色く、遠ざかるほど赤く沈む。
  float warm=clamp(length(d)/hues[i].w,0.,1.);
  vec3 glowing=hues[i].rgb*mix(vec3(1.04,1.34,1.3),vec3(1.1,.95,.66),smoothstep(.12,.75,warm));
  if(directed(i)){
   // 床すれすれを進む光なので、床にも斜めに当たるものとして扱う。
   dir=normalize(vec3(d.xy/max(length(d.xy),.01),.7));
   glowing=hues[i].rgb;
  }
  // 軒下の灯りは、その屋根の上へ抜けない。
  power*=1.-smoothstep(.7,1.5,-d.z)*step(.3,n.z);
  // 炎のすぐ近くは白く飛ばさず、色味も弱めて、肌と布と鋼の元の色を残す。
  float close=1.-smoothstep(.35,1.7,length(d));
  power*=1.-.45*close;
  // 人物は、灯りの真下に座っていても肌と服の色が見分けられるよう、もう少し離れた所まで弱める。
  float plain=.16*close;
  if(near>0.){
   float under=1.-smoothstep(.8,3.4,length(d));
   plain=.55*under;
   power*=1.-.4*under*(1.-close);
  }
  vec3 hue=mix(glowing,vec3(dot(glowing,vec3(.35,.5,.15))),plain);
  // 地面への灯りを弱め、その上に立つ物を浮かせる。
  power*=mix(1.,.8,step(tall,.2)*step(.4,n.z));
  // 水は灯りを散らさず、映すだけにする。
  lit+=hue*power*(.22+.95*max(0.,dot(n,dir)))*(water?mix(.22,.6,rough):1.);
  if((damp>0.||water)&&n.z>.7&&!directed(i)){
   // 灯りは、濡れた地面に手前へ伸びる筋として映る。
   float rise=max(d.z,.05)/toEye.z;
   vec2 miss=d.xy+toEye.xy*rise,away=normalize(toEye.xy);
   float side=dot(miss,vec2(-away.y,away.x)),along=dot(miss,away);
   float glint=exp(-side*side*mix(3.,6.,water?1.:pool)-along*along*.2)*(water?.9*(1.-rough*.6):mix(.3*damp*bare,1.15,pool))*(1.-smoothstep(hues[i].w*.6,hues[i].w,length(d)));
   if(glint>.01)spark+=hue*lamps[i].w*clear(int(storeys[i].z),-d.xy,0.,.02,.12)*glint*(water?step(.42,roll(vec2(dot(p.xy,projection.xy)*1.5,dot(p.xy,vec2(-projection.y,projection.x))*5.+mist.z*.5)))*.8:.55+.45*roll(floor(p.xy*24.)*.21+mist.z*.6));
  }
  spark+=hue*power*(water?.1:b.a*1.3)*smoothstep(mix(.7,.93,b.a),1.,dot(n,normalize(dir+toEye)));
 }
 // 火に照らされた所は、目の届く範囲の外でも見える。
 if(fire>.05)view=max(view,shines(p)*smoothstep(.05,.45,fire));
 // 一方を照らす光は、物陰に隠れたままでも床のどこを通るか分かるようにする。
 view=max(view,eye.w*smoothstep(.05,.6,search));
 // 人物のすぐ外側を1画素だけ沈め、明るい石畳の上でも形を読めるようにする。
 float hem=0.;
 by-=z;
 if(any(greaterThan(by,vec4(.12))))for(int i=0;i<4&&bodyCount>0;i++){
  float gap=by[i];
  if(gap<.12)continue;
  vec3 w=p+toEye*gap;
  for(int j=0;j<bodyCount;j++)if(distance(w.xy,bodies[j].xy)<max(.75,bodies[j].w*.44)&&w.z-bodies[j].z>.08&&w.z-bodies[j].z<bodies[j].w+.4)hem=1.;
 }
 lit*=1.-.62*hem;
 vec3 c=(tile.rgb*(1.+.55*rim)+.035*rim)*lit+spark+ichor*.55;
 if(rippling>0.&&abs(p.z-ripple.z)<.5&&n.z>.5){
  // 輪が通った床では、張り巡らされた血管が内側から光る。
  float at=distance(p.xy,ripple.xy),rim=smoothstep(.55,0.,abs(at-ripple.w)),wake=smoothstep(3.6,0.,ripple.w-at)*step(at,ripple.w);
  vec2 q=floor(p.xy*24.)/24.;
  float vein=1.-smoothstep(0.,.12,abs(roll(q*1.3+3.)-.5)),fine=1.-smoothstep(0.,.1,abs(roll(q*3.1+9.)-.5));
  c+=rippling*(rim*(.35+.65*max(vein,fine))*vec3(1.1,.5,.1)+wake*(vein+.5*fine)*vec3(.75,.16,.03));
 }
 // 床板の継ぎ目から、下の階の灯りが筋になって漏れる。
 if(leaking.x>0&&p.z<boards.w-.012&&p.z>boards.w-.1){
  float across=-dot(p.xy-boardsAt,boards.xy)/boards.z/.28,plank=floor(across);
  if(fract(across)<.14){
   float from=0.,along=dot(p.xy-boardsAt,vec2(boards.y,-boards.x));
   for(int i=0;i<leaking.x;i++){vec2 d=p.xy-leaks[i].xy;from+=leaks[i].z*(.93+.07*sin(mist.z*9.+float(i)*2.))/(1.+dot(d,d)/(1.+leaks[i].w*.5));}
   for(int i=0;i<leaking.y;i++)from*=smoothstep(.2,.75,distance(p.xy,shades[i]));
   // 板の反りで、隙間の広さが所々で変わる。
   float open=smoothstep(.3,.62,roll(vec2(along*.9,plank*3.7)));
   c+=vec3(1.25,.56,.17)*min(from,1.3)*open*view;
  }
 }
 if(alarm>0.){
  // 詰め寄る者は主人公を目立たせるために暗く沈めるが、攻撃を溜めている者は沈めない。
  // 今当たっている灯りや月の光を、振り上げた腕や背の縁に強く拾わせる。
  c=c*(1.+.1*alarm)+alarm*edge*min(lit,vec3(1.2))*(tile.rgb*.4+.09);
  if(aided>0.){
   // 設定で選んだ時だけ、見やすさのために輪郭を引く。
   float border=0.;
   for(int i=0;i<4;i++){
    float o=texelFetch(bearing,at+ivec2(i==0?1:i==1?-1:0,i==2?1:i==3?-1:0),0).a;
    if(o<.885||o>.99)border=max(border,i==3?.35:i==2?1.:.8);
   }
   c=mix(c*mix(1.,.6,pressed.x),vec3(.95,.62,.3)*mix(.5,1.1,alarm),border);
  }
 }else if(pressed.y>0.||distance(gl_FragCoord.xy,subject.xy)<2.2*subject.z){
  // 群れに囲まれた時と、斑な背景に紛れる時は、主人公の輪郭を明るい線と暗い線で囲む。
  float lost=texelFetch(cluttered,ivec2(0),0).r;
  float line=max(pressed.y,.85*lost);
  float border=0.;
  for(int i=0;i<4;i++){
   int o=int(texelFetch(albedo,at+ivec2(i==0?1:i==1?-1:0,i==2?1:i==3?-1:0),0).a*255.+.5);
   if((o>128)!=self)border=1.;
  }
  if(self)c=c*(1.+.3*lost*(1.-pressed.y))+line*border*(tile.rgb*.9+vec3(.3,.25,.17));
  // 囲む者は色と明るさを抑え、主人公だけを浮かせる。
  else if(near>0.)c=mix(c,vec3(dot(c,vec3(.35,.5,.15)))*vec3(.92,.96,1.04),.45*pressed.x)*(1.-.42*pressed.x)*(1.-line*.75*border);
  else c*=1.-line*.75*border;
 }
 c+=edge*mix(.22,1.,slick)*(tile.rgb*.55+.1)*mix(vec3(.6,.85,1.35),vec3(.42,.45,.5),day);
 if(haze>0.){
  // 足元を這う霧。灯りのそばでは、その色に染まる。
  vec2 w=p.xy*.17+vec2(mist.z*.05,-mist.z*.03);
  float bank=sin(w.x*1.3+sin(w.y*1.7+mist.z*.04))+sin(w.y*2.1+1.7*sin(w.x*.9))+.5*sin(w.x*3.7+w.y*2.9+mist.z*.09);
  float veil=haze*smoothstep(-.4,2.1,bank)*exp(-max(tall,0.)*.75)*smoothstep(2.5,9.,r);
  c=mix(c,tint,min(veil,.9));
 }
 float air=1.-exp(-r*fog);
 c=mix(c,fogColor*mix(.25,1.,open),air);
 // 見えない所では、一度見た地形だけを冷たく暗い輪郭で残す。
 float grey=dot(tile.rgb,vec3(.35,.5,.15));
 // 高い屋根は、まだ近づいていなくても瓦の模様まで見せる。
 float familiar=max(known(p,open),mix(.6*open,.85,day)*eye.w*step(eye.z+mix(2.35,.5,day),p.z));
 // 昼の外では、見えない面にも色を少し残し、手前の屋根や梢を黒い塊にしない。
 vec3 dull=mix(vec3(grey),tile.rgb,mix(.34,.5,day))*(1.+2.*day*eye.w);
 vec3 past=dull*mix(dim,vec3(.43,.42,.41),day)*(.3+.7*max(n.z,.3+.35*max(0.,-n.x+n.y)))*mix(1.,familiar,mix(.52,.88,day*eye.w))*mix(2.8-1.05*eye.w,mix(4.2,3.,eye.w),day);
 // 昼の屋外では、まだ見ていない先も黒い穴にせず、煤の靄に沈める。
 past+=eye.w*fogColor*mix(.75,1.,day)*(.2+mix(1.4,.3,day)*grey*open)*(1.-familiar);
 // 目が慣れるのは足元と傍の壁まで。火の色や、見えない通路の先には足さない。
 float dark=(1.-day*(1.-.18*cover))*(1.-smoothstep(.04,.44,fire));
 float nearby=(1.-smoothstep(1.45,4.35,r))*(1.-smoothstep(.85,2.15,abs(tall)));
 float shadowed=1.-smoothstep(.08,.32,max(c.r,max(c.g,c.b)));
 vec3 detail=(.32*c+vec3(.011,.016,.021))*dark*nearby*shadowed;
 c+=detail;
 past+=detail*.45*familiar;
 // 明るい面は色を残したまま頭を抑え、白い布や骨の凹凸を飛ばさない。
 float top=max(c.r,max(c.g,c.b));
 if(top>.62)c*=(.62+.38*(1.-exp(-(top-.62)/.5)))/top;
 // 見えない所を、見えている時より明るくしない。
 float most=mix(.7,.85,day*eye.w)*dot(c,vec3(.35,.5,.15))+.012,mine=dot(past,vec3(.35,.5,.15));
 past*=mix(1.,min(1.,most/max(mine,.001)),day*max(eye.w,open));
 // 屋外は、見えない所も今の光の色のまま沈め、見える範囲の縁を円や扇に見せない。
 past=mix(past,c*mix(.92,.8,eye.w),mix(open,mix(.5,.8,smoothstep(0.,.3,day)),eye.w));
 // 地下の高い所は、天井の闇に溶かす。灯りの届く所と、見上げるほど大きな者は残す。
 if(cave==1){
  float roof=5.;
  for(int i=0;i<bodyCount;i++){float b=bodies[i].w;if(b>5.)roof=max(roof,mix(5.,b+1.,smoothstep(b*.6,b*.35,distance(p.xy,bodies[i].xy))));}
  float up=1.-.94*smoothstep(roof,roof+3.4,tall)*smoothstep(.5,.06,fire);c*=up;past*=up;
 }
 // 靄の濃さは画面上の遠さで決め、手前の高い屋根だけが霞まないようにする。
 float far=min(r,distance(p.xy-toEye.xy*(max(tall,0.)/toEye.z),eye.xy));
 vec3 shown=mix(mix(past,c,view),beyond,eye.w*smoothstep(22.,31.,far));
 // 夜の屋外では、火の届かない暗い所を青へ寄せ、黒い塊にしない。血の赤は残す。
 if(cave==0){
  float red=smoothstep(.1,.45,(shown.r-max(shown.g,shown.b))/max(shown.r,.001));
  float gloom=eye.w*dark*(1.-red)*smoothstep(.15,.015,dot(shown,vec3(.35,.5,.15)));
  shown=mix(shown,shown*vec3(.84,1.03,1.9)+vec3(.0002,.001,.005),gloom);
 }
 outputColor=vec4(shown,1.);
}
`
  )
}
// 不動の面の日影を、日差しが動いた時や背景がずれた時に求め直す。
export const shade = (shading: string) =>
  version +
  locate +
  shading +
  `
uniform sampler2D albedo,bearing,depth;
uniform vec4 scoop;
out vec4 outputColor;
void main(){
 ivec2 at=ivec2(gl_FragCoord.xy);
 if(texelFetch(albedo,at,0).a<.47){outputColor=vec4(0.);return;}
 vec3 p=locate(gl_FragCoord.xy,front(depth,at));
 // 主人公を見せるために掘った所。影の図には掘る前の地面があり、そのままでは真っ暗になる。
 if(scoop.xy!=vec2(0.)&&dot(p.xy,scoop.xy)>scoop.z-.08&&p.z<scoop.w+.3)p.z+=2.5;
 vec3 n=normalize(texelFetch(bearing,at,0).xyz*2.-1.);
 outputColor=vec4(layers(p+n*.32,n,.7+1.1*step(.2,n.z)*step(n.z,.78)));
}
`
export { mapScale }
