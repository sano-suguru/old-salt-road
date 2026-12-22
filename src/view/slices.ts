// 19〜20節。各水平断面を「長方形の中心と寸法」「歩幅・前傾の係数と布地」で記述。
// すねまでは左右二枚、腰から上は一枚。断面ごとに手前の二側面も閉じる。
export const layers = 28
const split = 10
const stride = 16
export function sections() {
  const data = new Float32Array(layers * 16)
  for (let i = 0; i < layers; i++) {
    const at = i * 16
    if (i < split) {
      for (const side of [-1, 1]) {
        data.set(
          [
            i < 2 ? 0.043 : 0,
            side * 0.131,
            i < 2 ? 0.27 : 0.17,
            0.176,
            side * 0.27 * (1 - i / split),
            0,
            i < 5 ? 4 : 5,
            1,
          ],
          at + (side === 1 ? 8 : 0),
        )
      }
    } else if (i < 22) {
      data.set(
        [
          0,
          0,
          i === 15 ? 0.37 : 0.34,
          i <= 12 ? 0.53 : i > 17 ? 0.54 : 0.43,
          0,
          i / 26,
          i === 15 ? 4 : i >= 20 ? 1 : 0,
          i === 10 ? 0.62 : 1,
        ],
        at,
      )
    } else {
      data.set(
        [0.034, 0, i === 27 ? 0.275 : 0.353, i === 27 ? 0.27 : 0.355, 0, 1, i >= 25 ? 3 : 2, 1],
        at,
      )
    }
  }
  return data
}

export class Figures {
  data = new Float32Array(64 * stride)
  count = 0
  private reserve() {
    if (this.count * stride >= this.data.length) {
      const next = new Float32Array(this.data.length * 2)
      next.set(this.data)
      this.data = next
    }
    return this.count++ * stride
  }
  remember(body: Float32Array) {
    body.set(this.data.subarray((this.count - 1) * stride, this.count * stride))
  }
  repeat(body: Float32Array, step: number) {
    const i = this.reserve()
    this.data.set(body, i)
    this.data[i + 12] = step
  }
  add(
    x: number,
    y: number,
    z: number,
    scale: number,
    cos: number,
    sin: number,
    crouch: number,
    lean: number,
    step: number,
    cloth: number,
    trim: number,
    skin: number,
    hat: number,
    lift = 0,
    shoe = 0x442f27,
    sideStep = 0,
  ) {
    let i = this.reserve()
    const a = this.data
    a[i++] = x
    a[i++] = y
    a[i++] = z
    a[i++] = scale
    a[i++] = cos
    a[i++] = sin
    a[i++] = crouch
    a[i++] = lean
    a[i++] = cloth
    a[i++] = trim
    a[i++] = skin
    a[i++] = hat
    a[i++] = step
    a[i++] = lift
    a[i++] = shoe
    a[i] = sideStep
  }
}

// 断面を人数分展開せず、1体につき一組の姿勢と配色を渡す。
export const sliceShader = `
layout(location=2) in vec4 foot;
layout(location=3) in vec4 pose;
layout(location=4) in vec4 fabric;
layout(location=5) in vec4 gait;
uniform highp sampler2DArray profiles;
uniform int spacing;
void body(out vec3 point, out uint dye, out float light){
 int id=int(origin.x)*spacing;
 int side=id>=${split}&&id<${split * 2}?1:0;
 int layer=id<${split}?id:id-${split};
 int face=(gl_VertexID/4)%3;
 vec2 uv=vec2(gl_VertexID&1,(gl_VertexID>>1)&1);
 vec4 shape=texelFetch(profiles,ivec3(0,side,layer),0);
 vec4 shift=texelFetch(profiles,ivec3(1,side,layer),0);
 vec2 axis=pose.xy;
 vec2 across=vec2(-axis.y,axis.x);
 vec2 view=vec2(-projection.y,projection.x);
 float sx=dot(axis,view)>0.?1.:-1.;
 float sy=dot(across,view)>0.?1.:-1.;
 vec2 at=face==0?uv:(face==1?vec2(.5+sx*.5,uv.x):vec2(uv.x,.5+sy*.5));
 vec2 local=shape.xy+(at-.5)*shape.zw;
 local.x+=dot(shift.xy,vec2(gait.x,pose.w));
 local.y+=shift.x*gait.w;
 float level=float(layer)+(face==0?1.:uv.y)*float(spacing);
 float h=level*pose.z/16.;
 if(layer<${split}) h+=max(0.,side==0?-gait.y:gait.y)*(1.-level/${split}.);
 point=foot.xyz+foot.w*vec3(local.x*axis+local.y*across,h);
 int slot=int(shift.z);
 dye=slot==4?(layer<2?uint(gait.z):0x442f27u):(slot==5?0x453e3bu:uint(fabric[slot]));
 light=shift.w*(face==0?1.13:face==1?.63+.15*sx*(-axis.x+.48*axis.y):.78+.18*sy*(axis.y+.48*axis.x));
 // 上衣、縁取り、脚絆だけに五段の明暗を付ける。肌と髪はそのまま。
 if(slot==0||slot==1||slot==5)light=.37+.19*clamp(floor((light-.37)/.19+.5),0.,4.);
}
`

export function prepareSlices(gl: WebGL2RenderingContext, program: WebGLProgram) {
  gl.activeTexture(gl.TEXTURE2)
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, gl.createTexture())
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA32F, 2, 2, layers, 0, gl.RGBA, gl.FLOAT, sections())
  gl.uniform1i(gl.getUniformLocation(program, 'profiles'), 2)
  const spacing = gl.getUniformLocation(program, 'spacing')
  const vao = gl.createVertexArray()
  gl.bindVertexArray(vao)
  // WebGL 2でも非インスタンス属性を一つ使う。配列の参照順は左右の脚、胴、頭。
  const order = Float32Array.from({ length: (layers + split) * 12 }, (_, i) => Math.floor(i / 12))
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, order, gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 1, gl.FLOAT, false, 0, 0)
  const vertices = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, vertices)
  for (let i = 0; i < 4; i++) {
    gl.enableVertexAttribArray(i + 2)
    gl.vertexAttribPointer(i + 2, 4, gl.FLOAT, false, stride * 4, i * 16)
    gl.vertexAttribDivisor(i + 2, 1)
  }
  const faces = (layers + split) * 3
  const indices = new Uint16Array(faces * 6)
  for (let i = 0; i < faces; i++) {
    const j = i * 4
    indices.set([j, j + 1, j + 2, j + 2, j + 1, j + 3], i * 6)
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW)
  return (figures: Figures, gap: number) => {
    if (!figures.count) return
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, vertices)
    gl.bufferData(gl.ARRAY_BUFFER, figures.data, gl.STREAM_DRAW, 0, figures.count * stride)
    gl.uniform1i(spacing, gap)
    gl.drawElementsInstanced(gl.TRIANGLES, (faces * 6) / gap, gl.UNSIGNED_SHORT, 0, figures.count)
    gl.uniform1i(spacing, 0)
  }
}
