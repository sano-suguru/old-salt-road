import { once } from '../core/carvings.ts'
import { grain, tint, blood } from '../core/ink.ts'
import { frame } from '../core/rig.ts'
import { ball, join, limb, mottle, sculpt } from '../core/sculpt.ts'

const plum = (v: number) => tint(0x35222f, v, 1)
const ochre = (v: number) => tint(0x5b4322, v, 1)
const hide = (v: number) => tint(0x211b24, v, 1)
const sack = (v: number) => tint(0x3f3833, v, 1)
const bone = (v: number) => tint(0x8f836b, v, 1)
const gold = (v: number) => tint(0x7a5a26, v, 3)

// 盗品を詰めた背負い袋。骨を上から突き出し、脇に瓶を縛り付ける。
export const loot = () =>
  once('robber-loot', () =>
    sculpt(
      grain,
      [-0.17, -0.24, -0.24],
      [0.12, 0.26, 0.5],
      [
        {
          field: join(
            0.05,
            ball(-0.02, 0, -0.07, 0.125, 0.165, 0.15),
            ball(-0.01, 0.01, 0.06, 0.1, 0.12, 0.1),
          ),
          ink: (x, y, z) =>
            Math.abs(z + 0.03 + y * 0.25) < 0.0125 || Math.abs(y + 0.06) < 0.0105
              ? hide(1.9)
              : y > 0.02 && y < 0.1 && z < -0.07 && z > -0.15
                ? plum(1.4)
                : sack(1.15 * (0.85 + mottle(x, y, z, 9, 2) * 0.35)),
        },
        { field: ball(-0.01, 0.01, 0.135, 0.07, 0.085, 0.02), ink: ochre(1.1) },
        // 神の指の骨。左の肩の上へ出す。
        {
          field: join(
            0.012,
            limb(-0.02, -0.05, 0.1, -0.03, -0.15, 0.42, 0.022, 0.02),
            ball(-0.02, -0.138, 0.447, 0.028, 0.027, 0.024),
            ball(-0.04, -0.176, 0.435, 0.028, 0.026, 0.024),
          ),
          ink: bone(1.35),
        },
        { field: limb(0.01, 0.05, 0.1, 0.02, 0.1, 0.25, 0.017, 0.011), ink: bone(1.1) },
        // 盗んだ杯と、神の血の瓶。
        { field: limb(-0.02, 0.0, 0.12, -0.03, 0.01, 0.2, 0.014, 0.036), ink: gold(1.6) },
        { field: ball(-0.06, 0.17, -0.06, 0.036, 0.034, 0.055), ink: blood },
        { field: limb(-0.06, 0.17, 0, -0.06, 0.17, 0.025, 0.019), ink: gold(1.2) },
        { field: ball(-0.07, -0.16, -0.09, 0.034, 0.032, 0.048), ink: blood },
        { field: limb(-0.07, -0.16, -0.035, -0.07, -0.16, -0.012, 0.018), ink: gold(1.2) },
      ],
    ),
  )
export const lootAt = frame(-0.21, 0, 0.12)
