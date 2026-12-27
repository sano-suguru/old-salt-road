import type { Form } from '../bake.ts'
import { crest } from '../crest.ts'
import { chance, clamp, cloud, fract } from '../grain.ts'
import { wrap, type Part } from '../part.ts'
import { box, dye, egg, put, rod, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import { bars, cords, curve, join, type Bar } from './relics.ts'
import { canvas, dipped } from './cloth.ts'
import { bank, near, poles, stead, type P } from './village-kit.ts'

// 土嚢を積んだ列。a から b へ、rows 段。
export const bags = (
  a: readonly [number, number],
  b: readonly [number, number],
  z0: number,
  rows: number,
  seed: number,
): Form => {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]),
    cx = (b[0] - a[0]) / long,
    cy = (b[1] - a[1]) / long
  return near(
    [Math.min(a[0], b[0]), Math.min(a[1], b[1]), z0],
    [Math.max(a[0], b[0]), Math.max(a[1], b[1]), z0 + rows * 0.21],
    (x, y, z) => {
      const p = x - a[0],
        q = y - a[1],
        u = p * cx + q * cy,
        v = q * cx - p * cy
      for (let r = Math.max(0, Math.floor((z - z0) / 0.2) - 1); r < rows; r++) {
        if (z - z0 < r * 0.2 - 0.6) break
        const k = Math.round(u / 0.5 - (r & 1) * 0.5) + (r & 1) * 0.5,
          at = k * 0.5
        if (at < 0.15 || at > long - 0.15) continue
        const id = chance(Math.round(k * 2), r, seed)
        if (r === rows - 1 && id < 0.35) continue
        const d = egg(u - at, v + (id - 0.5) * 0.08, z - z0 - 0.1 - r * 0.2, 0.29, 0.19, 0.125)
        put(
          d + 0.02 * Math.sin((u - at) * 34) * clamp(Math.abs(u - at) * 8 - 1.4),
          stuff.tint,
          id > 0.8 ? tone.linen : tone.hay,
          0.2 + 0.18 * id,
          0,
        )
      }
    },
  )
}

// 切り通しの土を止める板。s は手前か奥か。
const revet = (y: number, s: 0 | 1): Bar[] => [
  ...Array.from({ length: 6 }, (_, i): Bar => ({
    a: [2.95, y, 0.12 + i * 0.23],
    b: [4.55 - (i > 3 ? 0.35 : 0) - s * 0.2, y + (s ? 0.12 : -0.1), 0.1 + i * 0.22],
    w: 0.035,
    h: 0.105,
    stuff: stuff.plank,
  })),
  {
    a: [3.5, y + (s ? -0.08 : 0.08), -0.4],
    b: [3.5, y + (s ? -0.06 : 0.04), 1.75],
    w: 0.07,
    h: 0.07,
  },
  { a: [4.4, y + (s ? -0.02 : 0.02), -0.4], b: [4.36, y, 1.5], w: 0.07, h: 0.07 },
]

