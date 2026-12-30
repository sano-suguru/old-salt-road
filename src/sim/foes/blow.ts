import { dist, toward, turnTo, wrap } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import { mark } from '../body.ts'
import { wreck } from '../frail.ts'
import { foeOf, type Blow, type FoeDef } from '../data/foes.ts'
import type { Game } from '../game.ts'
import { guardOf, harmHero } from '../hurt.ts'
import { rate, type Foe } from '../state.ts'
import { hurtFoe } from '../strike.ts'
import { apart, halt, pulse, tumble } from './move.ts'
import { hostile, type View } from './sense.ts'

// 敵の攻撃。予備動作の間は向きだけを追い、当たりの間に触れた相手へ一度だけ与える。
export function ready(g: Game, f: Foe, b: Blow) {
  return g.tick >= (f.cool[b.name] ?? 0)
}
export function start(g: Game, f: Foe, b: Blow, o: { form?: Record<string, number> } = {}) {
  f.act = {
    name: b.name,
    t: 0,
    beat: [...b.beat],
    struck: [],
    aim: f.facing,
    ...(o.form ? { form: o.form } : {}),
  }
  f.cool[b.name] = g.tick + b.beat[0] + b.beat[1] + b.beat[2] + b.cool
  const d = foeOf(f.kind)
  // 見えていない所からの攻撃も、必ず方向の分かる音で知らせる。
  if (b.name === 'leap' || b.name === 'dive') g.sound('hush', f, 0, { who: f.kind, far: 16 })
  else
    g.sound(d.size === 'large' || d.size === 'boss' ? 'roar' : 'growl', f, 0, {
      who: f.kind,
      vary: trait(f.seed, 3),
      far: d.size === 'large' ? 30 : 14,
    })
}
// 当てる代わりに何かを起こす攻撃。投げる、呼ぶ、息を吐くなどを、名前ごとに登録する。
export const deeds: Record<string, (g: Game, f: Foe, d: FoeDef) => void> = {}
export const during: Record<string, (g: Game, f: Foe, d: FoeDef) => void> = {}
// 囲んでいても、一度に襲いかかる数を限る。
const crowd = 3
export function tryBlow(g: Game, f: Foe, d: FoeDef, v: View, names?: readonly string[]) {
  const t = v.target
  if (!t || f.act || f.stagger > 0 || f.layer !== t.layer || pulse(g, f) === 0) return false
  const h = g.state.hero
  if (t.id === 'hero') {
    if (!v.sees && v.d > 1.2) return false
    if (h.held && h.held.by !== f.id && d.size === 'human' && trait(f.seed, 40) < 0.6) return false
    const others = g.active.filter(
      (o) =>
        o !== f &&
        o.act &&
        o.act.struck[0] !== '#door' &&
        o.act.name !== 'climb' &&
        o.act.t < o.act.beat[0] + o.act.beat[1],
    )
    if (d.size === 'human' && others.length >= crowd) return false
  }
  const s = Math.max(0, dist(f, t) - t.r)
  // 水面まで浮いた者は、桟橋の上の足首にも手が届く。
  const high =
    d.size === 'large' || d.size === 'boss' ? 2.6 : d.float && g.space.depth(f) > 0.8 ? 1.9 : 1.1
  if (Math.abs(t.z - f.z) > high || (high < 1.5 && !f.aloft && apart(g, f, t))) return false
  const off = Math.abs(wrap(toward(f, t) - f.facing))
  const list = d.blows.filter(
    (b) =>
      (!names || names.includes(b.name)) &&
      !(b.grip && t.id === 'hero' && (h.held || g.tick < h.loose)) &&
      ready(g, f, b) &&
      s >= (b.near ?? 0) - 0.05 &&
      s <= (b.from ?? b.reach * 0.92) &&
      off < Math.max(0.35, b.arc * 0.42),
  )
  if (!list.length) return false
  const pick = list[g.random('blow').int(list.length)]!
  start(g, f, pick)
  return true
}
// 進行中の攻撃を1 tick 進める。終わったら true。
export function swing(g: Game, f: Foe, d: FoeDef, v: View): boolean {
  const a = f.act!
  const h = g.state.hero
  if (a.name === 'hold') return hold(g, f, d)
  const b = d.blows.find((o) => o.name === a.name)
  const [wind, hit, rest] = a.beat
  const advancing = !a.stay
  if (a.stay) a.stay--
  else {
    a.t++
    if (a.struck[0] !== '#door') {
      if (a.t === wind) deeds[a.name]?.(g, f, d)
      if (a.t >= wind && a.t < wind + hit) during[a.name]?.(g, f, d)
      if (f.act !== a) return true
    }
  }
  if (!b || a.struck[0] === '#door' || a.name === 'climb') {
    // 指す、唸るなどの構えに入ったら、直前の勢いで滑らないように足を止める。
    if (a.name !== 'climb' && d.size !== 'air') halt(f)
    if (a.t >= wind + hit + rest) {
      delete f.act
      return true
    }
    return false
  }
  // 楔は溜めの最後から振り下ろす。命中や地面に当たる音とは別に鳴らす。
  const lead = f.kind === 'wolfram' && a.name === 'heavy' ? hit : 0
  if (advancing && hit && a.t === wind - lead)
    g.sound(b.how === 'crush' ? 'heave' : 'swing', f, 0, { by: f.id, who: f.kind })
  if (a.t < wind) {
    // 終わり際は狙いを変えない。横へ避ければ外れる。
    if (v.target && a.t < wind * 0.72)
      f.facing = turnTo(f.facing, toward(f, v.target), (d.turn * 1.1) / rate)
    f.vx *= 0.72
    f.vy *= 0.72
    a.aim = f.facing
    return false
  }
  if (a.t < wind + hit) {
    if (b.dash) {
      const v0 = Math.min((b.dash / hit) * rate, spare(g, f, d, a.aim!) * rate)
      f.vx = Math.cos(a.aim!) * v0
      f.vy = Math.sin(a.aim!) * v0
      f.running = b.dash > 2
    } else {
      f.vx *= 0.8
      f.vy *= 0.8
    }
    if (b.harm || b.grip) land(g, f, d, b)
    return false
  }
  const ease = spare(g, f, d, a.aim!) > 0 ? 0.86 : 0
  f.vx *= ease
  f.vy *= ease
  if (a.t === wind + hit && b.how === 'crush') {
    const p = {
      layer: f.layer,
      x: f.x + Math.cos(a.aim!) * b.reach * 0.7,
      y: f.y + Math.sin(a.aim!) * b.reach * 0.7,
      z: f.z,
    }
    g.sound('crash', p, 24, { by: f.id, stuff: 'stone' })
    wreck(g, p, 1.2, 26)
    if (dist(f, h) < 14) g.news.push({ kind: 'shake', force: 0.7, long: 10 })
  }
  // 飛びかかりを外すと、倒れ込んでから起き上がる。
  if (a.t === wind + hit && b.name === 'leap' && !a.struck.length && d.size === 'human') {
    tumble(g, f, 44)
    return true
  }
  if (a.t >= wind + hit + rest) {
    delete f.act
    return true
  }
  return false
}
// 踏み込みは主人公の体で止まる。突き抜けると、打ち合うたびに背中へ回られて姿を見失う。
// 転がって避けた時だけ、勢いのまま通り過ぎる。
function spare(g: Game, f: Foe, d: FoeDef, aim: number) {
  const h = g.state.hero
  if ((d.size !== 'human' && d.size !== 'beast') || h.dead !== undefined || h.layer !== f.layer)
    return Infinity
  if (h.act?.name === 'dodge' || Math.abs(h.z - f.z) > 1) return Infinity
  const far = dist(f, h),
    room = d.r + 0.4,
    off = Math.abs(wrap(toward(f, h) - aim))
  if (off > 1.2 || Math.sin(off) * far > room) return Infinity
  return Math.max(0, far * Math.cos(off) - Math.sqrt(room ** 2 - (Math.sin(off) * far) ** 2))
}
function land(g: Game, f: Foe, d: FoeDef, b: Blow) {
  const a = f.act!,
    h = g.state.hero,
    aim = a.aim!
  // 水に浮く者は、腕を上へ伸ばして打つ。
  const afloat = d.float !== undefined && g.space.depth(f) > 0.8,
    arm =
      afloat && d.size === 'human'
        ? d.tall
        : // 水から立つ巨体は、足場の縁より高い肩から振り下ろす。
          afloat && d.size === 'boss'
          ? d.tall * 0.5
          : Math.min(1.2, d.tall * 0.6)
  const touches = (
    p: { layer: number; x: number; y: number; z: number },
    r: number,
    tall: number,
  ) => {
    if (p.layer !== f.layer) return false
    const low = f.z + (f.aloft ?? 0)
    if (p.z > low + (b.high ?? d.tall) || p.z + tall < low - 0.3) return false
    const s = Math.max(0, dist(f, p) - r)
    if (s > b.reach) return false
    if (
      b.arc < 6 &&
      Math.abs(wrap(toward(f, p) - aim)) > b.arc / 2 + Math.atan2(r, Math.max(0.3, s + r))
    )
      return false
    return (
      g.space.ray(
        f.layer,
        { x: f.x, y: f.y, z: low + arm },
        { x: p.x, y: p.y, z: p.z + tall * 0.55 },
        'fly',
      ) > 0.97
    )
  }
  if (
    h.dead === undefined &&
    !a.struck.includes('hero') &&
    !h.boat &&
    touches(h, 0.3, h.crouch ? 1.1 : 1.7)
  ) {
    a.struck.push('hero')
    strikeHero(g, f, d, b)
  }
  for (const o of g.active) {
    if (o === f || o.dead !== undefined || a.struck.includes(o.id)) continue
    const od = foeOf(o.kind)
    // 大きな敵の一撃は、周りの死者も巻き込む。
    if (
      !hostile(f, o) &&
      !((d.size === 'large' || d.size === 'boss') && b.how !== 'grip' && od.size === 'human')
    )
      continue
    if (!touches(o, od.r, od.tall)) continue
    a.struck.push(o.id)
    hurtFoe(g, o, {
      harm: b.harm * 1.3,
      how: b.how === 'bite' || b.how === 'grip' ? 'pierce' : b.how,
      weight: b.harm * 1.6,
      from: aim,
      by: f.id,
    })
  }
}
export function strikeHero(g: Game, f: Foe, d: FoeDef, b: Blow) {
  const h = g.state.hero,
    from = toward(f, h)
  if (b.grip) {
    // 盾を向けていれば掴まれない。
    const ward = h.guard && h.breath > 12 ? guardOf(h) : undefined
    if (ward && Math.abs(wrap(from + Math.PI - h.facing)) < ward.arc) {
      h.breath -= 12
      f.stagger = 16
      delete f.act
      g.sound('block', h, 12, { by: 'hero', stuff: 'wood' })
      return
    }
    if (h.held || g.tick < h.loose) return
    const small = d.size === 'small',
      pull = small ? 45 : d.size === 'human' ? 100 : 130
    h.held = { by: f.id, t: 0, pull, full: pull }
    delete h.task
    delete h.act
    delete h.climbing
    f.act = { name: 'hold', t: 0, beat: [8, 9999, 10], struck: [], aim: f.facing }
    g.sound('gasp', h, 9, { by: 'hero', who: h.cls })
    return
  }
  const r = harmHero(g, {
    harm: b.harm * strengthOf(f),
    how: b.how,
    from,
    by: f.id,
    heavy: d.size === 'large' || d.size === 'boss',
    ...(b.push ? { push: b.push } : {}),
    ...(b.soft ? { soft: true } : {}),
  })
  if (r === 'blocked' && d.poise < 120) f.poise += 14
  if (r !== 'hit') return
  mark(g, 'blood', h, 0.1)
  // 血吸い虫は、噛んだまま体に取り付く。
  if (b.name === 'latch' && f.dead === undefined) {
    f.form['held'] = 1
    delete f.act
  }
}
const strengthOf = (f: Foe) => (f.lost.includes('armR') ? 0.7 : 1) * (0.9 + trait(f.seed, 9) * 0.2)
// 掴んで噛み続ける。
function hold(g: Game, f: Foe, d: FoeDef): boolean {
  const a = f.act!,
    h = g.state.hero
  a.t++
  if (h.held?.by !== f.id || h.dead !== undefined) {
    delete f.act
    return true
  }
  f.facing = toward(f, h)
  const want = d.r + 0.42,
    s = dist(f, h)
  f.vx = ((h.x - f.x) / (s || 1)) * (s - want) * 8
  f.vy = ((h.y - f.y) / (s || 1)) * (s - want) * 8
  const b = d.blows.find((o) => o.grip)
  if (a.t % 26 === 14 && b?.harm) {
    harmHero(g, { harm: b.harm * strengthOf(f), how: 'bite', by: f.id, from: f.facing })
    g.sound('chew', f, 7, { by: f.id, who: f.kind })
  }
  // 桟橋の上の相手は、縁から水へ引きずり落とす。
  if (d.float !== undefined && h.z - f.z > 1) {
    const way = toward(h, f)
    h.x += Math.cos(way) * 0.012
    h.y += Math.sin(way) * 0.012
    if (g.space.stand(h.layer, h.x, h.y, h.z) < h.z - 1) {
      delete h.held
      h.stagger = 14
      g.sound('splash', h, 14, { by: f.id })
    }
  } else if (d.swim && g.space.depth(f) > 0.3) {
    // 水の中の者は、深い方へ引く。
    const e = 0.7,
      gx = g.space.depth({ ...f, x: f.x + e }) - g.space.depth({ ...f, x: f.x - e }),
      gy = g.space.depth({ ...f, y: f.y + e }) - g.space.depth({ ...f, y: f.y - e }),
      n = Math.hypot(gx, gy)
    if (n > 0.02) {
      h.x += (gx / n) * 0.022
      h.y += (gy / n) * 0.022
      g.space.push(h, 0.27, 1.7)
    }
    if (g.space.depth(h) > 1.2 && a.t % 20 === 0) harmHero(g, { harm: 5, how: 'drown', by: f.id })
  }
  return false
}
