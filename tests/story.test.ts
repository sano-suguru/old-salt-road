import { describe, expect, it } from 'vitest'
import { recentProgress, recordProgress } from '../src/sim/cause.ts'
import { gapOf } from '../src/sim/clock.ts'
import { topics } from '../src/sim/data/talk.ts'
import type { Game } from '../src/sim/game.ts'
import { die, harmHero } from '../src/sim/hurt.ts'
import { offers, perform } from '../src/sim/offers.ts'
import { classes, folkIds } from '../src/sim/state.ts'
import { mallet, spike, strokes } from '../src/world/lay/outside.ts'
import { rise } from '../src/sim/rise.ts'
import { recoilTicks, stakeOrder } from '../src/sim/story.ts'
import { heroSubject } from '../src/view/poses.ts'
import type { Site } from '../src/world/site.ts'
import { arena, calm, carry, mid, order, put, reload, run, use, village } from './sim-arena.ts'

// 楔を打ち、都の地下が開くまで。楔のある地域が無くても、楔だけを平地に並べて確かめる。
const spots = { field: [12, 0], marsh: [-12, 0], mine: [0, 12], fortress: [0, -12] } as const
const lay = (s: Site) => {
  for (const id of stakeOrder) {
    const [x, y] = spots[id]
    s.post(id, 'stake', '楔', { layer: 0, x: mid.x + x, y: mid.y + y, z: 0 }, { data: { id } })
  }
}
const land = (cls: (typeof classes)[number] = 'knight') => arena({ cls, lay })
const postOf = (g: Game, id: string) =>
  g.site.posts.find((p) => p.use === 'stake' && p.data?.['id'] === id)!
const walkTo = (g: Game, id: string) => {
  const p = postOf(g, id)
  Object.assign(g.state.hero, { x: p.x - 0.8, y: p.y, z: 0 })
  return p.id
}
// 楔を最後まで打つ。道具も鍵も使わない。
function drive(g: Game, id: string) {
  const target = walkTo(g, id)
  for (let i = 0; i < strokes + 2 && !g.state.stakes.includes(id); i++) {
    calm(g)
    use(g, 'drive', target)
  }
}
const orders = stakeOrder.flatMap((a) =>
  stakeOrder.flatMap((b) =>
    stakeOrder.flatMap((c) =>
      stakeOrder.filter((d) => new Set([a, b, c, d]).size === 4).map((d) => [a, b, c, d]),
    ),
  ),
)

