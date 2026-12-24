import { expect, test } from 'vitest'
import { exchange, recipes, work, transfer, stack } from '../src/game/items'
import type { Game } from '../src/game/model'
import { respawn, step } from '../src/game/simulation'
import { parse } from '../src/save/check'
import { savedVillage } from './saveFixture'

function wait(g: Game, n: number) {
  const input = { aim: g.spawn, x: 0, y: 0, run: false, attack: false, guard: false, push: false }
  for (let t = 0; t < n; t++) step(g, input)
}
function craft(g: Game) {
  recipes(g)
    .find((a) => a.name.startsWith('矢×4'))!
    .start()
  expect(work(g)?.total).toBe(180)
}
function inventory(g: Game, done: boolean) {
  const items = [g.player, ...g.props, ...g.actors].flatMap((o) => o.items)
  const count = (item: string) =>
    items.filter((s) => s.item === item).reduce((sum, s) => sum + s.count, 0)
  expect(new Set(items.map((s) => s.id)).size).toBe(items.length)
  expect([count('branch'), count('iron'), count('arrow')]).toEqual(done ? [0, 0, 4] : [2, 1, 0])
  expect(items.filter((s) => s.item === 'knife').map((s) => s.wear)).toEqual([done ? 39 : 40])
}

for (const ticks of [0, 90, 178, 179, 180])
  test('矢の製作 ' + ticks + ' tickで保存。読込と死亡で材料・出力の所有先が一つ', () => {
    const g = savedVillage()
    expect(exchange(g, {}, { branch: 2, iron: 1, knife: 1 })).toBe(true)
    if (ticks) craft(g)
    wait(g, ticks)
    const saved = JSON.stringify(g)
    inventory(g, ticks === 180)
    const replay = parse(saved)
    expect(work(replay)).toBeUndefined()
    if (ticks !== 180) craft(replay)
    wait(replay, 181)
    inventory(parse(JSON.stringify(replay)), true)
    for (const state of [g, parse(saved)]) {
      // 作業の完了判定が出血より先のため残り1 tickのときだけ、遺された荷に矢が入る。
      const done = ticks === 180 || (state === g && ticks === 179)
      Object.assign(state.player, { hp: 1, bleeding: true, bleedTicks: 89 })
      wait(state, 1)
      expect(state.player.hp).toBe(0)
      expect(work(state)).toBeUndefined()
      expect(state.player.items).toHaveLength(0)
      const bag = state.props.find((b) => b.name === '遺された荷')!
      expect(bag.items.some((s) => s.item === (done ? 'arrow' : 'branch'))).toBe(true)
      inventory(state, done)
      for (const next of [state, parse(JSON.stringify(state))]) {
        respawn(next, '工兵')
        expect(next.player.hp).toBe(100)
        wait(next, 181)
        inventory(parse(JSON.stringify(next)), done)
      }
    }
  })

test('179 tickで枝を地面に置いても同じ束を別の所有者から消費しない', () => {
  const g = savedVillage()
  expect(exchange(g, {}, { branch: 2, iron: 1, knife: 1 })).toBe(true)
  craft(g)
  wait(g, 179)
  const twigs = g.player.items.find((s) => s.item === 'branch')!
  transfer(g, twigs.id, null)
  const serial = g.serial
  wait(g, 1)
  inventory(g, false)
  expect(g.serial).toBe(serial)
  expect(g.props.find((b) => b.items.some((s) => s.id === twigs.id))?.kind).toBe('bag')
  expect(work(g)).toBeUndefined()
  craft(g)
  wait(g, 180)
  inventory(g, true)
})

test('作業中に同じ材料を拾っても、先に予約した地面の束だけを使う', () => {
  const g = savedVillage()
  expect(exchange(g, {}, { branch: 2, iron: 1, knife: 1 })).toBe(true)
  const twigs = g.player.items.find((s) => s.item === 'branch')!
  transfer(g, twigs.id, null)
  craft(g)
  const bag = g.props[0]!
  bag.items = [stack('extra', 'branch', 2)]
  transfer(g, 'extra', bag)
  wait(g, 180)
  const result = g.player.items.filter((s) => s.item === 'branch' || s.item === 'arrow')
  expect(result.map((s) => [s.item, s.count])).toEqual([
    ['branch', 2],
    ['arrow', 4],
  ])
  expect(result[0]!.id).toBe('extra')
  expect(g.props.flatMap((b) => b.items).some((s) => s.id === twigs.id)).toBe(false)
})

test('予約した矢の束を預けても、別の出力先を選び直さない', () => {
  const g = savedVillage()
  expect(exchange(g, {}, { branch: 2, iron: 1, knife: 1, arrow: 5 })).toBe(true)
  const old = g.player.items.find((s) => s.item === 'arrow')!
  craft(g)
  transfer(g, old.id, g.props[0]!)
  const before = JSON.stringify(g.player.items)
  wait(g, 180)
  expect(JSON.stringify(g.player.items)).toBe(before)
  expect(g.props[0]!.items.find((s) => s.id === old.id)?.count).toBe(5)
})

for (const remaining of [0, 4])
  test('木の金槌を補修する金槌と、残り' + remaining + '回の補修対象を分ける', () => {
    const g = savedVillage()
    transfer(g, 'start-sword', null)
    transfer(g, 'start-shield', null)
    expect(exchange(g, {}, { crudeMallet: 1, plank: 1 })).toBe(true)
    const broken = g.player.items.find((s) => s.item === 'crudeMallet')!
    broken.wear = remaining
    const recipe = recipes(g).find((r) => r.name.startsWith('木の金槌を直す'))!
    expect(recipe.inspect().target).toMatchObject({
      id: broken.id,
      state: remaining ? '' : '壊れている',
    })
    if (!remaining) {
      // 補修後にもう一度工具を探すと、直ったばかりの一本目を摩耗させてしまう。
      expect(exchange(g, {}, { crudeMallet: 1 })).toBe(true)
      recipe.start()
      wait(g, 180)
      expect(g.player.items.filter((s) => s.item === 'crudeMallet').map((s) => s.wear)).toEqual([
        5, 4,
      ])
    } else {
      expect(recipe.inspect().error).toContain('金槌')
      recipe.start()
      expect(work(g)).toBeUndefined()
      expect(g.player.items.some((s) => s.item === 'plank')).toBe(true)
      expect(exchange(g, {}, { mallet: 1 })).toBe(true)
      recipe.start()
      wait(g, 180)
      expect(g.player.items.find((s) => s.id === broken.id)?.wear).toBe(5)
    }
    expect(parse(JSON.stringify(g)).player.items.some((s) => s.item === 'plank')).toBe(false)
  })
