import { beforeAll, describe, expect, it } from 'vitest'
import { dist, toward, type Spot } from '../src/core/math.ts'
import { chalkFrame, flowFrame, footFrame, Scuffs, scuffStride } from '../src/render/scuffs.ts'
import { unwind } from '../src/sim/bosses/oswald.ts'
import { sever } from '../src/sim/tendon.ts'
import { isItem } from '../src/sim/data/items.ts'
import { notes } from '../src/sim/data/notes.ts'
import { foeOf } from '../src/sim/data/foes.ts'
import { start } from '../src/sim/foes/blow.ts'
import type { Game } from '../src/sim/game.ts'
import { offers } from '../src/sim/offers.ts'
import { rate, type Foe } from '../src/sim/state.ts'
import { open } from '../src/sim/stores.ts'
import { ignite } from '../src/sim/strike.ts'
import { marks } from '../src/view/marks.ts'
import { foeSubject } from '../src/view/poses.ts'
import { hushed } from '../src/world/regions/flower/land.ts'
import { beside, curved, trail } from '../src/world/land.ts'
import { banks, flanks, mast, stake, trenches } from '../src/world/regions/field/land.ts'
import { arena, carry, hunting, order, put, reload, run, use, village, dummy } from './sim-arena.ts'
import { unreached } from './world-walk.ts'

// 赤旗の古戦場と花の丘。徴兵官オズヴァルトの対処法、倒さずに楔を打つ道、静かな場所の約束を確かめる。
const alive = (f: Foe) => f.dead === undefined
const led = (g: Game) => g.state.foes.filter((f) => f.form['led'] && alive(f))
const body = (g: Game, x: number, y: number, o: Partial<Foe> = {}) =>
  put(g, 'walker', x, y, { dead: g.tick - 900, hp: 0, ...o })
// 楔や杭のある、本物の古戦場。ほかの敵は、必要な時だけ置く。
function field(x: number, y: number, o: { seats?: boolean; time?: number } = {}) {
  const g = village()
  for (const s of g.site.seats) if (!o.seats) g.state.spent[s.id] = 1
  Object.assign(g.state.hero, { layer: 0, x, y, z: g.space.ground(0, x, y) })
  g.state.time = o.time ?? 36
  g.state.night.day = 99
  g.state.beat.next = 1e6
  g.state.region = 'field'
  // 点呼の行軍は、専用の試験で確かめる。
  g.state.flags['scene/muster'] = -1
  return g
}
const boss = (g: Game, x: number, y: number, o: Partial<Foe> = {}) =>
  put(g, 'oswald', x - g.state.hero.x, y - g.state.hero.y, o)
const layerOf = (g: Game, id: string) => g.site.survey.caves.findIndex((c) => c.plan.id === id) + 1

// 納骨所の中から始める。
const inside = (x: number, y: number) => {
  const g = field(545, 771, { seats: true })
  const layer = layerOf(g, 'field-ossuary')
  Object.assign(g.state.hero, { layer, x, y, z: g.space.ground(layer, x, y) })
  run(g, 20, { crouch: true })
  return g
}
const file = (g: Game) => g.state.foes.filter((f) => /\/(file|rear)\d/.test(f.seat ?? ''))

