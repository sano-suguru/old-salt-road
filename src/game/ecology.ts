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

// ターゲット候補の移動、視線、聴覚、攻撃可否は呼び出し側で判定する。
export type Signal = { id: number; priority: number; distance2: number; eligible: boolean }

// 静的な生態表では数値、実際の個体には保存上の文字列IDを使う。
type Choice = { id: number | string; priority: number; distance2: number }
export function precedence(a: Choice, b: Choice, current?: number | string) {
  return (
    a.priority - b.priority ||
    Number(b.id === current) - Number(a.id === current) ||
    a.distance2 - b.distance2 ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  )
}
export function choose(candidates: readonly Signal[], current?: number): number | undefined {
  let best: Signal | undefined
  for (const s of candidates) {
    if (!s.eligible || !Number.isFinite(s.distance2) || s.distance2 < 0) continue
    if (!best || precedence(s, best, current) < 0) best = s
  }
  return best?.id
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

export type Scene = {
  night?: boolean
  fog?: boolean
  visible?: boolean
  heard?: boolean
  grounded?: boolean
  gate?: boolean
  warning?: boolean
  hit?: boolean
  atBank?: boolean
  surface?: boolean
  feed?: boolean
  distance: number
}

export function condition(key: string, s: Scene): boolean {
  switch (key) {
    case 'night':
      return !!s.night && !!s.visible
    case 'barkWithin10m':
      return !!s.heard && s.distance <= 10
    case 'inFeedingArea':
      return !!s.feed && !!s.visible && s.distance <= 6
    case 'visibleAtBank':
      return !!s.visible && !!s.atBank
    case 'landedInsideGate':
    case 'insideGate':
      return !!s.visible && !!s.grounded && !!s.gate && s.distance <= 8
    case 'hitAfterLanding':
      return !!s.hit && !!s.grounded
    case 'audibleLanding':
      return !!s.heard && s.distance <= 12
    case 'chargeWarning':
      return !!s.warning && !!s.heard
    case 'splashWithin8m':
      return !!s.heard && s.distance <= 8
    case 'handAtSurface':
      return !!s.visible && !!s.surface
    default:
      throw Error('Unknown condition ' + key)
  }
}

export function wisp(night: boolean, fog: boolean, index: number) {
  return night && fog && index >= 0 && index < 3
}

export function gaze(exposedTicks: number, hiddenTicks: number, wasSlow: boolean, alive: boolean) {
  return alive && ((hiddenTicks === 0 && exposedTicks >= 18) || (wasSlow && hiddenTicks < 30))
}
