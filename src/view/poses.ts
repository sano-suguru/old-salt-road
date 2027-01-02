import { convict } from '../sim/convict.ts'
import { clamp, dist, mix, toward, wrap } from '../core/math.ts'
import type { Act, Held, Mind, Subject } from '../body/index.ts'
import { bandArms, foeOf } from '../sim/data/foes.ts'
import { itemOf } from '../sim/data/items.ts'
import type { Passer } from '../sim/elsa.ts'
import type { Game } from '../sim/game.ts'
import { count } from '../sim/bag.ts'
import { broken } from '../sim/hurt.ts'
import { gripOf, handOf, picked, pointOf, sideOf } from '../sim/pick.ts'
import { quellLeft } from '../sim/quell.ts'
import { driveTicks, recoil, recoilTicks } from '../sim/story.ts'
import { wedges } from './welling.ts'
import { pulse } from '../sim/foes/move.ts'
import { dry } from '../world/land.ts'
import { soil } from '../world/regions/field/land.ts'
import { rate, stageOf, type Act as Doing, type Foe, type Folk, type Stack } from '../sim/state.ts'

// 確定した状態を、体を描く側の約束（Subject）へ直す。前の tick との間は、直線で補う。
export type Was = { x: number; y: number; z: number; facing: number; aloft: number; layer: number }
export type Place = Was
export const between = (a: Was | undefined, b: Was, k: number): Was => {
  // 戸口を通るなどして離れた時は、間を補わない。
  if (!a || a.layer !== b.layer || Math.hypot(a.x - b.x, a.y - b.y) > 1.6) return b
  return {
    layer: b.layer,
    x: mix(a.x, b.x, k),
    y: mix(a.y, b.y, k),
    z: mix(a.z, b.z, k),
    facing: a.facing + wrap(b.facing - a.facing) * k,
    aloft: mix(a.aloft, b.aloft, k),
  }
}
const actOf = (a: Doing, k: number): Act => ({
  name: a.name,
  t: Math.max(0, a.t - 1 + (a.stay ? 0 : k)) / rate,
  wind: a.beat[0] / rate,
  hit: a.beat[1] / rate,
  rest: a.beat[2] / rate,
  ...(a.pitch === undefined ? {} : { pitch: a.pitch }),
  ...(a.power === undefined ? {} : { power: a.power }),
})
// 歩いている者の、向いている方の足元の傾き。
const pitchOf = (g: Game, p: Place, v: { layer: number; vx: number; vy: number }) =>
  Math.hypot(v.vx, v.vy) < 0.15
    ? 0
    : g.space.pitch({ layer: v.layer, x: p.x, y: p.y, z: p.z }, p.facing)
