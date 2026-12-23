import type { Game, Pos, Prop } from '../game/model'
import { solid, stubs, wing } from '../world/depths'
import { figure } from './figures'
import { mat, noise } from './palette'
import { type Paint, beam, dark, iron, oak, tau, tone, wood } from './paint'
import { fire } from './weather'

const copper = 0x4d6a5c,
  wax = 0xa8986f,
  linen = 0x8d8573,
  soot = 0x1c1917
// 地域ごとの床と壁。坑道は掘り跡、貯炭庫と地下倉は木組み、他は切石で組む。
const looks: Record<string, { floor: number; joint: number; wall: number; frame?: number }> = {
  A: { floor: 0x4b4138, joint: 0x2a231e, wall: 0x50463c, frame: beam },
  B: { floor: 0x565652, joint: 0x2e2f2d, wall: 0x5a5a55 },
  C: { floor: 0x4d443c, joint: 0x2b2520, wall: 0x54483f },
  D: { floor: 0x67635a, joint: 0x36332d, wall: 0x6c675c },
  E: { floor: 0x574836, joint: 0x2d241b, wall: 0x5d5344, frame: beam },
  F: { floor: 0x4a5450, joint: 0x26302d, wall: 0x515b56 },
}
const tall = 2.7

export const deep = (b: Prop) => b.floor < 0 && b.id.startsWith('under-')

export function depths(
  bg: Paint,
  p: Paint,
  g: Game,
  origin: Pos,
  visible: Prop[],
  rebuild: boolean,
) {
  const mark = visible.find(deep)
  if (!mark) return
  const area = mark.id.split('-')[1]!
  const plan = wing(area)
  if (rebuild) shell(bg, area, plan, origin)
  for (const stub of stubs(area)) {
    if (Math.abs(stub.x - origin.x) + Math.abs(stub.y - origin.y) > 26) continue
    if (rebuild) candles(bg, stub.x, stub.y)
    const flame = Math.floor(p.seconds * 9)
    p.lamp(stub.x, stub.y, 0.32, 0.5 + noise(flame, stub.x) * 0.06, false, undefined, 4.6)
    const w = Math.max(0.15, 5 / p.k)
    ;(p.air ?? p).flame(stub.x + 0.04, stub.y, 0.27, w, w * 1.3, mat.wick, flame % 12)
  }
  for (const b of visible) {
    if (!deep(b) || !b.hp) continue
    if (b.name === '遺体') lying(p, g, b)
    else if (rebuild && (b.kind === 'sign' || (b.kind === 'stone' && b.name !== '石壁')))
      piece(bg, b, area)
    if (b.name === '地下の炉') hearth(p, b)
  }
}

function shell(p: Paint, area: string, plan: ReturnType<typeof wing>, origin: Pos) {
  const { x, y, rows } = plan
  const look = looks[area]!
  const sx = Math.sign(p.sin),
    sy = Math.sign(p.cos)
  const reach = 520 / p.k + 6
  for (let j = 0; j < rows.length; j++)
    for (let i = 0; i < rows[0]!.length; i++) {
      const u = x + i + 0.5,
        v = y + j + 0.5
      if (Math.hypot(u - origin.x, v - origin.y) > reach) continue
      const r = noise(u, v)
      if (!solid(rows, i, j)) {
        ground(p, area, u, v, r, look)
        continue
      }
      let edge = false
      for (let b = -1; b <= 1; b++)
        for (let a = -1; a <= 1; a++) edge ||= !solid(rows, i + a, j + b)
      if (!edge) continue
      // 奥に床がある壁は、床が見える高さまで切る。
      let low = false
      for (const n of [1, 2])
        low ||=
          !solid(rows, i - sx * n, j) ||
          !solid(rows, i, j - sy * n) ||
          !solid(rows, i - sx * n, j - sy * n)
      wall(p, area, u, v, r, low, look, {
        x: !solid(rows, i + sx, j) ? sx : 0,
        y: !solid(rows, i, j + sy) ? sy : 0,
      })
    }
}

