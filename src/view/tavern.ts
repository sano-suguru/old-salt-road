import type { House } from '../game/model'
import { type Paint, beam, oak, wood, cream, iron, dark, tone } from './paint'
import { mat, noise } from './palette'

const teal = 0x265c58,
  brass = 0xedb650
// 飴色の樽に白い二輪の箍。階段の手すりと酒場の表裏に同じ荷主の印を使う。
function plaque(p: Paint, x: number, y: number, z: number, r: number, angle: number) {
  const plank = (u: number, v: number, w: number, h: number, d: number, color: number) => {
    p.box(
      x + Math.cos(angle) * u * r,
      y + Math.sin(angle) * u * r,
      z + v * r,
      w * r,
      d * r,
      h * r,
      color,
      0,
      angle,
    )
  }
  plank(0, -0.57, 1.02, 1.17, 0.12, beam)
  plank(0, -0.48, 1.17, 0.99, 0.13, teal)
  for (const s of [-1, 1]) plank(0, s * 0.54, 1.04, 0.088, 0.16, brass)
  for (let j = -2; j <= 2; j++) {
    const h = 0.86 - j * j * 0.06
    plank(j * 0.139, -h / 2, 0.132, h, 0.18, j % 2 ? oak : 0xcf8b3b)
  }
  for (const s of [-1, 1]) plank(0, s * 0.239 - 0.061, 0.71, 0.103, 0.22, cream)
  plank(0, -0.071, 0.106, 0.124, 0.25, dark)
}

export function alehouse(p: Paint, h: House) {
  for (const s of [-1, 1]) {
    const x = h.x + s * (h.w / 2 - 1.26)
    const y = h.y + (s * h.h) / 2
    p.box(x, y + s * 0.98, 3.21, 0.19, 2.22, 0.157, beam, mat.wood)
    p.rod(x, y, 2.47, 0, s * 0.96, 0.77, 0.14, oak)
    p.box(x, y + s * 1.64, 3.08, 1.31, 0.165, 0.17, oak)
    for (const q of [-1, 1]) p.rod(x + q * 0.38, y + s * 1.64, 3.11, 0, 0, -0.47, 0.078, iron)
    plaque(p, x, y + s * 1.64, 1.89, 1.35, 0)
    if (s < 0) {
      // 小さな天幕。染めの落ちた布は煤け、端から裂けて垂れている。両脇には枯れた枝が残る。
      for (let j = -3; j <= 3; j++) {
        const u = h.x + j * 0.43
        const torn = noise(j, h.x)
        if (torn < 0.16) continue
        const reach = torn > 0.7 ? 0.74 : 1.18
        const cloth = tone(j % 2 ? 0x4b3029 : 0x5c4a3b, 0.8 + torn * 0.35)
        p.quad(
          u - 0.214,
          y,
          3.11,
          0.43,
          0,
          (torn - 0.5) * 0.09,
          0,
          -reach,
          -0.38 * reach,
          cloth,
          mat.plaster,
          0.078,
          0.22,
        )
        const drop = 0.12 + noise(h.y, j) * 0.34
        p.quad(
          u - 0.2,
          y - reach,
          3.11 - 0.38 * reach,
          0.4,
          0,
          0,
          0.03,
          -0.03,
          -drop,
          tone(cloth, 0.75),
          mat.plaster,
          0.07,
          0.05,
        )
      }
      for (const q of [-1, 1]) {
        const u = h.x + q * 1.33
        p.rod(u, y, 2.19, 0, -1.16, 0.46, 0.089, oak)
        for (let j = 0; j < 7; j++) {
          p.sprite(
            u + noise(j, q) * 0.27 - 0.11,
            y - 1.21,
            1.89 + noise(q, j) * 0.43,
            0.28,
            0.31,
            j % 2 ? 0x3e3629 : 0x51452f,
            mat.leaf,
          )
        }
      }
    }
    // 戸口には重い樽を転がすための短い樫板。裏手ほど両側が深く擦れている。
    for (let j = 0; j < 19; j++) {
      const n = noise(y, j)
      p.ground(
        h.x + noise(j, y) * 1.93 - 0.98,
        y + s * (j * 0.212 + 0.45),
        0.005,
        1.5 + n * 0.88,
        0.73 + n * 0.66,
        n > 0.6 ? 0x836139 : 0x715737,
        mat.leaf,
        n,
      )
    }
    for (const q of [-1, 1]) {
      const u = h.x + q * 0.41
      p.ground(u, y + s * 1.57, 0.013, 0.24, 2.9, wood, mat.wood)
      for (let j = 0; j < 7; j++)
        p.ground(
          u + noise(j, y) * 0.07,
          y + s * (0.45 + j * 0.37),
          0.021,
          0.097,
          0.28,
          tone(oak, s > 0 ? 1.21 : 0.92),
          mat.leaf,
        )
    }
  }
}

