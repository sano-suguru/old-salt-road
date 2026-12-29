// oxlint-disable no-unsafe-type-assertion -- 使う機能だけを持つ地形を、本物の型として渡す。
import type { Cue } from '../src/sound/cue.ts'
import { check } from '../src/save/check.ts'
import { stackOf } from '../src/sim/bag.ts'
import { spawn } from '../src/sim/foes/spawn.ts'
import { Game, type News } from '../src/sim/game.ts'
import { still, type Command, type Input } from '../src/sim/input.ts'
import {
  newState,
  nightOf,
  type ClassId,
  type Hero,
  type Foe,
  type Stack,
  type State,
} from '../src/sim/state.ts'
import { begin, step } from '../src/sim/step.ts'
import { dry, type Land } from '../src/world/land.ts'
import { Site, type Box, type Deck } from '../src/world/site.ts'
import { soil, type Soil } from '../src/world/soil.ts'
import { villageSite } from './village.ts'

// 何もない平地に、確かめたい物だけを置く。世界を作らないので、1件が数ミリ秒で終わる。
export const mid = { x: 200, y: 900 }
type Ground = {
  height?: (x: number, y: number) => number
  // 水面の高さ。
  water?: (x: number, y: number) => number | undefined
  soil?: Soil
}
export const plain = (o: Ground = {}) =>
  new Site(1, {
    land: {
      levels: {},
      refill: () => {},
      height: o.height ?? (() => 0),
      water: (x: number, y: number) => o.water?.(x, y) ?? dry,
      soil: () => soil[o.soil ?? 'earth'],
    } as unknown as Land,
    caves: [],
    lookAt: () => 0,
  })
export type Arena = Ground & {
  cls?: ClassId
  // 1日目の0時からの時間。既定は昼。
  time?: number
  // 夕方の鼓動と天気を、そのまま進める。
  sky?: boolean
  lay?: (s: Site) => void
}
// 主人公を中央に、東を向かせて立たせる。
export function arena(o: Arena = {}) {
  const site = plain(o)
  o.lay?.(site)
  const state = newState(1, o.cls ?? 'knight', {
    layer: 0,
    ...mid,
    z: site.ground(mid.x, mid.y),
    turn: 0,
  })
  state.time = o.time ?? 36
  if (!o.sky) {
    // 夜の予定を、もう立てたことにする。
    state.night.day = nightOf(state)
    state.beat.next = 1e6
    state.weather = { kind: 'clear', until: 1e6, last: 'clear', since: 0, wind: 0.2 }
  }
  const g = new Game(state, site)
  begin(g, false)
  return g
}
export const wall = (x: number, y: number, hw: number, hd: number, o: Partial<Box> = {}): Box => ({
  layer: 0,
  x: mid.x + x,
  y: mid.y + y,
  c: 1,
  s: 0,
  hw,
  hd,
  z0: 0,
  z1: 3,
  look: true,
  open: false,
  stuff: 'stone',
  item: -1,
  when: undefined,
  ...o,
})
export const floor = (x: number, y: number, z: number, half = 3): Deck => ({
  layer: 0,
  x: mid.x + x,
  y: mid.y + y,
  c: 1,
  s: 0,
  hw: half,
  hd: half,
  z,
  rise: 0,
  stuff: 'wood',
  item: -1,
  when: undefined,
})
// 途中で現れる足場。
export const raise = (g: Game, ...decks: Deck[]) => {
  g.space.set('test', { boxes: [], decks })
  g.space.version++
}
// 主人公から見た位置に敵を置く。既定では主人公の方を向く。
export function put(g: Game, kind: string, x: number, y = 0, o: Partial<Foe> = {}) {
  const { hero } = g.state
  const p = { x: hero.x + x, y: hero.y + y }
  const z = g.space.stand(hero.layer, p.x, p.y, o.z ?? hero.z)
  // 脱走兵は組の一人で、話が決裂した後だけ襲う。
  const band = kind === 'deserter'
  if (band && o.target === 'hero') g.set('bandFoe', 1)
  const f = spawn(
    g,
    kind,
    { layer: hero.layer, ...p, z, turn: Math.atan2(-y, -x) },
    { ...(band && { who: 'axeman' }), ...o },
  )
  Object.assign(f.home, { x: f.x, y: f.y, z: f.z })
  g.active.push(f)
  return f
}
// 主人公に気づいて、追っている所から始める。
export const hunting = (g: Game): Partial<Foe> => ({
  mind: 'chase',
  aware: 1,
  target: 'hero',
  seen: { ...at(g), t: g.tick },
})
export const at = (g: Game) => {
  const { layer, x, y, z } = g.state.hero
  return { layer, x, y, z }
}
// 自分からは動かず、攻撃もしない相手。当たり判定だけを確かめる時に使う。
export const dummy = (o: Partial<Foe> = {}): Partial<Foe> => ({ form: { fixed: 1 }, ...o })
export const input = (o: Partial<Input> = {}): Input => ({ ...still(), ...o })
export const go = (angle: number, o: Partial<Input> = {}) =>
  input({ mx: Math.cos(angle), my: Math.sin(angle), ...o })
