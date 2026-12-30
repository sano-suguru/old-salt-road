import { afterwards, arrivals, people, residents, type Resident } from './data/people.ts'
import type { Topic } from './data/topic.ts'
import { oneOf } from '../core/keys.ts'
import { dist, least } from '../core/math.ts'
import { textOf, type Pos, type Post } from '../world/site.ts'
import { count, give, has, stackOf, take, takeAt } from './bag.ts'
import { most } from './body.ts'
import { calmed, goHome } from './foes/spawn.ts'
import { call, depart } from './bosses/wolfram.ts'
import { topics, wares } from './data/talk.ts'
import { foeOf } from './data/foes.ts'
import { itemOf } from './data/items.ts'
import { regionAt } from './map.ts'
import type { Game } from './game.ts'
import type { Offer } from './offers.ts'
import { dusk, omenOf } from './omen.ts'
import { strokes } from '../world/lay/outside.ts'
import {
  begunNight,
  dayOf,
  folkIds,
  hourOf,
  isNight,
  lasting,
  newHero,
  nightOf,
  rate,
  stageOf,
  type ClassId,
  type Hero,
  type Foe,
  type FolkId,
  type Stack,
} from './state.ts'

// 楔、住民の会話と交易、結末。
export const stakeOrder = ['field', 'marsh', 'mine', 'fortress'] as const
// 一打ごとの衝撃が届く遠さ。
export const jolt = 7
const light = (kind: Foe['kind']) => ['human', 'small'].includes(foeOf(kind).size)
export const driven = (g: Game, id: string) => g.state.stakes.includes(id)
export function stakeOffers(g: Game, p: Post, out: Offer[]) {
  const id = String(p.data?.['id'])
  // 戸口の外からは振るえない。
  if (driven(g, id) || g.site.room(g.state.hero) !== g.site.room(p)) return
  const n = g.flag(`stroke/${id}`),
    need = textOf(p, 'if'),
    why = need && !g.space.on(need) ? (textOf(p, 'deny') ?? '近づけない') : undefined
  out.push({
    act: 'drive',
    target: p.id,
    text: `${n ? '大槌を振り下ろす' : '大槌を取り、楔を打つ'}（あと${strokes - n}回）`,
    p,
    // 自分の大槌があれば、少し早い。
    time: has(g.state.hero, 'greatHammer') ? 62 : 84,
    rank: 6,
    main: true,
    ...(why ? { why } : {}),
  })
}
// 最後に打った tick。根元から血が広がる様子を、ここから数える。
export const welling = (id: string) => `well/${id}`
export function stakeUse(g: Game, act: string, target: string, _data?: string) {
  if (act !== 'drive') return false
  const p = g.site.posts.find((o) => o.id === target)
  if (!p) return true
  const id = String(p.data?.['id'])
  if (driven(g, id)) return true
  const n = g.flag(`stroke/${id}`) + 1
  g.set(`stroke/${id}`, n)
  g.set(welling(id), g.tick)
  delete g.state.hero.heave
  sink(g, id, n)
  // 地の底まで響き、辺りの者を呼び寄せる。
  g.sound('stake', p, 72, { by: 'hero', vary: n / strokes })
  g.news.push({ kind: 'shake', force: 0.5 + n * 0.1, long: 22 })
  // 地面を伝う衝撃で、足元の死者はよろめく。続けて打つか、離れるかを選ぶ間になる。
  for (const f of g.active)
    if (f.dead === undefined && f.layer === p.layer && dist(f, p) < jolt && light(f.kind))
      f.stagger = Math.max(f.stagger, 50)
  if (n >= strokes) drivenDown(g, id)
  return true
}
// 何回目まで沈んだ姿を見せるか。
function sink(g: Game, id: string, n: number) {
  for (let k = 1; k < strokes; k++) g.set(`sunk/${id}/${k}`, k === n ? 1 : 0)
}
// 止められた行動は、止められた所から続く。相手を引き離して戻るだけの間は残り、長く離れると初めからになる。
const spell = 30 * rate
export function heaved(g: Game, target: string) {
  const { heave } = g.state.hero
  if (!heave || heave.target !== target || g.tick - heave.at > spell) return 0
  return heave.t
}
// 振っている間は、根元の大槌を手に取っている。
export function grasp(g: Game) {
  const h = g.state.hero,
    { task } = h,
    up = task?.act === 'drive' ? 1 : 0
  if (task && lasting.has(task.act)) h.heave = { target: task.target, t: task.t, at: g.tick }
  if (g.flag('maulUp') !== up) g.set('maulUp', up)
}
// 大きな場面の後は、しばらく流れ込みを止め、近くの死者をよろめかせる。
export function lull(g: Game) {
  const { state } = g
  state.flags['calm'] = state.time + 2.5
  for (const f of g.active)
    if (f.dead === undefined && dist(f, state.hero) < 26 && f.kind !== 'wolfram')
      f.stagger = Math.max(f.stagger, 110)
}
function drivenDown(g: Game, id: string) {
  const { state } = g
  state.stakes.push(id)
  g.set(`stake/${id}`, 1)
  g.set(`stroke/${id}`, 0)
  sink(g, id, 0)
  const n = state.stakes.length
  g.sound('quake', state.hero, 60, { by: '' })
  g.news.push({ kind: 'shake', force: 1, long: 90 })
  g.say(
    n < 4
      ? `楔が沈み、赤い光が消えた。残り${4 - n}本`
      : '最後の楔が沈み、赤い光が消えた。だが、都の方から鼓動がまだ聞こえる',
  )
  // 打った衝撃で、近くの死者は倒れる。
  lull(g)
  if (n === 1) call(g)
  if (n === 4) {
    g.set('closing', 1)
    g.set('gripping', 1)
    g.set('heartOpen', 1)
    state.flags['closeAt'] = state.time + 9
    g.sound('fingers', state.hero, 0, { far: 90 })
  }
}
// 4本目の後、村の岩が閉じるまでの経過。岩は1時間ごとに身じろぎし、最後に握り込む。
const palm = { x: 431, y: 235, r: 34 }
export function closing(g: Game) {
  const { state } = g,
    { hero } = state,
    at = state.flags['closeAt'] ?? 0
  if (!state.flags['closing'] || state.flags['closed']) return
  const near = !hero.layer && dist(hero, palm) < 90,
    left = at - state.time
  if (left > 0) {
    const step = Math.ceil(left < 1 ? left * 6 : left + 5)
    if (g.flag('gripStep') === step) return
    state.flags['gripStep'] = step
    if (!near) return
    g.sound('fingers', { ...hero, ...palm }, 0, { far: 90, vary: 1 - left / 9 })
    g.news.push({ kind: 'shake', force: 0.3 + 0.5 * (1 - left / 9), long: 40 })
    if (left < 1 && dist(hero, palm) < palm.r + 14) g.say('岩が、すぐそこまで来ている')
    return
  }
  g.set('gripping', 0)
  g.set('closed', 1)
  const r = g.random('closing')
  for (const id of folkIds) {
    const f = state.folk[id]
    if (!f.alive || f.place !== 'home' || state.flags[`saved/${id}`]) continue
    // 主人公が連れ出さなかった住民は、自力で逃げられるとは限らない。
    if (r() < (id === 'till' ? 0.7 : 0.4)) save(g, id)
    else {
      f.alive = false
      f.died = state.time
      g.set(`lost/${id}`, 1)
    }
  }
  // 岩の内側にいた者は、もう起き上がらない。
  for (const f of state.foes)
    if (!f.layer && Math.hypot(f.x - palm.x, f.y - palm.y) < palm.r + 8) {
      f.dead ??= g.tick
      f.hidden = true
      f.still = 'eaten'
    }
  if (near) {
    g.sound('quake', hero, 0, { far: 90 })
    g.news.push({ kind: 'shake', force: 1, long: 60 })
  }
  if (!hero.layer && dist(hero, palm) < palm.r + 12) {
    // 逃げ遅れても命は残る。東の隙間から這い出す。
    Object.assign(hero, { x: 489, y: 235, vx: 0, vy: 0 })
    hero.z = g.space.ground(0, hero.x, hero.y)
    hero.hp = Math.max(12, hero.hp - 45)
    g.news.push({ kind: 'cut', long: 30 })
    g.say('岩の隙間から這い出した。荷も家も、内側に残った')
  }
}
export function save(g: Game, id: FolkId) {
  const f = g.state.folk[id]
  g.set(`saved/${id}`, 1)
  f.place = 'refuge'
  delete f.follow
}

