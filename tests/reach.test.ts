import { describe, expect, it } from 'vitest'
import { Volumes } from '../src/body/core/volume.ts'
import { beasts } from '../src/body/foe/beasts.ts'
import { giants } from '../src/body/foe/giants.ts'
import { people } from '../src/body/foe/people.ts'
import { Cast, register } from '../src/body/index.ts'
import { dist } from '../src/core/math.ts'
import { foeOf, foes } from '../src/sim/data/foes.ts'
import { spots } from '../src/sim/foes/body.ts'
import { keysOf } from '../src/core/keys.ts'
import { foeSubject } from '../src/view/poses.ts'
import { shapes } from '../tools/lineup.ts'
import { arena, put, run } from './sim-arena.ts'

register(giants)
register(beasts)
register(people)
// 描いた体のうち、刃の届く高さにあって、当たりの円から 0.7 m より離れている割合。
function missed(kind: string) {
  const g = arena({ time: 47 }),
    f = put(g, kind, 8, 0, { facing: 0.4, ...(kind === 'bowel' && { form: { deep: 0 } }) })
  run(g, 3)
  const s = foeSubject(g, f, { ...f, aloft: f.aloft ?? 0 }, 1, 0, 1),
    cast = new Cast(),
    cell = new Float32Array(9),
    list = spots(f),
    { r } = foeOf(kind)
  let out = new Volumes(),
    all = 0,
    off = 0
  for (let t = 0; t < 1.2; t += 1 / 30) {
    out = new Volumes()
    cast.draw(out, s, 10 + t)
  }
  for (const v of shapes(out))
    for (let i = 0; i < v.w * v.d * v.h; i += 11) {
      if (!v.read(i, cell)) continue
      const a = i % v.w,
        b = Math.floor(i / v.w) % v.d,
        c = Math.floor(i / v.w / v.d)
      const at = (j: number) => v.m[j]! * a + v.m[j + 3]! * b + v.m[j + 6]! * c + v.m[j + 9]!
      const z = at(2) - f.z
      if (z < 0.15 || z > 1.7) continue
      all++
      const p = { x: at(0), y: at(1) }
      if (!list.some((o) => dist(o, p) < r + 0.7)) off++
    }
  return all ? off / all : 0
}
describe('見えている体と、攻撃の当たる所', () => {
  // 引きずる楔は体ではない。羽虫の群れは粒の集まりで、縁を斬っても手応えがない。屋根葺きは倒せない。
  const apart = new Set<string>(['wolfram', 'flies', 'thatcher'])
  it.each(keysOf(foes).filter((k) => !apart.has(k)))('%s の体は、どこを斬っても当たる', (k) => {
    expect(missed(k)).toBeLessThan(0.08)
  })
  it.each(['bowel', 'basilisk'])('%s は、頭から離れた胴や尾を斬っても傷つく', (kind) => {
    const g = arena({ time: 47 }),
      f = put(g, kind, 0, 0, { facing: 0, ...(kind === 'bowel' && { form: { deep: 0 } }) })
    run(g, 2)
    const tail = spots(f).at(kind === 'bowel' ? 16 : -1)!,
      h = g.state.hero
    expect(dist(tail, f)).toBeGreaterThan(kind === 'bowel' ? 3 : 1.5)
    f.cool = Object.fromEntries(foeOf(kind).blows.map((b) => [b.name, 1e9]))
    const was = f.hp
    run(g, 40, (t) => {
      Object.assign(h, { x: tail.x, y: tail.y - foeOf(kind).r - 0.9 })
      return { aim: Math.PI / 2, aimed: true, attack: t === 0 }
    })
    expect(f.hp).toBeLessThan(was)
  })
})
