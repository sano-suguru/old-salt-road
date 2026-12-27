import { once } from '../core/carvings.ts'
import { gore, grain, pit, skin, tint } from '../core/ink.ts'
import { frame } from '../core/rig.ts'
import {
  ball,
  carved,
  join,
  limb,
  mottle,
  sculpt,
  slab,
  swell,
  within,
  type Layer,
} from '../core/sculpt.ts'
import type { Dress, Volumes } from '../core/volume.ts'
import type { Subject } from '../subject.ts'

// エッカート。首だけの役人。固い襞襟、鼻に載せた眼鏡、撫でつけた薄い髪で見分ける。原点は首の切り口。
const linen = (v: number) => tint(0xb9ae94, v)
const skull = join(
  0.035,
  ball(0.008, 0, 0.2, 0.1, 0.082, 0.098),
  ball(0.045, 0, 0.12, 0.056, 0.054, 0.066),
)
const lens = (s: number): Layer => ({
  field: within(
    ball(0.122, 0.036 * s, 0.186, 0.014, 0.031, 0.029),
    (_x, y, z) => 0.019 - Math.hypot(y - 0.036 * s, z - 0.186),
  ),
  ink: tint(0x8a7a48, 1.2, 7),
})
// 口は、開いた時と閉じた時を別に彫る。
const head = (open: boolean) =>
  once(`folk/clerk/head${open ? '/open' : ''}`, () => {
    const maw = ball(0.098, 0, 0.09, 0.03, 0.026, open ? 0.026 : 0.008)
    const face = join(
      0.014,
      skull,
      limb(0.1, 0, 0.196, 0.118, 0, 0.148, 0.01, 0.0165),
      ball(0.088, 0, 0.076 - (open ? 0.014 : 0), 0.024, 0.032, 0.018),
      ball(0.012, 0.084, 0.178, 0.022, 0.014, 0.028),
      ball(0.012, -0.084, 0.178, 0.022, 0.014, 0.028),
    )
    return sculpt(
      grain,
      [-0.26, -0.26, -0.04],
      [0.26, 0.26, 0.36],
      [
        {
          field: limb(-0.02, 0, 0.0, 0, 0, 0.1, 0.05),
          ink: (x, y, z) => (z < 0.022 ? gore(1.2) : skin(0.7 + mottle(x, y, z, 12, 2) * 0.2)),
        },
        {
          field: carved(face, maw),
          ink: (x, y, z) =>
            mottle(x, y, z, 9, 6) > 0.7
              ? tint(0x7d6a74, 1, 1)
              : skin(0.86 + mottle(x, y, z, 11, 3) * 0.14),
        },
        { field: swell(maw, 0.003), ink: pit },
        ...[-1, 1].map((s): Layer => ({
          field: ball(0.1, 0.034 * s, 0.188, 0.018, 0.015, 0.0125),
          ink: tint(0x2a2224, 1, 4),
        })),
        ...[-1, 1].map((s): Layer => ({
          field: slab(0.102, 0.034 * s, 0.216, 0.014, 0.023, 0.0105),
          ink: tint(0x5e564c, 1),
        })),
        lens(-1),
        lens(1),
        {
          field: limb(0.128, -0.01, 0.192, 0.128, 0.01, 0.192, 0.0105),
          ink: tint(0x8a7a48, 1.1, 7),
        },
        {
          // 残った髪を、横から撫でつけてある。
          field: within(swell(skull, 0.011), (x, y, z) =>
            Math.max(0.15 - z, x - 0.045 - Math.max(0, z - 0.24) * 0.5, -0.085 - y),
          ),
          ink: (x, y, z) => tint(0x57504a, Math.sin(x * 150 + z * 40) > 0.1 ? 1.05 : 0.62, 2),
        },
        {
          // 首の下に残った襟。前だけ血で固まっている。
          field: (x, y, z) => {
            const l = Math.hypot(x, y),
              fold = 0.012 * Math.sin(Math.atan2(y, x) * 14)
            return Math.max(
              Math.abs(z - 0.045 - fold - (l - 0.08) * 0.12) - 0.018,
              l - 0.168,
              0.05 - l,
            )
          },
          ink: (x, y, z) =>
            mottle(x, y, z, 8, 5) > 0.68 - (x > 0 ? 0.12 : 0)
              ? tint(0x5a231b, 1, 2)
              : linen(Math.sin(Math.atan2(y, x) * 14) > 0 ? 1.1 : 0.66),
        },
      ],
    )
  })
export function clerk(out: Volumes, s: Subject, seconds: number, dress: Dress) {
  // 話す時は口を動かし、向ける所のない首の代わりに、少しだけ傾ぐ。
  const talking = s.act?.name === 'talk' || (s.look !== undefined && Math.sin(seconds * 1.1) > 0.2),
    open = talking && Math.sin(seconds * 11) + Math.sin(seconds * 7.3) > 0.3,
    m = frame(
      s.x,
      s.y,
      s.z,
      s.facing + 0.05 * Math.sin(seconds * 0.7),
      -0.42 + 0.03 * Math.sin(seconds * 0.9),
      0.07,
    )
  // どちらの口も先に彫っておく。
  const both = [head(false), head(true)] as const
  out.put(both[open ? 1 : 0], m, dress)
  return m
}
