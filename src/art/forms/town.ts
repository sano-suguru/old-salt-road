import { crest } from '../crest.ts'
import { chance, clamp, cloud, fract, grain } from '../grain.ts'
import { box, course, egg, masonry, melt, put, rod, stuff, tube } from '../shapes.ts'
import { emblem } from './emblem.ts'
import { carved, offering } from './prayer.ts'
import { upheave } from './upheave.ts'

type P = readonly [number, number, number]
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const TAU = Math.PI * 2

// 街を覆う巨大な白い柱。手前の地面から通りの上を越えて、奥へ弧を描く。
export function ribcage(length: number, tall: number, thick: number, thin: number, seed: number) {
  const n = 26,
    path: P[] = [],
    radius: number[] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    path.push([
      Math.sin(t * Math.PI) * 1.5 + 0.5 * Math.sin(t * 5 + seed),
      -length * (t + 0.1 * Math.sin(t * Math.PI)),
      -1.2 + (tall + 1.2) * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.02)) ** 0.72,
    ])
    radius.push(mix(thick, thin, t) * (1 + 0.12 * Math.sin(t * 19 + seed)))
  }
  const spikes = [
    [7, 1],
    [10, -1],
  ] as const
  // 地面の下まで続く根元。
  path.unshift([path[0]![0] - 0.1, 0.55, -1.9])
  radius.unshift(thick * 1.08)
  const root = upheave({
    x: path[1]![0] - 0.05,
    y: 0.12,
    rx: thick * 0.95,
    ry: thick * 1.05,
    reach: 1.5,
    high: 0.62,
    seed,
    paved: true,
  })
  const form = (x: number, y: number, z: number) => {
    root(x, y, z)
    offering(x - path[1]![0] - 0.5, y - 0.12 - thick * 1.05 - 0.95, z - 0.2, seed)
    let d = 1e9,
      at = 0,
      nx = 0,
      ny = 0,
      nz = 0
    for (let i = 0; i <= n; i++) {
      const a = path[i]!,
        b = path[i + 1]!
      const ux = b[0] - a[0],
        uy = b[1] - a[1],
        uz = b[2] - a[2],
        px = x - a[0],
        py = y - a[1],
        pz = z - a[2]
      const h = clamp((px * ux + py * uy + pz * uz) / (ux * ux + uy * uy + uz * uz))
      const ex = px - ux * h,
        ey = py - uy * h,
        ez = pz - uz * h
      const e = Math.hypot(ex, ey, ez) - mix(radius[i]!, radius[i + 1]!, h)
      if (e < d) {
        d = e
        at = i + h
        nx = ex
        ny = ey
        nz = ez
      }
    }
    if (d > 1) {
      put(d, stuff.bone)
      return
    }
    const long = at * 1.1,
      round = Math.atan2(nx, Math.hypot(ny, nz) * Math.sign(nz - ny || 1))
    d +=
      (cloud(long * 1.4, round * 2.2, seed) - 0.5) * 0.26 +
      0.03 * Math.sin(round * 7 + cloud(x * 0.6, y * 0.6, z * 0.6) * 4)
    const crack = Math.abs(cloud(long * 0.75, round * 1.2, seed + 5) - 0.5)
    // ひびは彫らずに色で描く。1升の穴は影で黒い点の列に見える。
    let bleed = 9
    for (const [i, side] of spikes) {
      const p = path[i]!,
        r = radius[i]!
      const tip: P = [p[0] + side * (r + 0.9), p[1] + 0.5, p[2] + r * 0.7 + 0.5],
        neck: P = [p[0] + side * (r + 0.7), p[1] + 0.4, p[2] + r * 0.7 + 0.38]
      put(rod(x, y, z, p, tip, 0.1, 0.17), stuff.iron, 0, 0, 0.3)
      put(rod(x, y, z, neck, tip, 0.34, 0.34), stuff.iron, 0, 0, 0.9)
      // 傷から下へ血が細く垂れる。
      const drop = p[2] + r * 0.6 - z
      if (drop > -0.2 && drop < 2.6 && Math.abs(y - p[1] - drop * 0.5) < r * 1.3)
        for (const shift of [-0.24, 0.05, 0.3])
          if (drop < 2.6 - Math.abs(shift) * 5)
            bleed = Math.min(
              bleed,
              Math.abs(x - p[0] - side * r * 0.75 - shift - 0.07 * Math.sin(z * 4 + shift * 20)) +
                drop * 0.02,
            )
    }
    const wet = crack < 0.036 && z < 3.4 + 2 * Math.sin(seed)
    put(d * 0.85, wet || bleed < 0.085 ? stuff.vein : stuff.bone, long, crack)
    if (y > 0 && !wet) carved(x - path[1]![0], z - 1.75, 0.7, 4, seed)
  }
  return { form, path, radius }
}

