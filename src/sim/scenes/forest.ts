import { keysOf } from '../../core/keys.ts'
import { dist } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import { gates, hammer, hollow } from '../../world/regions/forest/land.ts'
import { low } from '../../world/regions/forest/web.ts'
import { hush, tend, voiceOf } from '../bosses/caller.ts'
import { mark } from '../body.ts'
import { runner, scene } from '../events.ts'
import type { Game } from '../game.ts'
import { begunNight, hourOf, isNight, rate, type Foe } from '../state.ts'

// 呼び声の森の出来事。夜ごとに塞がる道、聞き入る死者、借りられた三つの声、真似る声の主。
const own = (f: Foe, name: string) => f.seat?.startsWith(`foe/forest/${name}`) ?? false
const every = (g: Game, f: Foe, n: number) => (g.tick + f.seed) % n === 0
const at = (g: Game, p: { x: number; y: number }) => ({
  layer: 0,
  x: p.x,
  y: p.y,
  z: g.space.ground(0, p.x, p.y),
})
runner((g) => {
  grow(g)
  if (g.state.region !== 'forest') return
  for (const id of ['S', 'N'] as const) gate(g, id)
  knots(g)
  const f = voiceOf(g)
  if (f) {
    tend(g, f)
    if (f.dead !== undefined && !g.flag('forestCalm')) {
      g.set('voiceDown')
      calm(g)
    }
    if (g.flag('forestCalm')) hush(g, f)
  }
  listeners(g)
  if (g.flag('hammerTaken') || g.state.hero.layer) return
  // 大槌を手にした時、切り株の上の絵を消す。
  const left = g.state.stores['store/forest/hammer']
  if (left && !left.some((i) => i.id === 'greatHammer')) {
    g.set('hammerTaken')
    if (!g.flag('forestCalm')) g.sound('laugh', at(g, hollow), 0, { who: 'caller', far: 40 })
  }
})
// 日没ごとに、二つの門の髪が伸びる。立っている者を巻き込まないよう、離れるまで待つ。
function grow(g: Game) {
  if (g.flag('forestCalm')) return
  const h = g.state.hero
  // 初めて来た時は、前の晩に伸びた北の門だけが閉じている。
  if (g.state.region === 'forest' && g.once('gateFirst')) g.set('gateN')
  if (!isNight(g.state)) return
  // 旗の0は「まだない」なので、最初の夜を1と数える。
  const night = begunNight(g.state) + 1
  for (const id of ['S', 'N'] as const) {
    if (g.flag(`grown${id}`) === night) continue
    const q = gates[id],
      near = h.layer ? 99 : dist(h, q)
    if (near < 5) continue
    g.set(`grown${id}`, night)
    if (g.flag(`gate${id}`)) continue
    g.set(`gate${id}`)
    if (near > 46) continue
    g.sound('creak', at(g, q), 0, { stuff: 'wood', far: 46 })
    if (near < 26) g.say('道の先で、濡れた縄を締め上げるような音がする')
  }
}
// 斧か鋸で断つ、松明で焼く、手でほどく。武器で斬りつけても、投げた火でも開く。
function gate(g: Game, id: 'S' | 'N') {
  const name = `gate${id}`,
    burning = g.flag(`fire${id}`),
    p = at(g, gates[id]),
    h = g.state.hero
  if (!g.flag(name)) {
    for (const k of ['cut', 'burn', 'fire', 'hack']) g.set(`${k}${id}`, 0)
    return
  }
  const a = h.act
  if (
    a &&
    !h.layer &&
    dist(h, p) < 3 &&
    a.struck.includes('#wall') &&
    !a.struck.includes('#hair')
  ) {
    a.struck.push('#hair')
    if (h.right && a.item) g.set(`hack${id}`, g.flag(`hack${id}`) + (a.name === 'heavy' ? 2 : 1))
    else if (h.left?.id === 'torch') g.set(`burn${id}`)
    g.sound('cloth', p, 0, { far: 14 })
  }
  if (g.flag(`hack${id}`) >= 5) g.set(`cut${id}`)
  if (g.state.blazes.some((b) => !b.layer && dist(b, p) < b.r + 1.6)) g.set(`burn${id}`)
  if (g.flag(`burn${id}`) && !burning) {
    g.set(`fire${id}`, g.tick)
    g.sound('ignite', p, 16, { by: 'hero' })
    g.say('髪が、焦げた匂いを立てて縮んでいく')
    for (const s of [-1.2, 0, 1.2])
      g.state.blazes.push({
        id: g.nextId(),
        layer: 0,
        x: p.x + s,
        y: p.y + 0.1,
        z: p.z,
        r: 0.7,
        until: g.state.time + 0.09,
      })
  }
  if (g.flag(`cut${id}`) || (burning && g.tick - burning > 5 * rate)) {
    g.set(name, 0)
    g.sound('fall', p, 14, { stuff: 'cloth', by: 'hero' })
    for (const s of [-1.4, 0, 1.3]) mark(g, burning ? 'ember' : 'blood', { ...p, x: p.x + s }, 0.2)
    if (g.once('gateCut')) g.say('切り口から、もう新しい髪が覗いている。次の夜には、また塞がる')
  }
}
// ほどいた結び目から、借りられていた声が一度だけ本人として話す。
const last = {
  knotHunter: [
    'laugh',
    '息を継ぐ音がして、低い声が笑った。「……ああ、マルタ。そっちか。犬は、放してやってくれ」',
  ],
  knotFeller: ['laugh', '小さく笑う声がした。名前は呼ばない。「帰ったよ。戸は、閉めておいてくれ」'],
  knotBurner: ['sob', '咳をして、息を吸う。「窯の火を、落としてくれ。……ありがとう。もう熱くない」'],
} as const
function knots(g: Game) {
  let n = 0
  for (const id of keysOf(last)) {
    if (!g.flag(id)) continue
    n++
    if (!g.once(`${id}Told`)) continue
    const [cue, text] = last[id],
      h = g.state.hero
    g.sound(cue, h, 0, { who: id === 'knotFeller' ? 'mathis' : 'jost', far: 18 })
    g.say(text)
    g.set('knotCount', g.flag('knotCount') + 1)
    const left = 3 - g.flag('knotCount')
    if (left) g.say(`東の窪地で、呼ぶ声が一つ減った。残る結び目は、あと${left}つ`)
    // 声を失うたび、窪地の主が遠くで泣く。
    const f = voiceOf(g)
    if (!h.layer && f) g.sound('sob', f, 0, { who: 'caller', far: 90 })
  }
  if (n === 3) calm(g)
}
function calm(g: Game) {
  if (g.flag('forestCalm')) return
  g.set('forestCalm')
  g.set('gateS', 0)
  g.set('gateN', 0)
  g.say(
    g.flag('voiceDown')
      ? '最後の口が閉じた。森から、呼ぶ声が消えた'
      : '借りた声が尽きた。東の窪地で、たくさんの口が静かに閉じた',
  )
  g.sound('breath', g.state.hero, 0, { who: 'caller', far: 60 })
}
// 声に聞き入る者たち。近くを通っても振り向かないが、大きな音と、触れられた事には気づく。
function listeners(g: Game) {
  const h = g.state.hero,
    quiet = g.flag('forestCalm')
  for (const f of g.active) {
    if (!own(f, 'rapt') || f.dead !== undefined) continue
    if (quiet) {
      // 声が止むと、立っていた理由もなくなる。
      if (f.mind === 'chase' || f.mind === 'notice') continue
      const wait = (f.form['drop'] ??= g.tick + Math.round((1 + trait(f.seed, 14) * 6) * rate))
      if (g.tick < wait) continue
      f.dead = g.tick
      f.fell = f.facing
      f.hp = 0
      f.risen = 3
      f.mind = 'idle'
      g.state.spent[f.seat!] = 1
      g.sound('fall', f, 0, { by: '', stuff: 'flesh', far: 24 })
      continue
    }
    if (!f.form['fixed']) continue
    f.mind = 'rest'
    if (every(g, f, 200)) g.sound('whisper', f, 0, { who: f.kind, far: 15 })
    // 姿には気づかない。一度に大きく気づくのは、近くの大きな音を聞いた時だけ。
    let stir = Math.max(0, (f.form['rapt'] ?? 0) - 0.0035)
    if (f.aware > 0.3) stir += f.aware - 0.15
    f.aware = 0
    if (!h.layer && dist(f, h) < 1 && !h.hidden) stir += h.crouch ? 0.01 : 0.03
    if (f.hurt >= g.tick - 1 || f.stagger > 0 || f.burning) stir = 1
    if (stir > 0.4 && (f.form['rapt'] ?? 0) <= 0.4)
      g.sound('moan', f, 0, { who: f.kind, far: 16, vary: trait(f.seed, 3) })
    f.form['rapt'] = Math.min(1, stir)
    if (stir >= 1) wake(g, f)
  }
}
function wake(g: Game, f: Foe) {
  const h = g.state.hero
  // 起きた者は、隣の者の肩を掴んで起こす。
  for (const o of g.active) {
    if (o === f || !own(o, 'rapt') || !o.form['fixed'] || dist(o, f) > 3.4) continue
    o.form['rapt'] = Math.min(0.99, (o.form['rapt'] ?? 0) + 0.5)
  }
  delete f.form['fixed']
  delete f.form['rapt']
  f.seen = { layer: h.layer, x: h.x, y: h.y, z: h.z, t: g.tick }
  f.target = 'hero'
  f.aware = 1
  f.mind = 'notice'
  f.since = g.tick
  g.sound('shriek', f, 10, { who: f.kind, by: f.id })
}
// 門番の家。中には誰もいないのに、近づくと戸の向こうから呼ばれる。
scene({
  id: 'forest/door',
  layer: 0,
  x: 1319,
  y: 397.2,
  r: 4.2,
  if: (g) => !g.flag('forestCalm') && Math.abs(g.state.hero.z - low) < 1.2,
  beats: [
    {
      at: 0.4,
      run: (g, p) => g.sound('pound', { ...p, x: p.x - 3, z: low }, 0, { stuff: 'wood', far: 16 }),
    },
    {
      at: 1.8,
      run: (g, p) => {
        g.sound('call', { ...p, x: p.x - 4, z: low + 1 }, 0, {
          stuff: 'caller',
          vary: 0.4,
          far: 20,
        })
        g.say('戸の向こうから「開けて。息が苦しい」と呼ばれた。息をする音は、しない')
      },
    },
  ],
})
// 夕方の広場。日が落ちると門が閉じる事を、音の前触れで知らせる。
scene({
  id: 'forest/dusk',
  layer: 0,
  x: 1306,
  y: 372,
  r: 40,
  if: (g) => !g.flag('forestCalm') && !isNight(g.state) && hourOf(g.state) > 17.2,
  beats: [
    {
      at: 0.2,
      run: (g, p) => g.sound('creak', { ...p, z: p.z + 9 }, 0, { stuff: 'wood', far: 40 }),
    },
    { at: 1.2, run: (g) => g.say('頭の上で、幹がいっせいに軋みはじめた。日が沈めば、道が閉じる') },
  ],
})
// 窪地の縁。底の幹が一本だけ、風と逆に揺れている。
scene({
  id: 'forest/rim',
  layer: 0,
  x: hollow.x - 15,
  y: hollow.y + 1,
  r: 7,
  if: (g) => !g.flag('forestCalm') && !g.flag('callerSeen'),
  beats: [
    {
      at: 0.3,
      run: (g) => g.say('窪地の幹が一本だけ、風と逆に揺れている。落ちた葉が、その下にはない'),
    },
    {
      at: 3,
      run: (g) => g.sound('chain', at(g, hammer), 0, { stuff: 'metal', far: 34 }),
    },
  ],
})
