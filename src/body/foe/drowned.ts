import { trait } from '../../core/rng.ts'
import { once } from '../core/carvings.ts'
import type { Placed } from '../core/figure.ts'
import type { Puppet } from '../core/puppet.ts'
import { chain, frame } from '../core/rig.ts'
import {
  ball,
  join,
  lathe,
  limb,
  mottle,
  sculpt,
  swell,
  within,
  type Field,
  type Ink,
  type Layer,
} from '../core/sculpt.ts'
import { trail } from '../core/sway.ts'
import type { Dress, Volumes } from '../core/volume.ts'
import { husk } from '../dead/risen.ts'
import { cloth, hair, rag, skin, tint, trim } from '../dead/rot.ts'
import { hung, strip, type Cloth } from '../dead/strips.ts'
import type { Drawn } from '../motion/human.ts'
import type { Subject } from '../subject.ts'
import { bodied, framed, mitt, shaft, soleOf } from './people-body.ts'
import { jawed, skullPiece, type Face } from './people-head.ts'
import { wade, acts } from './people-drowned-move.ts'

// 溺死者。ふやけた白い体に、濡れて張り付いた服と水草と長い髪が絡む。
// 影絵では、頭から足元まで垂れる髪と水草の束で見分ける。
const unit = 1 / 48
// 水を吸った肌。皺を太い横の筋で見せ、くぼみだけを青緑にする。
const soaked =
  (seed: number): Ink =>
  (x, y, z) => {
    const v = mottle(x, y, z, 6, seed)
    if (v > 0.75) return tint(0x55706a, 1, 5)
    const fold = Math.sin(z * 46 + mottle(x, y, z, 8, seed + 1) * 5)
    return skin((fold < -0.72 ? 0.62 : 0.94) + v * 0.22, 5)
  }