describe('徴兵官オズヴァルト', () => {
  it('腱を巻き上げると倒れた兵が起きる。釘を打たれた者と焼かれた者は起きない', () => {
    const g = arena()
    const free = [body(g, 5, 4), body(g, 6, -4)],
      held = [body(g, 7, 3, { still: 'nailed' }), body(g, 7, -3, { still: 'burnt' })]
    put(g, 'oswald', 9, 0, hunting(g))
    run(g, 200, {}, () => free.every(alive))
    expect(free.every(alive)).toBe(true)
    expect(held.some(alive)).toBe(false)
  })
  it('率いる数には上限があり、巻き続けても増え続けない', () => {
    const g = arena()
    for (let i = 0; i < 16; i++) body(g, 6 + (i % 4), i - 8)
    put(g, 'oswald', 14, 0, hunting(g))
    let most = 0
    run(g, 1500, {}, () => {
      g.state.hero.hp = 100
      g.state.hero.wounds = []
      most = Math.max(most, led(g).length)
      return false
    })
    expect(most).toBeGreaterThan(2)
    expect(most).toBeLessThanOrEqual(5)
  })
  it('たるんだ腱を刃で切ると、その兵だけが倒れ、また腱を通されるまで起きない', () => {
    const g = field(541, 660)
    const near = body(g, 6, 3),
      far = body(g, 2, 9)
    const f = boss(g, 553, 660, hunting(g))
    run(g, 240, {}, () => [near, far].every((m) => alive(m) && m.rise === undefined))
    // 兵を、巻き上げ機と主人公の間に立たせたまま、腱の低い所へ回り込む。
    Object.assign(f, { x: 553, y: 660, facing: Math.PI, act: undefined })
    Object.assign(near, { x: 543, y: 660, facing: Math.PI, act: undefined })
    Object.assign(far, { x: 541, y: 672, facing: Math.PI, act: undefined })
    Object.assign(g.state.hero, { x: 546, y: 658.8, z: g.space.ground(0, 546, 658.8) })
    const reach = 1.7
    sever(g, g.state.hero, reach, -Math.PI / 2, -0.6, 0.6)
    expect(alive(near)).toBe(true)
    sever(g, g.state.hero, reach, Math.PI / 2, -0.6, 0.6)
    expect(alive(near)).toBe(false)
    expect(near.risen).toBeLessThan(3)
    expect(alive(far)).toBe(true)
    expect(f.form['reel']).toBe(1)
  })
  it('巻いた腱が焼け切れると、つながった兵がまとめて倒れ、二度と起こせない', () => {
    const g = field(541, 660)
    const men = [body(g, 6, 3), body(g, 6, -3)]
    const f = boss(g, 551, 660, hunting(g))
    run(g, 240, {}, () => men.every((m) => alive(m) && m.rise === undefined))
    expect(led(g)).toHaveLength(2)
    // 一度の火では、胴を回して消される。
    ignite(g, f, 900)
    run(g, 160, {}, () => !f.burning)
    expect(f.form['reel']).toBe(1)
    expect(f.form['burn']).toBeGreaterThan(0.3)
    for (let i = 0; i < 4 && f.form['reel']; i++) {
      ignite(g, f, 900)
      run(g, 200, {}, () => !f.burning || !f.form['reel'])
    }
    expect(f.form['reel']).toBe(0)
    expect(f.form['phase']).toBe(2)
    expect(alive(f)).toBe(true)
    expect(led(g)).toEqual([])
    run(g, 900, {}, () => {
      g.state.hero.hp = 100
      return false
    })
    expect(men.some(alive)).toBe(false)
  })
  it('誰にも気づいていない間は、杭まで歩いて巻き上げ機を掛け、しばらく休む', () => {
    const g = field(537, 766)
    const f = boss(g, 549, 738)
    f.form['round'] = 5
    run(g, 1500, { crouch: true }, () => f.act?.name === 'anchor')
    expect(f.act?.name).toBe('anchor')
    expect(dist(f, mast)).toBeLessThan(3.5)
    run(g, 1400, { crouch: true }, () => !f.act)
    expect(f.act).toBeUndefined()
    expect(f.form['reel']).toBe(1)
  })
  it('杭に切り込みを入れておくと、巻き上げ機を掛けた時に折れて一緒に壊れる', () => {
    const g = field(mast.x - 0.6, mast.y + 1.4)
    carry(g, 'hatchet')
    use(g, 'deed', 'act/field/mast')
    expect(g.flag('mastNotch')).toBe(1)
    expect(g.flag('mastDown')).toBe(0)
    Object.assign(g.state.hero, { x: 549, y: 762, z: g.space.ground(0, 549, 762) })
    const f = boss(g, 545, 748, hunting(g))
    f.hp = foeOf('oswald').hp * 0.5
    run(g, 1500, {}, () => {
      g.state.hero.hp = 100
      g.state.hero.wounds = []
      return g.flag('mastDown') > 0
    })
    expect(g.flag('mastDown')).toBe(1)
    expect(g.cues.find((c) => c.name === 'crack' && c.x === mast.x)?.loud).toBe(34)
    expect(f.form['reel']).toBe(0)
    expect(f.stagger).toBeGreaterThan(60)
    const sounds = run(g, 60, {}, () => !!g.flag('fell/mast')).cues
    expect(g.flag('fell/mast')).toBe(1)
    expect(sounds.filter((c) => c.name === 'crash').map((c) => c.t)).toEqual([g.tick])
    expect(g.state.noises.some((n) => n.x === mast.x)).toBe(false)
  })
  it('倒すと、起きていた兵も倒れる', () => {
    const g = field(541, 660)
    const m = body(g, 6, 3)
    const f = boss(g, 551, 660, hunting(g))
    run(g, 240, {}, () => alive(m) && m.rise === undefined)
    f.hp = 0
    f.dead = g.tick
    run(g, 5)
    expect(led(g)).toEqual([])
    expect(alive(m)).toBe(false)
  })
  it('戦いの途中で保存しても、巻き上げ機と杭とつながった兵がそのまま戻る', () => {
    const g = field(541, 660)
    body(g, 6, 3)
    const f = boss(g, 551, 660, hunting(g))
    run(g, 240, {}, () => led(g).length > 0)
    f.form['burn'] = 0.4
    g.set('mastNotch', 1)
    const next = reload(g),
      old = next.state.foes.find((o) => o.id === f.id)!
    expect(old.form).toEqual(f.form)
    expect(led(next)).toHaveLength(1)
    expect(next.flag('mastNotch')).toBe(1)
    unwind(next, old)
    expect(led(next)).toEqual([])
  })
})

