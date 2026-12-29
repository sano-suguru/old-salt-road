import { expect, test } from 'vitest'
import { stride } from '../src/body/core/volume.ts'
import { giants } from '../src/body/foe/giants.ts'
import { Cast, register, Volumes, type Subject } from '../src/body/index.ts'
import { finite, numbers } from './body-frame.ts'

register(giants)
const acts: Record<string, readonly string[]> = {
  troll: ['slam', 'sweep', 'throw', 'push'],
  basilisk: ['breath', 'bite', 'tail', 'cry'],
  bowel: ['rear', 'lunge', 'dive'],
  congregation: ['slam', 'grasp', 'wail', 'split', 'ram'],
  knell: ['toll', 'stomp', 'sweep'],
  caller: ['call', 'lash', 'snatch', 'recoil'],
  eye: ['glare', 'blink', 'burst'],
  sexton: ['slam', 'sweep', 'reach', 'pulse', 'kneel'],
  thatcher: ['press', 'feel'],
  louse: ['prick', 'clutch', 'press'],
  tailor: ['needle', 'cast'],
  sewn: ['sweep', 'slam'],
  bailer: ['stab', 'swing', 'spray'],
  lamplighter: ['sweep', 'strike', 'glare', 'flail'],
  lodger: ['grasp', 'hold', 'claw'],
}
const forms: Record<string, readonly Record<string, number>[]> = {
  troll: [{ toX: 9, toY: 3 }],
  basilisk: [],
  bowel: [{ deep: 1 }, { deep: 0.5 }],
  congregation: [{ water: 0 }, { water: 0.5 }],
  knell: [{ awake: 0 }, { awake: 0.4 }, { bell: 0 }],
  caller: [{ hair: 0 }, { hidden: 1 }],
  eye: [{ lid: 0 }, { lid: 0.5 }],
  sexton: [
    { phase: 2, open: 1 },
    { phase: 3, vein: 1 },
  ],
  thatcher: [{ awake: 0 }, { awake: 0.4 }, { hx: 7, hy: 2, hz: 5 }],
  louse: [{ fed: 1 }],
  sewn: [{ torn: 1 }],
  tailor: [{ sew: 1 }, { load: 2 }],
  bailer: [{ bail: 1 }, { fill: 0 }, { crack: 1 }],
  lamplighter: [{ cut: 1 }],
  lodger: [],
}
const kinds = Object.keys(giants)
const subject = (kind: string, more: Partial<Subject> = {}): Subject => ({
  id: 'a',
  kind,
  seed: 7,
  x: 0,
  y: 0,
  z: 0,
  facing: 0.4,
  ...more,
})
const states = (kind: string): Partial<Subject>[] => [
  {},
  ...forms[kind]!.map((form) => ({ form })),
  { mind: 'chase', running: true, look: { x: 6, y: -4, z: 0 } },
  { hurt: 0.05, stagger: 0.4 },
  { beat: 0.8 },
  { gore: 1, wet: 1 },
  { dead: 0.4 },
  { dead: 6 },
  ...['head', 'armL', 'armR', 'legs'].map((part) => ({ lost: [part] })),
]
type Shot = { out: Volumes; spots: unknown }
// 1/30秒ごとに、曲がりながら歩かせて描く。
function play(kind: string, more: Partial<Subject>, seconds: number, seed = 7): Shot[] {
  const cast = new Cast()
  const speed = more.dead === undefined ? 0.8 : 0
  return Array.from({ length: Math.floor(seconds * 30) + 1 }, (_, i) => {
    const t = i / 30
    const out = new Volumes()
    const spots = cast.draw(
      out,
      {
        ...subject(kind, more),
        seed,
        x: speed * t,
        facing: 0.4 + speed * t,
        ...(more.act && { act: { ...more.act, t } }),
      },
      t,
    )
    return { out, spots }
  })
}

