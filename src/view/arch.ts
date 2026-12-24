import type { Prop } from '../game/model'
import { type Paint, tone } from './paint'

// 厚さ0.5 mの奥壁は、室内側0.3 mを壁龕のために空ける。
// 収納や石壁の当たり判定に用いる値は元のまま。ここで返すのは描画専用の下地。
export const recess = 0.3
export const alcoved = (b: Prop) =>
  b.name === '石壁' &&
  b.h === 0.5 &&
  (/-cellar-\d+$/.test(b.id) || b.id.startsWith('D-vault-side-'))
export function backing(p: Paint, b: Prop) {
  if (!alcoved(b)) return b
  return { ...b, y: b.y - (Math.sign(p.cos) * recess) / 2, h: b.h - recess }
}

// 通れない奥壁の壁龕。積層の縁に合わせて石を一段ずつ持ち送り、中央を要石で閉じる。
// 奥行きは壁の中心から室内方向へ。柱の前面から出ないようにする。
export function arch(
  p: Paint,
  x: number,
  y: number,
  d: number,
  z: number,
  r: number,
  base: number,
  stone: number,
) {
  const a = y - d * 0.28
  p.box(x, a, base, 2 * r, 0.137, z - base, 0x111b24)
  for (const sign of [-1, 1]) {
    p.box(x + sign * (r + 0.12), a, base, 0.234, 0.36, z - base, stone)
    for (let i = 0; i < 4; i++) {
      const u = ((i + 0.5) * r) / 4
      const rise = Math.sqrt(r * r - u * u)
      p.quad(x + sign * u - r / 8, a - d * 0.045, z, r / 4, 0, 0, 0, 0, rise, 0x101a20)
      p.box(
        x + sign * u,
        a,
        z + rise - 0.054,
        r / 4 + 0.041,
        0.372,
        0.277 + i * 0.083,
        tone(stone, 1 - i * 0.084),
      )
    }
  }
  p.box(x, a, z + r - 0.17, 0.346, 0.467, 0.469, tone(stone, 1.21))
}
