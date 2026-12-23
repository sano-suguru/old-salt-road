import { expect } from 'vitest'
import { mass, stack } from '../src/game/catalog'
import { distance, pos, region, type Land, type Pos } from '../src/game/model'
import { start, step } from './journey'
import { drive, transport } from '../src/game/transport'
import { projection } from '../src/view/projection'
import { choices } from '../src/ui/interact'
import { blocked, move } from '../src/world/space'
import { line } from '../src/world/line'
import { at } from '../src/world/terrain'
import { reverse, routes } from './roads'

// 死者の追跡は32mまで。一本の道を何kmも追わせず、実際に地域が切り替わる区間で
// 一体を相手に歩き、境界を越えて見失った後に引き返すまでを調べる。
export function pursuit(land: Land) {
  const walkerSample = land.actors.find((a) => a.name === '歩く死者' && !a.combat?.prone)!
  for (const { id, points } of routes(land)) {
    const i = points.findIndex((p) => region(p) === id[1])
    const a = points[i - 1]!,
      b = points[i]!
    const axis = Math.floor(a.x / 1024) === Math.floor(b.x / 1024) ? 'y' : 'x'
    const boundary = (Math.floor(Math.min(a[axis], b[axis]) / 1024) + 1) * 1024
    const f = (boundary - a[axis]) / (b[axis] - a[axis])
    const p = at(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f)
    for (const sign of [1, -1]) {
      const dir = sign / distance(a, b)
      const x = (b.x - a.x) * dir,
        y = (b.y - a.y) * dir
      const onLine = (m: number) => at(p.x + x * m, p.y + y * m)
      const home = onLine(-8)
      const walker = {
        ...structuredClone(walkerSample),
        ...home,
        home,
        angle: Math.atan2(y, x),
      }
      const g = start(
        {
          ...land,
          spawn: onLine(-4),
          actors: [walker],
          props: structuredClone(land.props.filter((v) => distance(v, p) < 80)),
        },
        518,
        '従士',
      )
      // 昼の死者は、物音などで起こされるまで近くの人を追わない。
      const foe = g.actors[0]!
      Object.assign(foe, { search: 1500, target: pos(g.player) })
      const route = sign === 1 ? id : reverse(id)
      const target = onLine(36)
      expect(region(home)).toBe(route[0])
      expect(region(target)).toBe(route[1])
      let far = 0
      for (let n = 0; n < 1500; n++) {
        const moving = distance(g.player, target) > 0.05
        step(g, {
          x: moving ? x : 0,
          y: moving ? y : 0,
          aim: walker,
          run: false,
          push: false,
          attack: false,
          guard: false,
        })
        if (region(walker) === route[1]) far = Math.max(far, distance(walker, home))
        if (!moving && far && distance(walker, home) < 0.13) break
      }
      console.log(
        route,
        '追跡',
        far.toFixed(2),
        'm、帰着誤差',
        distance(walker, home).toFixed(2),
        'm',
        g.tick,
        'tick',
      )
      expect(distance(g.player, target), route).toBeLessThan(0.06)
      expect(far, route).toBeGreaterThan(14)
      expect(far, route).toBeLessThanOrEqual(32.001)
      expect(distance(walker, home), route).toBeLessThan(0.13)
    }
  }
}

// 曲がり角でカメラを選び、走行中はその視点で押せるWASDと斜め入力だけを使う。
function directions(angle: number) {
  const view = projection(angle, 16)
  const inputs = []
  for (const sx of [-1, 0, 1])
    for (const sy of [-1, 0, 1]) {
      if (!sx && !sy) continue
      const { x, y } = view.unproject(sx, sy, 0)
      const length = Math.hypot(x, y)
      inputs.push({ x: x / length, y: y / length })
    }
  return inputs
}

