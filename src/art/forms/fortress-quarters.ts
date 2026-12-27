import { chance, cloud } from '../grain.ts'
import type { Part } from '../part.ts'
import { box, egg, stuff } from '../shapes.ts'
import { vane } from './emblem.ts'
import { hearth, skull } from './fortress-keep.ts'
import { Mason } from './fortress-kit.ts'
import { lay, type Rect } from './fortress-skin.ts'

const door = { w: 1, h: 2.05, z: 0, gap: 'door' as const }
const slit = { w: 0.5, h: 1.2, fit: 'slit' as const }

const bone = (z: number) => (z < 1.2 ? 0.08 : 0.45)

// 兵舎。西は2階建て、東は平屋で屋根の一部が落ちている。
export function garrison(): Part {
  const m = new Mason(83)
  m.ruin.push([4.4, 1.9, 5.3, 1.7])
  const west: Rect = { x0: -5.6, x1: -0.4, y0: -3.1, y1: 3.1 },
    east: Rect = { x0: -0.7, x1: 5.6, y0: -2.7, y1: 2.6 }
  m.shell(
    west,
    { z1: 5.65, t: 0.5, bone, rain: 1 },
    {
      front: [
        { u: -2.9, ...door },
        { u: -1.5, z: 1, w: 0.9, h: 1, gap: 'window' },
        { u: -3, z: 3.9, w: 0.9, h: 1.1, gap: 'window' },
        { u: -4.6, z: 1.2, ...slit },
      ],
      back: [
        { u: -3.6, z: 1, w: 0.8, h: 1, fit: 'board' },
        { u: -2.2, z: 3.9, w: 0.8, h: 1.1, fit: 'dim' },
      ],
      left: [{ u: 1.4, z: 3.9, w: 0.8, h: 1.1, fit: 'dim' }],
      right: [{ u: 0.5, ...door, with: 'inner' }],
    },
  )
  m.shell(
    east,
    { z1: 2.76, t: 0.5, bone, rain: 1, seed: 85 },
    {
      left: false,
      front: [
        { u: 1.2, z: 1, w: 0.9, h: 1, gap: 'window' },
        { u: 3.2, z: 1, w: 0.8, h: 1, fit: 'board' },
      ],
      back: [
        { u: 0.8, z: 1.1, ...slit },
        { u: 2.6, z: 1, w: 0.8, h: 1, gap: 'window' },
        { u: 4.4, z: 1.1, ...slit },
      ],
      right: [{ u: -0.9, ...door }],
    },
  )
  const w = { x0: -5.1, x1: -0.9, y0: -2.6, y1: 2.6 },
    e = { x0: -0.4, x1: 5.1, y0: -2.2, y1: 2.1 }
  m.deck({ ...w, z: 0.06, t: 0.3 })
  m.deck({ ...e, z: 0.06, t: 0.3, skin: 'plank' })
  m.flight({ x: -1.2, y: -2.05, turn: 2, run: 3, wide: 1, z0: 0.06, z1: 3, wood: true })
  m.deck({ ...w, z: 3, skin: 'plank', holes: [{ x0: -4.2, x1: -2, y0: -2.6, y1: -1.53 }] })
  m.rail([-4.2, -1.5], [-2, -1.5], 3)
  m.rail([-1.98, -1.5], [-1.98, -2.6], 3)
  hearth(m, -5.1, 0.6, 0.06, 9.6, -1)
  m.roof({ ...west, z: 5.85, pitch: 0.86, axis: 'y', sag: 0.2, gable: { bone: () => 0.5 } })
  m.roof({
    ...east,
    x0: -0.4,
    z: 2.95,
    pitch: 0.7,
    sag: 0.35,
    seed: 86,
    gable: { bone: () => 0.3 },
  })
  // 入口の庇。
  for (const x of [-3.7, -2.1])
    m.beam([x, 4.2, -0.5], [x, 4.2, 2.35], 0.08).block(x, 4.2, 0.18, 0.18, 0, 2.3)
  m.beam([-3.95, 4.2, 2.4], [-1.85, 4.2, 2.4], 0.09)
  m.add([-4.1, 3, 2.3], [-1.7, 4.6, 3.1], (x, y, z) => {
    const h = z - 2.95 + (y - 3.1) * 0.36
    lay(
      Math.max(Math.abs(h) - 0.05, Math.abs(x + 2.9) - 1.1, y - 4.5, 3.05 - y),
      stuff.plank,
      y,
      x,
      chance(Math.floor(x / 0.25), 1, 7),
    )
  })
  m.room('兵の食堂', w, 0.06, 2.9)
  m.room('兵の寝部屋', e, 0.06, 2.9)
  m.room('隊長の部屋', w, 3, 2.85)
  return m.part({ moss: 0.44, ivy: 0.12 })
}

