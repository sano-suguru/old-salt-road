import { describe, expect, it } from 'vitest'
import { aimWord } from '../src/ui/words.ts'
import { doorState, middle, setDoor } from '../src/sim/doors.ts'
import { gather } from '../src/sim/lamps.ts'
import { breakable, smash } from '../src/sim/smash.ts'
import { offers } from '../src/sim/offers.ts'
import { classes, rate, type ClassId } from '../src/sim/state.ts'
import { glintAt } from '../src/view/objects.ts'
import { hunting, order, put, run, village } from './sim-arena.ts'

// 死者に追われて、リーゼの家へ逃げ込んだ時。
const night = 21
const near = (d: { x: number; y: number }, r: { cx: number; cy: number }) =>
  Math.hypot(d.x - r.cx, d.y - r.cy)
function flee(cls: ClassId = 'robber', time = night) {
  const g = village(cls)
  g.state.time = time
  // 読み込んだ時刻の持ち場へ、住民を移しておく。
  run(g, 1)
  const { hero: h, folk } = g.state
  const { house } = g.site.room({ ...folk.liese, z: folk.liese.z + 0.2 })!
  const [shop, kitchen] = ['店', '台所'].map((name) => house.rooms.find((r) => r.name === name)!)
  const doors = house.doors.filter((d) => d.kind === 'door' && d.z < kitchen!.z + 1)
  const front = doors.toSorted((a, b) => middle(b).y - middle(a).y)[0]!,
    back = doors.toSorted((a, b) => middle(a).y - middle(b).y)[0]!
  expect(near(middle(back), shop!)).toBeLessThan(near(middle(back), kitchen!))
  Object.assign(h, { layer: 0, x: middle(front).x, y: middle(front).y - 1.6, z: kitchen!.z })
  const chase = (n: number, y = 1.8) =>
    Array.from({ length: n }, (_, i) =>
      put(g, 'walker', middle(front).x - h.x + i * 0.6, middle(front).y + y - h.y, hunting(g)),
    )
  return { g, h, front, back, chase }
}
describe('リーゼの家へ逃げ込む', () => {
  it('薬草の灯りは戸や火鉢と取り違えず、操作を選ぶと実際の芯が光る', () => {
    const { g, h, front } = flee()
    const rack = g.site.items.find((item) => item.part === 'herbRack')!
    const lamp = g.site.glows.find((l) => l.item === rack.id)!
    expect(Math.hypot(lamp.x - middle(front).x, lamp.y - middle(front).y)).toBeGreaterThan(
      1.5 + 1.7,
    )
    // 広場から薬草へ近づいた時、以前は干し台の火を消してしまった場所。
    Object.assign(h, { x: 426.596, y: 231.722 })
    const which = () => offers(g).filter((o) => o.act === 'douse' || o.act === 'kindle')
    expect(which()).toEqual([])
    Object.assign(h, { x: lamp.x, y: lamp.y + 1 })
    expect(which()).toHaveLength(1)
    expect(glintAt(g, which()[0]!)).toBe(lamp)
    Object.assign(h, { x: middle(front).x, y: middle(front).y + 0.8 })
    expect(which()).toEqual([])
    expect(offers(g).some((o) => o.target === front.id && o.act === 'door')).toBe(true)
  })
  it('薬草の干し台も壊せて、壊すと灯りが消える', () => {
    const { g } = flee()
    const rack = g.site.items.find((item) => item.part === 'herbRack')!
    expect(breakable(g, rack)).toBe(true)
    const lit = () => g.lamps.some((l) => l.item === rack.id)
    gather(g)
    expect(lit()).toBe(true)
    expect(smash(g, rack, 30)).toBe(true)
    gather(g)
    expect(lit()).toBe(false)
  })
  it('窓と薬草を目印に案内し、薬師がいなくなると小瓶の音もやむ', () => {
    const { g, h, front } = flee()
    g.set('been/village')
    expect(aimWord(g.state)).toContain('薬草')
    const rack = g.site.items.find((i) => i.part === 'herbRack')!
    expect(rack.lit).toBe(true)
    expect(Math.hypot(rack.x - front.x, rack.y - front.y)).toBeLessThan(5)
    Object.assign(h, { x: 431, y: 232 })
    g.state.weather.wind = 0.6
    const sounds = () =>
      run(g, 330)
        .cues.filter((c) => c.name === 'vials' || c.name === 'chain')
        .map((c) => c.name)
    expect(sounds()).toEqual(['chain', 'vials'])
    g.state.folk.liese.alive = false
    expect(sounds()).not.toContain('vials')
  })
  it('追われて入ると戸を閉めるように、戸を叩かれると裏口へ出るように言う', () => {
    const { g, front, chase } = flee()
    setDoor(g, front, true)
    chase(3, 5)
    expect(run(g, 8).said).toEqual(['薬師「戸を閉めて。早く」'])
    setDoor(g, front, false)
    const later = run(g, 6 * rate, {}, () => doorState(g, front).hp <= 0).said
    expect(later).toContain('薬師「もたないわ。奥の裏口から出て」')
    expect(later.filter((t) => t.startsWith('薬師'))).toHaveLength(1)
  })
  it('戸を閉め損ねて入られた時も、裏口へ出るように言う', () => {
    const { g, front, chase } = flee()
    setDoor(g, front, true)
    chase(1, -0.8)
    expect(run(g, 8).said).toEqual(['薬師「入ってきた。奥の裏口から出て」'])
  })
  it('同じ夜には繰り返さず、次の夜にはまた言う', () => {
    const { g, h, front, chase } = flee()
    h.hp = 100
    g.state.folk.liese.met = true
    setDoor(g, front, true)
    const [f] = chase(1, 5)
    const call = () => run(g, 8).said.filter((t) => t.startsWith('リーゼ'))
    expect(call()).toEqual(['リーゼ「戸を閉めて。早く」'])
    Object.assign(f!, { x: middle(front).x, y: middle(front).y + 5 })
    expect(call()).toEqual([])
    g.state.time += 24
    Object.assign(f!, { x: middle(front).x, y: middle(front).y + 5 })
    expect(call()).toEqual(['リーゼ「戸を閉めて。早く」'])
  })
  it('別の階にいる時は、声のする階も伝える', () => {
    const { g, front, chase } = flee(),
      { liese } = g.state.folk,
      { rooms } = front.house!
    const up = rooms.find((r) => r.name === '寝室')!
    Object.assign(liese, { x: up.cx, y: up.cy, z: up.z })
    setDoor(g, front, true)
    chase(1, 5)
    expect(run(g, 8).said).toEqual(['上の階から、薬師「戸を閉めて。早く」'])
  })
  it('追われていない時と、リーゼがいない時は黙っている', () => {
    const calm = flee()
    setDoor(calm.g, calm.front, true)
    expect(run(calm.g, 20).said).toEqual([])
    const gone = flee()
    setDoor(gone.g, gone.front, true)
    gone.g.state.folk.liese.alive = false
    gone.chase(1, 5)
    expect(run(gone.g, 8).said).toEqual([])
  })
  it('裏口にも死者がいる時は、そこへ行かせない', () => {
    const { g, h, front, back, chase } = flee()
    setDoor(g, front, true)
    chase(1, -0.8)
    put(g, 'walker', middle(back).x - h.x, middle(back).y - 1 - h.y, hunting(g))
    expect(run(g, 8).said.join()).not.toContain('裏口')
  })
  it('言われてから裏口へ向かえば、どの職業でも掴まれずに出られる', () => {
    for (const cls of classes) {
      const { g, h, front, back, chase } = flee(cls)
      const inner = front.house!.doors.find(
        (d) => d !== front && d !== back && d.kind === 'door' && d.z < h.z + 1,
      )!
      setDoor(g, inner, true)
      chase(3)
      run(g, 10 * rate, {}, () => !!g.flag('haven/out'))
      expect(g.flag('haven/out'), cls).toBeGreaterThan(0)
      const { hp } = h
      const way = [
        { x: middle(inner).x + 0.8, y: middle(inner).y },
        { x: middle(inner).x - 0.9, y: middle(inner).y },
        { x: middle(back).x, y: middle(back).y + 0.7 },
        { x: middle(back).x, y: middle(back).y - 2 },
      ]
      for (const [i, p] of way.entries()) {
        if (i === 3) {
          const o = offers(g).find((v) => v.target === back.id && v.text.includes('開ける'))
          expect(o, cls).toBeDefined()
          order(g, { do: 'use', act: o!.act, target: o!.target })
        }
        run(
          g,
          3 * rate,
          () => {
            const a = Math.atan2(p.y - h.y, p.x - h.x)
            return { mx: Math.cos(a), my: Math.sin(a), run: true }
          },
          () => Math.hypot(p.x - h.x, p.y - h.y) < 0.3,
        )
      }
      expect(h.y, cls).toBeLessThan(middle(back).y - 1)
      expect(h.hp, cls).toBe(hp)
    }
  })
})
