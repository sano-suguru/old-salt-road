import { dist } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import { mark } from '../body.ts'
import { bosses, foeOf, isAnimal, isDead, type Brain, type FoeDef } from '../data/foes.ts'
import type { Game } from '../game.ts'
import { drowsy, exposure, sense, type View } from './sense.ts'
import { places } from '../../world/chart.ts'
import type { Seat } from '../../world/site.ts'
import { bossBrains } from '../bosses/index.ts'
import { hourOf, hourTicks, isNight, nightOf, rate, type Foe } from '../state.ts'
import { follow } from '../tracks.ts'
import { dusk, quellLeft } from '../quell.ts'
import { lay } from '../lay.ts'
import { fell, hurtFoe, ignite } from '../strike.ts'
import { ceiling } from './ceiling.ts'
import { lured } from './lure.ts'
import * as air from './air.ts'
import { balk } from './balk.ts'
import { guard, runBand } from './band.ts'
import { bailer } from './bailer.ts'
import * as beasts from './beasts.ts'
import { swing } from './blow.ts'
import { linger } from './day.ts'
import * as dead from './dead.ts'
import { call } from './doorstep.ts'
import { vigil } from './vigil.ts'
import { doze } from './doze.ts'
import * as giants from './giants.ts'
import { face, halt, part, settle } from './move.ts'
import { lamplighter } from './lamplighter.ts'
import { louse } from './louse.ts'
import { lodger } from './lodger.ts'
import { thatcher } from './thatcher.ts'
import * as small from './small.ts'
import { wisp } from './wisp.ts'
import { arise, calmed, goHome, settleSeat, spawn } from './spawn.ts'
import { sewn, tailor } from './tailor.ts'

// 敵全体の進行。主人公の近くだけを毎 tick 動かし、遠くは止めておく。
export const reach = { wake: 62, seat: 74, most: 42 } as const
type Think = (g: Game, f: Foe, d: FoeDef, v: View) => void
const brains: Record<Exclude<Brain, 'boss'>, Think> = {
  dead: dead.walker,
  runner: dead.runner,
  crawler: dead.crawler,
  rank: dead.rank,
  guard,
  headless: dead.headless,
  severed: small.severed,
  ghoul: dead.ghoul,
  drowned: dead.drowned,
  hound: beasts.hound,
  wolf: beasts.wolf,
  charger: beasts.charger,
  stag: beasts.stag,
  kelpie: beasts.kelpie,
  swarm: small.swarm,
  flies: small.flies,
  rat: small.rat,
  hand: small.hand,
  harpy: air.harpy,
  wyvern: air.wyvern,
  gargoyle: air.gargoyle,
  troll: giants.troll,
  basilisk: giants.basilisk,
  bearer: giants.bearer,
  bowel: giants.bowel,
  prey: small.prey,
  crow: air.crow,
  dog: small.dog,
  thatcher,
  wisp,
  lamplighter,
  bailer,
  louse,
  tailor,
  sewn,
  lodger,
}
// 離れても諦めず、片付けもしない者。
const isBoss = (kind: string) => kind === 'thatcher' || (bosses as readonly string[]).includes(kind)
// 敵がいない間は毎 tick 探す。主人公が同じ升にいる間は、その周りの配置だけを順に調べる。
const nearby = new WeakMap<
  Game,
  { x: number; y: number; layer: number; count: number; list: Seat[] }
