import { expect, test } from 'vitest'
import { valley518 } from './sharedValley'
import { start, step } from './journey'
import { actions, mayRecord, takeRecord } from '../src/game/life'
import { choices } from '../src/ui/interact'
import { alive, folk, husbandId, isResident, motherId, person, type Folk } from '../src/game/folk'
import { guarded, houseOf, tonight } from '../src/game/perils'
import { stack } from '../src/game/catalog'
import { addProp } from '../src/world/space'
import { at } from '../src/world/terrain'
import { distance, pos, type Actor, type Game } from '../src/game/model'
import { parse } from '../src/save/check'

const land = valley518()
const scene = () => start(structuredClone(land), 518, '従士')
function wait(g: Game, n = 1) {
  for (let i = 0; i < n; i++)
    step(g, {
      x: 0,
      y: 0,
      run: false,
      attack: false,
      push: false,
      guard: false,
      aim: g.player,
    })
}
const find = (g: Game, name: Folk) => person(g, name)!
function dwelling(g: Game, a: Actor) {
  if (!isResident(a)) throw Error(a.name)
  return houseOf(g, a)!
}
function light(g: Game, a: Actor, hours = 14) {
  const h = dwelling(g, a)
  addProp(g, {
    ...pos(h),
    id: 'ward-' + h.id,
    kind: 'candle',
    name: '弔いの灯',
    w: 0.2,
    h: 0.2,
    hp: 1,
    stage: 1,
    fuel: g.time + hours * 3600,
    items: [],
  })
}
// 夜更けの判定と夜明け前の結果だけを、時刻を送って確かめる。
function pass(g: Game, night: number) {
  for (const hour of [23, 27.5]) {
    g.time = (night * 24 + hour) * 3600
    g.tick -= g.tick % 30
    wait(g, 31)
  }
}
function stay(g: Game, a: Actor) {
  Object.assign(g.player, at(a.x - 0.9, a.y))
}
const talk = (g: Game, a: Actor) => {
  choices(g, a, () => {})[0]!.start()
  return g.notice
}

test('五人は決めた家に一人ずつ住み、それぞれの家族もいる', () => {
  const g = scene()
  for (const name of folk) expect(g.actors.filter((a) => a.name === name)).toHaveLength(1)
  const homes = folk.map((name) => dwelling(g, find(g, name)).id)
  expect(new Set(homes).size).toBe(5)
  const mother = g.actors.find((a) => a.id === motherId)!
  const kin = g.actors.find((a) => a.id === husbandId)!
  expect(mother.hp).toBe(0)
  expect(kin.hp).toBeGreaterThan(0)
  expect(distance(kin, find(g, 'ベルタ').home)).toBeGreaterThan(1.8)
})

test('灯のない晩が続くと危なくなり、その晩に灯があれば無事、なければ失う', () => {
  for (const lit of [true, false]) {
    const g = scene()
    const a = find(g, 'リーゼ')
    a.told = 1
    Object.assign(g.player, at(510, 1700))
    let night = 0
    while (!tonight(g).some((b) => b === a)) {
      pass(g, night++)
      g.time = (night * 24 + 15) * 3600
      expect(night).toBeLessThan(8)
      expect(a.hp).toBeGreaterThan(0)
    }
    expect(night).toBeGreaterThanOrEqual(2)
    if (lit) light(g, a, 20)
    const saved = parse(JSON.stringify(g))
    pass(g, night)
    pass(saved, night)
    expect(find(saved, 'リーゼ').hp).toBe(find(g, 'リーゼ').hp)
    expect(alive(g, 'リーゼ')).toBe(lit)
    if (lit) expect(a.strain).toBeUndefined()
    else {
      const door = g.props.find((b) => b.id === 'D-h2-0')!
      expect(door.hp).toBe(0)
      // 弔わないまま次の夜を迎えると、本人と分かる姿で起き上がる。
      g.time = ((night + 1) * 24 + 29) * 3600
      g.tick -= g.tick % 30
      wait(g, 31)
      expect(find(g, 'リーゼ')).toMatchObject({ was: 'リーゼ', risen: true, name: '歩く死者' })
    }
  }
})

test('会っていない住民も、九晩目からは危なくなる', () => {
  const g = scene()
  Object.assign(g.player, at(510, 1700))
  pass(g, 7)
  expect(folk.every((name) => find(g, name).strain === undefined)).toBe(true)
  pass(g, 9)
  expect(folk.every((name) => find(g, name).strain === 1)).toBe(true)
})

