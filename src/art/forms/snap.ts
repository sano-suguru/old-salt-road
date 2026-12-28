import { hit, type Form } from '../bake.ts'
import { cloud } from '../grain.ts'
import { put, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'

// 太い骨の折れた所。正の側を捨てる。
export type Cut = (x: number, y: number, z: number) => number
// 割れ口から先を捨て、断面に厚さ shell の骨の殻と、細かい穴の開いた中身を見せる。
export const snapped =
  (form: Form, cut: Cut, shell = 0.22): Form =>
  (x, y, z) => {
    const c = cut(x, y, z)
    if (c > 0) {
      put(Math.max(c * 0.7, 0.01), stuff.bone)
      return
    }
    const before = hit.d
    form(x, y, z)
    const deep = hit.d
    if (c < -0.25 || deep >= before || deep >= c) return
    hit.d = 1e9
    const hole = cloud(x * 5, y * 5, z * 5)
    put(
      Math.max(deep, c * 0.7 + (deep < -shell ? shell * (hole - 0.3) : 0)),
      stuff.tint,
      deep < -shell && hole > 0.5 ? tone.clay : tone.bone,
      deep < -shell ? 0.72 - 0.7 * hole : 0.8,
      1,
    )
  }
export const flip =
  (cut: Cut): Cut =>
  (x, y, z) =>
    -cut(x, y, z)
export const both =
  (a: Cut, b: Cut): Cut =>
  (x, y, z) =>
    Math.max(a(x, y, z), b(x, y, z))
