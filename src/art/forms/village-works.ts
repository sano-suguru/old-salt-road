import { cloud } from '../grain.ts'
import type { Part } from '../part.ts'
import { tone } from '../tones.ts'
import { box, course, dye, egg, masonry, put, rod, stuff } from '../shapes.ts'
import { bars } from './relics.ts'
import { bank, flags, near, poles, rubble, shed, spill, stead, steppers } from './village-kit.ts'

// 焼けて屋根の落ちた家。煙突と隅の柱だけが高く残る。色違いは burnt で置く。
export const houseBurnt: Part = stead(
  {
    long: 3.5,
    deep: 2.6,
    floors: 1,
    tall: 2.6,
    pitch: 0.95,
    sag: 0.7,
    lean: 0.05,
    seed: 6.1,
    base: 'plaster',
    roof: 'thatch',
    hearth: { side: 1, u: -0.3 },
    plan: [{ cut: 'x', at: 0.5, door: -0.5, a: '土間', b: '寝間' }],
    openings: [
      { side: 0, u: -0.8, z: 0.1, w: 1.1, h: 2.05, fit: 'open' },
      { side: 0, u: 1.9, z: 1, w: 0.9, h: 0.8, fit: 'open' },
      { side: 2, u: 1.6, z: 0.9, w: 0.8, h: 0.8, fit: 'open' },
    ],
    ruin: [
      [1.2, 0.3, 4.3, 2.5],
      [-0.9, 0.6, 4.9, 2.2],
      [3.4, 1.8, 2.6, 1.5],
      [-2.4, -0.6, 5.2, 1.7],
    ],
    growth: { moss: 0.12, seed: 2 },
  },
  {
    // 棟の辺りに浮いた屋根の切れ端を落とす。
    cut: (x, _, z) => Math.min(z - 5.2, x + 1.9),
    bare: [
      [1.9, 0.6, 1.8],
      [-2.2, 1.6, 0.7],
    ],
    add: [
      // 炉から立つ煙突は焼け残る。
      rubble(-2.95, -0.3, 3.2, 0.42, 0.5, 2, 6),
      rubble(-2.95, -0.3, 5.25, 0.5, 0.58, 0.1, 7),
      // 落ちた棟木と垂木が、床へ斜めに刺さる。
      bars([
        { a: [2.9, -1.6, 2.5], b: [0.9, 1.2, 0.05], w: 0.11, h: 0.12 },
        { a: [3, 0.9, 0.12], b: [1, 0.1, 0.5], w: 0.09, h: 0.09 },
        { a: [2.6, 1.7, 0.1], b: [1.1, 0.7, 0.62], w: 0.07, h: 0.07 },
        { a: [-2.9, 1.9, 1.5], b: [-1.7, 1.4, 0.05], w: 0.08, h: 0.08 },
      ]),
      bank([
        [2, 0.6, 1.05, 0.8, 0.34],
        [-2.2, 1.7, 0.8, 0.5, 0.26],
      ]),
      steppers([[-0.8, 2.95, 0.6, 0.34, 0.06]]),
    ],
    part: {
      solids: [
        { x: 1.95, y: 0.6, w: 1.5, d: 0.9, z0: 0, z1: 0.7, stuff: 'wood', look: false },
        { x: -2.95, y: -0.3, w: 0.84, d: 1, z0: 2.6, z1: 5.3 },
      ],
    },
  },
)