// 骨の礼拝堂。肋骨を屋根の骨組みに使い、西の屋根が抜けている。
export function boneChapel(): Part {
  const m = new Mason(97)
  m.ruin.push([-3.6, -0.4, 6.6, 1.9])
  const at: Rect = { x0: -3.4, x1: 3.4, y0: -5.2, y1: 5.2 }
  const pane = { w: 0.7, h: 2.3, z: 1.6, top: 'arch' as const, fit: 'lead' as const }
  m.shell(
    at,
    { z1: 4.55, t: 0.55, bone: () => 0.86, tall: 0.46, wide: 0.92, rain: 1 },
    {
      front: [{ u: 0, z: 0, w: 1.6, h: 2.6, gap: 'gate' }],
      back: [{ u: 0, z: 1.7, w: 1.1, h: 2.6, top: 'arch', fit: 'lead' }],
      left: [
        { u: 2.9, ...pane },
        { u: 0.3, ...pane },
        { u: -2.3, ...pane },
      ],
      right: [
        { u: 2.9, ...pane },
        { u: 0.3, ...pane },
        { u: -2.7, ...door },
      ],
    },
  )
  const inner = { x0: -2.87, x1: 2.87, y0: -4.67, y1: 4.67 }
  m.deck({ ...inner, y1: 5.2, z: 0.06, t: 0.3, skin: 'bone' })
  m.deck({ x0: -2.87, x1: 2.87, y0: -4.67, y1: -2.6, z: 0.3, t: 0.3, skin: 'flag' })
  m.roof({ ...at, z: 4.75, pitch: 1.02, axis: 'y', sag: 0.2, gable: { bone: () => 0.95 } })
  for (const [i, y] of [-3.4, -1.7, 1, 2.1, 4].entries())
    for (const s of [-1, 1])
      m.bone(
        [
          [s * 2.72, y, 0],
          [s * 2.8, y, 2.4],
          [s * 2.62, y, 4.6],
          [s * 1.9, y, 6.6],
          [s * 0.9, y, 8.4],
          [s * -0.05, y, 9.6],
        ],
        0.2,
        0.13,
        { seed: i + s },
      ).block(s * 2.75, y, 0.32, 0.36, 0, 4.6, { look: false })
  // 外から壁を押さえる肋骨。
  for (const s of [-1, 1])
    for (const y of [-3.9, 1.7, 4.4])
      m.bone(
        [
          [s * 4.45, y, -0.6],
          [s * 4.25, y, 1.8],
          [s * 3.75, y, 3.9],
          [s * 3.4, y, 4.7],
        ],
        0.3,
        0.18,
        { seed: y * 3 + s },
      ).block(s * 4.35, y, 0.55, 0.55, -0.6, 2.4)
  // 正面を縁取る二本の牙と、組んだ骨の丸窓。
  for (const s of [-1, 1])
    m.bone(
      [
        [s * 1.45, 5.75, -0.6],
        [s * 1.6, 5.85, 1.5],
        [s * 1.4, 5.8, 3.1],
        [s * 0.7, 5.65, 4.3],
        [s * 0.02, 5.6, 4.9],
      ],
      0.3,
      0.14,
      { seed: 9 + s },
    ).block(s * 1.55, 5.75, 0.5, 0.5, -0.6, 2.5)
  m.add([-1, 4.9, 5.4], [1, 5.6, 7.2], (x, y, z) => {
    const l = Math.hypot(x, z - 6.3)
    lay(Math.max(Math.abs(l - 0.72) - 0.13, Math.abs(y - 5.2) - 0.16), stuff.bone, x, 1)
    lay(Math.max(l - 0.64, Math.abs(y - 5.14) - 0.12), stuff.lead, x + 0.1, z)
  })
  skulls(m, 5.2, 3.35)
  skull(m, 0, 5.4, 10.35, 0.5)
  m.add([-0.5, 4.9, 10.4], [0.5, 5.6, 13], (x, y, z) => vane(x, y - 5.25, z - 10.7, 0.34, 8))
  // 東の香部屋。
  const side: Rect = { x0: 3.2, x1: 6, y0: -4.6, y1: -0.9 }
  m.shell(
    side,
    { z1: 2.52, t: 0.4, bone: () => 0.35, seed: 101 },
    {
      left: false,
      front: [{ u: 4.8, ...door }],
      right: [{ u: -2.8, z: 1.1, w: 0.6, h: 1, fit: 'bars' }],
    },
  )
  m.deck({ x0: 3.2, x1: 5.65, y0: -4.25, y1: -1.25, z: 0.06, t: 0.3 })
  m.roof({
    x0: 3.4,
    x1: 6,
    y0: -4.6,
    y1: -0.9,
    z: 2.72,
    pitch: 0.62,
    sag: 0.12,
    seed: 102,
    gable: { bone: () => 0.3 },
  })
  m.room('礼拝堂', inner, 0.06, 4.7)
  m.room('香部屋', { x0: 3.42, x1: 5.6, y0: -4.2, y1: -1.3 }, 0.06, 2.66)
  return m.part({ moss: 0.34, ivy: 0.08 })
}
// 正面の壁に一列に埋めた頭蓋。
const skulls = (m: Mason, y: number, z: number) =>
  m.add([-3.4, y - 0.1, z - 0.3], [3.4, y + 0.3, z + 0.3], (px, py, pz) => {
    const n = Math.floor(px / 0.36),
      u = px - (n + 0.5) * 0.36,
      a = Math.abs(u)
    if (Math.abs(px) < 1.5 || chance(n, 3, 5) < 0.12 || Math.abs(px) > 3.2) return
    const w = pz - z + (chance(n, 1, 2) - 0.5) * 0.05
    const d = Math.min(
      egg(u, py - y, w, 0.15, 0.17, 0.17),
      box(u, py - y - 0.08, w + 0.17, 0.08, 0.07, 0.05),
    )
    const eye = Math.hypot(a - 0.065, w + 0.02)
    lay(d, eye < 0.045 && py > y ? stuff.dark : stuff.bone, w, 1)
  })

