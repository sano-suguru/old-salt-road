import { usable } from '../src/game/inventory'
import { restless } from '../src/game/wake'
import { distance, region, type Game, type Prop } from '../src/game/model'
import { isThreat } from '../src/game/village'
import { centre } from '../src/world/terrain'
import type { traveller } from './traveller'

export const foods = ['bread', 'cooked', 'meat', 'roast', 'apple'] as const
export const fresh = (g: Game, s: { expires?: number[] }) =>
  !s.expires || s.expires.every((e) => e > g.time)

const worth: Partial<Record<string, number>> = {
  bread: 25,
  meat: 35,
  roast: 30,
  cooked: 22,
  apple: 10,
}
// 腹の中と手持ちを合わせた、食べ物の余裕。
export const provision = (g: Game) =>
  g.player.items.reduce(
    (n, s) => n + (usable(s, g.time) >= 0 ? (worth[s.item] ?? 0) * s.count : 0),
    g.player.food,
  )

// 旅先と拠点に共通する、水と食べ物と寝床の探し方。
export function lodging(t: ReturnType<typeof traveller>, slept?: (area: string) => void) {
  const well = (area: string) => t.prop(area + '-town-0')
  // 通りすがりの棚と果樹から、次の道で食べる分を足す。
  function forage(area: string, target = 3) {
    const count = () =>
      t.g.player.items.reduce((n, s) => n + (foods.some((f) => f === s.item) ? s.count : 0), 0)
    const sources = t.g.props
      .filter(
        (b) =>
          b.floor === 0 &&
          distance(b, centre(area)) < 90 &&
          ['shelf', 'crate'].includes(b.kind) &&
          b.items.some((s) => foods.some((f) => f === s.item && fresh(t.g, s))),
      )
      .toSorted((a, b) => distance(a, t.g.player) - distance(b, t.g.player))
    for (const b of sources) {
      if (count() >= target) break
      // 腹が減っていれば、死者が一体や二体いる家にも入る。
      const guards = t.foes(200).filter((a) => distance(a, b) < 9).length
      if (guards > (t.g.player.food < 45 ? 2 : 0)) continue
      if (!t.reachable(b)) continue
      for (const s of b.items.filter((i) => foods.some((f) => f === i.item && fresh(t.g, i))))
        if (count() < target) t.pick(b, s.id)
    }
    const trees = t.g.props
      .filter((b) => b.kind === 'apple' && !b.floor && b.hp > 0 && distance(b, centre(area)) < 90)
      .toSorted((a, b) => distance(a, t.g.player) - distance(b, t.g.player))
    for (const b of trees) {
      if (count() >= target && t.g.player.food > 60) break
      if ((b.ready ?? 0) > t.g.time || t.foes(200).some((a) => distance(a, b) < 9)) continue
      if (!t.reachable(b)) continue
      t.act2(b, 'を採る')
      t.eat()
    }
    t.eat()
  }
  // 地域の空いた寝台で、朝まで戸を閉めて休む。
  // settled なら、炉と棚のある家だけを選ぶ。
  function rest(area: string, wake = 6, settled = false) {
    // 砦では晴れた朝と夕方にワイバーンが飛ぶ。明るくなり切るか、暮れるまで休む。
    const flying = area === 'B' && ((wake > 5 && wake < 10) || (wake > 14 && wake < 18))
    const hour = !flying ? wake : wake < 10 ? 10 : 18
    // 群れの持ち場から離れ、壁の破れていない家ほどよい。
    const risk = (b: Prop) => {
      const near = t.g.actors
        .filter((a) => a.hp > 0 && !a.floor && isThreat(a))
        .reduce((n, a) => n + Math.max(0, 30 - distance(a, b)), 0)
      const holes = t.g.props.filter(
        (p) => p.house === b.house && p.hp <= 0 && ['wall', 'window', 'door'].includes(p.kind),
      ).length
      // 弔われていない遺体は夜に起き上がる。同じ家では眠らない。
      const bodies = t.g.actors.filter((a) => restless(a) && distance(a, b) < 9).length
      return near + (holes + bodies * 4) * 25 + distance(b, t.g.player) / 4
    }
    const homely = (house: string) =>
      ['hearth', 'shelf|crate'].every((kinds) =>
        t.g.props.some((p) => p.house === house && p.hp > 0 && kinds.split('|').includes(p.kind)),
      )
    const beds = t.g.props
      .filter((b) => b.kind === 'bed' && b.floor === 0 && region(b) === area && b.house)
      .filter((b) => !settled || homely(b.house!))
      .map((b) => ({ b, risk: risk(b) }))
      .toSorted((a, b) => a.risk - b.risk)
      .map((q) => q.b)
    const bed = beds.find((b) => t.reachable(b))
    if (!bed) throw Error('休める家がない ' + area)
    t.sleep(bed, hour)
    slept?.(area)
    return bed
  }
  // 傷が深いまま次の仕事へ向かわず、水と食べ物を取って休む。
  function recover(area: string) {
    for (let i = 0; i < 6 && t.g.player.hp < 55; i++) {
      refresh(area)
      // 昼のうちは短く休み、日暮れの群れが動く前に次を決める。
      const now = t.clock()
      rest(area, now > 5 && now < 15.5 ? Math.min(17, Math.round(now + 3)) : 7)
    }
  }
  function refresh(area: string) {
    t.drink(well(area))
    forage(area)
    t.drink(well(area))
  }
  return { well, forage, rest, recover, refresh }
}
