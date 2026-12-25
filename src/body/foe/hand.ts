import { clamp, ease as smooth, mix } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import { once } from '../core/carvings.ts'
import { advance, approach, type Puppet } from '../core/puppet.ts'
import { along, at, blend, bone, chain, frame, reach, type Frame, type Vec } from '../core/rig.ts'
import { ball, join, limb, mottle, sculpt, within, type Ink } from '../core/sculpt.ts'
import type { Dress, Volumes } from '../core/volume.ts'
import { shiver, twitch } from '../dead/gait.ts'
import { worn } from '../dead/risen.ts'
import { bone as ivory, dull, hot, rag, skin, tint, trim, warm } from '../dead/rot.ts'
import type { Drawn } from '../motion/human.ts'
import { stride } from '../motion/step.ts'
import type { Subject } from '../subject.ts'
import { phases } from './people-move.ts'

// 這う手。前腕の途中で断たれた手が、指を脚にして走る。
// 小さく映っても指の並びが読めるよう、実際の手より大きくする。
const unit = 1 / 64
const cycle = 0.34
const hide =
  (seed: number): Ink =>
  (x, y, z) => {
    const v = mottle(x, y, z, 11, seed)
    return v > 0.72 ? tint(0x4a2e3a, 1, 2) : skin(0.78 + v * 0.4, 2)
  }
const segment = (tip: boolean) =>
  once(`foe/hand/segment${tip}`, () => {
    const n = tip ? 0.115 : 0.1
    return sculpt(
      unit,
      [-0.05, -0.05, -n - 0.05],
      [0.05, 0.05, 0.05],
      [
        {
          field: join(
            0.008,
            ball(0, 0, 0, tip ? 0.0205 : 0.024),
            limb(0, 0, 0, 0, 0, -n, tip ? 0.0185 : 0.0215, tip ? 0.0135 : 0.0185),
          ),
          ink: (x, y, z, d) => (tip && z < -0.055 ? dull(0x33202c, 2) : hide(3)(x, y, z, d)),
        },
        // 剥がれかけた黒い爪。
        ...(tip
          ? [
              {
                field: limb(0.012, 0, -n + 0.02, 0.004, 0, -n - 0.022, 0.0125, 0.0085),
                ink: tint(0x1c1416, 1.2, 6),
              },
            ]
          : []),
      ],
    )
  })
const palmPiece = () =>
  once('foe/hand/palm', () => {
    const back = join(
      0.02,
      limb(-0.075, -0.035, 0, 0.055, -0.052, 0, 0.034, 0.028),
      limb(-0.075, 0.03, 0, 0.055, 0.052, -0.004, 0.034, 0.026),
      limb(-0.07, 0, 0.008, 0.06, 0, 0.008, 0.034, 0.03),
    )
    const wrist = limb(-0.08, 0, 0.004, -0.27, 0, 0.012, 0.035, 0.041)
    const whole = join(0.025, back, wrist)
    return sculpt(
      unit,
      [-0.36, -0.11, -0.07],
      [0.12, 0.11, 0.09],
      [
        {
          field: whole,
          ink: (x, y, z, d) => {
            // 甲の腱と、その間に沈む神の血の筋。
            if (z > 0.018 && x > -0.06) {
              const v = Math.abs(((((y + 0.2 + x * 0.1) % 0.034) + 0.034) % 0.034) - 0.017)
              if (v < 0.006) return skin(1.35, 2)
              if (Math.abs(y - 0.012 - x * 0.2) < 0.008 && x < 0.04) return warm
            }
            return x < -0.235 ? tint(0x5c181a, 1, 6) : hide(5)(x, y, z, d)
          },
        },
        // 切り口。二本の骨の間が光る。
        {
          field: ball(-0.275, 0, 0.012, 0.024, 0.03, 0.03),
          ink: (_x, y) => (Math.abs(y) < 0.01 ? hot : tint(0x6a1c1c, 1, 6)),
        },
        {
          field: join(
            0,
            limb(-0.26, 0.018, 0.012, -0.318, 0.021, 0.018, 0.0125),
            limb(-0.26, -0.017, 0.012, -0.298, -0.02, 0.01, 0.0125),
          ),
          ink: ivory(1.3),
        },
        // 袖口の残り。
        {
          field: within(
            limb(-0.13, 0, 0.004, -0.25, 0, 0.012, 0.05, 0.058),
            (x, y, z) => -0.27 + mottle(0, y, z, 30, 4) * 0.05 - x,
          ),
          ink: rag(trim, 6, 0.1),
        },
      ],
    )
  })
