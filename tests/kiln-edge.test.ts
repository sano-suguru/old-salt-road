import { expect, test } from 'vitest'
import { maintenance } from '../src/game/build'
import { contacts } from '../src/game/contacts'
import { recipes, stack, work } from '../src/game/items'
import { uid, type Game } from '../src/game/model'
import { start, step } from '../src/game/simulation'
import { breakPart } from '../src/game/strikes'
import { parse } from '../src/save/check'
import { subjects } from '../src/ui/interact'
import { covered } from '../src/world/rain'
import { kitchen } from './kitchen'
import { input, spawn } from './ranks'

function wait(g: Game, n: number) {
  for (let i = 0; i < n; i++) step(g, input)
}
function camp() {
  return start({ spawn, actors: [], roads: [], houses: [], props: [] }, 518, '工兵')
}
function site() {
  const g = camp()
  g.time = 16 * 3600 - 0.8
  g.tick = 8999
  step(g, input)
  expect(g.weather).toBe('雨')
  return { g, ...kitchen(g) }
}

test.each([
  ['焼き肉', 'raw', 180],
  ['焼き魚', 'fish', 180],
  ['パン', 'flour', 240],
  ['釘', 'iron', 240],
  ['清潔な布', 'cloth', 240],
  ['湯を沸かす', 'pot', 360],
  ['薪を足す', 'wood', 120],
] as const)('09・10・18　雨の下で%sの最終刻に屋根が崩れる', (name, item, ticks) => {
  const { g, oven, post, roof } = site()
  const items = g.player.items
  items.push(stack(uid(g), item, 1, g.time))
  if (item === 'cloth') items.push(stack(uid(g), 'pot'))
  if (item === 'pot')
    Object.assign(
      items.find((s) => s.item === 'flask')!,
      { dirty: true, water: 2 },
    )
  const before = structuredClone(items)
  recipes(g, oven)
    .find((r) => r.name.startsWith(name))!
    .start()
  expect(work(g)?.left, g.notice).toBe(ticks)
  wait(g, ticks - 25)
  // 手仕事が重なることはない。ここだけ試験用に支柱を破壊し、予告と崩落は通常更新で進める。
  breakPart(g, post, post.hp)
  wait(g, 24)
  expect(roof.falls).toBe(g.tick + 1)
  expect(covered(g, oven)).toBe(true)
  expect(work(g)?.left).toBe(1)
  step(g, input)
  expect(covered(g, oven)).toBe(false)
  expect(oven.fuel).toBe(0)
  expect(contacts(g).filter((c) => c.material === 'smoke')).toHaveLength(1)
  expect(work(g)).toBeUndefined()
  expect(g.player.hp).toBe(100)
  expect(g.player.items).toEqual(before)
  expect(parse(JSON.stringify(g)).player.items).toEqual(before)
})

test('09A・11　雨の中、肉が乾く最終刻に自分で支柱を外した屋根が落ちる', () => {
  const { g, oven, post, roof } = site()
  g.player.items.push(stack(uid(g), 'raw', 1, g.time), stack(uid(g), 'wood', 2))
  const choose = (name: string) =>
    recipes(g, oven)
      .find((r) => r.name.startsWith(name))!
      .start()
  choose('肉を干す')
  expect(oven.stage).toBe(7200)
  wait(g, 8855)
  maintenance(g, post)
    .find((r) => r.name.includes('支柱を外す'))!
    .start()
  expect(work(g)?.left, g.notice).toBe(120)
  wait(g, 120)
  expect(post.hp).toBe(0)
  expect(roof.falls).toBeUndefined()
  wait(g, 24)
  expect(roof.falls).toBe(g.tick + 1)
  const left = oven.stage
  expect(left).toBeCloseTo(0.8)
  const before = parse(JSON.stringify(g))
  step(g, input)
  step(before, input)
  expect(before).toEqual(g)
  expect(g.time).toBe(18 * 3600)
  expect(oven.fuel).toBe(0)
  expect(oven.stage).toBe(left)
  expect(oven.items).toHaveLength(0)
  expect(subjects(g, [oven], 30)[0]).toContain('あと1分未満')
  const move = maintenance(g, oven).find((o) => o.name.startsWith('炉を移す'))!
  expect(move.name).toContain('干し肉')
  expect(move.move).toBeUndefined()
  const next = parse(JSON.stringify(g))
  const h = next.props.find((b) => b.id === oven.id)!
  wait(next, 10)
  expect(h.stage).toBe(left)
  next.weather = '晴れ'
  recipes(next, h)
    .find((r) => r.name.startsWith('炉に火を起こす'))!
    .start()
  wait(next, 120)
  expect(h.stage).toBe(left)
  wait(next, 1)
  expect(h.items.map((s) => s.item)).toEqual(['meat'])
  expect(h.stage).toBeUndefined()
  wait(next, 2)
  expect(h.items).toHaveLength(1)
})

