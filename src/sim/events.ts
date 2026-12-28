import type { Pos } from '../world/site.ts'
import type { Game } from './game.ts'

// 決まった場所の出来事。一度だけ起こし、起きたことを保存する。
// 地域の設計が place() で登録し、範囲に入ると順に進む。
export type Beat = { at: number; run: (g: Game, p: Pos) => void }
export type Scene = {
  id: string
  layer: number
  x: number
  y: number
  r: number
  // 建物の中にいる時だけ起こす。壁の外から近づいても始めない。
  indoors?: boolean
  // 起きる条件。
  if?: (g: Game) => boolean
  beats: readonly Beat[]
}
export const scenes = new Map<string, Scene>()
const keyed = new Map<string, Scene>()
export const scene = (s: Scene) => {
  scenes.set(s.id, s)
  keyed.set(`scene/${s.id}`, s)
}
// 地域ごとの常設の仕掛け。毎 tick 呼ぶ。
const runners: ((g: Game) => void)[] = []
export const runner = (f: (g: Game) => void) => runners.push(f)
export function runEvents(g: Game) {
  const { state } = g,
    h = state.hero
  for (const f of runners) f(g)
  // 心臓が止まった後は、死者の出来事を起こさない。
  if (h.dead !== undefined || h.asleep || state.ending === 'stop') return
  for (const [key, s] of keyed) {
    const t = state.flags[key]
    if (t === undefined) {
      if (s.layer !== h.layer || Math.hypot(s.x - h.x, s.y - h.y) > s.r || (s.if && !s.if(g)))
        continue
      if (s.indoors && !g.site.room(h)) continue
      state.flags[key] = 0
      continue
    }
    if (t < 0) continue
    for (const b of s.beats)
      if (Math.round(b.at * 30) === t)
        b.run(g, { layer: s.layer, x: s.x, y: s.y, z: g.space.ground(s.layer, s.x, s.y) })
    const end = Math.max(...s.beats.map((b) => b.at)) * 30 + 1
    state.flags[key] = t > end ? -1 : t + 1
  }
}
