import { deepStrictEqual, ok } from 'node:assert/strict'
import { test, expect } from 'vitest'
import { advance, crowd } from '../e2e/crowds'
import { stack } from '../src/game/catalog'
import { pos, uid, type Prop } from '../src/game/model'
import { start, step } from '../src/game/simulation'
import { breakPart, projectiles } from '../src/game/strikes'
import { addProp, clearBag } from '../src/world/space'
import { raiseLand } from '../src/view/elevation'
import { figure } from '../src/view/figures'
import { Motion } from '../src/view/motion'
import { Paint } from '../src/view/paint'
import { Ranks } from '../src/view/ranks'
import { compose } from '../src/view/scene'
import type { Batch } from '../src/view/batch'
import { savedVillage } from './saveFixture'

const equal = (x: Float32Array, y: Float32Array, length: number) =>
  deepStrictEqual(x.subarray(0, length), y.subarray(0, length))
function same(a: Batch, b: Batch) {
  deepStrictEqual(a.count, b.count)
  equal(a.data, b.data, a.count * 28)
  for (const key of ['people', 'distant', 'player'] as const) {
    deepStrictEqual(a[key].count, b[key].count)
    equal(a[key].data, b[key].data, a[key].count * 16)
  }
  deepStrictEqual(a.planes?.count, b.planes?.count)
  if (a.planes && b.planes) equal(a.planes.data, b.planes.data, a.planes.count * 12)
}

test('P04　傾斜地の150体を一体ずつ組み直した場合と、足踏み・装備・予告・遠景の頂点まで等しい', () => {
  const g = savedVillage()
  Object.assign(g.player, { x: 582, y: 1512 })
  const names = ['歩く死者', '元衛兵', '走る死者', '這う死者']
  const base = g.actors[0]!
  g.actors = Array.from({ length: 150 }, (_, i) => ({
    ...base,
    id: 'crowd-' + i,
    name: names[i % 4]!,
    hp: 60,
    x: 579 + (i % 15) * 0.7,
    y: 1509 + Math.floor(i / 15) * 0.79,
    angle: i * 0.41,
    moving: true,
  }))
  const a = new Paint(true),
    b = new Paint(true)
  const ranks = new Ranks()
  function frame(t: number, angle: number, k: number, hills = true) {
    a.hills = b.hills = hills
    const c = { ...pos(g.player), angle, k, low: false, alpha: 0 }
    for (const p of [a, b]) p.start(c, t, g)
    for (const foe of g.actors) {
      figure(a, g, foe, true)
      ranks.draw(b, g, foe, true)
    }
    if (hills) {
      raiseLand(a)
      raiseLand(b, 0, b.count)
    }
    same(a, b)
  }
  for (const angle of [30, 120, 210, 300])
    for (const k of [12, 16, 24]) {
      frame(0, angle, k)
      frame(0.15, angle, k)
    }
  g.player.x += 34
  frame(0.3, 300, 24)
  expect(b.distant.count).toBe(150)
  g.player.x -= 34
  Object.assign(g.actors[0]!, { angle: 1.4, items: [{ ...stack('knife', 'knife'), slot: 'hand' }] })
  g.actors[1]!.windup = 11
  g.actors[2]!.hit = 4
  g.actors[3]!.combat = { prone: true }
  g.actors[4]!.hp = 0
  g.actors[5]!.moving = false
  g.actors[6]!.angle += 0.23
  g.actors[7]!.x += 0.68
  frame(0.49, 300, 24)
  frame(0.59, 300, 24, false)
  frame(0.61, 300, 24)
})

