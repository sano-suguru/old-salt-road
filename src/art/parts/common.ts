import { lampBlood, lampEmpty, lampNiche, lampOld, lampOldEmpty } from '../forms/veins.ts'
import { barrel, boulder, brazier, cart, crate, joist, lamppost, tomb } from '../forms/town.ts'
import { offering } from '../forms/prayer.ts'
import { stain, wallPrint } from '../forms/stains.ts'
import { tree } from '../forms/trees.ts'
import { small, wrap, type Parts } from '../part.ts'
import { tone } from '../tones.ts'

// 円い物の当たり判定は、内側に収まる四角で近づける。
const round = (r: number, z1: number, look = false) => [
  { x: 0, y: 0, w: r * 1.7, d: r * 1.7, z0: 0, z1, look, stuff: 'wood' as const },
]
const oak = tree(1),
  maple = tree(4)

const blot = (seed: number, size: number) => ({
  lo: [-size - 0.1, -size - 0.1, -0.05] as const,
  hi: [size + 0.1, size + 0.1, 0.08] as const,
  form: wrap(stain(seed, size)),
  growth: { moss: 0 },
})

export const common: Parts = {
  stainA: blot(1, 0.16),
  stainB: blot(2, 0.26),
  stainC: blot(3, 0.42),
  stainD: blot(4, 0.66),
  // 原点は掌の中央。+y が壁の外を向く。
  wallPrint: {
    lo: [-0.72, -0.06, -0.86],
    hi: [0.72, 0.08, 0.82],
    form: wrap(wallPrint),
    growth: { moss: 0 },
  },
  barrel: small(0.45, 1.1, barrel, { solids: round(0.34, 1) }),
  crate: small(0.5, 0.85, crate, { solids: round(0.42, 0.76) }),
  cart: {
    lo: [-2.5, -1.2, -0.1],
    hi: [1.5, 1.2, 1.7],
    form: wrap(cart),
    growth: { moss: 0.1 },
    slack: 0.08,
    solids: [{ x: -0.1, y: 0, w: 2.7, d: 1.7, z0: 0, z1: 1.3, look: false, stuff: 'wood' }],
  },
  lamppost: {
    lo: [-0.3, -0.2, -0.1],
    hi: [0.4, 1.2, 3.3],
    form: wrap(lamppost),
    slack: 0.08,
    solids: round(0.12, 3),
    glows: [{ x: 0, y: 0.9, z: 2.55, kind: 'fire', power: 1.15, reach: 8, flame: 0 }],
  },
  lampBlood,
  lampEmpty,
  lampOld,
  lampOldEmpty,
  lampNiche,
  offering: small(0.45, 0.4, offering, { growth: { moss: 0.1 } }),
  brazier: small(0.6, 1.5, brazier, {
    solids: round(0.4, 1.2),
    glows: [{ x: 0, y: 0, z: 1.6, kind: 'fire', power: 2.1, reach: 6, flame: 0.3 }],
  }),
  tomb0: small(1.6, 1.3, tomb(0), { growth: { moss: 0.5, grass: 0.3, seed: 0 } }),
  tomb1: small(1.6, 1.3, tomb(1), { growth: { moss: 0.5, grass: 0.3, seed: 1 } }),
  tomb2: small(1.6, 1.3, tomb(2), { growth: { moss: 0.5, grass: 0.3, seed: 2 } }),
  boulder0: small(0.4, 0.5, boulder(0.24, 1)),
  boulder1: small(0.4, 0.5, boulder(0.2, 5)),
  boulder2: small(0.3, 0.4, boulder(0.15, 8)),
  joist: {
    lo: [-0.2, -0.2, -0.1],
    hi: [2.2, 0.2, 0.3],
    form: wrap(joist(2)),
    growth: { moss: 0.5 },
    slack: 0.08,
  },
  oak: {
    lo: [-3, -2.6, -0.2],
    hi: [3.4, 2.6, 6.4],
    form: wrap(oak.form),
    growth: { ivy: 0.06, moss: 0.4 },
    slack: 0.1,
    detail: oak.crown(1400, tone.russet),
    solids: round(0.4, 4, true),
  },
  maple: {
    lo: [-3, -2.6, -0.2],
    hi: [3.4, 2.6, 6.4],
    form: wrap(maple.form),
    growth: { moss: 0.3 },
    slack: 0.1,
    detail: maple.crown(5200, tone.russet),
    solids: round(0.4, 4, true),
  },
}
