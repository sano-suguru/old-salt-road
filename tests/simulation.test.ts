import { expect, test } from 'vitest'
import { generate } from '../src/world/land'
import { valley518 } from './valleyFixture'
import { barrier, blocked, gap, move, nearby, relocate } from '../src/world/space'
import { door, respawn, start, step } from '../src/game/simulation'
import { pos, type Game } from '../src/game/model'
import { parse } from '../src/save/check'
import { fill, transfer } from '../src/game/items'
import { projection } from '../src/view/projection'

function walk(g: Game, x: number, y: number, n: number) {
  const input = {
    ...projection(30, 16).unproject(x, y, 0),
    aim: g.spawn,
    guard: false,
    run: false,
    attack: false,
    push: false,
  }
  for (let i = 0; i < n; i++) step(g, input)
}
test('石橋村の井戸から最初の家へ。閉めた戸は視線、移動、矢を遮り、棚は再補充されない', () => {
  const g = start(valley518(), 518, '従士')
  const p = g.player
  const well = g.props.find((b) => b.kind === 'well' && gap(p, b) < 8)!
  const front = g.props.find((b) => b.kind === 'door' && b.house === 'D-h0')!
  const kitchen = g.props.find((b) => b.kind === 'shelf' && b.house === 'D-h0')!
  walk(g, -1, -1, 40)
  expect(gap(p, well)).toBeLessThan(1.5)
  fill(g, false)
  walk(g, 1, 0, 56)
  const outside = pos(p)
  expect(gap(p, front)).toBeLessThan(1.5)
  expect(blocked(g, front)).toBe(true)
  door(g, front)
  walk(g, 1, -1, 28)
  expect(p.y).toBeLessThan(front.y)
  door(g, front)
  for (const mode of ['sight', 'shot', 'walk'] as const)
    expect(barrier(g, p, outside, mode)).toBe(front)
  const at = pos(p)
  move(g, at, 0, 4)
  expect(at.y).toBeLessThan(front.y)
  walk(g, 1, -1, 28)
  walk(g, -1, -1, 24)
  expect(gap(p, kitchen)).toBeLessThan(1.5)
  const knife = kitchen.items.find((s) => s.item === 'knife')!
  transfer(g, knife.id, kitchen)
  const again = parse(JSON.stringify(g))
  expect(again.player.items.find((s) => s.item === 'flask')?.water).toBe(4)
  expect(again.player.items.filter((s) => s.id === knife.id)).toHaveLength(1)
  expect(again.props.find((b) => b.id === kitchen.id)?.items.some((s) => s.id === knife.id)).toBe(
    false,
  )
  expect(again.props.find((b) => b.id === front.id)?.open).toBe(false)
})
test('出血死しても支給品は一式だけ。四度目は既存の死亡袋へ統合', () => {
  let g = start(generate(4), 4, '従士')
  for (let i = 0; i < 4; i++) {
    Object.assign(g.player, { hp: 1, bleeding: true, bleedTicks: 89 })
    walk(g, 0, 0, 1)
    expect(g.player.hp).toBe(0)
    g = parse(JSON.stringify(g))
    respawn(g, '弓兵')
    expect(g.player.items.map((s) => s.item)).toEqual(['rough', 'bag'])
  }
  const bags = g.props.filter((b) => b.name === '死亡袋' && b.hp)
  expect(bags).toHaveLength(3)
  expect(bags.flatMap((b) => b.items).filter((s) => s.item === 'sword')).toHaveLength(1)
  expect(() => parse(JSON.stringify(g))).not.toThrow()
})
test('4m格子を跨ぐ物体は一度だけ見つかり、移動前の位置には残らない', () => {
  const g = generate(52),
    b = g.props.find((t) => t.kind === 'cart')!
  const old = pos(b)
  relocate(g, b, { x: 512, y: 1508, floor: 0 })
  expect(nearby(g, old, 0)).not.toContain(b)
  expect(nearby(g, b, 4).filter((t) => t === b)).toHaveLength(1)
})