const slime = (v: number) => tint(0x343d22, v, 5)
// 水草。黄緑の葉と暗い茎を束ねる。
const weed: Ink = (x, y, z) => {
  const v = Math.sin(y * 130 + z * 12) + (mottle(x, y, z, 16, 4) - 0.5)
  return v > 0.6 ? tint(0x55602c, 1, 5) : v < -0.4 ? slime(0.5) : slime(0.8)
}
const wetHair: Ink = (_x, y, z) => hair(Math.sin(y * 140 + z * 8) > 0 ? 1.3 : 0.6, 5)
const face: Face = {
  key: 'drowned',
  unit,
  ink: soaked(4),
  wide: 1.15,
  long: 0,
  torn: 0,
  fang: 0.01,
  socket: 0.026,
  over: (skull) => [
    {
      // 顔の片側へ張り付いた髪。
      field: join(
        0.015,
        within(swell(skull, 0.018), (x, _y, z) => Math.max(0.16 - z, x - 0.08)),
        limb(0.04, 0.066, 0.26, 0.09, 0.06, 0.0, 0.028, 0.0149),
        limb(0.085, 0.03, 0.27, 0.115, 0.036, 0.07, 0.022, 0.0149),
        limb(-0.02, -0.075, 0.24, 0.02, -0.09, 0.02, 0.026, 0.0149),
        limb(-0.08, 0, 0.24, -0.1, 0, 0.06, 0.055, 0.045),
      ),
      ink: wetHair,
    },
    {
      // 頭に載った水草の塊。
      field: within(
        join(0.01, swell(skull, 0.03), ball(-0.03, 0.05, 0.3, 0.06, 0.05, 0.03)),
        (x, y, z) => 0.285 - z + x * 0.5 - y * 1.1 + (mottle(x, y, z, 20, 8) - 0.5) * 0.12,
      ),
      ink: weed,
    },
  ],
}
const body = join(
  0.05,
  lathe(
    [
      [-0.08, 0.095, 0.125],
      [0.04, 0.105, 0.118, 0.025],
      [0.16, 0.115, 0.135, 0.015],
      [0.28, 0.12, 0.16, -0.02],
      [0.36, 0.08, 0.14, -0.03],
      [0.42, 0.045, 0.052, -0.01],
    ],
    2.2,
  ),
  limb(-0.04, -0.165, 0.33, -0.04, 0.165, 0.345, 0.045),
  ball(-0.1, 0, 0.31, 0.07, 0.1, 0.08),
)
type Style = {
  key: string
  long: boolean
  cloths: readonly Cloth[]
  extra: () => Layer[]
}
const strand = (
  from: Cloth['from'],
  to: Cloth['to'],
  wide: number,
  on: 'head' | 'torso',
): Cloth => ({
  on,
  from,
  to,
  wide,
  ink: weed,
  pull: 34,
  mud: false,
  most: 1.6,
})
const locks: readonly Cloth[] = [
  {
    on: 'head',
    from: [-0.09, 0.03, 0.2],
    to: [-0.14, 0.05, -0.38],
    wide: 0.055,
    ink: wetHair,
    pull: 36,
  },
  {
    on: 'head',
    from: [-0.05, -0.06, 0.2],
    to: [-0.08, -0.1, -0.3],
    wide: 0.04,
    ink: wetHair,
    pull: 42,
  },
  strand([-0.07, 0.07, 0.24], [-0.1, 0.13, -0.42], 0.035, 'head'),
  strand([-0.03, -0.15, 0.36], [-0.02, -0.2, -0.24], 0.04, 'torso'),
  strand([0.09, 0.1, 0.33], [0.13, 0.12, -0.16], 0.03, 'torso'),
]
const styles: readonly Style[] = [
  {
    // 船頭の外套。肩に掛けた網が体に巻き付いている。
    key: 'boatman',
    long: false,
    cloths: [
      {
        from: [0.08, -0.08, 0.02],
        to: [0.12, -0.11, -0.44],
        wide: 0.08,
        ink: rag(cloth, 3, 0.08),
        pull: 80,
      },
      {
        from: [-0.1, 0.02, 0.03],
        to: [-0.14, 0.03, -0.55],
        wide: 0.13,
        ink: rag(cloth, 6, 0.08),
        pull: 80,
      },
      {
        from: [0, 0.14, 0.02],
        to: [0.01, 0.17, -0.42],
        wide: 0.08,
        ink: rag(cloth, 9, 0.08),
        pull: 80,
      },
    ],
    extra: () => [
      {
        field: within(swell(body, 0.034), (_x, y, z) => Math.abs(z - 0.17 - y * 0.9) - 0.055),
        ink: (x, y, z) => {
          const a = (z + y + x) / 0.042,
            b = (z - y - x) / 0.042
          const near = Math.min(Math.abs(a - Math.round(a)), Math.abs(b - Math.round(b)))
          return near < 0.2 ? tint(0x8c8258, 1.05, 2) : 0
        },
      },
    ],
  },
  {
    // 嫁入り前の長い服。裾が水を吸って脚に絡む。
    key: 'maid',
    long: true,
    cloths: [
      {
        from: [0.1, 0.02, 0.02],
        to: [0.14, 0.03, -0.66],
        wide: 0.1,
        ink: rag(cloth, 3, 0.06),
        pull: 90,
      },
      {
        from: [0.01, -0.13, 0.02],
        to: [0.02, -0.17, -0.72],
        wide: 0.1,
        ink: rag(cloth, 6, 0.06),
        pull: 90,
      },
      {
        from: [0.01, 0.13, 0.02],
        to: [0.02, 0.16, -0.6],
        wide: 0.1,
        ink: rag(cloth, 9, 0.06),
        pull: 90,
      },
      {
        from: [-0.1, 0, 0.02],
        to: [-0.2, 0.02, -0.8],
        wide: 0.14,
        ink: rag(cloth, 12, 0.06),
        pull: 70,
      },
    ],
    extra: () => [
      {
        field: within(swell(body, 0.03), (_x, _y, z) => Math.abs(z - 0.02) - 0.02),
        ink: trim(1.3, 3),
      },
    ],
  },
]
const swollen =
  (ink: Ink, from: number, to: number): Ink =>
  (x, y, z, d) => {
    const t = (from - z) / (from - to) + (mottle(x, y, z, 12, 5) - 0.5) * 0.3
    return t > 0.8 ? tint(0x4e6660, 1, 5) : ink(x, y, z, d)
  }