// 右半分が崩れた2階建て。瓦礫は外へ流れ、2階の床は途中で切れる。
export const houseRuin: Part = stead(
  {
    long: 3.4,
    deep: 2.7,
    floors: 2,
    tall: 2.55,
    jetty: 0.35,
    pitch: 0.96,
    sag: 0.45,
    lean: -0.045,
    seed: 4.9,
    base: 'stone',
    roof: 'slate',
    plan: [
      { cut: 'x', at: 0.7, door: 0.9, a: '土間', b: '物置' },
      { cut: 'x', at: 0.4, door: 0.9, a: '寝室', b: '崩れた部屋' },
    ],
    flights: [{ floor: 0, x: 0.3, y: -1.85, turn: 2, run: 2.7, wide: 1.2 }],
    openings: [
      { side: 0, u: -1, z: 0.1, w: 1.05, h: 2.05, fit: 'open' },
      { side: 0, u: -2.4, z: 1, w: 0.7, h: 0.8, fit: 'boarded' },
      { side: 0, u: -1.7, z: 3.5, w: 0.9, h: 0.95, fit: 'open' },
      { side: 1, u: 0.6, z: 3.5, w: 0.8, h: 0.9, fit: 'open' },
      { side: 2, u: 2.4, z: 0.1, w: 1, h: 2.05, fit: 'passage' },
    ],
    ruin: [
      [3.6, 0.9, 4.6, 2.7],
      [3.9, -0.6, 6.2, 3],
      [2.2, 2.6, 5.9, 2],
      [3.9, 1.8, 1.6, 1.5],
    ],
    growth: { moss: 0.56, ivy: 0.2, seed: 17 },
  },
  {
    sill: 0.2,
    room: [0, 0, 1.6, 1, 0],
    bare: [[2.6, 1.4, 1.4]],
    add: [
      spill(3.7, 1.6, 1.5, 1.6, 0.95, 5),
      spill(2.3, 2.9, 1.3, 0.8, 0.5, 9),
      bars([
        { a: [2.6, 2.4, 0.3], b: [4.4, 0.4, 1.5], w: 0.1, h: 0.1 },
        { a: [3.3, 3, 0.35], b: [1.6, 1.6, 0.9], w: 0.08, h: 0.08 },
        { a: [4.6, 2.5, 0.2], b: [3.2, 2, 1.15], w: 0.07, h: 0.07 },
      ]),
      steppers([[-1, 3.05, 0.62, 0.36, 0.08]]),
    ],
    part: {
      solids: [
        { x: 3.6, y: 1.5, w: 2.1, d: 2.2, z0: 0, z1: 0.85, look: false },
        { x: 2.4, y: 2.9, w: 1.5, d: 0.9, z0: 0, z1: 0.55, look: false },
      ],
    },
  },
)

