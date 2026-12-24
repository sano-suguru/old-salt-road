import { expect, test } from 'vitest'
import { collapse } from '../src/game/build'
import type { Prop } from '../src/game/model'
import { parse } from '../src/save/check'
import { addProp, clearBag, relocate } from '../src/world/space'
import { savedVillage } from './saveFixture'

// 支点の追加、損傷と再建は寸法が変わらない場合もある。通知なしで変わる耐久も検査。
test('四隅の支持と五つ目の控え、建て直した柱のID、離れた後の落下', () => {
  const g = savedVillage()
  const roof = {
    ...g.props[0]!,
    kind: 'roof' as const,
    id: 'roof',
    items: [],
    supports: [] as string[],
  }
  const post = (id: string, x: number, y: number) => ({
    ...g.props[0]!,
    items: [],
    kind: 'post' as const,
    id,
    x: roof.x + x,
    y: roof.y + y,
    w: 0.18,
    h: 0.18,
  })
  const a = post('a', -0.5, -0.5)
  const b = post('b', 0.5, -0.5)
  const c = post('c', -0.5, 0.5)
  const d = post('d', 0.5, 0.5)
  const wall = { ...post('wall', 0, 0.5), kind: 'wall' as const, w: 1, h: 0.15 }
  g.props = [roof, a, b, c, d]
  collapse(g)
  expect(roof.supports).toEqual(['a', 'b', 'c', 'd'])
  addProp(g, wall)
  a.hp = 0
  collapse(g)
  expect(roof.supports).toEqual(['b', 'c', 'd', 'wall'])
  a.id = 'repaired'
  a.hp = 60
  collapse(g)
  expect(roof.supports).toEqual(['repaired', 'b', 'c', 'd'])
  g.player.floor = -1
  for (const p of [a, b, c, d]) p.hp = 0
  collapse(g)
  expect(roof.supports).toEqual(['wall'])
  wall.hp = 0
  collapse(g)
  expect(g.props[0]?.falls).toBe(24)
  const saved = parse(JSON.stringify(g))
  for (const world of [g, saved]) {
    world.tick = 23
    collapse(world)
    expect(world.props[0]!.hp).toBeGreaterThan(0)
    world.tick++
    collapse(world)
    collapse(world)
    expect(world.props[0]!.hp).toBe(0)
    expect(world.noises.map((n) => n.name)).toEqual(['梁が軋む', '屋根が落ちる'])
  }
  expect(saved).toEqual(g)
})

test('荷車の移動と空袋の回収を挟み、石壁と岩の区別、支柱の直接追加を確認', () => {
  const g = savedVillage()
  const roof: Prop = { ...g.props[0]!, kind: 'roof', id: 'roof', items: [], supports: [] }
  const post: Prop = {
    ...roof,
    id: 'post',
    kind: 'post',
    x: roof.x + 0.5,
    y: roof.y + 0.5,
    w: 0.18,
    h: 0.18,
  }
  const rock: Prop = { ...post, id: 'rock', kind: 'stone', x: roof.x - 0.5 }
  const wall: Prop = { ...rock, id: 'wall', house: 'hut', y: roof.y - 0.5, hp: 0 }
  const cart: Prop = { ...roof, id: 'cart', kind: 'cart', y: roof.y + 3 }
  g.props = [roof, post, rock, wall, cart]
  collapse(g)
  expect(roof.supports).toEqual([post.id])
  relocate(g, cart, { ...cart, x: cart.x + 1 })
  const bag: Prop = { ...cart, id: 'arrow', kind: 'bag' }
  addProp(g, bag)
  collapse(g)
  clearBag(g, bag)
  wall.hp = 20
  post.hp = 0
  collapse(g)
  expect(roof.supports).toEqual([wall.id])
  g.props.push({ ...post, id: 'new', hp: 20 })
  wall.hp = 0
  collapse(g)
  expect(roof.supports).toEqual(['new'])
  expect(roof.falls).toBeUndefined()
})

test('広い止まり場では柱を増設し、元の柱を失っても支える。落下時は一度だけ損傷', () => {
  const g = savedVillage()
  const beam: Prop = { ...g.props[0]!, kind: 'roof', id: 'roost-test', items: [], w: 10, h: 4 }
  const left: Prop = { ...beam, id: 'left', kind: 'post', x: beam.x - 4, w: 0.2, h: 0.2 }
  const right: Prop = { ...left, id: 'right', x: beam.x + 4 }
  g.props = [beam, left]
  g.player.floor = -1
  const stone = g.actors[0]!
  Object.assign(stone, { name: 'ガーゴイル', hp: 60, z: 3.5 })
  stone.combat = { flight: { phase: 'perch', route: 0, progress: 0, roof: beam.id } }
  collapse(g)
  expect(beam.supports).toEqual([left.id])
  addProp(g, right)
  left.hp = 0
  collapse(g)
  expect(beam.supports).toEqual([right.id])
  relocate(g, right, { ...right, x: right.x + 2 })
  collapse(g)
  expect(beam.falls).toBe(24)
  g.tick = 24
  collapse(g)
  collapse(g)
  expect(stone.hp).toBe(40)
  expect(stone.z).toBe(0)
  expect(stone.cooldown).toBe(30)
})
