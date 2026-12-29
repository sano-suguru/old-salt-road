import { describe, expect, it } from 'vitest'
import { Sight } from '../src/render/sight.ts'
import { Eye, ladder, steps } from '../src/view/camera.ts'
import { Framing, giant, narrow, tumbling, Watch, type Around } from '../src/view/framing.ts'
import { begun, done, ends } from '../src/world/fall.ts'
import { falls } from '../src/world/regions/falls.ts'
import { arena, hunting, mid, put, wall, type Arena } from './sim-arena.ts'

// 画面の引きと寄せ。
const plain: Around = {
  indoors: false,
  under: false,
  fight: false,
  vast: false,
  grand: false,
  tall: false,
  loom: 0,
  narrow: false,
}
const settle = (f: Framing, o: Partial<Around>, seconds: number) => {
  let step = 0
  for (let t = 0; t < seconds; t += 1 / 30) step = f.step({ ...plain, ...o }, 1 / 30)
  return step
}
// 主人公の目で見渡した後の、段とずれ。
const watch = (
  o: Arena,
  set: (g: ReturnType<typeof arena>) => void = () => {},
  seconds = 5,
  indoors = false,
  visible = true,
) => {
  const g = arena(o),
    { hero } = g.state,
    eye = { layer: 0, x: hero.x, y: hero.y, z: hero.z }
  set(g)
  const sight = new Sight(),
    w = new Watch()
  sight.look(g.space, { ...eye, facing: 0, storey: '', crouch: false }, 1, 18)
  let out = { step: 0, lean: { x: 0, y: 0 } }
  for (let t = 1; t < 1 + seconds; t += 1 / 30)
    out = w.look(g, eye, sight, () => visible, { indoors, under: false, angle: 0 }, t, 1 / 30)
  return out
}
const alarm = (g: ReturnType<typeof arena>) => put(g, 'walker', -10, 0, hunting(g))
const come = (g: ReturnType<typeof arena>) =>
  put(g, 'thatcher', 0, -12, { aloft: 10, mind: 'wander' })
const tower = (turn: number) =>
  watch({ lay: (s) => s.put('bloodTower', mid.x, mid.y - 9) }, (g) => {
    g.state.hero.facing = turn
  })
const corridor = (half: number) => {
  const g = arena({
      lay: (s) => {
        s.wall(wall(0, -half - 0.1, 9, 0.1))
        s.wall(wall(0, half + 0.1, 9, 0.1))
      },
    }),
    sight = new Sight()
  sight.look(g.space, { layer: 0, ...mid, z: 0, facing: 0, storey: '', crouch: false }, 1, 12)
  return narrow(sight)
}

