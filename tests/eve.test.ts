import { describe, expect, it } from 'vitest'
import type { Pos } from '../src/world/site.ts'
import { bagAt, calm, order, reload, run, use, village } from './sim-arena.ts'
import { recentProgress } from '../src/sim/cause.ts'
import { doorState, setDoor } from '../src/sim/doors.ts'
import { houseAt, lodgeOf, step } from '../src/sim/foes/doorstep.ts'
import type { Game } from '../src/sim/game.ts'
import { foeOf } from '../src/sim/data/foes.ts'
import { wants } from '../src/sim/foes/move.ts'
import { offers } from '../src/sim/offers.ts'
import { most, visits } from '../src/sim/scenes/firstnight.ts'
import { stackOf } from '../src/sim/bag.ts'
import { rate, type ClassId, type Foe } from '../src/sim/state.ts'
import { topics } from '../src/sim/data/talk.ts'
import { rise } from '../src/sim/rise.ts'
import { trade } from '../src/sim/story.ts'
import { tap } from '../src/world/regions/village/tower.ts'

// 五つ岩の村の最初の夜。来る者は主人公の居場所を知らず、灯り、物音、血の匂いで寄って来る。
const stand = (g: Game, p: Pos) => {
  const h = g.state.hero
  Object.assign(h, { layer: p.layer, x: p.x, y: p.y, vx: 0, vy: 0 })
  h.z = g.space.stand(p.layer, p.x, p.y, p.z)
}
// 二階家の土間の、窓から離れた所。
const inside = { layer: 0, x: 448.2, y: 245.4, z: 11.2 }
const night = (time = 18.9, cls: ClassId = 'knight') => {
  const g = village(cls, false)
  g.state.time = time
  // 過ぎた分の来訪は、もう済んでいる。
  g.set('eve', visits.filter((v) => v.at < time).length)
  stand(g, inside)
  return g
}
const own = (g: Game) => g.state.foes.find((f) => f.form['own'])
const near = (g: Game, r: number) =>
  g.active.filter(
    (f) => f.dead === undefined && Math.hypot(f.x - g.state.hero.x, f.y - g.state.hero.y) < r,
  )
const until = (g: Game, s: number, stop: () => boolean) => {
  let done = false
  run(g, s * rate, {}, () => {
    calm(g)
    done ||= stop()
    return done
  })
  return done
}
const front = (g: Game) => lodgeOf(g)!.front
const light = (g: Game) => {
  g.state.hero.left = stackOf('torch')
}

