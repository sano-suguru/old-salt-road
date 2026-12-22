import { roofline } from '../game/roofline'
import { obscures } from './church'
import { sinB, cosB } from './projection'
import type { House, Pos } from '../game/model'
import { type Paint, beam, cream, oak, rock, iron, wood, tone } from './paint'
import { mat } from './palette'
const signs = [-1, 1]
export function pennant(p: Paint, x: number, y: number, z: number, c: number) {
  p.box(x, y, z, 0.122, 0.12, 2.27, beam)
  p.box(x, y, z + 2.23, 0.18, 0.18, 0.23, cream)
  for (let j = 0; j < 6; j++) {
    const height = 0.91 - j * 0.127
    p.box(x + 0.17 + j * 0.29, y, z + 1.68 - height / 2, 0.31, 0.079, height, j === 1 ? cream : c)
  }
}

// 鳥を狙った大弩。片方しか弦が残らず、もう一方は折れて垂れる。
function scorpion(p: Paint, x: number, y: number, z: number) {
  for (const s of signs) {
    p.box(x, y + s * 0.43, z, 2.92, 0.27, 0.32, wood, mat.wood)
    p.rod(x - 0.81, y + s * 0.43, z + 0.16, 1.08, 0, 0.99, 0.32, oak)
    p.box(x + 0.18, y + s * 0.43, z + 0.28, 0.41, 0.48, 1.06, wood)
    p.box(x + 0.18, y + s * 0.46, z + 1.01, 0.23, 0.56, 0.34, iron)
  }
  p.rod(x - 1.6, y, z + 0.56, 3.2, 0, 1.39, 0.52, beam)
  p.rod(x - 1.57, y, z + 0.76, 3.14, 0, 1.39, 0.17, oak)
  p.rod(x + 1.21, y, z + 1.81, -0.29, -1.78, -0.16, 0.26, wood)
  p.rod(x + 0.92, y - 1.78, z + 1.65, -2.11, 1.78, -0.76, 0.063, cream)
  p.rod(x + 1.21, y, z + 1.81, -0.13, 0.88, -0.12, 0.23, wood)
  p.rod(x + 1.08, y + 0.88, z + 1.69, 0, 1.05, -1.58, 0.21, oak)
}
// 手前の壁を切り取っても奥側の石積みと、巣の下の横架材は残す。
export function rafters(p: Paint, h: House) {
  const { x, y, w, h: d } = h,
    top = roofline(h).z
  const sx = -Math.sign(p.sin),
    sy = -Math.sign(p.cos)
  const u = x + sx * (w / 2 - 0.27),
    v = y + sy * (d / 2 - 0.27)
  p.box(u, v, 2.38, 0.91, 0.88, top - 2.32, rock, mat.stone)
  p.box(u, v, top - 0.37, 1.08, 1.05, 0.27, 0xc4b285)
  for (const s of signs) {
    const ax = u - sx * (s === 1 ? 1.88 : 0),
      ay = v - sy * (s === -1 ? 1.88 : 0)
    p.box(ax, ay, 2.39, 0.46, 0.46, top - 2.7, rock, mat.stone)
    p.rod(ax, ay, top - 1.95, (x - ax) * 0.66, (y - ay) * 0.66, 1.64, 0.214, beam)
    p.rod(ax, ay, top - 0.32, x - ax, y - ay, 0, 0.33, oak)
  }
  p.box(x, y, top - 0.21, 2.65, 2.43, 0.22, beam, mat.wood)
  for (let i = 0; i < 5; i++)
    p.box(x, y + (i - 2) * 0.45, top - 0.035, 2.68 - 0.27 * (i % 3), 0.4, 0.075, oak, mat.wood)
}

const reach = (height: number) => (height * cosB) / sinB
// 村の家を透かす距離では門楼の尖り屋根が通りの人を覆う。35度の視線を
// 塔の石積み、門の左右の小屋、長旗へ順に延ばす。肩の幅は真横にも残す。
export function hidesCrown(p: Paint, who: Pos, h: House, margin = 0.41) {
  const z = roofline(h).z
  if (obscures(p, who, h, reach(z + 0.9), 0.32 + margin)) return true
  const gate = h.name === '門楼'
  if (gate) {
    for (const side of signs) {
      const hut = { ...h, x: h.x + side * h.w * 0.322, w: 3.04, h: h.h + 0.29 }
      if (obscures(p, who, hut, reach(z + 2.85), margin)) return true
      if (obscures(p, who, { ...hut, w: 1.75, h: hut.h * 0.63 }, reach(z + 5.36), margin))
        return true
    }
  }
  if (h.id === 'B-h1')
    return obscures(
      p,
      who,
      { ...h, x: h.x - 0.91, y: h.y + 1.78, w: 3.5, h: 4 },
      reach(z + 2.3),
      margin,
    )
  const x = h.x + (gate ? h.w * 0.322 : 0)
  return obscures(
    p,
    who,
    { ...h, x: x + 0.87, w: 1.92, h: 0.2 },
    reach(z + (gate ? 7.75 : 2.46)),
    margin,
  )
}

