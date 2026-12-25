import type { Form } from '../bake.ts'
import { chance, clamp, cloud, fract } from '../grain.ts'
import { wrap, type Part } from '../part.ts'
import { box, course, dye, egg, masonry, melt, put, rod, stuff, tube } from '../shapes.ts'
import { tone } from '../tones.ts'
import { taper, wellhead } from './fittings.ts'
import { bars, cords, curve, join, type Bar } from './relics.ts'
import { bank, clad, flags, near, poles, rubble, shed, steppers, type P } from './village-kit.ts'
import { logs, post, walkway } from './village-yard.ts'

const TAU = Math.PI * 2

// 村の門。左右は palisade へつなぐ。門扉の上に見張りの渡り板と小屋根。
export const palisadeGate: Part = {
  lo: [-2.5, -1.4, -0.6],
  hi: [2.5, 1.4, 5.6],
  form: wrap(
    join(
      logs(-2.4, -1.44, (i) => 2.75 + 0.3 * chance(i, 6, 5), 15),
      logs(1.44, 2.4, (i) => 2.65 + 0.3 * chance(i, 6, 8), 18),
      poles([
        [[-1.4, 0, -0.6], [-1.44, 0, 4.35], 0.17, 0.15],
        [[1.4, 0, -0.6], [1.45, 0.02, 4.3], 0.17, 0.15],
        [[-1.4, -1.05, -0.6], [-1.42, -0.95, 4.1], 0.12],
        [[1.4, -1.05, -0.6], [1.42, -0.95, 4.1], 0.12],
      ]),
      bars([
        { a: [-1.75, 0, 2.98], b: [1.75, 0, 2.92], w: 0.12, h: 0.13 },
        { a: [-1.7, -1, 2.96], b: [1.7, -1, 2.92], w: 0.09, h: 0.1 },
        { a: [-1.42, 0.06, 2.2], b: [-0.75, 0.06, 2.85], w: 0.06, h: 0.07 },
        { a: [1.42, 0.06, 2.2], b: [0.75, 0.06, 2.85], w: 0.06, h: 0.07 },
        { a: [-1.4, -1, 0.4], b: [-1.4, -0.05, 2.7], w: 0.05, h: 0.06 },
        { a: [1.4, -1, 0.4], b: [1.4, -0.05, 2.7], w: 0.05, h: 0.06 },
        // 渡り板と胸の高さの板
        ...Array.from({ length: 4 }, (_, i): Bar => ({
          a: [-1.75, -1 + i * 0.32, 3.12],
          b: [1.75 - (i === 1 ? 0.2 : 0), -1 + i * 0.32, 3.09],
          w: 0.14,
          h: 0.035,
          stuff: stuff.plank,
        })),
        ...Array.from({ length: 12 }, (_, i): Bar => ({
          a: [-1.55 + i * 0.28, 0.1, 3],
          b: [-1.55 + i * 0.28, 0.1, 3.85 + 0.16 * chance(i, 4, 4)],
          w: 0.11,
          h: 0.03,
          stuff: stuff.plank,
        })),
      ]),
      shed({
        x0: -2,
        x1: 2,
        y0: -0.45,
        z0: 5.2,
        y1: 0.85,
        z1: 4.3,
        cover: 'thatch',
        seed: 6,
        bald: 0.72,
      }),
      (x, y, z) => {
        // 門の上の棟から裏へ下る面
        if (z < 3.6 || y > 0.5) return
        shedBack(x, y, z)
      },
      // 門柱に打ち付けた獣の頭骨。
      (x, y, z) => {
        const q = z - 3.3,
          f = y - 0.26
        if (Math.abs(x) > 1 || Math.abs(q) > 1 || Math.abs(f) > 1) return
        let d = egg(x, f, q, 0.17, 0.15, 0.2)
        d = melt(d, rod(x, f, q, [0, 0.03, -0.08], [0, 0.1, -0.42], 0.12, 0.07), 0.08)
        d = Math.max(d, -(Math.hypot(Math.abs(x) - 0.09, f - 0.14, q + 0.03) - 0.05))
        put(d, stuff.bone, 0, 1)
        for (const s of [-1, 1]) {
          put(
            rod(x, f, q, [s * 0.12, 0, 0.12], [s * 0.42, 0.04, 0.2], 0.05, 0.04),
            stuff.bone,
            0,
            1,
          )
          put(
            rod(x, f, q, [s * 0.42, 0.04, 0.2], [s * 0.5, 0.08, 0.5], 0.04, 0.015),
            stuff.bone,
            0,
            1,
          )
        }
      },
      flags(0, 0, 1.15, 0.5, 0.05, 3),
    ),
  ),
  slack: 0.12,
  growth: { moss: 0.42, ivy: 0.05, seed: 12 },
  solids: [
    { x: -1.92, y: -0.03, w: 0.96, d: 0.34, z0: -0.6, z1: 2.7, stuff: 'wood' },
    { x: 1.92, y: -0.03, w: 0.96, d: 0.34, z0: -0.6, z1: 2.7, stuff: 'wood' },
    { x: -1.37, y: 0, w: 0.34, d: 0.34, z0: -0.6, z1: 4.3, stuff: 'wood' },
    { x: 1.37, y: 0, w: 0.34, d: 0.34, z0: -0.6, z1: 4.3, stuff: 'wood' },
    { x: 0, y: 0, w: 3, d: 0.26, z0: 2.8, z1: 3.9, stuff: 'wood' },
    post(-1.4, -1.02, 4, 0.24),
    post(1.4, -1.02, 4, 0.24),
  ],
  gaps: [{ kind: 'gate', x: 0, y: 0, z: 0.05, w: 2.4, h: 2.7, turn: Math.PI / 2 }],
}
const shedBack = shed({
  x0: -2,
  x1: 2,
  y0: -0.45,
  z0: 5.2,
  y1: -1.3,
  z1: 4.55,
  cover: 'thatch',
  seed: 9,
  bald: 0.72,
})

