import { it, expect } from 'vitest'
import { valley518 } from './valleyFixture'
import { barrier, blocked } from '../src/world/space'
import { mapVersion } from '../src/world/district'
import { isPatch } from '../src/world/masonry'
import { audibility } from '../src/world/acoustics'
import { start, step } from '../src/game/simulation'
import { breakPart } from '../src/game/strikes'
import { stack, swap, transfer, work } from '../src/game/items'
import { stoneHint } from '../src/game/masonry'
import { type Game, type Prop, pos } from '../src/game/model'
import { parse } from '../src/save/check'
import { choices, reach } from '../src/ui/interact'
import { savedVillage } from './saveFixture'

const actions = (g: Game, wall: Prop) => choices(g, wall, () => {})
function run(g: Game, b: Prop, count: number, attack = false, y = 0) {
  for (let i = 0; i < count; i++)
    step(g, {
      x: 0,
      y,
      aim: pos(b),
      run: false,
      attack: attack && i === 0,
      push: false,
      guard: false,
    })
}
function room() {
  const g = savedVillage()
  const b: Prop = {
    ...pos(g.player),
    id: 'repair',
    kind: 'stone',
    name: '補修壁',
    w: 1.4,
    h: 0.22,
    hp: 4,
    items: [],
  }
  b.y++
  g.props = [b]
  g.player.items = [
    { ...stack('bag', 'bag'), slot: 'bag' },
    { ...stack('tool', 'sledge'), slot: 'hand' },
    { ...stack('fix', 'mallet'), slot: 'back' },
    stack('pebble', 'stone', 4),
  ]
  return { g, b }
}

it('11・24補　粉屋の大槌を持ち出し、詰所の旧裏口を四打で開く。途中の記録から振りと破損を再開する', () => {
  let g = start(valley518(), 518, '工兵')
  const patches = g.props.filter(isPatch)
  expect(patches.length).toBeGreaterThan(2)
  expect(
    patches.every((p) => p.hp === 4 && p.house && !['A-h1', 'E-h0', 'F-h0'].includes(p.house)),
  ).toBe(true)
  expect(
    g.props.filter((p) => p.house === 'B-h0' && p.kind === 'stone').every((p) => !isPatch(p)),
  ).toBe(true)
  const mill = g.props.find((p) => p.items.some((s) => s.item === 'sledge'))!
  expect(g.houses.find((h) => h.id === mill.house)?.name).toBe('粉屋')
  Object.assign(g.player, { ...pos(mill), y: mill.y + 1 })
  transfer(g, 'start-axe', mill)
  transfer(g, mill.items.find((s) => s.item === 'sledge')!.id, mill)
  expect(g.player.items.find((s) => s.slot === 'hand')?.item).toBe('sledge')
  let b = g.props.find((p) => p.house === 'D-h5' && isPatch(p))!
  const at = { ...pos(b), y: b.y - 1 }
  const beyond = { ...at, y: b.y + 1 }
  Object.assign(g.player, at)
  expect(reach(g)[0]?.id).toBe(b.id)
  expect(stoneHint(b)).toContain('あと4打')
  expect(blocked(g, b)).toBe(true)
  expect(barrier(g, at, beyond, 'sight')).toBe(b)
  const id = b.id
  actions(g, b)[0]!.start()
  run(g, b, 14)
  expect(b.hp).toBe(4)
  g = parse(JSON.stringify(g))
  b = g.props.find((p) => p.id === id)!
  run(g, b, 16)
  expect(b.hp).toBe(3)
  expect(g.noises.find((n) => n.name === '石壁にひびが走る')).toBeDefined()
  for (const target of [2, 1, 0]) {
    run(g, b, 31, true)
    expect(b.hp).toBe(target)
    expect(blocked(g, b)).toBe(!!target)
    expect(!!barrier(g, at, beyond, 'shot')).toBe(!!target)
    expect(!!barrier(g, at, beyond, 'sight')).toBe(!!target)
  }
  expect(mapVersion(g, b)).toBeGreaterThan(0)
  expect(g.noises.filter((n) => n.name === '石が崩れる')).toHaveLength(1)
  g = parse(JSON.stringify(g))
  b = g.props.find((p) => p.id === id)!
  expect(blocked(g, b)).toBe(false)
  run(g, b, 25, false, 1)
  expect(g.player.y).toBeGreaterThan(b.y + 0.5)
  expect(reach(g)).toContain(b)
})

