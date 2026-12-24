import { expect, it } from 'vitest'
import { carve } from '../src/view/carver'
import { harvest } from '../src/view/carvings'
import { figure } from '../src/view/figures'
import { Paint } from '../src/view/paint'
import { alone } from '../src/view/workshop'
import { ball, carved, join, limb, slab, sculpt, hollow, type Layer } from '../src/view/sculpt'
import { start } from './journey'
import { valley518 } from './sharedValley'

it('先に彫っておけば、誰がどの姿勢で現れても描画中に断面を彫らない', () => {
  const g = start(valley518(), 518, '従士')
  const p = new Paint()
  let total = 0
  const late = new Set<string>()
  // 同じ名前からは二人ずつ。
  const count = new Map<string, number>()
  for (const a of g.actors) {
    const n = count.get(a.name) ?? 0
    if (n > 1) continue
    count.set(a.name, n + 1)
    total += carve(structuredClone(alone(g, a))).length
    for (const hour of [13, 23])
      for (const pose of [
        {},
        { windup: 12 },
        { cooldown: 12 },
        { hit: 4, stun: 10 },
        { hp: 0, diedAt: g.time },
      ]) {
        g.time = hour * 3600
        p.start({ x: a.x, y: a.y, k: 32, angle: 30, alpha: 0, low: false }, 0)
        for (const [key] of harvest(() => figure(p, g, { ...a, ...pose }, true)))
          late.add(a.name + ' ' + key)
      }
  }
  expect(total).toBeGreaterThan(200)
  expect([...late]).toEqual([])
})

it('主人公の断面を先に彫っておけば、職選びの立ち姿と歩き出しで彫り直さない', () => {
  const p = new Paint()
  for (const job of ['従士', '弓兵', '工兵', '修道騎士'] as const) {
    const g = start(valley518(), 518, job)
    const { x, y } = g.player
    carve(structuredClone({ ...g, actors: [], props: [], houses: [] }))
    p.start({ x, y, k: 32, angle: 30, alpha: 0, low: false }, 0)
    const late = harvest(() => {
      for (const pose of [{}, { moving: true }, { hp: 20, bleeding: true }, { hp: 0 }])
        figure(p, g, { ...g.player, ...pose }, true)
    })
    expect(late.map(([key]) => key)).toEqual([])
  }
})

it('遠い層を塊ごとに除いても、全画素を計算した時と同じ断面になる', () => {
  const unit = 1 / 48
  const layers: Layer[] = [
    { field: ball(0.05, 0, 0.1, 0.24, 0.12, 0.3), ink: 0x808080 },
    {
      field: join(0.03, limb(0, 0.1, 0, 0.3, 0.2, 0.3, 0.04, 0.02), ball(0.3, 0.2, 0.3, 0.05)),
      ink: 2,
    },
    { field: carved(slab(-0.2, 0, 0, 0.08, 0.2, 0.05, 0.01), ball(-0.2, 0.1, 0, 0.06)), ink: 3 },
    { field: ball(0.1, 0, 0.35, 0.09), ink: hollow },
    { field: limb(-0.3, -0.25, -0.2, 0.35, 0.25, 0.4, 0.004), ink: 4 },
  ]
  const v = sculpt(unit, [-0.41, -0.31, -0.3], [0.43, 0.33, 0.52], layers)
  let filled = 0
  for (let k = 0, i = 3; k < v.h; k++)
    for (let j = 0; j < v.d; j++)
      for (let n = 0; n < v.w; n++, i += 4) {
        const at = [n, j, k].map((c, axis) => (c + 0.5 - v.pivot[axis]!) * unit)
        const top = layers.findLast((l) => l.field(at[0]!, at[1]!, at[2]!) < 0)
        const solid = !!top && top.ink !== hollow
        if (solid) filled++
        if (solid !== v.colors[i]! > 0) throw Error([n, j, k].join() + ' の画素が違う')
      }
  expect(filled).toBeGreaterThan(3000)
})