// 木の橋。長さ 7 m（x の向き）、幅 2.6 m。両端の歩く面は z=0.15、中央は 0.5。
export const bridgeWood: Part = (() => {
  const rise = (x: number) => 0.15 + 0.37 * Math.cos(clamp(x / 3.5, -1, 1) * (Math.PI / 2)) ** 1.4
  const deck = walkway({ x0: -3.5, x1: 3.5, half: 1.28, top: 0, seed: 23 })
  const rails = [-1, 1].flatMap((s): Bar[] => [
    ...[-3.1, -1.05, 1.05, 3.1].map((x, i): Bar => ({
      a: [x, s * 1.32, rise(x) - 0.35],
      b: [x + (i === 2 && s > 0 ? 0.2 : 0), s * 1.34, rise(x) + 0.95],
      w: 0.075,
      h: 0.075,
    })),
    { a: [-3.2, s * 1.33, rise(3.1) + 0.86], b: [-1, s * 1.33, rise(1) + 0.86], w: 0.05, h: 0.055 },
    ...(s < 0
      ? ([
          {
            a: [-1.1, s * 1.33, rise(1) + 0.86],
            b: [1.1, s * 1.33, rise(1) + 0.86],
            w: 0.05,
            h: 0.055,
          },
        ] as Bar[])
      : ([
          // 手前の中央は手すりが折れて垂れている。
          {
            a: [-1.1, s * 1.33, rise(1) + 0.86],
            b: [0.1, s * 1.42, rise(0) + 0.5],
            w: 0.05,
            h: 0.055,
          },
        ] as Bar[])),
    { a: [1, s * 1.33, rise(1) + 0.86], b: [3.2, s * 1.33, rise(3.1) + 0.86], w: 0.05, h: 0.055 },
    {
      a: [-3.1, s * 1.33, rise(3.1) + 0.4],
      b: [-1.05, s * 1.33, rise(1) + 0.42],
      w: 0.035,
      h: 0.045,
    },
    {
      a: [1.05, s * 1.33, rise(1) + 0.42],
      b: [3.1, s * 1.33, rise(3.1) + 0.4],
      w: 0.035,
      h: 0.045,
    },
  ])
  const n = 14
  return {
    lo: [-3.7, -1.7, -1.9],
    hi: [3.7, 1.7, 1.75],
    form: wrap(
      join(
        (x, y, z) => deck(x, y, z - rise(x)),
        bars(rails),
        poles(
          [-1.7, 1.7].flatMap((x): [P, P, number][] => [
            [[x, -1.35, -1.9], [x * 0.98, -1.12, 0.25], 0.14],
            [[x, 1.35, -1.9], [x * 0.98, 1.12, 0.25], 0.14],
            [[x, -1.3, -1.3], [x, 1.2, 0], 0.08],
            [[x, -1.45, 0.14], [x, 1.45, 0.16], 0.12],
          ]),
        ),
        // 岸に当たる石の受け
        rubble(-3.45, 0, -0.5, 0.26, 1.4, 0.52, 5),
        rubble(3.45, 0, -0.5, 0.26, 1.4, 0.52, 8),
      ),
    ),
    slack: 0.12,
    growth: { moss: 0.46, ivy: 0.05, seed: 15 },
    floors: Array.from({ length: n }, (_, i) => {
      const x = -3.5 + (i + 0.5) * (7 / n)
      return { x, y: 0, w: 7 / n, d: 2.5, z: rise(x), stuff: 'wood' as const }
    }),
    solids: [
      {
        x: 0,
        y: -1.34,
        w: 6.5,
        d: 0.14,
        z0: -0.2,
        z1: 1.35,
        stuff: 'wood',
        look: false,
        open: true,
      },
      {
        x: -2.1,
        y: 1.34,
        w: 2.3,
        d: 0.14,
        z0: -0.2,
        z1: 1.35,
        stuff: 'wood',
        look: false,
        open: true,
      },
      {
        x: 2.15,
        y: 1.34,
        w: 2.2,
        d: 0.14,
        z0: -0.2,
        z1: 1.35,
        stuff: 'wood',
        look: false,
        open: true,
      },
      {
        x: -0.5,
        y: 1.36,
        w: 0.9,
        d: 0.14,
        z0: -0.2,
        z1: 1.2,
        stuff: 'wood',
        look: false,
        open: true,
      },
    ],
  } satisfies Part
})()

