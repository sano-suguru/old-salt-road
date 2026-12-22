import { expect, test } from 'vitest'
import { valley518 } from './valleyFixture'
import { region, pos, distance } from '../src/game/model'
import { checkTavern } from '../src/world/tavern'
import { addProp, blocked } from '../src/world/space'
import { at, centre } from '../src/world/terrain'
import { start } from '../src/game/simulation'
import { transport, drive } from '../src/game/transport'
import { stack, mass } from '../src/game/catalog'

test('11A 町の荷車を車大工の店から南の荷揚げ場へ運べるか', () => {
  // 車と押し手が揃って通れる地形を確かめる。住民や死者との衝突は cart-contact で扱う。
  const g = start(valley518(), 518, '工兵')
  g.actors = []
  const b = g.props.find((p) => p.kind === 'cart' && region(p) === 'E')!
  g.player.items = []
  const cart = pos(b)
  Object.assign(b, {
    hp: 60,
    stage: 1,
    items: Array.from({ length: 15 }, (_, i) => stack('cargo-' + i, 'plank', 2)),
  })
  Object.assign(g.player, at(b.x, b.y + 1.25))
  const act = (name: string) =>
    transport(g, b)
      .find((a) => a.name === name)!
      .start()
  act('荷車を握る')
  expect(g.player.ride).toBe(b.id)
  const center = centre('E')
  const quay = g.props.find(
    (p) => p.kind === 'stairs' && p.floor === 0 && p.name.includes('運河の荷揚げ口'),
  )!
  expect(quay.y).toBeGreaterThan(center.y)
  expect(quay.x).toBe(center.x)
  expect(g.roads).toContainEqual({ points: [center, pos(quay)], cart: true })
  const cross = at(cart.x, center.y)
  for (const p of [cross, center, quay, center, cross, cart]) {
    const heading = Math.atan2(p.y - b.y, p.x - b.x)
    for (let t = 0; t < 3 && Math.cos(b.angle! - heading) < 0.99; t++) act('荷車を回す')
    expect(Math.cos(b.angle! - heading)).toBeGreaterThan(0.99)
    for (let steps = 0; distance(b, p) > 0.04 && steps < 2000; steps++) {
      const d = distance(b, p)
      g.tick++
      drive(g, (p.x - b.x) / d, (p.y - b.y) / d, false)
      if (distance(b, p) >= d) throw Error(g.tick + ' ' + b.x + ',' + b.y + ' ' + g.notice)
    }
    expect(distance(b, p)).toBeLessThan(0.04)
  }
  expect(mass(b.items)).toBe(60000)
})

test('10B　市場の南で徒歩だけ通れる幅に狭まった車道を検出する', () => {
  const land = valley518()
  checkTavern(land)
  const p = at(1550, 1572)
  addProp(land, {
    ...p,
    x: p.x + 0.8,
    id: 'close-post',
    name: '軒柱',
    kind: 'post',
    hp: 40,
    w: 0.4,
    h: 0.4,
    items: [],
  })
  expect(blocked(land, p)).toBe(false)
  expect(() => checkTavern(land)).toThrow('市場から南の車道')
})