// 条件の読み取り。旗の名のほかに、数の比較と品物を扱う。
export function holds(g: Game, who: FolkId, list: readonly string[] | undefined): boolean {
  const { state } = g,
    h = state.hero
  return (list ?? []).every((c) => {
    if (c[0] === '!') return !holds(g, who, [c.slice(1)])
    if (c === 'hurt') return h.hp < most(h) - 4 || h.wounds.length > 0
    if (c === 'night') return isNight(state)
    if (c.startsWith('note:')) return state.notes.includes(c.slice(5))
    if (c.startsWith('cls:')) return h.cls === c.slice(4)
    const m = /^(\w+)(>=|<)(\d+)$/.exec(c)
    if (m) {
      const v =
        {
          stakes: state.stakes.length,
          vein: stageOf(h.vein),
          trust: state.folk[who].trust,
          day: dayOf(state),
        }[m[1]!] ??
        state.flags[m[1]!] ??
        0
      return m[2] === '<' ? v < Number(m[3]) : v >= Number(m[3])
    }
    return !!state.flags[c]
  })
}
export function topicsFor(g: Game, who: FolkId): Topic[] {
  const f = g.state.folk[who]
  return topics.filter(
    (t) =>
      t.who === who &&
      !t.first &&
      (t.late || !g.state.after) &&
      (t.again || !f.heard.includes(t.id)) &&
      (!t.legs || (f.place === 'road' && t.legs.includes(f.leg))) &&
      !(t.follow && (f.follow || f.place !== 'home')) &&
      holds(g, who, t.if),
  )
}
// 前に聞いた話。言葉だけを聞き直せる。
export const toldBy = (g: Game, who: FolkId) =>
  topics.filter(
    (t) =>
      t.who === who &&
      !t.again &&
      !t.needs &&
      t.ask !== '' &&
      g.state.folk[who].heard.includes(t.id),
  )