describe('徴兵官オズヴァルトを倒さずに楔を打つ', () => {
  it('溝に伏せていれば、巡回する徴兵官オズヴァルトからほとんど見えない', () => {
    const g = village()
    const eyes = [
      [541, 744],
      [531, 733],
      [524, 712],
      [549, 735],
    ].map(([x, y]) => ({ x: x!, y: y!, z: g.space.ground(0, x!, y!) + 2.3 }))
    let seen = 0,
      all = 0
    for (const path of [trenches.camp, trenches.middle, trenches.hill])
      for (let i = 0; i < path.length - 1; i++)
        for (let k = 0; k < 4; k++) {
          const a = path[i]!,
            b = path[i + 1]!,
            x = a.x + ((b.x - a.x) * k) / 4,
            y = a.y + ((b.y - a.y) * k) / 4,
            z = g.space.ground(0, x, y) + 0.7
          all++
          // 近くまで来れば、溝の中も覗ける。
          if (
            eyes.some(
              (e) => Math.hypot(e.x - x, e.y - y) > 7 && g.space.ray(0, e, { x, y, z }) > 0.96,
            )
          )
            seen++
        }
    expect(seen / all).toBeLessThan(0.25)
  })
  it('納骨所を抜けると、丘の裏へ出て楔に届く。徴兵官オズヴァルトが生きていても打ち込める', () => {
    const g = field(537, 766)
    const f = boss(g, 549, 740)
    f.form['round'] = 5
    run(g, 1200, { crouch: true }, () => f.act?.name === 'anchor')
    expect(f.act?.name).toBe('anchor')
    const h = g.state.hero
    Object.assign(h, { x: 535.6, y: 771, z: g.space.stand(0, 535.6, 771, 9) })
    use(g, 'pass', 'pass/field/crypt', 'a')
    run(g, 60)
    expect(h.layer).toBe(layerOf(g, 'field-ossuary'))
    Object.assign(h, { x: 575, y: 815, z: g.space.ground(h.layer, 575, 815) })
    expect(offers(g).map((o) => o.act)).not.toContain('climb')
    use(g, 'pass', 'pass/field/back', 'b')
    run(g, 60)
    expect(h.layer).toBe(0)
    expect(dist(h, stake)).toBeLessThan(26)
    Object.assign(h, { x: 583, y: 802.6, z: g.space.ground(0, 583, 802.6) })
    for (let i = 0; i < 5; i++) use(g, 'drive', 'stake/field/hill')
    expect(g.state.stakes).toContain('field')
    expect(alive(f)).toBe(true)
    expect(h.dead).toBeUndefined()
  })
  it('昼なら、見張りやワイバーンが寄ってくるまでに三度は打てる。打った回数は残る', () => {
    const g = field(583, 802.6, { seats: true })
    run(g, 30, { crouch: true })
    for (let i = 0; i < 3; i++) use(g, 'drive', 'stake/field/hill')
    expect(g.state.hero.hp).toBe(100)
    expect(g.flag('stroke/field')).toBe(3)
    expect(reload(g).flag('stroke/field')).toBe(3)
    // 音に気づいた者が、近づいてきている。
    expect(g.active.some((f) => alive(f) && f.kind === 'armored' && f.mind !== 'work')).toBe(true)
  })
  it('大槌を振る途中で止められても、すぐに戻れば上げかけた所から振れる', () => {
    const g = field(583, 802.6),
      h = g.state.hero,
      id = 'stake/field/hill',
      again = { do: 'use', act: 'drive', target: id } as const
    order(g, again)
    run(g, 60)
    const before = h.task!.t
    put(g, 'walker', 1, 0)
    h.stagger = 12
    run(g, 2)
    expect(h.task).toBeUndefined()
    expect(g.flag('maulUp')).toBe(0)
    // よろめいている間に押した操作も、収まってから効く。
    order(g, again)
    run(g, 20, {}, () => !!h.task)
    expect(h.task!.t).toBeGreaterThanOrEqual(before)
    // 長く離れると、初めからになる。
    order(g, { do: 'stop' })
    g.state.foes = []
    run(g, 31 * rate)
    order(g, again)
    expect(h.task!.t).toBeLessThan(3)
  })
  it('一打ごとの衝撃で、足元の死者がよろめく', () => {
    const g = field(583, 802.6),
      near = put(g, 'walker', 2, 0, dummy()),
      far = put(g, 'walker', 12, 0, dummy())
    use(g, 'drive', 'stake/field/hill')
    expect(near.stagger).toBeGreaterThan(30)
    expect(far.stagger).toBe(0)
  })
  it('楔を打つ音で、紛れていた死者が丘へ集まる', () => {
    const g = field(583, 802.6)
    const far = put(g, 'walker', -20, -40, {
      dead: g.tick - 9999,
      form: { sham: 1 },
      seat: 'foe/field/sham7',
    })
    use(g, 'drive', 'stake/field/hill')
    expect(alive(far)).toBe(false)
    use(g, 'drive', 'stake/field/hill')
    run(g, 5)
    expect(alive(far)).toBe(true)
  })
  it('二打目と四打目だけ、反応した一番近い死者が声を上げて身を起こす', () => {
    const g = field(583, 802.6)
    const far = put(g, 'armored', -9, 0, hunting(g)),
      near = put(g, 'walker', -4, 0, hunting(g))
    const strike = (n: number) => {
      g.set('stroke/field', n)
      return run(g, 1).cues.filter((c) => c.name === 'moan')
    }
    expect(strike(1)).toEqual([])
    expect(strike(2)).toMatchObject([{ source: near.id, x: near.x, y: near.y }])
    const pose = () => foeSubject(g, near, { ...near, aloft: 0 }, 1, 0, 1)
    g.state.tick += 8
    expect(pose().beat).toBe(1)
    expect(pose().look).toBeDefined()
    g.state.tick += rate
    expect(pose().beat).toBe(0)
    expect(strike(3)).toEqual([])
    near.form['quelled'] = g.tick + 4 * rate
    expect(strike(4)).toMatchObject([{ source: far.id, who: 'armored' }])
    expect(near.form['quelled']).toBe(g.tick - 1 + 4 * rate)
  })
  it('二打目で攻撃中の兵がよろめいても、身を起こせる兵の方が応える', () => {
    const g = field(583, 802.6),
      target = 'stake/field/hill'
    use(g, 'drive', target)
    order(g, { do: 'use', act: 'drive', target })
    const task = g.state.hero.task!
    run(g, task.need - task.t - 1)
    const near = put(g, 'walker', -2, 0, hunting(g)),
      other = put(g, 'walker', -4, 0, hunting(g))
    start(g, near, foeOf(near.kind).blows[0]!)
    const voices = run(g, 1).cues.filter((c) => c.name === 'moan')
    expect(g.flag('stroke/field')).toBe(2)
    expect(near.stagger).toBeGreaterThan(0)
    expect(near.act).toBeDefined()
    expect(voices).toMatchObject([{ source: other.id }])
    expect(other.form['answerAt']).toBe(g.tick)
  })
  it('丘に応える者がいない時、楔そのものから声はしない', () => {
    const g = field(583, 802.6)
    for (const n of [2, 4]) {
      g.set('stroke/field', n)
      expect(run(g, 1).cues.some((c) => c.name === 'moan')).toBe(false)
    }
  })
  it('楔を打った瞬間に主人公に気づいた兵は、元の声を一度だけ上げる', () => {
    const g = field(583, 802.6, { time: 46 }),
      f = put(g, 'walker', -1.1, 0, { aware: 1 })
    g.set('stroke/field', 2)
    const voices = run(g, 1).cues.filter((c) => c.name === 'moan')
    expect(f.form['answerAt']).toBe(g.tick)
    expect(voices).toMatchObject([{ source: f.id, loud: 9 }])
  })
})

