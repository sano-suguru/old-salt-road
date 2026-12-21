import type { Prop } from '../game/model'
import { mat } from './palette'
import { type Paint, iron, oak, rock, wood, beam, white, cream, dark } from './paint'

const wax = 0xffcb68,
  verdigris = 0x528881
function numbered(p: Paint, x: number, y: number, z: number) {
  p.box(x, y, z, 0.51, 0.44, 0.39, white)
  for (const u of [-0.126, 0, 0.126]) p.box(x + u, y, z + 0.089, 0.061, 0.457, 0.21, 0x74422c)
  p.box(x, y, z + 0.06, 0.49, 0.46, 0.04, verdigris)
  for (const d of [-0.13, 0, 0.13]) p.ground(x + d, y, z + 0.398, 0.063, 0.26, 0x74422c)
}
function candles(p: Paint, x: number, y: number, z: number) {
  for (let i = 0; i < 3; i++) {
    const u = x + (i - 1) * 0.158,
      h = i === 1 ? 0.45 : 0.26
    p.box(u, y, z, 0.118, 0.114, h, wax)
    p.sprite(u, y, z + h, 0.092, 0.163, 0xffffae)
  }
  p.lamp(x, y, z + 0.54, 0.38)
}

function bier(p: Paint, b: Prop) {
  const { x, y, w, h } = b
  p.box(x, y, 0.05, w, h, 0.13, wood)
  p.ground(x, y, 0.19, w - 0.11, h - 0.11, dark, mat.wood)
  for (const s of [-1, 1]) {
    p.box(x, y + s * h * 0.5, 0.18, w, 0.099, 0.32, oak, mat.wood)
    p.box(x + s * w * 0.5, y, 0.18, 0.1, h, 0.32, wood, mat.wood)
    for (const t of [-1, 1]) p.box(x + s * w * 0.33, y + t * h * 0.5, 0.13, 0.11, 0.13, 0.39, iron)
  }
  if (b.name === '擦り傷のある棺') {
    for (let i = 0; i < 6; i++)
      p.ground(x - 0.54 + i * 0.139, y, 0.204, 0.045, 0.49, 0xbf946a, 0.0, 0.35 - i * 0.057)
    numbered(p, x + w * 0.31, y, 0.19)
  }
}

function shrine(p: Paint, b: Prop) {
  const { x, y, w, h } = b
  const altar = b.name === '祭壇'
  for (const s of [-1, 1]) {
    const scuffed = s === 1 && altar
    p.box(x + s * w * 0.39, y, 0.09, 0.23, h * 0.75, 0.77, scuffed ? oak : beam, mat.wood)
    if (scuffed) {
      p.ground(x + s * w * 0.39 + 0.21, y, 0.092, 0.48, 0.78, 0x917352, mat.leaf)
      p.box(x + s * w * 0.39, y, 0.17, 0.25, h * 0.77, 0.19, 0xd6b171)
    }
  }
  p.box(x, y, 0.86, w, h, 0.18, wood, mat.wood)
  if (altar) {
    p.box(x, y, 0.72, 1.03, h + 0.05, 0.34, 0xa3432d)
    p.box(x, y, 0.78, 0.105, h + 0.065, 0.27, cream)
    p.box(x, y, 0.931, 0.37, h + 0.076, 0.057, cream)
    for (const s of [-1, 1]) candles(p, x + s * 0.87, y, 1.04)
  } else {
    p.ground(x, y, 1.06, w * 0.88, h * 0.84, cream, mat.plaster)
    if (b.items.some((i) => i.item === 'bread')) {
      p.box(x, y, 1.08, 0.5, 0.39, 0.165, 0xb5642b)
      p.box(x, y, 1.24, 0.41, 0.3, 0.105, 0xe69847)
      for (const d of [-0.1, 0.1]) p.ground(x + d, y, 1.356, 0.047, 0.24, cream)
    }
  }
}

