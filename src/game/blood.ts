import { inside } from '../world/district'
import { water } from '../world/terrain'
import { distance, pos, type Game, type Pos, type Prop, type Stain } from './model'
import { ticksPerHour } from './sky'

export const stainLimit = 240
export const stainHours = 72
const stride = 1.1
const wet = (g: Game, p: Pos) => !p.floor && !!water(p.x, p.y, g.template)

export function spill(g: Game, s: Omit<Stain, 'tick'>) {
  if (!s.wall && wet(g, s)) return
  const marks = (g.blood ??= [])
  if (marks.length >= stainLimit) marks.shift()
  marks.push({ ...s, tick: g.tick })
}
// 壊れた戸や壁の血は、直しても戻らない。
export function clearStains(g: Game, b: Prop) {
  if (!b.hp && g.blood) g.blood = g.blood.filter((s) => s.wall?.id !== b.id)
}
// 出血したまま歩くと滴が点々と残る。屋外の古い血は雨が流す。
export function advanceBlood(g: Game) {
  const p = g.player
  if (p.bleeding && p.moving) {
    const last = g.blood?.findLast((s) => s.drop)
    if (!last || distance(last, p) >= stride) spill(g, { ...pos(p), angle: p.angle, drop: true })
  }
  if (g.tick % (ticksPerHour / 2) || !g.blood?.length) return
  const rain = g.weather === '雨'
  g.blood = g.blood.filter((s) => {
    const hours = (g.tick - s.tick) / ticksPerHour
    return hours < stainHours && (!rain || hours < 2 || s.floor < 0 || !!inside(g, s))
  })
}
