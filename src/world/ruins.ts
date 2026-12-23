import type { Land, Plot, Pos, Prop } from '../game/model'
import { depthOf, fromLot, frontWidth, lotAngle, lotPoint, sideways } from './frontage'
import { line } from './line'
import { worldRoll } from './random'
import { gap, nearby } from './space'
import { water } from './terrain'
import { ruinVersion } from './version'

// 地割りで家にならなかった宅地。焼け跡、崩れた家、畑、囲いなど、暮らしの終わった跡で埋める。
type Use = Plot['use']
const uses: Record<string, readonly [Use, number][]> = {
  A: [
    ['collapsed', 0.4],
    ['timber', 0.35],
    ['pen', 0.25],
  ],
  B: [
    ['burnt', 0.45],
    ['collapsed', 0.4],
    ['timber', 0.15],
  ],
  C: [
    ['collapsed', 0.55],
    ['midden', 0.45],
  ],
  D: [
    ['field', 0.34],
    ['pen', 0.22],
    ['burnt', 0.18],
    ['collapsed', 0.16],
    ['midden', 0.1],
  ],
  E: [
    ['burnt', 0.5],
    ['collapsed', 0.36],
    ['midden', 0.14],
  ],
  F: [
    ['sunk', 0.5],
    ['collapsed', 0.25],
    ['pen', 0.25],
  ],
}
export type Vacant = Pick<Plot, 'x' | 'y' | 'w' | 'h' | 'face' | 'reach' | 'floor'>

