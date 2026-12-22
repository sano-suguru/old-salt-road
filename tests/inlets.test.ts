import { expect, test } from 'vitest'
import { fight } from '../src/game/combat'
import { stack } from '../src/game/items'
import { distance, pos, sound, type Game, type Land, type Prop } from '../src/game/model'
import { start, step } from '../src/game/simulation'
import { transport } from '../src/game/transport'
import { addProp } from '../src/world/space'
import { advanceVillage } from '../src/game/village'
import { parse } from '../src/save/store'
import { audibility } from '../src/world/acoustics'
import { checkInlets, inlets } from '../src/world/inlets'
import { generate } from '../src/world/land'
import { at, water } from '../src/world/terrain'

const full = generate(518)
function shore() {
  return structuredClone({
    ...full,
    props: full.props.filter((p) => p.floor === 0 && p.x >= 2487 && p.x < 2571 && p.y >= 1569),
    actors: full.actors.filter((a) => ['水馬', '渡守の馬', '溺死者', '鬼火'].includes(a.name)),
  })
}
function night() {
  const g = start(shore(), 518, '従士')
  g.player.items = []
  Object.assign(g.player, at(2504.5, 1607))
  g.time = 72000
  return g
}
const horse = (g: Land) => g.actors.find((a) => a.name === '水馬')!
const hands = (g: Land) => g.actors.filter((a) => a.name === '溺死者' && a.search)
const light = (g: Land) => g.actors.find((a) => a.name === '鬼火')!
function ticks(g: Game, n: number) {
  for (let i = 0; i < n; i++) {
    g.tick++
    fight(g, { aim: at(2500, 1613), attack: false, guard: false, push: false })
  }
}

test('水門前の鈴が届く浅瀬。旧版と舟の航路を変えず、堤の封鎖を検出する', () => {
  expect(water(2500, 1610, 0, 3)).toBeUndefined()
  expect(water(2500, 1610, 0, 4)).toBe('ford')
  for (let x = 2488; x <= 2570; x += 1) {
    expect(water(x, 1607, 0, 4)).toBeUndefined()
    expect(water(x, 1618, 0, 4)).toBe('canal')
  }
  const g = night()
  g.tick = 240
  advanceVillage(g)
  const bell = g.noises.find((n) => n.name === '馬の鈴')!
  expect(audibility(g, horse(g), bell)).toBeGreaterThan(0)
  expect(audibility(g, g.player, bell)).toBeGreaterThan(0)
  checkInlets(g)
  g.props.push({ ...g.props.find((p) => p.name === '白布の杭')!, id: 'test', x: 2510, y: 1607 })
  expect(() => checkInlets(g)).toThrow(/堤/)
})

function base() {
  const g = shore()
  g.props = g.props.filter((p) => !p.id.startsWith('F-bank-'))
  g.repairs = []
  return g
}

test('流れと個別の候補。列挙順で変わらず、塞がった一頭の岸だけを組み直す', () => {
  const homes = new Set<number>()
  for (let seed = 0; seed < 20; seed++) {
    const a = base(),
      b = base()
    b.actors = b.actors.toReversed()
    inlets(a, seed)
    inlets(b, seed)
    checkInlets(a)
    expect(a.actors).toEqual(b.actors.toReversed())
    homes.add(horse(a).x)
  }
  expect(homes.size).toBe(3)
  const c = base()
  c.props.push({
    ...full.props.find((p) => p.name === '白布の杭')!,
    id: 'test',
    ...pos(horse(full)),
  })
  inlets(c, 518)
  expect(horse(c).home).not.toEqual(horse(full).home)
  expect(light(c).home).toEqual(light(full).home)
  expect(c.repairs).toHaveLength(1)
  checkInlets(c)
})

