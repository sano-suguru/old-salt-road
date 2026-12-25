import { chance } from '../grain.ts'
import type { Part } from '../part.ts'
import { box, egg, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import { Mason } from './fortress-kit.ts'
import { ashlar, lay, type P, type Rect } from './fortress-skin.ts'
import { D } from './fortress.ts'

const door = { w: 1, h: 2.05, z: 0, gap: 'door' as const }
const lancet = { w: 0.8, h: 2, top: 'arch' as const, fit: 'lead' as const }
const slit = { w: 0.5, h: 1.2, fit: 'slit' as const }

const front = (_x: number, y: number) => 2.9 - y
// 門楼。幅10 m、奥行き6 m。±5 で城壁につなぎ、屋上 (z=6) がそのまま続く。+y が外。
// 通路は幅3 m。落とし格子は (0, 1.9) に、跳ね橋は (0, 6.2) に置く。
export function gatehouse(): Part {
  const m = new Mason(31)
  const wall = { z1: 5.84, t: 0.6, bone: (z: number) => (z < 2 ? 0.12 : 0.6), rain: 1 }
  m.shell({ x0: -5, x1: 5, y0: -3, y1: 3 }, wall, {
    front: [
      { u: 0, z: 0, w: 2.4, h: 2.6, gap: 'gate' },
      { u: 0, z: 4.1, w: 1.5, h: 1, fit: 'bars' },
    ],
    back: [
      { u: 0, z: -0.6, w: 2.7, h: 3.6, top: 'arch' },
      { u: -2.9, z: 4, w: 0.8, h: 1.1, gap: 'window' },
      { u: 2.9, z: 1.2, ...slit },
      { u: 1.7, z: 4, w: 0.7, h: 1.1, top: 'arch', fit: 'bars' },
    ],
    left: [{ u: -1.6, z: 1.2, ...slit }],
    right: [{ u: -1.6, z: 1.2, ...slit }],
  })
  const inner = { x0: -4.45, x1: 4.45, y0: -2.45, y1: 2.45 }
  for (const s of [-1, 1])
    m.wall({
      a: [s * 1.7, -2.4],
      b: [s * 1.7, 2.4],
      z1: 3.05,
      t: 0.4,
      bone: () => 0.2,
      seed: 34 + s,
      holes: [{ u: s < 0 ? -1.4 : 0.9, ...door }],
    })
  m.deck({ ...inner, y0: -3, y1: 3, z: 0.06, t: 0.3 })
  m.flight({ x: -3.88, y: 2, turn: 3, run: 3.5, wide: 1.1, z0: 0.06, z1: 3.2 })
  m.deck({ ...inner, z: 3.2, skin: 'plank', holes: [{ x0: -4.45, x1: -3.32, y0: -1.5, y1: 0.95 }] })
  m.rail([-3.3, -1.5], [-3.3, 0.95], 3.2)
  m.flight({ x: 3.88, y: -2, turn: 1, run: 3.4, wide: 1.1, z0: 3.2, z1: 6, wood: true })
  m.deck({
    x0: -5,
    x1: 5,
    y0: -3,
    y1: 3,
    z: 6,
    t: 0.16,
    holes: [{ x0: 3.32, x1: 4.45, y0: -1.2, y1: 1.4 }],
  })
  m.rail([3.3, -1.2], [3.3, 1.4], 6)
  m.rail([4.45, -1.2], [3.3, -1.2], 6)
  // 正面を挟む円い張り出し。東は屋上と同じ高さ、西は高い塔になる。
  for (const [x, seed] of [
    [-3.55, 41],
    [3.55, 44],
  ] as const)
    m.drum(x, 3.3, 1.75, {
      z1: 5.84,
      t: 1.7,
      batter: [2.4, 0.14],
      bone: (z) => (z < 2 ? 0.1 : 0.5),
      seed,
      rain: 1,
      clip: front,
      ghost: true,
      holes: [
        { u: (x < 0 ? 80 : 100) * D, z: 2.2, ...slit, deep: -0.5 },
        { u: (x < 0 ? 110 : 70) * D, z: 4.3, ...slit, deep: -0.5 },
      ],
    })
  for (const x of [-3.55, 3.55])
    m.block(x, 3.7, 3.2, 1.6, -0.6, 5.84).block(x, 4.2, 1.9, 1.9, -0.6, 5.84)
  m.drum(-3.55, 3.3, 1.75, {
    z0: 5.84,
    z1: 8.7,
    t: 0.4,
    bone: () => 0.92,
    seed: 41,
    rain: 1,
    holes: [
      { u: 90 * D, z: 7, ...slit },
      { u: 170 * D, z: 7, ...slit },
      { u: -10 * D, z: 7, ...slit },
      { u: -90 * D, z: 6, w: 0.95, h: 1.9, top: 'arch' },
    ],
  })
  m.deck({ x0: -5.2, x1: -1.9, y0: 1.6, y1: 5, z: 6, t: 0.2, round: 1.6 })
  m.spire(-3.55, 3.3, 8.6, 2.15, 3.9)
  m.deck({ x0: 1.8, x1: 5.3, y0: 1.5, y1: 5.1, z: 6, t: 0.16, round: 1.72 })
  for (let i = 0; i < 4; i++) {
    const a = (12 + i * 39) * D,
      b = a + 39 * D,
      r = 1.8
    m.merlons(
      [3.55 + Math.cos(b) * r, 3.3 + Math.sin(b) * r],
      [3.55 + Math.cos(a) * r, 3.3 + Math.sin(a) * r],
      6,
      {
        corbel: true,
        pitch: 9,
        seed: 50 + i,
        gone: i === 2 ? 1 : 0,
      },
    )
  }
  m.merlons([-1.75, 2.95], [1.7, 2.95], 6, { corbel: true, seed: 52 })
  m.merlons([5, -2.95], [-5, -2.95], 6, { corbel: true, seed: 53, gone: 0.2 })
  for (const s of [-1, 1])
    m.merlons(s < 0 ? [-5, -3] : [5, -1.35], s < 0 ? [-5, -1.35] : [5, -3], 6, {
      corbel: true,
      pitch: 1.6,
      seed: 57 + s,
    })
  // 門に被さる顎の骨。二本の牙が門の上で噛み合う。
  for (const s of [-1, 1])
    m.bone(
      [
        [s * 1.95, 3.75, -0.6],
        [s * 1.98, 3.8, 1.3],
        [s * 1.75, 3.8, 2.7],
        [s * 1.05, 3.7, 3.6],
        [s * -0.12, 3.5 + s * 0.12, 4],
      ],
      0.34,
      0.12,
      { seed: 3 + s },
    ).block(s * 1.98, 3.75, 0.6, 0.6, -0.6, 2.4)
  for (let i = -3; i <= 3; i++)
    m.bone(
      [
        [i * 0.36, 3.45, 3.85 - Math.abs(i) * 0.2],
        [i * 0.33, 3.5, 3.2 - Math.abs(i) * 0.16],
      ],
      0.12,
      0.03,
      { seed: i },
    )
  m.room('門の通路', { x0: -1.5, x1: 1.5, y0: -2.4, y1: 2.4 }, 0.06, 2.96, false)
  m.room('門番の部屋', { x0: -4.4, x1: -1.9, y0: -2.4, y1: 2.4 }, 0.06, 2.96)
  m.room('松明の置き場', { x0: 1.9, x1: 4.4, y0: -2.4, y1: 2.4 }, 0.06, 2.96)
  m.room('巻き上げ機の間', { x0: -4.4, x1: 4.4, y0: -2.4, y1: 2.4 }, 3.2, 2.62)
  return m.part({ moss: 0.32, ivy: 0.08 })
}

// 本丸は A を中央に、B を東 (+10 m)、C を西 (-10 m) に、同じ向きで並べる。
// A の x=±5 の壁を B と C が共有する。1階の戸は y=1.5、2階 (z=3.2) の戸は y=-1.5。
const second = 3.2
export function keepHall(): Part {
  const m = new Mason(61)
  const at: Rect = { x0: -5, x1: 5, y0: -5.5, y1: 5.5 }
  const wall = {
    z1: 6.24,
    t: 0.6,
    bone: (z: number) => (z < 1.6 ? 0.1 : z > 5 ? 0.85 : 0.4),
    rain: 1,
  }
  const across = [
    { u: 1.5, ...door },
    { u: -1.5, ...door, z: second },
  ]
  m.shell(at, wall, {
    front: [
      { u: 0, z: 0, w: 2.4, h: 2.6, gap: 'gate' },
      { u: -3, z: 3.5, ...lancet },
      { u: 3, z: 3.5, ...lancet },
      { u: -3.1, z: 1.1, w: 0.7, h: 1.2, top: 'arch', fit: 'bars' },
    ],
    back: [
      { u: -2.6, z: 3.9, ...lancet },
      { u: 0, z: 3.9, ...lancet, h: 2.3 },
      { u: 2.6, z: 3.9, ...lancet },
    ],
    left: across,
    right: across,
  })
  const inner = { x0: -4.45, x1: 4.45, y0: -4.95, y1: 4.95 }
  m.deck({ ...inner, z: 0.06, t: 0.3 })
  // 2階の回廊。左右と奥の三方を巡り、中央の石段で下りる。
  m.deck({ ...inner, z: second, t: 0.24, holes: [{ x0: -2.8, x1: 2.8, y0: -3.3, y1: 4.95 }] })
  m.flight({ x: 0, y: 0.9, turn: 3, run: 4.2, wide: 2.2, z0: 0.06, z1: second })
  m.rail([-2.8, 4.9], [-2.8, -3.3], second)
  m.rail([2.8, 4.9], [2.8, -3.3], second)
  m.rail([-2.8, -3.28], [-1.15, -3.28], second)
  m.rail([1.15, -3.28], [2.8, -3.28], second)
  // 回廊と屋根を支える肋骨。床から立ち上がり、棟の下で合わさる。
  for (const [i, y] of [-2.9, -0.2, 2.5].entries())
    for (const s of [-1, 1]) {
      const p: P[] = [
        [s * 2.9, y, 0],
        [s * 3.05, y, 2],
        [s * 3.1, y + 0.05, 4.2],
        [s * 2.7, y, 6.6],
        [s * 1.6, y - 0.05, 8.6],
        [s * 0.1, y, 9.7],
      ]
      m.bone(p, 0.3, 0.2, { seed: i * 3 + s }).block(s * 2.97, y, 0.52, 0.52, 0, 6, { look: false })
      m.add([s * 2.9 - 0.5, y - 0.5, 0], [s * 2.9 + 0.5, y + 0.5, 0.5], (x, q, z) => {
        const d = box(x - s * 2.9, q - y, z - 0.2, 0.42, 0.42, 0.2)
        ashlar(d, x + q, z + 0.05, { seed: 4, bone: () => 0, tall: 0.5, wide: 0.9 })
      })
    }
  m.roof({ ...at, z: 6.45, pitch: 0.74, axis: 'y', sag: 0.3, gable: { bone: () => 0.8 } })
  // 棟に載せた煙出しの小塔。
  m.drum(0, -1.6, 0.72, {
    z0: 9.6,
    z1: 11.6,
    t: 0.2,
    bone: () => 1,
    tall: 0.36,
    wide: 0.56,
    seed: 63,
    ghost: true,
    holes: [45, 135, 225, 315].map((a) => ({
      u: a * D,
      z: 10.7,
      w: 0.4,
      h: 0.75,
      top: 'arch' as const,
    })),
  })
  m.spire(0, -1.6, 11.5, 1, 2.1)
  // 破風の丸窓と、棟の端に掲げた頭蓋。
  m.add([-1.2, 5, 7], [1.2, 5.8, 9.4], (x, y, z) => {
    const l = Math.hypot(x, z - 8.1),
      a = Math.atan2(z - 8.1, x)
    lay(
      Math.max(Math.abs(l - 0.98) - 0.17, Math.abs(y - 5.45) - 0.16),
      stuff.dressed,
      a,
      0,
      Math.abs(((a * 8) / Math.PI) % 1) < 0.12 ? -1 : 0.6,
    )
    lay(Math.max(l - 0.86, Math.abs(y - 5.42) - 0.12), stuff.lead, x + 0.1, z)
    for (let i = 0; i < 3; i++) {
      const c = Math.cos((i * Math.PI) / 3),
        s = Math.sin((i * Math.PI) / 3)
      lay(
        Math.max(Math.abs(x * s - (z - 8.1) * c) - 0.06, l - 0.9, Math.abs(y - 5.5) - 0.1),
        stuff.bone,
        0,
        1,
      )
    }
  })
  skull(m, 0, 5.75, 10.65, 0.62)
  m.bone(
    [
      [-5.35, 5.3, -0.6],
      [-5.3, 5.5, 2.6],
      [-5, 5.65, 5.4],
    ],
    0.5,
    0.24,
    { seed: 5 },
  )
  m.bone(
    [
      [5.4, 5.4, -0.6],
      [5.25, 5.5, 2.2],
      [5, 5.6, 5.9],
    ],
    0.46,
    0.22,
    { seed: 8 },
  )
  m.room('大広間', inner, 0.06, 3.14)
  m.room('2階の回廊', inner, second, 3.2)
  return m.part({ moss: 0.32, ivy: 0.07 })
}
// 額に角の付け根がある獣の頭蓋。+y を向く。
export const skull = (m: Mason, x: number, y: number, z: number, r: number) =>
  m.add(
    [x - r * 1.6, y - r * 1.5, z - r * 1.6],
    [x + r * 1.6, y + r * 2, z + r * 1.4],
    (px, py, pz) => {
      const u = (px - x) / r,
        v = (py - y) / r,
        w = (pz - z) / r,
        a = Math.abs(u)
      let d = egg(u, v, w - 0.15, 0.95, 1.05, 0.9)
      d = Math.min(d, egg(u, v - 0.95, w + 0.45, 0.55, 0.75, 0.42))
      d = Math.max(
        d,
        -egg(a - 0.42, v - 0.95, w - 0.12, 0.28, 0.4, 0.3),
        -egg(a - 0.13, v - 1.6, w + 0.38, 0.09, 0.25, 0.16),
      )
      lay(d * r, stuff.bone, w, 1)
      const horn = Math.hypot(a - 1.05 - w * 0.25, v + 0.1, 0) - 0.2 + Math.max(0, w - 0.2) * 0.14
      lay(Math.max(horn, 0.25 - w, w - 1.3) * r, stuff.tint, tone.bone, 0.36, 0)
      lay(egg(a - 0.42, v - 0.7, w - 0.12, 0.2, 0.3, 0.2) * r, stuff.dark)
    },
  )

export function keepLord(): Part {
  const m = new Mason(67)
  const at: Rect = { x0: -5, x1: 5, y0: -4.5, y1: 4.5 }
  m.shell(
    at,
    {
      z1: 6.14,
      t: 0.6,
      batter: [1.4, 0.12],
      bone: (z) => (z < 1.6 ? 0.1 : z > 3 ? 0.7 : 0.35),
      rain: 1,
    },
    {
      left: false,
      front: [
        { u: 1.4, ...door },
        { u: -1.4, z: 1, w: 0.9, h: 1.1, gap: 'window' },
        { u: -2.9, z: 4, w: 0.8, h: 1.6, top: 'arch', fit: 'dim' },
        { u: 3.6, z: 1.3, w: 0.6, h: 0.9, fit: 'bars' },
      ],
      back: [
        { u: 1.6, z: 1.1, ...slit },
        { u: -0.6, z: 1.1, ...slit },
        { u: 0.2, z: 4.1, w: 0.9, h: 1.2, gap: 'window' },
        { u: -3.4, z: 4, w: 0.8, h: 1.6, top: 'arch', fit: 'dim' },
      ],
      right: [
        { u: -2.6, z: 1.1, ...slit },
        { u: -2.4, z: 4, w: 0.9, h: 1.3, gap: 'window' },
      ],
    },
  )
  const x0 = -5,
    x1 = 4.45,
    y0 = -3.95,
    y1 = 3.95
  m.deck({ x0, x1, y0, y1, z: 0.06, t: 0.3 })
  m.wall({
    a: [-3.2, y0],
    b: [-3.2, y1],
    z1: 3.05,
    t: 0.24,
    bone: () => 0.15,
    holes: [
      { u: 2.3, ...door, with: 'inner' },
      { u: -2, ...door, with: 'inner' },
    ],
  })
  m.wall({
    a: [-3.2, 0.2],
    b: [x1, 0.2],
    z1: 3.05,
    t: 0.24,
    bone: () => 0.15,
    seed: 70,
    holes: [{ u: 2.2, ...door, with: 'inner' }],
  })
  m.deck({ x0, x1, y0, y1, z: second, skin: 'plank' })
  m.wall({
    a: [-1.7, y0],
    b: [-1.7, y1],
    z0: second,
    z1: 6.2,
    t: 0.2,
    skin: 'plaster',
    holes: [{ u: -1.4, ...door, z: second, with: 'inner' }],
  })
  hearth(m, 4.45, 2.1, 0.06, 9.8)
  // 2階の壁から張り出した窓の部屋。骨の持ち送りで受ける。
  m.wall({
    a: [0.3, 5.05],
    b: [2.7, 5.05],
    z0: 3,
    z1: 5.6,
    t: 0.24,
    bone: () => 1,
    tall: 0.4,
    wide: 0.6,
    holes: [
      { u: -0.55, z: 3.9, w: 0.62, h: 1.3, top: 'arch', fit: 'lead' },
      { u: 0.55, z: 3.9, w: 0.62, h: 1.3, top: 'arch', fit: 'lead' },
    ],
  })
  for (const s of [0.4, 2.6])
    m.wall({ a: [s, 4.5], b: [s, 5.1], z0: 3, z1: 5.6, t: 0.22, bone: () => 1, ghost: true })
  m.deck({ x0: 0.3, x1: 2.7, y0: 4.4, y1: 5.1, z: 3.1, t: 0.2, skin: 'bone', ghost: true })
  m.roof({
    x0: 0.3,
    x1: 2.7,
    y0: 3.9,
    y1: 5.1,
    z: 5.6,
    pitch: 0.75,
    axis: 'y',
    gable: { bone: () => 1 },
    over: 0.2,
    sag: 0.02,
  })
  for (const x of [0.6, 2.4])
    m.bone(
      [
        [x, 4.45, 1.9],
        [x, 4.75, 2.4],
        [x, 5, 2.95],
      ],
      0.2,
      0.13,
      { knob: 0.17 },
    )
  m.ruin.push([-1.4, -5.6, 8.1, 1.5])
  m.roof({
    x0: -5,
    x1: 5,
    y0: -4.5,
    y1: 4.5,
    z: 6.35,
    pitch: 0.63,
    sag: 0.35,
    gable: { bone: () => 0.75 },
  })
  m.room('渡り廊下', { x0: -5, x1: -3.32, y0, y1 }, 0.06, 3)
  m.room('厨房', { x0: -3.08, x1, y0: 0.32, y1 }, 0.06, 3)
  m.room('武器庫', { x0: -3.08, x1, y0, y1: 0.08 }, 0.06, 3)
  m.room('控えの間', { x0: -5, x1: -1.8, y0, y1 }, second, 3)
  m.room('城主の部屋', { x0: -1.6, x1, y0, y1 }, second, 3)
  return m.part({ moss: 0.36, ivy: 0.1 })
}
// 東の壁に付く炉と煙突。x は壁の内側の面。
export function hearth(m: Mason, x: number, y: number, z0: number, top: number, s: 1 | -1 = 1) {
  const cx = x - s * 0.42
  m.add([cx - 1, y - 1.3, z0], [cx + 1, y + 1.3, top + 0.4], (px, py, z) => {
    const u = (px - cx) * s,
      v = py - y,
      h = z - z0
    const slim = Math.min(1, Math.max(0, h - 1.6)) * 0.5
    const d = Math.max(
      box(u - slim * 0.3, v, h - (top - z0) / 2, 0.44 - slim * 0.25, 0.95 - slim, (top - z0) / 2),
      -box(u + 0.3, v, h - 0.55, 0.6, 0.55, 0.62),
    )
    ashlar(d, Math.abs(v) > 0.9 - slim ? u : v, z, {
      seed: 6,
      bone: () => 0.1,
      tall: 0.3,
      wide: 0.55,
    })
    lay(box(u + 0.08, v, h - 1.34, 0.5, 1.12, 0.09), stuff.bone, v, 1)
    for (const k of [-0.85, 0.85])
      lay(egg(u + 0.4, v - k, h - 0.7, 0.16, 0.16, 0.62), stuff.bone, h, 1)
    lay(box(u + 0.1, v, h - 0.03, 0.7, 1.05, 0.06), stuff.tint, tone.stone, 0.36, 0)
    lay(
      Math.max(box(u, v, z - top, 0.5, 0.62, 0.1), -box(u, v, z - top, 0.2, 0.3, 0.6)),
      stuff.dressed,
      v,
      z,
      0.6,
    )
  })
  m.block(cx, y, 0.9, 1.9, z0, top, { look: false })
  m.nooks.push({ x: cx, y, z: z0, turn: s > 0 ? Math.PI : 0, room: 'hearth', use: 'hearth' })
}

export function keepOld(): Part {
  const m = new Mason(73),
    roof = 6.4
  const at: Rect = { x0: -5, x1: 5, y0: -4, y1: 4 }
  m.ruin.push([-5.2, -4.4, 7.4, 2.1])
  m.shell(
    at,
    { z1: roof - 0.16, t: 0.6, batter: [2, 0.16], bone: (z) => (z < 3 ? 0.08 : 0.42), rain: 1 },
    {
      right: false,
      front: [
        { u: 2.8, z: 1.2, w: 0.7, h: 1, fit: 'bars' },
        { u: -1, z: 1.2, ...slit },
        { u: -1.2, z: 4, w: 0.9, h: 1.2, gap: 'window' },
      ],
      back: [
        { u: 3, z: 4, w: 0.8, h: 1.5, top: 'arch', fit: 'dim' },
        { u: 0.6, z: 4, ...slit },
        { u: 2.4, z: 1.2, ...slit },
      ],
      left: [
        { u: -0.2, ...door },
        { u: 1.8, z: 4, ...slit },
      ],
    },
  )
  const x0 = -4.45,
    x1 = 5,
    y0 = -3.45,
    y1 = 3.45
  m.deck({ x0, x1, y0, y1, z: 0.06, t: 0.3 })
  m.wall({
    a: [0.7, y0],
    b: [0.7, y1],
    z1: 3.05,
    t: 0.3,
    bone: () => 0.12,
    holes: [{ u: 1.5, ...door, with: 'inner' }],
  })
  m.flight({ x: 0.1, y: -2.88, turn: 2, run: 3.5, wide: 1.1, z0: 0.06, z1: second })
  m.deck({
    x0,
    x1,
    y0,
    y1,
    z: second,
    skin: 'plank',
    holes: [{ x0: -3.4, x1: -0.9, y0, y1: -2.32 }],
  })
  m.rail([-3.4, -2.3], [-0.9, -2.3], second)
  m.rail([-0.88, -2.3], [-0.88, y0], second)
  m.flight({ x: 4, y: 2.88, turn: 2, run: 3.7, wide: 1.1, z0: second, z1: roof, wood: true })
  m.deck({
    x0: -5,
    x1: 5,
    y0: -4,
    y1: 4,
    z: roof,
    t: 0.16,
    holes: [{ x0: 0.3, x1: 2.7, y0: 2.32, y1 }],
  })
  m.rail([0.3, 2.3], [2.7, 2.3], roof)
  m.rail([2.72, 2.3], [2.72, 3.45], roof)
  m.merlons([-3, 4], [5, 4], roof, { corbel: true })
  m.merlons([4.9, -4], [-5, -4], roof, { corbel: true, seed: 75 })
  m.merlons([-5, -4], [-5, 2.6], roof, { corbel: true, seed: 76, gone: 0.3 })
  // 角の細い塔。
  m.drum(-4.5, 3.6, 1.35, {
    z0: 3.6,
    z1: 9.3,
    t: 0.3,
    bone: () => 0.85,
    tall: 0.4,
    wide: 0.66,
    seed: 77,
    clip: (x, y, z) =>
      z < roof ? Math.max(-4.7 - x, y - 3.7) * -1 * (x > -4.7 && y < 3.7 ? 1 : -1) : -1,
    holes: [
      { u: 120 * D, z: 7.4, ...slit },
      { u: 200 * D, z: 7.4, ...slit },
      { u: 40 * D, z: 7.4, ...slit },
      { u: -45 * D, z: roof, w: 0.95, h: 1.9, top: 'arch' },
    ],
  })
  m.deck({ x0: -5.7, x1: -3.3, y0: 2.4, y1: 4.8, z: roof, t: 0.2, round: 1.2 })
  m.spire(-4.5, 3.6, 9.2, 1.75, 3.2)
  // 床の落とし戸の枠。
  m.add([-3.2, 1.1, 0], [-1.8, 2.5, 0.3], (x, y, z) => {
    const e = Math.max(Math.abs(x + 2.5), Math.abs(y - 1.8))
    lay(Math.max(Math.abs(e - 0.6) - 0.09, z - 0.17, -z), stuff.dressed, x + y, z, 0.4)
    lay(
      Math.max(e - 0.55, z - 0.09, -z),
      stuff.plank,
      y,
      x,
      chance(Math.floor(x / 0.22), 2, 3) * 0.4,
    )
    lay(
      Math.max(e - 0.5, Math.abs(Math.abs(y - 1.8) - 0.32) - 0.05, z - 0.12, -z),
      stuff.iron,
      0,
      0,
      0.6,
    )
  })
  m.gaps.push({ kind: 'hatch', x: -2.5, y: 1.8, z: 0.06, w: 1, h: 1, turn: 0 })
  m.room('地下倉の入口', { x0, x1: 0.55, y0, y1 }, 0.06, 3)
  m.room('会計の部屋', { x0: 0.85, x1, y0, y1 }, 0.06, 3)
  m.room('書庫', { x0, x1, y0, y1 }, second, 3)
  return m.part({ moss: 0.42, ivy: 0.13 })
}
