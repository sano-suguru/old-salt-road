import { oneOf, tableOf } from '../core/keys.ts'
import { dice, type Dice } from '../core/rng.ts'
import type { Pos } from '../world/site.ts'
import type { Soil } from '../world/soil.ts'
import type { Foot } from './tracks.ts'
import {
  firstPlace,
  residents,
  strangers,
  travellers,
  type Resident,
  type Stranger,
  type Traveller,
} from './data/people.ts'
import type { Passer } from './elsa.ts'
import type { Shade } from './shade.ts'

// 保存する世界の状態。配置から作り直せる物は入れない。JSON にそのまま書ける形だけを使う。
// 生成の結果が変わる変更をした時は edition を上げる。古い保存は読み込まない。
export const edition = 25
export const rate = 30
// 1ゲーム時間にかける tick。
export const hourTicks = 80 * rate
export type ClassId = 'knight' | 'headsman' | 'hunter' | 'robber'
export const classes: readonly ClassId[] = ['knight', 'headsman', 'hunter', 'robber']
export type Stack = {
  id: string
  n: number
  // 残りの丈夫さ、または燃料（0〜1）。
  wear?: number
  // 食べ物ができた時刻（時間）。
  made?: number
  loaded?: boolean
  // 神の血で燃える灯り。
  blood?: boolean
  // 刃に塗った神の血が残る、当たりの数。
  coat?: number
}
export type Act = {
  name: string
  // 始めてからの tick。
  t: number
  beat: [number, number, number]
  pitch?: number
  power?: number
  // すでに当てた相手。同じ攻撃で二度傷つけない。
  struck: string[]
  // 始めた時の向き。
  aim?: number
  item?: string
  // 手の空いた後に続けて出す攻撃。
  next?: string
  // 命中して止まっている残り tick。
  stay?: number
  form?: Record<string, number>
}
export type Wound = {
  kind: 'cut' | 'bite' | 'break'
  part: 'arm' | 'leg' | 'body' | 'head'
  grade: number
  since: number
  dressed?: boolean
  // 膿み具合（0〜1）。
  rot: number
}
// 途中で止められても、続きから始められる行動。
export const lasting = new Set(['drive', 'deed'])
// 最後に打った tick。楔の根元から血が広がる時と、再起前の一打を振り返る時に使う。
export const welling = (id: string) => `well/${id}`
type Task = {
  act: string
  target: string
  name: string
  t: number
  need: number
  data?: string
}
export type ProgressKind = 'stake' | 'way' | 'hatch'
export type Hero = Pos & {
  cls: ClassId
  // 倒れた時に手を離れた物の番号。
  shed?: { right?: number; left?: number }
  // 最後に足で立っていた、水に浸からない所。
  trod?: Pos
  facing: number
  vx: number
  vy: number
  vz: number
  // 今の1秒あたりの速さ。
  speed: number
  crouch: boolean
  running: boolean
  guard: boolean
  hp: number
  breath: number
  food: number
  drink: number
  warm: number
  wet: number
  tired: number
  dread: number
  wounds: Wound[]
  // 神の血の影響（0〜100）と、戻らない下限。
  vein: number
  scar: number
  gore: number
  // 膨れた死者の血を浴びて、匂いが目立つ間の終わり。
  soaked: number
  // 最後に打たれて押された向きと、受けた傷の大きさ。
  shoved?: number
  pain?: number
  act?: Act
  task?: Task
  // 途中で止められた行動。すぐに戻れば、少し戻った所から続けられる。
  heave?: { target: string; t: number; at: number }
  // よろめき、打たれた時刻、掴まれている相手。
  stagger: number
  hurt: number
  // full は、初めの掴む力。
  held?: { by: string; t: number; pull: number; full: number }
  // 振りほどいた直後の、続けて掴まれない間の終わり。
  loose: number
  // 固まる息を浴びた度合い。
  stone: number
  // 梯子の途中。
  climbing?: { x: number; y: number; z0: number; z1: number; turn: number; up: boolean; t: number }
  // 選んだ階段を、反対の端まで歩いている途中。
  led?: { way: { x: number; y: number }[]; left: number }
  // bed は寝台の上の、体を置く所と頭から足への向き。
  asleep?: { until: number; bed?: { x: number; y: number; z: number; turn: number } }
  hidden?: string
  dead?: number
  // 倒れた向きと理由。
  fell?: number
  cause?: string
  progress?: {
    x: number
    y: number
    layer: number
    time: number
    text: string
    kind: ProgressKind
  }
  bag: Stack[]
  right?: Stack
  left?: Stack
  // 灯りを持つために外した盾。灯りを手放すと、同じ手に戻る。
  aside?: string
  // 背負った武器。
  back?: Stack
  wear: Partial<Record<'body' | 'head' | 'feet' | 'cloak', Stack>>
  quick: (string | null)[]
  // 次の足音までに進んだ距離と、足跡の左右。
  stride: { d: number; print: number }
  // 引いている荷車、乗っているボート。
  cart?: string
  boat?: string
}
export type Mind =
  | 'idle'
  | 'work'
  | 'wander'
  | 'wary'
  | 'notice'
  // 昼に、手を止めて首だけで追う。ゆっくり寄る。
  | 'watch'
  | 'stalk'
  | 'chase'
  | 'rest'
  | 'eat'
  | 'flee'
