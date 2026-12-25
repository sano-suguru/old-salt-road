import { clamp, mix } from '../../core/math.ts'
import { once } from '../core/carvings.ts'
import type { Placed } from '../core/figure.ts'
import type { Puppet } from '../core/puppet.ts'
import { along, at, blend, chain, cross, frame, norm, type Frame, type Vec } from '../core/rig.ts'
import {
  ball,
  carved,
  join,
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
import { bone, grain, hot, pit, tint, warm } from '../dead/rot.ts'
import type { Drawn } from '../motion/human.ts'
import type { Subject } from '../subject.ts'
import { crossbar, staff } from './people/arms.ts'
import { bodied } from './people/body.ts'
import { above, gripped, letGo } from './people/move.ts'
import { drape, harness } from './people/plate.ts'
import { march, acts } from './people/banner-move.ts'

// 旗持ち。破れた赤い軍旗が鎧に食い込み、顔も布に巻かれている。
// 影絵では、体の倍の高さに掲げた旗で見分ける。体は身長1.85 mとして彫り、1.4倍で置く。
const unit = 1 / 60
const red = 0x7c1d1b
const steel =
  (seed: number): Ink =>
  (x, y, z, d) => {
    const v = mottle(x, y, z, 6, seed)
    if (v > 0.6) return tint(0x4a2c22, 0.75 + v * 0.4, 2)
    return tint(0x4a4546, d < 0.005 ? 1.2 : 0.72 + v * 0.5, 7)
  }
const cut = [0, 0.24, 0.52, 0.84] as const
// 旗は縦に4枚、上下に2枚ずつの布に分け、遅れて揺れるようにつなぐ。
const wide = 0.215,
  high = 0.62
const tail = [0.5, 0.18, 0.62, 0.32] as const
const banner = (col: number, row: number, burnt: number) =>
  once(`foe/bannerman/flag${col}${row}${burnt}`, () => {
    const off = (col - 1.5) * wide
    // 燃えるほど、下から縁が食い上がる。
    const end = (y: number) =>
      high * 2 - tail[col]! * 0.55 - cut[burnt]! + (mottle(y + off, 0, 0, 16, 5) - 0.5) * 0.3
    const field: Field = (x, y, z) => {
      const down = -z + row * high
      return Math.max(
        Math.abs(x + Math.sin((y + off) * 22) * 0.02) - 0.0145,
        Math.abs(y) - wide * 0.52,
        z - 0.045,
        -high - 0.02 - z,
        down - end(y),
      )
    }
    const ink: Ink = (x, y, z, d) => {
      const Y = y + off,
        down = -z + row * high
      const left = end(y) - down
      if (burnt && left < 0.028) return hot
      if (burnt && left < 0.06) return warm
      if (burnt && left < 0.15 + mottle(Y, down, 0, 14, 3) * 0.1) return tint(0x1a1210, 1)
      if (mottle(Y, down * 0.7, 0, 9, 8) > 0.86) return 0
      // 楔に貫かれた輪。色はあせ、布の裂け目で欠けている。
      const ring = Math.abs(Math.hypot(Y, down - 0.42) - 0.21) < 0.034
      const wedge =
        Math.abs(Y) < 0.055 - Math.max(0, down - 0.1) * 0.052 && down > 0.1 && down < 0.86
      const fold = Math.sin(Y * 44)
      if (ring || wedge) return tint(0xa08c62, fold < -0.4 ? 0.62 : 1, 1)
      return drape(red, 3, 0)(x, Y, z, d)
    }
    return sculpt(
      grain,
      [-0.06, -wide * 0.55, -high - 0.03],
      [0.06, wide * 0.55, 0.06],
      [{ field, ink }],
    )
  })
const slit: Field = (x, y, z) =>
  Math.max(Math.abs(z - 0.212 + Math.abs(y) * 0.25) - 0.0145, 0.05 - x, Math.abs(y) - 0.075)
const helm = (lit: boolean) => (): Layer[] => {
  const bowl = join(
    0.03,
    ball(-0.005, 0, 0.215, 0.115, 0.092, 0.115),
    ball(0.06, 0, 0.17, 0.06, 0.055, 0.07),
  )
  const visor = join(
    0.01,
    limb(0.07, 0, 0.13, 0.155, 0, 0.17, 0.06, 0.02),
    ball(0.05, 0, 0.16, 0.075, 0.085, 0.07),
  )
  // 顔の半分に巻き付いた旗。
  const bound: Field = within(swell(join(0.01, bowl, visor), 0.02), (x, y, z) =>
    Math.min(Math.abs(z - 0.13 - y * 0.7) - 0.036, Math.abs(z - 0.27 + y * 0.8 + x * 0.2) - 0.04),
  )
  const spikes = [-0.06, -0.015, 0.035].map((x, i) =>
    limb(x, 0, 0.31, x - 0.02, 0.012 * (i - 1), 0.4 + (i === 1 ? 0.05 : 0), 0.017, 0.012),
  )
  return [
    { field: limb(-0.02, 0, -0.06, -0.01, 0, 0.14, 0.05), ink: pit },
    { field: carved(join(0, bowl, visor), slit), ink: steel(4) },
    { field: within(slit, swell(join(0, bowl, visor), -0.006)), ink: lit ? hot : warm },
    { field: join(0, ...spikes), ink: steel(8) },
    { field: bound, ink: (x, y, z, d) => drape(red, 9, 0.06)(x, z, y, d) },
  ]
}
const build = (rage: boolean) =>
  bodied(`bannerman${rage}`, () =>
    harness({
      key: 'bannerman',
      unit,
      steel,
      seam: rage
        ? warm
        : (x, y, z) =>
            mottle(x, y, z, 12, 3) > 0.72 ? tint(0x7a2a12, 1, 5) : tint(0x1d1416, 1, 2),
      shoulder: [0.92, 1.18],
      hem: drape(red, 4, 0.08),
      helm: helm(rage),
      chest: (plate) => [
        // 布の端が鎧を突き破り、胸から肩へ根のように張る。
        {
          field: within(swell(plate, 0.02), (x, y, z) =>
            Math.max(
              Math.min(Math.abs(z - 0.2 - y * 0.9) - 0.04, Math.abs(z - 0.09 + y * 0.35) - 0.03),
              -0.4 - x,
            ),
          ),
          ink: drape(red, 6, 0.05),
        },
        {
          field: within(swell(plate, 0.006), (x, y, z) =>
            Math.max(
              Math.abs(y + 0.06 + Math.sin(z * 30) * 0.014) - 0.013,
              0.05 - x,
              Math.abs(z - 0.2) - 0.1,
            ),
          ),
          ink: rage ? hot : warm,
        },
      ],
      // 背に残った槍と矢。戦場で受けたまま立っている。
      back: () => [
        { field: limb(-0.06, 0.09, 0.27, -0.36, 0.15, 0.5, 0.0165), ink: tint(0x4a3c2e, 1) },
        { field: limb(-0.06, -0.1, 0.2, -0.3, -0.19, 0.28, 0.0135), ink: tint(0x5a4a38, 1) },
        { field: limb(-0.06, -0.03, 0.33, -0.26, -0.06, 0.56, 0.0135), ink: tint(0x5a4a38, 1) },
        {
          field: join(
            0,
            ball(-0.3, -0.19, 0.28, 0.04, 0.016, 0.03),
            ball(-0.25, -0.058, 0.55, 0.03, 0.014, 0.04),
          ),
          ink: bone(0.9),
        },
      ],
      cloths: [
        {
          on: 'torso',
          from: [-0.13, -0.12, 0.38],
          to: [-0.24, -0.17, -0.42],
          wide: 0.13,
          ink: drape(red, 12, 0.12),
          pull: 40,
        },
        {
          on: 'torso',
          from: [-0.14, 0.09, 0.38],
          to: [-0.27, 0.14, -0.56],
          wide: 0.13,
          ink: drape(red, 15, 0.12),
          pull: 34,
        },
        {
          from: [0.13, 0, 0],
          to: [0.18, 0.01, -0.66],
          wide: 0.085,
          ink: drape(red, 18, 0.1),
          pull: 60,
        },
        {
          from: [-0.1, 0, 0],
          to: [-0.16, 0, -0.6],
          wide: 0.12,
          ink: drape(red, 21, 0.1),
          pull: 50,
        },
      ],
    }),
  )
const dress: Dress = { skin: 0x8c8a86, cloth: red, trim: 0x3a2a26 }
// 横木から布を吊る。上の布に下の布をつなぎ、竿の動きに順に遅れて付いてくる。
function flown(out: Volumes, m: Puppet, pole: Frame, burnt: number): Vec[] {
  const y = norm(along(pole, [0, 1, 0]))
  const size = Math.hypot(pole[0]!, pole[1]!, pole[2]!)
  // 横木が立つほど傾いても、布の面が裏返らないようにする。
  let z: Vec = [-y[0] * y[2], -y[1] * y[2], 1 - y[2] * y[2]]
  z = Math.hypot(...z) < 0.1 ? norm(along(pole, [1, 0, 0])) : norm(z)
  const x = cross(y, z)
  const edge: Vec[] = []
  for (let col = 0; col < 4; col++) {
    const from = at(pole, [crossbar, (col - 1.5) * wide, 0])
    const gust = 0.13 * Math.sin(m.time * 1.7 - col * 0.7) + 0.05 * Math.sin(m.time * 4.3 - col)
    const seat: Frame = [...x, ...y, ...z].map((v) => v * size).concat(from)
    const upper = trail(
      m.bobs,
      `flag${col}`,
      chain(seat, frame(0, 0, 0, 0, -0.12 - gust * 0.6)),
      [0, 0, 0],
      [0, 0, -high],
      m.dt,
      30,
      4.5,
      1.7,
    )
    out.put(banner(col, 0, burnt), upper, dress)
    // 焼けて下の布がなくなった列は、上だけを描く。
    if (high * 2 - tail[col]! * 0.55 - cut[burnt]! - 0.15 < high) {
      if (burnt) edge.push(at(upper, [0, 0, -high * 0.7]))
      continue
    }
    const seam = at(upper, [0, 0, -high + 0.05])
    const drop = chain([...blendAxes(upper, seat), ...seam], frame(0, 0, 0, 0, -0.1 - gust * 1.6))
    const lower = trail(m.bobs, `hem${col}`, drop, [0, 0, 0], [0, 0, -high], m.dt, 22, 3.6, 1.9)
    out.put(banner(col, 1, burnt), lower, dress)
    if (burnt) edge.push(at(lower, [0, 0, -0.2]))
  }
  return edge
}
const blendAxes = (a: Frame, b: Frame) => a.slice(0, 9).map((v, i) => mix(v, b[i]!, 0.35))
export function bannerman(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const flying = s.form?.['flag'] !== 0
  const burn = clamp(s.form?.['burn'] ?? 0)
  const fire: Vec[] = []
  const pole = (o: Volumes, p: Placed, _dress: Dress) => {
    const { last } = m.tool
    const fall = letGo(s)
    const dir = last?.blade ?? [0, 0, 1]
    const grip = at(p.hands[1], [0.05, 0, -0.075])
    // 倒れると竿は体の上へ斜めに落ち、旗が覆いかぶさる。
    const to = blend(dir, [0.55, -0.8, 0.1], fall)
    const hold = gripped(p, blend(grip, at(p.root, [-0.25, 0.4, 0.13]), fall), to, above(to))
    if (s.lost?.includes('armR')) return
    o.put(staff(!flying), hold, dress)
    if (flying)
      fire.push(...flown(o, m, hold, burn > 0 ? Math.min(3, 1 + Math.floor(burn * 2.99)) : 0))
  }
  const spots = husk(
    out,
    s,
    m,
    {
      build: build((s.form?.['phase'] ?? 1) > 1),
      size: 1.4 * (s.size ?? 1),
      dress,
      pace: 0.94,
      way: 'waddling',
      dash: 2,
      walk: march,
      rush: march,
      acts,
      grip: [true, true],
      thick: 0.05,
      firm: 0.7,
      drop: 0.95,
      wound: [0.16, -0.05, 0.2],
      extra: pole,
    },
    seconds,
  )
  return fire.length ? { ...spots, glow: [...(spots.glow ?? []), ...fire] } : spots
}
