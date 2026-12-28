import fs from 'node:fs'
import path from 'node:path'
import { build } from '../src/world/build.ts'
import { roads } from '../src/world/chart.ts'
import { beside, curved, dry, trail } from '../src/world/land.ts'
import { inBox, partOf } from '../src/world/site.ts'
import { png } from './png.ts'
import { usage } from './usage.ts'

usage(`node tools/plan.ts x y 幅 [種] [地下の名]
配置を真上から見た図にする。`)

// 配置を真上から見た図にする。
const [cx = 431, cy = 236, wide = 110, seed = 1] = process.argv.slice(2, 6).map(Number)
const site = build(seed),
  cave = process.argv[6],
  layer = cave ? site.survey.caves.findIndex((c) => c.plan.id === cave) + 1 : 0
const side = 1100,
  k = side / wide,
  out = new Uint8Array(side * side * 3)
const ways = roads.map((r) => ({ w: r.wide / 2, t: trail(curved(r.path), 4) }))
const put = (x: number, y: number, c: readonly number[], a = 1) => {
  const i = Math.floor((x - cx) * k + side / 2),
    j = Math.floor((y - cy) * k + side / 2)
  if (i < 0 || j < 0 || i >= side || j >= side) return
  for (let n = 0; n < 3; n++)
    out[(j * side + i) * 3 + n] = out[(j * side + i) * 3 + n]! * (1 - a) + c[n]! * a
}
const { land } = site.survey,
  hole = site.cave(layer)
for (let j = 0; j < side; j++)
  for (let i = 0; i < side; i++) {
    const x = cx + (i - side / 2) / k,
      y = cy + (j - side / 2) / k
    const h = site.ground(x, y, layer),
      up = site.ground(x + 0.4, y + 0.4, layer)
    let c = [70 + h * 8, 90 + h * 7, 60 + h * 5].map((v) => v + (h - up) * 90)
    if (hole && hole.open(x, y) > 0) c = [20, 20, 24]
    if (!layer && land.water(x, y) !== dry && land.depth(x, y) > 0) c = [50, 80, 140]
    if (!layer && ways.some((w) => beside(w.t, x, y).d < w.w)) c = c.map((v) => v + 45)
    put(x + 0.5 / k, y + 0.5 / k, c)
  }
const line = (a: readonly number[], b: readonly number[], c: readonly number[]) => {
  const n = Math.ceil(Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!) * k)
  for (let i = 0; i <= n; i++)
    put(a[0]! + ((b[0]! - a[0]!) * i) / n, a[1]! + ((b[1]! - a[1]!) * i) / n, c)
}
for (const it of site.items) {
  if (it.layer !== layer || Math.hypot(it.x - cx, it.y - cy) > wide) continue
  const p = partOf(it.part),
    c = Math.cos(it.turn),
    s = Math.sin(it.turn)
  const at = (x: number, y: number) => [
    it.x + (x * c - y * s) * it.size,
    it.y + (x * s + y * c) * it.size,
  ]
  const q = [at(p.lo[0], p.lo[1]), at(p.hi[0], p.lo[1]), at(p.hi[0], p.hi[1]), at(p.lo[0], p.hi[1])]
  const ink = it.house ? [255, 200, 90] : p.hi[2] > 3 ? [120, 220, 120] : [170, 170, 190]
  for (let i = 0; i < 4; i++) line(q[i]!, q[(i + 1) % 4]!, ink)
}
const seen = new Set<unknown>()
for (const list of site.boxes.values())
  for (const b of list) {
    if (b.layer !== layer || seen.has(b)) continue
    seen.add(b)
    const r = Math.hypot(b.hw, b.hd)
    if (Math.hypot(b.x - cx, b.y - cy) > wide || r > 20) continue
    for (let y = b.y - r; y < b.y + r; y += 1 / k)
      for (let x = b.x - r; x < b.x + r; x += 1 / k)
        if (inBox(b, x, y)) put(x, y, [200, 60, 50], 0.35)
  }
const dot = (p: { layer: number; x: number; y: number }, c: readonly number[], r: number) => {
  if (p.layer === layer)
    for (let y = -r; y <= r; y += 1 / k)
      for (let x = -r; x <= r; x += 1 / k) put(p.x + x, p.y + y, c)
}
for (const v of site.doors) dot(v, [90, 200, 255], 0.35)
for (const v of site.stores) dot(v, [255, 255, 255], 0.22)
for (const v of site.posts) dot(v, [255, 240, 60], 0.25)
for (const v of site.seats) dot(v, [255, 40, 200], 0.35)
for (const p of site.passages) for (const v of [p.a, p.b]) dot(v, [60, 255, 220], 0.4)
const file = path.join(import.meta.dirname, '../coverage/plan.png')
fs.mkdirSync(path.dirname(file), { recursive: true })
fs.writeFileSync(file, png(side, side, out))
console.log(file, `部品 ${site.items.length} 置き場 ${site.stores.length} 敵 ${site.seats.length}`)