describe('最初の夜の来訪', () => {
  it('灯りを消して黙っていれば、誰にも破られずに朝を迎える', () => {
    const g = night(),
      h = g.state.hero
    let last = g.tick,
      idle = 0
    const chased: string[] = []
    until(g, 15 * 60, () => {
      const sign = g.cues.some(
        (c) =>
          ['pound', 'creak', 'sniff', 'breath', 'door', 'step'].includes(c.name) &&
          Math.hypot(c.x - h.x, c.y - h.y) < 14,
      )
      if (sign) last = g.tick
      idle = Math.max(idle, g.tick - last)
      for (const f of near(g, 20)) if (f.mind === 'chase') chased.push(f.kind)
      return g.state.time > 29.5
    })
    expect(chased).toEqual([])
    expect(h.hp).toBe(100)
    expect(doorState(g, front(g)).hp).toBeGreaterThan(0)
    // 何も起きない間は、1分半より短い。
    expect(idle / rate).toBeLessThan(90)
  }, 60_000)
  it('歩いて来る者は、主人公のいる所へ向かわず、村の道を通り抜ける', () => {
    const g = night(19.3)
    stand(g, { layer: 0, x: 419, y: 262, z: 12 })
    until(g, 200, () => false)
    const met = g.state.foes.filter((f) => f.band === 'eve').slice(0, 2)
    expect(met.length).toBeGreaterThan(0)
    expect(met.filter((f) => f.mind === 'chase')).toEqual([])
    expect(met.every((f) => f.hidden)).toBe(true)
  }, 60_000)
  it('リーゼの家にいても、足音が戸の前を通り、二階家の戸を叩く音が届く', () => {
    const g = night(19.3)
    stand(g, { layer: 0, x: 424.4, y: 225.6, z: 11.2 })
    expect(houseAt(g, g.state.hero)?.name).toBe('薬屋')
    let close = 0,
      raps = 0,
      held = false
    until(g, 330, () => {
      const by = g.state.foes.some(
        (f) => f.band === 'eve' && !f.hidden && Math.hypot(f.x - 424.6, f.y - 231) < 5,
      )
      if (by && !held) close++
      held = by
      raps += g.cues.filter(
        (c) => c.name === 'pound' && Math.hypot(c.x - 450.2, c.y - 242.4) < 1.5,
      ).length
      return false
    })
    expect(close).toBeGreaterThan(0)
    expect(raps).toBeGreaterThan(3)
    expect(g.state.folk.liese.alive).toBe(true)
  }, 90_000)
  it('灯りの漏れる家は戸口で気づかれ、戸板がきしんでから破られる', () => {
    const g = night(19.3)
    light(g)
    const seen: string[] = []
    const got = until(g, 150, () => {
      for (const c of g.cues)
        if (['breath', 'sniff', 'creak'].includes(c.name) && seen.at(-1) !== c.name)
          seen.push(c.name)
      return near(g, 8).some((f) => f.mind === 'chase')
    })
    expect(got).toBe(true)
    expect(seen.slice(0, 3)).toEqual(['breath', 'sniff', 'creak'])
  }, 60_000)
  it('戸口の気配に気づいてから灯りを消せば、去って行く', () => {
    const g = night(19.3)
    light(g)
    expect(until(g, 150, () => g.cues.some((c) => c.name === 'sniff'))).toBe(true)
    delete g.state.hero.left
    let chased = false
    until(g, 40, () => (chased ||= near(g, 12).some((f) => f.mind === 'chase')))
    expect(chased).toBe(false)
  }, 60_000)
  it('血にまみれていれば、暗くても戸口で足を止める', () => {
    const g = night(19.3)
    g.state.hero.soaked = 30
    expect(
      until(g, 150, () => near(g, 9).some((f) => !!f.form['push'] || f.mind === 'chase')),
    ).toBe(true)
  }, 60_000)
})