describe('古戦場の出来事', () => {
  it('将の衣装箱の鍵で、関所の箱が開く', () => {
    const g = village(),
      box = g.site.stores.find((s) => s.lock === 'tollKey')!,
      chest = g.site.stores.find((s) => s.fixed?.includes('tollKey'))!
    expect(box.name).toBe('通行料の箱')
    expect(chest.name).toBe('将の衣装箱')
    expect(isItem('tollKey')).toBe(true)
  })
  it('心臓を止めた後は、点呼の角笛も鳴らない', () => {
    const g = field(506, 704)
    delete g.state.flags['scene/muster']
    g.state.ending = 'stop'
    const log = run(g, 300)
    expect(log.cues.some((c) => c.name === 'horn')).toBe(false)
  })
  it('蝿のたかる遺体は起きず、紛れた者は近づくと息が聞こえる', () => {
    const g = field(531.8, 712.6, { seats: true })
    run(g, 40)
    const real = g.state.foes.find((f) => f.seat === 'foe/field/dead3')!,
      sham = g.state.foes.find((f) => f.seat === 'foe/field/sham2')!
    expect(real.form['sham']).toBeUndefined()
    expect(sham.form['sham']).toBeGreaterThan(0)
    // 本物の遺体のそばには、必ず蝿がいる。紛れた者からは離れている。
    const near = (id: string) => {
      const p = g.site.seats.find((s) => s.id === id)!
      return Math.min(
        ...g.site.seats
          .filter((s) => s.kind === 'flies')
          .map((s) => Math.hypot(s.x - p.x, s.y - p.y)),
      )
    }
    expect(near('foe/field/dead3')).toBeLessThan(2)
    expect(near('foe/field/sham2')).toBeGreaterThan(2)
    const log = run(g, 90, { crouch: true })
    expect(log.cues.some((c) => c.name === 'breath' && c.who === 'walker')).toBe(true)
  })
  it('点呼の行軍は、溝に伏せていれば通り過ぎ、野営地で倒れる', () => {
    const g = field(498, 710)
    delete g.state.flags['scene/muster']
    const men = () => g.state.foes.filter((f) => f.form['march'] || f.form['leg'] !== undefined)
    let most = 0
    run(g, 30 * 240, { crouch: true }, () => {
      most = Math.max(most, men().filter(alive).length)
      return most > 0 && men().length === 12 && !men().some((f) => f.form['march'])
    })
    expect(most).toBe(12)
    expect(g.state.hero.hp).toBe(100)
    expect(men().some(alive)).toBe(false)
  })
  it('納骨所の隊は、灰の上をしゃがんで通れば起きず、走れば起きる', () => {
    const quiet = inside(548.6, 796.4)
    expect(file(quiet)).toHaveLength(8)
    run(quiet, 600, { crouch: true, mx: 1 }, (g) => g.state.hero.x > 563)
    expect(quiet.state.hero.x).toBeGreaterThan(563)
    expect(file(quiet).every((f) => f.mind === 'rest')).toBe(true)
    const loud = inside(548.6, 796.4)
    run(loud, 60, { run: true, mx: 1 })
    expect(file(loud).some((f) => f.mind !== 'rest')).toBe(true)
  })
  it('納骨所の隊は、一人が気づくと残りも目を覚ます', () => {
    const g = inside(548.6, 796.4)
    run(g, 20, { crouch: true })
    expect(file(g).every((f) => f.mind === 'rest')).toBe(true)
    Object.assign(file(g)[0]!, { ...hunting(g), form: {} })
    run(g, 200, {}, () => file(g).every((f) => f.mind !== 'rest'))
    expect(file(g).some((f) => f.mind === 'rest')).toBe(false)
  })
})