// 石の橋。長さ 8 m、歩く幅 2.6 m。両端の歩く面は z=0.1、中央は 0.9。
export const bridgeStone: Part = (() => {
  const rise = (x: number) => 0.1 + 0.8 * Math.cos(clamp(x / 4, -1, 1) * (Math.PI / 2)) ** 1.3
  const form: Form = (x, y, z) => {
    const ax = Math.abs(x),
      top = rise(x),
      wide = 1.62 + 0.12 * (ax / 4) ** 2
    const body = Math.max(ax - 4, Math.abs(y) - wide, z - top, -1.95 - z)
    const vault = Math.hypot(x, (z + 1.75) * 1.06) - 2.15
    const side = Math.abs(y) - wide > -0.12
    // 弓形の輪石
    const a = Math.atan2(z + 1.75, x),
      ring = vault < 0.42
    const bump = side
      ? ring
        ? fract((a * 13) / Math.PI) < 0.08
          ? 0.04
          : (chance(Math.floor((a * 13) / Math.PI), 1, 4) - 0.5) * 0.03
        : masonry(x + (y > 0 ? 0 : 5), z, 0.3, 0.56, 19)
      : 0
    const joint = fract((a * 13) / Math.PI) < 0.08
    if (side)
      put(
        Math.max(body + bump, -vault),
        ring ? stuff.dressed : stuff.stone,
        x,
        z,
        ring ? (joint ? -1 : 0.3 + 0.5 * chance(Math.floor((a * 13) / Math.PI), 2, 4)) : course.id,
      )
    else {
      const row = Math.floor(x / 0.5),
        k = y / 0.62 + 0.5 * (row & 1),
        id = chance(row, Math.floor(k), 9),
        seam = fract(x / 0.5) < 0.09 || fract(k) < 0.08
      const worn = Math.abs(y) < 0.7 ? 0.02 : 0
      put(
        Math.max(body + (z > top - 0.3 ? worn + id * 0.025 : 0), -vault),
        stuff.stone,
        x,
        y,
        z > top - 0.3 && seam ? -1 : 0.14 + 0.6 * id,
      )
    }
    // 胸壁。手前は途中で川へ落ちている。
    for (const s of [-1, 1]) {
      const o = y - s * (wide - 0.16),
        gone = s > 0 ? clamp(0.9 - Math.abs(x - 1.1), 0, 1) * 1.3 : 0,
        high = top + 0.72 + (cloud(x * 0.9, s * 3, 1) - 0.5) * 0.2 - gone
      const wall = Math.max(Math.abs(o) - 0.17, z - high, top - 0.2 - z, ax - 4)
      if (wall < 0.5)
        put(wall + masonry(x + s, z - top, 0.24, 0.5, 23), stuff.stone, x, z, course.id)
      if (gone < 0.05)
        put(
          Math.max(Math.abs(o) - 0.23, Math.abs(z - top - 0.75) - 0.065, ax - 4),
          stuff.dressed,
          x,
          y,
          fract(x / 0.8) < 0.05 ? -1 : 0.3 + 0.5 * chance(Math.floor(x / 0.8), s, 2),
        )
      // 端の親柱
      const p = box(ax - 3.86, o, z - 0.35, 0.26, 0.28, 0.95)
      if (p < 0.4) put(p + masonry(x + y, z, 0.3, 0.5, 31), stuff.stone, x, z, course.id)
      put(
        Math.max(Math.abs(ax - 3.86) + Math.abs(o) - 0.44 + Math.max(0, z - 1.35) * 1.2, 1.28 - z) *
          0.7,
        stuff.dressed,
        x,
        z,
        0.6,
      )
    }
  }
  const n = 16
  return {
    lo: [-4.25, -2.1, -1.95],
    hi: [4.25, 2.1, 1.9],
    form: wrap(form),
    growth: { moss: 0.6, ivy: 0.19, seed: 16 },
    floors: Array.from({ length: n }, (_, i) => {
      const x = -4 + (i + 0.5) * (8 / n)
      return { x, y: 0, w: 8 / n, d: 2.8, z: rise(x), stuff: 'stone' as const }
    }),
    solids: [
      { x: 0, y: -1.5, w: 8, d: 0.4, z0: -1.9, z1: 1.55, look: false },
      { x: -1.95, y: 1.5, w: 4.1, d: 0.4, z0: -1.9, z1: 1.55, look: false },
      { x: 3.05, y: 1.5, w: 1.9, d: 0.4, z0: -1.9, z1: 1.35, look: false },
      ...[-2.95, 2.95].flatMap((x) => [{ x, y: 0, w: 2, d: 3, z0: -1.95, z1: 0, look: false }]),
    ],
  }
})()

