import type { Game } from './model'

export const day = 86400
export const dawn = 6 * 3600
export const dusk = 19 * 3600
// 鐘が鳴ってから死者が夜の行動へ移るまで。実時間で十秒。
export const hush = 240
export type Hour = 'day' | 'hush' | 'night'

export function dark(g: Game) {
  const t = g.time % day
  return t < dawn || t >= dusk
}
// 静止は鐘が鳴った日にだけ起こる。鐘を止めた夕方は、前触れなく夜になる。
export function hourOf(g: Game): Hour {
  if (!dark(g)) return 'day'
  return g.tolled !== undefined && g.time >= g.tolled && g.time < g.tolled + hush ? 'hush' : 'night'
}
// 夕方に始まり、翌日の夕方に次へ進む通し番号。
export const nightOf = (time: number) => Math.floor((time - dusk) / day)
