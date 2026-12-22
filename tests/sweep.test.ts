import { test, expect } from 'vitest'
import { savedVillage } from './saveFixture'
import { pos, type Prop } from '../src/game/model'
import { stack } from '../src/game/catalog'
import { forward, strike, projectiles } from '../src/game/strikes'
import { accessible, transfer, swap } from '../src/game/inventory'
import { sweepStop } from '../src/game/sweep'

function practice(item: string, d = 1, kind = '歩く死者') {
  const g = savedVillage(),
    p = g.player
  const post: Prop = {
    ...forward(p, -0.16, 1.5),
    w: 0.052,
    h: 0.052,
    id: 'post',
    name: '柱',
    kind: 'post',
    items: [],
    hp: 100,
  }
  const at = forward(p, 0, d)
  const enemy = { ...at, hp: 100, id: 'test', home: pos(at), items: [], name: kind, angle: Math.PI }
  g.props = []
  g.actors = [enemy]
  p.items = [{ ...stack('arm', item), slot: 'hand' }]
  function run(n: number) {
    for (let i = 0; i < n; i++) {
      g.tick++
      strike(g, { aim: forward(p, 0, 3), attack: g.tick === 1, guard: false, push: false })
    }
  }
  return { g, p, post, enemy, run }
}

test('大剣が1 tickの途中で細い柱に触れる。柱の後の角度にいる相手に刃は届かない', () => {
  const { g, p, post, enemy, run } = practice('greatsword')
  g.props = [post]
  const stop = sweepStop(g, -0.22, 0.44, 2)
  expect(stop?.wall).toBe(post)
  expect(stop!.angle).toBeLessThan(0.1)
  run(45)
  expect(enemy.hp).toBe(100)
  expect(p.cooldown).toBe(0)
})

test('四隅が届かなくても、石積みと刃先の円の交点で止まる', () => {
  const { g, p, post } = practice('poleaxe')
  Object.assign(post, { ...forward(p, 0, 2), w: 0.04, h: 4, kind: 'stone' })
  g.props = [post]
  expect(sweepStop(g, -0.3, 0.6, 2)?.angle).toBeCloseTo(0.3 - Math.acos(0.99))
  expect(sweepStop(g, -0.3, 0.6, 1.97)).toBeUndefined()
})

test('予備中に剣を外して持ち直しても、途中から攻撃が復活せず戻り時間だけ残る', () => {
  const { p, enemy, run } = practice('sword')
  run(7)
  const remaining = p.cooldown!
  p.items[0]!.slot = 'back'
  run(1)
  p.items[0]!.slot = 'hand'
  run(1)
  expect(p.cooldown).toEqual(remaining - 2)
  expect(p.combat?.swing).toBeUndefined()
  run(25)
  expect(enemy.hp).toBe(100)
})

test('0.8 m以内は柄の打撃8。衛兵の鎧と鉤の引きは0.8 mを超えて初めて働く', () => {
  for (const item of ['spear', 'bill']) {
    for (const d of [0.799, 0.8, 0.801]) {
      const { enemy, run } = practice(item, d, '元衛兵')
      run(40)
      if (d <= 0.8) expect(enemy.hp).toBe(92)
      else expect(enemy.hp).toBeLessThan(92)
      if (item === 'bill' && d > 0.8) expect(enemy.x).toBeLessThan(510 + d)
      else expect(enemy.x).toBe(510 + d)
    }
  }
})

test('木に刺さった矢・太矢・投槍を射手側から一度だけ抜ける', () => {
  for (const item of ['bow', 'crossbow', 'javelin']) {
    const { p, g, post } = practice('sword')
    g.props = [{ ...post, ...forward(p, 0, 0.8), w: 0.24, h: 0.24, kind: 'tree' }]
    g.actors = []
    g.shots = [
      {
        ...pos(p),
        dx: 1,
        dy: 0,
        range: 12,
        item,
        ...(item === 'javelin' ? { cargo: stack('thrown', item) } : {}),
      },
    ]
    projectiles(g)
    projectiles(g)
    const bag = g.props.find((b) => b.kind === 'bag')!
    expect(accessible(g, bag)).toBe(true)
    const thing = bag.items[0]!
    p.items = [{ ...stack('pack', 'bag'), slot: 'bag' }]
    transfer(g, thing.id, bag)
    expect(p.items.map((s) => s.item)).toEqual(['bag', thing.item])
    expect(g.props).toHaveLength(1)
  }
})

test('同じtick内の持ち直しでも刃を止める', () => {
  const { g, p, enemy, run } = practice('sword')
  run(2)
  swap(g)
  swap(g)
  expect(p.items[0]!.slot).toBe('hand')
  expect(p.combat?.swing).toBeUndefined()
  run(40)
  expect(enemy.hp).toBe(100)
})