// 城の馬屋。+y の側が開いている。
export function fortStable(): Part {
  const m = new Mason(107)
  const at: Rect = { x0: -5, x1: 5, y0: -2.6, y1: 2.6 }
  m.shell(
    at,
    { z1: 2.58, t: 0.5, bone: () => 0.3, rain: 1 },
    {
      front: false,
      back: [
        { u: -3.4, z: 1.5, w: 0.8, h: 0.7, fit: 'bars' },
        { u: -0.6, z: 1.5, w: 0.8, h: 0.7, fit: 'bars' },
        { u: 3, z: 1.4, w: 0.8, h: 0.9, gap: 'window' },
      ],
    },
  )
  m.wall({
    a: [1.9, 2.4],
    b: [5, 2.4],
    z1: 2.58,
    t: 0.4,
    bone: () => 0.3,
    holes: [{ u: -0.3, ...door }],
  })
  m.wall({ a: [1.9, -2.1], b: [1.9, 2.4], z1: 2.8, t: 0.2, skin: 'plank', seed: 109 })
  m.add([-4.6, -2.2, -0.2], [1.9, 2.6, 0.1], (x, y, z) =>
    lay(
      z -
        0.02 -
        cloud(x * 1.4, y * 1.4, 3) * 0.05 +
        Math.max(0, box(x + 1.35, y - 0.2, 0, 3.2, 2.3, 9)),
      cloud(x * 0.9, y * 0.9, 8) > 0.5 ? stuff.thatch : stuff.earth,
      x,
      y,
      0.7,
    ),
  )
  m.floor({ x: -1.3, y: 0.1, w: 6.4, d: 5, z: 0.05, stuff: 'thatch' })
  m.deck({ x0: 2, x1: 4.55, y0: -2.15, y1: 2.25, z: 0.06, t: 0.2, skin: 'plank' })
  // 仕切りと柱。柱の一本は折れ、骨で継いである。
  for (const [i, x] of [-2.4, -0.2].entries()) {
    m.wall({ a: [x, -2.1], b: [x, 0.4], z0: 0, z1: 1.35, t: 0.12, skin: 'plank', seed: 110 + i })
    m.beam([x, 0.4, -0.4], [x, 0.4, 1.7], 0.09)
  }
  for (const x of [-4.75, -2.4, -0.2])
    m.beam([x, 2.4, -0.5], [x, 2.4, 2.75], 0.12).block(x, 2.4, 0.26, 0.26, 0, 2.7)
  m.bone(
    [
      [-0.2, 2.55, 0.2],
      [-0.12, 2.6, 1.3],
      [-0.2, 2.55, 2.4],
    ],
    0.11,
    0.09,
    { knob: 0.17 },
  )
  m.beam([-5, 2.4, 2.72], [2, 2.4, 2.72], 0.13)
  m.ruin.push([-4.7, 0.6, 5.2, 1.3])
  m.roof({ ...at, z: 2.78, pitch: 0.58, sag: 0.45, over: 0.6, gable: { bone: () => 0.2 } })
  m.room('馬屋', { x0: -4.5, x1: 1.8, y0: -2.1, y1: 2.5 }, 0.05, 2.7)
  m.room('飼い葉置き場', { x0: 2, x1: 4.5, y0: -2.1, y1: 2.2 }, 0.06, 2.7)
  return m.part({ moss: 0.5, ivy: 0.12 })
}
