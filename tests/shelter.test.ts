import { expect, test } from 'vitest'
import { valley518 } from './valleyFixture'
import { pos, distance, type Actor, type Game } from '../src/game/model'
import { step, start, respawn } from '../src/game/simulation'
import { canTrade } from '../src/game/village'
import { lodging } from '../src/world/shelter'
import { at } from '../src/world/terrain'
import { addProp, blocked, barrier } from '../src/world/space'
import { choices, reach } from '../src/ui/interact'
import { atRisk } from '../src/ui/neighbors'
import { recipes, stack, transfer, work } from '../src/game/items'
import { parse } from '../src/save/check'
import { breakPart } from '../src/game/strikes'

const full = valley518()
function home(id: string, archer = false) {
  const house = lodging.find(([key]) => key === id)?.[1] ?? id
  const g = start(
    structuredClone({
      ...full,
      actors: full.actors.filter((a) => a.id === id),
      props: full.props.filter((b) => b.house === house),
    }),
    518,
    archer ? '弓兵' : '従士',
  )
  return g
}
function wait(g: Game, n: number) {
  const idle = {
    x: 0,
    y: 0,
    run: false,
    attack: false,
    push: false,
    guard: false,
    aim: pos(g.player),
  }
  for (let i = 0; i < n; i++) step(g, idle)
}
for (const [id, house] of lodging)
  test('11A ' + house + ' 作業場、内室の施錠、窓越しの会話と朝の仕事', () => {
    const g = home(id)
    const person = g.actors[0]!
    const side = Math.sign(person.home.x - person.work!.x)
    const window = g.props.find(
      (b) => b.kind === 'window' && Math.sign(b.x - person.work!.x) === side,
    )!
    Object.assign(g.player, at(window.x + side * 0.55, window.y))
    expect(blocked(g, g.player)).toBe(false)
    g.time = 18 * 3600
    const before = pos(person)
    wait(g, 1)
    expect(distance(person, before)).toBeCloseTo(0.06)
    wait(g, 179)
    expect(distance(person, person.home)).toBeLessThan(0.1)
    const inside = g.props.find((b) => b.id === id + '-door')!
    expect(inside.open).toBe(false)
    expect(inside.barred).toBe(true)
    expect(barrier(g, g.player, person)).toBe(window)
    expect(reach(g)[0]).toBe(person)
    expect(canTrade(g, person)).toBe(true)
    choices(g, person, () => {})[0]!.start()
    expect(g.notice).toContain(person.name + '「')
    window.barred = true
    expect(reach(g)).not.toContain(person)
    const restored = parse(JSON.stringify(g))
    restored.time = 86400 + 21600
    wait(restored, 180)
    const resident = restored.actors[0]!
    expect(distance(resident, resident.work!)).toBeLessThan(0.1)
    expect(restored.props.filter((b) => b.kind === 'door' && b.hp && b.open)).toHaveLength(0)
  })
test('11A 交換の提示中に敵が近づくと交換せず逃げる。敵が離れて10秒後に仕事へ向かう', () => {
  const g = home('F-resident')
  const owner = g.actors[0]!
  Object.assign(g.player, at(owner.x + 1, owner.y))
  const trade = choices(g, owner, () => {}).find((v) => v.name.includes('交換'))!
  expect(canTrade(g, owner)).toBe(true)
  const threat: Actor = {
    ...pos(owner),
    x: owner.x - 4,
    id: 'stranger',
    name: '歩く死者',
    hp: 30,
    items: [],
    home: pos(owner),
    angle: 0,
    stun: 500,
  }
  g.actors.push(threat)
  expect(canTrade(g, owner)).toBe(false)
  trade.start()
  expect(g.player.items.some((s) => s.item === 'bread')).toBe(true)
  expect(owner.traded).toBeUndefined()
  wait(g, 180)
  expect(distance(owner, owner.home)).toBeLessThan(0.1)
  threat.hp = 0
  wait(g, 299)
  expect(owner.moving).toBe(false)
  wait(g, 1)
  expect(owner.moving).toBe(true)
})
for (const archer of [false, true])
  test(
    '11A ' + (archer ? '弓' : '片手剣') + 'の先に住民の警告。誤って傷つけるとその日の交換を断る',
    () => {
      const g = home('F-resident', archer)
      const owner = g.actors[0]!
      Object.assign(g.player, at(owner.x - 1, owner.y))
      const input = {
        x: 0,
        y: 0,
        run: false,
        attack: false,
        push: false,
        guard: archer,
        aim: pos(owner),
      }
      for (let i = 0; i < 24; i++) step(g, input)
      expect(atRisk(g, input.aim)).toBe(owner)
      step(g, { ...input, attack: true })
      wait(g, 30)
      expect(owner.hp).toBeLessThan(60)
      expect(owner.offended).toBe(0)
      expect(choices(g, owner, () => {}).some((o) => o.name.includes('今日は'))).toBe(true)
    },
  )