// 鍛冶場。正面の広い口の前まで屋根を延ばし、奥に寝起きの部屋を置く。
export const smithy: Part = stead(
  {
    long: 3.7,
    deep: 2.9,
    floors: 1,
    tall: 2.8,
    pitch: 0.74,
    sag: 0.2,
    lean: 0.02,
    seed: 3.8,
    base: 'stone',
    roof: 'slate',
    plan: [
      {
        cut: 'x',
        at: 1.1,
        door: 0.9,
        a: '仕事場',
        b: { cut: 'y', at: -0.2, door: 2.2, a: '寝間', b: '炭置き場' },
      },
    ],
    openings: [
      { side: 0, u: -1.3, z: 0.1, w: 3.4, h: 2.35, fit: 'passage' },
      { side: 1, u: -1.6, z: 0.1, w: 1, h: 2.05, fit: 'open' },
      { side: 0, u: 2.4, z: 1.05, w: 0.8, h: 0.75, fit: 'open' },
      { side: 3, u: -1.4, z: 1.1, w: 0.7, h: 0.7, fit: 'open' },
      { side: 2, u: -1.5, z: 1.2, w: 0.8, h: 0.6, fit: 'open' },
    ],
    growth: { moss: 0.34, ivy: 0.05, seed: 41 },
  },
  {
    sill: 0.18,
    hip: [0.35, 0],
    room: [0, 0.4, 0, 1.7, 1.2],
    bare: [
      [-1.4, -2.4, 1.3],
      [-1.3, 2.4, 2],
    ],
    add: [
      shed({
        x0: -3.7,
        x1: 1.3,
        y0: 2.95,
        z0: 2.78,
        y1: 4.6,
        z1: 2.3,
        cover: 'shingle',
        seed: 7,
        bald: 0.66,
      }),
      bars([
        { a: [-3.4, 4.4, -0.5], b: [-3.42, 4.38, 2.2], w: 0.09, h: 0.09 },
        { a: [-1, 4.42, -0.5], b: [-1.04, 4.4, 2.2], w: 0.09, h: 0.09 },
        { a: [1.05, 4.4, -0.5], b: [1.1, 4.4, 2.2], w: 0.09, h: 0.09 },
        { a: [-3.7, 4.4, 2.18], b: [1.35, 4.4, 2.2], w: 0.08, h: 0.09 },
        { a: [-3.4, 3.8, 2.3], b: [-3.4, 4.36, 1.7], w: 0.055, h: 0.055 },
        { a: [1.08, 3.8, 2.3], b: [1.08, 4.36, 1.7], w: 0.055, h: 0.055 },
        { a: [-1.02, 4.4, 1.6], b: [-0.4, 4.4, 2.14], w: 0.05, h: 0.05 },
        { a: [-1.02, 4.4, 1.6], b: [-1.64, 4.4, 2.14], w: 0.05, h: 0.05 },
      ]),
      // 正面の梁から短い鎖で吊った、金床の形の鉄看板。通り道を避け、右の柱に寄せる。
      near([-0.05, 4.3, 1.18], [1.79, 4.72, 2.3], (x, y, z) => {
        const local = x - 0.94
        for (const u of [-0.34, 0.31])
          put(rod(local, y, z, [u, 4.42, 2.22], [u, 4.59, 1.8], 0.035), stuff.iron)
        const v = y - 4.59
        dye(box(local - 0.12, v, z - 1.72, 0.57, 0.075, 0.11), tone.iron, 0.92)
        dye(rod(local, v, z, [-0.43, 0, 1.72], [-0.88, 0, 1.79], 0.106, 0.025), tone.iron, 0.87)
        dye(box(local - 0.12, v, z - 1.48, 0.19, 0.064, 0.15), tone.iron, 0.52)
        dye(box(local - 0.12, v, z - 1.28, 0.42, 0.07, 0.09), tone.iron, 0.8)
      }),
      // 太い煙突。裏壁の外から立ち上げ、中には火床の受けを張り出させる。
      rubble(-1.5, -2.85, 2.9, 0.72, 0.5, 3.4, 12),
      rubble(-1.5, -2.85, 6.35, 0.6, 0.45, 0.35, 13),
      rubble(-1.5, -2.85, 6.76, 0.7, 0.55, 0.09, 14),
      (x, y, z) => {
        // 火床の上の覆い。煤けた石で先を細める。
        const q = z - 1.75,
          w = 0.95 - 0.35 * Math.max(0, q)
        const d = Math.max(
          Math.abs(x + 1.5) - w,
          Math.abs(y + 2.1) - Math.max(0.1, 0.62 - 0.4 * Math.max(0, q)),
          -q,
          q - 1.05,
        )
        if (d < 0.6) put(d * 0.8 + masonry(x, z, 0.24, 0.4, 5) * 0.6, stuff.stone, x, z, course.id)
      },
      // 仕事場と軒下の石敷き。火の粉が落ちるので板を張らない。
      flags(-1.2, 3.7, 2.6, 0.9, 0.05, 4),
      flags(-1.24, 0, 2.26, 2.7, 0.12, 5),
    ],
    part: {
      solids: [
        { x: -3.4, y: 4.4, w: 0.2, d: 0.2, z0: 0, z1: 2.2, stuff: 'wood', look: false },
        { x: -1.02, y: 4.4, w: 0.2, d: 0.2, z0: 0, z1: 2.2, stuff: 'wood', look: false },
        { x: 1.08, y: 4.4, w: 0.2, d: 0.2, z0: 0, z1: 2.2, stuff: 'wood', look: false },
        { x: -1.5, y: -2.1, w: 1.8, d: 1.2, z0: 1.75, z1: 2.8, look: false },
        { x: -1.5, y: -2.95, w: 1.44, d: 0.8, z0: 0, z1: 6.7 },
      ],
      floors: [
        { x: -1.2, y: 3.7, w: 5.2, d: 1.8, z: 0.05, stuff: 'stone' },
        { x: -1.24, y: 0, w: 4.5, d: 5.4, z: 0.12, stuff: 'stone' },
      ],
      // 火床。forge を置く向き。
      nooks: [{ x: -1.5, y: -2.1, z: 0, turn: Math.PI / 2, room: '仕事場', use: 'forge' }],
    },
  },
)