describe('カメラの引きと寄せ', () => {
  it('視界外で追跡を始めた敵のせいで塔が見切れない', () => {
    const scene: Arena = { lay: (s) => s.put('bloodTower', mid.x, mid.y - 9) }
    expect(watch(scene, alarm, 5, false, false)).toEqual(watch(scene))
    expect(watch(scene, alarm).step).toBe(steps.open)
  })
  it('続けて揺れても中心から5画素以内に収まり、揺れを切ると追従だけが残る', () => {
    for (const k of ladder) {
      const eye = new Eye()
      eye.dir = 3
      eye.zoom = 2
      eye.jump({ ...mid, z: 0 })
      for (let i = 0; i < 5; i++) eye.shake(3, 15)
      for (let i = 0; i < 18; i++) {
        const p = eye.camera(k, 1 / 30, 1)
        expect(Math.hypot(p.x - mid.x, p.y - mid.y) * k).toBeLessThan(5)
        expect(eye.camera(k, 0, 0)).toMatchObject(mid)
      }
      expect(eye.zoom).toBe(2)
      expect(eye.dir).toBe(3)
    }
  })
  it('大きな物の前では引き、廊下では寄せ、どちらも決まった段だけを使う', () => {
    const f = new Framing()
    expect(settle(f, {}, 1)).toBe(steps.open)
    expect(settle(f, { grand: true }, 2)).toBe(steps.open - 1)
    expect(settle(f, {}, 3)).toBe(steps.open)
    expect(settle(f, { indoors: true }, 1)).toBe(steps.indoors)
    expect(settle(f, { indoors: true, narrow: true }, 2)).toBe(steps.indoors + 1)
    expect(settle(f, { under: true, vast: true }, 2)).toBe(steps.open - 1)
    const eye = new Eye()
    for (eye.zoom = 0; eye.zoom < 3; eye.zoom++)
      for (let s = 0; s < 6; s++) expect(ladder).toContain(eye.scale(s))
    eye.zoom = 1
    expect([steps.open - 1, steps.open, steps.indoors].map((s) => eye.scale(s))).toEqual([
      18, 24, 32,
    ])
  })
  it('一瞬の出入りでは切り替えず、戦いになるとすぐ通常へ戻す', () => {
    const f = new Framing()
    settle(f, {}, 1)
    expect(settle(f, { grand: true }, 0.3)).toBe(steps.open)
    settle(f, {}, 0.1)
    settle(f, { grand: true }, 2)
    expect(settle(f, {}, 1)).toBe(steps.open - 1)
    expect(settle(f, { grand: true, fight: true }, 0.4)).toBe(steps.open)
  })
  it('横穴で坑夫長が追い始めたり見えなくなったりしても、同じ倍率の間に別の段を挟まない', () => {
    for (const hz of [15, 30, 60]) {
      const f = new Framing()
      const mine = { ...plain, under: true, grand: true }
      expect(settle(f, mine, 1)).toBe(steps.open)
      for (const fight of [true, false])
        for (let i = 0; i < hz; i++) expect(f.step({ ...mine, fight }, 1 / hz)).toBe(steps.open)
    }
  })
  it('地下で追われている間は広間の境で切り替えず、高い敵には引き、廊下ではまた寄せる', () => {
    const f = new Framing()
    const mine = { ...plain, under: true }
    expect(settle(f, { ...mine, narrow: true }, 1)).toBe(steps.indoors + 1)
    const chase = { ...mine, fight: true }
    expect(settle(f, chase, 0.3)).toBe(steps.open)
    for (const vast of [true, false]) expect(f.step({ ...chase, vast }, 1 / 30)).toBe(steps.open)
    expect(settle(f, { ...chase, loom: 1 }, 0.3)).toBe(steps.open - 1)
    expect(settle(f, { ...mine, narrow: true }, 2)).toBe(steps.indoors + 1)
  })
  it('地上へ出た一枚目に地下の敵に合わせた引きと位置を持ち越さない', () => {
    const g = arena()
    const eye = { layer: 1, ...mid, z: 0 }
    put(g, 'golm', 12, 0, { layer: 1 })
    const sight = new Sight()
    const w = new Watch()
    const look = (t: number) =>
      w.look(
        g,
        eye,
        sight,
        (f) => f.layer === eye.layer,
        { indoors: false, under: !!eye.layer, angle: 0 },
        t / 30,
        1 / 30,
      )
    for (let i = 0; i < 30; i++) look(i)
    expect(look(30).lean.x).toBeGreaterThan(1)
    eye.layer = 0
    expect(look(31)).toMatchObject({ step: steps.open, lean: { x: 0, y: 0 } })
  })
  it('高い塔の近くでは大きく引き、頂の側へ中心を上げ、背を向けると戻す', () => {
    const front = tower(-Math.PI / 2)
    expect(front.step).toBe(steps.open - 2)
    expect(front.lean.y).toBeLessThan(-60)
    const back = tower(Math.PI / 2)
    expect(back.step).toBe(steps.open - 2)
    expect(Math.abs(back.lean.y)).toBeLessThan(1)
  })
  it('巨大な敵へ中心をずらし、追われている間はずらさない', () => {
    for (const kind of ['troll', 'wyvern', 'knell', 'congregation'])
      expect(giant(kind), kind).toBe(true)
    expect(giant('walker') || giant('wolfram') || giant('basilisk')).toBe(false)
    const calm = watch({}, (g) => put(g, 'troll', 18, 0))
    expect(calm.step).toBe(steps.open - 1)
    expect(calm.lean.x).toBeGreaterThan(20)
    const fight = watch({}, (g) => put(g, 'troll', 18, 0, hunting(g)))
    expect(fight.step).toBe(steps.open)
    expect(Math.abs(fight.lean.x)).toBeLessThan(1)
    expect(watch({}, (g) => put(g, 'walker', 18, 0)).step).toBe(steps.open)
  })
  it('家より高い敵と戦う間は、頭が入るまで引いて中心を上げる', () => {
    const fight = watch({}, (g) => put(g, 'knell', 0, -8, { ...hunting(g), form: { awake: 1 } }))
    expect(fight.step).toBe(steps.open - 1)
    expect(fight.lean.y).toBeLessThan(-1)
    // 手前に立つ敵は、もう画面に入っている。
    const front = watch({}, (g) => put(g, 'sexton', 0, 8, hunting(g)))
    expect(front.step).toBe(steps.open - 1)
    expect(Math.abs(front.lean.y)).toBeLessThan(1)
  })
  it('屋根より高い敵は、気づかれる前から中心を上げて全身を入れる', () => {
    const calm = watch({ time: 24 + 22 }, come)
    expect(calm.step).toBe(steps.open - 2)
    expect(calm.lean.y).toBeLessThan(-100)
    // 家に隠れている間は、主人公を画面の下へ追いやらない。
    const hiding = watch({ time: 24 + 22 }, come, 5, true)
    expect(Math.abs(hiding.lean.y)).toBeLessThan(47)
  })
  it('壁に挟まれた細長い所だけを廊下とみなす', () => {
    expect(corridor(1)).toBe(true)
    expect(corridor(2.5)).toBe(false)
  })
})

