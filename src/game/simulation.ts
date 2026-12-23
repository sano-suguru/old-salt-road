import { drag, tread as snap } from './going'
import { traceStep } from '../world/footpath'
import { inWay, inReach } from './clearance'
import { standing } from './roofline'
import { pitch, rise } from '../world/elevation'
import { tread } from './tread'
import { extinguish } from './contacts'
import { isPatch } from '../world/masonry'
import { canLeave, nearestDeathBag } from './refuge'
import { changed, exitFrom } from '../world/district'
import { meter } from '../../e2e/meter'
import { defaultQuick } from './catalog'
import { discover } from '../world/travel'
import {
  distance,
  partName,
  pos,
  sound,
  notify,
  occupied,
  remains,
  uid,
  type Game,
  type Job,
  type Land,
  type Player,
  type Pos,
  type Prop,
} from './model'
import { advanceItems, cancelWork, kit, mass, isBulky } from './items'
import { fight } from './combat'
import { advanceLife, replacement } from './life'
import { drive, wreck } from './transport'
import { cartInWay, addProp, blocked, clearBag, gap, move, nearby } from '../world/space'
import { water } from '../world/terrain'
import { generatorVersion } from '../world/version'
import { collapse, fallingOn } from './build'
import { isThreat } from './village'
import { advanceHinges, peek, swing, swinging } from './hinges'

function player(job: Job, at: Pos, again = false): Player {
  return {
    ...pos(at),
    id: 'player',
    job,
    items: kit(job, again),
    angle: Math.PI,
    hp: 100,
    stamina: 100,
    regen: 0,
    water: 65,
    food: 60,
    wet: 0,
    cold: 0,
    bleeding: false,
    crouch: false,
    rest: 0,
  }
}
// 日没の鐘まで、村の家を調べる時間が五分ある。
export const arrival = 17 * 3600
export function start(land: Land, seed: number, job: Job): Game {
  const g: Game = {
    ...land,
    // 村のない小地図も、新規の記録では水系の既定値を明記する。
    template: land.template ?? 0,
    seed,
    schemaVersion: 1,
    generatorVersion,
    tick: 0,
    serial: 0,
    time: arrival,
    weather: '晴れ',
    player: player(job, land.spawn),
    noises: [],
    shots: [],
    visited: [pos(land.spawn)],
    marks: [],
    quick: [...defaultQuick],
    notice: '',
    until: 0,
  }
  discover(g)
  return g
}
// 倒れた弔い人も、見送る者がいなければ後の夜に歩き出す。
function fall(g: Game, at: Pos) {
  const p = g.player
  g.actors.push({
    id: uid(g),
    name: '弔い人',
    was: p.job,
    ...pos(at),
    home: pos(at),
    hp: 0,
    angle: p.angle,
    diedAt: g.time,
    items: [],
  })
}
function die(g: Game) {
  // 手仕事を進めた後にも出血・寒さで倒れ得る。再出発へ予約を持ち越さない。
  cancelWork(g)
  const p = g.player
  p.hp = 0
  const at = p.ride ? wreck(g) : pos(p)
  // 空荷でも先に舟は曳き戻す。回収できない空袋で三つの枠を奪わない。
  fall(g, at)
  if (!p.items.length) return
  const bag: Prop = {
    ...at,
    kind: 'bag',
    id: uid(g),
    hp: 1,
    name: '死亡袋',
    w: 0.5,
    h: 0.5,
    items: p.items,
  }
  for (const s of p.items) {
    extinguish(g, s)
    delete s.slot
  }
  p.items = []
  addProp(g, bag)
  const bags = g.props.filter((b) => b.kind === 'bag' && b.name === '死亡袋' && b.hp > 0)
  for (const b of bags) if (!b.items.length) clearBag(g, b)
  const kept = bags.filter((b) => b.hp > 0)
  if (kept.length > 3) {
    const old = kept.shift()!
    const nearest = nearestDeathBag(g, old, kept)
    nearest.items.push(...old.items)
    old.items = []
    clearBag(g, old)
  }
}
export function respawn(g: Game, job: Job) {
  if (g.player.hp > 0) return
  const bed = g.props.find((b) => b.id === g.player.bed && b.kind === 'bed')
  const safe = (p: Pos) =>
    !blocked(g, p) &&
    !occupied(g, p) &&
    !fallingOn(g, p) &&
    !g.actors.some((a) => isThreat(a) && distance(a, p) <= 12) &&
    canLeave(g, p)
  // 破損後も、新しい寝具を指定するまで帰還先の印を残す。
  let at: Pos | undefined = bed && bed.hp > 0 && safe(bed) ? bed : undefined
  for (let r = 0; !at && r <= 120; r += 2)
    for (let i = 0; i < (r ? 16 : 1); i++) {
      const p = {
        x: g.spawn.x + Math.cos((i * Math.PI) / 8) * r,
        y: g.spawn.y + Math.sin((i * Math.PI) / 8) * r,
        floor: 0,
      }
      if (safe(p)) {
        at = p
        break
      }
    }
  if (!at) {
    notify(g, '安全な帰還先が見つからない')
    return
  }
  // 同じ tick に次の旅人が鐘を鳴らせる。既にあった分だけ区別して、
  // 敵の聞き取りや地面に残る水しぶきのための履歴は消さない。
  for (const n of g.noises) n.prior = true
  g.player = player(job, at, true)
  traceStep(g.visited, at)
  if (bed) g.player.bed = bed.id
  for (const s of g.player.items) s.id = uid(g)
  notify(
    g,
    bed && !bed.hp ? '帰還先の寝具が壊れた。粗衣と空の肩袋で再出発' : '粗衣と空の肩袋で再出発',
  )
}

