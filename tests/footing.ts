// oxlint-disable no-unsafe-type-assertion -- 使う機能だけを持つ代役を、地図の型として渡す。
import type { Part } from '../src/art/part.ts'
import { dry } from '../src/world/land.ts'
import { deckHeight, inBox, type Box, type Deck, type Site } from '../src/world/site.ts'
import { climbStep, Space } from '../src/world/space.ts'

// 部品だけを平地に置き、半径0.28 mの体が歩いて届く所を調べる。
export type Spot = readonly [x: number, y: number, z: number]
const flat = {
  ground: () => 0,
  boxesAt: () => [],
  decksAt: () => [],
  cave: () => undefined,
  climbs: [],
  survey: { land: { water: () => dry, height: () => 0 } },
} as unknown as Site

const unit = 0.25
const key = (x: number, y: number, z: number) =>
  `${Math.round(x / unit)},${Math.round(y / unit)},${Math.round(z * 2)}`

export function yard(
  ...parts: readonly (readonly [part: Part, x?: number, y?: number, turn?: number])[]
) {
  const space = new Space(flat),
    boxes: Box[] = [],
    decks: Deck[] = []
  for (const [part, x = 0, y = 0, turn = 0] of parts) {
    const c = Math.cos(turn),
      s = Math.sin(turn),
      at = (v: { x: number; y: number }) => ({ x: x + v.x * c - v.y * s, y: y + v.x * s + v.y * c })
    const way = (t = 0) => ({ c: Math.cos(turn + t), s: Math.sin(turn + t) })
    for (const b of part.solids ?? [])
      boxes.push({
        layer: 0,
        ...at(b),
        ...way(b.turn),
        hw: b.w / 2,
        hd: b.d / 2,
        z0: b.z0,
        z1: b.z1,
        look: true,
        open: false,
        stuff: 'stone',
        item: 0,
        when: undefined,
      })
    for (const f of part.floors ?? [])
      decks.push({
        layer: 0,
        ...at(f),
        ...way(f.turn),
        hw: f.w / 2,
        hd: f.d / 2,
        z: f.z,
        rise: f.rise ?? 0,
        stuff: 'stone',
        weak: 0,
        item: 0,
        when: undefined,
      })
  }
  space.set('parts', { boxes, decks })
  const r = 0.28
  return {
    space,
    decks,
    deck: (x: number, y: number) =>
      decks.filter((d) => inBox(d, x, y)).map((d) => deckHeight(d, x, y)),
    // from から歩ける所をすべて集め、to までの最短の隔たりを返す。
    walk(from: Spot, most = 16) {
      const seen = new Set<string>(),
        spots: Spot[] = [],
        list: Spot[] = [from]
      seen.add(key(...from))
      while (list.length) {
        const [x, y, z] = list.pop()!
        spots.push([x, y, z])
        for (const [a, b] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ] as const) {
          const p = x + a * unit,
            q = y + b * unit
          if (Math.abs(p) > most || Math.abs(q) > most) continue
          const h = space.stand(0, p, q, z)
          if (h - z > climbStep || z - h > 0.5 || !space.free(0, p, q, h, r)) continue
          const k = key(p, q, h)
          if (seen.has(k)) continue
          seen.add(k)
          list.push([p, q, h])
        }
      }
      return (to: Spot) =>
        spots.reduce(
          (best, s) =>
            Math.abs(s[2] - to[2]) < 0.35
              ? Math.min(best, Math.hypot(s[0] - to[0], s[1] - to[1]))
              : best,
          99,
        )
    },
  }
}