test('水を打つ棒と投石がそれぞれの入り江の縄を起こす。鈴と乾いた石は無視する', () => {
  const g = night()
  Object.assign(g.player, at(2500, 1608.3))
  sound(g, at(2500, 1611), '石が砕ける', 12)
  sound(g, at(2500, 1611), '馬の鈴', 12)
  ticks(g, 6)
  expect(hands(g)).toHaveLength(0)
  g.player.items = [{ ...stack('pole', 'staff'), slot: 'hand' }]
  fight(g, { aim: at(2500, 1613), attack: true, guard: false, push: false })
  ticks(g, 20)
  expect(g.noises.filter((n) => n.name === '棒で水を打つ')).toHaveLength(1)
  expect(hands(g)).toHaveLength(1)
  expect(hands(g)[0]!.x).toBeLessThan(2501)
  const h = night()
  Object.assign(h.player, at(2520, 1605))
  h.player.items = [{ ...stack('s', 'sling'), slot: 'hand' }, stack('ammo', 'stone')]
  fight(h, { aim: at(2520, 1611), attack: true, guard: true, push: false })
  ticks(h, 20)
  expect(h.noises.filter((n) => n.name === '石の着水音')).toHaveLength(1)
  expect(hands(h)).toHaveLength(1)
  expect(hands(h)[0]!.x).toBeGreaterThan(2515)
})

test('水馬の噛みつきを横にかわす。休みの後に浅瀬へ飛び込み、近い縄だけが浮く', () => {
  const g = night(),
    a = horse(g)
  ticks(g, 70)
  expect(distance(a, a.work!)).toBeLessThan(0.15)
  Object.assign(g.player, at(2502, 1608.4))
  for (let i = 0; i < 6 && !a.windup; i++) ticks(g, 1)
  expect(a.windup).toBe(33)
  g.player.x -= 2.4
  ticks(g, 33)
  expect(g.player.hp).toBe(100)
  expect(a.cooldown).toBe(90)
  ticks(g, 90)
  expect(hands(g)).toHaveLength(0)
  ticks(g, 45)
  expect(g.noises.filter((n) => n.name === '着水音')).toHaveLength(1)
  expect(hands(g)).toHaveLength(1)
  expect(distance(a, a.home)).toBeLessThan(0.15)
})

test('霧夜に徒歩で三回だけ動く灯り。保存と朝をまたぎ、次の晩に初期位置に戻る', () => {
  let g = start(structuredClone(full), 518, '従士')
  g.weather = '霧'
  g.time = 72000
  const approach = () => Object.assign(g.player, at(light(g).x, 1612.75))
  approach()
  advanceVillage(g)
  expect(light(g).wispStep).toBe(1)
  g = parse(JSON.stringify(g))
  expect(light(g).x).toBe(light(g).home.x + 5)
  for (let i = 2; i <= 3; i++) {
    approach()
    advanceVillage(g)
    expect(light(g).wispStep).toBe(i)
  }
  advanceVillage(g)
  expect(light(g).moving).toBe(false)
  g.time = 86400 + 25200
  advanceVillage(g)
  expect(light(g).moving).toBe(false)
  g.time = 86400 + 72000
  advanceVillage(g)
  expect(light(g).moving).toBe(true)
  expect(light(g).wispStep).toBe(0)
})

test('浅瀬での連続攻撃は二秒間引けない。舟に乗った相手は噛まず、舟の耐久も変わらない', () => {
  const g = night(),
    p = g.player
  Object.assign(p, at(2500, 1612))
  const a = horse(g)
  const b = g.actors.find((actor) => actor.name === '溺死者' && actor.x < 2505)!
  function ready(attacker: typeof a, x: number, y: number) {
    Object.assign(attacker, at(x, y), {
      home: at(x, y),
      angle: Math.atan2(p.y - y, p.x - x),
      windup: 1,
      cooldown: 0,
      combat: { victim: p.id },
    })
  }
  ready(a, 2500, 1613.2)
  ticks(g, 1)
  expect(p.hp).toBe(84)
  expect(p.wet).toBe(40)
  expect(p.y).toBeGreaterThan(1612)
  expect(p.combat!.pullUntil).toBe(g.tick + 60)
  const before = pos(p)
  ready(b, 2499, p.y)
  ticks(g, 1)
  expect(p.hp).toBe(74)
  expect(pos(p)).toEqual(before)
  expect(p.combat!.pullUntil).toBe(g.tick + 59)
  const boat = g.props.find((prop) => prop.kind === 'boat')!
  const hp = boat.hp
  p.ride = boat.id
  Object.assign(p, pos(boat))
  ready(a, p.x, 1613.7)
  ready(b, p.x + 0.2, 1613.7)
  ticks(g, 1)
  expect(p.hp).toBe(74)
  expect(boat.hp).toBe(hp)
})

