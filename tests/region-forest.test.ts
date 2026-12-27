import { describe, expect, it } from 'vitest'
import { dist } from '../src/core/math.ts'
import { perchAt } from '../src/sim/bosses/caller.ts'
import { foeOf } from '../src/sim/data/foes.ts'
import { notes } from '../src/sim/data/notes.ts'
import type { Game } from '../src/sim/game.ts'
import { offers } from '../src/sim/offers.ts'
import type { Foe } from '../src/sim/state.ts'
import { hurtFoe, ignite } from '../src/sim/strike.ts'
import { gates, hammer, hollow, perches } from '../src/world/regions/forest/land.ts'
import { high, low } from '../src/world/regions/forest/web.ts'
import { Router } from '../src/world/route.ts'
import { carry, hunting, input, put, reload, run, use, village } from './sim-arena.ts'
import { unreached } from './world-walk.ts'

// 呼び声の森。塞がる道と三つの迂回、真似る声の見分け方、倒す道と倒さない道を確かめる。
const alive = (f: Foe) => f.dead === undefined
function forest(x: number, y: number, o: { seats?: boolean; time?: number; z?: number } = {}) {
  const g = village()
  for (const s of g.site.seats) if (!o.seats) g.state.spent[s.id] = 1
  Object.assign(g.state.hero, { layer: 0, x, y, z: o.z ?? g.space.ground(0, x, y) })
  g.state.time = o.time ?? 36
  g.state.night.day = 99
  g.state.beat.next = 1e6
  g.state.region = 'forest'
  g.state.flags['gateFirst'] = 1
  g.state.weather = { kind: 'clear', until: 1e6, last: 'clear', since: 0, wind: 0.2 }
  return g
}
const beast = (g: Game, i: number, o: Partial<Foe> = {}) => {
  const p = perchAt(g, i),
    f = put(g, 'caller', p.x - g.state.hero.x, p.y - g.state.hero.y, o)
  Object.assign(f.home, perchAt(g, 0))
  return f
}
const safe = (g: Game) => {
  Object.assign(g.state.hero, { hp: 100, breath: 100 })
  g.state.hero.wounds = []
  return false
}
const cut = (g: Game, f: Foe, harm: number) =>
  hurtFoe(g, f, { harm, how: 'slash', weight: 10, from: 0, by: 'hero' })
const pose = (g: Game, x: number, y: number, z = g.space.ground(0, x, y)) =>
  Object.assign(g.state.hero, { layer: 0, x, y, z })

