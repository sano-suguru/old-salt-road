import { add } from '../../core/rig.ts'
import { base, shiver, tread, twitch, type Drive } from '../../dead/gait.ts'
import { type Posed } from '../../dead/risen.ts'
import type { Act, Subject } from '../../subject.ts'
import { held, phases, strike } from './move.ts'
export function walk(d: Drive, s: Subject): Posed {
  const p: Posed = base(d.hip)
  const { phase, go, t, seed, hunt } = d
  const u = Math.sin(phase),
    w = Math.cos(phase)
  tread(p, d, { duty: 0.6, lift: 0.06, drags: [0.1, 0.5], wide: 0.1 })
  const breath = Math.sin(t * 1.2 + seed)
  const lead = 0.03 * w * go
  p.hips = [-0.02, 0.05 * u * go, d.hip - 0.05 + 0.015 * w * go]
  p.hipTurn = [0.02, -0.06 * u * go, 0.14 * w * go]
  p.spine = [0.06 + 0.02 * breath + 0.1 * hunt, 0.14 + 0.08 * u * go, -0.12 * w * go - 0.18]
  p.neck = [0, 0, 0]
  if (!s.form?.['thrown'] || s.act?.name === 'toss') {
    // 首は顔の高さまで持ち上げず、灯りのように前へ差し出す。
    p.hands = [
      [0.44 + lead + 0.08 * hunt, -0.24, 1.36 + 0.14 * hunt + 0.012 * breath],
      [0.02 - 0.12 * w * go, 0.27, 0.68],
    ]
    p.elbows[0] = [-0.2, -1, -0.7]
    p.grip = [true, false]
  } else {
    // 首がない間は、両手で前を探りながら首の見る方へ歩く。
    const grope = Math.sin(t * 2.3 + seed)
    p.spine = [0.22 + 0.03 * breath, 0.05 * u * go, 0.12 * grope]
    p.hands = [
      [0.52 + 0.06 * grope, -0.24 - 0.08 * grope, 1.02 + 0.08 * Math.sin(t * 1.7)],
      [0.5 - 0.06 * grope, 0.26 - 0.08 * grope, 0.92 - 0.08 * Math.sin(t * 1.9)],
    ]
  }
  const jerk = twitch(t, seed, 5)
  p.spine = add(p.spine, [-0.15 * jerk, 0.12 * jerk, 0])
  return p
}
export const acts: Record<string, (calm: Posed, d: Drive, act: Act) => Posed> = {
  // 首を後ろへ振りかぶり、下から上へ放る。
  toss: (calm, d, act) =>
    strike(
      calm,
      act,
      {
        coil: {
          hips: [-0.16, 0, d.hip - 0.14],
          hipTurn: [0.1, 0, -0.5],
          spine: [0.02, -0.2, -0.75],
          feet: [
            [-0.22, -0.14, 0.065],
            [0.22, 0.14, 0.065],
          ],
          hands: [
            [-0.42, -0.42, 0.86],
            [0.45, 0.2, 1.1],
          ],
        },
        hit: {
          hips: [0.14, 0, d.hip - 0.06],
          hipTurn: [0.1, 0, 0.4],
          spine: [0.1, 0.1, 0.7],
          feet: [
            [-0.22, -0.14, 0.065],
            [0.26, 0.14, 0.065],
          ],
          hands: [
            [0.62, 0.05, 1.5],
            [-0.12, 0.42, 0.85],
          ],
          grip: [false, false],
        },
        follow: {
          hands: [
            [0.42, 0.25, 1.62],
            [-0.2, 0.44, 0.8],
          ],
        },
      },
      d.t,
    ),
  // 膝を突き、地面を手で探って髪を掴む。
  stoop: (calm, d, act) => {
    const [, h, r] = phases(act)
    const feel = Math.sin(d.t * 7) * 0.06 * (1 - h)
    return held(calm, act, {
      ...calm,
      hips: [-0.12, 0, d.hip * 0.5],
      hipTurn: [0.45, 0, 0],
      spine: [0.75 - 0.3 * h, -0.12, -0.2],
      feet: [
        [0.24, -0.15, 0.065],
        [-0.34, 0.14, 0.065],
      ],
      toes: [
        [0, 0, 0],
        [0.9, 0, 0],
      ],
      hands: [
        [0.55 + feel, -0.2 + feel, 0.12 + 0.24 * h + 0.5 * r],
        [0.42 - feel, 0.24, 0.08],
      ],
      grip: [h > 0.4, false],
    })
  },
  // 首を高く掲げて叫ばせる。体は突っ張ったまま震える。
  call: (calm, d, act) => {
    const [, h] = phases(act)
    const s = 0.02 * shiver(d.t, 4) * (h > 0 && h < 1 ? 1 : 0.2)
    return held(calm, act, {
      ...calm,
      hips: [-0.03, 0, d.hip - 0.03],
      spine: [-0.14 + s, 0.1, 0.25],
      hands: [
        [0.4 + s, -0.2, 1.78 + s],
        [-0.12, 0.5, 0.72 - s],
      ],
      grip: [true, false],
    })
  },
  // 首を後ろへ引いて庇い、空いた右手だけで掴みかかる。
  grab: (calm, d, act) =>
    strike(
      calm,
      act,
      {
        coil: {
          hips: [-0.12, 0, d.hip - 0.1],
          spine: [-0.2, 0, 0.65],
          hands: [calm.hands[0], [-0.25, 0.5, 1.35]],
        },
        hit: {
          hips: [0.18, 0, d.hip - 0.13],
          spine: [0.48, 0, -0.45],
          hands: [
            [0.05, -0.5, 1.02],
            [0.76, 0.02, 1.12],
          ],
        },
      },
      d.t,
    ),
}