export const greeting = (g: Game, who: FolkId): readonly string[] => {
  const f = g.state.folk[who]
  if (g.state.after) {
    const { name, stop, guard } = afterwards[who],
      now = g.state.ending === 'guard' ? guard : stop
    return f.met ? [now] : [name, now]
  }
  if (!f.met) {
    // 初めて会う人に、前の人が来た時の挨拶を続けて言わせない。
    g.state.flags[`nth/${who}/${g.state.hero.nth}`] = 1
    return topics.find((t) => t.who === who && t.first)!.lines
  }
  if (oneOf(residents, who)) return [hello(g, who)]
  const said = arrivals[who][f.leg] ?? []
  return [said.find(([, when]) => !when || holds(g, who, [when]))?.[0] ?? '']
}
// 3日ごろから、2日に一つずつ加わる言葉。
const worn: Record<Resident, readonly string[]> = {
  liese: [
    'いま何日目か、薬の減り方で分かるの。',
    'あなたの寝台、敷布を替えておいた。最後の一枚よ。',
    '昨日、患者が来ない夢を見た。うれしくて、泣いたわ。',
  ],
  till: [
    '靴がきつい。……父ちゃんの、まだでかいんだけど。',
    '真似しないで歩いてみた。変な感じだった。',
    'もう、夜の音で誰だか分かる。名前は言わない。',
  ],
  jost: [
    '管が冷たい日がある。そういう日は、俺も冷たい。',
    '爪が伸びるのが早い。右手だけだ。',
    '静かな夜は、掘る音が聞こえる。俺のじゃない。',
  ],
  berta: [
    '炭が減るのが早い。寒くなってきたのね。',
    '今朝、鼻歌を歌ってた。自分で驚いたわ。',
    '刃を研いで、誰の髭もない事に気づくの。',
  ],
  mathis: [
    '昨日と同じ数だった。落ち着かん。',
    '舟底に苔が付いた。乗る者がいないと、早い。',
    '名前のほうを覚えるようにした。数は、忘れてもいい気がする。',
  ],
}
// 会った後のひと言。住民、クラス、失った人、夜の様子で変わる。
function hello(g: Game, who: Resident): string {
  const { state } = g,
    h = state.hero,
    lost = residents.filter((i) => i !== who && state.flags[`lost/${i}`]),
    n = state.stakes.length
  const gone = lost[lost.length - 1]
  if (state.flags['closing'] && !state.flags['closed'] && state.folk[who].place === 'home')
    return '岩が……動いてる。'
  if (gone && !state.flags[`mourn/${who}/${gone}`]) {
    state.flags[`mourn/${who}/${gone}`] = 1
    const { name } = people[gone]
    return {
      liese: `${name}が、朝になっても起きてこなかった。……夜には、起きたの。`,
      till: `${name}が歩いてる。もう、まねじゃない。`,
      jost: `${name}が、ここを通った。呼んだが、振り向かなかった。`,
      berta: `${name}の声がするの。戸の外で。開けないでね。`,
      mathis: `一人減った。${name}だ。`,
    }[who]
  }
  const eve = omenOf(state)
  if (eve && !isNight(state) && state.flags[`dusk/${who}`] !== nightOf(state) + 1) {
    state.flags[`dusk/${who}`] = nightOf(state) + 1
    return dusk[who][eve]
  }
  if (isNight(state))
    return {
      liese: '静かに。灯りを下げて。',
      till: '……しっ。',
      jost: '灯りは消せんぞ。俺につながってるからな。',
      berta: g.flag('bellDown')
        ? '今夜は、塔が鳴らない。まだ、耳が待ってるの。'
        : '今夜は、塔が鳴ってる。',
      mathis: '今、いくつまで数えたかな。',
    }[who]
  if (h.nth > 1 && !state.flags[`nth/${who}/${h.nth}`]) {
    state.flags[`nth/${who}/${h.nth}`] = 1
    return {
      liese: 'また、舟が着いたのね。前の人の話を、していい？',
      till:
        h.cls === 'hunter' || h.cls === 'robber'
          ? 'おまえ、前のやつと似てない。足音も、ずっと小さい。'
          : 'おまえ、前のやつと似てない。でも、足音は同じくらいでかい。',
      jost: '前に来た奴は、いい奴だった。',
      berta: '前の人に貸した物は、返さなくていいわ。',
      mathis: `渡ってきたのは、あんたで${h.nth}人目だ。`,
    }[who]
  }
  if (stageOf(h.vein) >= 3)
    return {
      liese: '……その手。袖で隠して。',
      till: 'おまえ、あいつらと同じ匂いがする。',
      jost: '目の色が、ゴルムと同じだ。',
      berta: '光ってる。喉のところ。',
      mathis: 'あんたを、どちらに数えたものか。',
    }[who]
  const cls: Record<ClassId, Record<Resident, string>> = {
    knight: {
      liese: '鎧の音で、あなただと分かる。',
      till: '騎士って、もっと偉そうだと思ってた。',
      jost: '……騎士団の紋か。抜いたのは俺たちだ。隠さんよ。',
      berta: 'その剣、研ぎ癖がある。左利きに教わったでしょう。',
      mathis: '騎士団は、前に4人渡した。帰りは誰も乗らなかった。',
    },
    headsman: {
      liese: '怪我人が怯えるから、斧は戸口に置いて。',
      till: 'それ、重くないの？',
      jost: '首を落とす仕事と、楔を抜く仕事。どっちも命令だ。',
      berta: 'あなた、都の役人ね。……夫のことは、届けないで。',
      mathis: 'あんたも数える仕事か。気が合うな。',
    },
    hunter: {
      liese: '獣の匂い。無事でよかった。',
      till: 'おまえの足音だけ、聞こえなかった。',
      jost: '坑道じゃ、弓は引けんぞ。天井が低い。',
      berta: '矢じりなら、打ってあげる。',
      mathis: '水鳥が一羽もいない。気づいてたか。',
    },
    robber: {
      liese: '背中の瓶、ちゃんと栓をして。外の人たちが嗅ぎつける。',
      till: 'なあ、それ盗んだやつ？',
      jost: '白い石を掘って売ってた奴か。いや、いい。',
      berta: '鍵は見えない所に置くことにしてるの。気を悪くしないで。',
      mathis: '舟賃を払わなかった顔だな。',
    },
  }
  const idle: Record<Resident, readonly string[]> = {
    liese: [
      '座って。立ってると、傷が開く。',
      '今夜は、誰の家を守る？',
      '地鳴りの間、薬瓶が鳴るの。うちの棚だけ。',
    ],
    till: [
      '父ちゃん、今日は左から耕してた。',
      '烏が増えた。',
      'さっき、五つ数える間、息を止められた。',
    ],
    jost: [
      '釘なら売る。俺には、もう打つ物がない。',
      '手が覚えてるんだ。抜く時の重さを。',
      '管の鳴る音を数えてる。朝までに、三万と少しだ。',
    ],
    berta: [
      '鉄はいいわ。叩けば、叩いた形になる。',
      '髭を剃る刃を、研いでたところ。',
      '鐘の音で時を知ってたの。今は、いつも夜の気がする。',
    ],
    mathis: ['川の音が、低くなった。', '今朝は、207だった。', '網に、髪ばかり掛かる。'],
  }
  if (!state.flags[`cls/${who}/${h.cls}`]) return cls[h.cls][who]
  // 日がたつほど、前とは違う言葉が混ざる。
  const days = dayOf(state),
    list = [...idle[who], ...worn[who].slice(0, Math.max(0, Math.floor((days - 2) / 2)))].filter(
      (s) => !stale(g, s),
    )
  return list[(days + n + who.length) % list.length]!
}
// 済んだ事や、失った場所を前提にした言葉は言わない。
const past: readonly (readonly [text: string, flag: string, when: boolean])[] = [
  ['今夜は、誰の家を守る？', 'closed', true],
  ['父ちゃん、今日は左から耕してた。', 'closed', true],
  ['髭を剃る刃を、研いでたところ。', 'husbandRest', true],
  ['刃を研いで、誰の髭もない事に気づくの。', 'husbandRest', false],
  ['今朝は、207だった。', 'marshNine', true],
]
const stale = (g: Game, s: string) =>
  past.some(([text, flag, when]) => text === s && g.flag(flag) > 0 === when)