// 低い石塀。上端は崩れて波打つ。
export const rampart = (half: number, seed: number) => (x: number, y: number, z: number) => {
  const top = 1.4 + (cloud(x * 0.7, seed * 4, 0) - 0.5) * 2.4
  const d = Math.max(box(x, y, z - 0.8, half, 0.24, 1.2), (z - top) * 0.7)
  if (d < 0.5)
    put(
      d + masonry(Math.abs(y) > 0.2 ? x : y, z, 0.25, 0.46, seed + 50),
      stuff.stone,
      x,
      z,
      course.id,
    )
  else put(d, stuff.stone)
}

export const tomb = (style: number) => (x: number, y: number, z: number) => {
  const lx = x * 0.98 + z * 0.12 * (style - 1)
  if (style === 0) {
    emblem(lx, y, z - 0.74, { r: 0.25, foot: -1, wedge: 'wood', seed: 2 })
  } else if (style === 2)
    emblem(lx, y, z - 0.86, { r: 0.28, foot: -1.1, wedge: 'bone', seed: 7, bent: -0.06 })
  else {
    // 石の面に、印を浅く彫る。
    const slab =
      Math.max(
        box(lx, y, z - 0.45, 0.28, 0.08, 0.6),
        Math.hypot(lx, Math.max(0, z - 0.68)) - 0.29,
      ) + (y > 0 && crest(lx, z - 0.68, 0.13, 0.2) < 0.01 ? 0.045 : 0)
    put(slab + (cloud(x * 4, y * 4, z * 4) - 0.5) * 0.05, stuff.stone, x, z, 0.5)
  }
  put(
    egg(x, y - 0.8, z + 0.05, 0.44, 0.7, 0.22) + (cloud(x * 4, y * 4, z * 4) - 0.5) * 0.09,
    stuff.earth,
  )
}

// 顔を削られた聖人の像。台座に蝋燭を供える。
export function saint(x: number, y: number, z: number) {
  const base = Math.min(box(x, y, z - 0.35, 0.82, 0.82, 0.35), box(x, y, z - 0.85, 0.56, 0.56, 0.2))
  put(base + (cloud(x * 4, y * 4, z * 4) - 0.5) * 0.07, stuff.dressed, x, z, 0.5)
  const q = z - 1
  let d =
    rod(x, y, q, [0, 0, 0.1], [0, -0.02, 1.35], 0.42, 0.24) + 0.035 * Math.sin(Math.atan2(y, x) * 9)
  d = melt(d, egg(x, y, q - 1.78, 0.17, 0.19, 0.24), 0.1)
  d = Math.max(d, -egg(x, y - 0.2, q - 1.76, 0.12, 0.12, 0.17))
  d = melt(d, rod(x, y, q, [-0.25, 0, 1.35], [-0.12, 0.38, 1.05], 0.09), 0.08)
  d = Math.min(d, rod(x, y, q, [0.25, 0, 1.35], [0.33, 0.25, 1.1], 0.09))
  put(d, stuff.pallor)
  for (let i = 0; i < 11; i++) {
    const a = chance(i, 3, 1) * Math.PI,
      r = 0.62 + 0.25 * chance(i, 7, 1)
    const cx = Math.cos(a) * r,
      cy = Math.sin(a) * r,
      cz = r > 0.8 ? 0.08 : 0.72,
      h = 0.06 + 0.1 * chance(i, 5, 1)
    put(tube(x - cx, y - cy, z - cz - h, 0.055, h), stuff.wax)
    if (i % 3) put(egg(x - cx, y - cy, z - cz - h * 2 - 0.06, 0.04, 0.04, 0.08), stuff.fire)
  }
}

