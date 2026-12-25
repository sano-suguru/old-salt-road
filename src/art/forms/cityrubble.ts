import { chance, clamp, cloud, fract } from '../grain.ts'
import { box, put, stuff } from '../shapes.ts'
import { type Shape, beam, tiles, lay, boards } from './city.ts'

// 崩れた石と梁の山。中央ほど高く、大きな石を下に、折れた梁を上に積む。
// wide と deep は半分の広さ、high は山の高さ。
export function debris(
  cx: number,
  cy: number,
  wide: number,
  deep: number,
  high: number,
  seed: number,
  stones = 26,
  beams = 5,
): Shape {
  const mound = (x: number, y: number) => {
    const l = Math.hypot((x - cx) / wide, (y - cy) / deep)
    return high * clamp(1.08 - l + (cloud(x * 0.8, y * 0.8, seed) - 0.5) * 0.7) ** 1.2 - 0.12
  }
  const list = Array.from({ length: stones }, (_, i) => {
    const a = i * 2.4 + chance(i, 1, seed),
      r = Math.sqrt((i + 0.5) / stones) * (0.86 + 0.2 * chance(i, 2, seed))
    const x = cx + Math.cos(a) * r * wide,
      y = cy + Math.sin(a) * r * deep
    const size = (0.17 + 0.2 * chance(i, 3, seed) ** 2) * (i < 6 ? 1.25 : 1)
    const turn = chance(i, 4, seed) * 6.3,
      tip = (chance(i, 5, seed) - 0.5) * 1.1
    return {
      x,
      y,
      z: Math.max(0, mound(x, y)) + size * 0.25,
      a: size * (1 + 0.6 * chance(i, 6, seed)),
      b: size * 0.8,
      c: size * 0.62,
      s: Math.sin(turn),
      k: Math.cos(turn),
      p: Math.sin(tip),
      q: Math.cos(tip),
      id: chance(i, 7, seed),
    }
  })
  const poles = Array.from({ length: beams }, (_, i) => {
    const a = chance(i, 11, seed) * 6.3,
      x = cx + (chance(i, 12, seed) - 0.5) * wide,
      y = cy + (chance(i, 13, seed) - 0.5) * deep,
      l = 0.7 + chance(i, 14, seed) * 0.8,
      z = Math.max(0.1, mound(x, y)) + 0.1
    const rise = (chance(i, 15, seed) - 0.3) * 0.9
    return [
      [x - Math.cos(a) * l, y - Math.sin(a) * l, z - rise * 0.5] as const,
      [x + Math.cos(a) * l, y + Math.sin(a) * l, z + rise] as const,
    ] as const
  })
  // 0.5 m の升ごとに、届く石だけを引く。
  const grid = 0.5,
    near = new Map<number, typeof list>()
  const pick = (x: number, y: number) => {
    const i = Math.floor(x / grid),
      j = Math.floor(y / grid),
      key = i * 1024 + j
    let l = near.get(key)
    if (!l)
      near.set(
        key,
        (l = list.filter((s) => Math.hypot(s.x - (i + 0.5) * grid, s.y - (j + 0.5) * grid) < 1.4)),
      )
    return l
  }
  return (x, y, z) => {
    if (Math.abs(x - cx) > wide + 1.8 || Math.abs(y - cy) > deep + 1.8 || z > high + 2.2) return
    const top = mound(x, y),
      over = z - top
    put(
      over * 0.75 + (Math.abs(over) < 0.6 ? (cloud(x * 4, y * 4, z * 4) - 0.5) * 0.16 : 0),
      stuff.rubble,
      0,
      0,
      0.4,
    )
    if (over < -0.7) return
    for (const s of pick(x, y)) {
      const u = x - s.x,
        v = y - s.y,
        w = z - s.z
      if (u * u + v * v + w * w > 1.4) continue
      const p = u * s.k + v * s.s,
        q = v * s.k - u * s.s,
        r = p * s.q + w * s.p,
        t = w * s.q - p * s.p
      const d = box(r, q, t, s.a, s.b, s.c)
      put(
        Math.max(d, Math.abs(r) * 0.6 + Math.abs(q) * 0.6 + Math.abs(t) * 0.5 - s.a * 0.92),
        s.id > 0.78 ? stuff.dressed : stuff.stone,
        r,
        t,
        0.2 + s.id * 0.7,
      )
    }
    for (const [i, [a, b]] of poles.entries()) beam(x, y, z, a, b, 0.075, i)
  }
}

