import { noise } from '../world/noise'
export { noise }
import { flightShadow, sail, stoneWing } from './membrane'
// 8 m 四方の地面と建材を 1/16 m 単位で焼く。柄は世界座標に固定する。
export const size = 128
export const mat = {
  flat: 0,
  meadow: 1,
  road: 2,
  stone: 3,
  tile: 4,
  wood: 5,
  plaster: 6,
  leaf: 7,
  grass: 8,
  water: 9,
  ring: 10,
  glow: 11,
  arm: 12,
  fan: 13,
  carving: 14,
  beastShadow: 15,
  warning: 16,
  fringe: 17,
  flame: 18,
  smoke: 19,
}
function soft(x: number, y: number, s: number) {
  const i = Math.floor(x / s),
    j = Math.floor(y / s),
    a = x / s - i,
    b = y / s - j,
    n = size / s
  return (
    (noise(i, j) * (1 - a) + noise((i + 1) % n, j) * a) * (1 - b) +
    (noise(i, (j + 1) % n) * (1 - a) + noise((i + 1) % n, (j + 1) % n) * a) * b
  )
}
export function palette() {
  const out = new Uint8ClampedArray(size * size * 4 * Object.keys(mat).length)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      function put(layer: number, c: number, t = 1, a = 1) {
        const i = (x + (y + layer * size) * size) * 4
        out[i] = (c >> 16) * t
        out[i + 1] = ((c >> 8) & 255) * t
        out[i + 2] = (c & 255) * t
        out[i + 3] = a * 255
      }
      const r = noise(x, y),
        f = soft(x, y, 4),
        g = soft(x, y, 16),
        h = soft(x, y, 32),
        v = (r - 0.5) * 0.15
      put(mat.flat, 0xffffff)
      put(mat.flame, 0xffffff)
      put(mat.warning, 0xffffff)
      const cover = h * 0.25 + g * 0.35 + f * 0.26 + r * 0.14
      put(
        mat.meadow,
        cover < 0.28
          ? 0x57633b
          : cover < 0.38
            ? 0x707a42
            : cover < 0.56
              ? 0x848949
              : cover < 0.69
                ? 0x93974d
                : 0xabad59,
        1 + v,
      )
      const d = Math.abs(y - 64) / 32,
        edge = d + g * 0.22 + f * 0.15 + r * 0.16
      put(
        mat.road,
        f < 0.12 ? 0x866947 : g > 0.75 ? 0xb39762 : 0xa68454,
        1 + v + (f - 0.5) * 0.25,
        edge > 1.21 ? 0 : 1,
      )
      const b = (x + ((y >> 2) % 2) * 4) % 8,
        e = y % 4
      put(
        mat.stone,
        0xffffff,
        (b === 0 || e === 3 ? 0.47 : e === 0 ? 1 : 0.78) +
          v +
          (noise((x + 4 * ((y >> 2) % 2)) >> 3, y >> 2) - 0.5) * 0.27,
      )
      const i = (x + ((y >> 2) % 2) * 3) % 8
      put(
        mat.tile,
        0xffffff,
        (e === 3 ? 0.54 : i === 0 ? 0.67 : i === 1 ? 1.09 : 0.91) +
          v +
          (noise((x + 3 * ((y >> 2) % 2)) >> 3, y >> 2) - 0.5) * 0.33,
      )
      put(
        mat.wood,
        0xffffff,
        (e === 0 ? 0.59 : e === 1 ? 1 : 0.88) + v + (noise(x >> 4, y) - 0.5) * 0.2,
      )
      put(mat.plaster, 0xffffff, f < 0.18 ? 0.7 : 0.97 + v * 0.55)
      const u = x / 64 - 1,
        w = y / 64 - 1,
        l = Math.hypot(u, w)
      put(
        mat.leaf,
        0xffffff,
        (f > 0.57 ? 1.12 : f > 0.37 ? 0.95 : 0.76) - w * 0.22 + v,
        l + (0.5 - f) * 0.36 + v < 0.85 ? 1 : 0,
      )
      // 視線を遮る樹冠は芯を抜き、色と位置の変わらない葉の縁だけ残す。
      if (l > 0.65 && l + (0.5 - f) * 0.36 + v < 0.85 && r > 0.49)
        put(mat.fringe, 0xffffff, (f > 0.52 ? 1.13 : 0.86) - w * 0.22)
      const a = x % 16,
        j = y % 16
      put(
        mat.grass,
        0xffffff,
        1 - j * 0.036,
        j > 6 + noise(x, y >> 4) * 7 && a > 1 && a < 15 && r > 0.28 ? 1 : 0,
      )
      put(
        mat.water,
        r > 0.89 && f > 0.58 ? 0xafd2bc : noise(x >> 3, y) > 0.77 ? 0x649594 : 0x416d72,
        0.86 + g * 0.22,
      )
      const across = (x + 0.5) / size,
        along = (y + 0.5) / size
      const arm = sail(across, along, f, false),
        fan = sail(across, along, f, true),
        carving = stoneWing(across, along)
      if (arm) put(mat.arm, arm)
      if (fan) put(mat.fan, fan)
      if (carving) put(mat.carving, carving)
      if (flightShadow(across, along)) put(mat.beastShadow, 0xffffff)
      put(mat.ring, 0xffffff, 1, l > 0.81 && l < 0.99 ? 1 : 0)
      // 粒の格子に定着した縁。大きく膨らむほど輪郭の欠けが見える。
      const veil = 1 - l + 0.81 * (g - 0.5) + 0.33 * (f - 0.5)
      put(mat.smoke, 0xffffff, 1, veil > 0.54 ? 0.67 : veil > 0.29 ? 0.48 : veil > 0.13 ? 0.25 : 0)
      put(mat.glow, 0xffffff, 1, Math.max(0, 1 - l * l) ** 2)
    }
  return new Uint8Array(out.buffer)
}
