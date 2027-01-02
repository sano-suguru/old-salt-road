import { clamp, wrap } from '../core/math.ts'
import type { Pos } from '../world/site.ts'
import { causeOf, recallProgress } from './cause.ts'
import { itemOf } from './data/items.ts'
import { doorState } from './doors.ts'
import type { Game } from './game.ts'
import { wornBy } from './bag.ts'
import { shed } from './sack.ts'
import { lasting, type Hero, type Wound } from './state.ts'

// 主人公の傷。体力の数値だけでなく、傷の種類が動きと手当てを変える。
export type Blow = {
  harm: number
  how: 'slash' | 'blunt' | 'pierce' | 'bite' | 'grip' | 'burn' | 'crush' | 'fall' | 'cold' | 'drown'
  // 来た向き。
  from?: number
  push?: number
  soft?: boolean
  by: string
  heavy?: boolean
}
const parts: readonly Wound['part'][] = ['arm', 'body', 'leg', 'body', 'arm', 'head']
export function guardOf(h: Hero) {
  const shield = h.left && itemOf(h.left.id).shield
  if (shield && (h.left!.wear ?? 1) > 0)
    return { ward: shield.ward, wear: shield.wear, slot: 'left' as const, arc: 1.25 }
  const arm = h.right && itemOf(h.right.id).weapon
  if (arm && (h.right!.wear ?? 1) > 0)
    return { ward: arm.ward, wear: arm.wear * 2, slot: 'right' as const, arc: 0.8 }
  return undefined
}
export function wound(g: Game, kind: Wound['kind'], part: Wound['part'], grade: number) {
  const { hero } = g.state
  const old = hero.wounds.find((w) => w.kind === kind && w.part === part && !w.dressed)
  if (old) old.grade = clamp(old.grade + grade * 0.7, 0, 1.5)
  else hero.wounds.push({ kind, part, grade, since: g.state.time, rot: 0 })
  g.hint(kind === 'break' ? 'break' : 'bleed')
}
export const bleeding = (h: Hero) =>
  h.wounds.reduce((n, w) => (w.kind === 'break' || w.dressed ? n : n + w.grade), 0)
export const broken = (h: Hero, part: Wound['part']) =>
  h.wounds.find((w) => w.kind === 'break' && w.part === part)