type Look = (typeof looks)[string]
function ground(p: Paint, area: string, x: number, y: number, r: number, look: Look) {
  p.ground(x, y, -0.05, 1.04, 1.04, look.joint, mat.stone)
  const rough = area === 'A' || area === 'C'
  if (rough) p.ground(x, y, -0.03, 1.02, 1.02, tone(look.floor, 0.78 + r * 0.34), mat.plaster)
  else if (area === 'E')
    for (const s of [-0.25, 0.25])
      p.ground(
        x,
        y + s,
        -0.03,
        1.02,
        0.47,
        tone(look.floor, 0.74 + noise(x + s, y) * 0.4),
        mat.wood,
      )
  else
    p.ground(
      x + (r - 0.5) * 0.03,
      y,
      -0.03,
      0.95,
      0.95,
      tone(look.floor, 0.72 + r * 0.4),
      mat.stone,
    )
  // 引きずった跡、湿り、灰。升ごとに違う形で重ねる。
  if (r > 0.72) p.ground(x, y, -0.018, 1.7, 1.2, look.joint, mat.leaf, r * tau)
  if (area === 'D' && noise(y, x) > 0.86)
    p.ground(x, y, -0.012, 1.2, 0.8, 0x33201b, mat.blood, r * 9)
  if (area === 'F' && noise(y, x) > 0.7) p.ground(x, y, -0.012, 1.5, 1.1, 0x1c2a2a, mat.leaf, r * 7)
  if (area === 'C' && noise(y, x) > 0.8)
    for (let k = 0; k < 3; k++)
      p.box(
        x + noise(k, x) - 0.5,
        y + noise(y, k) - 0.5,
        -0.03,
        0.16 + noise(k, y) * 0.2,
        0.18,
        0.12,
        tone(look.wall, 0.7),
        mat.stone,
      )
}

function wall(
  p: Paint,
  area: string,
  x: number,
  y: number,
  r: number,
  low: boolean,
  look: Look,
  open: { x: number; y: number },
) {
  const rough = area === 'C' || area === 'A'
  const top = low ? 0.42 + r * 0.12 : tall + (r - 0.5) * (rough ? 0.7 : 0.2)
  const c = tone(look.wall, 0.78 + r * 0.3)
  if (rough) {
    // 掘ったままの岩肌。段ごとに出入りが違う。
    const layers = low ? 1 : 4
    for (let k = 0; k < layers; k++) {
      const q = noise(x + k * 7, y - k)
      p.box(
        x + open.x * (q - 0.6) * 0.18,
        y + open.y * (q - 0.6) * 0.18,
        (top * k) / layers - 0.05,
        1.04,
        1.04,
        top / layers + 0.06,
        tone(c, 0.8 + q * 0.36),
        mat.stone,
      )
    }
  } else p.box(x, y, -0.05, 1, 1, top + 0.05, c, mat.stone)
  p.ground(x, y, top + 0.012, 1.02, 1.02, low ? 0x151311 : soot)
  if (low) return
  const n = Math.round(Math.abs(x) + Math.abs(y))
  for (const side of ['x', 'y'] as const) {
    const s = open[side]
    if (!s) continue
    const place = (
      a: number,
      z: number,
      w: number,
      d: number,
      h: number,
      color: number,
      m = 0,
      out = 0,
    ) => {
      const off = s * (0.5 + d / 2 + out)
      if (side === 'x') p.box(x + off, y + a, z, d, w, h, color, m)
      else p.box(x + a, y + off, z, w, d, h, color, m)
    }
    if (look.frame) {
      if (n % 3 === 0) {
        place(0, 0, 0.22, 0.12, 2.5, look.frame, mat.wood)
        place(0, 2.32, 0.5, 0.16, 0.2, oak, mat.wood)
      }
      place(0, 2.42, 1.02, 0.1, 0.18, look.frame, mat.wood)
      if (area === 'E' && n % 3 === 1) {
        place(0, 0.9, 0.96, 0.1, 0.08, oak, mat.wood)
        for (let k = -1; k <= 1; k++)
          if (noise(x + k, y) > 0.35)
            place(k * 0.29, 0.98, 0.2, 0.08, 0.16 + noise(k, y) * 0.16, tone(linen, 0.6 + r * 0.4))
      }
    } else if (area !== 'C') {
      place(0, 0, 1.01, 0.09, 0.3, tone(c, 0.78), mat.stone)
      if (n % 4 === 0) {
        place(0, 0.25, 0.46, 0.1, 2.05, tone(c, 0.92), mat.stone)
        place(0, 2.22, 0.66, 0.14, 0.2, tone(c, 1.1), mat.stone)
      } else if (area === 'D' && n % 4 === 2) {
        // 壁の釘に、番号を書いた布が掛かっている。
        for (let k = -1; k <= 1; k++) {
          const q = noise(x + k * 3, y + k)
          if (q < 0.25) continue
          place(k * 0.27, 1.5 - q * 0.3, 0.17, 0.02, 0.42 + q * 0.2, tone(linen, 0.62 + q * 0.4))
          place(k * 0.27, 1.62 - q * 0.2, 0.07, 0.03, 0.16, 0x2b211b)
        }
      } else if (area === 'B' && n % 4 === 2) {
        place(0, 1.55, 0.09, 0.06, 0.12, iron)
        for (let k = 0; k < 6; k++)
          place((k % 2) * 0.03, 1.46 - k * 0.11, 0.05, 0.05, 0.09, k % 2 ? iron : 0x4a3a30)
      } else if (area === 'F') {
        place(0, 0.3, 1.01, 0.02, 0.34 + r * 0.16, 0x2b3a36, mat.plaster)
        place(0, 0.68 + r * 0.16, 1.01, 0.03, 0.04, copper)
      }
      if (r > 0.6) place((r - 0.8) * 1.4, 0.4, 0.3, 0.01, 1.1 + r * 0.6, tone(c, 0.55), mat.leaf)
    } else if (r > 0.55) {
      const z = 0.7 + r
      for (let k = -2; k <= 2; k++)
        place(
          k * 0.2,
          z + k * 0.13 + noise(k, x) * 0.14,
          0.2,
          0.06,
          0.12,
          r > 0.8 ? copper : 0x6b5236,
        )
    }
  }
}