describe('夜ごとに塞がる道', () => {
  it('日が落ちると二つの門が閉じ、朝になっても自然には開かない', () => {
    const g = forest(1300, 380, { time: 42.9 })
    run(g, 60)
    expect(g.flag('gateS') + g.flag('gateN')).toBe(0)
    g.state.time = 43.1
    run(g, 10)
    expect(g.flag('gateS')).toBe(1)
    expect(g.flag('gateN')).toBe(1)
    g.state.time = 56
    run(g, 10)
    expect(g.flag('gateS')).toBe(1)
  })
  it('門に立っている間は、閉じ込められない', () => {
    const g = forest(gates.S.x, gates.S.y, { time: 43.2 })
    run(g, 30)
    expect(g.flag('gateS')).toBe(0)
    pose(g, gates.S.x, gates.S.y + 9)
    run(g, 5)
    expect(g.flag('gateS')).toBe(1)
  })
  it.each([
    ['cut', 'hatchet'],
    ['burn', 'torch'],
    ['pull', ''],
  ] as const)('%s で開き、その夜のうちはもう塞がらない', (way, tool) => {
    const g = forest(gates.S.x, gates.S.y + 1.3, { time: 43.2 })
    g.set('gateS')
    g.set('grownS', 2)
    if (tool) carry(g, tool)
    use(g, 'deed', `act/forest/${way}S`)
    run(g, 220)
    expect(g.flag('gateS')).toBe(0)
    pose(g, gates.S.x, gates.S.y + 12)
    run(g, 60)
    expect(g.flag('gateS')).toBe(0)
    // 次の夜には、また伸びる。
    g.state.time += 24
    run(g, 5)
    expect(g.flag('gateS')).toBe(1)
  })
  it('手持ちの刃で五度斬りつけても開く', () => {
    const g = forest(gates.S.x, gates.S.y + 1.2)
    g.set('gateS')
    let t = 0
    run(
      g,
      700,
      () => (t++ % 50 === 0 ? { attack: true, aim: -Math.PI / 2, aimed: true } : {}),
      () => !g.flag('gateS'),
    )
    expect(g.flag('gateS')).toBe(0)
  })
  it('両方の門が閉じていても、南から北へ、橋の上を歩いて抜けられる', () => {
    const g = forest(1308, 422)
    g.set('gateS')
    g.set('gateN')
    const router = new Router(g.space)
    const path = router.find(
      { layer: 0, x: 1321.6, y: 421.4, z: g.space.ground(0, 1321.6, 421.4) },
      { layer: 0, x: 1318.6, y: 324.4, z: g.space.ground(0, 1318.6, 324.4) },
      { r: 0.28, tall: 1.7, drop: 0.6, most: 90000 },
    )!
    // 門の上を、床の高さで越えている。
    const over = (y: number) => {
      const i = path.findIndex((p, k) => k > 0 && p.y < y && path[k - 1]!.y >= y)
      return Math.min(path[i]!.z, path[i - 1]!.z)
    }
    expect(over(gates.S.y)).toBeGreaterThan(low - 0.7)
    expect(over(gates.N.y)).toBeGreaterThan(low - 1)
    expect(Math.max(...path.map((p) => p.z))).toBeGreaterThan(high - 0.6)
  })
  it('広場の東の地面から、門番の家の前の台へ短い距離で上がれる', () => {
    const g = forest(1308, 422),
      router = new Router(g.space)
    const path = router.find(
      { layer: 0, x: 1326, y: 397.2, z: g.space.ground(0, 1326, 397.2) },
      { layer: 0, x: 1319, y: 397.2, z: low },
      { r: 0.28, tall: 1.7, drop: 0.6, most: 20000 },
    )!
    const long = path.reduce((n, p, i) => (i ? n + dist(p, path[i - 1]!) : 0), 0)
    expect(long).toBeLessThan(12)
  })
  it('洞窟には、門の南と北と広場の三つの出入口がある', () => {
    const g = forest(1308, 422)
    const ends = g.site.passages
      .filter((p) => p.id.startsWith('pass/forest/') && !p.cls)
      .map((p) => p.a)
    expect(ends).toHaveLength(3)
    expect(ends.some((p) => p.y > gates.S.y)).toBe(true)
    expect(ends.some((p) => p.y < gates.N.y)).toBe(true)
    expect(ends.some((p) => p.y < gates.S.y && p.y > gates.N.y)).toBe(true)
  })
})
describe('真似る声', () => {
  it('会ったことのある住民の声で呼び、本物とは違う音と、本人が言わない言葉が付く', () => {
    const g = forest(1338, 388, { time: 45 })
    g.state.folk.liese.met = true
    const f = beast(g, 3)
    const log = run(g, 1500, () => ({ crouch: true }), safe)
    const calls = log.cues.filter((c) => c.name === 'call')
    expect(calls.length).toBeGreaterThan(1)
    for (const c of calls) {
      expect(c.stuff).toBe('caller')
      expect(c.who).toBe('liese')
    }
    // 本物のリーゼは、日暮れに「戸を閉めて」と言う。
    expect(log.said.join()).toContain('戸を開けて')
    expect(f.form['hidden']).toBe(1)
  })
  it('誰とも会っていなければ、知らない人の声で呼ぶ', () => {
    const g = forest(1338, 388, { time: 45 })
    beast(g, 3)
    const log = run(g, 900, { crouch: true }, safe)
    const c = log.cues.find((o) => o.name === 'call')!
    expect(c.stuff).toBe('caller')
    expect(c.who).toBeUndefined()
  })
  it('近づくと幹が開いて捕まえに来る。窪地から離れれば追ってこない', () => {
    const g = forest(1346, 368)
    const f = beast(g, 3)
    pose(g, f.x - 3.5, f.y)
    run(g, 60, {}, () => !f.form['hidden'])
    expect(f.form['hidden']).toBe(0)
    expect(f.mind).toBe('chase')
    // 開いてから襲うまでに、逃げる間がある。
    expect(f.act).toBeUndefined()
    pose(g, hollow.x - 40, hollow.y)
    // 見失ってから、しばらくは辺りを探す。
    run(g, 330, {}, safe)
    expect(f.mind).toBe('idle')
    expect(f.form['hidden']).toBe(1)
  })
  it('松明を近づけると、紛れていられなくなる', () => {
    const g = forest(1346, 368)
    const p = perchAt(g, 3)
    g.state.hero.left = { id: 'torch', n: 1, wear: 1 }
    pose(g, p.x - 2.6, p.y - 1)
    run(g, 1)
    const f = beast(g, 3)
    const log = run(g, 30, {}, () => f.act?.name === 'recoil')
    expect(f.act?.name).toBe('recoil')
    expect(log.cues.some((c) => c.name === 'shriek' && c.who === 'caller')).toBe(true)
  })
  it('物音で反対側の幹へ誘い出せる。その間に、見つからずに大槌を取れる', () => {
    const g = forest(hammer.x + 3, hammer.y - 3)
    const f = beast(g, 4)
    g.sound('hit', { layer: 0, x: 1352, y: 371, z: 3 }, 16, { by: 'hero' })
    run(g, 700, { crouch: true }, safe)
    expect(dist(f, perches[4])).toBeGreaterThan(14)
    expect(f.form['hidden']).toBe(1)
    pose(g, hammer.x + 1, hammer.y + 1.4)
    run(g, 2, { crouch: true }, safe)
    expect(offers(g).some((o) => o.target === 'store/forest/hammer')).toBe(true)
    run(g, 200, { crouch: true }, safe)
    expect(f.mind).toBe('idle')
  })
})
describe('真似る声の主との戦い', () => {
  it('髪が残る間は刃がほとんど通らず、切るほど下がり、三度目に喉が届く', () => {
    const g = forest(1352, 367)
    const f = beast(g, 3, hunting(g))
    const full = foeOf('caller').hp
    run(g, 2, {}, safe)
    cut(g, f, 60)
    expect(full - f.hp).toBeLessThan(12)
    run(g, 2, {}, safe)
    expect(f.form['hair']).toBeLessThan(0.9)
    const seen = [f.form['stage']!]
    for (let i = 0; i < 12 && f.form['stage'] !== 3; i++) {
      cut(g, f, 60)
      run(g, 2, {}, safe)
      if (!seen.includes(f.form['stage']!)) seen.push(f.form['stage']!)
    }
    expect(seen).toEqual([0, 1, 2, 3])
    expect(f.form['hair']).toBe(0)
    run(g, 130, {}, safe)
    const was = f.hp
    f.mind = 'chase'
    run(g, 2, {}, safe)
    cut(g, f, 60)
    expect(was - f.hp).toBeGreaterThan(90)
  })
  it('矢が髪で止まった時は、届いていないことと、髪を切るか焼けばよいことを知らせる', () => {
    const g = forest(1352, 367),
      f = beast(g, 3, hunting(g)),
      full = foeOf('caller').hp
    run(g, 2, {}, safe)
    hurtFoe(g, f, { harm: 40, how: 'pierce', weight: 6, from: 0, by: 'hero' })
    const log = run(g, 2, {}, safe)
    expect(full - f.hp).toBeLessThan(8)
    expect(f.form['hair']).toBe(1)
    expect(log.said.join()).toMatch(/届かない.*髪を切るか/)
    expect(g.news.some((n) => n.kind === 'hint' && n.id === 'turned')).toBe(false)
  })
  it('髪を失うたびに、いちばん遠い幹まで逃げて隠れる', () => {
    const g = forest(1352, 367)
    const f = beast(g, 3, hunting(g))
    run(g, 2, {}, safe)
    for (let i = 0; i < 3; i++) {
      cut(g, f, 60)
      run(g, 1, {}, safe)
    }
    expect(f.form['stage']).toBe(1)
    const from = { x: f.x, y: f.y }
    run(g, 500, { crouch: true }, () => safe(g) || !f.form['flee'])
    expect(f.form['flee']).toBeUndefined()
    expect(dist(f, from)).toBeGreaterThan(9)
    expect(f.form['hidden']).toBe(1)
  })
  it('猟師の結び目が残っていれば犬を呼び、ほどいてあれば呼べない', () => {
    for (const untied of [0, 1]) {
      const g = forest(1352, 367)
      g.set('knotHunter', untied)
      g.set('knotHunterTold', 1)
      const f = beast(g, 3, hunting(g))
      run(g, 2, {}, safe)
      for (let i = 0; i < 3; i++) {
        cut(g, f, 60)
        run(g, 1, {}, safe)
      }
      expect(g.state.foes.filter((o) => o.kind === 'hound').length > 0).toBe(!untied)
    }
  })
  it('火は髪を早く減らすが、炭焼きの声を持つ間はすぐ消される', () => {
    const lost = [0, 1].map((untied) => {
      const g = forest(1352, 367)
      g.set('knotBurner', untied)
      g.set('knotBurnerTold', 1)
      const f = beast(g, 3, hunting(g))
      run(g, 2, {}, safe)
      ignite(g, f, 240)
      run(g, 240, {}, safe)
      return 1 - f.form['hair']!
    })
    expect(lost[0]).toBeGreaterThan(0.05)
    expect(lost[1]).toBeGreaterThan(lost[0]! * 2)
  })
  it('倒すと森が静まり、門が二度と閉じない', () => {
    const g = forest(1352, 367)
    g.set('gateS')
    const f = beast(g, 3, hunting(g))
    f.hp = 0
    f.dead = g.tick
    run(g, 5)
    expect(g.flag('forestCalm')).toBe(1)
    expect(g.flag('gateS')).toBe(0)
    g.state.time = 45
    run(g, 5)
    expect(g.flag('gateS')).toBe(0)
  })
  it('戦いの途中で保存しても、髪と逃げ先と段がそのまま戻る', () => {
    const g = forest(1352, 367)
    const f = beast(g, 3, hunting(g))
    run(g, 2, {}, safe)
    for (let i = 0; i < 3; i++) {
      cut(g, f, 60)
      run(g, 1, {}, safe)
    }
    const next = reload(g),
      old = next.state.foes.find((o) => o.id === f.id)!
    expect(old.form).toEqual(f.form)
    expect(old.form['stage']).toBe(1)
  })
})
describe('倒さない道', () => {
  it('三つの結び目をほどくと、声の主は眠り、聞き入る死者も倒れる', () => {
    const g = forest(1331, 374, { seats: true })
    run(g, 30, { crouch: true }, safe)
    const rapt = () => g.state.foes.filter((f) => f.seat?.includes('/rapt'))
    expect(rapt().length).toBeGreaterThanOrEqual(12)
    const f = g.state.foes.find((o) => o.kind === 'caller')!
    g.set('knotHunter')
    g.set('knotFeller')
    run(g, 5, { crouch: true }, safe)
    expect(g.flag('forestCalm')).toBe(0)
    g.set('knotBurner')
    const log = run(g, 330, { crouch: true }, safe)
    expect(g.flag('forestCalm')).toBe(1)
    expect(log.said.some((s) => s.includes('ありがとう'))).toBe(true)
    expect(alive(f)).toBe(true)
    expect(f.form['asleep']).toBe(1)
    expect(rapt().some(alive)).toBe(false)
    // 眠った後は、そばを通っても開かない。
    pose(g, f.x - 2.5, f.y)
    const after = run(g, 200, {}, safe)
    expect(f.form['hidden']).toBe(1)
    expect(after.cues.some((c) => c.name === 'call')).toBe(false)
  })
  it.each(['knotHunter', 'knotFeller', 'knotBurner'])('%s は、その場でほどける', (id) => {
    const g = forest(1306, 380)
    const p = g.site.posts.find((o) => o.id === `act/forest/${id}`)!
    Object.assign(g.state.hero, { layer: p.layer, x: p.x + 1.4, y: p.y + 0.2, z: p.z })
    run(g, 3, {}, safe)
    use(g, 'deed', p.id)
    expect(g.flag(id)).toBe(1)
    run(g, 2)
    expect(g.flag('knotCount')).toBe(1)
  })
  it('聞き入る死者は、しゃがんで横を抜ければ振り向かず、大きな音で連なって起きる', () => {
    const g = forest(1329, 376, { seats: true })
    run(g, 20, { crouch: true }, safe)
    const rapt = g.active.filter((f) => f.seat?.includes('/rapt'))
    pose(g, 1331, 371)
    run(g, 160, { mx: 0.4, my: -0.9, crouch: true }, safe)
    expect(rapt.every((f) => f.form['fixed'])).toBe(true)
    const near = rapt[0]!
    pose(g, near.x - 2.4, near.y)
    for (let i = 0; i < 4; i++) {
      g.sound('hit', { ...near }, 16, { by: 'hero' })
      run(g, 1, {}, safe)
    }
    run(g, 60, {}, safe)
    expect(rapt.filter((f) => !f.form['fixed']).length).toBeGreaterThan(1)
  })
})
describe('配置', () => {
  it('門が閉じても開いても、家具と敵と出入口へ歩いて届く', () => {
    const g = forest(1306, 380)
    for (const flags of [[], ['gateS', 'gateN'], ['forestCalm', 'hammerTaken']]) {
      const lost = unreached(g.site, flags, 'forest').filter(
        (s) => !/act\/forest\/(cut|burn|pull)/.test(s),
      )
      expect(lost, flags.join()).toEqual([])
    }
    expect(g.site.unfit).toEqual([])
  })
  it('仕様表の敵が揃い、書き置きの本文がある', () => {
    const g = forest(1306, 380)
    const kinds = new Set(
      g.site.seats.filter((s) => s.id.startsWith('foe/forest/')).map((s) => s.kind),
    )
    for (const k of ['caller', 'hound', 'wolf', 'paired', 'stag', 'walker', 'crow', 'hare'])
      expect(kinds.has(k), k).toBe(true)
    for (const id of ['forest', 'voice', 'gatelog', 'hunter', 'burner', 'knots'])
      expect(notes[id]?.text.length, id).toBeGreaterThan(1)
  })
  it('家と橋の下を歩け、上の床とは別の高さに立つ', () => {
    const g = forest(1310.8, 388)
    run(g, 5, input())
    expect(g.state.hero.z).toBeLessThan(low - 2)
    pose(g, 1310.8, 388, low)
    run(g, 5, input())
    expect(g.state.hero.z).toBeGreaterThan(low - 0.2)
  })
})
