import type { Form } from '../bake.ts'
import { chance, clamp, cloud, grain } from '../grain.ts'
import { box, hull, put, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'

const TAU = Math.PI * 2
// 骨が地面を突き破った跡。土が骨に沿って盛り上がり、割れた敷石が外へめくれて立つ。
// rx, ry は骨の根元の半径、reach は割れが届く幅、high は土の盛り上がり。
export type Upheaval = {
  x?: number
  y?: number
  rx: number
  ry: number
  reach: number
  high: number
  seed: number
  // めくれた物。敷石のある通りでは stone、野では根の張った土くれと岩。
  paved?: boolean
}
type Hull = ReturnType<typeof hull>
type Slab = {
  x: number
  y: number
  c: number
  s: number
  // 内側の縁が持ち上がる角度の、余弦と正弦。
  tc: number
  ts: number
  w: number
  l: number
  t: number
  lift: number
  yaw: number
  id: number
  far: number
  // 割れた岩。平たい板の代わりに使う。
  rock?: Hull
}
export function upheave(o: Upheaval): Form {
  const { x: x0 = 0, y: y0 = 0, rx, ry, reach, high, seed, paved = false } = o,
    round = Math.PI * (rx + ry),
    slabs: Slab[] = []
  // 骨に寄り掛かって立つ列、半ば起きた列、浮いただけの列。
  for (const [row, out, tilt, size] of [
    [0, 0.12, 0.95, 0.42],
    [1, 0.42, 0.5, 0.46],
    [2, 0.78, 0.16, 0.44],
  ] as const) {
    const count = Math.max(5, Math.round((round + row * reach * 2) / (size * (paved ? 2.5 : 3.4))))
    for (let i = 0; i < count; i++) {
      const q = (k: number) => chance(i + row * 40, k, seed)
      // 土がそのまま盛り上がっているだけの所を残す。
      if (q(1) < (paved ? 0.16 : 0.2)) continue
      const a = ((i + 0.7 * (q(2) - 0.5)) / count) * TAU,
        e = reach * out + 0.24 * (q(3) - 0.5),
        c = Math.cos(a),
        s = Math.sin(a),
        // 楕円の縁に沿わせる。
        k = 1 / Math.hypot(c / rx, s / ry) + e,
        lean = tilt * (0.65 + 0.7 * q(4)),
        l = size * (0.62 + 0.5 * q(6))
      const w = size * (0.55 + 0.6 * q(5)) * (paved ? 1 : 1.25)
      slabs.push({
        x: x0 + c * k,
        y: y0 + s * k,
        c,
        s,
        tc: Math.cos(lean),
        ts: Math.sin(lean),
        w,
        l,
        t: paved ? 0.05 + 0.025 * q(7) : 0.075 + 0.05 * q(7),
        lift: high * Math.max(0, 1 - e / reach) ** 1.5 * 0.7 + Math.sin(lean) * l * 0.55,
        yaw: (q(8) - 0.5) * 0.9,
        id: q(9),
        far: size * 1.7,
        ...(!paved &&
          q(9) <= 0.62 && {
            rock: hull(l * 1.05, w * 0.95, 0.24 + 0.1 * q(7), i + row * 40 + seed, 8),
          }),
      })
    }
  }
  return (x, y, z) => {
    if (z > high + 1.1) return
    const px = x - x0,
      py = y - y0,
      l = Math.hypot(px, py),
      a = Math.atan2(py, px),
      e = l - 1 / Math.hypot(Math.cos(a) / rx, Math.sin(a) / ry)
    if (e > reach * 1.7 + 0.5) return
    const soft = cloud(x * 1.1, y * 1.1, seed),
      t = clamp(e / (reach * (0.75 + 0.5 * soft))),
      // 外へ走る割れ目。根元ほど広く開く。
      wild =
        (a / TAU) * 11 +
        0.7 * (cloud(x * 0.8, y * 0.8, seed + 3) - 0.5) +
        0.16 * Math.sin(l * 6 + seed) +
        0.1 * Math.sin(l * 15),
      n = ((Math.round(wild) % 11) + 11) % 11,
      far = chance(n, 1, seed) < 0.36 ? 0 : reach * (0.9 + 0.8 * chance(n, 2, seed)),
      ray = Math.abs(wild - Math.round(wild)) * (l / 1.75),
      open = 0.12 * clamp(1 - e / Math.max(far, 0.01)),
      split = ray < open && e > 0.05
    const top =
      high * (1 - t) ** 1.7 * (0.72 + 0.56 * soft) +
      0.09 * (grain(x * 6, y * 6, seed) - 0.4) * (1 - t) -
      0.05 * t
    if (top > -0.02 || e < reach)
      put(
        (z - top + (split ? 0.16 : 0)) * 0.72,
        split ? stuff.dark : stuff.earth,
        0,
        0,
        0.3 + 0.4 * soft,
      )
    // 盛り上がりの外まで続く細いひび。
    if (e > reach * 0.7 && open > 0)
      put(Math.max(z - 0.02, -0.12 - z, ray - open - 0.014), stuff.dark)
    for (const b of slabs) {
      const dx = x - b.x,
        dy = y - b.y
      if (dx * dx + dy * dy > b.far) continue
      const u0 = dx * b.c + dy * b.s,
        v0 = dy * b.c - dx * b.s,
        v = v0 - b.yaw * u0,
        u = u0 + b.yaw * v0,
        w = z - b.lift,
        // u は外向き。内側の縁が上がる。
        p = u * b.tc - w * b.ts,
        h = u * b.ts + w * b.tc
      const chip =
        0.07 * (cloud(u * 4 + b.id * 9, v * 4, 1) - 0.5) +
        0.1 * Math.max(0, Math.abs(v) + Math.abs(p) - b.w * 1.5)
      if (paved)
        put((box(p, v, h, b.l, b.w, b.t) + chip) * 0.85, stuff.stone, p, v, 0.15 + 0.75 * b.id)
      else if (b.rock) put((b.rock(p, v, h) + chip * 0.4) * 0.85, stuff.crag, 1, b.id)
      else put((box(p, v, h, b.l, b.w, b.t) - 0.03 + chip * 1.6) * 0.8, stuff.earth, 0, 0, b.id)
      // 立った石の裏に、引きずられた土が残る。
      if (paved && b.ts > 0.35)
        put(
          Math.max(box(p, v, h + b.t + 0.03, b.l * 0.8, b.w * 0.8, 0.04) + chip * 1.5, z - 0.7) *
            0.8,
          stuff.tint,
          tone.earth,
          0.2 + 0.2 * b.id,
          1,
        )
    }
  }
}