it('11　固定石は金属が弾かれ、手斧や打撃を受けても補修部は開かない', () => {
  const { g, b } = room()
  breakPart(g, b, 99)
  expect(b.hp).toBe(4)
  swap(g)
  actions(g, b)[0]!.start()
  expect(g.notice).toContain('粉屋')
  expect(g.player.windup).toBeUndefined()
  swap(g)
  b.name = '石壁'
  expect(stoneHint(b)).toContain('破壊不可')
  run(g, b, 31, true)
  const ring = g.noises.find((n) => n.name === '石に大槌が弾かれる')!
  expect(ring.y).toBeCloseTo(b.y - 0.125)
  expect(audibility(g, g.player, ring)).toBeGreaterThan(0)
  expect(b.hp).toBe(4)
  b.name = '補修壁'
  run(g, b, 1, true)
  swap(g)
  run(g, b, 15)
  swap(g)
  run(g, b, 15)
  expect(b.hp).toBe(4)
})

it('11　開口に人が入ると補修中断。補修時だけ資材を使い、再保存で遮蔽も戻る', () => {
  const { g, b } = room()
  b.hp = 0
  swap(g)
  const repair = () =>
    actions(g, b)
      .find((a) => a.name.includes('補修'))!
      .start()
  repair()
  expect(work(g)?.total).toBe(120)
  run(g, b, 119)
  expect(b.hp).toBe(0)
  Object.assign(g.actors[0]!, { ...pos(b), hp: 10 })
  run(g, b, 1)
  expect(b.hp).toBe(0)
  expect(g.player.items.find((s) => s.item === 'stone')?.count).toBe(4)
  g.actors = []
  repair()
  run(g, b, 120)
  expect(b.hp).toBe(4)
  expect(g.player.items.some((s) => s.item === 'stone')).toBe(false)
  expect(blocked(parse(JSON.stringify(g)), b)).toBe(true)
})

it('11　部分補修は損傷分の石を使う。足下の袋を開口に閉じ込めない', () => {
  const { g, b } = room()
  run(g, b, 31, true)
  swap(g)
  expect(b.hp).toBe(3)
  actions(g, b)
    .find((a) => a.name.includes('補修'))!
    .start()
  run(g, b, 120)
  expect(b.hp).toBe(4)
  expect(g.player.items.find((s) => s.item === 'stone')?.count).toBe(3)
  b.hp = 0
  g.props.push({
    ...b,
    id: 'parcel',
    kind: 'bag',
    w: 0.35,
    h: 0.35,
    hp: 1,
    items: [stack('last', 'stone'), stack('spare', 'nail')],
  })
  actions(g, b)[0]!.start()
  expect(work(g)).toBeUndefined()
  expect(g.notice).toContain('塞がっている')
  // 最後の石だけなら補修完了時に使い切る。空袋も開口に残さない。
  const parcel = g.props.find((s) => s.id === 'parcel')!
  transfer(g, 'spare', parcel)
  actions(g, b)[0]!.start()
  run(g, b, 120)
  expect(b.hp).toBe(4)
  expect(g.props).not.toContain(parcel)
})

it('11　保存した補修壁は未破壊・破壊途中・開口のいずれかに限る', () => {
  const { g, b } = room()
  for (const hp of [0, 1, 2, 3, 4]) {
    b.hp = hp
    expect(parse(JSON.stringify(g)).props[0]?.hp).toBe(hp)
  }
  for (const hp of [5, 1.5, -1]) {
    b.hp = hp
    expect(() => parse(JSON.stringify(g))).toThrow()
  }
})
