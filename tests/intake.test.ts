import { expect, test, vi } from 'vitest'
import { blowing, warm } from '../src/game/heat'
import { type Game, distance, pos } from '../src/game/model'
import { start, step } from '../src/game/simulation'
import { wound } from '../src/game/strikes'
import { parse } from '../src/save/check'
import { choices, reach } from '../src/ui/interact'
import { foundry } from '../src/view/furnace'
import { Paint } from '../src/view/paint'
import { valley518 } from './valleyFixture'

const gate = (g: Game) => g.props.find((b) => b.name === '取水板')!
const beast = (g: Game) => g.actors.find((a) => a.name === 'バジリスク')!
const vent = (run: Game) => run.props.find((b) => b.name === 'ふいご')!
function operate(g: Game) {
  const b = gate(g)
  expect(reach(g)).toContain(b)
  choices(g, b, () => {})
    .find((a) => a.name.includes('取水板を'))!
    .start()
}
function wait(g: Game, n: number) {
  for (let i = 0; i < n; i++)
    step(g, { x: 0, y: 0, aim: g.player, run: false, guard: false, attack: false, push: false })
}

test('08J　四日目の夜、保存を挟んで取水を止めてから30分ちょうどで開き直す', () => {
  const g = start(valley518(), 518, '工兵'),
    snake = beast(g)
  // ほかの生物の干渉を除き、実際の固定更新で通る時刻を使う。
  g.actors = [snake]
  g.tick = 262432
  g.time = 260345.6
  Object.assign(snake, pos(snake.work!))
  Object.assign(g.player, { x: 2500.1, y: 514 })
  operate(g)
  expect(gate(g).open).toBe(false)
  // 温度が変わる直前までの待機を省略。再開の前後で同じ入力量を使う。
  g.tick += 2248
  g.time = 262144
  wait(g, 1)
  expect(warm(gate(g), g.time)).toBe(true)
  const reloaded = parse(JSON.stringify(g))
  for (const run of [g, reloaded]) {
    wait(run, 1)
    expect(run.time).toBe(262145.6)
    operate(run)
    expect(gate(run).open).toBe(true)
    expect(gate(run).stage).toBe(0)
    expect(warm(gate(run), run.time + 1799.2)).toBe(false)
    expect(warm(gate(run), run.time + 1800)).toBe(true)
    wait(run, 200)
    expect(distance(beast(run), beast(run).home)).toBeLessThan(0.13)
  }
  expect(pos(beast(reloaded))).toEqual(pos(beast(g)))
})

test('08J　二日目の昼、2250 tick経つまで加工も噴出も再開しない', () => {
  const g = start(valley518(), 518, '工兵')
  const b = gate(g)
  b.stage = 0
  b.ready = 129272.8
  expect(blowing(b, 131072)).toBe(false)
  expect(blowing(b, 131072.8)).toBe(true)
})

test('21B　石床で討伐し、朝に戻っても引きずり痕は坑口へ向き直らない', () => {
  const g = start(valley518(), 518, '工兵')
  const snake = beast(g)
  g.time = 21 * 3600
  Object.assign(snake, pos(snake.work!))
  wound(g, snake, 1000)
  const p = new Paint()
  const ground = vi.spyOn(p, 'ground')
  function traces(run: Game) {
    p.start({ ...snake, k: 24, angle: 30, alpha: 0, low: false }, 0)
    ground.mockClear()
    foundry(
      p,
      run,
      run.props.filter((b) => !b.floor),
    )
    return ground.mock.calls.filter(([, , z]) => z === 0.067)
  }
  const before = traces(g)
  expect(before.length).toBeGreaterThan(0)
  const run = parse(JSON.stringify(g))
  run.time += 12 * 3600
  expect(traces(run)).toEqual(before)
})

test('08J　予告の終わりと噴出直後に復帰しても、各6秒で受ける傷は一度ずつ', () => {
  const g = start(valley518(), 518, '工兵')
  g.actors = []
  g.tick = 179
  g.time = 50400 + 179 * 0.8
  Object.assign(g.player, { x: vent(g).x, y: vent(g).y + 2, food: 15 })
  wait(g, 30)
  expect(vent(g).stage).toBe(1)
  expect(g.player.hp).toBe(100)
  const blow = parse(JSON.stringify(g))
  wait(blow, 1)
  expect(vent(blow).stage).toBe(2)
  expect(blow.player.hp).toBe(88)
  const next = parse(JSON.stringify(blow))
  wait(next, 29)
  expect(vent(next).stage).toBe(2)
  expect(next.player.hp).toBe(88)
  wait(next, 1)
  expect(vent(next).stage).toBe(0)
  wait(next, 150)
  expect(next.player.hp).toBe(76)
})
