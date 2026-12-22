import { test, expect } from 'vitest'
import { marks, warning } from '../e2e/hazards'
import { valley518 } from './valleyFixture'
import { parse } from '../src/save/check'
import { step } from '../src/game/simulation'
import { pos, type Game } from '../src/game/model'

const source = valley518()
// 構えの全長、構え中間から接触まで、従士の残り体力（端数切捨て）
const hits: Record<number, [number, number, number]> = {
  1: [21, 19, 85],
  2: [30, 37, 73],
  3: [36, 18, 71],
  4: [24, 12, 93],
  7: [14, 7, 91],
  9: [30, 15, 73],
  10: [17, 9, 81],
  11: [33, 17, 75],
  12: [48, 62, 69],
  13: [27, 29, 85],
  15: [24, 30, 100],
  16: [33, 17, 87],
}
function play(g: Game, n: number, turn?: number) {
  const a = g.actors[0]!
  const input = {
    x: turn === undefined ? 0 : Math.cos(turn),
    y: turn === undefined ? 0 : Math.sin(turn),
    run: turn !== undefined,
    aim: pos(a),
    attack: false,
    guard: false,
    push: false,
  }
  for (let i = 0; i < n; i++) step(g, input)
}
for (const mark of marks)
  test('C04　予告中の回避と接触を挟む保存　m' + mark[0], () => {
    const { g, a, caption, windup } = warning(source, mark)
    const [time, hit, hp] = hits[mark[0]]!
    expect(windup).toBe(time)
    expect(caption).toContain('・')
    const before = JSON.stringify(g)
    const dodge = parse(before)
    // 猟師宅で右手には壁がある。人狼だけ反対側へ走る。
    play(dodge, hit + 3, a.angle + ((mark[0] === 10 ? 1 : -1) * Math.PI) / 2)
    expect(dodge.player.hp).toBe(100)
    expect(dodge.player.slow).toBeFalsy()
    const loaded = parse(before)
    play(g, hit - 1)
    play(loaded, hit - 1)
    expect(g.player.hp).toBe(100)
    expect(g.player.slow).toBeFalsy()
    expect(JSON.stringify(g) === JSON.stringify(loaded)).toBe(true)
    const last = parse(JSON.stringify(g))
    play(g, 1)
    play(last, 1)
    expect(Math.floor(g.player.hp)).toBe(hp)
    expect(!!g.player.slow).toBe(mark[0] === 15)
    const after = parse(JSON.stringify(g))
    for (const world of [g, last, after]) play(world, 8)
    expect(Math.floor(g.player.hp)).toBe(hp)
    expect(JSON.stringify(g) === JSON.stringify(last)).toBe(true)
    expect(JSON.stringify(g) === JSON.stringify(after)).toBe(true)
  })
