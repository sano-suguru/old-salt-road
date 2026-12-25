import { cloud } from '../grain.ts'
import type { Part } from '../part.ts'
import { put, stuff } from '../shapes.ts'
import { Mason } from './fortress-kit.ts'
import { lay, type P } from './fortress-skin.ts'
import { links } from './relics.ts'
import { type Stone, stones } from './rocks.ts'

export const D = Math.PI / 180
// 高さで骨の石の割合を変える。根元は石、上ほど骨になる。
const pale = (z: number) => (z < 1.6 ? 0.1 : z > 4.6 ? 0.8 : 0.42)
// 形だけの物を、囲む箱と一緒に加える。
export const chainAt = (m: Mason, a: P, b: P, sag = 0, size = 0.3) =>
  m.add(
    [Math.min(a[0], b[0]) - 0.2, Math.min(a[1], b[1]) - 0.2, Math.min(a[2], b[2]) - 0.2 - sag],
    [Math.max(a[0], b[0]) + 0.2, Math.max(a[1], b[1]) + 0.2, Math.max(a[2], b[2]) + 0.2],
    links(a, b, sag, size),
  )
export const rubble = (m: Mason, list: readonly Stone[], kind: number = stuff.crag) => {
  const r = Math.max(...list.map((s) => Math.max(s.a, s.b, s.c))) + 0.1,
    at = (k: 'x' | 'y' | 'z') => list.map((s) => s[k] ?? 0)
  return m.add(
    [Math.min(...at('x')) - r, Math.min(...at('y')) - r, Math.min(...at('z')) - r],
    [Math.max(...at('x')) + r, Math.max(...at('y')) + r, Math.max(...at('z')) + r],
    stones(list, 1, kind),
  )
}
// 壁を抱える肋骨。根元 (x, y) から壁の面 face へ寄りかかる。
const clasp = (m: Mason, x: number, lean: number, seed: number, r = 0.46) =>
  m
    .bone(
      [
        [x - lean, 2.35, -0.6],
        [x - lean * 0.4, 2.15, 1.1],
        [x + lean * 0.2, 1.75, 3],
        [x + lean * 0.1, 1.45, 4.7],
        [x - lean * 0.2, 1.42, 5.55],
      ],
      r,
      r * 0.5,
      { seed },
    )
    .block(x - lean * 0.4, 1.9, r * 2, 1, -0.6, 3)

