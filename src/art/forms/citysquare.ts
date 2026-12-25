import { chance, clamp, cloud, fract } from '../grain.ts'
import { wrap, type Parts } from '../part.ts'
import { box, course, egg, masonry, put, rod, stuff, hull } from '../shapes.ts'
import { tone } from '../tones.ts'
import { type Shape, trim, lay, beam, boards, over } from './city.ts'
import { rail } from './cityadd.ts'
import { stub, debris, tilt, fallenRoof, fallenWall, floorboards } from './cityrubble.ts'
import { block, wood } from './citystreet.ts'

// 噴水。八角の水盤の中央に、顔を伏せた女の像が立つ。
const fountain: Shape = (x, y, z) => {
  const ax = Math.abs(x),
    ay = Math.abs(y),
    o = Math.max(ax, ay, (ax + ay) * Math.SQRT1_2),
    along = Math.atan2(y, x) * 2
  trim(Math.max(o - 2.55, z - 0.17), along, 0.2)
  if (z < 1.4) {
    const chip = cloud(x * 1.2, y * 1.2, 6) > 0.66 ? 0.22 : 0
    lay(Math.max(o - 2.05, 1.72 - o, z - 0.82 + chip), along, z + 1, 91, 0.33, 0.55)
    if (!chip) trim(Math.max(o - 2.15, 1.64 - o, Math.abs(z - 0.86) - 0.07), along, 0.2)
    put(Math.max(o - 1.75, Math.abs(z - 0.34) - 0.06), stuff.dye, 254, 0.5, 0)
    put(
      Math.max(o - 1.75, z - 0.4 - 0.25 * (cloud(x * 1.3, y * 1.3, 8) - 0.62) * 4, 0.2 - z),
      stuff.earth,
    )
  }
  const l = Math.hypot(x, y),
    a = Math.atan2(y, x)
  if (l > 1.6) return
  put(
    Math.max(l - 0.42 + 0.05 * Math.cos(a * 8), z - 1.55),
    stuff.dressed,
    x,
    z,
    fract(z / 0.5) < 0.08 ? -1 : 0.4,
  )
  // 上の受け皿
  put(
    Math.max(
      l - 0.95 + Math.max(0, 1.75 - z) * 1.5,
      z - 1.8,
      1.35 - z,
      -Math.max(l - 0.82, 1.7 - z),
    ),
    stuff.dressed,
    a,
    z,
    0.6,
  )
  for (let i = 0; i < 4; i++) {
    const t = i * 1.571 + 0.4,
      u = x - Math.cos(t) * 0.5,
      v = y - Math.sin(t) * 0.5
    put(egg(u, v, z - 1.15, 0.17, 0.17, 0.2), stuff.dressed, x, z, 0.8)
    // 口から垂れ続ける、黒ずんだ血の筋
    if (i !== 2)
      put(
        rod(
          x,
          y,
          z,
          [Math.cos(t) * 0.66, Math.sin(t) * 0.66, 1.1],
          [Math.cos(t) * 0.8, Math.sin(t) * 0.8, 0.36],
          0.03,
        ),
        stuff.gore,
      )
  }
  // 像
  const q = z - 1.75
  if (q < -0.4) return
  // 裾の広い衣の女が、割れた鉢を頭上に掲げる。右腕は肘から先が落ちている。
  const waist = clamp((q - 0.75) / 0.25)
  let d =
    rod(x, y, q, [0, 0, 0], [0, 0, 0.95], 0.4, 0.15) + 0.035 * Math.sin(a * 9 + z * 2) * (1 - waist)
  d = Math.min(
    d,
    egg(x, y, q - 1.12, 0.24, 0.15, 0.27),
    egg(x, y - 0.03, q - 1.52, 0.125, 0.14, 0.17),
    egg(x, y + 0.08, q - 1.42, 0.17, 0.12, 0.27),
    rod(x, y, q, [-0.2, 0, 1.28], [-0.42, 0.04, 1.6], 0.075),
    rod(x, y, q, [-0.42, 0.04, 1.6], [-0.24, 0.02, 2], 0.065, 0.05),
    rod(x, y, q, [0.2, 0, 1.28], [0.42, 0.04, 1.56], 0.075),
  )
  put(d, stuff.pallor)
  const bowl = Math.hypot(x + 0.06, y, (q - 2.28) * 1.2)
  put(
    Math.max(
      Math.abs(bowl - 0.36) - 0.05,
      q - 2.24 + 0.16 * cloud(a * 1.3, 2, 4) + (x > 0.12 ? 0.12 : 0),
    ),
    stuff.dressed,
    a,
    z,
    0.7,
  )
}

