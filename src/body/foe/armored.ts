import { trait } from '../../core/rng.ts'
import type { Placed } from '../core/figure.ts'
import { type Puppet } from '../core/puppet.ts'
import { at, blend, type Vec } from '../core/rig.ts'
import {
  ball,
  carved,
  join,
  lathe,
  limb,
  mottle,
  swell,
  within,
  type Field,
  type Ink,
  type Layer,
} from '../core/sculpt.ts'
import type { Dress, Volumes } from '../core/volume.ts'
import { husk } from '../dead/risen.ts'
import { cloth, dull, hot, pale, pit, rag, skin, tint, warm } from '../dead/rot.ts'
import { hung, strip } from '../dead/strips.ts'
import type { Drawn } from '../motion/human.ts'
import type { Subject } from '../subject.ts'
import { pavise, pike } from './people/arms.ts'
import { bodied, framed, mitt, shaft } from './people/body.ts'
import { above, gripped, letGo } from './people/move.ts'
import { march, acts } from './people/armored-move.ts'

// 鎧の死者。正面は錆びた板金と大盾で隙がなく、背中と膝だけは白い肌がむき出しになる。
const unit = 1 / 48
const body = join(
  0.05,
  lathe(
    [
      [-0.1, 0.09, 0.125],
      [0.02, 0.088, 0.11],
      [0.14, 0.11, 0.14, -0.005],
      [0.27, 0.115, 0.165, -0.02],
      [0.35, 0.08, 0.14, -0.03],
      [0.42, 0.045, 0.05, -0.01],
    ],
    2.2,
  ),
  limb(-0.04, -0.17, 0.33, -0.04, 0.17, 0.33, 0.045),
  ball(-0.09, 0, 0.3, 0.07, 0.1, 0.08),
)
// 胸当ては中央の稜線が前へ出る。
const plate: Field = join(0.03, swell(body, 0.03), ball(0.075, 0, 0.16, 0.075, 0.095, 0.15))
// 鎖の輪は拾えない細かさなので、横の太い筋にまとめる。
const mail: Ink = (x, y, z) => {
  const v = Math.sin(z * 130 + Math.sin(Math.atan2(y, x) * 9) * 0.8)
  return v > 0.1 ? tint(0x55555a, 1.05, 5) : tint(0x26262c, 1, 3)
}
const steel =
  (seed: number): Ink =>
  (x, y, z, d) => {
    const v = mottle(x, y, z, 9, seed)
    if (v > 0.62) return tint(0x4e3428, 0.7 + v * 0.4, 2)
    if (v > 0.55) return tint(0x33262a, 1, 2)
    return tint(0x5e5f66, d < 0.007 ? 1.18 : 0.75 + v * 0.45, 7)
  }
