import { expect, test } from 'vitest'
import { stack } from '../src/game/catalog'
import { distance, pos } from '../src/game/model'
import { step } from '../src/game/simulation'
import { confronted, displace } from '../src/game/strikes'
import { parse } from '../src/save/check'
import { listen, restoreAudio } from '../src/view/audio'
import { foe, input, room, spawn } from './ranks'

test.each([
  ['鬼火', 0, 0.8],
  ['ガーゴイル', 3.5, 0.8],
  ['ワイバーン', 6, 0.8],
  ['ガーゴイル', 0, 0.1],
  ['歩く死者', 0, 0.1],
] as const)('押し返しの先に%s（高さ%sm）がいる', (name, z, pushed) => {
  const a = foe('a1', '歩く死者', 1)
  const b = foe('b2', name, 1.7)
  b.z = z
  const g = room(a, b)
  step(g, { ...input, push: true })
  expect(g.player.stamina).toBe(76)
  expect(a.x - spawn.x).toBeCloseTo(1 + pushed)
})

test('押し返しの案内は目の前の相手にだけ出し、背後や戸の向こうの相手を知らせない', () => {
  const a = foe('a1', '歩く死者', 2)
  const g = room(a)
  g.player.angle = 0
  expect(confronted(g)).toBe(true)
  g.player.angle = Math.PI
  expect(confronted(g)).toBe(false)
  g.player.angle = 0
  g.props.push({
    ...spawn,
    x: spawn.x + 1,
    id: 'w1',
    kind: 'wall',
    name: '板壁',
    w: 0.2,
    h: 3,
    hp: 100,
    items: [],
  })
  expect(confronted(g)).toBe(false)
  g.props = []
  a.name = 'ガーゴイル'
  expect(confronted(g)).toBe(false)
})

test('引く先に主人公がいれば止まり、主人公も地上の個体をすり抜けない', () => {
  const a = foe('a1', '歩く死者', 1)
  const g = room(a)
  displace(g, a, Math.PI, 0.65)
  expect(distance(a, g.player)).toBeGreaterThanOrEqual(0.55)
  expect(distance(a, g.player)).toBeLessThan(0.65)
  displace(g, g.player, 0, 1.2)
  expect(pos(g.player)).toEqual(spawn)
})

test.each([
  ['mace', 4, 1.38],
  ['bill', 16, 0.73],
] as const)('%s が命中しても走り出すまでの予告が続く', (item, hp, x) => {
  const a = foe('a1', '走る死者', 1.38)
  a.hp = 44
  const g = room(a)
  g.player.job = '修道騎士'
  g.player.items = [{ ...stack('tool', item), slot: 'hand' }]
  for (let i = 0; i < 16; i++) step(g, { ...input, attack: !i })
  expect(a.hp).toBe(hp)
  expect(a.x - spawn.x).toBeCloseTo(x)
  expect(a.windup).toBe(4)
  expect(a.combat?.special).toBe('sprint')
  expect(a.stun ?? 0).toBe(0)
  expect(a.cooldown ?? 0).toBe(0)
  const copy = parse(JSON.stringify(g))
  restoreAudio(copy, 30)
  for (let i = 0; i < 4; i++) {
    expect(listen(copy, 30, 0, 0, true)).toContain('息を吸う')
    step(copy, input)
    step(g, input)
  }
  expect(listen(copy, 30, 0, 0, true)).toBe('')
  expect(a.combat?.special).toBeUndefined()
  step(copy, input)
  step(g, input)
  expect(a.x - spawn.x).toBeCloseTo(x - 3.6 / 30)
  expect(copy.actors).toEqual(g.actors)
})

test.each(['mace', 'bill'])('走る死者が打撃を構えたら%sで止まる', (item) => {
  const a = foe('a1', '走る死者', 1)
  a.hp = 44
  a.combat = { waitUntil: 120 }
  const g = room(a)
  g.player.job = '修道騎士'
  g.player.items = [{ ...stack('tool', item), slot: 'hand' }]
  for (let i = 0; i < 12; i++) step(g, { ...input, attack: !i })
  expect(a.windup).toBeGreaterThan(0)
  expect(listen(g, 30, 0, 0, true)).toContain('荒い息')
  step(g, input)
  step(g, input)
  expect(a.windup).toBe(0)
  expect(listen(g, 30, 0, 0, true)).toBe('')
  if (item === 'mace') expect(a.stun).toBe(23)
  else expect(a.cooldown).toBe(12)
  for (let i = 0; i < 10; i++) step(g, input)
  expect(g.player.hp).toBe(100)
})
