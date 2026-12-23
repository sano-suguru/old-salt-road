import { expect } from 'vitest'
import type { Game, Pos, Prop } from '../src/game/model'
import { reach, choices } from '../src/ui/interact'
import { use } from '../src/game/items'
import { distance, pos } from '../src/game/model'

// 種518。漁師宅で夜霧を待つ。リート沼の交点からの相対位置で歩く。
export function reedCamp(
  g: Game,
  path: (...points: [number, number][]) => void,
  wait: (p: Pos) => void,
  act: (name: string, action: string) => Prop,
  take: (b: Prop, item: string, count?: number) => void,
  checkpoint: (name: string) => void,
  resume?: string,
) {
  const p = g.player
  const prop = (id: string) => g.props.find((b) => b.id === id)!
  const flask = () => p.items.find((s) => s.id === 'start-flask')!
  function eat() {
    const before = p.food
    for (let i = 0; i < 3; i++) {
      const apple = p.items.find((s) => s.item === 'apple')!
      use(g, apple.id)
    }
    expect(p.food).toBeCloseTo(Math.min(100, before + 30))
  }
  const doAt = (b: Prop, name: string) => {
    if (!reach(g).includes(b)) throw Error('届かない ' + [b.name, b.id, JSON.stringify(pos(p))])
    const o = choices(g, b, () => {}).find((option) => option.name.includes(name))
    if (!o) throw Error('選択不可 ' + name + ' ' + g.notice)
    o.start()
  }
  const until = (tick: number) => {
    const spot = pos(p)
    if (g.tick > tick) throw Error('予定を超過 ' + [tick, g.tick])
    while (g.tick < tick && p.hp) wait(spot)
    if (!p.hp) throw Error('滞在中に死亡 ' + [g.tick, g.notice, p.food, p.water])
  }
  const enter = () => {
    path([14, 5.5])
    act('板戸', '閉める')
  }
  const leave = () => {
    path([14, 10], [14, 5.5])
    act('板戸', '開ける')
    path([14, 3], [7, 3], [7, 17], [0, 17], [0, 32])
  }
  const well = prop('F-town-1')
  const bed = prop('F-h1-33')
  const water = () => {
    const x = well.x - 2540 - 1.45
    path([x, 32], [x, well.y - 1570])
    if (flask().water !== 4) doAt(well, '革袋に水をくむ')
    expect(flask().water, g.notice).toBe(4)
    for (let i = 0; i < 4 && p.water < 98; i++) doAt(well, 'その場で水を飲む')
    path([x, 32], [0, 32])
  }
  const returnHome = () => {
    path([0, 17], [7, 17], [7, 3], [14, 3])
    enter()
    path([14, 10], [13, 10])
  }
  // 舟小屋の修理跡から入って薪を持ち出し、閉めた漁師宅で冷えを取る。
  if (!resume || resume === 'shore') {
    path([0, 31], [14, 31], [14, 29.3], [14, 25.65], [13.1, 25.65])
    take(prop('F-h2-29'), 'wood', 1)
    path([14, 25.65], [14, 22.5])
    act('板戸', '開ける')
    path([14, 17], [7, 17], [7, 3], [14, 3])
    enter()
    path([14, 7.75], [15, 7.75])
    expect(act('炉', '火を起こす').fuel, g.notice).toBeGreaterThan(g.time)
    until(g.tick + 3400)
    expect(p.cold).toBe(0)
    expect(p.wet).toBeLessThan(60)
    path([14, 7.75])
    checkpoint('fire')
  }
  // 出発は初日14時。2日目から8日目まで、同じ時刻に東の土手を回って六本の果樹へ。
  const first = resume?.startsWith('inn') ? Number(resume.slice(3)) + 1 : 0
  for (let day = first; day < 7; day++) {
    const harvest = day * 108000 + 74500
    leave()
    water()
    path([32, 32], [32, 55], [0, 55], [0, 84.5])
    const apples = g.props
      .filter((b) => b.kind === 'apple' && b.id.startsWith('F-town-'))
      .toSorted((a, b) => b.x - a.x)
      .slice(0, 6)
    for (const [i, b] of apples.entries()) {
      path([b.x - 2540, 84.5], [b.x - 2540, b.y - 1570 + (b.y > 1654 ? -1.1 : 1.1)])
      until(harvest + i * 200)
      doAt(b, 'リンゴを採る')
      expect(b.ready).toBe(g.time + 86400)
      if (i === 2) eat()
      path([b.x - 2540, 84.5])
    }
    path([0, 84.5], [0, 55], [32, 55], [32, 32], [0, 32])
    water()
    returnHome()
    doAt(bed, '6時間休む')
    expect(p.rest, g.notice).toBe(27000)
    until(g.tick + 27000)
    expect(g.notice).toBe('目が覚めた')
    eat()
    use(g, flask().id)
    until(harvest + 51000)
    use(g, flask().id)
    if (day < 6) {
      until(harvest + 77000)
      use(g, flask().id)
      until(harvest + 101000)
    } else {
      until(790000)
      use(g, flask().id)
    }
    checkpoint('inn' + day)
    console.log(
      '漁師宅',
      day + 2 + '日目',
      g.tick,
      Math.round(p.hp),
      Math.round(p.food),
      Math.round(p.water),
    )
    expect(p.hp).toBeGreaterThan(0)
  }
  leave()
  water()
  path([19, 32], [19, 36])
  until(792006)
  expect(g.weather).toBe('霧')
  path([19, 38.3])
  const wisp = g.actors.find((a) => a.id === 'F-light')!
  expect(wisp.moving).toBe(true)
  expect(distance(p, wisp)).toBeLessThan(8)
  checkpoint('light')
  path([19, 36], [0, 36], [0, 43.5])
  checkpoint('fog')
}
