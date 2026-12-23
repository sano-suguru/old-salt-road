import assert from 'node:assert/strict'
import { beforeAll, expect, test } from 'vitest'
import design from '../data/design.json' with { type: 'json' }
import { description, mass } from '../src/game/catalog'
import { equip, recipes, transfer, use, work } from '../src/game/items'
import { distance, pos, type Game, type Pos, type Prop } from '../src/game/model'
import { start, step } from './journey'
import { parse } from '../src/save/check'
import { choices, reach } from '../src/ui/interact'
import { blocked } from '../src/world/space'
import { at } from '../src/world/terrain'
import { generate } from '../src/world/land'
import { checkArmory } from './armory'
import { beside, plan } from './stroll'

// 品ごとに同じ世界でやり直す。装備と材料の調達先、戦闘の開始地点を指定。
// 街道の移動は expedition、耐久を使い切るまでの全打は gear で別に検査する。
const enabled = process.env.OSR_GEAR === '1'
let land: ReturnType<typeof generate>
let stores: ReturnType<typeof checkArmory>
beforeAll(() => {
  if (!enabled) return
  land = generate(518)
  stores = checkArmory(land, 518)
})
function station(g: Game, p: Pos) {
  expect(blocked(g, p), JSON.stringify(p)).toBe(false)
  Object.assign(g.player, pos(p))
}
function near(g: Game, id: string) {
  const b = reach(g).find((part): part is Prop => 'kind' in part && part.id === id)
  if (!b) throw Error(id + ' ' + JSON.stringify(pos(g.player)))
  return b
}
function take(g: Game, b: Prop, item: string, count = 1) {
  const s = b.items.find((entry) => entry.item === item)!
  const before = mass(g.player.items)
  const replaced = item === 'pack' ? description('bag').grams : 0
  transfer(g, s.id, b, count)
  expect(mass(g.player.items) - before, g.notice).toBe(description(item).grams * count - replaced)
  return s
}
function act(g: Game, b: Prop, name: string) {
  const action = choices(g, b, () => {}).find((s) => s.name.includes(name))
  if (!action) throw Error(b.name + ' ' + name)
  action.start()
}
function go(g: Game, dest: Pos) {
  const p = g.player
  const end = g.tick + Math.ceil(distance(p, dest) * 15) + 20
  while (distance(p, dest) > 0.075) {
    if (!p.hp || g.tick >= end) throw Error(JSON.stringify([pos(p), dest, g.notice]))
    step(g, {
      x: dest.x - p.x,
      y: dest.y - p.y,
      run: false,
      attack: false,
      guard: false,
      push: false,
      aim: dest,
    })
  }
}
// 家具の配置に合わせ、手の届く所まで歩いて寄る。
function visit(g: Game, id: string) {
  const b = g.props.find((part) => part.id === id)!
  for (const p of plan(g, g.player, beside(g, b, g.player))) go(g, p)
  return near(g, id)
}
function wait(g: Game, n: number) {
  for (let i = 0; i < n; i++)
    step(g, { x: 0, y: 0, aim: g.spawn, attack: false, guard: false, push: false, run: false })
  assert(g.player.hp > 0)
}

function provisions(g: Game, item: string) {
  if (['helmet', 'mail'].includes(item)) {
    station(g, at(2511, 516))
    act(g, near(g, 'C-town-27'), '鉄片を採る')
    return { iron: 2 }
  }
  if (['sling', 'leather'].includes(item)) {
    station(g, stores.get('knife')!.position)
    take(g, near(g, 'D-h0-32'), 'cloth', item === 'sling' ? 1 : 2)
    if (item === 'sling') {
      for (let n = 5; n <= 14; n += 3) {
        const rock = g.props.find((b) => b.id === 'D-town-' + n)!
        station(g, at(rock.x - 1, rock.y))
        act(g, near(g, rock.id), '石を採る')
      }
      return { cloth: 1 }
    }
    go(g, at(510.5, 1503.6))
    take(g, near(g, 'D-h0-36'), 'straw', 2)
    recipes(g)
      .find((r) => r.name.startsWith('縄×'))!
      .start()
    wait(g, 150)
    return { cloth: 2, rope: 1 }
  }
  if (
    ['knife', 'sword', 'axe', 'poleaxe', 'greatsword', 'javelin', 'spear', 'bill'].includes(item)
  ) {
    station(g, stores.get('hammer')!.position)
    take(g, near(g, 'C-h1-28'), 'whetstone')
    return { whetstone: 1 }
  }
  return { plank: 1 }
}