// 都の井戸。石段の上の円い井筒に、鉄の弓形の枠と滑車を渡す。
const well: Shape = (x, y, z) => {
  const l = Math.hypot(x, y),
    a = Math.atan2(y, x),
    o = Math.max(Math.abs(x), Math.abs(y), (Math.abs(x) + Math.abs(y)) * 0.76)
  lay(Math.max(o - 1.55, z - 0.2), a * 2, z + 1, 92, 0.4, 0.7)
  if (z < 1.6) {
    const chip = Math.abs(a - 2.4) < 0.4 ? 0.2 * cloud(x * 3, y * 3, 2) : 0
    lay(Math.max(l - 0.86, 0.58 - l, z - 0.95 + chip), a * 0.86, z + 1.05, 93, 0.25, 0.4)
    if (!chip) trim(Math.max(l - 0.94, 0.54 - l, Math.abs(z - 0.98) - 0.06), a * 2, 0.2)
    put(Math.max(l - 0.6, Math.abs(z - 0.26) - 0.03), stuff.dark)
  }
  const u = Math.abs(x)
  put(Math.max(Math.hypot(u - 0.78, y) - 0.045, z - 2.15, 0.9 - z), stuff.iron, 0, 0, 0.3)
  put(
    Math.max(Math.hypot(Math.hypot(x, z - 2.1) - 0.78, y) - 0.045, 2.1 - z),
    stuff.iron,
    0,
    0,
    0.4,
  )
  put(Math.hypot(Math.hypot(u - 0.5, z - 2.32) - 0.17, y) - 0.026, stuff.iron, 0, 0, 0.7)
  put(rod(x, y, z, [0, 0, 2.85], [0, 0, 3.25], 0.04, 0.015), stuff.iron, 0, 0, 0.8)
  put(Math.max(Math.hypot(x, z - 2.55) - 0.14, Math.abs(y) - 0.05), stuff.timber, x, z, 1)
  put(rod(x, y, z, [0.13, 0, 1.45], [0.13, 0, 2.55], 0.022), stuff.rope, z)
  const b = Math.hypot(x - 0.13, y)
  put(
    Math.max(b - 0.17, Math.abs(z - 1.25) - 0.17, 0.13 - b - (z < 1.13 ? 1 : 0)),
    stuff.plank,
    z,
    a,
    chance(Math.floor(a * 3), 1, 1),
  )
  put(Math.max(b - 0.19, Math.abs(z - 1.33) - 0.025), stuff.iron)
}

const hearthRubble = debris(0.2, 0.75, 1.5, 0.8, 0.35, 97, 14, 3)

