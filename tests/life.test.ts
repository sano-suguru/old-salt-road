import { expect, test } from 'vitest'
import { savedVillage } from './saveFixture'
import { actions, advanceLife } from '../src/game/life'
import { advanceItems, stack, mass, transfer } from '../src/game/items'
import { kit } from './journey'
import { parse } from '../src/save/check'
import { pos, type Actor, type Game, type Prop } from '../src/game/model'
import { generate } from '../src/world/land'

function village() {
  const g = savedVillage()
  g.props = []
  g.actors = []
  g.player.items = kit('工兵', true)
  return g
}
function prop(g: Game, kind: Prop['kind'], name: string) {
  const p: Prop = {
    ...g.spawn,
    id: 'prop' + g.props.length,
    kind,
    name,
    w: 1,
    h: 1,
    hp: 1,
    items: [],
  }
  g.props.push(p)
  return p
}
function actor(g: Game, name: string) {
  const a: Actor = {
    ...g.spawn,
    home: pos(g.spawn),
    angle: 0,
    id: 'actor' + g.actors.length,
    name,
    items: [],
    hp: 60,
  }
  g.actors.push(a)
  return a
}
function act(g: Game, p: Actor | Prop, index = 0) {
  actions(g, p)[index]!.start()
}
function run(g: Game, n: number, running = false) {
  for (let i = 0; i < n; i++) {
    g.tick++
    advanceItems(g, false)
    g.time = Math.round(g.time * 5 + 4) / 5
    advanceLife(g, running, false)
  }
}
function held(g: Game, item: string) {
  return g.player.items.reduce((total, s) => (s.item === item ? s.count + total : total), 0)
}

test('水分、満腹、自然治癒と雨。寒さには上着の猶予、出血は実時間', () => {
  const g = village(),
    p = g.player
  g.weather = '雨'
  p.hp = 70
  run(g, 4500)
  expect([Math.round(p.hp), Math.round(p.water), Math.round(p.wet)]).toEqual([72, 61, 40])
  expect(p.food).toBeCloseTo(57.5)
  g.time = 19 * 3600
  p.wet = 70
  p.items = kit('従士')
  run(g, 4499, true)
  expect(p.cold).toBe(0)
  run(g, 1, true)
  expect(p.cold).toBeGreaterThan(0)
  expect(p.water).toBeCloseTo(55)
  g.weather = '晴れ'
  prop(g, 'hearth', '炉').fuel = g.time + 7200
  run(g, 750)
  expect(p.cold).toBe(0)
  const hp = p.hp
  p.bleeding = true
  run(g, 89)
  expect(p.hp).toBe(hp)
  run(g, 1)
  expect(p.hp).toBe(hp - 1)
})

test('戸を閉めて寝る。炉の消火、敵、渇きで休息が止まる', () => {
  const g = village()
  const bed = prop(g, 'bed', '寝具')
  const door = prop(g, 'door', '板戸')
  door.y += 2
  door.open = true
  act(g, bed)
  expect(g.player.rest).toBe(0)
  door.open = false
  prop(g, 'hearth', '炉').fuel = g.time + 8
  act(g, bed, 2)
  expect(g.player.rest).toBe(27000)
  run(g, 10)
  expect(g.player.rest).toBe(0)
  act(g, bed)
  actor(g, '歩く死者')
  run(g, 1)
  expect(g.player.rest).toBe(0)
  g.actors[0]!.hp = 0
  g.player.water = 20.0001
  act(g, bed)
  run(g, 1)
  expect(g.player.rest).toBe(0)
})

test('鎖三度、夕べの鐘と八秒後の格子下。留め具を外した翌日は静か', () => {
  const g = village()
  const bell = prop(g, 'bell', '前庭の鐘')
  prop(g, 'bell', '格子の小鐘').floor = -1
  g.time = 18.75 * 3600 - 0.8
  run(g, 1366)
  expect(g.noises.map((n) => n.name)).toEqual([
    '鎖が軋む',
    '鎖が軋む',
    '鎖が軋む',
    '前庭の鐘',
    '格子の小鐘',
  ])
  expect(g.noises[4]!.tick - g.noises[3]!.tick).toBe(240)
  act(g, bell, 1)
  const loaded = parse(JSON.stringify(g))
  loaded.time = 18.75 * 3600 + 86400 - 0.8
  run(loaded, 1366)
  expect(loaded.noises).toEqual(g.noises)
})

