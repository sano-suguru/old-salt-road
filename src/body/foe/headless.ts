import { clamp, ease as smooth, TAU } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import type { Placed } from '../core/figure.ts'
import { advance, approach, gaze, type Puppet } from '../core/puppet.ts'
import { at, blend, chain, frame, square, type Frame, type Vec } from '../core/rig.ts'
import { ball, join, lathe, limb, mottle, swell, within, type Ink } from '../core/sculpt.ts'
import { trail } from '../core/sway.ts'
import type { Dress, Volumes } from '../core/volume.ts'
import { shiver, twitch } from '../dead/gait.ts'
import { husk, worn } from '../dead/risen.ts'
import { bone, cloth, dull, pale, pit, rag, tint, trim } from '../dead/rot.ts'
import { hung, strip } from '../dead/strips.ts'
import type { Drawn } from '../motion/human.ts'
import type { Subject } from '../subject.ts'
import { bodied, framed, mitt, shaft, soleOf } from './people-body.ts'
import { skullPiece } from './people-head.ts'
import { phases } from './people-move.ts'
import { walk, acts } from './people-headless-move.ts'
import { unit, hank, type Mood, face, severedHead } from './people-headless-head.ts'

const body = join(
  0.045,
  lathe(
    [
      [-0.08, 0.08, 0.105],
      [0.04, 0.08, 0.1, 0.005],
      [0.16, 0.1, 0.13, -0.005],
      [0.28, 0.105, 0.16, -0.02],
      [0.36, 0.075, 0.14, -0.03],
      [0.41, 0.045, 0.055, -0.02],
    ],
    2.2,
  ),
  limb(-0.035, -0.17, 0.34, -0.035, 0.17, 0.32, 0.044),
)
// 白いシャツでは赤い染みが目立ちすぎるため、汚れは首の血と泥だけにする。
const shirt: Ink = (x, y, z) => {
  if (mottle(x, y, z * 0.7, 9, 4) > 0.9) return 0
  const fold = Math.sin(Math.atan2(y, x) * 7 + mottle(x, y, z, 5, 6) * 4)
  return cloth(
    (mottle(x, y, z, 5, 11) < 0.36 ? 0.62 : 1) * (fold > 0.35 ? 1.08 : fold < -0.5 ? 0.55 : 0.84),
  )
}
const build = () =>
  bodied('headless', () => {
    const own = pale(2)
    const down =
      (from: number, to: number): Ink =>
      (x, y, z, d) => {
        const t = (from - z) / (from - to) + (mottle(x, y, z, 12, 3) - 0.5) * 0.3
        return t > 0.72 ? dull(0x33202c, 2) : t > 0.45 ? dull(0x5b4250, 1) : own(x, y, z, d)
      }
    // 首の切り口から胸へ流れて乾いた血。
    const stained: Ink = (x, y, z, d) => {
      const run = 0.29 - Math.max(0, x) * 0.6 - mottle(y, 0, 0, 24, 6) * 0.2
      return x > -0.02 && z > run && Math.abs(y) < 0.1
        ? tint(0x3a1518, 0.8 + mottle(x, y, z, 14, 2) * 0.4, 3)
        : shirt(x, y, z, d)
    }
    return {
      unit,
      bones: framed({
        thigh: 0.43,
        shin: 0.41,
        upper: 0.305,
        fore: 0.28,
        wide: 0.182,
        tall: [0.345, 0.325],
        neck: [-0.02, 0, 0.4],
      }),
      torso: () => [
        { field: body, ink: own },
        {
          field: within(swell(body, 0.016), (x, y, z) =>
            Math.max(
              z - 0.385,
              x > 0.02 ? Math.min(z - 0.2, 0.012 - Math.abs(y - 0.01) + (0.36 - z) * 0.2) : -1,
            ),
          ),
          ink: stained,
        },
        // 斜めに断たれた首。骨の芯と、縁に残る光。
        {
          field: within(
            limb(-0.025, 0, 0.36, -0.01, 0.005, 0.52, 0.058, 0.05),
            (x, y, z) => z - 0.432 - y * 0.5 + x * 0.3 - mottle(x, y, 0, 40, 2) * 0.02,
          ),
          ink: (x, y, z, d) => {
            const top = z - 0.415 - y * 0.5 + x * 0.3
            const q = Math.hypot(x + 0.018, y - 0.003)
            if (top > -0.012) return q < 0.0175 ? bone(1.3) : q < 0.03 ? pit : tint(0x4a1a1c, 1, 6)
            return own(x, y, z, d)
          },
        },
        // 肩に残った、切れた首縄。
        {
          field: (x, y, z) =>
            Math.hypot(Math.hypot((x + 0.015) * 0.95, y) - 0.094, z - 0.385 + x * 0.35) - 0.019,
          ink: (x, y) =>
            Math.sin(Math.atan2(y, x) * 14) > 0 ? tint(0x8a7650, 1) : tint(0x51452f, 1),
        },
      ],
      pelvis: () => {
        const hips = lathe([
          [-0.14, 0.08, 0.115],
          [-0.02, 0.09, 0.13],
          [0.12, 0.078, 0.1],
        ])
        return [
          { field: hips, ink: own },
          { field: swell(hips, 0.016), ink: rag(trim, 9, 0.05) },
          {
            field: within(
              swell(hips, 0.032),
              (_x, y, z) => Math.abs(z - 0.055 - y * 0.12) - 0.0175,
            ),
            ink: dull(0x3a2a20, 1),
          },
        ]
      },
      head: () => [{ field: ball(0, 0, -0.05, 0.03), ink: pit }],
      arm: (side) => {
        const n = 0.305
        const field = join(0.02, shaft(n, 0.043, 0.032, 0.044), ball(0, 0, 0, 0.052))
        return [
          { field, ink: own },
          {
            field: within(
              swell(field, 0.017),
              (x, y, z) => -n * (side > 0 ? 0.95 : 0.7) + mottle(x, y, 0, 30, 5) * 0.06 - z,
            ),
            ink: shirt,
          },
        ]
      },
      hand: (side, grip) => {
        const n = 0.28
        const { palm, fingers } = mitt(n, side, grip, 0.115)
        return [
          { field: join(0.02, shaft(n, 0.033, 0.026, 0.035), palm), ink: down(-0.02, -n - 0.12) },
          { field: fingers, ink: dull(0x3a2632, 1) },
          // 断頭台で縛られていた縄。
          {
            field: within(
              shaft(n, 0.047, 0.045),
              (x, y, z) => Math.abs(z + n * 0.86 + y * 0.3 - x * 0.2) - 0.022,
            ),
            ink: (_x, y, z) =>
              Math.sin((z + y) * 190) > 0 ? tint(0x8a7650, 1) : tint(0x51452f, 1),
          },
        ]
      },
      thigh: (side) => {
        const field = shaft(0.43, 0.068, 0.042, 0.068)
        return [
          { field, ink: own },
          {
            field: within(
              swell(field, 0.015),
              (x, y, z) => (side < 0 ? -0.44 : -0.36) + mottle(x, y, 0, 26, 7) * 0.05 - z,
            ),
            ink: rag(trim, 11 + side, 0.06),
          },
        ]
      },
      shin: (side) => {
        const n = 0.41
        const field = shaft(n, 0.041, 0.027, 0.045, -0.012)
        return [
          { field, ink: down(-0.05, -n - 0.1) },
          ...(side < 0
            ? [
                {
                  field: within(swell(field, 0.014), (x, y, z) =>
                    Math.max(-0.2 - z + mottle(x, y, 0, 30, 8) * 0.06, z - 0.02),
                  ),
                  ink: rag(trim, 12, 0.08),
                },
              ]
            : []),
        ]
      },
      foot: () => [{ field: soleOf(), ink: dull(0x33202c, 2) }],
      trail: hung([
        strip('headless/tail', 3, {
          from: [-0.09, 0.02, 0.05],
          to: [-0.13, 0.03, -0.4],
          wide: 0.12,
          ink: shirt,
          pull: 55,
        }),
        strip('headless/front', 4, {
          from: [0.09, -0.05, 0.04],
          to: [0.12, -0.06, -0.26],
          wide: 0.07,
          ink: shirt,
          pull: 60,
        }),
        strip('headless/rope', 5, {
          on: 'torso',
          from: [0.08, 0.05, 0.37],
          to: [0.15, 0.07, -0.02],
          wide: 0.018,
          ink: tint(0x7a6846, 1),
          pull: 50,
        }),
      ]),
    }
  })
