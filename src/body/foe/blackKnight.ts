import { clamp, mix } from '../../core/math.ts'
import type { Placed } from '../core/figure.ts'
import { type Puppet } from '../core/puppet.ts'
import { at, blend, norm } from '../core/rig.ts'
import {
  ball,
  carved,
  join,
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
import { bone, hot, pit, tint, warm } from '../dead/rot.ts'
import type { Drawn } from '../motion/human.ts'
import type { Subject } from '../subject.ts'
import { greatsword } from './people-arms.ts'
import { bodied } from './people-body.ts'
import { above, gripped, letGo } from './people-move.ts'
import { drape, harness } from './people-plate.ts'
import { stalk, acts } from './people-knight-move.ts'

// 黒騎士。煤けた黒い鎧の継ぎ目から神の血が光り、胸には楔を抜いた形の穴が空く。
// 血が抜けるほど光が消え、鎧だけの重い体になる。
const unit = 1 / 54
const steel =
  (seed: number): Ink =>
  (x, y, z, d) => {
    const v = mottle(x, y, z, 6, seed)
    // 縁の細い光で、黒い板の形を暗い所でも読ませる。
    if (d < 0.004) return tint(0x50515c, 0.8 + v * 0.4, 7)
    return v > 0.7 ? tint(0x33282a, 1, 3) : tint(0x24242c, 0.8 + v * 0.5, 7)
  }
type Light = 0 | 1 | 2
const glow = (lit: Light) => (lit === 2 ? hot : lit === 1 ? warm : tint(0x2c1614, 1, 4))
// 割れた面頬。右半分が落ち、焼けた頭骨が見える。
const gap: Field = (x, y, z) =>
  Math.max(0.008 - y - Math.sin(z * 60) * 0.008, 0.02 - x, z - 0.265, 0.075 - z)
const helm = (lit: Light, broken: boolean) => (): Layer[] => {
  const shell = join(
    0.02,
    ball(-0.01, 0, 0.215, 0.112, 0.09, 0.125),
    limb(0.03, 0, 0.12, 0.05, 0, 0.21, 0.082, 0.07),
    ball(0.095, 0, 0.17, 0.055, 0.03, 0.09),
  )
  // 縦の稜線の左右に切った細い目と、息穴。
  const slits = [-1, 1].map((s) => limb(0.13, 0.014 * s, 0.215, 0.07, 0.082 * s, 0.236, 0.0155))
  const breath = [0, 1, 2].map((i) =>
    limb(0.135, 0.022, 0.155 - i * 0.032, 0.08, 0.075, 0.148 - i * 0.032, 0.0095),
  )
  const crest = join(
    0.01,
    limb(-0.1, 0, 0.27, -0.02, 0, 0.35, 0.02, 0.024),
    limb(-0.02, 0, 0.35, 0.07, 0, 0.315, 0.024, 0.016),
  )
  // 折れた冠。左の一本だけが長く残る。
  const tines = [
    limb(-0.01, -0.085, 0.27, -0.05, -0.15, 0.44, 0.024, 0.0125),
    limb(-0.03, 0.085, 0.27, -0.05, 0.12, 0.33, 0.024, 0.018),
    limb(-0.09, -0.05, 0.28, -0.14, -0.075, 0.39, 0.02, 0.0125),
  ]
  const cuts = broken ? [...slits, ...breath, gap] : [...slits, ...breath]
  const skull = join(
    0.02,
    ball(0, 0, 0.2, 0.085, 0.066, 0.085),
    ball(0.05, 0.02, 0.15, 0.045, 0.04, 0.05),
  )
  const socket = ball(0.09, 0.034, 0.208, 0.035, 0.021, 0.021)
  return [
    { field: limb(-0.02, 0, -0.06, -0.01, 0, 0.14, 0.05), ink: glow(lit === 2 ? 1 : 0) },
    ...(broken
      ? [
          {
            field: carved(skull, socket),
            ink: ((x, y, z) =>
              z < 0.15 && z > 0.13 && x > 0.05
                ? pit
                : bone(0.75 + mottle(x, y, z, 14, 3) * 0.4)) as Ink,
          },
          { field: within(socket, swell(skull, -0.004)), ink: glow(lit) },
        ]
      : []),
    { field: carved(shell, ...cuts), ink: steel(3) },
    { field: within(join(0, ...slits), swell(shell, -0.008)), ink: glow(lit) },
    { field: within(join(0, ...breath), swell(shell, -0.008)), ink: lit ? warm : pit },
    { field: join(0, crest, ...tines), ink: steel(5) },
  ]
}
// 楔を抜いた縦長の穴と、そこから走る割れ目。
const hole: Field = (x, y, z) =>
  Math.max(Math.abs(y + 0.012) - 0.017 - Math.max(0, z - 0.1) * 0.16, 0.06 - z, z - 0.31, -x)
const crack =
  (second: boolean): Field =>
  (x, y, z) => {
    const reach = second ? 0.17 : 0.11
    const q = Math.hypot(y, (z - 0.22) * 0.9)
    const a = Math.atan2(z - 0.22, y) + Math.sin(q * 50) * 0.18
    const ray = Math.abs(Math.sin(a * 2.5 + 0.6)) * q
    return Math.max(ray - 0.0115, q - reach, -x)
  }
const build = (lit: Light, second: boolean) =>
  bodied(`blackKnight${lit}${second}`, () => {
    const black = 0x1f1c22
    return harness({
      key: 'blackKnight',
      unit,
      steel,
      seam: glow(lit),
      shoulder: [1.26, 1.02],
      hem: drape(black, 4, 0.05),
      helm: helm(lit, second),
      chest: (plate) => {
        return [
          { field: within(swell(plate, 0.004), crack(second)), ink: lit ? warm : pit },
          {
            field: within(swell(plate, 0.006), (x, y, z) => Math.max(hole(x, y, z) - 0.017)),
            ink: tint(0x4a4a54, 1.1, 7),
          },
          { field: within(swell(plate, 0.0085), hole), ink: glow(lit) },
        ]
      },
      back: () => [
        // 毛皮の襟。首の後ろを高く囲み、肩を大きく見せる。
        {
          field: (x, y, z) => {
            const q = Math.hypot(Math.hypot((x + 0.05) * 1.05, y * 0.72) - 0.125, (z - 0.41) * 0.9)
            return Math.max(q - 0.05 - (mottle(x, y, z, 40, 6) - 0.5) * 0.05, x - 0.05)
          },
          ink: (x, y, z) => tint(0x2c2626, 0.6 + mottle(x * 1.5, y * 1.5, z * 0.5, 34, 2) * 1.1),
        },
      ],
      cloths: [
        {
          on: 'torso',
          from: [-0.15, -0.15, 0.4],
          to: [-0.25, -0.24, -0.86],
          wide: 0.12,
          ink: drape(black, 12, 0.1),
          pull: 34,
        },
        {
          on: 'torso',
          from: [-0.17, 0, 0.41],
          to: [-0.31, 0, -0.98],
          wide: 0.13,
          ink: drape(black, 15, 0.08),
          pull: 28,
        },
        {
          on: 'torso',
          from: [-0.15, 0.15, 0.4],
          to: [-0.25, 0.24, -0.74],
          wide: 0.12,
          ink: drape(black, 18, 0.14),
          pull: 36,
        },
        {
          from: [0.13, 0, 0],
          to: [0.18, 0.01, -0.6],
          wide: 0.085,
          ink: drape(0x3a1a1e, 21, 0.1),
          pull: 60,
        },
      ],
    })
  })
const dress: Dress = { skin: 0x6c6862, cloth: 0x1f1c22, trim: 0x2a2226 }
function blade(out: Volumes, p: Placed, _dress: Dress, s: Subject, m: Puppet) {
  if (s.lost?.includes('armR')) return
  const { last } = m.tool
  const fall = letGo(s)
  const dir = last?.blade ?? norm([-0.7, 0.3, -0.5])
  const to = blend(dir, [0.85, 0.5, 0], fall)
  const grip = at(p.hands[1], [0.045, 0, -0.075])
  out.put(
    greatsword(),
    gripped(
      p,
      blend(grip, at(p.root, [0.25, 0.7, 0.05]), fall),
      to,
      blend(last?.edge ?? above(dir), [0, 0, 1], fall),
    ),
    dress,
  )
}
export function blackKnight(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const drain = clamp(s.form?.['drain'] ?? 0)
  const lit: Light = s.dead !== undefined || drain > 0.8 ? 0 : drain > 0.35 ? 1 : 2
  return husk(
    out,
    s,
    m,
    {
      build: build(lit, (s.form?.['phase'] ?? 1) > 1),
      size: 1.1 * (s.size ?? 1),
      dress,
      pace: mix(1.12, 0.8, drain),
      way: 'waddling',
      dash: 2,
      walk: stalk,
      acts,
      thick: 0.05,
      firm: s.guard ? 0.9 : 0.75,
      drop: 0.8,
      wound: [0.17, 0, 0.2],
      extra: blade,
    },
    seconds,
  )
}