test('P03　木壁に矢を刺して抜く間は背景を保ち、同数の壁に置き替わると日陰も作り直す', () => {
  const g = savedVillage()
  const wall: Prop = {
    ...g.props[0]!,
    name: '木壁',
    id: 'wall',
    kind: 'wall',
    items: [],
    x: g.player.x + 1,
    w: 0.18,
    h: 1,
    hp: 40,
  }
  g.props = [wall]
  const camera = { ...pos(g.player), angle: 30, k: 16, alpha: 0, low: false }
  const updates: boolean[] = []
  const faces: number[] = []
  const draw = compose((batch, _o, _c, _l, _f, _m, _t, bg) => {
    updates.push(!!bg)
    faces.push(batch.count)
  })
  draw(g, camera)
  g.shots.push({ ...pos(g.player), dx: 1, dy: 0, z: 1, item: 'bow', range: 8 })
  projectiles(g)
  projectiles(g)
  const arrow = g.props.at(-1)!
  expect(arrow.pin?.face).toBe(wall.id)
  draw(g, camera)
  arrow.items = []
  clearBag(g, arrow)
  draw(g, camera)
  addProp(g, { ...wall, id: 'new', y: wall.y + 1 })
  draw(g, camera)
  breakPart(g, wall, 40)
  draw(g, camera)
  expect(updates).toEqual([true, false, false, true, true])
  // 同じtickの木片を残し、回収した矢だけが消える。
  expect(faces[1]!).toBeGreaterThan(faces[2]!)
  expect(faces[2]!).toBeGreaterThan(faces[0]!)
})

type Frame = Parameters<Parameters<typeof compose>[0]>
function meter(make: typeof compose) {
  let frame: Frame
  let backdrop: Batch | undefined
  const stats = { builds: 0, background: 0, planes: 0, faces: 0, cpu: 0 }
  const draw = make((...args) => {
    frame = args
  })
  return {
    stats,
    sample(g: Parameters<typeof draw>[0], c: Parameters<typeof draw>[1]) {
      const before = process.threadCpuUsage()
      draw(g, c)
      const { user, system } = process.threadCpuUsage(before)
      stats.cpu += (user + system) / 1000
      stats.faces += frame[0].count
      if (frame[7]) {
        backdrop = frame[7]
        stats.builds++
        stats.background += backdrop.count
        stats.planes += backdrop.planes?.count ?? 0
      }
      return { frame, backdrop }
    },
  }
}
test.runIf(process.env.OSR_DRAWLINE === '1')(
  '22　教会前で150体に囲まれ、壁が壊れ矢が落ちる200枚の比較',
  async () => {
    const { valley518 } = await import('./valleyFixture')
    const path = '../coverage/line/scene.ts'
    const old: typeof import('../src/view/scene') = await import(/* @vite-ignore */ path)
    ok(old.compose !== compose)
    const g = start(valley518(), 518, '従士')
    const scene = crowd(g, 'siege')
    g.weather = '雨'
    g.time = 21 * 3600
    const motion = new Motion()
    const c = { ...pos(g.player), angle: 30, k: 16, alpha: 0, low: false, motion }
    const before = meter(old.compose),
      after = meter(compose)
    for (let tick = 0; tick < 100; tick++) {
      motion.capture(g)
      advance(scene)
      step(g, {
        x: 0,
        y: 0,
        aim: pos(g.player),
        attack: false,
        guard: false,
        push: false,
        run: false,
      })
      if (tick % 10 === 7)
        addProp(g, {
          ...pos(g.player),
          id: uid(g),
          kind: 'bag',
          name: '矢',
          items: [stack(uid(g), 'arrow')],
          w: 0.2,
          h: 0.2,
          hp: 1,
        })
      for (const alpha of [0, 0.5]) {
        c.alpha = alpha
        const a = (alpha ? after : before).sample(g, c)
        const b = (alpha ? before : after).sample(g, c)
        same(a.frame[0], b.frame[0])
        same(a.backdrop!, b.backdrop!)
        deepStrictEqual(a.frame[5], b.frame[5])
        deepStrictEqual(a.frame[12]?.reach, b.frame[12]?.reach)
        deepStrictEqual(a.frame[16], b.frame[16])
      }
      if (tick === 9) before.stats.cpu = after.stats.cpu = 0
    }
    expect(after.stats.builds).toBeLessThan(before.stats.builds)
    console.log(before.stats, after.stats)
  },
  180000,
)