const cuff = () =>
  once('foe/hand/cuff', () =>
    sculpt(
      unit,
      [-0.26, -0.06, -0.04],
      [0.02, 0.06, 0.03],
      [
        {
          field: (x, y, z) =>
            Math.max(
              Math.abs(z + Math.sin(y * 50) * 0.008) - 0.0125,
              Math.abs(y) - 0.045 - x * 0.06,
              -0.2 + mottle(0, y, 0, 40, 5) * 0.09 - x,
              x,
            ),
          ink: rag(trim, 9, 0.08),
        },
      ],
    ),
  )
// 指の付け根、立ったときの指先、歩みのずれ。0番が親指。
const digits: readonly { root: Vec; tip: Vec; beat: number }[] = [
  { root: [-0.035, -0.058, -0.004], tip: [0.045, -0.165, 0], beat: 0.35 },
  { root: [0.058, -0.05, 0], tip: [0.175, -0.085, 0], beat: 0 },
  { root: [0.068, -0.016, 0.004], tip: [0.21, -0.022, 0], beat: 0.55 },
  { root: [0.06, 0.018, 0.002], tip: [0.19, 0.042, 0], beat: 0.15 },
  { root: [0.046, 0.05, -0.002], tip: [0.135, 0.108, 0], beat: 0.7 },
]
const hues: readonly Dress[] = [
  { skin: 0x9c9a90, trim: 0x5c3a34 },
  { skin: 0x8f9894, trim: 0x4a5160 },
  { skin: 0xa39284, trim: 0x5e5236 },
]
type Shape = { z: number; ahead: number; pitch: number; roll: number; tips: Vec[] }
export function hand(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const size = (1 + trait(s.seed, 17) * 0.16) * (s.size ?? 1)
  advance(m, s, seconds, cycle * size, { turning: 14 })
  const t = m.time,
    { go, phase } = m
  const dead = s.dead !== undefined
  // 右手と左手がいる。鏡写しにする代わりに、親指の側を入れ替える。
  const flip = trait(s.seed, 24) > 0.5 ? -1 : 1
  const heldNow = clamp(s.form?.['held'] ?? 0)
  m.ward = approach(m.ward, heldNow, 14, m.dt)
  m.hunt = approach(m.hunt, s.mind === 'chase' ? 1 : 0, 5, m.dt)
  const quick = Math.sin(phase * 2)
  const calm: Shape = {
    z: 0.105 + 0.014 * quick * go + 0.008 * Math.sin(t * 2.2 + s.seed) - 0.02 * m.hunt * (1 - go),
    ahead: 0,
    pitch: -0.14 + 0.08 * Math.cos(phase * 2) * go,
    roll: 0.1 * Math.sin(phase) * go,
    tips: digits.map(({ tip, beat }, i) => {
      const [x, z] = stride(phase + beat * Math.PI * 2, cycle * 0.55, 0.055, 0.55)
      // 止まっている間は、一本ずつ地面を叩いて探る。
      const tap = 0.05 * twitch(t, s.seed, 30 + i, 1.7) * (1 - go)
      return [tip[0] + (x - 0.02) * go, tip[1], tap + z * go]
    }),
  }
  let shape = calm
  const { act } = s
  if (act?.name === 'seize') {
    const [w, h, r] = phases(act)
    const crouch = smooth(clamp(w * 1.6)),
      leap = clamp(h * 1.5)
    const quiver = 0.006 * shiver(t, 2) * crouch
    const coil: Shape = {
      z: 0.05 + quiver,
      ahead: -0.07,
      pitch: -0.55,
      roll: quiver,
      tips: calm.tips.map((v, i) => [v[0] * (i ? 0.75 : 1), v[1] * 1.25, 0]),
    }
    // 掌を前へ向け、指を広げて跳ぶ。
    const open: Shape = {
      z: 0.2 + 0.08 * Math.sin(leap * Math.PI),
      ahead: 0.14 * leap,
      pitch: -1.15,
      roll: 0.1,
      tips: digits.map(({ tip }) => [
        0.19 + tip[0] * 0.2,
        tip[1] * 1.9,
        0.2 + (tip[0] - 0.05) * 1.2,
      ]),
    }
    shape =
      w < 1
        ? morph(calm, coil, crouch)
        : r > 0
          ? morph(open, calm, smooth(r))
          : morph(coil, open, smooth(leap))
  }
  if (m.ward > 0.01) {
    // 足首を握り込み、断続して締め付ける。
    const squeeze = 0.012 * Math.max(0, Math.sin(t * 6)) + 0.004 * shiver(t, 3)
    const grip: Shape = {
      z: 0.13,
      ahead: 0.02,
      pitch: -0.95 + squeeze * 3,
      roll: 0.12 * Math.sin(t * 2.6),
      tips: digits.map(({ tip }, i) =>
        i ? [0.2 - squeeze, tip[1] * -0.1 + 0.075, 0.075 + i * 0.026] : [0.18 - squeeze, 0.0, 0.14],
      ),
    }
    shape = morph(shape, grip, m.ward)
  }
  const kick = clamp(1 - (s.hurt ?? 9) / 0.35) ** 1.5
  shape = {
    ...shape,
    z: shape.z + 0.09 * kick,
    roll: shape.roll + 1.1 * kick,
    pitch: shape.pitch - 0.4 * kick,
  }
  if (s.stagger) shape.roll += 0.3 * Math.sin(t * 14)
  const down = dead ? clamp(s.dead! / 0.35) : s.rise !== undefined ? 1 - smooth(clamp(s.rise)) : 0
  if (down > 0) {
    // 掌を上にして裏返り、指が内へ折れて縮む。
    const curl = dead ? smooth(clamp((s.dead! - 0.2) / 0.5)) : 1
    const still: Shape = {
      z: 0.04 + 0.16 * Math.sin(Math.PI * down),
      ahead: 0,
      pitch: 0,
      roll: Math.PI * 0.93,
      tips: digits.map(({ tip }) => [
        mix(tip[0], 0.045, curl * 0.75),
        tip[1] * mix(1, 0.6, curl),
        0.13,
      ]),
    }
    shape = morph(shape, still, down)
  }
  const root = frame(s.x, s.y, s.z, m.angle, 0, 0, size)
  const place = (v: Vec): Vec => [v[0], v[1] * flip, v[2]]
  const palm = chain(
    root,
    frame(shape.ahead, 0, shape.z, 0.06 * Math.sin(phase) * go, shape.pitch, shape.roll),
  )
  const dress = worn(hues[Math.floor(trait(s.seed, 32) * hues.length)]!, s)
  out.put(palmPiece(), palm, dress)
  digits.forEach(({ root: r }, i) =>
    finger(out, palm, root, place(r), place(shape.tips[i]!), dress),
  )
  // 袖は地面を引きずる。
  const lift = Math.atan2(palm[2]!, size) + 0.12
  if (!dead) out.put(cuff(), chain(palm, frame(-0.18, 0, -0.03, 0, lift * 0.6)), dress)
  const spot = at(palm, [0, 0, 0.03])
  const drawn: Drawn = { head: spot, chest: spot, hands: [spot, spot], feet: [spot, spot] }
  return dead ? drawn : { ...drawn, glow: [at(palm, [-0.28, 0, 0.01])] }
}
function morph(a: Shape, b: Shape, t: number): Shape {
  return {
    z: mix(a.z, b.z, t),
    ahead: mix(a.ahead, b.ahead, t),
    pitch: mix(a.pitch, b.pitch, t),
    roll: mix(a.roll, b.roll, t),
    tips: a.tips.map((v, i) => blend(v, b.tips[i]!, t)),
  }
}
function finger(out: Volumes, palm: Frame, root: Frame, from: Vec, to: Vec, dress: Dress) {
  const k = Math.hypot(root[0]!, root[1]!, root[2]!)
  const base = at(palm, from)
  const up = along(palm, [0.2, 0, 1])
  const [joint, end] = reach(base, at(root, to), 0.1 * k, 0.13 * k, up)
  const ahead = along(root, [1, 0, 0])
  out.put(segment(false), bone(base, joint, ahead, k), dress)
  out.put(segment(true), bone(joint, end, ahead, k), dress)
}