// 土に半分埋めた兵の詰所。丸太の壁と土の屋根。戸口は右の妻、塹壕の床と同じ高さ。
export const dugout: Part = stead(
  {
    long: 2.9,
    deep: 2.05,
    floors: 1,
    tall: 2.5,
    pitch: 0.3,
    sag: 0.24,
    seed: 4.2,
    base: 'log',
    roof: 'turf',
    plan: [{ cut: 'x', at: -0.7, door: 0.5, a: '弾薬置き場', b: '詰所' }],
    openings: [
      { side: 3, u: 0.2, z: 0.1, w: 1.1, h: 2.05, fit: 'open' },
      { side: 0, u: 1, z: 1.55, w: 1.3, h: 0.4, fit: 'open' },
    ],
    growth: { moss: 0.3, grass: 0.16, seed: 6 },
  },
  {
    sill: 0.05,
    room: [1.4, 1.5, 1.9, 1.3, 0.4],
    add: [
      bank(
        [
          [-0.4, -2.7, 3.6, 1.6, 2.3],
          [-3.1, 0.1, 1.5, 2.7, 2.2],
          [-1.7, 2.6, 1.7, 1.1, 1.8],
          [2.4, -2.4, 2, 1.1, 1.9],
          [3.5, 2, 1.1, 0.7, 1.5],
        ],
        [2.86, 2.01],
      ),
      // 戸口の前の切り通し。板を杭で留めて土を止める。
      bars([
        ...revet(-0.75, 0),
        ...revet(1.15, 1),
        { a: [3.02, -0.85, 2.3], b: [3.05, 1.3, 2.26], w: 0.13, h: 0.13 },
        { a: [3.5, -0.75, 1.78], b: [3.5, 1.15, 1.8], w: 0.06, h: 0.06 },
      ]),
      bags([2.8, 2.3], [-0.6, 2.35], 2.05, 1, 3),
      bags([3.1, -1.5], [3.1, 1.9], 2.42, 2, 5),
      // 屋根から突き出た煙出し
      (x, y, z) => {
        const l = Math.hypot(x + 1.9, y + 0.6)
        put(Math.max(Math.abs(l - 0.17) - 0.045, z - 3.75, 2.6 - z), stuff.iron, 0, 0, 0.2)
        put(Math.max(l - 0.3, Math.abs(z - 3.9 + l * 0.35) - 0.045), stuff.iron, 0, 0, 0.5)
      },
    ],
    part: {
      solids: [
        { x: -0.4, y: -2.9, w: 6, d: 1.4, z0: 0, z1: 1.7, stuff: 'soft' },
        { x: -3.6, y: 0, w: 1.2, d: 4.8, z0: 0, z1: 1.6, stuff: 'soft' },
        { x: -1.6, y: 2.6, w: 2.8, d: 0.9, z0: 0, z1: 1.3, stuff: 'soft', look: false },
        { x: 3.7, y: -0.95, w: 1.7, d: 0.35, z0: 0, z1: 1.5, stuff: 'wood' },
        { x: 3.6, y: 1.35, w: 1.5, d: 0.35, z0: 0, z1: 1.5, stuff: 'wood' },
      ],
    },
  },
)

// 塹壕の板道。長さ 3 m（x の向き）、歩ける面は z=0.05。続きは x=±1.5 で突き合わせる。
export const trenchPlank: Part = {
  lo: [-1.55, -0.75, -0.35],
  hi: [1.55, 0.75, 0.3],
  form: wrap((x, y, z) => {
    const k = (x + 1.5) / 0.2,
      n = Math.floor(k),
      id = chance(n, 1, 9),
      seam = fract(k) < 0.24,
      lost = n === 9 || (n === 4 && y > 0.1)
    put(
      Math.max(
        Math.abs(z - 0.02 - (id - 0.5) * 0.035) - 0.045,
        Math.abs(x) - 1.5,
        Math.abs(y + (id - 0.5) * 0.12) - 0.56,
        seam ? 0.03 : -1,
        lost ? 0.1 : -1,
      ),
      stuff.plank,
      y,
      x,
      id * 0.8,
    )
    for (const s of [-0.38, 0.38])
      put(box(x, y - s, z + 0.07, 1.5, 0.055, 0.06), stuff.timber, x, y, 1)
    // 板の間から滲む泥
    put(
      box(x, y, z + 0.2, 1.52, 0.66, 0.16) + (cloud(x * 3, y * 3, 1) - 0.5) * 0.14,
      stuff.rubble,
      0,
      0,
      0.3,
    )
  }),
  slack: 0.08,
  growth: { moss: 0.2, seed: 2 },
  floors: [{ x: 0, y: 0, w: 3, d: 1.15, z: 0.05, stuff: 'wood' }],
}
// 塹壕の壁に掛けた梯子。向こう（-y）の高さ 2 m の縁へ登る。
export const trenchLadder: Part = {
  lo: [-0.55, -0.35, -0.3],
  hi: [0.6, 0.75, 2.8],
  form: wrap(
    bars([
      { a: [-0.27, 0.45, -0.2], b: [-0.24, -0.16, 2.72], w: 0.045, h: 0.05 },
      { a: [0.27, 0.45, -0.2], b: [0.27, -0.14, 2.5], w: 0.045, h: 0.05 },
      ...Array.from({ length: 8 }, (_, i): Bar => {
        const z = 0.18 + i * 0.3,
          y = 0.4 - 0.206 * (z + 0.2)
        return i === 5
          ? { a: [-0.34, y, z + 0.02], b: [0.1, y + 0.02, z - 0.2], w: 0.035, h: 0.035 }
          : {
              a: [-0.36, y, z],
              b: [0.36, y, z + 0.04 * (chance(i, 1, 2) - 0.5)],
              w: 0.035,
              h: 0.035,
            }
      }),
    ]),
  ),
  slack: 0.06,
  growth: { moss: 0.2, seed: 3 },
  climbs: [{ x: 0, y: 0, z0: 0, z1: 2, turn: -Math.PI / 2 }],
}