// 話す言葉。まだ何も変えない。
export function words(g: Game, who: FolkId, id: string): readonly string[] {
  const { state } = g
  if (id === 'greet') return greeting(g, who)
  if (id === 'first') {
    const t = topics.find((o) => o.who === who && o.first)!,
      hour = hourOf(state)
    return t.day && hour > 5.6 && hour < 15 ? [t.day, ...t.lines.slice(1)] : t.lines
  }
  return [...topicsFor(g, who), ...toldBy(g, who)].find((o) => o.id === id)?.lines ?? []
}
// 話した事で変わる物を、確定させる。
export function tell(g: Game, who: FolkId, id: string) {
  const { state } = g,
    f = state.folk[who],
    h = state.hero
  if (id === 'greet') {
    state.flags[`cls/${who}/${h.cls}`] = 1
    return
  }
  if (id === 'first') {
    if (f.met) return
    f.met = true
    apply(
      g,
      who,
      topics.find((o) => o.who === who && o.first)!,
    )
    return
  }
  const t = topicsFor(g, who).find((o) => o.id === id)
  if (!t || t.needs?.some(([item, n]) => count(h.bag, item) < n)) return
  for (const [item, n] of t.needs ?? []) take(h.bag, item, n)
  apply(g, who, t)
}
function apply(g: Game, who: FolkId, t: Topic) {
  const { state } = g,
    f = state.folk[who],
    h = state.hero
  if (!f.heard.includes(t.id)) {
    f.heard.push(t.id)
    f.trust += t.trust ?? 0
  }
  for (const s of t.sets ?? []) g.set(s, 1)
  for (const s of t.gives ?? []) {
    const [id, n] = s.split('*')
    give(h.bag, stackOf(id!, Number(n ?? 1), state.time))
  }
  if (t.follow) f.follow = true
  if (t.heal) heal(g)
}
// 治療には時間がかかり、その間にも夜は近づく。
function heal(g: Game) {
  const h = g.state.hero
  g.state.time += 0.6
  const closed = h.wounds.some((w) => w.kind !== 'break')
  h.wounds = h.wounds.filter((w) => w.kind === 'break')
  for (const w of h.wounds) {
    w.dressed = true
    w.rot = 0
  }
  h.hp = Math.max(h.hp, 82)
  h.vein = Math.max(h.scar, h.vein - 22)
  const done = [
    ...(closed ? ['傷が縫われ、血が止まった'] : []),
    ...(h.wounds.length ? ['折れた骨に、添え木が当てられた'] : []),
  ]
  g.say(done.length ? done.join('。') : '痛みが引いた')
}
// 交易。どちらも値打ちで比べ、足りなければ受けない。
export const worth = (s: Stack, who?: FolkId) =>
  Math.max(0.2, itemOf(s.id).worth ?? 1) *
  (0.35 + 0.65 * (s.wear ?? 1)) *
  s.n *
  // 買い付け人は、神の血にだけ高い値を付ける。
  (who === 'buyer' && s.id === 'bloodVial' ? 2.5 : 1)
