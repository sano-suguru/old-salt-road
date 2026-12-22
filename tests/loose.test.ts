import { expect, test } from 'vitest'
import { stack } from '../src/game/catalog'
import { start, step } from '../src/game/simulation'
import { pick } from '../src/view/aim'
import { screen } from '../src/view/pixels'
import { projection } from '../src/view/projection'

const spawn = { x: 510, y: 1510, floor: 0 }
const east = (m: number) => ({ ...spawn, x: spawn.x + m })
const draw = { x: 0, y: 0, attack: false, push: false, guard: true, run: false, aim: east(22) }

function field() {
  const g = start({ spawn, houses: [], props: [], actors: [], roads: [] }, 518, '弓兵')
  g.tick = 18
  return g
}

test('07　引き始めの一射で、見えていた照準線の17.95m先の身体に当てる', () => {
  const g = field()
  step(g, draw)
  const { angle } = g.player
  const home = { ...east(17.95 * Math.cos(angle)), y: spawn.y + 17.95 * Math.sin(angle) }
  g.actors.push({
    ...home,
    home,
    angle: Math.PI,
    id: 'dead',
    hp: 60,
    name: '歩く死者',
    stun: 30,
    items: [],
  })
  step(g, { ...draw, attack: true })
  const shot = g.shots[0]!
  expect(Math.atan2(shot.dy, shot.dx)).toBeCloseTo(angle, 12)
  for (let i = 0; i < 17; i++) step(g, draw)
  expect(g.actors[0]!.hp).toBe(18)
})

test('07C　足を踏み出す瞬間も、表示した仰角を保って手元から放つ', () => {
  const g = field()
  const input = { ...draw, aim: { ...east(10), z: 7 } }
  step(g, input)
  const { angle } = g.player
  step(g, { ...input, attack: true, x: 1 })
  const shot = g.shots[0]!
  expect(Math.atan2(shot.dy, shot.dx)).toBeCloseTo(angle, 12)
  expect(shot.dz).toBeCloseTo(6 / Math.hypot(10, 6), 12)
  expect(g.player.x).toBeGreaterThan(spawn.x)
  expect(shot.x - shot.dx).toBeCloseTo(g.player.x)
})

for (const [item, range] of [
  ['bow', 18],
  ['longbow', 28],
  ['crossbow', 24],
  ['sling', 14],
  ['javelin', 12],
] as const)
  test('07B　' + item + 'の三次元射程の境界で、胴と床を選び分ける', () => {
    const g = field()
    g.player.items = [{ ...stack('test', item), slot: 'hand' }]
    const m = Math.sqrt(range ** 2 - 6 ** 2)
    const home = east(m)
    g.actors.push({
      ...home,
      home,
      z: 6,
      angle: Math.PI,
      id: 'sky',
      hp: 200,
      name: 'ワイバーン',
      items: [],
    })
    for (const angle of [30, 120, 210, 300]) {
      const pr = projection(angle, 12)
      const cx = spawn.x + 10,
        cy = spawn.y
      const center = pr.project(cx, cy, 0)
      for (const d of [-0.01, 0, 0.01]) {
        const at = pr.project(m + d - 10, 0, 7)
        const cursor = { x: screen(at.x, center.x, 320), y: screen(at.y, center.y, 180) }
        const aim = pick(g, pr, cx, cy, cursor, 'air')
        if (d > 0) expect(aim).toEqual(pick(g, pr, cx, cy, cursor, 'floor'))
        else expect(aim.z).toBe(7)
      }
    }
  })

test('07　構えと発射が同じtickなら直前の立ち姿につられずカーソルへ放つ', () => {
  const g = field()
  g.player.angle = Math.PI
  const other = field()
  step(other, draw)
  step(g, { ...draw, attack: true })
  const shot = g.shots[0]!
  expect(Math.atan2(shot.dy, shot.dx)).toBeCloseTo(other.player.angle, 12)
})

test('07C　届かない胴の奥に届く別の胴が重なったら、後者を選べる', () => {
  const g = field()
  const pr = projection(30, 16)
  const eye = pr.project(spawn.x, spawn.y, 0)
  const point = pr.project(17, 0, 7)
  const cursor = { x: screen(point.x, eye.x, 320), y: screen(point.y, eye.y, 180) }
  const below = pr.unproject(point.x, point.y, 4.5)
  const home = { ...east(below.x), y: spawn.y + below.y }
  g.actors.push(
    {
      ...east(17),
      home: east(17),
      z: 6,
      id: 'sky',
      angle: 0,
      name: 'ワイバーン',
      hp: 200,
      items: [],
    },
    { ...home, home, z: 3.5, id: 'ledge', angle: 0, name: 'ガーゴイル', hp: 62, items: [] },
  )
  const aim = () => pick(g, pr, spawn.x, spawn.y, cursor, 'air')
  expect(aim().z).toBe(4.5)
  g.actors.reverse()
  expect(aim().z).toBe(4.5)
  g.player.items = [{ ...stack('test', 'longbow'), slot: 'hand' }]
  expect(aim().z).toBe(7)
})
