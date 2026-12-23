import { barrier, nearby } from '../world/space'
import { worldRoll } from '../world/random'
import { dark } from './hours'
import { ticksPerHour } from './sky'
import { distance, notify, type Actor, type Game } from './model'

const biters = new Set(['歩く死者', '這う死者', '走る死者', '食屍鬼', '死んだ猟犬', '人狼'])
export const festerTicks = 12 * ticksPerHour
const knit = 48 * ticksPerHour

function roll(g: Game, purpose: string) {
  return worldRoll(g.seed, {
    version: 8,
    regionId: 'valley',
    placeId: 'player',
    purpose,
    index: g.tick,
  })
}
// 防げなかった一撃が残す傷。同じ瞬間の同じ攻撃は、読み直しても同じ傷になる。
export function injure(g: Game, a: Actor, damage: number, heavy: boolean) {
  const p = g.player
  if (p.hp <= 0) return
  if (biters.has(a.name) && !a.combat?.special && p.bite === undefined && !p.fester) {
    if (roll(g, 'bite') < 0.3) {
      p.bite = 0
      notify(g, '噛まれた。傷を洗わないと膿む', 150)
    }
  }
  if (heavy && damage >= 18 && roll(g, 'bone') < 0.45) fracture(g, roll(g, 'limb') < 0.5)
}
export function fracture(g: Game, leg: boolean) {
  const p = g.player
  const limb = leg ? 'leg' : 'arm'
  if (p[limb]) return
  p[limb] = knit
  if (p.splint === limb) delete p.splint
  notify(g, leg ? '脚の骨が折れた。添え木がいる' : '腕の骨が折れた。添え木がいる', 150)
}
export function advanceWounds(g: Game) {
  const p = g.player
  if (p.bite !== undefined && ++p.bite >= festerTicks) {
    delete p.bite
    p.fester = true
    notify(g, '噛み傷が熱い。膿んでいる', 150)
  }
  // 添え木がなければ、骨がつくまで三倍かかる。
  for (const limb of ['leg', 'arm'] as const) {
    const left = p[limb]
    if (!left || (p.splint !== limb && g.tick % 3 !== 0)) continue
    p[limb] = left - 1
    if (left > 1) continue
    delete p[limb]
    if (p.splint === limb) delete p.splint
    notify(g, limb === 'leg' ? '脚に体重をかけられる' : '腕が上がるようになった')
  }
}

// 灯りの届く場所か。暗闇にいる時間と疲れが、ないものを見せる。
export function lit(g: Game) {
  const p = g.player
  if (p.items.some((s) => s.litUntil && s.litUntil > g.time)) return true
  if (!dark(g) && p.floor === 0) return true
  return nearby(g, p, 6).some(
    (b) =>
      ((b.kind === 'hearth' || b.kind === 'candle') && (b.fuel ?? 0) > g.time
        ? true
        : b.kind === 'torch' && b.hp > 0) &&
      distance(p, b) <= 6 &&
      !barrier(g, p, b, 'sight'),
  )
}
const clamp = (v: number) => Math.max(0, Math.min(100, v))
export function advanceMind(g: Game) {
  if (g.tick % 30 !== 0) return
  const p = g.player
  const second = 30 / ticksPerHour
  const tired = p.tired ?? 0
  p.tired = clamp(tired + (p.rest ? -14 : 4) * second)
  const safe = p.rest > 0 || lit(g)
  const fear = safe ? -90 : 18 + tired * 0.5 + (p.fester ? 14 : 0)
  // 疲れ切っていれば、灯りのそばでも完全には消えない。
  const floor = Math.max(0, tired - 70)
  p.dread = Math.max(floor, clamp((p.dread ?? 0) + fear * second))
}
// 熱と失血で、まわりから見えなくなっていく。
export function narrowed(p: Game['player']) {
  return (p.fester ? 26 : 0) + Math.max(0, 40 - p.hp) * 0.6
}
