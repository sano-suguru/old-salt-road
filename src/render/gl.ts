import { tableOf } from '../core/keys.ts'

// WebGL2の細かな手続きをまとめる。
export type Program = {
  p: WebGLProgram
  at: (name: string) => WebGLUniformLocation | null
}
const units = [
  'swatch',
  'turf',
  'base',
  'bricks',
  'colors',
  'normals',
  'sunDepth',
  'skyDepth',
  'moving',
  'reach',
  'memory',
  'albedo',
  'bearing',
  'depth',
  'shade',
  'picture',
  'sprites',
  'bareAlbedo',
  'bareBearing',
  'bareDepth',
  'bareShade',
  'previous',
  'aura',
  'isle',
  'isleGlow',
  'far',
  'breeze',
  'cluttered',
  'highest',
] as const
type Unit = (typeof units)[number]
export const unit = tableOf(units, (_, i) => i)

export class Kit {
  readonly gl: WebGL2RenderingContext
  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl
  }
  program(name: string, vertex: string, fragment: string): Program {
    const { gl } = this,
      p = gl.createProgram()
    const parts = [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const
    const made = parts.map(([type, source]) => {
      const s = gl.createShader(type)!
      gl.shaderSource(s, source)
      gl.compileShader(s)
      gl.attachShader(p, s)
      return s
    })
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost())
      throw Error(
        `描画の準備に失敗しました ${name}: ${gl.getProgramInfoLog(p) ?? ''} ${made.map((s) => gl.getShaderInfoLog(s) ?? '').join('\n')}`,
      )
    for (const s of made) gl.deleteShader(s)
    const known = new Map<string, WebGLUniformLocation | null>()
    const at = (n: string) => {
      let l = known.get(n)
      if (l === undefined) known.set(n, (l = gl.getUniformLocation(p, n)))
      return l
    }
    gl.useProgram(p)
    for (const n of units) {
      const l = at(n)
      if (l) gl.uniform1i(l, unit[n])
    }
    return { p, at }
  }
  texture(slot: Unit, kind: number, format: number, w: number, h: number, d = 0, smooth = false) {
    const { gl } = this,
      t = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0 + unit[slot])
    gl.bindTexture(kind, t)
    const filter = smooth ? gl.LINEAR : gl.NEAREST
    gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, filter)
    gl.texParameteri(kind, gl.TEXTURE_MAG_FILTER, filter)
    gl.texParameteri(kind, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(kind, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    if (d) gl.texStorage3D(kind, 1, format, w, h, d)
    else gl.texStorage2D(kind, 1, format, w, h)
    return t
  }
  plane(slot: Unit, format: number, w: number, h: number, smooth = false) {
    return this.texture(slot, this.gl.TEXTURE_2D, format, w, h, 0, smooth)
  }
  bind(slot: Unit, t: WebGLTexture, kind: number = this.gl.TEXTURE_2D) {
    this.gl.activeTexture(this.gl.TEXTURE0 + unit[slot])
    this.gl.bindTexture(kind, t)
  }
  target(colors: readonly WebGLTexture[], depth?: WebGLTexture, stencil = false) {
    const { gl } = this,
      f = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, f)
    colors.forEach((t, i) =>
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0),
    )
    if (depth)
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        stencil ? gl.DEPTH_STENCIL_ATTACHMENT : gl.DEPTH_ATTACHMENT,
        gl.TEXTURE_2D,
        depth,
        0,
      )
    gl.drawBuffers(colors.length ? colors.map((_, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE])
    if (!colors.length) gl.readBuffer(gl.NONE)
    if (
      gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE &&
      !gl.isContextLost()
    )
      throw Error('描画先が不完全です')
    return f
  }
}
export function supported(gl: WebGL2RenderingContext) {
  return (
    gl.getParameter(gl.MAX_3D_TEXTURE_SIZE) >= 512 &&
    gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 2048 &&
    gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) >= 16 &&
    gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS) >= units.length
  )
}