function candles(p: Paint, x: number, y: number) {
  p.ground(x, y, 0, 0.72, 0.6, tone(wax, 0.7), mat.leaf, x)
  for (let k = 0; k < 5; k++) {
    const h = 0.05 + noise(k, x + y) * 0.16
    p.box(x + noise(k, y) * 0.5 - 0.22, y + noise(x, k) * 0.4 - 0.2, 0, 0.09, 0.09, h, wax)
  }
  p.box(x + 0.04, y, 0, 0.1, 0.1, 0.27, wax)
}

// 起き上がらない遺体。人物と同じ体を、倒れた姿勢のまま描く。
function lying(p: Paint, g: Game, b: Prop) {
  const seed = noise(b.x, b.y)
  figure(
    p,
    g,
    {
      id: b.id,
      name: b.id === 'under-D-x0' ? '黒衣の遺体' : '歩く死者',
      hp: 0,
      x: b.x,
      y: b.y,
      floor: b.floor,
      home: b,
      angle: seed * tau,
      items: [],
    },
    true,
  )
}

function hearth(p: Paint, b: Prop) {
  // 誰も薪を足していないように見えて、口の奥だけが赤い。
  const pulse = 0.5 + 0.5 * Math.sin(p.seconds * 1.3) * Math.sin(p.seconds * 0.47)
  p.lamp(b.x, b.y + 2.1, 0.9, 1.05 + pulse * 0.22, false, [1, 0.36, 0.13], 9)
  for (const s of [-1.35, 0, 1.35]) fire(p, b.x + s, b.y + 1.28, 0.45, false, b.id + s)
}