// 家が焼け落ちて残った煙突。上下2階分の炉が口を開けている。
const lone: Shape = (x, y, z) => {
  const slim = z < 2.7 ? 1 : z < 5.1 ? 0.78 : 0.52,
    twist = x + 0.05 * Math.sin(z * 0.9)
  const w = 1.05 * slim,
    d0 = 0.62 * (slim * 0.6 + 0.4)
  const hole = Math.min(
    Math.max(Math.abs(twist) - 0.55 + Math.max(0, z - 0.95) * 0.6, z - 1.25, -y + 0.05 - 0.2, -z),
    Math.max(Math.abs(twist) - 0.4, Math.abs(z - 3.65) - 0.45, -y - 0.15),
  )
  const top = 7.3 - 0.8 * cloud(x * 2, y * 2, 4)
  const d = Math.max(Math.abs(twist) - w, Math.abs(y) - d0, z - top, -hole)
  if (d < 0.5)
    put(
      d + masonry(Math.abs(twist) > w - 0.1 ? y + 9 : twist, z + 2, 0.24, 0.42, 94),
      stuff.stone,
      x,
      z,
      course.id,
    )
  else put(d, stuff.stone)
  for (const [q, e] of [
    [1.42, 0.82],
    [4.2, 0.62],
  ] as const)
    put(box(twist, y - 0.42, z - q, e, 0.3, 0.09), stuff.timber, x, z, q)
  for (const q of [2.7, 5.1])
    trim(
      Math.max(Math.abs(twist) - w * 1.08, Math.abs(y) - d0 - 0.08, Math.abs(z - q) - 0.08),
      x,
      0.2,
    )
  put(
    Math.max(
      hole + 0.02,
      y - 0.1,
      Math.min(Math.abs(z - 0.7) - 0.6, Math.abs(z - 3.65) - 0.4),
      -y - 0.12,
    ),
    stuff.dark,
  )
  // 壁に残った床の梁
  for (const e of [-0.8, 0.8])
    beam(x, y, z, [e, 0.3, 2.62], [e * 1.15, 1.2 + e * 0.3, 2.5], 0.08, e)
  stub(-2.1, -0.95, -0.35, 1.7, 95)(x, y, z)
  stub(0.95, 1.7, -0.35, 0.9, 96)(x, y, z)
  hearthRubble(x, y, z)
}

// 屋根と屋根をつなぐ板の橋。歩く面は z=0。両端 0.2 m を屋根の縁へ重ねる。
const crossing: Shape = (x, y, z) => {
  const ax = Math.abs(x),
    sag = 0.1 * (1 - clamp(ax / 2.7) ** 2),
    h = z + sag
  const n = Math.floor(x / 0.27),
    id = chance(n, 1, 98),
    slip = (id - 0.5) * 0.24
  const gone = n === 3 || n === -6
  put(
    Math.max(
      Math.abs(y - slip) - 0.6,
      Math.abs(h + 0.04 + (id > 0.8 ? 0.03 : 0)) - 0.045,
      ax - 2.7,
      gone ? Math.abs(y + 0.28) - 0.2 : -1,
    ) + (fract(x / 0.27) < 0.12 ? 0.03 : 0),
    stuff.plank,
    y,
    x,
    id * 0.85,
  )
  for (const e of [-0.38, 0.38])
    put(
      Math.max(Math.abs(y - e) - 0.07, Math.abs(h + 0.17) - 0.09, ax - 2.7),
      stuff.timber,
      x,
      z,
      e,
    )
  for (const e of [-2.45, 0.1, 2.45])
    beam(x, y, z, [e, 0.52, -0.25], [e + 0.04 * e, 0.56, 0.95], 0.05, e)
  // 片側の縄
  const swing = 0.86 - 0.22 * Math.sin(clamp(Math.abs(x) / 2.45) * Math.PI)
  put(Math.max(Math.hypot(y - 0.55, z - swing) - 0.03, ax - 2.45), stuff.rope, x)
  beam(x, y, z, [-2.4, -0.4, -0.2], [-1.1, -0.4, -0.75], 0.055, 1)
  beam(x, y, z, [2.4, -0.4, -0.2], [1.1, -0.4, -0.75], 0.055, 2)
  // 結び付けた当て板
  const [u, v, w] = tilt(1, -0.05, 0.03, 0.4, 0)(x, y, h)
  boards(box(u, v, w, 0.55, 0.15, 0.03), u, v, 7, 0.3)
}

