import { mkdirSync, writeFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { equip, transfer, work, use } from '../src/game/items'
import {
  distance,
  pos,
  region,
  type Game,
  type Prop,
  type Actor,
  type Pos,
} from '../src/game/model'
import { start, step, swung } from './journey'
import { parse } from '../src/save/check'
import { choices, reach } from '../src/ui/interact'
import { beside, plan } from './stroll'
import { blocked } from '../src/world/space'
import { at } from '../src/world/terrain'
import { valley518 } from './sharedValley'

// 開始位置だけを現地の通路に指定し、支給品、住民、障害物、死者を変えずに試す。
function tick(g: Game, n: number, x = 0, y = 0) {
  for (let i = 0; i < n; i++)
    step(g, { x, y, aim: g.spawn, push: false, guard: false, attack: false, run: false })
  expect(g.player.hp, g.notice).toBeGreaterThan(0)
}
function act(g: Game, t: Prop | Actor, name: string, seconds = 0) {
  expect(reach(g).includes(t), t.name + ' ' + JSON.stringify(pos(g.player))).toBe(true)
  const action = choices(g, t, () => {}).find((a) => a.name.includes(name))
  if (!action)
    throw Error(t.name + ' ' + name + ' ' + g.notice + choices(g, t, () => {}).map((a) => a.name))
  action.start()
  swung(g)
  if (seconds) {
    expect(work(g)?.total, g.notice).toBe(seconds * 30)
    tick(g, seconds * 30 - 1)
    expect(work(g)?.left, g.notice).toBe(1)
    tick(g, 1)
    expect(work(g)).toBeUndefined()
  }
}
function prepare(g: Game, site: string, b: Prop) {
  const p = g.player
  function walk(dest: Pos) {
    const deadline = g.tick + Math.ceil(distance(dest, p) * 30) + 30
    while (distance(p, dest) > 0.075) {
      if (g.tick >= deadline) throw Error('移動失敗 ' + JSON.stringify([pos(p), dest, g.notice]))
      step(g, {
        x: dest.x - p.x,
        y: dest.y - p.y,
        aim: dest,
        run: false,
        guard: false,
        push: false,
        attack: false,
      })
      if (!p.hp) throw Error(g.notice)
    }
  }
  const go = (x: number, y: number) => {
    for (const q of plan(g, p, at(x, y, p.floor))) walk(q)
  }
  const near = (t: Prop) => {
    const q = beside(g, t, p)
    go(q.x, q.y)
  }
  const store = (item: string, floor: number) =>
    g.props
      .filter((a) => a.floor === floor && a.items.some((s) => s.item === item))
      .toSorted((a, c) => distance(a, p) - distance(c, p))[0]!
  function take(name: string) {
    const from = reach(g).find(
      (a): a is Prop =>
        'kind' in a && a.name !== '置いた荷' && a.items.some((s) => s.item === name),
    )
    if (!from) throw Error(name + ' ' + JSON.stringify(pos(p)))
    const stack = from.items.find((s) => s.item === name)!
    transfer(g, stack.id, from)
    expect(
      from.items.some((s) => s.id === stack.id),
      g.notice,
    ).toBe(false)
  }
  function freeHands() {
    if (p.items.some((s) => s.item === 'axe' && s.slot === 'hand')) equip(g, 'start-mallet')
    equip(g, 'start-mallet')
  }
  function salvage(n = 2) {
    if (!p.items.some((s) => s.slot === 'hand')) equip(g, 'start-mallet')
    for (let i = 0; i < n; i++) {
      const wall = reach(g).find((a): a is Prop => 'kind' in a && a.kind === 'wall' && a.hp > 0)
      if (!wall) throw Error('木壁 ' + JSON.stringify(pos(p)))
      act(g, wall, '外す', 4)
    }
    freeHands()
    for (let i = 0; i < n; i++) take('plank')
  }
  const resident = (name: string) => {
    const owner = g.actors.find((a) => a.name === name)!
    // 住民は家と仕事場を行き来する。いる所まで会いに行く。
    for (let i = 0; i < 8 && !reach(g).includes(owner); i++) {
      const from = plan(g, p, owner)
      for (const q of from.slice(0, -1)) walk(q)
      const last = from.at(-1)!
      const d = distance(p, last)
      if (d > 1) walk(at(last.x + (p.x - last.x) / d, last.y + (p.y - last.y) / d))
    }
    act(g, owner, 'を交換')
  }
  if (site === 'アルブルック村') {
    // 納屋の前で死者を迎え、車輪と板を分けて運ぶ。
    go(523, 1510)
    const walker = g.actors.find((a) => a.id === 'D-dead0')!
    // 仕事中の一体だけを、足元の物音で呼ぶ。
    walker.search = 180
    walker.target = pos(p)
    for (let i = 0; i < 200 && walker.hp; i++)
      step(g, {
        x: 0,
        y: 0,
        aim: pos(walker),
        run: false,
        push: false,
        guard: false,
        attack: distance(p, walker) < 1.6 && i % 3 === 0,
      })
    expect(walker.hp).toBe(0)
    if (p.bleeding) {
      tick(g, 30)
      use(g, 'start-clean')
      tick(g, 90)
      expect(p.bleeding, g.notice).toBe(false)
    }
    freeHands()
    go(524, 1513.5)
    // ティルが戻ると戸を閉める。出入りのたびに開いているかを確かめる。
    const pass = (y: number) => {
      const gate = g.props.find((a) => a.id === 'D-h1-0')!
      walk(at(524, y > 1514.5 ? 1513.5 : 1516))
      if (!gate.open) act(g, gate, '戸を開ける')
      tick(g, 30)
      walk(at(524, y))
    }
    pass(1516)
    near(store('wheel', 0))
    take('wheel')
    go(524, 1516)
    pass(1513.5)
    transfer(g, p.items.find((s) => s.item === 'wheel')!.id, b)
    pass(1516)
    near(store('plank', 0))
    take('plank')
    go(524, 1516)
    pass(1513.5)
  } else if (site === 'ベルタ') {
    // 交換に必要な板は3枚、抱えられるのは2枚。先に車大工の足元に置く。
    go(1562.3, 1526.5)
    salvage()
    go(1563.1, 1527.5)
    transfer(g, p.items.find((s) => s.item === 'plank')!.id, null)
    go(1560.8, 1526.5)
    salvage(1)
    go(1563.1, 1527.5)
    resident('ベルタ')
    expect(
      p.items.some((s) => s.item === 'wheel'),
      g.notice,
    ).toBe(true)
    go(1564, 1531.5)
    transfer(g, p.items.find((s) => s.item === 'wheel')!.id, b)
    go(1566.2, 1526.5)
    salvage()
    go(1564, 1531.5)
  } else if (site === '荷揚げ場') {
    // 通りの家から縄を取り、倉庫の西側の壁から板を回収する。
    const front = g.props.find((a) => a.house === store('rope', 0).house && a.kind === 'door')!
    if (!front.open) {
      near(front)
      act(g, front, '開ける')
      tick(g, 20)
    }
    near(store('rope', 0))
    take('rope')
    go(1559.4, 1607.5)
    salvage()
    go(1554, 1613.5)
  } else {
    // 渡守から支給のパンと引き換えに縄を受け取る。
    resident('マティス')
    go(2532, 1589.5)
    go(2531.6, 1597.5)
    salvage()
    go(2532, 1607)
    go(2540, 1607)
    go(2540, 1613.5)
  }
}
for (const [site, area, kind, x, y] of [
  ['アルブルック村', 'D', 'cart', 518, 1510],
  ['ベルタ', 'E', 'cart', 1560, 1530],
  ['荷揚げ場', 'E', 'boat', 1556, 1552],
  ['リート沼', 'F', 'boat', 2531, 1589.5],
] as const) {
  const boat = kind === 'boat'
  test(
    site + 'の' + (boat ? '舟' : '荷車') + 'を現地で直し、積載中に読み直して元の場所へ戻す',
    () => {
      let g = start(valley518(), 518, '工兵')
      Object.assign(g.player, at(x, y))
      expect(blocked(g, g.player)).toBe(false)
      const vehicles = g.props.filter((a) => a.kind === kind)
      expect(vehicles).toHaveLength(2)
      let b = vehicles.find((a) => region(a) === area)!
      const id = b.id
      expect(b.stage).toBe(0)
      const original = pos(b)
      prepare(g, site, b)
      expect(reach(g)[0]).toBe(b)
      if (process.env.OSR_PORTS) {
        mkdirSync('coverage/ports', { recursive: true })
        writeFileSync('coverage/ports/' + site + '.json', JSON.stringify(g))
      }
      act(g, b, 'を直す', boat ? 10 : 12)
      expect(b.hp, g.notice).toBe(60)
      transfer(g, 'start-flint', b)
      expect(b.items.map((s) => s.id)).toEqual(['start-flint'])
      act(g, b, boat ? '舟に乗る' : '荷車を握る')
      expect(g.player.ride, g.notice).toBe(b.id)
      tick(g, 30, 0, boat ? 1 : -1)
      expect(distance(b, original), g.notice).toBeCloseTo(boat ? 3 : 1.65)
      const dx = site === '荷揚げ場' ? 1 : -1
      tick(g, 120, dx)
      expect(g.noises.find((a) => a.name === (boat ? '櫂の音' : '車輪の軋み'))?.radius).toBe(
        boat ? 10 : 8,
      )
      expect(Math.abs(b.x - original.x)).toBeCloseTo(boat ? 12 : 6.6)
      const saved = JSON.stringify(g)
      g = parse(saved)
      expect(JSON.stringify(g) === saved).toBe(true)
      b = g.props.find((a) => a.id === id)!
      expect(g.player.ride).toBe(b.id)
      expect(b.items.map((s) => s.id)).toEqual(['start-flint'])
      if (boat) {
        transfer(g, 'start-flint', b)
        expect(g.notice).toContain('接岸')
        expect(b.items.map((s) => s.id)).toEqual(['start-flint'])
      }
      tick(g, 120, -dx)
      tick(g, 30, 0, boat ? -1 : 1)
      expect(distance(b, original)).toBeCloseTo(0)
      act(g, b, boat ? '桟橋に降りる' : '荷車を放す')
      expect(g.player.ride).toBeUndefined()
      expect(blocked(g, g.player)).toBe(false)
      expect(b.hp).toBe(60)
      // 火打ち道具を回収後、水の入った革袋へ積み替え、離れた手と荷台を再び保存する。
      transfer(g, 'start-flint', b)
      transfer(g, 'start-flask', b)
      const restored = parse(JSON.stringify(g))
      expect(restored.player.ride).toBeUndefined()
      expect(restored.player.items.some((s) => s.id === 'start-flint')).toBe(true)
      const cargo = restored.props.find((a) => a.id === id)!.items
      expect(cargo.map((s) => [s.id, s.water])).toEqual([['start-flask', 1]])
    },
  )
}