>()
function seatsNear(g: Game) {
  const { hero } = g.state,
    { seats } = g.site,
    size = 16,
    x = Math.floor(hero.x / size) * size,
    y = Math.floor(hero.y / size) * size,
    last = nearby.get(g)
  if (
    last &&
    last.layer === hero.layer &&
    last.x === x &&
    last.y === y &&
    last.count === seats.length
  )
    return last.list
  const range = reach.seat + size
  const list = seats.filter(
    (s) => s.layer === hero.layer && Math.abs(s.x - x) <= range && Math.abs(s.y - y) <= range,
  )
  nearby.set(g, { x, y, layer: hero.layer, count: seats.length, list })
  return list
}
// 近くの敵を選び直し、まだ現れていない配置を加える。
export function gather(g: Game) {
  const { state } = g,
    { hero } = state
  if (state.tick % 15 && g.active.length) {
    g.active = g.active.filter((f) => !f.hidden || f.dead === undefined)
    return
  }
  for (const s of seatsNear(g)) {
    const dx = s.x - hero.x,
      dy = s.y - hero.y
    if (Math.abs(dx) > reach.seat || Math.abs(dy) > reach.seat || Math.hypot(dx, dy) > reach.seat)
      continue
    if (state.spent[s.id]) continue
    if (s.when && !g.space.on(s.when)) continue
    const f = settleSeat(g, s)
    if (state.ending === 'stop') calmed(g, f)
  }
  const list: { f: Foe; d: number }[] = []
  for (const f of state.foes) {
    if (f.hidden || f.layer !== hero.layer || Math.abs(f.x - hero.x) >= reach.wake) continue
    const d = dist(f, hero)
    if (d < reach.wake) list.push({ f, d: d - (isBoss(f.kind) ? 99 : 0) })
  }
  list.sort((a, b) => a.d - b.d || (a.f.id < b.f.id ? -1 : 1))
  // 動く敵の数に上限を置く。遺体は動かないので数えない。
  let n = 0
  g.active = []
  for (const { f } of list) {
    if (f.dead === undefined && ++n > reach.most) continue
    if (f.dead === undefined && !isBoss(f.kind)) settleDown(g, f)
    if (f.layer === hero.layer) g.active.push(f)
  }
}
// 主人公が長く離れていた間に、敵は諦めて持ち場へ戻っている。
// 夜に歩き回る者も戻す。戻さないと、誰かが倒れた所に兵が溜まり、挑むたびに難しくなる。
const restless = new Set(['chase', 'wary', 'wander', 'notice', 'watch', 'stalk'])
const cooling = 40 * rate
function settleDown(g: Game, f: Foe) {
  // 主人公の交代と舟は、時刻だけを進める。tick で数えると、翌朝になっても直前のままになる。
  const { time } = g.state,
    last = f.form['lately'] ?? time
  f.form['lately'] = time
  if ((time - last) * hourTicks < cooling || !restless.has(f.mind) || f.rounds) return
  f.aware = 0
  f.stagger = 0
  delete f.seen
  delete f.path
  delete f.goal
  delete f.act
  dead.mood(g, f, 'idle')
  if (!f.passing) goHome(f)
}
export function think(g: Game) {
  const { state } = g,
    watching = vigil(g)
  let nearest: Foe | undefined
  g.router.spent = 0
  g.shown = exposure(g)
  // 途中で敵が増減するので、写しを回す。
  for (const f of g.active.slice()) {
    const d = foeOf(f.kind)
    if (f.burning) burn(g, f, d)
    if (f.dead !== undefined) {
      // 倒れる瞬間に届いていた攻撃は、相打ちになる。
      if (f.act && f.dead === g.tick) swing(g, f, d, sense(g, f, d))
      delete f.act
      corpse(g, f, d)
      continue
    }
    if (f.rise !== undefined) {
      f.rise += 1 / (1.6 * rate) / (0.8 + trait(f.seed, 21) * 0.7)
      f.vx = f.vy = 0
      if (f.rise >= 1) delete f.rise
      settle(g, f, d)
      continue
    }
    if (f.kind === 'paired' && f.form['split'] === 1) {
      split(g, f)
      continue
    }
    f.poise = Math.max(0, f.poise - (d.poise * 0.22) / rate)
    if (f.form['pain']) f.form['pain'] *= 0.9
    const v = sense(g, f, d)
    const released = f.layer === state.hero.layer && quellLeft(g, f, g.tick - 1) === 1
    // 水底に潜んでいるうちは、いつもの泡だけが手がかりになる。
    if (
      released &&
      !f.form['hidden'] &&
      (!nearest || dist(f, state.hero) < dist(nearest, state.hero))
    )
      nearest = f
    const before = g.cues.length
    delete f.form['heed']
    // 天井でよろめいた者は、手を離して落ちる。
    if (f.stagger > 0 && !f.form['up']) {
      if (!--f.stagger) delete f.form['fallen']
      f.vx *= 0.86
      f.vy *= 0.86
      f.running = false
    } else if (
      isDead(f.kind) &&
      g.tick - state.beat.first < dusk.end &&
      g.tick - state.beat.first >= dusk.start
    ) {
      // 夕方の最初の鼓動で、死者は手を止めて胸の方角を向く。
      halt(f)
      delete f.act
      f.form['heed'] = 1
      face(f, d, places.city, 0.7)
    } else if ((f.form['quelled'] ?? 0) > g.tick && !f.burning) {
      // 打った者の鼓動に手を止め、その方を向いたまま動かない。
      halt(f)
      delete f.act
      f.form['heed'] = 1
      if (state.quell) face(f, d, state.quell, 0.5)
    } else if (!f.act && !f.form['charge'] && balk(g, f, d)) {
      // 動きは balk が決める。
    } else if (f.act && !f.form['swoop'] && !f.form['aims']) {
      if (d.size === 'air') air.stoop(f)
      swing(g, f, d, v)
    } else if (f.form['doze']) doze(g, f)
    else if (ceiling(g, f, d, v)) continue
    else if (lured(g, f, d, v)) delete f.goal
    else if (f.form['fixed'] && f.aware < 1 && f.mind !== 'chase') halt(f)
    else if (!watching && f.rounds && (f.form['own'] || f.band === 'eve') && call(g, f, d, v)) {
      // 夜の道を歩いていた者は、夜が明けても、そのまま村を出て行く。
    } else if (!f.form['fixed'] && drowsy(g, f) && linger(g, f, d, v)) {
      // 昼の死者の動きは linger が決める。
    } else if (watching && call(g, f, d, v)) {
      // 夜の戸口での動きは call が決める。
    } else if (d.brain === 'boss') bossBrains[f.kind]?.(g, f, d, v)
    else brains[d.brain](g, f, d, v)
    if (d.size === 'air' && (f.aloft ?? 0) > 0) {
      f.x += f.vx / rate
      f.y += f.vy / rate
      const floor = g.space.ground(f.layer, f.x, f.y)
      f.z += (Math.max(floor, f.home.z - 6) - f.z) * 0.08
    } else if (d.fast > 0) {
      const hit = settle(g, f, d)
      if (hit && f.running && (d.brain === 'runner' || d.brain === 'charger' || f.kind === 'golm'))
        bang(g, f, d)
    }
    if (f.kind === 'bowel') giants.writhe(g, f)
    if (d.size === 'human' && isDead(f.kind) && !quellLeft(g, f)) tread(g, f)
    follow(g, f)
    if (released) {
      // 昼の死者が同時にこちらに気づいても、動き出す合図と息が重ならないようにする。
      for (let i = g.cues.length - 1; i >= before; i--) {
        const c = g.cues[i]!
        if (c.name === 'breath' && c.source === f.id) g.cues.splice(i, 1)
      }
    }
  }
  // 真上で息を止めているなら、落ちる前の静けさを優先する。
  if (nearest && !nearest.form['still']) {
    const p = nearest.aloft ? { ...nearest, z: nearest.z + nearest.aloft } : nearest
    g.sound('breath', p, 0, { who: nearest.kind, far: 10, vary: trait(nearest.seed, 3) })
  }
  part(g)
  runBand(g)
}
function bang(g: Game, f: Foe, d: FoeDef) {
  if (Math.hypot(f.vx, f.vy) < 1.2 && !f.form['charge']) return
  if (f.form['charge']) {
    delete f.form['charge']
    f.running = false
    f.stagger = 80
    f.vx = f.vy = 0
    f.act = { name: 'crash', t: 0, beat: [2, 6, 40], struck: [] }
    g.sound('crash', f, 24, { by: f.id, stuff: 'wood' })
    f.hp -= 8
    return
  }
  dead.crash(g, f, d)
}
function tread(g: Game, f: Foe) {
  const last = (f.trod ??= { x: f.x, y: f.y })
  if (Math.hypot(f.x - last.x, f.y - last.y) < (f.running ? 1.3 : 0.62)) return
  last.x = f.x
  last.y = f.y
  if (dist(f, g.state.hero) < 26)
    g.sound('step', f, 0, {
      who: f.kind,
      stuff: g.space.depth(f) > 0.15 ? 'water' : g.space.footing(f).stuff,
      far: f.running ? 22 : 12,
      vary: trait(f.seed, 3),
    })
}
function burn(g: Game, f: Foe, d: FoeDef) {
  f.burning!--
  if (g.space.depth(f) > 0.4) f.burning = 0
  if (f.burning! <= 0) delete f.burning
  if (f.dead !== undefined) {
    if ((f.form['char'] = (f.form['char'] ?? 0) + 1) > 7 * rate && !f.still) f.still = 'burnt'
    return
  }
  const wet = f.kind === 'drowned' || f.kind === 'congregation' ? 0.35 : 1
  f.hp -= (d.size === 'large' || d.size === 'boss' ? 0.55 : 0.42) * wet
  if (g.tick % 20 === 0) mark(g, 'ember', f, 0.1)
  if (f.hp <= 0) {
    f.burning = Math.max(f.burning ?? 0, 8 * rate)
    fell(g, f, f.facing, 'fire')
  }
  // 隣の者へ燃え移る。
  if (g.tick % 25 === f.seed % 25)
    for (const o of g.active)
      if (o !== f && !o.burning && dist(o, f) < 0.8 && g.random('fire')() < 0.3) ignite(g, o, 120)
}
export function split(g: Game, f: Foe) {
  g.state.foes.splice(g.state.foes.indexOf(f), 1)
  g.active.splice(g.active.indexOf(f), 1)
  g.sound('shriek', f, 16, { who: 'paired', by: f.id })
  for (const s of [-1, 1]) {
    const x = f.x + Math.cos(f.facing + 1.57) * 0.4 * s,
      y = f.y + Math.sin(f.facing + 1.57) * 0.4 * s
    const o = spawn(
      g,
      'walker',
      { layer: f.layer, x, y, z: f.z, turn: f.facing },
      {
        hp: 34,
        stagger: 26,
        aware: 1,
        mind: 'chase',
        ...(f.seen ? { seen: f.seen } : {}),
        ...(f.target ? { target: f.target } : {}),
        ...(f.passing ? { passing: true } : {}),
        lost: [s < 0 ? 'armL' : 'armR'],
        risen: 1,
        who: 'torn',
      },
    )
    o.vx = Math.cos(f.facing + 1.57) * 2 * s
    o.vy = Math.sin(f.facing + 1.57) * 2 * s
    g.active.push(o)
  }
}
function corpse(g: Game, f: Foe, d: FoeDef) {
  const { hero } = g.state,
    age = g.tick - f.dead!
  f.stagger = 0
  if ((f.aloft ?? 0) > 0) {
    f.vz -= 9.8 / rate
    f.aloft = Math.max(0, f.aloft! + f.vz / rate)
    if (!f.aloft) {
      g.sound('fall', f, d.heavy ? 26 : 9, { by: f.id, stuff: 'flesh' })
      f.vz = 0
    }
  }
  if (age < 40 && d.fast) {
    f.vx *= 0.9
    f.vy *= 0.9
    settle(g, f, d)
  }
  if (age < 24 && age >= 0 && d.size === 'human' && !f.aloft) lay(g, f, 0.08)
  if (age === 14 && d.size !== 'small')
    g.sound('fall', f, d.heavy ? 22 : 7, { by: '', stuff: 'flesh', who: f.kind })
  if (f.kind === 'bloated' && !f.form['burst'] && age > 16 && f.dead! > 0) burst(g, f)
  // 死体に紛れた者は、踏み込むか背を向けた時に起きる。
  if (f.form['sham'] && !f.still) {
    const s = dist(f, hero)
    const near = Math.abs(hero.z - f.z) < 1.2 && hero.dead === undefined
    if (near && s < 1.5 && !hero.crouch) f.form['sham']++
    const close = near && s < 2.6 && (f.form['sham'] > 14 || (isNight(g.state) && s < 1.8))
    if (close && g.tick % 10 === f.seed % 10 && g.random('sham')() < 0.35) {
      arise(g, f, { hp: 1 })
      f.risen = 0
      f.aware = 1
      f.mind = 'chase'
      f.seen = { layer: hero.layer, x: hero.x, y: hero.y, z: hero.z, t: g.tick }
      f.target = 'hero'
    }
  }
}
function burst(g: Game, f: Foe) {
  f.form['burst'] = 1
  const { hero } = g.state
  g.sound('burst', f, 26, { who: f.kind, by: '' })
  for (let i = 0; i < 5; i++)
    mark(
      g,
      'ember',
      { ...f, x: f.x + Math.cos(i * 1.3) * 0.9, y: f.y + Math.sin(i * 1.3) * 0.9 },
      0.2,
    )
  if (hero.layer === f.layer && dist(hero, f) < 2.7 && Math.abs(hero.z - f.z) < 2) {
    // 痛みは少ないが、しばらく匂いを追われる。
    hero.soaked = g.state.time + 1.6
    hero.gore = Math.min(1, hero.gore + 0.3)
    hero.vein = Math.min(100, hero.vein + 2)
    g.news.push({ kind: 'shake', force: 0.5, long: 9 })
  }
  for (const o of g.active)
    if (o !== f && o.dead === undefined && dist(o, f) < 2.6) {
      if (isDead(o.kind))
        hurtFoe(g, o, {
          harm: 14,
          how: 'crush',
          weight: 60,
          from: Math.atan2(o.y - f.y, o.x - f.x),
          by: '',
        })
    }
}
// 鼓動。人の形の遺体は、死んだ次の夜に一度だけ起き上がる。
export function risers(g: Game) {
  const night = nightOf(g.state),
    { hero } = g.state
  let n = 0
  for (const f of g.state.foes) {
    if (f.dead === undefined || f.still || f.hidden || f.burning || f.form['sham']) continue
    const d = foeOf(f.kind)
    if (!d.rises || f.risen || (f.form['nights'] ?? night) >= night) continue
    // 近くで一斉に起きないよう、鼓動ごとに分ける。
    if (dist(f, hero) < reach.wake && f.layer === hero.layer && n >= 3) continue
    if (trait(f.seed, 30 + g.state.beat.n) < 0.45) continue
    n++
    arise(g, f)
  }
}
// 古い遺体と、去った敵を片付ける。
export function tidy(g: Game) {
  const { hero } = g.state,
    day = !isNight(g.state) && hourOf(g.state) > 6,
    night = nightOf(g.state)
  g.state.foes = g.state.foes.filter((f) => {
    const away = f.layer !== hero.layer || dist(f, hero) > 34
    if (f.hidden && f.dead !== undefined) return false
    if (!away || isBoss(f.kind)) return true
    if (f.passing && day && f.dead === undefined) return false
    if (f.dead !== undefined && !f.form['sham']) {
      if (f.stock?.length || f.who) return true
      const old = night - (f.form['nights'] ?? night)
      return !(old > (f.still || f.risen ? 0 : 1)) && !(isAnimal(f.kind) && old > 0)
    }
    return true
  })
}
export { spawn, arise }
