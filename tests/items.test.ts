import { describe, expect, it } from 'vitest'
import { savedVillage } from './saveFixture'
import { nearby } from '../src/world/space'
import design from '../data/design.json' with { type: 'json' }
import {
  advanceItems,
  begin,
  capacity,
  equip,
  exchange,
  fill,
  mass,
  recipes,
  slots,
  stack,
  swap,
  transfer,
  use,
  useQuick,
  validLoadout,
  validStack,
  work,
} from '../src/game/items'
import { kit } from './journey'
import type { Game, Prop } from '../src/game/model'
import { transferPlan, outfit } from '../src/game/inventory'

function advance(g: Game, ticks: number) {
  for (let i = 0; i < ticks; i++) {
    g.tick++
    g.time = Math.round(g.time * 5 + 4) / 5
    advanceItems(g, false)
  }
}
function start(g: Game, name: string, prop?: Prop) {
  const choice = recipes(g, prop).find((a) => a.name.startsWith(name))
  expect(choice, name).toBeDefined()
  choice!.start()
}
function count(g: Game, item: string) {
  return g.player.items.filter((i) => i.item === item).reduce((total, i) => total + i.count, 0)
}
function hearth() {
  const g = savedVillage()
  const h = g.props[0]!
  h.kind = 'hearth'
  h.items = []
  h.fuel = g.time + 7200
  h.floor = g.player.floor = -1
  return { g, h }
}
describe('職と持ち物', () => {
  it('支給は重量と枠を満たし、再出発では粗衣と肩袋だけを受け取る', () => {
    for (const job of ['従士', '弓兵', '工兵', '修道騎士'] as const) {
      const items = kit(job)
      expect(items.every(validStack)).toBe(true)
      expect(validLoadout(items)).toBe(true)
      expect(slots(items)).toBe(job === '従士' ? 4 : 5)
      expect(capacity(items)).toBe(8)
      expect(mass(kit(job, true))).toBe(900)
    }
    expect(mass(kit('従士'))).toBe(10500)
  })
  it('全武器の重量と耐久を登録し、装填済みの弾も重量に数える', () => {
    for (const w of design.weapons) {
      const s = stack(w.id, w.id)
      expect(mass([s])).toBe(w.massG)
      expect(s.wear).toBe(w.durability)
      expect(validStack(s)).toBe(true)
      expect(validStack({ ...s, wear: s.wear + 1 })).toBe(false)
    }
    const bow = stack('b', 'crossbow')
    expect(mass([{ ...bow, loaded: true }])).toBe(3470)
    expect(validStack({ ...stack('a', 'arrow'), count: 13 })).toBe(false)
  })
  it('松明と盾は副手を共用し、背が空かない場合は交換しない', () => {
    const g = savedVillage()
    g.player.items.push(stack('light', 'torch'))
    g.player.items.push({ ...stack('a', 'axe'), slot: 'back' })
    const before = structuredClone(g.player.items)
    use(g, 'light')
    expect(g.player.items).toEqual(before)
    transfer(g, 'a', null)
    use(g, 'light')
    expect(g.player.items.find((i) => i.item === 'shield')?.slot).toBe('back')
    expect(g.player.items.find((i) => i.item === 'torch')?.litUntil).toBe(g.time + 3600)
    g.weather = '雨'
    advance(g, 1)
    expect(g.player.items.find((i) => i.item === 'torch')?.litUntil).toBe(0)
  })
  it('弓と小刀を持ち替える。大物は背へ回せない', () => {
    const g = savedVillage()
    g.player.items = kit('弓兵')
    swap(g)
    expect(g.player.items.find((i) => i.slot === 'hand')?.item).toBe('knife')
    equip(g, 'start-knife')
    expect(exchange(g, {}, { plank: 2 })).toBe(true)
    swap(g)
    expect(g.player.items.find((i) => i.slot === 'hand')?.item).toBe('plank')
    expect(validLoadout(g.player.items)).toBe(true)
  })
  it('束を分けると通番を発行し、移し直しても期限の順番を保つ', () => {
    const g = savedVillage()
    const shelf = g.props[0]!
    shelf.items = [stack('old', 'bread', 2, 10000)]
    transfer(g, 'old', shelf, 1)
    expect(g.serial).toBe(1)
    expect(shelf.items[0]?.count).toBe(1)
    const loaf = g.player.items.find((i) => i.item === 'bread')!
    expect(loaf.expires).toEqual([182800, 223200])
    use(g, loaf.id)
    expect(loaf.expires).toEqual([223200])
    transfer(g, loaf.id, shelf)
    expect(shelf.items[0]?.expires).toEqual([182800, 223200])
    g.player.x += 3
    transfer(g, 'old', shelf)
    expect(count(g, 'bread')).toBe(0)
  })
  it('上限超過の分割や離岸中の積み降ろしで内容も通番も変化しない', () => {
    const g = savedVillage()
    const shelf = g.props[0]!
    shelf.kind = 'boat'
    shelf.dock = { ...g.spawn, x: 520 }
    transfer(g, 'loaf', shelf)
    expect(count(g, 'bread')).toBe(1)
    delete shelf.dock
    shelf.kind = 'cart'
    shelf.items = [stack('wood', 'wood', 4)]
    g.player.items.push(...[0, 1].map((i) => stack('armor' + i, 'mail')))
    const before = structuredClone(g)
    transfer(g, 'wood', shelf, 3)
    expect(g.serial).toBe(before.serial)
    expect(g.props).toEqual(before.props)
    expect(g.player.items).toEqual(before.player.items)
  })
  it('袋は入れ子にせず、背負い替える前の袋に収まらないときは拒否', () => {
    const g = savedVillage()
    const shelf = g.props[0]!
    shelf.items = [stack('pack', 'pack')]
    const plan = transferPlan(g, 'pack', shelf)
    expect(plan.slot).toBe('bag')
    expect(plan.storage?.[0]?.id).toBe('start-bag')
    expect(shelf.items[0]?.id).toBe('pack')
    transfer(g, 'pack', shelf)
    expect(capacity(g.player.items)).toBe(12)
    expect(shelf.items[0]?.id).toBe('start-bag')
    expect(exchange(g, {}, { apple: 20 })).toBe(true)
    transfer(g, 'start-bag', shelf)
    expect(capacity(g.player.items)).toBe(12)
  })
})
describe('手仕事と保存', () => {
  it('交換で地面の板も使い、失敗時にはどの束も消費しない', () => {
    const g = savedVillage()
    const p = g.props[0]!
    p.kind = 'bag'
    p.items = [stack('one', 'plank', 2), stack('two', 'plank')]
    expect(exchange(g, { plank: 3 }, { wheel: 1 }, false, true)).toBe(false)
    expect(p.items).toHaveLength(2)
    transfer(g, 'start-shield', null)
    swap(g)
    expect(exchange(g, { plank: 3 }, { wheel: 1 }, true, true)).toBe(true)
    expect(p.items).toHaveLength(2)
    expect(exchange(g, { plank: 3 }, { wheel: 1 }, false, true)).toBe(true)
    expect(p.items).toHaveLength(0)
    expect(count(g, 'wheel')).toBe(1)
  })
  it('止血が移動で中断。再読込で作業だけを忘れ、消費は完了時のみ', () => {
    const g = savedVillage()
    g.player.bleeding = true
    use(g, 'start-clean')
    advance(g, 89)
    const restored = structuredClone(g)
    expect(work(restored)).toBeUndefined()
    advance(restored, 10)
    expect(restored.player.bleeding).toBe(true)
    g.player.x++
    advance(g, 1)
    expect(count(g, 'clean')).toBe(1)
    use(g, 'start-clean')
    expect(
      begin(g, '二重予約', 1, () => {
        throw Error('同時に進んだ')
      }),
    ).toBe(false)
    advance(g, 90)
    expect(count(g, 'clean')).toBe(0)
    expect(g.player.bleeding).toBe(false)
  })
  it('矢の製作は工具の有無を完了時に再検査し、刃物だけを一回摩耗', () => {
    const g = savedVillage()
    expect(exchange(g, {}, { branch: 2, iron: 1, knife: 1 })).toBe(true)
    const knife = g.player.items.find((s) => s.item === 'knife')!
    start(g, '矢×4')
    advance(g, 179)
    transfer(g, knife.id, null)
    advance(g, 1)
    expect(count(g, 'branch')).toBe(2)
    expect(count(g, 'arrow')).toBe(0)
    transfer(g, knife.id, g.props.at(-1)!)
    start(g, '矢×4')
    advance(g, 180)
    expect(count(g, 'arrow')).toBe(4)
    expect(g.player.items.find((s) => s.id === knife.id)?.wear).toBe(39)
  })
  it('傷んだ食材は調理できない。炉の消火後は材料を戻す', () => {
    const { h, g } = hearth()
    g.player.items.push(stack('fish', 'fish', 1, 0), stack('raw', 'raw'))
    start(g, '焼き魚', h)
    expect(work(g)).toBeUndefined()
    start(g, '焼き肉', h)
    advance(g, 179)
    h.fuel = 0
    advance(g, 1)
    expect(count(g, 'roast')).toBe(0)
    expect(count(g, 'raw')).toBe(1)
  })
  it('炉に預けた干し肉は保存・読込後も一度だけ完成し、消火後も取り出せる', () => {
    const { h, g } = hearth()
    h.fuel = g.time + 1
    expect(exchange(g, {}, { wood: 1, raw: 1 })).toBe(true)
    start(g, '肉を干す', h)
    advance(g, 4500)
    const loaded = structuredClone(g)
    advance(loaded, 4600)
    const oven = loaded.props[0]!
    expect(oven.fuel).toBe(0)
    expect(oven.items).toHaveLength(1)
    start(loaded, '干し肉を取る', oven)
    expect(count(loaded, 'meat')).toBe(1)
    expect(count(loaded, 'raw')).toBe(0)
  })
  it('汚水は煮沸後に飲める。飲用水は革袋一つで四口まで', () => {
    const { h, g } = hearth()
    g.player.items.push(stack('pot', 'pot'))
    use(g, 'start-flask')
    g.player.water = 0
    fill(g, true)
    use(g, 'start-flask')
    expect(g.player.water).toBe(0)
    start(g, '濁り水を沸かす', h)
    advance(g, 360)
    use(g, 'start-flask')
    expect(g.player.water).toBe(25)
    fill(g, false)
    expect(g.player.items.find((s) => s.item === 'flask')?.water).toBe(4)
  })
  it('各武器の補修は上限を超えず、同じIDと消耗度を保存する', () => {
    for (const w of design.weapons) {
      const g = savedVillage()
      g.player.items = kit('工兵', true)
      const weapon = stack('tool', w.id)
      weapon.slot = 'back'
      weapon.wear = w.durability - 2
      g.player.items.push(
        weapon,
        stack('stone', 'whetstone'),
        stack('tool2', 'mallet'),
        stack('cloth', 'cloth'),
      )
      expect(exchange(g, {}, { plank: 1 })).toBe(true)
      start(g, w.name + 'を直す')
      advance(g, 180)
      expect(g.player.items.find((i) => i.id === 'tool')?.wear, w.name).toBe(w.durability)
      expect(validLoadout(g.player.items)).toBe(true)
    }
  })
})
it('運搬中の巻き上げ機には触れられず、故障した荷車と接岸中の舟からは回収できる', () => {
  const g = savedVillage()
  const shelf = g.props[0]!
  shelf.kind = 'facility'
  shelf.name = '巻き上げ場'
  shelf.ready = g.time + 300
  const inventory = structuredClone(g.player.items)
  transfer(g, 'loaf', shelf)
  transfer(g, 'start-flint', shelf)
  expect(g.player.items).toEqual(inventory)
  g.props.push({ ...shelf, id: 'pier', kind: 'sign', name: '桟橋', hp: 1, items: [] })
  for (const kind of ['cart', 'boat'] as const) {
    shelf.kind = kind
    shelf.name = kind === 'cart' ? '荷車' : '川舟'
    shelf.hp = 0
    shelf.items = [stack(kind + '-apple', 'apple')]
    transfer(g, kind + '-apple', shelf)
    expect(shelf.items).toHaveLength(0)
  }
  expect(count(g, 'apple')).toBe(2)
})
it('背の盾を副手へ戻すと松明は袋に収まり、装備データを保存できる', () => {
  const g = savedVillage()
  g.player.items.push(stack('light', 'torch'))
  use(g, 'light')
  swap(g)
  advance(g, 1)
  expect(g.player.items.find((i) => i.item === 'torch')?.slot).toBeUndefined()
  expect(g.player.items.find((i) => i.item === 'shield')?.slot).toBe('off')
  expect(g.player.items.every(validStack)).toBe(true)
})
it('傷んだ食品が束に混じっていても、捨てずに期限の近い分から食べて加工する', () => {
  const g = savedVillage()
  const shelf = g.props[0]!
  shelf.items = [stack('recent', 'bread', 1, 120000), stack('older', 'bread', 1, 10000)]
  transfer(g, 'recent', shelf)
  transfer(g, 'older', shelf)
  g.time = 190000
  use(g, 'start-bread')
  expect(g.player.food).toBe(85)
  expect(g.player.items.find((i) => i.item === 'bread')?.expires).toEqual([182800, 292800])
  expect(exchange(g, { bread: 1 }, { rope: 2 })).toBe(true)
  expect(g.player.items.find((i) => i.item === 'bread')?.expires).toEqual([182800])
  expect(exchange(g, { bread: 1 }, { rope: 2 })).toBe(false)
})
it('移動、試着、手仕事の見積りで通番や通知を変更しない。分割後の重さと不足数は実操作に合う', () => {
  const g = savedVillage()
  const b = g.props[0]!
  b.items = [stack('straps', 'bandage', 2)]
  const materials: Prop = {
    ...b,
    kind: 'bag',
    id: 'ground',
    name: '置いた荷',
    items: [stack('twig', 'branch')],
  }
  g.props.push(materials)
  const before = structuredClone(g)
  const projected = transferPlan(g, 'straps', b, 1)
  const worn = outfit(g, 'start-shield')
  const craft = recipes(g).find((r) => r.name.startsWith('木の金槌'))!
  expect(craft.inspect().materials).toEqual([
    { name: '枝', amount: 2, lack: 1 },
    { name: '石', amount: 2, lack: 2 },
  ])
  expect(g).toEqual(before)
  equip(g, 'start-shield')
  expect(g.player.items).toEqual(worn.items)
  transfer(g, 'straps', b, 1)
  expect(mass(g.player.items)).toBe(mass(projected.carrying!))
  expect(b.items).toEqual(projected.storage)
  // 一覧表示後に材料の状態が変わっても、開始時の確認を通す。
  expect(exchange(g, {}, { branch: 1, stone: 2 })).toBe(true)
  expect(craft.inspect().error).toBe('')
  materials.hp = 0
  craft.start()
  expect(work(g)).toBeUndefined()
  expect(g.notice).toContain('枝（あと1）が足りない')
})