// 道端の祠。石の台に木の小屋根を載せ、中に石の像と蝋燭を置く。
export const shrineRoad: Part = {
  lo: [-1, -0.95, -0.6],
  hi: [1, 1.15, 2.75],
  form: wrap(
    join(
      rubble(0, -0.05, 0.1, 0.62, 0.5, 0.62, 4),
      steppers([
        [0.05, 0.78, 0.55, 0.26, 0.1],
        [0, -0.05, 0.72, 0.6, 0.8],
      ]),
      bars([
        { a: [-0.52, 0.32, 0.75], b: [-0.55, 0.34, 1.95], w: 0.055, h: 0.055 },
        { a: [0.52, 0.32, 0.75], b: [0.54, 0.34, 1.95], w: 0.055, h: 0.055 },
        ...Array.from({ length: 5 }, (_, i): Bar => ({
          a: [-0.44 + i * 0.22, -0.42, 0.78],
          b: [-0.44 + i * 0.22, -0.42, 2.2 - Math.abs(i - 2) * 0.13],
          w: 0.1,
          h: 0.03,
          stuff: stuff.plank,
        })),
        ...[-1, 1].map((s): Bar => ({
          a: [s * 0.54, -0.4, 1.35],
          b: [s * 0.54, 0.3, 1.35],
          w: 0.03,
          h: 0.55,
          stuff: stuff.plank,
        })),
        { a: [-0.6, 0.35, 1.93], b: [0.6, 0.35, 1.93], w: 0.05, h: 0.05 },
      ]),
      (x, y, z) => {
        const a = Math.abs(x),
          s = 0.6,
          c = 0.8
        clad(
          'shingle',
          y * 0.9 + 3,
          a * c - (z - 2.52) * s,
          a * s + (z - 2.52) * c,
          Math.max(a - 0.84, Math.abs(y) - 0.62),
          5,
          0.74,
        )
        put(rod(x, y, z, [0, -0.64, 2.55], [0, 0.66, 2.52], 0.065), stuff.timber, y, x, 1)
        // 顔の欠けた、両手を重ねた像
        let d = rod(x, y + 0.08, z, [0, 0, 0.84], [0, 0, 1.36], 0.2, 0.13)
        d += 0.02 * Math.sin(Math.atan2(y + 0.08, x) * 7)
        d = melt(d, egg(x, y + 0.06, z - 1.54, 0.1, 0.11, 0.13), 0.06)
        d = Math.max(d, -egg(x - 0.03, y - 0.07, z - 1.55, 0.09, 0.07, 0.12))
        d = melt(
          d,
          rod(Math.abs(x), y - 0.08, z, [0.15, -0.1, 1.28], [0.02, 0.03, 1.14], 0.05),
          0.05,
        )
        put(d, stuff.pallor)
        if (z < 1.2) {
          taper(x + 0.32, y - 0.32, z - 0.8, 0.045, 0.14)
          taper(x - 0.3, y - 0.36, z - 0.8, 0.045, 0.08)
          taper(x - 0.38, y - 0.2, z - 0.8, 0.04, 0.17)
        }
      },
      // 供えた布の端切れ
      cords([
        {
          path: curve([
            [-0.55, 0.4, 1.86],
            [-0.2, 0.44, 1.72],
            [0.2, 0.44, 1.74],
            [0.56, 0.4, 1.88],
          ]),
          r: 0.022,
          stuff: stuff.rope,
        },
      ]),
      (x, y, z) => {
        for (const [i, u] of [-0.3, -0.08, 0.16, 0.36].entries()) {
          const h = 0.2 + 0.1 * chance(i, 2, 2),
            q = y - 0.45 - 0.03 * Math.sin(z * 12 + i)
          dye(
            Math.max(Math.abs(x - u) - 0.055, Math.abs(q) - 0.025, z - 1.74, 1.74 - h - z),
            i % 2 ? tone.linen : tone.cloth,
            0.6,
            0.2,
          )
        }
      },
    ),
  ),
  slack: 0.1,
  growth: { moss: 0.6, ivy: 0.09, seed: 19 },
  solids: [{ x: 0, y: -0.05, w: 1.35, d: 1.15, z0: -0.5, z1: 2.4, look: false }],
  glows: [{ x: 0.1, y: 0.35, z: 1.05, kind: 'candle', power: 0.7, reach: 3.4, flame: 0 }],
}