test('穂の再生、畑の水、漁の餌と一回分の収穫を再読込後も維持', () => {
  const g = village()
  const harvest = actions(g, prop(g, 'grain', '穂'))[0]!
  harvest.start()
  harvest.start()
  expect(held(g, 'grain')).toBe(1)
  const field = prop(g, 'field', '畑')
  act(g, field)
  act(g, field)
  expect(field.stage).toBe(1)
  g.player.items.push({ ...stack('water', 'flask'), water: 1 })
  act(g, field)
  expect(field.stage).toBe(2)
  g.time += 172800
  act(g, field)
  expect(held(g, 'grain')).toBe(4)
  const fish = prop(g, 'fish', '魚籠')
  act(g, fish)
  expect(held(g, 'grain')).toBe(3)
  g.time += 86400
  const loaded = parse(JSON.stringify(g))
  const collect = actions(loaded, loaded.props[2]!)[0]!
  collect.start()
  collect.start()
  expect(held(loaded, 'fish')).toBe(2)
  expect(loaded.props[2]!.ready).toBeUndefined()
})

test('巻き上げ機の上下の箱は一回の輸送につき一度だけ所有先を移す', () => {
  const g = village()
  const top = prop(g, 'facility', '巻き上げ場')
  const bottom = prop(g, 'facility', '巻き上げ場')
  bottom.floor = -1
  top.items = [stack('heavy', 'log')]
  top.stage = 1
  act(g, top)
  run(g, 374)
  expect(bottom.items).toHaveLength(0)
  const restored = parse(JSON.stringify(g))
  run(restored, 2)
  expect(restored.props[1]!.items).toEqual(top.items)
  expect(restored.props[0]!.items).toEqual([])
})

test('製材の中断、再開と遠隔での完成。板3枚を手に取れる二束に分ける', () => {
  const g = village()
  const saw = prop(g, 'facility', '製材台')
  act(g, saw)
  run(g, 119)
  advanceItems(g, true)
  expect(saw.stage).toBeUndefined()
  for (let i = 0; i < 2; i++) {
    act(g, saw)
    run(g, 120)
  }
  g.player.items.push({ ...stack('log', 'log'), slot: 'hand' })
  act(g, saw)
  expect(held(g, 'log')).toBe(0)
  g.time += 600
  const collect = actions(g, saw)[0]!
  collect.start()
  collect.start()
  expect(g.props).toHaveLength(2)
  expect(g.props[1]!.items.map((s) => s.count)).toEqual([2, 1])
})

test('朝の交換は一度だけ。足元の板と持ち板を合わせ、危険時に取り消す', () => {
  const g = village()
  const tr = actor(g, 'ベルタ')
  const boards = prop(g, 'bag', '荷')
  boards.items = [stack('plank1', 'plank')]
  g.player.items.push({ ...stack('plank2', 'plank', 2), slot: 'hand' })
  const trade = actions(g, tr)[1]!
  expect(trade.name).toContain('うち足元1')
  expect(trade.name).toContain('交換後 3.90 kg')
  const enemy = actor(g, '歩く死者')
  trade.start()
  expect(held(g, 'plank')).toBe(2)
  enemy.hp = 0
  trade.start()
  expect(held(g, 'wheel')).toBe(1)
  expect(held(g, 'plank')).toBe(0)
  expect(boards.items).toHaveLength(0)
  expect(g.props).not.toContain(boards)
  expect(actions(g, tr)[1]!.name).toContain('朝')
  g.time = 86400 + 21600
  expect(actions(g, tr)[1]!.name).toContain('交換')
})

