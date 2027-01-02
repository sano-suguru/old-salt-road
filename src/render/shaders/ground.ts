import { special, states, steps, tone } from '../../art/tones.ts'
import { bump, sunk, walls } from '../../world/turf.ts'
import { deepen, placing, ringMetres, supplest, travelling, version } from './common.ts'

const ring = ringMetres * 24
// 地面。粗い網で上側を覆い、画素ごとに1/24 mの升を進んで起伏に当てる。
export const groundVertex =
  version +
  `
layout(location=0) in vec2 node;
uniform sampler2D base;
uniform vec3 plot;
${placing}
out vec3 world;
void main(){
 ivec2 n=ivec2(plot.xy+node);
 vec2 b=texelFetch(base,n&${ringMetres - 1},0).rg;
 world=vec3(plot.xy+node,stage>0?b.r:max(b.r+plot.z-${sunk}+.06,b.g+.03));
 gl_Position=place(world);
}
`
export const groundShadow = version + placing + deepen + `in vec3 world;void main(){deepen(world);}`
export const groundColor =
  version +
  placing +
  travelling +
  deepen +
  `
uniform sampler2D turf;
uniform sampler2D base;
uniform sampler2D swatch;
uniform int limit;
uniform vec3 plot;
// 主人公を隠している手前の岸や斜面を、足元の高さまで下げて描く。xyz は手前の側を分ける面、w はその高さ。
uniform vec4 scoop;
in vec3 world;
layout(location=0) out vec4 surface;
layout(location=1) out vec4 facing;
vec4 corners;
vec4 levels4;
ivec2 tile=ivec2(-99999);
// 環の一辺は2の累乗ではないので、余りで折り返す。
ivec2 wrap(ivec2 c){return ((c%${ring})+${ring})%${ring};}
float under(vec2 p){
 ivec2 n=ivec2(floor(p));
 if(n!=tile){
  tile=n;
  vec2 a=texelFetch(base,n&${ringMetres - 1},0).rg,b=texelFetch(base,(n+ivec2(1,0))&${ringMetres - 1},0).rg;
  vec2 c=texelFetch(base,(n+ivec2(0,1))&${ringMetres - 1},0).rg,d=texelFetch(base,(n+1)&${ringMetres - 1},0).rg;
  corners=vec4(a.r,b.r,c.r,d.r);levels4=vec4(a.g,b.g,c.g,d.g);
 }
 vec2 f=p-vec2(n);
 return mix(mix(corners.x,corners.y,f.x),mix(corners.z,corners.w,f.x),f.y);
}
float node(ivec2 n){return texelFetch(base,n&${ringMetres - 1},0).r;}
vec2 tip(ivec2 n){return vec2(node(n+ivec2(1,0))-node(n-ivec2(1,0)),node(n+ivec2(0,1))-node(n-ivec2(0,1)))*.5;}
// 地形の傾き。1 m の升ごとに一つの値にすると、溝の縁に三角の影が並ぶので、升をまたいで混ぜる。
vec2 incline(vec2 p){
 ivec2 n=ivec2(floor(p));
 vec2 f=p-vec2(n);
 return mix(mix(tip(n),tip(n+ivec2(1,0)),f.x),mix(tip(n+ivec2(0,1)),tip(n+1),f.x),f.y);
}
// 水面。流れは床と一緒に傾くので、四隅の高さをつなぐ。
float pool(vec2 p){
 vec4 l=levels4;
 if(min(min(l.x,l.y),min(l.z,l.w))<-90.)return max(max(l.x,l.y),max(l.z,l.w));
 vec2 f=p-vec2(tile);
 return mix(mix(l.x,l.y,f.x),mix(l.z,l.w,f.x),f.y);
}
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float value(vec2 p){
 vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float value(vec3 p){
 float i=floor(p.z),f=p.z-i;f=f*f*(3.-2.*f);
 return mix(value(p.xy+i*17.3),value(p.xy+(i+1.)*17.3),f);
}
// 水際の地面の濡れ具合。水面に近い高さほど濡れ、境は入り組む。
// 水位は岸のすぐ先で途切れるので、1 m 先の点まで見て、水からの近さを升の間でつなぐ。
float damp(vec2 p,float z){
 ivec2 n=ivec2(floor(p));
 vec2 f=p-vec2(n);
 float level=-99.;
 vec4 by=vec4(0.);
 for(int j=-1;j<3;j++)for(int i=-1;i<3;i++){
  float l=texelFetch(base,(n+ivec2(i,j))&${ringMetres - 1},0).g;
  if(l<-90.)continue;
  level=max(level,l);
  bvec4 side=bvec4(i<2&&j<2,i>-1&&j<2,i<2&&j>-1,i>-1&&j>-1);
  by=max(by,vec4(side));
 }
 if(level<-90.)return 0.;
 float near=mix(mix(by.x,by.y,f.x),mix(by.z,by.w,f.x),f.y);
 return near*smoothstep(.3,.02,z-level+.16*(value(p*2.3)-.5)+.07*(value(p*9.)-.5));
}
// 岩壁の面。u は壁に沿う向き。曲がった壁では向きが途中で切り替わるので、
// 継ぎ目が目立つ肉と骨は、壁の中の位置 w から模様を作る。
int wall(int kind,vec3 w,float u,out float push){
 push=0.;
 vec2 c=floor(vec2(u,w.z)*24.)/24.;
 vec3 e=floor(w*24.)/24.;
 float n=value(c*vec2(2.1,3.)),m=value(c*9.);
 if(kind==${walls.block}){
  float row=floor(c.y/.31),k=c.x/.58+mod(row,2.)*.5+hash(vec2(row,3.))*.3,col=floor(k);
  vec2 e=vec2(fract(k)*.58,c.y-row*.31);
  float id=hash(vec2(col,row));
  float edge=min(min(e.x,.58-e.x),min(e.y,.31-e.y));
  if(edge<.035)return ${tone.stone}+1;
  if(e.y>.24)push=.3;
  return (id>.88?${tone.sandstone}:id<.16?${tone.cobble}:${tone.stone})+int(clamp(2.6+id*1.6+(n-.5)*3.+push*3.,0.,9.));
 }
 if(kind==${walls.timber}){
  float col=floor(c.x/.27),e=fract(c.x/.27)*.27,id=hash(vec2(col,7.));
  if(e<.03)return ${tone.timber};
  if(abs(c.y-1.9)<.09||abs(c.y-.25)<.07)return ${tone.timber}+5;
  return ${tone.drift}+int(clamp(1.8+id*2.6+(value(vec2(c.x*16.,c.y*1.4))-.5)*3.,0.,9.));
 }
 if(kind==${walls.flesh}){
  m=value(e*9.);
  float fold=value(e*vec3(1.4,1.4,2.4)),line=value(e*vec3(5.,5.,1.5)+fold*4.);
  if(line>.8&&fold>.62)return ${special.ember}+int(m*3.9);
  // ひだの谷。
  float crease=abs(value(e*vec3(1.9,1.9,.8)+fold*1.2+31.)-.5);
  if(crease<.014)return ${tone.flesh};
  return (line>.74?${tone.pallor}:${tone.flesh})+int(clamp(.6+fold*3.4+line*1.6-1.6*smoothstep(.07,.014,crease),0.,9.));
 }
 if(kind==${walls.bone}){
  // 彫り抜いた神の骨。縦の繊維、重なった層の段、海綿のような孔、下へ流れた汚れで見せる。
  n=value(e*vec3(1.7,1.7,3.));m=value(e*9.);
  float fibre=value(e*vec3(12.,12.,1.3)+n*2.),old=value(e*vec3(.6,.6,.5)+3.);
  float layer=fract(e.z/1.7+(e.x-e.y)*.15+n*1.3+old*1.4);
  float shade=1.6+old*2.2+(fibre-.5)*2.6+(m-.5)*1.2+(layer>.95?1.4:layer<.05?-1.4:0.);
  float streak=value(e*vec3(4.,4.,.35)+7.);
  shade-=2.2*smoothstep(1.1,.1,e.z+streak*.5)+1.6*smoothstep(.62,.85,streak);
  if(abs(value(e*vec3(2.,2.,.7)+11.)-.5)<.012)return ${tone.bone};
  float sponge=value(e*vec3(.7,.7,1.1)+21.);
  float hole=value(e*vec3(7.,7.,3.6))-.7*(1.-.32*smoothstep(.45,.75,sponge))-.13;
  if(hole>.06)return ${tone.bone};
  if(hole>0.)shade-=2.4;
  else if(hole>-.05&&sponge>.5)shade+=.9;
  return (old<.34&&n<.5?${tone.earth}:${tone.bone})+int(clamp(shade+(old<.34&&n<.5?3.:0.),0.,9.));
 }
 if(kind==${walls.dirt})return (n>.7?${tone.stone}:${tone.earth})+int(clamp(1.8+n*3.+(m-.5)*3.,0.,9.));
 // 岩は段になった大きな面と、細い割れ目で見せる。
 float shelf=floor(c.y/.42+n*1.8),face=hash(vec2(floor(c.x/.9+hash(vec2(shelf,1.))*3.),shelf));
 float seam=fract(c.y/.42+n*1.8);
 return (value(c*1.3+9.)>.76?${tone.moss}:${tone.stone})+int(clamp(1.4+face*2.6+(seam>.86?1.6:seam<.1?-1.2:0.)+(m-.5)*1.6,0.,9.));
}
// 壁の向き。升の段の向きをそのまま使うと、斜めの壁に縦縞が出るので、周りの升から求める。
vec2 lean(ivec2 cell,vec2 flat_){
 vec2 sum=vec2(0.);
 for(int k=0;k<36;k++){
  float a=float(k)*.5236+float(k/12)*.1745;
  vec2 d=vec2(cos(a),sin(a));
  if((int(texelFetch(turf,wrap(cell+ivec2(round(d*(4.+4.*float(k/12))))),0).a*255.+.5)&7)==0)sum+=d;
 }
 return length(sum)>.5?normalize(sum):flat_;
}
void main(){
 vec3 v=heading();
 vec2 dir=v.xy*24.;
 vec2 at=world.xy*24.;
 ivec2 cell=ivec2(floor(at)),go=ivec2(sign(dir));
 vec2 inv=1./dir;
 vec2 next=(vec2(cell+max(go,ivec2(0)))-at)*inv,leap=abs(inv);
 vec2 away=normalize(v.xy);
 float t=0.,wet=-1.,sink=0.;
 int side=-1;
 vec4 found=vec4(0.);
 bool got=false,was=false,cut=false;
 float top=0.;
 for(int i=0;i<900;i++){
  vec4 q=texelFetch(turf,wrap(cell),0);
  int kind=int(q.a*255.+.5)&7;
  float rise=q.b*${(255 * bump).toFixed(5)};
  float h=under((vec2(cell)+.5)/24.);
  bool low=dot((vec2(cell)+.5)/24.,scoop.xy)>scoop.z;
  if(low)h=min(h,scoop.w);
  cut=was&&!low;
  was=low;
  float z=world.z+v.z*t,out_=min(next.x,next.y),end=world.z+v.z*out_;
  // 手前の壁は低くなるだけなので、視線が上を通れば切った後も当たらない。
  // そこで水に触れるなら水面も壁より高い。掘った断面の色には切った後の高さが要る。
  if(kind>0&&(cut||min(z,end)<=h+rise-${sunk})){
   for(int j=1;j<5;j++){
    ivec2 to=cell+ivec2(away*float(j)*${(24 * 0.85).toFixed(2)});
    if((int(texelFetch(turf,wrap(to),0).a*255.+.5)&7)==0){rise=min(rise,.42+.1*hash(vec2(cell/7)));break;}
   }
  }
  top=h+rise-${sunk};
  // 視線と平行に近い斜面では層を抜けるまで長い。層にいる間は続ける。
  if(i>limit&&z>h+plot.z&&!low)break;
  if(wet<0.){
   float level=pool((vec2(cell)+.5)/24.);
   if(level>-90.&&end<=level&&top<level)wet=clamp((world.z-level)/-v.z,t,out_);
  }
  if(z<=top&&i>0){got=true;found=q;break;}
  if(end<top){t=max(t,(world.z-top)/-v.z);side=-1;got=true;found=q;break;}
  t=out_;
  if(next.x<next.y){next.x+=leap.x;cell.x+=go.x;side=0;}
  else{next.y+=leap.y;cell.y+=go.y;side=1;}
 }
 if(!got&&wet<0.)discard;
 vec3 hit=world+v*t;
 int code=int(found.a*255.+.5),kind=code&7,row=(code>>3)*${states};
 int ink=int(found.r*255.+.5);
 // なだらかな坂も升ごとの段になる。草や石の段でなければ、上の面として照らして縞を出さない。
 if(side>=0&&kind==0){
  vec4 q=texelFetch(turf,wrap(cell-(side==0?ivec2(go.x,0):ivec2(0,go.y))),0);
  if((int(q.a*255.+.5)&7)==0&&abs(q.b-found.b)*${(255 * bump).toFixed(5)}<.02)side=-1;
 }
 vec3 n;
 if(cut){
  n=vec3(0.,0.,1.);
  // 主人公を見せるために掘った土の断面。一色に塗ると、地面に黒い板が載って見える。
  float deep=top-hit.z;
  if(deep>.12){
   vec3 e=floor(hit*24.)/24.;
   float line=e.z*2.6+value(e*vec3(.9,.9,1.))*2.2,grain=value(e*vec3(9.,9.,14.)),stone=value(e*vec3(4.6,4.6,6.4)+40.);
   float layer=hash(vec2(floor(line),5.)),lift=fract(line)<.12?-1.2:0.;
   ink=stone>.74?${tone.stone}+int(clamp(1.8+(stone-.74)*18.+grain*1.6-deep*.4,0.,7.))
    :(layer>.62?${tone.clay}:${tone.earth})+int(clamp(3.+layer*1.4+lift+(grain-.5)*4.6-min(deep*.8,1.3),0.,7.));
  }
 }else if(side>=0){
  n=side==0?vec3(-float(go.x),0.,0.):vec3(0.,-float(go.y),0.);
  // 岩の中の切り口は、傾いた所の段も側面を描かない。
  if(kind>0&&ink==${special.cut})n=vec3(0.,0.,1.);
  else if(kind>0){
   float push;
   // 肉の壁は、向きを測る升を高さごとにずらす。同じ向きが縦に続くと、灯りで縦縞が出る。
   vec2 stray=kind==${walls.flesh}?vec2(value(hit*vec3(3.,3.,4.5)),value(hit*vec3(3.,3.,4.5)+57.))-.5:vec2(0.);
   n.xy=lean(cell+ivec2(round(stray*14.)),n.xy);
   ink=wall(kind,vec3(hit.xy,hit.z-top+3.),abs(n.x)>abs(n.y)?hit.y:hit.x,push);
   n=normalize(n+vec3(0.,0.,push*.8));
   if(kind==${walls.flesh}){
    // 垂れたひだの起伏。灯りを当てた時に、平らな板に見えないようにする。
    vec3 e=vec3(hit.xy,hit.z)*vec3(2.6,2.6,2.1)+value(hit*1.3)*1.5;
    float here=value(e);
    n=normalize(n+1.2*vec3(here-value(e+vec3(.35,0.,0.)),here-value(e+vec3(0.,.35,0.)),here-value(e+vec3(0.,0.,.35))));
   }
  }else if(ink==${special.water})n=vec3(0.,0.,1.);
  else{
   n=normalize(n*.4+vec3(0.,0.,1.));
   // 草や石の側面は、根元ほど暗い。
   if(ink<240)ink-=min(ink%${steps},int((top-hit.z)*(ink/${steps}==${tone.hay}/${steps}||ink/${steps}==${tone.moss}/${steps}||ink/${steps}==${tone.ivy}/${steps}?13.:7.)));
  }
 }else if(kind>0){
  // 低く切った壁の上は、切り口として暗く塗る。
  n=vec3(0.,0.,1.);
  if(top<under((vec2(cell)+.5)/24.)+1.5)ink=${special.cut};
 }else{
  int way=int(found.g*255.+.5);
  vec2 q=vec2(way&15,way>>4)/7.5-1.;
  n=normalize(vec3(q,1.-abs(q.x)-abs(q.y)));
 }
 vec2 p=(vec2(cell)+.5)/24.;
 // 地形の傾きを向きに足す。
 vec2 slope=incline(p);
 if(side<0||kind==0)n=normalize(vec3(n.xy-slope*n.z,n.z));
 vec4 c=texelFetch(swatch,ivec2(ink,row),0);
 // 雨水の溜まりも、深い水と同じ濁りに寄せる。
 if(ink==${special.water})c.rgb=mix(c.rgb,vec3(.062,.074,.08),.75);
 if(wet>=0.){
  vec3 over=world+v*wet;
  float deep=max(0.,got?(over.z-hit.z):2.);
  vec3 murk=mix(vec3(.075,.105,.13),texelFetch(swatch,ivec2(${tone.moss}+3,row),0).rgb*.6,.35);
  c.rgb=mix(c.rgb*.72,murk,clamp(1.-exp(-deep*deep*9.),.04,.97));
  deepen(over);
  surface=vec4(c.rgb,1.);
  // 向きの代わりに深さを渡し、波を岸に寄せるのに使う。
  facing=vec4(min(1.,deep*.25),.5,1.,150./255.);
  return;
 }
 deepen(hit);
 if(c.a>.99){
  surface=vec4(c.rgb,0.);
  facing=vec4(.5,.5,1.,ink>=${special.ember}&&ink<=${special.spark}?.35:.25);
  return;
 }
 if(kind==0&&!cut){
  float soak=floor(damp(p,hit.z)*3.+.5)/3.;
  c.rgb=mix(c.rgb,c.rgb*mix(vec3(.5),c.rgb/max(dot(c.rgb,vec3(.35,.5,.15)),.01)*.55,.5),soak);
 }
// 草の葉だけが、伸びた分だけしなる。
 int band=ink/${steps}*${steps}+1;
 bool grass=kind==0&&!cut&&(band==${tone.moss}||band==${tone.hay}||band==${tone.ivy});
 float blade=grass?clamp((found.b*${(255 * bump).toFixed(5)}-${sunk}-.05)*.55/${supplest},0.,.5):0.;
 surface=vec4(c.rgb,1.-.5*blade);
 facing=vec4(n*.5+.5,c.a);
}
`
