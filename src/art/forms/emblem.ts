import { hit } from '../bake.ts'
import { chance, clamp, cloud, fract } from '../grain.ts'
import { dye, put, rod, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'

// 印を立体で作る。z=0 が輪の中心で、r は輪の半径、foot は楔の先の高さ。x の向きに広がる。
// 輪は桶の箍のような細い鉄、楔は削った骨か錆びた鉄か木。bent は楔の傾き。
type Emblem = {
  r: number
  foot: number
  wedge: 'bone' | 'iron' | 'wood'
  seed: number
  bent?: number
}
export function emblem(x: number, y: number, z: number, o: Emblem) {
  const { r, foot, wedge, seed, bent = 0.03 } = o
  if (Math.abs(x) > r + 0.7 || Math.abs(y) > 0.8 || z < foot - 0.6 || z > r * 1.7 + 0.6) return
  // 輪は叩いた跡でわずかに歪み、左下が錆びて痩せる。
  const a = Math.atan2(z, x),
    l = Math.hypot(x, z) - r * (1 + 0.03 * Math.sin(a * 3 + seed)),
    thin = cloud(x * 4, z * 4, seed) > 0.72 ? 0.008 : 0
  put(
    Math.hypot(l, Math.max(0, Math.abs(y - 0.05) - 0.03)) - 0.035 + thin,
    stuff.iron,
    a,
    0,
    0.35 + 0.5 * chance(Math.floor(a * 3), 1, seed),
  )
  const u = x - bent * z,
    top = r * 1.55,
    t = clamp((z - foot) / (top - foot)),
    head = z > top - r * 0.26,
    // 上から打たれた頭は広がって潰れ、割れている。
    w = head ? 0.05 + r * 0.2 : 0.02 + 0.045 * t,
    d =
      Math.max(
        Math.abs(u) - w + (head ? 0.03 * Math.abs(Math.sin(y * 40 + seed)) : 0),
        Math.abs(y) - (head ? 0.075 : 0.022 + 0.04 * t),
        z - top - 0.02 * Math.sin(x * 30),
        foot - z,
      ) * 0.9
  if (wedge === 'iron') put(d, stuff.iron, z, x, head ? 0.9 : 0.4)
  else if (wedge === 'wood') put(d, stuff.timber, z, x, head ? 2 : 1)
  else if (d < hit.d)
    dye(d, tone.bone, 0.66 + 0.2 * chance(Math.floor(z / 0.12), 2, seed) - (head ? 0.18 : 0), 0.22)
  // 輪と楔が交わる二か所を、紐で縛る。
  for (const q of [-r, r * 0.98])
    if (q > foot + 0.05)
      put(
        Math.max(Math.abs(u) - w - 0.025, Math.abs(y - 0.02) - 0.095, Math.abs(z - q) - 0.05) +
          (fract((z + x * 0.6) / 0.05) < 0.4 ? 0.014 : 0),
        stuff.rope,
        z,
        x,
      )
}
// 屋根の先に立てる鉄の印。z=0 が付け根。
export const vane = (x: number, y: number, z: number, r: number, seed: number) => {
  if (z < -0.6 || z > r * 5 + 0.6 || Math.hypot(x, y) > r + 0.8) return
  put(rod(x, y, z, [0, 0, -0.2], [0, 0, r * 1.5], 0.05, 0.035), stuff.iron, 0, 0, 0.5)
  emblem(x, y, z - r * 3, { r, foot: -r * 2.4, wedge: 'iron', seed, bent: 0.05 })
}
