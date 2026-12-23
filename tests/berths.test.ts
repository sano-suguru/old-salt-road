import { mkdirSync, writeFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { equip, transfer, work, use } from '../src/game/items'
import { distance, pos, region, type Game, type Prop, type Actor } from '../src/game/model'
import { start, step, swung } from './journey'
import { parse } from '../src/save/check'
import { choices, reach } from '../src/ui/interact'
import { blocked } from '../src/world/space'
import { at } from '../src/world/terrain'
import { valley518 } from './valleyFixture'

// 開始位置だけを現地の通路に指定し、支給品、住民、障害物、死者を変えずに試す。
function tick(g: Game, n: number, x = 0, y = 0) {
  for (let i = 0; i < n; i++)
    step(g, { x, y, aim: g.spawn, push: false, guard: false, attack: false, run: false })
  expect(g.player.hp, g.notice).toBeGreaterThan(0)
}
function act(g: Game, t: Prop | Actor, name: string, seconds = 0) {
  expect(reach(g).includes(t), t.name + ' ' + JSON.stringify(pos(g.player))).toBe(true)
  const action = choices(g, t, () => {}).find((a) => a.name.includes(name))
  if (!action) throw Error(t.name + ' ' + name + ' ' + g.notice)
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
  function go(x: number, y: number) {
    const dest = at(x, y)
    const deadline = g.tick + Math.ceil(distance(dest, p) * 15) + 20
    while (distance(p, dest) > 0.075) {
      if (g.tick >= deadline) throw Error('移動失敗 ' + JSON.stringify([pos(p), dest, g.notice]))
      step(g, {
        x: x - p.x,
        y: y - p.y,
        aim: dest,
        run: false,
        guard: false,
        push: false,
        attack: false,
      })
      if (!p.hp) throw Error(g.notice)
    }
  }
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
  const resident = (name: string) =>
    act(
      g,
      g.actors.find((a) => a.name === name)!,
      'を交換',
    )
  if (site === '石橋村') {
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
    const door = g.props.find((a) => a.house === 'D-h1' && a.kind === 'door')!
    act(g, door, '開ける')
    go(524, 1519.85)
    take('wheel')
    go(524, 1513.5)
    transfer(g, p.items.find((s) => s.item === 'wheel')!.id, b)
    go(524, 1516.4)
    take('plank')
    go(524, 1513.5)
    act(g, door, '閉める')
  } else if (site === '車大工') {
    // 交換に必要な板は3枚、抱えられるのは2枚。先に車大工の足元に置く。
    go(1562.3, 1526.5)
    salvage()
    go(1563.1, 1527.5)
    transfer(g, p.items.find((s) => s.item === 'plank')!.id, null)
    go(1560.8, 1526.5)
    salvage(1)
    go(1563.1, 1527.5)
    resident('車大工')
    expect(
      p.items.some((s) => s.item === 'wheel'),
      g.notice,
    ).toBe(true)
    go(1564, 1531.5)
    transfer(g, p.items.find((s) => s.item === 'wheel')!.id, b)
    go(1562.4, 1533.4)
    salvage()
    go(1564, 1533.4)
  } else if (site === '荷揚げ場') {
    // 倉庫西側の壁から板を回収し、開いた場所から木箱の縄を取る。
    go(1559.4, 1607.5)
    salvage()
    go(1560.95, 1607.5)
    take('rope')
    go(1558, 1607.5)
    go(1554, 1613.5)
  } else {
    go(2527, 1589.5)
    // 渡守から支給のパンと引き換えに縄を受け取る。
    resident('渡守')
    go(2532, 1589.5)
    go(2531.6, 1597.5)
    salvage()
    go(2532, 1607)
    go(2540, 1607)
    go(2540, 1613.5)
  }
}
for (const [site, area, kind, x, y] of [
  ['石橋村', 'D', 'cart', 518, 1510],
  ['車大工', 'E', 'cart', 1560, 1530],
  ['荷揚げ場', 'E', 'boat', 1554, 1607.5],
  ['葦原', 'F', 'boat', 2531, 1589.5],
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
