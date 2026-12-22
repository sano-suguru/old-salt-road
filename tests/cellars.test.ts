import { openTavern, carry } from './tavern'
import { checkTavern } from '../src/world/tavern'
import { projection } from '../src/view/projection'
import { choices, reach } from '../src/ui/interact'
import { advanceItems, work } from '../src/game/items'
import { checkCaches } from './caches'
import { actions } from '../src/game/life'
import { transfer } from '../src/game/inventory'
import { stack } from '../src/game/catalog'
import { parse } from '../src/save/check'
import { expect, test } from 'vitest'
import { distance, pos, type Game } from '../src/game/model'
import { start, stairs, door, step } from '../src/game/simulation'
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

function cellarPassage(g: Game, name: string) {
  const stair = reach(g).find((b) => b.name.endsWith(name))
  if (!stair || !('kind' in stair) || stair.kind !== 'stairs') throw new Error(name)
  const choice = choices(g, stair, () => {}).find((option) => option.name === '通り抜ける')
  if (!choice) throw new Error(name)
  choice.start()
  expect(pos(g.player)).toEqual(stair.to)
}

test('01C・25　酒場で横木を抜いた後の荷揚げ口からの帰路は、読み直しても開いている', () => {
  const g = start(structuredClone(land), 518, '従士')
  Object.assign(g.player, at(1536, 1570.5))
  cellarPassage(g, '・酒場')
  // 建物の通行と所要時間を分けて確認する。戦闘は次の初訪問で進める。
  move(g, g.player, 14, 0)
  const lever = g.props.find((b) => b.name === '地下倉の横木')!
  const gate = g.props.find((b) => b.name === '酒場の戸')!
  expect(reach(g)).toContain(lever)
  choices(g, lever, () => {})
    .find((b) => b.name.includes('横木を抜く'))!
    .start()
  expect(work(g)?.left).toBe(90)
  for (let i = 0; i < 89; i++) advanceItems(g, false)
  expect(blocked(g, gate)).toBe(true)
  expect(gate.barred).toBe(true)
  advanceItems(g, false)
  expect(gate.open).toBe(true)
  expect(gate.barred).toBeFalsy()
  expect(gate.hp).toBe(40)
  move(g, g.player, 8, 0)
  cellarPassage(g, '運河の荷揚げ口から地上へ')
  const resumed = parse(JSON.stringify(g))
  cellarPassage(resumed, '・運河の荷揚げ口')
  move(resumed, resumed.player, -22, 0)
  cellarPassage(resumed, '酒場から地上へ')
  expect(pos(resumed.player)).toEqual(at(1536, 1570.5))
})

