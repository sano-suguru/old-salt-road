import { expect, it } from 'vitest'
import { bodies, Cast, Volumes, type Subject } from '../src/body/index.ts'
import { stride } from '../src/body/core/volume.ts'
import { keysOf } from '../src/core/keys.ts'
import { foeOf, foes, type Blow, type FoeKind } from '../src/sim/data/foes.ts'
import { spawn } from '../src/sim/foes/spawn.ts'
import { rate } from '../src/sim/state.ts'
import { Air } from '../src/render/air.ts'
import { partGrass, warn } from '../src/view/scene.ts'
import { arena, put, wall } from './sim-arena.ts'

type Point = readonly [number, number, number]
// 部位の両端の位置。
function ends(v: Volumes): Point[] {
  return Array.from({ length: v.count }, (_, n) => {
    const a = v.data.slice(n * stride, (n + 1) * stride),
      { w, d, h } = v.models[n]!
    const at = (r: number, x: number, y: number, z: number) =>
      a[r]! * x + a[r + 1]! * y + a[r + 2]! * z + a[r + 3]!
    return [
      [at(0, 0, 0, 0), at(4, 0, 0, 0), at(8, 0, 0, 0)],
      [at(0, w, d, h), at(4, w, d, h), at(8, w, d, h)],
    ] as const
  }).flat()
}
// 追っている所から攻撃させ、shots の tick の姿を写す。
function film(kind: FoeKind, b: Blow, shots: readonly number[], strikes: boolean) {
  const cast = new Cast(),
    [wind, hit, rest] = b.beat,
    out: Point[][] = []
  for (let i = -36; i <= shots.at(-1)!; i++) {
    const s: Subject = {
      id: 'a',
      kind,
      seed: 7,
      x: 0,
      y: 0,
      z: 0,
      facing: 0,
      mind: 'chase',
      ...(strikes &&
        i >= 0 && {
          act: { name: b.name, t: i / rate, wind: wind / rate, hit: hit / rate, rest: rest / rate },
        }),
    }
    const v = new Volumes()
    cast.draw(v, s, 10 + i / rate)
    if (shots.includes(i)) out.push(ends(v))
  }
  return out
}
// よく動いた部位が、どれだけ離れたか。背の高さか、大きい敵では5 m に対する割合。
function moved(kind: FoeKind, a: Point[], b: Point[]) {
  const n = Math.min(a.length, b.length),
    far = Array.from({ length: n }, (_, i) =>
      Math.hypot(...a[i]!.map((v, k) => v - b[i]![k]!)),
    ).toSorted((x, y) => y - x)
  return far[Math.floor(n * 0.08)]! / Math.min(foeOf(kind).tall, 5)
}

it('近くの猟犬は唸ると草を開き、噛みつく時にさらに押しのける。見えない所では強めない', () => {
  const g = arena({ soil: 'reeds', lay: (s) => s.wall(wall(-0.35, 0, 0.05, 2)) }),
    h = g.state.hero,
    f = put(g, 'hound', 0.7),
    air = new Air(),
    reach = (seen = true) => partGrass(air, g, f, { ...f, aloft: 0 }, h, 1, seen),
    calm = reach()
  f.mind = 'notice'
  f.since = g.tick - 8
  const ready = reach()
  expect(ready).toBeGreaterThan(calm)
  expect(air.count).toBeGreaterThan(0)
  air.count = 0
  expect(reach(false)).toBe(calm)
  expect(air.count).toBe(0)
  f.since = g.tick - rate
  expect(reach()).toBe(ready)
  expect(air.count).toBe(0)
  f.since = g.tick - 8
  f.form = { heed: 1, quelled: g.tick + rate }
  expect(reach()).toBe(calm)
  f.form = {}
  f.mind = 'chase'
  for (const { name, beat } of foeOf(f.kind).blows) {
    const [wind, hit] = beat
    f.act = { name, t: wind - 1, beat: [...beat], struck: [] }
    expect(reach()).toBeGreaterThan(ready)
    expect(reach(false)).toBe(calm)
    f.act.t = wind + hit
    expect(reach()).toBe(calm)
  }
  delete f.act
  f.mind = 'notice'
  f.x = h.x - 0.7
  expect(reach()).toBe(calm)
  f.x = h.x + 5
  expect(reach()).toBe(calm)
  expect(air.count).toBe(0)
})

// 鬼火は体がなく、光の膨らみで見せる。脱走兵は人の体で、武器ごとの動作を使う。
const shown = keysOf(foes).filter((k) => k !== 'wisp' && bodies[k])
it('敵のどの攻撃も、溜め、振り、その後の隙が、姿勢で見分けられる', () => {
  const alike: string[] = []
  for (const kind of shown)
    for (const b of foeOf(kind).blows) {
      if (!b.harm && !b.grip) continue
      const [wind, hit, rest] = b.beat,
        at = [wind - 1, wind + hit - 1, wind + hit + Math.floor(rest / 2)]
      const [tell, blow, gap] = film(kind, b, at, true),
        [calm] = film(kind, b, at, false)
      for (const [what, m] of [
        ['溜め', moved(kind, tell!, calm!)],
        ['振り', moved(kind, blow!, tell!)],
        ['隙', moved(kind, gap!, tell!)],
      ] as const)
        if (m < 0.1) alike.push(`${kind} ${b.name} ${what} ${m.toFixed(2)}`)
    }
  expect(alike).toEqual([])
})

it('敵のどの攻撃も、始まってから当たり終わるまで体が暗く沈まず、隙の間は元へ戻る', () => {
  const g = arena()
  for (const kind of keysOf(foes)) {
    const f = spawn(g, kind, { layer: 0, x: 0, y: 0, z: 0, turn: 0 })
    for (const { name, beat } of foeOf(kind).blows) {
      const [wind, hit, rest] = beat
      const lit = (t: number, struck: string[] = []) => {
        f.act = { name, t, beat: [...beat], struck, aim: 0 }
        return warn(f, 1)
      }
      expect(lit(0), `${kind} ${name} 始まり`).toBeGreaterThan(0.4)
      expect(lit(wind), `${kind} ${name} 溜めの終わり`).toBe(1)
      expect(lit(wind + hit - 1), `${kind} ${name} 当たり`).toBe(1)
      expect(lit(wind + hit), `${kind} ${name} 隙`).toBe(0)
      expect(lit(wind + hit + rest - 1), `${kind} ${name} 隙`).toBe(0)
      expect(lit(wind, ['#door']), `${kind} ${name} 戸を叩く`).toBe(0)
    }
  }
})