test('組の表と試す動作の一覧が一致する', () => {
  expect(kinds.toSorted()).toEqual(Object.keys(acts).toSorted())
})
test('描く範囲の末尾や手足の位置に非有限値があれば検出する', () => {
  const out = new Volumes()
  const frame = { out, spots: [] }
  expect(finite([frame])).toBe(false)
  expect(finite([frame], true)).toBe(true)
  out.count = 1
  out.data[stride] = NaN
  expect(finite([frame])).toBe(true)
  for (const value of [NaN, Infinity, -Infinity]) {
    out.data[stride - 1] = value
    expect(finite([frame])).toBe(false)
    out.data[stride - 1] = 0
    expect(finite([{ out, spots: [{ x: value }] }])).toBe(false)
  }
  expect(finite([{ out, spots: [null] }])).toBe(false)
})
test.each(kinds)('%s は全ての動作で有限の位置に描かれる', (kind) => {
  for (const name of acts[kind]!)
    for (const form of [{}, ...forms[kind]!])
      for (const [wind, hit, rest] of [
        [0.8, 0.2, 0.6],
        [1.6, 0.05, 0],
      ] as const)
        expect(
          finite(play(kind, { form, act: { name, t: 0, wind, hit, rest } }, wind + hit + rest)),
          name,
        ).toBe(true)
})
test.each(kinds)('%s は全ての状態で有限の位置に描かれる', (kind) => {
  for (const state of states(kind))
    expect(finite(play(kind, state, 0.5)), JSON.stringify(state)).toBe(true)
})
test.each(kinds)('%s は同じ入力から同じ姿になる', (kind) => {
  for (const name of acts[kind]!) {
    const act = { name, t: 0, wind: 0.4, hit: 0.2, rest: 0.4 }
    const last = () => numbers(play(kind, { act }, 0.7).at(-1)!)
    expect(last(), name).toBe(last())
  }
})
// 描画器は裏向きの面を捨てるので、鏡に映した行列では部位が消える。
test.each(kinds)('%s の行列は左右を裏返さない', (kind) => {
  let least = Infinity
  for (const state of [
    ...states(kind),
    ...acts[kind]!.map((name) => ({ act: { name, t: 0, wind: 0.2, hit: 0.1, rest: 0.2 } })),
  ])
    for (const { out } of play(kind, state, 0.4))
      for (let i = 0; i < out.count; i++) {
        const [a = 0, b = 0, c = 0, , d = 0, e = 0, f = 0, , g = 0, h = 0, k = 0] =
          out.data.subarray(i * stride, i * stride + 11)
        const det = a * (e * k - f * h) - b * (d * k - f * g) + c * (d * h - e * g)
        least = Math.min(least, det)
      }
  expect(least).toBeGreaterThan(0)
})
// 大きなボスの振り下ろしは速いので、1/60秒に動く距離の上限を体の大きさで分ける。
const brisk = new Set(['congregation', 'knell', 'sexton'])
test.each(kinds)('%s は動作の前後で姿が飛ばない', (kind) => {
  for (const name of acts[kind]!) {
    const cast = new Cast()
    let before: number[] = []
    let most = 0
    for (let i = 0; i < 180; i++) {
      const t = i / 60
      const act = t < 2.2 ? { name, t, wind: 1, hit: 0.3, rest: 0.9 } : undefined
      const spots = cast.draw(new Volumes(), subject(kind, { ...(act && { act }) }), t)
      const now = [...spots.chest]
      if (before.length) most = Math.max(most, ...now.map((v, k) => Math.abs(v - before[k]!)))
      before = now
    }
    expect(most, name).toBeLessThan(brisk.has(kind) ? 1.25 : 0.6)
  }
})
test.each(kinds)('%s の断面は決めた画素の数に収まる', (kind) => {
  // 一体が場面にいる間に使う断面を全て数える。
  const seen = new Set<Volumes['models'][number]>()
  for (const state of [
    ...states(kind),
    ...acts[kind]!.map((name) => ({ act: { name, t: 0, wind: 0.2, hit: 0.2, rest: 0.2 } })),
  ])
    for (const { out } of play(kind, state, 0.5)) for (const v of out.models) seen.add(v)
  let sum = 0
  for (const v of seen) {
    expect(Math.max(v.w, v.d)).toBeLessThanOrEqual(256)
    expect(v.h).toBeLessThanOrEqual(128)
    sum += v.w * v.d * v.h
  }
  expect(sum).toBeLessThan(1_200_000)
})
const high = (kind: string, form: Record<string, number>) =>
  new Cast().draw(new Volumes(), subject(kind, { form }), 0).chest[2]
test('髪を切られた呼び声は低く下がり、眠る鐘楼は手足を畳む', () => {
  expect(high('caller', { hair: 0 })).toBeLessThan(high('caller', { hair: 1 }) - 1)
  expect(high('knell', { awake: 0 })).toBeLessThan(high('knell', { awake: 1 }) - 1)
  expect(high('thatcher', { awake: 0 })).toBeLessThan(high('thatcher', { awake: 1 }) / 2)
})