// 道しるべ。字の消えかけた3枚の板が、別の向きを指す。
export const signpost: Part = {
  lo: [-1, -0.8, -0.6],
  hi: [1.1, 0.8, 2.75],
  form: wrap(
    join(
      bars([{ a: [0, 0, -0.6], b: [0.1, 0.03, 2.5], w: 0.075, h: 0.075 }]),
      (x, y, z) => {
        for (const [turn, high, long, tilt, i] of [
          [0.25, 2.2, 0.98, 0.04, 1],
          [2.75, 1.82, 0.84, -0.05, 2],
          [1.2, 1.42, 0.72, 0.16, 3],
        ] as const) {
          const c = Math.cos(turn),
            s = Math.sin(turn),
            p = (x - 0.08) * c + y * s,
            q = y * c - (x - 0.08) * s - 0.08,
            r = z - high - p * tilt
          const point = Math.max(0, p - long + 0.2)
          const d = Math.max(
            Math.abs(q) - 0.032,
            Math.abs(r) - 0.165 + point * 0.75,
            -0.2 - p,
            p - long,
          )
          const mark =
            q > 0 && Math.abs(r) < 0.055 && p > 0.12 && p < long - 0.26 && fract(p / 0.11) < 0.62
          if (mark && cloud(p * 6, r * 9, i) > 0.4) dye(d, tone.gore, 0.24, 0.1)
          else put(d, stuff.plank, p, r, 0.4 + 0.2 * i)
        }
      },
      rubble(0, 0, -0.1, 0.3, 0.26, 0.3, 3),
      steppers([
        [0.28, 0.2, 0.18, 0.14, 0.13],
        [-0.26, 0.12, 0.16, 0.18, 0.1],
      ]),
    ),
  ),
  slack: 0.08,
  growth: { moss: 0.45, seed: 23 },
  solids: [post(0.03, 0, 2.5, 0.18)],
}
// 里程標。傾いた石に、輪と刻み目がある。
export const milestone: Part = {
  lo: [-0.6, -0.5, -0.5],
  hi: [0.65, 0.6, 1.4],
  form: wrap(
    join(
      (wx, y, z) => {
        const x = wx - 0.13 * z,
          half = 0.27 - 0.03 * z,
          top = z > 0.86 ? Math.hypot(x, z - 0.86) - half : Math.abs(x) - half
        const rough = (cloud(x * 4, y * 4, z * 4) - 0.5) * 0.07,
          chip = Math.hypot(x - 0.26, y - 0.1, z - 0.98) - 0.15
        const ring = Math.hypot(x, z - 0.82),
          cut =
            (ring < 0.15 && ring > 0.09) ||
            (Math.abs(x) < 0.15 && z < 0.55 && z > 0.24 && fract((x + 0.15) / 0.1) < 0.45)
        put(
          Math.max(top, Math.abs(y) - 0.15, -0.5 - z, -chip) + rough + (cut && y > 0 ? 0.045 : 0),
          stuff.stone,
          x,
          z,
          cut && y > 0.08 ? -1 : 0.62,
        )
      },
      bank([
        [0.1, 0.12, 0.45, 0.34, 0.14],
        [-0.25, -0.1, 0.3, 0.25, 0.1],
      ]),
    ),
  ),
  slack: 0.08,
  growth: { moss: 0.62, grass: 0.24, seed: 29 },
  solids: [{ x: 0.05, y: 0, w: 0.56, d: 0.32, z0: -0.5, z1: 1.05, look: false }],
}

