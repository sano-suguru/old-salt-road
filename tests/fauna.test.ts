import { expect, it } from 'vitest'
import type { Actor } from '../src/game/model'
import { start } from '../src/game/simulation'
import {
  hare,
  horseHead,
  horseLeg,
  horseNeck,
  horseTrunk,
  houndHead,
  houndTrunk,
  lizardHead,
  wolfHead,
} from '../src/view/bodies'
import { figure } from '../src/view/figures'
import { Paint } from '../src/view/paint'
import { mat, palette, size } from '../src/view/palette'
import { telegraph } from '../src/view/threat'
import type { Volume } from '../src/view/volume'
import { extent, highest, lowest, parts, picture, type Part } from './parts'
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
  let clock = 0
  // 1 tick進めて描く。姿勢は時間で滑らかに移る。
  function pose(ticks = 1, flash = true) {
    for (let i = 0; i < ticks; i++) {
      clock++
      p.start({ ...spawn, k: 24, low: false, angle: 30, alpha: 0, flash }, clock / 30, g)
      p.faces = []
      figure(p, g, a, false)
    }
    return parts(p.volumes)
  }
  return { a, g, p, pose }
}
const only = (list: Part[], model: Volume) => list.filter((part) => part.model === model)

// 体の右（+y）にある前脚の先。
const hoof = (list: Part[]) =>
  Math.max(
    ...only(list, horseLeg('war', false, true))
      .map(extent)
      .filter((e) => e.low[1] > 100)
      .map((e) => e.low[2]),
  )

it('軍馬は突進前の30 tickで右前脚を2回上げ、地面をかく', () => {
  const { a, pose } = fixture('首のない軍馬')
  const rest = pose(20)
  a.combat = { special: 'charge', dash: 10 }
  const ground = hoof(rest)
  const heights = Array.from({ length: 30 }, (_, t) => {
    a.windup = 30 - t
    return hoof(pose()) - ground
  })
  const lifts = heights.filter((h, i) => h > 0.15 && (heights[i - 1] ?? 0) <= 0.15)
  expect(lifts).toHaveLength(2)
  expect(Math.max(...heights)).toBeGreaterThan(0.3)
  expect(heights.at(-1)).toBeLessThan(0.08)
})

it('猟犬は構えると頭と背を下げ、噛みつく鼻先は射程の付近で止まる', () => {
  const { a, pose } = fixture('死んだ猟犬')
  const still = pose(10)
  const back = highest(only(still, houndTrunk()))
  a.windup = 14
  const low = pose(12)
  expect(highest(only(low, houndTrunk()))).toBeLessThan(back - 0.02)
  a.windup = 0
  a.cooldown = 33
  const [head] = only(pose(2), houndHead())
  const nose = extent(head!).high[0] - a.x
  expect(nose).toBeGreaterThan(0.95)
  expect(nose).toBeLessThanOrEqual(1.25)
})

it('軍馬の突進予告は残りの移動距離に合わせて幅1.2 mで表示する。既定では描かない', () => {
  const { a, g, p, pose } = fixture('首のない軍馬')
  a.combat = { special: 'charge', dash: 10 }
  a.windup = 12
  pose()
  expect(p.faces.some((f) => f[10] === mat.warning)).toBe(false)
  for (const d of [10, 2, 0.2]) {
    a.combat.dash = d
    p.faces = []
    telegraph(p, g, a)
    const lanes = p.faces.filter((f) => f[9] === 0xffd469 && f[3] === d && f[10] === mat.warning)
    expect(lanes).toHaveLength(2)
    expect(lanes[0]![0]).toBeCloseTo(a.x)
    expect(lanes[1]![1] - lanes[0]![1]).toBeCloseTo(1.2)
  }
})

it('浅瀬では縄と指だけを見せ、水音の後は手から浮かぶ。予備動作は待たずに立つ', () => {
  const { a, g, p, pose } = fixture('溺死者', 2500, 1613)
  const submerged = pose()
  expect(p.faces.filter((f) => f[10] === mat.ring)).toHaveLength(0)
  expect(submerged.length).toBeGreaterThan(1)
  expect(highest(submerged)).toBeLessThan(0.4)
  a.search = 180
  g.tick += 9
  const rising = pose()
  expect(highest(rising)).toBeGreaterThan(highest(submerged) + 0.1)
  expect(highest(rising)).toBeLessThan(1.4)
  a.windup = 24
  expect(highest(pose())).toBeGreaterThan(1.4)
  a.search = a.windup = 0
  a.y = 1608
  expect(highest(pose())).toBeGreaterThan(1.4)
})

