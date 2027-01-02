import { dist, type Spot } from '../core/math.ts'
import { middle, rehang } from './doors.ts'
import { roll, type Rng } from '../core/rng.ts'
import type { Cue, CueName } from '../sound/cue.ts'
import { build } from '../world/build.ts'
import { Router } from '../world/route.ts'
import { meets, type Door, type Item, type Pos, type Site } from '../world/site.ts'
import { Space } from '../world/space.ts'
import type { Command } from './input.ts'
import { diceOf, type Foe, type State } from './state.ts'

// 30 Hz で進む世界。描画と音は、確定した state と、その tick に出た cues・news を読むだけにする。
export type News =
  | { kind: 'say'; text: string; stopped?: string }
  | { kind: 'resume'; act: string }
  | { kind: 'hint'; id: string }
  | { kind: 'place'; name: string }
  | { kind: 'note'; id: string }
  | { kind: 'panel'; panel: string; target: string }
  | { kind: 'shake'; force: number; long: number }
  | { kind: 'cut'; long: number }
  | { kind: 'ending' }
  | { kind: 'freeze'; ticks: number }
  | { kind: 'saved' }
export type Lamp = Pos & {
  kind: 'fire' | 'candle' | 'blood' | 'window' | 'sky' | 'torch' | 'lantern' | 'blaze' | 'wisp'
  power: number
  reach: number
  flame: number
  item?: number
  // 持ち主。主人公の灯りなら hero。
  by?: string
}
const cell = 16
export class Game {
  readonly state: State
  readonly site: Site
  readonly space: Space
  readonly router: Router
  cues: Cue[] = []
  news: News[] = []
  // 主人公の近くで動かしている敵。
  active: Foe[] = []
  // 今灯っている灯り。毎 tick、近くの物だけを集め直す。
  lamps: Lamp[] = []
  // 動作の途中で押した持ち物。動作が終わり次第使う。
  later: { command: Command; until: number } | undefined
  // 主人公の見つかりやすさ（0〜1）。
  shown = 0
  readonly doorOf = new Map<string, Door>()
  private readonly entrances = new Map<number, Door[]>()
  private readonly glowAt = new Map<number, number[]>()
  private glowRange?: {
    layer: number
    x0: number
    x1: number
    y0: number
    y1: number
    indices: number[]
  }
  constructor(state: State, site: Site = build(state.seed)) {
    this.state = state
    this.site = site
    this.space = new Space(site)
    this.router = new Router(this.space)
    site.on = (w) => meets(w, (k) => !!state.flags[k])
    for (const id of state.gone) this.space.gone.add(id)
    site.survey.land.levels = { ...state.levels }
    site.survey.land.refill()
    for (const d of site.doors) {
      this.doorOf.set(d.id, d)
      if (d.layer || (d.kind !== 'gate' && d.kind !== 'door')) continue
      // 地上を歩く者が隣の升からも戸を見つけられるよう、中心から 2 m 広げて配置順に入れる。
      const { x, y } = middle(d)
      for (let i = Math.floor((x - 2) / cell); i <= Math.floor((x + 2) / cell); i++)
        for (let j = Math.floor((y - 2) / cell); j <= Math.floor((y + 2) / cell); j++) {
          const k = i * 256 + j,
            list = this.entrances.get(k)
          if (list) list.push(d)
          else this.entrances.set(k, [d])
        }
    }
    site.glows.forEach((g, i) => {
      const k = this.cellKey(g.layer, g.x, g.y),
        l = this.glowAt.get(k)
      if (l) l.push(i)
      else this.glowAt.set(k, [i])
    })
  }
  private cellKey(layer: number, x: number, y: number) {
    return (layer * 256 + Math.floor(x / cell)) * 256 + Math.floor(y / cell)
  }
  entrancesAt(p: Spot): readonly Door[] {
    return this.entrances.get(this.cellKey(0, p.x, p.y)) ?? []
  }
  // 灯りの配置は固定。調べる升が同じ間は候補の並びだけを使い回す。
  glowsNear(p: Pos, r: number): readonly number[] {
    const x0 = Math.floor((p.x - r) / cell),
      x1 = Math.floor((p.x + r) / cell),
      y0 = Math.floor((p.y - r) / cell),
      y1 = Math.floor((p.y + r) / cell),
      last = this.glowRange
    if (
      last &&
      last.layer === p.layer &&
      last.x0 === x0 &&
      last.x1 === x1 &&
      last.y0 === y0 &&
      last.y1 === y1
    )
      return last.indices
    const out: number[] = []
    for (let i = x0; i <= x1; i++)
      for (let j = y0; j <= y1; j++)
        out.push(...(this.glowAt.get((p.layer * 256 + i) * 256 + j) ?? []))
    this.glowRange = { layer: p.layer, x0, x1, y0, y1, indices: out }
    return out
  }
  random(purpose: string): Rng {
    return roll(diceOf(this.state, purpose))
  }
  nextId() {
    return this.state.next++
  }
  get tick() {
    return this.state.tick
  }
  // 音を出す。loud は敵にも聞こえる距離で、0 なら主人公にだけ聞こえる。
  sound(
    name: CueName,
    p: Pos,
    loud: number,
    o: Partial<Omit<Cue, 'name' | 'x' | 'y' | 'z' | 'loud'>> & {
      by?: string
      hush?: boolean
      far?: number
    } = {},
  ) {
    const { by, hush, far, ...rest } = o
    if (loud && !hush)
      this.state.noises.push({ layer: p.layer, x: p.x, y: p.y, z: p.z, loud, by: by ?? '' })
    const { hero } = this.state
    if (p.layer !== hero.layer || dist(p, hero) > Math.max(46, loud * 1.6, far ?? 0)) return
    if ('mind' in p && 'id' in p && typeof p.id === 'string' && (rest.who || by === p.id))
      rest.source = p.id
    this.cues.push({ ...rest, name, x: p.x, y: p.y, z: p.z, loud: Math.max(loud, far ?? 0) || 8 })
  }
  say(text: string, stopped?: string) {
    this.news.push({ kind: 'say', text, ...(stopped && { stopped }) })
  }
  hint(id: string) {
    if (this.state.hints.includes(id)) return
    this.news.push({ kind: 'hint', id })
  }
  flag(name: string) {
    return this.state.flags[name] ?? 0
  }
  // 値が変わると、置いてある物の有無も変わる。
  set(name: string, v = 1) {
    if ((this.state.flags[name] ?? 0) === v) return
    if (v) this.state.flags[name] = v
    else delete this.state.flags[name]
    rehang(this, name)
    this.space.version++
  }
  // 名のある水域の水位を変える。浮かべてある舟も一緒に上下する。
  flood(name: string, level: number) {
    const { land } = this.site.survey
    this.state.levels[name] = land.levels[name] = level
    land.refill()
    for (const v of this.state.vehicles)
      if (v.kind === 'boat')
        v.z = Math.max(this.space.ground(v.layer, v.x, v.y), this.space.water(v.layer, v.x, v.y))
    this.space.version++
  }
  // 一度だけ起こす。
  once(name: string) {
    if (this.state.flags[name]) return false
    this.state.flags[name] = 1
    return true
  }
  item(id: number): Item | undefined {
    return this.site.items[id]
  }
  remove(item: number) {
    if (this.space.gone.has(item)) return
    this.space.gone.add(item)
    this.state.gone.push(item)
    this.space.version++
  }
  foe(id: string | undefined): Foe | undefined {
    return id ? this.state.foes.find((f) => f.id === id) : undefined
  }
}
export const near = (a: Pos, b: Pos, r: number, up = 1.6) =>
  a.layer === b.layer && Math.abs(a.z - b.z) < up && Math.hypot(a.x - b.x, a.y - b.y) < r
export const ahead = (p: Spot, angle: number, d: number) => ({
  x: p.x + Math.cos(angle) * d,
  y: p.y + Math.sin(angle) * d,
})
export const at = (p: Pos): Pos => ({ layer: p.layer, x: p.x, y: p.y, z: p.z })
