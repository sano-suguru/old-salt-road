import type { Prop } from '../game/model'
import { beam, cream, dark, iron, oak, wood, type Paint } from './paint'
import { mat, noise } from './palette'

// 兎の頭と肋骨。左右の眼窩から前歯のほうへ細まる。
function bones(p: Paint, x: number, y: number, bone: number, head: number) {
  p.ground(x - 0.07, y, 0.036, 1.04, 0.58, 0x4f4231, mat.leaf)
  p.box(x + head * 0.21, y, 0.087, 0.24, 0.24, 0.16, bone)
  p.box(x + head * 0.37, y, 0.067, 0.15, 0.16, 0.097, bone)
  p.rod(x + head * 0.09, y, 0.16, -0.53 * head, 0.023, -0.07, 0.092, bone)
  for (const s of [-1, 1]) {
    p.box(x + head * 0.26, y + s * 0.09, 0.19, 0.1, 0.09, 0.065, iron)
    for (let i = 0; i < 3; i++)
      p.rod(
        x - head * i * 0.14,
        y,
        0.16,
        -0.037 * head,
        (0.25 - i * 0.026) * s,
        -0.093,
        0.075,
        bone,
      )
  }
}

// 08E。割れた肩の継ぎ目に晒した革。調べる輪の中央に三筋の傷を残す。
export function wreckage(p: Paint, mark: Prop) {
  const { x, y } = mark
  p.ground(x, y, 0.04, 1.2, 0.94, 0x483627, mat.leaf)
  // 千切れた肩帯から裏の茜染めがのぞく。
  for (let i = 0; i < 4; i++)
    p.ground(
      x - 0.18 - i * 0.125,
      y - 0.33,
      0.074 + i * 0.002,
      0.16,
      0.96 - 0.13 * i,
      i % 2 ? 0x9e3427 : 0xbf502b,
      0,
      -0.47,
    )
  p.box(x, y, 0.08, 0.73, 0.64, 0.087, dark)
  for (const s of [-1, 1]) {
    p.box(x + s * 0.26, y - 0.13, 0.12, 0.36, 0.59, 0.106, 0x697782, 0, 0.26 * s)
    p.box(x + s * 0.23, y, 0.199, 0.356, 0.55, 0.09, 0xa4b6c4, 0, -0.24 * s)
    p.box(x + s * 0.36, y - 0.27, 0.2, 0.237, 0.16, 0.142, iron, 0, s * 0.25)
    p.rod(x + s * 0.08, y - 0.15, 0.283, s * 0.08, -0.22, 0.015, 0.066, 0xe8d8b2)
    p.ground(x + s * 0.37, y - 0.27, 0.35, 0.1, 0.1, 0xe5a14f)
    p.box(x + s * 0.17, y + 0.29, 0.105, 0.41, 0.14, 0.12, 0x434958, 0, -s * 0.18)
  }
  for (let i = 0; i < 3; i++)
    p.ground(x + 0.08 + i * 0.128, y - 0.065, 0.302, 0.083, 0.54 - i * 0.068, iron, 0, -0.28)
  p.rod(x - 0.25, y + 0.08, 0.245, -0.54, 0.17, -0.165, 0.116, wood)
  p.box(x - 0.8, y + 0.25, 0.07, 0.141, 0.2, 0.072, oak, 0, -0.32)

  // 足元の新しい骨から、壁際の古い食べ残しへ。右手の戸の前は空ける。
  bones(p, x + 1.01, y - 0.09, cream, 1)
  bones(p, x + 1.31, y - 1.21, 0xd5b884, -1)
  bones(p, x + 2.76, y - 2.23, 0xdac59c, 1)
  for (let i = 0; i < 18; i++) {
    const u = noise(i, 26) * 2.9
    const v = noise(i, 47) * 0.85
    p.ground(
      x + u,
      y - 0.73 - u * 0.62 + v,
      0.058,
      0.216 + 0.12 * v,
      0.085,
      i % 3 ? cream : 0xc1b58d,
      0,
      i * 1.7,
    )
  }
  // 天端の大弩から脱落した片弓。巻き上げた弦が途中で切れている。
  const u = x + 0.91,
    v = y - 2.57
  p.rod(u, v, 0.89, 1.39, 0.65, -0.71, 0.238, beam)
  p.rod(u, v + 0.09, 0.973, 1.39, 0.65, -0.71, 0.121, oak)
  p.rod(u, v, 0.89, -0.91, 0.94, -0.8, 0.168, wood)
  p.box(u, v, 0.73, 0.26, 0.41, 0.33, iron)
  p.box(u, v, 0.84, 0.27, 0.44, 0.081, 0xbd8a4b)
  p.rod(u + 1.39, v + 0.65, 0.17, -0.17, 0.74, -0.077, 0.084, cream)
  p.rod(u - 0.91, v + 0.94, 0.088, 0.27, 0.62, -0.019, 0.084, cream)
  // 塔の石から地面へ垂れた古い糞。東の戸や窓にはかからない。
  for (let i = 0; i < 5; i++) {
    const h = 0.12 + noise(i, 24) * 0.27
    p.box(u + 0.74 + i * 0.14, y - 2.81, 0.41 - h, 0.086, 0.076, h, i % 2 ? 0xded0a5 : 0x89846e)
  }
}
