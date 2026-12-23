import { vertexHeight } from '../world/elevation'
import { grime, type Paint } from './paint'
import { mat } from './palette'
import { bakeVolume, glossy, grade, textured, type Volume } from './volume'

// 水平断面の単位は 1/16 m。外周に一画素残し、中央の床を全層共通の原点にする。
type Point = [number, number, number]
type Ink = (x: number, y: number, z: number) => number
export type Model = ReturnType<typeof carve>

export function carve(width: number, depth: number, height: number, ink: Ink) {
  const w = width + 2,
    d = depth + 2
  const cells = new Uint32Array(w * d * height)
  const axis: Point = [w / 2, d / 2, 0]
  const layers = []
  const heights = new Uint16Array(w * d)
  let left = w,
    right = 0,
    back = d,
    front = 0
  for (let z = 0; z < height; z++) {
    const layer = cells.subarray(z * w * d, (z + 1) * w * d)
    let count = 0
    for (let y = 1; y < d - 1; y++)
      for (let x = 1; x < w - 1; x++) {
        const color = ink(x - 1, y - 1, z)
        if (!color) continue
        layer[x + w * y] = color
        heights[x + w * y] = z + 1
        left = Math.min(left, x)
        back = Math.min(back, y)
        right = Math.max(right, x + 1)
        front = Math.max(front, y + 1)
        count++
      }
    if (!count) throw Error('小物の断面が空です ' + z)
    layers.push(layer)
  }
  const bounds = {
    x: (left - axis[0]) / 16,
    y: (back - axis[1]) / 16,
    w: (right - left) / 16,
    h: (front - back) / 16,
    top: height / 16,
  }
  // 底の接地形状と、各列の最上面を別に残す。台座より広い墓標の横木も測れる。
  let volume: Volume | undefined
  return {
    axis,
    w,
    d,
    layers,
    ground: layers[0]!,
    heights,
    bounds,
    // 使う場面で初めて焼く。品目の図鑑を開かない限り、使わない断面は送らない。
    get volume() {
      return (volume ??= harden(cells, w, d, height, axis))
    },
  }
}

// 露出する向きに合わせて木目と石目を選び、素材ごとの艶を付ける。
function harden(cells: Uint32Array, w: number, d: number, h: number, axis: Point) {
  const ink = new Uint32Array(cells.length)
  const row = w * d
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i]!
    if (!c) continue
    const x = i % w,
      y = Math.floor(i / w) % d,
      z = Math.floor(i / row),
      m = c >>> 24
    const [u, v] = !cells[i + row] ? [x, y] : !cells[i + w] || !cells[i - w] ? [x, z] : [y, z]
    const gloss = m === mat.stone || m === mat.tile ? 1 : m === mat.wood || m === mat.boards ? 0 : 1
    ink[i] = glossy(grade(grime(textured(c & 0xffffff, m, u, v), 0.8)) || 1, gloss)
  }
  return bakeVolume(w, d, h, 1 / 16, axis, ink)
}

export function imprint(
  p: Paint,
  model: Model,
  x: number,
  y: number,
  z: number,
  angle = 0,
  fit?: { w: number; h: number; top: number },
) {
  const { w, h, top } = model.bounds
  const sx = fit ? fit.w / w : 1,
    sy = fit ? fit.h / h : 1,
    sz = fit ? fit.top / top : 1
  if (p.spin) {
    const u = p.spin.x + y - p.spin.y
    y = p.spin.y - x + p.spin.x
    x = u
    angle -= Math.PI / 2
  }
  const a = Math.cos(angle),
    b = Math.sin(angle)
  p.volumes.put(model.volume, [
    a * sx,
    b * sx,
    0,
    -b * sy,
    a * sy,
    0,
    0,
    0,
    sz,
    x,
    y,
    z + (p.hills ? vertexHeight(x, y) : 0),
  ])
}
