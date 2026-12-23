export function flightShadow(u: number, v: number) {
  const s = Math.abs(2 * v - 1)
  const neck = (u - 0.56) * 2
  const trunk = Math.abs(neck) < 0.58 && s < 0.141 - 0.16 * Math.abs(neck)
  const tail = u < 0.42 && s < 0.11 * u + 0.012
  const wing =
    u > 0.32 + s * 0.025 + 0.079 * Math.abs(Math.sin(4 * Math.PI * s)) && u < 0.74 - 0.37 * s * s
  return trunk || tail || wing
}
