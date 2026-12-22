import type { Prop } from '../game/model'
import type { Frame } from './roadside'
import { beam, dark, wood, oak, iron, cream, tau, tone } from './paint'
import { mat, noise } from './palette'

const sides = [-1, 1]
export function wheel({ box, rod }: Frame, u: number, v: number, flat: boolean, base = 0) {
  const z = base + (flat ? 0.12 : 0.58)
  box(u, v, z - 0.11, 0.22, flat ? 0.22 : 0.36, flat ? 0.29 : 0.22, beam)
  for (let i = 0; i < 12; i++) {
    const t = (tau * i) / 12,
      next = (tau * (i + 1)) / 12
    const x = 0.56 * Math.cos(t),
      y = 0.56 * Math.sin(t),
      dx = 0.56 * Math.cos(next) - x,
      dy = 0.56 * Math.sin(next) - y
    rod(u + x, v + (flat ? y : 0), z + (flat ? 0 : y), dx, flat ? dy : 0, flat ? 0 : dy, 0.13, iron)
    rod(
      u + x * 0.88,
      v + (flat ? y * 0.88 : 0),
      z + (flat ? 0 : y * 0.88),
      dx * 0.88,
      flat ? dy * 0.88 : 0,
      flat ? 0 : dy * 0.88,
      0.084,
      oak,
    )
    if (i % 3 !== 1) rod(u, v, z, x * 0.88, flat ? y * 0.88 : 0, flat ? 0 : y * 0.88, 0.076, wood)
  }
}