// 大きな納屋。干し草の2階へは梯子で上がる。
export const barn: Part = stead(
  {
    long: 4.9,
    deep: 3.5,
    floors: 1,
    tall: 3.3,
    pitch: 0.88,
    sag: 0.55,
    lean: 0.045,
    seed: 8.8,
    base: 'plank',
    roof: 'thatch',
    attic: '干し草の2階',
    plan: [{ cut: 'x', at: 2, door: 1.8, wide: 1.3, a: '納屋', b: '農具置き場' }],
    flights: [{ floor: 0, x: -4, y: -1.6, turn: 0, run: 1, ladder: true }],
    openings: [
      { side: 0, u: -0.8, z: 0.1, w: 2.4, h: 2.7, fit: 'open' },
      { side: 2, u: 0.4, z: 0.1, w: 1.1, h: 2.1, fit: 'open' },
      { side: 3, u: -1.4, z: 1.4, w: 0.8, h: 0.7, fit: 'open' },
    ],
    growth: { moss: 0.42, ivy: 0.08, seed: 51 },
  },
  {
    sill: 0.42,
    hip: [0.55, 0],
    room: [0.6, 0, 0.8, 0, 0],
    add: [
      // 傾いた壁を外から支える丸太。
      poles([
        [[5.9, 1.9, -0.3], [4.9, 1.7, 2.6], 0.1, 0.085],
        [[5.8, -0.6, -0.3], [4.9, -0.7, 2.3], 0.09],
      ]),
      // 妻の荷揚げ梁と、垂れた縄。
      bars([
        { a: [4.6, 0, 6.35], b: [6, 0, 6.42], w: 0.08, h: 0.1 },
        { a: [4.85, 0, 5.6], b: [5.5, 0, 6.32], w: 0.05, h: 0.05 },
      ]),
      poles([[[5.8, 0, 6.36], [5.83, 0.05, 4.1], 0.028]]),
      near([4.6, -0.7, 3.7], [5.2, 0.7, 5.2], (x, y, z) => {
        const o = x + 0.045 * z - 4.92,
          p = Math.max(Math.abs(y) - 0.6, Math.abs(z - 4.45) - 0.7)
        put(Math.max(p, Math.abs(o - 0.02) - 0.07), stuff.dark)
        put(Math.max(Math.abs(p) - 0.08, Math.abs(o - 0.05) - 0.09), stuff.timber, z, y, 1)
        // 口からこぼれた干し草。
        put(
          egg(o - 0.12, y - 0.1, z - 3.85, 0.22, 0.42, 0.2) +
            (cloud(x * 6, y * 6, z * 6) - 0.5) * 0.12,
          stuff.thatch,
          z,
          y,
          0.8,
        )
      }),
      // 2階の床に積もった干し草。
      near([0.5, -2.4, 3.3], [4.6, 2.4, 4.8], (x, y, z) => {
        const d = Math.min(
          egg(x - 3, y + 0.5, z - 3.3, 1.5, 1.7, 1.1),
          egg(x - 1.6, y - 1, z - 3.3, 1.1, 1, 0.7),
        )
        put(d + (cloud(x * 3, y * 3, z * 3) - 0.5) * 0.3, stuff.thatch, x + z, y, 0.7)
      }),
      steppers([
        [-0.8, 3.95, 1.3, 0.4, 0.05],
        [0.4, -3.85, 0.7, 0.36, 0.06],
      ]),
    ],
    part: {
      solids: [
        { x: 5.55, y: 1.85, w: 0.9, d: 0.25, z0: 0, z1: 2, stuff: 'wood', look: false },
        { x: 5.5, y: -0.65, w: 0.9, d: 0.25, z0: 0, z1: 1.9, stuff: 'wood', look: false },
        { x: 3, y: -0.4, w: 2.2, d: 2.4, z0: 3.3, z1: 4.2, stuff: 'soft', look: false },
      ],
      // 干し草に隠れて眠れる所。
      nooks: [{ x: 1.2, y: -1.2, z: 3.3, turn: 0, room: '干し草の2階', use: 'middle' }],
    },
  },
)
