import { chance, cloud } from '../grain.ts'
import { box, dye, egg, put, rod, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'

// 島の外から来た人が、道端に残す物。
// 測量の杭。頭に布を結び、削った面に短い線を刻んである。
export function surveyStake(x: number, y: number, z: number) {
  const lean = z * 0.05
  put(Math.max(box(x - lean, y, z - 0.4, 0.045, 0.036, 0.5), z - 0.86), stuff.wood, y, z, 0.7)
  // 先を削った白い面。
  dye(Math.max(box(x - lean, y, z - 0.74, 0.048, 0.04, 0.13)), tone.linen, 0.5, 0.2)
  for (let i = 0; i < 3; i++)
    dye(box(x - lean - 0.04, y, z - 0.67 - i * 0.05, 0.012, 0.03, 0.007), tone.timber, 0.1)
  // 結び目と、風で片側へ流れた布の端。
  put(Math.max(Math.hypot(x - lean, y) - 0.07, Math.abs(z - 0.56) - 0.03), stuff.rope, x, 0)
  const u = x - lean - 0.06,
    sag = 0.56 - u * 0.5 - 0.06 * Math.sin(u * 14)
  if (u > 0 && u < 0.34)
    dye(
      Math.max(Math.abs(y - 0.02 * Math.sin(u * 20)) - 0.018, Math.abs(z - sag) - 0.05 + u * 0.05),
      tone.clay,
      0.5 + 0.3 * cloud(x * 20, z * 20, 2),
      0.2,
    )
}
// 三脚に載せた、角度を測る板。照準の棒が二つの覗き穴を結ぶ。
export function tripod(x: number, y: number, z: number) {
  for (let i = 0; i < 3; i++) {
    const a = i * 2.094 + 0.4
    put(
      rod(x, y, z, [Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0], [0, 0, 1.12], 0.034, 0.026),
      stuff.wood,
      z,
      a,
      0.6,
    )
  }
  put(rod(x, y, z, [0, 0, 0.5], [0, 0, 1.16], 0.03), stuff.iron, z, 0)
  const l = Math.hypot(x, y),
    a = Math.atan2(y, x)
  dye(Math.max(l - 0.25, Math.abs(z - 1.17) - 0.024), tone.hay, 0.42 + 0.2 * Math.abs(x + y))
  dye(
    Math.max(
      Math.abs(l - 0.21) - 0.018,
      Math.abs(z - 1.2) - 0.012,
      Math.abs(Math.sin(a * 9)) - 0.4,
    ),
    tone.iron,
    0.1,
  )
  const c = 0.86,
    s = 0.5,
    u = x * c + y * s,
    v = -x * s + y * c
  dye(box(u, v, z - 1.215, 0.3, 0.024, 0.02), tone.hay, 0.75)
  for (const e of [-0.27, 0.27]) dye(box(u - e, v, z - 1.29, 0.016, 0.04, 0.07), tone.hay, 0.9)
  // 重りを吊るす糸。
  dye(rod(x, y, z, [0, 0, 0.5], [0, 0, 0.24], 0.012), tone.linen, 0.6)
  dye(egg(x, y, z - 0.2, 0.034, 0.034, 0.06), tone.iron, 0.6)
}
// 石で囲んだ焚き火。冷めた後は、灰と燃え残りだけになる。
export const campfire = (lit: boolean) => (x: number, y: number, z: number) => {
  if (Math.hypot(x, y) > 0.75) return
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.283 + 0.12 * chance(i, 1, 4),
      r = 0.47 + 0.05 * chance(i, 2, 4),
      w = 0.09 + 0.05 * chance(i, 3, 4)
    put(
      egg(x - Math.cos(a) * r, y - Math.sin(a) * r, z - 0.05, w, w * 0.9, w * 0.8),
      stuff.dressed,
      a,
      z,
      0.2 + 0.4 * chance(i, 4, 4),
    )
  }
  const l = Math.hypot(x, y)
  dye(
    Math.max(l - 0.4, Math.abs(z - 0.02) - 0.03 - 0.03 * cloud(x * 9, y * 9, 1)),
    tone.linen,
    lit ? 0.12 : 0.26 + 0.24 * cloud(x * 14, y * 14, 3),
  )
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26 + 0.3,
      far = lit ? 0.36 : 0.3 + 0.08 * chance(i, 6, 1)
    dye(
      rod(
        x,
        y,
        z,
        [Math.cos(a) * far, Math.sin(a) * far, 0.04],
        [Math.cos(a) * 0.04, Math.sin(a) * 0.04, lit ? 0.24 : 0.08],
        0.042,
        0.026,
      ),
      tone.timber,
      l < 0.2 ? 0.02 : 0.2 + 0.2 * chance(i, 7, 1),
    )
  }
}
// 丸めた毛布と、紐で縛った背負い荷。
export function bedroll(x: number, y: number, z: number) {
  const r = Math.hypot(y, z - 0.15)
  dye(
    Math.max(r - 0.15 - 0.012 * Math.sin(x * 40), Math.abs(x) - 0.42),
    tone.linen,
    Math.abs(x) > 0.4 ? 0.2 + 0.3 * Math.abs(Math.sin(r * 60)) : 0.3 + 0.2 * cloud(x * 8, y * 8, 5),
    0.3,
  )
  for (const e of [-0.22, 0.22]) put(Math.max(r - 0.172, Math.abs(x - e) - 0.026), stuff.rope, x, y)
}
