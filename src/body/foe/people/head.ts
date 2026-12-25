import { once } from '../../core/carvings.ts'
import { chain, frame, type Frame } from '../../core/rig.ts'
import {
  ball,
  carved,
  join,
  limb,
  sculpt,
  swell,
  within,
  type Field,
  type Ink,
  type Layer,
} from '../../core/sculpt.ts'
import type { Dress, Volumes } from '../../core/volume.ts'
import { bone, hot, pit, warm } from '../../dead/rot.ts'

// 顎を別の部品にした死者の頭。首の付け根が原点で、頭骨の中心は高さ 0.215 m。
export type Face = {
  key: string
  unit: number
  ink: Ink
  // 顎の幅と長さ、口が裂けて広がる度合い。
  wide: number
  long: number
  torn: number
  // 歯の長さ（m）。
  fang: number
  socket: number
  // 光が消えた、死んだ頭。
  dark?: boolean
  neck?: boolean
  over?: (skull: Field) => Layer[]
}
const hinge = [0.012, 0, 0.142] as const
const teeth = (o: Face, z: number, up: boolean): Layer[] => {
  const n = 7
  return Array.from({ length: n }, (_, i) => {
    const a = (i / (n - 1) - 0.5) * 2
    // 歯は揃えず、欠けた所と長い牙を作る。
    const len = o.fang * [0.7, 1.15, 0.5, 0.85, 0.2, 1.2, 0.75][(i + (up ? 0 : 3)) % n]!
    const y = a * 0.036 * o.wide,
      x = 0.06 + o.long - a * a * 0.05
    return {
      field: limb(x, y, z, x + 0.004, y, z + (up ? -len : len), 0.0125, 0.008),
      ink: bone(1.35),
    }
  })
}
export function skullPiece(o: Face) {
  return once(`foe/${o.key}/skull${o.dark ? 'dark' : ''}`, () => {
    const skull = join(
      0.03,
      ball(-0.008, 0, 0.215, 0.1, 0.076, 0.092),
      ball(0.05 + o.long * 0.4, 0, 0.17, 0.046 + o.long * 0.4, 0.044 * o.wide, 0.045),
      ball(0.072, 0, 0.236, 0.03, 0.055, 0.018),
    )
    const mouth = join(
      0.01,
      ball(0.06 + o.long, 0, 0.112, 0.07 + o.torn * 0.04, 0.042 * o.wide, 0.036),
      ball(0.02, 0, 0.12, 0.05, 0.034 * o.wide, 0.03),
    )
    const eyes = [1, -1].map((s) => ball(0.092, 0.034 * s, 0.206, 0.032, o.socket, o.socket * 1.05))
    const nose = ball(0.105 + o.long * 0.7, 0, 0.165, 0.016, 0.0145, 0.02)
    const glow = o.dark ? pit : hot
    return sculpt(
      o.unit,
      [-0.26, -0.22, -0.12],
      [0.26, 0.22, 0.46],
      [
        ...(o.neck === false
          ? []
          : [{ field: limb(-0.03, 0, -0.06, -0.015, 0, 0.15, 0.036, 0.033), ink: o.ink }]),
        { field: carved(skull, ...eyes, mouth, nose), ink: o.ink },
        {
          field: within(join(0, ...eyes, nose), swell(skull, -0.006)),
          ink: pit,
        },
        // 喉の奥だけが、神の血の色に光る。
        {
          field: within(ball(0.045, 0, 0.112, 0.055, 0.034 * o.wide, 0.034), swell(skull, -0.004)),
          ink: (x) => (x < 0.062 ? glow : x < 0.08 ? (o.dark ? pit : warm) : pit),
        },
        ...teeth(o, 0.146, true),
        ...(o.over?.(skull) ?? []),
      ],
    )
  })
}
export function jawPiece(o: Face) {
  return once(`foe/${o.key}/jaw`, () => {
    const w = 0.047 * o.wide,
      front = 0.062 + o.long
    const field = join(
      0.012,
      limb(0, w, 0, front * 0.6, w * 0.85, -0.042, 0.0155),
      limb(0, -w, 0, front * 0.6, -w * 0.85, -0.042, 0.0155),
      limb(front * 0.6, w * 0.85, -0.042, front, 0, -0.05, 0.018, 0.021),
      limb(front * 0.6, -w * 0.85, -0.042, front, 0, -0.05, 0.018, 0.021),
      ball(front * 0.45, 0, -0.05, front * 0.5, w * 0.8, 0.0135),
    )
    return sculpt(
      o.unit,
      [-0.05, -0.16, -0.12],
      [0.24, 0.16, 0.08],
      [
        { field, ink: o.ink },
        ...teeth(o, -0.176, false).map(({ field: f, ink }) => ({
          field: (x: number, y: number, z: number) => f(x + 0.004, y, z - 0.142),
          ink,
        })),
      ],
    )
  })
}
// 頭に顎を付けて置く。gape は口の開き（ラジアン）。
export function jawed(out: Volumes, head: Frame, o: Face, gape: number, dress: Dress, slew = 0) {
  out.put(jawPiece(o), chain(head, frame(...hinge, slew * 0.3, gape, slew)), dress)
}