export function ruins(g: Land, seed: number, lots: { area: string; vacant: Vacant[] }[]) {
  g.plots ??= []
  // 部材を足すたびに配置の索引を作り直さないよう、最後にまとめて加える。
  const placed: Prop[] = []
  const roads = g.roads.map(({ points, cart }) => ({ road: line(points), wide: cart ? 1.9 : 1.15 }))
  const keep = [
    ...g.actors.filter((a) => !a.floor).flatMap((a) => [a, a.home]),
    ...g.props.flatMap((b) => (b.floor < 0 && b.to ? [b.to] : [])),
    g.spawn,
  ]
  for (const { area, vacant } of lots)
    for (const [i, lot] of vacant.entries()) {
      const id = `${area}-plot${i}`
      const roll = (purpose: string, index = 0) =>
        worldRoll(seed, {
          version: ruinVersion,
          regionId: area,
          placeId: 'plot' + i,
          purpose,
          index,
        })
      let pick = roll('use')
      const use = uses[area]!.find(([, share]) => (pick -= share) < 0)?.[0] ?? uses[area]![0]![0]
      const plot: Plot = { ...lot, id, use, seed: Math.floor(roll('look') * 4096) }
      // 近くの物だけを先に選び、部材ごとの検査を軽くする。
      const near = (p: Pos & { w?: number; h?: number }, r: number) =>
        !p.floor &&
        Math.abs(p.x - lot.x) < r + (p.w ?? 0) / 2 &&
        Math.abs(p.y - lot.y) < r + (p.h ?? 0) / 2
      const ways = roads.filter(({ road }) => road.near(lot, 9))
      const houses = g.houses.filter((h) => near(h, 8))
      const bodies = keep.filter((p) => near(p, 8))
      const others = [...nearby(g, lot, 11), ...placed.filter((b) => near(b, 11))]
      // 道、家、他の物、立っている者に触れる部材は置かない。
      const clear = (b: Prop) => {
        const reach = Math.hypot(b.w, b.h) / 2
        if (
          houses.some(
            (h) =>
              Math.abs(h.x - b.x) < (h.w + b.w) / 2 + 1.35 &&
              Math.abs(h.y - b.y) < (h.h + b.h) / 2 + 1.35,
          )
        )
          return false
        if (ways.some(({ road, wide }) => road.near(b, reach + 0.1) && touches(road, b, wide)))
          return false
        if (bodies.some((p) => gap(p, b) < 1.1)) return false
        if (others.some((o) => spaced(o, b) < 1.25)) return false
        for (const u of [-0.5, 0, 0.5])
          for (const v of [-0.5, 0, 0.5])
            if (water(b.x + b.w * u, b.y + b.h * v, g.template)) return false
        return true
      }
      const own: Prop[] = []
      let serial = 0
      const wide = frontWidth(plot),
        deep = depthOf(plot)
      const put = (name: string, across: number, depth: number, w: number, d: number) => {
        const turned = sideways(plot)
        const p: Prop = {
          ...lotPoint(plot, across, depth),
          id: `${id}-${serial++}`,
          kind: 'stone',
          name,
          w: turned ? d : w,
          h: turned ? w : d,
          hp: 1,
          items: [],
          angle: lotAngle(plot, 0, 1),
        }
        if (!clear(p)) return
        own.push(p)
      }
      // 壁の一辺を2 mほどに割り、残った所だけを立てる。
      const wall = (
        name: string,
        flat: boolean,
        at: number,
        length: number,
        left: number,
        door = false,
      ) => {
        const n = Math.max(2, Math.round(length / 2.2)),
          span = length / n
        for (let j = 0; j < n; j++) {
          const u = -length / 2 + span * (j + 0.5)
          if ((door && Math.abs(u) < span * 0.75) || roll('wall' + serial, j) > left) {
            serial++
            continue
          }
          const tall = roll('tall' + serial, j) < 0.55
          const part = name === '焼けた壁' && !tall ? '崩れた壁' : name
          if (flat) put(part, u, at, span, 0.4)
          else put(part, at, u, 0.4, span)
        }
      }
      if (use === 'burnt' || use === 'collapsed' || use === 'sunk') {
        const name = use === 'burnt' ? '焼けた壁' : '崩れた壁'
        const left = use === 'burnt' ? 0.74 : use === 'sunk' ? 0.5 : 0.62
        wall(name, true, deep / 2 - 0.2, wide, left, true)
        wall(name, true, -deep / 2 + 0.2, wide, left)
        wall(name, false, -wide / 2 + 0.2, deep - 1.2, left)
        wall(name, false, wide / 2 - 0.2, deep - 1.2, left)
        const side = roll('hearth') < 0.5 ? -1 : 1
        if (use === 'burnt' && roll('chimney') < 0.6)
          put('焼け残った煙突', (side * wide) / 4, -deep / 2 + 1.1, 1.3, 1.1)
        if (use !== 'sunk') put('瓦礫', (-side * wide) / 4, -deep / 8, 1.9, 1.3)
        if (use === 'burnt') put('焼けた柱', (side * wide) / 5, deep / 5, 0.34, 0.34)
      } else if (use === 'field' || use === 'pen') {
        wall('朽ちた柵', true, deep / 2, wide + 1, 0.6, true)
        wall('朽ちた柵', true, -deep / 2, wide + 1, 0.7)
        wall('朽ちた柵', false, -wide / 2 - 0.5, deep - 0.6, 0.7)
        wall('朽ちた柵', false, wide / 2 + 0.5, deep - 0.6, 0.7)
        if (use === 'pen') put('飼葉桶', -wide / 5, -deep / 4, 1.9, 0.6)
      } else if (use === 'timber') {
        put('丸太の山', -wide / 5, -deep / 5, 3.2, 1.3)
        put('丸太の山', wide / 6, deep / 5, 2.4, 1.1)
      } else {
        put('瓦礫', 0, 0, 2.3, 1.8)
        put('瓦礫', -wide / 4, deep / 4, 1.3, 1)
      }
      placed.push(...own)
      g.plots.push(plot)
    }
  g.props.push(...placed)
}
const spaced = (a: Prop, b: Prop) =>
  Math.hypot(
    Math.max(0, Math.abs(a.x - b.x) - (a.w + b.w) / 2),
    Math.max(0, Math.abs(a.y - b.y) - (a.h + b.h) / 2),
  )
function touches(road: ReturnType<typeof line>, b: Prop, margin: number) {
  for (const u of [-0.5, -0.25, 0, 0.25, 0.5])
    for (const v of [-0.5, 0, 0.5])
      if (road.near({ x: b.x + b.w * u, y: b.y + b.h * v, floor: 0 }, margin)) return true
  return false
}
// 廃墟と同じ区画に立っているか。足元の灰や泥を見た目と足音に使う。
export function plotAt(g: Pick<Land, 'plots'>, p: Pos) {
  if (p.floor) return undefined
  return g.plots?.find((h) => {
    const { across, depth } = fromLot(h, p)
    return Math.abs(across) <= frontWidth(h) / 2 + 0.3 && Math.abs(depth) <= depthOf(h) / 2 + 0.3
  })
}