const cracked = (seam: number) => Math.abs(seam) < 0.0125
const brim: Field = (x, y, z) => {
  const q = Math.hypot(x / 1.12, y)
  return Math.max(q - 0.172, 0.085 - q, Math.abs(z - 0.262 + q * 0.28 + x * 0.12) - 0.0165)
}
const helm = (): Layer[] => {
  const neck = limb(-0.03, 0, -0.06, -0.01, 0, 0.14, 0.04, 0.036)
  const skull = join(
    0.03,
    ball(-0.005, 0, 0.21, 0.09, 0.07, 0.09),
    ball(0.05, 0, 0.16, 0.045, 0.045, 0.05),
  )
  // 庇の広い鉄兜。片側がへこみ、頭骨に食い込んでいる。
  const bowl = join(
    0.02,
    ball(-0.005, 0, 0.245, 0.115, 0.098, 0.105),
    limb(-0.05, 0, 0.33, 0.04, 0, 0.335, 0.03, 0.02),
  )
  const dent = ball(0.03, 0.1, 0.33, 0.06, 0.055, 0.05)
  const slits = [-1, 1].map((s) => ball(0.1, 0.034 * s, 0.195, 0.04, 0.02, 0.018))
  const bevor = within(
    join(0.02, ball(0.03, 0, 0.12, 0.105, 0.092, 0.075), ball(0.085, 0, 0.12, 0.04, 0.05, 0.05)),
    (_x, _y, z) => z - 0.165,
  )
  return [
    { field: neck, ink: pale(3) },
    { field: carved(skull, ...slits), ink: pale(4) },
    { field: within(join(0, ...slits), swell(skull, -0.004)), ink: (x) => (x < 0.076 ? hot : pit) },
    {
      field: bevor,
      ink: (x, y, z, d) => (cracked(y - 0.03 + z * 0.4) && x > 0.06 ? pit : steel(5)(x, y, z, d)),
    },
    {
      field: carved(
        within(bowl, (_x, _y, z) => 0.215 - z),
        dent,
      ),
      ink: steel(2),
    },
    { field: brim, ink: steel(8) },
  ]
}
// 腰から腿へ下がる三段の草摺。後ろは開いて、裂けた服が見える。
const lames: Field = (x, y, z) => {
  const q = Math.hypot(x / 0.95, y / 1.18)
  const flare = 0.128 + Math.max(0, -z) * 0.32 + ((((-z + 0.3) % 0.075) + 0.075) % 0.075) * 0.16
  return Math.max(Math.abs(q - flare) - 0.016, -0.235 - z, z - 0.03, -0.045 - x)
}
const build = () =>
  bodied('armored', () => {
    const tabard = rag(cloth, 7, 0.12)
    const flesh = pale(6)
    return {
      unit,
      room: 1.7,
      bones: framed({
        thigh: 0.425,
        shin: 0.41,
        upper: 0.29,
        fore: 0.27,
        wide: 0.2,
        neck: [0.01, 0, 0.4],
        head: 1.06,
        apart: 0.1,
      }),
      torso: () => [
        {
          field: body,
          // 背は裂けた服の下の素肌で、背骨の節が並ぶ。
          ink: (x, y, z, d) => {
            if (x < -0.05 && Math.abs(y) < 0.026 && z < 0.34)
              return Math.sin(z * 105) > -0.2 ? skin(1.3, 1) : dull(0x4b2f3a, 1)
            return flesh(x, y, z, d)
          },
        },
        // 革帯が背で交差し、胸当てだけを留めている。
        {
          field: within(swell(body, 0.017), (x, y, z) =>
            Math.max(x + 0.02, Math.min(Math.abs(z - 0.18 - y), Math.abs(z - 0.18 + y)) - 0.019),
          ),
          ink: dull(0x2c1f19, 1),
        },
        {
          field: within(plate, (x, y, z) =>
            Math.max(-0.01 - x + Math.abs(y) * 0.12, -0.05 - z, z - 0.385),
          ),
          ink: (x, y, z, d) =>
            cracked(y + 0.035 - z * 0.25 + Math.sin(z * 40) * 0.01) && z > 0.02 && z < 0.24
              ? z > 0.13
                ? pit
                : warm
              : steel(3)(x, y, z, d),
        },
        // 折れた槍が胸から背へ抜けたまま立っている。遠目にも、生きた兵ではないと分かる。
        {
          field: join(
            0.005,
            limb(0.42, 0.16, 0.12, -0.6, -0.2, 0.38, 0.027, 0.025),
            limb(-0.6, -0.2, 0.38, -0.7, -0.22, 0.45, 0.018, 0.004),
          ),
          ink: (x) => (x > -0.34 && x < 0.2 ? dull(0x5a161a, 2) : dull(0x8a6a48, 3)),
        },
        // 喉当て。
        {
          field: (x, y, z) =>
            Math.max(
              Math.hypot(x + 0.005, y) - 0.092,
              0.068 - Math.hypot(x + 0.005, y),
              Math.abs(z - 0.395) - 0.03,
            ),
          ink: steel(9),
        },
      ],
      pelvis: () => {
        const hips = lathe([
          [-0.16, 0.1, 0.14],
          [-0.02, 0.105, 0.145],
          [0.12, 0.095, 0.12],
        ])
        return [
          { field: hips, ink: flesh },
          { field: swell(hips, 0.016), ink: tabard },
          {
            field: lames,
            ink: (x, y, z, d) =>
              (((-z + 0.3) % 0.075) + 0.075) % 0.075 > 0.055
                ? dull(0x241a18, 2)
                : steel(12)(x, y, z, d),
          },
          {
            field: within(swell(hips, 0.03), (_x, _y, z) => Math.abs(z - 0.045) - 0.024),
            ink: dull(0x33241c, 1),
          },
        ]
      },
      head: helm,
      arm: (side) => {
        const n = 0.29
        const field = shaft(n, 0.05, 0.038, 0.052)
        // 肩当ては左右で大きさを変える。右は留め具が外れて垂れ下がる。
        const pauldron =
          side < 0
            ? ball(0, -0.012, 0.012, 0.095, 0.1, 0.088)
            : ball(0, 0.025, -0.03, 0.086, 0.082, 0.082)
        return [
          { field, ink: flesh },
          {
            field: within(
              swell(field, 0.016),
              (x, y, z) => -n * 0.93 + mottle(x, y, 0, 30, 5) * 0.05 - z,
            ),
            ink: mail,
          },
          {
            field: join(
              0.01,
              within(pauldron, (_x, _y, z) => -0.05 - z),
              within(swell(field, 0.033), (_x, _y, z) => Math.abs(z + 0.1) - 0.03),
            ),
            ink: steel(14 + side),
          },
          {
            field: within(ball(0, 0.005 * side, -n, 0.058, 0.06, 0.055), (x) => x - 0.05),
            ink: steel(17),
          },
        ]
      },
      hand: (side, grip) => {
        const n = 0.27
        const { palm, fingers } = mitt(n, side, grip, 0.1, 1.25)
        const cuff = within(shaft(n, 0.053, 0.05, 0.056), (_x, _y, z) =>
          Math.max(z + 0.04, -n + 0.005 - z),
        )
        return [
          { field: shaft(n, 0.036, 0.03, 0.038), ink: flesh },
          { field: cuff, ink: steel(20 + side) },
          {
            field: (x, y, z) =>
              Math.max(
                Math.abs(Math.hypot(x, y) - 0.05 - (z + n) * 0.25) - 0.016,
                Math.abs(z + n - 0.02) - 0.035,
              ),
            ink: steel(22),
          },
          { field: palm, ink: dull(0x2f231e, 1) },
          { field: fingers, ink: side > 0 ? steel(25) : dull(0x4c3a40, 1) },
        ]
      },
      thigh: () => {
        const n = 0.425
        const field = shaft(n, 0.075, 0.046, 0.073)
        return [
          { field, ink: flesh },
          { field: within(swell(field, 0.014), (_x, _y, z) => -n * 0.62 - z), ink: tabard },
          // 腿当ては膝の上で終わる。
          {
            field: within(swell(field, 0.027), (x, _y, z) =>
              Math.max(-0.02 - x, -n * 0.68 - z, z + 0.09),
            ),
            ink: steel(27),
          },
        ]
      },
      shin: (side) => {
        const n = 0.41
        const field = join(
          0.02,
          shaft(n, 0.043, 0.032, 0.047, -0.012),
          ball(0.01, 0, -0.012, 0.047),
        )
        return [
          // 膝の皿は白く、割れた皮膚から骨が覗く。
          {
            field,
            ink: (x, y, z, d) =>
              x > 0.02 && z > -0.045
                ? Math.abs(y - 0.006) < 0.012
                  ? dull(0x5a2026, 3)
                  : skin(1.42, 1)
                : flesh(x, y, z, d),
          },
          {
            field: within(swell(field, 0.021), (_x, _y, z) =>
              Math.max(z + 0.1, -n * (side < 0 ? 0.98 : 0.8) - z),
            ),
            ink: steel(30 + side),
          },
        ]
      },
      foot: () => {
        const sole = join(
          0.02,
          limb(-0.045, 0, -0.038, 0.1, 0, -0.04, 0.037, 0.031),
          limb(0, 0, 0.03, 0, 0, -0.03, 0.042),
        )
        return [
          {
            field: sole,
            ink: (x, y, z, d) => (Math.sin(x * 95) > 0.7 ? dull(0x201816) : steel(33)(x, y, z, d)),
          },
        ]
      },
      trail: hung([
        strip('armored/front', 3, {
          from: [0.12, 0.01, 0],
          to: [0.17, 0.01, -0.5],
          wide: 0.075,
          ink: tabard,
          pull: 70,
        }),
        strip('armored/back', 4, {
          from: [-0.1, 0.02, 0],
          to: [-0.15, 0.03, -0.42],
          wide: 0.1,
          ink: tabard,
          pull: 60,
        }),
      ]),
    }
  })