export function stock(g: Game, who: FolkId): Stack[] {
  const key = `folk/${who}`,
    day = nightOf(g.state)
  if (g.state.flags[`ware/${who}`] !== day + 2) {
    g.state.flags[`ware/${who}`] = day + 2
    g.state.stores[key] = wares[who].map(([id, n]) =>
      stackOf(id, n, g.state.time, itemOf(id).weapon ? 0.85 : undefined),
    )
  }
  return (g.state.stores[key] ??= [])
}
export function trade(
  g: Game,
  who: FolkId,
  giving: readonly [number, number][],
  getting: readonly [string, number][],
) {
  const h = g.state.hero,
    shop = stock(g, who),
    f = g.state.folk[who]
  // 同じ物を二重に数えない。
  if (new Set(giving.map(([i]) => i)).size < giving.length) return false
  if (new Set(getting.map(([id]) => id)).size < getting.length) return false
  let mine = 0,
    theirs = 0
  for (const [i, n] of giving) {
    const s = h.bag[i]
    if (!s || n < 1 || s.n < n) return false
    mine += worth({ ...s, n }, who)
  }
  for (const [id, n] of getting) {
    if (n < 1 || count(shop, id) < n) return false
    theirs += worth({ id, n })
  }
  // 信頼されるほど、少し負けてくれる。
  if (mine < theirs * (1.1 - Math.min(0.35, f.trust * 0.05))) return false
  for (const [i, n] of giving.toSorted((a, b) => b[0] - a[0])) {
    const s = takeAt(h.bag, i, n)!
    if (who === 'buyer' && s.id === 'bloodVial') g.set('buyerFed', g.flag('buyerFed') + n)
    give(shop, s)
  }
  for (const [id, n] of getting) give(h.bag, take(shop, id, n)!)
  g.sound('coins', h, 2, { by: 'hero' })
  return true
}

