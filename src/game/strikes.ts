import { isFolk } from './folk'
import { altitude, pitch, rise } from '../world/elevation'
import { body, contact, timber } from './contacts'
import { raiseSledge, strikeStone, recovery } from './masonry'
import { offset, sweepStop } from './sweep'
import { recoveryPoint, shaftSurface } from './pins'
import { changed } from '../world/district'
import { touchdown, traceShot } from './airspace'
import { water } from '../world/terrain'
import { floorMaterial } from '../world/surface'
import design from '../../data/design.json' with { type: 'json' }
import { addProp, barrier, blocked, intercept, move } from '../world/space'
import {
  distance,
  notify,
  occupied,
  pos,
  sound,
  uid,
  type Actor,
  type Game,
  type Player,
  type Pos,
  type Prop,
  type Shot,
  type Stack,
} from './model'
import { description, guardCost, stack } from './catalog'
import { salvage } from './salvage'

export type CombatInput = {
  attack: boolean
  guard: boolean
  push: boolean
  aim: Pos & { z?: number }
  pitch?: number
}
export const angle = (a: Pos, b: Pos) => Math.atan2(b.y - a.y, b.x - a.x)
export const forward = (a: Pos, dir: number, d: number) => ({
  x: a.x + d * Math.cos(dir),
  y: a.y + d * Math.sin(dir),
  floor: a.floor,
})
function inArc(delta: number, arc: number) {
  return Math.cos(delta) >= Math.cos((arc * Math.PI) / 360) - 1e-8
}
export function within(a: Pos, b: Pos, dir: number, arc: number) {
  return inArc(angle(a, b) - dir, arc)
}
export const human = (a: Actor) => ['歩く死者', '元衛兵', '走る死者', '這う死者'].includes(a.name)
// 死んだ時刻から期限を作る。時刻同士の引き算では2時間ちょうどで端数が残る。
export function carrion(a: Actor, time: number) {
  const c = a.combat
  return !a.hp && c?.death !== undefined && !c.eaten && time < c.death + 7200 && human(a)
}
export const living = (a: Actor) => isFolk(a.name)
export const ticks = (seconds: number) => Math.max(1, Math.round(seconds * 30))
const hand = (p: Player) => p.items.find((s) => s.slot === 'hand')
const weapon = (id: string) =>
  design.weapons.find(
    (w) => w.id === (id === 'crudeStaff' ? 'staff' : id === 'crudeKnife' ? 'knife' : id),
  )