it('500回荷を置いて拾い直しても空袋や格子の登録は増えず、消えた袋に預け直せない', () => {
  const g = savedVillage()
  const shelf = g.props[0]!
  const id = 'start-bread'
  for (let i = 0; i < 500; i++) {
    transfer(g, id, null)
    const bag = g.props.at(-1)!
    transfer(g, id, bag)
    if (!i) {
      expect(bag.kind).toBe('bag')
      expect(transferPlan(g, id, bag).error).not.toBe('')
    }
  }
  expect(g.serial).toBe(500)
  expect(g.props).toEqual([shelf])
  expect(nearby(g, g.player, 2)).toEqual([shelf])
  expect(count(g, 'bread')).toBe(1)
  transfer(g, 'loaf', shelf)
  expect(shelf.hp).toBeGreaterThan(0)
  expect(g.props).toEqual([shelf])
  transfer(g, id, null)
  const bag = g.props.at(-1)!
  transfer(g, bag.items[0]!.id, bag, 1)
  expect(g.props).toContain(bag)
  expect(bag.items[0]!.count).toBe(1)
  expect(exchange(g, { bread: 2 }, {}, false, true)).toBe(true)
  expect(g.props).toEqual([shelf])
  expect(nearby(g, g.player, 2)).toEqual([shelf])
})
it('登録食は束をまたぎ、傷んだものを残して期限の近いパンから使う', () => {
  const g = savedVillage()
  g.player.items = [
    stack('bad', 'bread', 1, 100),
    stack('last', 'bread', 1, 100000),
    stack('first', 'bread', 1, 50000),
  ]
  g.time = 200000
  g.quick[1] = 'bread'
  useQuick(g, 1)
  expect(g.player.food).toBe(85)
  expect(g.player.items.map((s) => s.id)).toEqual(['bad', 'last'])
  useQuick(g, 1)
  expect(g.player.items.map((s) => s.id)).toEqual(['bad'])
})

