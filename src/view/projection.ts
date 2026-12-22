// 仕様書19A。注視点からの相対座標を使い、丸めは表示時に行う。
const radians = Math.PI / 180
export const sinB = Math.sin(35 * radians)
export const cosB = Math.cos(35 * radians)

export function projection(azimuth: number, pixelsPerMetre: number) {
  const sinA = Math.sin(azimuth * radians)
  const cosA = Math.cos(azimuth * radians)
  return {
    project(x: number, y: number, z: number) {
      const u = x * cosA - y * sinA
      const v = x * sinA + y * cosA
      return {
        x: pixelsPerMetre * u,
        y: pixelsPerMetre * (v * sinB - z * cosB),
      }
    },
    unproject(sx: number, sy: number, z: number) {
      const u = sx / pixelsPerMetre
      const v = (sy / pixelsPerMetre + z * cosB) / sinB
      return { x: u * cosA + v * sinA, y: -u * sinA + v * cosA }
    },
  }
}
