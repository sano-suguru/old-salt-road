import { describe, expect, it } from 'vitest'
import { dist } from '../src/core/math.ts'
import { foeOf } from '../src/sim/data/foes.ts'
import { doorState, middle, outward, setDoor, swing } from '../src/sim/doors.ts'
import { offers } from '../src/sim/offers.ts'
import { part } from '../src/sim/foes/move.ts'
import { sense } from '../src/sim/foes/sense.ts'
import type { Input } from '../src/sim/input.ts'
import { rate } from '../src/sim/state.ts'
import { hunting, put, run, village } from './sim-arena.ts'

// 追われて村の家へ逃げ込み、戸を閉めた所から始める。敵は戸のすぐ外にいる。
const night = 47
function inside(kinds: readonly string[], front = false) {
  const g = village(),
    h = g.state.hero
  for (const s of g.site.seats) g.state.spent[s.id] = 1
  g.state.beat.next = 1e6
  // 薬屋の玄関は、すぐ外の敵が中の音をいちばん近くで聞く。
  const door = g.site.doors.find((d) => {
    const at = middle(d)
    return (
      !d.layer &&
      d.hard === 60 &&
      (front ? dist(at, { x: 424.6, y: 228.8 }) < 0.5 : Math.hypot(d.x - 422, d.y - 226) < 12)
    )
  })!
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
  it.each([[['walker']], [['walker', 'walker']], [['runner']]])(
    '%s に追われていても、戸を閉めて少し奥へ歩き、しゃがんで包帯を巻き終えられる',
    (kinds) => {
      // 諦めた後にどこを歩くかは乱数で変わり、窓の外から気づき直すこともあるので、何通りも試す。
      for (let k = 0; k < 10; k++) {
        const { g, h, door, foes, wait } = inside(kinds, true)
        for (let i = 0; i < k; i++) g.random('prowl')()
        h.wounds = [{ kind: 'cut', part: 'arm', grade: 0.4, rot: 0, since: g.tick }]
        h.bag.push({ id: 'bandage', n: 1 })
        wait({ mx: -0.4, my: -0.8 }, 0.5)
        wait({ crouch: true }, 0.5)
        wait({ crouch: true, commands: [{ do: 'quick', slot: 1 }] }, 1 / rate)
        wait({ crouch: true }, 6)
        expect(foes.every((f) => f.mind !== 'chase')).toBe(true)
        wait({ crouch: true }, 14)
        expect(h.wounds.every((w) => w.dressed)).toBe(true)
        expect(doorState(g, door).hp).toBeGreaterThan(0)
        expect(h.hp).toBeGreaterThan(60)
      }
    },
  )
  it.each([
    [false, false],
    [true, true],
  ])(
    '包帯を巻く小さな音は、開いた戸のすぐ外には聞こえ、閉じた戸の外には聞こえない（開: %s）',
    (open, hears) => {
      const { g, h, door, foes } = inside(['walker'], true)
      const f = foes[0]!
      setDoor(g, door, open)
      for (let i = 0; i < rate; i++) swing(g)
      g.state.noises = []
      // 戸を挟んで 1.8 m に置き、背を向けさせて、姿ではなく音だけを比べる。
      const m = middle(door)
      for (const p of [h, f]) {
        const k = 0.9 / dist(m, p)
        Object.assign(p, { x: m.x + (p.x - m.x) * k, y: m.y + (p.y - m.y) * k })
      }
      Object.assign(f, { mind: 'chase', aware: 0.8, facing: Math.atan2(f.y - h.y, f.x - h.x) })
      delete f.seen
      Object.assign(h, { crouch: true })
      g.sound('cloths', h, 2, { by: 'hero' })
      expect(sense(g, f, foeOf(f.kind)).heard).toBe(hears)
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
    expect(offers(g)[0]!.text).toBe('外の戸を開ける')
  })
  it('追われて戸口を抜けた時は、敵との間の戸を閉める操作を、ほかの戸や窓より先に出す', () => {
    const g = village(),
      h = g.state.hero
    let seen = 0
    const wrong: string[] = []
    for (const d of g.site.doors) {
      if (d.kind !== 'door' || d.layer || !d.house || dist(d, { x: 425, y: 225 }) > 90) continue
      for (const v of g.site.doors)
        if (v.house === d.house && v.kind === 'door')
          g.state.doors[v.id] = { ...doorState(g, v), open: true, locked: false }
      g.space.version++
      const m = middle(d),
        o = outward(d)
      for (const side of [1, -1]) {
        const at = (k: number) => ({
            layer: 0,
            x: m.x + Math.cos(o) * k * side,
            y: m.y + Math.sin(o) * k * side,
          }),
          p = at(0.8),
          q = at(-3),
          z = g.space.stand(0, p.x, p.y, d.z + 0.3)
        if (!g.space.free(0, p.x, p.y, z, 0.3, 1.7)) continue
        Object.assign(h, { ...p, z })
        g.state.foes = []
        g.active = []
        put(g, 'walker', q.x - p.x, q.y - p.y, hunting(g))
        for (let k = 0; k < 8; k++) {
          h.facing = (k * Math.PI) / 4
          const top = offers(g).find((v) => v.act === 'door')
          if (!top) continue
          seen++
          if (top.target !== d.id) wrong.push(`${d.house.name} ${d.id} ${side}/${k}: ${top.text}`)
        }
      }
    }
    expect(seen).toBeGreaterThan(400)
    expect(wrong).toEqual([])
  })
  it('部屋の多い家では、外へ出る戸と部屋の間の戸を呼び分ける', () => {
    const g = village(),
      h = g.state.hero
    const names = (x: number, y: number, facing: number) => {
      Object.assign(h, { layer: 0, x, y, facing })
      h.z = g.space.stand(0, x, y, 12)
      return offers(g).map((o) => o.text)
    }
    expect(names(424.6, 227.8, Math.PI / 2).join()).toContain('外の戸を')
    const inner = g.site.doors.find(
      (d) =>
        d.house?.name === '薬屋' && d.kind === 'door' && d.z < 12 && Math.abs(d.x - 423.4) < 0.4,
    )!
    expect(names(inner.x + 0.8, inner.y, Math.PI).join()).toContain('中の戸を')
  })
  it('開いた外の戸では、中と外のどちら側に残って閉めるのかを示す', () => {
    const g = village(),
      h = g.state.hero
    const door = g.site.doors.find((d) => {
      const at = middle(d)
      return d.house?.name === '薬屋' && d.kind === 'door' && dist(at, { x: 424.6, y: 228 }) < 1.6
    })!
    setDoor(g, door, true)
    const at = middle(door),
      out = outward(door)
    const text = (far: number) => {
      const x = at.x + Math.cos(out) * far,
        y = at.y + Math.sin(out) * far
      Object.assign(h, { layer: 0, x, y, facing: far > 0 ? out + Math.PI : out })
      h.z = g.space.stand(0, x, y, door.z)
      return offers(g).find((o) => o.target === door.id && o.act === 'door')?.text
    }
    expect(text(0.9)).toBe('外から戸を閉める')
    expect(text(-0.9)).toBe('中から戸を閉める')
  })
  it('走る死者は、鍵のない戸でも開けずに体で叩く', () => {
    const { g, door, wait } = inside(['runner'])
    wait({ crouch: true }, 3)
    expect(doorState(g, door).open).toBe(false)
    expect(doorState(g, door).hp).toBeLessThan(door.hard)
  })
})

