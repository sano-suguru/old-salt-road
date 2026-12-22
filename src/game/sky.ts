// 4・10・16・22時の直前、作中5分（実時間12.5秒）。抽選を先読みしない。
export const warningTicks = 375
export const ticksPerHour = (3600 * 30) / 24
export const skyClock = (time: number) => Math.round((time * 30) / 24) + 2 * ticksPerHour
export const interval = 6 * ticksPerHour
export function windPhase(time: number) {
  const left = interval - (skyClock(time) % interval)
  return Math.max(0, 1 - left / warningTicks)
}
export function gust(phase: number) {
  return Math.sin(Math.PI * phase) ** 2 * (0.8 + 0.2 * Math.cos(phase * 10 * Math.PI))
}

const n = (t: number) => Math.floor(t).toString().padStart(2, '0')
export function clock(time: number) {
  return Math.floor(time / 86400) + 1 + '日目　' + n((time / 3600) % 24) + ':' + n((time / 60) % 60)
}
