// 品物と置き場の物の絵を、部品からそれぞれ一枚にまとめて描く。並びは items と props の順。
import fs from 'node:fs'
import path from 'node:path'
import { packs } from '../src/art/parts/index.ts'
import type { Part, Parts } from '../src/art/part.ts'
import { itemOf, items } from '../src/sim/data/items.ts'
import { iconSide, iconsWide } from '../src/ui/icons.ts'
import { props, propsWide, propTall, propWide } from '../src/ui/props.ts'
import { png } from './png.ts'
import { render, shapeOf } from './preview.ts'
import { stale } from './stale.ts'
import { usage } from './usage.ts'

usage(`node tools/icons.ts
品物の絵を public/packs/icons.png へ、置き場の物の絵を public/packs/props.png へ描く。`)

const job = stale(
  'icons',
  [
    'tools/icons.ts',
    'tools/preview.ts',
    'src/art',
    'src/sim/data/items.ts',
    'src/ui/icons.ts',
    'src/ui/props.ts',
    'src/ui/dom.ts',
  ],
  ['public/packs/icons.png', 'public/packs/props.png'],
)
if (job.same) process.exit()

const index: Parts = Object.assign({}, ...Object.values(packs))
const around = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
] as const
const angle = 0.72,
  key = 0xff00ff
function sheet(
  name: string,
  parts: readonly string[],
  wide: number,
  w: number,
  h: number,
  scale: (x: number, y: number, z: number) => number,
  // 下端をそろえ、同じ地面に置いて見えるようにする。
  stand = false,
) {
  const W = wide * w,
    H = Math.ceil(parts.length / wide) * h,
    out = new Uint8Array(W * H * 4)
  parts.forEach((id, n) => {
    const p: Part | undefined = index[id]
    if (!p) throw Error(`${name} の部品がない: ${id}`)
    const k = scale(p.hi[0] - p.lo[0], p.hi[1] - p.lo[1], p.hi[2] - p.lo[2]),
      lift = ((p.hi[2] + p.lo[2]) / 2) * k * 0.82
    const rgb = render(
      shapeOf(p),
      w,
      h,
      k,
      angle,
      { ground: false, back: key },
      w / 2,
      h / 2 + lift,
    )
    const solid = (x: number, y: number) => {
      if (x < 0 || y < 0 || x >= w || y >= h) return false
      const i = (y * w + x) * 3
      return !(rgb[i] === 255 && rgb[i + 1] === 0 && rgb[i + 2] === 255)
    }
    let dx = 0,
      dy = 0
    if (stand) {
      const xs: number[] = [],
        ys: number[] = []
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++)
          if (solid(x, y)) {
            xs.push(x)
            ys.push(y)
          }
      const [low, high] = xs.reduce(([a, b], x) => [Math.min(a, x), Math.max(b, x)], [w, 0])
      dx = Math.round((w - 1 - low - high) / 2)
      dy = h - 2 - ys.at(-1)!
    }
    const ox = (n % wide) * w,
      oy = Math.floor(n / wide) * h
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const to = ((oy + y) * W + ox + x) * 4,
          i = ((y - dy) * w + x - dx) * 3
        if (solid(x - dx, y - dy)) {
          // 暗い画面でも読めるように、少し明るくする。
          for (let c = 0; c < 3; c++)
            out[to + c] = Math.min(255, Math.round((rgb[i + c]! / 255) ** 0.8 * 262))
          out[to + 3] = 255
        } else if (around.some(([a, b]) => solid(x - dx + a, y - dy + b)))
          out.set([10, 8, 10, 255], to)
      }
  })
  const file = path.resolve(import.meta.dirname, `../public/packs/${name}.png`)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, png(W, H, out, 4))
  console.log(file, parts.length, '個')
}
sheet(
  'icons',
  Object.keys(items).map((id) => itemOf(id).part),
  iconsWide,
  iconSide,
  iconSide,
  (x, y, z) => Math.min(90, (iconSide - 5) / Math.max(x, y, z * 0.85)),
)
const c = Math.cos(angle),
  s = Math.sin(angle)
sheet(
  'props',
  props,
  propsWide,
  propWide,
  propTall,
  (x, y, z) =>
    Math.min(
      50,
      (propWide - 6) / (x * c + y * s),
      (propTall - 6) / ((x * s + y * c) * 0.574 + z * 0.82),
    ),
  true,
)
job.done()
