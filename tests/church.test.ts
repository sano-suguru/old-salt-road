import { generatorVersion } from '../src/world/version'
import { mkdirSync, writeFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { start, door, stairs } from '../src/game/simulation'
import { transfer, stack } from '../src/game/items'
import { valley518 } from './valleyFixture'
import { checkChurch, crossings, secureApproach } from '../src/world/approach'
import { at } from '../src/world/terrain'
import { barrier, blocked, move } from '../src/world/space'
import { choices, doorPrompt } from '../src/ui/interact'
import { parse } from '../src/save/check'

const original = valley518()
function world() {
  const g = start(structuredClone(original), 518, '工兵')
  const part = (id: string) => g.props.find((p) => p.id === 'D-' + id)!
  return { g, part }
}

test('G02　倒木と、予備庫の中に閉じ込めた唯一の鍵を検出し、同一IDのまま修復', () => {
  const { g, part } = world()
  const shelf = part('keeper'),
    gate = part('store')
  const key = shelf.items.shift()!
  part('reserves').items.push(key)
  g.props.push({
    ...part('bars'),
    id: 'tree',
    kind: 'tree',
    name: '倒木',
    x: 561,
    y: 1540,
    floor: 0,
    w: 0.5,
    h: 4,
  })
  expect(() => crossings(g)).toThrow('浅瀬')
  expect(() => checkChurch(g)).toThrow('鍵')
  expect(gate.open).toBeUndefined()
  const expected = [...g.repairs!, 'tree を西岸へ戻した', '予備庫の鍵を鍵番の棚へ戻した']
  secureApproach(g)
  expect(g.repairs).toEqual(expected)
  expect(shelf.items).toContain(key)
  expect(g.props.flatMap((p) => p.items).filter((s) => s.id === gate.keyId)).toHaveLength(1)
  expect(gate.open).toBeUndefined()
  secureApproach(g)
  expect(g.repairs).toEqual(expected)
  if (process.env.OSR_TOUR === '1') {
    // 修復後の世界のまま、鍵番の棚に立った記録から配布版の操作を始める。
    Object.assign(g.player, at(600, 1502))
    mkdirSync('test-results/road', { recursive: true })
    writeFileSync('test-results/road/repaired.json', JSON.stringify(g))
  }
})

test('鍵番の棚の鍵だけで予備庫を開けられる。再読込後は鍵を置いても出られる', () => {
  const { g, part } = world()
  const gate = part('store')
  expect(g.generatorVersion).toBe(generatorVersion)
  const approach = at(597, 1492, -1)
  Object.assign(g.player, approach)
  g.player.items.push(stack('other', 'key'))
  expect(doorPrompt(g, gate)).toContain('合う鍵が必要')
  expect(choices(g, gate, () => {})[0]?.name).toContain('合う鍵が必要')
  door(g, gate)
  expect(gate.barred).toBe(true)
  g.player.items.pop()
  Object.assign(g.player, at(600, 1502))
  transfer(g, gate.keyId!, part('keeper'))
  expect(g.player.items.some((s) => s.id === gate.keyId)).toBe(true)
  Object.assign(g.player, approach)
  expect(doorPrompt(g, gate)).toBe('予備庫の戸を鍵で開ける')
  expect(choices(g, gate, () => {})[0]?.name).toBe('戸を鍵で開ける')
  door(g, gate)
  expect(gate.open).toBe(true)
  expect(doorPrompt(g, gate)).toBe('予備庫の戸を閉める')
  expect(gate.keyId).toBeUndefined()
  door(g, gate)
  const loaded = parse(JSON.stringify(g))
  const restored = loaded.props.find((p) => p.id === gate.id)!
  transfer(loaded, loaded.player.items.find((s) => s.item === 'key')!.id, null)
  door(loaded, restored)
  expect(restored.open).toBe(true)
})

test('納骨堂を戸口から逆に抜ける。鐘がなくても鉄格子の上下は人だけが通れる', () => {
  const { g, part } = world()
  part('bell').hp = part('chime').hp = 0
  part('hatch').hp = 0
  Object.assign(g.player, at(603, 1488))
  stairs(g, part('yard'))
  expect(g.player.floor).toBe(-1)
  for (const y of [1495, 1503]) {
    const p = at(586, y, -1)
    move(g, p, 2, 0)
    expect(p.x).toBeCloseTo(588)
    const wide = at(586, y, -1)
    move(g, wide, 2, 0, 0.8)
    expect(wide.x).toBeLessThan(587)
  }
  expect(barrier(g, at(586, 1499, -1), at(589, 1499, -1), 'shot')).toBe(part('bars'))
  checkChurch(g)
  // 幅の狭い南の回廊を、実際の移動判定で搬入口から逆行する。
  for (const to of [at(604, 1488), at(604, 1503), at(585, 1503), at(585, 1496.5)]) {
    move(g, g.player, to.x - g.player.x, to.y - g.player.y)
    expect(g.player.x).toBeCloseTo(to.x)
    expect(g.player.y).toBeCloseTo(to.y)
  }
  stairs(g, part('tower-return'))
  expect(g.notice).toBe('鐘楼下の階段から地上へ出た')
  expect(g.player.floor).toBe(0)
  expect(blocked(g, g.player)).toBe(false)
})

test('08A　前庭の綱が屋内に入るか、地下の小鐘に直結したら配置を棄却する', () => {
  const { g, part } = world()
  const cord = part('cord')
  cord.to = at(585, 1499, -1)
  expect(() => checkChurch(g)).toThrow('引き綱')
  cord.to = at(585, 1499)
  cord.y = 1505.5
  expect(() => checkChurch(g)).toThrow('引き綱')
})