function encounter(g: Game, item: string, id: string, initial: number) {
  const p = g.player
  const w = design.weapons.find((entry) => entry.id === (item === 'crudeKnife' ? 'knife' : item))
  const ranged = w?.kind === 'ranged'
  const off = description(item).slot === 'off'
  const foe = g.actors.find((a) => a.id === 'D-dead0')!
  const wear = () => p.items.find((s) => s.id === id)?.wear
  const count = () => p.items.filter((s) => s.item === w?.ammo).reduce((sum, s) => sum + s.count, 0)
  const ammo = count()
  station(g, at(520, 1510))
  for (let i = 0; i < 400 && (foe.hp || wear() === undefined); i++) {
    if (item === 'javelin' && wear() === undefined && !g.shots.length) {
      const found = reach(g).find((b): b is Prop => 'kind' in b && b.items.some((s) => s.id === id))
      if (found) {
        let opened: Prop | undefined
        choices(g, found, (b) => {
          opened = b
        })[0]!.start()
        expect(opened).toBe(found)
        take(g, found, item)
        equip(g, id)
      }
    }
    const ready = !!w || wear() !== initial
    const dist = distance(p, foe)
    const advance = dist > (ranged && item !== 'javelin' ? 9 : 1)
    step(g, {
      x: advance ? 1 : 0,
      y: 0,
      attack: ready && !advance && (!ranged || (p.combat?.aim ?? 0) >= Math.round(w.aimS! * 30)),
      guard: ranged || (!ready && off),
      push: false,
      run: false,
      aim: pos(foe),
    })
  }
  expect(foe.hp, g.notice).toBe(0)
  expect(wear(), g.notice).toBeLessThan(initial)
  if (ranged && item !== 'javelin') expect(ammo - count()).toBe(initial - wear()!)
  if (off) expect(p.hp).toBe(100)
  if (!w && !off) expect(p.hp).toBeLessThan(100)
  if (p.bleeding) {
    wait(g, 12)
    use(g, 'start-clean')
    wait(g, 90)
    expect(p.bleeding, g.notice).toBe(false)
  }
  // 略奪された農家で、戸は破られている。
  visit(g, 'D-h1-35')
  return wear()!
}

for (const item of [
  ...design.weapons.map((w) => w.id),
  'shield',
  'buckler',
  'leather',
  'mail',
  'helmet',
]) {
  test.runIf(enabled)(
    description(item).name + 'を持ち出し、納屋前で戦い、現物で補修して保管',
    () => {
      const g = start(structuredClone(land), 518, '工兵')
      const p = g.player
      const source = stores.get(item)!
      station(g, source.position)
      const rack = near(g, source.shelf.id)
      const w = design.weapons.find((entry) => entry.id === item)
      if (w) transfer(g, 'start-axe', rack)
      equip(g, 'start-mallet')
      equip(g, 'start-mallet')
      if (!w) equip(g, 'start-axe')
      const gear = take(g, rack, item)
      equip(g, gear.id)
      expect(p.items.find((s) => s.id === gear.id)?.slot, g.notice).toBe(description(item).slot)
      if (w?.ammo === 'arrow' || w?.ammo === 'bolt') take(g, rack, w.ammo, 2)
      const material = provisions(g, item)
      const used = encounter(g, item, gear.id, gear.wear)
      const stack = near(g, 'D-h1-35')
      if (material.plank) {
        if (!w) transfer(g, 'start-axe', stack)
        equip(g, gear.id)
        take(g, stack, 'plank')
      }
      const before = mass(p.items)
      const recipe = recipes(g).find((r) => r.name.startsWith(description(item).name + 'を補修'))!
      recipe.start()
      expect(work(g)?.total, g.notice).toBe(180)
      wait(g, 180)
      expect(before - mass(p.items), g.notice).toBe(
        Object.entries(material).reduce((sum, [kind, n]) => sum + description(kind).grams * n, 0),
      )
      const wear = Math.min(used + 20, description(item).wear)
      expect(p.items.find((s) => s.id === gear.id)?.wear, g.notice).toBe(wear)
      console.log(
        description(item).name,
        '耐久',
        gear.wear,
        '→',
        used,
        '→',
        wear,
        '体力',
        Math.floor(p.hp),
        'tick',
        g.tick,
      )
      transfer(g, gear.id, stack)
      const saved = parse(JSON.stringify(g))
      expect(saved.player.items.some((s) => s.id === gear.id)).toBe(false)
      const crate = near(saved, stack.id)
      expect(crate.items.find((s) => s.id === gear.id)).toMatchObject({ item, wear })
      transfer(saved, gear.id, crate)
      expect(saved.player.items.find((s) => s.id === gear.id)).toMatchObject({ item, wear })
    },
  )
}

