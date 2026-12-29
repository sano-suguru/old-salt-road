import { clamp, ease as smooth, mix } from '../../core/math.ts'
import { once } from '../core/carvings.ts'
import type { Puppet } from '../core/puppet.ts'
import { add, blend, chain, frame } from '../core/rig.ts'
import {
  ball,
  carved,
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
import type { Dress, Volumes } from '../core/volume.ts'
import { shamble, shiver, twitch, type Drive } from '../dead/gait.ts'
import { husk, type Posed } from '../dead/risen.ts'
import { cloth, dull, hot, pit, rag, skin, tint, trim, warm } from '../dead/rot.ts'
import { hung, strip } from '../dead/strips.ts'
import type { Drawn } from '../motion/human.ts'
import type { Act, Subject } from '../subject.ts'
import { bodied, framed, mitt, shaft, soleOf } from './people/body.ts'
import { jawed, skullPiece, type Face } from './people/head.ts'
import { held, phases, strike } from './people/move.ts'

// 膨れた死者。痩せた手足に、神の血の溜まった腹だけが垂れ下がる。
// 腹は別の部品にし、膨らみに合わせて大きさと光を変える。
const unit = 1 / 48
// 引き伸ばされて薄くなった肌。くぼみには血が沈む。
const taut =
  (seed: number): Ink =>
  (x, y, z) => {
    const v = mottle(x, y, z, 6, seed)
    if (v > 0.72) return tint(0x47303c, 1, 2)
    return skin(0.78 + v * 0.36, 2)
  }
const body = lathe(
  [
    [-0.1, 0.1, 0.13],
    [0.04, 0.12, 0.155, 0.02],
    [0.17, 0.125, 0.165, 0.015],
    [0.29, 0.115, 0.17, -0.02],
    [0.37, 0.085, 0.15, -0.03],
    [0.43, 0.055, 0.062, -0.01],
  ],
  2.2,
)
const trunk = join(
  0.05,
  body,
  limb(-0.03, -0.17, 0.34, -0.03, 0.17, 0.31, 0.048),
  // 垂れた胸の肉。
  ball(0.09, 0.075, 0.2, 0.06, 0.07, 0.06),
  ball(0.09, -0.07, 0.215, 0.06, 0.065, 0.055),
  ball(-0.08, 0.02, 0.34, 0.07, 0.09, 0.07),
)
const shirt = rag(cloth, 11, 0.16)
const face: Face = {
  key: 'bloated',
  unit,
  ink: taut(4),
  wide: 1.12,
  long: 0.006,
  torn: 0.3,
  fang: 0.016,
  socket: 0.026,
  // 頬と喉の膨れ。頭が肩に埋まって見える。
  over: (skull) => [
    {
      field: within(
        join(0.03, ball(-0.045, 0, 0.06, 0.08, 0.1, 0.055), ball(-0.05, 0, 0.12, 0.05, 0.07, 0.06)),
        (x, _y, z) => Math.max(z - 0.13, x - 0.022),
      ),
      ink: taut(9),
    },
    {
      field: within(swell(skull, 0.011), (x, y, z) =>
        Math.max(0.25 - z + x * 0.75 - y * 0.6, x - 0.03),
      ),
      ink: (x, y, z) => (Math.sin(y * 90 + z * 30) > -0.1 ? tint(0x2a2424, 1.1, 2) : 0),
    },
  ],
}
const build = () =>
  bodied('bloated', () => {
    const limbInk = taut(6)
    const down =
      (from: number, to: number): Ink =>
      (x, y, z, d) => {
        const t = (from - z) / (from - to) + (mottle(x, y, z, 12, 3) - 0.5) * 0.3
        return t > 0.75 ? dull(0x33202c, 2) : t > 0.45 ? dull(0x5b4250, 1) : limbInk(x, y, z, d)
      }
    return {
      unit,
      bones: framed({
        thigh: 0.41,
        shin: 0.39,
        upper: 0.285,
        fore: 0.265,
        wide: 0.195,
        tall: [0.335, 0.31],
        apart: 0.105,
        neck: [0.045, 0, 0.35],
        head: 1.1,
      }),
      torso: () => [
        { field: trunk, ink: taut(2) },
        // 腹に裂かれて、肩と背にだけ残った服。
        {
          field: within(swell(trunk, 0.015), (x, y, z) =>
            Math.max(z - 0.38, x > 0 ? 0.235 - z + y * 0.5 : 0.02 - z),
          ),
          ink: shirt,
        },
      ],
      pelvis: () => {
        const base = join(
          0.05,
          lathe([
            [-0.14, 0.1, 0.14],
            [-0.02, 0.115, 0.155],
            [0.12, 0.1, 0.13],
          ]),
        )
        return [
          { field: base, ink: taut(5) },
          { field: swell(base, 0.013), ink: rag(trim, 15, 0.05) },
        ]
      },
      head: () => skullPiece(face),
      arm: (side) => {
        const n = 0.285
        const field = join(0.02, shaft(n, 0.05, 0.034, 0.05), ball(0, 0, 0, 0.062))
        const long = side > 0 ? 0.75 : 0.35
        return [
          { field, ink: limbInk },
          {
            field: within(
              swell(field, 0.014),
              (x, y, z) => -n * long + mottle(x, y, 0, 30, 5) * 0.05 - z,
            ),
            ink: shirt,
          },
        ]
      },
      hand: (side, grip) => {
        const n = 0.265
        const { palm, fingers } = mitt(n, side, grip, 0.1, 1.15)
        return [
          { field: join(0.02, shaft(n, 0.036, 0.029, 0.038), palm), ink: down(-0.05, -n - 0.1) },
          { field: fingers, ink: dull(0x43303c, 1) },
        ]
      },
      thigh: (side) => {
        const field = shaft(0.41, 0.082, 0.047, 0.08)
        return [
          { field, ink: limbInk },
          {
            field: within(
              swell(field, 0.013),
              (x, y, z) => (side < 0 ? -0.36 : -0.2) + mottle(x, y, 0, 26, 7) * 0.07 - z,
            ),
            ink: rag(trim, 17 + side, 0.06),
          },
        ]
      },
      // 水が下りて、足首だけが太い。
      shin: () => {
        const n = 0.39
        const field = join(
          0.03,
          shaft(n, 0.045, 0.036, 0.05, -0.012),
          ball(0, 0, -n + 0.05, 0.05, 0.05, 0.06),
        )
        return [{ field, ink: down(0.05, -n - 0.05) }]
      },
      foot: () => [{ field: soleOf(1.15), ink: dull(0x3a2630, 2) }],
      trail: hung([
        strip('bloated/back', 3, {
          from: [-0.1, 0.03, 0.06],
          to: [-0.15, 0.05, -0.34],
          wide: 0.09,
          ink: rag(cloth, 5, 0.12),
          pull: 55,
        }),
        strip('bloated/side', 4, {
          from: [0, 0.15, 0.04],
          to: [0.02, 0.2, -0.26],
          wide: 0.06,
          ink: rag(cloth, 8, 0.12),
          pull: 55,
        }),
      ]),
    }
  })
// 腹。左右の高さを変え、下へ垂らす。原点は胴の中心で、前へ張り出す。
const sack: Field = join(
  0.08,
  ball(0.1, 0.01, 0.05, 0.22, 0.26, 0.22),
  ball(0.21, 0.06, -0.14, 0.24, 0.25, 0.21),
  ball(0.18, -0.15, -0.09, 0.19, 0.17, 0.2),
  ball(0.28, 0.02, -0.27, 0.16, 0.19, 0.13),
)
const rupture = (x: number, y: number, z: number) =>
  Math.abs(y - 0.02 + Math.sin(z * 17) * 0.03 + Math.sin(z * 43) * 0.012)
// 光の強さは3段。薄くなった皮の奥が透け、膨らむほど広く光る。
const paunch = (level: number) =>
  once(`foe/bloated/belly${level}`, () => {
    const stretched = taut(8)
    const reach = [0.06, 0.11, 0.2][level]!
    const ink: Ink = (x, y, z, d) => {
      const crack = rupture(x, y, z)
      const near =
        Math.hypot(y - 0.02, (z + 0.12) * 0.75) * 0.78 + (mottle(x, y, z, 8, 3) - 0.5) * 0.2
      const front = x > 0.08
      if (front && crack < (level > 1 ? 0.019 : 0.011) && z < 0.16 && z > -0.4) return hot
      if (front && crack < 0.03 && z < 0.17) return level ? warm : tint(0x7a3010, 1.2, 4)
      // 枝分かれした太い血管。細い網にすると点に散って見える。
      const vein = Math.abs(
        Math.sin(Math.atan2(z + 0.05, y - 0.02) * 2.5 + mottle(x, y, z, 7, 5) * 3),
      )
      if (front && near < reach + 0.08 && vein < 0.17)
        return level > 1 ? hot : level ? warm : tint(0x8a3a12, 1, 4)
      if (front && near < reach) return tint(0x7e3f1c, level > 1 ? 1.25 : 0.95, 5)
      if (front && near < reach + 0.05) return tint(0x6a4640, 1, 4)
      // 血は下へ溜まり、張った皮に大きなまだらで透ける。
      const low = (mottle(x, y, z, 7, 8) - 0.5) * 0.6 - z * 0.9 + 0.17
      if (low > 0.23) return dull(0x43303c, 2)
      if (low > 0.1) return dull(0x6b4c58, 1)
      if (low > 0.03) return dull(0x86707a, 1)
      return stretched(x, y, z, d)
    }
    return sculpt(
      unit,
      [-0.2, -0.42, -0.5],
      [0.58, 0.44, 0.36],
      [
        { field: sack, ink },
        // 縁に貼り付いた服の残り。
        {
          field: within(swell(sack, 0.013), (x, y, z) =>
            Math.max(x - 0.16 - Math.abs(y) * 0.5, 0.05 - z - y * 0.4),
          ),
          ink: shirt,
        },
      ],
    )
  })
const gap: Field = (x, y, z) =>
  Math.max(rupture(x, y, z) - 0.075 - Math.max(0, -z) * 0.25, 0.02 - x)
// 破裂した腹。萎んだ皮が左右へ垂れ、奥は暗く、縁にだけ光が残る。
const flaps = () =>
  once('foe/bloated/burst', () => {
    const slack = join(
      0.05,
      ball(0.07, 0.01, 0.06, 0.16, 0.23, 0.19),
      ball(0.1, 0.16, -0.12, 0.11, 0.1, 0.19),
      ball(0.11, -0.15, -0.1, 0.12, 0.09, 0.21),
    )
    const layers: Layer[] = [
      {
        field: within(carved(slack, gap), carved(swell(slack, 0.001), swell(slack, -0.034))),
        ink: (x, y, z, d) => {
          const edge = gap(x, y, z)
          if (edge < 0.012) return warm
          if (edge < 0.035) return tint(0x5a1c18, 1, 6)
          return taut(8)(x, y, z, d)
        },
      },
      { field: swell(slack, -0.036), ink: (x) => (x > 0.085 ? tint(0x2c0f14, 1, 5) : pit) },
    ]
    return sculpt(unit, [-0.2, -0.36, -0.44], [0.38, 0.36, 0.34], layers)
  })
const hues: readonly Dress[] = [
  { skin: 0x9a9c94, cloth: 0x4a5a64, trim: 0x3c3530 },
  { skin: 0xa09a8c, cloth: 0x6a5a3a, trim: 0x33303a },
  { skin: 0x8c969a, cloth: 0x5e3a34, trim: 0x3a3a30 },
]
// 腹の重さで反り、片手で下から支えて歩く。
function walk(d: Drive): Posed {
  const p: Posed = shamble('waddling', d)
  const heave = Math.sin(d.t * 1.7)
  p.spine = add(p.spine, [-0.2 + 0.02 * heave, 0, 0])
  p.neck = add(p.neck, [-0.05, 0.22 * (d.seed % 2 ? 1 : -1), 0])
  p.hands = [blend(p.hands[0], [0.44, -0.16, 0.7 + 0.012 * heave], 1 - 0.8 * d.hunt), p.hands[1]]
  return p
}
const swelling = (s: Subject) => {
  const own = clamp(s.form?.['swell'] ?? 0)
  if (s.act?.name !== 'swell') return own
  const [w, h] = phases(s.act)
  return Math.max(own, smooth(w) * 0.85 + h * 0.15)
}
const acts = {
  grab: (calm: Posed, d: Drive, act: Act) =>
    strike(
      calm,
      act,
      {
        coil: {
          hips: [-0.12, 0, d.hip - 0.1],
          spine: [-0.45, 0.12, 0.2],
          neck: [0.1, 0.3, 0],
          hands: [
            [0.1, -0.5, 1.35],
            [0.05, 0.5, 1.45],
          ],
        },
        // 腹から先に倒れ込む。
        hit: {
          hips: [0.2, 0, d.hip - 0.16],
          hipTurn: [0.2, 0, 0],
          spine: [0.3, 0, -0.1],
          neck: [-0.2, 0, 0],
          hands: [
            [0.72, -0.16, 1.0],
            [0.76, 0.18, 1.1],
          ],
        },
      },
      d.t,
    ),
  // 破裂の前。腕を突っ張り、腹が膨らむほど体が反り返る。
  swell: (calm: Posed, d: Drive, act: Act) => {
    const [w] = phases(act)
    const s = shiver(d.t, 2) * (0.02 + 0.05 * w)
    return held(calm, act, {
      ...calm,
      hips: [-0.06, 0.01 * shiver(d.t, 5), d.hip - 0.12],
      hipTurn: [-0.12, 0, 0],
      spine: [-0.42 + s, 0.05, s],
      neck: [-0.75 + s * 2, 0.2, 0],
      feet: [
        [0.1, -0.24, 0.065],
        [-0.02, 0.25, 0.065],
      ],
      hands: [
        [0.02, -0.55 + s, 0.95 + 0.25 * w],
        [-0.02, 0.56 - s, 1.0 + 0.2 * w],
      ],
      lock: 0,
    })
  },
}
export function bloated(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const swollen = swelling(s)
  const live = s.dead === undefined
  const burst = !live && !!s.form?.['burst']
  // 腹が大きいので、いつも仰向けに倒れる。
  const fell = live ? {} : { fell: s.fell ?? s.facing + 2.6 + (s.seed % 7) * 0.17 }
  return husk(
    out,
    { ...s, ...fell },
    m,
    {
      build: build(),
      size: (0.99 + (s.seed % 5) * 0.018) * (s.size ?? 1),
      dress: hues[s.seed % hues.length]!,
      pace: 0.78,
      way: 'waddling',
      dash: 2,
      walk,
      acts,
      thick: 0.05,
      wound: [0.4, 0, 0.03],
      extra: (o, p, dress) => {
        const t = m.time
        const pulse = 0.5 + 0.5 * Math.sin(t * mix(1.9, 13, swollen) + s.seed)
        const gulp = 0.02 * Math.sin(t * 1.7 + s.seed) + 0.03 * twitch(t, s.seed, 9)
        const lit = swollen > 0.35 ? (swollen + pulse * 0.4 > 0.8 ? 2 : 1) : pulse > 0.55 ? 1 : 0
        const spot = chain(
          p.torso,
          frame(0.03, 0, 0.05, 0, 0.12, 0.05 * Math.sin(m.phase - 0.6) * m.go),
        )
        const big = 1 + gulp + 0.3 * swollen + 0.02 * swollen * shiver(t, 7)
        o.put(
          burst ? flaps() : paunch(live ? lit : 0),
          chain(spot, frame(0, 0, 0, 0, 0, 0, big)),
          dress,
        )
        if (s.lost?.includes('head')) return
        jawed(o, p.head, face, 0.35 + 0.35 * swollen + 0.1 * Math.sin(t * 1.3), dress)
      },
    },
    seconds,
  )
}
