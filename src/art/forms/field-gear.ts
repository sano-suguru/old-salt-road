import { chance, clamp, cloud, fract } from '../grain.ts'
import { wrap, type Part } from '../part.ts'
import { box, dye, egg, put, rod, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import { canvas } from './cloth.ts'
import { bags } from './field-works.ts'
import { bars, join, wheelAt } from './relics.ts'
import { cauldron } from './tools.ts'
import { barrel } from './town.ts'
import { bank, near, poles, steppers } from './village-kit.ts'

const TAU = Math.PI * 2

// 野営の炊事場。土を掘った長い炉に鍋を掛け、破れた布で風を避ける。
export const fieldKitchen: Part = {
  lo: [-2.1, -1.5, -0.4],
  hi: [2.1, 1.4, 2.7],
  form: wrap(
    join(
      (x, y, z) => {
        // 炉。石で囲った溝に灰と熾きが残る。
        const u = Math.max(Math.abs(x + 0.1) - 0.85, 0),
          l = Math.hypot(u, y - 0.1)
        put(
          Math.max(Math.abs(l - 0.52) - 0.2, z - 0.2 - 0.12 * cloud(x * 3, y * 3, 2), -0.3 - z) +
            (cloud(x * 4, y * 4, z * 4) - 0.5) * 0.12,
          fract(Math.atan2(y - 0.1, x) * 3) < 0.12 ? stuff.rubble : stuff.stone,
          0,
          0,
          0.3 + 0.5 * chance(Math.floor(Math.atan2(y - 0.1, x) * 3), 1, 6),
        )
        const ash =
          Math.max(l - 0.5, Math.abs(z - 0.02) - 0.07) + (cloud(x * 6, y * 6, 1) - 0.5) * 0.08
        put(ash, cloud(x * 5, y * 5, 7) > 0.64 && l < 0.35 ? stuff.vein : stuff.rubble, 0, 0, 0.1)
      },
      poles([
        [[-1.15, 0.05, -0.3], [-1.12, 0.1, 1.55], 0.055, 0.045],
        [[1, 0.05, -0.3], [1.02, 0.1, 1.5], 0.055, 0.045],
        [[-1.12, 0.1, 1.53], [-1.3, 0.12, 1.72], 0.035],
        [[1.02, 0.1, 1.48], [1.2, 0.08, 1.68], 0.035],
        [[-1.4, 0.1, 1.55], [1.3, 0.1, 1.5], 0.045],
        [[0.5, 0.1, 1.5], [0.5, 0.1, 0.95], 0.022],
        // 焚き残しの薪
        [[-0.7, 0.3, 0.1], [0.1, -0.05, 0.2], 0.06],
        [[0.2, 0.32, 0.1], [-0.35, -0.1, 0.24], 0.055],
        [[-1.75, -1.1, -0.3], [-1.8, -1.15, 2.25], 0.06, 0.045],
        [[1.6, -1.1, -0.3], [1.7, -1.12, 1.95], 0.06, 0.045],
        // 風にあおられないよう、布の破れた裾も横木で押さえる。
        [[-1.75, -1.12, 0.18], [1.62, -1.15, 0.21], 0.065],
      ]),
      near([-0.8, -0.4, 0.3], [0.2, 0.6, 1.6], (x, y, z) =>
        cauldron((x + 0.35) / 0.85, (y - 0.1) / 0.85, (z - 0.38) / 0.85),
      ),
      // 掛かった小鍋
      (x, y, z) => {
        const l = Math.hypot(x - 0.5, y - 0.1)
        put(
          Math.max(Math.hypot(l, z - 0.86) - 0.2, z - 0.9, -(Math.hypot(l, z - 0.9) - 0.15)),
          stuff.iron,
          0,
          0,
          0.2,
        )
      },
      (x, y, z) => {
        // 風除けの布
        const t = (x + 1.78) / 3.45,
          top = 2.15 - 0.28 * t - 0.2 * Math.sin(Math.PI * clamp(t)),
          belly = 0.12 * Math.sin(z * 1.6) + 0.06 * Math.sin(x * 5 + z)
        const tear = Math.hypot(x - 1.1, (z - 0.5) * 0.8) - 0.4 - 0.4 * cloud(x * 3, z * 3, 4)
        canvas(
          Math.max(
            Math.abs(y + 1.13 + belly) - 0.045,
            -t,
            t - 1,
            z - top,
            0.12 - z + 0.2 * cloud(x * 4, 2, 2),
            -tear,
          ),
          x,
          z,
          z,
          11,
        )
      },
      steppers([[-1.6, 0.85, 0.24, 0.2, 0.32]]),
      bars([
        { a: [0.4, 1.05, 0.36], b: [1.75, 1.0, 0.36], w: 0.13, h: 0.035, stuff: stuff.plank },
        { a: [0.6, 1.05, 0], b: [0.6, 1.05, 0.33], w: 0.09, h: 0.05 },
        { a: [1.55, 1, 0], b: [1.55, 1, 0.33], w: 0.09, h: 0.05 },
      ]),
    ),
  ),
  slack: 0.1,
  growth: { moss: 0.05, seed: 13 },
  solids: [
    { x: -0.1, y: 0.1, w: 2.4, d: 1.1, z0: 0, z1: 0.9, look: false },
    { x: -0.05, y: -1.15, w: 3.5, d: 0.2, z0: 0, z1: 1.9, stuff: 'soft' },
    { x: 1.08, y: 1.02, w: 1.35, d: 0.28, z0: 0, z1: 0.4, stuff: 'wood', look: false },
  ],
}

// 大筒の据えられた砲座。編み籠と土嚢で前（+y）を囲む。
export const gunPit: Part = {
  lo: [-2.7, -2.2, -0.4],
  hi: [2.7, 2.2, 1.95],
  form: wrap(
    join(
      (x, y, z) => {
        // 土を詰めた編み籠
        for (const [gx, gy, h, i] of [
          [-1.85, 0.5, 1.45, 1],
          [-1.15, 1.35, 1.5, 2],
          [1.2, 1.3, 1.35, 3],
          [2, 0.45, 0.95, 4],
        ] as const) {
          const px = x - gx - 0.05 * z * (i === 4 ? 2 : -1),
            py = y - gy,
            l = Math.hypot(px, py)
          if (l > 1.2 || z > 2.4) continue
          const a = Math.atan2(py, px),
            row = Math.floor(z / 0.1),
            weave =
              0.022 * Math.cos(a * 11 + (row & 1) * Math.PI) +
              0.02 * Math.cos((fract(z / 0.1) - 0.5) * 5)
          put(
            Math.max(l - 0.44 - weave, z - h, 0.36 - l, -0.3 - z),
            stuff.timber,
            a,
            row * 0.3,
            chance(row, i, 4) * 4,
          )
          put(
            Math.max(l - 0.38, z - h + 0.02 - 0.14 * cloud(x * 3, y * 3, i), 0.6 - z),
            stuff.earth,
          )
          const k = Math.round((a / TAU) * 9),
            sa = (k / 9) * TAU
          put(
            rod(
              px,
              py,
              z,
              [Math.cos(sa) * 0.45, Math.sin(sa) * 0.45, 0],
              [Math.cos(sa) * 0.46, Math.sin(sa) * 0.46, h + 0.18],
              0.03,
            ),
            stuff.bark,
            z,
            0,
          )
        }
      },
      bags([-2.5, -0.35], [-2.45, -1.7], -0.02, 3, 2),
      bags([2.4, -0.2], [2.3, -1.6], -0.02, 2, 6),
      // 籠と砲架の隙間は肩幅もない。奥まで道に見えないよう土嚢を噛ませる。
      bags([-1.1, 1.22], [-0.18, 1.06], -0.02, 2, 3),
      bags([1.1, 1.18], [0.18, 1.04], -0.02, 2, 6),
      (x, y, z) => {
        // 鉄の輪で締めた大筒。口は籠の間から前へ向く。
        const q = y - 0.15,
          r = z - 0.78 - q * 0.12,
          l = Math.hypot(x, r)
        const thick = q < -0.75 ? 0.2 : 0.31 + (q > 1.35 ? 0.04 : 0),
          hoop = fract((q + 2) / 0.24) < 0.42 ? 0.03 : 0
        put(
          Math.max(l - thick - hoop, -1.55 - q, q - 1.5, -Math.max(l - 0.19, 0.5 - q)),
          stuff.iron,
          0,
          0,
          hoop ? 0.8 : 0.2,
        )
      },
      bars([
        { a: [-0.34, -1.75, 0.36], b: [-0.34, 1.05, 0.46], w: 0.11, h: 0.15 },
        { a: [0.34, -1.75, 0.36], b: [0.34, 1.05, 0.46], w: 0.11, h: 0.15 },
        { a: [-0.62, -1.3, 0.16], b: [0.62, -1.3, 0.16], w: 0.12, h: 0.12 },
        { a: [-0.62, 0.7, 0.18], b: [0.62, 0.7, 0.18], w: 0.12, h: 0.12 },
        { a: [-0.45, -1.72, 0.55], b: [0.45, -1.72, 0.55], w: 0.12, h: 0.2 },
        // 反動を受ける杭
        { a: [-0.3, -2.02, -0.3], b: [-0.28, -1.92, 0.75], w: 0.08, h: 0.08 },
        { a: [0.32, -2.02, -0.3], b: [0.3, -1.92, 0.68], w: 0.08, h: 0.08 },
      ]),
      (x, y, z) => {
        // 石の弾
        for (const [bx, by, bz] of [
          [1.25, -0.9, 0.15],
          [1.55, -0.72, 0.15],
          [1.5, -1.1, 0.15],
          [1.42, -0.9, 0.4],
          [-1.2, -1.5, 0.13],
        ] as const)
          put(Math.hypot(x - bx, y - by, z - bz) - 0.18, stuff.stone, 0, 0, 0.6)
      },
    ),
  ),
  slack: 0.1,
  growth: { moss: 0.24, grass: 0.06, seed: 14 },
  solids: [
    ...(
      [
        [-1.88, 0.5, 1.45],
        [-1.18, 1.35, 1.5],
        [1.22, 1.3, 1.35],
        [2.05, 0.45, 0.95],
      ] as const
    ).map(([x, y, z1]) => ({
      x,
      y,
      w: 0.9,
      d: 0.9,
      z0: -0.3,
      z1,
      stuff: 'soft' as const,
      look: false,
    })),
    { x: 0, y: -0.2, w: 0.95, d: 3.7, z0: 0, z1: 1.1, stuff: 'metal', look: false },
    { x: -2.47, y: -1.02, w: 0.45, d: 1.5, z0: 0, z1: 0.62, stuff: 'soft', look: false },
    { x: 1.45, y: -0.9, w: 0.6, d: 0.6, z0: 0, z1: 0.5, look: false },
  ],
}

// 車の付いた大盾。前（+y）へ少し倒し、裏を棒で支える。
export const mantlet: Part = {
  lo: [-1.3, -1.45, -0.2],
  hi: [1.3, 0.75, 2.35],
  form: wrap(
    join(
      (x, wy, z) => {
        const y = wy - 0.25 + (z - 0.2) * 0.2,
          k = x / 0.3,
          n = Math.floor(k),
          id = chance(n, 1, 12),
          top = 2.02 + 0.14 * id - (n === 2 ? 0.55 : 0)
        put(
          Math.max(
            Math.abs(y - 0.02 * id) - 0.055,
            Math.abs(x) - 1.18,
            z - top,
            0.2 - z,
            fract(k) < 0.1 ? 0.03 : -1,
          ),
          stuff.plank,
          z,
          x,
          fract(k) < 0.1 ? -1 : id,
        )
        // 矢狭間の縁と、鉄の帯
        const slot = Math.max(Math.abs(x + 0.15) - 0.17, Math.abs(z - 1.45) - 0.12)
        put(Math.max(slot, Math.abs(y - 0.06) - 0.035), stuff.dark)
        put(Math.max(Math.abs(slot) - 0.045, Math.abs(y - 0.06) - 0.05), stuff.iron, 0, 0, 0.4)
        for (const h of [0.45, 1.05, 1.82])
          put(
            Math.max(
              Math.abs(z - h) - 0.05,
              Math.abs(y - 0.06) - 0.045,
              Math.abs(x) - (h > 1.5 ? 0.6 : 1.19),
            ),
            stuff.iron,
            0,
            0,
            0.3,
          )
        // 濡らした生皮。火矢を防ぐために掛けてある。
        const hide =
          Math.hypot((x - 0.62) * 1.1, (z - 1.1) * 0.8) - 0.5 + (cloud(x * 3, z * 3, 5) - 0.5) * 0.5
        put(Math.max(hide, Math.abs(y - 0.085) - 0.05), stuff.skin, x, z)
      },
      bars([
        { a: [-0.85, -1.3, 0.3], b: [-0.85, 0.5, 0.3], w: 0.06, h: 0.07 },
        { a: [0.85, -1.3, 0.3], b: [0.85, 0.5, 0.3], w: 0.06, h: 0.07 },
        { a: [-0.85, -1.15, 0.34], b: [-0.8, -0.02, 1.7], w: 0.05, h: 0.05 },
        { a: [0.85, -1.15, 0.34], b: [0.8, -0.02, 1.7], w: 0.05, h: 0.05 },
        { a: [-1.05, -0.25, 0.3], b: [1.05, -0.25, 0.3], w: 0.045, h: 0.045 },
        { a: [-0.9, -1.2, 0.3], b: [0.9, -1.2, 0.3], w: 0.05, h: 0.06 },
      ]),
      (x, y, z) => {
        for (const s of [-1, 1]) {
          const u = y + 0.25,
            v = z - 0.3,
            l = Math.hypot(u, v),
            o = Math.abs(x - s * 1.06)
          put(
            Math.max(l - 0.32, o - 0.055) + (l < 0.24 && l > 0.2 ? 0.025 : 0),
            stuff.timber,
            u,
            v,
            2,
          )
          put(Math.max(Math.abs(l - 0.32) - 0.025, o - 0.065), stuff.iron, 0, 0, 0.5)
          put(Math.max(l - 0.08, o - 0.1), stuff.iron, 0, 0, 0.8)
        }
      },
      poles([
        [[0.3, 0.2, 0.9], [0.36, 0.72, 1.02], 0.018],
        [[-0.6, 0.12, 1.25], [-0.66, 0.6, 1.42], 0.018],
        [[-0.4, 0.22, 0.75], [-0.42, 0.7, 0.82], 0.018],
      ]),
    ),
  ),
  slack: 0.1,
  growth: { moss: 0.14, seed: 15 },
  solids: [
    { x: 0, y: 0.1, w: 2.4, d: 0.4, z0: 0, z1: 2, stuff: 'wood' },
    { x: 0, y: -0.65, w: 2.2, d: 1.3, z0: 0, z1: 0.55, stuff: 'wood', look: false },
  ],
}

// 裏返しになった兵糧の荷車。車輪を空へ向け、樽が転がる。
export const cartOverturned: Part = {
  lo: [-2.6, -1.4, -0.2],
  hi: [2.5, 2, 2],
  form: wrap(
    join(
      (wx, wy, wz) => {
        // 荷台を裏返して、片側を持ち上げる。
        const c = Math.cos(0.3),
          s = Math.sin(0.3),
          y = wy * c + (wz - 0.5) * s,
          q = -wy * s + (wz - 0.5) * c,
          x = wx
        const n = Math.floor(y / 0.24)
        put(
          Math.max(
            box(x, y, q - 0.1, 1.3, 0.72, 0.035),
            Math.hypot(x - 0.7, y + 0.2) < 0.34 ? 0.08 : -1,
          ) + (fract(y / 0.24) < 0.12 ? 0.03 : 0),
          stuff.plank,
          x,
          y,
          fract(y / 0.24) < 0.12 ? -1 : chance(n, 2, 15),
        )
        for (const e of [-1, 1]) {
          put(box(x, y - e * 0.7, q + 0.14, 1.3, 0.04, 0.2), stuff.plank, x, q, 0.4)
          put(
            rod(x, y, q, [-1.25, e * 0.42, 0.2], [e > 0 ? 2.35 : 1.7, e * 0.4, 0.1], 0.055),
            stuff.timber,
            x,
            y,
            1,
          )
        }
        for (const u of [-1.1, 0, 1.1])
          put(box(x - u, y, q - 0.18, 0.05, 0.68, 0.045), stuff.timber, y, x, 2)
        put(rod(x, y, q, [-0.35, -0.95, 0.36], [-0.35, 0.95, 0.36], 0.055), stuff.timber, y, x, 1)
        wheelAt(x + 0.35, y - 0.88, q - 0.36, 0.55)
        // 外れて地面に倒れたもう一方の車輪
        const a = wx - 1.5,
          b = wy - 1.3
        wheelAt(a, wz - 0.13 + 0.1 * a, b, 0.52, 0.8)
      },
      near([-2.4, 0.6, 0], [0.4, 1.9, 1.1], (x, y, z) => {
        // 横倒しの樽
        const c = Math.cos(0.5),
          s = Math.sin(0.5),
          u = (x + 0.9) * c + (y - 1.2) * s,
          v = -(x + 0.9) * s + (y - 1.2) * c
        barrel(z - 0.36, v, u + 0.5)
        dye(
          Math.max(egg(x + 1.7, y - 1.3, z, 0.55, 0.42, 0.13), -z) +
            (cloud(x * 8, y * 8, 1) - 0.5) * 0.05,
          tone.hay,
          0.6,
          0.3,
        )
      }),
      bank([[0.1, -0.9, 1.1, 0.35, 0.2]]),
    ),
  ),
  slack: 0.12,
  growth: { moss: 0.2, seed: 17 },
  solids: [
    { x: 0, y: 0, w: 2.7, d: 1.5, z0: 0, z1: 1.1, stuff: 'wood', look: false },
    { x: -0.9, y: 1.2, w: 1, d: 0.8, z0: 0, z1: 0.75, stuff: 'wood', look: false },
  ],
}