export type Foe = Pos & {
  id: string
  kind: string
  seed: number
  facing: number
  vx: number
  vy: number
  vz: number
  hp: number
  mind: Mind
  // 今の気分になってからの tick。
  since: number
  home: Pos & { turn: number }
  seat?: string
  routine?: string
  // 気づき具合（0〜1）と、最後に相手を捉えた所。
  aware: number
  seen?: Pos & { t: number }
  target?: string
  goal?: Pos
  path?: { x: number; y: number; z: number }[]
  // 次に道を引き直す tick。
  plan: number
  act?: Act
  cool: Record<string, number>
  poise: number
  stagger: number
  hurt: number
  lost: string[]
  running?: boolean
  guard?: boolean
  aloft?: number
  dead?: number
  fell?: number
  // 起き上がる途中（0〜1）。
  rise?: number
  // 起き上がった回数と、もう起き上がらない理由。
  risen: number
  still?: 'burnt' | 'nailed' | 'cut' | 'eaten' | 'burst'
  // 燃えている残り tick。
  burning?: number
  hidden?: boolean
  // 元の主人公や住民の姿。
  who?: string
  stock?: Stack[]
  searched?: boolean
  form: Record<string, number>
  // 群れや出来事の名。
  band?: string
  // 点灯夫をつないでいる灯りの旗。
  lamp?: string
  // 最後に足音を立てた所。
  trod?: { x: number; y: number }
  // 長い体が通った跡。
  coil?: { x: number; y: number }[]
  // 最後に足跡を残した所と、その足。
  trail?: { x: number; y: number; left: boolean }
  // 昼の仕事で回る所。順に歩き、最後まで行くと初めへ戻る。
  rounds?: { x: number; y: number }[]
  // 夜が明けると去る。
  passing?: boolean
}
export type Sack = Pos & { id: number; load: Stack[] }
// turn は、落とした時に決めた向き。
export type Drop = Pos & { id: number; stack: Stack; lit?: boolean; since: number; turn?: number }
export type Shot = Pos & {
  id: number
  kind: 'arrow' | 'bolt' | 'stone' | 'pot' | 'firepot' | 'lure' | 'rock' | 'body' | 'head' | 'hook'
  vx: number
  vy: number
  vz: number
  by: string
  harm: number
  weight: number
  t: number
  foe?: string
}
export type DoorState = {
  open: boolean
  hp: number
  boards: number
  locked?: boolean
  peek?: boolean
  // 開け閉めの途中の割合。
  swing?: number
}
type Blaze = Pos & { id: number; r: number; until: number }
export type Mark = Pos & {
  kind: 'blood' | 'foe' | 'ember'
  r: number
  t: number
  turn: number
}
export type Print = Pos & {
  foot: Foot
  soil: Soil
  turn: number
  left: boolean
  size: number
  t: number
}
export type FolkId = Resident | Traveller | Stranger
export const folkIds: readonly FolkId[] = [...residents, ...travellers, ...strangers]
export const isFolk = (v: string) => oneOf(folkIds, v)
// エルゼとは話せるだけで、交易も生き死にもない。結末でも、どうなったかを書かない。
export type SpeakerId = FolkId | 'elsa'
export const speakerIds: readonly SpeakerId[] = [...folkIds, 'elsa']
export const isSpeaker = (v: string) => oneOf(speakerIds, v)
export type Folk = Pos & {
  id: SpeakerId
  facing: number
  alive: boolean
  // 会ったか、今いる所。
  met: boolean
  place: string
  // 旅をする人が、何番目の場所にいるか。同じ順番の候補のうち、選んだ所を spot に残す。
  leg: number
  spot?: string
  trust: number
  heard: string[]
  routine?: string
  act?: Act
  path?: { x: number; y: number; z: number }[]
  goal?: Pos
  plan: number
  vx: number
  vy: number
  follow?: boolean
  scared: number
  // 主人公に気づいて足を止めている長さ。
  heed: number
  died?: number
}
export type Vehicle = Pos & {
  id: string
  kind: 'cart' | 'boat'
  turn: number
  load: Stack[]
  hp: number
  v: number
}
export type Built = Pos & {
  id: number
  kind: 'wall' | 'fence' | 'door' | 'spikes' | 'post' | 'roof' | 'floor' | 'chest' | 'bed' | 'fire'
  turn: number
  hp: number
  // 支えを失って落ちるまで。
  falling?: number
  open?: boolean
}
export type Wreck = Pos & { id: number; kind: Built['kind']; turn: number; t: number }
export const crops = ['turnip', 'cabbage', 'wheat'] as const
export type Plot = {
  x: number
  y: number
  crop: '' | (typeof crops)[number]
  grown: number
  water: number
}
type Snare = Pos & { id: number; caught?: string; since: number }
export type NightKind = 'quiet' | 'few' | 'horde'
export type Weather = 'clear' | 'cloud' | 'rain' | 'fog' | 'storm'
type Noise = Pos & { loud: number; by: string }
export type State = {
  edition: number
  seed: number
  tick: number
  // 始まりの日の0時からの時間。
  time: number
  next: number
  dice: Record<string, Dice>
  hero: Hero
  foes: Foe[]
  // 動かしている敵の番号と、まだ敵の耳に届いていない音。
  active: string[]
  noises: Noise[]
  // もう現れた、または倒した配置。
  spent: Record<string, 1>
  // 舟から降ろされた時刻と場所、まだ投げられていない武器。
  ashore?: Pos & { since: number; arms: Stack[] }
  drops: Drop[]
  // 倒れた所に残った、主人公の袋。
  sacks: Sack[]
  shots: Shot[]
  blazes: Blaze[]
  marks: Mark[]
  prints: Print[]
  doors: Record<string, DoorState>
  stores: Record<string, Stack[]>
  // 灯りの、消えるまでの時刻。0は消えている。
  fires: Record<string, number>
  // 壊れてなくなった物。
  gone: number[]
  flags: Record<string, number>
  levels: Record<string, number>
  folk: Record<SpeakerId, Folk>
  vehicles: Vehicle[]
  built: Built[]
  // 壊された、建てた物の跡。t は壊れた tick。
  wrecks: Wreck[]
  plots: Record<string, Plot>
  snares: Snare[]
  // 打った楔の順。
  stakes: string[]
  // first は、その晩の最初の鼓動の tick。
  beat: { last: number; next: number; n: number; first: number }
  night: {
    day: number
    kind: NightKind
    waves: { at: number; kind: string; n: number; from: number }[]
    guard: string[]
  }
  weather: { kind: Weather; until: number; last: Weather; since: number; wind: number }
  // 地図の歩いた所と、見た施設。
  map: number[]
  places: string[]
  notes: string[]
  hints: string[]
  region: string
  // 三つの結末と、その後。
  ending?: 'stop' | 'wake' | 'guard'
  // 最後に鼓動を打った所と時刻。
  quell?: Pos & { t: number }
  after?: boolean
  used: { blood: number; kills: number; deaths: number }
  // 今見えている影。
  shade?: Shade
  // 夜の道で休んでいるか、去っていくところのエルゼ。
  elsa?: Passer
  // 戸口を通って追ってくる途中の敵。
  followers: { foe: string; pass: string; side: 'a' | 'b'; at: number }[]
}

