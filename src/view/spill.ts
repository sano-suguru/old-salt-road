import { atmosphere } from './daylight'
import { rays } from './lighting'
import { H, W, limit } from './pixels'

// 遮光距離の一列を一つの灯りに割り当てる。動く物と背景で同じ境界を使う。
export const localLight = `
uniform vec4 lamps[6];
uniform highp sampler2D reach;
vec3 glow(int id, vec3 d) {
 float falloff=1.-dot(d,d)*.048;
 if(falloff<=0.)return vec3(0.);
 bool alongX=abs(d.x)>=abs(d.y);
 float axis=alongX?d.x:d.y;
 float slope=(alongX?d.y:d.x)/max(.0001,abs(axis));
 int face=(alongX?0:2)+(axis<0.?1:0);
 int bin=clamp(int((slope+1.)*${rays / 2}.),0,${rays - 1});
 float wall=texelFetch(reach,ivec2(face*${rays}+bin,id),0).r*5.1;
 if(abs(axis)>wall)return vec3(0.);
 float power=lamps[id].w;
 float flux=falloff*falloff;
 if(power<0.){
    // 内側は一定。外側の弱い光だけを四段と消灯にし、段の境目を4×4で崩す。
    float edge=flux*8.;
    if(edge<4.){
      vec3 point=lamps[id].xyz+d;
      ivec2 cell=ivec2(floor(point.xy*16.)) & 3;
      const int bayer[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);
      float threshold=(float(bayer[cell.x+4*cell.y])+.5)/16.;
      flux=clamp(floor(edge+.5+(.5-threshold)*.62+(-power-1.)*.35),0.,4.)*.125;
    }
    power=.95;
 }
 return vec3(1.,.61,.22)*flux*power;
}
`

// 頂点は灯りの届く矩形のみ。背景を描き直さず、深度から灯りを原点とする位置に戻す。
const rectangle = `#version 300 es
uniform vec4 projection;
uniform vec2 offset;
uniform vec4 lamps[6];
flat out int id;
out vec2 local;
flat out float nearLight;
void main(){
 id=gl_InstanceID;
 vec3 w=lamps[id].xyz;
 vec2 uv=vec2(dot(w.xy,projection.xy),dot(w.xy,vec2(-projection.y,projection.x)));
 nearLight=uv.y*.819152+w.z*.573576;
 local=vec2(gl_VertexID%2,gl_VertexID/2)*9.2-4.6;
 vec2 pixel=vec2(uv.x,uv.y*.573576-w.z*.819152)*projection.z+offset+local*projection.z;
 gl_Position=vec4(pixel/vec2(${W / 2}.,-${H / 2}.),0.,1.);
}
`
const material = `#version 300 es
precision highp float;
uniform vec4 projection;
uniform ivec2 origin;
uniform highp sampler2D depth;
uniform sampler2D surface;
flat in int id;
in vec2 local;
flat in float nearLight;
out vec4 outputColor;
${atmosphere}
${localLight}
void main(){
 ivec2 at=ivec2(gl_FragCoord.xy)+origin;
 float n=(.5-texelFetch(depth,at,0).r)*16384.-nearLight;
 vec2 uv=vec2(local.x,local.y*.573576+n*.819152);
 vec2 xy=mat2(projection.x,projection.y,-projection.y,projection.x)*uv;
 vec3 d=vec3(xy,n*.573576-local.y*.819152);
 vec4 tile=texelFetch(surface,at,0);
 float fog=haze(lamps[id].xy+xy);
 outputColor=vec4(tile.rgb*glow(id,d)*(1.-fog)*step(.25,tile.a),0.);
}
`

export function spill(
  gl: WebGL2RenderingContext,
  program: (fragment: string, vertex: string) => WebGLProgram,
) {
  const light = program(material, rectangle)
  const location = (name: string) => gl.getUniformLocation(light, name)
  const lamps = location('lamps'),
    projection = location('projection'),
    offset = location('offset'),
    origin = location('origin'),
    observer = location('observer'),
    mist = location('mist')
  gl.useProgram(light)
  gl.uniform1i(location('reach'), 3)
  gl.uniform1i(location('depth'), 4)
  gl.uniform1i(location('surface'), 5)
  gl.activeTexture(gl.TEXTURE3)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, rays * 4, limit.normal.lights)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  return (
    count: number,
    lights: Float32Array,
    cos: number,
    sin: number,
    k: number,
    dx: number,
    dy: number,
    sx: number,
    sy: number,
    eye: { x: number; y: number },
    fog: number,
  ) => {
    gl.useProgram(light)
    gl.uniform4fv(lamps, lights)
    gl.uniform4f(projection, cos, sin, k, 0)
    gl.uniform2f(offset, -dx, -dy)
    gl.uniform2i(origin, sx, sy)
    gl.uniform2f(observer, eye.x, eye.y)
    gl.uniform1f(mist, fog)
    gl.disable(gl.DEPTH_TEST)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.disable(gl.BLEND)
    gl.enable(gl.DEPTH_TEST)
  }
}
