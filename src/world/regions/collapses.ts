import { layerIn, type Chunk, type Collapse } from '../collapse.ts'
import type { Frail, Site } from '../site.ts'
import { crushes } from './city/belfry.ts'
import { mast } from './field/land.ts'
import { core } from './heart/mains.ts'
import { chapelBed } from './marsh/land.ts'
import { cage, props } from './mine/deep.ts'
import { bridge } from './mine/upper.ts'

// 壊れて落ちる物の一覧。
const quarter = Math.PI / 2,
  wood = [1.4, 1.17, 0.9] as const,
  stone = [1.55, 1.36, 1.1] as const,
  bone = [1.5, 1.26, 1] as const
// 散らばり方を、番号から決める。
const odd = (i: number, k: number) => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453
  return v - Math.floor(v)
}
const side = (i: number, k: number, r: number) => (odd(i, k) * 2 - 1) * r

// 真ん中で折れて落ちる橋。折れ口の側から先に下がる。
const halves = (part: string, out: number, lift: number): Chunk[] => [
  {
    part,
    from: [-out, 0, 0],
    to: [-out + 0.35, 0.3, lift],
    way: [0.14, 0.26, 0.12],
  },
  {
    part,
    from: [out, 0, 0],
    was: [Math.PI, 0, 0],
    to: [out - 0.2, -0.25, lift],
    way: [Math.PI - 0.24, 0.32, -0.16],
    wait: 0.07,
  },
]
// 平らに落ちる板。
const board = (i: number, u: number, v: number, h: number, r: number): Chunk => ({
  part: ['plank', 'plank2', 'plank1'][i % 3]!,
  from: [u, v, h],
  was: [0, 0, quarter],
  to: [u + side(i, 1, r), v + side(i, 2, r), 0.05 + 0.03 * (i % 4)],
  way: [side(i, 3, 1.4), side(i, 4, 0.12), quarter + side(i, 5, 0.2)],
  wait: 0.12 * odd(i, 6),
})
const upper: Collapse = {
  id: 'mineFall',
  on: 'mineFall',
  cave: 'mine-upper',
  ...bridge,
  turn: 0,
  lands: 0.7,
  chunks: [
    ...halves('scaffoldHalf', 1.25, 0.32),
    ...[0, 1, 2, 3, 4].map((i) => board(i, -1.6 + i * 0.8, side(i, 7, 0.4), 0, 1.1)),
  ],
  dust: { r: 2.6, tint: wood },
}
const shafts = props.map((p): Collapse => ({
  id: p.id,
  on: p.id,
  cave: 'mine-deep',
  x: p.x,
  y: p.y,
  turn: 0.4,
  lands: 0.43,
  chunks: [
    {
      part: 'propPost',
      size: 1.35,
      from: [0, 0, 0],
      to: [0, 0, 0],
      way: [0, 1.4, 0],
      hinge: true,
      time: 0.42,
      fades: true,
    },
    ...Array.from({ length: 9 }, (_, i): Chunk => {
      const a = i * 2.4,
        r = 0.5 + 1.7 * Math.sqrt(odd(i, 1))
      return {
        part: `boulder${i % 3}`,
        size: 0.8 + 0.7 * odd(i, 2),
        from: [Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8, 4.6 + odd(i, 3)],
        to: [Math.cos(a) * r, Math.sin(a) * r, 0],
        way: [side(i, 4, 3), 0, 0],
        was: [0, side(i, 5, 2), side(i, 6, 2)],
        time: 0.36 + 0.3 * odd(i, 7),
      }
    }),
  ],
  dust: { r: 3, tint: stone },
  rest: ['propFallen', 'scree'],
}))
const hoist: Collapse = {
  id: 'mineCage',
  on: 'mineCage',
  cave: 'mine-deep',
  ...cage,
  turn: 0,
  lands: 0.82,
  chunks: [
    { part: 'liftCage', from: [0, 0, 3.3], to: [0, 0, 0], fades: true },
    ...[0, 1, 2, 3].map((i): Chunk => ({
      part: i % 2 ? 'boulder2' : 'plank2',
      from: [side(i, 1, 0.8), side(i, 2, 0.8), 4.2],
      was: [0, side(i, 3, 2), side(i, 4, 2)],
      to: [i % 2 ? 1.7 : -1.6, side(i, 6, 1.5), 0.04],
      way: [side(i, 7, 2), 0, i % 2 ? 0 : quarter],
      wait: 0.1 * i,
    })),
  ],
  dust: { r: 2.8, tint: wood },
  rest: ['scree', 'joist'],
}
// 口を塞いでいた瓦礫が、外から殴られて奥へ散る。
const mouth: Collapse = {
  id: 'mineBreach',
  on: 'mineBreach',
  cave: 'mine-deep',
  x: 1066.2,
  y: 490,
  turn: -quarter,
  lands: 0.5,
  bursts: 1.6,
  chunks: Array.from({ length: 11 }, (_, i): Chunk => {
    const log = i > 7
    return {
      part: log ? 'joist' : `boulder${i % 3}`,
      size: log ? 0.7 : 0.9 + 0.8 * odd(i, 1),
      from: [side(i, 2, 0.4), side(i, 3, 1.1), 0.3 + 1.2 * odd(i, 4)],
      was: [0, side(i, 5, 0.7), 0],
      to: [0.4 + 2.4 * odd(i, 6), side(i, 7, 2.1), log ? 0.1 : 0],
      way: [side(i, 8, 2.4), 0, 0],
      time: 0.4 + 0.25 * odd(i, 9),
    }
  }),
  dust: { r: 3, tint: stone },
  rest: ['scree'],
}
const post: Collapse = {
  id: 'mast',
  on: 'mastDown',
  ...mast,
  lands: 0.95,
  chunks: [
    {
      part: 'winchMast',
      from: [0, 0, 0.65],
      to: [0.5, 0, 0.28],
      way: [0, quarter, 0],
      hinge: true,
      time: 0.95,
      fades: true,
    },
  ],
  dust: { r: 1.1, long: 6.6, tint: wood },
  rest: ['winchPostFallen', 'winchStump'],
}
// 会衆が外から押すので、石は身廊の中へ落ちる。
const gable: Collapse = {
  id: 'chapel',
  on: 'chapelBroken',
  x: 752.65,
  y: 545,
  z: chapelBed,
  turn: 0,
  lands: 0.9,
  bursts: 6,
  chunks: Array.from({ length: 13 }, (_, i): Chunk => {
    const h = 1.2 + 5.4 * odd(i, 1)
    return {
      part: 'wallChunk',
      size: 0.9 + 0.7 * odd(i, 2),
      from: [0, side(i, 3, 1.7 - 0.12 * h), h],
      was: [quarter, 0, 0],
      to: [(i % 4 ? 1 : -1) * (0.9 + 2.2 * odd(i, 4)), side(i, 5, 2.2), 0.2],
      way: [quarter + side(i, 6, 1.6), side(i, 7, 0.5), side(i, 8, 1.7)],
      wait: 0.16 * odd(i, 9),
    }
  }),
  dust: { r: 4, tint: stone },
}
// 心臓の手前の骨。通り道の真ん中には残さない。
const ribs: Collapse = {
  id: 'heartRibs',
  on: 'sextonDown',
  cave: 'heart',
  ...core,
  turn: quarter,
  lands: 1.05,
  bursts: 5,
  chunks: Array.from({ length: 8 }, (_, i): Chunk => {
    const way = i % 2 ? 1 : -1,
      high = 2.6 + 0.75 * i
    return {
      part: 'ribShard',
      size: 0.7 + 0.35 * odd(i, 1),
      from: [9.4 - 0.3 * Math.max(0, high - 5), way * (0.4 + 2 * odd(i, 2)), high],
      was: [0, -1.3 + 0.12 * high, 0],
      to: [10 + 2.4 * odd(i, 3), way * (2 + 1.7 * odd(i, 4)), 0.24],
      way: [side(i, 5, 1.5), side(i, 6, 0.1), side(i, 7, 0.5)],
      wait: 0.2 * odd(i, 8),
    }
  }),
  dust: { r: 3.6, tint: bone },
}
// 鐘楼が踏み抜いた家。
const houses = crushes.map((c): Collapse => ({
  id: c.flag,
  on: c.flag,
  x: c.x,
  y: c.y,
  turn: 0,
  lands: 0.9,
  bursts: 7,
  chunks: Array.from({ length: 16 }, (_, i): Chunk => {
    const a = i * 2.4,
      r = 1.5 + 2.4 * odd(i, 1),
      log = i % 3 === 0
    return {
      part: log ? 'joist' : 'wallChunk',
      size: log ? 1.2 : 0.7 + 0.7 * odd(i, 2),
      from: [Math.cos(a) * r, Math.sin(a) * r, 3.4 + 4.2 * odd(i, 3)],
      was: [side(i, 4, 3), side(i, 5, 1), side(i, 6, 1)],
      to: [Math.cos(a) * (r + 1.9), Math.sin(a) * (r + 1.5), 0.15],
      way: [side(i, 7, 3), side(i, 8, 0.15), side(i, 9, 0.8)],
      wait: 0.14 * odd(i, 10),
    }
  }),
  dust: { r: 6, tint: stone },
}))
const fixed: readonly Collapse[] = [upper, ...shafts, hoist, mouth, post, gable, ribs, ...houses]
// 抜けた床板。板の上に板が落ちて、何枚かは片側が浮く。
function shorn(i: number): Chunk {
  const o = board(i, i % 2 ? 0.2 : -0.2, -0.6 + i * 0.24, 0, 0.75)
  if (i % 2) return o
  const lean = 0.3 + 0.2 * odd(i, 8)
  return {
    ...o,
    to: [o.to[0], o.to[1], 0.6 * Math.sin(lean)],
    way: [side(i, 3, 1.4), lean, quarter],
  }
}
// 人が踏み抜く床と、重さで落ちる橋。
const giving = (f: Frail): Collapse =>
  f.split
    ? {
        ...f,
        inside: true,
        lands: 0.95,
        chunks: [
          ...[0, 1, 2, 3, 4, 5].map(shorn),
          {
            part: 'splintersB',
            size: 0.8,
            from: [0, 0, -0.1],
            to: [0.1, 0, 0.02],
            way: [1, 0, 0],
          },
        ],
        dust: { r: 1.3, tint: wood },
      }
    : {
        ...f,
        lands: 0.6,
        chunks: [
          ...halves('bridgeHalf', 1.35, 0.3),
          ...[0, 1, 2].map((i) => board(i, i - 1, side(i, 7, 1), 0, 1.3)),
        ],
        dust: { r: 3, tint: wood },
      }