export function battlement(p: Paint, h: House, trim = false) {
  const { x, y, w, h: d } = h
  const gate = h.name === '門楼',
    broken = h.id === 'B-h1'
  // 遠くで頭に重なる上層だけを除く。通りの先から室内は見せない。
  const top = trim ? 3.3 : roofline(h).z
  p.box(x, y, 2.45, w + 0.23, d + 0.23, top - 2.45, rock, mat.stone)
  p.box(x, y, top - 0.44, w + 0.59, d + 0.59, 0.29, 0x807663)
  p.ground(x, y, top + 0.02, w - 0.48, d - 0.48, 0x857d67, mat.stone)
  for (const s of signs) {
    for (const t of signs) {
      p.box(x + (s * w) / 2, y + (t * d) / 2, 0.05, 0.64, 0.64, top - 0.2, 0xcdc1aa, mat.stone)
    }
    if (trim) continue
    for (let i = -2; i <= 2; i++) {
      const u = x + i * w * 0.2,
        v = y + s * (d / 2 + 0.16)
      if (!broken || s < 0 || i === -2) p.box(u, v, top, 0.85, 0.54, 0.89, rock, mat.stone)
      if (!broken || s > 0)
        p.box(x + s * w * 0.5, y + i * d * 0.2, top, 0.54, 0.83, 0.85, rock, mat.stone)
      if (!gate) {
        p.box(u, v, top - 1.82, 0.17, 0.16, 0.83, iron)
        p.box(x + s * (w / 2 + 0.16), y + i * d * 0.2, top - 1.82, 0.16, 0.17, 0.83, iron)
      }
    }
    if (gate) {
      const u = x + s * w * 0.322
      p.box(u, y, top, 2.53, d - 0.52, 2.35, 0xc9bca4, mat.stone)
      p.box(u, y, top + 2.34, 2.99, d + 0.14, 0.26, beam)
      for (const t of signs) {
        const v = y + t * (d / 2 - 0.21)
        for (const a of signs) p.box(u + a * 0.48, v, top + 0.57, 0.39, 0.17, 1.07, iron)
        p.box(u, v, 2.68, 1.15, 0.79, 1.13, h.id[0] === 'E' ? 0x346364 : 0xa43727)
        p.box(u, v, 2.72, 0.16, 0.82, 1.09, cream)
      }
      for (let i = 0; i < 12; i++) {
        const a = 3.04 - i * 0.24
        p.box(
          u,
          y,
          top + 2.59 + i * 0.23,
          a,
          ((d + 0.29) * a) / 3.04,
          0.237,
          tone(h.id[0] === 'E' ? 0x4a7975 : 0x4c5b68, i % 4 === 0 ? 0.76 : 1),
          mat.tile,
        )
      }
    }
  }
  if (trim) {
    // 石床から立ち上がる胸壁の一段目、上階に通じる跳ね戸と梁受けを残す。
    const band = h.id[0] === 'E' ? 0x407369 : 0x913c32
    for (const s of signs) {
      for (let i = -2; i <= 2; i++) {
        if (!broken || s < 0 || i === -2)
          p.box(x + i * w * 0.2, y + s * (d / 2 - 0.13), top, 0.88, 0.62, 0.34, 0xb7ab91, mat.stone)
        if (!broken || s > 0)
          p.box(x + s * (w / 2 - 0.13), y + i * d * 0.2, top, 0.62, 0.88, 0.34, 0xb7ab91, mat.stone)
      }
      const u = x + s * w * 0.322
      p.box(u, y, top + 0.04, 0.33, d - 1.2, 0.2, beam, mat.wood)
      for (const j of signs) {
        p.box(u, y + j * (d * 0.5 - 0.96), top + 0.19, 0.415, 0.34, 0.12, iron)
        if (gate) p.box(u, y + j * (d / 2 + 0.18), top - 0.63, 0.74, 0.25, 0.56, band)
      }
    }
    p.box(x, y, top + 0.024, 1.55, 2.15, 0.08, iron)
    for (let i = -2; i <= 2; i++)
      p.box(x + i * 0.256, y, top + 0.105, 0.247, 1.91, 0.07, i === 1 ? oak : wood, mat.wood)
    for (const s of signs) p.box(x, y + s * 0.55, top + 0.176, 1.3, 0.13, 0.035, iron)
    return
  }
  if (gate) pennant(p, x + w * 0.322, y, top + 5.29, h.id[0] === 'E' ? 0x346364 : 0x9d3221)
  else if (!broken) pennant(p, x, y, top, 0xac3223)
  else {
    scorpion(p, x - 0.91, y + 1.78, top)
    for (let j = 0; j < 15; j++)
      p.box(
        x + 1.51 + Math.cos(j),
        y - 1.63 + Math.sin(j * 2),
        top,
        0.64,
        0.45,
        0.19 + 0.08 * (j % 4),
        rock,
        mat.stone,
        j,
      )
  }
}
