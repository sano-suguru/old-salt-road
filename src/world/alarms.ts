import design from '../../data/design.json' with { type: 'json' }
import { stack } from '../game/catalog'
import { distance, type Land, type Pos, type Prop } from '../game/model'
import { biome } from './biome'
import { line } from './line'
import { worldRoll } from './random'
import { blocked, inside, nearby } from './space'
import { water } from './terrain'
import { alarmVersion } from './version'

// 音を立てる物と、道端で見つかる遺体や荷。街道では、およそ50 mごとに何かがある。
export const alarms = ['カラス', '割れた陶器', 'つながれた犬'] as const
type Alarm = (typeof alarms)[number]
const sizes: Record<Alarm, readonly [number, number]> = {
  カラス: [2, 1.6],
  割れた陶器: [1.1, 0.8],
  つながれた犬: [0.9, 0.9],
}
export const lines = [
  '外套の裏に証文が縫い込まれている。買った日数は、まだ残っている',
  '靴だけがない。土の付いた足は、家の方を向いている',
  '両手を組ませた人がいたらしい。蝋の跡だけが胸に残る',
  '首に番号の布。結び目は、本人には届かない所にある',
  '荷を抱えたまま倒れている。背負い紐は、刃物で切られている',
  '口に土が詰まっている。起き上がらせないための、古いやり方だ',
  '指に印のない輪。隣に、同じ輪をした手だけが落ちている',
  '膝を抱えて座ったまま動かない。鴉も寄り付いていない',
  '顔に布が掛けてある。布の端は石で押さえてある',
  '煤で書いた字が掌にある。「起こすな」',
]
const fields = [
  [1040, 1402, 118, 58],
  [1552, 1318, 56, 70],
  [1375, 960, 50, 88],
] as const
const loot = ['cloth', 'bread', 'torch', 'tallow', 'nail', 'flint', 'arrow', 'bolt'] as const

export function scatter(g: Land, seed: number) {
  const added: Prop[] = []
  const roll = (placeId: string, purpose: string, index = 0) =>
    worldRoll(seed, { version: alarmVersion, regionId: 'valley', placeId, purpose, index })
  const near = (p: Pos, r: number) => added.some((b) => distance(b, p) < r)
  const free = (p: Pos, r: number) =>
    !water(p.x, p.y, g.template) &&
    !blocked(g, p, r) &&
    !inside(g, p) &&
    !nearby(g, p, 1.2).some((b) => b.kind !== 'tree') &&
    distance(p, g.spawn) > 26
  function put(
    id: string,
    kind: 'alarm' | 'sign' | 'bag',
    name: string,
    p: Pos,
    w: number,
    h: number,
  ) {
    const b: Prop = { id, kind, name, ...p, w, h, hp: 1, items: [] }
    added.push(b)
    return b
  }
  const ends = design.roads.map((r) => r.ends.join(''))
  for (const [n, road] of g.roads.entries()) {
    const path = line(road.points)
    if (path.length < 60) continue
    const key = ends[n] ?? 'way' + n
    let m = 34 + roll(key, 'first') * 20
    for (let i = 0; m < path.length - 20; i++) {
      const id = `find-${key}-${i}`
      const side = roll(id, 'side') < 0.5 ? -1 : 1
      const spot = path.station(m)
      m += 42 + roll(id, 'next') * 26
      const kind = roll(id, 'kind')
      for (let k = 0; k < 6; k++) {
        const p = spot.side(side * (2.6 + k * 0.7), (k % 3) * 1.1)
        if (!free(p, 0.6) || near(p, 14)) continue
        const ground = biome(p.x, p.y)
        // 燭の丘には鳥も犬もいない。蝋と、弔われた人だけがいる。
        if (kind < 0.36 && ground !== 'candles') put(id, 'alarm', 'カラス', p, ...sizes['カラス'])
        else if (kind < 0.46 && ground !== 'candles' && ground !== 'bog')
          put(id, 'alarm', 'つながれた犬', p, ...sizes['つながれた犬'])
        else {
          put(id, 'sign', '遺体', p, 1.5, 0.8)
          if (roll(id, 'pack') < 0.4) {
            const bag = put(
              id + '-pack',
              'bag',
              '古い包み',
              spot.side(side * (3.7 + k * 0.7), 0.6),
              0.4,
              0.4,
            )
            const item = loot[Math.floor(roll(id, 'item') * loot.length)]!
            bag.items.push(stack(bag.id + '-i0', item, item === 'arrow' || item === 'bolt' ? 3 : 1))
          }
        }
        break
      }
    }
  }
  // 集落では、路地の陶器と戸口の犬。古戦場には、起き上がらない遺体を密に置く。
  for (const [n, h] of g.houses.entries()) {
    const id = 'find-' + h.id
    const kind = roll(id, 'kind')
    if (kind > 0.44 || distance(h, g.spawn) < 30) continue
    const turn = roll(id, 'turn') * Math.PI * 2
    for (let k = 0; k < 8; k++) {
      const a = turn + (k * Math.PI) / 4
      const p = {
        x: h.x + Math.cos(a) * (h.w / 2 + 1.6),
        y: h.y + Math.sin(a) * (h.h / 2 + 1.6),
        floor: 0,
      }
      if (!free(p, 0.5) || near(p, 7)) continue
      const name = kind < 0.26 ? '割れた陶器' : kind < 0.36 ? 'カラス' : 'つながれた犬'
      put(id + '-' + n, 'alarm', name, p, ...sizes[name])
      break
    }
  }
  // 倒れた時のまま、数人ずつ折り重なっている。
  for (let i = 0; i < 170; i++) {
    const id = 'fallen-' + i
    const [x, y, u, v] = fields[i % 3]!
    const heap = {
      x: x + (roll(id, 'x') * 2 - 1) * u,
      y: y + (roll(id, 'y') * 2 - 1) * v,
      floor: 0,
    }
    const n = 1 + Math.floor(roll(id, 'heap') * 4.5)
    for (let k = 0; k < n; k++) {
      const turn = (k * 2.4 + roll(id, 'turn')) * 2,
        r = k ? 1.1 + roll(id, 'gap', k) * 1.3 : 0
      const p = { x: heap.x + Math.cos(turn) * r, y: heap.y + Math.sin(turn) * r, floor: 0 }
      if (biome(p.x, p.y) === 'battle' && free(p, 0.5) && !near(p, 1.25))
        put(id + (k ? '-' + k : ''), 'sign', '遺体', p, 1.5, 0.8)
    }
  }
  g.props.push(...added)
}
