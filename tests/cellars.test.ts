import { checkCaches } from './caches'
import { actions } from '../src/game/life'
import { transfer } from '../src/game/inventory'
import { stack } from '../src/game/catalog'
import { parse } from '../src/save/check'
import { expect, test } from 'vitest'
import { distance, pos } from '../src/game/model'
import { start, stairs, door } from '../src/game/simulation'
import { generate } from '../src/world/land'
import { checkCellars } from '../src/world/cellars'
import { at } from '../src/world/terrain'
import { barrier, blocked, move } from '../src/world/space'
import { traceShot } from '../src/game/airspace'
import { soundPath } from '../src/world/acoustics'

const land = generate(518)

test('地下五か所で階段の行き先が一致し、往復後も戸と荷を変えない', () => {
  const g = start(structuredClone(land), 518, '従士')
  expect(g.layoutSeed).toBeUndefined()
  const before = JSON.stringify(g.props.filter((p) => p.floor === -1))
  checkCellars(g)
  checkCaches(g)
  for (const area of ['A', 'B', 'C', 'E', 'F']) {
    const areaProps = g.props.filter((p) => p.id.startsWith(area + '-cellar-'))
    const store = g.props.find((p) => p.id === 'cellar-' + area + '-store')!
    expect(store.items.length).toBeGreaterThan(0)
    const box = areaProps.find((b) => b.name === '木箱')!
    expect([...box.items, ...store.items].map((s) => s.item)).toEqual(
      expect.arrayContaining(['clean', 'mallet', 'rope']),
    )
    const upper = areaProps.filter((b) => b.kind === 'stairs' && b.floor === 0)
    expect(upper).toHaveLength(2)
    for (const entry of upper) {
      const exit = areaProps.find((p) => p.to && distance(p.to, entry) === 0)!
      Object.assign(g.player, pos(entry))
      stairs(g, entry)
      expect(distance(g.player, exit)).toBeLessThan(1.6)
      stairs(g, exit)
      expect(distance(g.player, entry)).toBeLessThan(1.6)
    }
  }
  expect(JSON.stringify(g.props.filter((p) => p.floor === -1))).toEqual(before)
})

test('監房は戸を操作して抜けられ、格子は射線を切っても声を通す', () => {
  const g = start(structuredClone(land), 518, '工兵')
  const entrance = g.props.find((p) => p.id === 'cellar-B-cell-1')!
  Object.assign(g.player, at(entrance.x, entrance.y + 1, -1))
  expect(blocked(g, entrance)).toBe(true)
  door(g, entrance)
  move(g, g.player, 0, -2)
  expect(g.player.y).toBeCloseTo(entrance.y - 1)
  const hall = at(entrance.x - 1.7, entrance.y + 1, -1)
  const inside = at(hall.x, hall.y - 2, -1)
  expect(barrier(g, hall, inside, 'shot')?.name).toBe('監房の格子')
  expect(soundPath(g, hall, { ...inside, tick: 0, name: '足音', radius: 6 }).margin).toBeCloseTo(4)
})

test('片側の階段の着地と、裏の迂回路だけが塞がった場合も生成検査で検出する', () => {
  const wall = land.props.find((p) => p.name === '炭俵の山')!
  const block = (x: number, y: number) =>
    checkCellars({
      ...land,
      props: [...land.props, { ...wall, id: 'extra', ...at(452 + x, 475 + y, -1), w: 1.3, h: 1.3 }],
    })
  expect(() => block(11, 0)).toThrow('重なる')
  expect(() => block(0, 4.55)).toThrow('通行不能')
  const cells = land.props.filter((p) => p.name === '監房の戸')
  const held = { ...cells[0]!, barred: true }
  expect(() =>
    checkCellars({ ...land, props: land.props.map((p) => (p.id === held.id ? held : p)) }),
  ).toThrow('監房')
  expect(cells.every((p) => !p.open)).toBe(true)
})

