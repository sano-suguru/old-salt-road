import type { Pos, Prop } from './model'

// 08J。ふいごの口を基準に、通行検査・損傷・白い予告を同じ帯へ置く。
export const vent = { half: 0.6, offset: 0.5, length: 3, period: 180, warning: 30, burst: 30 }
export function inSteam(p: Pos, b: Pos) {
  return (
    p.floor === b.floor &&
    p.x >= b.x - vent.half &&
    p.x <= b.x + vent.half &&
    p.y >= b.y + vent.offset &&
    p.y <= b.y + vent.offset + vent.length
  )
}
export const heatingTime = 1800
// 固定更新の時計と同じ1/5秒単位で差を取る。30分ちょうどで再操作しても切替前の熱を持ち越さない。
export function intakeTime(b: Prop, time: number) {
  return (Math.round(time * 5) - Math.round((b.ready ?? 0) * 5)) / 5
}
// 取水板を途中で戻しても、切り替え前に石が持っていた熱が瞬時に反転しない。
export function warm(b: Prop, time: number) {
  if (!b.hp) return false
  if (intakeTime(b, time) >= heatingTime) return !!b.open
  return b.stage === undefined ? !b.open : !!b.stage
}
export function blowing(b: Prop, time: number) {
  const hour = (time / 3600) % 24
  return !!b.hp && !!b.open && intakeTime(b, time) >= heatingTime && hour >= 8 && hour < 16
}