export function lamppost(x: number, y: number, z: number) {
  put(rod(x, y, z, [0, 0, 0], [0.05, 0, 3.1], 0.09), stuff.timber, z, x, 1)
  put(rod(x, y, z, [0, -0.05, 3], [0, 0.95, 3.05], 0.065), stuff.timber, y, z, 1)
  put(rod(x, y, z, [0, 0, 2.4], [0, 0.55, 3], 0.05), stuff.timber, y, z, 1)
  lantern(x, y - 0.9, z - 2.55)
}
export function lantern(x: number, y: number, z: number) {
  put(tube(x, y, z - 0.22, 0.17, 0.035), stuff.iron)
  put(tube(x, y, z + 0.2, 0.15, 0.035), stuff.iron)
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + 0.7,
      p = Math.cos(a) * 0.14,
      q = Math.sin(a) * 0.14
    put(rod(x, y, z, [p, q, -0.2], [p, q, 0.2], 0.028), stuff.iron)
  }
  put(tube(x, y, z, 0.1, 0.15), stuff.fire)
  put(rod(x, y, z, [0, 0, 0.25], [0, 0, 0.42], 0.03), stuff.iron)
}
export function brazier(x: number, y: number, z: number) {
  for (let i = 0; i < 3; i++) {
    const a = i * 2.09 + 0.4
    put(
      rod(
        x,
        y,
        z,
        [Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0],
        [Math.cos(a) * 0.12, Math.sin(a) * 0.12, 1],
        0.04,
      ),
      stuff.iron,
    )
  }
  put(
    Math.max(Math.hypot(x, y, z - 1.2) - 0.38, z - 1.24, 0.3 - Math.hypot(x, y, z - 1.28)),
    stuff.iron,
  )
  put(egg(x, y, z - 1.16, 0.3, 0.3, 0.13) + (grain(x * 9, y * 9, z * 9) - 0.5) * 0.12, stuff.fire)
}

const bones = (x: number, y: number, z: number) => {
  put(
    rod(x, y, z, [0.05, 0, -0.4], [0, 0, 0.1], 0.1, 0.14) + (fract(z / 0.1) < 0.4 ? 0.035 : 0),
    stuff.bone,
    z,
    1,
  )
  put(egg(x + 0.08, y - 0.05, z - 0.34, 0.12, 0.13, 0.15), stuff.bone, z, 1)
  put(rod(x, y, z, [0.05, 0, -0.4], [0.2, 0.2, -0.85], 0.05), stuff.bone, z, 1)
  put(rod(x, y, z, [0, 0, -0.4], [-0.16, 0.24, -0.9], 0.05), stuff.bone, z, 1)
  put(rod(x, y, z, [0.1, 0, 0.1], [0.36, 0.1, -0.5], 0.042), stuff.bone, z, 1)
}
// 吊り籠を下げた柱と、布を巻かれて吊られた者。
export function gibbet(x: number, y: number, z: number) {
  put(rod(x, y, z, [0, 0, 0], [0, 0, 5], 0.13, 0.11), stuff.timber, z, x, 1)
  put(rod(x, y, z, [0, 0.6, 4.75], [0, -1.7, 4.95], 0.085), stuff.timber, y, z, 1)
  put(rod(x, y, z, [0, 0, 4.1], [0, -0.8, 4.85], 0.06), stuff.timber, y, z, 1)
  const cy = y + 1.45,
    cz = z - 3.1
  put(rod(x, cy, cz, [0, 0, 0.95], [0, 0, 1.8], 0.03), stuff.iron)
  const r = Math.hypot(x, cy),
    a = Math.atan2(cy, x),
    skin = 0.36 - (cz > 0.5 ? (cz - 0.5) * 0.55 : 0)
  put(
    Math.max(
      Math.abs(r - skin) - 0.032,
      Math.abs(fract((a * 8) / TAU) - 0.5) * r * 0.785 - 0.032,
      Math.abs(cz) - 1,
    ),
    stuff.iron,
  )
  for (const q of [-0.95, -0.2, 0.5])
    put(Math.max(Math.abs(r - skin) - 0.045, Math.abs(cz - q) - 0.04), stuff.iron)
  bones(x, cy, cz)
}

