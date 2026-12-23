import assert from 'node:assert/strict'
import { expect, test } from 'vitest'
import design from '../data/design.json' with { type: 'json' }
import { description, stack, mass } from '../src/game/catalog'
import { equip, transfer, recipes, work } from '../src/game/items'
import { defend, ticks } from '../src/game/strikes'
import { start, step } from './journey'
import type { Actor, Game, Prop } from '../src/game/model'
import { parse } from '../src/save/check'
import { valley518 } from './valleyFixture'
import { checkArmory } from './armory'

const valley = valley518()
const stores = checkArmory(valley, 518)

function repairCost(item: string): Record<string, number> {
  if (item === 'leather') return { cloth: 2, rope: 1 }
  if (item === 'sling') return { cloth: 1 }
  if (item === 'mail' || item === 'helmet') return { iron: 2 }
  if (['knife', 'sword', 'axe', 'spear', 'poleaxe', 'bill', 'greatsword', 'javelin'].includes(item))
    return { whetstone: 1 }
  return { plank: 1 }
}

// 生成した部屋から、指定の収納と操作地点を抜き出す。的と補給品は試験専用。
// 破損直前の品を作らず、棚にあった耐久回数だけ使い切る。
function exercise(item: string) {
  const { shelf: original, position } = stores.get(item)!
  const shelf = structuredClone(original)
  const gear = shelf.items.find((s) => s.item === item)!
  const w = design.weapons.find((entry) => entry.id === item)
  const ammo = item === 'javelin' ? undefined : w?.ammo
  const materials = repairCost(item)
  const stock: Prop = {
    ...position,
    id: 'stock',
    kind: 'bag',
    name: '補給',
    hp: 1,
    w: 0.3,
    h: 0.3,
    items: Object.entries(materials).map(([id, n]) => stack('stock-' + id, id, n)),
  }
  if (ammo) for (let n = 0; n < gear.wear + 1; n++) stock.items.push(stack('ammo-' + n, ammo))
  const house = valley.houses.find((h) => h.id === shelf.house)!
  let g = start(
    { spawn: position, props: [shelf, stock], houses: [house], roads: [], actors: [] },
    518,
    '工兵',
  )
  transfer(g, 'start-axe', shelf)
  // 支給の金槌は袋へ入れ、背に長物を置けるようにする。
  equip(g, 'start-mallet')
  equip(g, 'start-mallet')
  const carried = () => g.player.items.find((s) => s.id === gear.id)!
  function take(b: Prop) {
    transfer(g, gear.id, b)
    expect(b.items.some((s) => s.id === gear.id)).toBe(false)
    equip(g, gear.id)
    expect(carried()?.slot, g.notice).toBe(description(item).slot)
  }
  const base = mass(g.player.items)
  take(shelf)
  expect(mass(g.player.items) - base).toBe(description(item).grams)
  transfer(g, gear.id, shelf)
  expect(shelf.items.find((s) => s.id === gear.id)).toEqual(gear)
  take(shelf)
  const aim = { ...position, y: position.y + 1 }
  const dummy = (): Actor => ({
    ...aim,
    id: 'dummy',
    name: '的',
    angle: 0,
    hp: 1000,
    home: aim,
    items: [],
  })
  const wait = (n: number, guard = false) => {
    for (let i = 0; i < n; i++)
      step(g, { x: 0, y: 0, run: false, attack: false, push: false, guard, aim })
  }
  function useOnce(broken = false) {
    if (!g.actors[0]?.hp) g.actors = [dummy()]
    const target = g.actors[0]!,
      before = target.hp
    for (let i = 0; i < 120 && (g.player.stamina < 40 || g.player.cooldown || g.player.hit); i++)
      wait(1)
    if (w) {
      if (ammo && !broken) {
        const bag = g.props.find((b) => b.id === 'stock')!
        transfer(g, bag.items.find((s) => s.item === ammo)!.id, bag)
      }
      const ranged = w.kind === 'ranged'
      if (ranged && !broken)
        wait(ticks(w.aimS!) + (item === 'crossbow' ? ticks(w.reloadS!) : 0), true)
      step(g, { x: 0, y: 0, run: false, attack: true, push: false, guard: ranged, aim })
      wait(20)
      assert.equal(target.hp, broken ? before : Math.max(0, before - w.damage), g.notice)
      if (broken) expect(g.notice).toBe('武器が壊れている')
      else if (item === 'javelin') {
        expect(carried()).toBeUndefined()
        take(g.props.find((b) => b.kind === 'bag' && b.items.some((i) => i.id === gear.id))!)
      }
      if (ammo) assert(!g.player.items.some((s) => s.item === ammo))
    } else {
      const shield = description(item).slot === 'off'
      wait(1, shield)
      const hp = g.player.hp
      const impact = shield ? 9 : item === 'mail' ? 8 : 3
      assert.equal(defend(g, target, impact), shield && !broken, g.notice)
      assert.equal(hp - g.player.hp, broken ? impact : shield ? 0 : 1)
    }
  }
  function checkArmor(broken: boolean) {
    if (item !== 'mail' && item !== 'leather') return
    // 同じ記録を分けて屋外で13 tick歩く。足音が一度発生する。
    const outside = reload(g)
    outside.houses = []
    outside.props = []
    outside.weather = '雨'
    const wet = outside.player.wet
    for (let i = 0; i < 13; i++)
      step(outside, { x: 0, y: -1, run: false, attack: false, push: false, guard: false, aim })
    const foot = outside.noises.find((n) => n.name === '足音')
    expect(foot?.radius).toBe(item === 'mail' && !broken ? 6 : 4)
    const rate = item === 'leather' && !broken ? 30 : 40
    expect(outside.player.wet - wet).toBeCloseTo((13 * rate) / 4500, 6)
  }
  checkArmor(false)
  for (let remaining = gear.wear; remaining > 0; remaining--) {
    useOnce()
    assert.equal(carried().wear, remaining - 1, g.notice)
  }
  g = reload(g)
  expect(carried().wear).toBe(0)
  checkArmor(true)
  useOnce(true)
  expect(carried().wear).toBe(0)
  wait(10)
  recipes(g)
    .find((r) => r.name.startsWith(description(item).name + 'を補修'))!
    .start()
  expect(work(g)?.total, g.notice).toBe(180)
  wait(179)
  expect(carried().wear).toBe(0)
  wait(1)
  g = reload(g)
  expect(carried().wear).toBe(20)
  checkArmor(false)
  expect(g.player.items.some((s) => s.id === 'start-mallet')).toBe(true)
  useOnce()
  expect(carried().wear).toBe(19)
  expect(g.props.some((b) => b.id === 'stock')).toBe(false)
  const box = g.props.find((b) => b.id === shelf.id)!
  transfer(g, gear.id, box)
  expect(carried()).toBeUndefined()
  const saved = reload(g)
  expect(
    saved.props.find((b) => b.id === shelf.id)?.items.find((s) => s.id === gear.id),
  ).toMatchObject({ item, wear: 19 })
}

