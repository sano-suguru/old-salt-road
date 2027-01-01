// 品物の絵を、部品から一枚にまとめて描く。並びは items の順。
import fs from 'node:fs'
import path from 'node:path'
import { packs } from '../src/art/parts/index.ts'
import type { Parts } from '../src/art/part.ts'
import { itemOf, items } from '../src/sim/data/items.ts'
import { iconSide, iconsWide } from '../src/ui/icons.ts'
import { png } from './png.ts'
import { render, shapeOf } from './preview.ts'
import { stale } from './stale.ts'
import { usage } from './usage.ts'

usage(`node tools/icons.ts
品物の絵を public/packs/icons.png へ描く。`)

const job = stale(
  'icons',
  [
    'tools/icons.ts',
    'tools/preview.ts',
    'src/art',
    'src/sim/data/items.ts',
    'src/ui/icons.ts',
    'src/ui/dom.ts',
  ],
  ['public/packs/icons.png'],
)
if (job.same) process.exit()

const index: Parts = Object.assign({}, ...Object.values(packs))
const ids = Object.keys(items),
  w = iconsWide * iconSide,
  h = Math.ceil(ids.length / iconsWide) * iconSide
const out = new Uint8Array(w * h * 4)
const key = 0xff00ff
ids.forEach((id, n) => {
  const p = index[itemOf(id).part]
  if (!p) throw Error(`品物 ${id} の部品がない`)
  const long = Math.max(p.hi[0] - p.lo[0], p.hi[1] - p.lo[1], (p.hi[2] - p.lo[2]) * 0.85)
  const k = Math.min(90, (iconSide - 5) / long),
    lift = ((p.hi[2] + p.lo[2]) / 2) * k * 0.82
  const rgb = render(
    shapeOf(p),
    iconSide,
    iconSide,
    k,
    0.72,
    { ground: false, back: key },
    iconSide / 2,
    iconSide / 2 + lift,
  )
  const solid = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= iconSide || y >= iconSide) return false
    const i = (y * iconSide + x) * 3
    return !(rgb[i] === 255 && rgb[i + 1] === 0 && rgb[i + 2] === 255)
  }
  const ox = (n % iconsWide) * iconSide,
    oy = Math.floor(n / iconsWide) * iconSide
  for (let y = 0; y < iconSide; y++)
    for (let x = 0; x < iconSide; x++) {
      const to = ((oy + y) * w + ox + x) * 4,
        i = (y * iconSide + x) * 3
      if (solid(x, y)) {
        // 暗い画面でも読めるように、少し明るくする。
        for (let c = 0; c < 3; c++)
          out[to + c] = Math.min(255, Math.round((rgb[i + c]! / 255) ** 0.8 * 262))
        out[to + 3] = 255
      } else if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))
        out.set([10, 8, 10, 255], to)
    }
})
const file = path.resolve(import.meta.dirname, '../public/packs/icons.png')
fs.mkdirSync(path.dirname(file), { recursive: true })
fs.writeFileSync(file, png(w, h, out, 4))
console.log(file, ids.length, '個')
job.done()
