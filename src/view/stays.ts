import type { Thing } from '../render/stage.ts'
import { begun, ends, pose, type Fall, type Stay } from '../world/fall.ts'
import type { Space } from '../world/space.ts'
import type { Game } from '../sim/game.ts'

// 倒れる施設を支えていた綱。倒れ始めに切れ、杭の側は跳ね返り、塔の側は引きずられて落ちる。
// 節の動きは倒れ始めから順に計算して覚えておき、途中から読み込んでも同じ所に出す。
type Vec = [u: number, v: number, h: number]
type Track = { past: Vec[][]; next: Generator<Vec[], void> }
const rate = 30,
  joints = 22,
  // 切れる節。杭から数える。
  cut = 10,
  thick = 0.1
const between = (a: Readonly<Vec>, b: Readonly<Vec>) =>
  Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])

// 部品に付いた点の、傾き始めから t コマ目の所。
function carried(f: Fall, [u, v, h]: Stay['head'], t: number): Vec {
  const at = pose(f, f.pieces[0]!, t),
    c = Math.cos(at.tilt),
    s = Math.sin(at.tilt)
  return [at.u + u * c + h * s, at.v + v, at.h - u * s + h * c]
}
// 残骸に変わった後も、落ち着くまで2秒動かす。
const still = (f: Fall) => ends(f) + 2 * rate
function* swing(f: Fall, stay: Stay, floor: (u: number, v: number) => number) {
  const { foot, head, slack } = stay,
    line = Array.from({ length: joints }, (_, i): Vec => {
      const q = i / (joints - 1)
      return [
        foot[0] + (head[0] - foot[0]) * q,
        foot[1] + (head[1] - foot[1]) * q,
        foot[2] + (head[2] - foot[2]) * q - slack * 4 * q * (1 - q),
      ]
    }),
    was = line.map(([u, v, h]): Vec => [u, v, h]),
    long = line.slice(1).map((p, i) => between(line[i]!, p)),
    snap = Math.round(f.warn * rate),
    end = ends(f)
  for (let t = 0; t <= still(f); t++) {
    const loose = t > snap,
      // 切れた腱は、すぐに縮む。
      short = loose ? 1 - 0.24 * Math.min(1, (t - snap) / 9) : 1
    if (t === snap)
      for (const [i, p] of line.entries()) {
        // 張っていた力で、それぞれの元の端の方へ弾かれる。切れた所に近いほど速い。
        const back = i <= cut,
          to = line[back ? 0 : joints - 1]!,
          far = between(p, to) || 1,
          kick = (back ? i / cut : (joints - 1 - i) / (joints - 2 - cut)) * (back ? 0.3 : 0.16)
        for (const k of [0, 1, 2] as const) was[i]![k] = p[k] - ((to[k] - p[k]) / far) * kick
        // 左右へも振れ、二本が同じ形にならない。
        was[i]![1] -= Math.sign(foot[1]) * kick * 0.4
      }
    for (const [i, p] of line.entries()) {
      const old = was[i]!,
        low = floor(p[0], p[1]) + thick,
        // 地面に着いた所は、擦れて止まる。
        slip = p[2] <= low + 0.02 ? 0.55 : 0.985,
        next: Vec = [
          p[0] + (p[0] - old[0]) * slip,
          p[1] + (p[1] - old[1]) * slip,
          p[2] + (p[2] - old[2]) * 0.985 - 9.8 / rate ** 2,
        ]
      was[i] = p
      line[i] = next
    }
    const top = t < end ? carried(f, head, t) : undefined
    for (let n = 0; n < 40; n++) {
      line[0] = [...foot]
      if (top) line[joints - 1] = [...top]
      for (let i = 0; i < joints - 1; i++) {
        if (loose && i === cut) continue
        const a = line[i]!,
          b = line[i + 1]!,
          d = between(a, b),
          want = long[i]! * short
        // 綱は、伸びる向きにだけ逆らう。
        if (d <= want) continue
        const held = i === 0 ? 0 : 1,
          tied = top && i === joints - 2 ? 0 : 1,
          k = (d - want) / d / Math.max(1, held + tied)
        for (const j of [0, 1, 2] as const) {
          const by = (b[j] - a[j]) * k
          a[j] += by * held
          b[j] -= by * tied
        }
      }
      for (const p of line) p[2] = Math.max(p[2], floor(p[0], p[1]) + thick)
    }
    yield line.map(([u, v, h]): Vec => [u, v, h])
  }
}
function frame({ past, next }: Track, t: number) {
  while (past.length <= t) past.push(next.next().value!)
  return past[t]!
}
const known = new WeakMap<Space, Map<Fall, readonly Track[]>>()
function tracks(space: Space, f: Fall, z: number) {
  const held = known.get(space) ?? new Map<Fall, readonly Track[]>()
  known.set(space, held)
  let list = held.get(f)
  if (!list) {
    const c = Math.cos(f.turn),
      s = Math.sin(f.turn),
      { to, half } = f.hit,
      floor = (u: number, v: number) => {
        const ground = space.ground(0, f.x + c * u - s * v, f.y + s * u + c * v) - z
        // 塔の側は、倒れた骨組みの上に載る。
        return u > 2 && u < to && Math.abs(v) < half ? Math.max(ground, 0.75) : ground
      }
    held.set(f, (list = (f.stays ?? []).map((o) => ({ past: [], next: swing(f, o, floor) }))))
  }
  return list
}
export const strands = ['siegeStrand', 'siegeStrandRag', 'siegeStrandEnd'] as const
export function stays(g: Game, f: Fall, k: number, out: Thing[]) {
  if (!f.stays) return
  const z = f.z ?? g.space.ground(0, f.x, f.y),
    c = Math.cos(f.turn),
    s = Math.sin(f.turn),
    snap = Math.round(f.warn * rate)
  for (const track of tracks(g.space, f, z)) {
    const t = Math.min(still(f), Math.max(0, g.tick + k - g.flag(begun(f)))),
      from = frame(track, Math.floor(t)),
      to = frame(track, Math.ceil(t)),
      q = t % 1,
      line = from.map((p, i): Vec => {
        const n = to[i]!
        return [p[0] + (n[0] - p[0]) * q, p[1] + (n[1] - p[1]) * q, p[2] + (n[2] - p[2]) * q]
      })
    for (let i = 0; i < joints - 1; i++) {
      if (t > snap && i === cut) continue
      // 切れた先は、ほどけた側を外へ向ける。
      const torn = t > snap && (i === cut - 1 || i === cut + 1),
        flip = torn && i > cut,
        a = line[flip ? i + 1 : i]!,
        b = line[flip ? i : i + 1]!,
        [du, dv, dh] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        u = (a[0] + b[0]) / 2,
        v = (a[1] + b[1]) / 2
      out.push({
        part: strands[torn ? 2 : i % 3 === 1 ? 1 : 0],
        x: f.x + c * u - s * v,
        y: f.y + s * u + c * v,
        z: z + (a[2] + b[2]) / 2,
        turn: f.turn + Math.atan2(dv, du),
        tilt: -Math.atan2(dh, Math.hypot(du, dv)),
      })
    }
  }
}
