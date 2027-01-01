import type { Growth } from '../bake.ts'
import {
  barrow,
  beacon,
  bones,
  breach,
  caged,
  corpses,
  graveMark,
  crystal,
  curtain,
  drape,
  engine,
  finger,
  fissure,
  fist,
  fleshMound,
  fleshWall,
  follicle,
  headstone,
  horse,
  impaled,
  palisade,
  phalanx,
  pit,
  pool,
  ram,
  revetment,
  shaft,
  shroud,
  spring,
  springDry,
  spur,
  standard,
  teeth,
  tendon,
  tress,
  vertebra,
  wedge,
  wreck,
  type Finger,
  type Tress,
  type Wedge,
  join,
} from '../forms/relics.ts'
import { knotted } from '../forms/cloth.ts'
import { carved, offering } from '../forms/prayer.ts'
import { upheave } from '../forms/upheave.ts'
import { draped, wrap, type Glow, type Part, type Parts, type Solid } from '../part.ts'

type Three = readonly [number, number, number]
type Shape = (x: number, y: number, z: number) => void
const part = (lo: Three, hi: Three, shape: Shape, rest: Partial<Part> = {}): Part => ({
  lo,
  hi,
  form: wrap(shape),
  slack: 0.12,
  ...rest,
  growth: { moss: 0.1, ...rest.growth },
})
// 地面の下から測ると背の低い物も目を遮るので、地上の高さで決める。
const block = (
  w: number,
  d: number,
  z1: number,
  stuff: NonNullable<Solid['stuff']>,
  at: Partial<Solid> = {},
): Solid => ({ x: 0, y: 0, w, d, z0: -0.6, z1, stuff, look: z1 > 1.5, ...at })
// 太い円柱は、向きを変えた二つの四角で囲む。
const column = (
  r: number,
  z1: number,
  stuff: NonNullable<Solid['stuff']>,
  at: Partial<Solid> = {},
): Solid[] =>
  [0, Math.PI / 4].map((turn) => block(r * 1.5, r * 1.5, z1, stuff, { look: true, turn, ...at }))
const blood = (x: number, y: number, z: number, power: number, reach: number): Glow => ({
  x,
  y,
  z,
  kind: 'blood',
  power,
  reach,
  flame: 0,
})

const crag = (o: Finger, growth: Growth = {}): Part => {
  const back = o.bend * 0.45
  const w = o.wide / 2,
    far = w + 4
  return part(
    [-far, -far - back, -0.6],
    [far, far - back, o.tall + 1.2],
    join(
      finger(o),
      upheave({ y: -back, rx: w * 1.02, ry: w * 0.9, reach: 2.5, high: 1.9, seed: o.seed }),
      (x, y, z) => {
        carved(x + 0.3, z - 2.7, 0.95, 4, o.seed)
        offering(x - 0.5, y + back - w * 0.9 - 1.95, z - 0.62, o.seed)
      },
    ),
    {
      slack: 0.45,
      growth: { moss: 0.42, ivy: 0.04, grass: 0.12, seed: o.seed, ...growth },
      solids: [
        ...column(o.wide / 2, o.tall * 0.5, 'stone', { y: -back }),
        ...column(w + 0.7, 1, 'stone', { y: -back }),
        ...column(o.wide * 0.42, o.tall * 0.95, 'stone', {
          y: -back + o.bend * 0.6,
          z0: o.tall * 0.5,
        }),
      ],
    },
  )
}
const spike = (o: Wedge): Part => {
  const far = Math.sin(o.tilt) * o.tall
  return part([-3.1, -3.1, -0.6], [2.9 + far, 3.1, o.tall * Math.cos(o.tilt) + 0.9], wedge(o), {
    slack: 0.2,
    growth: { moss: 0.12, seed: o.seed },
    solids: [
      block(2.4, 2.4, o.tall * 0.5, 'metal', { x: far * 0.2, look: true }),
      block(2.6, 2.6, o.tall * 0.95, 'metal', { x: far * 0.72, z0: o.tall * 0.5, look: true }),
    ],
    glows: [
      blood(1.6, 1.6, 0.8, o.glow * 1.4, 4 + o.glow * 5),
      blood(far * 0.5, 1.6, o.tall * 0.5, o.glow, 3 + o.glow * 5),
    ],
  })
}
const mane = (o: Tress): Part =>
  part([-o.r - 1.65, -o.r - 1.65, -0.6], [o.r + 1.65, o.r + 1.65, o.tall], tress(o), {
    slack: 0.25,
    growth: { moss: 0.24, seed: o.seed },
    solids: column(o.r * 1.1, o.tall, 'soft'),
  })