const hues: readonly Dress[] = [
  { skin: 0x9a9c98, cloth: 0x6e2c28 },
  { skin: 0x98948c, cloth: 0x5a4a34 },
  { skin: 0x90989c, cloth: 0x3e4450 },
]
function arms(out: Volumes, p: Placed, dress: Dress, s: Subject, m: Puppet) {
  const { last } = m.tool
  const fall = letGo(s)
  if (fall > 0 || !last) {
    // 倒れると、槍は横へ転がり、盾は体の脇へ裏返る。
    const k = trait(s.seed, 21) - 0.5
    const pole = last?.blade ?? [0, 0, 1],
      face = last?.edge ?? [1, 0, 0]
    const spot = (hand: Vec, floor: Vec) => blend(hand, at(p.root, floor), fall)
    out.put(
      pike(),
      gripped(
        p,
        spot(at(p.hands[1], [0.045, 0, -0.07]), [0.2, 0.62, 0.035]),
        blend(pole, [0.9, 0.4 + k, 0], fall),
        above(pole),
      ),
      dress,
    )
    out.put(
      pavise(),
      gripped(
        p,
        spot(at(p.hands[0], [0.02, 0, -0.06]), [0.1 + k * 0.3, -0.62, 0.05]),
        blend(face, [0.1, -0.1, 1], fall),
        blend([0, 0, 1], [1, k, 0], fall),
      ),
      dress,
    )
    return
  }

  if (!s.lost?.includes('armR'))
    out.put(
      pike(),
      gripped(p, at(p.hands[1], [0.045, 0, -0.07]), last.blade, above(last.blade)),
      dress,
    )
  if (!s.lost?.includes('armL') && last.edge) {
    const from = at(p.hands[0], [0.02, 0, -0.06])
    out.put(pavise(), gripped(p, from, last.edge), dress)
  }
}
export function armored(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  return husk(
    out,
    s,
    m,
    {
      build: build(),
      size: (1.02 + trait(s.seed, 17) * 0.05) * (s.size ?? 1),
      dress: hues[Math.floor(trait(s.seed, 32) * hues.length)]!,
      pace: 0.86,
      way: 'waddling',
      dash: 2,
      walk: march,
      acts,
      grip: [true, true],
      thick: 0.03,
      firm: s.guard ? 0.75 : 0.45,
      wound: [0.16, 0, 0.1],
      extra: arms,
    },
    seconds,
  )
}
