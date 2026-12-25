import { once } from '../../core/carvings.ts'
import { chain, frame, type Frame } from '../../core/rig.ts'
import { ball, join, limb, mottle, sculpt, swell, within, type Ink } from '../../core/sculpt.ts'
import type { Dress, Volumes } from '../../core/volume.ts'
import { bone, hair, hot, pale, tint } from '../../dead/rot.ts'
import { jawed, skullPiece, type Face } from './head.ts'
// 首を運ぶ死者。左手で自分の首の髪を掴んで提げ、首が見る方へ体が歩く。
// 肩の間に何もないことと、体の前に突き出した顔で見分ける。
export const unit = 1 / 48
const faceInk: Ink = (x, y, z, d) =>
  z < 0.085 + (mottle(x, y, z, 26, 3) - 0.5) * 0.04 ? tint(0x3c1719, 1, 4) : pale(4)(x, y, z, d)
const locks: Ink = (x, y, z) =>
  hair(Math.sin(Math.atan2(y, x + 0.02) * 11 + z * 7) > 0 ? 1.35 : 0.6, 3)
export const face: Face = {
  key: 'headless',
  unit,
  ink: faceInk,
  wide: 1.05,
  long: 0,
  torn: 0.2,
  fang: 0.014,
  socket: 0.026,
  neck: false,
  over: (skull) => [
    // 切り口。骨を囲む肉が短く残る。
    {
      field: limb(-0.03, 0, 0.055, -0.02, 0, 0.15, 0.036, 0.034),
      ink: (x, y, z) =>
        z < 0.045
          ? Math.hypot(x + 0.03, y) < 0.016
            ? bone(1.2)
            : tint(0x3f1618, 1, 6)
          : faceInk(x, y, z, 0),
    },
    {
      field: within(swell(skull, 0.017), (x, y, z) =>
        Math.max(0.235 - z + x * 1.1 + Math.abs(y) * 0.2, x - 0.075),
      ),
      ink: locks,
    },
    // 後ろ髪と、頬に張り付いた束。
    {
      field: join(
        0.02,
        limb(-0.075, 0, 0.23, -0.1, 0, 0.09, 0.055, 0.04),
        limb(-0.085, 0.03, 0.12, -0.1, 0.045, -0.02, 0.032, 0.0149),
        limb(-0.03, -0.075, 0.24, 0.01, -0.082, 0.09, 0.024, 0.0149),
      ),
      ink: locks,
    },
  ],
}
// 眼球。向きを変えられるように別の部品にし、瞳だけを光らせる。
const eye = () =>
  once('foe/headless/eye', () =>
    sculpt(
      unit,
      [-0.04, -0.04, -0.04],
      [0.04, 0.04, 0.04],
      [
        {
          field: ball(0, 0, 0, 0.0265),
          ink: (x, y, z) => (x > 0.008 && Math.hypot(y, z) < 0.0145 ? hot : tint(0xb8ae98, 1.1, 6)),
        },
      ],
    ),
  )
// 手で掴んだ髪の束。頭の上から手へ集まる。
export const hank = () =>
  once('foe/headless/hank', () =>
    sculpt(
      unit,
      [-0.09, -0.08, -0.03],
      [0.09, 0.08, 0.24],
      [
        {
          field: join(
            0.01,
            limb(-0.045, 0.03, 0, 0, 0, 0.19, 0.03, 0.017),
            limb(0.03, -0.03, 0, 0, 0, 0.19, 0.03, 0.017),
            limb(-0.02, -0.045, 0, 0, 0, 0.2, 0.022, 0.017),
          ),
          ink: locks,
        },
      ],
    ),
  )
export type Mood = { gape: number; look: number; up: number; dead?: boolean }
export function severedHead(out: Volumes, m: Frame, dress: Dress, { gape, look, up, dead }: Mood) {
  out.put(skullPiece({ ...face, dark: !!dead }), m, dress)
  jawed(out, m, face, gape, dress, 0.08)
  if (dead) return
  for (const side of [-1, 1])
    out.put(eye(), chain(m, frame(0.074, 0.034 * side, 0.206, look, -up)), dress)
}