it('島の閉じた戸は、どちらから押し合っても敵を反対側へ通さない', () => {
  const g = village()
  const front = put(g, 'walker', 4)
  const back = put(g, 'walker', 5)
  g.active = [front, back]
  const crossed: string[] = []
  let seen = 0
  for (const d of g.site.doors) {
    if (d.kind !== 'door' || !g.site.shown(d) || doorState(g, d).open) continue
    const m = middle(d),
      o = outward(d)
    for (const side of [-1, 1]) {
      const c = Math.cos(o) * side,
        s = Math.sin(o) * side
      const at = (r: number) => ({ layer: d.layer, x: m.x + c * r, y: m.y + s * r })
      const p = at(0.31),
        q = at(0.59),
        z = g.space.stand(d.layer, p.x, p.y, d.z + 0.3)
      if (
        Math.abs(z - d.z) > 0.45 ||
        ![p, q].every((v) => g.space.free(d.layer, v.x, v.y, z, 0.24, 1.7))
      )
        continue
      seen++
      Object.assign(front, p, { z })
      for (let i = 0; i < 12; i++) {
        Object.assign(back, q, { z })
        part(g)
      }
      if ((front.x - m.x) * c + (front.y - m.y) * s <= 0) crossed.push(d.id)
    }
  }
  expect(seen).toBeGreaterThan(100)
  expect(crossed).toEqual([])
})