// 村の売り台。継ぎの当たった日除けが片側へ垂れる。
export const stallVillage: Part = {
  lo: [-1.7, -1.1, -0.5],
  hi: [1.75, 1.5, 2.85],
  form: wrap(
    join(
      bars([
        { a: [-1.4, -0.7, -0.45], b: [-1.42, -0.72, 2.5], w: 0.06, h: 0.06 },
        { a: [1.4, -0.7, -0.45], b: [1.46, -0.72, 2.42], w: 0.06, h: 0.06 },
        { a: [-1.4, 0.75, -0.45], b: [-1.4, 0.85, 2.02], w: 0.055, h: 0.055 },
        { a: [1.4, 0.75, -0.45], b: [1.52, 0.9, 1.78], w: 0.055, h: 0.055 },
        { a: [-1.55, -0.72, 2.45], b: [1.6, -0.72, 2.38], w: 0.045, h: 0.05 },
        { a: [-1.5, 0.85, 1.98], b: [1.6, 0.9, 1.76], w: 0.04, h: 0.045 },
        // 台板と脚
        ...[-0.05, 0.2, 0.45].map((y, i): Bar => ({
          a: [-1.38, y, 0.86],
          b: [1.38 - (i === 2 ? 0.25 : 0), y, 0.88],
          w: 0.115,
          h: 0.035,
          stuff: stuff.plank,
        })),
        ...[-1.1, 1.1].flatMap((x): Bar[] => [
          { a: [x, -0.1, -0.1], b: [x, 0.42, 0.82], w: 0.05, h: 0.05 },
          { a: [x, 0.5, -0.1], b: [x, 0, 0.82], w: 0.05, h: 0.05 },
        ]),
        { a: [-1.1, 0.2, 0.3], b: [1.1, 0.2, 0.32], w: 0.04, h: 0.05 },
        { a: [-1.35, -0.7, 1.45], b: [1.4, -0.7, 1.48], w: 0.13, h: 0.03, stuff: stuff.plank },
      ]),
      (x, y, z) => {
        // 日除けの布。横木の間でたわみ、右の裾が裂けて垂れる。
        const t = (y + 0.75) / 1.65,
          u = x / 1.55,
          line = 2.5 - t * (0.5 + 0.13 * u) - 0.05 * u,
          sag = 0.14 * Math.sin(Math.PI * clamp(t)) * (1 - 0.5 * u * u)
        const drop = y - 0.93 - 0.03 * u,
          fall = Math.max(
            Math.abs(drop) - 0.035,
            z - line - 0.04,
            line - 0.26 - 0.16 * chance(Math.floor(x / 0.31), 2, 5) - z,
          )
        const cloth = Math.max(Math.abs(z - line + sag) - 0.055, -t - 0.06, t - 1.04)
        const band = fract(x / 0.62 + 0.25) < 0.5,
          patch = Math.max(Math.abs(x + 0.5) - 0.24, Math.abs(y - 0.1) - 0.2) < 0
        const tear = Math.hypot(x - 0.95, (y - 0.35) * 1.3) - 0.2 - 0.12 * cloud(x * 4, y * 4, 3)
        dye(
          Math.max(Math.min(cloth, fall), Math.abs(x) - 1.56, -tear) * 0.8,
          patch ? tone.hay : band ? tone.cloth : tone.linen,
          (band ? 0.44 : 0.46) - 0.3 * (cloud(x * 1.3, y * 1.3, 4) - 0.4) - 0.1 * clamp(t),
          0.24,
        )
      },
    ),
  ),
  slack: 0.12,
  growth: { moss: 0.1, seed: 31 },
  solids: [
    { x: 0, y: 0.2, w: 2.8, d: 0.75, z0: 0, z1: 0.9, stuff: 'wood', look: false },
    post(-1.41, -0.71, 2.4, 0.14),
    post(1.43, -0.71, 2.4, 0.14),
    post(-1.4, 0.8, 1.9, 0.14),
    post(1.46, 0.82, 1.7, 0.14),
  ],
  nooks: [-1, -0.35, 0.35, 1].map((x) => ({
    x,
    y: 0.2,
    z: 0.9,
    turn: Math.PI / 2,
    room: '売り台',
    use: 'top',
  })),
}