export function haul(land: Land) {
  // 人の居座りや戦闘は別試験。補修済みの村の荷車で満載のまま各道を往復する。
  const g = start(structuredClone(land), 518, '工兵')
  g.actors = []
  g.player.items = []
  const gate = g.props.find((b) => b.name === '城門' && b.kind === 'door')!
  const cart = g.props.find((b) => b.kind === 'cart' && region(b) === 'D')!
  const cargo = Array.from({ length: 15 }, (_, i) => stack('cargo-' + i, 'plank', 2))
  const depot = pos(cart)
  Object.assign(cart, { hp: 60, stage: 1, items: structuredClone(cargo) })
  expect(mass(cart.items)).toBe(60000)
  Object.assign(g.player, at(cart.x + 1.25, cart.y))
  function action(name: string) {
    transport(g, cart)
      .find((o) => o.name === name)!
      .start()
    expect(g.player.ride).toBe(cart.id)
  }
  action('荷車を握る')
  function along(dest: Pos) {
    const origin = pos(cart)
    const length = distance(origin, dest)
    const inputs = directions(Math.abs(origin.x - dest.x) > Math.abs(origin.y - dest.y) ? 120 : 30)
    // 道の中心を0.1m先読みし、目標の方向に最も近いキーで車輪を進める。
    for (let ticks = 0; distance(cart, dest) > 0.04; ticks++) {
      if (ticks > length * 25 + 1) throw Error('荷車の進みが遅い')
      const t = Math.min(1, (distance(origin, cart) + 0.1) / length)
      const dx = origin.x + t * (dest.x - origin.x) - cart.x,
        dy = origin.y + t * (dest.y - origin.y) - cart.y
      let best = -Infinity,
        first = inputs[0]!
      for (const d of inputs) {
        const dot = d.x * dx + d.y * dy
        if (dot > best) {
          best = dot
          first = d
        }
      }
      g.tick++
      while (g.noises.length && g.noises[0]!.tick < g.tick - 30) g.noises.shift()
      const x = cart.x,
        y = cart.y
      drive(g, first.x, first.y, false)
      if (Math.abs(Math.hypot(cart.x - x, cart.y - y) - 1.65 / 30) > 1e-7)
        throw Error(
          '車輪が一歩分進まない ' + x + ',' + y + ' → ' + dest.x + ',' + dest.y + ' ' + g.notice,
        )
    }
  }
  // EからBへ向かうとき、荷を門前に置き、歩行路で内側へ回って6秒かけて閂を引く。
  function openGate() {
    const path = g.roads.at(-1)!.points
    const latch = g.props.find((b) => b.name === '城門' && b.kind === 'facility')!
    expect(gate.open).toBeFalsy()
    along(path.at(-1)!)
    const grip = pos(g.player)
    drive(g, 0, 0, true)
    function walk(p: Pos) {
      move(g, g.player, p.x - g.player.x, p.y - g.player.y)
      expect(distance(g.player, p)).toBeLessThan(0.001)
    }
    for (const p of path.toReversed()) walk(p)
    walk(latch)
    choices(g, latch, () => {})
      .find((o) => o.name.includes('閂を引く'))!
      .start()
    for (let i = 0; i < 180; i++)
      step(g, { x: 0, y: 0, aim: latch, attack: false, guard: false, push: false, run: false })
    expect(gate.open).toBe(true)
    walk(grip)
    action('荷車を握る')
  }
  const network = new Map<string, Pos[]>()
  for (const { id, points, cart: wide } of routes(g))
    if (wide) {
      network.set(id, points)
      network.set(reverse(id), points.toReversed())
    }
  function face(quarter: number) {
    for (let turn = 0; turn < 3 && Math.cos(cart.angle! - (quarter * Math.PI) / 2) < 0.999; turn++)
      action('荷車を回す')
    expect(Math.cos(cart.angle! - (quarter * Math.PI) / 2)).toBeGreaterThan(0.999)
  }
  along(at(depot.x, g.spawn.y))
  along(g.spawn)
  for (const id of ['DA', 'AD', 'DE', 'EB', 'BE', 'EF', 'FC', 'CF', 'FE', 'ED']) {
    const path = network.get(id)!
    expect(distance(cart, path[0]!)).toBeLessThan(0.04)
    const departure = g.tick
    for (const [i, q] of path.entries()) {
      if (!i) continue
      const last = path[i - 1]!
      face(Math.round(Math.atan2(q.y - last.y, q.x - last.x) / (Math.PI / 2)))
      if (id === 'EB' && i === path.length - 1) openGate()
      along(q)
    }
    console.log(id, '荷車', g.tick - departure, 'tick')
    expect(region(cart)).toBe(id[1])
    expect(distance(g.player, cart)).toBeCloseTo(1.25)
    expect(cart.items).toEqual(cargo)
    network.delete(id)
  }
  expect(network.size).toBe(0)
  face(0)
  along(at(depot.x, g.spawn.y))
  along(depot)
  drive(g, 0, 0, true)
  expect(g.player.ride).toBeUndefined()
  expect(cart.items).toEqual(cargo)
}

