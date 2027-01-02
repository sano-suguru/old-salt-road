import { describe, expect, it } from 'vitest'
import { closeUp } from '../src/sim/folk.ts'
import { doorState, middle, touchDoor } from '../src/sim/doors.ts'
import { packs, packWords, topics, wares } from '../src/sim/data/talk.ts'
import { residents, returned } from '../src/sim/data/people.ts'
import type { Game } from '../src/sim/game.ts'
import { offers } from '../src/sim/offers.ts'
import { classes, folkIds, type SpeakerId } from '../src/sim/state.ts'
import { stock, tell, toldBy, topicsFor, words, worth } from '../src/sim/story.ts'
import { rng } from '../src/core/rng.ts'
import { die, wound } from '../src/sim/hurt.ts'
import { lose } from '../src/sim/night.ts'
import { rise } from '../src/sim/rise.ts'
import { apply } from '../src/sim/step.ts'
import { at, carry, hunting, order, put, reload, run, use, village } from './sim-arena.ts'

// 住民との会話と交易。居場所は配置のデータに任せ、本人のそばへ行って話す。
// 本人の隣に立つ。まだ住む所のない住民は、主人公のそばへ連れて来る。
const visit = (id: SpeakerId, g = village()) => {
  const f = g.state.folk[id],
    { hero } = g.state
  if (f.place === 'away') {
    Object.assign(f, { ...at(g), x: hero.x + 1 })
  } else Object.assign(hero, { layer: f.layer, x: f.x + 0.8, y: f.y, z: f.z })
  return g
}
const talk = (g: Game, who: SpeakerId, topic: string) => order(g, { do: 'talk', who, topic })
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
  it('前に聞いた話は、どの住民のどの話も、同じ言葉で聞き直せる', () => {
    let n = 0
    for (const id of folkIds) {
      const g = visit(id),
        f = g.state.folk[id]
      f.met = true
      f.heard = topics.filter((t) => t.who === id).map((t) => t.id)
      for (const t of toldBy(g, id)) {
        expect(words(g, id, t.id), t.id).toEqual(t.lines)
        n++
      }
    }
    expect(n).toBeGreaterThan(20)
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
    for (const id of residents) {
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
  it('倒れて起き上がった後は、会った人が一度だけ驚く。二度目からは言い方が変わる', () => {
    for (const id of folkIds) {
      const g = visit(id)
      talk(g, id, 'first')
      const [first, again] = returned[id]
      expect(words(g, id, 'greet')).not.toContain(first)
      g.state.used.deaths = 1
      expect(words(g, id, 'greet')).toContain(first)
      talk(g, id, 'greet')
      expect(words(g, id, 'greet')).not.toContain(first)
      g.state.used.deaths = 2
      expect(words(g, id, 'greet')).toContain(again)
    }
  })
  it('リーゼに傷を診てもらうと、何が治ったかが分かる', () => {
    const g = visit('liese'),
      { hero } = g.state
    talk(g, 'liese', 'first')
    wound(g, 'cut', 'arm', 0.6)
    wound(g, 'break', 'leg', 0.4)
    hero.hp = 40
    const { said } = talk(g, 'liese', 'liese/heal')
    expect(said.join('')).toContain('血が止まった')
    expect(said.join('')).toContain('添え木')
    expect(hero.wounds.map((w) => w.kind)).toEqual(['break'])
  })
  it('起き上がった住民の遺体は、会ったことがあれば名で分かり、その人の物が見つかる', () => {
    const g = visit('liese')
    talk(g, 'liese', 'first')
    lose(g, 'liese')
    const f = g.state.foes.find((o) => o.who === 'liese')!
    Object.assign(f, { dead: g.tick, hp: 0 })
    Object.assign(g.state.hero, { layer: f.layer, x: f.x + 0.6, y: f.y, z: f.z, facing: Math.PI })
    run(g, 40)
    expect(offers(g).map((o) => o.text)).toContain('リーゼの遺体を調べる')
    expect(use(g, 'body', f.id).said.join('')).toContain('靴下')
  })
  it('1日目の朝を迎えれば、住民から楔の場所を聞ける', () => {
    const g = village()
    g.state.time = 29.5
    run(g, 400)
    visit('liese', g)
    talk(g, 'liese', 'first')
    for (let i = 0; i < 10; i++)
      for (const t of topicsFor(g, 'liese')) if (!t.follow) tell(g, 'liese', t.id)
    expect(g.flag('stakesKnown')).toBe(1)
  })
  it('ティルは初めから、死者の見分け方と背中からの近づき方を教える', () => {
    const g = visit('till')
    const t = topicsFor(g, 'till').find((v) => v.id === 'till/tell')!
    const said = t.lines.join('')
    for (const w of ['手が止まって', '背中側', 'しゃがんで']) expect(said).toContain(w)
    tell(g, 'till', t.id)
    expect(topicsFor(g, 'till').some((v) => v.id === 'till/tell')).toBe(false)
  })
})

const choices = (g: Game) => topicsFor(g, 'liese').filter((t) => packs.includes(t))
const morning = () => {
  const g = visit('liese')
  g.state.time = 30
  talk(g, 'liese', 'first')
  carry(g)
  return g
}
describe('リーゼとの旅支度', () => {
  it('包みによって南の街道と沼の違う景色を語り、確かめた所へは誘わない', () => {
    const g = morning(),
      ram = g.site.posts.find((p) => p.name === '破城槌')!,
      scout = g.site.stores.find((s) => s.id === 'store/road/scout')!,
      say = (id: string) =>
        packWords(
          g,
          choices(g).find((t) => t.id === `liese/${id}`)!,
        )
    expect(ram.text).toContain('村へ向けて')
    expect(say('hunt')[1]).toMatch(/南の街道.*破城槌.*村を向いて/)
    expect(say('aid')[1]).toContain(scout.name)
    expect(say('carpentry')[1]).toMatch(/南東の沼.*板道.*切れた先/)
    g.set(`read/${ram.id}`)
    g.state.stores[scout.id] = []
    g.set('marshWalk')
    expect(say('hunt')).toEqual([expect.stringContaining('匂い袋')])
    expect(say('aid')).toEqual([expect.stringContaining('包帯')])
    expect(say('carpentry')).toEqual(['これで壊れた戸を一つ直せるわ。'])
  })
  it('朝の挨拶では一度だけ包みを勧め、見送っても選び直せる', () => {
    const g = morning()
    expect(words(g, 'liese', 'greet').join()).toContain('旅支度')
    talk(g, 'liese', 'greet')
    expect(words(g, 'liese', 'greet').join()).not.toContain('旅支度')
    expect(choices(g)).toHaveLength(3)
  })
  it('最初の夜が明けるまでは選べず、見送っても楔の話を聞ける', () => {
    const g = visit('liese')
    talk(g, 'liese', 'first')
    carry(g)
    g.state.time = 29.59
    expect(choices(g)).toEqual([])
    for (const t of packs) talk(g, 'liese', t.id)
    run(g, 40)
    expect(choices(g)).toHaveLength(3)
    talk(g, 'liese', 'liese/stakes')
    expect(g.flag('stakesKnown')).toBe(1)
    expect(g.state.hero.bag).toEqual([])
    expect(choices(reload(g))).toHaveLength(3)
  })
  it('治療中に初めての朝を迎えたら、会話を閉じずに旅支度も楔の話も選べる', () => {
    const g = visit('liese')
    talk(g, 'liese', 'first')
    g.state.time = 29
    g.state.hero.hp = 40
    expect(choices(g)).toEqual([])
    apply(g, { do: 'talk', who: 'liese', topic: 'liese/heal' })
    expect(g.state.time).toBe(29.6)
    expect(choices(g)).toHaveLength(3)
    const asks = topicsFor(g, 'liese').map((t) => t.id)
    expect(asks).toContain('liese/stakes')
    expect(asks).not.toContain('liese/night')
    apply(g, { do: 'talk', who: 'liese', topic: 'liese/hunt' })
    expect(g.flag('packed')).toBe(1)
  })
  it.each([
    { id: 'hunt', name: '狩り', items: { lure: 2, snare: 1, arrow: 4 } },
    { id: 'carpentry', name: '大工', items: { hammer: 1, plank: 2, nails: 4 } },
    { id: 'aid', name: '手当て', items: { bandage: 2, splint: 1, salve: 1 } },
  ])('$nameの包みを選ぶと、保存して読み直しても他の包みはもらえない', ({ id, items }) => {
    const g = morning()
    talk(g, 'liese', `liese/${id}`)
    expect(total(g)).toEqual(items)
    expect(choices(g)).toEqual([])
    const next = reload(g)
    for (const t of packs) talk(next, 'liese', t.id)
    expect(total(next)).toEqual(items)
    expect(
      toldBy(next, 'liese')
        .filter((t) => packs.includes(t))
        .map((t) => t.id),
    ).toEqual([`liese/${id}`])
  })
  it('倒れた所に道具を残しても、もう一度は受け取れない', () => {
    const g = morning()
    talk(g, 'liese', 'liese/carpentry')
    die(g, { by: 'walker' })
    rise(g)
    expect(g.state.sacks[0]!.load.map((s) => s.id)).toContain('hammer')
    visit('liese', g)
    for (const t of packs) talk(g, 'liese', t.id)
    expect(choices(g)).toEqual([])
    expect(g.state.hero.bag).toEqual([])
  })
  it('村から逃げる時も、避難先でも旅支度はできない', () => {
    const g = morning()
    g.set('closing')
    expect(choices(g)).toEqual([])
    g.set('saved/liese')
    g.state.folk.liese.place = 'refuge'
    expect(choices(g)).toEqual([])
  })
})

describe('住民の身の守り', () => {
  it('リーゼが二階の戸を通り終え、戸の近くで立ち止まっても閉められる', () => {
    const g = village()
    const { hero, folk } = g.state
    const house = g.site.houses.find((h) => h.name === '薬屋')!
    const d = house.doors.find((door) => door.kind === 'door' && door.z > house.item.z + 2)!
    Object.assign(hero, { x: 428.4, y: 233.8, z: house.item.z, layer: d.layer })
    g.state.time = 20.665
    run(g, 500, {}, () => doorState(g, d).open)
    expect(doorState(g, d).open).toBe(true)
    run(g, 180)
    expect(folk.liese.z).toBeCloseTo(d.z, 0)
    expect(folk.liese.goal).toBeUndefined()
    expect(doorState(g, d).open).toBe(false)
  })
  it('夕方に家へ戻って戸を閉め、誰かが通る時は待つ', () => {
    const g = village()
    const { hero, folk } = g.state
    const d = g.site.houses
      .find((h) => h.name === 'ティルの家')!
      .doors.find((door) => door.kind === 'door')!
    Object.assign(hero, { x: 401, y: 237.9, z: d.z, layer: d.layer })
    g.state.time = 18.4
    let entered = false
    const log = run(g, 480, {}, () => {
      const open = doorState(g, d).open
      if (open) entered = true
      return entered && !open
    })
    expect(entered).toBe(true)
    expect(doorState(g, d).open).toBe(false)
    expect(log.cues.some((c) => c.name === 'doorShut')).toBe(true)
    expect(folk.till.path).toBeUndefined()
    const state = touchDoor(g, d)
    state.open = true
    const h = at(g)
    Object.assign(hero, middle(d))
    closeUp(g)
    expect(state.open).toBe(true)
    Object.assign(hero, h)
    Object.assign(folk.liese, middle(d))
    closeUp(g)
    expect(state.open).toBe(true)
    Object.assign(folk.liese, h)
    closeUp(g)
    expect(state.open).toBe(false)
    state.open = true
    g.state.time = 7
    closeUp(g)
    expect(state.open).toBe(true)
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