test('兎の解体と再生、発光オブジェクトは同じ霧夜に繰り返し現れない', () => {
  const g = village()
  const hare = actor(g, '兎')
  hare.hp = 0
  g.player.items.push(stack('knife', 'knife'))
  act(g, hare)
  run(g, 180)
  expect(held(g, 'raw')).toBe(2)
  expect(actions(g, hare)).toEqual([])
  g.time += 36 * 3600
  run(g, 1)
  expect(hare.hp).toBe(0)
  g.player.x += 40
  g.player.guard = true
  run(g, 1)
  expect(hare.hp).toBe(0)
  g.player.guard = false
  run(g, 1)
  expect(hare.hp).toBe(12)
  const light = actor(g, '鬼火')
  g.time = 86400 + 19 * 3600
  g.weather = '霧'
  for (let i = 0; i < 3; i++) {
    g.player.x = light.x
    run(g, 1)
  }
  expect(light.moving).toBe(false)
  run(g, 30)
  expect(light.wispStep).toBe(3)
})

test('実地図の城門と地下倉、点検廊の鎖と水門を開通する', () => {
  const g = Object.assign(village(), generate(42))
  for (const [name, ticks] of [
    ['城門', 180],
    ['地下倉の横木', 90],
    ['点検廊の鎖', 1],
    ['堤ハンドル', 240],
  ] as const) {
    const p = g.props.find((b) => b.kind === 'facility' && b.name === name)!
    Object.assign(g.player, pos(p))
    act(g, p)
    run(g, ticks)
    expect(p.open, name).toBe(true)
  }
  expect(
    parse(JSON.stringify(g)).props.filter((p) => p.kind === 'facility' && p.open).length,
  ).toBeGreaterThanOrEqual(4)
})

// 長期検証だけを必要時に追加し、日常の試験は同じ更新関数を短時間で確認する。
if (process.env.ROAD_MONTH === '1')
  test('30日の生活と死亡後の再建を1 tickずつ進める', async () => {
    const { month } = await import('./month')
    month()
  }, 600000)
test('屋根の陰では種を消費せず、播いた後で屋根をかけても雨が当たらない', () => {
  const g = village()
  const b = prop(g, 'field', '畑')
  const roof = prop(g, 'roof', '屋根')
  g.player.items.push(stack('seed', 'grain'))
  act(g, b)
  expect(g.notice).toContain('日が当たらない')
  expect(held(g, 'grain')).toBe(1)
  roof.hp = 0
  act(g, b)
  expect(b.stage).toBe(1)
  roof.hp = 1
  for (let i = 0; i < 80 && g.weather !== '雨'; i++) {
    g.time = (16 + i * 6) * 3600 - 0.8
    run(g, 1)
  }
  expect(g.weather).toBe('雨')
  expect(b.stage).toBe(1)
  roof.hp = 0
  g.time -= 0.8
  run(g, 1)
  expect(b.stage).toBe(2)
})
test('解体を翌日に回した兎の再生は解体から36時間後、巣と死体の双方が遠い時だけ', () => {
  const g = village()
  const a = actor(g, '兎')
  a.hp = 0
  run(g, 1)
  g.time += 86400
  g.player.items.push(stack('knife', 'knife'))
  act(g, a)
  run(g, 180)
  expect(a.harvestedAt).toBeDefined()
  g.player.x += 50
  g.time += 35 * 3600
  run(g, 1)
  expect(a.hp).toBe(0)
  g.time += 3600
  run(g, 1)
  expect(a.hp).toBe(12)
})

for (const [name, item, price] of [
  ['マティス', 'bread', '1.70'],
  ['ヨースト', 'cooked', '1.20'],
] as const)
  test(name + '　食品が傷むと足元から払うため、同じ重量のまま確定しない', () => {
    const g = village()
    const tr = actor(g, name)
    const food = stack('food', item)
    food.expires = [g.time + 1]
    g.player.items.push(food)
    const floor = prop(g, 'bag', '置いた荷')
    floor.items = [stack('drop', item)]
    const before = structuredClone(g)
    const stale = actions(g, tr)[1]!
    expect(stale.name).toContain('交換後 ' + price + ' kg')
    expect(g).toEqual(before)
    g.time++
    stale.start()
    expect(g.notice).toContain('様子が変わった')
    expect(g.player.items).toEqual(before.player.items)
    expect(tr.traded).toBeUndefined()
    expect(floor.items).toHaveLength(1)
    const current = actions(g, tr)[1]!
    const expected = item === 'bread' ? '2.00 kg' : '1.55 kg'
    expect(current.name).toContain('交換後 ' + expected)
    expect(current.name).toContain('足元')
    current.start()
    const restored = parse(JSON.stringify(g))
    expect(restored.props).toHaveLength(0)
    expect(restored.actors[0]!.traded).toBe(0)
    expect(restored.notice).toContain(expected)
    expect((mass(restored.player.items) / 1000).toFixed(2) + ' kg').toBe(expected)
    expect(restored.player.items.find((i) => i.id === food.id)).toEqual(food)
  })