test('戻れる記録は、弔いの灯が燃えている部屋の中でだけ残せる', () => {
  const g = scene()
  const a = find(g, 'ヨースト')
  light(g, a)
  const lamp = g.props.find((b) => b.kind === 'candle')!
  const room = dwelling(g, a)
  Object.assign(g.player, at(lamp.x + 0.7, lamp.y))
  const write = () => actions(g, lamp).find((o) => o.name.includes('書き留める'))
  write()!.start()
  expect(takeRecord(g)).toBe(true)
  expect(takeRecord(g)).toBe(false)
  lamp.stage = 0
  expect(write(), '脂の蝋燭').toBeUndefined()
  lamp.stage = 1
  const { fuel } = lamp
  lamp.fuel = g.time
  expect(write(), '燃え尽きた灯').toBeUndefined()
  Object.assign(lamp, { fuel })
  g.player.x = room.x + room.w
  expect(mayRecord(g, lamp), '部屋の外').toBe(false)
})

test('一晩に守れる家は二軒まで。三軒目には弔いの灯をともせない', () => {
  const g = scene()
  light(g, find(g, 'ヨースト'))
  const shelf = g.props.find((b) => b.house === 'D-h2' && b.kind === 'shelf')!
  const h = g.houses.find((b) => b.id === 'D-h2')!
  Object.assign(g.player, at(shelf.x - Math.sign(shelf.x - h.x) * 1.1, shelf.y))
  g.player.items = [stack('ward', 'candle')]
  const lamp = () => actions(g, shelf).find((o) => o.name === '弔いの灯をここにともす')
  expect(lamp()?.disabled).toBeFalsy()
  light(g, find(g, 'マティス'))
  expect(guarded(g, 'D-h2').size).toBe(2)
  expect(lamp()).toMatchObject({ disabled: true })
  // 自分の休む家は数に入らない。
  expect(guarded(g, 'D-h0').size).toBe(2)
})

test('会話は一度目に事情を、その後は日ごとの暮らしを話す。日が経つと話が変わる', () => {
  for (const name of folk) {
    const g = scene()
    const a = find(g, name)
    stay(g, a)
    const heard = new Set<string>()
    for (let i = 0; i < 12; i++) {
      const line = talk(g, a)
      expect(line).toContain(a.name + '「')
      heard.add(line)
    }
    expect(heard.size, name).toBeGreaterThanOrEqual(5)
    const later = parse(JSON.stringify(g))
    later.time += 9 * 86400
    const b = find(later, name)
    Object.assign(b, pos(a))
    const fresh = Array.from({ length: 8 }, () => talk(later, b)).filter((v) => !heard.has(v))
    expect(fresh.length, name + ' 日が経っても話が変わらない').toBeGreaterThan(0)
  }
})

test('リーゼは一日に一度だけ傷を手当てし、ティルは食べ物を分けると歩き方を教える', () => {
  const g = scene()
  const nurse = find(g, 'リーゼ')
  stay(g, nurse)
  const menu = (a: Actor) => choices(g, a, () => {})
  expect(menu(nurse).some((o) => o.name.includes('手当て'))).toBe(false)
  Object.assign(g.player, { bleeding: true, bite: 100, hp: 50 })
  menu(nurse)
    .find((o) => o.name.includes('手当て'))!
    .start()
  wait(g, 241)
  expect(g.player).toMatchObject({ bleeding: false })
  expect(g.player.bite).toBeUndefined()
  expect(g.player.hp).toBeGreaterThan(65)
  g.player.bleeding = true
  expect(menu(nurse).find((o) => o.name.includes('手当て'))).toMatchObject({ disabled: true })
  g.player.bleeding = false

  const boy = find(g, 'ティル')
  Object.assign(boy, pos(boy.work!))
  stay(g, boy)
  g.player.items = [stack('food', 'bread')]
  expect(menu(boy).some((o) => o.name.includes('歩き方'))).toBe(false)
  menu(boy)
    .find((o) => o.name === '食べ物を分ける')!
    .start()
  expect(g.player.items).toHaveLength(0)
  menu(boy)
    .find((o) => o.name.includes('歩き方'))!
    .start()
  wait(g, 301)
  expect(g.player.mimic).toBe(true)
})

test('ティルの母は二日目の夜に起き上がり、灯を与えると眠ったままでいる', () => {
  for (const lit of [true, false]) {
    const g = scene()
    Object.assign(g.player, at(510, 1700))
    const mother = g.actors.find((a) => a.id === motherId)!
    g.time = 28 * 3600
    g.tick -= g.tick % 30
    wait(g, 31)
    expect(mother.hp).toBe(0)
    if (lit) mother.laid = 'candle'
    g.time = 52.9 * 3600
    g.tick -= g.tick % 30
    wait(g, 31)
    expect(mother.hp > 0).toBe(!lit)
    expect(mother.was).toBe('ティルの母')
  }
})