test('10・24補 火打ち道具を途中で手放すと薪を消費せず中断。炉へ固定して死亡・読込後も使える', () => {
  const g = home('D-h2')
  const oven = g.props.find((b) => b.kind === 'hearth')!
  Object.assign(
    g.player,
    at(oven.x - Math.sign(oven.x - g.houses.find((h) => h.id === oven.house)!.x), oven.y),
  )
  const light = (world: Game) =>
    recipes(
      world,
      world.props.find((b) => b.id === oven.id),
    )
      .find((o) => o.name.startsWith('炉に火'))!
      .start()
  g.player.items.push(stack('fuel', 'wood'))
  light(g)
  wait(g, 119)
  expect(work(g)?.left).toBe(1)
  transfer(g, 'start-flint', null)
  wait(g, 1)
  expect(oven.fuel).toBeUndefined()
  expect(g.player.items.some((s) => s.item === 'wood')).toBe(true)
  light(g)
  expect(work(g)).toBeUndefined()
  transfer(g, 'start-flint', g.props.at(-1)!)
  recipes(g, oven)
    .find((o) => o.name.includes('炉に固定'))!
    .start()
  transfer(g, 'start-flint', oven)
  expect(oven.items[0]?.id).toBe('start-flint')
  Object.assign(g.player, { bleeding: true, hp: 1, bleedTicks: 89 })
  wait(g, 1)
  respawn(g, '弓兵')
  const loaded = parse(JSON.stringify(g))
  expect(loaded.player.items.map((s) => s.item)).toEqual(['rough', 'bag'])
  const bag = loaded.props.find((b) => b.name === '死亡袋')!
  Object.assign(loaded.player, pos(bag))
  transfer(loaded, 'fuel', bag)
  light(loaded)
  wait(loaded, 120)
  expect(loaded.props.find((b) => b.id === oven.id)!.fuel).toBeGreaterThan(loaded.time + 7199)
  expect(loaded.player.items.some((s) => s.item === 'wood')).toBe(false)
})
test('24補 再出発用に6地域で各一つの炉に備え付け、町では舟着き場の倉庫', () => {
  const ovens = full.props.filter(
    (b) => b.kind === 'hearth' && b.items.some((s) => s.item === 'flint'),
  )
  expect(ovens).toHaveLength(6)
  expect(ovens.map((b) => b.house ?? '').toSorted((a, b) => a.localeCompare(b))).toEqual([
    'A-h0',
    'B-h0',
    'C-h0',
    'D-h0',
    'E-h2',
    'F-h0',
  ])
})

test('11A 住民を失っても三つの作業場と水際で手掛かりが読める', () => {
  const g = start(structuredClone({ ...full, actors: [] }), 518, '従士')
  for (const id of [...lodging.map(([key]) => key + '-note'), 'F-water-note']) {
    const note = g.props.find((b) => b.id === id)!
    Object.assign(g.player, at(note.x, note.y - 0.7))
    expect(blocked(g, g.player)).toBe(false)
    expect(reach(g)).toContain(note)
    choices(g, note, () => {})[0]!.start()
    expect(g.notice).toBe(note.name)
  }
})

