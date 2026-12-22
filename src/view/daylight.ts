import { H, W } from './pixels'

// 遠近の霧は視点を動かしても人物からの距離で決まる。屋根と人物で同じ空を使う。
export const atmosphere = `
uniform vec2 observer;
uniform float mist;
float haze(vec2 ground){return min(distance(observer,ground)*mist,.7);}
`

export const daylight =
  atmosphere +
  `
uniform vec3 ambient;
uniform vec2 clouds;
vec3 sunlit(vec2 ground,float shade){
 vec3 light=ambient*mix(vec3(1.),vec3(.59,.65,.78),shade);
#ifndef CALM
 if(clouds.y>0.){
  vec2 q=ground*vec2(.29,.19)-clouds.x*vec2(10.,4.);
  float cloud=smoothstep(-.8,.84,sin(q.x+sin(q.y))+cos(q.y*1.7)+.32*cos(2.2*q.x-q.y));
  light*=1.-vec3(.24,.18,.10)*clouds.y*cloud;
 }
#endif
 return light;
}
vec3 veil(vec3 color,float fog){return mix(color,vec3(.68,.72,.7)*ambient,fog);}
vec3 reflected(float shade){return vec3(.028,.042,.059)*shade;}
`

const screen = `#version 300 es
void main(){
 gl_Position=vec4(vec2(gl_VertexID%2,gl_VertexID/2)*4.-1.,0.,1.);
}
`

// 19A の逆変換。内部画面の合成時に、静止面の色と深度をまとめて戻す。
// 光は保存していないので、空が暮れても壁や枝を再構成せずに済む。
const terrain = (calm: boolean) => `#version 300 es
${calm ? '#define CALM' : ''}
precision highp float;
uniform highp sampler2D depth;
uniform highp sampler2D surface;
uniform vec2 axes;
uniform ivec2 origin;
uniform vec3 offset;
out vec4 outputColor;
${daylight}
void main(){
 ivec2 at=ivec2(gl_FragCoord.xy)+origin;
 vec4 tile=texelFetch(surface,at,0);
 float d=texelFetch(depth,at,0).r;
 gl_FragDepth=d;
 vec2 uv=(gl_FragCoord.xy*vec2(1.,-1.)+offset.xy)/offset.z;
 uv.y=uv.y*.573576+(.5-d)*16384.*.819152;
 vec2 ground=mat2(axes.x,axes.y,-axes.y,axes.x)*uv;
 float shade=step(.75,tile.a);
 vec3 c=tile.rgb*sunlit(ground,shade)+reflected(shade);
 outputColor=vec4(tile.a==0.?tile.rgb:veil(c,haze(ground)),1.);
}
`

export function landscape(
  gl: WebGL2RenderingContext,
  program: (fragment: string, vertex: string) => WebGLProgram,
) {
  function prepare(source: string) {
    const paint = program(source, screen)
    const at = (name: string) => gl.getUniformLocation(paint, name)
    const axes = at('axes'),
      offset = at('offset'),
      origin = at('origin'),
      observer = at('observer'),
      mist = at('mist'),
      ambient = at('ambient'),
      clouds = at('clouds')
    gl.useProgram(paint)
    gl.uniform1i(at('depth'), 4)
    gl.uniform1i(at('surface'), 5)
    return { paint, axes, offset, origin, observer, mist, ambient, clouds }
  }
  // 予兆のない時間帯は全画面で雲の三角関数を省く。
  const overcast = prepare(terrain(false)),
    clear = prepare(terrain(true))
  return (
    cos: number,
    sin: number,
    k: number,
    dx: number,
    dy: number,
    sx: number,
    sy: number,
    eye: { x: number; y: number },
    fog: number,
    light: number[],
    bank: number,
    cover: number,
  ) => {
    const { paint, axes, offset, origin, observer, mist, ambient, clouds } =
      cover > 0 ? overcast : clear
    gl.useProgram(paint)
    gl.uniform2f(axes, cos, sin)
    gl.uniform3f(offset, dx - W / 2, dy + H / 2, k)
    gl.uniform2i(origin, sx, sy)
    gl.uniform2f(observer, eye.x, eye.y)
    gl.uniform1f(mist, fog)
    gl.uniform3fv(ambient, light)
    gl.uniform2f(clouds, bank, cover)
    gl.depthFunc(gl.ALWAYS)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.depthFunc(gl.LEQUAL)
  }
}
