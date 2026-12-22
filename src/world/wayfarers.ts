import design from '../../data/design.json'
import { label, stack } from '../game/catalog'
import { distance, pos, region, type Land, type Pos, type Prop } from '../game/model'
import { InvalidLayout } from './alternative'
import { worldRoll } from './random'
import { addProp, barrier, blocked, cartRadius } from './space'
import { at, water } from './terrain'
import { wayfarerVersion } from './version'

// 01B・14。荷を下ろす仕事と、運び手が休む場所。各道に一束ずつ二種。
// 重い車輪や板を徒歩の脇道に残さない。
type Load = [name: string, item: string, cover: string, quantity?: number]
const freight: Record<string, [Load, Load]> = {
  DA: [
    ['炭焼きの薪箱', 'wood', '炭窯跡'],
    ['木挽きの板箱', 'plank', '風倒木'],
  ],
  AB: [
    ['猟師の矢櫃', 'arrow', '尾根の柵', 4],
    ['番兵の具足箱', 'leather', '風倒木'],
  ],
  BC: [
    ['鉱夫の綱箱', 'rope', '崩れた石垣'],
    ['選鉱箱', 'iron', '旧坑口'],
  ],
  BE: [
    ['厩の藁櫃', 'straw', '厩の跡', 2],
    ['馬具箱', 'rope', '崩れた石垣'],
  ],
  DE: [
    ['車大工の木箱', 'wheel', '放棄された荷車'],
    ['呉服の荷箱', 'cloth', '税小屋跡'],
  ],
  EF: [
    ['曳き綱の箱', 'rope', '橋脚'],
    ['舟大工の板箱', 'plank', '風倒木'],
  ],
  CF: [
    ['鋳物の木箱', 'iron', '赤錆の岩'],
    ['舟釘の箱', 'nail', '放棄された荷車', 2],
  ],
}
export const shoulder = { along: 3.38, across: 5.95, width: 0.9, depth: 0.86 }
export const footpath = { along: 3.1, across: 4.15 }
export type Fork = { posts: Prop[]; note: string }
export type Halt = {
  road: string
  trace: Prop
  cover: string
  flank: number
  cut: boolean
  fork?: Fork | undefined
}
type Stop = Halt & { box: Prop; sign: number; priority: number; guards: number }
function rank(seed: number, regionId: string, placeId: string, purpose: string, index = 0) {
  return worldRoll(seed, { version: wayfarerVersion, regionId, placeId, purpose, index })
}
function offset(mark: Prop, along: number, across: number) {
  const u = Math.cos(mark.angle!),
    v = Math.sin(mark.angle!)
  return at(mark.x + u * along - v * across, mark.y + v * along + u * across)
}
function clear(g: Land, a: Pos, b: Pos) {
  const steps = Math.ceil(distance(a, b) * 2)
  for (let i = 1; i <= steps; i++)
    if (blocked(g, at(a.x + ((b.x - a.x) * i) / steps, a.y + ((b.y - a.y) * i) / steps)))
      return false
  return true
}

// 道の中央→荷の横→手前。一歩ずつの衝突と、最後に手を伸ばすときの見通しを分ける。
export function canUnpack(g: Land, trace: Prop, box: Pos) {
  const x = box.x - trace.x,
    y = box.y - trace.y
  const u = Math.cos(trace.angle!),
    v = Math.sin(trace.angle!)
  const across = y * u - x * v
  const foot = offset(trace, x * u + y * v, 0)
  const stop = offset(trace, x * u + y * v, across - 1.15 * Math.sign(across))
  return clear(g, trace, foot) && clear(g, foot, stop) && !barrier(g, stop, box, 'sight')
}

