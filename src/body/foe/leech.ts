import { clamp, ease, mix, smooth, TAU } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import { hot, tint, warm } from '../core/ink.ts'
import { advance, type Puppet } from '../core/puppet.ts'
import { add, along, at, blend, chain, frame, pointing, type Frame, type Vec } from '../core/rig.ts'
import { ball, join, limb, mottle, type Ink } from '../core/sculpt.ts'
import { ember, type Volumes } from '../core/volume.ts'
import type { Drawn } from '../motion/human.ts'
import type { Subject } from '../subject.ts'
import { swing, worn } from './beast/pose.ts'
import { part } from './beast/shape.ts'

// 血吸い虫の群れ。三節の体で尺取りに進み、吸った血が琥珀色の皮の下に透ける。
const unit = 1 / 48
const link = 0.1
// 縮んだときと伸びたときの、前後の吸盤の間。
const short = link * 1.25,
  long = link * 2.95
const step = long - short
// 皮を透けて出る、琥珀色の弱い光。
const clear = ember(0xc08a3c)
const amber =
  (seed: number, full: number): Ink =>
  (x, y, z) => {
    const v = mottle(x, y, z, 22, seed)
    // 落ち葉や赤い肉の床と見分けられるよう、濡れた黒い背の下に、血の琥珀色を透かす。
    const back = z - Math.abs(y) * 0.55
    if (back > 0.012) return tint(back > 0.026 ? 0x1c0f0c : 0x3d160f, 0.9 + v * 0.3, 7)
    if (v > 0.8 - full) return v > 0.9 - full * 0.6 ? hot : warm
    if (v > 0.5 - full * 0.5) return clear
    return tint(z < -0.012 ? 0xf2d79a : 0xb0602c, 0.85 + v * 0.4, 7)
  }