// 車輪や庇の反対側へ寄る余地があるか、同じ40 mを往復して計る。
// 始点だけを指定。攻撃・防御・障害物回避はせず、位置の補正もしない。
export function passBy(land: Land) {
  const paths = land.roads.map((r) => line(r.points))
  const records: { aware: number; hurt: boolean }[][] = []
  for (const stop of ['DA-2', 'AB-1', 'AB-5', 'BE-4', 'CF-1', 'CF-4', 'DE-4', 'DE-8', 'EF-1']) {
    const trace = land.props.find((b) => b.id === 'road-' + stop + '-trace')!
    const shelter = land.props.find((b) => b.id === trace.id.replace('trace', 'cover'))!
    const u = Math.cos(trace.angle!),
      v = Math.sin(trace.angle!)
    const flank = Math.sign((shelter.y - trace.y) * u - (shelter.x - trace.x) * v)
    for (const direction of [1, -1]) {
      const modes = []
      for (const [lateral, speed] of [
        [0, '歩'],
        [-2, '歩'],
        [-2, '低'],
        [0, '走'],
      ] as const) {
        const g = start(structuredClone(land), 518, '従士'),
          p = g.player
        const side = lateral * flank
        const point = (along: number) =>
          at(trace.x + u * along - v * side, trace.y + v * along + u * side)
        // 街道が曲がる所では、曲がり角までの直線を歩く。
        const end = (sign: number) => {
          let m = 20
          while (
            m > 8 &&
            !paths.some((path) =>
              path.near(at(trace.x + u * sign * m, trace.y + v * sign * m), 0.5),
            )
          )
            m--
          return point(sign * m)
        }
        const from = end(-direction),
          aim = end(direction)
        expect(blocked(g, from) || blocked(g, aim), stop).toBe(false)
        const x = aim.x - from.x,
          y = aim.y - from.y
        Object.assign(p, from, { angle: Math.atan2(y, x), crouch: speed === '低' })
        let still = 0
        const aware = new Set<string>(),
          near = g.actors.filter((d) => distance(d, trace) < 20)
        while (p.hp > 0 && distance(p, aim) > 0.15 && g.tick < 1100 && still < 30) {
          const previous = pos(p)
          step(g, { x, y, run: speed === '走', attack: false, guard: false, push: false, aim })
          for (const foe of near) if (foe.search) aware.add(foe.id)
          still = distance(previous, p) < 0.005 ? still + 1 : 0
        }
        expect(distance(p, aim), [stop, direction, lateral, speed].join(' ')).toBeLessThanOrEqual(
          0.15,
        )
        modes.push({ aware: aware.size, hurt: p.hp < 100 })
      }
      records.push(modes)
    }
  }
  const results = ['中央を歩く', '端を歩く', '端を低く', '中央を走る'].map((name, i) => ({
    name,
    searches: records.reduce((sum, modes) => sum + modes[i]!.aware, 0),
    wounded: records.filter((modes) => modes[i]!.hurt).length,
    count: records.length,
  }))
  console.log(results)
  // 昼の死者は主に足音で気付く。端へ寄るだけでは変わらないことがあるが、低く進めば減る。
  expect(results[1]!.searches).toBeLessThanOrEqual(results[0]!.searches)
  expect(results[2]!.searches).toBeLessThan(results[1]!.searches)
  expect(results[0]!.searches).toBeLessThan(results[3]!.searches)
}