it('人狼は人の服で立ち、変身中に背を起こす。獣は四つ足で歩き、攻撃前に後ろ脚で立つ', () => {
  const { a, pose } = fixture('人狼')
  expect(only(pose(), wolfHead())).toHaveLength(0)
  a.combat = { special: 'shift', beast: true }
  expect(only(pose(), wolfHead())).toHaveLength(1)
  a.combat = { beast: true }
  const down = highest(pose(30))
  a.windup = 14
  const up = highest(pose(14))
  expect(up).toBeGreaterThan(down + 0.5)
  a.windup = 0
  expect(highest(pose(30))).toBeCloseTo(down, 0)
})

it('昼の水馬は水面に背だけを出す。暗くなると全身を現し、渡守の馬とは別の姿になる', () => {
  const { a, g, p, pose } = fixture('水馬', 2500, 1613)
  g.player.x += 25
  g.time = 12 * 3600
  const wet = pose()
  expect(only(wet, horseHead('drowned'))).toHaveLength(0)
  expect(highest(wet)).toBeLessThan(0.6)
  g.time = 19 * 3600
  const full = pose()
  expect(only(full, horseHead('drowned'))).toHaveLength(1)
  expect(highest(full)).toBeGreaterThan(1.7)
  a.name = '渡守の馬'
  const tame = pose()
  expect(only(tame, horseTrunk('drowned'))).toHaveLength(0)
  expect(only(tame, horseNeck('work'))).toHaveLength(1)
  expect(highest(tame)).toBeGreaterThan(1.7)
  expect(p.faces).toHaveLength(0)
})

it('バジリスクが頭を上げると視線は半角25度、半径7m。遮蔽板を越えない', () => {
  const { a, g, p, pose } = fixture('バジリスク')
  const head = () => highest(only(pose(30), lizardHead()))
  const belly = head()
  a.combat = { stare: 60 }
  expect(head()).toBeGreaterThan(belly + 0.4)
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
it('馬と猟犬の足先は歩いても走っても地面に着き、沈み込まない。止まれば脚が動かない', () => {
  for (const [name, model, speeds] of [
    ['首のない軍馬', horseLeg('war', false, true), [1.4, 6]],
    ['渡守の馬', horseLeg('work', false, true), [1.2]],
    ['死んだ猟犬', undefined, [1.2, 5]],
  ] as const) {
    for (const speed of speeds) {
      const { a, pose } = fixture(name)
      a.moving = true
      const hoofs: number[] = []
      for (let t = 0; t < 60; t++) {
        a.x += speed / 30
        const body = pose()
        if (t > 20) hoofs.push(lowest(model ? only(body, model) : body))
      }
      expect(Math.min(...hoofs), name).toBeGreaterThan(-0.1)
      expect(Math.min(...hoofs), name).toBeLessThan(0.08)
      a.moving = false
      pose(40)
      const rest = lowest(pose())
      expect(lowest(pose(5)), name).toBeCloseTo(rest, 2)
    }
  }
})

it('霧の中の発光オブジェクトは小さな一枚絵だけで、周囲を照らさない', () => {
  const { a, p, pose } = fixture('鬼火')
  expect(pose()).toHaveLength(0)
  expect(p.faces).toHaveLength(0)
  a.moving = true
  expect(pose()).toHaveLength(0)
  expect(p.faces).toHaveLength(1)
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
    p.start({ ...g.player, angle: 210, low: true, k: 24, alpha: 0, flash: false }, i / 12)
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

it('兎は被弾で頭を伏せ、倒れると横になる。点滅を切っても姿勢を区別できる', () => {
  const { a, p, pose } = fixture('兎')
  const still = highest(pose(10, false))
  a.hp = 4
  a.hit = 6
  const hurt = pose(4, false)
  expect(highest(hurt)).toBeLessThan(still)
  expect(hurt.every((part) => part.dress.flash === 0)).toBe(true)
  const shape = picture(p)
  expect(pose(1).every((part) => part.dress.flash > 0)).toBe(true)
  expect(picture(p)).not.toEqual(shape)
  a.hp = 0
  a.hit = 0
  const fallen = pose(1, false)
  expect(only(fallen, hare('body'))).toHaveLength(1)
  expect(highest(fallen)).toBeLessThan(still - 0.04)
  // 血痕を切っているので、死体の下に血だまりを描かない。
  expect(p.faces.some((f) => f[10] === mat.blood)).toBe(false)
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
  for (const k of [20, 24, 32]) {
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