// 血の飛ぶ傷。
const cuts = new Set<Blow['how']>(['slash', 'pierce', 'bite', 'blunt'])
export function harmHero(g: Game, b: Blow): 'blocked' | 'hit' | 'none' {
  const { state } = g,
    h = state.hero
  if (h.dead !== undefined) return 'none'
  const r = g.random('wound')
  // 盾か武器で受ける。
  const front = b.from === undefined ? 9 : Math.abs(wrap(b.from + Math.PI - h.facing))
  const ward =
    h.guard && !h.held && !['burn', 'fall', 'cold', 'drown'].includes(b.how)
      ? guardOf(h)
      : undefined
  let { harm } = b
  if (ward && front < ward.arc) {
    const heavy = b.heavy ? 1.7 : 1
    const cost = harm * 0.85 * heavy * (ward.slot === 'left' ? (h.cls === 'knight' ? 0.7 : 1) : 1.5)
    const kept = h.breath >= cost ? ward.ward : ward.ward * 0.45
    h.breath = Math.max(0, h.breath - cost)
    const tool = h[ward.slot]!
    if (wornBy(tool, ward.wear * (0.6 + harm / 30) * heavy)) {
      g.sound('break', h, 14, { by: 'hero', stuff: 'wood' })
    }
    g.sound('block', h, 15, { by: 'hero', stuff: ward.slot === 'left' ? 'wood' : 'metal' })
    harm *= 1 - kept
    if (b.push) {
      h.vx += Math.cos(b.from!) * b.push * 1.6
      h.vy += Math.sin(b.from!) * b.push * 1.6
    }
    if (h.breath <= 0 && b.heavy) h.stagger = Math.max(h.stagger, 16)
    if (harm < 2) return 'blocked'
  }
  // 着ている物が受け止める。
  if (!['fall', 'cold', 'drown'].includes(b.how)) {
    let left = 1
    for (const s of Object.values(h.wear)) {
      const w = s && itemOf(s.id).wear
      if (!w || (s.wear ?? 1) <= 0) continue
      const good = b.how === 'blunt' || b.how === 'crush' ? 0.6 : b.how === 'burn' ? 0.4 : 1
      left *= 1 - w.guard * good * (0.4 + 0.6 * (s.wear ?? 1))
      wornBy(s, harm * 0.0011)
    }
    harm *= left
  }
  if (h.cls === 'robber') harm *= 1.14
  h.hp -= harm
  h.hurt = state.tick
  h.pain = harm
  if (b.from === undefined) delete h.shoved
  else h.shoved = b.from
  if (harm > 4) h.gore = clamp(h.gore + harm * 0.009)
  if (b.how !== 'cold' && b.how !== 'drown') {
    g.sound('hurt', h, 7, {
      by: 'hero',
      who: h.cls,
      ...(cuts.has(b.how) ? { stuff: 'flesh' } : {}),
    })
    if (['slash', 'pierce', 'bite'].includes(b.how) && harm > 5) {
      const part = parts[r.int(parts.length)]!
      // 傷口から分かることだけを伝える。手当てをするまでは繰り返さない。
      if (b.how === 'bite' && h.hp > 0 && !h.wounds.some((w) => w.kind === 'bite' && !w.dressed))
        g.say('噛まれた')
      wound(g, b.how === 'bite' ? 'bite' : 'cut', part, clamp(harm / 34, 0.15, 1))
    }
    if (
      !b.soft &&
      (b.how === 'crush' || b.how === 'blunt' || b.how === 'fall') &&
      harm > 24 &&
      r() < (harm - 14) / 60
    )
      wound(g, 'break', b.how === 'fall' || r() < 0.5 ? 'leg' : 'arm', 1)
    if (harm > 7) {
      if (h.task && lasting.has(h.task.act))
        g.say(
          g.foe(b.by)?.kind === 'eye'
            ? '眼ににらまれ、手が止まった'
            : h.task.act === 'drive'
              ? '振り下ろす前に手が止まった。続きから打てる'
              : '手が止まった。続きから始められる',
          h.task.act,
        )
      // 逃げ込む動作は、掴まれるまで続ける。
      if (h.task?.act !== 'pass') delete h.task
      delete h.asleep
      if (h.act && h.act.t < h.act.beat[0]) delete h.act
      h.stagger = Math.max(h.stagger, Math.min(26, 5 + harm * 0.45))
      g.news.push({ kind: 'shake', force: Math.min(1, harm / 34), long: 9 })
    }
    if (b.push && b.from !== undefined) {
      h.vx += Math.cos(b.from) * b.push * 3
      h.vy += Math.sin(b.from) * b.push * 3
    }
  }
  if (h.hp <= 0) die(g, b)
  return 'hit'
}
export function die(g: Game, b: { from?: number; by: string; how?: Blow['how'] }) {
  const h = g.state.hero
  if (h.dead !== undefined) return
  h.hp = 0
  recallProgress(g)
  h.dead = g.tick
  h.cause = causeOf(g, b)
  h.fell = b.from ?? h.facing + Math.PI
  delete h.act
  delete h.task
  delete h.held
  delete h.asleep
  h.guard = false
  h.running = false
  shed(g, h)
  g.state.used.deaths++
  g.sound('die', h, 9, { by: 'hero', who: h.cls })
}
// 相手がつかめる高さにいるか。階が違えば届かない。
export const level = (a: Pos, b: Pos, high = 1.7) =>
  a.layer === b.layer && b.z - a.z < high && a.z - b.z < 1.5
export { doorState }