export type Controls = {
  x: number
  y: number
  run: boolean
  attack: boolean
  wake?: boolean
  peek?: boolean
  push: boolean
  guard: boolean
  aim: Pos & { z?: number }
}
function walk(g: Game, input: Controls) {
  const p = g.player,
    weight = mass(p.items)
  const length = Math.hypot(input.x, input.y)
  const canMove = length > 0 && !p.snare && !p.stun
  const dx = canMove ? input.x / length : 0,
    dy = canMove ? input.y / length : 0
  const before = pos(p)
  const run =
    canMove &&
    input.run &&
    !input.attack &&
    // 空の弩は右を押したまま走り出せる。装填済みの狙いと盾は従来通り構えを優先。
    (!input.guard ||
      p.items.some(
        (s) => s.slot === 'hand' && s.item === 'crossbow' && !s.loaded && s.wear !== 0,
      )) &&
    !p.cooldown &&
    !p.windup &&
    !p.crouch &&
    !p.ride &&
    p.stamina >= 0.5 &&
    weight <= 20000 &&
    !p.leg &&
    !isBulky(p.items)
  if (p.ride) drive(g, dx, dy, input.push)
  else if (canMove) {
    const speed =
      ((run ? 4.3 : (p.crouch ? 1.2 : 2.2) * (p.slow ? 0.65 : 1) * (p.leg ? 0.6 : 1)) * drag(g)) /
      30
    move(g, p, dx * speed, dy * speed)
    if (occupied(g, p, before)) Object.assign(p, before)
  }
  p.moving = distance(p, before) > 0
  // 壁や人に止められた tick は、渇きと弩の装填も足音・持久力と同じ判定にする。
  p.running = run && p.moving
  if (p.running) {
    p.stamina = Math.max(0, p.stamina - (weight > 12000 ? 15 : 10) / 30)
    p.regen = 21
  } else if (p.regen > 0) p.regen--
  else p.stamina = Math.min(100, p.stamina + (14 / 30) * (p.water <= 20 || p.cold > 0 ? 0.75 : 1))
  if (p.moving && !p.ride && g.tick % (p.crouch ? 17 : p.running ? 8 : 13) === 0) {
    const r =
      (p.crouch ? 1 : p.running ? 10 : 4) +
      (p.items.some((s) => s.item === 'mail' && s.slot === 'armor' && s.wear !== 0) ? 2 : 0)
    const wet = p.floor === 0 && water(p.x, p.y, g.template, g.generatorVersion) === 'ford'
    if (wet) p.wet = Math.min(100, p.wet + 1)
    const noise = sound(g, p, wet ? '水音' : '足音', r)
    if (!wet) tread(g, noise, before)
    if (!p.floor) snap(g)
  }
  return before
}
function terrainDamage(g: Game) {
  if (import.meta.env.MODE === 'measure') meter.fight.push(performance.now() - meter.cpu)
  collapse(g)
}
export function step(g: Game, input: Controls) {
  const p = g.player
  if (p.hp <= 0) return
  ++g.tick
  while (g.noises[0] && g.noises[0].tick < g.tick - 30) g.noises.shift()
  // 放すtickで歩いても仰角は直前の照準のまま。弾の出発点は移動後の手元。
  const combat = p.ride
    ? { ...input, attack: false, push: false, guard: false }
    : input.attack && input.guard && p.guard && (input.aim.z || rise(g, p, input.aim) !== 0)
      ? { ...input, pitch: pitch(g, p, input.aim) }
      : input
  const before = walk(g, input)
  peek(g, !!input.peek)
  advanceHinges(g)
  if (import.meta.env.MODE === 'measure') meter.cpu = performance.now()
  fight(g, combat, terrainDamage)
  const interrupted = !!(
    p.moving ||
    p.hit ||
    p.hp <= 0 ||
    input.attack ||
    input.push ||
    input.guard
  )
  // 処理の完了判定には、この tick の終了時点での期限と稼働時間を使う。
  const previous = g.time
  const end = (Math.round(previous * 5) + 4) / 5
  advanceItems(g, interrupted, end)
  g.time = end
  // 寝台の端で壁に押しつける入力でも身を起こせる。作業の中断条件とは分ける。
  advanceLife(g, !!p.running, interrupted || !!input.wake || !!input.x || !!input.y)
  if (p.hp <= 0) die(g)
  if (g.tick % 15 === 0 && (p.moving || g.tick % 60 === 0)) discover(g)
  if (before.x !== p.x || before.y !== p.y || before.floor !== p.floor)
    traceStep(g.visited, p, before)
  for (const a of g.actors) {
    if (a.hp > 0) continue
    a.diedAt ??= g.time
    if (a.name === '兎' || remains(g, a)) continue
    // 所持品が空でも、死体を削除するときに休止中の食屍鬼が持つ参照を解除する。
    if (remains(g, a, previous)) {
      for (const b of g.actors) {
        if (b.name !== '食屍鬼' || b.combat?.snack !== a.id) continue
        delete b.combat.snack
        if (!b.combat.quarry && !b.windup && b.target && distance(b.target, a) < 0.01) {
          delete b.search
          delete b.target
          delete b.combat.waypoint
          delete b.combat.replan
        }
      }
    }
    if (!a.items.length) continue
    addProp(g, {
      ...pos(a),
      id: uid(g),
      hp: 1,
      kind: 'bag',
      name: '古い包み',
      items: a.items,
      w: 0.4,
      h: 0.4,
    })
    a.items = []
  }
}
export function hasKey(g: Game, id: string) {
  return g.player.items.some((s) => s.item === 'key' && s.id === id)
}
export function latchHint(b: Prop) {
  if (b.reinforced) return '補強板あり'
  if (b.name === '搬入口の板戸') return '地下に横木'
  if (b.name === '酒場の戸') return '酒場側に横木'
  if (b.name === '城門') return '内側に閂'
  if (b.name === '仕切り戸' || b.name === '炉の裏戸') return '向こう側に横木'
  return '内側に横木'
}
export function door(g: Game, b: Prop) {
  if (b.hp <= 0 || gap(g.player, b) > 1.5) return
  if (b.keyId) {
    if (!hasKey(g, b.keyId)) {
      notify(g, partName(b) + 'には合う鍵がいる')
      return
    }
    delete b.keyId
    delete b.barred
    sound(g, b, '鍵を回す', 2)
  }
  if (b.barred) {
    if (b.reinforced) notify(g, '内側から補強板を外す必要がある')
    else if (b.name === '搬入口の板戸') notify(g, '地下の階段脇に横木がある')
    else notify(g, latchHint(b) + 'がある')
    return
  }
  if (b.open && inWay(g, b, 0.3)) {
    notify(g, '戸口に誰かいる')
    return
  }
  if (b.open && cartInWay(g, b)) {
    notify(g, '戸口に荷車がある')
    return
  }
  if (!b.open) {
    if (!swinging(g, b)) swing(g, b, !!g.player.running)
    return
  }
  b.open = false
  changed(g, b)
  sound(g, b, '戸を閉める', 6)
}
export function stairs(g: Game, b: Prop) {
  if (!b.to || b.barred || g.player.ride) {
    notify(g, b.barred ? '内側から横木を外す必要がある' : '荷を降ろす場所がない')
    return
  }
  const exit = exitFrom(g, b)
  if ((!exit && g.generatorVersion >= 2) || (exit && !exit.hp)) {
    notify(g, '先の踊り場が見つからない')
    return
  }
  for (let r = 0; r < 1.6; r += 0.5)
    for (let j = 0; j < 8; j++) {
      const at = {
        ...b.to,
        x: b.to.x + r * Math.cos((j * Math.PI) / 4),
        y: b.to.y + r * Math.sin((j * Math.PI) / 4),
      }
      if (blocked(g, at) || g.actors.some((a) => inReach(a, standing) && distance(a, at) < 0.6))
        continue
      // 踊り場が確定してから旧階の振りと構えを解く。
      // 消費済みの持久力、戻り時間、既に飛んでいる弾はそのまま。
      Object.assign(g.player, at, { guard: false, windup: 0 })
      const combat = g.player.combat
      if (combat) {
        delete combat.swing
        delete combat.draw
        combat.aim = 0
      }
      traceStep(g.visited, at)
      const hatch =
        (b.id === 'D-yard-return' || b.id === 'D-yard') &&
        g.props.find((p) => p.name === '搬入口の板戸' && p.hp > 0 && p.barred)
      const passage = b.name + (b.name.endsWith('地上へ') ? '出た' : 'を通った')
      notify(
        g,
        hatch
          ? hatch.reinforced
            ? '地上の板戸に補強板が打ち付けてある'
            : '板戸は地下の階段脇で横木を抜くと開く'
          : passage,
      )
      return
    }
  notify(g, '踊り場が塞がっている')
}
export function waterEdge(g: Game) {
  const p = g.player
  if (p.floor !== 0) return false
  for (let i = 0; i < 12; i++) {
    const t = water(
      p.x + Math.cos((i * Math.PI) / 6),
      p.y + Math.sin((i * Math.PI) / 6),
      g.template,
      g.generatorVersion,
    )
    if (t && t !== 'bridge') return true
  }
  return false
}
export function targets(g: Game) {
  const p = g.player
  return nearby(g, p, 1.5)
    .filter((b) =>
      b.kind === 'stone'
        ? isPatch(b) || b.name === '石壁'
        : (b.hp > 0 ||
            b.kind === 'boat' ||
            b.kind === 'cart' ||
            b.kind === 'door' ||
            b.kind === 'wall' ||
            b.kind === 'post') &&
          !['floor', 'roof', 'tree', 'torch', 'grave'].includes(b.kind) &&
          !(b.kind === 'bag' && !b.items.length) &&
          !replacement(g, b),
    )
    .toSorted((a, b) => gap(p, a) - gap(p, b))
}
