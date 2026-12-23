import type { Ending } from './ending'
import { throughGrate } from '../world/grate'

export type Pos = { x: number; y: number; floor: number }
// 開始地点と旧版の足跡は点。直進した区間だけ終点も残す。
export type Track = Pos & { end?: Pos }
export const restHours = [1, 3, 6] as const
export const mapSymbols = ['目印', '家', '倉', '炉', '危険'] as const
// 初期版の種別なしの印は通常の×にする。
export type Mark = Pos & { kind?: (typeof mapSymbols)[number] }
export type Job = '従士' | '弓兵' | '工兵' | '修道騎士'
export type Slot = 'hand' | 'off' | 'back' | 'armor' | 'head' | 'feet' | 'body' | 'bag'
export type Stack = {
  frame?: string
  id: string
  item: string
  count: number
  wear: number
  slot?: Slot
  water?: number
  dirty?: boolean
  expires?: number[]
  loaded?: boolean
  litUntil?: number
}
export type Kind =
  | 'door'
  | 'wall'
  | 'window'
  | 'stone'
  | 'well'
  | 'shelf'
  | 'bed'
  | 'hearth'
  | 'torch'
  | 'tree'
  | 'apple'
  | 'grain'
  | 'branch'
  | 'rock'
  | 'straw'
  | 'fish'
  | 'field'
  | 'log'
  | 'scrap'
  | 'stairs'
  | 'bell'
  | 'bag'
  | 'cart'
  | 'boat'
  | 'facility'
  | 'loom'
  | 'grave'
  | 'post'
  | 'floor'
  | 'roof'
  | 'crate'
  | 'sign'
  | 'candle'
  | 'alarm'
  | 'mark'
export type Prop = Pos & {
  keyId?: string
  shaft?: number
  pin?: { face: string; u: number; v: number; pitch: number; item: string }
  dock?: Pos
  angle?: number
  bump?: number
  reinforced?: boolean
  salvaged?: boolean
  id: string
  kind: Kind
  name: string
  w: number
  h: number
  hp: number
  items: Stack[]
  house?: string
  open?: boolean
  barred?: boolean
  to?: Pos
  ready?: number
  fuel?: number
  stage?: number
  supports?: string[]
  falls?: number
}
export type House = Pos & {
  id: string
  name: string
  w: number
  h: number
  tavern?: boolean
  // 正面の方角と、中心から表の通りの中心までの距離。
  face?: import('../world/frontage').Face
  reach?: number
  // 隣家と壁を接して並ぶ家。窓は表と裏だけに開く。
  row?: boolean
  history?: 'raid' | 'moved' | 'intact'
}
export type Fighter = Pos & {
  combat?: import('./combat').CombatState
  id: string
  hp: number
  angle: number
  moving?: boolean
  stun?: number
  windup?: number
  cooldown?: number
  hit?: number
}
export type Actor = Fighter & {
  wispNight?: number
  wispStep?: number
  diedAt?: number
  harvestedAt?: number
  traded?: number
  offended?: number
  refugeUntil?: number
  work?: Pos
  // 住民と話した回数と、最後に手当てを受けた日。
  told?: number
  tended?: number
  // 灯のないまま越した晩の数、最後に数えた晩、襲われる晩。
  strain?: number
  counted?: number
  doom?: number
  // 鎖でつながれた者が動ける範囲。中心は home。
  bound?: number
  // 生前の仕事。地図が決めない個体は、持ち場の近くの物から選ぶ。
  habit?: import('./habits').Habit
  // 起き上がる前の名前。住民と弔い人は、死んでも本人と分かる姿で歩く。
  was?: string
  risen?: boolean
  laid?: 'candle' | 'ash'
  vigil?: number
  pyre?: number
  name: string
  home: Pos
  target?: Pos
  search?: number
  items: Stack[]
  z?: number
}
export type Player = Fighter & {
  exposure?: number
  drying?: number
  bleedTicks?: number
  restFire?: boolean
  torchOut?: boolean
  restBed?: string
  running?: boolean
  slow?: boolean
  job: Job
  items: Stack[]
  stamina: number
  regen: number
  water: number
  food: number
  wet: number
  cold: number
  bleeding: boolean
  crouch: boolean
  rest: number
  bed?: string
  ride?: string
  guard?: boolean
  snare?: number
  mimic?: boolean
  // 最後の蜜蝋を自分にともした。次に倒れても起き上がらない。
  sealed?: boolean
  // 噛まれてからの tick。洗わずに放っておくと化膿する。
  bite?: number
  fester?: boolean
  leg?: number
  arm?: number
  splint?: 'leg' | 'arm'
  tired?: number
  dread?: number
  peek?: string
}
// 家の建っていない宅地。焼け跡や畑など、地面の様子と置かれた物をまとめて決める。
export type Plot = Pos & {
  id: string
  w: number
  h: number
  face: import('../world/frontage').Face
  reach: number
  use:
    | 'burnt'
    | 'collapsed'
    | 'sunk'
    | 'field'
    | 'pen'
    | 'timber'
    | 'midden'
    | 'nave'
    | 'square'
    | 'keep'
    | 'bridge'
  seed: number
}
export type Land = {
  generatorVersion?: number
  layoutSeed?: number
  template?: number
  repairs?: string[]
  houses: House[]
  props: Prop[]
  actors: Actor[]
  roads: { points: Pos[]; cart: boolean }[]
  plots?: Plot[]
  spawn: Pos
}
export type Noise = Pos & {
  tick: number
  name: string
  radius: number
  prior?: boolean
  faint?: boolean
}
export type Shot = Pos & {
  dx: number
  dy: number
  item: string
  range: number
  cargo?: Stack
  z?: number
  dz?: number
}
// 乾いていく血の跡。壁の血は、戸が動いても板の上の位置に付いていく。
export type Stain = Pos & {
  tick: number
  angle: number
  drop?: boolean
  wall?: { id: string; u: number; v: number; side: number; z: number; travel: number }
}
export type Game = Land & {
  seed: number
  schemaVersion: number
  generatorVersion: number
  tick: number
  serial: number
  time: number
  weather: '晴れ' | '雨' | '霧'
  player: Player
  noises: Noise[]
  shots: Shot[]
  visited: Track[]
  marks: Mark[]
  blood?: Stain[]
  discoveries?: string[]
  quick: string[]
  quickRefs?: (string | null)[]
  notice: string
  until: number
  tolled?: number
  arrivals?: number
  // 一度だけの出来事のうち、もう調べ終えた場所。
  happened?: string[]
  // 最後の蜜蝋を使った相手。
  ending?: Ending
  hinges?: { id: string; until: number; span: number }[]
}
export const distance = (a: Pos, b: Pos) =>
  a.floor === b.floor ? Math.hypot(a.x - b.x, a.y - b.y) : Infinity
