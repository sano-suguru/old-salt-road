import { battered, deadArm, splinters, splitPlank } from '../forms/breakage.ts'
import { legs, rails, slats, staves } from '../forms/wreckage.ts'
import { rockOut, stairOut, tearOut } from '../forms/rise.ts'
import { cell, hit, type Form } from '../bake.ts'
import * as fit from '../forms/fittings.ts'
import * as home from '../forms/furniture.ts'
import * as tool from '../forms/tools.ts'
import {
  dangling,
  draped,
  wrap,
  type Glow,
  type Nook,
  type Part,
  type Parts,
  type Solid,
} from '../part.ts'

type Shape = (x: number, y: number, z: number) => void
// 焼く升に端を揃え、薄い板や格子の濃さが部品の置き方で変わらないようにする。
const down = (v: number) => Math.floor(v / cell + 1e-6) * cell,
  up = (v: number) => Math.ceil(v / cell - 1e-6) * cell
// 床の下を埋まったことにする。床に広げた薄い物の面を上へ向け、裏返しの暗い斑を防ぐ。
export const grounded = (shape: Shape): Form => {
  const form = wrap(shape)
  return (x, y, z) => {
    form(x, y, z)
    if (z < 0) hit.d = Math.min(hit.d, -0.04)
  }
}
const indoor = { moss: 0, shelter: () => true }
const area = (
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  h: number,
  shape: Shape,
  rest: Partial<Part> = {},
  low = 0,
): Part => ({
  lo: [down(x0), down(y0), down(low)],
  hi: [up(x1), up(y1), up(h)],
  form: wrap(shape),
  slack: 0.08,
  growth: indoor,
  ...rest,
})
// 原点が中央にある物。w と d は全幅。
const flat = (w: number, d: number, h: number, shape: Shape) => ({
  ...thing(w, d, h, shape),
  form: grounded(shape),
})
const thing = (w: number, d: number, h: number, shape: Shape, rest: Partial<Part> = {}) =>
  area(-w / 2, w / 2, -d / 2, d / 2, h, shape, rest)
const solid = (w: number, d: number, z1: number, rest: Partial<Solid> = {}): Solid => ({
  x: 0,
  y: 0,
  w,
  d,
  z0: 0,
  z1,
  stuff: 'wood',
  ...rest,
})
const one = (w: number, d: number, z1: number, rest: Partial<Solid> = {}) => ({
  solids: [solid(w, d, z1, rest)],
})
// 物を置ける所。形に付いている小物を避けて選ぶ。
const tops = (z: number, ...spots: (readonly [number, number])[]): Nook[] =>
  spots.map(([x, y]) => ({ x, y, z, turn: 0, room: '', use: 'top' }))
const flame = (x: number, y: number, z: number, power = 0.55, reach = 4.5): Glow => ({
  x,
  y,
  z,
  kind: 'candle',
  power,
  reach,
  flame: 0.05,
})
// 近くに並ぶ蝋燭は、先頭だけが周りを照らし、残りは炎だけを見せる。
const cluster = (
  spots: readonly (readonly [number, number, number])[],
  power: number,
  reach: number,
) => spots.map(([x, y, z], i) => flame(x, y, z, i ? 0 : power, i ? 0 : reach))
const outdoors = { moss: 0.1 }

// 戸と雨戸。蝶番の下端が原点。
const hinged = (
  w: number,
  h: number,
  shape: Shape,
  rest: Partial<Solid> = {},
  growth: Part['growth'] = indoor,
) =>
  area(-cell, w + cell, -0.167, 0.167, h, shape, {
    growth,
    solids: [{ x: w / 2, y: 0, w, d: 0.1, z0: 0, z1: h, stuff: 'wood', ...rest }],
  })
const pane = (shape: Shape) =>
  thing(1.02, 0.17, 1, shape, {
    solids: [solid(1, 0.06, 1, { stuff: 'metal', look: false })],
  })

// 傷み具合の付いた戸。名前の末尾の数が段階で、4 は破れた後の残り。
const worn = (
  name: string,
  w: number,
  h: number,
  n: number,
  seed: number,
  shape: Shape,
  growth: Part['growth'] = indoor,
): Parts =>
  Object.fromEntries(
    ([1, 2, 3, 4] as const).map((stage) => [
      name + stage,
      hinged(w, h, battered(shape, { w, h, n, seed }, stage), {}, growth),
    ]),
  )

