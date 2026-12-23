import { expect, test } from 'vitest'
import type { Game } from '../src/game/model'
import { Framing } from '../src/view/framing'
import { barrier, blocked } from '../src/world/space'
import { at } from '../src/world/terrain'
import { start } from './journey'
import { valley518 } from './valleyFixture'

function settle(view: Framing, g: Game, ticks = 200) {
  for (let i = 0; i < ticks; i++) {
    g.tick++
    view.update(g)
  }
  return { x: view.x, y: view.y, far: view.far }
}
const world = () => {
  const g = start(valley518(), 518, '従士')
  g.actors = []
  return g
}

test('大聖堂の前では奥へ寄せて引き、離れると元の画面へ戻る', () => {
  const g = world()
  const nave = g.plots!.find((p) => p.use === 'nave')!
  const view = new Framing()
  Object.assign(g.player, at(nave.x - 26, nave.y))
  const front = settle(view, g)
  expect(front.far).toBe(true)
  expect(front.x).toBeGreaterThan(2)
  expect(Math.hypot(front.x, front.y)).toBeLessThan(4.3)
  Object.assign(g.player, at(g.spawn.x, g.spawn.y))
  const away = settle(view, g)
  expect(away.far).toBe(false)
  expect(Math.hypot(away.x, away.y)).toBeLessThan(0.05)
})

test('敵に追われるか狙いを付けた時は通常の画面へ戻し、静まってから引き直す', () => {
  const g = world()
  const nave = g.plots!.find((p) => p.use === 'nave')!
  const view = new Framing()
  Object.assign(g.player, at(nave.x - 26, nave.y))
  settle(view, g)
  g.player.guard = true
  expect(settle(view, g, 12).far).toBe(false)
  const calm = settle(view, g)
  expect(Math.hypot(calm.x, calm.y)).toBeLessThan(0.05)
  g.player.guard = false
  expect(settle(view, g, 60).far).toBe(false)
  expect(settle(view, g, 200).far).toBe(true)
  const foe = valley518().actors.find((a) => a.name === '歩く死者')!
  g.actors = [{ ...foe, ...at(g.player.x + 5, g.player.y), combat: { quarry: 'player' } }]
  expect(settle(view, g, 12).far).toBe(false)
})

test('地下の長い廊下では奥を広く映し、部屋の中ではほとんど動かさない', () => {
  const g = world()
  const view = new Framing()
  // 監房の前を東西に走る廊下。西の端の曲がり角から4 m進んだ所。
  const cells = g.props.find((b) => b.id === 'under-B-x0')!
  const y = cells.y + 4
  let x = cells.x
  while (!blocked(g, at(x - 0.5, y, -1), 0.4)) x -= 0.5
  x += 4
  Object.assign(g.player, at(x, y, -1))
  expect(barrier(g, g.player, at(x + 12, y, -1), 'sight')).toBeUndefined()
  const long = settle(view, g)
  expect(long.x).toBeGreaterThan(1.5)
  expect(long.x).toBeLessThan(3.7)
  expect(Math.abs(long.y)).toBeLessThan(0.05)
  const heart = g.props.find((b) => b.id === 'under-B-heart')!
  Object.assign(g.player, at(heart.x, heart.y + 2, -1))
  const room = settle(view, g, 400)
  expect(Math.hypot(room.x, room.y)).toBeLessThan(0.5)
})