it('塔が倒れる途中に追われても画角を保ち、主人公が離れれば通常の戦いの距離へ戻す', () => {
  for (const scale of [-1, -2]) {
    const f = new Framing()
    const before = settle(f, { grand: true, tall: scale === -2 }, 1)
    expect(before).toBe(steps.open + scale)
    const eye = new Eye()
    for (eye.zoom = 0; eye.zoom <= 2; eye.zoom++)
      expect(eye.scale(settle(f, { falling: true, fight: true }, 1))).toBe(eye.scale(before))
    expect(settle(f, { fight: true }, 0.4)).toBe(steps.open)
  }
})

it.each(falls)('$id の着地後も新しい足場をしばらく追い、地下や離れた所では動かない', (f) => {
  const g = arena()
  const h = g.state.hero
  Object.assign(h, { x: f.x, y: f.y })
  expect(tumbling(g)).toBeUndefined()
  g.state.tick = 67
  g.set(begun(f), g.tick)
  const to = tumbling(g)!
  expect(to.x * Math.cos(f.turn) + to.y * Math.sin(f.turn)).toBeGreaterThan(2)
  expect(Math.hypot(to.x, to.y)).toBeLessThanOrEqual(5.001)
  g.state.tick += ends(f)
  g.set(done(f))
  expect(tumbling(g)).toEqual(to)
  h.layer = 1
  expect(tumbling(g)).toBeUndefined()
  h.layer = 0
  h.x += 60
  expect(tumbling(g)).toBeUndefined()
  h.x = f.x
  g.state.tick += 15
  expect(tumbling(g)).toEqual(to)
  g.state.tick += 13
  const tail = tumbling(g)!
  expect(Math.hypot(tail.x, tail.y)).toBeLessThan(Math.hypot(to.x, to.y))
  g.state.tick += 15
  expect(tumbling(g)).toBeUndefined()
})
