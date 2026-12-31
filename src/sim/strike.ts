import { clamp, dist, least, toward, wrap } from '../core/math.ts'
import { coil } from '../core/coil.ts'
import { trait } from '../core/rng.ts'
import type { Box, Pos } from '../world/site.ts'
import { drop, wornBy } from './bag.ts'
import { grip, mark } from './body.ts'
import { bandArms, foeOf, isAnimal, isDead, type FoeDef, type Harm } from './data/foes.ts'
import { itemOf, type Move, type Weapon } from './data/items.ts'
import { sever } from './tendon.ts'
import { barrier, batter } from './doors.ts'
import { ahead, type Game } from './game.ts'
import { broken } from './hurt.ts'
import { bared, spots } from './foes/body.ts'
import { tumble } from './foes/move.ts'
import { behind } from './foes/sense.ts'
import { inReach, smash } from './smash.ts'
import { begunNight, rate, type Act, type Foe, type Hero, type Shot } from './state.ts'

// 主人公の攻撃と、敵が受ける傷。刃が通った範囲だけに当てる。
export type Cut = {
  harm: number
  how: Harm | 'burn' | 'crush'
  weight: number
  // 力の向き。
  from: number
  by: string
  zone?: 'head' | 'body' | 'legs'
  // 忍び寄った一撃。周りに聞こえる音を立てない。
  quiet?: boolean
}
export const armOf = (h: Hero): Weapon => {
  const w = h.right && (h.right.wear ?? 1) > 0 ? itemOf(h.right.id).weapon : undefined
  return w ?? fists
}
const fist = (harm: number, beat: Move['beat'], cost: number): Move => ({
  beat,
  harm,
  how: 'blunt',
  weight: harm * 1.6,
  reach: 0.95,
  arc: 1.1,
  cost,
})
const fists: Weapon = {
  held: '',
  hands: 1,
  slash: fist(6, [5, 3, 9], 6),
  heavy: fist(10, [9, 3, 14], 11),
  wear: 0,
  loud: 3,
  ward: 0,
}
const torchBlow: Move = { ...fist(9, [8, 3, 13], 8), reach: 1.2, arc: 1.5 }
export const busy = (h: Hero) =>
  !!h.act || h.stagger > 0 || !!h.held || !!h.climbing || !!h.asleep || h.dead !== undefined
// 攻撃を始める。
export function begin(g: Game, kind: 'slash' | 'heavy', aim: number, height: number) {
  const h = g.state.hero,
    w = armOf(h)
  const torch =
    !h.right && h.left && itemOf(h.left.id).light && h.left.id === 'torch' ? torchBlow : undefined
  const m = torch ?? (kind === 'slash' && height < -0.5 && w.thrust ? w.slash : w[kind])
  if (h.breath < m.cost * 0.35) {
    g.sound('gasp', h, 3, { by: 'hero', who: h.cls })
    return false
  }
  const strength = grip(h),
    k = 1 + (1 - strength) * 0.6
  h.breath = Math.max(0, h.breath - m.cost * (h.cls === 'headsman' && w.hands === 2 ? 0.8 : 1))
  h.act = {
    name: kind,
    t: 0,
    beat: [Math.round(m.beat[0] * k), m.beat[1], Math.round(m.beat[2] * k)],
    pitch: height,
    struck: [],
    aim,
    ...(h.right ? { item: h.right.id } : {}),
  }
  h.facing = aim
  delete h.task
  delete h.hidden
  g.sound(m.weight > 60 ? 'heave' : 'swing', h, (m.weight > 60 ? 6 : 4) * (h.crouch ? 0.4 : 1), {
    by: 'hero',
    stuff: w.held || 'fist',
  })
  return true
}
const moveOf = (h: Hero, a: Act): Move => {
  if (a.name === 'heavy' || a.name === 'slash') {
    if (!a.item) return h.left?.id === 'torch' ? torchBlow : fists[a.name]
    return itemOf(a.item).weapon?.[a.name] ?? fists[a.name]
  }
  return fists.slash
}
// しゃがんで真後ろに付いた、気づいていない人型の相手か。どの職業でも、武器が何でも一撃で倒せる。
export function unaware(g: Game, f: Foe) {
  const h = g.state.hero
  return (
    h.crouch &&
    f.dead === undefined &&
    f.rise === undefined &&
    f.layer === h.layer &&
    !f.form['hidden'] &&
    !f.aloft &&
    foeOf(f.kind).size === 'human' &&
    !alert.has(f.mind) &&
    Math.abs(f.z - h.z) < 1 &&
    behind(f, h)
  )
}
const alert = new Set(['watch', 'stalk', 'notice', 'chase', 'flee'])
// 大きな体は一撃では倒れず、深い傷だけが残る。
const fatal = (f: Foe) => (foeOf(f.kind).hp <= 100 ? f.hp : foeOf(f.kind).hp * 0.56)
export function slay(g: Game, f: Foe, from: number) {
  const harm = fatal(f)
  g.sound('crack', f, 3, { by: 'hero', stuff: 'bone' })
  hurtFoe(g, f, { harm, how: 'crush', weight: 90, from, by: 'hero', quiet: true })
}
const zoneOf = (height: number, f: Foe) =>
  foeOf(f.kind).tall < 0.7 ? 'body' : height > 0.5 ? 'head' : height < -0.5 ? 'legs' : 'body'