// 地下室へ下りる斜めの戸。石の縁の間に板戸を寝かせる。手前から開ける。
export const cellarDoor: Part = {
  lo: [-1.15, -1.25, -0.6],
  hi: [1.15, 1.25, 1.25],
  form: wrap(
    join(
      (x, y, z) => {
        const line = 0.62 - (y + 0.05) * 0.42
        for (const s of [-1, 1]) {
          const d = Math.max(
            Math.abs(x - s * 0.82) - 0.2,
            Math.abs(y) - 1.05,
            z - line - 0.1,
            -0.6 - z,
          )
          put(
            d + masonry(Math.abs(x - s * 0.82) > 0.18 ? y : x, z, 0.24, 0.42, 7 + s),
            stuff.stone,
            y,
            z,
            course.id,
          )
          put(
            Math.max(
              Math.abs(x - s * 0.82) - 0.25,
              Math.abs(y) - 1.1,
              Math.abs(z - line - 0.12) - 0.06,
            ),
            stuff.dressed,
            y,
            x,
            fract(y / 0.55) < 0.06 ? -1 : 0.4 + 0.3 * chance(Math.floor(y / 0.55), s, 3),
          )
        }
        const back = Math.max(Math.abs(x) - 1, Math.abs(y + 1) - 0.14, z - 1.02, -0.6 - z)
        put(back + masonry(x, z, 0.24, 0.42, 5), stuff.stone, x, z, course.id)
        put(
          Math.max(Math.abs(x) - 0.64, Math.abs(y) - 0.98, Math.abs(z - line + 0.14) - 0.04),
          stuff.dark,
        )
        put(box(x, y - 1.04, z, 0.64, 0.08, 0.16), stuff.timber, x, z, 1)
      },
      bars([
        { a: [-0.64, -0.92, 1.02], b: [0.64, -0.92, 1.02], w: 0.06, h: 0.06 },
        { a: [0, -0.9, 0.94], b: [0, 1, 0.17], w: 0.045, h: 0.05 },
      ]),
      steppers([[0, 1.15, 0.7, 0.16, 0.05]]),
    ),
  ),
  slack: 0.1,
  growth: { moss: 0.55, ivy: 0.1, seed: 37 },
  solids: [
    { x: 0, y: -0.55, w: 2, d: 1.1, z0: -0.6, z1: 1, look: false },
    { x: 0, y: 0.5, w: 2, d: 1.1, z0: -0.6, z1: 0.55, look: false },
  ],
  gaps: [{ kind: 'hatch', x: 0, y: 0, z: 0.62, w: 1.25, h: 1.95, turn: Math.PI / 2 }],
}