function reload(g: Game) {
  const data = JSON.stringify(g)
  const restored = parse(data)
  expect(JSON.stringify(restored) === data).toBe(true)
  return restored
}

for (const item of [
  ...design.weapons.map((w) => w.id),
  'shield',
  'buckler',
  'mail',
  'leather',
  'helmet',
]) {
  test(description(item).name + 'を棚から取り、使い切って補修し、再使用後に収納する', () =>
    exercise(item),
  )
}

test('支給の厚い上着は預け直しと再読込後も直撃を3軽減し、消耗しない', () => {
  const spawn = valley.spawn
  const g = start({ spawn, props: [], actors: [], houses: [], roads: [] }, 518, '従士')
  transfer(g, 'start-coat', null)
  transfer(g, 'start-coat', g.props[0]!)
  equip(g, 'start-coat')
  const foe: Actor = { ...spawn, id: 'foe', name: '的', angle: 0, hp: 10, home: spawn, items: [] }
  defend(g, foe, 8)
  const saved = reload(g)
  defend(saved, foe, 8)
  expect(saved.player.hp).toBe(90)
  expect(saved.player.items.find((s) => s.id === 'start-coat')?.wear).toBe(-1)
  expect(recipes(saved).some((r) => r.name.includes('上着を補修'))).toBe(false)
})

test('同じ地域の別の建物に移した剣や、壊れた剣では詰所の入手保証を満たさない', () => {
  const altered = valley518()
  const shelf = altered.props.find((b) => b.id === stores.get('sword')!.shelf.id)!
  const sword = shelf.items.find((s) => s.item === 'sword')!
  shelf.items.splice(shelf.items.indexOf(sword), 1)
  const kitchen = altered.props.find((b) => b.id === stores.get('knife')!.shelf.id)!
  kitchen.items.push(sword)
  expect(() => checkArmory(altered, 518)).toThrow('詰所')
  kitchen.items.pop()
  shelf.items.push({ ...sword, wear: 0 })
  expect(() => checkArmory(altered, 518)).toThrow('詰所')
})