// 水の底に立つ巨体は、足元より高い桟橋からも胴を斬れる。
const above = (f: Foe) => clamp(foeOf(f.kind).tall - 3, 0, 2)
// 屋根葺きが地面に突いた脚。刃は通らないが、斬った手応えは返す。
function shin(g: Game, h: Hero, aim: number, far: number) {
  for (const f of g.active) {
    if (f.kind !== 'thatcher' || f.layer !== h.layer) continue
    for (let i = 0; i < 4; i++) {
      const p = { layer: h.layer, x: f.form[`x${i}`]!, y: f.form[`y${i}`]!, z: f.form[`z${i}`]! }
      if (!(dist(h, p) < far + 0.7) || Math.abs(p.z - h.z) > 1.2) continue
      if (Math.abs(wrap(toward(h, p) - aim)) > 0.9) continue
      g.sound('hit', p, 9, { by: 'hero', stuff: 'bone' })
      return true
    }
  }
  return false
}
// 当たりの有効期間。刃は左右へ順に抜けるので、通った所にいる相手だけに当たる。
export function follow(g: Game, h: Hero, a: Act) {
  const m = moveOf(h, a),
    [wind, hit] = a.beat,
    aim = a.aim ?? h.facing
  if (a.t < wind || a.t >= wind + hit) return
  const k0 = (a.t - wind) / hit,
    k1 = (a.t + 1 - wind) / hit
  const lo = m.arc < 0.8 ? -m.arc / 2 : m.arc * (0.5 - k1) - 0.28,
    hi = m.arc < 0.8 ? m.arc / 2 : m.arc * (0.5 - k0) + 0.28
  const w = armOf(h),
    strength = grip(h),
    keen = 0.55 + 0.45 * Math.min(1, (h.right?.wear ?? 1) * 1.6)
  const through = m.through ?? 1
  const foes = g.active
    .filter(
      (f) =>
        f.dead === undefined &&
        !a.struck.includes(f.id) &&
        f.layer === h.layer &&
        !f.form['hidden'],
    )
    .flatMap((f) => {
      const { r } = foeOf(f.kind),
        // 天井から下げた腕には、床からでも刃が届く。
        high = f.z + (f.aloft ?? 0) - (f.form['low'] ?? 0) - h.z
      if (high > 2.1 || high < -1.2 - above(f)) return []
      // 刃の通った所にある部分のうち、いちばん近い所に当たる。
      const met = bared(g.space, f)
        .map((p) => ({ f, p, d: dist(h, p) - r }))
        .filter(({ p, d }) => {
          const off = wrap(toward(h, p) - aim),
            wide = Math.atan2(r, Math.max(0.3, d + r))
          return d <= m.reach && off > Math.min(lo, hi) - wide && off < Math.max(lo, hi) + wide
        })
      const best = least(met, (o) => o.d)
      return best ? [best] : []
    })
  foes.sort((p, q) => p.d - q.d)
  if (m.how === 'slash') sever(g, h, m.reach, aim, Math.min(lo, hi), Math.max(lo, hi))
  for (const { f, p } of foes) {
    if (a.struck.filter((s) => s[0] !== '#').length >= through) break
    const eye = { x: h.x, y: h.y, z: h.z + 1.1 },
      low = f.z + (f.aloft ?? 0) + Math.min(1.1, foeOf(f.kind).tall * 0.6),
      mid = { x: p.x, y: p.y, z: clamp(eye.z, low, low + above(f)) }
    if (g.space.ray(h.layer, eye, mid, 'fly') < 1) continue
    a.struck.push(f.id)
    const bloody = !!a.item && !!h.right?.coat
    const fresh = f.aware < 0.5 && f.mind !== 'chase'
    const power = (h.cls === 'headsman' && w.hands === 2 ? 1.12 : 1) * strength
    const sly = unaware(g, f)
    if (sly) slay(g, f, aim)
    else
      hurtFoe(g, f, {
        harm: m.harm * keen * power * (fresh ? 1.8 : 1) * (bloody ? 1.45 : 1),
        how: m.how,
        weight: m.weight * power * (fresh ? 1.4 : 1),
        from: aim,
        by: 'hero',
        zone: zoneOf(a.pitch ?? 0, f),
      })
    if (h.left?.id === 'torch' && !a.item) ignite(g, f, 90)
    if (bloody) {
      g.sound('sizzle', f, 6, { by: 'hero' })
      if (!--h.right!.coat!) {
        delete h.right!.coat
        g.say('刃の神の血が乾いた')
      }
    }
    // 止められた時は、武器が長く詰まる。
    a.stay = f.form['turned'] ? 7 : sly ? 8 : m.weight > 60 ? 4 : m.weight > 30 ? 3 : 2
    if (h.right && a.item)
      wear(g, h, w.wear * (a.name === 'heavy' ? 1.6 : 1) * (h.cls === 'headsman' ? 0.8 : 1))
    h.gore = clamp(h.gore + 0.02)
    g.news.push({ kind: 'shake', force: m.weight > 60 ? 0.55 : 0.18, long: 5 })
  }
  // 壁や戸に当たる。
  if (a.t === wind + Math.floor(hit / 2) && !a.struck.length) {
    if (shin(g, h, aim, m.reach)) {
      a.struck.push('#shin')
      a.stay = 4
      return
    }
    const thing = inReach(g, h, aim, m.reach, m.arc / 2 + 0.2)
    if (thing) {
      a.struck.push('#thing')
      smash(g, thing, m.harm * (w.breaks ?? 0.7), 'hero')
      a.stay = m.weight > 60 ? 3 : 2
      if (h.right && a.item) wear(g, h, w.wear * 0.7)
      return
    }
    const p = ahead(h, aim, m.reach * 0.85),
      found: { box?: Box } = {}
    const cast = (up: number) =>
      g.space.ray(h.layer, { x: h.x, y: h.y, z: h.z + up }, { ...p, z: h.z + up }, 'fly', found)
    // 腰より低い家具にも刃が当たる。
    const high = cast(1),
      t = high < 1 ? high : cast(0.4)
    if (t < 1) {
      a.struck.push('#wall')
      const d = found.box && barrier(g, found.box)
      if (d) batter(g, d, m.harm * (w.breaks ?? 0.7) * 0.7, 'hero')
      else
        g.sound(
          'hit',
          { layer: h.layer, ...ahead(h, aim, m.reach * 0.85 * t), z: h.z + 1 },
          w.loud + 2,
          {
            by: 'hero',
            stuff: found.box?.stuff ?? 'stone',
          },
        )
      if (found.box && /^heart(Mass|Mourners)/.test(g.site.items[found.box.item]?.part ?? ''))
        if (!g.flag('sextonDown') && g.tick > g.flag('heartStruck')) {
          g.set('heartStruck', g.tick + 20 * rate)
          g.say('傷はすぐに塞がった。刃では止まらない')
        }
      if (h.right && a.item) wear(g, h, w.wear * 1.5)
      if (!d && m.weight > 40) h.stagger = 5
    }
  }
}
export function wear(g: Game, h: Hero, by: number) {
  const s = h.right
  if (!s) return
  const before = s.wear ?? 1
  if (wornBy(s, by)) g.sound('break', h, 12, { by: 'hero', stuff: 'metal' })
  // 刃の傷みは画面では小さい。折れる前に持ち替えられるように、一度だけ言う。
  else if (before > 0.2 && s.wear! <= 0.2) g.say(`${itemOf(s.id).name}が折れかけている`)
}
// 刃や矢を止めるが、打撃なら通る体か。
const blunter = ({ armour }: FoeDef, how: Cut['how']) =>
  how !== 'burn' &&
  how !== 'crush' &&
  (armour?.blunt ?? 1) > Math.max(0.6, (armour?.[how] ?? 1) * 1.5)
