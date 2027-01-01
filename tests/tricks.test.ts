import { describe, expect, it } from 'vitest'
import type { Seat, Site } from '../src/world/site.ts'
import { offers, perform } from '../src/sim/offers.ts'
import { touchDoor } from '../src/sim/doors.ts'
import { foeOf } from '../src/sim/data/foes.ts'
import { stackOf } from '../src/sim/bag.ts'
import { exposure, sense } from '../src/sim/foes/sense.ts'
import { settleSeat } from '../src/sim/foes/spawn.ts'
import { hurtFoe } from '../src/sim/strike.ts'
import { arena, bagAt, carry, dummy, hunting, mid, order, put, run } from './sim-arena.ts'
import { villageSite } from './village.ts'

const hit = (coat: boolean) => {
  const g = arena()
  carry(g, 'bloodVial')
  if (coat) order(g, { do: 'coat', index: bagAt(g, 'bloodVial') }, 50)
  const f = put(g, 'armored', 1.1, 0, { ...dummy(), hp: 900 })
  run(g, 40, (t) => ({ attack: t < 2, aim: 0, aimed: true }))
  return { g, lost: 900 - f.hp }
}
const room = (s: Site) => {
  s.house('houseF', '家', mid.x, mid.y)
}
const over = (crouch: boolean) => {
  const g = arena({ lay: (s) => s.put('potShards', mid.x + 1, mid.y) })
  return run(g, 60, { mx: 1, crouch }).cues.filter((c) => c.name === 'pot').length
}
const seen = (z: number, crouch: boolean) => {
  const g = arena({ time: 48 }),
    f = put(g, 'walker', 7.5)
  Object.assign(g.state.hero, { z, crouch })
  g.shown = 0.5
  return sense(g, f, foeOf('walker')).sees
}
const lay = () => {
  const g = arena({ lay: room }),
    r = g.site.houses[0]!.rooms.find((o) => o.name === '寝室')!
  Object.assign(g.state.hero, { x: r.cx + 0.9, y: r.cy, z: r.z })
  const seat: Seat = {
    id: 's',
    kind: 'crawler',
    layer: 0,
    x: r.cx - 0.7,
    y: r.cy,
    z: r.z,
    turn: 0,
    mood: 'ceiling',
  }
  settleSeat(g, seat)
  const f = g.state.foes.at(-1)!
  g.active.push(f)
  return { g, f, r }
}
const digLoud = (tool: string) => {
  const g = arena({ lay: (s) => s.put('graveMound', mid.x + 0.6, mid.y) })
  carry(g, tool)
  const o = offers(g).find((v) => v.act === 'dig')
  const { cues } = order(g, { do: 'use', act: 'dig', target: o!.target }, o!.time! + 5)
  return cues.find((c) => c.name === 'dig' && c.loud > 10)!.loud
}