// 包んだ遺体を積んだ荷車。
export function cart(x: number, y: number, z: number) {
  const c = Math.cos(0.24),
    s = Math.sin(0.24),
    p = x * c + (z - 0.75) * s,
    q = -x * s + (z - 0.75) * c
  const bed = Math.max(box(p, y, q, 1.3, 0.66, 0.3), -box(p, y, q - 0.1, 1.2, 0.56, 0.32))
  const n = Math.floor(p / 0.24)
  put(bed + (fract(p / 0.24) < 0.14 ? 0.03 : 0), stuff.plank, y, p, chance(n, 2, 2))
  for (const t of [-1, 1]) {
    put(rod(p, y, q, [-1.2, 0.45 * t, -0.2], [-2.3, 0.4 * t, -0.25], 0.055), stuff.timber, p, y, 1)
    const wx = x - 0.25,
      wy = y - t * 0.82,
      wz = z - 0.55,
      r = Math.hypot(wx, wz),
      a = Math.atan2(wz, wx)
    put(Math.max(Math.abs(r - 0.5) - 0.06, Math.abs(wy) - 0.055), stuff.timber, a, r, 2)
    put(
      Math.max(
        Math.abs(fract((a * 8) / TAU) - 0.5) * r * 0.785 - 0.036,
        r - 0.5,
        Math.abs(wy) - 0.036,
      ),
      stuff.timber,
      r,
      a,
      2,
    )
    put(Math.max(r - 0.1, Math.abs(wy) - 0.1), stuff.iron)
  }
  for (let i = 0; i < 4; i++) {
    const cx = p + 0.08 * i,
      cy = y - (i === 3 ? 0.05 : -0.36 + 0.35 * i),
      cz = q - 0.14 - (i === 3 ? 0.27 : i === 1 ? 0.05 : 0),
      head = i % 2 ? 0.86 : -0.86
    let d = egg(cx, cy, cz, 0.95, 0.2, 0.18)
    d = melt(d, egg(cx - head, cy, cz - 0.03, 0.17, 0.14, 0.15), 0.1)
    put(d + (Math.abs(fract(cx / 0.3) - 0.5) > 0.4 ? 0.035 : 0), stuff.linen)
  }
  // 荷台から垂れた腕
  put(rod(p, y, q, [0.5, 0.6, 0.25], [0.62, 0.86, -0.1], 0.05), stuff.pallor)
  put(rod(p, y, q, [0.62, 0.86, -0.1], [0.6, 0.88, -0.42], 0.045), stuff.pallor)
}
export function barrel(x: number, y: number, z: number) {
  const r = 0.32 + 0.07 * Math.cos((z - 0.5) * 2.8),
    a = Math.atan2(y, x),
    l = Math.hypot(x, y)
  const d = Math.max(l - r, Math.abs(z - 0.5) - 0.5, -Math.max(l - 0.26, 0.86 - z))
  put(
    d + (fract(a * 2.2) < 0.1 ? 0.03 : 0),
    stuff.plank,
    z,
    a * 0.35,
    chance(Math.floor(a * 2.2), 1, 1),
  )
  for (const q of [0.14, 0.4, 0.66, 0.9])
    put(
      Math.max(
        Math.abs(l - 0.33 - 0.07 * Math.cos((q - 0.5) * 2.8)) - 0.035,
        Math.abs(z - q) - 0.035,
      ),
      stuff.iron,
    )
}
export function crate(x: number, y: number, z: number) {
  const s = 0.38,
    q = z - s
  const n = Math.floor(z / 0.2)
  put(
    box(x, y, q, s * 0.9, s * 0.9, s * 0.9) + (fract(z / 0.2) < 0.13 ? 0.02 : 0),
    stuff.plank,
    x + y,
    z,
    chance(n, 1, 1),
  )
  const a = Math.abs(x),
    b = Math.abs(y),
    c = Math.abs(q)
  put(
    Math.max(
      box(x, y, q, s, s, s),
      s * 0.78 - Math.max(Math.min(a, b), Math.min(b, c), Math.min(a, c)),
    ),
    stuff.timber,
    x + y,
    z,
    1,
  )
}
export const boulder = (size: number, seed: number) => (x: number, y: number, z: number) => {
  const a = seed * 1.3,
    p = x * Math.cos(a) - y * Math.sin(a),
    q = x * Math.sin(a) + y * Math.cos(a)
  put(
    box(p, q, z - size * 0.45, size, size * 0.75, size * 0.55) -
      0.02 +
      (cloud(x * 5, y * 5, z * 5 + seed) - 0.5) * 0.09,
    stuff.stone,
    p,
    z,
    chance(seed, 1, 1),
  )
}
export const joist = (length: number) => (x: number, y: number, z: number) =>
  put(rod(x, y, z, [0, 0, 0.1], [length, 0, 0.1], 0.1), stuff.timber, x, y, 1)