// 城壁。長さ8 m、x の両端 (±4) でつなぐ。上の歩ける面は z=6、y は -1.15〜1。+y が外。
export function curtain(): Part {
  const m = new Mason(3)
  m.wall({
    a: [-4, 0],
    b: [4, 0],
    z1: 5.9,
    t: 2.2,
    batter: [2.4, 0.16],
    bone: pale,
    rain: 1,
    holes: [
      { u: 0.1, z: 2.9, w: 0.5, h: 1.1, fit: 'slit', deep: -0.7 },
      { u: -2, z: 0, w: 2, h: 3.4, top: 'arch', deep: 0.42 },
      { u: 2, z: 0, w: 2, h: 3.4, top: 'arch', deep: 0.42 },
    ],
  })
  m.deck({ x0: -4, x1: 4, y0: -1.15, y1: 1.2, z: 6, t: 0.2 })
  m.merlons([-4, 1.15], [4, 1.15], 6, { corbel: true })
  clasp(m, -2.2, 0.3, 1)
  clasp(m, 2, -0.35, 2, 0.4)
  return m.part({ moss: 0.36, ivy: 0.1 })
}
// 破れた城壁。つなぎ方は curtain と同じ。真ん中の瓦礫を越えて内と外を行き来できる。
export function breach(): Part {
  const m = new Mason(5)
  m.ruin = [
    [0.5, 0.2, 6.6, 2.9],
    [0.4, 0, 3.7, 2.3],
  ]
  m.wall({
    a: [-4, 0],
    b: [4, 0],
    z1: 5.9,
    t: 2.2,
    batter: [2.4, 0.16],
    bone: pale,
    rain: 1,
    seed: 3,
    holes: [{ u: -2.6, z: 0, w: 1.5, h: 3, top: 'arch', deep: 0.42 }],
  })
  m.deck({ x0: -4, x1: 4, y0: -1.15, y1: 1.2, z: 6, t: 0.2 })
  m.merlons([-4, 1.15], [4, 1.15], 6, { corbel: true, ghost: true })
  for (const x of [-3.2, 3.5]) m.block(x, 1.15, 1.2, 0.42, 5.9, 7)
  clasp(m, -3, 0.2, 1)
  // 崩れ落ちた石。両側へ緩い坂を作る。
  const list: Stone[] = []
  for (const [x, y, z, a, turn] of [
    [-0.3, 1.9, 0.2, 0.75, 0.4],
    [1.2, 1.7, 0.25, 0.7, 1.9],
    [0.4, 2.9, 0, 0.55, 1.1],
    [1.8, 2.7, 0, 0.4, 0.2],
    [-1.3, 2.4, 0.05, 0.5, 2.6],
    [0.2, -1.8, 0.2, 0.72, 0.8],
    [1.4, -1.7, 0.15, 0.6, 2.3],
    [0.8, -2.8, 0, 0.5, 0.3],
    [-0.9, -2.1, 0.05, 0.45, 1.6],
    [0.6, 0.2, 1.15, 0.66, 1.3],
  ] as const)
    list.push({
      x,
      y,
      z,
      a,
      b: a * 0.78,
      c: a * 0.6,
      turn,
      tilt: (x + y) * 0.09,
      seed: Math.round(x * 7 + y * 13 + 60),
    })
  rubble(m, list)
  m.bone(
    [
      [2.4, 1.6, 0.1],
      [1.4, 2.8, 0.55],
      [-0.6, 3.5, 0.2],
    ],
    0.34,
    0.2,
    { seed: 2 },
  )
  for (const [y, z, turn] of [
    [2.35, 0.55, 1],
    [-2.15, 0.55, 1],
  ] as const)
    m.floor({
      x: 0.4,
      y,
      w: 1.7,
      d: 2,
      z,
      rise: y > 0 ? -1.1 : 1.1,
      turn: (turn * Math.PI) / 2,
      stuff: 'stone',
    })
  m.floor({ x: 0.4, y: 0.1, w: 2, d: 3, z: 1.15, stuff: 'stone' })
  return m.part({ moss: 0.42, ivy: 0.12 })
}
// 城壁の角。x=-2 と y=-2 でつなぐ（城壁の中心線が原点を通る）。+x と +y が外。
export function corner(): Part {
  const m = new Mason(7)
  const wall = { z1: 5.9, t: 2.2, batter: [2.4, 0.16] as const, bone: pale, rain: 1 }
  m.wall({ ...wall, a: [-2, 0], b: [1.1, 0] })
  m.wall({ ...wall, a: [0, 1.1], b: [0, -2], seed: 8 })
  m.deck({ x0: -2, x1: 1.2, y0: -1.15, y1: 1.2, z: 6, t: 0.2 })
  m.deck({ x0: -1.15, x1: 1.2, y0: -2, y1: -1.15, z: 6, t: 0.2 })
  m.merlons([-2, 1.15], [0.1, 1.15], 6, { corbel: true })
  m.merlons([1.15, 0.1], [1.15, -2], 6, { corbel: true, seed: 9 })
  // 角に張り出した小さな見張りの塔。
  m.drum(1.15, 1.15, 1.18, {
    z0: 4.6,
    z1: 8.1,
    t: 0.24,
    bone: () => 0.9,
    tall: 0.36,
    wide: 0.62,
    seed: 11,
    holes: [
      { u: 45 * D, z: 6.7, w: 0.5, h: 0.9, fit: 'slit' },
      { u: -20 * D, z: 6.7, w: 0.5, h: 0.9, fit: 'slit' },
      { u: 110 * D, z: 6.7, w: 0.5, h: 0.9, fit: 'slit' },
      { u: 225 * D, z: 6, w: 0.95, h: 1.9, top: 'arch' },
    ],
  })
  m.deck({ x0: 0, x1: 2.3, y0: 0, y1: 2.3, z: 6, t: 0.2, round: 1.1 })
  m.spire(1.15, 1.15, 8, 1.5, 2.5)
  // 塔の下を受ける、すぼまる石。
  for (const [r, z] of [
    [1.1, 4.5],
    [0.86, 4.1],
    [0.55, 3.7],
  ] as const)
    m.drum(1.15, 1.15, r, {
      z0: z,
      z1: z + 0.38,
      t: r,
      bone: () => 1,
      wide: 0.5,
      seed: 12,
      ghost: true,
    })
  return m.part({ moss: 0.36, ivy: 0.1 })
}
// 城壁の内側の石段。原点と向きを curtain に重ねて置く。x=-3.9 の地面から x=3.1〜4 の踊り場 (z=6) へ。
export function wallStair(): Part {
  const m = new Mason(9)
  m.flight({ x: -3.9, y: -1.85, turn: 0, run: 7, wide: 1.4, z0: 0, z1: 6, base: -0.6 })
  m.wall({
    a: [4, -1.85],
    b: [3.1, -1.85],
    z1: 5.9,
    t: 1.4,
    bone: pale,
    holes: [{ u: 0, z: 0, w: 0.7, h: 1.6, top: 'arch', deep: -0.5 }],
  })
  m.deck({ x0: 3.1, x1: 4, y0: -2.55, y1: -1.15, z: 6, t: 0.2 })
  // 外の縁の低い手すり。
  m.beam([-3.7, -2.5, 0.42], [3.1, -2.5, 6.24], 0.1, 0.14, stuff.bone)
  m.rail([3.1, -2.5], [4, -2.5], 6)
  for (const [x, z] of [
    [-3.75, 0.55],
    [3.15, 6.5],
  ] as const)
    m.bone(
      [
        [x, -2.5, z - 0.7],
        [x, -2.5, z + 0.35],
      ],
      0.14,
      0.12,
      { knob: 0.2 },
    )
  return m.part({ moss: 0.34, ivy: 0.08 })
}
// 胸壁だけの長さ4 mの一片。z=0 に床の面が来る高さで置く。+y が外。
export function battlement(): Part {
  const m = new Mason(13)
  m.merlons([-2, 0], [2, 0], 0, { corbel: true })
  return m.part({ moss: 0.3 })
}