// 逆茂木。枝を尖らせた木を寝かせ、敵の来る手前（+y）へ向ける。長さ 2.8 m。
export const palisadeStakes: Part = (() => {
  const trunks = [
    [-1.05, 0.05],
    [-0.1, -0.12],
    [0.95, 0.1],
  ] as const
  const list: (readonly [P, P, number, number])[] = []
  trunks.forEach(([x, t], i) => {
    const tip: P = [x + t * 2, 0.35, 0.75]
    list.push([[x - t * 2, -1.15, 0.05], tip, 0.13, 0.08])
    for (let k = 0; k < 6; k++) {
      const f = 0.35 + k * 0.13,
        s = k & 1 ? 1 : -1,
        q = chance(k, i, 7)
      const from: P = [x + t * (4 * f - 2), -1.15 + 1.5 * f, 0.05 + 0.7 * f]
      const bend: P = [from[0] + s * (0.18 + 0.12 * q), from[1] + 0.42, from[2] + 0.18 + 0.2 * q]
      const end: P = [bend[0] + s * 0.1, bend[1] + 0.42 + 0.2 * q, bend[2] + 0.22]
      list.push([from, bend, 0.055, 0.045], [bend, end, 0.045, 0.012])
    }
    list.push([tip, [tip[0] + 0.02, 0.95, 1.12], 0.08, 0.015])
  })
  return {
    lo: [-1.75, -1.45, -0.4],
    hi: [1.75, 1.35, 1.75],
    form: wrap(
      join(
        (x, y, z) => {
          for (let i = 0; i < list.length; i++) {
            const [a, b, r, t] = list[i]!
            const d = rod(x, y, z, a, b, r, t)
            // 削った先だけ生木の色
            if (t < 0.02 && Math.hypot(x - b[0], y - b[1], z - b[2]) < 0.26)
              dye(d, tone.hay, 0.34, 0.2)
            else put(d, stuff.bark, y * 1.4 + z, x * 2, i)
          }
        },
        poles([
          [[-1.6, -0.5, 0.26], [1.6, -0.42, 0.3], 0.08],
          [[-0.6, -0.7, -0.4], [-0.62, -0.38, 0.62], 0.05],
          [[0.5, -0.7, -0.4], [0.52, -0.34, 0.6], 0.05],
        ]),
        bank([[0, -1.1, 1.4, 0.32, 0.22]]),
      ),
    ),
    slack: 0.08,
    growth: { moss: 0.24, seed: 5 },
    solids: [
      {
        x: 0,
        y: -0.05,
        w: 2.9,
        d: 1.7,
        z0: -0.3,
        z1: 1.05,
        stuff: 'wood',
        look: false,
        open: true,
      },
    ],
  } satisfies Part
})()