test.each([-1, 0, 1])('18　天候更新が焼き上がりの %i tick 後なら完了の時点の火を使う', (offset) => {
  const g = camp()
  g.time = 16 * 3600 - 144 - offset * 0.8
  const { oven, roof } = kitchen(g)
  roof.hp = 0
  g.player.items.push(stack(uid(g), 'raw', 1, g.time))
  recipes(g, oven)
    .find((r) => r.name.startsWith('焼き肉'))!
    .start()
  wait(g, 180)
  expect(g.player.items.some((i) => i.item === 'roast')).toBe(offset >= 0)
  expect(g.player.items.some((i) => i.item === 'raw')).toBe(offset < 0)
  expect(g.weather).toBe(offset > 0 ? '晴れ' : '雨')
  expect(oven.fuel === 0).toBe(offset <= 0)
})

test('10　晴天に屋根を失っても炉の火が残り、水と粉をパン一つにする', () => {
  const { g, oven, post } = site()
  g.weather = '晴れ'
  g.player.items.push(stack(uid(g), 'flour', 1, g.time))
  recipes(g, oven)
    .find((r) => r.name.startsWith('パン'))!
    .start()
  wait(g, 215)
  breakPart(g, post, post.hp)
  wait(g, 25)
  expect(covered(g, oven)).toBe(false)
  expect(oven.fuel).toBeGreaterThan(g.time)
  expect(g.player.items.find((i) => i.item === 'flask')!.water).toBe(0)
  expect(g.player.items.find((i) => i.item === 'bread')!.count).toBe(2)
})

test('09A・18　屋根が落ち、同じ刻の作業が終わってから降り始める雨は干し上がりを取り消さない', () => {
  const g = camp()
  const { oven, post } = kitchen(g)
  g.player.items.push(stack(uid(g), 'raw', 1, g.time), stack(uid(g), 'wood'))
  recipes(g, oven)
    .find((r) => r.name.startsWith('肉を干す'))!
    .start()
  wait(g, 8975)
  breakPart(g, post, post.hp)
  wait(g, 24)
  expect(g.weather).toBe('晴れ')
  expect(oven.stage).toBeCloseTo(0.8)
  step(g, input)
  expect(g.time).toBe(16 * 3600)
  expect(g.weather).toBe('雨')
  expect(covered(g, oven)).toBe(false)
  expect(oven.fuel).toBe(0)
  expect(oven.items.map((s) => s.item)).toEqual(['meat'])
  expect(oven.stage).toBeUndefined()
  expect(contacts(g).filter((c) => c.material === 'smoke')).toHaveLength(1)
})

test('09A　中断時の表示は1分前の境目で端数を二重に切り上げない', () => {
  const { g, oven } = site()
  oven.fuel = 0
  for (const [seconds, text] of [
    [59.2, '1分未満'],
    [60 - 1e-10, '1分'],
    [60 + 1e-10, '1分'],
    [60.8, '2分'],
  ] as const) {
    oven.stage = seconds
    expect(subjects(g, [oven], 30)[0]).toBe('炉　乾燥中断　火を起こしてあと' + text)
  }
})

test('06A・09A　薪を足そうとして消えた火は、火打ち道具があっても選び直す', () => {
  const g = camp()
  const { oven } = kitchen(g)
  g.player.items.push(stack(uid(g), 'wood', 1))
  oven.items.push(stack(uid(g), 'flint'))
  oven.fuel = g.time + 0.8
  const stoke = recipes(g, oven).find((r) => r.name.startsWith('薪を足す'))!
  step(g, input)
  expect(oven.fuel).toBe(0)
  stoke.start()
  expect(g.notice).toContain('選び直')
  expect(work(g)).toBeUndefined()
  expect(g.player.items.some((s) => s.item === 'wood')).toBe(true)
  recipes(g, oven)
    .find((r) => r.name.startsWith('炉に火を起こす'))!
    .start()
  expect(work(g)?.left).toBe(120)
  wait(g, 120)
  expect(oven.fuel).toBe(g.time + 7200)
  expect(g.player.items.some((s) => s.item === 'wood')).toBe(false)
})
