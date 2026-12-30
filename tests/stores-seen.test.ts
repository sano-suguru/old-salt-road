import { describe, expect, it } from 'vitest'
import { build } from '../src/world/build.ts'
import { partOf, type Item, type Site, type Store } from '../src/world/site.ts'

// 荷・包み・箱・袋・籠に見える物。遺体は、身に着けた荷を調べる時の目印になる。
const packs = new Set(
  (
    'bundle travelPack cargo coffer packBasket stoneGrip luteCase ' +
    'crate crateOpen chest sack sacks basket bedroll eelTrap beehive ' +
    'corpseCloth corpseHeap bier cloak cot elseCamp ' +
    'wagonWreck handcart cartOverturned boatWreck'
  ).split(' '),
)
// 名前が別の置き場で、開ける物や取る物に見える物。
const holders = new Set([
  ...packs,
  ...(
    'cart sledge sledgeTipped boat shelf herbShelf barrel desk altar ' +
    'coffin coffinOpen graveOpen spade bones listener bookPile gunPit ' +
    'stallVillage stallA stallB butcherBlock moneyTable chopBlock woodpile ' +
    'fieldKitchen trough cage kiln hammerGreat stump ' +
    'chapelTree shrineRoad saint offering turnipPatch appleTree'
  ).split(' '),
])
const named = /(荷|荷物|包み|箱|袋|籠)$/
const seeds = [1, 2, 3].map((seed) => [seed, build(seed)] as const)

// 部品を囲む四角から、置き場までの水平の距離。
function gap(i: Item, p: Store) {
  const dx = p.x - i.x,
    dy = p.y - i.y,
    c = Math.cos(i.turn),
    s = Math.sin(i.turn),
    { lo, hi } = partOf(i.part),
    x = dx * c + dy * s,
    y = dy * c - dx * s
  return Math.hypot(
    Math.max(lo[0] * i.size - x, 0, x - hi[0] * i.size),
    Math.max(lo[1] * i.size - y, 0, y - hi[1] * i.size),
  )
}
// 置いた所の床から上に、中の詰まった当たり判定が重なっているか。
function covers(o: Item, i: Item) {
  const c = Math.cos(o.turn),
    s = Math.sin(o.turn),
    dx = i.x - o.x,
    dy = i.y - o.y,
    x = (dx * c + dy * s) / o.size,
    y = (dy * c - dx * s) / o.size,
    z = (i.z - o.z) / o.size
  return !!partOf(o.part).solids?.some((b) => {
    const q = Math.cos(b.turn ?? 0),
      r = Math.sin(b.turn ?? 0),
      u = (x - b.x) * q + (y - b.y) * r,
      v = (y - b.y) * q - (x - b.x) * r
    return Math.abs(u) < b.w / 2 && Math.abs(v) < b.d / 2 && b.z0 < z + 0.2 && b.z1 > z + 0.2
  })
}
const terms = (when?: string) => when?.split('&') ?? []
function seen(site: Site, p: Store) {
  const [kinds, reach] = named.test(p.name) ? [packs, 0.4] : [holders, 1.2]
  return site.items.some(
    (i) =>
      i.layer === p.layer &&
      kinds.has(i.part) &&
      Math.abs(i.z - p.z) < 2 &&
      gap(i, p) < reach &&
      terms(i.when).every((w) => terms(p.when).includes(w)),
  )
}
describe('中身を調べられる所', () => {
  it.each(seeds)('荷や容れ物の絵が、同じ所に同じ間だけ出る(シード%i)', (_, site) => {
    const bare = site.stores
      .filter((p) => !p.item && !seen(site, p))
      .map((p) => `${p.id} ${p.name}`)
    expect(bare).toEqual([])
  })
  it.each(seeds)('置いた荷は、ほかの物に埋もれない(シード%i)', (_, site) => {
    const small = new Set([...packs].filter((k) => !partOf(k).solids))
    const buried = site.items
      .filter((i) => small.has(i.part) && partOf(i.part).hi[2] < 0.8)
      .flatMap((i) =>
        site.items
          .filter(
            (o) =>
              o.layer === i.layer &&
              Math.abs(o.x - i.x) + Math.abs(o.y - i.y) < 8 &&
              terms(o.when).every((w) => terms(i.when).includes(w)) &&
              covers(o, i),
          )
          .map((o) => `${i.part} ${i.x.toFixed(1)},${i.y.toFixed(1)} / ${o.part}`),
      )
    expect(buried).toEqual([])
  })
  it.each(seeds)('地下では、壁の中に入らない(シード%i)', (_, site) => {
    const sunk = site.stores
      .filter((p) => p.layer && site.survey.caves[p.layer - 1]!.open(p.x, p.y) > -0.15)
      .map((p) => `${p.id} ${p.name}`)
    expect(sunk).toEqual([])
  })
})