it('炉で魚の期限が切れても同じ束の新しい魚を勝手に焼かない', () => {
  const { g, h } = hearth()
  const catchOfDay = stack('catch', 'fish', 2, g.time)
  catchOfDay.expires = [g.time + 144, g.time + 3000]
  g.player.items.push(catchOfDay)
  const before = structuredClone(g.player.items)
  start(g, '焼き魚', h)
  expect(work(g)?.total).toBe(180)
  advance(g, 180)
  expect(g.player.items).toEqual(before)
  expect(g.notice).toContain('傷んでいる')
  start(g, '焼き魚', h)
  advance(g, 180)
  expect(count(g, 'cooked')).toBe(1)
  expect(g.player.items.find((s) => s.id === 'catch')?.expires).toEqual([catchOfDay.expires[0]])
})

it('煮沸中に革袋を置いても別の汚水には火が通らない', () => {
  const { g, h } = hearth()
  const bottles = ['river', 'pond'].map((id) =>
    Object.assign(stack(id, 'flask'), { water: 2, dirty: true }),
  )
  g.player.items = [{ ...stack('bag', 'bag'), slot: 'bag' }, stack('pot', 'pot'), ...bottles]
  start(g, '濁り水を沸かす', h)
  advance(g, 359)
  transfer(g, 'river', null)
  expect(g.player.items.find((i) => i.id === 'river')).toBeUndefined()
  advance(g, 1)
  expect(g.player.items.find((s) => s.id === 'pond')).toMatchObject({ dirty: true, water: 2 })
  expect(g.props.at(-1)!.items[0]).toMatchObject({ id: 'river', dirty: true, water: 2 })
})

it('清潔な布に使う一口を飲み切っても次の革袋の水は減らない', () => {
  const { g, h } = hearth()
  g.player.water = 43
  const bottles = ['well', 'well2'].map((id) =>
    Object.assign(stack(id, 'flask'), { water: 1, dirty: false }),
  )
  g.player.items = [
    { ...stack('bag', 'bag'), slot: 'bag' },
    stack('pot', 'pot'),
    stack('cloth', 'cloth'),
    ...bottles,
  ]
  start(g, '清潔な布', h)
  advance(g, 239)
  use(g, 'well')
  expect(g.player.water).toBe(68)
  advance(g, 1)
  expect(count(g, 'clean')).toBe(0)
  expect(count(g, 'cloth')).toBe(1)
  expect(g.player.items.find((s) => s.id === 'well2')?.water).toBe(1)
})
