import { clamp, mix, smooth } from '../core/math.ts'
import { el } from './dom.ts'

// 題字。骨を刻んだ HERZ と GRAB の間に、血のついた楔が打ち込まれている。
// 画面の絵と同じ大きさの画素で描く。strike は、鼓動に合わせて明るくする血の層。
const W = 420,
  H = 154,
  middle = 210,
  lift = 6
type Rgb = [number, number, number]
const speck = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return s - Math.floor(s)
}
const soft = (x: number, y: number) => {
  const i = Math.floor(x),
    j = Math.floor(y),
    u = smooth(0, 1, x - i),
    v = smooth(0, 1, y - j)
  return mix(mix(speck(i, j), speck(i + 1, j), u), mix(speck(i, j + 1), speck(i + 1, j + 1), u), v)
}
const grain = (x: number, y: number) =>
  soft(x, y) * 0.5 +
  soft(x * 2.1 + 5, y * 2.1) * 0.27 +
  soft(x * 4.3, y * 4.3 + 3) * 0.15 +
  soft(x * 8.7, y * 8.7) * 0.08
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
class Page {
  readonly data = new Float32Array(W * H * 4)
  mix(x: number, y: number, c: Rgb, k: number) {
    if (x < 0 || y < 0 || x >= W || y >= H) return
    const i = (y * W + x) * 4,
      { data } = this,
      a = k + data[i + 3]! * (1 - k)
    for (let q = 0; q < 3; q++)
      data[i + q] = (c[q]! * k + data[i + q]! * data[i + 3]! * (1 - k)) / Math.max(a, 1e-6)
    data[i + 3] = a
  }
  glow(cx: number, cy: number, r: number, c: Rgb, k: number) {
    for (let y = Math.ceil(cy - r); y < cy + r; y++)
      for (let x = Math.ceil(cx - r); x < cx + r; x++) {
        const d = Math.hypot(x - cx, y - cy) / r
        if (d < 1) this.mix(x, y, c, k * (1 - d) ** 2.4)
      }
  }
  canvas(cls: string) {
    const c = el('canvas', cls)
    c.width = W
    c.height = H
    const pen = c.getContext('2d')!,
      image = pen.createImageData(W, H)
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4,
          // 薄い所は段を付けて市松に混ぜ、後ろの絵の減色にそろえる。
          a = Math.floor(this.data[i + 3]! * 24 + bayer[(x & 3) + 4 * (y & 3)]! / 16) / 24
        for (let q = 0; q < 3; q++) image.data[i + q] = this.data[i + q]!
        image.data[i + 3] = clamp(a) * 255
      }
    pen.putImageData(image, 0, 0)
    return c
  }
}
const letters = (text: string) => {
  const c = new OffscreenCanvas(480, 140),
    pen = c.getContext('2d')!,
    wide = 0.7
  pen.font = '62px Title'
  pen.fillStyle = '#fff'
  pen.scale(wide, 1)
  let u = 20 / wide
  for (const ch of text) {
    pen.fillText(ch, u, 100)
    u += pen.measureText(ch).width + 16
  }
  const { data } = pen.getImageData(0, 0, 480, 140)
  return {
    left: 20,
    right: Math.round((u - 16) * wide),
    on: (x: number, y: number) =>
      x >= 0 && y >= 0 && x < 480 && y < 140 && data[(y * 480 + x) * 4 + 3]! > 112,
  }
}
function word(stone: Page, blood: Page, text: string, edge: number, before: boolean) {
  const g = letters(text),
    left = edge - (before ? g.right : g.left)
  for (let b = 40; b < 118; b++)
    for (let c = 0; c < 480; c++) {
      if (!g.on(c, b)) continue
      const x = left + c,
        y = b - 35 + lift
      // 刻んだ溝を走るひび。楔に近いほど、奥の血が見える。
      const crack =
          Math.abs(soft(x * 0.075 + 2, y * 0.05 + 4) - 0.5 + 0.1 * (soft(x * 0.4, y * 0.4) - 0.5)) <
          0.01,
        near = smooth(190, 20, Math.abs(x - middle))
      if (grain(x * 0.4 + 30, y * 0.4) < 0.24) continue
      const down = (y - 20 - lift) / 46,
        worn = 0.72 + 0.5 * grain(x * 0.22, y * 0.22)
      let col: Rgb = [(208 - 58 * down) * worn, (200 - 66 * down) * worn, (182 - 70 * down) * worn]
      if (!g.on(c - 1, b) || !g.on(c, b - 1)) col = [246, 240, 222]
      else if (!g.on(c + 1, b) || !g.on(c, b + 1))
        col = [col[0] * 0.48, col[1] * 0.48, col[2] * 0.48]
      if (crack) col = [70 + 60 * near, 22 + 12 * near, 18]
      stone.mix(x + 1, y + 2, [4, 4, 8], 0.8)
      stone.mix(x, y, col, 1)
      if (!crack) continue
      blood.mix(x, y, [236, 62, 28], near)
      blood.glow(x, y, 6, [200, 44, 18], 0.05 * near)
    }
}
function spike(stone: Page, blood: Page) {
  for (let y = 12; y < 104; y++) {
    const t = (y - 12) / 92,
      half = y < 17 ? 6 : 4.6 * (1 - smooth(0.35, 1, t)) + 0.4
    for (let x = -7; x <= 7; x++) {
      if (Math.abs(x) > half) continue
      const side = 1.15 - 0.55 * Math.abs(x / (half + 0.5) + 0.45),
        v = (0.55 + 0.7 * grain(x * 0.5 + 3, y * 0.16)) * side * (y < 17 ? 1.25 : 1)
      let c: Rgb = [96 * v, 98 * v, 112 * v]
      if (Math.abs(x + half) < 1.01) c = [190, 196, 212]
      if (y === 17) c = [14, 14, 20]
      const wet = smooth(0.55, 1, t)
      stone.mix(
        middle + 1 + x,
        y + lift,
        [mix(c[0], 170, wet), mix(c[1], 30, wet), mix(c[2], 18, wet)],
        1,
      )
      if (wet > 0) blood.mix(middle + 1 + x, y + lift, [240, 60, 28], wet * 0.7)
    }
  }
  blood.glow(middle, 98 + lift, 44, [230, 54, 22], 0.5)
  for (const [y, v] of [
    [107, 1],
    [108, 1],
    [109, 0.9],
    [121, 0.8],
    [122, 0.8],
    [142, 0.5],
  ] as const)
    stone.mix(middle, y + lift, [200, 40, 22], v)
}
export function wordmark() {
  const root = el('h1', 'wordmark')
  root.setAttribute('aria-label', 'HERZGRAB')
  void document.fonts.load('62px Title', 'HERZGRAB').then(() => {
    const stone = new Page(),
      blood = new Page()
    word(stone, blood, 'HERZ', middle - 18, true)
    word(stone, blood, 'GRAB', middle + 19, false)
    spike(stone, blood)
    root.replaceChildren(stone.canvas('stone'), blood.canvas('strike'))
  })
  return root
}