test('三つの足場で点検水路を渡れる。鉱山と貯炭庫では積荷の裏で視線が切れる', () => {
  for (const [area, x, y] of [
    ['A', -7.25, 1.6],
    ['C', 6.3, 2.05],
    ['E', -6.6, -2.52],
    ['F', -2, 2.4],
  ] as const) {
    const storage = land.props.find((p) => p.id.startsWith(area + '-cellar-') && p.name === '木箱')!
    const spot = (dx: number, dy: number) => at(storage.x + dx, storage.y + 4 + dy, -1)
    const a = spot(x, y - 1.4),
      b = spot(x, y + 1.4)
    if (area !== 'F') {
      expect(barrier(land, a, b, 'sight')?.kind).toBe('stone')
      expect(traceShot(land, a, b, 1, 1).kind).toBe('stone')
      continue
    }
    expect(barrier(land, a, b, 'walk')?.name).toBe('点検水路')
    expect(barrier(land, a, b, 'sight')).toBeUndefined()
    expect(barrier(land, a, b, 'shot')).toBeUndefined()
    expect(traceShot(land, a, b, 1, 1).t).toBe(Infinity)
    expect(traceShot(land, a, b, 0.3, 0.3).kind).toBe('stone')
    expect(soundPath(land, a, { ...b, tick: 1, radius: 6, name: '鎖' }).margin).toBeCloseTo(3.2)
    for (const bridge of [-5, 0, 5]) {
      const p = spot(bridge, 0)
      move(land, p, 0, 4.45)
      expect(distance(p, spot(bridge, 4.45))).toBeLessThan(1e-7)
    }
  }
})

test('14・23　旧版で手前から取った金槌は再開後も奥に増えない', () => {
  const g = start(structuredClone(land), 518, '従士')
  const b = g.props.find((p) => p.id === 'B-cellar-8')!
  const back = g.props.find((p) => p.id === 'cellar-B-store')!
  expect(b.items.some((s) => s.item === 'mallet')).toBe(false)
  expect(back.items.some((s) => s.item === 'mallet')).toBe(true)
  g.generatorVersion = 16
  b.items = ['clean', 'mallet', 'rope'].map((item, i) => stack(b.id + '-i' + i, item))
  back.items = back.items.filter((s) => s.item !== 'mallet')
  Object.assign(g.player, at(b.x, b.y + 1.2, -1))
  transfer(g, b.id + '-i1', b)
  expect(b.items.map((s) => s.item)).toEqual(['clean', 'rope'])
  const resumed = parse(JSON.stringify(g))
  expect(resumed.generatorVersion).toBe(16)
  expect(resumed.player.items.find((s) => s.id === b.id + '-i1')?.item).toBe('mallet')
  for (const box of [b, back]) expect(resumed.props.find((p) => p.id === box.id)).toEqual(box)
})

test('09A・23　点検廊から持ち帰った一粒で魚籠を仕掛け、読み直した後に二尾取る', () => {
  const g = start(structuredClone(land), 518, '従士')
  const chest = g.props.find((b) => b.id === 'F-cellar-8')!
  // 木箱の前と堤の水際へ着くまで、魚を待つ四時間の移動と戦闘は省略。
  Object.assign(g.player, at(chest.x, chest.y + 1.2, -1))
  expect(blocked(g, g.player)).toBe(false)
  const seed = chest.items.find((s) => s.item === 'grain')!
  transfer(g, seed.id, chest)
  expect(g.player.items.some((s) => s.id === seed.id)).toBe(true)
  const p = g.props.find((b) => b.id === 'F-town-36')!
  Object.assign(g.player, at(p.x, p.y - 1.1))
  expect(blocked(g, g.player)).toBe(false)
  actions(g, p)[0]!.start()
  expect(g.player.items.some((s) => s.item === 'grain')).toBe(false)
  expect(p.ready).toBe(g.time + 4 * 3600)
  const later = parse(JSON.stringify(g))
  const basket = later.props.find((b) => b.id === p.id)!
  later.time = basket.ready!
  actions(later, basket)[0]!.start()
  expect(later.player.items.find((s) => s.item === 'fish')?.count).toBe(2)
  expect(later.props.find((b) => b.id === chest.id)?.items.some((s) => s.item === 'grain')).toBe(
    false,
  )
})