function piece(p: Paint, b: Prop, area: string) {
  const { x, y, w, h } = b
  const r = noise(x, y)
  switch (b.name) {
    case '点検水路':
      p.ground(x, y, -0.02, w, h, 0x0d1413)
      p.ground(x, y, -0.005, w - 0.3, h - 0.3, 0x16211f, mat.water)
      for (const s of [-1, 1]) {
        p.box(x, y + s * (h / 2 - 0.09), -0.04, w, 0.2, 0.26, 0x4d5752, mat.stone)
        p.box(x + s * (w / 2 - 0.09), y, -0.04, 0.2, h, 0.24, 0x4d5752, mat.stone)
      }
      return
    case '石柱':
      p.box(x, y, -0.04, w, h, 0.34, 0x4d463d, mat.stone)
      p.box(x, y, 0.3, w * 0.7, h * 0.7, 1.95, 0x554d42, mat.stone)
      p.box(x, y, 2.2, w, h, 0.28, 0x4a4339, mat.stone)
      return
    case '番号の寝台': {
      // 藁の寝床に染みが残り、足元の柱へ番号の布が結ばれている。
      for (const a of [-1, 1])
        for (const c of [-1, 1])
          p.box(
            x + a * (w / 2 - 0.05),
            y + c * (h / 2 - 0.05),
            0,
            0.09,
            0.09,
            c < 0 ? 0.82 : 0.6,
            beam,
          )
      p.box(x, y, 0.26, w, h, 0.1, wood, mat.wood)
      p.box(x, y, 0.36, w * 0.9, h * 0.94, 0.12, tone(0x776b52, 0.75 + r * 0.3), mat.plaster)
      p.ground(x, y + 0.1, 0.485, 0.8, 1.2, 0x3c2a20, mat.leaf, r * 3)
      if (r > 0.45)
        p.box(x + 0.05, y + 0.3, 0.48, w * 0.92, h * 0.5, 0.05, tone(linen, 0.62), mat.plaster)
      p.box(x + w / 2 - 0.05, y + h / 2 - 0.02, 0.36, 0.14, 0.05, 0.26, linen)
      p.box(x + w / 2 - 0.05, y + h / 2 + 0.01, 0.44, 0.05, 0.03, 0.12, dark)
      return
    }
    case '解剖台':
      for (const a of [-1, 1])
        p.box(x + a * w * 0.34, y, -0.02, 0.3, h * 0.7, 0.72, 0x5c574d, mat.stone)
      p.box(x, y, 0.7, w, h, 0.14, 0x716a5e, mat.stone)
      p.ground(x + 0.1, y, 0.845, w * 0.9, h * 0.8, 0x3a1d18, mat.blood, r * 4)
      // 縁の溝から、床の桶へ脂を受ける。
      p.box(x + w / 2 - 0.05, y, 0.79, 0.16, 0.14, 0.05, iron)
      p.box(x + w / 2 + 0.05, y, 0, 0.3, 0.32, 0.36, oak, mat.wood)
      p.box(x + w / 2 + 0.05, y, 0.33, 0.22, 0.24, 0.035, wax)
      for (let k = 0; k < 4; k++)
        p.rod(
          x - 0.7 + k * 0.13,
          y - h * 0.28,
          0.86,
          0.02,
          0.28 + noise(k, x) * 0.12,
          0,
          0.035,
          0x8b8a80,
        )
      for (const a of [-0.6, 0.35]) p.box(x + a, y, 0.83, 0.09, h * 1.03, 0.04, 0x4a2f20)
      return
    case '証文の台':
      for (const a of [-1, 1])
        for (const c of [-1, 1])
          p.box(x + a * (w / 2 - 0.12), y + c * (h / 2 - 0.12), 0, 0.14, 0.14, 0.76, beam)
      p.box(x, y, 0.74, w, h, 0.09, oak, mat.wood)
      for (let k = 0; k < 13; k++)
        p.ground(
          x + (noise(k, 3) - 0.5) * w * 0.86,
          y + (noise(5, k) - 0.5) * h * 0.72,
          0.835 + k * 0.004,
          0.3,
          0.21,
          tone(0x9c8f73, 0.68 + noise(k, x) * 0.36),
          0,
          noise(k, 9) * 2,
        )
      p.box(x + w * 0.36, y - 0.2, 0.83, 0.26, 0.3, 0.32, tone(0x7d7158, 0.8), mat.plaster)
      p.box(x - w * 0.36, y + 0.1, 0.83, 0.1, 0.1, 0.16, 0x5c1d18)
      return
    case '切られた縄の山':
      for (let k = 0; k < 14; k++) {
        const a = noise(k, x) * tau,
          d = noise(y, k) * 0.55
        p.rod(
          x + Math.cos(a) * d - 0.3,
          y + Math.sin(a) * d - 0.1,
          0.03 + k * 0.022,
          Math.cos(a * 2) * 0.6,
          Math.sin(a * 2) * 0.44,
          0.03,
          0.07,
          tone(0x776447, 0.62 + noise(k, 2) * 0.4),
        )
      }
      // 上の落とし戸から垂れた一本。輪だけが切り取られている。
      p.rod(x + 0.3, y - 0.2, 0.9, 0.02, 0, 1.9, 0.055, 0x776447)
      return
    case '炭窯':
      for (let k = 0; k < 6; k++) {
        const q = 1 - (k / 6) ** 2 * 0.72
        p.box(
          x,
          y,
          k * 0.32 - 0.04,
          w * q,
          h * q * 0.82,
          0.34,
          tone(0x57493d, 0.78 + (k % 2) * 0.12),
          mat.stone,
        )
        p.box(
          x,
          y,
          k * 0.32 - 0.04,
          w * q * 0.82,
          h * q,
          0.34,
          tone(0x57493d, 0.72 + (k % 2) * 0.12),
          mat.stone,
        )
      }
      p.box(x, y + h / 2 - 0.02, 0, 0.8, 0.12, 0.85, 0x0b0908)
      p.box(x, y + h / 2 + 0.3, 0, 1.1, 0.6, 0.1, soot, mat.plaster)
      return
    case '冷えた大釜': {
      for (let k = 0; k < 8; k++) {
        const a = (k * tau) / 8
        p.box(
          x + Math.cos(a) * w * 0.4,
          y + Math.sin(a) * h * 0.4,
          0,
          0.26,
          0.26,
          0.34,
          0x3a332c,
          mat.stone,
        )
      }
      for (let k = 0; k < 5; k++) {
        const q = 0.62 + Math.sin(((k + 1) / 6) * Math.PI * 0.62) * 0.38
        p.box(x, y, 0.3 + k * 0.22, w * q, h * q * 0.7, 0.24, tone(0x5c4a34, 0.8 + k * 0.05))
        p.box(x, y, 0.3 + k * 0.22, w * q * 0.7, h * q, 0.24, tone(0x5c4a34, 0.74 + k * 0.05))
        p.box(
          x,
          y,
          0.3 + k * 0.22,
          w * q * 0.87,
          h * q * 0.87,
          0.24,
          tone(0x4d6a5c, 0.7 + k * 0.05),
        )
      }
      p.ground(x, y, 1.415, w * 0.72, h * 0.72, wax, mat.plaster)
      p.ground(x + 0.2, y, 1.425, w * 0.5, h * 0.4, tone(wax, 0.6), mat.leaf, 1)
      // 蝋で固まった柄杓が、縁に立ったまま残る。
      p.rod(x + 0.3, y + 0.1, 1.4, 0.5, 0.34, 0.9, 0.08, oak)
      return
    }
    case '水門の巻胴':
      for (const s of [-1, 1]) p.box(x + s * (w / 2 - 0.12), y, 0, 0.2, h, 1.3, beam, mat.wood)
      for (let k = 0; k < 6; k++)
        p.rod(
          x - w / 2 + 0.1,
          y,
          0.82 + k * 0.05,
          w - 0.2,
          0,
          0,
          0.34 - k * 0.04,
          k % 2 ? oak : wood,
        )
      for (let k = 0; k < 7; k++)
        p.box(x - 0.6 + k * 0.17, y, 0.72, 0.1, 0.42, 0.46, k % 2 ? iron : 0x4d3b2f)
      p.rod(x + w / 2, y, 0.95, 0.22, 0, 0, 0.09, iron)
      p.rod(x + w / 2 + 0.2, y, 0.95, 0, 0.42, 0.3, 0.09, iron)
      return
    case '地下の炉': {
      const c = 0x4d3f35
      p.box(x, y - 0.35, -0.04, w, h - 0.7, 2.3, c, mat.stone)
      p.box(x, y - 0.5, 2.2, w * 0.7, h * 0.6, 0.55, tone(c, 0.8), mat.stone)
      p.box(x, y - 0.7, 2.7, w * 0.36, h * 0.4, 0.7, tone(c, 0.7), mat.stone)
      const front = y + h / 2 - 0.35
      for (const s of [-1.35, 0, 1.35]) {
        p.box(x + s, front, 0.2, 0.96, 0.7, 0.18, iron)
        p.box(x + s, front + 0.02, 0.38, 0.84, 0.06, 0.9, 0x2a0d06)
        p.box(x + s, front + 0.06, 0.38, 0.6, 0.06, 0.34, 0xe06a24, mat.flame)
        for (const t of [-1, 1])
          p.box(x + s + t * 0.52, front + 0.05, 0.1, 0.18, 0.5, 1.3, tone(c, 1.15), mat.stone)
        p.box(x + s, front + 0.05, 1.32, 1.24, 0.52, 0.24, tone(c, 1.2), mat.stone)
      }
      for (const s of [-1, 1])
        p.box(x + s * (w / 2 - 0.1), front, 0, 0.36, 0.7, 2.2, tone(c, 1.05), mat.stone)
      // 脂を集める樋と、灰に混じった布の切れ端。
      p.box(x, y + h / 2 + 0.25, 0, w * 0.92, 0.26, 0.12, iron)
      p.box(x, y + h / 2 + 0.25, 0.09, w * 0.88, 0.16, 0.04, wax)
      p.ground(x + 0.6, y + h / 2 + 0.9, 0.005, 3.2, 1.3, 0x4b4640, mat.ash, 0.3)
      return
    }
  }
  if (b.kind !== 'sign') return
  p.ground(x, y, 0.004, 1.1, 0.8, looks[area]!.joint, mat.leaf, r * 5)
  switch (b.id) {
    case 'under-C-n0':
      for (let k = 0; k < 3; k++) {
        p.rod(
          x - 0.35,
          y - 0.25 + k * 0.2,
          0.06,
          0.9,
          0.05 * k,
          0,
          0.13,
          k === 1 ? copper : 0x6b5236,
        )
        p.rod(x - 0.33, y - 0.25 + k * 0.2, 0.1, 0.84, 0.05 * k, 0, 0.05, wax)
      }
      return
    case 'under-B-n1':
      for (const s of [-1, 1])
        for (let k = 0; k < 6; k++)
          p.ground(x - 0.7 + k * 0.32, y + s * 0.3, 0.008, 0.3, 0.09, dark)
      return
    case 'under-F-n0':
      p.box(x, y, 0, 0.7, 0.4, 0.34, 0x4d5752, mat.stone)
      for (let k = 0; k < 15; k++)
        p.ground(
          x - 0.3 + (k % 8) * 0.08,
          y - 0.1 + Math.floor(k / 8) * 0.18,
          0.345,
          0.025,
          0.13,
          dark,
          0,
          noise(k, 4) * 0.5,
        )
      return
    case 'under-D-n0':
    case 'under-D-n2':
    case 'under-A-n1':
      for (let k = 0; k < 6; k++)
        p.ground(
          x + noise(k, 2) * 0.7 - 0.35,
          y + noise(7, k) * 0.5 - 0.25,
          0.012 + k * 0.003,
          0.13,
          0.36,
          tone(linen, 0.6 + noise(k, 5) * 0.4),
          0,
          noise(k, 8) * 3,
        )
      return
    default:
      p.box(x, y, 0, 0.46, 0.34, 0.09, 0x4a3324, mat.wood)
      for (let k = 0; k < 7; k++)
        p.ground(
          x + (noise(k, 3) - 0.5) * 0.7,
          y + (noise(5, k) - 0.5) * 0.5,
          0.1 + k * 0.004,
          0.26,
          0.19,
          tone(0x9c8f73, 0.7 + noise(k, 1) * 0.3),
          0,
          noise(k, 9) * 2,
        )
  }
}
