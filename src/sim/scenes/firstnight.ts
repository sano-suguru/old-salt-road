import { dist, toward } from '../../core/math.ts'
import { tap, tower } from '../../world/regions/village/tower.ts'
import { mark } from '../body.ts'
import { runner } from '../events.ts'
import { aglow, at, houseAt, listen, lodgeOf, porch, step, sure } from '../foes/doorstep.ts'
import { vigil } from '../foes/vigil.ts'
import { foeOf } from '../data/foes.ts'
import { wants } from '../foes/move.ts'
import { spawn } from '../foes/spawn.ts'
import type { Game } from '../game.ts'
import { stackOf } from '../bag.ts'
import { hourOf, type Foe } from '../state.ts'

// 五つ岩の村の最初の夜。来る者は決まった道を歩き、家の前の持ち主は帰って来て戸を叩く。
// 時刻は夜の始まりの日の0時から数える。何も起きない間が、実時間で1分半を超えないように並べる。
type Visit = {
  at: number
  who: 'own' | 'walker' | 'bloated' | 'runner'
  n?: number
  back?: boolean
}
export const visits: readonly Visit[] = [
  { at: 19.35, who: 'walker', n: 2 },
  { at: 20.7, who: 'own' },
  { at: 21.9, who: 'bloated' },
  { at: 23, who: 'walker', back: true },
  { at: 24, who: 'own' },
  { at: 25.1, who: 'runner', back: true },
  { at: 26.1, who: 'walker', n: 2, back: true },
  { at: 27.1, who: 'own' },
  { at: 28.2, who: 'bloated', back: true },
]
// 西の門から広場と二階家の前を通り、塔の下から東の門へ抜ける道。
const lane = [
  { x: 392, y: 250 },
  { x: 412, y: 243.4 },
  { x: 431, y: 243.6 },
  { x: 446, y: 240.4 },
  { x: 457.4, y: 233 },
  { x: 470, y: 235.6 },
  { x: 479, y: 234.8 },
  { x: 494, y: 237 },
]
// 半分の者は、薬屋の戸の前へ回る。どちらの家にいても、足音が近づいて去る。
const bend = [...lane.slice(0, 2), { x: 419, y: 233 }, { x: 427.5, y: 232 }, ...lane.slice(2)]
// 主人公から見えない所から歩かせる。遠すぎると、着くまで何も起きない。
const far = 27
const trim = (way: readonly { x: number; y: number }[], h: { x: number; y: number }) => {
  let [from, ...rest] = way
  while (rest.length > 1 && dist(from!, h) > far) {
    const next = rest[0]!,
      s = dist(from!, next)
    if (s < 3) from = rest.shift()
    else {
      const p = {
        x: from!.x + ((next.x - from!.x) * 2) / s,
        y: from!.y + ((next.y - from!.y) * 2) / s,
      }
      if (dist(p, h) < far) break
      from = p
    }
  }
  return [from!, ...rest]
}
// 日が暮れると、塔の周りの死者は仕事を置き、一人ずつ門から出て行く。夜が明けると持ち場へ戻る。
function shift(g: Game) {
  const n = g.flag('eveShift'),
    f = g.state.foes.find(
      (o) =>
        o.dead === undefined &&
        !o.layer &&
        o.kind === 'walker' &&
        !o.passing &&
        !o.form['pent'] &&
        ['idle', 'work', 'wander'].includes(o.mind) &&
        dist(o.home, tap) < 22,
    )
  if (!f) return
  // 柵に囲われて出られない者は、そこに残る。
  const out = lane[4]!,
    want = { ...wants(foeOf(f.kind)), break: 1, most: 9000 },
    end = g.router.find(f, { ...out, layer: 0, z: g.space.ground(0, out.x, out.y) }, want)?.at(-1)
  if (!end || dist(end, out) > 2) {
    f.form['pent'] = 1
    return
  }
  g.set('eveShift', n + 1)
  const way = n % 3 === 1 ? lane.slice(0, 5).toReversed() : lane.slice(4)
  Object.assign(f, { passing: true, rounds: way.map(({ x, y }) => ({ x, y })), mind: 'wander' })
  f.form['shift'] = 1
  f.band = 'eve'
  delete f.routine
  // 見ていない間に日が暮れていれば、もう出て行った後。
  if (g.state.time > 20.5 && dist(f, g.state.hero) > 26) f.hidden = true
}
function back(g: Game) {
  // 夜の間に歩いていた者は、夜が明ければ村を出て行く。見えない所にいれば、もう去った後。
  const h = g.state.hero
  for (const f of g.state.foes)
    if (
      (f.band === 'eve' || (f.form['own'] && f.form['step'] !== step.sit)) &&
      f.dead === undefined &&
      f.mind !== 'chase' &&
      (h.asleep || dist(f, h) > 26)
    )
      f.hidden = true
  const own = g.state.foes.find((f) => f.form['own'] && f.form['step'] === step.knock)
  if (own) {
    own.rounds = lane.slice(4).map(({ x, y }) => ({ x, y }))
    own.form['step'] = step.away
    delete own.path
  }
  for (const f of g.state.foes) {
    if (!f.form['shift'] || (f.dead === undefined && dist(f.home, g.state.hero) < 24)) continue
    delete f.form['shift']
    delete f.band
    if (f.dead !== undefined || (!f.hidden && f.mind !== 'wander')) continue
    Object.assign(f, { x: f.home.x, y: f.home.y, z: f.home.z, mind: 'idle' })
    delete f.hidden
    delete f.passing
    delete f.rounds
    delete f.path
  }
}
function enter(g: Game, v: Visit, i: number): Foe | undefined {
  const h = g.state.hero,
    turn = visits.indexOf(v),
    road = v.who !== 'own' && turn >= 0 && (turn + i) % 2 ? bend : lane,
    ways = v.back ? [road.toReversed(), road] : [road, road.toReversed()],
    way = ways.find((w) => h.layer || dist(w[0]!, h) > far)
  if (!way) return undefined
  const [from, ...rest] = trim(way, h),
    p = { x: from!.x + i * 1.4, y: from!.y - i * 1.1 },
    rounds = rest.map(({ x, y }) => ({ x, y }))
  const pos = { layer: 0, ...p, z: g.space.ground(0, p.x, p.y) }
  if (v.who !== 'own')
    return spawn(g, v.who, pos, { passing: true, mind: 'wander', rounds, band: 'eve' })
  const old = g.state.foes.find((f) => f.form['own'])
  if (old) {
    // 家に入ったままか、追っている間は、もう一度は来ない。
    if (old.dead !== undefined) return old
    if (!old.hidden) {
      if (old.form['step'] === step.away) Object.assign(old, { rounds }).form['step'] = step.come
      return old
    }
    Object.assign(old, pos, { rounds, mind: 'wander', aware: 0 })
    delete old.hidden
    old.form['step'] = step.come
    return old
  }
  if (g.flag('innOwner')) return undefined
  g.set('innOwner')
  return spawn(g, 'walker', pos, {
    passing: true,
    mind: 'wander',
    rounds,
    seat: 'innOwner',
    stock: [stackOf('innKey')],
    form: { own: 1, pace: 0.9 },
  })
}
function arrive(g: Game, v: Visit, last: boolean) {
  const h = g.state.hero
  if (h.asleep && v.who !== 'own') {
    // 眠っている間は、灯りか血の匂いの漏れる家の前を通る者だけが戸を押し、その音で目が覚める。
    const house = houseAt(g, h)
    if (!house || (!aglow(g).has(house) && h.soaked <= g.state.time)) return
    const door = house.doors.find((d) => porch(g, d)),
      f = door && enter(g, v, 0)
    if (!f) return
    Object.assign(f, porch(g, door))
    Object.assign(f.form, { door: g.site.doors.indexOf(door) + 1, wait: listen, stir: sure })
    return
  }
  // 戸を叩く音で、一度は目が覚める。それでも眠り直せば、朝まで戸の前に立っている。
  const first = v.who === 'own' && !g.flag('eveCalled')
  if (v.who === 'own') g.set('eveCalled')
  for (let i = 0; i < (v.n ?? 1); i++) {
    const f = enter(g, v, i)
    if (!f || v.who !== 'own') continue
    if (last) f.form['last'] = 1
    const own = h.asleep && f.dead === undefined && f.form['step'] !== step.sit && lodgeOf(g),
      p = own && porch(g, own.front)
    if (p) {
      Object.assign(f, p, { facing: Math.PI / 2 })
      f.form['step'] = step.knock
      delete f.form['wait']
      if (!first) f.form['last'] = 1
      else if (houseAt(g, h) === own.house) {
        delete h.asleep
        h.facing = toward(h, p)
        g.say('戸を叩く音で目が覚めた')
      }
    }
  }
}
// 一晩に汲める数。汲むたびに音が大きくなり、最後は塔の鐘が鳴る。
export const most = 4
const loud = [9, 15, 22, 60] as const
// 匂いの残る長さ（ゲーム内の時間）。1本なら帰り着く頃に薄れ、欲張るほど長く追われる。
const reek = [0.3, 0.5, 0.8, 1.2] as const
// 塔の鐘は村の外まで届き、両側の門から塔へ寄って来る。
function toll(g: Game) {
  g.sound('bell', { layer: 0, ...tower, z: tap.z + 12 }, 60, { by: 'hero', stuff: 'metal' })
  for (let i = 0; i < 3; i++) {
    const f = enter(g, { at: 0, who: i === 1 ? 'runner' : 'walker', back: i > 0 }, i)
    if (!f) continue
    const cut = f.rounds!.findIndex((p) => dist(p, tap) < 8)
    f.rounds!.splice(Math.max(0, cut), 0, { x: tap.x, y: tap.y + 1.6 })
  }
}
function pump(g: Game, on: boolean) {
  const { hero: h, time } = g.state,
    n = g.flag('tapDrawn')
  if (g.flag('tapOpen') && !vigil(g) && !h.asleep) g.say('空が白んだ。塔の血が止まった')
  g.set('tapOpen', vigil(g) && n < most ? 1 : 0)
  g.set('tapFlow', on && n < most ? 1 : 0)
  g.set('tapTaut', on && n >= 2 && n < most ? 1 : 0)
  if (!g.flag('tapped')) return
  g.set('tapped', 0)
  g.set('tapDrawn', n + 1)
  h.soaked = Math.max(h.soaked, time) + (reek[n] ?? 0.3)
  h.gore = Math.min(1, h.gore + 0.22)
  g.sound('pour', tap, loud[n] ?? 9, { by: 'hero' })
  g.news.push({ kind: 'shake', force: 0.12 + n * 0.14, long: 14 + n * 6 })
  if (!n) g.say('血の匂いが服に染みた。死者が嗅ぎつける。水で落とせる')
  if (n === most - 1) toll(g)
  else if (n)
    g.sound('bell', { layer: 0, ...tower, z: tap.z + 12 }, 0, { far: 14 + n * 8, vary: 0.9 })
}
// 汲んだ血は、乾くまで滴り、歩いた跡に落ちる。
function drip(g: Game) {
  const h = g.state.hero
  if (h.dead === undefined && h.soaked > g.state.time && h.speed > 0.3 && g.tick % 14 === 0)
    mark(g, 'blood', at(g), 0.1 + 0.08 * Math.min(1, h.soaked - g.state.time))
}
runner((g) => {
  drip(g)
  if (g.state.region !== 'village') return
  const dusk = g.state.night.day <= 0 && g.state.time < 24 + 5.6 && hourOf(g.state) >= 18
  pump(g, (dusk || vigil(g)) && !g.flag('closed'))
  if (!vigil(g)) {
    if (g.flag('eve') && hourOf(g.state) > 5.6 && hourOf(g.state) < 18) back(g)
    return
  }
  if (g.tick % 150 === 0) shift(g)
  // 遠くへ行った者は動かないので、道の途中に残さない。
  if (g.tick % 60 === 0)
    for (const f of g.state.foes)
      if (
        (f.band === 'eve' || f.form['shift']) &&
        f.dead === undefined &&
        dist(f, g.state.hero) > 46
      )
        f.hidden = true
  const done = g.flag('eve')
  const next = visits[done]
  if (!next || g.state.time < next.at) return
  g.set('eve', done + 1)
  // 途中で村へ来た者には、過ぎた分をまとめて来させない。
  if (g.state.time > next.at + 0.7 && !g.state.hero.asleep) return
  arrive(g, next, visits.findLastIndex((v) => v.who === 'own') === done)
})
