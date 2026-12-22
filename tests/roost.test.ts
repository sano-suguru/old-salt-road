import { expect, test } from 'vitest'
import { generate } from '../src/world/land'
import { checkRoost, roost, towerRemains } from '../src/world/roost'
import { at } from '../src/world/terrain'
import { addProp, blocked } from '../src/world/space'
import { distance } from '../src/game/model'
import { start, step } from '../src/game/simulation'
import { covered } from '../src/world/rain'
test('16B 閉じた城門の両側は露天で、切れ目のない降下帯と地下牢を確保する', () => {
  const stable = new Set<string>(),
    eaves = new Set<string>()
  for (const seed of [518, 14, 876, 0]) {
    const g = generate(seed)
    checkRoost(g)
    const roofs = g.props.filter((p) => p.kind === 'roof' && p.id.startsWith('roost-'))
    expect(roofs).toHaveLength(5)
    for (const p of roofs) {
      expect(covered(g, p)).toBe(true)
      expect(blocked(g, p)).toBe(false)
      if (p.name === '厩') stable.add(p.x + ' ' + p.y)
      if (p.name === '西門の軒') eaves.add(p.x + ' ' + p.y)
    }
    const gate = g.props.find((p) => p.name === '城門' && p.kind === 'door')!
    expect(!!gate.open).toBe(false)
    for (const p of g.actors.filter((a) => a.name === 'ガーゴイル')) {
      expect(covered(g, p)).toBe(true)
      expect(g.props.filter((b) => b.kind === 'post' && distance(b, p) < 4)).toHaveLength(2)
    }
  }
  expect(stable.size).toBeGreaterThan(1)
  expect(eaves.size).toBeGreaterThan(1)
}, 15000)
test('降下帯の端を覆う建築と幅の狭い歩道を検出する', () => {
  const g = generate(518)
  const id = 'extra'
  const b = { ...g.props.find((p) => p.name === '厩')!, id, ...at(1481.95, 386), w: 0.3, h: 0.3 }
  addProp(g, b)
  expect(() => checkRoost(g)).toThrow('降下帯')
  b.hp = 0
  addProp(g, { ...b, id: id + '2', ...at(1466, 1527), hp: 60, kind: 'post' })
  expect(() => checkRoost(g)).toThrow('歩道')
})
test('厩の候補が塞がっても門と西門の位置・個体数を保って厩だけを寄せ直す', () => {
  const g = generate(518)
  const old = g.props.find((p) => p.name === '西門の軒')!
  const ids = g.actors.map((a) => a.id)
  g.props = g.props.filter((p) => !p.id.startsWith('roost-'))
  for (const x of [1475, 1485])
    addProp(g, {
      ...at(x, 421),
      kind: 'tree',
      id: 'tree' + x,
      name: '楡',
      w: 0.4,
      h: 0.4,
      hp: 1,
      items: [],
    })
  roost(g, 518)
  towerRemains(g)
  checkRoost(g)
  expect(g.props.find((p) => p.name === '厩')!.y).toBeGreaterThan(424)
  expect(g.props.find((p) => p.name === '西門の軒')).toEqual(old)
  expect(g.actors.map((a) => a.id)).toEqual(ids)
})
test('音がない西門でも軍馬は街道の端で引き返し、両方の退避先を通る', () => {
  const g = start(generate(518), 518, '従士')
  const horse = g.actors.find((a) => a.name === '首のない軍馬')!
  g.actors = [horse]
  Object.assign(g.player, at(1450, 1548))
  let lo = Infinity,
    hi = -Infinity
  for (let i = 0; i < 380; i++) {
    step(g, { aim: g.player, x: 0, y: 0, attack: false, push: false, guard: false, run: false })
    lo = Math.min(lo, horse.x)
    hi = Math.max(hi, horse.x)
  }
  expect(lo).toBeLessThan(1447.65)
  expect(hi).toBeGreaterThan(1461.35)
  expect(horse.x).toBeGreaterThan(lo + 1)
  expect(horse.y).toBe(1530)
})
