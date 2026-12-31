import { describe, expect, it } from 'vitest'
import { offers, perform } from '../src/sim/offers.ts'
import { cell, seen as drawn } from '../src/sim/map.ts'
import { rate, type Foe } from '../src/sim/state.ts'
import { harmHero } from '../src/sim/hurt.ts'
import { ring } from '../src/sim/bosses/sexton.ts'
import { hurtFoe } from '../src/sim/strike.ts'
import { mouths, seat, valves } from '../src/world/regions/heart/index.ts'
import { beside, core } from '../src/world/regions/heart/mains.ts'
import { Order } from '../src/app/order.ts'
import { unreached } from './world-walk.ts'
import { carry, forked, go, hunting, input, order, put, run, village } from './sim-arena.ts'

const land = () => {
  const g = village()
  const { gate } = mouths(g.site)
  const at = (x: number, y: number) => {
    Object.assign(g.state.hero, { layer: gate.layer, x, y, vx: 0, vy: 0, hp: 100 })
    g.state.hero.z = g.space.ground(gate.layer, x, y)
  }
  at(gate.x, gate.y)
  return { g, at, layer: gate.layer }
}
const boss = (g: ReturnType<typeof land>['g']): Foe =>
  g.state.foes.find((f) => f.kind === 'sexton')!
// 次の鼓動の直後まで進める。
const beat = (g: ReturnType<typeof land>['g']) => {
  const { n } = g.state.beat
  run(g, 12 * rate, {}, () => g.state.beat.n > n)
}
const ringed = (t: number) => [core.x + Math.cos(t) * 7, core.y + Math.sin(t) * 7] as const
// 向き a に立つ番人が大技を放ち、向き b に立つ主人公が受けた傷。
const waved = (a: number, b: number) => {
  const { g, at } = land()
  at(seat.x, seat.y - 6)
  run(g, 30, { crouch: true }, () => !!boss(g))
  const f = boss(g)
  ;[f.x, f.y] = ringed(a)
  f.z = g.space.ground(f.layer, f.x, f.y)
  at(...ringed(b))
  f.form['wave'] = g.tick
  f.stagger = 60
  const before = g.state.hero.hp
  run(g, 45)
  return before - g.state.hero.hp
}

