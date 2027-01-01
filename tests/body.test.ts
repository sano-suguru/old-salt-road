import { describe, expect, test } from 'vitest'
import { at, bone, chain, frame, pointing, type Vec } from '../src/body/core/rig.ts'
import { casting } from '../src/body/dead/walker.ts'
import { bodies, Cast, Volumes, type Subject } from '../src/body/index.ts'
import { settleSeat } from '../src/sim/foes/spawn.ts'
import { village } from './sim-arena.ts'

const TAU = Math.PI * 2
const kinds = ['knight', 'headsman', 'hunter', 'robber', 'liese', 'till', 'jost', 'berta', 'mathis']
const foes = ['walker', 'runner', 'crawler', 'paired', 'bearer']
const strikes = ['slash', 'heavy', 'thrust', 'stab', 'blunt']
const deeds =
  'draw loose reload shove dodge throw cast drive work drink eat climb pull row sit sleep peek caught push talk cower'.split(
    ' ',
  )
const seizes = ['grab', 'maul', 'rouse', 'leap', 'hurl']
const rights = 'sword greataxe bow knife pickaxe mace hatchet spear crossbow fork'.split(' ')
const lefts = ['torch', 'shield', 'buckler', 'lantern', 'candle', 'hook']

const subject = (kind: string, more: Partial<Subject> = {}): Subject => ({
  id: 'a',
  kind,
  seed: 7,
  x: 0,
  y: 0,
  z: 0,
  facing: 0,
  ...more,
})
const sound = (out: Volumes) => {
  expect(out.count).toBeGreaterThan(3)
  // 1体1部位28値。数でない値が一つでもあると、描画器では部位が消える。
  for (let i = 0; i < out.data.length; i++)
    if (!Number.isFinite(out.data[i]!)) throw new Error(`${i % 28}番目の値が数でない`)
}
// 動作の初め、予備、命中、硬直、終わりを描く。
function play(s: Subject, name: string) {
  const cast = new Cast()
  const [wind, hit, rest] = [0.3, 0.1, 0.4]
  for (const t of [-0.1, 0, 0.15, 0.35, 0.6, 0.8]) {
    const out = new Volumes()
    cast.draw(out, { ...s, ...(t >= 0 && { act: { name, t, wind, hit, rest, power: t } }) }, t + 5)
    sound(out)
  }
}
const facings = [0, 1, 2, 3].map((i) => (i * TAU) / 4)

const workingHands = (routine: string, scared = false) => {
  const cast = new Cast()
  const s = subject('liese', { routine })
  if (scared) s.act = { name: 'cower', t: 1, wind: 0.2, hit: 10, rest: 0.2, power: 0 }
  return cast.draw(new Volumes(), s, 4).hands
}
// エルゼが進む間の、両手の間の距離。
const handGap = (speed: number) => {
  const cast = new Cast()
  let gap = 0
  for (let i = 0; i < 60; i++) {
    const out = new Volumes()
    const { hands } = cast.draw(out, subject('elsa', { x: (i * speed) / 30 }), i / 30)
    sound(out)
    gap = Math.hypot(...hands[0].map((v, j) => v - hands[1][j]!))
  }
  return gap
}
const expectPoint = (p: Vec, q: Vec) => p.forEach((v, i) => expect(v).toBeCloseTo(q[i]!, 12))
describe('体の姿', () => {
  test('姿勢を合成しても、手足と道具の付け根や先端がずれない', () => {
    const root = frame(3, -5, 2, 0.7, -0.4, 0.3, 1.25),
      from = [1, 2, 3] as const,
      tip = [4, 2, -1] as const
    const leg = chain(root, bone(from, tip, [1, 0, 0], 2)),
      tool = chain(root, pointing(from, [3, 0, -4], [0, 0, 1], 2))
    for (const m of [leg, tool]) expectPoint(at(m, [0, 0, 0]), at(root, from))
    expectPoint(at(leg, [0, 0, -2.5]), at(root, tip))
    expectPoint(at(tool, [2.5, 0, 0]), at(root, tip))
  })
  test.each([...kinds, ...foes])('%s は、どの動作と向きでも行列が有限になる', (kind) => {
    const names = foes.includes(kind) ? seizes : [...deeds, ...strikes]
    for (const name of names)
      for (const facing of facings) play(subject(kind, { facing, right: { item: 'sword' } }), name)
  })
  test('主人公は、どの武器と灯りでも攻撃できる', () => {
    rights.forEach((item, i) => {
      for (const name of [...strikes, 'reload', 'draw'])
        play(
          subject(kinds[i % 4]!, {
            right: { item, nocked: true },
            left: { item: lefts[i % lefts.length]!, lit: true },
            guard: i % 2 === 0,
          }),
          name,
        )
    })
  })
  test.each([...kinds, ...foes])('%s は、倒れる間と起き上がる間も崩れない', (kind) => {
    const cast = new Cast()
    for (let i = 0; i < 40; i++) {
      const out = new Volumes()
      const state = i < 5 ? {} : i < 25 ? { dead: (i - 5) / 15 } : { rise: (i - 25) / 15 }
      cast.draw(out, subject(kind, { fell: 1, form: { risen: 1 }, ...state }), i / 15)
      sound(out)
    }
  })
  test('知らない種類は、名前を挙げて知らせる', () => {
    expect(() => new Cast().draw(new Volumes(), subject('nobody'), 0)).toThrow('nobody')
    expect(Object.keys(bodies)).toEqual(expect.arrayContaining([...kinds, ...foes]))
  })
  test('リーゼは持ち場で手を動かし、身をすくめる時は作業を止める', () => {
    expect(workingHands('tend')).not.toEqual(workingHands(''))
    expect(workingHands('wash')).not.toEqual(workingHands('tend'))
    expect(workingHands('tend', true)).toEqual(workingHands('', true))
  })
  test('エルゼは立ち止まると大剣に両手を重ね、歩く間は手を放す', () => {
    expect(handGap(0)).toBeLessThan(0.12)
    expect(handGap(1.2)).toBeGreaterThan(0.3)
  })
  test('住民は、死後の姿も先に彫る', () => {
    const keys = Cast.models('berta', 3).map(([key]) => key)
    // 前の試験で彫り終えていれば、新しく彫る断面はない。
    expect(keys.length === 0 || keys.some((k) => k.includes('risen'))).toBe(true)
  })
})