// 村の井戸。石の井筒を、八角に近い茅の屋根で覆う。
export const wellRoof: Part = {
  lo: [-1.75, -1.75, -0.6],
  hi: [1.75, 1.75, 4.05],
  form: wrap(
    join(
      near([-1.2, -1.2, -0.4], [1.3, 1.2, 1.9], (x, y, z) => {
        // 井筒と巻き軸は井戸の部品と同じ物。小屋根だけは大きく作り替える。
        if (z < 1.75) wellhead(x, y, z)
        put(
          Math.max(tube(x, y, z + 0.3, 0.8, 0.3), 0.52 - Math.hypot(x, y)),
          stuff.stone,
          x,
          y,
          0.4,
        )
      }),
      flags(0, 0, 1.45, 1.4, 0.05, 11),
      bars([
        ...[-1, 1].flatMap((s) =>
          [-1, 1].map((t): Bar => ({
            a: [s * 1.24, t * 1.18, -0.55],
            b: [s * 1.2, t * 1.14 + 0.03, 2.35],
            w: 0.09,
            h: 0.09,
          })),
        ),
        ...[-1, 1].flatMap((t): Bar[] => [
          { a: [-1.45, t * 1.15, 2.36], b: [1.45, t * 1.15, 2.34], w: 0.07, h: 0.08 },
          { a: [t * 1.2, -1.4, 2.44], b: [t * 1.2, 1.4, 2.46], w: 0.06, h: 0.07 },
          { a: [t * 1.22, 1.15, 1.75], b: [t * 0.72, 1.15, 2.3], w: 0.045, h: 0.05 },
          { a: [t * 1.22, -1.15, 1.75], b: [t * 0.72, -1.15, 2.3], w: 0.045, h: 0.05 },
        ]),
        { a: [-1.1, -1.15, 0.5], b: [1.1, -1.15, 0.52], w: 0.04, h: 0.06 },
      ]),
      (x, y, z) => {
        const a = Math.abs(x),
          b = Math.abs(y),
          far = Math.max(a, b, (a + b) * 0.74),
          s = 0.63,
          c = 0.777,
          flat = a > b ? y : x
        if (z < 1.8) return
        clad(
          'thatch',
          flat + (a > b ? 9 : 0),
          far * c - (z - 3.72) * s,
          far * s + (z - 3.72) * c,
          Math.max(far - 1.72, 2.1 - z),
          8,
          0.74,
        )
        put(egg(x, y, z - 3.78, 0.16, 0.16, 0.24), stuff.thatch, z, x, 0.7)
      },
    ),
  ),
  slack: 0.12,
  growth: { moss: 0.5, ivy: 0.05, seed: 43 },
  solids: [
    { x: 0, y: 0, w: 1.4, d: 1.4, z0: -0.6, z1: 0.85, look: false },
    ...[-1, 1].flatMap((s) => [-1, 1].map((t) => post(s * 1.22, t * 1.16, 2.35))),
  ],
}

// 弓の的。藁を巻いた輪を三脚に立て掛ける。
export const archeryButt: Part = {
  lo: [-0.95, -1, -0.3],
  hi: [0.95, 0.75, 1.95],
  form: wrap(
    join(
      (x, y, z) => {
        const q = y - 0.12 + (z - 1) * 0.24,
          l = Math.hypot(x, z - 1.02),
          a = Math.atan2(z - 1.02, x),
          coil = l + (a / TAU) * 0.1,
          f = fract(coil / 0.1)
        const worn = cloud(x * 5, z * 5, 3) > 0.68 && l > 0.5
        const d = Math.max(l - 0.74 + (worn ? 0.06 : 0), Math.abs(q) - 0.13) + (f < 0.16 ? 0.02 : 0)
        const white = q > 0.06 && l < 0.5 && !(l < 0.36 && l > 0.2)
        if (q > 0.06 && l < 0.5) dye(d, white ? tone.linen : tone.cloth, l < 0.1 ? 0.3 : 0.58, 0.26)
        else put(d, stuff.thatch, a * l, l, 0.4 + 0.5 * f)
      },
      bars([
        { a: [-0.55, 0.22, -0.2], b: [-0.12, -0.3, 1.85], w: 0.045, h: 0.045 },
        { a: [0.55, 0.22, -0.2], b: [0.12, -0.3, 1.85], w: 0.045, h: 0.045 },
        { a: [0, -0.9, -0.2], b: [0, -0.26, 1.78], w: 0.045, h: 0.045 },
        { a: [-0.6, 0.18, 0.28], b: [0.6, 0.18, 0.28], w: 0.04, h: 0.045 },
      ]),
      // 刺さったままの矢
      poles([
        [[0.1, 0.2, 1.1], [0.16, 0.72, 1.16], 0.018],
        [[-0.2, 0.24, 0.85], [-0.24, 0.72, 0.94], 0.018],
        [[0.32, 0.16, 1.3], [0.3, 0.6, 1.4], 0.018],
      ]),
    ),
  ),
  slack: 0.08,
  growth: { moss: 0.12, seed: 47 },
  solids: [{ x: 0, y: 0, w: 1.4, d: 0.5, z0: 0, z1: 1.7, stuff: 'soft', look: false }],
}
