import { expect, test, vi } from 'vitest'
import { obstruction } from '../src/game/airspace'
import { collapse } from '../src/game/build'
import { advanceItems, stack } from '../src/game/items'
import { actions, advanceLife } from '../src/game/life'
import { sound, type Game, type Pos, type Prop } from '../src/game/model'
import { step, start } from '../src/game/simulation'
import { footMaterial, footprint } from '../src/game/traces'
import { parse } from '../src/save/check'
import { contact } from '../src/game/contacts'
import { compose } from '../src/view/scene'
import { Paint, type Camera } from '../src/view/paint'
import { mat } from '../src/view/palette'
import { limit } from '../src/view/pixels'
import { cosB, projection, sinB } from '../src/view/projection'
import { downpour, drops } from '../src/view/rainfall'
import { cutGutter, gutter, weather } from '../src/view/weather'
import { valley518 } from './valleyFixture'
import { covered, outlet, rainHeight, muddy } from '../src/world/rain'
import { addProp, nearby } from '../src/world/space'
import { savedVillage } from './saveFixture'

const valley = valley518()
function rain() {
  const g = start(structuredClone(valley), 518, '従士')
  g.weather = '雨'
  return g
}
function camera({ x, y }: Pos): Camera {
  return { x, y, k: 24, alpha: 0, low: false, angle: 30 }
}
function checkHeight(g: Game, p: Pos, expected: number) {
  const height = rainHeight(p.x, p.y, g.houses, nearby(g, p, 0))
  expect(height).toBeCloseTo(expected, 5)
  expect(covered(g, p)).toBe(expected > 0)
  const hit = obstruction(g, p, p, 12, 0, 0)
  expect(hit <= 1 ? 12 * (1 - hit) : 0).toBeCloseTo(height, 5)
}

test('P05 教会の棟・斜面・正面の軒と回廊の高さは降下時の衝突と一致する', () => {
  const g = rain()
  checkHeight(g, { x: 588, y: 1500, floor: 0 }, 8.96)
  checkHeight(g, { x: 588, y: 1506.42, floor: 0 }, 8.96)
  checkHeight(g, { x: 590, y: 1506.42, floor: 0 }, 8.96 - (3.56 * 2) / 3.55)
  checkHeight(g, { x: 593.93, y: 1506.42, floor: 0 }, 3.35)
  checkHeight(g, { x: 590, y: 1506.5, floor: 0 }, 0)
  const roof = g.props.find((b) => b.id === 'D-cloister')!
  checkHeight(g, roof, 3.46)
  const c = camera(roof)
  const p = new Paint()
  p.start(c, 28 / 30)
  const lines = vi.spyOn(p, 'rod')
  expect(drops(p, c, g.houses, [roof], [], 10, 10)).toBe(0)
  roof.hp = 0
  checkHeight(g, roof, 0)
  expect(drops(p, c, g.houses, [roof], [], 10, 10)).toBeGreaterThan(0)
  expect(
    lines.mock.calls.some(([x, y, z]) => x === roof.x && y === roof.y && z > 0 && z < 3.46),
  ).toBe(true)
})

test('増築した屋根は崩落した瞬間から滴り、衣服と火を濡らす。建て直すと止まる', () => {
  const g = savedVillage()
  g.weather = '雨'
  const roof: Prop = { ...g.props[0]!, kind: 'roof', name: '屋根', hp: 60, supports: [], items: [] }
  g.props = [roof]
  const torch = stack('brand', 'torch')
  torch.slot = 'off'
  torch.litUntil = g.time + 300
  g.player.items = [torch]
  const c = camera(roof)
  const p = new Paint()
  g.tick = 4
  collapse(g)
  g.tick = 27
  collapse(g)
  checkHeight(g, roof, 2.625)
  advanceLife(g, false, false)
  advanceItems(g, false)
  expect(g.player.wet).toBe(0)
  expect(torch.litUntil).toBeGreaterThan(g.time)
  g.tick++
  collapse(g)
  checkHeight(g, roof, 0)
  advanceLife(g, false, false)
  advanceItems(g, false)
  expect(g.player.wet).toBeGreaterThan(0)
  expect(torch.litUntil).toBe(0)
  p.start(c, g.tick / 30)
  expect(drops(p, c, [], g.props, [], 10, 10)).toBe(1)
  addProp(g, { ...roof, id: 'replacement', hp: 60 })
  checkHeight(g, roof, 2.625)
  expect(drops(p, c, [], g.props, [], 10, 10)).toBe(0)
})