const knock = (g: Game) => until(g, 90, () => own(g)?.form['step'] === step.knock)
const lift = (g: Game, f: Foe, side: number) => {
  run(g, 5)
  const turn = f.facing + (side > 0 ? 0 : Math.PI)
  stand(g, { layer: 0, x: f.x + Math.cos(turn) * 0.8, y: f.y + Math.sin(turn) * 0.8, z: 11.2 })
  g.state.hero.facing = turn + Math.PI
  return offers(g).find((o) => o.act === 'lift')
}
const seated = (g: Game) => {
  expect(knock(g)).toBe(true)
  setDoor(g, front(g), true)
  // 奥の戸口の陰で待つ。
  stand(g, { layer: 0, x: 451.3, y: 246.9, z: 11.2 })
  expect(until(g, 40, () => own(g)!.form['step'] === step.sit)).toBe(true)
  return own(g)!
}
describe('帰って来る家の持ち主', () => {
  it('椅子の位置が分かっていても、村が閉じたら二階家を見つけない', () => {
    const g = night(20.65)
    const chair = lodgeOf(g)!.chair
    expect(chair.part).toBe('chair')
    g.set('closed')
    expect(lodgeOf(g)).toBeUndefined()
    g.set('closed', 0)
    expect(lodgeOf(g)!.chair).toBe(chair)
  })
  it('戸を叩き、返事がなければ去り、朝の前にもう一度来て立ち続ける', () => {
    const g = night(20.65)
    expect(knock(g)).toBe(true)
    expect(until(g, 20, () => g.cues.some((c) => c.name === 'pound'))).toBe(true)
    expect(g.cues.find((c) => c.name === 'pound')?.source).toBe(own(g)!.id)
    expect(until(g, 90, () => own(g)!.form['step'] === step.away)).toBe(true)
    g.state.time = 27.05
    g.set(
      'eve',
      visits.findLastIndex((v) => v.who === 'own'),
    )
    until(g, 120, () => own(g)!.form['step'] === step.knock)
    until(g, 100, () => false)
    expect(own(g)!.form['step']).toBe(step.knock)
  }, 60_000)
  it('戸を開けて脇へよければ、気づかずに入って椅子に座り、戸を閉める', () => {
    const g = night(20.65),
      f = seated(g)
    until(g, 4, () => false)
    expect(f.mind).toBe('work')
    expect(f.routine).toBe('sit')
    expect(doorState(g, front(g)).open).toBe(false)
  }, 60_000)
  it('暗い部屋では、すぐ前に立っていても気づかず、灯りを持っていれば気づく', () => {
    for (const lit of [false, true]) {
      const g = night(20.65)
      knock(g)
      stand(g, { ...inside, x: 448.4, y: 244 })
      setDoor(g, front(g), true)
      let seen = false
      run(g, 25 * rate, {}, () => {
        const f = own(g)!
        // 戸をくぐってから灯す。
        if (lit && f.form['step'] === step.enter) light(g)
        return (seen ||= f.mind === 'chase' || f.mind === 'notice')
      })
      expect(seen).toBe(lit)
    }
  }, 60_000)
  it('背中側からなら腰の鍵を取れ、床の上げ戸が開く', () => {
    const g = night(20.65),
      f = seated(g)
    const o = lift(g, f, -1)
    expect(o).toMatchObject({ act: 'lift' })
    expect(o!.why).toBeUndefined()
    use(g, 'lift', f.id)
    expect(bagAt(g, 'innKey')).toBeGreaterThanOrEqual(0)
    expect(f.mind).toBe('work')
  }, 60_000)
  it('倒しても、遺体から鍵を取れる', () => {
    const g = night(20.65)
    knock(g)
    expect(own(g)!.stock?.map((s) => s.id)).toEqual(['innKey'])
  }, 60_000)
  it('保存して読み込んでも、続きから動く', () => {
    const g = reload(night(20.65))
    expect(knock(g)).toBe(true)
    const n = reload(g)
    expect(until(n, 90, () => own(n)!.form['step'] === step.away)).toBe(true)
  }, 60_000)
})

const way = (g: Game) => g.site.passages.find((p) => p.id.endsWith('/inn'))!
const open = (g: Game) => {
  const p = way(g)
  stand(g, p.a)
  return offers(g).filter((o) => o.target === p.id)
}
describe('二階家の床下の抜け道', () => {
  it('鍵がなければ開かず、鍵があれば地下から墓地の下へ出られ、倒れた後も使える', () => {
    const g = night(20)
    expect(open(g).every((o) => !!o.why)).toBe(true)
    expect(recentProgress(g)).toBeUndefined()
    g.state.hero.bag.push(stackOf('innKey'))
    const o = open(g).find((v) => !v.why)!
    use(g, o.act, o.target, o.data)
    expect(recentProgress(g)).toContain('もう鍵がいらない')
    if (!g.state.hero.layer) {
      const again = open(g).find((v) => !v.why)!
      use(g, again.act, again.target, again.data)
    }
    run(g, 60)
    expect(g.state.hero.layer).toBe(way(g).b.layer)
    expect(recentProgress(g)).toContain('もう鍵がいらない')
    // 外へ出る、別の梯子まで歩ける。
    const { hero: h } = g.state,
      out = g.site.passages.filter(
        (p) =>
          p !== way(g) &&
          [p.a, p.b].some((q) => q.layer === h.layer && Math.hypot(q.x - h.x, q.y - h.y) < 70),
      )
    expect(
      out.some((p) => {
        const q = p.a.layer === h.layer ? p.a : p.b
        return !!g.router.find(h, q, { ...wants(foeOf('walker')), most: 40000 })?.length
      }),
    ).toBe(true)
    g.state.hero.dead = g.state.time
    rise(g)
    delete g.state.hero.act
    expect(open(g).some((v) => !v.why)).toBe(true)
    expect(recentProgress(g)).toBeUndefined()
  }, 60_000)
})