test('手近な木箱や荷台から勝手に払わず、袋の空きや所有者が変わったときに持ち直す', () => {
  const g = village()
  const owner = actor(g, 'マティス')
  const box = prop(g, 'crate', '木箱')
  box.x++
  box.items = [stack('meal', 'bread')]
  const cart = prop(g, 'cart', '荷車')
  cart.x--
  cart.items = [stack('cart-bread', 'bread')]
  const offer = () => actions(g, owner)[1]!
  expect(offer().name).toContain('パンがあと1必要')
  transfer(g, 'meal', box)
  const ready = offer()
  transfer(g, 'meal', null)
  ready.start()
  expect(owner.traded).toBeUndefined()
  expect(cart.items).toHaveLength(1)
  const ground = g.props.find((b) => b.kind === 'bag')!
  for (let i = 0; i < 8; i++) g.player.items.push(stack('pot-' + i, 'pot'))
  const full = offer()
  expect(full.name).toContain('袋に空きがない')
  full.start()
  expect(owner.traded).toBeUndefined()
  expect(ground.items).toHaveLength(1)
  transfer(g, 'pot-0', box)
  const available = offer()
  owner.hp = 0
  available.start()
  expect(ground.items).toHaveLength(1)
  expect(held(g, 'rope')).toBe(0)
})

test('丸太8本を上下で往復し、釘1本の上限超過と読込前の箱を区別する', () => {
  const g = village()
  const top = prop(g, 'facility', '巻き上げ場')
  top.stage = 1
  // 同名の施設外の箱は相手にならない。建築物が増えたら設備を拾い直す。
  prop(g, 'crate', top.name).floor = -1
  expect(actions(g, top)[0]!.name).toBe('向こうの箱がない')
  const lower = prop(g, 'facility', top.name)
  lower.floor = -1
  expect(actions(g, top)[0]!).toMatchObject({ disabled: true, detail: '箱が空だ' })
  const logs = Array.from({ length: 8 }, (_, i) => stack('timber-' + i, 'log'))
  top.items = [...logs]
  const full = actions(g, top)[0]!
  expect(full.name).toContain('40 / 40 kg')
  top.items.push(stack('extra-nail', 'nail'))
  const heavy = actions(g, top)[0]!
  expect(heavy.disabled).toBe(true)
  expect(heavy.detail).toContain('40.02 kg')
  expect(heavy.detail).toContain('0.02 kg超える')
  heavy.start()
  full.start()
  expect(top.ready).toBeUndefined()
  transfer(g, 'extra-nail', top)
  expect(mass(top.items)).toBe(40000)
  act(g, top)
  run(g, 374)
  // 同じ個数の新しい配列でも古い設備に到着してはならない。
  g.props = parse(JSON.stringify(g)).props
  run(g, 1)
  const up = g.props[0]!,
    down = g.props[2]!
  expect(up.items).toEqual([])
  expect(down.items).toEqual(logs)
  expect(lower.items).toEqual([])
  expect(top.items).toEqual(logs)
  g.player.floor = -1
  act(g, down)
  transfer(g, logs[0]!.id, down)
  expect(down.items).toEqual(logs)
  expect(actions(g, up)[0]!.name).toContain('運搬中')
  run(g, 374)
  expect(up.items).toEqual([])
  run(g, 1)
  expect(up.items).toEqual(logs)
  expect(down.items).toEqual([])
  expect(parse(JSON.stringify(g)).props).toEqual(g.props)
})