test.each(['教会の雨樋', '雨樋', '町の雨樋'])(
  '%s は鎖の操作前後で滴・飛沫・音の位置が一致し、晴れたら止まる',
  (name) => {
    const g = rain()
    const b = g.props.find((v) => v.name === name)!
    Object.assign(g.player, { x: b.x, y: b.y + 0.5 })
    const c = camera(b)
    const p = new Paint()
    const lines = vi.spyOn(p, 'rod')
    const floor = vi.spyOn(p, 'ground')
    for (const x of [b.x, b.x + 3]) {
      if (x !== b.x) actions(g, b)[0]!.start()
      lines.mockClear()
      floor.mockClear()
      g.noises = []
      g.tick += 83
      p.start(c, g.tick / 30)
      drops(p, c, g.houses, [], [b], 1, 1)
      expect(lines.mock.calls[0]?.slice(0, 2)).toEqual([x, b.y])
      g.tick += 7
      advanceLife(g, false, false)
      expect(g.noises).toContainEqual({
        name: '落水',
        radius: 12,
        x,
        y: b.y,
        tick: g.tick,
        floor: b.floor,
      })
      p.start(c, g.tick / 30)
      weather(p, g, c, g.houses, [b])
      expect(floor.mock.calls.filter((a) => a[6] === mat.ring).map((a) => a.slice(0, 2))).toEqual([
        [x, b.y],
      ])
    }
    g.noises = []
    g.weather = '晴れ'
    g.tick += 90
    advanceLife(g, false, false)
    actions(g, b)[0]!.start()
    expect(g.noises.some((v) => v.name === '落水')).toBe(false)
  },
)

test('軒を退けると留め金と引き輪を残し、離れた滴は同じ位置に落ちる', () => {
  const g = rain()
  const p = new Paint()
  const rings = vi.spyOn(p, 'sprite')
  const rod = vi.spyOn(p, 'rod')
  for (const source of g.props.filter((v) => v.name.endsWith('雨樋'))) {
    const c = camera(source)
    const cut = new Set([source.id])
    const ring: number[] = []
    for (const open of [false, true]) {
      const b = { ...source, open }
      p.start(c, 70 / 30)
      rings.mockClear()
      rod.mockClear()
      gutter(p, g, b, true)
      ring.push(rings.mock.calls.find((a) => a[6] === mat.ring)![2])
      expect(rod.mock.calls.every((a) => Math.max(a[2], a[2] + a[5]) < 1)).toBe(true)
      p.start(c, 70 / 30)
      drops(p, c, g.houses, [], [b], 1, 1)
      expect(p.count).toBe(1)
      p.start(c, 70 / 30)
      expect(drops(p, c, g.houses, [], [b], 1, 1, 1, cut)).toBe(1)
      expect(p.count).toBe(0)
      p.start(c, 83 / 30)
      rod.mockClear()
      drops(p, c, g.houses, [], [b], 1, 1)
      drops(p, c, g.houses, [], [b], 1, 1, 1, cut)
      expect(rod.mock.calls).toHaveLength(2)
      expect(rod.mock.calls[1]).toEqual(rod.mock.calls[0])
    }
    expect(ring[1]).toBeLessThan(ring[0]!)
  }
})

test('柱から離れた樋の端も、首に重なる角度だけ退ける', () => {
  const g = rain()
  const p = new Paint()
  const cut = new Set<string>()
  const church = g.houses.find((h) => h.name === '教会')!
  for (const b of g.props.filter((v) => v.name.endsWith('雨樋'))) {
    const chapel = b.name === '教会の雨樋'
    const front = { ...b, y: b.y + 1 }
    p.start(camera(front), 0)
    expect(cutGutter(p, b, front, g.houses, cut)).toBe(false)
    expect(cutGutter(p, b, front, g.houses, new Set([church.id]))).toBe(chapel)
    for (const k of [12, 16, 24])
      for (const angle of [30, 120, 210, 300]) {
        p.start({ ...camera(b), angle, k }, 0)
        const tip = outlet(b)
        const lens = projection(angle, k)
        const neck = lens.unproject(0, -1.47 * k * cosB, tip.z + 0.23 + 0.36 * 0.8)
        const under = {
          floor: b.floor,
          x: b.x + (chapel ? 3.84 : 6) * 0.8 - neck.x,
          y: b.y - (chapel ? 0.28 : 1) * 0.8 - neck.y,
        }
        expect(cutGutter(p, b, under, g.houses, cut)).toBe(true)
      }
  }
})

test('雨の泥跡は前庭に残り、石敷きの玄関、荷車の通り道、屋根を失った回廊では途切れる', () => {
  const g = rain()
  expect(muddy(g, 588, 1510)).toBe(true)
  expect(muddy(g, 588, 1507.6)).toBe(false)
  expect(muddy(g, 603, 1488)).toBe(false)
  const roof = g.props.find((b) => b.id === 'D-cloister')!
  roof.hp = 0
  expect(muddy(g, roof.x, roof.y)).toBe(false)
  expect(footMaterial(g, roof)).toBe('stone')
  expect(footMaterial(g, { ...roof, x: roof.x + roof.w / 2 + 0.04 })).toBe('stone')
})

