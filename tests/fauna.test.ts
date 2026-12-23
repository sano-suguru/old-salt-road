import { expect, it } from 'vitest'
import type { Actor } from '../src/game/model'
import { start } from '../src/game/simulation'
import { feet, figure } from '../src/view/figures'
import { cream, Paint, tone } from '../src/view/paint'
import { mat, palette, size } from '../src/view/palette'
import { telegraph } from '../src/view/threat'
type Face = Parameters<Paint['quad']>
class Capture extends Paint {
  faces: Face[] = []
  override quad(...face: Face) {
    this.faces.push(face)
  }
}
function fixture(name: string, x = 100, y = 100) {
  const spawn = { x, y, floor: 0 }
  const a: Actor = {
    id: 'm7',
    name,
    home: spawn,
    ...spawn,
    hp: 62,
    items: [],
    angle: 0,
  }
  const g = start({ spawn, houses: [], props: [], roads: [], actors: [a] }, 1, '従士')
  const p = new Capture()
  function pose(t = 0, angle = 30, flash = true) {
    p.start({ ...spawn, k: 16, low: true, angle, alpha: 0, flash }, t)
    p.faces = []
    figure(p, g, a, false)
    return p.faces
  }
  return { a, g, p, pose }
}
const tips = (faces: Face[]) => faces.filter((f) => f[9] === 0xadcdc2)
function high(faces: Face[]) {
  return Math.max(...faces.map((f) => f[2] + Math.max(f[5], 0) + Math.max(f[8], 0)))
}
it('軍馬は突進前の30 tickで右前脚を2回上げ、地面をかく', () => {
  const { a, pose } = fixture('首のない軍馬')
  a.combat = { special: 'charge', dash: 10 }
  const hoof = Array.from({ length: 30 }, (_, t) => {
    a.windup = 30 - t
    const top = pose().find((f) => f[9] === tone(cream, 1.13))!
    return { x: top[0] + top[3] / 2, z: top[2] }
  })
  const ground = hoof[0]!
  let lifts = 0
  for (let t = 1; t < hoof.length; t++) {
    const prev = hoof[t - 1]!,
      now = hoof[t]!
    if (t % 2) expect(now).toEqual(prev)
    if (now.z > ground.z && prev.z === ground.z) lifts++
    if (now.x < prev.x) expect(now.z).toBeCloseTo(ground.z)
  }
  expect(lifts).toBe(2)
  expect(Math.max(...hoof.map((h) => h.z)) - ground.z).toBeGreaterThan(0.3)
  expect(hoof.at(-1)!.z).toBeCloseTo(ground.z)
})

