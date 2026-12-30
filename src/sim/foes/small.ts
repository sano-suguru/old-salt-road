import { clamp, dist, toward, turnTo, wrap } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import { itemOf } from '../data/items.ts'
import { foeOf, type FoeDef } from '../data/foes.ts'
import { fromWhere, omenOf } from '../omen.ts'
import type { Game } from '../game.ts'
import { bleeding, harmHero } from '../hurt.ts'
import { stageOf, type Foe } from '../state.ts'
import { fell } from '../strike.ts'
import { tryBlow } from './blow.ts'
import { age, idle, mood } from './dead.ts'
import { face, go, halt, push } from './move.ts'
import { heat, type View } from './sense.ts'

// 生きた虫が、主人公に取り付いているか。取り付いたまま死んだ虫は数えない。
export const clinging = (g: Game) =>
  g.active.some((f) => f.kind === 'leech' && f.dead === undefined && !!f.form['held'])
// 小さな生き物と虫の群れ。一匹では弱いが、別の危険を呼ぶ。
export function swarm(g: Game, f: Foe, d: FoeDef, v: View) {
  const h = g.state.hero
  f.form['count'] ??= 6
  // 傷を受けると数が減る。
  const count = clamp(Math.ceil((f.hp / d.hp) * f.form['count']), 1, 12)
  if (f.form['held']) {
    // 取り付いて血を吸う。火を近づけるか、払い落とすと離れる。
    f.layer = h.layer
    f.x = h.x
    f.y = h.y
    f.z = h.z
    f.form['held'] = f.form['held'] + 1
    if (g.tick % 30 === 0) harmHero(g, { harm: 0.8 + count * 0.16, how: 'cold', by: 'leech' })
    const fire = h.left?.id === 'torch' && h.left.loaded !== false,
      swept = h.act?.name === 'dodge' || h.act?.name === 'shove'
    if (swept || heat(g, f, 1.6) > 0.4 || (fire && g.tick % 20 === 0) || h.dead !== undefined) {
      f.form['held'] = 0
      f.stagger = 40
      f.cool['latch'] = g.tick + 90
      f.x += Math.cos(h.facing) * 0.9
      f.y += Math.sin(h.facing) * 0.9
      if (fire || heat(g, f, 1.6) > 0.4) f.hp -= 9
      // 払うたびに群れの半分が潰れる。二度払えば、もう付かない。
      if (swept) f.hp -= d.hp * 0.55
      g.sound('chitter', f, 5, { who: f.kind, by: f.id })
      if (f.hp <= 0) fell(g, f, h.facing, 'hero')
    }
    return
  }
  const hot = heat(g, f, 3)
  if (hot > 0.25) {
    for (const l of g.lamps)
      if (
        ['fire', 'torch', 'blaze'].includes(l.kind) &&
        l.layer === f.layer &&
        Math.hypot(l.x - f.x, l.y - f.y) < 3
      ) {
        push(g, f, d, toward(l, f), { speed: d.fast })
        return
      }
  }
  const scent =
    4 +
    stageOf(h.vein) * 3 +
    Math.min(8, bleeding(h) * 14) +
    (h.cls === 'robber' ? 4 : 0) +
    (h.soaked > g.state.time ? 10 : 0)
  if (v.d < scent && h.layer === f.layer && h.dead === undefined) {
    // 火のそばの相手には寄れない。追っている敵には数えず、縁で様子をうかがう。
    const barred = heat(g, h, 3) > 0.25,
      mind = barred ? 'wary' : 'chase'
    if (f.mind !== mind) mood(g, f, mind)
    if ((g.tick + f.seed) % 40 === 0) g.sound('chitter', f, 0, { who: f.kind, far: 9 })
    if (
      !barred &&
      tryBlow(g, f, d, { ...v, sees: true, target: { ...h, id: 'hero', r: 0.3, tall: 1.7 } })
    )
      return
    go(g, f, d, h, { speed: barred ? d.walk : d.fast, stop: barred ? 2.6 : 0.3 })
    return
  }
  // 火の届かない縁を回り続ける。火に近寄れないことが、噛まれる前に見て分かる。
  const flame = g.lamps.find(
    (l) => l.kind === 'fire' && l.layer === f.layer && Math.hypot(l.x - f.x, l.y - f.y) < 4.5,
  )
  if (flame && f.kind === 'leech') {
    const away = toward(flame, f),
      far = Math.hypot(flame.x - f.x, flame.y - f.y),
      { form } = f
    // 壁に突き当たったら、逆へ回る。
    form['round'] ??= f.seed % 2 ? 1 : -1
    if ((g.tick + f.seed) % 24 === 0) {
      const moved = Math.hypot(f.x - (form['wasX'] ?? Infinity), f.y - (form['wasY'] ?? 0))
      if (moved < 0.2) form['round'] *= -1
      form['wasX'] = f.x
      form['wasY'] = f.y
    }
    push(g, f, d, away + form['round'] * (Math.PI / 2 + clamp((far - 2.7) * 1.2, -1, 1)), {
      speed: d.walk,
    })
    return
  }
  idle(g, f, d)
}
// 目と耳を塞ぐ黒い渦。飛び立つと、近くの死者が気づく。
export function flies(g: Game, f: Foe, d: FoeDef, v: View) {
  const h = g.state.hero
  f.form['spread'] = 1.4
  if (f.form['settled'] && v.d < (h.crouch ? 1.5 : 3) && h.layer === f.layer) {
    f.form['settled'] = 0
    mood(g, f, 'chase')
    g.sound('buzz', f, 18, { by: '' })
    for (const o of g.active)
      if (o.dead === undefined && dist(o, f) < 11) {
        o.aware = Math.min(1, o.aware + 0.6)
        o.seen = { layer: f.layer, x: f.x, y: f.y, z: f.z, t: g.tick }
      }
  }
  if (f.form['settled']) {
    halt(f)
    if (g.tick % 8 === 0 && v.d < 12) g.sound('buzz', f, 0, { far: 7, id: `flies/${f.id}` })
    return
  }
  if (g.tick % 8 === 0) g.sound('buzz', f, 0, { far: 14, id: `flies/${f.id}` })
  if (heat(g, f, 2) > 0.45) {
    f.hp -= 0.4
    if (f.hp <= 0) {
      fell(g, f, 0, 'hero')
      return
    }
  }
  // 腕で払うか転がって抜けると、しばらく寄ってこない。
  if ((h.act?.name === 'shove' || h.act?.name === 'dodge') && v.d < 2 && h.layer === f.layer)
    f.cool['swept'] = g.tick + 75
  if (g.tick < (f.cool['swept'] ?? 0)) push(g, f, d, toward(h, f), { speed: d.walk })
  else if (v.d < 11 && age(g, f) < 22 && h.dead === undefined)
    push(g, f, d, toward(f, h) + Math.sin(g.tick * 0.04) * 0.8, {
      speed: v.d > 0.6 ? d.fast * 0.7 : 0.4,
    })
  else if (dist(f, f.home) > 0.6) push(g, f, d, toward(f, f.home), { speed: d.walk })
  else f.form['settled'] = 1
}
export function rat(g: Game, f: Foe, d: FoeDef, v: View) {
  const h = g.state.hero
  // 大きな音で散る。
  for (const n of g.state.noises)
    if (n.loud > 12 && n.layer === f.layer && Math.hypot(n.x - f.x, n.y - f.y) < n.loud * 0.7) {
      mood(g, f, 'flee')
      f.form['way'] = Math.atan2(f.y - n.y, f.x - n.x) + (trait(f.seed, 4) - 0.5)
      f.since = g.tick
    }
  if (f.mind === 'flee') {
    push(g, f, d, f.form['way']!, { speed: d.fast })
    if (age(g, f) < 0.05) g.sound('chitter', f, 0, { who: f.kind, far: 12 })
    if (age(g, f) > 5) mood(g, f, 'idle')
    return
  }
  if (heat(g, f, 1.6) > 0.3) {
    mood(g, f, 'flee')
    f.form['way'] = toward(h, f)
    return
  }
  // 弱った相手、眠っている相手に群がる。
  const weak = h.asleep || h.hp < 35 || h.held || h.dead !== undefined,
    food = h.bag.some((s) => itemOf(s.id).food?.fill)
  const near = h.layer === f.layer && Math.abs(h.z - f.z) < 1
  if (near && v.d < (weak ? 12 : food ? 6 : 0)) {
    mood(g, f, 'chase')
    if (
      weak &&
      h.dead === undefined &&
      tryBlow(g, f, d, { ...v, sees: true, target: { ...h, id: 'hero', r: 0.3, tall: 1 } })
    )
      return
    if (!weak && v.d < 0.8 && h.speed < 0.3 && g.tick > (f.cool['gnaw'] ?? 0)) {
      f.cool['gnaw'] = g.tick + 900
      const s = h.bag.find((o) => itemOf(o.id).food?.fill)
      if (s && g.random('rat')() < 0.5) {
        if (--s.n <= 0) h.bag.splice(h.bag.indexOf(s), 1)
        g.say(`鼠が${itemOf(s.id).name}をかじった`)
        g.sound('chitter', f, 4, { who: f.kind, by: f.id })
      }
    }
    go(g, f, d, h, { speed: v.d > 2 ? d.walk : d.slow, stop: 0.5 })
    return
  }
  scurry(g, f, d)
}
function scurry(g: Game, f: Foe, d: FoeDef) {
  // 走っては止まり、辺りを嗅ぐ。
  const t = (g.tick + f.seed) % 130
  mood(g, f, 'idle')
  if (t === 0) f.form['way'] = dist(f, f.home) > 4 ? toward(f, f.home) : g.random('scurry')() * 6.28
  if (t < 28 && f.form['way'] !== undefined) push(g, f, d, f.form['way'], { speed: d.walk })
  else halt(f)
  if (t === 60 && f.seed % 3 === 0) g.sound('chitter', f, 0, { who: f.kind, far: 7 })
}
export function hand(g: Game, f: Foe, d: FoeDef, v: View) {
  const h = g.state.hero
  f.form['held'] = h.held?.by === f.id ? 1 : 0
  if (v.d < 5 || f.aware > 0.6) {
    if (f.mind !== 'chase') {
      mood(g, f, 'chase')
      g.sound('grind', f, 0, { who: f.kind, far: 9, stuff: 'stone' })
    }
    if (h.held && h.held.by !== f.id) {
      halt(f)
      return
    }
    if (tryBlow(g, f, d, { ...v, sees: true, target: { ...h, id: 'hero', r: 0.3, tall: 0.5 } }))
      return
    if (v.d > 11) {
      mood(g, f, 'idle')
      return
    }
    // 走っては止まる。
    if ((g.tick + f.seed) % 50 < 34) go(g, f, d, h, { speed: d.fast, stop: 0.3 })
    else halt(f)
    return
  }
  scurry(g, f, d)
}
export function severed(g: Game, f: Foe, d: FoeDef, v: View) {
  halt(f)
  if (v.d < 14) face(f, d, g.state.hero)
}
export function prey(g: Game, f: Foe, d: FoeDef, v: View) {
  const h = g.state.hero
  if (f.mind === 'flee') {
    const way = (f.form['way'] ?? 0) + Math.sin(g.tick * 0.11 + f.seed) * 0.7
    push(g, f, d, way, { speed: d.fast, run: true })
    if (age(g, f) > (f.kind === 'hen' ? 1.6 : 5)) mood(g, f, 'idle')
    return
  }
  const scare = f.kind === 'hen' ? 1.6 : h.crouch ? 3 : 8
  if ((v.d < scare && h.layer === f.layer) || v.heard || f.hurt > g.tick - 5) {
    mood(g, f, 'flee')
    f.form['way'] = toward(h, f)
    g.sound(f.kind === 'hen' ? 'chitter' : 'cloth', f, f.kind === 'hen' ? 13 : 0, {
      who: f.kind,
      far: 12,
      by: '',
    })
    return
  }
  scurry(g, f, { ...d, walk: d.slow })
}
// 食べ物をもらった犬は、近づいてくる者の方を向いて吠える。
function warn(g: Game, f: Foe) {
  const o = g.active.find(
    (v) =>
      v.dead === undefined &&
      !v.hidden &&
      v.layer === f.layer &&
      ['chase', 'wary', 'wander'].includes(v.mind) &&
      foeOf(v.kind).size !== 'small' &&
      dist(v, f) < 26,
  )
  if (!o) return false
  f.facing = turnTo(f.facing, toward(f, o), 0.2)
  if (g.tick > (f.cool['bark'] ?? 0)) {
    f.cool['bark'] = g.tick + 50 + g.random('dog').int(40)
    f.act = { name: 'bark', t: 0, beat: [3, 5, 6], struck: [] }
    g.sound('bark', f, 0, { who: 'dog', far: 50 })
  }
  return true
}
// つながれた犬。綱の届く所までしか動けない。
export function dog(g: Game, f: Foe, d: FoeDef, v: View) {
  const h = g.state.hero,
    near = h.layer === f.layer && v.d < (h.crouch ? 5 : 10),
    eve = omenOf(g.state),
    from = fromWhere(g)
  // 夕方から、夜に来る者へ向かって唸る。大勢が来る日は、来る方から離れて鳴く。
  if (eve && eve !== 'quiet' && from !== undefined && v.d > 3) {
    const flees = eve === 'horde',
      way = flees ? from + Math.PI : from
    f.facing = turnTo(f.facing, way, 0.1)
    if (dist(f, f.home) < 1.4) push(g, f, d, way, { speed: d.slow })
    else halt(f)
    if (g.tick > (f.cool['uneasy'] ?? 0)) {
      f.cool['uneasy'] = g.tick + 110 + g.random('dog').int(120)
      g.sound(flees ? 'howl' : 'growl', f, 0, { who: 'dog', far: flees ? 46 : 26 })
    }
    return
  }
  if (near && !g.flag(`fed/${f.id}`)) {
    f.facing = turnTo(f.facing, toward(f, h), 0.2)
    if (g.tick > (f.cool['bark'] ?? 0)) {
      f.cool['bark'] = g.tick + 24 + g.random('dog').int(30)
      f.act = { name: 'bark', t: 0, beat: [3, 5, 6], struck: [] }
      g.sound('bark', f, 32, { who: 'dog', by: '' })
    }
    const out = dist(f, f.home) > 1.6 && Math.abs(wrap(toward(f, h) - toward(f.home, f))) < 1.5
    if (out || v.d < 1.1) halt(f)
    else push(g, f, d, toward(f, h), { speed: d.fast * 0.6 })
    return
  }
  if (g.flag(`fed/${f.id}`) && warn(g, f)) {
    halt(f)
    return
  }
  if (dist(f, f.home) > 0.5) push(g, f, d, toward(f, f.home), { speed: d.slow })
  else halt(f)
}
