import { build, join, move, type Shape } from '../bits.ts'
import type { Part } from '../part.ts'
import { put, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import { hull } from './marsh-hull.ts'
import { pile, weeds } from './marsh-water.ts'
import {
  beam,
  deck,
  floorOf,
  poles,
  ropes,
  wraps,
  type Deck,
  type P,
  type Pole,
} from './timberwork.ts'

// 桟橋の途中に張り出した作業台。上の面は桟橋と同じ z=0.9。水の村が、網と舟を直していた所。
// 立てる広さは 4.8×5.2 m。+x +y の角だけ、床ごと落ちている。
const z = 0.9
const half = { x: 2.4, y: 2.6 } as const
// 中央から1回避けても届かない所から先だけを欠く。
const lost = { x: 1.75, y: 1.75 } as const
type Stage = {
  seed: number
  gone: readonly (readonly number[])[]
  short: readonly (readonly number[])[]
  // 抜けた板の上に渡した戸板の位置と向き。
  patch: readonly [x: number, y: number, turn: number]
  // 桟橋までの隙間に渡した板。
  way: Pick<Deck, 'x0' | 'x1' | 'y0' | 'y1' | 'along'>
}
function stage(o: Stage, more: { form: Shape; solids?: NonNullable<Part['solids']> }): Part {
  const row = (y0: number, y1: number, i: number, x1: number = half.x): Deck => ({
    x0: -half.x,
    x1,
    y0,
    y1,
    z: z - i * 0.012,
    along: 'x',
    wide: 0.27,
    seed: o.seed + i * 5,
    gone: o.gone[i]!,
    short: o.short[i]!,
    rag: 0.2,
  })
  const a = row(-half.y, -0.86, 0),
    b = row(-0.86, 0.9, 1),
    c = row(0.9, half.y, 2, 1.86)
  const gang: Deck = { ...o.way, z: z - 0.03, wide: 0.24, seed: o.seed + 17, rag: 0.14 }
  // 脚は台の縁より内にある。会衆は、縁の下まで体を寄せて腕を伸ばす。
  const posts: Pole[] = []
  for (const x of [-1.6, 0, 1.6])
    for (const y of [-1.7, 0, 1.7]) if (x < 1 || y < 1) posts.push(pile(x, y, z - 0.08, 0.14, 0.05))
  // 舟をもやう杭。縁の外側に立つ。
  const bollards: P[] = [
    [-2.46, -2.2, z + 0.5],
    [-2.46, 1.9, z + 0.62],
    [2.46, -2.3, z + 0.42],
  ]
  const [px, py, turn] = o.patch
  const door = move(
    {
      form: join(
        beam(-0.95, -0.48, -0.03, 0.95, 0.48, 0.03, stuff.door, 0.4),
        beam(-0.6, -0.5, 0.02, -0.42, 0.5, 0.07, stuff.timber, 0.7),
        beam(0.44, -0.5, 0.02, 0.62, 0.5, 0.07, stuff.timber, 0.3),
      ),
    },
    px,
    py,
    z + 0.035,
    turn,
  ).form
  return build(
    [-2.9, -2.95, -2.5],
    [3.85, 3.5, 2.4],
    [
      {
        form: join(
          deck(a),
          deck(b),
          deck(c),
          deck(gang),
          door,
          poles(
            [
              ...posts,
              ...bollards.map(([x, y, h]) => pile(x, y, h, 0.12, 0.04)),
              // 根元から折れて、水へ倒れた角の杭。
              { a: [2.05, 2.15, -2.5], b: [2.62, 2.6, 0.2], r: 0.13, t: 0.09 },
              ...[-2.3, -0.1].map((y): Pole => ({
                a: [-2.45, y, z - 0.18],
                b: [2.45, y + 0.04, z - 0.18],
                r: 0.09,
              })),
              { a: [-2.45, 2.25, z - 0.18], b: [1.5, 2.28, z - 0.18], r: 0.09 },
              { a: [1.45, 2.26, z - 0.2], b: [2.5, 2.35, -0.05], r: 0.08 },
              ...[-1.4, -0.2, 1.1].map((x): Pole => ({
                a: [x, -2.55, z - 0.1],
                b: [x, 2.55, z - 0.1],
                r: 0.06,
              })),
            ],
            o.seed,
          ),
          wraps(bollards.map(([x, y, h]) => ({ p: [x, y, h - 0.22] as P, r: 0.14, h: 0.2 }))),
          // 落ちた角から、水へずり落ちた板。
          move(
            { form: beam(-0.7, -0.13, -0.05, 0.7, 0.13, 0.05, stuff.plank, 0.7) },
            2.2,
            2.05,
            0.3,
            0.5,
            0.75,
          ).form,
          weeds([
            [-1.2, 2.55, 0.62, 0.8],
            [0.9, -2.6, 0.6, 0.6],
            [-2.4, 0.4, 0.62, 0.9],
          ]),
          more.form,
        ),
        floors: [
          floorOf(a),
          floorOf(b),
          floorOf({ ...c, x1: lost.x }),
          floorOf(gang),
          {
            x: (lost.x + half.x) / 2,
            y: (0.9 + lost.y) / 2,
            w: half.x - lost.x,
            d: lost.y - 0.9,
            z,
            stuff: 'wood' as const,
          },
        ],
        // 杭の間は狭く、大きな体では台の下へ潜れない。
        solids: [
          ...posts.map((q) => ({
            x: q.a[0],
            y: q.a[1],
            w: 0.3,
            d: 0.3,
            z0: q.a[2],
            z1: q.b[2],
            look: false,
            stuff: 'wood' as const,
          })),
          ...(more.solids ?? []),
        ],
      },
    ],
    { moss: 0.5, seed: o.seed },
  )
}
// 網と筌を直す台。縁の竿に、繕いかけの網が残る。
export const workStageNets = (): Part =>
  stage(
    {
      seed: 31,
      gone: [[3, 14], [9], [11]],
      short: [[2, 15], [], [6, 12]],
      patch: [-1.35, -1.9, 0.12],
      way: { x0: -0.8, x1: 0.8, y0: 2.5, y1: 3.45, along: 'x' },
    },
    {
      form: join(
        ropes([
          { a: [-2.46, -2.2, z + 0.3], b: [-2.46, 1.9, z + 0.4], r: 0.035, sag: 0.24 },
          { a: [2.46, -2.3, z + 0.2], b: [2.75, -0.9, 0.05], r: 0.035, sag: 0.1 },
        ]),
        // 床に広げたままの網の浮き。
        (x, y, h) => {
          for (const [a, b] of [
            [-2, 1.35],
            [-1.72, 1.7],
            [-1.3, 1.95],
            [-0.85, 2.05],
          ] as const) {
            const d = Math.hypot((x - a) / 0.11, (y - b) / 0.08, (h - z - 0.06) / 0.08) - 1
            if (d < 6) put(d * 0.08, stuff.dye, tone.drift, 0.6, 0.2)
          }
        },
      ),
    },
  )
// 舟を直す台。伏せた小舟を縁へ引き上げ、船腹の板を張り替える途中で終わっている。
export const workStageBoat = (): Part =>
  stage(
    {
      seed: 47,
      gone: [[8], [2], [4]],
      short: [[7, 9], [15], [3, 13]],
      patch: [0.5, -1.75, -0.2],
      way: { x0: 2.3, x1: 3.75, y0: -0.8, y1: 0.8, along: 'x' },
    },
    {
      form: join(
        hull({
          x: -0.4,
          y: 2.4,
          z: z + 0.2,
          long: 1.75,
          half: 0.52,
          deep: 0.5,
          flip: true,
          turn: 0.05,
          roll: 0.12,
          gone: 0.42,
          seed: 6,
        }),
        poles([
          { a: [-1.35, 1.9, z + 0.12], b: [-1.3, 2.9, z + 0.12], r: 0.1 },
          { a: [0.65, 1.9, z + 0.12], b: [0.6, 2.9, z + 0.12], r: 0.1 },
        ]),
        beam(-2.2, 1.0, z, -1.65, 1.8, z + 0.05, stuff.plank, 0.5),
      ),
      solids: [
        { x: -0.4, y: 2.4, w: 3.3, d: 0.85, z0: 0.6, z1: z + 0.65, look: false, stuff: 'wood' },
      ],
    },
  )