// 屋根の上に組んだ見張りの台。歩く面は z=0。脚は下へ 2.2 m 伸び、屋根へ埋める。
const perch: Shape = (x, y, z) => {
  const ax = Math.abs(x),
    ay = Math.abs(y)
  boards(
    Math.max(
      ax - 1.6 - 0.08 * chance(Math.floor(y / 0.26), 1, 3),
      ay - 1.6,
      Math.abs(z + 0.05) - 0.05,
    ),
    x,
    y,
    5,
  )
  for (const e of [-1.4, 1.4]) {
    put(
      Math.max(Math.abs(y - e) - 0.08, Math.abs(z + 0.19) - 0.1, ax - 1.75),
      stuff.timber,
      x,
      z,
      e,
    )
    for (const f of [-1.4, 1.4])
      beam(x, y, z, [e, f, -2.2], [e, f, e < 0 || f < 0 ? 1 : 0], 0.08, e + f)
    beam(x, y, z, [e, -1.4, -1.9], [e, 1.4, -0.3], 0.055, e)
  }
  beam(x, y, z, [-1.4, 1.4, -1.9], [1.4, 1.4, -0.3], 0.055, 5)
  rail(x, y + 1.5, z, -1.5, 1.5)
  rail(y, x + 1.5, z, -1.5, 1.4)
  // 雨よけの布と、水を受ける桶
  const top = 1.75 - (y + 1.5) * 0.42 + 0.06 * Math.sin(x * 4)
  put(
    Math.max(Math.abs(z - top) * 0.9 - 0.045, x + 0.05, -1.65 - x, y + 0.2, -1.65 - y),
    stuff.dye,
    tone.linen,
    0.16 + 0.3 * cloud(x * 2, y * 2, 1),
    0.08,
  )
  for (const [e, f, t] of [
    [-1.55, -1.5, 1.75],
    [-0.1, -1.5, 1.75],
    [-1.55, -0.25, 1.24],
    [-0.1, -0.25, 1.24],
  ] as const)
    beam(x, y, z, [e, f, 0], [e, f, t], 0.045, e)
  const l = Math.hypot(x - 1.05, y + 1),
    a = Math.atan2(y + 1, x - 1.05)
  put(
    Math.max(l - 0.3, Math.abs(z - 0.35) - 0.35, 0.25 - l - (z < 0.55 ? 1 : 0)),
    stuff.plank,
    z,
    a,
    chance(Math.floor(a * 2.4), 1, 1),
  )
  put(Math.max(l - 0.26, Math.abs(z - 0.52) - 0.03), stuff.dye, 254, 0.5, 0)
  for (const q of [0.14, 0.56])
    put(Math.max(l - 0.33, 0.27 - l, Math.abs(z - q) - 0.03), stuff.iron)
}

// 鐘楼に踏まれた家。中央が踏み抜かれて窪み、屋根と壁が外へ倒れている。
const oldFloor: Shape = (x, y, z) => {
  if (z > 1) return
  const n = Math.floor(x / 0.7),
    m = Math.floor(y / 0.7)
  put(
    Math.max(Math.abs(x) - 3.9, Math.abs(y) - 2.6, z - 0.07 + 0.12 * chance(n, m, 9)) +
      (fract(x / 0.7) < 0.06 || fract(y / 0.7) < 0.06 ? 0.03 : 0),
    stuff.stone,
    x,
    y,
    0.15 + 0.55 * chance(n, m, 3),
  )
}

const crushed: Shape = over(
  oldFloor,
  stub(-4, 3.2, -2.7, 3, 101),
  stub(-2.7, 2, -3.9, 2.6, 102, true),
  stub(-2.7, -0.6, 4, 2.6, 103, true),
  debris(-2.2, 1.6, 2.3, 1.7, 1.2, 104, 26, 5),
  debris(2.5, -0.8, 2, 1.8, 1.35, 105, 24, 5),
  debris(0.4, 0.4, 2.2, 1.4, 0.15, 106, 12, 3),
  fallenRoof(tilt(-1.9, -1.3, 1.75, 0.12, 0.62), 1.9, 1.5, 107),
  fallenRoof(tilt(2.9, 1.9, 0.62, -0.5, -0.2), 1.5, 1.25, 108),
  fallenWall(tilt(-0.4, 2.7, 0.75, 0.1, 0.95), 1.7, 1.25, 109),
  floorboards(tilt(1.7, -1.7, 1.55, -0.1, 0.42), 1.5, 1, 110),
)

const boulder = hull(0.62, 0.5, 0.42, 5)

// 路地を塞ぐ瓦礫。幅4 m。
const lane: Shape = over(
  debris(0, 0, 2.2, 1.35, 2.2, 111, 44, 7),
  fallenRoof(tilt(-0.85, 0.35, 1.7, 0.35, -0.75), 1.15, 1, 112),
  fallenWall(tilt(1.05, -0.2, 1.6, -0.25, 0.5), 1, 1.15, 113),
  (x, y, z) => put(boulder(x - 0.3, y - 0.85, z - 0.35), stuff.dressed, x, z, 0.5),
)

