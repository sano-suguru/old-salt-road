import { savedVillage } from './saveFixture'
import { breakPart } from '../src/game/strikes'
import { actions } from '../src/game/life'
import { reach } from '../src/ui/interact'
import { expect, test } from 'vitest'
import { valley518 } from './valleyFixture'
import { construct } from '../src/game/build'
import { stack, swap, transfer } from '../src/game/items'
import { distance, pos, type Game } from '../src/game/model'
import { door, start, step } from '../src/game/simulation'
import { transport } from '../src/game/transport'
import { advanceVillage } from '../src/game/village'
import { parse } from '../src/save/check'
import { changed, mapVersion } from '../src/world/district'
import { lodging } from '../src/world/shelter'
import { addProp, blocked, cartRadius, gap, inside } from '../src/world/space'

function walk(g: Game, n: number, y = 0) {
  const input = { x: 0, y, run: false, guard: false, push: false, attack: false, aim: g.spawn }
  for (let i = 0; i < n; i++) step(g, input)
}

// 世界全体を使う画面確認とは別に、周囲12 mと本人だけで通勤と開閉を追う。
const full = valley518()
function around(id: string) {
  const owner = full.actors.find((a) => a.id === id)!
  return start(
    structuredClone({
      ...full,
      actors: [owner],
      props: full.props.filter((b) => distance(b, owner) < 12),
    }),
    518,
    '工兵',
  )
}

function town() {
  const g = around('E-resident')
  g.time = 18 * 3600 + 120
  advanceVillage(g)
  const cart = g.props.find((b) => b.kind === 'cart' && b.x > 1000)!
  const gate = g.props.find((b) => b.house === 'E-h0' && b.name === '板戸')!
  Object.assign(g.player, { x: cart.x - 1.25, y: cart.y })
  return { g, cart, gate }
}

test('10B・11A　車大工と主人公が荷車を挟まず、保存後も荷ごと退いてから閉まる', () => {
  const { g, cart, gate } = town()
  Object.assign(cart, { stage: 1, hp: 60 })
  cart.items.push(stack('tools', 'nail', 2))
  transfer(g, 'start-axe', null)
  transport(g, cart)
    .find((o) => o.name.includes('握る'))!
    .start()
  walk(g, 120, -1)
  door(g, gate)
  walk(g, 6, -1)
  expect(gap(cart, gate)).toBeCloseTo(0.62)
  door(g, gate)
  expect(g.notice).toBe('戸口に荷車がある')
  const rev = mapVersion(g, gate)
  walk(g, 60)
  expect(gate.open).toBe(true)
  expect(mapVersion(g, gate)).toBe(rev)
  expect(blocked(g, cart, cartRadius)).toBe(false)
  // 修正前に閉じ込められた保存でも、勝手に開閉せず、手で開けて退ける。
  for (const open of [true, false]) {
    gate.open = open
    const loaded = parse(JSON.stringify(g))
    const panel = loaded.props.find((b) => b.id === gate.id)!
    const pushed = loaded.props.find((b) => b.id === cart.id)!
    expect(panel.open).toBe(open)
    if (!open) door(loaded, panel)
    walk(loaded, 60, 1)
    expect(pushed.y - cart.y).toBeCloseTo(3.3)
    expect(pushed.items).toEqual(cart.items)
    expect(panel.open).toBe(false)
  }
})

test('11A　歩く死者を倒すまで表戸の閉鎖を繰り返さない', () => {
  const { g, gate } = town()
  const stranger = {
    ...pos(gate),
    id: 'stranger',
    name: '歩く死者',
    hp: 30,
    items: [],
    home: pos(gate),
    angle: 0,
  }
  g.actors.push(stranger)
  gate.open = true
  const close = () => {
    for (let i = 0; i < 6; i++) {
      g.tick += 15
      advanceVillage(g)
    }
    return g.noises.filter((n) => n.name === '戸を閉める' && distance(n, gate) < 0.01)
  }
  expect(close()).toHaveLength(0)
  expect(gate.open).toBe(true)
  stranger.hp = 0
  expect(close()).toHaveLength(1)
  expect(gate.open).toBe(false)
})