// 結末。選ぶ前の状態は、画面側が記録として残してから呼ぶ。
export type Ending = 'stop' | 'wake' | 'guard'
export function finish(g: Game, e: Ending) {
  const { state } = g
  if (state.ending || !g.flag('sextonDown')) return
  state.ending = e
  // 選んだ主人公が何人目か。
  g.set(`ending/${e}`, state.hero.nth)
  state.night.waves = []
  if (e === 'stop') {
    state.after = true
    // 死者は動かなくなり、神の血の灯りも消える。
    for (const f of state.foes) calmed(g, f)
    state.hero.vein = state.hero.scar = 0
    // 神の血を付けた松明は消え、普通の松明に戻る。
    const { right, left, back, bag } = state.hero
    for (const s of [right, left, back, ...bag, ...state.drops.map((d) => d.stack)])
      if (s?.blood) {
        delete s.blood
        s.loaded = false
      }
    // 結末の文のとおり、暗闇の一晩が明けた朝から歩き始める。
    state.time = nextDawn(state.time)
    state.beat.next = state.time + 1e6
    if (state.flags['lieseTold']) g.set('childGone', 1)
  }
  if (e === 'guard') state.after = true
  g.news.push({ kind: 'ending' })
}
export function endingText(g: Game): string[] {
  const { state } = g,
    e = state.ending,
    out: string[] = []
  if (e === 'stop')
    out.push(
      '最後の鼓動は、思ったより小さな音だった。',
      '歩いていた者は、歩いていた所で膝をつき、並んで眠った。都の灯りは一つずつ消え、朝まで、本物の暗闇が続いた。',
    )
  if (e === 'wake')
    out.push(
      '4本の楔は、抜くと軽かった。',
      '大地が息を吸った。川が傾き、都の柱が持ち上がる。死者はみな顔を上げ、親を見つけた子のように、その影へ歩いていった。',
      '空から落ちた者は、立ち上がり、何かを大切に握ったまま、空を見た。',
    )
  if (e === 'guard')
    out.push(
      '両手を当てると、鼓動は少しだけゆっくりになった。',
      '離せば、また速くなる。だから離さない。',
      '地上の夜は静かになった。死者はまだ立っているが、もう戸を叩かない。',
    )
  const alive = folkIds.filter((i) => state.folk[i].alive && state.folk[i].met),
    lost = folkIds.filter((i) => state.flags[`lost/${i}`])
  const say: Record<FolkId, Record<Ending, string>> = {
    liese: {
      stop: state.flags['lieseTold']
        ? 'リーゼは、軽くなった寝台を一晩見ていた。朝になると窓を開け、次の怪我人を呼んだ。'
        : 'リーゼは、効かなくなった瓶を捨てずに棚へ戻した。',
      wake: 'リーゼは子の手を引いて、丘の上から見ていた。子の手は、もう光っていなかった。',
      guard: 'リーゼの子は、今も奥の部屋にいる。母を分かっている。',
    },
    till: {
      stop: 'ティルは、閉じた岩の前に座り、日が暮れるまで真似をしなかった。',
      wake: 'ティルは、巨きな背中に手を振った。',
      guard: 'ティルは時々、床に耳を当てて、地下の誰かに話しかける。',
    },
    jost: {
      stop: '管が冷えて、ヨーストの背から外れた。最初の7歩は、名前を一つずつ呼びながら歩いた。',
      wake: 'ヨーストは笑った。抜いた時より、ずっと重い物が動いた、と。',
      guard: 'ヨーストは、今も柱の根元にいる。流れは細いが、途切れない。',
    },
    berta: {
      stop: 'ベルタは新しい鐘を鋳た。どの音に合わせたのか、誰も尋ねなかった。',
      wake: 'ベルタは、最後の鐘を鳴らした。遠くで、同じ音が返った。',
      guard: 'ベルタは夕方ごとに鐘を鳴らす。下にいる人が、時を忘れないように。',
    },
    mathis: {
      stop: 'マティスは205まで数え、舟を岸に上げた。',
      wake: 'マティスの舟には、8人が乗っていた。',
      guard: 'マティスは、地下の一人を、生きている方に数えている。',
    },
    surveyor: {
      stop: 'ユッタは、海の側だけを描いた地図を持って帰った。陸は、白いままにした。',
      wake: 'ユッタは舟の上から、頭の中の一枚が立ち上がるのを見ていた。',
      guard: 'ユッタの杭は、今も道に立っている。布だけが、毎年新しくなる。',
    },
    monk: {
      stop: state.flags['monkHeard']
        ? 'クレメンスは一晩、床に手を当てていた。朝になると、墓を掘る手伝いを始めた。'
        : 'クレメンスは一晩、床に手を当てていた。冷たくなるまで、離さなかった。',
      wake: 'クレメンスは、膝をついたまま、見上げていた。祈るのを忘れていた。',
      guard: 'クレメンスが、時々下りてくる。隣に座り、何も言わずに帰っていく。',
    },
    buyer: {
      stop: 'ハーゲンは空の樽を一つだけ持って、舟に乗った。',
      wake: 'ハーゲンは帳面の値を、全部、線で消した。',
      guard: 'ハーゲンは、もう血を買わない。塩と釘を売っている。',
    },
    sergeant: {
      stop: 'ロルフは舟をこしらえた。乗る人数より、大きく作った。',
      wake: 'ロルフは、門の鍵を海へ投げた。もう、守る門がなかった。',
      guard: 'ロルフは火を移した。前より、道に近い所へ。',
    },
    clerk: {
      stop: 'エッカートは、死んだ数の欄を、初めて合わせた。それから、黙った。',
      wake: 'エッカートの机は、床と一緒に持ち上がった。用件を尋ねる声が、しばらく聞こえていた。',
      guard: 'エッカートは、あなたの名を、勤務中の欄に書かせた。',
    },
  }
  if (e) for (const i of alive) out.push(say[i][e])
  if (lost.length)
    out.push(`${lost.map((i) => people[i].name).join('、')}は、朝に間に合わなかった。`)
  if (!alive.length) out.push('結末を見届けた人は、ほかに誰もいなかった。')
  const b = state.used.blood
  out.push(
    b === 0
      ? '神の血は、一度も飲まなかった。傷は、傷のまま残っている。'
      : b < 5
        ? '袖の下に、薄い琥珀色の筋が残った。'
        : stageOf(state.hero.vein) >= 4 || state.hero.scar
          ? '飲んだ血は、もう自分の血と見分けがつかない。'
          : stageOf(state.hero.vein) === 0
            ? '先に来た者たちが飲んだ血の跡が、道のあちこちに乾いて残っている。'
            : '飲んだ瓶の数を、途中から数えなくなった。',
  )
  if (state.hero.nth > 1)
    out.push(`ここまでに、${state.hero.nth - 1}人が渡し場から来て、帰らなかった。`)
  return out
}
// 次の舟が着くまでに、桟橋にいた者は散っている。着いてすぐ襲われないようにする。
function disperse(g: Game, at: Pos) {
  const r = g.random('disperse')
  for (const f of g.state.foes) {
    if (f.dead !== undefined || f.layer !== at.layer || dist(f, at) > 40) continue
    f.mind = 'idle'
    f.aware = 0
    for (const k of ['seen', 'target', 'goal', 'path', 'act'] as const) delete f[k]
    if (dist(f.home, at) < 9)
      for (let i = 0; i < 40; i++) {
        const a = (r() - 0.5) * 2.2,
          x = at.x + Math.cos(a) * (18 + r() * 14),
          y = at.y + Math.sin(a) * (18 + r() * 14),
          z = g.space.ground(at.layer, x, y)
        if (g.space.water(at.layer, x, y) > z || !g.space.free(at.layer, x, y, z, 0.4)) continue
        f.home = { layer: at.layer, x, y, z, turn: a }
        break
      }
    goHome(f)
  }
}
// 主人公を食べたバジリスクは、腹が満ちて巣で眠る。同じ部屋へ来た次の主人公は、音を立てなければ通れる。
function sated(g: Game, old: Hero) {
  const f = least(
    g.state.foes.filter(
      (o) =>
        o.kind === 'basilisk' && o.dead === undefined && o.layer === old.layer && dist(o, old) < 9,
    ),
    (o) => dist(o, old),
  )
  if (old.dead === undefined || !f) return
  for (const k of ['seen', 'target', 'goal', 'path', 'act'] as const) delete f[k]
  goHome(f)
  Object.assign(f, { mind: 'rest', aware: 0, stagger: 0 })
  f.form['doze'] = 1
}
const landing = { dawn: 6 } as const
const nextDawn = (time: number) =>
  (Math.floor(time / 24) + (time % 24 < landing.dawn ? 0 : 1)) * 24 + landing.dawn