describe('心臓への道', () => {
  it('4本の楔を打つまで入口はなく、打てば二つの口からどこへでも歩いて行ける', () => {
    const { g } = land(),
      { gate } = mouths(g.site)
    const doors = () => g.site.passages.filter((p) => p.b.layer === gate.layer && g.site.shown(p))
    expect(doors()).toHaveLength(0)
    g.set('heartOpen')
    expect(doors()).toHaveLength(2)
    expect(unreached(g.site, ['heartOpen'], 'heart')).toEqual([])
  })
  it('一度下りた後は、大聖堂の裏の墓地からも下りられる', () => {
    const { g } = land(),
      flags = ['heartOpen', 'been/heart', 'knellSits']
    for (const f of flags) g.set(f)
    expect(g.site.passages.filter((p) => p.id.endsWith('/graves') && g.site.shown(p))).toHaveLength(
      1,
    )
    expect(unreached(g.site, flags, 'city')).toEqual([])
    expect(unreached(g.site, flags, 'heart')).toEqual([])
  })
  it('初めて下りる前でも、墓の底をつるはしで砕けば墓地から下りられる', () => {
    const { g } = land(),
      post = g.site.posts.find((p) => p.id.endsWith('city/grave/dig'))!,
      rifts = () =>
        g.site.passages.filter((p) => p.id.includes('/city/graves') && g.site.shown(p)).length
    for (const s of g.site.seats) g.state.spent[s.id] = 1
    g.state.foes = []
    const deed = () => offers(g).find((o) => o.target === post.id)
    const stand = () => Object.assign(g.state.hero, { ...post, x: post.x + 1.7 })
    stand()
    expect(deed()).toBeUndefined()
    g.set('heartOpen')
    expect(deed()?.why).toBeDefined()
    carry(g, 'pickaxe')
    expect(deed()?.why).toBeUndefined()
    expect(rifts()).toBe(0)
    order(g, { do: 'use', act: 'deed', target: post.id }, 250)
    expect(rifts()).toBe(1)
    expect(unreached(g.site, ['heartOpen', 'graveDug', 'knellSits'], 'city')).toEqual([])
    // 下りた後も、口は一つのまま残る。
    g.set('been/heart')
    expect(rifts()).toBe(1)
  })
  it('昼に下りても10秒以内に鼓動が届き、弁は鼓動のたびに開いて閉じる', () => {
    const { g } = land()
    g.state.time = 36
    beat(g)
    expect(g.state.beat.n).toBeGreaterThan(0)
    for (const v of valves) {
      const seen = new Set<number>()
      run(g, 9 * rate, () => {
        seen.add(g.flag(v.id))
        return {}
      })
      expect(
        [...seen].toSorted((a, b) => a - b),
        v.id,
      ).toEqual([0, 1])
    }
  })
  it('閉じる弁に挟まれると傷を負い、どちらかの側へ出される', () => {
    const { g, at } = land()
    const v = valves[0]
    beat(g)
    run(g, rate)
    at(v.x, v.y)
    run(g, 6 * rate, {}, () => g.flag(v.id) === 1)
    const { hero } = g.state
    expect(hero.hp).toBeLessThan(90)
    expect(Math.hypot(hero.x - v.x, hero.y - v.y)).toBeGreaterThan(1.2)
  })
  it('血の流れに浸かると、神の血の影響が進む', () => {
    const { g, at } = land()
    at(1009, 286)
    expect(g.space.depth(g.state.hero)).toBeGreaterThan(0.2)
    run(g, 5 * rate)
    expect(g.state.hero.vein).toBeGreaterThan(5)
  })
})
describe('墓守', () => {
  it('鼓動と同時に床を打ち、直後だけ胸が開いて深く傷つく', () => {
    const { g, at } = land()
    at(seat.x, seat.y + 6)
    run(g, 30)
    beat(g)
    beat(g)
    const f = boss(g)
    run(g, 3)
    expect(f.form['open']).toBe(1)
    const cut = { harm: 40, how: 'slash', weight: 0, from: 0, by: 'hero' } as const
    const before = f.hp
    hurtFoe(g, f, cut)
    const deep = before - f.hp
    f.form['open'] = 0
    const now = f.hp
    hurtFoe(g, f, cut)
    expect(deep).toBeGreaterThan((now - f.hp) * 3)
  })
  it('床を伝わる鼓動は、離れるか、避けている間は当たらない', () => {
    for (const far of [ring - 3, ring + 4]) {
      const { g, at } = land()
      at(seat.x, seat.y + 3)
      run(g, 60)
      const f = boss(g)
      f.mind = 'chase'
      // 広間の外まで追って歩くと、別の物に傷つけられる。
      const stay = () => {
        Object.assign(f, { x: seat.x + 7, y: seat.y })
        return {}
      }
      const hold = () => {
        at(f.x - far, f.y)
        delete f.act
      }
      run(
        g,
        12 * rate,
        () => {
          const left = (g.state.beat.next - g.state.time) * 80 * rate
          stay()
          if (left > 26) hold()
          return {}
        },
        () => (f.form['bare'] ?? 0) > 0,
      )
      expect(f.form['bare'], String(far)).toBeGreaterThan(0)
      // 打った瞬間には当たらず、輪が届いた時に当たる。
      expect(g.state.hero.hp).toBe(100)
      run(g, 20, stay)
      if (far < ring) expect(g.state.hero.hp).toBeLessThan(100)
      else expect(g.state.hero.hp).toBe(100)
    }
  })
  it('胸が開いている間は、膝をついて動かず、剣が届く', () => {
    const { g, at } = land()
    at(seat.x, seat.y + 6)
    run(g, 30)
    beat(g)
    const f = boss(g)
    run(
      g,
      12 * rate,
      () => ((g.state.hero.hp = 100), {}),
      () => f.form['open'] === 1 && !f.act,
    )
    expect(f.form['open']).toBe(1)
    const { x, y, hp } = f
    at(f.x, f.y + 2.8)
    run(g, 25, (t) => ({ attack: t < 2, aimed: true, aim: -Math.PI / 2 }))
    expect(Math.hypot(f.x - x, f.y - y)).toBeLessThan(0.3)
    expect(hp - f.hp).toBeGreaterThan(20)
  })
  it('輪が届く時に避けていれば、鼓動を越せる', () => {
    const { g, at } = land()
    at(seat.x, seat.y + 3)
    run(g, 60)
    const f = boss(g)
    f.mind = 'chase'
    run(
      g,
      12 * rate,
      () => {
        const wave = f.form['wave'] ? g.tick - f.form['wave'] : -1
        if (wave < 0) {
          at(f.x - 5, f.y)
          if ((g.state.beat.next - g.state.time) * 80 * rate > 26) delete f.act
        }
        return wave === 0 ? input({ dodge: true, mx: -1 }) : input()
      },
      () => !!f.form['bare'] && !f.form['wave'],
    )
    expect(f.form['bare']).toBeGreaterThan(0)
    run(g, 5)
    expect(g.state.hero.hp).toBe(100)
  })
  it('心臓へは、血の流れ込む西の門からだけ近づける。墓守が倒れると手前も開く', () => {
    const { g } = land(),
      layer = g.state.hero.layer
    // 外の輪から心臓の脇まで、体の幅を保ってまっすぐ歩けるか。
    const ways = () =>
      Array.from({ length: 48 }, (_, i) => i * 7.5).filter((deg) => {
        const a = (deg * Math.PI) / 180
        for (let r = 12; r > 6.4; r -= 0.2) {
          const x = core.x + Math.cos(a) * r,
            y = core.y + Math.sin(a) * r
          if (!g.space.free(layer, x, y, g.space.ground(layer, x, y), 0.3, 1.7)) return false
        }
        return true
      })
    expect(ways()).toContain(165)
    expect(ways().filter((deg) => deg < 115 || deg > 205)).toEqual([])
    g.set('sextonDown')
    run(g, 2)
    expect(ways().some((deg) => deg > 75 && deg < 105)).toBe(true)
  })
  it('腸の蛇は、閉じた弁の向こうの相手には噛みつかない', () => {
    for (const shut of [true, false]) {
      const { g, at, layer } = land(),
        [v] = valves,
        c = Math.cos(v.turn),
        s = Math.sin(v.turn)
      g.set('heartOpen')
      for (const o of g.site.seats) g.state.spent[o.id] = 1
      g.state.foes = []
      const spot = (d: number) => ({
        layer,
        x: v.x + c * d,
        y: v.y + s * d,
        z: g.space.ground(layer, v.x + c * d, v.y + s * d),
      })
      const pulse = () => {
        const { beat: b } = g.state
        b.last = g.tick - Math.round((v.late + (shut ? 60 : 1)) * rate)
        b.next = g.state.time + 9
        at(spot(1.4).x, spot(1.4).y)
        return {}
      }
      run(g, 5, pulse)
      const f = put(g, 'bowel', 0, 0, { ...hunting(g), form: { deep: 0 }, facing: v.turn })
      Object.assign(f, spot(-1.2))
      let bit = 0
      run(g, 4 * rate, () => {
        pulse()
        f.aware = 1
        f.seen = { ...spot(1.4), t: g.tick }
        if (f.act?.name === 'lunge') bit++
        return {}
      })
      if (shut) expect(bit).toBe(0)
      else expect(bit).toBeGreaterThan(0)
    }
  })
  it('傷つくほど段階が進んで鼓動が速くなり、倒すと心臓に触れられる', () => {
    const { g, at } = land()
    at(seat.x, seat.y + 6)
    run(g, 90)
    const f = boss(g)
    for (const [share, phase] of [
      [0.5, 2],
      [0.2, 3],
    ] as const) {
      f.hp = 1300 * share
      g.state.hero.hp = 100
      run(g, 4 * rate, {}, () => f.form['phase'] === phase)
      expect(f.form['phase']).toBe(phase)
      expect(g.flag('sextonPhase')).toBe(phase)
    }
    const reach = () => {
      at(core.x, core.y + 8)
      return offers(g).some((o) => o.act === 'choose')
    }
    expect(reach()).toBe(false)
    hurtFoe(g, f, { harm: 9999, how: 'crush', weight: 0, from: 0, by: 'hero' })
    run(g, 5)
    expect(g.flag('sextonDown')).toBe(1)
    expect(reach()).toBe(true)
    const o = offers(g).find((v) => v.act === 'choose')!
    perform(g, o.act, o.target)
    expect(g.news.some((n) => n.kind === 'panel' && n.panel === 'choose')).toBe(true)
  })
  it('二つ目の段階の途中で保存しても、続きが変わらない', () => {
    const { g, at } = land()
    at(seat.x, seat.y + 6)
    run(g, 90)
    const f = boss(g)
    f.hp = 600
    run(g, 6 * rate, {}, () => f.form['phase'] === 2)
    expect(f.form['phase']).toBe(2)
    g.state.hero.hp = 100
    const [again, whole] = forked(g, 10 * rate)
    expect(again).toEqual(whole)
  })
  it('刃で打っても止まらない。場所の説明はしない', () => {
    const { g, at } = land()
    g.active = []
    for (const v of g.site.seats) g.state.spent[v.id] = 1
    g.state.foes = []
    at(core.x, core.y + 4.6)
    const said: string[] = []
    for (let i = 0; i < 3; i++)
      said.push(...run(g, 40, (t) => ({ attack: t === 0, aimed: true, aim: -Math.PI / 2 })).said)
    expect(said.filter((v) => v.includes('刃では止まらない'))).toHaveLength(1)
  })
  it('倒さなくても、裏から心臓に手を当てれば静まる', () => {
    const { g, at } = land()
    at(beside(7.6).x, beside(7.6).y)
    run(g, 3)
    const o = offers(g).find((v) => v.act === 'deed')!
    expect(o.text).toBe('両手を心臓に当てる')
    perform(g, o.act, o.target)
    run(g, 60)
    expect(g.flag('sextonDown')).toBe(1)
    expect(boss(g).act?.name).toBe('kneel')
    // 静まった後は、近づいても襲わず、弁も閉じない。
    at(seat.x, seat.y + 3)
    run(g, 12 * rate)
    expect(g.state.hero.hp).toBeGreaterThan(95)
    for (const v of valves) expect(g.flag(v.id)).toBe(0)
  })
  it('墓守が見ている正面を除き、心臓に手の届く所ならどこからでも手を当てられる', () => {
    const { g, at } = land()
    const spots = (act: string, half: number) => {
      const lost: string[] = []
      for (let a = -half; a <= half; a += Math.PI / 24)
        for (const r of [5.2, 6, 6.8]) {
          const x = core.x + Math.cos(a - Math.PI / 2) * r,
            y = core.y + Math.sin(a - Math.PI / 2) * r,
            { hero } = g.state
          at(x, y)
          if (!g.space.free(hero.layer, x, y, hero.z, 0.3)) continue
          if (!offers(g).some((o) => o.act === act)) lost.push(`${x.toFixed(1)} ${y.toFixed(1)}`)
        }
      return lost
    }
    expect(spots('deed', 2.2)).toEqual([])
    at(core.x, core.y + 6.8)
    expect(offers(g).some((o) => o.act === 'deed')).toBe(false)
    g.set('sextonDown')
    expect(spots('choose', Math.PI)).toEqual([])
  })
  it('心臓に触れると墓守が歩いてくるが、気づかれずに触れた者は間に合う', () => {
    const { g, at } = land()
    at(beside(7.6).x, beside(7.6).y)
    run(g, 30, { crouch: true }, () => !!boss(g))
    const o = offers(g).find((v) => v.act === 'deed')!
    order(g, { do: 'use', act: o.act, target: o.target })
    const far = () => Math.hypot(boss(g).x - g.state.hero.x, boss(g).y - g.state.hero.y)
    const before = far()
    run(g, 4 * rate)
    expect(far()).toBeLessThan(before - 4)
    run(g, 2 * rate)
    expect(g.flag('calmed')).toBe(1)
    expect(g.state.hero.hp).toBeGreaterThan(95)
    // 膝をついた後は、その場から動かない。
    const { x, y } = boss(g)
    run(g, 2 * rate)
    expect(Math.hypot(boss(g).x - x, boss(g).y - y)).toBeLessThan(0.1)
  })
  it('手を当て終えると、そこから動かずに心臓へ手を伸ばせて、近くの死者はすぐには襲えない', () => {
    let n = 0
    for (let a = 0; a < 2 * Math.PI; a += 0.7)
      for (const r of [0.5, 1.7, 2.9]) {
        const { g, at } = land()
        at(beside(6.5).x + Math.cos(a) * r, beside(6.5).y + Math.sin(a) * r)
        if (!offers(g).some((o) => o.act === 'deed')) continue
        n++
        const foe = put(g, 'walker', 4, 0, hunting(g))
        g.active = [foe]
        g.set('sextonDown')
        g.set('calmed')
        expect(offers(g)[0]?.act, `${a} ${r}`).toBe('choose')
        run(g, 2)
        expect(foe.stagger).toBeGreaterThan(90)
      }
    expect(n).toBeGreaterThan(8)
  })
  it('追われている間は、足元に遺体があっても、手を当てる方を先に出す', () => {
    const { g, at } = land()
    const f = put(g, 'walker', 0, 0, { dead: 1 })
    let n = 0
    for (let a = 0; a < 2 * Math.PI; a += 0.5)
      for (const r of [0.5, 1.5, 2.5]) {
        at(beside(6.5).x + Math.cos(a) * r, beside(6.5).y + Math.sin(a) * r)
        const h = g.state.hero
        Object.assign(f, { layer: h.layer, x: h.x + 0.3, y: h.y, z: h.z })
        const foe = put(g, 'walker', 9, 0, hunting(g))
        g.active = [f, foe]
        const list = offers(g).map((o) => o.act)
        g.state.foes = g.state.foes.filter((o) => o !== foe)
        if (!list.includes('deed') || !list.includes('body')) continue
        n++
        expect(list.indexOf('deed')).toBeLessThan(list.indexOf('body'))
      }
    expect(n).toBeGreaterThan(5)
  })
  it('自分の遺体が足元にあっても、手を当てる方を先に出し、遺体は起き上がらない', () => {
    const { g, at } = land()
    at(beside(6.5).x, beside(6.5).y)
    const h = g.state.hero
    const f = put(g, 'walker', 0.3, 0, { dead: 1, who: 'knight' })
    g.active = [f]
    const list = new Order().arrange(offers(g), h)
    expect(list[0]?.text).toBe('両手を心臓に当てる')
    expect(list.some((o) => o.target === f.id)).toBe(true)
    g.state.time += 40
    at(seat.x, seat.y + 12)
    run(g, 30 * rate, () => {
      h.hp = 100
      return {}
    })
    expect(f.dead).toBeDefined()
  })
  it('大技の輪は、心臓を挟んだ反対側には届かない', () => {
    // 西の開いた側では、横に並んでいれば届く。
    expect(waved(Math.PI, Math.PI + 0.7)).toBeGreaterThan(15)
    for (const a of [0, 0.8, 1.6, 2.4, Math.PI]) expect(waved(a, a + Math.PI), `${a}`).toBe(0)
  })
  it('傷を受けて手が離れても、続きから当てられる。離れすぎると、初めからになる', () => {
    const { g, at } = land()
    g.active = []
    for (const v of g.site.seats) g.state.spent[v.id] = 1
    g.state.foes = []
    at(beside(7.6).x, beside(7.6).y)
    run(g, 3)
    const o = offers(g).find((v) => v.act === 'deed')!,
      touch = () => {
        order(g, { do: 'use', act: o.act, target: o.target })
        return g.state.hero.task!.t
      }
    expect(touch()).toBeLessThan(2)
    run(g, 100)
    const { t } = g.state.hero.task!
    harmHero(g, { harm: 24, how: 'blunt', by: '' })
    expect(g.state.hero.task).toBeUndefined()
    run(g, 10 * rate)
    expect(touch()).toBeGreaterThanOrEqual(t)
    delete g.state.hero.task
    run(g, 31 * rate)
    expect(touch()).toBeLessThan(2)
  })
  it('背後を歩く者には足音で気づき、しゃがんで抜ける者には気づかない', () => {
    for (const crouch of [true, false]) {
      const { g, at } = land()
      at(seat.x, seat.y - 6)
      run(g, 30, { crouch: true }, () => !!boss(g))
      const f = boss(g),
        back = f.facing + Math.PI
      at(f.x + Math.cos(back) * 3.6 - Math.sin(back), f.y + Math.sin(back) * 3.6 + Math.cos(back))
      run(g, 5 * rate, (t) => go(back + Math.PI / 2 + (t % 60 < 30 ? 0 : Math.PI), { crouch }))
      expect(f.mind === 'chase', crouch ? 'しゃがむ' : '歩く').toBe(!crouch)
    }
  })
  it('神の血が濃い相手には、傷つけられるまで手を出さない', () => {
    const { g, at } = land()
    g.state.hero.vein = 75
    at(seat.x, seat.y + 6)
    run(g, 5 * rate, () => {
      g.state.hero.vein = 75
      return {}
    })
    const f = boss(g)
    expect(f.mind).toBe('notice')
    hurtFoe(g, f, { harm: 30, how: 'slash', weight: 0, from: 0, by: 'hero' })
    run(g, 10)
    expect(f.mind).toBe('chase')
  })
})

