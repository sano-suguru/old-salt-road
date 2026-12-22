import { projection } from '../src/view/projection'
import { type Game, type Pos, type Prop, distance, pos } from '../src/game/model'
import { step } from '../src/game/simulation'
import { work, transfer } from '../src/game/items'
import { choices, reach } from '../src/ui/interact'
import { at } from '../src/world/terrain'
import { parse } from '../src/save/check'

export type Capture = (g: Game, name: string, angle: number, k: number, low?: boolean) => void

// 視点30度でWASDの8方向から行きたい方向へ最も近いものを毎tick選ぶ。
const camera = projection(30, 16)
const moves = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [-1, 0],
  [1, 0],
  [-1, 1],
  [0, 1],
  [1, 1],
] as const
const directions = moves.map(([u, v]) => {
  const { x, y } = camera.unproject(u, v, 0)
  const d = Math.hypot(x, y)
  return { x: x / d, y: y / d }
})
function hands(g: Game) {
  const p = g.player
  function fail(msg: string): never {
    throw Error(
      msg +
        JSON.stringify({
          here: pos(p),
          hp: p.hp,
          tick: g.tick,
          notice: g.notice,
          near: g.actors
            .filter((a) => a.hp > 0 && distance(a, p) < 3)
            .map((a) => [a.id, a.hp, a.x, a.y]),
        }),
    )
  }
  function tick(x: number, y: number, aim: Pos, attack = false) {
    let best = 0,
      dx = 0,
      dy = 0
    for (const dir of directions) {
      const value = dir.x * x + dir.y * y
      if (value > best) {
        best = value
        dx = dir.x
        dy = dir.y
      }
    }
    step(g, { x: dx, y: dy, aim, attack, push: false, guard: false, run: false })
    if (!p.hp) fail('倒れた')
  }
  function walk(x: number, y: number) {
    const end = at(x, y, p.floor)
    for (let i = 0; i < 480 && distance(p, end) > 0.07; i++) tick(x - p.x, y - p.y, end)
    if (distance(p, end) > 0.07) fail('進めない ' + x + ',' + y)
  }
  function defend(ticks: number, back = false) {
    for (let i = 0; i < ticks; i++) {
      const enemy = g.actors
        .filter((a) => a.hp > 0 && distance(a, p) < 2.1)
        .toSorted((a, b) => distance(a, p) - distance(b, p))[0]
      const evade = back && enemy?.windup && distance(p, enemy) < 1.31
      tick(
        evade ? p.x - enemy.x : 0,
        evade ? p.y - enemy.y : 0,
        enemy ?? p,
        !!enemy && distance(enemy, p) < 1.55 && p.stamina >= 16,
      )
    }
  }
  function find(name: string): Prop {
    const b = reach(g).find((a) => 'kind' in a && a.name.includes(name))
    if (!b || !('kind' in b)) return fail('見つからない ' + name)
    return b
  }
  function act(name: string, verb: string) {
    const b = find(name)
    const choice = choices(g, b, () => {}).find((o) => o.name.includes(verb))
    if (!choice) return fail('操作できない ' + name + ' ' + verb)
    choice.start()
    for (let i = 0; i < 90 && work(g); i++) tick(0, 0, b)
    return b
  }
  return { walk, act, defend, fail }
}

export function openTavern(g: Game, show?: Capture) {
  const p = g.player
  const { walk, act, defend, fail } = hands(g)
  Object.assign(p, at(1536, 1566))
  show?.(g, 'street', 210, 24)
  show?.(g, 'west', 120, 16)
  g.weather = '雨'
  walk(1536, 1567.5)
  act('板戸', '開ける')
  defend(330, true)
  walk(1536, 1574.5)
  act('裏木戸', '横木を抜く')
  act('裏木戸', '開ける')
  walk(1536, 1570.5)
  show?.(g, 'entry', 30, 24)
  act('・酒場', '通り抜ける')
  walk(1545, 1598)
  walk(1541, 1598)
  defend(510, true)
  p.crouch = true
  walk(1553, 1598)
  show?.(g, 'bar', 210, 24)
  const bar = act('地下倉の横木', '横木を抜く')
  if (!bar.open) fail('横木')
  p.crouch = false
  defend(510, true)
  walk(1559, 1598)
  defend(330)
  walk(1559, 1595.3)
  const keg = act('荷樽', '中身を見る')
  const cargo = keg.items.find((s) => s.item === 'grain')!
  transfer(g, cargo.id, keg)
  walk(1559, 1598)
  walk(1561, 1598)
  act('荷揚げ口から地上へ', '通り抜ける')
  walk(1553.5, 1613.34)
  const boat = act('川舟', '中身を見る')
  transfer(g, cargo.id, boat)
  if (!boat.items.some((s) => s.id === cargo.id)) fail('舟に積めない')
  return JSON.stringify(g)
}
export function carry(run: string, under: boolean, show?: Capture) {
  const g = parse(run)
  const { walk, act, fail } = hands(g)
  const p = g.player
  const boat = act('川舟', '中身を見る')
  const cargo = boat.items.find((s) => s.item === 'grain')!
  transfer(g, cargo.id, boat)
  const start = g.tick,
    wet = p.wet
  show?.(g, 'boat', 30, 24)
  show?.(g, 'quay', 210, 16, true)
  walk(1550, 1611)
  if (under) {
    act('・運河の荷揚げ口', '通り抜ける')
    walk(1550, 1598)
    show?.(g, 'cellar', 30, 16)
    walk(1539, 1598)
    act('酒場から地上へ', '通り抜ける')
  } else {
    walk(1546, 1594)
    walk(1536, 1576.5)
  }
  walk(1536, 1573.4)
  const box = act('木箱', '中身を見る')
  transfer(g, cargo.id, box)
  if (!box.items.some((s) => s.id === cargo.id)) fail('預けられない')
  const ticks = g.tick - start,
    soaked = p.wet - wet
  show?.(g, 'inside', 210, 24)
  walk(1536, 1579)
  show?.(g, 'rear', 30, 16)
  show?.(g, 'shore', 300, 12, true)
  return { g, ticks, wet: soaked, id: cargo.id }
}