describe('楔', () => {
  it('24通りのどの順で打っても、4本目で都の地下が開く', () => {
    expect(orders).toHaveLength(24)
    for (const list of orders) {
      const g = land()
      list.forEach((id, i) => {
        expect(g.flag('heartOpen'), list.join()).toBe(0)
        drive(g, id)
        expect(g.state.stakes, list.join()).toHaveLength(i + 1)
      })
      expect(g.flag('heartOpen'), list.join()).toBe(1)
    }
  })
  it('どのクラスでも、大槌を持っていなくても打てる', () => {
    for (const cls of classes) {
      const g = land(cls)
      g.state.hero.bag = []
      drive(g, 'marsh')
      expect(g.state.stakes, cls).toEqual(['marsh'])
    }
  })
  it('途中で離れても、打った回数は残る。保存して読み込んでも残る', () => {
    let g = land()
    const target = walkTo(g, 'mine')
    use(g, 'drive', target)
    use(g, 'drive', target)
    g.state.hero.x -= 5
    run(g, 60)
    g = reload(g)
    walkTo(g, 'mine')
    let n = 0
    while (!g.state.stakes.length && n < 9) {
      use(g, 'drive', target)
      n++
    }
    expect(n).toBe(strokes - 2)
  })
  it('最初の一打は持っている大槌に合わせて待つ長さを知らせる', () => {
    const g = land()
    walkTo(g, 'field')
    const prompt = () => offers(g).find((o) => o.act === 'drive')!.text
    expect(prompt()).toBe('大槌で楔を打つ（1回押して約3秒待つ・あと5打）')
    carry(g, 'greatHammer')
    expect(prompt()).toBe('大槌で楔を打つ（1回押して約2秒待つ・あと5打）')
  })
  it('倒れた時は打ち終えた分だけを振り返り、起きた後には持ち越さない', () => {
    let g = land()
    const target = walkTo(g, 'field')
    expect(recentProgress(g)).toBeUndefined()
    const prompt = () => offers(g).find((o) => o.act === 'drive')!.text
    for (let i = 1; i < strokes; i++) {
      use(g, 'drive', target)
      expect(prompt()).toBe(
        i === strokes - 1
          ? 'もう一度楔を打つ（あと一打）'
          : `もう一度楔を打つ（あと${strokes - i}打）`,
      )
      expect(recentProgress(g)).toBe(
        i === strokes - 1
          ? '打ち込んだ楔は戻っていない。あと一打だ'
          : `打ち込んだ楔は戻っていない。あと${strokes - i}打だ`,
      )
    }
    order(g, { do: 'use', act: 'drive', target }, 20)
    die(g, { by: 'bleed' })
    g = reload(g)
    expect(g.state.hero.cause).toBe('傷の血が止まらず、倒れた')
    expect(recentProgress(g)).toBe('打ち込んだ楔は戻っていない。あと一打だ')
    rise(g)
    expect(recentProgress(g)).toBeUndefined()
    delete g.state.hero.act
    use(g, 'drive', walkTo(g, 'field'))
    expect(recentProgress(g)).toBe('楔を打ち込んだ。残り3本')
  })
  it('残り1 tickから再開してその場で楔が沈んでも、中断の知らせを取り消す', () => {
    const g = land(),
      target = walkTo(g, 'field')
    g.set('stroke/field', strokes - 1)
    order(g, { do: 'use', act: 'drive', target })
    const t = g.state.hero.task!
    run(g, t.need - t.t - 1)
    harmHero(g, { by: 'walker', how: 'blunt', harm: 20 })
    run(g, 24)
    order(g, { do: 'use', act: 'drive', target })
    expect(g.state.hero.task).toBeUndefined()
    expect(g.state.stakes).toContain('field')
    expect(g.news).toContainEqual({ kind: 'resume', act: 'drive' })
  })
  it('最後の一打を止められた時に、槌が届かなかったと分かり、続けて打ち込める', () => {
    const g = land(),
      target = walkTo(g, 'field')
    g.set('stroke/field', strokes - 1)
    order(g, { do: 'use', act: 'drive', target }, 20)
    harmHero(g, { by: 'walker', how: 'blunt', harm: 20 })
    expect(g.news).toContainEqual({
      kind: 'say',
      text: '振り下ろす前に手が止まった。続きから打てる',
      stopped: 'drive',
    })
    expect(g.state.hero.task).toBeUndefined()
    expect(g.flag('stroke/field')).toBe(strokes - 1)
    run(g, 24)
    expect(offers(g).find((o) => o.act === 'drive')?.text).toBe('続きから楔を打つ（あと一打）')
    order(g, { do: 'use', act: 'drive', target })
    expect(g.state.hero.task?.t).toBeGreaterThan(1)
    run(g, 84)
    expect(g.state.stakes).toContain('field')
  })
  it('楔を打った衝撃で道が開いても、楔に近い間は一打を優先する', () => {
    const g = land()
    use(g, 'drive', walkTo(g, 'field'))
    recordProgress(g, '塔が倒れた')
    expect(recentProgress(g)).toBe('打ち込んだ楔は戻っていない。あと4打だ')
    g.state.hero.x -= 45
    recordProgress(g, '壁が崩れた')
    expect(recentProgress(g)).toBe('壁が崩れた')
  })
  it('再挑戦で一打も振れずに倒れた時は、そばの楔に残った打数だけを思い出す', () => {
    const g = land()
    use(g, 'drive', walkTo(g, 'mine'))
    const target = walkTo(g, 'field')
    for (let i = 1; i < strokes; i++) use(g, 'drive', target)
    die(g, { by: 'walker' })
    rise(g)
    const again = (id: string, away = 0) => {
      const next = reload(g)
      walkTo(next, id)
      next.state.hero.x -= away
      die(next, { by: 'walker' })
      return next.state.hero.progress?.text
    }
    expect(again('field', 2)).toContain('あと一打')
    expect(again('mine')).toContain('あと4打')
    postOf(g, 'mine').layer = 1
    expect(again('mine')).toBeUndefined()
    expect(again('field', 15)).toBeUndefined()
    expect(again('marsh')).toBeUndefined()
    walkTo(g, 'field')
    recordProgress(g, '塔が倒れた')
    die(g, { by: 'walker' })
    expect(g.state.hero.progress?.text).toBe('塔が倒れた')
  })
  it('暗転中に時間が過ぎたり倒れた場所から滑ったりしても、倒れた時に見届けた進捗は残る', () => {
    const g = land()
    use(g, 'drive', walkTo(g, 'mine'))
    g.state.time += 0.97
    die(g, { by: 'bleed' })
    run(g, 170)
    g.state.hero.y += 45
    expect(reload(g).state.hero.progress?.text).toBe('打ち込んだ楔は戻っていない。あと4打だ')
  })
  it('楔から離れた後や時間が経ってからは、打った回数を出さない', () => {
    const g = land()
    use(g, 'drive', walkTo(g, 'mine'))
    const h = g.state.hero
    h.layer++
    expect(recentProgress(g)).toBeUndefined()
    h.layer--
    h.y += 50
    expect(recentProgress(g)).toBeUndefined()
    h.y -= 50
    g.state.time += 2
    expect(recentProgress(g)).toBeUndefined()
    die(g, { by: 'bleed' })
    expect(reload(g).state.hero.progress).toBeUndefined()
    rise(g)
    run(g, 120)
    use(g, 'drive', walkTo(g, 'mine'))
    expect(recentProgress(g)).toContain('あと3打')
    g.state.time += 2
    die(g, { by: 'bleed' })
    expect(reload(g).state.hero.progress).toBeUndefined()
  })
  it('打ち終えた楔は、もう打てない', () => {
    const g = land()
    drive(g, 'field')
    expect(offers(g).some((o) => o.act === 'drive')).toBe(false)
    perform(g, 'drive', postOf(g, 'field').id)
    expect(g.state.stakes).toEqual(['field'])
  })
  it('大槌は、振っている間だけ手にあり、手を止めると地面に1本ある', () => {
    const g = arena({
        lay: (s) => {
          lay(s)
          mallet(s, 'field', mid.x + 10, mid.y)
        },
      }),
      count = () => g.site.items.filter((i) => i.part === 'hammerGreat' && g.site.shown(i)).length
    expect(count()).toBe(1)
    const target = walkTo(g, 'field')
    order(g, { do: 'use', act: 'drive', target }, 30)
    expect(count()).toBe(0)
    g.state.hero.stagger = 12
    run(g, 30)
    expect(count()).toBe(1)
    drive(g, 'field')
    const inHand = () => heroSubject(g, { ...g.state.hero, aloft: 0 }, 0, 0).act?.name === 'drive'
    expect(count()).toBe(0)
    expect(inHand()).toBe(true)
    run(g, recoilTicks - 1)
    expect(count()).toBe(0)
    expect(inHand()).toBe(true)
    run(g, 1)
    expect(count()).toBe(1)
    expect(inHand()).toBe(false)
  })
  it('楔は一打ごとに沈み、いつも1本だけ見えている', () => {
    const g = arena({
        lay: (s) => {
          lay(s)
          spike(s, 'field', mid.x + 12, mid.y)
        },
      }),
      seen = () => g.site.items.filter((i) => i.part.startsWith('stake') && g.site.shown(i))
    let last = 99
    for (let n = 1; n < strokes; n++) {
      use(g, 'drive', walkTo(g, 'field'))
      expect(seen()).toHaveLength(1)
      expect(seen()[0]!.z).toBeLessThan(last)
      last = seen()[0]!.z
    }
    use(g, 'drive', walkTo(g, 'field'))
    expect(seen().map((i) => i.part)).toEqual(['stakeDriven'])
  })
  it('打ち終えると、残りの本数を伝える', () => {
    const g = land(),
      said: string[] = []
    for (const id of stakeOrder)
      for (let i = 0; i < strokes; i++) said.push(...use(g, 'drive', walkTo(g, id)).said)
    expect(
      said.filter((t) => t.startsWith('楔が沈み')).map((t) => /残り(\d)本/.exec(t)?.[1]),
    ).toEqual(['3', '2', '1'])
    expect(said.some((t) => t.startsWith('最後の楔が沈み'))).toBe(true)
  })
  it('打つ音は遠くの敵を呼び寄せる', () => {
    const g = land(),
      target = walkTo(g, 'field'),
      f = put(g, 'walker', 20, 0)
    use(g, 'drive', target)
    run(g, 30)
    expect(f.aware).toBeGreaterThan(0)
    expect(f.seen).toBeDefined()
  })
  it('打っている途中で殴られると手が止まり、その1回は数えない', () => {
    const g = land(),
      target = walkTo(g, 'field')
    order(g, { do: 'use', act: 'drive', target }, 30)
    g.state.hero.stagger = 12
    run(g, 200)
    expect(g.flag('stroke/field')).toBe(0)
  })
  it('1本打つごとに、鼓動の間隔が短くなる', () => {
    const g = land(),
      gaps = [gapOf(g)]
    for (const id of stakeOrder) {
      drive(g, id)
      gaps.push(gapOf(g))
    }
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]).toBeLessThan(gaps[i - 1]!)
  })
  it('4本目を打っても鼓動は止まらない', () => {
    const g = arena({ lay, sky: true, time: 40 })
    for (const id of stakeOrder) drive(g, id)
    g.state.time = 42.99
    const log = run(g, 400)
    expect(log.cues.some((c) => c.name === 'heartbeat')).toBe(true)
  })
  it('一打ごとに倒れても、楔はすべて打てて、都の地下が開く', () => {
    const g = land()
    for (const id of stakeOrder)
      for (let n = 0; n < strokes; n++) {
        die(g, { by: 'walker' })
        run(g, 5)
        rise(g)
        Object.assign(g.state.hero, mid)
        delete g.state.hero.act
        use(g, 'drive', walkTo(g, id))
      }
    expect(g.flag('heartOpen')).toBe(1)
  })
  it('楔を打つ途中で倒れても、打った楔は残り、残りを打てる', () => {
    const g = land()
    drive(g, 'field')
    drive(g, 'mine')
    g.set('stakesKnown', 1)
    die(g, { by: 'walker' })
    run(g, 200)
    rise(g)
    Object.assign(g.state.hero, mid)
    delete g.state.hero.act
    expect(g.state.stakes).toEqual(['field', 'mine'])
    expect(g.flag('stakesKnown')).toBe(1)
    drive(g, 'marsh')
    drive(g, 'fortress')
    expect(g.flag('heartOpen')).toBe(1)
  })
})

