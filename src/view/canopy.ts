import { elevation, roofSections } from '../game/roofline'
import { distance, type House, type Prop, type Pos } from '../game/model'
import type { Paint } from './paint'
import { mat } from './palette'

export type Cover = {
  homes: House[]
  visible: Prop[]
  cut: ReadonlySet<string>
  player: Pos
  over: Paint
}
type Plane = {
  x: number
  y: number
  left: number
  right: number
  top: number
  bottom: number
  peak: number
  dx: number
  dy: number
  hidden: boolean
}

// 21C。軒と棟の線で影の外接矩形を切る。屋根を退けている間も床に透かさない。
// 空き地では従来の一枚だけを使い、輪郭が複数の面をまたぐときもUVの原点を共有する。
export function shadeWing(
  p: Paint,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  color: number,
  angle: number,
) {
  const cover = p.cover
  const c = Math.cos(angle),
    s = Math.sin(angle)
  const rx = (Math.abs(c) * w + Math.abs(s) * h) / 2,
    ry = (Math.abs(s) * w + Math.abs(c) * h) / 2
  const left = x - rx,
    right = x + rx,
    top = y - ry,
    bottom = y + ry
  const planes: Plane[] = []
  if (cover) {
    for (const home of cover.homes) {
      if (
        home.floor ||
        Math.abs(home.x - x) > rx + home.w / 2 + 1 ||
        Math.abs(home.y - y) > ry + home.h / 2 + 1
      )
        continue
      for (const section of roofSections(home)) {
        const { run, rise, peak, north } = section
        const u = north ? run : section.w / 2,
          v = north ? section.w / 2 : run
        planes.push({
          x: home.x,
          y: home.y,
          left: home.x - u,
          right: home.x + u,
          top: home.y - v,
          bottom: home.y + v,
          peak,
          dx: north ? rise / run : 0,
          dy: north ? 0 : rise / run,
          hidden: cover.cut.has(home.id) || (rise > 0 && cover.cut.has('crown/' + home.id)),
        })
      }
    }
    for (const b of cover.visible) {
      if (
        b.kind !== 'roof' ||
        !b.hp ||
        b.floor ||
        Math.abs(b.x - x) >= rx + b.w / 2 ||
        Math.abs(b.y - y) >= ry + b.h / 2
      )
        continue
      const built = !b.id.startsWith('roost-') && b.name !== '街道の庇' && b.name !== '回廊の屋根'
      const stable = b.name === '厩'
      planes.push({
        x: b.x,
        y: b.y,
        left: b.x - b.w / 2,
        right: b.x + b.w / 2,
        top: b.y - b.h / 2,
        bottom: b.y + b.h / 2,
        peak: stable ? 2.68 : elevation(b),
        dx: 0,
        dy: stable ? 0.49 / (b.h / 2 + 0.12) : 0,
        hidden: !!b.falls || cover.cut.has(b.id) || (built && distance(b, cover.player) <= 3),
      })
    }
  }
  if (!planes.length) {
    p.ground(x, y, z, w, h, color, mat.beastShadow, angle)
    return
  }
  const xs = new Set([left, right]),
    ys = new Set([top, bottom])
  for (const b of planes) {
    for (const q of b.dx ? [b.left, b.x, b.right] : [b.left, b.right])
      if (q > left && q < right) xs.add(q)
    for (const q of b.dy ? [b.top, b.y, b.bottom] : [b.top, b.bottom])
      if (q > top && q < bottom) ys.add(q)
  }
  const xx = [...xs].toSorted((a, b) => a - b),
    yy = [...ys].toSorted((a, b) => a - b)
  const height = (b: Plane, u: number, v: number) =>
    b.peak - Math.abs(u - b.x) * b.dx - Math.abs(v - b.y) * b.dy
  for (let j = 1; j < yy.length; j++)
    for (let i = 1; i < xx.length; i++) {
      const x0 = xx[i - 1]!,
        x1 = xx[i]!,
        y0 = yy[j - 1]!,
        y1 = yy[j]!
      const u = (x0 + x1) / 2,
        v = (y0 + y1) / 2
      let face: Plane | undefined
      for (const b of planes) {
        if (u < b.left || u > b.right || v < b.top || v > b.bottom) continue
        if (!face || height(b, u, v) > height(face, u, v)) face = b
      }
      if (face?.hidden) continue
      const base = face ? height(face, x0, y0) : 0
      // 軒を越えた輪郭は地面と同じ深度で扱い、瓦の上だけを明暗合成に回す。
      const target = face && cover ? cover.over : p
      target.quad(
        x0,
        y0,
        base + z,
        x1 - x0,
        0,
        face ? height(face, x1, y0) - base : 0,
        0,
        y1 - y0,
        face ? height(face, x0, y1) - base : 0,
        face ? 0 : color,
        mat.beastShadow,
      )
      for (let k = (target.count - 1) * 28; k < target.count * 28; k += 7) {
        const dx = target.data[k]! - x,
          dy = target.data[k + 1]! - y
        target.data[k + 5] = 0.5 + (dx * c + dy * s) / w
        target.data[k + 6] = 0.5 + (dy * c - dx * s) / h
      }
    }
}