export const looseStakes = [
  'stakeLoose',
  'stakeOne',
  'stakeTwo',
  'stakeThree',
  'stakeFour',
] as const
export const relics: Parts = {
  // 村の五つの岩。角度は置く側が決め、手の内側を +y に向ける。
  fingerA: crag({
    tall: 13.4,
    wide: 8.2,
    bend: 1.7,
    seed: 3,
    nail: 0.85,
    chip: 1,
    split: 1.4,
    gap: 0.8,
  }),
  fingerB: crag({
    tall: 15,
    wide: 8,
    bend: 2.1,
    seed: 5,
    nail: 0.6,
    chip: -1,
    split: -1.1,
    gap: 1.1,
  }),
  fingerC: crag({
    tall: 14.2,
    wide: 8.6,
    bend: 1.6,
    seed: 8,
    nail: 1,
    chip: 1,
    split: 0.4,
    gap: 0.5,
  }),
  fingerD: crag({
    tall: 12.4,
    wide: 7.8,
    bend: 2,
    seed: 11,
    nail: 0.4,
    chip: 1,
    split: -1.7,
    gap: 0.9,
  }),
  fingerE: crag({
    tall: 11.2,
    wide: 9,
    bend: 1.3,
    seed: 14,
    nail: 0.75,
    chip: -1,
    split: 1.9,
    gap: 0.7,
  }),
  fingerMid: part([-5.8, -4.7, -0.6], [5.8, 4.7, 7.6], phalanx(10, 8, 4), {
    slack: 0.45,
    growth: { moss: 0.42, ivy: 0.04, grass: 0.12, seed: 6 },
    solids: [block(9.8, 6.6, 6.4, 'stone', { look: true })],
  }),
  ...Object.fromEntries(
    looseStakes.map((name, blows) => [
      name,
      spike({ tall: 15.5, tilt: 0.2, glow: 1, heave: 1, seed: 4, blows }),
    ]),
  ),
  stakeDriven: spike({ tall: 9, tilt: 0, glow: 0, heave: 0.5, seed: 6, blows: looseStakes.length }),
  stakeHead: part([-1.75, -1.75, 0], [1.75, 1.75, 2.1], beacon, {
    glows: [blood(0, 0, 1.4, 3, 14)],
  }),
  ribPale: part(
    [-3.7, -3.7, -0.9],
    [3.7, 4.9, 13.9],
    join(
      upheave({ rx: 1.1, ry: 1.1, reach: 1.7, high: 1.3, seed: 3 }),
      (x, y, z) => knotted(x - 0.18, y, z - 2.4, 1.13, 0.7, 3, true),
      shaft(
        [
          [-0.2, 0, -1.2],
          [0.1, 0, 1.8],
          [0.5, 0.25, 4.6],
          [0.75, 0.9, 7.4],
          [0.7, 1.9, 10],
          [0.4, 3.2, 12.3],
          [0.1, 4.2, 13.4],
        ],
        [1.25, 1.02, 0.86, 0.78, 0.68, 0.54, 0.4],
        3,
        1.7,
      ),
      (x, y, z) => {
        if (y > 0) carved(x, z - 1.75, 0.6, 3, 5)
        offering(x - 0.3, y - 2.1, z - 0.42, 6)
      },
    ),
    {
      slack: 0.3,
      growth: { moss: 0.35, ivy: 0.09, seed: 6 },
      solids: [
        ...column(1.7, 0.6, 'stone'),
        ...column(1.05, 7, 'stone'),
        ...column(0.8, 13, 'stone', { x: 0.6, y: 1.9, z0: 7 }),
      ],
    },
  ),
  ribBroken: part(
    [-3.7, -3.7, -0.9],
    [4.8, 3.7, 8.4],
    (() => {
      const root = upheave({ rx: 1.15, ry: 1.15, reach: 1.7, high: 1.2, seed: 7 })
      const stand = shaft(
          [
            [0, 0, -1.2],
            [0.1, 0, 1.8],
            [0.35, 0.2, 4.8],
            [0.5, 0.5, 7.9],
          ],
          [1.3, 1.08, 0.95, 0.88],
          7,
          1.5,
        ),
        fallen = shaft(
          [
            [1.5, 1.9, 0.3],
            [2.8, 1.7, 0.42],
            [4.1, 1.2, 0.34],
          ],
          [0.68, 0.62, 0.5],
          9,
          0.7,
        )
      return (x, y, z) => {
        root(x, y, z)
        stand(x, y, z)
        fallen(x, y, z)
        knotted(x - 0.12, y, z - 2.3, 1.17, 0.6, 6, false)
      }
    })(),
    {
      slack: 0.3,
      growth: { moss: 0.42, ivy: 0.1, seed: 9 },
      solids: [
        ...column(1.1, 7.2, 'stone'),
        ...column(1.75, 0.6, 'stone'),
        block(2.9, 1.1, 0.95, 'stone', { x: 2.8, y: 1.65, turn: -0.26 }),
      ],
    },
  ),
  boneSpur: part(
    [-2.1, -1.9, -0.6],
    [2.2, 2.1, 2.5],
    join(spur, upheave({ y: 0.12, rx: 0.72, ry: 0.55, reach: 0.95, high: 0.36, seed: 5 })),
    {
      growth: { moss: 0.35, grass: 0.2, seed: 3 },
      solids: [block(0.75, 0.7, 1.7, 'stone')],
    },
  ),
  vertebra: part(
    [-2.7, -2.7, -0.6],
    [2.7, 2.7, 3],
    join(vertebra, upheave({ rx: 1.05, ry: 1.05, reach: 1.1, high: 0.5, seed: 12 })),
    {
      slack: 0.25,
      growth: { moss: 0.48, ivy: 0.05, grass: 0.2, seed: 5 },
      solids: [block(2, 2, 2.2, 'stone')],
    },
  ),
  toothRow: part(
    [-3.9, -1.9, -0.6],
    [3.9, 1.9, 2.1],
    join(teeth, upheave({ y: 0.05, rx: 2.75, ry: 0.42, reach: 0.9, high: 0.34, seed: 14 })),
    {
      growth: { moss: 0.3, seed: 2 },
      solids: [block(5.4, 0.6, 1.4, 'stone', { y: 0.05 })],
    },
  ),
  hairTrunk: mane({ r: 0.62, tall: 12.4, seed: 3, locks: 7 }),
  hairTrunkB: mane({ r: 0.8, tall: 12.8, seed: 7, locks: 10 }),
  hairTrunkC: mane({ r: 0.5, tall: 12, seed: 11, locks: 5 }),
  hairRoot: part([-1.5, -1.5, -0.6], [1.5, 1.5, 1.6], follicle, {
    slack: 0.2,
    growth: { moss: 0.3, grass: 0.16, seed: 4 },
    solids: column(0.85, 0.65, 'flesh', { look: false }),
  }),
  hairFall: part([-1.75, -1.1, -0.1], [1.75, 1.1, 3.6], curtain(1.2, 3.6, 46, 0.085, 3), {
    limber: { from: 3.4, low: 0, give: 0.07 },
    growth: { moss: 0 },
    solids: [block(2.5, 0.45, 3.6, 'soft', { look: true })],
  }),
  hairStrand: part([-0.75, -0.85, -0.1], [0.75, 0.85, 3.6], curtain(0.16, 3.6, 7, 0.07, 8), {
    limber: { from: 3.4, low: 0, give: 0.07 },
    growth: { moss: 0 },
  }),
  bloodVein: part([-2, -0.9, -0.25], [2, 0.9, 0.5], fissure, {
    growth: { moss: 0.1 },
    glows: [-1, 1].map((x) => blood(x, 0, 0.3, 0.8, 3.2)),
  }),
  floorBreach: part([-2.45, -2.45, -0.15], [2.45, 2.45, 0.65], breach, {
    growth: { moss: 0 },
    glows: [blood(0, 0, 0.6, 2.2, 8)],
  }),
  bloodPool: part([-1.45, -1.3, -0.12], [1.45, 1.3, 0.2], pool, {
    growth: { moss: 0 },
    glows: [blood(0, 0, 0.3, 0.9, 3.6)],
  }),
  bloodSpring: part([-1.45, -1.45, -0.4], [2.6, 1.45, 1.25], spring, {
    growth: { moss: 0.2 },
    solids: [
      ...column(1.25, 0.6, 'stone', { look: false }),
      block(1.4, 0.36, 0.5, 'wood', { x: 1.75, y: 0.5 }),
    ],
    glows: [blood(0, 0, 0.8, 1.5, 5)],
  }),
  bloodSpringDry: part([-1.45, -1.45, -0.4], [2.6, 1.45, 1.25], springDry, {
    growth: { moss: 0.2 },
    solids: [
      ...column(1.25, 0.6, 'stone', { look: false }),
      block(1.4, 0.36, 0.5, 'wood', { x: 1.75, y: 0.5 }),
    ],
  }),
  bloodCrystal: part([-1.05, -1.05, -0.2], [1.05, 1.05, 1.45], crystal, {
    growth: { moss: 0 },
    solids: [block(0.8, 0.8, 0.8, 'stone')],
    glows: [blood(0, 0.3, 0.9, 1.1, 4)],
  }),
  fleshWall: part([-2, -0.8, -0.6], [2, 1.05, 3.4], fleshWall, {
    slack: 0.25,
    growth: { moss: 0 },
    solids: [block(4, 1, 3, 'flesh', { y: -0.1 })],
    glows: [blood(0, 1, 1.5, 0.5, 3)],
  }),
  fleshMound: part([-1.55, -1.5, -0.6], [1.55, 1.5, 1.15], fleshMound, {
    slack: 0.2,
    growth: { moss: 0 },
    solids: column(0.95, 0.75, 'flesh', { look: false }),
  }),
  skinDrape: part([-1.9, -0.4, -0.5], [1.9, 0.5, 2.9], drape, {
    limber: { from: 2.4, low: 0.2, give: 0.05, only: ['flesh', 'pallor'] },
    growth: { moss: 0 },
    solids: [
      block(0.16, 0.16, 2.6, 'wood', { x: -1.46 }),
      block(0.16, 0.16, 2.6, 'wood', { x: 1.46 }),
      block(2.6, 0.12, 2.2, 'soft', { z0: 0.4, look: true, y: 0.06 }),
    ],
  }),
  tendon: part([-2.6, -0.75, -0.6], [2.6, 0.75, 2.2], tendon, {
    growth: { moss: 0 },
    solids: [
      block(4, 0.3, 1.5, 'flesh', { look: false }),
      block(0.7, 0.9, 1.7, 'stone', { x: 2.05 }),
    ],
  }),
  fistRock: part(
    [-4, -4.4, -0.6],
    [4, 3.2, 3.7],
    join(fist, upheave({ y: -0.65, rx: 2.4, ry: 2, reach: 1.4, high: 0.7, seed: 8 })),
    {
      slack: 0.3,
      growth: { moss: 0.4, grass: 0.2, ivy: 0.04, seed: 3 },
      solids: [block(4.8, 3.8, 2.7, 'stone', { y: -0.6 })],
    },
  ),

  corpseCloth: part([-1.2, -0.65, -0.1], [1.25, 0.65, 0.5], shroud, { growth: { moss: 0 } }),
  corpseHeap: part([-1.95, -1.6, -0.2], [1.95, 2.05, 1.25], corpses, {
    growth: { moss: 0 },
    solids: [block(2, 1.6, 0.7, 'soft')],
  }),
  graveMound: part([-1.4, -0.85, -0.3], [1.4, 0.85, 0.65], barrow, {
    growth: { moss: 0.3, grass: 0.16, seed: 5 },
  }),
  graveMark: part([-0.65, -0.25, -0.5], [0.65, 1.65, 1.6], graveMark, {
    growth: { moss: 0.3, grass: 0.16, seed: 3 },
    solids: [block(0.2, 0.2, 1.4, 'wood', { look: false })],
  }),
  graveOpen: part([-1.55, -1.6, -0.3], [1.45, 1.2, 1.45], pit, { growth: { moss: 0 } }),
  gravestoneA: part([-0.65, -0.35, -0.5], [0.75, 1.6, 1.35], headstone(false), {
    growth: { moss: 0.5, grass: 0.16, seed: 2 },
    solids: [block(0.85, 0.24, 1.15, 'stone', { look: false })],
  }),
  gravestoneB: part([-0.75, -0.35, -0.5], [0.85, 1.6, 1.1], headstone(true), {
    growth: { moss: 0.6, ivy: 0.1, grass: 0.16, seed: 4 },
    solids: [block(0.85, 0.24, 0.8, 'stone', { look: false })],
  }),
  boneHeap: part([-1.2, -1.1, -0.15], [1.2, 1.1, 0.9], bones, {
    growth: { moss: 0 },
    solids: [block(1.2, 1, 0.4, 'stone')],
  }),
  impaled: part([-0.7, -0.6, -0.5], [0.8, 0.6, 3.4], impaled, {
    growth: { moss: 0 },
    solids: [block(0.2, 0.2, 3.2, 'wood', { look: false })],
  }),
  hangedCage: part([-0.5, -0.65, -0.5], [2, 0.7, 4.7], caged, {
    limber: { from: 4.1, low: 1.2, give: 0.03, only: ['iron', 'rust', 'bone', 'flesh', 'linen'] },
    growth: { moss: 0.1 },
    solids: [block(0.22, 0.22, 4.4, 'wood', { look: false })],
  }),
  bannerRed: part([-0.75, -0.45, -0.5], [0.95, 0.45, 4.2], standard(false, 2), {
    limber: draped(3.7, 0.9),
    growth: { moss: 0 },
    solids: [block(0.14, 0.14, 4, 'wood', { look: false })],
  }),
  bannerTorn: part([-0.55, -0.45, -0.5], [1.45, 0.45, 3.6], standard(true, 5), {
    limber: draped(2.5, 0.4, 0.15),
    growth: { moss: 0 },
    solids: [block(0.14, 0.14, 2, 'wood', { look: false, x: 0.15 })],
  }),
  spearRow: part([-1.65, -1.05, -0.3], [1.65, 1.05, 1.9], palisade, {
    growth: { moss: 0.1 },
    solids: [block(3, 0.9, 1.2, 'wood', { look: false, open: true })],
  }),
  siegeRam: part([-2.25, -1.6, -0.1], [2.75, 1.75, 2.5], ram, {
    growth: { moss: 0.25, seed: 3 },
    solids: [
      block(3.8, 1.8, 1.9, 'wood', { x: -0.15 }),
      block(0.9, 0.5, 0.95, 'metal', { x: 2.2 }),
    ],
  }),
  catapult: part([-2.5, -1.15, -0.2], [1.75, 1.7, 2.1], engine, {
    growth: { moss: 0.2, seed: 2 },
    solids: [
      block(3.4, 1.8, 0.75, 'wood'),
      block(0.4, 1.7, 2, 'wood', { x: 0.3, look: false, open: true }),
    ],
  }),
  trenchWall: part([-1.5, -0.75, -0.5], [1.5, 0.95, 2.15], revetment, {
    growth: { moss: 0.2, grass: 0.16, seed: 3 },
    solids: [block(3, 0.75, 1.75, 'wood', { y: -0.35 })],
  }),
  wagonWreck: part([-1.55, -1.5, -0.2], [2.45, 1.95, 1.8], wreck, {
    growth: { moss: 0.15 },
    solids: [block(2.6, 1.1, 1.5, 'wood', { y: 0.05 })],
  }),
  horseSkeleton: part([-1.9, -0.75, -0.15], [1.65, 1.5, 1.05], horse, { growth: { moss: 0.1 } }),
}