// 全員が、何も話さないうちに死んだ世界。
const alone = () => {
  const g = village()
  for (const id of folkIds) {
    g.state.folk[id].alive = false
    g.set(`lost/${id}`, 1)
  }
  return g
}

describe('住民を失った後', () => {
  it('誰からも聞けなくても、村と渡し場に残る物を調べれば、楔を打つ目的と場所が地図に出る', () => {
    const g = alone()
    g.state.time = 53.7
    run(g, 200)
    // 手の届く所にある、読む物と見晴らしを全部調べる。
    for (const p of g.site.posts)
      if (['note', 'view', 'sign'].includes(p.use)) {
        const act = { note: 'read', view: 'gaze', sign: 'look' }[p.use]!
        perform(g, act, p.id)
        run(g, 1)
      }
    run(g, 120)
    expect(g.flag('stakesKnown')).toBe(1)
  })
  it('誰もいなくても、4本を打って都の地下を開ける', () => {
    const g = land()
    for (const id of folkIds) g.state.folk[id].alive = false
    for (const id of stakeOrder) drive(g, id)
    expect(g.flag('heartOpen')).toBe(1)
    g.state.time += 12
    run(g, 60)
    expect(g.state.hero.dead).toBeUndefined()
  })
  it('楔を打つ事も、地下が開く事も、住民の頼み事を条件にしない', () => {
    // 楔の話の先は、時間と楔の本数だけで進む。
    const known = topics.find((t) => t.sets?.includes('stakesKnown'))!
    for (const c of known.if ?? []) expect(c).toMatch(/^(dawn|day>=\d|stakes>=\d|met\/\w+)$/)
  })
})

