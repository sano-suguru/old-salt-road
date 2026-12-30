import { describe, expect, it } from 'vitest'
import { Scuffs } from '../src/render/scuffs.ts'
import type { Game } from '../src/sim/game.ts'
import { rate } from '../src/sim/state.ts'
import { stakeOrder, welling } from '../src/sim/story.ts'
import { hush, spread, taint, wedges, wells } from '../src/view/welling.ts'
import { strokes } from '../src/world/lay/outside.ts'
import { flood } from '../src/world/regions/marsh/land.ts'
import { calm, reload, use, village } from './sim-arena.ts'

// 島の4本の楔を実際に打ち、根元から血が広がる様子を確かめる。
const start = (id: string) => {
  const g = village(),
    p = g.site.posts.find((o) => o.use === 'stake' && o.data?.['id'] === id)!
  g.flood(flood.name, flood.low)
  g.set('marshLow')
  g.set('marshDry')
  // 眼ににらまれると手が止まるので、閉じておく。
  g.set('fortressShut')
  // 打つ音で寄って来た者に止められないよう、敵を除いてから、打ち直しが済むまで続ける。
  const hit = () => {
    const last = g.flag(welling(id))
    for (let i = 0; i < 4 && g.flag(welling(id)) === last; i++) {
      for (const f of g.state.foes) f.dead = 0
      Object.assign(g.state.hero, { layer: p.layer, x: p.x, y: p.y, z: p.z, hp: 100, stagger: 0 })
      calm(g)
      use(g, 'drive', p.id)
    }
    expect(g.flag(welling(id)), id).toBeGreaterThan(last)
  }
  Object.assign(g.state.hero, { layer: p.layer, x: p.x, y: p.y, z: p.z })
  return { g, hit }
}
const later = (g: Game, seconds: number) => g.flag(welling('field')) + seconds * rate - g.tick
const drawn = (g: Game, k = 0, gore = 1) => {
  const out = new Scuffs()
  wells(g, out, k, 0.5, gore)
  return out.count
}
describe('楔の根元の血', () => {
  it('4本とも、浸かった所は波と濁りで、乾いた所は筋で見せる', () => {
    const { g } = start('field')
    expect(new Set(wedges(g).map((w) => w.id))).toEqual(new Set(stakeOrder))
    const wet = wedges(g).filter((w) => w.wet)
    expect(new Set(wet.map((w) => w.id))).toEqual(new Set(['marsh', 'mine']))
    for (const w of wedges(g)) if (!w.wet) expect(w.runs.flat().length, w.id).toBeGreaterThan(100)
  })
  it('乾いた所では、打つ前は何も出ず、打つたびに長くなり、保存しても残る', () => {
    for (const id of ['field', 'fortress']) {
      const { g, hit } = start(id)
      expect(drawn(g), id).toBe(0)
      let last = 0
      for (let n = 1; n <= strokes; n++) {
        hit()
        const now = drawn(g, 9 * rate)
        expect(now, `${id}/${n}`).toBeGreaterThan(last)
        // 冷えると光る筋が消えるので、最後の一打は光る前と比べない。
        last = n === strokes - 1 ? 0 : now
      }
      expect(g.state.stakes).toEqual([id])
      expect(drawn(reload(g), 60 * rate), id).toBeGreaterThan(100)
      expect(drawn(g, 0, 0), id).toBe(0)
    }
  })
  it('一打の間は途切れずに伸び、次の一打は前の長さから続く', () => {
    for (let n = 1; n <= strokes; n++) {
      let last = spread(n, 0)
      expect(last).toBeCloseTo(n > 1 ? spread(n - 1, 99) : 0)
      for (let t = 0.1; t < 6; t += 0.1) {
        const now = spread(n, t)
        expect(now).toBeGreaterThanOrEqual(last)
        expect(now - last).toBeLessThan(0.5)
        last = now
      }
    }
  })
  it('沼では水へ広がり、水が満ちている間は見えない', () => {
    const { g, hit } = start('marsh')
    expect(taint(g, 0)).toBeUndefined()
    hit()
    const first = taint(g, 5 * rate)!
    hit()
    const second = taint(g, 5 * rate)!
    expect(second[2]).toBeGreaterThan(first[2])
    expect(second[3]).toBe(0)
    for (let n = 2; n < strokes; n++) hit()
    expect(taint(g, 9 * rate)![3]).toBe(1)
    g.flood(flood.name, flood.high)
    expect(taint(g, 0)).toBeUndefined()
  })
  it('打ち終えると、周りの光は根元から外へ順に消える', () => {
    const { g, hit } = start('field')
    for (let n = 0; n < strokes; n++) hit()
    const at = [0, 1.5, 2.5, 5].map((t) => hush(g, 'field', later(g, t)))
    expect(at[0]).toBeLessThan(0.1)
    expect(at).toEqual(at.toSorted((a, b) => a - b))
    expect(at[3]).toBe(48)
    expect(at[1]).toBeLessThan(30)
  })
})