test('手が上がった浅瀬の水馬は噛みつかず、葦へ退く', () => {
  const g = night(),
    a = horse(g)
  ticks(g, 70)
  sound(g, at(2502, 1611), '水音', 8)
  ticks(g, 8)
  expect(hands(g)).toHaveLength(1)
  Object.assign(g.player, at(2502, 1608.6))
  ticks(g, 60)
  expect(g.player.hp).toBe(100)
  expect(a.windup ?? 0).toBe(0)
  expect(distance(a, a.home)).toBeLessThan(0.15)
})

test('浅瀬から出た溺死者は歩く死者と同じ損傷を与え、引き戻さない', () => {
  const g = night()
  const startAt = pos(g.player)
  const a = g.actors.find((actor) => actor.name === '溺死者')!
  Object.assign(a, startAt, {
    x: startAt.x - 0.8,
    angle: 0,
    windup: 1,
    combat: { victim: g.player.id },
  })
  expect(water(a.x, a.y, g.template, g.generatorVersion)).not.toBe('ford')
  ticks(g, 1)
  expect(g.player.hp).toBe(84)
  expect(pos(g.player)).toEqual(startAt)
  expect(g.player.combat?.pullUntil).toBeUndefined()
})

function parkCart(g: Game) {
  const cart = {
    ...full.props.find((b) => b.kind === 'cart')!,
    ...at(g.player.x, g.player.y - 1.25),
    hp: 60,
    stage: 1,
    items: [stack('cart-load', 'plank')],
  }
  addProp(g, cart)
  return cart
}
function gripCart(g: Game, cart: Prop) {
  transport(g, cart)
    .find((a) => a.name === '荷車を握る')!
    .start()
  expect(g.player.ride).toBe(cart.id)
}
function cartStep(g: Game, y = 0) {
  step(g, { x: 0, y, run: false, aim: horse(g), attack: false, guard: false, push: false })
}

test('08F・10B　荷車を後ろに引いて近づくと水馬が噛む。手を放しても荷台は堤に残る', () => {
  const g = night()
  Object.assign(g.player, at(2502, 1607.5))
  const cart = parkCart(g)
  gripCart(g, cart)
  for (let i = 0; i < 70; i++) cartStep(g)
  const a = horse(g)
  expect(a.windup).toBeFalsy()
  for (let i = 0; i < 20 && !a.windup; i++) cartStep(g, 1)
  expect(a.windup).toBe(33)
  const before = pos(g.player)
  const parked = structuredClone(cart)
  for (let i = 0; i < 32; i++) cartStep(g)
  expect(g.player.ride).toBe(cart.id)
  expect(g.player.hp).toBe(100)
  for (const run of [g, parse(JSON.stringify(g))]) {
    cartStep(run)
    const p = run.player
    expect(p.hp).toBe(84)
    expect(p.wet).toBe(40)
    expect(p.ride).toBeUndefined()
    expect(p.y).toBeGreaterThan(before.y)
    expect(distance(p, before)).toBeLessThanOrEqual(1.20001)
    expect(p.combat?.pullUntil).toBe(run.tick + 60)
    const pulled = pos(p)
    cartStep(run)
    expect(pos(p)).toEqual(pulled)
    expect(run.props.find((b) => b.id === cart.id)).toEqual(parked)
  }
})

test('08C・10B　堤で溺死者の構えを見てから荷車を握っても打撃は届く。陸では引き離されない', () => {
  const g = night()
  g.time = 50400
  const cart = parkCart(g)
  const a = g.actors.find((b) => b.name === '溺死者' && b.x < 2505)!
  Object.assign(a, at(2504.5, 1608))
  for (let i = 0; i < 15 && !a.windup; i++) cartStep(g)
  expect(a.windup).toBe(17)
  gripCart(g, cart)
  const before = pos(g.player)
  for (let i = 0; i < 17; i++) cartStep(g)
  expect(g.player.hp).toBe(84)
  expect(g.player.ride).toBe(cart.id)
  expect(pos(g.player)).toEqual(before)
})