export function treatment(p: Paint, b: Prop, cut: boolean) {
  const { x, y, w, h } = b
  switch (b.name) {
    case '擦り傷のある棺':
    case '空の棺':
      bier(p, b)
      return true
    case '祭壇':
    case 'パンを置く台':
      shrine(p, b)
      return true
    case '洗い場':
      p.box(x, y, 0.11, w + 0.34, h + 0.07, 0.52, rock, mat.stone)
      p.box(x, y, 0.64, w + 0.44, h + 0.21, 0.14, verdigris)
      p.ground(x, y, 0.79, w + 0.16, h - 0.07, white, mat.water)
      p.box(x - 0.42, y, 0.78, 0.21, 0.77, 0.063, cream)
      return true
    case '台所の水甕':
      for (let i = 0; i < 9; i++) {
        const d = 0.45 + Math.sin(i * 0.42) * 0.26
        p.box(x, y, 0.09 + 0.103 * i, d, d, 0.103, 0xa55f33, i % 2 ? mat.plaster : mat.flat)
      }
      p.ground(x, y, 1.03, 0.33, 0.33, white, mat.water)
      return true
    case '簡易寝台':
      p.box(x, y, 0.09, w, h, 0.22, wood, mat.wood)
      p.box(x, y, 0.31, w - 0.04, h - 0.05, 0.143, 0xe9dec7)
      p.box(x, y - h * 0.32, 0.45, w * 0.78, 0.34, 0.11, white)
      p.box(x, y + h * 0.23, 0.45, w + 0.02, h * 0.44, 0.07, 0x548180)
      p.ground(x, y + h * 0.32, 0.54, w, 0.08, cream)
      return true
    case '薬棚':
      numbered(p, x - 0.34, y, 1.711)
      for (const d of [0.12, 0.44]) {
        p.box(x + d, y, 1.71, 0.22, 0.24, 0.25, d < 0.4 ? 0x566d5e : 0xa35935)
        p.box(x + d, y, 1.96, 0.12, 0.12, 0.08, oak)
      }
      // 麻布の切れ端を二枚だけ棚の側面に掛ける。
      for (const side of [-1, 1]) {
        p.box(x + side * w * 0.5, y - 0.07, 0.85, 0.081, h * 0.58, 0.79, 0xf5edda)
        p.box(x + side * w * 0.5, y - 0.07, 0.93, 0.09, h * 0.59, 0.043, verdigris)
      }
      return false
    case '武器架':
      if (b.items.some((i) => i.item === 'mace')) {
        p.rod(x - 0.61, y + h * 0.57, 0.21, 1.15, 0, 1.35, 0.094, oak)
        p.box(x + 0.51, y + h * 0.57, 1.41, 0.32, 0.26, 0.32, rock)
      }
      return false
    case '鐘楼の格子':
      p.ground(x, y, 0.093, 1, 1, iron)
      for (let i = -3; i <= 3; i++) p.box(x + i * 0.146, y, 0.11, 0.072, 0.91, 0.041, verdigris)
      for (const s of [-1, 1]) p.box(x, y + s * 0.43, 0.11, 0.99, 0.091, 0.075, rock)
      return true
    case '鉄格子':
      for (let i = -13; i <= 13; i++)
        p.box(x, y + i * 0.265, 0.089, 0.078, 0.079, cut ? 0.64 : 2.33, verdigris)
      for (const z of cut ? [0.2, 0.68] : [0.2, 1.91, 2.37]) p.box(x, y, z, 0.19, h, 0.113, iron)
      return true
    case '石柱':
      p.box(x, y, 0.06, w, h, 0.34, rock, mat.stone)
      if (cut) return true
      p.box(x, y, 0.4, w - 0.18, h - 0.18, 1.75, rock, mat.stone)
      p.box(x, y, 2.14, w + 0.06, h + 0.06, 0.21, verdigris)
      p.box(x, y, 2.35, w, h, 0.26, rock, mat.stone)
      return true
    case '搬入口の横木':
      p.box(x, y, 0.52, 0.23, 1.6, 0.22, oak)
      return true
    case '回廊の柱':
      p.box(x, y, 0, 0.42, 0.42, 0.4, rock, mat.stone)
      if (cut) return true
      p.box(x, y, 0.4, 0.27, 0.27, 1.78, 0xe6d2ae)
      p.box(x, y, 2.17, 0.43, 0.43, 0.24, rock)
      return true
    default:
      return false
  }
}