// 破れた旗の下がる竿。
export const mast = (m: Mason, x: number, y: number, z: number, tall: number, seed = 1) => {
  m.beam([x, y, z - 0.2], [x + 0.12, y, z + tall], 0.06)
  const top = z + tall - 0.25
  return m.add([x, y - 0.3, top - 2], [x + 1.6, y + 0.3, top + 0.1], (px, py, pz) => {
    const u = px - x - 0.1,
      h = top - pz,
      sag = 0.12 * Math.sin(u * 4.2 + h * 1.6)
    const low = 1.25 - u * 0.35 + (cloud(u * 2.2, seed, 1) - 0.5) * 1.5
    const d = Math.max(
      Math.abs(py - y - sag) - 0.035,
      -u,
      u - 1.45,
      -h - u * 0.12,
      h - low - u * 0.12,
    )
    const ring = Math.hypot(u - 0.62, h - 0.62)
    lay(d * 0.8, ring < 0.3 && ring > 0.17 ? stuff.linen : stuff.cloth, u, h, 0.5)
  })
}

// 円い塔。半径3.95 m。城壁の中心線が原点を通るように置く。
// z=0 の戸は +y、z=3 の戸は張り出しの台、z=6 の戸は ±x の城壁の上へ開く。屋上は z=9。
export function roundTower(): Part {
  const m = new Mason(17),
    R = 3.95,
    r = 3.2,
    core = 1.85
  const door = { w: 1, h: 2.05, gap: 'door' as const }
  m.drum(0, 0, R, {
    z1: 8.9,
    t: 0.75,
    batter: [2.6, 0.14],
    bone: (z) => (z < 2 ? 0.12 : z > 7.2 ? 0.86 : 0.45),
    rain: 1,
    holes: [
      { u: 90 * D, z: 0, ...door },
      { u: 90 * D, z: 3, ...door },
      { u: 0, z: 6, ...door },
      { u: 180 * D, z: 6, ...door },
      { u: 180 * D, z: 1.3, w: 0.5, h: 1.2, fit: 'slit' },
      { u: 30 * D, z: 1.3, w: 0.5, h: 1.2, fit: 'slit' },
      { u: 150 * D, z: 4.2, w: 0.5, h: 1.2, fit: 'slit' },
      { u: 20 * D, z: 4.2, w: 0.5, h: 1.2, fit: 'slit' },
      { u: 270 * D, z: 7.1, w: 0.5, h: 1.2, fit: 'slit' },
      { u: 268 * D, z: 4.2, w: 0.5, h: 1.2, fit: 'slit' },
    ],
  })
  m.ring(0, 0, core, r + 0.1, 0.06, [[0, 360 * D]], { t: 0.3 })
  // 登り口は北側の 215°、上がり切るのが 325°。屋上への階段だけ南側に回す。
  m.spiral(0, 0, core, r, 0.06, 3, 215 * D, 325 * D, { solid: true })
  m.ring(0, 0, core, r + 0.1, 3, [[-35 * D, 252 * D]])
  m.spiral(0, 0, core, r, 3, 6, 215 * D, 325 * D)
  m.ring(0, 0, core, r + 0.1, 6, [[-35 * D, 252 * D]])
  m.spiral(0, 0, core, r, 6, 9, 35 * D, 145 * D)
  m.ring(0, 0, core, R + 0.2, 9, [[145 * D, 432 * D]], { t: 0.2 })
  for (const [z, a, b] of [
    [3, 254, 312],
    [6, 254, 312],
    [9, 74, 132],
  ] as const) {
    const n = 3
    for (let i = 0; i < n; i++) {
      const p = (a + ((b - a) * i) / n) * D,
        q = (a + ((b - a) * (i + 1)) / n) * D,
        e = core - 0.06
      m.rail([Math.cos(p) * e, Math.sin(p) * e], [Math.cos(q) * e, Math.sin(q) * e], z)
    }
  }
  m.crown(0, 0, R + 0.12, 9, 14)
  // 胸壁の一角は、大きな物にかじり取られている。
  m.ruin.push([Math.cos(285 * D) * 4.7, Math.sin(285 * D) * 4.7, 9.9, 1.25])
  mast(m, Math.cos(200 * D) * 3.75, Math.sin(200 * D) * 3.75, 9, 4.6)
  // 3 m の戸の外の、骨で受けた台。
  m.deck({ x0: -0.9, x1: 0.9, y0: 3.5, y1: 5, z: 3, skin: 'plank' })
  m.rail([-0.9, 4.95], [0.9, 4.95], 3)
  m.rail([-0.86, 3.95], [-0.86, 4.95], 3)
  m.rail([0.86, 3.95], [0.86, 4.95], 3)
  for (const x of [-0.7, 0.7])
    m.bone(
      [
        [x, 3.9, 1.7],
        [x, 4.5, 2.1],
        [x, 4.8, 2.75],
      ],
      0.2,
      0.13,
      { knob: 0.18 },
    )
  // 塔を抱える肋骨。
  for (const [a, s] of [
    [-40, 1],
    [222, 2],
    [140, 3],
  ] as const) {
    const c = Math.cos(a * D),
      n = Math.sin(a * D)
    m.bone(
      [
        [c * 4.75, n * 4.75, -0.6],
        [c * 4.55, n * 4.55, 1.5],
        [c * 4.25, n * 4.25, 4.2],
        [c * 4.12, n * 4.12, 6.8],
        [c * 4.2, n * 4.2, 8.4],
      ],
      0.42,
      0.2,
      { seed: s },
    )
    m.block(c * 4.4, n * 4.4, 0.8, 0.8, -0.6, 3, { turn: a * D })
  }
  const inner = { x0: -r, x1: r, y0: -r, y1: r }
  m.room('番兵の溜まり場', inner, 0.06, 2.94)
  m.room('矢の置き場', inner, 3, 3)
  m.room('見張りの間', inner, 6, 3)
  return m.part({ moss: 0.34, ivy: 0.08 })
}
// 角塔。一辺6.2 m、2層と屋上。屋上 (z=6) が、±x の城壁の上へそのままつながる。
export function squareTower(): Part {
  const m = new Mason(23),
    h = 3.1
  const at = { x0: -h, x1: h, y0: -h, y1: h }
  m.shell(
    at,
    { z1: 5.86, t: 0.6, batter: [2, 0.12], bone: (z) => (z < 2.4 ? 0.15 : 0.62), rain: 1 },
    {
      front: [
        { u: 0.9, z: 3.9, w: 0.8, h: 1.3, top: 'arch', fit: 'bars' },
        { u: -1.4, z: 1.2, w: 0.5, h: 1.2, fit: 'slit' },
      ],
      back: [
        { u: 0.6, z: 0, w: 1.05, h: 2.05, gap: 'door' },
        { u: -1.7, z: 3.9, w: 0.7, h: 1.1, gap: 'window' },
      ],
      left: [{ u: 0.4, z: 4, w: 0.5, h: 1.2, fit: 'slit' }],
      right: [{ u: -0.6, z: 1.2, w: 0.5, h: 1.2, fit: 'slit' }],
    },
  )
  const inner = { x0: -2.5, x1: 2.5, y0: -2.5, y1: 2.5 }
  m.deck({ ...inner, z: 0.06, t: 0.3 })
  // 1階から2階は西の壁沿い、2階から屋上は東の壁沿い。
  m.flight({ x: -1.95, y: 2.1, turn: 3, run: 3.6, wide: 1.1, z0: 0.06, z1: 3 })
  m.deck({ ...inner, z: 3, skin: 'plank', holes: [{ x0: -2.5, x1: -1.4, y0: -1.5, y1: 1.1 }] })
  m.rail([-1.38, -1.5], [-1.38, 1.1], 3)
  m.flight({ x: 1.95, y: -2.1, turn: 1, run: 3.6, wide: 1.1, z0: 3, z1: 6, wood: true })
  m.deck({
    x0: -h,
    x1: h,
    y0: -h,
    y1: h,
    z: 6,
    t: 0.16,
    holes: [{ x0: 1.4, x1: 2.5, y0: -1.1, y1: 1.5 }],
  })
  m.rail([1.38, -1.1], [1.38, 1.5], 6)
  m.rail([2.5, -1.1], [1.38, -1.1], 6)
  m.merlons([-h, h], [h, h], 6, { corbel: true, pitch: 1.24 })
  m.merlons([h, -h], [-h, -h], 6, { corbel: true, pitch: 1.24, seed: 25, gone: 0.3 })
  for (const s of [-1, 1])
    for (const q of [-1, 1]) {
      const a = [s * h, q * 1.35] as const,
        b = [s * h, q * h] as const
      m.merlons(...(s * q < 0 ? ([a, b] as const) : ([b, a] as const)), 6, {
        corbel: true,
        pitch: 1.7,
        seed: 30 + s + q * 3,
      })
    }
  // 上り口を覆う小屋。
  for (const [x, y] of [
    [1.35, -1.25],
    [2.72, -1.25],
    [1.35, 1.7],
    [2.72, 1.7],
  ] as const)
    m.beam([x, y, 5.9], [x, y, 8.2], 0.085)
  m.roof({
    x0: 1.3,
    x1: 2.8,
    y0: -1.4,
    y1: 1.8,
    z: 8.15,
    pitch: 0.7,
    axis: 'y',
    gable: false,
    over: 0.2,
    sag: 0.12,
  })
  // 隅に立てた骨。
  for (const [x, y, s] of [
    [-3.2, 3.2, 1],
    [3.2, 3.2, 2],
  ] as const)
    m.bone(
      [
        [x * 1.12, y * 1.12, -0.6],
        [x * 1.05, y * 1.05, 2.4],
        [x, y, 5.2],
      ],
      0.42,
      0.26,
      { seed: s },
    )
  m.room('武具の手入れ場', inner, 0.06, 2.94)
  m.room('弓兵の寝床', inner, 3, 3)
  return m.part({ moss: 0.34, ivy: 0.1 })
}
export const iron = (d: number, s = 0.5) => put(d, stuff.iron, 0, 0, s)
