import { dist } from '../../core/math.ts'
import { mast, stake } from '../../world/regions/field/land.ts'
import { bearer, smoulder, topple } from '../bosses/bannerman.ts'
import { runner, scene } from '../events.ts'
import { arise, spawn } from '../foes/spawn.ts'
import type { Game } from '../game.ts'
import { isNight, rate, type Foe } from '../state.ts'

// 赤旗の古戦場の出来事。遺体の見分け、点呼の行軍、眠る隊、楔を打つ時の増援。
const own = (f: Foe, name: string) => f.seat?.startsWith(`foe/field/${name}`) ?? false
const every = (g: Game, f: Foe, n: number) => (g.tick + f.seed) % n === 0
runner((g) => {
  if (g.state.region !== 'field') return
  const h = g.state.hero
  const boss = bearer(g)
  if (boss) {
    smoulder(g, boss)
    const a = boss.act
    // 旗が立っている間に根元を切れば、その場で折れる。
    if (g.flag('mastNotch') && a?.name === 'plant' && a.t >= a.beat[0]) topple(g)
  }
  for (const f of g.active) {
    if (f.form['sham']) sham(g, f)
    else if (f.dead !== undefined) continue
    else if (rests(f)) {
      f.form['doze'] ??= 1
      doze(g, f)
    } else if (f.form['march']) march(g, f)
    else if (own(f, 'clerk') && f.mind === 'work' && every(g, f, 110))
      // 上の階の役人は、まだ硬貨を数えている。戸口からでも居ると分かる。
      g.sound('coins', f, 0, { far: 14, vary: 0.3 })
    else if (f.kind === 'charger' && f.mind !== 'chase' && every(g, f, 420) && dist(f, h) < 50)
      g.sound('whinny', f, 0, { who: f.kind, far: 46 })
  }
  file(g)
  ring(g)
})
// 本物の遺体は動かない。紛れた者は、耳を澄ますと息が聞こえ、時々わずかに身じろぎする。
function sham(g: Game, f: Foe) {
  if (own(f, 'dead')) {
    delete f.form['sham']
    return
  }
  const d = dist(f, g.state.hero)
  if (f.still || d > 7) return
  if (every(g, f, 84)) g.sound('breath', f, 0, { who: f.kind, far: 6.5 })
  const t = (g.tick + f.seed) % 168
  if (t < 12) f.facing += t % 2 ? 0.035 : -0.035
}
// 眠っている兵。姿では気づかず、足音だけを聞いている。起きる前に、一度鎧が鳴る。
function doze(g: Game, f: Foe) {
  const deep = f.form['doze']!
  f.mind = 'rest'
  // 音に気づいた分だけ、眠りが浅くなる。
  const stir = Math.max(0, deep - 1 + Math.max(0, f.aware - 0.12) - 0.003)
  const hit = f.hurt >= g.tick - 1 || f.stagger > 0
  if (stir > 0.12 && deep - 1 <= 0.12) g.sound('mail', f, 0, { who: f.kind, far: 14 })
  if (stir < 0.42 && !hit) {
    f.form['doze'] = 1 + stir
    f.aware = 0
    return
  }
  rouse(g, f)
}
function rouse(g: Game, f: Foe) {
  const { layer, x, y, z } = g.state.hero
  delete f.form['doze']
  delete f.form['fixed']
  f.seen = { layer, x, y, z, t: g.tick }
  f.aware = 0.7
  f.mind = 'wary'
  f.since = g.tick
  g.sound('moan', f, 9, { who: f.kind, by: f.id })
}
const rests = (f: Foe) => f.form['fixed'] && (own(f, 'file') || own(f, 'rear') || own(f, 'sleeper'))
// 納骨所の隊。一人が主人公を見つけると、少し遅れて全員が目を覚ます。
function file(g: Game) {
  if (!g.state.hero.layer || g.tick % 10) return
  const all = g.active.filter((f) => (own(f, 'file') || own(f, 'rear')) && f.dead === undefined)
  if (!all.some((f) => f.mind === 'chase')) return
  if (g.once('fileUp')) for (const f of all) g.sound('mail', f, 0, { who: f.kind, far: 20 })
  const next = all.find((f) => f.form['doze'])
  if (next) rouse(g, next)
}
// 楔を打つ音は、丘の下で倒れている兵にも届く。
function ring(g: Game) {
  const n = g.flag('stroke/field')
  if (g.flag('ringField') === n) return
  g.set('ringField', n)
  if (!n || g.state.ending) return
  const h = g.state.hero,
    at = { layer: 0, x: stake.x, y: stake.y, z: g.space.ground(0, stake.x, stake.y) },
    boss = bearer(g)
  if (boss && boss.dead === undefined && boss.act?.name !== 'plant' && boss.mind !== 'chase') {
    boss.seen = { ...at, t: g.tick }
    boss.mind = 'wary'
    boss.since = g.tick
    delete boss.goal
    delete boss.path
  }
  if (n !== 2 && n !== 4) return
  g.sound('moan', at, 0, { who: 'walker', far: 60 })
  const near = g.active
    .filter((f) => f.dead !== undefined && !f.still && !f.burning && own(f, 'sham'))
    .toSorted((a, b) => dist(a, h) - dist(b, h))
  for (const f of near.slice(0, 3)) {
    arise(g, f, { hp: 0.8 })
    f.seen = { ...at, t: g.tick }
    f.aware = 0.7
    f.mind = 'wary'
  }
}
// 点呼。角笛が鳴ると、丘の麓から隊が道を通って野営地へ帰る。溝に伏せれば、目の前を通り過ぎる。
const route = [
  { x: 526, y: 730 },
  { x: 511.6, y: 719 },
  { x: 506.6, y: 709 },
  { x: 506.4, y: 699 },
  { x: 506.6, y: 683 },
  { x: 503, y: 666 },
  { x: 502, y: 648 },
]
function march(g: Game, f: Foe) {
  if (f.mind === 'chase' || f.mind === 'notice') {
    delete f.form['march']
    delete f.form['pace']
    return
  }
  if (f.mind === 'wary') return
  const leg = f.form['leg'] ?? 0,
    side = ((f.form['march']! % 2) - 0.5) * 2.2,
    p = route[leg]
  if (!p) {
    // 着いた者から、その場に倒れる。明日もまた同じことをする。
    delete f.form['march']
    delete f.form['pace']
    f.dead = g.tick
    f.fell = f.facing
    f.hp = 0
    g.sound('fall', f, 0, { by: '', stuff: 'flesh', far: 20 })
    return
  }
  // 最後は列を保って止まる。
  const back = leg === route.length - 1 ? Math.floor((f.form['march']! - 1) / 2) * 1.9 : 0
  const to = {
    layer: 0,
    x: p.x + side,
    y: p.y + back,
    z: g.space.ground(0, p.x + side, p.y + back),
  }
  if (dist(f, to) < 2.4) {
    f.form['leg'] = leg + 1
    return
  }
  f.home = { ...to, turn: -1.6 }
  // 夜の徘徊でも、寄り道をさせない。
  if (isNight(g.state) && (!f.goal || dist(f.goal, to) > 0.5)) {
    f.goal = to
    delete f.path
    f.form['roam'] = g.tick + 60 * rate
  }
  if (every(g, f, 60)) g.sound('mail', f, 0, { who: f.kind, far: 24 })
  // 溝の中からは列が見えない。頭の上を通る重さだけが伝わる。
  if (dist(f, g.state.hero) < 11 && every(g, f, 90)) {
    g.news.push({ kind: 'shake', force: 0.12, long: 14 })
    if (g.state.hero.crouch && g.once('underMarch'))
      g.say('頭の上を、揃った足音が通っていく。土がこぼれ落ちる')
  }
}
const hillside = { layer: 0, x: 533, y: 741, z: 6 }
scene({
  id: 'muster',
  layer: 0,
  x: 506,
  y: 704,
  r: 19,
  if: (g) => {
    const f = bearer(g)
    return (
      !g.state.ending &&
      !g.flag('flagLost') &&
      !g.flag('stake/field') &&
      f?.mind !== 'chase' &&
      f?.dead === undefined
    )
  },
  beats: [
    { at: 0.2, run: (g) => g.sound('horn', hillside, 0, { far: 130, vary: 0.2 }) },
    { at: 2.4, run: (g) => g.say('丘の方で角笛が鳴った。大勢の足音が、道を上ってくる') },
    {
      at: 3.4,
      run: (g) => {
        g.news.push({ kind: 'shake', force: 0.25, long: 40 })
        // 二列縦隊。先頭と最後尾だけが鎧を着ている。
        for (let i = 0; i < 12; i++) {
          const x = 531 + (i % 2) * 2.2 + Math.floor(i / 2) * 0.7,
            y = 737 + Math.floor(i / 2) * 1.8
          spawn(
            g,
            i < 2 || i > 9 ? 'armored' : 'walker',
            { layer: 0, x, y, z: g.space.ground(0, x, y), turn: -1.8 },
            { mind: 'wander', form: { march: i + 1, pace: 1.7 } },
          )
        }
      },
    },
    { at: 9, run: (g) => g.sound('horn', hillside, 0, { far: 110, vary: 0.5 }) },
  ],
})
// 丘の上で最初に見るのは、地面を横切る影。
scene({
  id: 'shadow',
  layer: 0,
  x: stake.x,
  y: stake.y,
  r: 24,
  if: (g) => g.active.some((f) => f.kind === 'wyvern' && f.dead === undefined),
  beats: [
    { at: 0.2, run: (g, p) => g.sound('wing', p, 0, { who: 'wyvern', far: 60 }) },
    { at: 1.2, run: (g, p) => g.sound('shriek', p, 0, { who: 'wyvern', far: 90 }) },
  ],
})
// 杭の前。旗持ちが留守の時に着くと、使い方が見て取れる。
scene({
  id: 'mast',
  layer: 0,
  x: mast.x,
  y: mast.y,
  r: 5,
  if: (g) => !g.flag('mastDown'),
  beats: [
    { at: 0.2, run: (g, p) => g.sound('creak', p, 0, { stuff: 'wood', far: 16 }) },
    { at: 0.6, run: (g) => g.say('太い杭に、旗竿を受ける輪が付いている。根元が腐り、風で揺れる') },
  ],
})