const fled = () => {
  const g = village()
  for (const f of ['heartOpen', 'been/heart']) g.set(f)
  for (const o of g.site.seats) g.state.spent[o.id] = 1
  g.state.foes = []
  const rift = g.site.passages.find((p) => p.id.endsWith('/graves'))!,
    stand = (x: number, y: number) =>
      Object.assign(g.state.hero, { layer: 0, x, y, z: g.space.ground(0, x, y) })
  return { g, rift, stand }
}
const nest = (x: number, y: number) => {
  const { g, at } = land()
  g.set('heartOpen')
  for (const o of g.site.seats) g.state.spent[o.id] = 1
  g.state.foes = []
  at(1031, 304.6)
  const f = put(g, 'bowel', -3, -0.6, hunting(g))
  at(x, y)
  return { g, f }
}
const noisy = (g: ReturnType<typeof nest>['g']) => () => {
  g.sound('step', { ...g.state.hero }, 9, { by: 'hero' })
  return {}
}
describe('追われながら下りる', () => {
  it('墓地の裂け目は、縁のどこに立っても下りられる', () => {
    const { g, stand } = fled()
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6
      stand(981.4 + Math.cos(a) * 2.1, 312.4 + Math.sin(a) * 2.1)
      g.state.hero.facing = a + Math.PI
      expect(offers(g)[0]?.act, `${i}`).toBe('pass')
    }
  })
  it('追ってくる者は、足音で知らせてから2秒以上たって下りてくる', () => {
    const { g, rift, stand } = fled()
    stand(981.4, 314.6)
    const f = put(g, 'ghoul', 3, 0, hunting(g))
    perform(g, 'pass', rift.id, 'a')
    const log = run(g, 12 * rate, {}, () => f.layer === g.state.hero.layer)
    expect(g.state.hero.layer).toBe(rift.b.layer)
    expect(f.layer).toBe(rift.b.layer)
    const told = log.news.findIndex((n) => n.kind === 'say' && n.text.includes('足音が追ってくる'))
    const heard = log.cues.find((c) => c.name === 'step' && c.who === 'ghoul')
    expect(told).toBeGreaterThanOrEqual(0)
    expect(g.tick - heard!.t).toBeGreaterThanOrEqual(2 * rate)
  })
})
describe('腸の蛇から逃げる', () => {
  it('石を敷いた部屋の入口に立っても、体を中へ伸ばしてこない', () => {
    for (const y of [310.6, 311.4, 312.6]) {
      const { g, f } = nest(1034.2, y)
      const soil = () => g.space.soil(f.layer, f.x, f.y)
      let inside = 0
      run(g, 20 * rate, noisy(g), () => {
        if (soil() === 'tile') inside++
        return false
      })
      expect(inside, `${y}`).toBe(0)
      expect(g.state.hero.hp, `${y}`).toBe(100)
    }
  })
  it('石を敷いた部屋の下へは来られず、骨の床では突き上げる', () => {
    for (const [x, y, safe] of [
      [1035, 313.5, true],
      [1033, 305, false],
    ] as const) {
      const { g, f } = nest(x, y)
      run(g, 14 * rate, noisy(g), () => g.state.hero.hp < 100)
      expect(g.state.hero.hp < 100, `${x}`).toBe(!safe)
      if (safe) expect(Math.hypot(f.x - x, f.y - y)).toBeGreaterThan(1.6)
    }
  })
  it('半分まで傷つくと、鳴いて巣へ潜り、しばらく出てこない', () => {
    const { g, f } = nest(1033, 305)
    f.form['deep'] = 0
    hurtFoe(g, f, { harm: 170, how: 'slash', weight: 0, from: 0, by: 'hero' })
    const log = run(g, 10 * rate, noisy(g))
    expect(log.cues.some((c) => c.name === 'shriek')).toBe(true)
    expect(f.form['hidden']).toBe(1)
    expect(g.state.hero.hp).toBe(100)
  })
})
it('地下の地図には、歩いた所だけが、その層の分として残る', () => {
  const { g, layer } = land()
  g.state.map = []
  run(g, 12)
  const { x, y } = g.state.hero,
    [i, j] = [Math.floor(x / cell), Math.floor(y / cell)]
  expect(drawn(g.state.map, i, j, layer)).toBe(1)
  expect(drawn(g.state.map, i, j)).toBe(0)
  expect(drawn(g.state.map, i + 3, j, layer)).toBe(0)
})