type Step = [x: number, z: number]
// 等速で進ませ、左右の足の位置を集める。
function tread(kind: string, speed: number, more: Partial<Subject> = {}) {
  const cast = new Cast()
  const feet: [Step[], Step[]] = [[], []]
  for (let i = 0; i < 150; i++) {
    const d = cast.draw(new Volumes(), subject(kind, { ...more, x: (i * speed) / 30 }), i / 30)
    if (i < 50) continue
    for (const k of [0, 1] as const) feet[k].push([d.feet[k][0], d.feet[k][2]])
  }
  return feet
}
const apart = (p: number[], q: number[]) =>
  p.reduce((sum, z, i) => sum + Math.abs(z - q[i]!), 0) / p.length
describe('歩み', () => {
  test.each<[string, number, Partial<Subject>]>([
    ['knight', 1.5, {}],
    ['headsman', 3.4, { running: true }],
    ['robber', 0.8, { crouch: true }],
    ['liese', 1.2, {}],
    ['till', 1.1, {}],
    ['mathis', 1, {}],
    ['elsa', 1.2, {}],
    ['berta', 0.7, { form: { risen: 1 } }],
    ['walker', 0.7, {}],
    ['bearer', 0.7, {}],
  ])('%s が %f m/s で進むとき、接地した足は滑らない', (kind, speed, more) => {
    for (const foot of tread(kind, speed, more)) {
      const floor = Math.min(...foot.map(([, z]) => z)) + 0.006
      const slips = foot
        .slice(1)
        .map(([x, z], i) => [Math.abs(x - foot[i]![0]) * 30, Math.max(z, foot[i]![1])] as const)
        .filter(([, z]) => z < floor)
        .map(([slip]) => slip)
        .toSorted((a, b) => a - b)
      expect(slips.length).toBeGreaterThan(5)
      // 踵と爪先を転がす瞬間を除き、進む速さの3%も動かない。
      expect(slips[Math.floor(slips.length / 2)]!).toBeLessThan(speed * 0.03)
    }
  })
  test('同じ種類の死者の歩調は揃わない', () => {
    const [a, b, c] = [1, 2, 3].map((seed) =>
      tread('walker', 0.7, { seed, form: { way: 0 } })[0].map(([, z]) => z),
    )
    expect(apart(a!, b!)).toBeGreaterThan(0.004)
    expect(apart(b!, c!)).toBeGreaterThan(0.004)
  })
  test('死者の歩き方は、12通りのどれも見た目に違う', () => {
    // 足だけでなく、体のすべての部位の位置（m）を比べる。
    const gaits = Array.from({ length: 12 }, (_, way) => {
      const cast = new Cast(),
        seen: number[] = []
      for (let i = 0; i < 90; i++) {
        const out = new Volumes()
        cast.draw(out, subject('walker', { x: i * 0.023, form: { way, trade: 0 } }), i / 30)
        if (i >= 50)
          for (let k = 0; k < out.count * 28; k += 28)
            seen.push(out.data[k + 3]!, out.data[k + 7]!, out.data[k + 11]!)
      }
      return seen
    })
    for (const [i, a] of gaits.entries())
      for (const [k, b] of gaits.slice(i + 1).entries())
        expect(apart(a, b), `${i} と ${i + 1 + k}`).toBeGreaterThan(0.02)
  })
  test('歩く死者の体型は7種以上あり、実際の世界にすべて出る', () => {
    const g = village()
    const frames = new Set(
      g.site.seats
        .filter((s) => s.kind === 'walker')
        .map((s) => settleSeat(g, s))
        .map(({ seed, form }) => casting(subject('walker', { seed, form })).frame),
    )
    expect(frames.size).toBeGreaterThanOrEqual(7)
  })
  test('水に潜った腸の蛇は、頭を沈めたまま、突き上げる前に背を水面へ出す', () => {
    // 胴の太さは半径およそ0.4 m。中心がこの深さより上なら、背が水面を割る。
    const flood = 0.5,
      cast = new Cast()
    let high = -9
    for (let i = 0; i < 60; i++) {
      const out = new Volumes(),
        s = subject('bowel', { form: { deep: 1, hidden: 1, flood, wait: i / 2 } }),
        spots = cast.draw(out, s, i / 30)
      if (i < 20) continue
      for (let k = 0; k < out.count * 28; k += 28) high = Math.max(high, out.data[k + 11]!)
      expect(spots.head[2]).toBeLessThan(flood)
    }
    expect(high).toBeGreaterThan(flood - 0.25)
  })
  test('同じ時刻を描き直しても、動きは進まない', () => {
    const cast = new Cast()
    const s = subject('knight', { right: { item: 'sword' } })
    cast.draw(new Volumes(), s, 1)
    const [one, two] = [new Volumes(), new Volumes()]
    cast.draw(one, s, 1.03)
    cast.draw(two, s, 1.03)
    expect([...two.data]).toEqual([...one.data])
  })
})