describe('神の血を塗った武器', () => {
  it('一瓶を使うと深く斬れ、当てるたびに薄れて乾く', () => {
    const plain = hit(false),
      bloody = hit(true)
    expect(plain.lost).toBeGreaterThan(0)
    expect(bloody.lost).toBeGreaterThan(plain.lost * 1.3)
    const h = bloody.g.state.hero
    expect(h.bag).toEqual([])
    expect(h.right!.coat).toBe(13)
    // 使った量は、結末と墓守に影響する。
    expect(bloody.g.state.used.blood).toBe(1)
    h.right!.coat = 1
    put(bloody.g, 'walker', 1.1, 0, { ...dummy(), hp: 900 })
    run(bloody.g, 40, (t) => ({ attack: t < 2, aim: 0, aimed: true }))
    expect(h.right!.coat).toBeUndefined()
  })
  it('暗がりでも、塗った刃を持つ者は見つかりやすい', () => {
    const g = arena({ time: 48 })
    const dark = exposure(g)
    g.state.hero.right!.coat = 5
    expect(exposure(g)).toBeGreaterThan(dark * 1.5)
  })
})
describe('餌', () => {
  it('匂い袋を投げると、鼻の利く者が主人公から離れて食べに集まる', () => {
    const g = arena()
    const f = put(g, 'hound', 12, 0, hunting(g))
    g.state.drops.push({
      id: 900,
      layer: 0,
      x: mid.x + 12,
      y: mid.y + 10,
      z: 0,
      stack: { id: 'lure', n: 1 },
      since: 36,
      lit: true,
    })
    const log = run(g, 200)
    expect(Math.hypot(f.x - mid.x - 12, f.y - mid.y - 10)).toBeLessThan(1.4)
    expect(f.mind).toBe('eat')
    expect(log.cues.some((c) => c.name === 'chew')).toBe(true)
    run(g, 420)
    expect(g.state.drops).toEqual([])
  })
  it('目の前にいる者は、餌より先に襲われる', () => {
    const g = arena()
    const f = put(g, 'hound', 3, 0, hunting(g))
    g.state.drops.push({
      id: 900,
      layer: 0,
      x: mid.x + 6,
      y: mid.y,
      z: 0,
      stack: { id: 'lure', n: 1 },
      since: 36,
      lit: true,
    })
    run(g, 60)
    expect(f.mind).not.toBe('eat')
  })
})
describe('天井に張り付いた死者', () => {
  it('鼓動が解けたら、遠くの歩く死者より近い天井の死者から息が聞こえる', () => {
    const { g, f } = lay()
    const other = put(g, 'walker', 4, 0, hunting(g))
    order(g, { do: 'quell' }, 23)
    const end = f.form['quelled']!
    expect(other.form['quelled']).toBe(end)
    const { cues } = run(g, end - g.tick, { crouch: true })
    expect(f.form['up']).toBe(1)
    expect(cues.filter((c) => c.name === 'breath')).toEqual([
      expect.objectContaining({ source: f.id, z: f.z + f.aloft! }),
    ])
  })
  it('鼓動が解けた時に真上で息を止める死者は、落ちる前の合図だけを出す', () => {
    const { g, f } = lay()
    order(g, { do: 'quell' }, 23)
    Object.assign(g.state.hero, { x: f.x, y: f.y })
    const { cues } = run(g, f.form['quelled']! - g.tick)
    expect(cues.filter((c) => c.source === f.id).map((c) => c.name)).toEqual(['hush'])
  })
  it('歩く者の真上まで這い、息を止めてから落ちて襲う', () => {
    const { g, f, r } = lay()
    expect(f.aloft).toBeGreaterThan(1.8)
    const log = run(
      g,
      200,
      (t) => ({ mx: t % 20 < 10 ? 0.3 : -0.3 }),
      () => !f.form['up'],
    )
    const names = log.cues.map((c) => c.name)
    expect(names.indexOf('crawl')).toBeGreaterThanOrEqual(0)
    // 落ちる前に、音で分かる間がある。
    const hush = log.cues.find((c) => c.name === 'hush')!,
      fall = log.cues.find((c) => c.name === 'fall')!
    expect(fall.t - hush.t).toBeGreaterThan(18)
    expect(f.aloft).toBe(0)
    expect(Math.abs(f.z - r.z)).toBeLessThan(0.3)
    run(g, 2)
    expect(f.mind).toBe('chase')
  })
  it('しゃがんで止まれば寄ってこず、射られると落ちる', () => {
    const { g, f } = lay(),
      x = f.x
    run(g, 150, { crouch: true })
    expect(f.form['up']).toBe(1)
    expect(Math.abs(f.x - x)).toBeLessThan(0.2)
    hurtFoe(g, f, { harm: 4, how: 'pierce', weight: 1, from: 0, by: 'hero' })
    run(g, 60)
    expect(f.aloft).toBe(0)
  })
})
describe('道具の使い道', () => {
  it('罠は死者の足も取り、外れて残る', () => {
    const g = arena()
    g.state.hero.x += 20
    const f = put(g, 'walker', -20, 0, { ...hunting(g) })
    g.state.snares.push({ id: 5, layer: 0, x: f.x + 1.5, y: f.y, z: 0, since: 36 })
    run(g, 200, {}, () => f.stagger > 60)
    expect(f.stagger).toBeGreaterThan(60)
    expect(g.state.snares).toEqual([])
    expect(g.state.drops.map((d) => d.stack.id)).toEqual(['snare'])
  })
  it('鋤があれば、墓を一度だけ掘り返せる', () => {
    const g = arena({ lay: (s) => s.put('graveMound', mid.x + 0.6, mid.y) })
    const digs = () => offers(g).filter((o) => o.act === 'dig')
    expect(digs()).toEqual([])
    carry(g, 'spade')
    const [o] = digs()
    perform(g, 'dig', o!.target)
    expect(g.state.drops.length + g.state.foes.length).toBe(1)
    expect(digs()).toEqual([])
  })
  it('つるはしでも墓を掘り返せるが、鋤より遠くまで響く', () => {
    expect(digLoud('pickaxe')).toBeGreaterThan(digLoud('spade') * 1.3)
  })
  it('壊れた戸は、板と釘と金槌で直せる', () => {
    const g = arena({ lay: (s) => s.house('houseF', '家', mid.x, mid.y) }),
      d = g.site.doors.find((v) => v.kind === 'door')!
    Object.assign(g.state.hero, { x: d.x, y: d.y, z: d.z })
    touchDoor(g, d).hp = 0
    carry(g, 'plank*2', 'nails*3', 'hammer')
    expect(offers(g).find((o) => o.act === 'mend')?.why).toBeUndefined()
    perform(g, 'mend', d.id)
    expect(touchDoor(g, d).hp).toBe(d.hard)
    expect(g.state.hero.bag.map((s) => s.id)).toEqual(['hammer'])
  })
  it('地面に置いた松明は、集まった死者に踏み消されることがある', () => {
    const g = arena({ time: 48 })
    g.state.hero.x += 45
    g.state.drops.push({
      id: 900,
      layer: 0,
      ...mid,
      z: 0,
      stack: stackOf('torch'),
      since: 48,
      lit: true,
    })
    for (let k = 0; k < 5; k++) put(g, 'walker', -45 + Math.cos(k), Math.sin(k), {})
    run(g, 900, {}, () => !g.state.drops[0]!.lit)
    expect(g.state.drops[0]!.lit).toBe(false)
  })
  it('割れた陶器は、歩けば鳴り、しゃがめば鳴らない', () => {
    expect(over(false)).toBeGreaterThan(0)
    expect(over(true)).toBe(0)
  })
  it('屋根や塀の上に立つと、下の敵から遠くまで見える。しゃがめば変わらない', () => {
    expect([seen(0, false), seen(4, false), seen(4, true)]).toEqual([false, true, false])
  })
})
it('世界の天井の死者は、どれも天井のある所にいる', () => {
  const s = villageSite(),
    up = s.seats.filter((v) => v.mood === 'ceiling')
  expect(up.length).toBeGreaterThanOrEqual(4)
  for (const v of up) expect(!!s.room(v) || v.layer > 0, v.id).toBe(true)
})