const box = [
  [-0.05, -0.07, -0.05],
  [link + 0.05, 0.07, 0.07],
] as const
const tail = part('leech/tail', unit, box, () => [
  {
    field: join(
      0.01,
      limb(0, 0, 0, link, 0, 0.008, 0.024, 0.04),
      ball(0, 0, -0.012, 0.03, 0.032, 0.018),
    ),
    ink: amber(2, 0.05),
  },
])
const middle = part('leech/middle', unit, box, () => [
  {
    field: join(
      0.01,
      limb(0, 0, 0.008, link, 0, 0.004, 0.037, 0.034),
      ball(link / 2, 0, 0.006, 0.05, 0.042, 0.036),
    ),
    ink: amber(3, 0.2),
  },
])
const front = part('leech/front', unit, box, () => [
  {
    field: limb(link + 0.004, 0, -0.006, link + 0.02, 0, -0.008, 0.016),
    ink: tint(0x2a0f0c, 1, 5),
  },
  {
    field: join(
      0.01,
      limb(0, 0, 0.004, link * 0.8, 0, 0, 0.034, 0.02),
      ball(link, 0, -0.004, 0.018, 0.028, 0.024),
    ),
    ink: amber(4, 0.02),
  },
])
const parts = [tail, middle, front] as const
// 後ろの吸盤から、節ごとの向きに従って三節を並べる。
function crawl(
  out: Volumes,
  base: Frame,
  turns: readonly [number, number][],
  dress: Parameters<Volumes['put']>[2],
) {
  let joint = at(base, [0, 0, 0])
  let tip = joint
  turns.forEach(([pitch, yaw], i) => {
    const f: Frame = [...chain(base, frame(0, 0, 0, yaw, pitch)).slice(0, 9), ...joint]
    out.put(parts[i]!(), f, dress)
    tip = joint = at(f, [link, 0, 0])
  })
  return tip
}
// 吸盤の間が gap になるように、背を持ち上げる角度。
const arch = (gap: number) => Math.acos(clamp((gap / link - 1) / 2, 0, 1))
export function leech(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const size = (s.size ?? 1) * 1.35
  advance(m, s, seconds, () => step * size * 1.6, { turning: 5 })
  const count = Math.round(clamp(s.form?.['count'] ?? 8, 1, 12)),
    held = clamp(s.form?.['held'] ?? 0)
  const act = swing(s.act)
  const root = frame(s.x, s.y, s.z, m.angle, 0, 0, size)
  const dress = worn({ wet: 0.5 }, s)
  let sum: Vec = [0, 0, 0]
  for (let i = 0; i < count; i++) {
    const q = (n: number) => trait(s.seed * 13 + i, n)
    // 一匹ずつ、速さも向きも少し違う。群れの中で前後しながら進む。
    const t = m.time * (0.85 + q(1) * 0.3) + q(2) * 9
    const ring = count === 1 ? 0 : 0.14 + 0.42 * Math.sqrt((i + q(3)) / count),
      way = i * 2.4 + q(4) + 0.25 * Math.sin(t * 0.4)
    const spot: Vec = [Math.cos(way) * ring * 1.1, Math.sin(way) * ring, 0]
    const beat = m.phase / TAU + q(5)
    const f = beat - Math.floor(beat)
    const yaw = (q(6) - 0.5) * mix(5.6, 0.7, m.go) + 0.2 * Math.sin(t * 1.3)
    const big = 0.85 + q(7) * 0.35
    const seat = chain(root, frame(...spot, yaw, 0, 0, big))
    let tip: Vec
    if (s.dead !== undefined) {
      // 力が抜けると丸まり、腹を見せて転がる。
      const d = ease(clamp((s.dead - q(8) * 0.25) / 0.35)),
        curl = (q(9) > 0.5 ? 1 : -1) * d
      tip = crawl(
        out,
        chain(seat, frame(0, 0, 0.034, 0, 0, d * 2.6)),
        [
          [0, 0],
          [0.1 * d, curl * 1.0],
          [0.1 * d, curl * 2.0],
        ],
        dress,
      )
    } else if (held > 0.5) {
      // 頭を食い込ませて取り付き、尾が垂れて脈打つ。
      const a = way,
        high = 0.35 + 1.05 * ((i * 0.618 + q(3)) % 1)
      const thick = (high > 1.15 ? 0.15 : high > 0.7 ? 0.2 : 0.13) / size
      const gulp = Math.max(0, Math.sin(t * 5)) ** 3
      const outward: Vec = [Math.cos(a), Math.sin(a), 0]
      const from = at(root, [outward[0] * (thick + 0.02), outward[1] * thick, high / size])
      const side = along(root, [
        -outward[1] * (q(6) - 0.5) * 1.6,
        outward[0] * (q(6) - 0.5) * 1.6,
        -1,
      ])
      const base = pointing(from, side, along(root, outward), size * big * (1 + 0.1 * gulp))
      const hang = 0.25 + 0.3 * Math.sin(t * 2.2)
      tip = crawl(
        out,
        base,
        [
          [0.3, 0],
          [-0.25 - 0.3 * gulp, 0.1 * hang],
          [-0.35 * hang, 0.5 * hang],
        ],
        dress,
      )
    } else {
      // 進む間は、前の吸盤が着いてから後ろを引き寄せる。
      const reachOut = ease(clamp(f * 2)),
        pull = ease(clamp(f * 2 - 1))
      const go = smooth(0.15, 0.5, m.go)
      const gap = mix(long * 0.72, short + step * (reachOut - pull), go)
      const back = go * step * (pull - f) - gap * 0.5 - step * (reachOut - pull - 0.5) * 0.2 * go
      const a = arch(gap)
      // 止まると後ろの吸盤だけで立ち、頭を振って血の匂いを探す。
      const seek = (1 - go) * smooth(-0.2, 0.5, Math.sin(t * 0.9)) * (s.mind === 'eat' ? 0 : 1)
      let rear: readonly [number, number][] = [
        [mix(-a, -0.9, seek), 0],
        [mix(0, -1.15, seek), 0.35 * seek * Math.sin(t * 2.1)],
        [mix(a, -0.4 + 0.4 * Math.sin(t * 3.1), seek), 0.9 * seek * Math.sin(t * 2.1 - 0.5)],
      ]
      let base = chain(seat, frame(back, 0, 0.03))
      if (act.name) {
        // 縮んで溜め、一斉に跳びかかる。
        const late = clamp(act.fly * 1.35 - q(8) * 0.35),
          fly = ease(late) * (1 - act.r)
        const wind = act.w * (1 - late)
        rear = rear.map(([p, y], n): [number, number] => [
          mix(
            mix(p, [-1.25, 0.1, 1.25][n]!, wind),
            -0.35 + 0.2 * n + 0.25 * Math.sin(t * 30 + n),
            late * (1 - act.r),
          ),
          y * (1 - act.w),
        ])
        const jump = Math.sin(Math.PI * clamp(late * 0.62)) * (1 - act.r)
        const aim = at(root, [0.75 + 0.2 * q(9), spot[1] * 0.35, 0.55 + 0.75 * q(3)])
        const from = at(base, [0, 0, 0])
        const now = add(blend(from, aim, fly), [0, 0, 0.25 * jump * size])
        base = [...chain(root, frame(0, 0, 0, yaw * (1 - act.w), 0, 0, big)).slice(0, 9), ...now]
      }
      tip = crawl(out, base, rear, dress)
    }
    sum = add(sum, [tip[0] / count, tip[1] / count, tip[2] / count])
  }
  return {
    head: sum,
    chest: sum,
    hands: [sum, sum],
    feet: [at(root, [0, -0.2, 0]), at(root, [0, 0.2, 0])],
  }
}
