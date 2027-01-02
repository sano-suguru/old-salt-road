import { expect, test } from 'vitest'
import { beasts } from '../src/body/foe/beasts.ts'
import { harvest } from '../src/body/core/carvings.ts'
import { Cast, register, Volumes, type Subject } from '../src/body/index.ts'
import { finite, numbers } from './body-frame.ts'

register(beasts)
const acts: Record<string, readonly string[]> = {
  hound: ['bite', 'leap', 'howl'],
  dog: ['bark'],
  wolf: ['slash', 'leap', 'bite', 'howl'],
  charger: ['rear', 'kick', 'crash'],
  stag: ['gore', 'stamp', 'bellow'],
  kelpie: ['rear', 'bite', 'drag'],
  rat: ['bite'],
  hare: [],
  leech: ['latch'],
  flies: [],
  gargoyle: ['drop', 'claw', 'leap'],
  crow: [],
  hen: [],
  wyvern: ['dive', 'snatch', 'bite', 'tail', 'roar'],
  harpy: ['shriek', 'dive', 'claw'],
  wisp: ['flare'],
}
const forms: Record<string, readonly Partial<Subject>[]> = {
  wolf: [{ form: { low: 1 } }, { form: { low: 0.5 } }],
  kelpie: [{ form: { lure: 1 } }, { form: { reveal: 1 } }, { form: { deep: 0.8 } }],
  leech: [{ form: { count: 1 } }, { form: { count: 12 } }, { form: { held: 1 } }],
  flies: [{ form: { settled: 1 } }, { form: { settled: 0.5, spread: 1.4 } }],
  gargoyle: [{ form: { stone: 1 } }, { form: { stone: 1 }, aloft: 3 }],
}
const flyers = new Set(['harpy', 'wyvern', 'gargoyle', 'crow'])
const large = new Set(['wyvern', 'charger', 'stag', 'kelpie'])
const minds = ['idle', 'work', 'wander', 'wary', 'notice', 'chase', 'rest', 'eat', 'flee'] as const
const kinds = Object.keys(beasts)
const states = (kind: string): Partial<Subject>[] => [
  {},
  ...minds.map((mind) => ({ mind })),
  ...(forms[kind] ?? []),
  ...(flyers.has(kind) ? [{ aloft: 0.3 }, { aloft: 3 }] : []),
  { mind: 'chase', running: true },
  { hurt: 0.05, stagger: 0.4 },
  { beat: 0.8 },
  { fell: 2, dead: 0.2 },
  { dead: 4 },
]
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
type Shot = { out: Volumes; spots: ReturnType<Cast['draw']> }
// 1/30秒ごとに、向いている方へ進ませながら描く。
function play(kind: string, more: Partial<Subject>, seconds: number, speed = 0): Shot[] {
  const cast = new Cast()
  return Array.from({ length: Math.floor(seconds * 30) + 1 }, (_, i) => {
    const t = i / 30,
      out = new Volumes()
    const base = subject(kind, more)
    const spots = cast.draw(
      out,
      {
        ...base,
        x: Math.cos(base.facing) * speed * t,
        y: Math.sin(base.facing) * speed * t,
        ...(more.act && { act: { ...more.act, t } }),
      },
      t,
    )
    return { out, spots }
  })
}
const volumeOf = (used: Iterable<Volumes['models'][number]>) => {
  let sum = 0
  for (const v of new Set(used)) {
    expect(Math.max(v.w, v.d)).toBeLessThanOrEqual(256)
    expect(v.h).toBeLessThanOrEqual(128)
    sum += v.w * v.d * v.h
  }
  return sum
}