const hues: readonly Dress[] = [
  { skin: 0x9ea09a, cloth: 0xa89c80, trim: 0x3e4a44, hair: 0x2a221e },
  { skin: 0xa29a8e, cloth: 0x8e9088, trim: 0x55392c, hair: 0x5a4430 },
  { skin: 0x949c9e, cloth: 0xa08a6a, trim: 0x34384a, hair: 0x1c1a20 },
]
const dressOf = (seed: number) => hues[Math.floor(trait(seed, 32) * hues.length)]!
const holding = (s: Subject) => {
  if (s.lost?.includes('armL')) return false
  const { act } = s
  // 投げるときは予備の終わりで手を離れ、拾うときは有効の終わりで手に戻る。
  if (act?.name === 'toss') return act.t < act.wind
  if (act?.name === 'stoop') return act.t >= act.wind + act.hit * 0.6
  return !s.form?.['thrown']
}
const moodOf = (s: Subject, t: number, look: number): Mood => {
  const { act } = s
  const dart = twitch(t, s.seed, 9, 1.1) - twitch(t, s.seed, 13, 1.6)
  const mood = {
    look: clamp(look + dart * 0.8, -0.75, 0.75),
    up: 0.25 * twitch(t, s.seed, 17, 1.9),
  }
  if (act?.name === 'call') {
    const [w, h, r] = phases(act)
    const shake = h > 0 && h < 1 ? 0.08 * shiver(t, 2) : 0
    return { ...mood, gape: 0.25 + 0.6 * smooth(clamp(w * 2 - 1)) * (1 - r) + shake }
  }
  if (act) return { ...mood, gape: 0.65 }
  // 口は言葉の形に動き続ける。
  return {
    ...mood,
    gape:
      0.22 +
      0.16 * Math.max(0, Math.sin(t * 5.1 + s.seed)) * Math.max(0, Math.sin(t * 0.9)) +
      0.1 * Math.sin(t * 1.3),
  }
}
function carried(out: Volumes, p: Placed, dress: Dress, s: Subject, m: Puppet) {
  if (s.dead !== undefined) {
    if (s.form?.['thrown'] || s.lost?.includes('head')) return
    // 倒れると首は手を離れ、横倒しに転がる。
    const k = clamp(s.dead / 0.5)
    const grip = at(p.hands[0], [0.03, 0, -0.06])
    const from: Vec = [grip[0], grip[1], grip[2] - 0.3 * p.size],
      to = at(p.root, [0.62, -0.42 - trait(s.seed, 22) * 0.2, 0.09])
    const spot = blend(from, to, k * k)
    out.put(
      skullPiece({ ...face, dark: true }),
      chain(
        frame(...spot, m.angle + 0.6 * k, 0.3 * k, 1.35 * k, p.size * 1.12),
        frame(0, 0, -0.18),
      ),
      dress,
    )
    return
  }
  if (!holding(s) || s.rise !== undefined) return
  const palm = at(p.hands[0], [0.03, 0, -0.06])
  // 髪で提がり、手の動きに遅れて揺れる。顔は見る先へ独りで回る。
  // 手が低いときは、首を手の前の地面に転がして引きずる。
  const low = Math.max(0, 0.56 - (palm[2] - s.z) / p.size)
  const seat: Frame = chain(
    square([...p.root.slice(0, 9), ...palm], p.size),
    frame(low * 0.4, 0, low),
  )
  const swung = trail(m.bobs, 'head', seat, [0, 0, 0], [0, 0, -0.5], m.dt, 70, 4, 1.4)
  const look = s.look ? m.look : 0.5 * Math.sin(m.time * 0.6 + s.seed)
  // 首は髪を束ねた頭頂を軸に傾く。
  const crown = chain(
    swung,
    frame(
      0,
      0,
      -0.2,
      look * 0.8,
      s.act?.name === 'call' ? -0.75 : -0.4,
      0.06 * Math.sin(m.time * 1.1),
      1.12,
    ),
  )
  const hang = chain(crown, frame(0, 0, -0.29))
  severedHead(out, hang, dress, moodOf(s, m.time, look * 0.4))
  if (low < 0.12) out.put(hank(), chain(swung, frame(0, 0, -0.215)), dress)
}
export function headless(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  return husk(
    out,
    s,
    m,
    {
      build: build(),
      size: (0.99 + trait(s.seed, 17) * 0.07) * (s.size ?? 1),
      dress: dressOf(s.seed),
      pace: 0.9,
      way: 'lamed',
      dash: 0,
      walk,
      acts,

      wound: [0, 0, 0.42],
      extra: carried,
    },
    seconds,
  )
}
// 地面に落ちた首。目と口だけが動き、顎を支えに少しずつ向きを変える。
export function severed(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const size = 1.12 * (s.size ?? 1)
  advance(m, s, seconds, 1, { turning: 3 })
  const dead = s.dead !== undefined
  const look = gaze(m, s, 5, 1.1)
  const t = m.time
  const mood = moodOf(s, t, look)
  // 投げられて宙にある間は、縦に回りながら飛ぶ。
  const fast = m.speed > 1.5 ? 1 : 0
  m.go = approach(m.go, fast, fast ? 30 : 7, m.dt)
  const spin = m.go > 0.02 ? ((m.phase * 1.4) % TAU) * m.go : 0
  const kick = clamp(1 - (s.hurt ?? 9) / 0.35)
  const rock = 0.1 * twitch(t, s.seed, 7) + (s.act?.name === 'call' ? 0.03 * shiver(t, 3) : 0)
  const tip = dead ? smooth(clamp(s.dead! / 0.4)) : 0
  // 頬を下にして転がり、口が横へ開く。
  const lean = 0.5 * (trait(s.seed, 23) > 0.5 ? 1 : -1)
  const middle: Vec = [0, 0, -0.17]
  // 頭の中心を地面から浮かせ、回っても床へ沈まないようにする。
  const height = 0.12 + 0.06 * kick - 0.01 * tip
  const root = frame(s.x, s.y, s.z + height * size, m.angle + look * 0.35 * (1 - m.go), 0, 0, size)
  const head = chain(
    chain(
      root,
      frame(
        0,
        0,
        0,
        0,
        spin - 0.5 - rock - 0.5 * kick,
        lean + 1 * tip * Math.sign(lean) + kick * 0.6,
      ),
    ),
    frame(...middle),
  )
  const dress = worn(dressOf(s.seed), s)
  severedHead(out, head, dress, { ...mood, dead })
  const spot = at(root, [0, 0, 0.02])
  const drawn: Drawn = { head: spot, chest: spot, hands: [spot, spot], feet: [spot, spot] }
  return dead ? drawn : { ...drawn, glow: [at(head, [0.1, 0, 0.11])] }
}