// 破壊した板戸から板1を回収。足元から残りを払い、新しい戸を据える。
function rebuild(id: string) {
  const g = home(id)
  const owner = g.actors[0]!
  const side = Math.sign(owner.home.x - owner.work!.x)
  const door = g.props.find((b) => b.id === id + '-door')!
  const p = g.player
  Object.assign(p, at(door.x - side * 0.9, door.y))
  expect(blocked(g, p)).toBe(false)
  breakPart(g, door, door.hp)
  p.items = [{ ...stack('tool', 'mallet'), slot: 'hand' }]
  addProp(g, {
    ...pos(p),
    items: [stack('extra', 'plank'), stack('nails', 'nail', 2)],
    id: 'supply',
    kind: 'bag',
    name: '置いた荷',
    hp: 1,
    w: 0.35,
    h: 0.35,
  })
  expect(reach(g)).toContain(door)
  choices(g, door, () => {})
    .find((a) => a.name.includes('板戸を新設'))!
    .start()
  expect(work(g)?.total, g.notice).toBe(120)
  wait(g, 120)
  expect(door.hp, g.notice).toBe(40)
  expect(door.id).not.toBe(id + '-door')
  expect(g.props.some((b) => b.kind === 'bag')).toBe(false)
  const world = parse(JSON.stringify(g))
  return { world, owner: world.actors[0]!, door: world.props.find((b) => b.id === door.id)!, side }
}
for (const [id, house] of lodging)
  test('11A・11B ' + house + ' 新設した内室の戸も、夜に施錠し翌朝自分で開けて仕事に出る', () => {
    const { world: g, owner, door, side } = rebuild(id)
    const window = g.props.find(
      (b) => b.kind === 'window' && Math.sign(b.x - owner.work!.x) === side,
    )!
    Object.assign(g.player, at(window.x + side * 0.55, window.y))
    g.time = 18 * 3600
    wait(g, 180)
    expect(distance(owner, owner.home)).toBeLessThan(0.1)
    expect(door).toMatchObject({ open: false, barred: true })
    expect(canTrade(g, owner)).toBe(true)
    g.time = 86400 + 21600
    wait(g, 180)
    expect(distance(owner, owner.work!)).toBeLessThan(0.1)
    expect(door).toMatchObject({ open: false, barred: true })
  })
test('11A　遠方でも施錠し、主人公が内室と戸口を出るまで閉めない', () => {
  const { world: g, owner, door, side } = rebuild('F-resident')
  Object.assign(g.player, g.spawn)
  g.time = 18 * 3600
  wait(g, 1)
  expect(pos(owner)).toEqual(owner.home)
  expect(door).toMatchObject({ open: false, barred: true })
  g.time = 86400 + 21600
  Object.assign(g.player, at(door.x + side * 0.64, door.y))
  wait(g, 180)
  expect(door).toMatchObject({ open: true, barred: false })
  Object.assign(g.player, pos(door))
  wait(g, 15)
  expect(door.open).toBe(true)
  g.player.x -= side * 0.8
  wait(g, 15)
  expect(door).toMatchObject({ open: false, barred: true })
})
test('11A　補強した新しい戸は住民にも開かず、死んだ住民は施錠しない', () => {
  const { world: g, owner, door } = rebuild('A-resident')
  Object.assign(door, { barred: true, reinforced: true, hp: 64 })
  g.time = 18 * 3600
  wait(g, 180)
  expect(distance(owner, owner.home)).toBeGreaterThan(1)
  expect(door).toMatchObject({ open: false, barred: true, hp: 64 })
  owner.hp = 0
  Object.assign(door, { barred: false, reinforced: false, open: true, hp: 40 })
  wait(g, 30)
  expect(door.open).toBe(true)
})