// 支給品の工具を預け、枝と石から代用品を作る。
function gather(branches: number, stones: number) {
  const g = start(structuredClone(land), 518, '工兵')
  station(g, stores.get('knife')!.position)
  const rack = near(g, 'D-h0-32')
  for (const id of ['start-axe', 'start-mallet', 'start-flint', 'start-nail', 'start-bread'])
    transfer(g, id, rack)
  for (const [kind, n, name] of [
    ['branch', branches, '枝'],
    ['rock', stones, '石'],
  ] as const) {
    const spots = g.props.filter((b) => b.id.startsWith('D-town-') && b.kind === kind)
    station(g, spots[0]!)
    for (const b of spots.slice(0, n)) {
      go(g, b)
      act(g, near(g, b.id), name + 'を採る')
      expect(b.ready).toBe(g.time + 43200)
    }
  }
  return g
}
function make(g: Game, name: string, seconds: number) {
  const r = recipes(g).find((entry) => entry.name.startsWith(name))
  if (!r) throw Error(name + ' ' + JSON.stringify(pos(g.player)))
  r.start()
  expect(work(g)?.total, name + ' ' + g.notice).toBe(seconds * 30)
  wait(g, seconds * 30)
  expect(work(g)).toBeUndefined()
}

test.runIf(enabled)('枝と石の刃で矢を削り、最後の4回を納屋前で使い切り、沢の砥石で直す', () => {
  const g = gather(3, 4)
  station(g, at(2511, 516))
  act(g, near(g, 'C-town-27'), '鉄片を採る')
  station(g, at(2380, 960))
  make(g, '欠けた小刀×', 4)
  make(g, '砥石×', 6)
  make(g, '矢×4', 6)
  const knife = g.player.items.find((s) => s.item === 'crudeKnife')!
  expect(knife.wear).toBe(4)
  expect(g.player.items.find((s) => s.item === 'arrow')?.count).toBe(4)
  equip(g, knife.id)
  expect(encounter(g, knife.item, knife.id, knife.wear)).toBe(0)
  const read = parse(JSON.stringify(g))
  expect(read.player.items.find((s) => s.id === knife.id)?.wear).toBe(0)
  make(read, '欠けた小刀を補修 ＋5', 6)
  expect(read.player.items.find((s) => s.id === knife.id)?.wear).toBe(5)
  expect(read.player.items.some((s) => s.item === 'whetstone')).toBe(false)
  take(read, visit(read, 'D-h1-33'), 'pack')
  visit(read, 'D-h1-35')
  equip(read, knife.id)
  take(read, near(read, 'D-h1-35'), 'plank', 2)
  expect(read.player.items.find((s) => s.slot === 'bag')?.item).toBe('pack')
  take(read, visit(read, 'D-h1-32'), 'mallet')
  make(read, '車輪×1', 10)
  expect(read.player.items.find((s) => s.slot === 'hand')?.item).toBe('wheel')
  expect(read.player.items.some((s) => s.item === 'iron' || s.item === 'plank')).toBe(false)
  const porch = at(524, 1513)
  const wreck = read.props
    .filter((b) => b.kind === 'cart')
    .toSorted((a, b) => distance(a, porch) - distance(b, porch))[0]!
  visit(read, wreck.id)
  const wheel = read.player.items.find((s) => s.item === 'wheel')!
  const cart = near(read, wreck.id)
  transfer(read, wheel.id, cart)
  expect(parse(JSON.stringify(read)).props.find((b) => b.id === cart.id)?.items[0]?.id).toBe(
    wheel.id,
  )
})

test.runIf(enabled)('木の金槌で木壁を5枚外し、拾った板と二本目で直す', () => {
  const g = gather(4, 4)
  // 裏木戸の西側二枚は、薪置きの前から手が届く半歩ぶん外を通る。
  station(g, at(509, 1497))
  make(g, '木の金槌×', 5)
  const id = g.player.items.find((s) => s.item === 'crudeMallet')!.id
  equip(g, id)
  for (let i = 0; i < 5; i++) {
    go(g, at(509 + i, i < 2 ? 1497 : 1497.5))
    const wall = reach(g).find(
      (b): b is Prop => 'kind' in b && b.kind === 'wall' && b.house === 'D-h0' && b.hp > 0,
    )!
    act(g, wall, '外す')
    wait(g, 120)
    expect(wall.hp, g.notice).toBe(0)
    expect(g.player.items.find((s) => s.id === id)?.wear).toBe(4 - i)
  }
  const read = parse(JSON.stringify(g))
  const boards = () =>
    read.props.filter((b) => b.kind === 'bag' && b.items.some((s) => s.item === 'plank'))
  expect(boards()).toHaveLength(5)
  make(read, '木の金槌×', 5)
  make(read, '木の金槌を補修 ＋5', 6)
  expect(boards()).toHaveLength(4)
  expect(read.player.items.filter((s) => s.item === 'crudeMallet').map((s) => s.wear)).toEqual([
    5, 4,
  ])
})