type Weapon = (typeof design.weapons)[number]
function wear(s: Stack) {
  if (s.wear > 0) s.wear--
}
function spend(g: Game, amount: number) {
  const p = g.player
  if (p.stamina < amount) {
    notify(g, '持久力が足りない')
    return false
  }
  p.stamina -= amount
  p.regen = 21
  return true
}
export function breakPart(g: Game, d: Prop, damage: number, source: Pos = g.player, point?: Pos) {
  if (d.kind === 'stone' || d.hp <= 0 || (d.open && d.kind === 'door')) return
  // 板を外した窓枠は人の武器では壊れない。死者は体ごと枠を押し抜く。
  const dead = 'home' in source
  if (d.kind === 'window' && !d.reinforced && !dead) return
  timber(g, d, source, point)
  d.hp = Math.max(0, d.hp - damage)
  if (d.kind === 'window' && d.reinforced && d.hp <= 24) {
    d.hp = 24
    d.reinforced = false
    d.barred = false
    changed(g, d)
    sound(g, d, '板が割れる', 22)
    return
  }
  if (d.hp) {
    sound(g, d, d.kind === 'door' ? '戸を叩く' : d.kind === 'window' ? '窓を叩く' : '木を叩く', 9)
    return
  }
  changed(g, d)
  delete d.keyId
  if (d.kind === 'door' || d.kind === 'wall') salvage(g, d, 'plank')
  sound(g, d, d.kind === 'window' ? '窓が破れる' : '板が割れる', 22)
}
// 食事中の目標は動かない死体の位置。接触が途切れたら4秒数え直す。
// 捜索は残し、戻る前に死後2時間を過ぎたら再び食事を始めない。
export function leaveCorpse(a: Actor) {
  if (a.combat?.feast && a.name === '食屍鬼' && a.target && distance(a, a.target) >= 1)
    delete a.combat.feast
}
export function displace(g: Game, a: Player | Actor, dir: number, d: number) {
  const count = Math.ceil(d / 0.1)
  for (let i = 0; i < count; i++) {
    const next = forward(a, dir, d / count)
    // 自分から離れる一歩は占有判定を通る。発光オブジェクトと上空の個体は徒歩と同様に通過できる。
    const p = g.player
    if (
      occupied(g, next, a) ||
      (a !== p && p.hp > 0 && distance(p, next) < 0.55 && distance(p, next) < distance(a, p))
    )
      break
    move(g, a, next.x - a.x, next.y - a.y)
  }
  if ('name' in a) leaveCorpse(a)
}
export function wound(g: Game, a: Actor, damage: number, source: Pos = g.player, shot = false) {
  if (a.hp <= 0) return
  a.hp = Math.max(0, a.hp - Math.ceil(damage))
  a.hit = 6
  const material = body(a)
  const from = angle(a, source)
  const at = material === 'blood' ? a : forward(a, from, 0.31)
  const height = a.name === '兎' || a.name === '這う死者' ? 0.28 : material === 'metal' ? 1.31 : 1
  contact(g, material, at, (a.z ?? 0) + height, material === 'blood' ? from + Math.PI : from)
  const impactSound =
    material === 'metal'
      ? a.hp
        ? '甲冑が鳴る'
        : '甲冑が崩れる'
      : material === 'stone'
        ? '石肌が欠ける'
        : a.hp
          ? '肉を打つ'
          : '倒れる'
  if (!shot) sound(g, a, impactSound, 9)
  if (a.hp) return
  if (a.z && (a.name === 'ワイバーン' || a.name === 'ガーゴイル')) {
    Object.assign(a, touchdown(g, a))
    delete a.target
    delete a.search
  }
  a.diedAt = g.time
  a.z = 0
  a.windup = 0
  a.cooldown = 0
  a.moving = false
  a.combat = { death: g.time }
  if (a.name === '黒騎士' && !a.items.some((s) => s.item === 'poleaxe')) {
    const axe = stack(uid(g), 'poleaxe')
    axe.wear = 12
    a.items.push(axe)
  }
}
export function defend(g: Game, foe: Actor, damage: number, heavy = false) {
  const p = g.player,
    weaponInHand = hand(p)
  const off = p.items.find((s) => s.slot === 'off' && s.wear !== 0)
  const guard = off && description(off.item).guard
  let defended = false
  if (
    p.guard &&
    (guard ||
      (!heavy &&
        weaponInHand &&
        weaponInHand.wear !== 0 &&
        weapon(weaponInHand.item)?.kind === 'melee')) &&
    within(p, foe, p.angle, guard?.arc ?? 80)
  ) {
    const cost = heavy ? 40 : guard ? guardCost(guard, p.job) : 20
    if (spend(g, cost)) {
      defended = true
      contact(g, 'metal', forward(p, angle(p, foe), 0.38), 1.1, angle(p, foe))
      sound(g, p, '攻撃を受ける', 9)
      if (guard && off) {
        wear(off)
        if (!heavy) return true
      }
      damage /= 2
    } else {
      p.stun = 15
      p.guard = false
      notify(g, '防御が崩れた')
    }
  }
  for (const s of p.items) {
    if (s.wear === 0 || !(s.slot === 'armor' || s.slot === 'head')) continue
    damage -= description(s.item).armor ?? 0
    wear(s)
  }
  damage = Math.max(1, Math.ceil(damage))
  p.hp = Math.max(0, p.hp - damage)
  p.hit = 6
  if (!defended && damage >= 15) p.bleeding = true
  if (!defended) contact(g, 'blood', p, 1, angle(foe, p))
  sound(g, p, '負傷', 9)
  return defended
}
// 跳ぶ向きを決めて背を縮めた後は、着地するまで杖でも押し返しでも逸らさない。
export function canPush(a: Actor) {
  return human(a) || (a.name === '食屍鬼' && !a.combat?.special && !a.combat?.dash)
}
// 目の前に押し返せる相手がいるか。背後の相手は、案内で存在を知らせないよう数えない。
export function confronted(g: Game) {
  const p = g.player
  return g.actors.some(
    (a) =>
      a.hp > 0 &&
      canPush(a) &&
      distance(a, p) < 3.6 &&
      within(p, a, p.angle, 120) &&
      !barrier(g, p, a, 'sight'),
  )
}

