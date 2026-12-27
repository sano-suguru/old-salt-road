import { describe, expect, it } from 'vitest'
import { doorState, middle, outward } from '../src/sim/doors.ts'
import { offers } from '../src/sim/offers.ts'
import type { Input } from '../src/sim/input.ts'
import { rate } from '../src/sim/state.ts'
import { hunting, put, run, village } from './sim-arena.ts'

// 追われて村の家へ逃げ込み、戸を閉めた所から始める。敵は戸のすぐ外にいる。
const night = 47
function inside(kinds: readonly string[]) {
  const g = village(),
    h = g.state.hero
  for (const s of g.site.seats) g.state.spent[s.id] = 1
  g.state.beat.next = 1e6
  const door = g.site.doors.find(
    (d) => !d.layer && d.hard === 60 && Math.hypot(d.x - 422, d.y - 226) < 12,
  )!
  const m = middle(door),
    o = outward(door),
    side = (far: number) => ({ layer: 0, x: m.x + Math.cos(o) * far, y: m.y + Math.sin(o) * far })
  const far = g.site.room({ ...side(1.5), z: door.z + 0.2 }) ? 1.5 : -1.5
  const p = side(far),
    q = side(-far)
  Object.assign(h, { ...p, z: g.space.stand(0, p.x, p.y, door.z + 0.3), hp: 60 })
  g.state.time = night
  g.state.doors[door.id] = { ...doorState(g, door), open: false }
  g.space.version++
  const foes = kinds.map((k, i) => put(g, k, q.x - p.x, q.y - p.y + i * 0.8, hunting(g)))
  for (const f of foes) f.seen = { layer: 0, x: h.x, y: h.y, z: h.z, t: g.tick }
  const wait = (i: Partial<Input>, sec: number) => {
    let pounds = 0
    const log = run(g, sec * rate, () => ((g.state.time = night), i))
    for (const c of log.cues) if (c.name === 'pound') pounds++
    return pounds
  }
  return { g, h, door, foes, wait }
}
describe('夜に家へ逃げ込む', () => {
  it.each([[['walker']], [['walker', 'walker']], [['runner']]])(
    '%s は戸を叩くが、中で音を立てずにいれば諦め、手当てをする間ができる',
    (kinds) => {
      const { g, h, door, foes, wait } = inside(kinds)
      expect(wait({ crouch: true }, 4)).toBeGreaterThan(0)
      wait({ crouch: true }, 20)
      expect(doorState(g, door).hp).toBeGreaterThan(0)
      expect(foes.every((f) => f.mind !== 'chase')).toBe(true)
      expect(h.hp).toBeGreaterThan(55)
    },
  )
  it('中で走り回れば、戸を破って入ってくる', () => {
    const { g, h, door } = inside(['walker'])
    run(g, 25 * rate, (t) => {
      g.state.time = night
      h.hp = 60
      // 壁に当たっても、足音は出る。
      if (t % 10 === 0) g.sound('step', h, 9, { by: 'hero' })
      return {}
    })
    expect(doorState(g, door).hp).toBeLessThanOrEqual(0)
  })
  it('追われている間は、壁の跡を調べるより、戸の開け閉めを先に選ぶ', () => {
    const g = village(),
      h = g.state.hero
    for (const s of g.site.seats) g.state.spent[s.id] = 1
    g.state.beat.next = 1e6
    // 四日目から、戸の脇の壁に手の跡が付く。
    g.set('shift/village/print3')
    Object.assign(h, { layer: 0, x: 425.6, y: 229.6, facing: -Math.PI / 2 })
    h.z = g.space.stand(0, h.x, h.y, 12)
    expect(offers(g).some((o) => o.text === '壁の跡を見る')).toBe(true)
    const f = put(g, 'walker', 0, 7, hunting(g))
    f.seen = { layer: 0, x: h.x, y: h.y, z: h.z, t: g.tick }
    expect(offers(g)[0]!.text).toBe('戸を開ける')
  })
  it('走る死者は、鍵のない戸でも開けずに体で叩く', () => {
    const { g, door, wait } = inside(['runner'])
    wait({ crouch: true }, 3)
    expect(doorState(g, door).open).toBe(false)
    expect(doorState(g, door).hp).toBeLessThan(door.hard)
  })
})
