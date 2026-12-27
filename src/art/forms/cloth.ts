import { hit } from '../bake.ts'
import { chance, cloud, fract, grain, step } from '../grain.ts'
import { dye, put, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'

// 生成りの布。u は幅の向き、v は下る向き、z は地面からの高さ。低い所には、地面から血と泥がしみ上がる。
// soak はしみの高さの目安、pull は支柱に引かれて明るくなる分。
export function canvas(
  d: number,
  u: number,
  v: number,
  z: number,
  seed: number,
  soak = 0.2,
  pull = 0,
) {
  if (d >= hit.d) return
  if (d > 0.25 || d < -0.2) {
    put(d, stuff.linen)
    return
  }
  const fold = grain(u * 4.5, v * 0.5, seed),
    old = cloud(u * 0.7, v * 0.7, seed + 4)
  // 舌のように高く上がる所と、ほとんど汚れない所を作る。
  const tongue = step(0.4, 0.72, cloud(u * 0.62 + seed * 3.7, 2, seed)),
    lick = grain(u * 3.4, 5, seed + 6),
    rise = soak * (0.35 + 0.5 * lick + 2.6 * tongue * (0.6 + 0.8 * lick)),
    wet =
      rise -
      z +
      (cloud(u * 5, z * 4, seed + 2) - 0.5) * 0.3 +
      (grain(u * 22, z * 22, seed) - 0.5) * 0.09
  if (wet > 0) {
    // 上は乾いた茶色、下へ行くほど血が濃く、足元は泥で黒ずむ。
    const mud = z + (lick - 0.5) * 0.22 < 0.16,
      thick = wet > 0.26 + 0.35 * tongue
    put(
      d,
      stuff.tint,
      mud ? tone.mire : thick ? tone.clay : wet < 0.1 ? tone.timber : tone.clay,
      mud ? 0.34 + 0.22 * fold : thick ? 0.03 + 0.1 * fold : wet < 0.1 ? 0.3 : 0.16 + 0.14 * fold,
      1,
    )
    return
  }
  // 継ぎ当て。升ごとに有無と大きさを変え、縁に縫い目を残す。
  const i = Math.floor(u / 1.15),
    j = Math.floor(v / 1.05),
    odd = chance(i, j, seed * 13 + 5),
    a = Math.abs(u / 1.15 - i - 0.5 + 0.2 * (odd - 0.1) + 0.12 * (v / 1.05 - j - 0.5)) * 1.15,
    b = Math.abs(v / 1.05 - j - 0.5) * 1.05,
    patch = odd < 0.2 ? Math.max(a - 0.17 - odd * 0.5, b - 0.3 + odd * 0.5) : 1,
    seam = Math.abs(fract(u / 1.4 + seed * 0.31) - 0.5) * 1.4 < 0.022
  const stitch = patch < 0 && patch > -0.05 && fract((u + v) * 5) < 0.6
  put(
    d - (patch < 0 ? 0.02 : 0),
    stuff.tint,
    patch < 0 && odd < 0.07 ? tone.hay : tone.linen,
    0.56 +
      0.2 * (fold - 0.5) +
      pull +
      (patch < 0 ? (odd < 0.07 ? -0.16 : odd < 0.13 ? 0.17 : -0.17) : 0) -
      (stitch ? 0.26 : seam ? 0.13 : 0) -
      0.12 * step(0.56, 0.7, old) -
      0.13 * step(0.4, 0.2, old) -
      0.2 * step(-0.22, 0, wet),
    1,
  )
}
// 布の縁だけに残る赤。洗われて生成りの出た所と、黒ずんだ所がある。
export function hem(d: number, u: number, z: number, seed: number, dyed = 0.68) {
  if (d >= hit.d) return
  const worn = cloud(u * 1.7, z * 3, seed),
    fold = grain(u * 6, z, seed + 1)
  put(
    d,
    stuff.tint,
    worn > dyed ? tone.linen : worn < 0.4 ? tone.clay : tone.cloth,
    worn > dyed ? 0.32 + 0.2 * fold : 0.14 + 0.2 * fold,
    1,
  )
}
// 旗。生成りの布を裾から血に浸して染めた物で、上へ行くほど色が抜ける。印は煤で描く。
// t は上端を0、裾を1とする位置。mark は印までの距離。
export function dipped(d: number, u: number, t: number, seed: number, mark = 1, pull = 0) {
  if (d >= hit.d) return
  const fold = grain(u * 7, t * 3, seed),
    // 布の目を伝って、筋になって上がる。
    line = 0.62 + 0.34 * (cloud(u * 2.2, 1, seed) - 0.5) - 0.16 * grain(u * 9, 2, seed + 3),
    wet = t - line + (grain(u * 26, t * 40, seed) - 0.5) * 0.07
  const ink = mark < 0 && cloud(u * 5, t * 9, seed + 5) < 0.8
  put(
    d,
    stuff.tint,
    ink ? tone.timber : wet > 0.2 ? tone.cloth : wet > 0 ? tone.clay : tone.linen,
    ink
      ? 0.02 + 0.06 * fold
      : (wet > 0.2 ? 0.26 - 0.16 * step(0.75, 1, t) : wet > 0 ? 0.42 - wet : 0.56) +
          0.2 * (fold - 0.5) +
          pull -
          (wet > -0.1 && wet <= 0 ? 0.1 : 0),
    1,
  )
}
// 結んだ布。z は結び目の高さ、long は端の長さ。
export const knotted = (
  x: number,
  y: number,
  z: number,
  r: number,
  long: number,
  seed: number,
  red = false,
) => {
  const l = Math.hypot(x, y)
  if (l > r + 0.6 || z > 0.6 || z < -long - 0.6) return
  const paint = (d: number, u: number) => {
    if (red) hem(d, u, z, seed)
    else dye(d, tone.linen, 0.5 + 0.18 * Math.sin(u * 30 + seed), 0.2)
  }
  paint(Math.max(l - r - 0.035, Math.abs(z + x * 0.2) - 0.055), Math.atan2(y, x) * 0.2)
  for (const e of [-1, 1]) {
    const u = x - e * (0.05 - z * 0.12),
      v = y - r - 0.035 + 0.03 * Math.sin(z * 11 + e)
    paint(
      Math.max(Math.abs(u) - 0.05, Math.abs(v) - 0.025, z, -z - long * (e > 0 ? 1 : 0.7) + 0.4 * u),
      u + e,
    )
  }
}