test('切取時にも屋根内に雨筋を描かず、倍率や負荷に応じて画素寸法と上限を守る', () => {
  const g = rain()
  const roofs = g.props.filter((b) => b.kind === 'roof')
  const p = new Paint()
  const lines = vi.spyOn(p, 'rod')
  for (const k of [12, 16, 24])
    for (const low of [true, false]) {
      const c = { ...camera(g.props.find((b) => b.id === 'D-cloister')!), k, low }
      const budget = low ? limit.low.rain : limit.normal.rain
      lines.mockClear()
      p.start(c, 0.41)
      downpour(p, c, g.houses, roofs, budget)
      const seen = lines.mock.calls
      expect(seen.length).toBeGreaterThan(0)
      expect(seen.length).toBeLessThanOrEqual(budget)
      expect(
        seen.every(([x, y, z, , , rise, width]) => {
          const length = rise * k * Math.sqrt(1 - sinB * sinB)
          return (
            z > 0 &&
            width * k === 1 &&
            length >= 1.999 &&
            length <= 5.001 &&
            !rainHeight(x, y, g.houses, roofs)
          )
        }),
      ).toBe(true)
      lines.mockClear()
      downpour(p, { ...c, x: c.x + 0.1 }, g.houses, roofs, budget)
      const kept = new Set(seen.map((a) => a[0]))
      expect(lines.mock.calls.filter((a) => kept.has(a[0])).length).toBeGreaterThan(
        seen.length * 0.9,
      )
    }
})

test('P07 飛沫と煙は同じ上限を守り、満灯の部屋でも手持ち灯は消さない', () => {
  const g = rain()
  g.weather = '晴れ'
  const p = new Paint()
  const fire = g.props.find((b) => b.kind === 'torch')!
  // 集落灯とは別の篝火を48本焚いて、煙と火の粉が上限を満たす配置を保つ。
  const other = Array.from({ length: 48 }, (_, i) => ({ ...fire, id: 'brazier-' + i }))
  for (const low of [true, false]) {
    const c = { ...camera(fire), low }
    const cap = limit[low ? 'low' : 'normal']
    p.start(c, 0)
    weather(p, g, { ...c, x: c.x + 52 }, [], other)
    expect(p.count).toBe(0)
    g.noises = [{ ...fire, radius: 8, name: '盾を弾く', tick: g.tick }]
    weather(p, g, c, [], other)
    expect(p.count).toBeLessThanOrEqual(cap.particles)
    expect(p.count).toBeGreaterThanOrEqual(cap.particles - 1)
    for (let i = 0; i < 9; i++) p.lamp(32, i, 4)
    p.lamp(12, 2, 1, 1, true)
    expect(p.used).toBe(cap.lights)
    expect(p.lamps[(p.used - 1) * 4]).toBe(12)
    g.noises = []
  }
})

test('水馬の威嚇には水滴を出さず、着水音に合わせて同じ座標から水上だけに輪を広げる', () => {
  const g = savedVillage(),
    p = new Paint()
  g.generatorVersion = 5
  g.tick = 8
  const loc = { x: 2010.31, y: 1614.07, floor: 0 }
  const c = camera(loc)
  const faces = vi.spyOn(p, 'quad')
  function draw(name: string) {
    faces.mockClear()
    p.start(c, g.tick / 30)
    g.noises = []
    sound(g, loc, name, 8).tick = 0
    weather(p, g, c, [], [])
    return faces.mock.calls.filter((q) => q[10] === mat.ring)
  }
  for (const name of ['水草が揺れる', '水門', '取水板', '水を飲む']) {
    draw(name)
    expect(p.count).toBe(0)
  }
  for (const name of ['着水音', '石の着水音', '棒で水を打つ', '水音']) {
    const rings = draw(name)
    expect(rings).toHaveLength(2)
    for (const [x, y, , w, , , , h] of rings) {
      expect(Math.min(y, y + h)).toBeCloseTo(1614)
      expect(y).toBeCloseTo(loc.y + 0.364)
      expect(Math.abs(x - loc.x)).toBeCloseTo(0.364)
      expect(Math.min(x, x + w)).toBeGreaterThanOrEqual(loc.x - 0.365)
    }
  }
})

