import { projection } from '../src/view/projection'
import { type Game, type Pos, type Prop, distance, pos, sound } from '../src/game/model'
import { step } from '../src/game/simulation'
import { swung } from './journey'
import { work } from '../src/game/items'
import { choices, reach } from '../src/ui/interact'
import { plan } from './stroll'
import { at } from '../src/world/terrain'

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
export function hands(g: Game) {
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
  // 閉じた戸と壁を避けて歩く。
  function to(goal: Pos) {
    for (const q of plan(g, p, goal)) walk(q.x, q.y)
  }
  // 仕事を続ける死者を物音で呼び、戸口で迎える。
  function defend(ticks: number, back = false) {
    sound(g, p, '戸を叩く', 14)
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
    swung(g)
    for (let i = 0; i < 90 && work(g); i++) tick(0, 0, b)
    return b
  }
  return { walk, to, act, defend, fail }
}
