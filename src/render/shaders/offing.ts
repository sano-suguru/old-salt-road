import { isle } from '../isle.ts'
import { H, W } from '../screen.ts'
import { surge, version } from './common.ts'

// 護送の舟から見る沖。焼いた遠景の光を脈打たせ、海を毎コマ描く。
// ahead が1の時は、前に島がある。0の時は、出てきた陸を振り返っている。
export const offing =
  version +
  `
uniform sampler2D isle,isleGlow;
uniform float ahead,seconds,beat,alive,row;
// 舳先の灯りの、画面の位置と明るさ。
uniform vec3 lantern;
// 鼓動の時計と、光の強さ。
uniform vec2 flow;
out vec4 outputColor;
float speck(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float soft(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(speck(i),speck(i+vec2(1,0)),f.x),mix(speck(i+vec2(0,1)),speck(i+vec2(1,1)),f.x),f.y);}
float cloud(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*soft(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.7;a*=.5;}return s;}
${surge}const vec2 moon=vec2(${isle.moon.x}.,${isle.moon.y}.);
// 出てきた陸の側。低い雲と、岸に残る数えるほどの灯り。
vec3 behind(vec2 p){
 float up=(row-p.y)/row,n=cloud(vec2(p.x*.011+seconds*.012,up*3.1)),m=cloud(vec2(p.x*.026-seconds*.02,up*9.)+7.);
 vec3 c=mix(vec3(.105,.118,.15),vec3(.028,.032,.046),smoothstep(-.05,.9,up));
 c=mix(c,vec3(.15,.165,.20),smoothstep(.42,.75,n*.7+m*.3)*(1.-.6*up));
 c=mix(c,vec3(.03,.034,.048),smoothstep(.5,.8,m)*.6);
 float shore=row-5.-12.*cloud(vec2(p.x*.013,3.))-4.*cloud(vec2(p.x*.06,8.)),land=smoothstep(shore-1.,shore+1.,p.y);
 c=mix(c,vec3(.036,.042,.06),land*.9);
 vec2 g=floor(p*.5);
 if(land>.5&&speck(g)>.985&&p.y>shore+3.)c=vec3(.55,.33,.13)*(.4+.6*speck(g+4.));
 return mix(c,vec3(.10,.115,.145),smoothstep(26.,0.,abs(p.y-row+3.))*.6);
}
vec3 coast(vec2 p){
 if(ahead<.5)return behind(p);
 ivec2 at=ivec2(clamp(p,vec2(0.),vec2(${isle.w - 1}.,${isle.row - 1}.)));
 vec3 c=texelFetch(isle,at,0).rgb,g=texelFetch(isleGlow,at,0).rgb;
 // 雲は空だけをゆっくり流れる。
 c*=1.-.30*step(.75,g.b)*smoothstep(.46,.72,cloud(vec2(p.x*.008-seconds*.006,p.y*.03)));
 float red=g.r*g.r*3.1*alive*(.45+.55*beat);
 c=sqrt(c*c+red*vec3(1.,.17,.05)*.62);
 // 胸の奥から岩の割れ目を伝って、鼓動の光が外へ走る。先頭は少し不ぞろいにする。
 float vein=g.b>.75?0.:g.b*2.;
 if(vein>0.){
  float far=length((p-vec2(296.,190.))*vec2(1.,1.2))+24.*cloud(p*.03);
  float k=vein*alive*(.16+1.25*flow.y*surge(flow.x-far/300.,.5));
  c+=k*vec3(.98,.10+.34*k,.10*k);
 }
 float flick=.82+.18*sin(seconds*(1.1+2.*speck(vec2(at)))+40.*speck(vec2(at)+3.));
 c=max(c,g.g*alive*flick*vec3(1.,.74,.42));
 // 窓の灯りが霧ににじむ。
 float near=0.;
 for(int i=0;i<12;i++){float a=float(i)*2.4,r=1.5+float(i)*.75;near+=texelFetch(isleGlow,clamp(at+ivec2(cos(a)*r,sin(a)*r),ivec2(0),ivec2(${isle.w - 1},${isle.row - 1})),0).g/(1.+r*.35);}
 return c+near*alive*vec3(.115,.062,.024);
}
vec3 haze(vec2 p){float m=ahead*exp(-length(vec2((p.x-moon.x)*.6,p.y-row+40.))/120.);return mix(vec3(.13,.145,.18),vec3(.38,.42,.52),m*.8+.2*ahead);}
void main(){
 vec2 p=vec2(gl_FragCoord.x,${H}.-gl_FragCoord.y);
 vec3 c;
 if(p.y<row){
  c=coast(p);
  float bank=smoothstep(.40,.72,cloud(vec2(p.x*.012+3.-seconds*.02,p.y*.05)))*exp(-pow((p.y-row+4.)/13.,2.));
  c=mix(c,haze(p),bank*.6);
  // 肋骨の間を回る鳥。大きさの手掛かりになる。
  if(ahead>.5)for(int i=0;i<7;i++){
   float f=float(i)*1.7;
   vec2 at=vec2(190.+mod(float(i)*67.,230.),66.+mod(float(i)*23.,40.));
   at+=vec2(16.*sin(seconds*.16+f),6.*cos(seconds*.23+f*2.));
   vec2 d=floor(p)-floor(at);
   float wing=sin(seconds*(5.+mod(f,2.))+f*3.)*step(.0,sin(seconds*.7+f)+.4);
   float far=mod(float(i),2.)<.5?1.:2.;
   if(abs(d.x)<=far&&d.y==-floor(abs(d.x)*wing+.5))c=vec3(.05,.05,.07);
  }
 }else{
  float down=p.y-row,dist=min(${isle.focal}.*.09/max(down,.4),60.),near=smoothstep(9.,.3,dist);
  vec2 w=vec2((p.x-${W / 2}.)*dist/${isle.focal}.,dist);
  vec2 q=w*vec2(9.,26.)+vec2(seconds*.35,-seconds*1.1);
  vec2 e=vec2(.45,0.);
  float a=cloud(q*.35)+.5*cloud(q),ax=cloud((q+e)*.35)+.5*cloud(q+e),ay=cloud((q+e.yx)*.35)+.5*cloud(q+e.yx);
  float rough=mix(.35,1.,near);
  vec3 d=normalize(vec3((p.x-${W / 2}.)/${isle.focal}.,-down/${isle.focal}.,-1.)),n=normalize(vec3((a-ax)*.42*rough,1.,(a-ay)*.5*rough)),r=reflect(d,n);
  r.y=abs(r.y)+.004;
  vec2 from=vec2(${W / 2}.+r.x/-r.z*${isle.focal}.,row-r.y/-r.z*${isle.focal}.);
  vec3 s=coast(vec2(from.x,max(from.y,2.)));
  float fr=.12+.88*pow(1.-max(dot(n,-d),0.),4.);
  c=mix(vec3(.026,.034,.052),s,fr*.86);
  // 月の道と、胸の光の落ちた所。
  float path=exp(-pow((p.x-moon.x+sin(p.y*.21)*3.)/(16.+down*.52),2.)),gleam=smoothstep(.55,.74,cloud(vec2(p.x*.09,p.y*.62-2.-seconds*.5)+a*.8));
  c+=ahead*vec3(.50,.54,.60)*path*gleam*smoothstep(150.,0.,down);
  float blood=exp(-pow((p.x-296.)/(20.+down*.35),2.))*smoothstep(.5,.72,cloud(vec2(p.x*.08+9.,p.y*.7-seconds*.5)));
  c+=ahead*alive*(.4+.6*beat)*vec3(.62,.11,.04)*blood*smoothstep(95.,2.,down);
  c+=(1.-ahead)*vec3(.07,.08,.10)*smoothstep(.62,.8,cloud(vec2(p.x*.035,p.y*.34)+a))*smoothstep(0.,40.,down);
  // 舳先の灯りの筋。
  if(lantern.z>0.&&p.y>lantern.y){
   float fall=p.y-lantern.y,wide=5.+fall*.13;
   c+=lantern.z*vec3(.95,.46,.16)*exp(-pow((p.x-lantern.x+3.*sin(p.y*.5-seconds*2.))/wide,2.))*(smoothstep(.46,.62,cloud(vec2(p.x*.12,p.y*.7-seconds*.6)))*.9+.05)*smoothstep(170.,40.,fall);
  }
  c=mix(c,haze(p),(ahead>.5?.62:.4)*exp(-down/5.));
 }
 outputColor=vec4(c,1.);
}
`