// 傾いて残った面。原点を (cx, cy, cz)、turn を水平の向き、tip を倒れた角度とする座標へ直す。
export const tilt = (cx: number, cy: number, cz: number, turn: number, tip: number) => {
  const c = Math.cos(turn),
    s = Math.sin(turn),
    k = Math.cos(tip),
    t = Math.sin(tip)
  return (x: number, y: number, z: number) => {
    const u = (x - cx) * c + (y - cy) * s,
      v = (y - cy) * c - (x - cx) * s,
      w = z - cz
    return [u, v * k + w * t, w * k - v * t] as const
  }
}

const ragged = (u: number, v: number, seed: number) => (cloud(u * 1.3, v * 1.3, seed) - 0.5) * 1.1

// 裏返らずに落ちた屋根。縁は折れて、垂木が先に出る。
export const fallenRoof = (
  at: ReturnType<typeof tilt>,
  half: number,
  deep: number,
  seed: number,
): Shape => {
  return (x, y, z) => {
    const [u, v, w] = at(x, y, z)
    if (Math.abs(u) > half + 1.1 || Math.abs(v) > deep + 1.1 || Math.abs(w) > 1) return
    const edge =
      Math.max(Math.abs(u) - half, Math.abs(v) - deep) +
      (Math.abs(w) < 0.5 ? ragged(u, v, seed) : -0.4)
    tiles(w, v + 9, u, edge, seed, 0.6)
    const n = Math.floor(u / 0.75)
    put(
      Math.max(
        Math.abs(fract(u / 0.75) - 0.5) * 0.75 - 0.065,
        Math.abs(w + 0.22) - 0.08,
        Math.abs(v) - deep - 0.5 * chance(n, 2, seed),
        Math.abs(u) - half,
      ),
      stuff.timber,
      v,
      u,
      n,
    )
  }
}

// 倒れかけた木組みの壁。
export const fallenWall = (
  at: ReturnType<typeof tilt>,
  half: number,
  high: number,
  seed: number,
): Shape => {
  return (x, y, z) => {
    const [u, v, w] = at(x, y, z)
    if (Math.abs(u) > half + 1.2 || Math.abs(w) > high + 1.2 || Math.abs(v) > 1.2) return
    const edge = Math.max(Math.abs(u) - half, Math.abs(w) - high),
      torn = edge + (Math.abs(v) < 0.5 ? ragged(u, w, seed) * 0.8 : -0.3)
    const hole = Math.max(Math.abs(u - half * 0.3) - 0.42, Math.abs(w - 0.1) - 0.5)
    put(Math.max(Math.abs(v) - 0.09, torn, -hole), stuff.plaster, u, w, seed)
    const frame = Math.min(
      Math.abs(fract(u / 1.1 + 0.5) - 0.5) * 1.1 - 0.085,
      Math.abs(Math.abs(w) - high + 0.1) - 0.1,
      Math.abs(w - 0.72) - 0.06,
      Math.abs(w + 0.55) - 0.06,
      Math.abs(hole) - 0.06,
    )
    put(
      Math.max(Math.abs(v) - 0.13, frame, edge, torn - 0.35, -hole),
      stuff.timber,
      frame,
      u + w,
      seed,
    )
  }
}

// 段々に欠けて残った石壁。y の向きに立つ。
export const stub =
  (x0: number, x1: number, y: number, high: number, seed: number, flip = false): Shape =>
  (px, py, z) => {
    const x = flip ? py : px,
      v = (flip ? px : py) - y,
      mid = (x0 + x1) / 2,
      half = (x1 - x0) / 2
    if (Math.abs(x - mid) > half + 0.9 || Math.abs(v) > 1.1 || z > high + 1.2) return
    const n = Math.floor(x / 0.55),
      top = high * clamp(1.7 * cloud(n * 0.31, seed, 1) - 0.3) + 0.3 * chance(n, 2, seed) + 0.15
    lay(Math.max(Math.abs(x - mid) - half, Math.abs(v) - 0.2, z - top), x, z + 1, seed)
  }

export const floorboards =
  (at: ReturnType<typeof tilt>, half: number, deep: number, seed: number): Shape =>
  (x, y, z) => {
    const [u, v, w] = at(x, y, z)
    if (Math.abs(u) > half + 1 || Math.abs(v) > deep + 1 || Math.abs(w) > 1) return
    const n = Math.floor(v / 0.26)
    boards(
      Math.max(
        Math.abs(w) - 0.05,
        Math.abs(v) - deep,
        Math.abs(u) - half * (0.7 + 0.3 * chance(n, 6, seed)),
      ),
      u,
      v,
      seed,
    )
  }