test('05・11・16A　荷揚げ口から初めて入った工兵が死者に追われ、酒場の戸を破って逃げる', () => {
  const g = start(structuredClone(land), 518, '工兵')
  const p = g.player
  Object.assign(p, at(1550, 1611))
  cellarPassage(g, '・運河の荷揚げ口')
  const gate = g.props.find((b) => b.name === '酒場の戸')!
  const lever = g.props.find((b) => b.name === '地下倉の横木')!
  const dead = g.actors.filter((a) => a.hp > 0 && distance(a, gate) < 20)
  expect(dead).toHaveLength(8)
  const camera = projection(30, 16)
  // 30度の視点、左Shiftを押したままのキー入力。照準は戸の中心。
  function run(keys: 'A' | 'AW' | 'AS' | 'W' | 'DW', ticks: number) {
    const vector = camera.unproject(
      Number(keys.includes('D')) - Number(keys.includes('A')),
      Number(keys.includes('S')) - Number(keys.includes('W')),
      0,
    )
    for (let i = 0; i < ticks; i++)
      step(g, {
        ...vector,
        aim: p.floor ? gate : at(1536, 1564),
        run: true,
        attack: false,
        push: false,
        guard: false,
      })
  }
  run('A', 10)
  run('AW', 20)
  run('A', 10)
  expect(p.x).toBeGreaterThan(gate.x)
  expect(reach(g)).toContain(gate)
  expect(reach(g)).not.toContain(lever)
  choices(g, gate, () => {})[0]!.start()
  expect(g.notice).toContain('酒場側に横木')
  expect(gate.barred).toBe(true)
  expect(dead.some((a) => a.windup)).toBe(true)
  const strength = [gate.hp]
  for (let t = 0; t < 100 && gate.hp; t++) {
    step(g, { x: 0, y: 0, aim: gate, attack: !p.cooldown, guard: false, push: false, run: false })
    if (gate.hp !== strength.at(-1)) strength.push(gate.hp)
  }
  expect(strength).toEqual([40, 25, 10, 0])
  expect(lever.open).toBeFalsy()
  expect(p.hp).toBeLessThan(100)
  // まっすぐ進むと挟まれる。開口を抜けたら南の壁沿い、最後の麻袋の裏から階段へ。
  run('AW', 11)
  run('A', 9)
  run('AW', 5)
  run('A', 7)
  run('AS', 30)
  expect(p.y).toBeGreaterThan(1602)
  run('AW', 4)
  run('A', 10)
  run('AW', 14)
  run('A', 14)
  run('AW', 18)
  run('A', 25)
  run('AW', 26)
  run('A', 11)
  run('W', 68)
  expect(p.hp).toBeGreaterThan(0)
  expect(dead.every((a) => a.hp > 0)).toBe(true)
  cellarPassage(g, '酒場から地上へ')
  expect(pos(p)).toEqual(at(1536, 1570.5))
  // 版21。酒場の奥には別の死者がいる。地下から出た足で市場裏まで走る。
  run('DW', 6)
  const front = g.props.find((b) => b.kind === 'door' && b.house === 'E-h30' && !b.barred)!
  expect(reach(g)).toContain(front)
  door(g, front)
  run('DW', 39)
  expect(p.y).toBeLessThan(1567)
  expect(p.hp).toBeGreaterThan(0)
})

test('01C・16A　店14棟の内に酒場があり、裏木戸と土間の階段に荷を置ける隙間が要る', () => {
  const g = structuredClone(land)
  const stores = g.houses.filter((h) => h.id.startsWith('E-') && h.name === '店')
  expect(stores).toHaveLength(14)
  expect(stores.filter((h) => h.tavern)).toHaveLength(1)
  const room = stores.find((h) => h.tavern)!
  const top = g.props.find((b) => b.name.endsWith('・酒場'))!
  expect(top.house).toBe(room.id)
  expect(Math.abs(room.x - top.x)).toBeLessThan(room.w / 2 - 0.7)
  expect(Math.abs(room.y - top.y)).toBeLessThan(room.h / 2 - 0.7)
  const box = g.props.find((b) => b.house === room.id && b.name === '木箱')!
  expect(() => checkTavern({ ...g, props: [...g.props, { ...box, ...pos(top) }] })).toThrow(
    '酒場の階段',
  )
  expect(() =>
    checkTavern({ ...g, props: [...g.props, { ...box, ...at(room.x, room.y + 5) }] }),
  ).toThrow('酒場の裏道')
})

test('01C　同じ雨の桟橋から穀物を運ぶ。地上では裏口、地下なら横木を抜いた道で雨をしのぐ', () => {
  const saved = openTavern(start(structuredClone(land), 518, '従士'))
  const tunnel = carry(saved, true)
  const street = carry(saved, false)
  expect(tunnel.id).toBe(street.id)
  for (const { g, id } of [tunnel, street]) {
    expect(g.weather).toBe('雨')
    expect(g.player.hp).toBeGreaterThan(0)
    expect(g.player.y).toBeGreaterThan(1578)
    const load = g.props.filter((b) => b.items.some((s) => s.id === id))
    expect(load).toHaveLength(1)
    expect(load[0]!.house).toBe('E-h30')
    expect(load[0]!.items.find((s) => s.id === id)?.count).toBe(2)
    expect(g.player.items.some((s) => s.id === id)).toBe(false)
    expect(g.props.find((b) => b.name === '酒場の戸')).toMatchObject({ hp: 40, open: true })
  }
  expect(tunnel.ticks).toBeLessThan(street.ticks)
  expect(street.wet).toBeGreaterThan(4)
  expect(tunnel.wet).toBeLessThan(0)
}, 120000)
