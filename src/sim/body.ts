import { clamp } from '../core/math.ts'
import { dry } from '../world/land.ts'
import { give, has, take, takeAt } from './bag.ts'
import { itemOf } from './data/items.ts'
import { foeOf } from './data/foes.ts'
import { apart } from './lay.ts'
import type { Game } from './game.ts'
import { act } from './hero.ts'
import { bleeding, broken, harmHero } from './hurt.ts'
import { daylight, lightAt } from './lamps.ts'
import { hourOf, isNight, stageOf, type Hero, type Stack } from './state.ts'

// 体の具合。水、食べ物、体温、疲れ、傷、神の血の影響を、時間に応じて進める。
// 眠っている間も同じ式を使い、進む時間だけを変える。
export function tend(g: Game, hours: number) {
  const { state } = g,
    h = state.hero
  if (h.dead !== undefined) return
  const asleep = !!h.asleep,
    effort = h.speed > 3 ? 1.9 : h.speed > 0.5 ? 1.2 : 1
  const stage = stageOf(h.vein)
  h.food = clamp(h.food - hours * (asleep ? 1.6 : 2.7 * effort), 0, 100)
  h.drink = clamp(h.drink - hours * (asleep ? 2 : 3.7 * effort), 0, 100)
  h.tired = clamp(h.tired + hours * (asleep ? -11 : 3.6 * (0.8 + effort * 0.3)), 0, 100)
  // 体温。濡れ、風、寝具、火で変わる。
  const room = g.site.room({ ...h, z: h.z + 0.2 }),
    under = h.layer > 0,
    wild = !room && !under
  const { weather } = state,
    wetting = weather.kind === 'rain' ? 0.9 : weather.kind === 'storm' ? 1.6 : 0
  let warm = 0,
    dryer = 0
  for (const s of Object.values(h.wear)) {
    const w = s && itemOf(s.id).wear
    if (w) {
      warm += w.warm * (0.5 + 0.5 * (s.wear ?? 1))
      dryer += w.dry
    }
  }
  if (wild && wetting) h.wet = clamp(h.wet + hours * wetting * (1 - clamp(dryer, 0, 0.92)))
  const water = g.space.water(h.layer, h.x, h.y)
  if (water !== dry && !h.boat && water > h.z + 0.25)
    h.wet = Math.max(h.wet, clamp((water - h.z) * 0.7))
  let fire = 0
  for (const l of g.lamps) {
    if (
      l.kind === 'blood' ||
      l.kind === 'window' ||
      l.kind === 'sky' ||
      l.kind === 'candle' ||
      l.kind === 'lantern'
    )
      continue
    const d = Math.hypot(l.x - h.x, l.y - h.y)
    if (l.by !== 'hero' && d < 4.5 && Math.abs(l.z - h.z) < 2.5)
      fire = Math.max(fire, (1 - d / 4.5) * l.power)
  }
  h.wet = clamp(h.wet - hours * (0.12 + fire * 1.7 + (wild ? 0.1 * daylight(hourOf(state)) : 0.05)))
  const air =
    (under ? 58 : 38 + 22 * daylight(hourOf(state)) - state.weather.wind * (wild ? 8 : 0)) +
    (room ? 10 : 0)
  const bed = asleep ? 14 : 0
  const goal = clamp(
    air + warm * (1 - h.wet * 0.7) - h.wet * 26 + fire * 46 + bed + (h.speed > 2 ? 8 : 0),
    0,
    100,
  )
  h.warm += (goal - h.warm) * (1 - Math.exp(-hours * 1.5))
  // 傷。
  const bleed = bleeding(h)
  if (bleed > 0) {
    h.hp -= hours * bleed * (asleep ? 14 : 30)
    if (g.tick % 18 === 0 && h.speed > 0.2) mark(g, 'blood', h, 0.05 + bleed * 0.06)
  }
  for (const w of h.wounds) {
    if (w.kind === 'break') continue
    // 血は少しずつ止まるが、手当てをしないと膿む。
    if (!w.dressed) w.grade = Math.max(0.04, w.grade - hours * (w.kind === 'bite' ? 0.06 : 0.12))
    if (w.kind === 'bite')
      w.rot = clamp(w.rot + hours * (w.dressed ? 0.004 : 0.055) * (h.wet > 0.5 ? 1.6 : 1))
    else if (!w.dressed) w.rot = clamp(w.rot + hours * 0.012 * (h.wet > 0.5 ? 1.8 : 1))
    if (w.dressed) w.grade -= hours * 0.05
  }
  for (let i = h.wounds.length - 1; i >= 0; i--) {
    const w = h.wounds[i]!
    if (w.kind === 'break') {
      if (w.dressed) w.grade -= hours * 0.022
      if (w.grade <= 0) h.wounds.splice(i, 1)
    } else if (w.dressed && w.grade <= 0 && w.rot < 0.2) h.wounds.splice(i, 1)
    else if (w.dressed) w.grade = Math.max(w.grade, 0)
  }
  const rot = Math.max(0, ...h.wounds.map((w) => w.rot))
  let drain = 0
  if (rot > 0.45) drain += (rot - 0.45) * 7
  if (h.food < 6) drain += 1.6
  if (h.drink < 6) drain += 3.4
  if (h.warm < 18) drain += (18 - h.warm) * 0.45
  h.hp -= drain * hours
  if (drain === 0 && bleed < 0.1 && h.food > 25 && h.drink > 25)
    h.hp = Math.min(most(h), h.hp + hours * (asleep ? 6.5 : 1.7))
  h.hp = Math.min(h.hp, 100)
  // 心臓が止まった後の神の血は、体を変えない。
  if (state.ending === 'stop') h.vein = h.scar = 0
  // 神の血は時間とともに薄れる。
  h.vein = Math.max(h.scar, h.vein - hours * (asleep ? 0.5 : 0.35))
  // 暗闇と疲れは、いないものを見せる。
  const lit = lightAt(g, h)
  const fright =
    (lit < 0.12 ? 7 : lit < 0.25 ? 2 : -6) +
    (h.tired > 70 ? 5 : 0) +
    stage * 2.2 +
    (isNight(state) ? 1 : -4)
  h.dread = clamp(h.dread + hours * fright * 1.6, 0, 100)
  if (h.hp <= 0) harmHero(g, { harm: 1, how: 'cold', by: bleed > 0.1 ? 'bleed' : 'need' })
  tell(g, h, { rot })
  // 灯りの燃料。
  const l = h.left
  const light = l && itemOf(l.id).light
  if (l && light && l.loaded !== false && (l.wear ?? 1) > 0) {
    l.wear = Math.max(0, (l.wear ?? 1) - hours / light.hours)
    if (wild && wetting && light.held === 'torch')
      l.wear = Math.max(0, l.wear - hours * wetting * 0.08)
    if (l.wear <= 0) {
      g.sound('douse', h, 3, { by: 'hero' })
      if (l.id !== 'lantern') {
        delete h.left
        const next = take(h.bag, l.id)
        if (next) h.left = { ...next, loaded: false }
      }
    }
  }
}
export const most = (h: Hero) => 100 - Math.max(0, ...h.wounds.map((w) => w.rot)) * 40
const step = (v: number, ...at: number[]) => at.filter((a) => v < a).length
// 具合が変わった時だけ、短い言葉で知らせる。続きは体の動きに出る。
function tell(g: Game, h: Hero, o: { rot: number }) {
  const f = g.state.flags
  const level = (name: string, v: number, lines: readonly string[]) => {
    const old = f[`tell/${name}`] ?? 0
    if (v > old && lines[v - 1]) g.say(lines[v - 1]!)
    if (v) f[`tell/${name}`] = v
    else delete f[`tell/${name}`]
  }
  // 絵だけでは区別しにくいので、一度だけ言う。
  const first = (name: string, on: boolean, line: string) => {
    if (on && g.once(`felt/${name}`)) g.say(line)
  }
  first('food', h.food < 32, '腹が減ってきた')
  first('drink', h.drink < 32, '喉が渇いてきた')
  first('warm', h.warm < 36, '体が冷えてきた')
  first('tired', h.tired > 66, '疲れて足が重い')
  level('rot', step(1 - o.rot, 0.75), ['傷が熱を持っている'])
  level('dread', step(100 - h.dread, 30), ['いないはずの足音が聞こえる'])
  level('vein', stageOf(h.vein), [
    '手首の血管が、薄く琥珀色に光っている',
    '自分の鼓動が、地面の鼓動と重なって聞こえる',
    '暗い所が、よく見える。死者がこちらを向く',
    '血管が赤橙に光って消えない。もう元には戻らない',
  ])
  if (h.vein >= 85) h.scar = 85
}
export function mark(
  g: Game,
  kind: 'blood' | 'foe' | 'ember',
  p: { layer: number; x: number; y: number; z: number },
  r: number,
) {
  const { marks } = g.state
  const a = g.random('mark')
  const at = { ...p, x: p.x + (a() - 0.5) * 0.3, y: p.y + (a() - 0.5) * 0.3 }
  apart(g, at, 0, Math.min(0.7, r + 0.1), 1)
  apart(g, at, Math.PI / 2, Math.min(0.7, r + 0.1), 1)
  marks.push({
    kind,
    layer: p.layer,
    x: at.x,
    y: at.y,
    z: p.z,
    r,
    t: g.state.time,
    turn: a() * 6.28,
  })
  if (marks.length > 420) marks.splice(0, marks.length - 420)
}
// 動きの速さに掛かる、体の具合。
export function vigor(h: Hero) {
  let v = 1
  const leg = broken(h, 'leg')
  if (leg) v *= leg.dressed ? 0.72 : 0.45
  if (h.tired > 84) v *= 0.86
  if (h.food < 14) v *= 0.93
  if (h.warm < 24) v *= 0.9
  if (h.hp < 25) v *= 0.88
  return v * (1 - h.stone * 0.85)
}
// 腕の具合。攻撃の重さと速さに使う。
export function grip(h: Hero) {
  let v = 1
  const arm = broken(h, 'arm')
  if (arm) v *= arm.dressed ? 0.75 : 0.5
  if (h.food < 14) v *= 0.88
  if (h.warm < 24) v *= 0.9
  if (h.tired > 84) v *= 0.88
  return v
}
// 食べる、飲む、手当てに使う。
export const spoiled = (g: Game, s: Stack) => {
  const f = itemOf(s.id).food
  return f?.keep && s.made !== undefined ? (g.state.time - s.made) / f.keep : 0
}
export function consume(g: Game, i: number): boolean {
  const h = g.state.hero,
    s = h.bag[i]
  if (!s) return false
  const d = itemOf(s.id)
  if (d.food) {
    const stage = stageOf(h.vein)
    if (d.food.fill > 0 && h.food > 96) return refuse(g, 'これ以上は食べられない')
    if (!d.food.fill && h.drink > 96) return refuse(g, '喉は渇いていない')
    const age = spoiled(g, s)
    takeAt(h.bag, i)
    // 神の血を使うほど、食べ物を受け付けなくなる。
    const good = 1 - stage * 0.16
    const r = g.random('meal')
    h.food = clamp(h.food + d.food.fill * good * (age > 1 ? 0.5 : 1), 0, 100)
    h.drink = clamp(h.drink + (d.food.drink ?? 0), 0, 100)
    if (d.food.warm) h.warm = clamp(h.warm + d.food.warm, 0, 100)
    act(h, d.food.fill ? 'eat' : 'drink')
    g.sound(d.food.fill ? 'chew' : 'pour', h, 2, { by: 'hero' })
    const risk =
      Math.max(d.food.risk ?? 0, age > 1 ? 0.75 : 0) + (d.food.fill && stage > 2 ? 0.25 : 0)
    if (r() < risk) {
      // 腹を壊しただけでは死なない。
      h.hp = Math.max(1, h.hp - 7)
      h.food = clamp(h.food - 16, 0, 100)
      h.drink = clamp(h.drink - 18, 0, 100)
      h.stagger = 24
      g.say(age > 1 ? '腐っていた。胃が裏返る' : '腹が受け付けない')
    }
    return true
  }
  if (d.medicine === 'blood') {
    drinkBlood(g, i)
    return true
  }
  if (d.medicine === 'tonic') {
    takeAt(h.bag, i)
    h.vein = Math.max(h.scar, h.vein - 26)
    h.drink = clamp(h.drink - 12, 0, 100)
    act(h, 'drink')
    g.say('苦い汗が噴き出し、血管の光が薄れる')
    return true
  }
  if (d.medicine === 'herb') {
    takeAt(h.bag, i)
    h.hp = Math.min(most(h), h.hp + 7)
    h.dread = clamp(h.dread - 8, 0, 100)
    act(h, 'eat', { beat: [8, 12, 8] })
    return true
  }
  if (d.medicine) {
    const w = pick(h, d.medicine)
    if (w < 0) return refuse(g, d.medicine === 'splint' ? '折れた所はない' : '手当ての要る傷はない')
    return treat(g, i, w)
  }
  return false
}
function drinkBlood(g: Game, i: number) {
  const h = g.state.hero
  takeAt(h.bag, i)
  act(h, 'drink')
  if (g.state.ending === 'stop') {
    g.say('冷たく、鉄の味しかしない。もう何も起きない')
    return
  }
  h.hp = Math.min(100, h.hp + 58)
  for (const w of h.wounds) {
    if (w.kind === 'break') w.grade -= 0.45
    else {
      w.dressed = true
      w.grade = 0
      w.rot = Math.max(0, w.rot - 0.6)
    }
  }
  h.wounds = h.wounds.filter((w) => w.kind === 'break' && w.grade > 0)
  h.vein = Math.min(100, h.vein + 17)
  g.state.used.blood++
  g.sound('ember', h, 5, { by: 'hero' })
  g.say('傷が熱くなり、塞がっていく')
  g.hint('vein')
}
const pick = (h: Hero, how: string) => {
  if (how === 'splint') return h.wounds.findIndex((w) => w.kind === 'break' && !w.dressed)
  if (how === 'salve') {
    let best = -1
    h.wounds.forEach((w, i) => {
      if (w.kind !== 'break' && w.rot > 0.05 && (best < 0 || w.rot > h.wounds[best]!.rot)) best = i
    })
    return best
  }
  let best = -1
  h.wounds.forEach((w, i) => {
    if (w.kind !== 'break' && !w.dressed && (best < 0 || w.grade > h.wounds[best]!.grade)) best = i
  })
  return best
}
// 傷を選んで手当てする。時間がかかり、終わるまで動けない。
export function treat(g: Game, i: number, at: number): boolean {
  const h = g.state.hero,
    s = h.bag[i],
    w = h.wounds[at]
  const how = s && itemOf(s.id).medicine
  if (!s || !w || !how) return false
  if (how === 'splint' ? w.kind !== 'break' : w.kind === 'break')
    return refuse(g, 'この傷には使えない')
  if (how === 'blood') {
    drinkBlood(g, i)
    return true
  }
  h.task = {
    act: 'treat',
    target: String(at),
    name:
      how === 'splint'
        ? '添え木を当てている'
        : how === 'salve'
          ? '軟膏を塗っている'
          : '包帯を巻いている',
    t: 0,
    need: how === 'splint' ? 150 : 84,
    data: s.id,
  }
  if (s.id === 'bandage') g.news.push({ kind: 'resume', act: 'stanch' })
  return true
}
// これより少ない血は、手で押さえても変わらない。
export const pressed = 0.1
// 包帯がなくても、手で押さえれば流れる血を減らせる。膿むのは防げない。
export function press(g: Game): boolean {
  const h = g.state.hero
  if (bleeding(h) <= pressed) return refuse(g, '押さえるほどの血は出ていない')
  h.task = { act: 'press', target: '', name: '傷を押さえている', t: 0, need: 110 }
  g.news.push({ kind: 'resume', act: 'stanch' })
  return true
}
export function stanch(g: Game) {
  const h = g.state.hero
  for (const w of h.wounds)
    if (w.kind !== 'break' && !w.dressed)
      w.grade = Math.min(w.grade, Math.max(pressed, w.grade * 0.35))
  g.say('血の勢いが弱まった。包帯を巻くまで、傷は膿んでいく')
}
export function treated(g: Game, at: number, id: string) {
  const h = g.state.hero,
    w = h.wounds[at]
  if (!w || !take(h.bag, id)) return
  const how = itemOf(id).medicine
  if (how === 'salve') w.rot = Math.max(0, w.rot - 0.65)
  else {
    w.dressed = true
    // 血を止めて息をつくと、少し持ち直す。
    if (how === 'bandage') h.hp = Math.min(most(h), h.hp + 6)
  }
  g.sound('cloths', h, 2, { by: 'hero' })
  g.say(
    how === 'salve'
      ? '傷の熱が引いていく'
      : how === 'splint'
        ? '折れた所を固定した'
        : bleeding(h) > pressed && !has(h, 'bandage')
          ? '血が止まった。ほかの傷は、手で押さえるしかない'
          : bleeding(h) > 0.05
            ? '血が止まった。ほかの傷からは、まだ流れている'
            : '血が止まった',
  )
}
export const refuse = (g: Game, why: string) => {
  g.sound('deny', g.state.hero, 0)
  g.say(why)
  return false
}
export const sleepHours = (h: Hero) => clamp(Math.ceil(h.tired / 11), 1, 10)
// 夕方から夜の間に、朝まで眠る長さ。昼は、まだ朝を待つ時ではない。
export const tillMorning = (hour: number) =>
  hour >= 16 ? Math.ceil(29.6 - hour) : hour < 5.6 ? Math.ceil(5.6 - hour) : undefined
export const sleepMost = 14
export { foeOf, give, has }
// 浴びた血の匂いは、残りの時間に足されていく。
export function soak({ state: { hero: h, time } }: Game, hours: number) {
  h.soaked = Math.max(h.soaked, time) + hours
  h.gore = Math.min(1, h.gore + 0.22)
}