describe('塔の血', () => {
  it('夜だけ汲め、汲むほど遠くまで響き、匂いが付く', () => {
    const day = night(14)
    stand(day, { ...tap, y: tap.y + 1.1 })
    run(day, 2)
    expect(offers(day).some((o) => o.target.endsWith('/tap'))).toBe(false)
    const g = night(19.2),
      h = g.state.hero
    const before = h.bag.filter((s) => s.id === 'bloodVial').reduce((n, s) => n + s.n, 0)
    // 塔の周りの死者が、門から出て行くのを待つ。
    stand(g, inside)
    until(g, 75, () => false)
    expect(
      near(g, 60).filter(
        (f) =>
          f.kind === 'walker' &&
          !f.passing &&
          !f.form['pent'] &&
          !f.hidden &&
          Math.hypot(f.x - tap.x, f.y - tap.y) < 12,
      ),
    ).toEqual([])
    const loud: number[] = [],
      rings: string[] = []
    for (let i = 0; i < most; i++) {
      const heard: number[] = []
      // 音と匂いだけを確かめる。
      g.state.foes.length = 0
      stand(g, { ...tap, y: tap.y + 1.1 })
      h.facing = -Math.PI / 2
      run(g, 2)
      const post = g.site.posts.find((p) => p.id.endsWith('/tap'))!
      order(g, { do: 'use', act: 'deed', target: post.id })
      const log = run(g, 130, {}, () => {
        for (const c of g.cues) if (['pour', 'bell'].includes(c.name)) heard.push(c.loud)
        return false
      })
      for (const c of log.cues) if (c.name === 'bell') rings.push(c.stuff!)
      expect(log.said.some((text) => text.includes('鐘の綱'))).toBe(i === 2)
      expect(g.flag('tapOpen')).toBe(i + 1 < most ? 1 : 0)
      expect(g.flag('tapTaut')).toBe(i === 1 || i === 2 ? 1 : 0)
      loud.push(Math.max(0, ...heard))
    }
    expect(rings).toEqual(['tug', 'taut', 'tower'])
    expect(loud).toEqual([...new Set(loud)].toSorted((a, b) => a - b))
    expect(loud.at(-1)).toBeGreaterThan(40)
    const after = h.bag.filter((s) => s.id === 'bloodVial').reduce((n, s) => n + s.n, 0)
    expect(after - before).toBe(most)
    // 鐘は、門から死者を呼ぶ。
    expect(g.state.foes.filter((f) => f.band === 'eve').length).toBeGreaterThan(1)
    expect(h.soaked).toBeGreaterThan(g.state.time + 1.5)
    // 一晩の分を汲み切ると、管が萎びる。
    run(g, 5)
    expect(offers(g).some((o) => o.target.endsWith('/tap'))).toBe(false)
  }, 60_000)
  it('3本で止めて読み直しても、鐘は鳴り直さず、夜明けに管が萎む', () => {
    const g = night(19.2)
    stand(g, { ...tap, y: tap.y + 1.1 })
    g.set('tapDrawn', 3)
    run(g, 1)
    const saved = reload(g)
    expect(run(saved, 10).cues.some((c) => c.name === 'bell')).toBe(false)
    expect(saved.flag('tapTaut')).toBe(1)
    saved.state.time = 30.1
    run(saved, 2)
    expect(saved.flag('tapTaut')).toBe(0)
    expect(saved.flag('tapOpen')).toBe(0)
  })
  it('井戸で洗えば、匂いが落ちる', () => {
    const g = night(20),
      well = g.site.posts.find(
        (p) => p.use === 'well' && !p.layer && Math.hypot(p.x - 431, p.y - 238) < 3,
      )!
    g.state.hero.soaked = 24
    stand(g, { ...well, y: well.y + 1.3 })
    use(g, 'wash', well.id)
    expect(g.state.hero.soaked).toBeLessThan(g.state.time)
  })
})