const gear: Record<
  ClassId,
  { right: string; left?: string; back?: string; bag: [string, number][]; wear: Hero['wear'] }
> = {
  knight: {
    right: 'sword',
    left: 'shield',
    bag: [
      ['torch', 2],
      ['bandage', 2],
      ['bread', 1],
      ['waterskin', 1],
      ['flint', 1],
    ],
    wear: { body: { id: 'mail', n: 1, wear: 0.55 }, feet: { id: 'boots', n: 1, wear: 0.7 } },
  },
  headsman: {
    right: 'greataxe',
    bag: [
      ['torch', 3],
      ['bandage', 1],
      ['bread', 1],
      ['waterskin', 1],
      ['flint', 1],
      ['knife', 1],
    ],
    wear: { body: { id: 'coat', n: 1, wear: 0.7 }, feet: { id: 'boots', n: 1, wear: 0.7 } },
  },
  hunter: {
    right: 'bow',
    back: 'knife',
    bag: [
      ['arrow', 14],
      ['torch', 2],
      ['snare', 2],
      ['bandage', 1],
      ['meatDried', 2],
      ['waterskin', 1],
      ['flint', 1],
    ],
    wear: { body: { id: 'coat', n: 1, wear: 0.6 }, cloak: { id: 'cloak', n: 1, wear: 0.6 } },
  },
  robber: {
    right: 'pickaxe',
    left: 'hook',
    bag: [
      ['torch', 2],
      ['bloodVial', 1],
      ['bandage', 1],
      ['bread', 1],
      ['waterskin', 1],
      ['flint', 1],
      ['whiteStone', 1],
    ],
    wear: { body: { id: 'coat', n: 1, wear: 0.6 }, feet: { id: 'boots', n: 1, wear: 0.5 } },
  },
}
export function newHero(cls: ClassId, at: Pos & { turn: number }, hours: number): Hero {
  const g = gear[cls]
  const stack = (id: string, n: number, wear?: number): Stack => ({
    id,
    n,
    ...(wear === undefined ? {} : { wear }),
    ...(['bread', 'meatDried'].includes(id) ? { made: hours } : {}),
  })
  return {
    cls,
    layer: at.layer,
    x: at.x,
    y: at.y,
    z: at.z,
    facing: at.turn,
    vx: 0,
    vy: 0,
    vz: 0,
    speed: 0,
    crouch: false,
    running: false,
    guard: false,
    hp: 100,
    breath: 100,
    food: 78,
    drink: 76,
    warm: 82,
    wet: 0.12,
    tired: 22,
    dread: 0,
    wounds: [],
    // 舟で飲まされた分。
    vein: 8,
    scar: 0,
    gore: 0,
    soaked: 0,
    stagger: 0,
    hurt: -999,
    loose: 0,
    stone: 0,
    stride: { d: 0, print: 0 },
    // 初めの武器は使い古してある。
    right: stack(g.right, 1, 0.58),
    ...(g.left ? { left: stack(g.left, 1, 0.6) } : {}),
    ...(g.back ? { back: stack(g.back, 1, 0.6) } : {}),
    bag: g.bag.map(([id, n]) =>
      stack(id, n, id === 'torch' ? 1 : ['knife', 'flint'].includes(id) ? 0.6 : undefined),
    ),
    wear: structuredClone(g.wear),
    quick: ['torch', 'bandage', 'bloodVial', null],
  }
}
const soul = (id: SpeakerId): Folk => ({
  id,
  layer: 0,
  x: 0,
  y: 0,
  z: 0,
  facing: 0,
  alive: true,
  met: false,
  place: firstPlace[id],
  leg: 0,
  trust: 0,
  heard: [],
  plan: 0,
  vx: 0,
  vy: 0,
  scared: 0,
  heed: 0,
})
export function newState(seed: number, cls: ClassId, start: Pos & { turn: number }): State {
  const time = 17
  return {
    edition,
    seed,
    tick: 0,
    time,
    next: 1,
    dice: {},
    hero: newHero(cls, start, time),
    foes: [],
    active: [],
    noises: [],
    spent: {},
    drops: [],
    sacks: [],
    shots: [],
    blazes: [],
    marks: [],
    prints: [],
    doors: {},
    stores: {},
    fires: {},
    gone: [],
    flags: { [`self/${cls}`]: 1 },
    levels: {},
    folk: tableOf(speakerIds, soul),
    vehicles: [],
    built: [],
    wrecks: [],
    plots: {},
    snares: [],
    stakes: [],
    beat: { last: -999, next: 19, n: 0, first: -999 },
    night: { day: -1, kind: 'quiet', waves: [], guard: [] },
    weather: { kind: 'cloud', until: 21, last: 'cloud', since: time, wind: 0.3 },
    map: [],
    places: [],
    notes: [],
    hints: [],
    region: '',
    used: { blood: 0, kills: 0, deaths: 0 },
    followers: [],
  }
}
export const diceOf = (s: State, purpose: string) => (s.dice[purpose] ??= dice(s.seed, purpose))
export const hourOf = (s: State) => ((s.time % 24) + 24) % 24
export const dayOf = (s: State) => Math.floor(s.time / 24)
// 最初の鼓動から夜明けまで。
export const isNight = (s: State) => {
  const h = hourOf(s)
  return h >= 19 || h < 5.6
}
// これまでに始まった夜の番号。昼の間は、前の夜を指す。
export const begunNight = (s: State) => Math.floor((s.time - 19) / 24)
// 夜の番号。夕方と明け方を同じ夜として数える。
export const nightOf = (s: State) => Math.floor((s.time - 12) / 24)
export const stageOf = (vein: number) =>
  vein < 14 ? 0 : vein < 36 ? 1 : vein < 60 ? 2 : vein < 85 ? 3 : 4