function delivery(g: Land, seed: number, area: string, sites: Halt[], load: Load): Stop {
  const [name, item, storage, count] = load
  const choices = []
  for (const site of sites) {
    const { road, trace, cut, cover } = site
    if (region(trace) !== area) continue
    if (cut && ['wheel', 'plank'].includes(item)) continue
    // 運鉱道の最後の折れ目では、露天の坂へ出る前に積み替える。
    if (road === 'BC' && area === 'C' && !trace.id.endsWith('-7-trace')) continue
    const weight = cut ? 3 : cover === storage ? 4 : 1
    const priority = -Math.log(1 - rank(seed, area, trace.id, 'unload')) / weight
    choices.push({ site, priority })
  }
  for (const { site } of choices.toSorted((a, b) => a.priority - b.priority)) {
    const { trace, flank, cut, road } = site
    const sign = rank(seed, area, trace.id, 'direction') < 0.5 ? -1 : 1
    const { along, across } = cut ? footpath : shoulder
    for (const side of [sign, -sign]) {
      const p = offset(trace, side * along, flank * across)
      if (
        region(p) !== area ||
        blocked(g, p, 0.68) ||
        water(p.x, p.y, g.template, g.generatorVersion) ||
        !canUnpack(g, trace, p)
      )
        continue
      const box: Prop = {
        ...p,
        id: trace.id.replace(/trace$/, 'chest'),
        kind: 'crate',
        name,
        w: shoulder.width,
        h: shoulder.depth,
        hp: 1,
        items: [],
        angle: trace.angle!,
      }
      const goods = stack(box.id + '-i0', item, count)
      if (item === 'leather') goods.wear = 10 + Math.floor(17 * rank(seed, area, box.id, 'wear'))
      box.items.push(goods)
      addProp(g, box)
      // 荷札は往復どちらの道標にも残す。荷が抜き取られた後も地形を再抽選しない。
      if (site.fork) {
        const way = !cut ? '街道' : road === 'CF' ? '濡れる浅瀬' : site.cover
        site.fork.note = way + 'に' + label(item) + 'の荷札'
      }
      // 荷車道に積み上がった荷から順に小群が集まりやすい。
      const priority =
        rank(seed, area, box.id, 'crowd') +
        (cut ? 0 : 0.35) +
        (['DE', 'BE'].includes(road) ? 0.2 : 0)
      return { ...site, box, sign: side, priority, guards: 2 }
    }
  }
  throw new InvalidLayout('積み荷の置き場がない ' + area + name)
}

function watch(g: Land, seed: number, site: Stop, ids: string[]) {
  const { flank, sign, trace, cut, box } = site
  const positions: Pos[] = []
  const side = cartRadius + (cut ? 0.75 : 1.3)
  // 先頭は道を見る。二人目からは荷と陰を使い、同じ列に並べない。
  const spots = [
    [5.6, side],
    [-3.5, side + 0.4],
    [1.4, side + 0.64],
    [-1.6, side],
    [4.6, side + 0.96],
    [-3.75, side - 0.35],
    [3.85, -1.8],
    [-1.7, -1.95],
    [5.4, -2.6],
    [4.75, 1.4],
    [6.05, 1.57],
    [-2.65, 1.44],
  ] as const
  for (const id of ids) {
    const actor = g.actors.find((a) => a.id === id)!
    const candidates = spots
      .map(([along, across], n) => {
        const priority =
          rank(seed, id[0]!, id, 'post', n) + (across < 0 ? 0.55 : 0) + (n > 8 ? 2 : 0)
        return { p: offset(trace, along * sign, across * flank), priority }
      })
      .toSorted((a, b) => a.priority - b.priority)
    const spot = candidates.find(
      ({ p }) =>
        region(p) === id[0] &&
        distance(box, p) >= 3 &&
        distance(box, p) <= 9 &&
        positions.every((q) => distance(q, p) > 1.6) &&
        !water(p.x, p.y, g.template, g.generatorVersion) &&
        clear(g, trace, p) &&
        !barrier(g, trace, p, 'sight'),
    )?.p
    if (!spot) throw new InvalidLayout('荷のそばで見張れない ' + trace.id + ' ' + actor.id)
    const toward = positions.length === 0 ? offset(trace, sign * 6, 0) : trace
    const angle = Math.atan2(toward.y - spot.y, toward.x - spot.x)
    Object.assign(actor, spot, { home: pos(spot), angle })
    positions.push(spot)
  }
}

export function wayfarers(g: Land, seed: number, halts: Halt[]) {
  const stops: Stop[] = []
  for (const { ends } of design.roads) {
    const road = ends.join('')
    const sites = halts.filter((h) => h.road === road)
    const loads = freight[road]!
    const swap = rank(seed, road, 'cargo', 'return') < 0.28
    for (const [i, area] of ends.entries())
      stops.push(delivery(g, seed, area, sites, loads[swap ? 1 - i : i]!))
  }
  for (const { id, undead } of design.regions) {
    const local = stops.filter((s) => region(s.box) === id)
    // 一地方から街道一本に二人分。人が集まる地点へ隣の道から一人を回す。
    if (rank(seed, id, 'cargo', 'share') < 0.76) {
      const order = local.toSorted((a, b) => a.priority - b.priority)
      order[0]!.guards--
      order.at(-1)!.guards++
    }
    let remaining = undead
    for (const site of local)
      watch(
        g,
        seed,
        site,
        Array.from({ length: site.guards }, () => id + '-dead' + --remaining),
      )
  }
}