it('猟犬は2 tickごとに頭を下げ、攻撃時にも鼻先が射程を超えない', () => {
  const { a, pose, p } = fixture('死んだ猟犬')
  const eyes = Array.from({ length: 14 }, (_, t) => {
    a.windup = 14 - t
    return pose().find((f) => f[9] === tone(cream, 1.13))![2]
  })
  for (let t = 1; t < eyes.length; t++) {
    if (t % 2) expect(eyes[t]).toBe(eyes[t - 1])
    else expect(eyes[t]).toBeLessThan(eyes[t - 1]!)
  }
  expect(eyes[0]! - eyes.at(-1)!).toBeGreaterThan(0.3)
  a.windup = 0
  a.cooldown = 33
  const nose = pose().filter((f) => f[9] === tone(0x242127, 1.13))
  const reach = Math.max(...nose.map((f) => f[0] + f[3])) - feet(p, a.x, a.y).x
  expect(reach).toBeGreaterThan(1.18)
  expect(reach).toBeLessThanOrEqual(1.2 + 1e-9)
})
it('軍馬の突進予告は残りの移動距離に合わせて幅1.2 mで表示する', () => {
  const { a, p, pose } = fixture('首のない軍馬')
  a.combat = { special: 'charge', dash: 10 }
  a.windup = 12
  for (const d of [10, 2, 0.2]) {
    a.combat.dash = d
    pose()
    const lanes = p.faces.filter((f) => f[9] === 0xffd469 && f[3] === d && f[10] === mat.warning)
    expect(lanes).toHaveLength(2)
    expect(lanes[0]![0]).toBeCloseTo(a.x)
    expect(lanes[1]![1] - lanes[0]![1]).toBeCloseTo(1.2)
  }
})
it('浅瀬では縄だけを見せ、水音の後は手から浮かぶ。予備動作は待たずに立つ', () => {
  const { a, g, p, pose } = fixture('溺死者', 2500, 1613)
  const submerged = pose()
  expect(submerged.filter((f) => f[10] === mat.ring)).toHaveLength(0)
  expect(submerged.filter((f) => f[9] === 0xe4bc76).length).toBeGreaterThan(8)
  expect(high(submerged)).toBeLessThan(0.3)
  expect(p.people.count).toBe(0)
  a.search = 180
  g.tick += 9
  expect(high(pose())).toBeGreaterThan(0.4)
  expect(p.people.count).toBe(0)
  a.windup = 24
  pose()
  expect(p.people.count).toBe(1)
  a.search = a.windup = 0
  a.y = 1608
  pose()
  expect(p.people.count).toBe(1)
})
it('猟犬は伏せ、人狼は立ち上がる。変身中には人の胴と耳だけが現れる', () => {
  const { a, p, pose } = fixture('死んだ猟犬')
  const hunt = high(pose())
  a.windup = 3
  expect(high(pose())).toBeLessThan(hunt)
  a.name = '人狼'
  a.combat = { special: 'shift' }
  const shift = pose()
  expect(p.people.count).toBe(1)
  expect(shift.some((f) => f[10] === mat.ring)).toBe(false)
  a.combat = { beast: true }
  const upright = high(pose())
  expect(p.people.count).toBe(0)
  a.windup = 0
  expect(upright).toBeGreaterThan(high(pose()) + 0.38)
})
it('昼の水馬は水面に背だけを出す。暗くなると歯の水草、渡守の馬には遠方でも鈴', () => {
  const { a, g, pose } = fixture('水馬', 2500, 1613)
  g.player.x += 25
  g.time = 12 * 3600
  expect(high(pose())).toBeLessThan(0.4)
  g.time = 19 * 3600
  const wet = pose()
  expect(high(wet)).toBeGreaterThan(2)
  expect(wet.some((f) => f[9] === 0x97bd4e)).toBe(true)
  expect(tips(wet)).toHaveLength(2)
  expect(tips(wet).every((f) => f[5] > 0.16)).toBe(true)
  a.windup = 20
  const lowered = pose()
  expect(high(lowered)).toBeLessThan(high(wet) - 0.33)
  expect(tips(lowered)).toHaveLength(2)
  expect(tips(lowered).every((f) => f[3] < -0.2 && f[5] < 0.06)).toBe(true)
  a.name = '渡守の馬'
  a.windup = 0
  const bell = pose()
  expect(bell.some((f) => f[9] === 0x97bd4e)).toBe(false)
  expect(bell.some((f) => f[9] === tone(0xeebf55, 1.13))).toBe(true)
  expect(high(bell)).toBeCloseTo(high(wet), 1)
})
it('バジリスクが頭を上げると視線は半角25度、半径7m。遮蔽板を越えない', () => {
  const { a, g, p, pose } = fixture('バジリスク')
  const belly = high(pose())
  a.combat = { stare: 60 }
  expect(high(pose())).toBeGreaterThan(belly + 0.5)
  p.faces = []
  telegraph(p, g, a)
  const edge = p.faces[0]!
  expect(Math.hypot(edge[3], edge[4])).toBeCloseTo(7)
  expect(Math.atan2(edge[4], edge[3])).toBeCloseTo((-25 * Math.PI) / 180)
  g.props.push({
    id: 'door',
    name: '木戸',
    kind: 'door',
    hp: 40,
    items: [],
    floor: 0,
    w: 0.2,
    h: 5,
    x: 102,
    y: 100,
  })
  p.faces = []
  telegraph(p, g, a)
  expect(p.faces.every((f) => f[0] + f[3] < 102)).toBe(true)
  g.props[0]!.open = true
  p.faces = []
  telegraph(p, g, a)
  expect(p.faces[0]).toEqual(edge)
})
it('22mを越えてから歩行を簡略化し、予備から戻りの終端までは蹄と馬具を省かない', () => {
  const { a, g, pose } = fixture('首のない軍馬')
  const near = pose().length
  g.player.x += 23
  const far = pose().length
  expect(far).toBeLessThan(near)
  a.windup = 20
  a.combat = { special: 'charge', dash: 10 }
  expect(pose().length).toBeGreaterThan(near)
  a.windup = 0
  a.combat = {}
  a.cooldown = 1
  expect(pose()).toHaveLength(near)
  g.player.x -= 3
  a.cooldown = 0
  expect(pose()).toHaveLength(far)
  g.player.x -= 2
  expect(pose()).toHaveLength(near)
})
it('霧の中の発光オブジェクトは小さな一枚絵だけで、周囲を照らさない', () => {
  const { a, p, pose } = fixture('鬼火')
  expect(pose()).toHaveLength(0)
  a.moving = true
  expect(pose()).toHaveLength(1)
  expect(p.used).toBe(0)
  expect(p.faces[0]![10]).toBe(mat.glow)
})