describe('歩いて行ける所', () => {
  let g: Game
  beforeAll(() => {
    g = village()
  })
  it('西の塹壕の手紙と東の攻城塔の彫り字を読むと、楔の立つ丘の名が分かる', () => {
    const hill = g.site.zones.find((z) => z.id === 'hill')!.name!,
      west = field(456.1, 694),
      east = field(547.82, 718.72),
      pillar = 'sign/field/towerPost'
    use(west, 'read', 'note/field/letter')
    const letter = notes[west.state.notes.at(-1)!]!.text.join('')
    expect(letter).toContain('赤旗')
    expect(letter).toContain(hill)
    use(east, 'look', pillar)
    expect(east.flag(`read/${pillar}`)).toBe(1)
    expect(east.site.posts.find((p) => p.id === pillar)!.text).toContain(hill)
  })
  it('塹壕の白い岩の間には、石の粉が付いた靴跡と泥を引きずった筋が残る', () => {
    const here = field(553.5, 708.25),
      out = new Scuffs(),
      boot = footFrame('boot'),
      drag = footFrame('drag')
    const mark = (p: Spot, frame: Spot) => {
      const z = here.space.ground(0, p.x, p.y)
      for (let i = 0; i < out.count * scuffStride; i += scuffStride)
        if (
          out.data[i] === Math.fround(p.x) &&
          out.data[i + 1] === Math.fround(p.y) &&
          out.data[i + 2] === Math.fround(z) &&
          out.data[i + 4] === frame.x &&
          out.data[i + 5] === frame.y &&
          out.data[i + 11]! > 0 &&
          out.data[i + 12]! > 0
        )
          return { order: i, light: out.data[i + 8]! + out.data[i + 9]! + out.data[i + 10]! }
      return undefined
    }
    expect(banks).toHaveLength(11)
    for (const path of [...flanks, ...banks]) {
      const bank = banks.includes(path)
      if (bank) Object.assign(here.state.hero, path[0])
      marks(here, out, 0)
      for (const [i, p] of path.entries()) expect(mark(p, flowFrame(i))).toBeDefined()
      expect(path.slice(0, 3).some((p) => mark(p, chalkFrame))).toBe(bank)
      expect(!!mark(path.at(-1)!, chalkFrame)).toBe(bank)
      let steps = 0
      for (const p of path.slice(3, -1)) {
        const mud = mark(p, drag),
          sole = mark(p, boot)
        if (!mud && !sole) continue
        expect(mud).toBeDefined()
        expect(sole).toBeDefined()
        expect(sole!.order).toBeGreaterThan(mud!.order)
        expect(sole!.light).toBeGreaterThan(mud!.light)
        steps++
      }
      expect(steps > 0).toBe(bank)
    }
    // 東の曲がり角を過ぎても、元からあった草は踏み跡の下に残る。
    expect(here.space.soil(0, 556, 721)).toBe('grass')
  })
  it('塹壕と砲座、攻城塔の車輪と柵の間で、踏み跡が崖や障害物を横切らない', () => {
    for (const path of [...flanks, ...banks])
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1]!,
          b = path[i]!,
          n = Math.ceil(dist(a, b) / 0.08)
        for (let j = 0; j <= n; j++) {
          const x = a.x + ((b.x - a.x) * j) / n,
            y = a.y + ((b.y - a.y) * j) / n,
            z = g.space.ground(0, x, y)
          expect(g.space.free(0, x, y, z, 0.27), `${x}, ${y}`).toBe(true)
          expect(g.space.sheer({ layer: 0, x, y, z }), `${x}, ${y}`).toBe(false)
        }
      }
  })
  it('南北の塹壕は東西とも、底から歩いて丘側に上がり、同じ所から戻れる', () => {
    const { northWest, northEast, southWest, southEast } = trenches
    for (const points of [northWest, northEast, southWest, southEast]) {
      const ditch = trail(curved(points, 4), 3)
      expect(banks.some(([p]) => beside(ditch, p!.x, p!.y).d < 1)).toBe(true)
    }
    const here = field(553.5, 708.25),
      h = here.state.hero
    for (const path of banks) {
      const foot = path[0]!,
        lip = path.at(-1)!,
        bottom = here.space.ground(0, foot.x, foot.y)
      Object.assign(h, foot, { z: bottom, vx: 0, vy: 0 })
      expect(dist(lip, stake)).toBeLessThan(dist(foot, stake))
      for (const p of [lip, foot]) {
        const way = toward(h, p)
        run(here, 4 * rate, { mx: Math.cos(way), my: Math.sin(way) }, () => dist(p, h) < 0.25)
        expect(dist(p, h), `${p.x}, ${p.y}`).toBeLessThan(0.25)
        if (p === lip) expect(h.z - bottom).toBeGreaterThan(1.25)
      }
    }
  })
  it('楔を打ち、杭を倒した後も、すべての場所へ行ける', () => {
    expect(unreached(g.site, ['stake/field', 'mastDown', 'fell/mast'], 'field')).toEqual([])
    expect(unreached(g.site, [], 'flower')).toEqual([])
  })
  it('花の丘には、襲ってくる者を置かない', () => {
    const calm = new Set(['stag', 'hare', 'hen'])
    const here = g.site.seats.filter(
      (s) => s.id.startsWith('foe/flower/') || (s.x > 1105 && s.x < 1190 && s.y > 785 && s.y < 860),
    )
    expect(here.length).toBeGreaterThan(4)
    expect(here.filter((s) => !calm.has(s.kind))).toEqual([])
    expect(here.some((s) => s.layer > 0)).toBe(false)
  })
})

