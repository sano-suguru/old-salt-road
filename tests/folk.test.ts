import { describe, expect, it } from 'vitest'
import { topics, wares } from '../src/sim/data/talk.ts'
import type { Game } from '../src/sim/game.ts'
import { offers } from '../src/sim/offers.ts'
import { classes, folkIds, type FolkId } from '../src/sim/state.ts'
import { stock, tell, topicsFor, words, worth } from '../src/sim/story.ts'
import { rng } from '../src/core/rng.ts'
import { at, carry, hunting, order, put, reload, run, village } from './sim-arena.ts'

// 住民との会話、交易、村への招き。居場所は配置のデータに任せ、本人のそばへ行って話す。
// 本人の隣に立つ。まだ住む所のない住民は、主人公のそばへ連れて来る。
const visit = (id: FolkId, g = village()) => {
  const f = g.state.folk[id],
    { hero } = g.state
  if (f.place === 'away') {
    Object.assign(f, { ...at(g), x: hero.x + 1 })
  } else Object.assign(hero, { layer: f.layer, x: f.x + 0.8, y: f.y, z: f.z })
  return g
}
const talk = (g: Game, who: FolkId, topic: string) => order(g, { do: 'talk', who, topic })
const total = (g: Game) => {
  const n: Record<string, number> = {}
  for (const s of [...g.state.hero.bag, ...Object.values(g.state.stores).flat()])
    n[s.id] = (n[s.id] ?? 0) + s.n
  return n
}

describe('住民の会話', () => {
  it('村にいる住民には、近づけば話しかけられる', () => {
    for (const id of ['liese', 'till'] as const) {
      const g = visit(id)
      expect(
        offers(g).some((o) => o.act === 'talk' && o.target === id),
        id,
      ).toBe(true)
    }
  })
  it('敵に追われている間は、理由を出して話を始めない', () => {
    const g = visit('liese')
    const talks = () => offers(g).find((o) => o.act === 'talk')!
    const f = put(g, 'walker', 9, 0, hunting(g))
    run(g, 1)
    expect(talks().why).toContain('敵が迫って')
    f.mind = 'idle'
    f.aware = 0
    expect(talks().why).toBeUndefined()
  })
  it('初対面の話は一度だけで、渡される物も一度しか受け取れない', () => {
    for (const id of folkIds) {
      const g = visit(id)
      expect(words(g, id, 'greet').length, id).toBeGreaterThan(0)
      talk(g, id, 'first')
      expect(g.state.folk[id].met, id).toBe(true)
      const had = total(g)
      talk(g, id, 'first')
      expect(total(g), id).toEqual(had)
    }
  })
  it('離れた所からは話せない', () => {
    const g = visit('liese')
    g.state.hero.x += 12
    talk(g, 'liese', 'first')
    expect(g.state.folk.liese.met).toBe(false)
  })
  it('条件を満たしていない話は選べず、旗も立たず、物も減らない', () => {
    const g = village()
    for (const t of topics) {
      if (t.first || topicsFor(g, t.who).includes(t)) continue
      const old = JSON.stringify([g.state.flags, g.state.hero.bag, g.state.folk])
      expect(words(g, t.who, t.id), t.id).toEqual([])
      tell(g, t.who, t.id)
      expect(JSON.stringify([g.state.flags, g.state.hero.bag, g.state.folk]), t.id).toBe(old)
    }
  })
  it('頼まれた物が足りない時は断られ、話は一覧に残る', () => {
    for (const t of topics.filter((v) => v.needs?.length)) {
      const g = visit(t.who)
      // この話だけを聞ける所まで進める。
      for (const c of t.if ?? []) if (/^\w[\w/]*$/.test(c)) g.state.flags[c] = 1
      if (!topicsFor(g, t.who).includes(t)) continue
      carry(g)
      tell(g, t.who, t.id)
      expect(g.state.folk[t.who].heard, t.id).not.toContain(t.id)
      expect(topicsFor(g, t.who), t.id).toContain(t)
    }
  })
  it('クラスが違えば、最初にかけられる言葉も違う', () => {
    for (const id of folkIds) {
      const said = classes.map((cls) => {
        const g = village(cls)
        g.state.folk[id].met = true
        // 夜は誰にでも同じ言葉をかけるので、昼に比べる。
        g.state.time = 36
        return words(g, id, 'greet').join()
      })
      expect(new Set(said).size, id).toBe(classes.length)
    }
  })
  it('死んだ住民とは話せない', () => {
    const g = visit('liese')
    g.state.folk.liese.alive = false
    expect(offers(g).some((o) => o.act === 'talk' && o.target === 'liese')).toBe(false)
    talk(g, 'liese', 'first')
    expect(g.state.folk.liese.met).toBe(false)
  })
  it('1日目の朝を迎えれば、住民から楔の場所を聞ける', () => {
    const g = village()
    g.state.time = 29.5
    run(g, 400)
    visit('liese', g)
    talk(g, 'liese', 'first')
    for (let i = 0; i < 10; i++)
      for (const t of topicsFor(g, 'liese')) if (!t.follow && !t.invite) tell(g, 'liese', t.id)
    expect(g.flag('stakesKnown')).toBe(1)
  })
  it('真似の仕方は、ティルから教わるまで使えない', () => {
    const g = visit('till')
    order(g, { do: 'mimic' })
    expect(g.state.hero.mimic).toBe(false)
    const t = topics.find((v) => v.mimic)!
    // 教わった後は、同じ操作で真似ができる。
    for (const c of t.if ?? []) if (/^\w[\w/]*$/.test(c)) g.state.flags[c] = 1
    g.state.folk[t.who].trust = 9
    expect(words(g, t.who, t.id).length).toBeGreaterThan(0)
    tell(g, t.who, t.id)
    order(g, { do: 'mimic' })
    expect(g.state.hero.mimic).toBe(true)
  })
})