it('発光オブジェクトの芯は全12コマで同じ位置に残り、薄い縁と上端の曲がりで揺れを出す', () => {
  const data = palette()
  const { a, g } = fixture('鬼火')
  a.moving = true
  const p = new Paint()
  const peaks = new Set<number>()
  for (let i = 0; i < 12; i++) {
    p.start({ ...g.player, angle: 210, low: true, k: 12, alpha: 0, flash: false }, i / 12)
    figure(p, g, a, false)
    expect(p.count).toBe(1)
    expect(p.used).toBe(0)
    const x = p.data[5]! * size,
      y = p.data[6]! * size
    expect([x, y]).toEqual([(i % 8) * 16, Math.floor(i / 8) * 16])
    const alpha = (u: number, v: number) =>
      data[4 * ((mat.glow * size + y + v) * size + x + u) + 3]!
    expect(alpha(7, 9)).toBe(255)
    expect(alpha(1, 9)).toBeGreaterThan(0)
    expect(alpha(1, 9)).toBeLessThan(96)
    peaks.add(Array.from({ length: 16 }, (_, u) => u).find((u) => alpha(u, 1) === 255) ?? -1)
  }
  expect(peaks.size).toBeGreaterThan(2)
  expect(peaks.has(-1)).toBe(false)
})

it('兎は被弾で耳を伏せ、横臥すると尾を残す。点滅と血痕を切っても姿勢を区別できる', () => {
  const { a, pose } = fixture('兎')
  for (const angle of [30, 120, 210, 300]) {
    a.hp = 12
    a.hit = 0
    const still = pose(0, angle, false)
    a.hp = 4
    a.hit = 6
    const hurt = pose(0, angle, false)
    expect(high(hurt)).toBeLessThan(high(still))
    const flash = pose(0, angle)
    expect(flash).not.toEqual(hurt)
    expect(high(flash)).toEqual(high(hurt))
    a.hp = 0
    const fallen = pose(0, angle, false)
    expect(high(fallen)).toBeLessThan(high(hurt))
    expect(fallen.some((face) => face[9] === 0x63281e)).toBe(false)
    expect(fallen.some((face) => face[9] === tone(0xfce3a4, 1.13))).toBe(true)
  }
})

it('閉じた戸の向こうや別の階に予告を出さない。倒れた瞬間にも消える', () => {
  const { a, g, p } = fixture('人狼')
  g.player.x += 1
  a.windup = 12
  a.combat = { beast: true, victim: g.player.id }
  const door = {
    id: 'door',
    name: '木戸',
    kind: 'door' as const,
    hp: 40,
    x: 100.5,
    y: 100,
    w: 0.15,
    h: 1.5,
    floor: 0,
    items: [],
    open: false,
  }
  g.props.push(door)
  const marks = () => {
    p.faces = []
    telegraph(p, g, a)
    return p.faces
  }
  expect(marks()).toHaveLength(0)
  door.open = true
  expect(marks().some((f) => f[10] === mat.ring)).toBe(true)
  a.floor = -1
  expect(marks()).toHaveLength(0)
  a.floor = 0
  a.hp = 0
  expect(marks()).toHaveLength(0)
  a.hp = 50
  a.windup = 0
  expect(marks()).toHaveLength(0)
})

it('目の前の一人を狙う打撃では構えた方向の左右にも届く縁を描く', () => {
  for (const [name, reach] of [
    ['人狼', 1.45],
    ['死んだ猟犬', 1.2],
    ['元衛兵', 1.1],
    ['這う死者', 1.1],
  ] as const) {
    const { g, p, a } = fixture(name)
    a.windup = 4
    a.combat = { victim: g.player.id }
    g.player.x += 1
    const marks = () => {
      p.faces = []
      telegraph(p, g, a)
      return p.faces.filter((f) => f[10] === mat.warning)
    }
    const strokes = marks()
    for (const side of [-1, 1])
      expect(
        strokes.some((f) => {
          const dx = f[0] + (f[3] + f[6]) / 2 - a.x,
            dy = f[1] + (f[4] + f[7]) / 2 - a.y
          return dx > 0.65 && side * dy > 0.45 && Math.hypot(dx, dy) <= reach
        }),
        name,
      ).toBe(true)
    g.player.x += 2
    expect(marks()).toEqual(strokes)
    a.combat.victim = 'other'
    expect(marks()).toHaveLength(2)
  }
})

it('巨人の攻撃範囲を全ズーム倍率で100度、半径2.8 mの円弧で表示する', () => {
  const { a, g, p } = fixture('納骨堂の巨人')
  a.windup = 18
  for (const k of [12, 16, 24]) {
    p.k = k
    p.faces = []
    telegraph(p, g, a)
    const points = p.faces.filter((f) => f[10] === mat.warning).slice(0, 21)
    expect(points).toHaveLength(21)
    for (const [index, f] of points.entries()) {
      const x = f[0] + (f[3] + f[6]) / 2 - a.x,
        y = f[1] + (f[4] + f[7]) / 2 - a.y
      expect(Math.hypot(x, y)).toBeCloseTo(2.8, 8)
      expect((Math.atan2(y, x) * 180) / Math.PI).toBeCloseTo(5 * index - 50, 8)
      expect(Math.hypot(f[3], f[4]) * k).toBeGreaterThan(1.9)
    }
  }
})