// 丸太の低い見張り台。床は z=1.9、裏（-y）の板段から上がる。
export const watchPost: Part = (() => {
  const high = 1.9,
    run = 2.2
  return {
    lo: [-1.75, -4, -0.6],
    hi: [1.75, 1.75, 4.4],
    form: wrap(
      join(
        (x, y, z) => {
          // 井桁に組んだ丸太。角で交互に先が出る。
          for (let i = 0; i < 8; i++) {
            const c = -0.12 + i * 0.25
            if (Math.abs(z - c) > 0.7) continue
            const flat = i & 1,
              u = flat ? x : y,
              v = flat ? y : x,
              id = chance(i, 2, 8)
            put(
              Math.max(
                Math.hypot(Math.abs(v) - 1.3, z - c) - 0.135,
                Math.abs(u) - 1.56 - (id - 0.5) * 0.24,
              ),
              stuff.bark,
              u,
              z,
              id,
            )
          }
          // 中に詰めた土
          put(Math.max(Math.abs(x) - 1.24, Math.abs(y) - 1.24, z - 1.72, -0.6 - z), stuff.earth)
          const k = x / 0.26,
            n = Math.floor(k)
          put(
            Math.max(
              Math.abs(z - 1.84) - 0.06,
              Math.abs(x) - 1.4,
              Math.abs(y) - 1.38 - chance(n, 1, 7) * 0.14,
              fract(k) < 0.12 ? 0.03 : -1,
            ),
            stuff.plank,
            y,
            x,
            fract(k) < 0.12 ? -1 : chance(n, 2, 7),
          )
        },
        bars([
          // 板段
          { a: [-0.62, -1.4 - run, 0], b: [-0.62, -1.38, high - 0.05], w: 0.05, h: 0.13 },
          { a: [0.62, -1.4 - run, 0], b: [0.62, -1.38, high - 0.05], w: 0.05, h: 0.13 },
          ...Array.from({ length: 9 }, (_, i): Bar => {
            const t = (i + 0.5) / 9
            return {
              a: [-0.66, -1.4 - run * (1 - t), high * t + 0.03],
              b: [0.66, -1.4 - run * (1 - t), high * t + 0.03],
              w: 0.13,
              h: 0.03,
              stuff: stuff.plank,
            }
          }),
          // 三方の胸壁と、片流れの覆い
          ...[-1.25, 1.25].flatMap((x): Bar[] => [
            { a: [x, 1.25, 1.7], b: [x * 1.02, 1.28, 4.1], w: 0.08, h: 0.08 },
            { a: [x, -1.2, 1.7], b: [x, -1.22, 3.55], w: 0.075, h: 0.075 },
          ]),
          ...[2.2, 2.46, 2.72].flatMap((z, i): Bar[] => [
            { a: [-1.4, 1.34, z], b: [1.42, 1.34, z + 0.03], w: 0.05, h: 0.125 },
            { a: [-1.34, -1.25, z], b: [-1.34, 1.4, z], w: 0.05, h: 0.125 },
            { a: [1.34, i === 2 ? 0 : -1.25, z], b: [1.34, 1.4, z], w: 0.05, h: 0.125 },
          ]),
          { a: [-1.5, 1.28, 4.05], b: [1.5, 1.28, 4.08], w: 0.06, h: 0.07 },
          { a: [-1.5, -1.22, 3.5], b: [1.5, -1.22, 3.52], w: 0.06, h: 0.07 },
        ]),
        near([-1.7, -1.6, 3.2], [1.7, 1.7, 4.4], (x, y, z) => {
          // 覆いは板でなく古い帆布。真ん中が雨で垂れる。
          const t = (y + 1.5) / 3.05,
            line = 3.58 + 0.56 * t - 0.2 * Math.sin(Math.PI * clamp(t)) * (1 - (x / 1.6) ** 2)
          const tear = Math.hypot(x - 1.1, y + 1.2) - 0.55 - 0.5 * cloud(x * 3, y * 3, 2)
          canvas(
            Math.max(
              Math.abs(z - line) - 0.05,
              Math.abs(x) - 1.58,
              Math.abs(y - 0.03) - 1.5,
              -tear,
            ),
            x,
            y,
            9,
            6,
          )
        }),
        bank([
          [0.8, 1.6, 1.2, 0.4, 0.5],
          [-1.7, 0.2, 0.4, 1.1, 0.4],
        ]),
      ),
    ),
    slack: 0.12,
    growth: { moss: 0.34, seed: 8 },
    solids: [
      { x: 0, y: 0, w: 2.8, d: 2.8, z0: -0.6, z1: 1.88, stuff: 'wood' },
      { x: 0, y: 1.34, w: 2.8, d: 0.14, z0: 1.9, z1: 2.85, stuff: 'wood', look: false },
      { x: -1.34, y: 0, w: 0.14, d: 2.7, z0: 1.9, z1: 2.85, stuff: 'wood', look: false },
      { x: 1.34, y: 0, w: 0.14, d: 2.7, z0: 1.9, z1: 2.6, stuff: 'wood', look: false },
    ],
    floors: [
      { x: 0, y: 0, w: 2.8, d: 2.9, z: 1.9, stuff: 'wood' },
      {
        x: 0,
        y: -1.4 - run / 2,
        w: run,
        d: 1.3,
        z: high / 2 + 0.03,
        rise: high - 0.04,
        turn: Math.PI / 2,
        stuff: 'wood',
      },
    ],
  } satisfies Part
})()