const shut = (set: (g: Game) => void) => {
  const g = village()
  calm(g)
  g.state.stakes = [...stakeOrder]
  g.set('closing', 1)
  g.set('heartOpen', 1)
  g.state.flags['closeAt'] = g.state.time + 0.05
  set(g)
  run(g, 200)
  expect(g.flag('closed')).toBe(1)
  return g
}

describe('五つの岩が閉じる時', () => {
  const palm = { x: 431, y: 235 }
  it('閉じるまでに半日近い間があり、その間に知らせがある', () => {
    const g = arena({ lay })
    for (const id of stakeOrder) drive(g, id)
    expect(g.state.flags['closeAt']! - g.state.time).toBeGreaterThan(6)
    expect(g.flag('closed')).toBe(0)
  })
  it('連れ出した住民は必ず助かり、残した住民は助からない事もある', () => {
    let left = 0
    for (let seed = 1; seed < 6; seed++) {
      const g = shut((v) => {
        v.state.seed = seed
        v.state.folk.liese.place = 'refuge'
        v.set('saved/liese', 1)
      })
      expect(g.state.folk.liese.alive).toBe(true)
      const till = g.state.folk.till.alive
      if (!till) left++
      expect(till).toBe(!!g.flag('saved/till'))
    }
    expect(left).toBeGreaterThan(0)
  })
  it('ついて来る住民と村の外へ出ると、その住民は助かる', () => {
    const g = village()
    const { hero } = g.state,
      f = g.state.folk.liese
    Object.assign(f, { follow: true })
    g.set('closing', 1)
    g.state.flags['closeAt'] = g.state.time + 5
    Object.assign(hero, { x: 397, y: 320, layer: 0 })
    hero.z = g.space.ground(0, hero.x, hero.y)
    Object.assign(f, { layer: 0, x: hero.x + 1, y: hero.y, z: hero.z })
    run(g, 30)
    expect(g.flag('saved/liese')).toBe(1)
    expect(f.alive).toBe(true)
  })
  it('岩の中に残っていた主人公も死なずに外へ出る', () => {
    const g = shut((v) =>
      Object.assign(v.state.hero, { layer: 0, ...palm, z: v.space.ground(0, palm.x, palm.y) }),
    )
    expect(g.state.hero.dead).toBeUndefined()
    expect(Math.hypot(g.state.hero.x - palm.x, g.state.hero.y - palm.y)).toBeGreaterThan(40)
  })
})
describe('楔の根元の大槌', () => {
  it('寸前でやめた一打には反動がなく、打ち直した直後でも歩き出せる', () => {
    const g = land(),
      h = g.state.hero
    const c = { do: 'use', act: 'drive', target: walkTo(g, 'field') } as const
    const pose = () => heroSubject(g, { ...h, aloft: 0 }, 1, 0).act?.name
    order(g, c, 82)
    expect(h.task?.t).toBe(83)
    const cancel = order(g, { do: 'stop' })
    expect(cancel.cues.some((sound) => sound.name === 'stake')).toBe(false)
    expect(pose()).not.toBe('drive')
    expect(g.flag('stroke/field')).toBe(0)
    order(g, c)
    expect(g.flag('stroke/field')).toBe(1)
    expect(pose()).toBe('drive')
    const x = h.x
    run(g, 1, { mx: -1 })
    expect(h.x).toBeLessThan(x)
    expect(pose()).not.toBe('drive')
    expect(g.flag('maulUp')).toBe(0)
  })
  it('4本とも足元に置いてあり、振る間は消え、打ち終えた後もある', () => {
    const g = village()
    for (const id of stakeOrder) {
      const p = postOf(g, id)
      const shown = () =>
        g.site.items.filter(
          (i) =>
            i.part === 'hammerGreat' &&
            i.layer === p.layer &&
            Math.hypot(i.x - p.x, i.y - p.y) < 3 &&
            (!i.when || g.space.on(i.when)),
        ).length
      expect(shown(), id).toBe(1)
      g.set('maulUp')
      expect(shown(), id).toBe(0)
      g.set('maulUp', 0)
      g.set(`stake/${id}`)
      expect(shown(), id).toBe(1)
    }
  })
})
