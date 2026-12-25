import { once } from '../core/carvings.ts'
import { grain, tint } from '../core/ink.ts'
import { ball, carved, join, lathe, limb, mottle, sculpt, slab, within } from '../core/sculpt.ts'
import { ember } from '../core/volume.ts'

// 手に持つ灯り。炎そのものは描画側が置くので、ここでは芯と光る面だけを彫る。
const iron = (v: number) => tint(0x4c5058, v, 3)
const flame = ember(0xffb258),
  coal = ember(0xe0611c)
// 松明は握りから上へ。燃えさしは布が灰になる。
export const torchTip = 0.36
export const torch = (state: 'fresh' | 'lit' | 'spent') =>
  once('torch' + state, () =>
    sculpt(
      grain,
      [-0.09, -0.09, -0.25],
      [0.09, 0.09, 0.5],
      [
        {
          field: limb(0, 0, -0.22, 0, 0, 0.3, 0.02, 0.026),
          ink: (x, y, z) => tint(0x7a5636, 0.8 + mottle(x, y, z * 0.3, 30, 4) * 0.5),
        },
        { field: limb(0, 0, 0.225, 0, 0, 0.24, 0.048), ink: iron(1.2) },
        { field: limb(0, 0, 0.3, 0, 0, 0.315, 0.058), ink: iron(1) },
        {
          field: (x, y, z) =>
            limb(0, 0, 0.25, 0, 0, 0.37, 0.038, 0.052)(x, y, z) - mottle(x, y, z, 34, 3) * 0.012,
          ink: (x, y, z) => {
            if (state === 'spent')
              return tint(mottle(x, y, z, 30, 2) > 0.5 ? 0x6b675f : 0x17130f, 1)
            const weave = Math.floor(z * 60 + Math.atan2(y, x) * 1.5) % 2
            if (state === 'fresh') return tint(0x7c6c48, weave ? 1 : 0.65)
            const heat = mottle(x, y, z, 26, 2) + (z - 0.3) * 2.4
            return heat > 0.62 ? flame : heat > 0.42 ? coal : tint(0x24130c, 1)
          },
        },
      ],
    ),
  )
// 提灯。握りの輪が原点で、体は下へ下がる。四本の柱の間に曇った硝子を入れる。
export const lanternCore = -0.2
export const lantern = (lit: boolean) =>
  once('lantern' + lit, () => {
    const box = lathe(
      [
        [-0.3, 0.082, 0.082],
        [-0.11, 0.074, 0.074],
      ],
      4,
    )
    return sculpt(
      grain,
      [-0.13, -0.13, -0.36],
      [0.13, 0.13, 0.05],
      [
        {
          field: within(box, (_x, _y, z) => Math.abs(z + 0.205) - 0.085),
          ink: (x, y, z) => {
            const a = Math.min(Math.abs(Math.abs(x) - Math.abs(y)), 1)
            if (a < 0.024) return iron(0.9)
            if (Math.abs(z + 0.205) < 0.0105) return iron(0.75)
            if (!lit) return tint(0x3a3a34, 0.9, 5)
            const near = Math.hypot(Math.min(Math.abs(x), Math.abs(y)), z + 0.21)
            return near < 0.045 ? flame : ember(0xd98a34)
          },
        },
        { field: slab(0, 0, -0.312, 0.098, 0.098, 0.022, 0.01), ink: iron(1) },
        {
          field: lathe([
            [-0.13, 0.104, 0.104],
            [-0.1, 0.09, 0.09],
            [-0.045, 0.03, 0.03],
          ]),
          ink: (_x, _y, z) => iron(z < -0.115 ? 1.4 : 0.95),
        },
        {
          field: (x, y, z) => Math.hypot(Math.hypot(y, z + 0.012) - 0.04, x) - 0.0125,
          ink: iron(1.3),
        },
      ],
    )
  })
// 受け皿に立てた獣脂の蝋燭。
export const candleTip = 0.13
export const candle = (lit: boolean) =>
  once('candle' + lit, () =>
    sculpt(
      grain,
      [-0.1, -0.09, -0.05],
      [0.09, 0.09, 0.18],
      [
        {
          field: carved(
            lathe([
              [-0.02, 0.05, 0.05],
              [0.012, 0.078, 0.078],
            ]),
            ball(0, 0, 0.03, 0.062, 0.062, 0.022),
          ),
          ink: tint(0x5b4d33, 1.1, 3),
        },
        {
          field: (x, y, z) => Math.hypot(Math.hypot(x + 0.075, z) - 0.02, y) - 0.0115,
          ink: tint(0x5b4d33, 1, 3),
        },
        {
          field: join(
            0.008,
            limb(0, 0, 0, 0, 0, 0.095, 0.022, 0.02),
            limb(0.016, 0.006, 0.02, 0.018, 0.006, 0.07, 0.0149, 0.008),
          ),
          ink: (_x, _y, z) => (lit && z > 0.075 ? ember(0xd9a868) : tint(0xa3987c, 1.1, 3)),
        },
        {
          field: limb(0, 0, 0.11, 0, 0, 0.125, 0.0149),
          ink: lit ? flame : tint(0x17130f, 1),
        },
      ],
    ),
  )