export const square: Parts = {
  fountain: {
    lo: [-2.7, -2.7, -0.6],
    hi: [2.7, 2.7, 4.2],
    form: wrap(fountain),
    growth: { moss: 0.42, ivy: 0.04, seed: 73 },
    solids: [
      block(0, 0, 3.7, 3.7, 0.9, { look: false }),
      block(0, 0, 0.8, 0.8, 3.2, { look: false }),
    ],
  },
  wellCity: {
    lo: [-1.7, -1.7, -0.6],
    hi: [1.7, 1.7, 3.35],
    form: wrap(well),
    growth: { moss: 0.5, ivy: 0.08, seed: 75 },
    slack: 0.1,
    solids: [block(0, 0, 1.6, 1.6, 1, { look: false })],
    floors: [{ x: 0, y: 0, w: 2.9, d: 2.9, z: 0.2, stuff: 'stone' }],
  },
  chimneyStack: {
    lo: [-2.3, -1, -0.6],
    hi: [2.4, 2.1, 7.4],
    form: wrap(lone),
    growth: { ivy: 0.16, moss: 0.45, seed: 76 },
    solids: [
      block(0, 0, 2.1, 1.2, 6.5),
      block(-1.5, -0.35, 1.1, 0.4, 1.2),
      block(1.3, -0.35, 0.8, 0.4, 0.7),
    ],
  },
  roofBridge: {
    lo: [-2.75, -0.85, -0.9],
    hi: [2.75, 0.85, 1.1],
    form: wrap(crossing),
    growth: { moss: 0.35, seed: 77 },
    slack: 0.1,
    floors: [{ x: 0, y: 0, w: 5.4, d: 1.2, z: 0, stuff: 'wood' }],
    solids: [{ x: 0, y: 0.56, w: 5, d: 0.08, z0: -0.2, z1: 0.9, open: true, ...wood }],
  },
  roofPlatform: {
    lo: [-1.85, -1.85, -2.2],
    hi: [1.85, 1.85, 2],
    form: wrap(perch),
    growth: { moss: 0.3, seed: 78 },
    slack: 0.1,
    floors: [{ x: 0, y: 0, w: 3.2, d: 3.2, z: 0, stuff: 'wood' }],
    solids: [
      { x: 0, y: -1.5, w: 3.1, d: 0.1, z0: -0.1, z1: 1, open: true, ...wood },
      { x: -1.5, y: 0, w: 0.1, d: 3, z0: -0.1, z1: 1, open: true, ...wood },
      { x: 1.05, y: -1, w: 0.55, d: 0.55, z0: 0, z1: 0.7, ...wood },
    ],
  },
  houseCrushed: {
    lo: [-5.2, -4.2, -0.6],
    hi: [5.2, 4.4, 3.6],
    form: wrap(crushed),
    growth: { moss: 0.42, ivy: 0.12, seed: 79 },
    slack: 0.24,
    solids: [
      block(-0.4, -2.7, 7.2, 0.4, 1.5),
      block(-3.9, -0.4, 0.4, 4.6, 1.6),
      block(4, -1.6, 0.4, 2.1, 1.2),
      block(-2.2, 1.6, 3, 2.2, 1, { look: false }),
      block(2.5, -0.9, 2.7, 2.4, 1.1, { look: false }),
      block(-1.9, -1.4, 2.8, 1.6, 1.9),
      block(2.9, 1.9, 2.3, 1.8, 0.8, { look: false }),
      block(-0.4, 2.7, 3.2, 1.5, 1.2, { look: false }),
    ],
  },
  rubbleLane: {
    lo: [-2.7, -2.2, -0.6],
    hi: [2.7, 2.2, 3.4],
    form: wrap(lane),
    growth: { moss: 0.4, ivy: 0.1, seed: 80 },
    slack: 0.24,
    solids: [block(0, 0, 4.2, 2, 2.2)],
  },
}
