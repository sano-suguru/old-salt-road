// UV の横は前縁から後縁、縦は肩から翼端。肘で二枚の膜の輪郭が一致する。
function finger(u: number, v: number, edge: number, tip: number) {
  const q = Math.max(0, Math.min(1, (v - 0.036) / (tip - 0.036)))
  const shift = u - (0.11 + q * (edge - 0.11))
  return v <= tip && Math.abs(shift) < 0.026 - q * 0.017
}
export function sail(u: number, v: number, noise: number, outer: boolean) {
  const top = outer ? 0.1 + v * v * 0.125 : 0.33 - v * 0.23 - 0.088 * Math.sin(v * Math.PI)
  const bottom = outer
    ? 0.95 - v * 0.725 - 0.106 * Math.abs(Math.sin(3 * Math.PI * v))
    : 0.78 + v * 0.17 - 0.18 * Math.sin(Math.PI * v)
  if (u < top || u > bottom) return 0
  if (u < top + 0.055) return u < top + 0.018 ? 0xeec583 : 0x4f342b
  if (u > bottom - 0.034) return 0x4d2929
  if (outer) {
    if (finger(u, v, 0.46, 2 / 3) || finger(u, v, 0.71, 1 / 3)) return 0x7b3628
    if ((v > 0.5 && u > 0.34 && noise > 0.94) || (v > 0.28 && u > 0.52 && noise > 0.89))
      return 0x8b3423
  } else if (Math.abs(u - (0.68 - v * 0.54)) < 0.022) return 0x692e26
  const grain = Math.floor(noise * 4)
  if (u < top + 0.11 || u > bottom - 0.11) return 0xa7462a
  if (grain === 3) return 0xe78749
  return 0xc85a31
}

export function stoneWing(u: number, v: number) {
  const top = 0.26 - 0.24 * v
  const bottom =
    0.93 - 0.91 * v + 0.13 * Math.sin(v * Math.PI) - 0.134 * Math.abs(Math.sin(3 * Math.PI * v))
  if (u < top || u > bottom) return 0
  if (u < top + 0.061) return 0xdae1ca
  if (u > bottom - 0.06) return 0x29373d
  const edge = u + v * 0.68
  if (edge > 0.66) return 0x5b7772
  if (edge > 0.49) return 0x9da99f
  return 0x73898b
}

export function flightShadow(u: number, v: number) {
  const s = Math.abs(2 * v - 1)
  const neck = (u - 0.56) * 2
  const trunk = Math.abs(neck) < 0.58 && s < 0.141 - 0.16 * Math.abs(neck)
  const tail = u < 0.42 && s < 0.11 * u + 0.012
  const wing =
    u > 0.32 + s * 0.025 + 0.079 * Math.abs(Math.sin(4 * Math.PI * s)) && u < 0.74 - 0.37 * s * s
  return trunk || tail || wing
}
