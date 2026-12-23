import design from '../../data/design.json' with { type: 'json' }
import { distance, pos, region, type Land, type Prop, type Actor } from '../game/model'
import { biome } from './biome'
import { InvalidLayout } from './alternative'
import { line, clear, offset } from './line'
import { worldRoll } from './random'
import { blocked, inside } from './space'
import { water } from './terrain'
import { vergeVersion } from './version'

export type Verge = { trace: Prop; shelter: Prop; flank: number }

// 街道の人型のうち、先に各道で二人分ずつを荷箱の番に回す。
export const firstTraveller = (population: number) => Math.ceil(population * 0.78)

// 道端の庇や荷車に寄った運び手。荷箱のない場所から選ぶ。
// 庇の両脇で道の中心線と逆側の路肩を空ける。最後の4点は木の多い場所の予備。
const places = [
  [3.5, 3.7],
  [-4.8, 5.9],
  [6.2, 5.4],
  [-6.5, 3.2],
  [3.8, 7.2],
  [-3.35, 3.1],
  [5.5, 2.5],
  [-6.8, 7.15],
  [7.65, 4.4],
  [-7.9, 5.15],
  [4.85, 4.35],
  [-4.4, 7.85],
  [2.95, 2.3],
  [-5.2, 2.2],
  [7.8, 2.2],
  [-7.8, 2.3],
] as const

export function populate(
  g: Land,
  seed: number,
  {
    verges,
    travellers,
    occupied,
  }: { verges: Verge[]; travellers: Set<Actor>; occupied: Set<Prop> },
) {
  const roads = g.roads.map(({ points }) => line(points))
  for (const { id: area } of design.regions) {
    const local = [...travellers].filter((a) => a.id[0] === area)
    const draw = (placeId: string, purpose: string, index = 0) =>
      worldRoll(seed, { version: vergeVersion, regionId: area, placeId, purpose, index })
    const sites = verges
      .filter(({ trace }) => region(trace) === area)
      .map((v) => {
        const busy = ['放棄された荷車', '厩の跡', '税小屋跡', '旧坑口', '炭窯跡'].includes(
          v.shelter.name,
        )
        const priority = -Math.log(1 - draw(v.trace.id, 'crowd')) / (busy ? 3 : 1)
        const count = (busy ? 2 : 1) + Math.floor(3 * draw(v.trace.id, 'size'))
        return { trace: v.trace, shelter: v.shelter, flank: v.flank, priority, count }
      })
      .toSorted((a, b) => a.priority - b.priority || (a.trace.id < b.trace.id ? -1 : 1))
    let index = 0
    for (const { trace, shelter, flank, count } of sites) {
      // 曲がった本線を横切る近道では、別の目印の荷番の足場と重なることがある。
      const guards = [...occupied].filter((b) => distance(b, trace) < 18)
      const direction = draw(trace.id, 'direction') < 0.5 ? 1 : -1
      for (let i = 0; i < count && index < local.length; i++) {
        const actor = local[index]!
        const choices = places.map(([x, y], j) => ({
          along: x * direction,
          across: y,
          priority:
            draw(actor.id, 'spot', j) +
            (j >= 12 ? 2 : i === 0 && y > 4 ? 1 : i > 0 && y < 4 ? 0.5 : 0),
        }))
        const spot = choices
          .toSorted((a, b) => a.priority - b.priority)
          .find(({ along, across }) => {
            const p = offset(trace, along, flank * across)
            const foot = offset(trace, along, 0)
            return (
              region(p) === area &&
              biome(p.x, p.y) !== 'candles' &&
              !water(p.x, p.y, g.template) &&
              !inside(g, p) &&
              !blocked(g, p, 0.45) &&
              !guards.some((b) => distance(p, b) < 7) &&
              !roads.some((r) => r.near(p, 1.8)) &&
              !g.actors.some((b) => !b.floor && Math.abs(p.x - b.x) < 2 && distance(p, b) < 2) &&
              clear(g, trace, foot) &&
              clear(g, foot, p)
            )
          })
        if (!spot) break
        const p = offset(trace, spot.along, flank * spot.across)
        // 番をしていた者は往来を見張る。他の者は荷車の奥や林の端へ顔を向ける。
        const watch = actor.name === '元衛兵' || (i === 0 && draw(trace.id, 'watch') < 0.36)
        const target = watch
          ? offset(trace, spot.along + direction * 4, 0)
          : spot.across < 4
            ? shelter
            : offset(trace, spot.along + direction * (i % 2 ? -2 : 2), flank * 10)
        Object.assign(actor, p, { home: pos(p), angle: Math.atan2(target.y - p.y, target.x - p.x) })
        index++
      }
      if (index === local.length) break
    }
    if (index < local.length) throw new InvalidLayout('街道に空きがない ' + area)
  }
}