export const furniture: Parts = {
  door: hinged(1, 2, fit.door),
  doorOld: hinged(1, 2, fit.doorOld),
  doorIron: hinged(1, 2, fit.doorIron, { stuff: 'metal' }),
  doorCell: hinged(1, 2, fit.doorCell, { stuff: 'metal', look: false, open: true }),
  gate: hinged(1.2, 2.6, fit.gate, {}, outdoors),
  shutter: hinged(0.5, 1, fit.shutter),
  ...worn('door', 1, 2, 5, 3, fit.door),
  ...worn('doorOld', 1, 2, 5, 8, fit.doorOld),
  ...worn('gate', 1.2, 2.6, 6, 5, fit.gate, outdoors),
  ...worn('shutter', 0.5, 1, 3, 6, fit.shutter),
  plank1: thing(1.33, 0.25, 0.33, splitPlank(1), one(1.2, 0.08, 0.2, { look: false })),
  plank2: area(-0.67, 0.67, -0.17, 0.17, 0.33, splitPlank(2), {}, -0.13),
  splintersA: flat(1.7, 1.3, 0.2, splinters(0, 3)),
  splintersB: flat(1.7, 1.3, 0.4, splinters(5, 7)),
  brokenStaves: flat(1.75, 1.6, 0.5, staves),
  brokenSlats: flat(1.6, 1.5, 0.62, slats),
  brokenLegs: flat(1.7, 1.45, 0.75, legs),
  brokenRails: flat(2.7, 1.3, 0.75, rails),
  deadArm: area(-0.34, 1, -0.29, 0.25, 0.17, deadArm(0.1), {}, -0.25),
  deadArmGrip: area(-0.34, 1, -0.29, 0.25, 0.17, deadArm(0.95), {}, -0.33),
  plank: thing(1.33, 0.17, 0.25, fit.plank, one(1.2, 0.08, 0.2, { look: false })),
  barricade: area(-1.25, 1.33, -0.75, 0.7, 1.75, home.barricade, {
    solids: [
      solid(2.1, 0.75, 0.95, { look: true }),
      solid(0.6, 0.5, 1.6, { x: 0.3, z0: 0.95, look: false, open: true }),
    ],
  }),
  windowPane: pane(fit.windowPane),
  windowShade0: pane(fit.windowShade(-1.0)),
  windowShade1: pane(fit.windowShade(-0.67)),
  windowShade2: pane(fit.windowShade(-0.33)),
  windowShade3: pane(fit.windowShade(0.0)),
  windowShade4: pane(fit.windowShade(0.33)),
  windowShade5: pane(fit.windowShade(0.67)),
  windowShade6: pane(fit.windowShade(1.0)),
  curtain: thing(1.5, 0.33, 2.17, fit.curtain, one(1.1, 0.1, 2, { stuff: 'soft', open: true })),

  bed: thing(1.25, 2.17, 1.1, home.bed, one(1.05, 2, 0.5, { look: false })),
  bedRich: thing(1.92, 2.25, 2.25, home.bedRich, one(1.65, 2.1, 0.55, { look: false })),
  cot: thing(0.92, 2.17, 0.62, home.cot, one(0.7, 1.85, 0.44, { look: false })),
  straw: flat(1.5, 2.42, 0.33, home.straw),
  table: thing(1.5, 0.92, 1, home.table, {
    ...one(1.36, 0.78, 0.77),
    nooks: tops(0.77, [-0.45, -0.1], [-0.4, 0.22], [0.42, -0.18], [0.02, 0.0]),
  }),
  tableLong: thing(2.75, 1, 0.96, home.tableLong, {
    ...one(2.5, 0.82, 0.76),
    nooks: tops(0.76, [-1.05, 0.1], [-0.6, -0.15], [-0.2, 0.12], [0.1, -0.2], [0.95, -0.2]),
  }),
  tableRound: thing(1.17, 1.17, 1, home.tableRound, {
    ...one(0.9, 0.9, 0.77),
    nooks: tops(0.77, [-0.1, 0.2], [0.12, -0.22]),
    glows: [flame(-0.2, -0.16, 0.92)],
  }),
  bench: thing(1.42, 0.42, 0.5, home.bench, {
    ...one(1.25, 0.3, 0.45),
    nooks: tops(0.46, [-0.3, 0], [0.3, 0]),
  }),
  stool: thing(0.5, 0.5, 0.5, home.stool, { ...one(0.36, 0.36, 0.45), nooks: tops(0.46, [0, 0]) }),
  chair: thing(0.5, 0.67, 1.08, home.chair, {
    ...one(0.42, 0.42, 0.48),
    nooks: tops(0.47, [0, 0.02]),
  }),
  chairBroken: thing(1.33, 1.25, 0.5, home.chairBroken, one(0.75, 0.45, 0.4)),
  cupboard: thing(1.25, 0.75, 1.75, home.cupboard, {
    ...one(1.05, 0.45, 1.7),
    nooks: tops(1.72, [-0.25, 0], [0.25, 0]),
  }),
  cupboardOpen: area(-0.8, 0.75, -0.3, 0.75, 1.75, home.cupboardOpen, {
    ...one(1.05, 0.45, 1.7),
    nooks: tops(0.88, [-0.3, 0.12], [0.3, 0.12]),
  }),
  shelf: thing(1.17, 0.42, 1.65, home.shelf, {
    ...one(1.05, 0.34, 1.6),
    nooks: tops(1.35, [-0.22, 0.03]),
  }),
  shelfBooks: area(-0.63, 0.63, -0.25, 0.5, 1.92, home.shelfBooks, one(1.12, 0.36, 1.9)),
  chest: thing(0.92, 0.67, 0.62, home.chest, one(0.84, 0.5, 0.55)),
  wardrobe: thing(1.33, 0.75, 2.17, home.wardrobe, one(1.15, 0.6, 2, { look: true })),
  wardrobeOpen: area(
    -0.95,
    1.1,
    -0.38,
    0.92,
    2.08,
    home.wardrobeOpen,
    one(1.15, 0.6, 2, { look: true }),
  ),
  cradle: thing(1, 1.08, 0.92, home.cradle, one(0.6, 0.85, 0.55, { look: false })),
  rug: flat(1.92, 1.42, 0.33, home.rug),
  puddleRug: flat(1.75, 1, 0.13, home.puddleRug),
  painting: area(-0.42, 0.42, -0.1, 0.1, 0.92, home.painting),
  clothLine: thing(2.92, 0.5, 2, home.clothLine, {
    limber: draped(1.8, 0.5, 0.26),
    growth: outdoors,
    solids: [solid(0.12, 0.12, 1.9, { x: -1.32 }), solid(0.12, 0.12, 1.9, { x: 1.32 })],
  }),
  desk: thing(1.25, 0.83, 1.33, home.desk, {
    ...one(1.1, 0.65, 0.82),
    nooks: tops(1.13, [-0.1, -0.26], [0.25, -0.26]),
    glows: [flame(-0.42, -0.26, 1.28)],
  }),
  lectern: thing(0.75, 0.67, 1.42, home.lectern, one(0.5, 0.4, 1.2)),
  altar: thing(1.92, 1, 1.33, home.altar, {
    ...one(1.8, 0.8, 1, { stuff: 'stone' }),
    nooks: tops(1, [-0.35, 0.05], [0.3, 0.05], [0.6, 0.16]),
    glows: cluster(
      [
        [-0.66, -0.12, 1.25],
        [0.62, -0.12, 1.17],
      ],
      0.8,
      5.5,
    ),
  }),
  pew: thing(1.92, 0.67, 1.08, home.pew, {
    ...one(1.8, 0.5, 0.95),
    nooks: tops(0.48, [-0.5, 0.03], [0, 0.03]),
  }),
  mirror: thing(1.17, 0.83, 2.25, home.mirror, one(0.95, 0.4, 2, { stuff: 'metal', look: true })),
  organ: area(-0.55, 0.83, -0.3, 0.42, 1.33, home.organ, one(1.2, 0.5, 1.1, { x: 0.1 })),
  coffin: thing(0.92, 2, 0.58, home.coffin, one(0.75, 1.9, 0.48)),
  coffinOpen: area(-0.46, 1, -1.1, 1.1, 0.92, home.coffinOpen, {
    ...one(0.75, 1.9, 0.4),
    nooks: tops(0.14, [0, 0.2]),
  }),
  bier: thing(1.08, 2.42, 0.92, home.bier, one(0.75, 2, 0.75, { stuff: 'flesh', look: false })),

  hearth: thing(1.58, 1.17, 1.33, fit.hearth, {
    ...one(1.44, 1, 0.45, { stuff: 'stone' }),
    glows: [{ x: 0, y: 0.1, z: 0.36, kind: 'fire', power: 1.7, reach: 7, flame: 0.28 }],
  }),
  stove: thing(1.25, 1.5, 1.96, fit.stove, {
    ...one(1, 0.8, 1.05, { stuff: 'stone' }),
    nooks: tops(1.04, [-0.16, 0.04]),
    glows: [{ x: -0.06, y: 0.24, z: 0.36, kind: 'fire', power: 1, reach: 5, flame: 0.13 }],
  }),
  kettle: thing(0.75, 0.42, 0.42, tool.kettle),
  cauldron: thing(0.92, 0.83, 1, tool.cauldron, one(0.62, 0.62, 0.62, { stuff: 'metal' })),
  washtub: thing(1.17, 1.08, 0.46, tool.washtub, one(0.85, 0.75, 0.36, { look: false })),
  bucket: thing(0.58, 0.58, 0.5, fit.bucket, one(0.28, 0.28, 0.28, { look: false })),
  wellhead: area(-1, 1.08, -0.83, 0.83, 2.33, fit.wellhead, {
    growth: { moss: 0.4, seed: 3 },
    solids: [
      solid(1.3, 1.3, 0.8, { stuff: 'stone' }),
      solid(0.12, 0.14, 2.2, { x: -0.62, z0: 0.8 }),
      solid(0.12, 0.14, 2.2, { x: 0.62, z0: 0.8 }),
    ],
  }),
  trough: thing(1.92, 0.75, 0.58, fit.trough, {
    ...one(1.7, 0.6, 0.5, { look: false }),
    growth: { moss: 0.3, seed: 5 },
  }),
  workbench: thing(1.75, 1.75, 1.25, tool.workbench, {
    ...one(1.6, 0.7, 0.86),
    nooks: tops(0.86, [-0.4, 0.1], [0.55, -0.1], [-0.05, 0.05]),
  }),
  anvil: thing(1, 0.75, 0.92, tool.anvil, one(0.5, 0.42, 0.77, { stuff: 'metal' })),
  forge: area(-0.96, 0.96, -0.67, 0.75, 2.62, tool.forge, {
    solids: [
      solid(1.62, 1.06, 0.85, { stuff: 'stone' }),
      solid(1.62, 0.75, 2.5, { y: -0.17, z0: 1.4, stuff: 'metal' }),
      solid(1.62, 0.22, 1.4, { y: -0.42, z0: 0.85, stuff: 'stone' }),
    ],
    glows: [{ x: -0.05, y: 0, z: 0.94, kind: 'fire', power: 1.9, reach: 7, flame: 0.2 }],
  }),
  bellows: thing(1.83, 0.75, 1, tool.bellows, one(1.1, 0.55, 0.75)),
  grindstone: thing(1.33, 1, 1, tool.grindstone, one(0.8, 0.4, 0.9, { stuff: 'stone' })),
  loom: area(
    -0.83,
    0.83,
    -0.58,
    1.08,
    1.67,
    tool.loom,
    one(1.45, 0.85, 1.55, { look: false, open: true }),
  ),
  spinningWheel: thing(
    1.33,
    0.5,
    1.17,
    tool.spinningWheel,
    one(1, 0.3, 0.9, { look: false, open: true }),
  ),
  butcherBlock: thing(0.92, 0.75, 1, tool.butcherBlock, {
    ...one(0.82, 0.62, 0.77),
    nooks: tops(0.76, [0.2, 0.15]),
  }),
  dryingRack: thing(
    2,
    0.75,
    1.75,
    tool.dryingRack,
    one(1.7, 0.4, 1.6, { look: false, open: true }),
  ),
  herbRack: thing(
    2,
    0.84,
    2.17,
    (x, y, z) => {
      tool.herbRack(x, y, z)
      fit.lamp(x + 0.68, y - 0.21, z - 1.45)
    },
    {
      ...one(1.7, 0.4, 1.6, { look: false, open: true }),
      glows: [{ x: -0.68, y: 0.21, z: 1.58, kind: 'fire', power: 0.72, reach: 4, flame: 0 }],
    },
  ),
  herbShelf: thing(1.42, 0.67, 1.75, tool.herbShelf, one(1.1, 0.36, 1.7)),
  alembic: thing(1.17, 0.75, 1.12, tool.alembic, one(0.95, 0.5, 1)),
  armorStand: thing(1, 0.58, 1.75, tool.armorStand, one(0.5, 0.35, 1.65, { stuff: 'metal' })),
  weaponRack: thing(
    1.5,
    0.58,
    1.92,
    tool.weaponRack,
    one(1.35, 0.35, 1.3, { look: false, open: true }),
  ),
  chopBlock: thing(1.33, 1.42, 0.92, tool.chopBlock, one(0.5, 0.5, 0.4)),

  candelabra: thing(0.92, 0.75, 1.75, fit.candelabra, {
    ...one(0.2, 0.2, 1.6, { stuff: 'metal', look: false, open: true }),
    glows: cluster(
      fit.branches.map(([x, y, z]) => [x + 0.03, y, z + 0.17] as const).toReversed(),
      1.7,
      8,
    ),
  }),
  candle: thing(0.42, 0.25, 0.25, fit.candle, { glows: [flame(0, 0, 0.23)] }),
  candles: thing(0.92, 0.58, 0.42, fit.candles, {
    glows: cluster(
      fit.candleSpots.slice(0, 6).map((c) => [c.x, c.y, c.h + 0.05] as const),
      0.9,
      5.5,
    ),
  }),
  // 原点は輪の高さで、天井の鎖が上へ1.2 m伸びる。
  lanternHook: area(-0.17, 0.17, -0.05, 0.54, 2.25, fit.lanternHook, {
    limber: dangling,
    glows: [{ x: 0, y: 0.36, z: 1.85, kind: 'fire', power: 1, reach: 6.5, flame: 0 }],
  }),
  lanternPost: area(-0.26, 0.28, -0.34, 0.54, 2.4, fit.lanternPost, {
    limber: dangling,
    solids: [{ x: 0, y: -0.06, w: 0.2, d: 0.2, z0: 0, z1: 2.2, look: false }],
    glows: [{ x: 0, y: 0.36, z: 1.85, kind: 'fire', power: 1, reach: 6.5, flame: 0 }],
  }),
  sconce: area(-0.17, 0.17, -0.05, 0.33, 1.83, fit.sconce, {
    glows: [flame(0, 0.17, 1.77, 0.7, 5)],
  }),

  sack: thing(0.67, 0.58, 0.71, tool.sack, one(0.45, 0.4, 0.55, { stuff: 'soft' })),
  sacks: thing(1.33, 1.25, 0.67, tool.sacks, one(1, 0.75, 0.5, { stuff: 'soft' })),
  crateOpen: area(-0.54, 0.5, -0.4, 0.58, 0.71, tool.crateOpen, {
    ...one(0.8, 0.64, 0.5),
    nooks: tops(0.3, [0, 0]),
  }),
  basket: thing(0.67, 0.58, 0.67, tool.basket, {
    ...one(0.4, 0.36, 0.28),
    nooks: tops(0.17, [0, 0]),
  }),
  hayBale: thing(2, 1.08, 0.62, tool.hayBale, one(1, 0.55, 0.5, { stuff: 'soft' })),
  hayStack: thing(2.5, 2.5, 2.58, tool.hayStack, one(1.6, 1.6, 1.5, { stuff: 'soft', look: true })),
  woodpile: thing(1.83, 1.25, 1.12, tool.woodpile, { ...one(1.6, 0.55, 0.8), growth: outdoors }),
  ropeCoil: flat(1, 0.75, 0.29, tool.ropeCoil),

  stairOut: stairOut(),
  rockOut: rockOut(),
  tearOut: tearOut(),
  ladder: {
    ...thing(0.62, 0.25, 2.75, fit.ladder(2.75)),
    climbs: [{ x: 0, y: 0, z0: 0, z1: 2.75, turn: -Math.PI / 2 }],
  },
  ladderLong: {
    ...thing(0.62, 0.25, 5.5, fit.ladder(5.5)),
    climbs: [{ x: 0, y: 0, z0: 0, z1: 5.5, turn: -Math.PI / 2 }],
  },
  chainPost: area(-0.21, 1.17, -0.25, 0.42, 1, fit.chainPost, {
    ...one(0.18, 0.18, 0.9),
    growth: outdoors,
  }),
  cage: area(-0.71, 0.75, -0.6, 1.08, 1.33, fit.cage, {
    solids: [
      solid(1.25, 0.08, 1.25, { y: -0.48, stuff: 'metal', look: false, open: true }),
      solid(0.08, 1, 1.25, { x: -0.6, stuff: 'metal', look: false, open: true }),
      solid(0.08, 1, 1.25, { x: 0.6, stuff: 'metal', look: false, open: true }),
      solid(0.32, 0.08, 1.25, { x: -0.46, y: 0.48, stuff: 'metal', look: false, open: true }),
      solid(0.32, 0.08, 1.25, { x: 0.46, y: 0.48, stuff: 'metal', look: false, open: true }),
    ],
  }),
  stocks: thing(1.5, 0.83, 1.42, fit.stocks, {
    ...one(1.35, 0.2, 1.2, { look: false }),
    growth: outdoors,
  }),
  winch: thing(1.5, 1.42, 1.33, fit.winch, one(1.3, 0.7, 1)),
  bellSmall: area(-0.21, 0.25, -0.05, 0.5, 2.29, fit.bellSmall),
  bellHammer: thing(1.42, 1.17, 1.92, fit.bellHammer, {
    solids: [
      solid(0.14, 0.7, 1.7, { x: -0.5, look: false }),
      solid(0.14, 0.7, 1.7, { x: 0.5, look: false }),
      solid(0.45, 0.75, 0.65, { y: 0.2, stuff: 'metal' }),
    ],
  }),

  scarecrow: area(
    -0.92,
    0.83,
    -0.33,
    0.33,
    2,
    tool.scarecrow,
    {
      ...one(0.35, 0.3, 1.7, { stuff: 'soft', look: false }),
      growth: outdoors,
      limber: { from: 1, give: 0.08, only: ['linen', 'cloth', 'hay'] },
    },
    -0.1,
  ),
  beehive: thing(0.83, 0.75, 1.08, tool.beehive, { ...one(0.6, 0.55, 0.95), growth: outdoors }),
  henhouse: area(-0.75, 0.75, -0.62, 1.08, 1.33, tool.henhouse, {
    ...one(1.05, 0.9, 1.2),
    growth: outdoors,
  }),
  kennel: area(-0.62, 0.62, -0.67, 0.92, 0.88, tool.kennel, {
    ...one(0.85, 0.95, 0.75),
    growth: outdoors,
  }),
  handcart: area(-0.75, 1.62, -0.67, 0.67, 1, tool.handcart, {
    ...one(1.35, 1.1, 0.85, { look: false }),
    nooks: tops(0.55, [-0.4, -0.15], [-0.05, 0.15], [0.35, -0.1]),
  }),
  boat: area(-1.83, 2, -0.75, 0.75, 0.96, tool.boat, {
    ...one(3.4, 1.1, 0.55, { look: false }),
    floors: [{ x: -0.1, y: 0, w: 2.9, d: 0.8, z: 0.12, stuff: 'wood' }],
    growth: { moss: 0, shelter: (_x, _y, z) => z > 0.2 },
  }),
  oar: flat(2.25, 0.25, 0.13, tool.oar),

  potShards: flat(1.25, 1.17, 0.25, tool.potShards),
  pots: thing(1, 0.92, 0.58, tool.pots, one(0.75, 0.55, 0.45, { stuff: 'stone' })),
  bottles: flat(0.92, 0.75, 0.42, tool.bottles),
  bones: flat(1.42, 0.92, 0.25, tool.bones),
  skulls: flat(1.17, 1, 0.46, tool.skulls),
  bookPile: area(-0.38, 0.75, -0.3, 0.38, 0.42, tool.bookPile),
}
