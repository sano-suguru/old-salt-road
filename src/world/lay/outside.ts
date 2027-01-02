import { looseStakes } from '../../art/parts/relics.ts'
import { cloud } from '../../art/grain.ts'
import { TAU, turns, type Spot } from '../../core/math.ts'
import { rng } from '../../core/rng.ts'
import { roads, tracks } from '../chart.ts'
import { beside, curved, trail } from '../land.ts'
import { inBox, partOf, type Item, type Lay, type Site } from '../site.ts'

// 屋外の並びとまとまり。柵、林、瓦礫、道端の物を、理由のある所へ集めて置く。
const ways = [...roads, ...tracks].map((r) => ({ wide: r.wide, t: trail(curved(r.path), 9) }))
// 道の縁からの距離。道の上は負。
export function roadside(x: number, y: number) {
  let best = 99
  for (const w of ways) {
    const { box } = w.t
    if (x < box[0] || y < box[1] || x > box[2] || y > box[3]) continue
    best = Math.min(best, beside(w.t, x, y).d - w.wide / 2)
  }
  return best
}
// 楔を打ち直すのに要る回数。
export const strokes = 5
// 打つたびに少しずつ沈み、最後の一打で真っすぐに立つ楔。
export function spike(s: Site, id: string, x: number, y: number, o: Lay = {}) {
  const z = o.z ?? s.at(x, y, o.up).z
  s.put(looseStakes[0], x, y, { ...o, z, when: `!stroke/${id}&!stake/${id}` })
  for (let n = 1; n < strokes; n++)
    s.put(looseStakes[n]!, x, y, { ...o, z: z - n * 0.9, when: `sunk/${id}/${n}` })
  s.put('stakeDriven', x, y, { ...o, z, when: `stake/${id}` })
  // 根元から押し出された岩は、楔が沈んでも残る。
  for (let k = 0; k < 6; k++) {
    const a = (o.turn ?? 0) + 0.4 + k * 1.05
    s.put('scree', x + Math.cos(a) * 1.7, y + Math.sin(a) * 1.7, {
      z,
      turn: a * 2.3,
      when: `stroke/${id}`,
    })
  }
}
// 楔の根元に置かれた大槌。振る間は手に取り、手を止めると地面へ戻る。
export function mallet(s: Site, id: string, x: number, y: number, z?: number) {
  const o = { up: 0.04, size: 1.7, ...(z === undefined ? {} : { z }) }
  s.put('hammerGreat', x, y, { ...o, turn: 0.4, when: `!maulUp&!stake/${id}` })
  s.put('hammerGreat', x, y, { ...o, turn: 1.3, when: `!maulUp&stake/${id}` })
}
const reached = new Set<Item>()
// ほかの物、道、水、床から pad 以上離れているか。
export function vacant(s: Site, x: number, y: number, pad: number, road = 0.4) {
  if (s.layer) {
    if (s.cave()!.open(x, y) > -pad) return false
  } else {
    if (roadside(x, y) < road) return false
    if (s.survey.land.peek(x, y).deep > 0.05) return false
  }
  reached.clear()
  s.itemsNear(s.layer, x - pad - 1, y - pad - 1, x + pad + 1, y + pad + 1, reached)
  for (const it of reached) {
    const part = partOf(it.part)
    if (part.hi[2] < 0.12) continue
    // 梢の下は空いているので、幹だけを避ける。
    const slim = part.solids?.length === 1 && part.solids[0]!.w < 1.6 ? part.solids[0]! : undefined
    const c = Math.cos(it.turn),
      n = Math.sin(it.turn),
      ox = slim ? slim.x : (part.lo[0] + part.hi[0]) / 2,
      oy = slim ? slim.y : (part.lo[1] + part.hi[1]) / 2
    if (
      inBox(
        {
          x: it.x + (ox * c - oy * n) * it.size,
          y: it.y + (ox * n + oy * c) * it.size,
          c,
          s: n,
          hw: ((slim ? slim.w : part.hi[0] - part.lo[0]) / 2) * it.size,
          hd: ((slim ? slim.d : part.hi[1] - part.lo[1]) / 2) * it.size,
        },
        x,
        y,
        pad,
      )
    )
      return false
  }
  return true
}
// 折れ線に沿って、同じ長さの部品をつなぐ。gap は門などのために空ける所（x, y, 半径）。
export function fence(
  s: Site,
  id: string,
  parts: readonly string[],
  long: number,
  path: readonly Spot[],
  o: Lay & { gaps?: readonly (readonly [number, number, number])[]; loss?: number } = {},
) {
  const r = rng(s.seed, `${s.region}/fence/${id}`)
  const { gaps, loss = 0, ...lay } = o
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i]!,
      b = path[i + 1]!,
      far = Math.hypot(b.x - a.x, b.y - a.y),
      n = Math.max(1, Math.round(far / long)),
      turn = Math.atan2(b.y - a.y, b.x - a.x)
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) / n,
        x = a.x + (b.x - a.x) * u,
        y = a.y + (b.y - a.y) * u,
        pick = r(),
        kind = r.pick(parts)
      if (pick < loss || gaps?.some((g) => Math.hypot(g[0] - x, g[1] - y) < g[2])) continue
      s.put(kind, x, y, { ...lay, turn: turn + (r() - 0.5) * 0.06 })
    }
  }
}
// 初めの画面の向きで、手前から戸口を隠す所か。
const front = { x: Math.sin(turns), y: Math.cos(turns) }
function hides(s: Site, x: number, y: number, tall: number) {
  if (s.layer || tall < 2.2) return false
  return s.doors.some((d) => {
    if (d.layer || d.kind === 'window') return false
    const dx = x - d.x,
      dy = y - d.y,
      near = dx * front.x + dy * front.y
    return near > 0 && near < tall * 0.8 + 1 && Math.abs(dx * front.y - dy * front.x) < 2.4
  })
}
// 円い範囲へ、間を空けて散らす。濃い所と薄い所を作り、道、建物、戸口の手前を避ける。
export function grove(
  s: Site,
  id: string,
  x: number,
  y: number,
  r: number,
  parts: readonly string[],
  o: {
    n: number
    gap?: number
    road?: number
    // 0なら一様、1なら強く偏る。
    clump?: number
    size?: readonly [number, number]
    inner?: number
    lay?: Lay
  },
) {
  const rand = rng(s.seed, `${s.region}/grove/${id}`),
    out: Item[] = []
  for (let i = 0; i < o.n * 4 && out.length < o.n; i++) {
    const a = rand() * TAU,
      d = Math.sqrt(rand()) * r,
      px = x + Math.cos(a) * d,
      py = y + Math.sin(a) * d,
      kind = rand.pick(parts),
      turn = rand() * TAU,
      size = o.size ? rand.range(o.size[0], o.size[1]) : 1,
      odds = rand()
    if (d < (o.inner ?? 0)) continue
    if (o.clump && cloud(px * 0.16, py * 0.16, 77) + (odds - 0.5) * 0.4 < 0.32 + o.clump * 0.24)
      continue
    if (!vacant(s, px, py, o.gap ?? 1.2, o.road ?? 1)) continue
    if (hides(s, px, py, partOf(kind).hi[2] * size)) continue
    out.push(s.put(kind, px, py, { turn, size, ...o.lay }))
  }
  return out
}
// 決めた所へ、少しずつ向きを変えて置く。
export function things(
  s: Site,
  list: readonly (readonly [name: string, x: number, y: number, turn?: number, lay?: Lay])[],
) {
  return list.map(([name, x, y, turn, lay]) => s.put(name, x, y, { turn: turn ?? 0, ...lay }))
}