export function caskRail(p: Paint, x: number, y: number, quay: boolean, low: boolean) {
  const u = x + 0.69
  if (low) {
    const v = quay ? y - 0.44 : y
    p.box(u, v, 0.52, 0.165, 0.165, 0.205, beam, mat.wood)
    p.box(u, v, 0.716, 0.214, 0.211, 0.062, teal)
    p.box(u, v, 0.778, 0.122, 0.117, 0.058, brass)
    return
  }
  if (!quay) {
    p.box(u, y, 0.51, 0.14, 0.14, 1.23, beam, mat.wood)
    p.box(u, y, 1.66, 0.23, 0.98, 0.09, oak)
    plaque(p, u, y, 1.205, 0.76, Math.PI / 2)
    return
  }
  // 荷揚げ口では岸を歩く人にも見せる。階段の手すりの先から陸側へ突き出す。
  p.box(u, y - 0.44, 0.1, 0.16, 0.16, 2.68, beam, mat.wood)
  p.box(u + 0.64, y - 0.44, 2.56, 1.81, 0.19, 0.17, oak, mat.wood)
  p.rod(u, y - 0.44, 2.07, 0.62, 0, 0.52, 0.11, wood)
  for (const q of [-1, 1]) p.rod(u + 0.84 + q * 0.42, y - 0.44, 2.58, 0, 0, -0.47, 0.074, iron)
  plaque(p, u + 0.84, y - 0.44, 1.51, 1.17, 0)
}

export function tap(p: Paint, x: number, y: number, condition: House['history']) {
  // 拭き布と陶製の酒杯、楔の上の小樽。持ち出しの後は底の輪だけ残る。
  p.ground(x - 0.24, y, 0.94, 0.74, 0.62, teal)
  for (const s of [-1, 1]) p.ground(x - 0.25 + s * 0.24, y, 0.947, 0.044, 0.6, cream)
  if (condition === 'intact') {
    for (const s of [-1, 1]) {
      const u = x - 0.24 + s * 0.164
      p.box(u, y + 0.105 * s, 0.95, 0.19, 0.19, 0.21, 0xffcb87)
      p.ground(u, y + 0.105 * s, 1.166, 0.122, 0.122, 0x782e27)
    }
  } else if (condition === 'raid') {
    p.ground(x + 0.23, y, 0.966, 0.65, 0.5, 0x752e26, mat.leaf)
    for (let i = 0; i < 5; i++)
      p.ground(
        x - noise(x, i) * 0.54,
        y - 0.25 + noise(y, i) * 0.53,
        0.974,
        0.144,
        0.096,
        cream,
        0,
        i,
      )
  }
  const u = x + 0.36
  p.ground(u, y, 0.941, 0.49, 0.51, dark, mat.hoop)
  if (condition !== 'intact') return
  p.box(u, y, 0.945, 0.67, 0.5, 0.094, beam)
  for (let j = -2; j <= 2; j++) {
    const h = 0.63 - j * j * 0.065
    p.box(u + j * 0.121, y, 1.35 - h / 2, 0.119, 0.54, h, j % 2 ? wood : oak, mat.wood)
  }
  for (const s of [-1, 1]) {
    p.box(u, y + s * 0.17, 1.05, 0.615, 0.07, 0.64, iron)
    p.box(u, y + s * 0.31, 1.264, 0.089, 0.18, 0.087, brass)
  }
}