function impact(g: Game, w: Weapon, a: Actor, source: Pos, scale: number, from = angle(a, source)) {
  const p = g.player,
    d = distance(source, a),
    short = ['spear', 'bill'].includes(w.id) && d <= 0.8 + 1e-10
  let power = short ? 8 : w.damage
  const blunt = short || ['staff', 'club', 'mace', 'hammer', 'sling'].includes(w.id)
  if (w.id === 'hammer' && a.name === '元衛兵') power = 44
  if (!blunt && inArc(from - a.angle, 120)) {
    const reduction = a.name === '元衛兵' ? 0.5 : a.name === '黒騎士' ? 0.75 : 0
    power *= 1 - reduction * (w.id === 'crossbow' ? 0.5 : 1)
  }
  if (
    ['knife', 'sword', 'axe', 'poleaxe', 'greatsword'].includes(w.id) &&
    a.name === 'ガーゴイル' &&
    a.z &&
    (!a.combat?.flight || a.combat.flight.phase === 'perch') &&
    !within(a, source, a.angle, 180)
  )
    power *= 0.5
  if (p.arm) power *= 0.65
  wound(g, a, power * scale, source, w.kind === 'ranged')
  if (!a.hp) return
  // 時刻を進めたり、同じ tick の敵の一撃で加害者が替わったりする前に被害日を決める。
  if (living(a)) {
    a.offended = Math.floor(g.time / 86400)
    return
  }
  const c = (a.combat ??= {})
  c.aggressor = p.id
  if (w.id === 'staff' && canPush(a)) displace(g, a, angle(p, a), 0.35)
  if (!human(a)) return
  // 走る死者の息継ぎは打撃の予備とは別。引き寄せても走り出すまでの予告を残す。
  const winding = a.windup && !c.special
  if (w.id === 'bill' && !short && (c.pullUntil ?? 0) <= g.tick) {
    displace(g, a, angle(a, p), 0.65)
    c.pullUntil = g.tick + 45
    if (winding) {
      a.windup = 0
      a.cooldown = 12
    }
  }
  if (w.id === 'mace' && winding && !a.stun) {
    a.windup = 0
    a.stun = p.job === '修道騎士' ? 24 : 12
    a.cooldown = 0
  }
}
function nearest(origin: Pos, actors: Actor[]) {
  return actors.toSorted(
    (a, b) => distance(origin, a) - distance(origin, b) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  )
}
function wetTarget(g: Game, p: Pos) {
  if (p.floor !== 0) return false
  const tile = water(p.x, p.y, g.template)
  return tile === 'ford' || tile === 'canal' || tile === 'river'
}
function swipe(g: Game, w: Weapon, item: Stack, elapsed: number, duration: number, hits: string[]) {
  const p = g.player,
    arc = w.arcDeg!,
    limit = ['sword', 'poleaxe', 'greatsword'].includes(w.id) ? 2 : 1
  if (item.wear === 0 || hits.length >= limit) return
  const sweep = p.angle + (((elapsed + 0.5) / duration - 0.5) * arc * Math.PI) / 180
  const reach = w.rangeM
  const wide = w.id === 'greatsword' || w.id === 'poleaxe'
  const span = (arc * Math.PI) / (180 * duration),
    start = sweep - span / 2
  const cut = wide ? sweepStop(g, start, span, reach) : undefined
  const candidates = nearest(
    p,
    g.actors.filter(
      (a) =>
        a.hp > 0 &&
        !['マティスの馬', '鬼火'].includes(a.name) &&
        !hits.includes(a.id) &&
        distance(p, a) <= reach &&
        (a.z ?? 0) <= (w.id === 'spear' || w.id === 'bill' ? 2.4 : 1.8) &&
        within(p, a, sweep, arc / duration) &&
        !barrier(g, p, a),
    ),
  )
  for (const a of candidates) {
    if (cut) {
      const delta = offset(p, a, start) - cut.angle
      if (delta > 1e-10 || (Math.abs(delta) <= 1e-10 && cut.d <= distance(p, a))) continue
    }
    impact(g, w, a, p, hits.length ? 0.5 : 1)
    // 命中ごとに消耗する。最後の一回で折れたら、そのtick内も次の相手に届かない。
    wear(item)
    hits.push(a.id)
    if (item.wear === 0 || hits.length >= limit) return
  }
  const tip = forward(p, sweep, reach)
  // 手斧はこのコマの刃の中心を優先する。脇の石組みにかすっても戸に届く。
  // 中心線の間に入る18 cm角の支柱も、扇形の残りで拾う。
  const center = cut ? undefined : barrier(g, p, tip)
  const edge = cut ?? (!center && w.id === 'axe' ? sweepStop(g, start, span, reach) : undefined)
  const wall = center ?? edge?.wall
  if (
    !wall &&
    (w.id === 'staff' || w.id === 'club') &&
    elapsed === Math.floor(duration / 2) &&
    wetTarget(g, tip)
  )
    sound(g, tip, '棒で水を打つ', 8)
  if (!wall) return
  if (
    !hits.length &&
    (w.id === 'axe' || w.id === 'poleaxe') &&
    (['door', 'wall', 'post'].includes(wall.kind) || (wall.kind === 'window' && wall.reinforced))
  ) {
    const bonus = p.job === '工兵' && (wall.kind === 'door' || wall.kind === 'wall')
    breakPart(
      g,
      wall,
      w.id === 'poleaxe' ? 18 : bonus ? 15 : 10,
      p,
      edge
        ? forward(p, start + edge.angle, edge.d)
        : forward(p, sweep, reach * intercept(p, tip, wall)),
    )
    wear(item)
    hits.push(wall.id)
  }
  if (wide) while (hits.length < limit) hits.push(wall.id)
}
function consume(p: Player, item: Stack) {
  if (--item.count === 0) p.items.splice(p.items.indexOf(item), 1)
}
export type Resolution = (game: Game) => void
function ranged(
  g: Game,
  input: CombatInput,
  item: Stack,
  w: Weapon,
  drawn?: number,
  pending?: Resolution[],
) {
  const p = g.player,
    c = (p.combat ??= {})
  const ammo = p.items.find((s) => s.item === w.ammo)
  if (w.id === 'crossbow' && !item.loaded) {
    if (!ammo || p.running || p.hit) {
      p.guard = false
      c.aim = 0
      if (input.attack) notify(g, !ammo ? '太矢がない' : '装填できない')
      return
    }
    if ((c.aim ?? 0) >= ticks(w.reloadS!)) {
      // 弾はこの tick の打撃・崩落まで受け終えてから袋から移す。
      const reload = () => {
        c.aim = 0
        if (p.hit || p.hp <= 0) {
          p.guard = false
          return
        }
        consume(p, ammo)
        item.loaded = true
        notify(g, '太矢を装填した')
      }
      if (pending) pending.push(reload)
      else reload()
    } else if (input.attack) notify(g, '右ボタンで装填中')
    return
  }
  if (drawn !== undefined) p.angle = drawn
  else {
    const stable = ticks(
      w.aimS! - (p.job === '弓兵' && ['bow', 'longbow'].includes(w.id) ? 0.25 : 0),
    )
    p.angle += (Math.sin(g.tick * 0.31) * Math.max(0, 1 - (c.aim ?? 0) / stable) * Math.PI) / 45
  }
  if (!input.attack) return
  if (!ammo && !item.loaded) {
    notify(g, '弾がない')
    return
  }
  if (!spend(g, w.stamina)) return
  const elevation = input.pitch ?? pitch(g, p, input.aim)
  const shot: Shot = {
    ...pos(p),
    item: w.id,
    dx: Math.cos(p.angle) * Math.cos(elevation),
    dy: Math.sin(p.angle) * Math.cos(elevation),
    dz: Math.sin(elevation),
    z: 1,
    range:
      w.id === 'sling' && input.aim.z === undefined && wetTarget(g, input.aim)
        ? Math.min(
            w.rangeM,
            Math.max(0.1, Math.hypot(distance(p, input.aim), rise(g, p, input.aim))),
          )
        : w.rangeM,
  }
  wear(item)
  if (w.id === 'javelin') {
    p.items.splice(p.items.indexOf(item), 1)
    delete item.slot
    shot.cargo = item
  } else if (w.id === 'crossbow') item.loaded = false
  else if (ammo) consume(p, ammo)
  c.aim = 0
  p.cooldown = w.id === 'crossbow' ? 1 : ticks(w.reloadS!)
  p.guard = false
  g.shots.push(shot)
  sound(g, p, w.id === 'sling' ? '投石' : '放つ', w.noiseM![0]!)
}
export function strike(g: Game, input: CombatInput, pending?: Resolution[]): void {
  const p = g.player,
    c = (p.combat ??= {}),
    item = hand(p),
    w = item && weapon(item.item)
  // 構えていた同じ武器を放すときは、照準線を出した向きで揺れを止める。
  // 右と左を同じtickに押したときだけ、構え始めの揺れで撃つ。
  const drawn = input.attack && p.guard && c.draw === item?.id && c.aim ? p.angle : undefined
  p.guard = false
  if (p.snare) p.snare--
  if (p.stun) {
    p.stun--
    p.windup = 0
    c.aim = 0
    delete c.swing
    return
  }
  // 振りかぶりの途中で持ち替えたら、戻り時間だけを残す。
  if (c.swing && (p.ride || c.swing.id !== item?.id)) delete c.swing
  if (!c.swing && p.windup) p.windup = 0
  if (p.cooldown) {
    const advance =
      !p.slow || !c.swing || Math.floor(g.tick * 0.65) !== Math.floor((g.tick - 1) * 0.65)
    if (!advance) return
    p.cooldown--
    if (p.windup) p.windup--
    const s = c.swing
    if (
      s &&
      p.windup === 0 &&
      p.cooldown === recovery &&
      s.elapsed === 0 &&
      !p.ride &&
      item?.item === 'sledge' &&
      item.id === s.id
    ) {
      s.elapsed++
      strikeStone(g)
    }
    if (s && p.windup === 0 && item && item.id === s.id && w && s.elapsed < s.duration) {
      swipe(g, w, item, s.elapsed++, s.duration, s.hits)
    }
    if (p.cooldown) return
    delete c.swing
  }
  p.angle = angle(p, input.aim)
  if (p.ride) {
    c.aim = 0
    return
  }
  if (!input.guard || c.draw !== item?.id) c.aim = 0
  if (input.push) {
    c.aim = 0
    if (!spend(g, 24)) return
    const target = nearest(
      p,
      g.actors.filter(
        (a) =>
          a.hp > 0 &&
          canPush(a) &&
          distance(p, a) <= 1.2 &&
          within(p, a, p.angle, 120) &&
          !barrier(g, p, a),
      ),
    )[0]
    if (target) displace(g, target, angle(p, target), 0.8)
    p.cooldown = 12
    sound(g, p, '押し返す', 9)
    return
  }
  if (item && item.wear === 0) {
    if (input.attack) notify(g, '武器が壊れている')
    p.guard = input.guard
    return
  }
  if (item && w?.kind === 'ranged') {
    if (!input.guard) {
      if (input.attack) notify(g, '右ボタンで構える')
      return
    }
    c.draw = item.id
    c.aim = (c.aim ?? 0) + 1
    p.guard = true
    ranged(g, input, item, w, drawn, pending)
    return
  }
  if (!input.attack) {
    p.guard = input.guard
    return
  }
  if (item?.item === 'sledge') {
    raiseSledge(g)
    return
  }
  if (!w || !item) {
    notify(g, '武器がない。押し返すには Space')
    return
  }
  if (!spend(g, w.stamina)) return
  const phases = w.phasesS!.map(ticks)
  p.windup = phases[0]!
  p.cooldown = p.windup + phases[1]! + phases[2]!
  c.swing = { id: item.id, duration: phases[1]!, elapsed: 0, hits: [] }
  sound(g, p, '振りかぶる', 9)
}
function flight(g: Game, shot: Shot) {
  const w = weapon(shot.item)!
  const length = Math.min(w.speedMps! / 30, shot.range)
  const end = { x: shot.x + length * shot.dx, y: shot.y + length * shot.dy, floor: shot.floor }
  // 保存する高さは足元から、飛行中の方角は発射時の三次元方向。
  const startZ = shot.z ?? 1
  const level = altitude(g, shot)
  const {
    kind: wall,
    t: fraction,
    face,
  } = traceShot(g, shot, end, startZ, startZ + (shot.dz ?? 0) * length + (level - altitude(g, end)))
  let t = Math.min(1, fraction) * length
  let target: Actor | undefined
  for (const a of g.actors) {
    if (a.floor !== shot.floor || !a.hp || ['マティスの馬', '鬼火'].includes(a.name)) continue
    const x = a.x - shot.x,
      y = a.y - shot.y
    if (Math.abs(x) > length + 1 || Math.abs(y) > length + 1) continue
    const z = (a.z ?? 0) + 1 - startZ + (altitude(g, a) - level)
    const v = x * shot.dx + y * shot.dy + z * (shot.dz ?? 0)
    const radius = a.name === 'ワイバーン' ? 1 : a.name === 'ガーゴイル' ? 0.5 : 0.35
    const h2 = radius ** 2 - x * x - y * y - z * z + v * v
    if (h2 < 0 || v + Math.sqrt(h2) < 0) continue
    const touch = Math.max(0, v - Math.sqrt(h2))
    if (touch < t || (touch === t && ((!wall && !target) || (target && a.id < target.id)))) {
      t = touch
      target = a
    }
  }
  shot.x += t * shot.dx
  shot.y += t * shot.dy
  shot.z = startZ + t * (shot.dz ?? 0) + (level - altitude(g, shot))
  shot.range = Math.max(0, shot.range - t)
  if (shot.x < 0 || shot.x >= 3072 || shot.y < 0 || shot.y >= 2048) {
    shot.range = 0
    shot.x = Math.max(0, Math.min(3072 - 0.001, shot.x))
    shot.y = Math.max(0, Math.min(2048 - 0.001, shot.y))
  }
  if (shot.range > 1e-8 && !wall && !target) return true
  const material =
    !wall || target
      ? undefined
      : wall === 'floor'
        ? floorMaterial(g, shot)
        : shaftSurface(wall)
          ? 'wood'
          : 'stone'
  const splash = !target && (!material || material === 'earth') && wetTarget(g, shot)
  const heading = Math.atan2(shot.dy, shot.dx)
  // 肩をかすめても飛来方向で鎧の正面を判定する。火花や回収品には接触点を残す。
  if (target) impact(g, w, target, shot, 1, heading + Math.PI)
  let noise = splash && w.id === 'sling' ? '石の着水音' : w.id === 'sling' ? '石が砕ける' : '着弾'
  if (target && body(target) === 'blood') noise = target.hp ? '肉を打つ' : '倒れる'
  if (material === 'earth' && !splash && w.id !== 'sling') noise = '土への着弾'
  else if (material === 'wood' || material === 'stone') {
    noise = material === 'wood' ? '木への着弾' : '石への着弾'
    contact(g, material, shot, shot.z, heading + Math.PI)
  } else if (target && body(target) === 'metal') noise = target.hp ? '鉄への着弾' : '甲冑が崩れる'
  else if (target && body(target) === 'stone') noise = '石への着弾'
  sound(g, shot, noise, w.noiseM![1]!)
  const impactPoint = recoveryPoint(shot, wall && wall !== 'floor' && !target ? heading : undefined)
  function drop(at: Pos, item: Stack, name: string) {
    const embedded = face && !target && at === impactPoint && shaftSurface(face.kind)
    const height = embedded ? Math.min(5, Math.max(0.1, shot.z ?? 1)) : 0.13
    addProp(g, {
      ...pos(at),
      id: uid(g),
      kind: 'bag',
      name,
      w: 0.25,
      h: 0.25,
      hp: 1,
      items: [item],
      angle: heading,
      shaft: height,
      ...(embedded
        ? {
            pin: {
              face: face.id,
              item: item.id,
              u: shot.x - face.x,
              v: shot.y - face.y,
              pitch: Math.atan2(shot.dz ?? 0, Math.hypot(shot.dx, shot.dy)),
            },
          }
        : {}),
    })
  }
  // 深い水に落ちた回収物だけを射線上の最後の足場に戻す。
  // 発射後に動いた射手の位置を使わず、飛行中の保存にも残る射程と方向から逆算。
  function bank(point: Pos) {
    if (point.floor !== 0) return point
    const tile = water(point.x, point.y, g.template)
    if (tile !== 'river' && tile !== 'canal') return point
    const travel = Math.max(0, w.rangeM - shot.range)
    const q = pos(shot)
    for (let i = 0; i <= Math.ceil(travel * 10); i++) {
      const d = Math.min(i / 10, travel)
      q.x = shot.x - shot.dx * d
      q.y = shot.y - shot.dy * d
      if (!blocked(g, q)) return q
    }
    return touchdown(g, q)
  }
  if (shot.cargo) {
    const point = target ? (target.z ? touchdown(g, target) : pos(target)) : impactPoint
    drop(bank(point), shot.cargo, '投槍')
  } else if (!target && w.id !== 'sling' && material !== 'stone')
    drop(bank(impactPoint), stack(uid(g), w.ammo!), w.ammo === 'arrow' ? '矢' : '太矢')
  return false
}
export function projectiles(g: Game) {
  if (g.shots.length) g.shots = g.shots.filter((s) => flight(g, s))
}