export const pos = (p: Pos): Pos => ({ x: p.x, y: p.y, floor: p.floor })
// 初期の地図・保存には、地下牢の西の番所と別の門楼にも「番所の戸」とある。
export const partName = (b: Prop) =>
  b.id === 'B-h0-0' && b.name === '番所の戸' ? '門楼の戸' : b.name

// 徒歩と荷車の押し手で同じ間合いを守る。既に踏み込まれたときは離れられる。
export function occupied(g: Land, at: Pos, from?: Pos) {
  return g.actors.some(
    (a) =>
      // 毎歩、谷全体の個体との直線距離を計算しない。
      Math.abs(a.x - at.x) < 0.55 &&
      Math.abs(a.y - at.y) < 0.55 &&
      a.hp > 0 &&
      !a.z &&
      a.name !== '鬼火' &&
      distance(a, at) < 0.55 &&
      (!from || distance(a, from) > distance(a, at)),
  )
}
// 死体だけを消して操作の手掛かりが残らないようにする。所持品の回収は別扱い。
export function remains(g: Game, a: Actor, at = g.time) {
  return (
    a.hp <= 0 &&
    a.harvestedAt === undefined &&
    (a.diedAt === undefined || at < a.diedAt + 48 * 3600)
  )
}
export function notify(g: Game, message: string, ticks = 90) {
  g.notice = message
  g.until = g.tick + ticks
}
// 発声後、同じ固定更新の打撃で構えが消えたり位置が動いたりする。音の履歴には参照を保存しない。
// 格子越しの音と読込前の履歴には、地面を打った瞬間の飛沫を付けない。
const sources = new WeakSet<Noise>()
export function directSound(n: Noise) {
  return sources.has(n)
}
const callers = new WeakMap<Noise, Actor>()
export function caller(n: Noise) {
  return callers.get(n)
}
export function sound(g: Game, p: Pos | Actor, name: string, radius: number, faint = false) {
  const n: Noise = { ...pos(p), tick: g.tick, name, radius }
  sources.add(n)
  if (faint) n.faint = true
  g.noises.push(n)
  const other = throughGrate(g, n)
  if (other) {
    if (faint) other.faint = true
    g.noises.push(other)
  }
  if ('home' in p && p.windup) {
    callers.set(n, p)
    if (other) callers.set(other, p)
  }
  return n
}
export function uid(g: Game) {
  return 'new-' + ++g.serial
}
export function region(p: Pos) {
  return 'ABCDEF'[Math.floor(p.x / 1024) + 3 * Math.floor(p.y / 1024)]!
}
