import type { Growth } from '../bake.ts'
import {
  alder,
  apple,
  bareOak,
  barePine,
  birch,
  broad,
  pine,
  sapling,
  spruce,
  thorn,
  willow,
  type Plant,
} from '../forms/trees.ts'
import {
  bramble,
  cabbage,
  cattail,
  fern,
  flowers,
  hedge,
  ivyMat,
  leafPile,
  lily,
  log,
  mossMound,
  mushroomBig,
  mushroomRing,
  nettle,
  reeds,
  roots,
  shelf,
  shrub,
  stubble,
  stump,
  sward,
  thistle,
  turnip,
  weed,
  wheat,
} from '../forms/plants.ts'
import {
  cairn,
  cliff,
  corner,
  outcrop,
  scree,
  standing as monolith,
  stones,
} from '../forms/rocks.ts'
import { shade } from '../forms/trees.ts'
import { small, wrap, type Part, type Parts, type Solid } from '../part.ts'
import { tone } from '../tones.ts'

const trunk = (r: number, tall: number, look = true): Solid[] => [
  { x: 0, y: 0, w: r * 1.8, d: r * 1.8, z0: -0.6, z1: tall, look, stuff: 'wood' },
]
const standing = (p: Plant, r: number, tall: number, growth: Growth = {}): Part => ({
  ...p,
  form: wrap(p.form),
  growth: { moss: 0.35, ...growth },
  slack: 0.1,
  solids: trunk(r, tall, r > 0.12),
})
// 踏み込める草。当たり判定は付けない。
const herb = (p: Plant, growth: Growth = {}): Part => ({
  ...p,
  form: wrap(p.form),
  growth: { moss: 0, ...growth },
  slack: 0.08,
})
// 地面の下から測ると背の低い物も目を遮るので、地上の高さで決める。
const bulk = (
  w: number,
  d: number,
  z1: number,
  stuff: Solid['stuff'] = 'wood',
  look = z1 > 1.5,
): Solid[] => [{ x: 0, y: 0, w, d, z0: -0.6, z1, stuff, look }]
// 岩。根元は地面へ埋める。
const rock = (
  r: number,
  h: number,
  form: Part['form'],
  solids: Solid[],
  growth: Growth = {},
): Part => ({
  lo: [-r, -r, -0.6],
  hi: [r, r, h],
  form,
  slack: 0.16,
  growth: { moss: 0.45, ...growth },
  solids,
})
const bluff = (tall: number, seed: number): Part => ({
  lo: [-3.04, -1.35, -0.6],
  hi: [3.04, 2.2, tall + 0.4],
  form: wrap(cliff(tall, seed)),
  slack: 0.3,
  growth: { moss: 0.4, ivy: 0.05, grass: 0.4, seed },
  solids: [{ x: 0, y: -0.3, w: 6, d: 2, z0: -0.6, z1: tall, stuff: 'stone' }],
})
export const nature: Parts = {
  oakB: standing(broad(11, [tone.moss], tone.ivy), 0.42, 4, { ivy: 0.1, seed: 3 }),
  oakC: standing(
    broad(24, [tone.hay, tone.russet, tone.russet], tone.russet, {
      tall: 5.8,
      count: 8,
      lean: 0.8,
    }),
    0.42,
    4,
  ),
  oakDead: standing(bareOak(31), 0.5, 4, { ivy: 0.08, moss: 0.5, seed: 5 }),
  birch: standing(birch(5, 1), 0.15, 6, { moss: 0 }),
  birchB: standing(birch(9, 3), 0.3, 6, { moss: 0 }),
  pine: standing(spruce(3, 9, 1.75), 0.24, 6, { moss: 0.2 }),
  pineB: standing(pine(8), 0.3, 6, { moss: 0.1 }),
  pineDead: standing(barePine(6), 0.25, 5, { moss: 0.5, seed: 2 }),
  willow: standing(willow(4), 0.5, 3.4, { moss: 0.6, seed: 4 }),
  alder: standing(alder(7), 0.4, 4, { moss: 0.5 }),
  thornTree: standing(thorn(3), 0.3, 2, { moss: 0.1 }),
  appleTree: standing(apple(5), 0.24, 3, { moss: 0.4 }),
  sapling: standing(sapling(2), 0.05, 1.6, { moss: 0 }),

  stump: small(0.95, 0.95, stump, {
    lo: [-0.95, -0.95, -0.5],
    growth: { moss: 0.62, seed: 2 },
    solids: bulk(0.7, 0.7, 0.6),
  }),
  logFallen: {
    lo: [-2.35, -0.9, -0.3],
    hi: [2.35, 0.95, 1.2],
    form: wrap(log(2, 0.34, 0, 3)),
    growth: { moss: 0.6, seed: 4 },
    slack: 0.1,
    solids: bulk(3.9, 0.6, 0.65),
  },
  logHollow: {
    lo: [-2.05, -1.2, -0.3],
    hi: [2.05, 1.2, 1.7],
    form: wrap(log(1.7, 0.66, 0.5, 7)),
    growth: { moss: 0.55, seed: 9 },
    slack: 0.1,
    // 筒の両側だけを塞ぎ、端から這い込めるようにする。
    solids: [-0.6, 0.6].map((y) => ({
      x: 0,
      y,
      w: 3.2,
      d: 0.16,
      z0: -0.3,
      z1: 1.2,
      look: false,
      stuff: 'wood' as const,
    })),
    nooks: [{ x: 0, y: 0, z: 0.1, turn: 0, room: '', use: 'hide' }],
  },
  hedge: { ...herb(hedge(3, false)), solids: bulk(2, 0.7, 1.5, 'soft', true) },
  hedgeEnd: { ...herb(hedge(6, true)), solids: bulk(1.5, 0.7, 1.5, 'soft', true) },
  bush: {
    ...herb(shrub(4, 0.78, 1.15, tone.moss, tone.ivy)),
    solids: bulk(0.5, 0.5, 0.9, 'soft', false),
  },
  bushRed: {
    ...herb(shrub(9, 0.7, 1, tone.russet, tone.russet)),
    solids: bulk(0.5, 0.5, 0.8, 'soft', false),
  },
  bramble: herb(bramble(5)),
  fern: herb(fern(2, [[0, 0, 0.72]])),
  ferns: herb(
    fern(
      6,
      [
        [-0.45, -0.3, 0.8],
        [0.5, -0.1, 0.66],
        [-0.05, 0.5, 0.72],
      ],
      (q) => (q < 0.2 ? tone.hay : tone.moss),
    ),
  ),
  tallGrass: herb(
    sward(3, {
      r: 0.8,
      tall: 1.1,
      clumps: 22,
      blades: 34,
      bands: [tone.moss, tone.moss, tone.hay],
      seeds: 0.03,
    }),
  ),
  tallGrassB: herb(
    sward(8, {
      r: 0.8,
      tall: 1.05,
      clumps: 18,
      blades: 34,
      bands: [tone.hay, tone.hay, tone.moss],
      seeds: 0.09,
      spread: 0.5,
    }),
  ),
  reeds: herb(reeds(4, 0.08, 62)),
  reedsB: herb(reeds(9, 0.34, 44)),
  cattail: herb(cattail(3)),
  waterWeed: herb(weed(3)),
  lily: herb(lily(5)),
  nettle: herb(nettle(4)),
  thistle: herb(thistle(6)),
  flowersWhite: herb(flowers(3, 95, (q) => shade(tone.linen, 0.72 + 0.25 * q))),
  flowersPale: herb(
    flowers(8, 80, (q) => (q < 0.5 ? shade(tone.linen, 0.85) : shade(tone.cloth, 0.7 + 0.28 * q))),
  ),
  wheat: herb(wheat(2, false)),
  wheatDead: herb(wheat(5, true)),
  cabbagePatch: herb(cabbage(4)),
  turnipPatch: herb(turnip(3)),
  bareCrop: herb(stubble(4)),
  mushroomRing: herb(mushroomRing(4)),
  mushroomShelf: herb(shelf(3)),
  mushroomBig: { ...herb(mushroomBig(2), { moss: 0.4 }), solids: bulk(0.3, 0.3, 1, 'soft', false) },
  ivyMat: herb(ivyMat(3)),
  mossMound: small(1.15, 0.65, mossMound(2), { growth: { moss: 0, grass: 0.32, seed: 3 } }),
  rootTangle: { ...herb(roots(4), { moss: 0.5 }), solids: bulk(1.6, 1.6, 0.35, 'wood', false) },
  leafPile: herb(leafPile(3)),

  rockA: rock(0.95, 0.95, wrap(outcrop(0.62, 3, 2)), bulk(1, 0.8, 0.6, 'stone'), { seed: 1 }),
  rockB: rock(1.15, 1.1, wrap(outcrop(0.72, 8, 3)), bulk(1.2, 1, 0.7, 'stone'), {
    seed: 2,
    grass: 0.2,
  }),
  rockC: rock(
    1.1,
    1.3,
    wrap(
      stones([
        { z: 0.45, a: 0.6, b: 0.45, c: 0.75, tilt: 0.3, turn: 0.5, seed: 31 },
        { x: 0.5, y: 0.4, z: 0.12, a: 0.36, b: 0.3, c: 0.26, turn: 1.4, seed: 34 },
      ]),
    ),
    bulk(1, 0.8, 1, 'stone'),
    { seed: 3 },
  ),
  rockBig: rock(2.4, 2.4, wrap(outcrop(1.6, 5, 4)), bulk(2.6, 2.1, 1.7, 'stone'), {
    seed: 4,
    moss: 0.5,
    grass: 0.2,
    ivy: 0.04,
  }),
  rockBigB: rock(
    2.4,
    2.9,
    wrap(
      stones([
        { z: 0.9, a: 1.5, b: 0.95, c: 1.75, tilt: 0.32, turn: 0.7, seed: 41, count: 16 },
        { x: -0.9, y: 0.8, z: 0.4, a: 0.95, b: 0.75, c: 0.7, turn: 2, tilt: -0.2, seed: 43 },
        { x: 1.1, y: 0.9, z: 0.12, a: 0.5, b: 0.42, c: 0.34, turn: 0.4, seed: 47 },
      ]),
    ),
    bulk(2.3, 1.9, 2.1, 'stone'),
    { seed: 7, moss: 0.4 },
  ),
  slab: rock(
    1.6,
    0.75,
    wrap(
      stones([
        { z: 0.16, a: 1.4, b: 0.95, c: 0.26, tilt: 0.1, turn: 0.4, seed: 51, count: 16 },
        { x: 1, y: 0.7, z: 0.05, a: 0.4, b: 0.3, c: 0.17, turn: 1.1, seed: 53 },
      ]),
    ),
    bulk(2, 1.4, 0.35, 'stone'),
    { seed: 5, moss: 0.35, grass: 0.2 },
  ),
  scree: rock(1.85, 0.95, wrap(scree(3)), bulk(2.2, 1.4, 0.4, 'stone'), { moss: 0.2 }),
  standingStone: rock(0.9, 2.5, wrap(monolith), bulk(0.85, 0.55, 2.1, 'stone'), {
    seed: 6,
    moss: 0.5,
  }),
  cairn: rock(0.9, 1.25, wrap(cairn), bulk(0.8, 0.7, 0.9, 'stone'), { moss: 0.35 }),
  cliffA: bluff(4, 2),
  cliffB: bluff(4, 5),
  cliffC: bluff(4, 9),
  cliffTall: bluff(8, 7),
  cliffCorner: {
    lo: [-3.04, -3.04, -0.6],
    hi: [2, 2, 4.4],
    form: wrap(corner(4, 4)),
    slack: 0.3,
    growth: { moss: 0.4, ivy: 0.05, grass: 0.4, seed: 4 },
    solids: [
      { x: -1.2, y: -0.3, w: 3.6, d: 2, z0: -0.6, z1: 4, stuff: 'stone' },
      { x: -0.3, y: -1.2, w: 2, d: 3.6, z0: -0.6, z1: 4, stuff: 'stone' },
    ],
  },
}
