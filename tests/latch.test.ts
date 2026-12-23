import { fromLot, lotPoint } from '../src/world/frontage'
import { expect, test } from 'vitest'
import { actions } from '../src/game/life'
import { pos, type Prop } from '../src/game/model'
import { start, swung } from './journey'
import { choices, doorPrompt } from '../src/ui/interact'
import { inside, nearby } from '../src/world/space'
import { valley518 } from './sharedValley'

function site() {
  const g = start(valley518(), 518, '従士')
  const options = (b: Prop) => choices(g, b, () => {})
  const names = (b: Prop) => options(b).map((a) => a.name)
  return { g, options, names }
}

test('裏木戸は内側から横木を抜いて開ける。表戸と違い、外から横木には届かない', () => {
  const { g, options, names } = site()
  const doors = g.props.filter((b) => b.house === 'A-h2' && b.kind === 'door')
  const rear = doors.find((b) => b.name === '裏木戸')!
  const front = doors.find((b) => b !== rear)!
  Object.assign(g.player, pos(rear))
  g.player.y -= 0.8
  expect(doorPrompt(g, rear)).toContain('内側に横木')
  expect(names(rear)).toEqual(['戸を調べる　内側に横木'])
  options(rear)[0]!.start()
  expect(g.notice).toBe('内側に横木がある')
  expect(rear.barred).toBe(true)
  g.player.y += 1.6
  expect(doorPrompt(g, rear)).toBe('裏木戸の横木を抜く')
  expect(names(rear)).toEqual(['横木を抜く'])
  options(rear)[0]!.start()
  expect(doorPrompt(g, rear)).toBe('裏木戸を開ける')
  expect(names(rear)).toContain('横木を掛ける')
  options(rear)[0]!.start()
  swung(g)
  expect(rear.open).toBe(true)
  expect(doorPrompt(g, rear)).toBe('裏木戸を閉める')
  expect(names(rear)).not.toContain('横木を掛ける')
  Object.assign(g.player, pos(front))
  g.player.y -= 0.8
  expect(names(front)[0]).toBe('戸を開ける')
  expect(names(front)).not.toContain('横木を掛ける')
  const open = options(front)[0]!
  front.open = true
  open.start()
  expect(front.open).toBe(true)
  expect(g.notice).toContain('様子が変わった')
})

test('住民の内室に残されたまま横木が掛かっても、中からは抜いて出られる', () => {
  const { g, options, names } = site()
  const doors = g.props.filter((b) => b.kind === 'door' && b.name === '内室の戸')
  expect(doors.length).toBeGreaterThan(3)
  for (const door of doors) {
    door.barred = true
    door.open = false
    const wall = g.props.find((b) => b.name === '内室の仕切り' && b.house === door.house)!
    const side = Math.sign(wall.x - door.x)
    Object.assign(g.player, { ...pos(door), x: door.x - side * 0.7 })
    expect(names(door), door.id).not.toContain('横木を抜く')
    g.player.x = door.x + side * 0.7
    expect(names(door)[0], door.id).toBe('横木を抜く')
    options(door)[0]!.start()
    expect(door.barred).toBe(false)
    expect(g.notice).toBe('横木を抜いた')
    // 主人公は内室に立てこもれない。
    expect(names(door)).not.toContain('横木を掛ける')
  }
})

test('鍵は持ち主の両手が剣と木盾でふさがっていても対応IDで照合する', () => {
  const { g, options } = site()
  const lock = g.props.find((p) => p.id === 'D-store')!
  Object.assign(g.player, pos(lock))
  g.player.y++
  expect(doorPrompt(g, lock)).toContain('合う鍵が必要')
  const key = g.props.find((p) => p.id === 'D-keeper')!.items.shift()!
  g.player.items.push(key)
  expect(doorPrompt(g, lock)).toBe('予備庫の戸を鍵で開ける')
  const hands = () =>
    g.player.items.filter((s) => s.slot === 'hand' || s.slot === 'off').map((s) => s.item)
  expect(hands()).toEqual(['sword', 'shield'])
  options(lock)[0]!.start()
  swung(g)
  expect(lock.open).toBe(true)
  expect(hands()).toEqual(['sword', 'shield'])
  expect(g.player.items).toContain(key)
})

test('城門、地下倉、搬入口は専用の閂を案内し、補強後に閂で板を外せない', () => {
  const { g, options, names } = site()
  for (const [name, fixture, reason] of [
    ['城門', '城門', '内側に閂'],
    ['酒場の戸', '地下倉の横木', '酒場側'],
    ['搬入口の板戸', '搬入口の横木', '地下'],
  ] as const) {
    const b = g.props.find((t) => t.kind === 'door' && t.name === name)!
    const tool = g.props.find((t) => t.kind === 'facility' && t.name === fixture)!
    Object.assign(g.player, pos(b))
    expect(doorPrompt(g, b)).toContain(reason)
    options(b)[0]!.start()
    expect(g.notice).toContain(reason)
    expect(b.barred).toBe(true)
    Object.assign(g.player, pos(tool))
    expect(actions(g, tool)[0]?.name).toMatch(/引く|抜く/)
    b.reinforced = true
    b.hp += 24
    expect(actions(g, tool)[0]?.name).toContain('補強板')
    actions(g, tool)[0]!.start()
    expect(b.open).toBeFalsy()
    expect(b.barred).toBe(true)
    expect(names(b)[0]).toContain('補強板')
  }
})

test('家屋IDを持たない既設の戸や内室の戸でも、補強板の取り外しは内側だけ', () => {
  const { g, names } = site()
  const seen = new Set<string>()
  for (const b of g.props) {
    if (
      b.kind !== 'door' ||
      !b.hp ||
      (b.house && b.name !== '内室の戸' && b.name !== '裏木戸') ||
      (b.id.startsWith('under-') && b.name !== '炉の裏戸')
    )
      continue
    seen.add(b.name)
    Object.assign(b, { barred: true, reinforced: true, open: false })
    delete b.keyId
    let dx = 0,
      dy = -0.8
    if (b.name === '監房の戸') {
      const stairs = nearby(g, b, 5).find((t) => t.kind === 'stairs')!
      dy = Math.sign(b.y - stairs.y) * 0.8
    } else if (b.name === '酒場の戸') {
      dx = -0.8
      dy = 0
    } else if (b.name === '仕切り戸' || b.name === '炉の裏戸') {
      dx = 0.8
      dy = 0
    } else if (b.name === '内室の戸') {
      dx = Math.sign(b.x - inside(g, b)!.x) * 0.8
      dy = 0
    } else if (b.name === '裏木戸') {
      const home = g.houses.find((h) => h.id === b.house)!
      const inner = lotPoint(home, 0, fromLot(home, b).depth + 0.8)
      dx = inner.x - b.x
      dy = inner.y - b.y
    }
    Object.assign(g.player, { x: b.x + dx, y: b.y + dy, floor: b.floor })
    expect(doorPrompt(g, b), b.name).toContain('補強板')
    expect(names(b), b.name).toContain('補強を外す')
    Object.assign(g.player, { x: b.x - dx, y: b.y - dy })
    expect(names(b), b.name).not.toContain('補強を外す')
  }
  expect(seen).toEqual(
    new Set([
      '橋番の板戸',
      '城門',
      '予備庫の戸',
      '搬入口の板戸',
      '酒場の戸',
      '内室の戸',
      '監房の戸',
      '仕切り戸',
      '炉の裏戸',
      '裏木戸',
    ]),
  )
})