test('22B 稼働中の水車と落水の飛沫を火花と合算し、満杯でも波紋を残す', () => {
  const g = rain()
  g.weather = '晴れ'
  g.actors = []
  g.tick = 200
  const wheel = g.props.find((b) => b.kind === 'facility' && b.name === '水車')!
  Object.assign(g.player, { x: wheel.x - 1.3, y: wheel.y })
  wheel.stage = 1
  wheel.ready = g.time + 100
  const c = camera(g.player)
  let sparks = 0,
    splashes = 0,
    rings = 0
  const draw = compose((p, opaque) => {
    sparks = splashes = rings = 0
    for (let i = opaque * 28; i < p.count * 28; i += 28) {
      const color = p.data[i + 4],
        layer = p.data[i + 3]
      if (layer === mat.ring) rings++
      if (color === 0xffffff && layer === 0) splashes++
      if (color === 0xfff4b3 || color === 0xffae49) sparks++
    }
  })
  draw(g, c)
  expect(splashes).toBe(7)
  draw(g, { ...c, x: wheel.x + 24 })
  expect(splashes).toBe(0)
  sound(g, wheel, '落水', 8)
  for (let i = 0; i < 50; i++) contact(g, 'metal', g.player, 1.1, 0.01 * i)
  for (const options of [c, { ...c, low: true }, { ...c, level: 1 }]) {
    draw(g, options)
    expect(sparks).toBe(options === c ? 256 : 128)
    expect(splashes).toBe(0)
    expect(rings).toBe(1)
  }
})

test('22B 溢れた落水の初滴と庇の雫を区別し、床の波紋だけ別枠にする', () => {
  const g = rain()
  const p = new Paint()
  const c = { ...camera(g.player), low: true }
  p.start(c, 0)
  g.weather = '晴れ'
  for (let i = 0; i < 20; i++) sound(g, g.player, '落水', 8)
  weather(p, g, c, [], [])
  expect(p.count).toBe(128 + 20)
  const roof = { ...g.props.find((b) => b.kind === 'roof')!, x: c.x, y: c.y, hp: 0, w: 1, h: 1 }
  for (const cap of [0, 1]) {
    p.start(c, 0)
    drops(p, c, [], [roof], [], 1, 1, cap)
    expect(p.count).toBe(1 + cap)
  }
})

test('20C　足跡は雨の土で着地した方向。晴れていた時や石床の足音には残さない', () => {
  const g = rain()
  Object.assign(g.player, { x: 588, y: 1511 })
  const walk = (x: number, y: number) =>
    step(g, {
      x,
      y,
      aim: { ...g.player, x: g.player.x + 2 },
      guard: false,
      push: false,
      attack: false,
      run: false,
    })
  for (let i = 0; i < 13; i++) walk(0, -1)
  const first = g.noises.findLast((n) => n.name === '足音')!
  expect(footprint(first)).toBeCloseTo(-Math.PI / 2)
  for (let i = 0; i < 12; i++) walk(0, -1)
  sound(g, g.player, '落水', 4)
  walk(1, 0)
  const second = g.noises.findLast((n) => n.name === '足音')!
  expect(footprint(second)).toBe(0)
  expect(second.tick - first.tick).toBe(13)
  const h = parse(JSON.stringify(g))
  expect(h.noises).toEqual(g.noises)
  expect(h.noises.every((n) => footprint(n) === undefined)).toBe(true)
  walk(1, 0)
  step(h, {
    x: 1,
    y: 0,
    aim: { ...h.player, x: h.player.x + 2 },
    guard: false,
    push: false,
    attack: false,
    run: false,
  })
  expect(h.actors).toEqual(g.actors)
  g.weather = '晴れ'
  for (let i = 0; i < 12; i++) walk(-1, 0)
  g.weather = '雨'
  const dry = g.noises.findLast((n) => n.name === '足音')!
  expect(footprint(dry)).toBeUndefined()
  expect(footMaterial(g, dry)).toBe('earth')
  expect(footMaterial(g, { ...dry })).toBe('mud')
  Object.assign(g.player, { x: 588, y: 1508.5 })
  for (let i = 0; i < 13; i++) walk(0, -1)
  const last = g.noises.findLast((n) => n.name === '足音')!
  expect(last.tick).toBe(52)
  expect(footprint(last)).toBeUndefined()
})

test('22B　雨樋の飛沫は格子越しに届く音や再開した時の記録からは作らない', () => {
  const g = rain()
  g.weather = '晴れ'
  const grate = g.props.find((p) => p.kind === 'facility' && p.name === '鐘楼の格子')!
  const below = grate.to!
  sound(g, grate, '落水', 12)
  expect(g.noises.map((n) => n.floor)).toEqual([0, below.floor])
  const p = new Paint()
  function count(world: Game, at: Pos) {
    const c = camera(at)
    Object.assign(world.player, { x: at.x, y: at.y, floor: at.floor })
    p.start(c, world.tick / 30)
    weather(p, world, c, [], [])
    return p.count
  }
  expect(count(g, grate)).toBeGreaterThan(0)
  const loaded = parse(JSON.stringify(g))
  expect(loaded.noises).toEqual(g.noises)
  expect(count(loaded, grate)).toBe(0)
  expect(count(g, below)).toBe(0)
})