export type Log = { cues: (Cue & { t: number })[]; news: News[]; said: string[] }
// 同じ入力を続けて進め、その間の音と知らせを集める。until が真になった所で止める。
export function run(
  g: Game,
  ticks: number,
  i: Partial<Input> | ((t: number) => Partial<Input>) = {},
  until?: (g: Game) => boolean,
): Log {
  const log: Log = { cues: [], news: [], said: [] }
  for (let t = 0; t < ticks; t++) {
    step(g, input(typeof i === 'function' ? i(t) : i))
    log.cues.push(...g.cues.map((c) => ({ ...c, t: g.tick })))
    log.news.push(...g.news)
    for (const n of g.news) if (n.kind === 'say') log.said.push(n.text)
    if (until?.(g)) break
  }
  return log
}
// 1 tick だけ操作し、続きを何もせずに進める。
export const press = (g: Game, i: Partial<Input>, rest = 0) => {
  const a = run(g, 1, i),
    b = run(g, rest)
  return {
    cues: [...a.cues, ...b.cues],
    news: [...a.news, ...b.news],
    said: [...a.said, ...b.said],
  }
}
export const order = (g: Game, c: Command, rest = 0) => press(g, { commands: [c] }, rest)
// 今できる行動を選び、終わるまで待つ。
export function use(g: Game, act: string, target: string, data?: string) {
  const log = order(g, { do: 'use', act, target, ...(data === undefined ? {} : { data }) })
  const rest = run(g, 900, {}, () => !g.state.hero.task)
  return { news: [...log.news, ...rest.news], said: [...log.said, ...rest.said] }
}
// 持ち物を、書いた物だけにする。
export function carry(g: Game, ...list: (string | Stack)[]) {
  g.state.hero.bag = list.map((s) => {
    if (typeof s !== 'string') return s
    const [id, n] = s.split('*')
    return stackOf(id!, Number(n ?? 1), g.state.time)
  })
}
export const bagAt = (g: Game, id: string) => g.state.hero.bag.findIndex((s) => s.id === id)
// 時刻だけを進める。体の具合は変えない。
export const calm = (g: Game) => {
  Object.assign(g.state.hero, { food: 90, drink: 90, warm: 90, wet: 0, tired: 10 })
}
// 保存して読み込んだ世界。配置は同じ種から作り直さず、使い回す。
export function reload(g: Game): Game {
  const next = new Game(check(JSON.parse(JSON.stringify(g.state))), g.site)
  begin(next, false)
  return next
}
// ここで保存して読み込んだ世界と、そのまま続けた世界を、同じ入力で進めて並べる。
export function forked(g: Game, n: number, hand: (h: Hero) => Partial<Input> = () => ({})) {
  const kept = copy(g.state)
  const after = (v: Game) => {
    run(v, n, () => hand(v.state.hero))
    const { x, y, hp, wounds } = v.state.hero
    return { hero: { x, y, hp, wounds }, foes: v.state.foes, flags: v.state.flags }
  }
  // 配置の開け閉めは二つの世界で共有しているので、片方を終えてから読み込む。
  const whole = after(g)
  return [after(reload(new Game(kept, g.site))), whole]
}
export const copy = (s: State): State => structuredClone(s)

// 本物の世界。作るのに時間がかかるので、ファイルの中で使い回す。
let world: Site | undefined
export function village(cls: ClassId = 'knight', fresh = true): Game {
  world ??= villageSite()
  const p = world.posts.find((v) => v.use === 'start')!
  const g = new Game(newState(1, cls, { ...p, turn: p.turn ?? 0 }), world)
  g.state.hero.z = g.space.stand(p.layer, p.x, p.y, p.z)
  begin(g, fresh)
  return g
}