// 旗を立てる太い杭。旗は別の部品を z=5.6 の環に掛ける。
export const bannerMast: Part = {
  lo: [-1.3, -1.2, -0.6],
  hi: [1.35, 1.2, 6.9],
  form: wrap(
    join(
      poles([
        [[0, 0, -0.6], [0.05, 0, 3.7], 0.2, 0.17],
        [[0.2, 0.02, 2.9], [0.12, 0, 6.6], 0.14, 0.09],
        [[-0.85, 0.5, -0.3], [-0.12, 0.05, 2.1], 0.09, 0.075],
        [[0.9, 0.55, -0.3], [0.17, 0.05, 2], 0.09, 0.075],
        [[0.05, -1, -0.3], [0.04, -0.12, 2.2], 0.09, 0.075],
      ]),
      // 継ぎ目を巻く縄と鉄の帯
      (x, y, z) => {
        const l = Math.hypot(x - 0.1, y)
        put(
          Math.max(l - 0.33, Math.min(Math.abs(z - 3.1), Math.abs(z - 3.55)) - 0.11),
          stuff.rope,
          z,
          0,
        )
        put(
          Math.max(Math.hypot(x - 0.12, y) - 0.17, Math.abs(z - 5.6) - 0.05),
          stuff.iron,
          0,
          0,
          0.7,
        )
        put(Math.hypot(Math.hypot(x - 0.36, z - 5.6) - 0.1, y) - 0.034, stuff.iron, 0, 0, 0.9)
        put(
          Math.max(Math.hypot(x - 0.12, y) - 0.16 * clamp((6.95 - z) * 1.8), 6.5 - z, z - 6.88),
          stuff.iron,
          0,
          0,
          0.5,
        )
      },
      (x, y, z) => {
        // 根元を固める石と土
        const l = Math.hypot(x, y * 1.1),
          row = Math.floor(Math.atan2(y, x) * 2.2)
        put(l * 0.7 + z * 0.75 - 0.56 + (cloud(x * 3, y * 3, z * 3) - 0.5) * 0.3, stuff.earth)
        for (let i = 0; i < 7; i++) {
          const a = i * 0.95,
            r = 0.5 + 0.18 * chance(i, 2, 4)
          put(
            egg(x - Math.cos(a) * r, y - Math.sin(a) * r, z - 0.2, 0.24, 0.2, 0.22) +
              (cloud(x * 5, y * 5, z * 5) - 0.5) * 0.1,
            stuff.stone,
            0,
            0,
            chance(i, 3, row & 1),
          )
        }
      },
      cords([
        {
          path: curve([
            [0.36, 0, 5.5],
            [0.42, 0.06, 4.2],
            [0.36, 0.1, 2.4],
            [0.28, 0.14, 1.5],
          ]),
          r: 0.024,
          stuff: stuff.rope,
        },
      ]),
    ),
  ),
  slack: 0.12,
  growth: { moss: 0.2, seed: 9 },
  solids: [{ x: 0.02, y: 0.05, w: 0.7, d: 0.6, z0: -0.6, z1: 3.5, stuff: 'wood', look: false }],
}
export const bannerMastFallen: Part = {
  lo: [-1.2, -1.3, -0.6],
  hi: [5.9, 1.4, 2.4],
  form: wrap(
    join(
      poles([
        [[0, 0, -0.6], [0.12, 0, 1.15], 0.2, 0.18],
        [[0.2, 0.05, 1.05], [3.2, 0.35, 0.34], 0.17, 0.14],
        [[2.5, 0.05, 0.42], [5.6, 0.42, 0.12], 0.13, 0.09],
        [[-0.85, 0.5, -0.3], [-0.2, 0.1, 1.75], 0.09, 0.075],
        [[0.5, -1.1, 0.08], [1.8, -0.6, 0.12], 0.085, 0.075],
      ]),
      (x, y, z) => {
        // 折れ口のささくれ
        for (let i = 0; i < 7; i++) {
          const a = i * 0.9,
            h = 0.25 + 0.4 * chance(i, 2, 2)
          dyeSplinter(x - 0.12 - Math.cos(a) * 0.1, y - Math.sin(a) * 0.1, z - 1.05, h, i)
        }
        const l = Math.hypot(y - 0.2, z - 0.42)
        put(
          Math.max(l - 0.3, Math.min(Math.abs(x - 2.65), Math.abs(x - 3.05)) - 0.11),
          stuff.rope,
          x,
          0,
        )
        put(
          Math.hypot(x, y * 1.1) * 0.7 + z * 0.75 - 0.52 + (cloud(x * 3, y * 3, z * 3) - 0.5) * 0.3,
          stuff.earth,
        )
        // 地面に敷かれた旗の残り
        const u = x - 4.5,
          v = y - 0.95,
          fold = 0.07 * Math.sin(u * 7 + v * 2) + 0.1 * cloud(x * 2, y * 2, 3)
        dipped(
          Math.max(
            Math.abs(z - 0.08 - fold) - 0.05,
            Math.abs(u + v * 0.3) - 0.62,
            Math.abs(v) - 0.6 - 0.25 * (cloud(u * 5, 1, 2) - 0.5),
            -(Math.hypot(u - 0.3, v - 0.3) - 0.16),
          ),
          u,
          v / 1.2 + 0.5,
          10,
          crest(u, -v - 0.12, 0.17),
        )
      },
    ),
  ),
  slack: 0.12,
  growth: { moss: 0.3, seed: 10 },
  solids: [
    { x: 0, y: 0, w: 0.7, d: 0.6, z0: -0.6, z1: 1.6, stuff: 'wood', look: false },
    { x: 1.7, y: 0.2, w: 3, d: 0.4, z0: 0, z1: 0.8, turn: 0.1, stuff: 'wood', look: false },
  ],
}
const dyeSplinter = (x: number, y: number, z: number, h: number, i: number) =>
  dye(Math.max(Math.hypot(x, y) - 0.05 * (1 - z / h), -z, z - h), tone.hay, 0.3 + 0.03 * i, 0.2)