// 次の主人公。前の主人公の体と持ち物は、倒れた所に残る。
export function succeed(g: Game, cls: ClassId, at: Pos & { turn: number }) {
  const { state } = g,
    old = state.hero
  if (old.dead !== undefined || state.ending === 'guard') {
    // 手を離れた武器も体のそばに残り、起き上がる時に拾い直す。
    const shed = state.drops.filter((d) => old.shed?.includes(d.id))
    state.drops = state.drops.filter((d) => !shed.includes(d))
    const kept = [
      ...shed.map((d) => d.stack),
      ...old.bag,
      ...[old.right, old.left, old.back].filter((s): s is Stack => !!s),
      ...Object.values(old.wear),
    ]
    state.foes.push({
      id: `f${g.nextId()}`,
      kind: 'walker',
      seed: old.nth * 7919,
      layer: old.layer,
      x: old.x,
      y: old.y,
      z: old.z,
      facing: old.facing,
      vx: 0,
      vy: 0,
      vz: 0,
      hp: 110,
      mind: 'idle',
      since: g.tick,
      home: {
        layer: old.layer,
        x: old.x,
        y: old.y,
        z: old.z,
        turn: old.facing,
      },
      aware: 0,
      plan: 0,
      cool: {},
      poise: 0,
      stagger: 0,
      hurt: -999,
      lost: [],
      risen: 0,
      form: { nights: begunNight(state) },
      dead: g.tick - 200,
      fell: old.fell ?? old.facing,
      who: old.cls,
      stock: kept,
      searched: true,
      ...(state.ending === 'guard'
        ? {
            hidden: true,
            still: 'eaten' as const,
          }
        : {}),
    })
  }
  // 舟は朝と夕方に着く。夜に倒れた時は、明るいうちに倒れた所まで行ける。
  const day = Math.floor(state.time / 24) * 24,
    hour = state.time - day
  state.lost = state.region === 'heart' ? 'city' : state.region
  state.time = day + (hour < landing.dawn ? landing.dawn : hour < 17 ? 17 : 24 + landing.dawn)
  state.hero = newHero(cls, at, old.nth + 1, state.time)
  state.region = regionAt(g)
  state.shots = []
  state.followers = []
  sated(g, old)
  disperse(g, at)
  depart(g, at)
  g.active = []
  state.beat.next = Math.max(state.beat.next, state.time)
  g.news.push({ kind: 'cut', long: 30 })
}