const build = (i: number) =>
  bodied(`drowned${i}`, () => {
    const style = styles[i]!
    const own = soaked(2)
    const wet = rag((v) => cloth(v, 5), 7 + i, 0.07)
    return {
      unit,
      bones: framed({
        thigh: 0.42,
        shin: 0.4,
        upper: 0.3,
        fore: 0.28,
        wide: 0.175,
        tall: [0.325, 0.345],
        neck: [0.02, 0, 0.39],
        head: 1.08,
      }),
      torso: () => [
        { field: body, ink: own },
        {
          field: within(swell(body, 0.014), (x, y, z) =>
            Math.max(
              z - 0.37 - y * 0.25,
              x > 0 ? Math.min(0.03 - Math.abs(y - 0.03), 0.12 - z) : -1,
            ),
          ),
          ink: wet,
        },
        {
          // 肩に積もった水草。
          field: within(
            swell(body, 0.036),
            (x, y, z) => 0.32 - z + y * 0.8 + (mottle(x, y, z, 14, 6) - 0.5) * 0.3,
          ),
          ink: weed,
        },
        ...style.extra(),
      ],
      pelvis: () => {
        const hips = lathe([
          [-0.14, 0.09, 0.125],
          [-0.02, 0.105, 0.145],
          [0.12, 0.09, 0.115],
        ])
        return [
          { field: hips, ink: own },
          { field: swell(hips, 0.014), ink: wet },
        ]
      },
      head: () => skullPiece(face),
      arm: (side) => {
        const n = 0.3
        const field = join(0.02, shaft(n, 0.045, 0.034, 0.046), ball(0, 0, 0, 0.055))
        return [
          { field, ink: own },
          {
            field: within(
              swell(field, 0.013),
              (x, y, z) => (side < 0 ? -1.02 : -0.5) * n + mottle(x, y, 0, 30, 5) * 0.05 - z,
            ),
            ink: wet,
          },
        ]
      },
      hand: (side, grip) => {
        const n = 0.28
        // 手は水を吸って大きく膨れ、指の先まで白い。
        const { palm, fingers } = mitt(n, side, grip, 0.13, 1.3)
        return [
          { field: join(0.02, shaft(n, 0.035, 0.032, 0.04), palm), ink: own },
          { field: fingers, ink: swollen(soaked(9), -n - 0.05, -n - 0.21) },
          ...(side > 0
            ? [
                {
                  field: within(
                    shaft(n, 0.047, 0.045),
                    (x: number, y: number, z: number) =>
                      Math.abs(z + n * 0.6 + y * 0.8 - x * 0.4) - 0.022,
                  ),
                  ink: weed,
                },
              ]
            : []),
        ]
      },
      thigh: () => {
        const field = shaft(0.42, 0.074, 0.046, 0.074)
        return [
          { field, ink: own },
          {
            field: within(swell(field, 0.013), (_x, _y, z) => -0.4 - z),
            ink: rag((v) => trim(v, 5), 21, 0.05),
          },
        ]
      },
      shin: (side) => {
        const n = 0.4
        const field = shaft(n, 0.043, 0.032, 0.048, -0.012)
        const wrapped: Field = (x, y, z) =>
          Math.abs(z + n * 0.55 + Math.sin(Math.atan2(y, x)) * 0.07) - 0.026
        return [
          { field, ink: swollen(own, -0.02, -n - 0.1) },
          ...(side < 0 ? [{ field: within(swell(field, 0.016), wrapped), ink: weed }] : []),
        ]
      },
      foot: () => [{ field: soleOf(1.12), ink: tint(0x4e6660, 0.9, 5) }],
      trail: hung(
        [...locks, ...style.cloths].map((c, k) => strip(`drowned${i}/${k}`, i * 5 + k, c)),
      ),
    }
  })
const hues: readonly Dress[] = [
  { skin: 0xa3ada4, cloth: 0x2f4650, trim: 0x33352c, hair: 0x26241c },
  { skin: 0xaaafa8, cloth: 0x4f4a5c, trim: 0x2c3a3a, hair: 0x3a3020 },
  { skin: 0x9aa8a2, cloth: 0x5a4a30, trim: 0x2f3440, hair: 0x1f2422 },
]
// 足を引きずる跡に残る、髪と同じ束の水草。陸に上がると腰から後ろへ引く。
const tow = () =>
  once('foe/drowned/tow', () =>
    sculpt(
      unit,
      [-0.05, -0.1, -0.8],
      [0.05, 0.1, 0.05],
      [
        {
          field: join(
            0.01,
            limb(0, 0, 0, 0.01, 0.02, -0.72, 0.034, 0.0149),
            limb(0, 0.02, -0.12, -0.01, 0.07, -0.55, 0.022, 0.0149),
            limb(0, -0.02, -0.08, 0, -0.06, -0.64, 0.024, 0.0149),
          ),
          ink: weed,
        },
      ],
    ),
  )
const gapes: Readonly<Record<string, number>> = { grab: 0.75, drag: 0.7, maul: 0.9 }
export function drowned(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const i = Math.floor(trait(s.seed, 31) * styles.length)
  const deep = s.form?.['deep'] ?? 0
  return husk(
    out,
    s,
    m,
    {
      build: build(i),
      size: (0.98 + trait(s.seed, 17) * 0.08) * (s.size ?? 1),
      dress: hues[Math.floor(trait(s.seed, 32) * hues.length)]!,
      pace: 0.7,
      way: 'toppling',
      dash: 2,
      walk: wade,
      acts,
      thick: 0.02,
      extra: (o, p: Placed, dress) => {
        if (!s.lost?.includes('head'))
          jawed(
            o,
            p.head,
            face,
            (gapes[s.act?.name ?? ''] ?? 0.35) + 0.08 * Math.sin(m.time * 1.1),
            dress,
            0.12,
          )
        if (s.dead !== undefined || deep > 0.5) return
        const at0 = chain(p.hips, frame(-0.1, 0.07, 0.02))
        o.put(
          tow(),
          trail(m.bobs, 'tow', at0, [0, 0, 0], [-0.3, 0.02, -0.62], m.dt, 26, 5, 1.5),
          dress,
        )
      },
    },
    // 皮膚と服はいつも濡れている。
    seconds,
  )
}
