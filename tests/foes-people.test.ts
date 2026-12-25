import { expect, test } from 'vitest'
import { people } from '../src/body/foe/people.ts'
import { stride } from '../src/body/core/volume.ts'
import { Cast, register, Volumes, type Subject } from '../src/body/index.ts'

register(people)
const acts: Record<string, readonly string[]> = {
  bloated: ['grab', 'swell', 'maul'],
  armored: ['thrust', 'bash', 'grab'],
  headless: ['grab', 'toss', 'stoop', 'call'],
  severed: ['call'],
  ghoul: ['claw', 'bite', 'leap', 'call'],
  drowned: ['grab', 'drag', 'maul'],
  hand: ['seize'],
  bannerman: ['wave', 'slash', 'thrust', 'stamp', 'plant'],
  blackKnight: ['slash', 'heavy', 'thrust', 'bash', 'point', 'kneel'],
  blind: ['slam', 'sweep', 'grope', 'hark', 'charge', 'hurl'],
}
const forms: Record<string, readonly Record<string, number>[]> = {
  bloated: [{ swell: 1 }],
  armored: [{ wall: 1 }],
  headless: [{ thrown: 1 }],
  drowned: [{ deep: 0.8 }],
  hand: [{ held: 1 }],
  bannerman: [{ burn: 0.5 }, { flag: 0, phase: 2 }],
  blackKnight: [{ drain: 1 }, { phase: 2, drain: 0.5 }],
  blind: [{ pinned: 1 }],
}
const minds = ['idle', 'work', 'wander', 'wary', 'notice', 'chase', 'rest', 'eat', 'flee'] as const
const count = (kind: string, more: Partial<Subject>) => play(kind, more, 0)[0]!.out.count
const kinds = Object.keys(people)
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
  ...minds.map((mind) => ({ mind })),
  ...(forms[kind] ?? []).map((form) => ({ form })),
  { mind: 'chase', running: true },
  { guard: true },
  { hurt: 0.05, stagger: 0.4 },
  { beat: 0.8 },
  { rise: 0.5 },
  { fell: 2, dead: 0.2 },
  { dead: 4 },
  { dead: 4, form: { burst: 1 } },
  ...['head', 'armL', 'armR', 'legs'].map((part) => ({ lost: [part] })),
]
type Frames = { out: Volumes; spots: unknown }
// 1/30秒ごとに歩かせながら描く。
function play(kind: string, more: Partial<Subject>, seconds: number, seed = 7): Frames[] {
  const cast = new Cast()
  const all: Frames[] = []
  const speed = more.dead === undefined && more.rise === undefined ? (more.running ? 3 : 0.7) : 0
  for (let i = 0; i <= seconds * 30; i++) {
    const t = i / 30
    const out = new Volumes()
    const act = more.act && { ...more.act, t }
    const spots = cast.draw(
      out,
      { ...subject(kind, more), seed, x: speed * t, ...(act && { act }) },
      t,
    )
    all.push({ out, spots })
  }
  return all
}
const numbers = ({ out, spots }: Frames) =>
  JSON.stringify([[...out.data.subarray(0, out.count * stride)], spots])
const finite = (all: Frames[]) => all.every((f) => f.out.count > 0 && !/null/.test(numbers(f)))

test('組の表と試す動作の一覧が一致する', () => {
  expect(kinds.toSorted()).toEqual(Object.keys(acts).toSorted())
})
test.each(kinds)('%s は全ての動作で有限の位置に描かれる', (kind) => {
  for (const name of acts[kind]!)
    for (const [wind, hit, rest] of [
      [0.5, 0.2, 0.5],
      [1.6, 0.05, 0.2],
    ] as const)
      expect(
        finite(play(kind, { act: { name, t: 0, wind, hit, rest } }, wind + hit + rest)),
        name,
      ).toBe(true)
})
test.each(kinds)('%s は全ての状態で有限の位置に描かれる', (kind) => {
  for (const state of states(kind))
    expect(finite(play(kind, state, 0.4)), JSON.stringify(state)).toBe(true)
})
test.each(kinds)('%s は同じ入力から同じ姿になる', (kind) => {
  const act = { name: acts[kind]![0]!, t: 0, wind: 0.4, hit: 0.2, rest: 0.4 }
  const last = () => numbers(play(kind, { act }, 0.7).at(-1)!)
  expect(last()).toBe(last())
})
test.each(kinds)('%s は動作の前後で姿が飛ばない', (kind) => {
  const cast = new Cast()
  let before: number[] = []
  let most = 0
  const name = acts[kind]![0]!
  for (let i = 0; i < 90; i++) {
    const t = i / 60
    // 硬直が終わって元の歩きへ戻る所を含める。
    const act = t < 1.2 ? { name, t, wind: 0.5, hit: 0.2, rest: 0.5 } : undefined
    const spots = cast.draw(new Volumes(), subject(kind, { act }), t)
    const now = [...spots.head, ...spots.chest]
    if (before.length) most = Math.max(most, ...now.map((v, k) => Math.abs(v - before[k]!)))
    before = now
  }
  expect(most).toBeLessThan(kind === 'blind' ? 0.75 : 0.45)
})
const giants = new Set(['bannerman', 'blackKnight', 'blind'])
test.each(kinds)('%s の断面は決めた画素の数に収まる', (kind) => {
  let most = 0
  for (const state of [{}, ...states(kind)])
    for (const seed of [1, 2, 7]) {
      const { out } = play(kind, state, 0, seed)[0]!
      // 同じ断面を何度並べても、覚えておく量は変わらない。
      const seen = new Set(out.models)
      let sum = 0
      for (const v of seen) {
        expect(Math.max(v.w, v.d)).toBeLessThanOrEqual(256)
        expect(v.h).toBeLessThanOrEqual(128)
        sum += v.w * v.d * v.h
      }
      most = Math.max(most, sum)
    }
  expect(most).toBeLessThan(giants.has(kind) ? 1_200_000 : 250_000)
})
test('失った部位は描かず、残りの体は動き続ける', () => {
  for (const kind of ['bloated', 'armored', 'ghoul', 'drowned']) {
    const whole = play(kind, {}, 0)[0]!.out.models
    const cut = new Set(play(kind, { lost: ['armR'] }, 0)[0]!.out.models)
    expect(whole.filter((v) => !cut.has(v)).length, kind).toBeGreaterThanOrEqual(2)
  }
})
test('首は投げると手を離れ、拾うと戻る', () => {
  const act = { wind: 0.5, hit: 0.2, rest: 0.4 }
  const held = count('headless', {})
  const gone = count('headless', { form: { thrown: 1 } })
  expect(gone).toBeLessThan(held)
  const at = (name: string, t: number, thrown: number) => {
    const out = new Volumes()
    new Cast().draw(out, subject('headless', { act: { name, t, ...act }, form: { thrown } }), 1)
    return out.count
  }
  expect(at('toss', 0.1, 0)).toBe(held)
  expect(at('toss', 0.6, 0)).toBe(gone)
  expect(at('stoop', 0.1, 1)).toBe(gone)
  expect(at('stoop', 0.9, 1)).toBe(held)
})