function furnished(id: string, house: string, side: number) {
  const g = around(id)
  const h = g.houses.find((b) => b.id === house)!
  const a = g.actors.find((b) => b.id === id)!
  const sign = Math.sign(a.work!.y - h.y)
  const at = { x: h.x + side * 0.5, y: h.y + sign * 1.5, floor: 0 }
  Object.assign(g.player, { x: h.x - side * 0.5, y: at.y })
  swap(g)
  addProp(g, {
    kind: 'bag',
    hp: 1,
    items: [stack('boards', 'plank', 2)],
    id: 'pool',
    name: '置いた荷',
    ...pos(g.player),
    w: 0.35,
    h: 0.35,
  })
  construct(g, 'crate', at, 0)
  walk(g, 180)
  expect(g.notice).toBe('木箱を設置した')
  const box = g.props.find((b) => b.kind === 'crate' && distance(b, at) < 0.01)!
  walk(g, 36, -sign)
  g.time = 18 * 3600
  return { g, a, box }
}
for (const [id, house] of lodging) {
  test('11A　' + house + ' 木箱の脇を通り、保存後も施錠して翌朝仕事場へ戻る', () => {
    const { g, a, box } = furnished(id, house, house === 'F-h0' ? -1 : 1)
    for (let t = 0; t < 78; t++) {
      walk(g, 1)
      expect(gap(a, box)).toBeGreaterThanOrEqual(0.3)
    }
    const loaded = parse(JSON.stringify(g))
    const b = loaded.actors.find((p) => p.id === id)!
    walk(loaded, 132)
    expect(distance(b, b.home)).toBeLessThan(0.1)
    expect(loaded.props.find((p) => p.id === id + '-door')).toMatchObject({
      barred: true,
      open: false,
    })
    loaded.time = 86400 + 21600
    walk(loaded, 210)
    expect(distance(b, b.work!)).toBeLessThan(0.1)
  })
}
test('11A　通れない補強戸に向かって足踏みせず、遠方でも通り抜けない', () => {
  const { g, a } = furnished('E-resident', 'E-h0', 1)
  const gate = g.props.find((b) => b.house === 'E-h0' && b.name === '板戸')!
  Object.assign(gate, { reinforced: true, barred: true, open: false })
  changed(g, gate)
  walk(g, 200)
  expect(a.moving).toBe(false)
  Object.assign(g.player, g.spawn)
  walk(g, 1)
  expect(distance(a, a.home)).toBeGreaterThan(1)
  Object.assign(g.player, { x: gate.x - 1, y: gate.y + 1 })
  Object.assign(gate, { reinforced: false, barred: false })
  changed(g, gate)
  walk(g, 210)
  expect(distance(a, a.home)).toBeLessThan(0.1)
})

test('09・11B　窓枠を挟む時だけ寝具を使わず、直前と読込後の帰還先を守る', () => {
  const old = full.props.find((b) => b.house === 'D-h0' && b.kind === 'bed')!
  const g = start(
    structuredClone({
      ...full,
      actors: [],
      props: full.props.filter((b) => b.house === 'A-h3' || b === old),
    }),
    518,
    '工兵',
  )
  const house = g.houses.find((h) => h.id === 'A-h3')!
  const win = g.props.find((b) => b.kind === 'window' && b.house === house.id && b.x < house.x)!
  const at = { x: win.x + 1.5, y: win.y + 0.5, floor: 0 }
  const room = { ...at, x: at.x + 1.1 }
  Object.assign(g.player, room)
  g.player.items.push(stack('thread', 'cloth', 2), stack('straw', 'straw'))
  construct(g, 'bed', at, 0)
  walk(g, 180)
  expect(g.notice).toBe('寝具を設置した')
  const bed = g.props.find((b) => b.kind === 'bed' && distance(b, at) < 0.01)!
  g.player.bed = old.id
  const menu = actions(g, bed)
  const outside = { ...pos(win), x: win.x - 0.45 }
  Object.assign(g.player, outside)
  expect(inside(g, g.player)).toBeUndefined()
  expect(reach(g)).toContain(bed)
  for (const choice of menu) choice.start()
  expect(g.player.rest).toBe(0)
  expect(g.player.bed).toBe(old.id)
  const loaded = parse(JSON.stringify(g))
  const same = loaded.props.find((b) => b.id === bed.id)!
  const frame = loaded.props.find((b) => b.id === win.id)!
  const options = () => actions(loaded, same).map((o) => o.name)
  expect(options()).toEqual(['窓越しには使えない'])
  expect(loaded.player.bed).toBe(old.id)
  Object.assign(frame, { barred: true, reinforced: true, hp: 48 })
  expect(reach(loaded)).not.toContain(same)
  breakPart(loaded, frame, 24)
  expect(reach(loaded)).toContain(same)
  expect(options()).toEqual(['窓越しには使えない'])
  // 板を割っても窓枠は残る。枠そのものが失われた保存では遮らない。
  frame.hp = 0
  expect(options()).toContain('1時間休む')
  frame.hp = 24
  Object.assign(loaded.player, room)
  expect(inside(loaded, loaded.player)?.id).toBe(house.id)
  actions(loaded, same)
    .find((o) => o.name === 'ここを帰還先にする')!
    .start()
  expect(parse(JSON.stringify(loaded)).player.bed).toBe(same.id)
  actions(loaded, same)[0]!.start()
  expect(loaded.player.rest).toBeGreaterThan(0)
})

test('09　家の外でも窓を挟まなければ休息と帰還先の指定ができる', () => {
  const g = savedVillage()
  const bed = {
    ...g.props[0]!,
    kind: 'bed' as const,
    id: 'bed',
    name: '寝具',
    hp: 20,
    items: [],
    x: g.player.x + 1,
  }
  g.props = [bed]
  const menu = actions(g, bed)
  menu.find((o) => o.name === 'ここを帰還先にする')!.start()
  menu[0]!.start()
  expect(g.player.bed).toBe(bed.id)
  expect(g.player.rest).toBeGreaterThan(0)
})
