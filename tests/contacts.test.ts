import { step } from '../src/game/simulation'
import { equip, transfer, stack, advanceItems, use } from '../src/game/items'
import { expect, it, vi } from 'vitest'
import { savedVillage } from './saveFixture'
import { body, contact, contacts } from '../src/game/contacts'
import { breakPart, projectiles, wound } from '../src/game/strikes'
import { changed } from '../src/world/district'
import { fragments, spray } from '../src/view/impacts'
import { limit } from '../src/view/pixels'
import { Paint } from '../src/view/paint'
import { parse } from '../src/save/check'

function setup() {
  const g = savedVillage(),
    p = g.player
  const a = g.actors[0]!,
    door = g.props[0]!
  a.y -= 0.85
  a.hp = 60
  Object.assign(door, {
    kind: 'door',
    name: '板戸',
    y: p.y - 1.5,
    w: 1.5,
    h: 0.26,
    items: [],
    open: false,
  })
  const camera = { x: p.x, y: p.y, k: 16, alpha: 0, angle: 30, low: false, blood: true }
  const paint = new Paint()
  paint.start(camera, 0)
  return { g, p, a, door, camera, paint }
}

it('20C　固定した血痕は攻撃後に戸を開けると一緒に回り、破壊後や再読込で復活しない', () => {
  const { g, p, a, door, camera, paint } = setup()
  wound(g, a, 15, p)
  const trace = contacts(g)[0]!
  expect(trace.stain?.face).toBe(door)
  expect(spray(paint, g, camera, 256)).toBeGreaterThan(0)
  expect(spray(paint, g, { ...camera, blood: false }, 256)).toBe(0)
  g.tick += 20
  a.x += 3
  const box = vi.spyOn(paint, 'box')
  expect(fragments(paint, g, camera)).toBe(1)
  expect(box.mock.calls[2]![0]).toBeCloseTo(door.x)
  expect(fragments(paint, g, camera, new Set([door.id]))).toBe(0)
  door.open = true
  changed(g, door)
  box.mockClear()
  expect(fragments(paint, g, camera)).toBe(1)
  expect(box.mock.calls[2]![1]).toBeCloseTo(door.y - door.w / 2)
  expect(fragments(paint, g, { ...camera, blood: false })).toBe(0)
  expect(contacts(parse(JSON.stringify(g)))).toHaveLength(0)
  door.open = false
  breakPart(g, door, 40)
  expect(contacts(g).map((h) => h.material)).toEqual(['blood', 'wood'])
  expect(fragments(paint, g, camera)).toBe(0)
  door.hp = 40
  changed(g, door)
  expect(fragments(paint, g, camera)).toBe(0)
})
it('20C　床の跡は被弾者と離れて残り、設定で隠せる', () => {
  const { g, p, a, door, paint, camera } = setup()
  door.open = true
  wound(g, a, 15, p)
  g.tick += 24
  const ground = vi.spyOn(paint, 'ground')
  expect(fragments(paint, g, camera)).toBe(1)
  const before = ground.mock.calls[0]
  a.x -= 5
  ground.mockClear()
  expect(fragments(paint, g, camera)).toBe(1)
  expect(ground.mock.calls[0]).toEqual(before)
  expect(fragments(paint, g, { ...camera, blood: false })).toBe(0)
  g.tick += 720
  expect(fragments(paint, g, camera)).toBe(0)
})

for (const [name, material, sound] of [
  ['黒騎士', 'metal', '鉄への着弾'],
  ['ガーゴイル', 'stone', '石への着弾'],
  ['歩く死者', 'blood', '肉を打つ'],
] as const)
  it('短弓で' + name + 'に一射、命中材質と半径5mの音は一度だけ', () => {
    const { g, p, a } = setup()
    a.name = name
    expect(body(a)).toBe(material)
    g.shots.push({ x: p.x, y: p.y, floor: 0, dx: 0, dy: -1, z: 1, item: 'bow', range: 18 })
    for (let i = 0; i < 10; i++) projectiles(g)
    expect(a.hp).toBeLessThan(60)
    expect(contacts(g).map((h) => h.material)).toEqual([material])
    expect(g.noises).toHaveLength(1)
    expect(g.noises[0]).toMatchObject({ name: sound, radius: 5 })
  })

it('22B　画面外の破片を省き、粉塵は乾いた地面だけ。混雑時は軽量の上限で止まる', () => {
  const { g, p, paint, camera } = setup()
  camera.low = true
  const cap = limit.low
  for (let i = 0; i < 128; i++) contact(g, 'stone', p, 1, 0)
  expect(contacts(g)).toHaveLength(limit.normal.marks)
  expect(spray(paint, g, { ...camera, x: p.x + 44 }, cap.particles)).toBe(0)
  const boxes = vi.spyOn(paint, 'box')
  fragments(paint, g, camera)
  expect(boxes.mock.calls).toHaveLength(cap.debris)
  expect(spray(paint, g, camera, cap.particles)).toBe(cap.particles)
  g.weather = '雨'
  expect(spray(paint, g, camera, cap.particles)).toBe(0)
})

for (const method of ['手で消火', '雨', '燃え尽き', '外す', '荷を置く', '死亡'] as const)
  it('20C　' + method + 'の直後に松明が消え、世界に留まった煙だけが短く残る', () => {
    const { g, p, camera, paint } = setup()
    p.items = [stack('fire', 'torch'), { ...stack('bag', 'bag'), slot: 'bag' }]
    use(g, 'fire')
    expect(p.items[0]!.litUntil).toBe(g.time + 3600)
    const x = p.x + 0.23
    if (method === '手で消火') use(g, 'fire')
    if (method === '荷を置く') transfer(g, 'fire', null)
    if (method === '外す') equip(g, 'fire')
    if (method === '雨') g.weather = '雨'
    if (method === '燃え尽き') g.time += 3600
    if (method === '死亡') {
      p.bleeding = true
      p.bleedTicks = 89
      p.hp = 0.001
      step(g, {
        x: 0,
        y: 0,
        guard: false,
        run: false,
        push: false,
        attack: false,
        aim: { ...p, x: p.x + 2 },
      })
    }
    advanceItems(g, false)
    const torch = [...p.items, ...g.props.flatMap((b) => b.items)].find((s) => s.id === 'fire')
    expect(torch?.litUntil).toBe(0)
    expect(contacts(g)).toHaveLength(1)
    expect(contacts(g)[0]!.material).toBe('smoke')
    expect(contacts(g)[0]!.x).toBeCloseTo(x)
    p.x += 3
    const sprite = vi.spyOn(paint, 'sprite')
    const lamp = vi.spyOn(paint, 'lamp')
    expect(spray(paint, g, camera, 128)).toBe(1)
    expect(sprite.mock.calls[0]![0]).toBeCloseTo(x)
    g.tick += 9
    expect(spray(paint, g, camera, 128)).toBeGreaterThan(1)
    g.tick += 15
    expect(spray(paint, g, camera, 128)).toBe(0)
    expect(lamp).not.toHaveBeenCalled()
  })

it('20C　炉が燃え尽きても干し肉を加工する時間や消火の煙が二重にならない', () => {
  const { g, door, camera, paint } = setup()
  door.kind = 'hearth'
  door.fuel = g.time + 1
  door.stage = 20
  door.ready = g.time
  g.time += 2
  advanceItems(g, false)
  advanceItems(g, false)
  expect(door.stage).toBe(19)
  expect(door.fuel).toBe(0)
  expect(contacts(g)).toHaveLength(1)
  expect(spray(paint, g, camera, 128)).toBe(1)
})