const known = new WeakMap<Site, readonly Collapse[]>()
export function collapses(site: Site) {
  let list = known.get(site)
  if (!list) {
    list = [
      ...fixed.map((c) => Object.assign({ layer: layerIn(site, c) }, c)),
      ...site.frail.map(giving),
    ]
    known.set(site, list)
  }
  return list
}
// 建てた物が壊れた跡。
type Made =
  | 'wall'
  | 'fence'
  | 'door'
  | 'spikes'
  | 'post'
  | 'roof'
  | 'floor'
  | 'chest'
  | 'bed'
  | 'fire'
const junk: Partial<Record<Made, readonly [part: string, size: number]>> = {
  chest: ['brokenSlats', 0.9],
  bed: ['brokenLegs', 0.9],
  fire: ['splintersA', 0.8],
}
const stakes = (part: string, n: number, wide: number, tall: number, size: number): Chunk[] =>
  Array.from({ length: n }, (_, i): Chunk => {
    const u = n > 1 ? wide * ((2 * i) / (n - 1) - 1) : 0
    return {
      part,
      size,
      from: [u, 0, tall],
      was: [0, quarter, 0],
      to: [u + side(i, 1, 0.3), side(i, 2, 0.5), 0.08],
      way: [side(i, 3, 1.3), side(i, 4, 0.1), 0],
      wait: 0.1 * odd(i, 5),
    }
  })
