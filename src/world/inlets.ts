import { checkLandingPaths } from './marsh'
import { distance, pos, type Actor, type Land, type Pos } from '../game/model'
import { audibility } from './acoustics'
import { InvalidLayout } from './alternative'
import { path } from './approach'
import { worldRoll } from './random'
import { blocked } from './space'
import { at, water, shoals } from './terrain'
import { generatorVersion, habitatVersion } from './version'

export const levee = 1607
const stakes = [2491, 2497, 2508, 2515, 2525, 2535, 2542, 2546, 2556]
const surface = (g: Land, p: Pos) => water(p.x, p.y, g.template, generatorVersion)
function animals(g: Land) {
  const drowned = g.actors
    .filter((a) => a.name === '溺死者')
    .toSorted((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  function unique(name: string) {
    const matches = g.actors.filter((a) => a.name === name)
    if (matches.length !== 1) throw new InvalidLayout('葦原の個体数が異なる ' + name)
    return matches[0]!
  }
  const kelpie = unique('水馬')
  const horse = unique('渡守の馬')
  const wisp = unique('鬼火')
  if (drowned.length !== 3) throw new InvalidLayout('溺死者の個体数が異なる')
  return { drowned, kelpie, horse, wisp }
}

export function inlets(g: Land, seed: number) {
  const { drowned, kelpie, horse, wisp } = animals(g)
  const draw = (id: string, purpose: string) =>
    worldRoll(seed, { version: habitatVersion, regionId: 'F', placeId: id, purpose, index: 0 })
  // 同じ岸に寄せられた流れ藻に縄が絡む。水馬はその反対側から上がる。
  const drift = draw('shore', 'current') < 0.6 ? 1 : -1
  // 白布は堤の歩ける側だけに結び、発光オブジェクトの出る先には置かない。
  for (const x of stakes)
    g.props.push({
      ...at(x, levee + 1.15),
      id: 'F-bank-' + x,
      kind: 'post',
      name: '白布の杭',
      w: 0.18,
      h: 0.18,
      hp: 60,
      items: [],
    })
  kelpie.work = at(2502, 1609.5)
  const places: Pos[] = []
  const local = {
    ...g,
    props: g.props.filter(
      (p) => p.floor === 0 && p.x >= 2490 && p.x <= 2570 && p.y >= 1600 && p.y <= 1622,
    ),
  }
  function reachable(a: Actor, p: Pos) {
    if (a === wisp) return true
    if (a === horse) return !blocked(local, p)
    try {
      path(local, a.name, [a === kelpie ? kelpie.work! : at(p.x, levee), p])
      return true
    } catch (error) {
      if (!(error instanceof InvalidLayout)) throw error
      return false
    }
  }
  function choose(a: Actor, options: [string, number, Pos][], tile: ReturnType<typeof water>) {
    const sorted = options.toSorted(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
    const valid = sorted.filter(
      ([, , p]) =>
        surface(g, p) === tile &&
        reachable(a, p) &&
        places.every((other) => distance(other, p) > 1.3),
    )
    if (!valid.length) throw new InvalidLayout(a.name + 'の岸が塞がっている')
    if (valid.length !== sorted.length) g.repairs?.push(a.id + 'の候補を同じ岸の空きへ絞った')
    let n = draw(a.id, 'lair') * valid.reduce((sum, [, weight]) => sum + weight, 0)
    const [, , p] = valid.find(([, weight]) => (n -= weight) < 0) ?? valid.at(-1)!
    Object.assign(a, p, { home: pos(p), angle: -Math.PI / 2 })
    places.push(p)
  }
  shoals.forEach(({ x }, i) => {
    const side = i === 0 ? -1 : drift
    // 東岸の先は発光オブジェクトの深み。流れが東向きでも、縄は浅瀬の中ほどで止まる。
    const edge = i === 2 && side === 1 ? 0.55 : 2.25 * side
    choose(
      drowned[i]!,
      [
        ['bank', 2, at(x + side, 1611.5)],
        ['mouth', 3, at(x, 1613.35)],
        ['weeds', drift === side ? 6 : 3, at(x + edge, 1612.5)],
      ],
      'ford',
    )
  })
  choose(
    kelpie,
    [
      ['grass', drift === 1 ? 5 : 2, at(2503.5, 1612.75)],
      ['inlet', 3, at(2502.5, 1612.5)],
      ['lock', 4, at(2503, 1613.5)],
    ],
    'ford',
  )
  choose(
    horse,
    [
      ['high', 4, at(2507, 1609.5)],
      ['stake', 3, at(2509, 1609)],
      ['tow', 2, at(2508, 1610)],
    ],
    undefined,
  )
  choose(
    wisp,
    [
      ['east', 3, at(2559.25, 1615.75)],
      ['middle', 4, at(2559, 1615.25)],
      ['west', 2, at(2558.5, 1615.5)],
    ],
    'canal',
  )

  g.roads.push(
    { cart: false, points: [at(2488, levee), at(2540, levee), at(2540, 1613)] },
    { cart: false, points: [at(2540, levee), at(2558, levee)] },
    { cart: false, points: [at(2504.5, levee), at(2504.5, 1611)] },
  )
}

export function checkInlets(g: Land) {
  checkLandingPaths(g)
  const { drowned, kelpie, horse, wisp } = animals(g)
  const gate = g.props.find((p) => p.name === '堤ハンドル')
  const dock = g.props.find((p) => p.name === '桟橋' && p.x > 2500)
  if (
    !gate ||
    !dock ||
    !kelpie.work ||
    surface(g, kelpie.work) ||
    distance(kelpie.work, gate) > 4 ||
    distance(gate, kelpie) > 4 ||
    surface(g, kelpie) !== 'ford' ||
    surface(g, kelpie.home) !== 'ford' ||
    surface(g, horse)
  )
    throw new InvalidLayout('水門の脇に水馬と渡守の馬を置けない')
  const bell = { ...pos(horse), name: '馬の鈴', radius: 12, tick: 0 }
  for (const listener of [kelpie, at(gate.x, levee)])
    if (audibility(g, listener, bell) < 0) throw new InvalidLayout('堤から馬の鈴が聞こえない')
  for (const [i, a] of drowned.entries()) {
    if (
      surface(g, a) !== 'ford' ||
      Math.abs(a.x - shoals[i]!.x) > shoals[i]!.width ||
      distance(a, wisp) < 8
    )
      throw new InvalidLayout('溺死者の入り江が重なっている')
    path(g, '浅瀬への道', [at(a.x, levee), a])
  }
  const splash = { ...pos(kelpie.home), name: '水しぶき', radius: 8, tick: 0 }
  if (drowned.filter((a) => audibility(g, a, splash) >= 0).length !== 1)
    throw new InvalidLayout('水馬の着水と溺死者が交差しない')
  path(g, '水馬の逃げ道', [gate, kelpie.work, kelpie.home])
  path(g, '堤の扉から下流の出口', [
    at(2512, 1604),
    at(2512, levee),
    at(2533, levee),
    at(2533, 1605),
  ])
  path(g, '渡し場と堤から集落へ', [dock, at(dock.x, levee), at(dock.x, 1570)])
  path(g, '桟橋から舟小屋', [at(dock.x, 1601), at(2554, 1601), at(2554, 1599.3)])
  path(g, '堤ハンドル', [at(gate.x, levee), gate])
  for (let x = 2488; x <= 2569; x += 0.5) {
    const spot = at(x, levee)
    if (blocked(g, spot, 0.7) || surface(g, spot))
      throw new InvalidLayout('岸に下りずに通れる堤がない')
  }
  for (let step = 0; step < 3; step++) {
    const light = at(wisp.home.x + 5 * step, wisp.home.y),
      approach = at(light.x, 1612.75)
    if (
      surface(g, light) !== 'canal' ||
      distance(approach, light) > 4 ||
      distance(dock, light) < 8 ||
      surface(g, approach)
    )
      throw new InvalidLayout('鬼火が深みの縁を外れている')
    path(g, '鬼火から堤に戻る道', [approach, at(approach.x, levee)])
  }
}
