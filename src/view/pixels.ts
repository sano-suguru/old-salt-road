import { traceLimit } from '../game/traces'
// 19B〜20D。左上原点、サイズは描画バッファ上の物理画素。
export const W = 640
export const H = 360

export function viewport(width: number, height: number) {
  if (![width, height].every(Number.isSafeInteger)) return null
  const scale = Math.floor(Math.min(width / W, height / H))
  if (scale < 1) return null
  const x = Math.floor((width - W * scale) / 2),
    y = Math.floor((height - H * scale) / 2)
  return { width, height, scale, x, y, w: W * scale, h: H * scale, glY: height - y - H * scale }
}

type View = NonNullable<ReturnType<typeof viewport>>
type CssBox = { left: number; top: number; width: number; height: number }

export function pointer(view: View | null, box: CssBox, clientX: number, clientY: number) {
  if (!view || !(box.width > 0 && box.height > 0)) return null
  const x = (((clientX - box.left) * view.width) / box.width - view.x) / view.scale
  const y = (((clientY - box.top) * view.height) / box.height - view.y) / view.scale
  return x >= 0 && x < W && y >= 0 && y < H ? { x, y } : null
}

export const snap = (p: number) => Math.floor(p + 0.5)
export const correction = (cameraPx: number) => cameraPx - snap(cameraPx)
export const screen = (relativePx: number, cameraPx: number, center: number) =>
  center + relativePx + correction(cameraPx)
export const relative = (pixel: number, cameraPx: number, center: number) =>
  pixel - center - correction(cameraPx)

// 親の足元だけで差分を計算し、すべての層と手持ち装備に同じ値を加える。
export const anchorDelta = (foot: number) => snap(foot) - foot

export const poseHz = {
  walk: 10,
  attack: 15,
  flame: 12,
  smoke: 8,
  water: 8,
  blood: 30,
  spark: 30,
  debris: 30,
} as const

export const limit = {
  normal: { rain: 320, particles: 256, marks: traceLimit, debris: 64, lights: 6 },
  low: { rain: 160, particles: 128, marks: 48, debris: 32, lights: 3 },
} as const

// 30 Hzの経過tickと補間率を渡す。非ループの -1 は終了済み。
export function frame(ticks: number, alpha: number, hz: number, count: number, loop = true) {
  if (
    !Number.isSafeInteger(ticks) ||
    ticks < 0 ||
    !(alpha >= 0 && alpha < 1) ||
    !Number.isSafeInteger(count) ||
    count < 1 ||
    !(hz > 0 && hz <= 30)
  )
    throw RangeError('animation')
  const index = Math.floor(((ticks + alpha) * hz) / 30)
  return loop ? index % count : index < count ? index : -1
}

type PresentationContext = Pick<
  WebGL2RenderingContext,
  | 'drawingBufferWidth'
  | 'drawingBufferHeight'
  | 'DRAW_FRAMEBUFFER'
  | 'READ_FRAMEBUFFER'
  | 'SCISSOR_TEST'
  | 'DITHER'
  | 'COLOR_BUFFER_BIT'
  | 'COLOR_ATTACHMENT0'
  | 'NEAREST'
  | 'bindFramebuffer'
  | 'disable'
  | 'colorMask'
  | 'clearColor'
  | 'clear'
  | 'readBuffer'
  | 'blitFramebuffer'
  | 'viewport'
>

// 単一サンプルの最終RGBA8 FBOから、アンチエイリアス無効の画面へ転送する。
// 画面の余白を消去する。次のUI描画は必要なGL状態を明示的に設定する。
export function present(gl: PresentationContext, source: WebGLFramebuffer) {
  const v = viewport(gl.drawingBufferWidth, gl.drawingBufferHeight)
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null)
  gl.disable(gl.SCISSOR_TEST)
  gl.disable(gl.DITHER)
  gl.colorMask(true, true, true, true)
  gl.clearColor(0, 0, 0, 1)
  gl.clear(gl.COLOR_BUFFER_BIT)
  if (!v) return null
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, source)
  gl.readBuffer(gl.COLOR_ATTACHMENT0)
  gl.blitFramebuffer(
    0,
    0,
    W,
    H,
    v.x,
    v.glY,
    v.x + v.w,
    v.glY + v.h,
    gl.COLOR_BUFFER_BIT,
    gl.NEAREST,
  )
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null)
  gl.viewport(0, 0, v.width, v.height)
  return v
}