test('登録した種類と試す動作の一覧が一致する', () => {
  expect(kinds.toSorted()).toEqual(Object.keys(acts).toSorted())
})
// 他のテストが断面を彫る前に確かめる。
test.each(kinds)('%s は先に彫った断面だけで全ての状態と動作を描ける', (kind) => {
  for (const seed of [1, 2, 3, 4]) Cast.models(kind, seed)
  const missed = harvest(() => {
    for (const seed of [1, 2, 3, 4]) {
      for (const state of states(kind)) play(kind, { ...state, seed }, 0.2)
      for (const name of acts[kind]!)
        play(kind, { seed, act: { name, t: 0, wind: 0.3, hit: 0.2, rest: 0.3 } }, 0.8)
    }
  })
  expect(missed.map(([key]) => key)).toEqual([])
})
test.each(kinds)('%s は全ての動作で有限の位置に描かれる', (kind) => {
  for (const name of acts[kind]!)
    for (const [wind, hit, rest] of [
      [0.5, 0.2, 0.5],
      [1.6, 0.05, 0.2],
      [0, 0, 0],
    ] as const)
      for (const aloft of flyers.has(kind) ? [0, 3] : [0])
        expect(
          finite(
            play(kind, { aloft, act: { name, t: 0, wind, hit, rest } }, wind + hit + rest),
            kind === 'wisp',
          ),
          name,
        ).toBe(true)
})
test.each(kinds)('%s は全ての状態で有限の位置に描かれる', (kind) => {
  for (const state of states(kind))
    expect(
      finite(play(kind, state, 0.4, state.dead ? 0 : 1.5), kind === 'wisp' && !state.dead),
      JSON.stringify(state),
    ).toBe(true)
})
test.each(kinds)('%s は同じ入力から同じ姿になる', (kind) => {
  const name = acts[kind]![0]
  const more = name ? { act: { name, t: 0, wind: 0.4, hit: 0.2, rest: 0.4 } } : {}
  const last = () => numbers(play(kind, more, 0.7, 1).at(-1)!)
  expect(last()).toBe(last())
})
test.each([2, 7])('猟犬は唸ると脇から顔を出し、噛みつく前に顎を正面に戻す（個体 %i）', (seed) => {
  const head = (more: Partial<Subject>) =>
    play('hound', { facing: 0, seed, ...more }, 0.4).at(-1)!.spots.head
  const ready = head({ mind: 'notice' })
  expect(ready[2]).toBeGreaterThan(head({ mind: 'wary' })[2] + 0.25)
  expect(Math.abs(ready[1])).toBeGreaterThan(0.25)
  const bite = play(
    'hound',
    { facing: 0, seed, act: { name: 'bite', t: 0, wind: 11 / 30, hit: 4 / 30, rest: 0.4 } },
    0.5,
  )
  expect(bite[0]!.spots.head[1] * Math.sign(ready[1])).toBeGreaterThan(0.2)
  for (const frame of bite.slice(11)) expect(Math.abs(frame.spots.head[1])).toBeLessThan(0.15)
})
test.each(kinds)('%s は動作の前後で頭が飛ばない', (kind) => {
  for (const name of acts[kind]!) {
    // 跳ぶ動作は、滞空に見合う有効時間で試す。
    const hit = ['leap', 'dive', 'drop'].includes(name) ? 0.4 : 0.2
    const cast = new Cast()
    let before: readonly number[] | undefined
    let most = 0
    for (let i = 0; i < 110; i++) {
      const t = i / 60
      const act = t < 1.4 ? { name, t, wind: 0.5, hit, rest: 0.5 } : undefined
      const { head } = cast.draw(new Volumes(), subject(kind, { act }), t)
      if (before) most = Math.max(most, Math.hypot(...head.map((v, k) => v - before![k]!)))
      before = head
    }
    expect(most, name).toBeLessThan(kind === 'wyvern' ? 0.8 : 0.5)
  }
})
// 歩く間に地面へ着いている足は、次に離れるまで動かない。
const walkers: Record<string, number> = {
  hound: 0.9,
  dog: 0.8,
  wolf: 0.9,
  charger: 1.3,
  stag: 1.2,
  kelpie: 1.2,
  rat: 0.6,
  gargoyle: 0.8,
  crow: 0.3,
  hen: 0.3,
  harpy: 0.6,
  wyvern: 0.9,
}
test.each(Object.keys(walkers))('%s は歩く足を地面で滑らせない', (kind) => {
  const all = play(kind, { mind: 'wander' }, 4, walkers[kind]).slice(45)
  for (const side of [0, 1] as const) {
    const foot = all.map((f) => f.spots.feet[side])
    const floor = Math.min(...foot.map((v) => v[2])) + 0.004
    // 踵が上がる前の、足首が一番低い間だけを比べる。
    const slips = foot
      .slice(1)
      .map((v, i) => [v, foot[i]!] as const)
      .filter(([a, b]) => a[2] < floor && b[2] < floor)
      .map(([a, b]) => Math.hypot(a[0] - b[0], a[1] - b[1]) * 30)
    expect(slips.length).toBeGreaterThan(10)
    const mean = slips.reduce((a, b) => a + b, 0) / slips.length
    expect(mean / walkers[kind]!).toBeLessThan(0.1)
  }
})
test.each(kinds)('%s の断面は決めた画素の数に収まる', (kind) => {
  let most = 0
  for (const seed of [1, 2, 7])
    for (const state of states(kind))
      most = Math.max(most, volumeOf(play(kind, { ...state, seed }, 0)[0]!.out.models))
  expect(most).toBeLessThan(large.has(kind) ? 1_200_000 : 250_000)
})
test('彫像の石像鬼は少しも動かず、姿勢は個体で異なる', () => {
  const all = play('gargoyle', { form: { stone: 1 } }, 2)
  expect(numbers(all.at(-1)!)).toBe(numbers(all[30]!))
  const poses = [0, 1, 2, 3].map((seed) =>
    JSON.stringify(play('gargoyle', { seed, form: { stone: 1 } }, 0)[0]!.spots.hands),
  )
  expect(new Set(poses).size).toBe(4)
})
test('蛭の群れは指定した数だけ描く', () => {
  const [one, many] = [1, 12].map((count) => play('leech', { form: { count } }, 0)[0]!.out.count)
  expect(many).toBe(one! * 12)
})