describe('塔の周りの死者', () => {
  it('夜は門から出て行き、朝には持ち場へ戻る', () => {
    const g = night(18.98)
    until(g, 95, () => false)
    const gone = g.state.foes.filter((f) => f.form['shift'])
    expect(gone.length).toBeGreaterThan(2)
    expect(gone.filter((f) => !f.hidden && Math.hypot(f.x - tap.x, f.y - tap.y) < 12)).toEqual([])
    stand(g, { layer: 0, x: 410, y: 262, z: 12 })
    g.state.time = 29.7
    until(g, 4, () => false)
    expect(gone.every((f) => !f.hidden && Math.hypot(f.x - f.home.x, f.y - f.home.y) < 6)).toBe(
      true,
    )
  }, 60_000)
})

const nap = (g: Game) => {
  const bed = g.site.posts.find(
    (p) => p.use === 'bed' && Math.hypot(p.x - 450.8, p.y - 243.7) < 1.5,
  )!
  stand(g, bed)
  g.state.hero.tired = 95
  order(g, { do: 'sleep', hours: 9 })
  run(g, 60 * rate, {}, () => !g.state.hero.asleep)
}
describe('最初の夜が明ける', () => {
  it('夜に歩いていた者も、戸の前の持ち主も、朝のうちに村を出て行く', () => {
    const g = night(26)
    until(g, 3.6 * 80, () => g.state.time > 29.55)
    expect(near(g, 20).filter((f) => f.band === 'eve' || f.form['own'])).not.toEqual([])
    until(g, 150, () => false)
    expect(near(g, 20).filter((f) => f.band === 'eve' || f.form['own'])).toEqual([])
    expect(g.state.hero.hp).toBe(100)
  }, 120_000)
})
describe('夜に出る理由', () => {
  it('リーゼが、塔の血と、それで何が得られるかを話す。話の値で、買い付け人は鎖帷子を渡す', () => {
    const g = night(18.2),
      topic = topics.find((t) => t.who === 'liese' && t.first)!
    expect(topic.lines.join('')).toMatch(/塔の管.*2本で鎖帷子/)
    const bag = g.state.hero.bag
    bag.push(stackOf('bloodVial', 2))
    expect(trade(g, 'buyer', [[bag.length - 1, 2]], [['mail', 1]])).toBe(true)
  })
})
describe('最初の夜に眠る', () => {
  it('戸を叩く音で一度は目が覚め、戸を開けるか、黙っているかを選べる', () => {
    const g = night(20)
    nap(g)
    expect(g.state.hero.asleep).toBeUndefined()
    expect(g.state.time).toBeLessThan(21.5)
    expect(own(g)!.form['step']).toBe(step.knock)
    // 目が覚めてから、返事を待つ間が30秒はある。
    until(g, 30, () => false)
    expect(own(g)!.form['step']).toBe(step.knock)
    stand(g, inside)
    setDoor(g, front(g), true)
    expect(until(g, 40, () => own(g)!.form['step'] === step.sit)).toBe(true)
  }, 60_000)
  it('眠り直せば朝まで眠れて、体が治る代わりに、血と鍵の機会を失う', () => {
    const g = night(20)
    g.state.hero.hp = 45
    nap(g)
    nap(g)
    expect(g.state.time).toBeGreaterThan(28.8)
    expect(g.state.hero.hp).toBeGreaterThan(85)
    expect(bagAt(g, 'innKey')).toBe(-1)
    // 持ち主は、夜が明けるまで戸の前に立ち、明ければ去る。
    expect(own(g)!.form['step']).toBe(step.away)
  }, 60_000)
  it('灯りをつけたまま眠ると、戸を押す音で目が覚める', () => {
    const g = night(21.2)
    g.set('eveCalled')
    light(g)
    nap(g)
    expect(g.state.time).toBeLessThan(28)
    expect(near(g, 12).some((f) => !!f.form['push'])).toBe(true)
  }, 60_000)
})