// 骨を大地に縛る太い鎖。環を互い違いに並べる。
export function chain(to: P, sag: number) {
  const long = Math.hypot(to[0], to[1], to[2]) * 1.03,
    flat = Math.hypot(to[0], to[1])
  const link = 0.56
  return (x: number, y: number, z: number) => {
    const t = clamp((x * to[0] + y * to[1]) / (flat * flat))
    const side = (x * to[1] - y * to[0]) / flat,
      rise = (z - to[2] * t + sag * 4 * t * (1 - t)) * (flat / long)
    const n = (t * long) / link,
      odd = Math.floor(n) & 1,
      along = (fract(n) - 0.5) * link
    const a = odd ? side : rise,
      b = odd ? rise : side
    const ring = Math.hypot(Math.max(Math.abs(along) - 0.15, 0), a) - 0.17
    put(Math.max(Math.abs(ring) - 0.065, Math.abs(b) - 0.065), stuff.iron, 0, 0, odd)
    put(rod(x, y, z, [0, 0, -0.2], [-0.12, 0, 0.75], 0.13, 0.17), stuff.iron, 0, 0, 0.1)
    put(tube(x + 0.12, y, z - 0.75, 0.27, 0.07), stuff.iron, 0, 0, 0.8)
  }
}
export function crow(x: number, y: number, z: number) {
  put(rod(x, y, z, [-0.12, 0, 0.13], [0.08, 0, 0.2], 0.05, 0.085), stuff.hide)
  put(egg(x - 0.14, y, z - 0.29, 0.065, 0.055, 0.06), stuff.hide)
  put(rod(x, y, z, [0.18, 0, 0.29], [0.28, 0, 0.26], 0.028, 0.012), stuff.iron, 0, 0, 0.6)
  put(rod(x, y, z, [-0.12, 0, 0.13], [-0.32, 0, 0.07], 0.05, 0.03), stuff.hide)
}
// 車輪刑の柱。骸を載せたまま立つ。
export function wheel(x: number, y: number, z: number) {
  put(rod(x, y, z, [0, 0, -0.2], [0.1, 0.05, 2.75], 0.12, 0.09), stuff.timber, z, x, 1)
  const px = x - 0.1,
    py = y - 0.05,
    q = z - 2.8 - px * 0.24 + py * 0.12
  const r = Math.hypot(px, py),
    a = Math.atan2(py, px)
  put(Math.max(Math.abs(r - 0.92) - 0.075, Math.abs(q) - 0.06), stuff.timber, a, r, 1)
  put(
    Math.max(
      Math.abs(fract((a * 8) / TAU) - 0.5) * r * 0.785 - 0.05,
      r - 0.92,
      Math.abs(q) - 0.045,
    ),
    stuff.timber,
    r,
    a,
    2,
  )
  put(egg(px, py - 0.05, q - 0.16, 0.42, 0.2, 0.14), stuff.linen)
  put(egg(px - 0.5, py - 0.05, q - 0.17, 0.13, 0.12, 0.13), stuff.bone, 0, 1)
  for (const [u, v] of [
    [-0.8, 0.5],
    [-0.75, -0.55],
    [0.35, 0.85],
    [0.3, -0.85],
  ] as const) {
    put(rod(px, py, q, [u * 0.4, v * 0.2, 0.14], [u, v, 0.12], 0.055, 0.04), stuff.bone, 0, 1)
    put(rod(px, py, q, [u, v, 0.12], [u * 1.12, v * 1.15, -0.5], 0.045, 0.03), stuff.bone, 0, 1)
  }
  crow(-(x - 0.6), y + 0.55, z - 2.95)
}
// 晒した首と、槍の列
export function pikes(x: number, y: number, z: number) {
  for (const [px, py, lean, tall] of [
    [-0.8, 0.1, -0.1, 2.3],
    [0, -0.15, 0.05, 2.7],
    [0.75, 0.15, 0.16, 2.1],
  ] as const) {
    const tx = px + lean * tall
    put(rod(x, y, z, [px, py, -0.1], [tx, py, tall], 0.055, 0.045), stuff.timber, z, x, 1)
    put(
      rod(x, y, z, [tx, py, tall], [tx + lean * 0.3, py, tall + 0.36], 0.05, 0.015),
      stuff.iron,
      0,
      0,
      0.8,
    )
    const skull = egg(x - tx, y - py - 0.02, z - tall + 0.08, 0.15, 0.17, 0.18)
    const eye = Math.hypot(Math.abs(x - tx) - 0.06, y - py - 0.18, z - tall + 0.08) - 0.05
    put(Math.max(skull, -eye), stuff.bone, 0, 1)
    put(Math.max(tube(x - tx, y - py, z - tall + 0.32, 0.08, 0.12), -1), stuff.gore)
  }
}
export function railing(x: number, y: number, z: number) {
  const n = Math.floor(x / 0.3),
    p = (fract(x / 0.3) - 0.5) * 0.3,
    gone = chance(n, 4, 4) > 0.86
  if (gone || Math.abs(x) > 2.4) put(1, stuff.iron)
  else {
    const tall = 1.55 + (n % 4 === 0 ? 0.25 : 0)
    put(Math.max(Math.hypot(p, y) - 0.035, z - tall), stuff.iron, 0, 0, 0.2)
    put(
      Math.max(
        Math.hypot(p, y) - 0.075 + Math.max(0, z - tall) * 0.33,
        tall - 0.02 - z,
        z - tall - 0.24,
      ),
      stuff.iron,
      0,
      0,
      0.8,
    )
  }
  for (const q of [0.3, 1.25]) put(box(x, y, z - q, 2.4, 0.04, 0.045), stuff.iron, 0, 0, 0.4)
  put(box(x, y, z - 0.1, 2.5, 0.16, 0.16), stuff.stone, x, z, fract(x / 0.8) < 0.08 ? -1 : 0.4)
}
// 布で巻いて積んだ遺体
export function heap(x: number, y: number, z: number) {
  for (let i = 0; i < 8; i++) {
    const low = i < 5,
      turn = (chance(i, 1, 9) - 0.5) * 0.5
    const px = x - (chance(i, 2, 9) - 0.5) * 0.4,
      py = y - (low ? (i - 2) * 0.42 : (i - 6) * 0.44)
    const u = px * Math.cos(turn) + py * Math.sin(turn),
      v = -px * Math.sin(turn) + py * Math.cos(turn),
      w = z - (low ? 0.2 : 0.52),
      head = i & 1 ? 0.8 : -0.8
    let d = egg(u, v, w, 0.92, 0.22, 0.2)
    d = melt(d, egg(u - head, v, w - 0.02, 0.17, 0.15, 0.16), 0.1)
    put(d + (Math.abs(fract(u / 0.34) - 0.5) > 0.4 ? 0.04 : 0), stuff.linen)
  }
  crow(x - 0.5, y + 0.3, z - 0.72)
}
