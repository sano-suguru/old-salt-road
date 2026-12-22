import { expect, test } from 'vitest'
import { distance, pos, type Game } from '../src/game/model'
import { start, step } from '../src/game/simulation'
import { parse } from '../src/save/check'
import { signPrompt } from '../src/ui/clues'
import { choices, reach } from '../src/ui/interact'
import { checkRoost } from '../src/world/roost'
import { addProp, barrier, blocked, gap, inside, move } from '../src/world/space'
import { at } from '../src/world/terrain'
import { valley518 } from './valleyFixture'

function visit(x: number, y: number, hour = 14) {
  const g = start(valley518(), 518, '従士')
  Object.assign(g.player, at(x, y))
  g.time = hour * 3600
  return g
}
const plate = (g: Game) => g.props.find((b) => b.id === 'roost-B-plate')!
const wing = (g: Game) => g.actors.find((a) => a.id === 'm12')!
function walk(g: Game, ticks: number, x = 0) {
  const input = {
    x,
    y: 0,
    aim: pos(g.player),
    attack: false,
    push: false,
    guard: false,
    run: false,
  }
  for (let i = 0; i < ticks; i++) step(g, input)
}
test('03・08E　塔の南西の道で折り返す。巣を起こさず東西両方から傷を調べられる', () => {
  for (const dir of [1, -1]) {
    const g = visit(1489.45 - dir * 2.2, 363)
    const b = plate(g)
    expect(inside(g, b)).toBeUndefined()
    expect(gap(wing(g).home, b) - 1.5).toBeGreaterThan(6)
    expect(reach(g)).not.toContain(b)
    walk(g, 30, dir)
    expect(g.player.x).toBeCloseTo(b.x)
    expect(reach(g)[0]).toBe(b)
    expect(signPrompt(b)).toBe('裂けた胸当てを調べる')
    const pick = choices(g, b, () => {})
    expect(pick.map((a) => a.name)).toEqual(['調べる'])
    pick[0]!.start()
    expect(g.notice).toContain('兎の骨')
    expect(g.notice).toContain('爪痕')
    const back = parse(JSON.stringify(g))
    expect(reach(back)[0]).toBe(plate(back))
    walk(back, 30, -dir)
    expect(back.player.x).toBeCloseTo(1489.45 - dir * 2.2)
    expect(reach(back)).not.toContain(plate(back))
    expect(wing(back).combat?.flight?.phase).toBe('perch')
    expect(back.player.hp).toBe(100)
  }
})

test('16B　痕跡は旧軍道や射線を塞がず、戸の操作と重ならない。巣の中への移動や手前の木を検出する', () => {
  const g = visit(1494, 359.6)
  const b = plate(g)
  const door = reach(g)[0]!
  expect(door.id).toBe('B-h1-0')
  expect(reach(g)).not.toContain(b)
  const outside = at(b.x, 363)
  const wall = at(b.x, 359)
  expect(blocked(g, b)).toBe(false)
  expect(barrier(g, outside, wall, 'shot')).toBeUndefined()
  move(g, outside, 0, -4)
  expect(distance(outside, wall)).toBeLessThan(0.01)
  const x = b.x
  b.x += 2
  expect(() => checkRoost(g)).toThrow('胸当て')
  b.x = x
  addProp(g, { ...b, kind: 'tree', id: 'tree', y: b.y + 0.6 })
  expect(() => checkRoost(g)).toThrow('胸当て')
})

test('08E　14時の巣の境は6m。6.01mで待つ場合と踏み込んだ場合を比べる', () => {
  const outside = visit(1494, 361.01)
  walk(outside, 105)
  expect(wing(outside).combat?.flight?.phase).toBe('perch')
  const intrusion = visit(1494, 361)
  walk(intrusion, 105)
  expect(wing(intrusion).combat?.flight?.hits).toContain(intrusion.player.id)
  expect(intrusion.player.hp).toBeLessThan(outside.player.hp)
})

test('08E　晴れた15時は道端も降下先になる。調べた後の足元へ48刻の予告と着地', () => {
  const g = visit(1489.45, 363, 15)
  const w = wing(g)
  expect(reach(g)[0]).toBe(plate(g))
  choices(g, plate(g), () => {})[0]!.start()
  for (let i = 0; i < 90 && w.combat?.flight?.phase !== 'warn'; i++) walk(g, 1)
  expect(w.windup).toBe(48)
  expect(w.target).toEqual(pos(g.player))
  expect(g.noises.some((n) => n.name === '翼をたたむ')).toBe(true)
  walk(g, 48)
  expect(w.combat?.flight?.phase).toBe('dive')
  expect(g.player.hp).toBe(100)
  walk(g, 30)
  expect(w.combat?.flight?.hits).toContain(g.player.id)
  expect(g.player.hp).toBeLessThan(100)
  expect(distance(w, g.player)).toBeLessThan(0.1)
})
