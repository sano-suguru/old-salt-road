import type { Bobs } from './figure.ts'
import { at, chain, frame, type Frame, type Vec } from './rig.ts'
import { trail } from './sway.ts'

// 裾を脚の動きに合わせる。
// 腰から見た脚の角度。前の布は腿、後ろの布は腿と脛の後ろに合わせる。
export function swung(
  skirt: Frame,
  legs: readonly (readonly [Vec, Vec])[],
  bobs: Bobs,
  dt: number,
) {
  const n = skirt[0]! ** 2 + skirt[1]! ** 2 + skirt[2]! ** 2
  const lean = (v: Vec) => {
    const d = [v[0] - skirt[9]!, v[1] - skirt[10]!, v[2] - skirt[11]!]
    const u = (c: number) => (d[0]! * skirt[c]! + d[1]! * skirt[c + 1]! + d[2]! * skirt[c + 2]!) / n
    return Math.atan2(u(0), -u(6))
  }
  const fore = legs.map(([knee]) => Math.max(0, lean(knee) - 0.18)),
    back = legs.map(([knee, ankle]) => {
      const calf: Vec = [
        knee[0] + (ankle[0] - knee[0]) * 0.4,
        knee[1] + (ankle[1] - knee[1]) * 0.4,
        knee[2] + (ankle[2] - knee[2]) * 0.4,
      ]
      return Math.max(0, -lean(knee) - 0.24, -lean(calf) - 0.2)
    })
  // 遅れて揺れる布が脚の中へ入らないよう、揺れは脚で決まる角度より外側にだけ足す。
  const hang = (key: string, from: Vec, to: Vec, pitch: number) => {
    const out = chain(skirt, frame(0, 0, 0, 0, pitch))
    const swayed = trail(bobs, key, out, from, to, dt, 150, 9, 0.75)
    const [tip, was] = [at(swayed, to), at(out, to)]
    const forward = (tip[0] - was[0]) * skirt[0]! + (tip[1] - was[1]) * skirt[1]!
    return forward * from[0] >= -0.012 ? swayed : out
  }
  return { fore, back, hang }
}
