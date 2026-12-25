import type { Spot } from '../core/math.ts'
import { partOf, type Item, type Site } from '../world/site.ts'
import type { Space } from '../world/space.ts'
import { rays } from './shaders/common.ts'

// 目を遮る背の高い草と葦。当たり判定を持たないので、箱とは別に、草むらを抜ける長さで調べる。
const kinds = new Set([
  'tallGrass',
  'tallGrassB',
  'reeds',
  'reedsB',
  'cattail',
  'wheat',
  'wheatDead',
])
// 地面に生えそろった草の高さと濃さ。
const meadow = { reeds: [0.7, 0.6], wild: [0.4, 0.4] } as const
// この長さの草を挟むと見えなくなる。
const depth = 1.3
const cell = 0.5,
  side = 16,
  step = 0.4
const spokes = 128
type Eye = Spot & { layer: number; z: number }
type Patch = Float32Array | undefined

export class Thicket {
  private site?: Site
  private patches = new Map<number, Patch>()
  private grown = new Map<number, number>()
  private far = new Float32Array(spokes)
  private budget = 0

  // 草の先の高さ。何もない所は大きな負の値。
  private top(site: Site, x: number, y: number) {
    const i = Math.floor(x / cell),
      j = Math.floor(y / cell),
      pi = Math.floor(i / side),
      pj = Math.floor(j / side),
      key = pi * 8192 + pj
    if (!this.patches.has(key)) this.patches.set(key, this.sow(site, pi, pj))
    return this.patches.get(key)?.[i - pi * side + (j - pj * side) * side] ?? -999
  }
  private sow(site: Site, pi: number, pj: number): Patch {
    const size = side * cell,
      x0 = pi * size,
      y0 = pj * size,
      found: Item[] = []
    for (const it of site.itemsNear(0, x0 - 2, y0 - 2, x0 + size + 2, y0 + size + 2, new Set()))
      if (kinds.has(it.part)) found.push(it)
    if (!found.length) return undefined
    const patch = new Float32Array(side * side).fill(-999)
    for (const it of found) {
      const { lo, hi } = partOf(it.part),
        // 株の端はまばらなので、少し内側だけを数える。
        r = ((hi[0] - lo[0]) / 2) * 0.75 * it.size,
        top = it.z + hi[2] * 0.88 * it.size
      for (let j = 0; j < side; j++)
        for (let i = 0; i < side; i++) {
          const d = Math.hypot(x0 + (i + 0.5) * cell - it.x, y0 + (j + 0.5) * cell - it.y)
          if (d < r) patch[i + j * side] = Math.max(patch[i + j * side]!, top)
        }
    }
    return patch
  }
  // 地面の草は、目線が低く通る所だけ調べる。
  private low(space: Space, x: number, y: number, z: number) {
    const ground = space.ground(0, x, y)
    if (z > ground + meadow.reeds[0]) return 0
    // 材を引くのは重いので、1 mの升ごとに覚え、1コマに引く数も抑える。
    const i = Math.floor(x),
      j = Math.floor(y),
      key = i * 65536 + j
    let v = this.grown.get(key)
    if (v === undefined) {
      if (this.budget-- <= 0) return 0
      const soil = space.soil(0, i + 0.5, j + 0.5)
      v = soil === 'reeds' ? 1 : soil === 'wild' ? 2 : 0
      this.grown.set(key, v)
    }
    if (!v) return 0
    const [tall, thick] = v === 1 ? meadow.reeds : meadow.wild
    return z < ground + tall ? thick : 0
  }
  private at(space: Space) {
    if (this.site === space.site) return
    this.site = space.site
    this.patches.clear()
    this.grown.clear()
  }
  // 目と相手の間に、姿を隠すだけの草があるか。z は相手の頭の高さ。
  hides(space: Space, eye: Eye, p: Eye) {
    if (eye.layer || p.layer) return false
    this.at(space)
    const dx = p.x - eye.x,
      dy = p.y - eye.y,
      d = Math.hypot(dx, dy)
    let sum = 0
    for (let s = step / 2; s < d; s += step) {
      const t = s / d,
        x = eye.x + dx * t,
        y = eye.y + dy * t,
        z = eye.z + (p.z - eye.z) * t
      sum += step * (z < this.top(space.site, x, y) ? 1 : this.low(space, x, y, z))
      if (sum > depth) return true
    }
    return false
  }
  // 目の高さで見渡した時に、草で見通せなくなる距離。向きごとの表の1行に書き込む。
  sweep(space: Space, eye: Eye, r: number, out: Float32Array, at: number) {
    this.budget = 12
    out.fill(99, at, at + rays * 4)
    if (eye.layer) return
    this.at(space)
    const { far } = this
    let any = false
    for (let k = 0; k < spokes; k++) {
      const a = (k / spokes) * Math.PI * 2,
        dx = Math.cos(a),
        dy = Math.sin(a)
      let sum = 0
      far[k] = r
      for (let s = step / 2; s < r; s += step) {
        if (eye.z < this.top(space.site, eye.x + dx * s, eye.y + dy * s)) sum += step
        if (sum <= depth) continue
        far[k] = s
        any = true
        break
      }
    }
    if (!any) return
    // 隣の向きとならし、草の切れ目を扇形の筋にしない。
    const soft = far.map(
      (v, k) =>
        (far[(k + spokes - 2) % spokes]! +
          far[(k + spokes - 1) % spokes]! * 2 +
          v * 2 +
          far[(k + 1) % spokes]! * 2 +
          far[(k + 2) % spokes]!) /
        8,
    )
    for (let face = 0; face < 4; face++)
      for (let i = 0; i < rays; i++) {
        const slope = ((i + 0.5) * 2) / rays - 1,
          sign = face & 1 ? -1 : 1,
          a = face < 2 ? Math.atan2(slope, sign) : Math.atan2(sign, slope),
          u = (((a / (Math.PI * 2)) % 1) + 1) * spokes,
          k = Math.floor(u),
          v = soft[k % spokes]! + (soft[(k + 1) % spokes]! - soft[k % spokes]!) * (u - k)
        out[at + face * rays + i] = v / Math.hypot(1, slope)
      }
  }
}
