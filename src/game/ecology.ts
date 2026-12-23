// 攻撃判定とアニメーションで予備動作と硬直の秒数、距離、角度を共有する。
export const giantSweep = { windup: 1.2, recovery: 1.6, reach: 2.8, arc: 100, height: 2.3 } as const
// 突進、跳躍、降下の開始と、保存した残り距離の検査で共用する。
export const dashMetres = { 首のない軍馬: 10, 食屍鬼: 4, ワイバーン: 14, ガーゴイル: 8 } as const
export const specialMoves = [
  'charge',
  'leap',
  'dive',
  'gaze',
  'climb',
  'open',
  'shift',
  'bark',
  'warn',
  'sprint',
] as const

type Choice = { id: string; priority: number; distance2: number }
export function precedence(a: Choice, b: Choice, current?: string) {
  return (
    a.priority - b.priority ||
    Number(b.id === current) - Number(a.id === current) ||
    a.distance2 - b.distance2 ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  )
}
export type Timing = {
  tickHz: number
  nearM: number
  nearThinkHz: number
  midM: number
  midThinkHz: number
  sleepM: number
  settleTicks: number
}

type Actor = {
  id: number
  distance: number
  asleep: boolean
  outsideTicks: number
  committed: boolean
  fighting: boolean
  heard: boolean
}

export function schedule(t: Timing, a: Actor, tick: number) {
  const chain = a.distance <= t.midM
  const asleep =
    !a.committed &&
    !a.heard &&
    (a.asleep ? !chain : a.distance > t.sleepM && a.outsideTicks >= t.settleTicks)
  const combat = a.fighting && (chain || a.outsideTicks < t.settleTicks)
  const rate = a.distance <= t.nearM || combat ? t.nearThinkHz : t.midThinkHz
  const due = (tick + a.id) % (t.tickHz / rate) === 0
  return {
    asleep,
    resolve: a.committed,
    newEncounter: !asleep && chain,
    think: !asleep && !a.committed && (a.heard || due),
  }
}

export function wisp(night: boolean, fog: boolean, index: number) {
  return night && fog && index >= 0 && index < 3
}

export function gaze(exposedTicks: number, hiddenTicks: number, wasSlow: boolean, alive: boolean) {
  return alive && ((hiddenTicks === 0 && exposedTicks >= 18) || (wasSlow && hiddenTicks < 30))
}