const held = (s: Stack | undefined, o: Partial<Held> = {}): Held | undefined => {
  if (!s) return undefined
  const d = itemOf(s.id)
  const item = d.weapon?.held ?? d.light?.held ?? s.id
  return {
    item,
    ...(d.light
      ? { lit: s.loaded !== false && (s.wear ?? 1) > 0 }
      : { dull: (s.wear ?? 1) <= 0.45, broken: (s.wear ?? 1) <= 0.2 }),
    ...o,
  }
}
// 時間のかかる行動の姿。終わりの決まらない動きとして渡す。
// 手元の作業と同じ姿で見せる動作。
const tasks: Record<string, [string, number?]> = {
  drink: ['drink'],
  eat: ['eat'],
  consume: ['eat'],
  peeking: ['peek'],
  pick: ['pick'],
  pull: ['pull'],
  winch: ['pull'],
  act: ['work'],
}
const loop = (name: string, t: number, long = 1): Act => ({ name, t, wind: long, hit: 0, rest: 0 })
export function heroSubject(g: Game, p: Place, k: number, beat: number): Subject {
  const h = g.state.hero,
    now = (g.tick - 1 + k) / rate
  const s: Subject = {
    id: 'hero',
    kind: h.cls,
    seed: 20,
    x: p.x,
    y: p.y,
    z: p.z,
    facing: p.facing,
    crouch: h.crouch,
    guard: h.guard,
    running: h.running,
    pitch: h.vz ? 0 : pitchOf(g, p, h),
    bag: h.bag.length > 3,
    arrows: count(h.bag, 'arrow'),
    beat,
    gore: h.gore,
    wet: clamp(h.wet / 100),
    vein: stageOf(h.vein),
    // 棚や藁の中にいる間は、姿が見えない。
    fade: h.hidden ? 0 : 1,
    breath: clamp(1 - h.breath / 60),
    worn: clamp(
      Math.max(
        1 - h.hp / 70,
        (h.tired - 55) / 60,
        h.wounds.length * 0.14,
        broken(h, 'leg') ? 0.7 : 0,
        (20 - Math.min(h.food, h.drink)) / 24,
      ),
    ),
    chill: clamp((38 - h.warm) / 26),
    right: held(h.right, {
      nocked: !!h.act && h.act.name === 'draw',
    }),
    left: held(h.left),
    back: held(h.back),
    form: {},
  }
  if (h.asleep?.bed) {
    const { x, y, z, turn } = h.asleep.bed
    Object.assign(s, { x, y, z, facing: turn })
  }
  if (h.hurt && g.tick - h.hurt < 60) s.hurt = (g.tick - h.hurt - 1 + k) / rate
  if (h.stagger > 0) s.stagger = h.stagger / rate
  if (h.shoved !== undefined) s.shoved = h.shoved
  if (h.pain !== undefined) s.pain = clamp(h.pain / 22)
  if (h.dead !== undefined) {
    s.dead = (g.tick - h.dead - 1 + k) / rate
    if (h.fell !== undefined) s.fell = h.fell
    s.guard = false
    return s
  }
  const { act, task } = h,
    after = recoil(g)
  if (h.held) s.act = { ...loop('caught', now), power: 1 - h.held.pull / h.held.full }
  else if (h.climbing) s.act = loop('climb', now)
  else if (h.asleep) s.act = loop('sleep', now)
  else if (h.boat) s.act = loop('row', now)
  else if (act) {
    s.act = actOf(act, k)
    if (act.form) s.form = { ...act.form }
    if (act.item && act.name !== 'throw' && act.name !== 'cast') {
      const w = held({ id: act.item, n: 1, wear: 1 })
      if (w && !s.right) s.right = w
    }
  } else if (task?.act === 'drive' || after !== undefined) {
    // 楔の根元に向けて振る間も、視線は照準を追う。
    const stake = wedges(g).find((w) => w.layer === p.layer && dist(w, p) < 8)
    if (stake) {
      s.facing = toward(p, stake)
      s.look = { x: p.x + Math.cos(p.facing), y: p.y + Math.sin(p.facing), z: p.z + 1.5 }
    }
    // 時刻を戻すと次の一打として補間が始まり、当たる瞬間の姿が抜ける。
    const need = task?.need ?? driveTicks(g),
      drop = 12,
      t = after === undefined ? task!.t : need + after
    s.act = {
      name: 'drive',
      t: (t + k) / rate,
      wind: (need - drop) / rate,
      hit: drop / rate,
      rest: recoilTicks / rate,
    }
  } else if (task) {
    const [name] = tasks[task.act] ?? ['work']
    const long = task.need / rate
    s.act = { name, t: (task.t - 1 + k) / rate, wind: long, hit: 0, rest: 0 }
    const d = picked(g)
    if (d) {
      const at = gripOf(d)
      s.look = { ...at, z: d.z + 0.05 }
      s.form = { point: pointOf(d), side: sideOf(h, d) }
    }
  } else if (h.cart) s.act = loop('pull', now)
  return s
}
// 近くに落ちている物を拾った後の姿。武器が手に入る前に、断面を用意しておくために使う。
export function armed(g: Game, s: Subject): Subject[] {
  const { ashore, drops, hero } = g.state,
    thrown = ashore?.arms.map((stack) => ({ stack })) ?? [],
    near = drops.filter((d) => d.layer === hero.layer && dist(d, hero) < 3)
  return [...thrown, ...near].flatMap((d) => {
    const hand = handOf(hero, d)
    return hand ? [{ ...s, [hand]: held(d.stack) }] : []
  })
}
const minds: Record<Foe['mind'], Mind> = {
  idle: 'idle',
  work: 'work',
  wander: 'wander',
  wary: 'wary',
  notice: 'notice',
  watch: 'watch',
  stalk: 'stalk',
  chase: 'chase',
  rest: 'rest',
  eat: 'eat',
  flee: 'flee',
}
export function foeSubject(
  g: Game,
  f: Foe,
  p: Place,
  k: number,
  beat: number,
  fade: number,
): Subject {
  const d = foeOf(f.kind),
    own = convict(f),
    who = f.who && (own || f.who in g.state.folk || f.who in bandArms) ? f.who : undefined
  const form: Record<string, number> = { ...f.form, ...f.act?.form }
  if (f.kind === 'bowel') {
    const water = g.space.water(p.layer, p.x, p.y)
    if (water !== dry && water > p.z + 0.2) form['flood'] = water - p.z
  }
  const s: Subject = {
    id: f.id,
    kind: who ?? f.kind,
    seed: f.seed,
    x: p.x,
    y: p.y,
    z: p.z,
    facing: p.facing,
    mind: minds[f.mind],
    running: !!f.running,
    guard: !!f.guard,
    lost: f.lost,
    beat: Math.max(beat, pulse(g, f) > 1 ? 1 : 0),
    gore: clamp(1 - f.hp / d.hp) * 0.7,
    form,
    fade,
    size: 1,
  }
  const left = quellLeft(g, f)
  if (left) {
    s.quell = (left + 1 - k) / rate
    s.beat = 1
  }
  // 楔に応える瞬間に、鼓動を受けた時と同じように肩が上がる。足運びは変えない。
  const answer = f.form['answerAt'],
    answering =
      answer !== undefined && g.tick - answer < rate && f.dead === undefined && !f.act && !left
  if (answering) {
    const t = (g.tick - answer - 1 + k) / rate
    s.beat = Math.max(s.beat ?? 0, clamp(t * 6) * clamp((0.95 - t) * 2))
  }
  if (f.kind === 'deserter') bandLook(s, f, form)
  else if (who) form['risen'] = 1
  if (f.form['own'] && f.stock?.length) form['keys'] = 1
  if (own) {
    s.right = held(own.right)
    s.left = held(own.left)
    s.back = held(own.back)
  }
  if (f.routine && (f.mind === 'work' || f.mind === 'watch')) s.routine = f.routine
  if (s.routine === 'dig' && f.mind === 'work' && !left && !g.flag('soilDug'))
    s.ties = [{ ...soil, z: g.space.ground(0, soil.x, soil.y) + 0.2 }]
  if (d.size === 'air' || f.aloft) s.aloft = p.aloft
  else if (d.size === 'human') s.pitch = pitchOf(g, p, f)
  if (f.act) {
    const a = f.kind === 'deserter' ? bandAct(s, actOf(f.act, k)) : actOf(f.act, k)
    if (a) s.act = a
  }
  if (!left && f.hurt && g.tick - f.hurt < 45 && !f.form['turned'])
    s.hurt = (g.tick - f.hurt - 1 + k) / rate
  // 転んだ者は、伏せてから起き上がる。
  if (f.form['fallen'] && f.stagger > 0 && f.dead === undefined && d.size === 'human')
    s.rise = clamp(1 - (f.stagger - k) / 38)
  else if (f.stagger > 0) s.stagger = f.stagger / rate
  if (f.dead !== undefined) {
    s.dead = (g.tick - f.dead - 1 + k) / rate
    if (f.fell !== undefined) s.fell = f.fell
  }
  if (f.rise !== undefined) s.rise = f.rise
  if (f.coil) s.coil = f.coil
  // 眼は、光の向きと同じ方を見る。
  if (f.kind === 'eye') {
    const a = f.facing + (f.form['yaw'] ?? 0)
    s.look = { x: f.x + Math.cos(a) * 12, y: f.y + Math.sin(a) * 12, z: f.z + 0.4 }
  } else if (
    f.form['heed'] ||
    answering ||
    ['notice', 'watch', 'stalk', 'chase'].includes(f.mind)
  ) {
    const t = f.seen
    if (t && !f.form['heed']) s.look = { x: t.x, y: t.y, z: t.z + 1.4 }
  }
  return s
}
// 脱走兵の持ち物。座っている間は背に負い、降参した後は何も持たない。
function bandLook(s: Subject, f: Foe, form: Record<string, number>) {
  const arms = bandArms[f.who!]!
  if (f.form['disarmed']) return
  const tool = {
    ...held({ id: arms.right, n: 1, wear: 0.5 })!,
    ...(arms.right === 'crossbow' && { nocked: !f.form['spent'] }),
  }
  const sits = (f.who === 'axeman' || f.who === 'bolter') && f.mind === 'work' && !f.vx && !f.vy
  if (sits) {
    form['sit'] = 1
    s.back = tool
    return
  }
  s.right = tool
  if (arms.left) s.left = held({ id: arms.left, n: 1, wear: 0.5 })
}
// 攻撃の名前を、体の動きの名前に替える。石弓は、引き金を引くまでは構えたままにする。
const moves: Readonly<Record<string, string>> = {
  sword: 'slash',
  lunge: 'heavy',
  axe: 'heavy',
  reap: 'slash',
  spear: 'thrust',
  butt: 'shove',
}
function bandAct(s: Subject, a: Act): Act | undefined {
  if (a.name !== 'bolt') return { ...a, name: moves[a.name] ?? a.name }
  if (a.t >= a.wind) return { ...a, name: 'loose', t: a.t - a.wind, wind: 0 }
  s.guard = true
  return undefined
}
// 旅の途中で変わる姿。
const formOf = (g: Game, f: Folk): Record<string, number> => {
  if (f.id === 'surveyor')
    return { leg: f.leg, lame: f.leg === 1 && !g.flag('surveyorLeg') ? 1 : 0 }
  if (f.id === 'buyer') return { leg: f.leg, cured: g.flag('buyerCured') ? 1 : 0 }
  return f.id === 'monk' ? { leg: f.leg } : {}
}
export function folkSubject(
  g: Game,
  f: Folk,
  p: Place,
  k: number,
  beat: number,
  fade: number,
): Subject {
  const h = g.state.hero,
    d = Math.hypot(h.x - f.x, h.y - f.y)
  const s: Subject = {
    id: `folk/${f.id}`,
    kind: f.id,
    seed: 3,
    x: p.x,
    y: p.y,
    z: p.z,
    facing: p.facing,
    mind: f.vx || f.vy ? 'wander' : 'idle',
    beat,
    fade,
    form: formOf(g, f),
  }
  if (f.routine) s.routine = f.routine
  if (f.act) s.act = actOf(f.act, k)
  if (d < 5) s.look = { x: h.x, y: h.y, z: h.z + 1.5 }
  return s
}
export function elsaSubject(g: Game, e: Passer, p: Place, fade: number): Subject {
  const { hero: h } = g.state
  return {
    id: 'elsa',
    kind: 'elsa',
    seed: 3,
    x: p.x,
    y: p.y,
    z: p.z,
    facing: p.facing,
    mind: e.gone ? 'wander' : 'idle',
    fade,
    form: e.dark ? { dark: 1 } : {},
    // 気づくと顔を上げ、歩き出すまで見ている。
    ...(e.left !== undefined && !e.gone && { look: { x: h.x, y: h.y, z: h.z + 1.5 } }),
  }
}