// 街道の積み荷は、取り出した一束がその場から消える。別の品をしまったり
// 空箱を運んだりしたときも、同じ品を二度描かない。
const braid = 0xb34e31
export function cargo(f: Frame, b: Prop) {
  const { box, rod, ground } = f
  const goods = b.items.find((s) => s.id === b.id + '-i0')
  const load = goods?.item
  // 空でも同じ取り付け、同じ高さの箱が残る。
  const ore = ['選鉱箱', '鋳物の木箱', '舟釘の箱'].includes(b.name)
  const woven = b.name === '呉服の荷箱' || b.name === '厩の藁櫃'
  const quiver = b.name === '猟師の矢櫃'
  const h = ore ? 0.51 : woven ? 0.73 : quiver ? 0.8 : 0.64
  const hue = ore ? 0x6b4d3b : woven ? 0x9e6f41 : 0x80573c
  ground(0, 0, 1.16, 0.94, 0x67432d, 0.09)
  box(0, 0, 0.03, 0.87, 0.82, h - 0.08, dark, mat.wood)
  for (const s of sides) {
    for (let i = 0; i < 3; i++)
      box(
        0,
        s * 0.409,
        0.07 + (i * (h - 0.06)) / 3,
        0.93,
        0.055,
        (h - 0.06) / 3 - 0.015,
        tone(hue, 0.95 + i * 0.1),
        mat.wood,
      )
    for (const t of sides) {
      box(s * 0.395, t * 0.398, 0, 0.118, 0.119, h + 0.062, ore ? iron : beam)
      box(s * 0.395, t * 0.466, h - 0.095, 0.082, 0.03, 0.077, 0xd7b068)
    }
    box(s * 0.427, 0, 0.068, 0.086, 0.78, h - 0.04, hue, mat.wood)
    box(s * 0.486, 0, h * 0.59, 0.062, 0.31, 0.099, dark)
  }
  box(0, 0, h - 0.017, 0.89, 0.83, 0.067, load ? wood : oak, mat.wood)
  if (!goods) return
  switch (load) {
    case 'plank':
      box(0, 0, h + 0.048, 1.63, 0.62, 0.164, 0xc48c4f, mat.wood, 0.12)
      for (const s of sides) box(s * 0.32, 0, h + 0.21, 0.078, 0.76, 0.044, dark)
      break
    case 'straw':
    case 'wood': {
      const straw = load === 'straw'
      for (let i = 0; i < (straw ? 5 * Math.min(2, goods.count) : 4); i++) {
        const y = ((i % 5) - 2) * 0.15
        const z = h + 0.04 + Math.floor(i / 5) * 0.157
        const n = noise(i, b.x)
        box(
          0.08 * n,
          y,
          z,
          (straw ? 1.05 : 0.76) + 0.26 * n,
          0.162,
          0.174,
          straw ? tone(0xdcb269, 0.81 + n * 0.3) : beam,
          mat.wood,
          0.04 - n * 0.11,
        )
        if (!straw)
          for (const t of sides)
            box(t * (0.39 + 0.13 * n) + 0.08 * n, y, z + 0.02, 0.039, 0.144, 0.14, 0xe4be79)
      }
      if (!straw)
        for (const s of sides)
          box(0, 0.135 * s, h + 0.205, 1.02, 0.18, 0.15, s > 0 ? beam : wood, mat.wood)
      for (const s of sides)
        box(s * 0.32, 0, h + (straw && goods.count === 1 ? 0.2 : 0.36), 0.078, 0.817, 0.044, dark)
      break
    }
    case 'arrow': {
      box(0, 0, h, 0.69, 0.67, 0.058, dark)
      for (let i = 0; i < Math.min(4, goods.count); i++) {
        const x = (i - 1.5) * 0.145,
          y = Math.sin(i * 2) * 0.155
        const tall = 0.49 + 0.21 * Math.cos(i * 1.3)
        rod(x, y, h, x * 0.5, y * 0.7, tall, 0.054, oak)
        box(x * 1.48, y * 1.7, h + tall - 0.12, 0.09, 0.085, 0.23, i % 2 ? cream : 0xd78a47)
      }
      break
    }
    case 'wheel':
      wheel(f, 0, 0, true, h + 0.06)
      break
    case 'rope': {
      for (let i = 0; i < 18; i++) {
        const a = (tau * i) / 9,
          x = 0.366 * Math.cos(a),
          y = 0.32 * Math.sin(a)
        rod(
          x,
          y,
          h + 0.12 + 0.123 * Math.floor(i / 9),
          0.366 * Math.cos(a + tau / 9) - x,
          0.32 * Math.sin(a + tau / 9) - y,
          0,
          0.14,
          i % 2 ? 0xe7c487 : 0xd6a75b,
        )
      }
      rod(-0.3, 0.17, h + 0.25, 0.68, 0.2, 0.05, 0.074, dark)
      break
    }
    case 'cloth':
    case 'leather': {
      for (let i = 0; i < 3; i++)
        box(
          0,
          0,
          h + 0.035 + i * 0.094,
          0.745 - 0.082 * i,
          0.76,
          0.097,
          woven ? [cream, 0x427480, cream][i]! : [0x653c27, 0x9b6136, 0xb07443][i]!,
          mat.plaster,
          0.097 * i,
        )
      box(0.04, 0, h + 0.32, 0.107, 0.76, 0.036, dark)
      break
    }
    case 'nail':
    case 'iron': {
      box(0, 0, h, 0.73, 0.66, 0.057, dark)
      for (let i = 0; i < (load === 'iron' ? 3 : Math.min(2, goods.count)); i++) {
        const n = noise(i, b.y)
        box(
          0.45 * (n - 0.5),
          0.52 * (noise(i, b.x) - 0.5),
          h + 0.049 + i * 0.033,
          0.48,
          load === 'iron' ? 0.19 : 0.094,
          0.094,
          i % 2 ? 0x62767d : 0x939798,
          0,
          n * 4,
        )
      }
    }
  }
  // 道標の荷札と同じ赤い結び紐。陰になった側からも結び目を見せる。
  for (const s of sides) {
    box(-0.17, s * 0.451, h - 0.32, 0.205, 0.048, 0.31, cream)
    box(-0.17, s * 0.48, h - 0.26, 0.205, 0.032, 0.074, braid)
    rod(-0.17, s * 0.48, h - 0.04, 0.16, s * 0.023, 0.19, 0.082, braid)
  }
}

// 濃い赤の紐を板の端に巻き、矢印の先より一手ぶん先へ札を垂らす。
// 青い上段は脇道。街道の木札は行き帰りで矢印の高さが変わる。
export function tag({ rod, box }: Frame, branch: boolean, reverse: boolean) {
  const u = branch ? 1.02 : 0.84
  const z = branch ? 2.405 : reverse ? 1.29 : 1.63
  const t = branch ? 0.18 : 0.345
  for (const s of sides) rod(u, s * t, z - 0.36, 0, 0, 0.4, 0.082, braid)
  rod(u, -t, z, 0, 2 * t, 0, 0.09, braid)
  rod(u, 0, z - 0.056, 0.33, 0, -0.094, 0.115, braid)
  for (const s of sides) rod(u + 0.17, 0, z - 0.084, 0.19 * s, 0.09 * s, 0.23, 0.106, braid)
  box(u + 0.345, 0, z - 0.65, 0.414, 0.146, 0.525, cream, mat.plaster, 0.38)
  box(u + 0.345, 0, z - 0.56, 0.428, 0.165, 0.112, braid, 0, 0.38)
}