function broken(kind: Made): readonly Chunk[] {
  const left = junk[kind]
  if (left) return [{ part: left[0], size: left[1], from: [0, 0, 0.3], to: [0, 0, 0] }]
  if (kind === 'post') return stakes('joist', 2, 0.12, 1, 0.7)
  if (kind === 'fence') return stakes('joist', 5, 0.8, 0.5, 0.55)
  if (kind === 'spikes') return stakes('joist', 4, 0.7, 0.3, 0.45)
  if (kind === 'roof' || kind === 'floor')
    return Array.from({ length: 9 }, (_, i) => board(i, 0, -0.9 + i * 0.225, 2.35, 0.5))
  const n = kind === 'door' ? 5 : 9
  return Array.from({ length: n }, (_, i): Chunk => ({
    ...board(i, kind === 'door' ? 0 : side(i, 8, 0.25), 0, 0.12 + (i * 2.1) / n, 0.65),
    was: [0, 0, 0],
  }))
}
const heaps = new Map<Made, readonly Chunk[]>()
export function wreckOf(w: {
  id: number
  kind: Made
  layer: number
  x: number
  y: number
  z: number
  turn: number
}): Collapse {
  let chunks = heaps.get(w.kind)
  if (!chunks) heaps.set(w.kind, (chunks = broken(w.kind)))
  const { layer, x, y, z, turn } = w,
    high = w.kind === 'roof' || w.kind === 'floor'
  return {
    id: `built/${w.id}`,
    layer,
    x,
    y,
    z,
    turn,
    lands: high ? 0.7 : 0.5,
    chunks,
    dust: { r: 1.3, tint: wood },
  }
}