describe('花の丘', () => {
  it('追ってきた猟犬は、花の手前で足を止め、襲わずに引き返す', () => {
    const g = field(1112, 800)
    const h = g.state.hero
    Object.assign(h, { x: 1174, y: 834, z: g.space.stand(0, 1174, 834, 30) })
    g.state.foes = []
    const f = put(g, 'hound', 28, 6, { passing: true })
    f.mind = 'chase'
    f.aware = 1
    f.target = 'hero'
    f.seen = { layer: 0, x: h.x, y: h.y, z: h.z, t: g.tick }
    let near = Infinity
    const log = run(g, 900, () => {
      near = Math.min(near, Math.hypot(f.x - h.x, f.y - h.y))
      return {}
    })
    expect(h.hp).toBe(100)
    expect(near).toBeGreaterThan(8)
    expect(log.said.join()).toContain('花を前に足を止めた')
    expect(hushed(f)).toBe(false)
  })
  it('隙間の奥では、音と揺れだけが起き、傷つかずに裏へ抜けられる', () => {
    const g = field(1130, 812)
    g.state.region = 'flower'
    const h = g.state.hero
    Object.assign(h, { x: 1130, y: 807.4, z: g.space.stand(0, 1130, 807.4, 15) })
    use(g, 'pass', 'pass/flower/cleft', 'a')
    run(g, 60)
    const layer = layerOf(g, 'flower-cleft')
    expect(h.layer).toBe(layer)
    Object.assign(h, { x: 1112, y: 787.4, z: g.space.ground(layer, 1112, 787.4) })
    const log = run(g, 330)
    expect(log.cues.some((c) => c.name === 'fingers')).toBe(true)
    expect(log.news.some((n) => n.kind === 'shake')).toBe(true)
    expect(log.said.join()).toContain('握り直した')
    expect(h.hp).toBe(100)
    expect(g.active.filter((f) => f.layer === layer)).toEqual([])
    Object.assign(h, { x: 1104.4, y: 801.2, z: g.space.ground(layer, 1104.4, 801.2) })
    use(g, 'pass', 'pass/flower/gap', 'b')
    run(g, 60)
    expect(h.layer).toBe(0)
  })
  it('岩の中の道は、どの向きへ押しても曲がり角で止まらずに抜けられる', () => {
    const g = field(1130, 812),
      layer = layerOf(g, 'flower-cleft'),
      cave = g.site.cave(layer)!
    const h = g.state.hero
    g.state.region = 'flower'
    const from = (x: number, y: number, way: number) => {
      Object.assign(h, { layer, x, y, z: g.space.stand(layer, x, y, 99), vx: 0, vy: 0 })
      run(g, 120, { mx: Math.cos(way), my: Math.sin(way) })
      return cave.room(h.x, h.y)
    }
    // 口の部屋からは、奥の道のある北へ押せば抜ける。画面は30度回っている。
    expect(from(1130.4, 805.6, -Math.PI / 2 + Math.PI / 6)).not.toBe('隙間の口')
    expect(from(1108.6, 788.6, Math.PI / 2 + Math.PI / 6)).not.toBe('握った岩の間')
  })
})
const hill = () => {
  const g = field(1163, 817)
  g.state.region = 'flower'
  g.state.time = 24 * 3 + 9
  g.state.foes = []
  for (const s of g.site.seats) g.state.spent[s.id] = 1
  return g
}
const sleep = (g: Game, hours: number) => {
  g.state.hero.asleep = { until: g.state.time + hours }
  const said: string[] = []
  for (let k = 0; k < 40 && g.state.hero.asleep; k++) said.push(...run(g, 60).said)
  said.push(...run(g, 2).said)
  return said.join()
}
const reach = (hour: number, spoilt: number) => {
  const g = hill(),
    h = g.state.hero
  Object.assign(h, { x: 1150, y: 828, z: g.space.stand(0, 1150, 828, 30) })
  g.state.time = 24 * 3 + hour
  g.state.night.day = 99
  if (spoilt) g.set('flowerSpoilt')
  const f = put(g, 'walker', 9, 0, { passing: true, ...hunting(g) })
  let near = 99
  run(g, 400, () => {
    near = Math.min(near, Math.hypot(f.x - h.x, f.y - h.y))
    return {}
  })
  return near
}
describe('花の丘の代償', () => {
  it('一度の眠りでは花が減るだけで、二度目で枯れる', () => {
    const g = hill()
    expect(sleep(g, 12)).toContain('花が減っていた')
    expect(g.flag('flowerSpoilt')).toBe(0)
    expect(sleep(g, 8)).toContain('花が枯れていた')
    expect(g.flag('flowerSpoilt')).toBe(1)
  })
  it('岩への供え物に手を付けると枯れ、見るだけでは枯れない', () => {
    const g = hill()
    open(g, 'store/flower/gift')
    run(g, 4)
    expect(g.flag('flowerSpoilt')).toBe(0)
    g.state.stores['store/flower/gift']!.pop()
    expect(run(g, 4).said.join()).toContain('萎れていく')
    expect(g.flag('flowerSpoilt')).toBe(1)
  })
  it('枯れた丘では、死者は夜だけ花を越えてくる', () => {
    expect(reach(23, 0)).toBeGreaterThan(5)
    expect(reach(23, 1)).toBeLessThan(2.5)
    expect(reach(12, 1)).toBeGreaterThan(5)
  })
})
