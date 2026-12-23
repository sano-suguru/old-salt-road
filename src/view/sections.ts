import type { Plane } from './planes'
import { tone, type Paint } from './paint'
import { size as tileSize } from './palette'

// 水平断面の単位は 1/16 m。外周に一画素残し、中央の床を全層共通の原点にする。
type Point = [number, number, number]
type Face = {
  at: Point
  along: Point
  across: Point
  color: number
  material: number
  u: number
  v: number
}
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
  // 向き別に露出した面だけを残す。隣り合う同色の断面は縦横につなげる。
  // 上からしか見ないので、底面も描かない。
  const stride: Point = [1, w, w * d]
  const size: Point = [w, d, height]
  function merge(normal: number, sign: number, shade: number) {
    const a = (normal + 1) % 3,
      b = (normal + 2) % 3
    const sw = size[a]!,
      sh = size[b]!,
      n = size[normal]!
    const mask = new Uint32Array(sw * sh)
    const faces: Face[] = []
    for (let i = 0; i < n; i++) {
      for (let v = 0; v < sh; v++)
        for (let u = 0; u < sw; u++) {
          const j = i * stride[normal]! + u * stride[a]! + v * stride[b]!
          const color = cells[j]!
          if (color && !cells[j + sign * stride[normal]!]) mask[u + v * sw] = color
        }
      for (let v = 0; v < sh; v++)
        for (let u = 0; u < sw; u++) {
          const start = u + v * sw
          const color = mask[start]!
          if (!color) continue
          let du = 1,
            dv = 1
          while (u + du < sw && mask[start + du] === color) du++
          rows: while (v + dv < sh) {
            for (let q = 0; q < du; q++) if (mask[start + dv * sw + q] !== color) break rows
            dv++
          }
          for (let j = 0; j < dv; j++) mask.fill(0, start + j * sw, start + j * sw + du)
          const at: Point = [0, 0, 0],
            along: Point = [0, 0, 0],
            across: Point = [0, 0, 0]
          at[normal] = (i + (sign > 0 ? 1 : 0) - axis[normal]!) / 16
          at[a] = (u - axis[a]!) / 16
          at[b] = (v - axis[b]!) / 16
          along[a] = du / 16
          across[b] = dv / 16
          faces.push({
            at,
            along,
            across,
            color: tone(color & 0xffffff, shade),
            material: color >>> 24,
            u: du / tileSize,
            v: dv / tileSize,
          })
        }
    }
    return faces
  }
  const top = merge(2, 1, 1.13)
  const planes: Plane[] = []
  for (const f of top) {
    const z = f.at[2]
    if (planes.at(-1)?.z !== z) planes.push({ z, w: width, h: depth, parts: [] })
    planes.at(-1)!.parts.push({
      x: f.at[0] * 16 + width / 2,
      y: f.at[1] * 16 + depth / 2,
      w: f.along[0] * 16,
      h: f.across[1] * 16,
      color: f.color,
      material: f.material,
    })
  }
  const east = merge(0, 1, 0.61),
    west = merge(0, -1, 0.78),
    north = merge(1, -1, 0.71),
    south = merge(1, 1, 0.9)
  // 30, 120, 210, 300 度のそれぞれで、遠景絵と近景の深度を同じ面から出す。
  const views = [
    [...top, ...east, ...south],
    [...top, ...east, ...north],
    [...top, ...west, ...north],
    [...top, ...west, ...south],
  ]
  // 底の接地形状と、各列の最上面を別に残す。台座より広い墓標の横木も測れる。
  return {
    axis,
    w,
    d,
    layers,
    ground: layers[0]!,
    heights,
    bounds,
    views,
    planes,
    tops: top.length,
  }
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
  // 端数が残る支柱と木製ドアだけ、最外周を物理面に合わせる。中の層の間隔と軸は保つ。
  const { w, h, top } = model.bounds
  const X = (v: number) => (fit && Math.abs(v) === w / 2 ? (Math.sign(v) * fit.w) / 2 : v)
  const Y = (v: number) => (fit && Math.abs(v) === h / 2 ? (Math.sign(v) * fit.h) / 2 : v)
  const Z = (v: number) => (fit && v === top ? fit.top : v)
  const a = Math.cos(angle),
    b = Math.sin(angle)
  const east = p.sin * a + p.cos * b > 0
  const south = p.cos * a - p.sin * b > 0
  const faces = model.views[east ? (south ? 0 : 1) : south ? 3 : 2]!
  if (p.planes) {
    for (const image of model.planes)
      p.planes.put(
        image,
        x,
        y,
        z + Z(image.z),
        a,
        b,
        fit?.w ?? image.w / 16,
        fit?.h ?? image.h / 16,
      )
  }
  for (let i = p.planes ? model.tops : 0; i < faces.length; i++) {
    const { at, along, across, color, material, u, v } = faces[i]!
    const x0 = X(at[0]),
      y0 = Y(at[1]),
      z0 = Z(at[2])
    const ax = X(at[0] + along[0]) - x0,
      ay = Y(at[1] + along[1]) - y0
    const bx = X(at[0] + across[0]) - x0,
      by = Y(at[1] + across[1]) - y0
    p.quad(
      x + a * x0 - b * y0,
      y + b * x0 + a * y0,
      z + z0,
      a * ax - b * ay,
      b * ax + a * ay,
      Z(at[2] + along[2]) - z0,
      a * bx - b * by,
      b * bx + a * by,
      Z(at[2] + across[2]) - z0,
      color,
      material,
      u,
      v,
    )
  }
}