describe('招き', () => {
  it('招いた住民は、離れて時間がたつと村の家へ移る', () => {
    const g = village()
    const f = g.state.folk.jost
    Object.assign(f, { invited: true, place: 'moving', scared: 0, x: 1200, y: 300 })
    run(g, 5)
    g.state.time += 8
    g.state.night.waves = []
    run(g, 5)
    expect(f.place).toBe('home')
    expect(f.alive).toBe(true)
    expect(f.died).toBeUndefined()
  })
  it('移っている途中で保存しても、予定どおりに着く', () => {
    let g = village()
    Object.assign(g.state.folk.berta, {
      invited: true,
      place: 'moving',
      scared: 0,
      x: 1200,
      y: 300,
    })
    run(g, 5)
    g = reload(g)
    g.state.time += 8
    run(g, 5)
    expect(g.state.folk.berta.place).toBe('home')
  })
  it('主人公を追う敵がそばに来ると、住民は身をすくめる', () => {
    const g = visit('liese')
    g.state.time = 36
    const f = put(g, 'walker', 3, 0, hunting(g))
    run(g, 10, {}, () => g.state.folk.liese.act?.name === 'cower')
    expect(g.state.folk.liese.act?.name).toBe('cower')
    expect(f.dead).toBeUndefined()
  })
})

describe('交易', () => {
  it('どの住民も、値打ちの足りない交換を断り、足りれば攻撃を防ぐ', () => {
    for (const who of folkIds) {
      const g = visit(who),
        shop = stock(g, who)
      expect(shop.length, who).toBe(wares[who].length)
      const want = shop.toSorted((a, b) => worth(b) / b.n - worth(a) / a.n)[0]!
      carry(g, 'feather', 'mail', 'crossbow', 'lantern', 'greatHammer')
      order(g, { do: 'trade', who, give: [[0, 1]], get: [[want.id, 1]] })
      expect(g.state.hero.bag, who).toHaveLength(5)
      order(g, {
        do: 'trade',
        who,
        give: [
          [1, 1],
          [2, 1],
          [3, 1],
          [4, 1],
        ],
        get: [[want.id, 1]],
      })
      expect(
        g.state.hero.bag.some((s) => s.id === want.id),
        who,
      ).toBe(true)
    }
  })
  it('どんな交換を繰り返しても、物は増えも消えもしない', () => {
    for (let seed = 1; seed < 20; seed++) {
      const g = visit('liese'),
        r = rng(seed, 'trade')
      carry(g, 'bread*4', 'cloth*9', 'coin*20', 'ring', 'herb*4')
      const shop = stock(g, 'liese'),
        all = total(g)
      for (let i = 0; i < 40; i++) {
        const { bag } = g.state.hero
        const s = r.int(bag.length + 1),
          w = r.pick(shop)
        if (!w) break
        order(g, {
          do: 'trade',
          who: 'liese',
          give: [[s, r.int((bag[s]?.n ?? 1) + 2)]],
          get: [[w.id, r.int(w.n + 2)]],
        })
        expect(total(g), `種${seed} ${i}回目`).toEqual(all)
      }
    }
  })
  it('売り物は日が変われば補充され、同じ日には補充されない', () => {
    const g = visit('liese')
    g.state.time = 34
    const shop = stock(g, 'liese')
    shop.length = 0
    g.state.time += 1
    expect(stock(g, 'liese')).toEqual([])
    g.state.time += 24
    expect(stock(g, 'liese').length).toBeGreaterThan(0)
  })
})
