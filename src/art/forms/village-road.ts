import { chance, clamp, cloud, fract } from '../grain.ts'
import { draped, wrap, type Part } from '../part.ts'
import { box, course, dye, egg, masonry, melt, put, rod, stuff, tube } from '../shapes.ts'
import { tone } from '../tones.ts'
import { canvas, hem } from './cloth.ts'
import { taper, wellhead } from './fittings.ts'
import { lashing, limb, rags, sag as slung } from './limb.ts'
import { bars, cords, curve, join, type Bar } from './relics.ts'
import { sinew } from './sinew.ts'
import { bank, clad, flags, near, poles, rubble, shed, steppers } from './village-kit.ts'
import { logs, post } from './village-yard.ts'

const TAU = Math.PI * 2

const yoke = slung([-2.02, 0.31, 5.8], [2.14, 0.32, 5.7], 0.4)
// 村の門。左右は palisade へつなぐ。門扉の上に見張りの渡り板と小屋根。
export const palisadeGate: Part = {
  lo: [-3.1, -1.4, -0.6],
  hi: [3.1, 1.4, 8.1],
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
      // 門の両脇から立つ、2本の「白い石」。上で綱を渡し、通る者が布を結んだ。
      limb({
        path: [
          [-2.5, 0.34, -0.6, 0.26],
          [-2.78, 0.36, 1.6, 0.24],
          [-2.62, 0.34, 4, 0.2],
          [-1.9, 0.3, 6.1, 0.15],
          [-0.75, 0.24, 7.45, 0.07],
        ],
        seed: 3,
        bands: [2.6, 5.6],
      }),
      limb({
        path: [
          [2.5, 0.34, -0.6, 0.27],
          [2.8, 0.36, 1.5, 0.24],
          [2.7, 0.34, 3.8, 0.2],
          [2.1, 0.32, 5.8, 0.14],
          [1.15, 0.28, 6.95, 0.07],
        ],
        seed: 8,
        bands: [2.6],
      }),
      lashing([-2.7, 0.35, 3], 0.24),
      lashing([2.76, 0.35, 2.9], 0.24),
      sinew(yoke, 0.05, 4),
      rags(yoke, 0.42, 9, 0.9),
    ),
  ),
  slack: 0.12,
  growth: { moss: 0.42, ivy: 0.05, seed: 12 },
  solids: [
    { x: -2.62, y: 0.35, w: 0.5, d: 0.5, z0: -0.6, z1: 4, look: false, stuff: 'stone' },
    { x: 2.62, y: 0.35, w: 0.5, d: 0.5, z0: -0.6, z1: 4, look: false, stuff: 'stone' },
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
  limber: draped(2.6, 1.5, 0.14),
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
            Math.abs(drop - 0.02 * Math.sin(x * 11)) - 0.035,
            z - line - 0.04,
            line - 0.24 - 0.05 * Math.sin(x * 8) - 0.16 * (cloud(x * 1.4, 2, 5) - 0.5) - z,
          )
        const tear = Math.hypot(x - 0.95, (y - 0.35) * 1.3) - 0.2 - 0.12 * cloud(x * 4, y * 4, 3),
          edge = Math.max(Math.abs(x) - 1.56, -tear)
        canvas(
          Math.max(Math.abs(z - line + sag) - 0.055, -t - 0.06, t - 1.04, edge) * 0.8,
          x + 0.4,
          y + 0.8,
          9,
          4,
          0,
          0.1 * (0.5 - Math.sin(Math.PI * clamp(t))),
        )
        hem(Math.max(fall, edge) * 0.8, x, z, 12)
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
        // 的の布。真ん中だけを煤で塗り、刺さった跡が残る。
        const wide = 0.44 + 0.05 * Math.sin(a * 5)
        if (q > 0.06 && l < 0.12) dye(d, tone.timber, 0.12, 0.2)
        else if (q > 0.06 && l < wide) canvas(d, x, z, 0.5 + z, 6, 0.3)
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