// 敵の傷。よろめき、部位、倒れ方をここで決める。
export function hurtFoe(g: Game, f: Foe, c: Cut): boolean {
  if (f.dead !== undefined) return false
  // 鼓動で止まっていた死者は、盾で受けても動き出す。
  delete f.form['quelled']
  const d = foeOf(f.kind)
  let { harm, weight } = c
  if (c.how !== 'burn' && c.how !== 'crush') harm *= d.armour?.[c.how] ?? 1
  const rear = Math.abs(wrap(c.from - f.facing)) < 1.15
  const weak = d.weak,
    shield = f.guard && !rear && f.stagger <= 0
  // 正面で盾を構えている間は通さない。
  if (shield && c.how !== 'burn') {
    if (c.zone === 'legs' && weak?.legs) harm *= weak.legs * 0.8
    else {
      harm *= 0.12
      weight *= 0.6
      g.sound('block', f, 14, { by: c.by, stuff: 'metal' })
    }
  } else if (rear && weak?.back) harm *= weak.back
  else if (c.zone === 'legs' && weak?.legs) harm *= weak.legs
  else if (c.zone === 'head' && weak?.head) harm *= weak.head
  if (weak?.open && ((f.form['open'] ?? 0) > 0.5 || (d.size === 'large' && f.stagger > 0)))
    harm *= weak.open
  // 髪などを切り落とせる相手のために、軽減する前の刃の深さを残す。
  if (f.form['hair'] && c.how !== 'burn') {
    const key = c.how === 'slash' ? 'cut' : 'snag'
    f.form[key] = (f.form[key] ?? 0) + harm
  }
  if (f.form['proof']) harm *= 1 - f.form['proof']
  f.hp -= harm
  f.hurt = g.tick
  f.poise += weight * (c.zone === 'legs' && weak?.legs ? 1.5 : 1)
  f.form['pain'] = harm
  // 盾や甲で止められた打ち込みは、血を出さず、のけぞらせもしない。
  const turned = c.how !== 'burn' && f.hp > 0 && harm < c.harm * 0.4
  if (turned) {
    f.form['turned'] = 1
    if (c.by === 'hero' && !f.form['hair'])
      if (shield) g.hint('turned')
      else if (blunter(d, c.how)) g.hint('hard')
  } else delete f.form['turned']
  if (c.by) f.form['last'] = c.by === 'hero' ? 1 : 2
  if (f.poise >= d.poise) {
    f.poise = 0
    const large = d.size === 'large' || d.size === 'boss'
    f.stagger = large ? 62 : d.size === 'beast' ? 26 : 24
    // 予備動作の途中なら攻撃が止まる。始まった攻撃は最後まで続く。
    if (f.act && f.act.t < f.act.beat[0]) delete f.act
    f.guard = false
    if (!large) {
      f.vx += Math.cos(c.from) * clamp(weight / 22, 0.5, 4.5)
      f.vy += Math.sin(c.from) * clamp(weight / 22, 0.5, 4.5)
    }
    if (g.state.hero.held?.by === f.id) delete g.state.hero.held
  }
  const mid = { ...f, z: f.z + (f.aloft ?? 0) + d.tall * 0.55 }
  g.sound('hit', mid, c.quiet ? 2.5 : 9, {
    by: c.by,
    stuff: turned ? 'metal' : 'flesh',
    who: f.kind,
  })
  if (!turned && !c.quiet && (g.active.length < 30 || harm > 8))
    g.sound('hurt', mid, 8, { who: f.kind, by: f.id, vary: trait(f.seed, 3) })
  if (!turned)
    mark(
      g,
      'foe',
      { ...f, x: f.x + Math.cos(c.from) * 0.4, y: f.y + Math.sin(c.from) * 0.4 },
      0.08 + Math.min(0.25, harm / 200),
    )
  if (
    c.how === 'slash' &&
    harm > 30 &&
    d.size === 'human' &&
    (f.kind !== 'deserter' || f.hp <= 0)
  ) {
    const r = g.random('limb')()
    const part = c.zone === 'head' ? 'head' : c.zone === 'legs' ? 'legs' : r < 0.5 ? 'armL' : 'armR'
    if (part !== 'head' || f.hp <= 0)
      if (part !== 'legs' || f.hp <= 0) if (!f.lost.includes(part) && r > 0.35) f.lost.push(part)
  }
  if (
    c.zone === 'legs' &&
    f.kind === 'troll' &&
    (f.form['knee'] = (f.form['knee'] ?? 0) + harm) > 110 &&
    !f.lost.includes('legs')
  ) {
    f.lost.push('legs')
    f.stagger = 90
    g.sound('crack', f, 24, { by: c.by, stuff: 'bone' })
  }
  // 汲み手の背の桶は、後ろから打ち続けると割れる。
  if (
    rear &&
    f.kind === 'bailer' &&
    !f.form['crack'] &&
    (f.form['tub'] = (f.form['tub'] ?? 0) + harm) > 55
  ) {
    Object.assign(f.form, { crack: 1, fill: 0, bail: 0 })
    f.stagger = 80
    delete f.act
    g.sound('crack', f, 20, { by: c.by, stuff: 'wood' })
    g.sound('splash', f, 0, { who: f.kind, far: 18 })
    for (let i = 0; i < 4; i++)
      mark(g, 'blood', { ...f, x: f.x + Math.cos(i * 1.6), y: f.y + Math.sin(i * 1.6) }, 0.5)
  }
  // 縫い合わせた遺体は、斬り続けると束ねた腕の縫い目が裂ける。
  if (
    f.kind === 'sewn' &&
    c.how === 'slash' &&
    f.hp > 0 &&
    !f.form['torn'] &&
    (f.form['rip'] = (f.form['rip'] ?? 0) + harm) > 85
  ) {
    f.form['torn'] = 1
    f.lost.push('armR')
    // 落ちた腕は、斬られた場所に残る。
    const x = f.x - Math.sin(f.facing) * 1.1,
      y = f.y + Math.cos(f.facing) * 1.1
    Object.assign(f.form, {
      armX: x,
      armY: y,
      armZ: g.space.stand(f.layer, x, y, f.z, 1),
      armA: f.facing + 0.7,
    })
    f.stagger = 80
    delete f.act
    g.sound('fall', f, 14, { by: c.by, stuff: 'flesh', who: f.kind })
  }
  if (f.hp <= 0) {
    fell(g, f, c.from, c.by, c.quiet)
    return true
  }
  // 打たれれば、誰にやられたか分かる。
  if (c.by === 'hero') {
    f.aware = 1
    const { hero } = g.state
    f.seen = { layer: hero.layer, x: hero.x, y: hero.y, z: hero.z, t: g.tick }
    if (f.mind !== 'chase' && f.mind !== 'flee') {
      f.mind = 'notice'
      f.since = g.tick - 20
      f.target = 'hero'
    }
  }
  return false
}
export function fell(g: Game, f: Foe, from: number, by: string, quiet = false) {
  const { hero } = g.state
  f.hp = 0
  f.dead = g.tick
  f.fell = from
  f.stagger = 0
  delete f.rise
  // 当たる瞬間まで来ていた攻撃は、同じ tick のうちに相手へ届く。
  const a = f.act,
    b = a && foeOf(f.kind).blows.find((o) => o.name === a.name)
  if (!a || !b || b.grip || a.t + 1 < a.beat[0] || a.t + 1 >= a.beat[0] + a.beat[1]) delete f.act
  delete f.path
  delete f.goal
  f.running = false
  f.guard = false
  f.mind = 'idle'
  f.form['nights'] = begunNight(g.state)
  if (hero.held?.by === f.id) delete hero.held
  if (f.aloft) f.vz = -1
  g.sound('die', f, quiet ? 3 : 11, { who: f.kind, by: f.id, vary: trait(f.seed, 3) })
  if (by === 'hero' && !isAnimal(f.kind)) g.state.used.kills++
  if (f.kind === 'bloated') f.form['swell'] = 1
  // 持っていた武器は、手を離れて地面に残る。
  const arms = f.kind === 'deserter' ? bandArms[f.who!]?.right : foeOf(f.kind).arms
  if (arms && !f.form['disarmed']) {
    f.form['disarmed'] = 1
    drop(g, { id: arms, n: 1, wear: 0.12 + trait(f.seed, 17) * 0.25 }, f)
  }
  // 長い体は、横たわった所の全体に血が広がる。
  if (f.coil) {
    f.form['out'] = coil.long
    for (const [i, p] of spots(f).entries())
      if (i % 2 === 0)
        mark(g, 'foe', { ...p, layer: f.layer, z: f.z }, 0.6 + 0.35 * trait(f.seed, i))
  }
  if (f.seat) g.state.spent[f.seat] = 1
}
export function ignite(g: Game, f: Foe, ticks: number) {
  if (f.dead !== undefined && !isDead(f.kind)) return
  if (!f.burning) g.sound('ignite', f, 9, { by: f.id })
  f.burning = Math.max(f.burning ?? 0, ticks)
}
// 騎士が倒せる死者。鎧の死者と道連れは重く、よろめくだけで倒れない。塀や戸の向こうへは届かない。
const topples = (g: Game, h: Hero, f: Foe) => {
  const d = foeOf(f.kind)
  return (
    d.size === 'human' &&
    isDead(f.kind) &&
    d.poise < 65 &&
    !f.form['fallen'] &&
    !f.form['up'] &&
    g.space.ray(h.layer, { ...h, z: h.z + 1 }, { ...f, z: f.z + 1 }, 'fly') >= 1
  )
}
// 騎士は、盾を持って走ると、向かってきた死者を押し倒して抜ける。一体ごとに息を大きく使う。
const charging = { breath: 12, speed: 3 } as const
// 走ってくるか、飛びかかるか、掴む手が届く所か。腕を伸ばし始めただけの死者の横は、息を使わずに走り抜けられる。
const lunging = (f: Foe) => {
  if (Math.hypot(f.vx, f.vy) > charging.speed) return true
  const { act: a } = f
  if (!a || a.t >= a.beat[0] + a.beat[1]) return false
  const b = foeOf(f.kind).blows.find((o) => o.name === a.name)
  return (b?.dash ?? 0) > 2 || (!!b?.grip && a.t >= a.beat[0] - 3)
}
export function charge(g: Game, h: Hero) {
  if (h.cls !== 'knight' || !h.running || !h.left || !itemOf(h.left.id).shield) return
  if (Math.hypot(h.vx, h.vy) < charging.speed) return
  const way = Math.atan2(h.vy, h.vx)
  for (const f of g.active) {
    if (h.breath < charging.breath) return
    if (f.dead !== undefined || f.hidden || f.layer !== h.layer || Math.abs(f.z - h.z) > 1) continue
    if (dist(h, f) > foeOf(f.kind).r + 0.75 || Math.abs(wrap(toward(h, f) - way)) > 0.9) continue
    if (!lunging(f) || !topples(g, h, f)) continue
    // 進む先の左右へはじき、道を空ける。
    const side = way + (wrap(toward(h, f) - way) < 0 ? -0.9 : 0.9)
    f.vx += Math.cos(side) * 5
    f.vy += Math.sin(side) * 5
    f.poise = 0
    f.aware = 1
    tumble(g, f, 2 * rate)
    h.breath -= charging.breath
    h.vx *= 0.8
    h.vy *= 0.8
    g.sound('shove', f, 12, { by: 'hero', stuff: 'wood' })
  }
}
// 押し返す。軽い相手はよろめき、段差や火へ落とせる。
export function shove(g: Game, h: Hero, a: Act) {
  if (a.t !== a.beat[0]) return
  const shield = h.left && itemOf(h.left.id).shield
  const force = (shield ? 1.35 : 1) * (h.cls === 'knight' ? 1.25 : 1) * grip(h)
  let met = false,
    // 騎士に押された死者は倒れる。盾がなければ、いちばん近い一体だけ。
    down = h.cls !== 'knight' ? 0 : shield ? Infinity : 1
  for (const f of g.active.toSorted((p, q) => dist(h, p) - dist(h, q))) {
    if (
      f.dead !== undefined ||
      f.layer !== h.layer ||
      Math.abs(f.z - h.z) > 1.2 ||
      (f.aloft ?? 0) > 1.5
    )
      continue
    const d = foeOf(f.kind)
    if (dist(h, f) > 1.25 + d.r || Math.abs(wrap(toward(h, f) - h.facing)) > (shield ? 1.15 : 0.9))
      continue
    met = true
    const dir = toward(h, f),
      small = d.size === 'human' || d.size === 'small'
    f.poise += 30 * force
    if (small || d.poise < 130) {
      f.vx += Math.cos(dir) * 5 * force
      f.vy += Math.sin(dir) * 5 * force
      if (f.poise >= d.poise * 0.6) {
        f.stagger = Math.max(f.stagger, 20)
        f.poise = 0
        if (f.act && f.act.t < f.act.beat[0]) delete f.act
        if (down > 0 && topples(g, h, f)) {
          down--
          tumble(g, f, 2 * rate)
          h.breath = Math.max(0, h.breath - 6)
        }
      }
    }
    f.aware = 1
    g.sound('shove', f, 7, { by: 'hero', stuff: shield ? 'wood' : 'cloth' })
  }
  if (met) return
  // 目の前の閉じた戸は、体で叩く。
  const found: { box?: Box } = {},
    z = h.z + 1
  g.space.ray(h.layer, { x: h.x, y: h.y, z }, { ...ahead(h, h.facing, 1.1), z }, 'fly', found)
  const door = found.box && barrier(g, found.box)
  if (door) batter(g, door, 8 * force, 'hero')
}
// 弓、弩、投げる物。
export function launch(
  g: Game,
  p: Pos,
  aim: number,
  kind: Shot['kind'],
  o: { speed: number; harm: number; weight: number; by: string; to?: { z: number; d: number } },
) {
  const far = Math.max(1, o.to?.d ?? 20),
    t = far / o.speed
  // 投げる物は山なりに飛ばし、矢はほぼまっすぐ飛ばす。
  const fall = kind === 'arrow' || kind === 'bolt' || kind === 'hook' ? 1.5 : 9.8
  const rise = ((o.to?.z ?? p.z) - p.z) / t + (fall * t) / 2
  g.state.shots.push({
    id: g.nextId(),
    kind,
    layer: p.layer,
    x: p.x,
    y: p.y,
    z: p.z,
    vx: Math.cos(aim) * o.speed,
    vy: Math.sin(aim) * o.speed,
    vz: rise,
    by: o.by,
    harm: o.harm,
    weight: o.weight,
    t: 0,
  })
}
// 狙った先の相手と高さを求める。
function sightline(g: Game, h: Hero, aim: number, height: number, far: number) {
  let pick: Foe | undefined,
    best = 0.09
  for (const f of g.active) {
    if (f.dead !== undefined || f.layer !== h.layer) continue
    const d = dist(h, f)
    if (d > 42 || d < 0.4) continue
    const off = Math.abs(wrap(toward(h, f) - aim)) - foeOf(f.kind).r / d
    if (off < best && (!pick || d < dist(h, pick) + 1)) {
      if (
        g.space.ray(
          h.layer,
          { x: h.x, y: h.y, z: h.z + 1.35 },
          { x: f.x, y: f.y, z: f.z + (f.aloft ?? 0) + foeOf(f.kind).tall * 0.6 },
          'fly',
        ) < 0.97
      )
        continue
      best = Math.max(0.02, off)
      pick = f
    }
  }
  if (!pick)
    return { z: h.z + 1.2 + (height > 0.5 ? 0.3 : height < -0.5 ? -0.7 : 0), d: Math.max(4, far) }
  const d = foeOf(pick.kind),
    k = d.tall < 0.7 ? 0.5 : height > 0.5 ? 0.88 : height < -0.5 ? 0.22 : 0.6
  return { z: pick.z + (pick.aloft ?? 0) + d.tall * k, d: dist(h, pick) }
}
export function shoot(g: Game, h: Hero, aim: number, height: number, far: number, power: number) {
  const w = armOf(h).shot
  if (!w || !h.right) return
  const kind = h.right.id === 'crossbow' ? 'bolt' : 'arrow'
  const from = {
    layer: h.layer,
    x: h.x + Math.cos(aim) * 0.45,
    y: h.y + Math.sin(aim) * 0.45,
    z: h.z + (h.crouch ? 1 : 1.38),
  }
  const skill = h.cls === 'hunter' ? 1.15 : 0.92,
    r = g.random('aim')
  const shake =
    (broken(h, 'arm') ? 0.09 : 0.012) +
    (1 - power) * 0.1 +
    (h.speed > 1 ? 0.05 : 0) +
    (h.cls === 'hunter' ? 0 : 0.015)
  launch(g, from, aim + (r() - 0.5) * shake, kind, {
    speed: w.speed * (0.5 + 0.5 * power),
    harm: w.harm * (0.25 + 0.75 * power) * skill,
    weight: w.weight * power,
    by: 'hero',
    to: sightline(g, h, aim, height, far),
  })
  g.sound('loose', h, h.right.id === 'crossbow' ? 12 : 6, { by: 'hero', stuff: h.right.id })
  wear(g, h, armOf(h).wear)
}
export { drop }
