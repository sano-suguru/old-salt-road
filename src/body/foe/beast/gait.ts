import { clamp, ease, mix, smooth, TAU } from '../../../core/math.ts'
import type { Subject } from '../../subject.ts'
import { advance, approach, type Puppet } from '../../core/puppet.ts'
import type { Vec } from '../../core/rig.ts'
import { legs, sideOf, type Four, type Hold, type Memo } from './pose.ts'

// 四つ足の足運び。歩きは四拍、速足は対角の二本ずつ、全力疾走は後ろ二本、前二本の順に着く。
type Beat = { off: Four<number>; duty: number }
const beats: readonly [Beat, Beat, Beat] = [
  { off: [0.25, 0.75, 0, 0.5], duty: 0.64 },
  { off: [0.5, 1, 0, 0.5], duty: 0.44 },
  { off: [0.42, 0.55, 0, 0.12], duty: 0.27 },
]
// 二本足で歩くときの後ろ脚と、兎のように跳ねる足運び。
const biped: Beat = { off: [0.5, 0, 0, 0.5], duty: 0.6 }
const hops: Beat = { off: [0.5, 0.57, 0, 0.02], duty: 0.26 }
export type Tread = {
  // 歩き、速足、全力疾走で、位相が一周する間に進む距離（m）。
  cycles: readonly [number, number, number]
  // 速足と全力疾走に変わる速さ（m/s）。
  shifts: readonly [number, number]
  lift: readonly [fore: number, hind: number]
  kind?: 'biped' | 'hop'
  // 左前脚から順に、足を置く位置。
  home: Four<readonly [number, number]>
  // 足を持ち上げず引きずる脚。
  drag?: Four<number>
  // 立ち止まっているときに、足を踏み替える幅。
  loose?: number
}
export type Planted = { at: Vec; toe: number; fold: number; down: boolean }
const lerp3 = (a: readonly number[], p: number) =>
  p < 1 ? mix(a[0]!, a[1]!, p) : mix(a[1]!, a[2]!, p - 1)

// 進んだ距離から、足運びの種類と位相を進める。返す値は、全力疾走と速足の度合い。
export function roam(k: Memo, m: Puppet, s: Subject, seconds: number, t: Tread, turning = 7) {
  const size = m.size
  advance(m, s, seconds, () => k.cycle * size, { turning })
  const [trot, gallop] = t.shifts
  const v = m.speed
  // 走り出しの一瞬も遅れないよう、駆ける指示があれば先に切り替える。
  const want = s.running && v > trot * 0.5 ? 2 : v > gallop ? 2 : v > trot ? 1 : 0
  k.pace = k.holds.length ? approach(k.pace, want, 7, m.dt) : want
  k.cycle = lerp3(t.cycles, k.pace)
  return { trot: clamp(1 - Math.abs(k.pace - 1)), gallop: clamp(k.pace - 1) }
}
function beatOf(t: Tread, pace: number, i: number): readonly [off: number, duty: number] {
  if (t.kind === 'biped') return [biped.off[i]!, mix(biped.duty, 0.38, clamp(pace / 1.6))]
  if (t.kind === 'hop') return [hops.off[i]!, hops.duty]
  const [a, b, p] = pace < 1 ? [beats[0], beats[1], pace] : [beats[1], beats[2], pace - 1]
  return [mix(a.off[i]!, b.off[i]!, p), mix(a.duty, b.duty, p)]
}
// 全ての脚の足の置き場所を、体から見た座標で返す。
export function plant(k: Memo, m: Puppet, s: Subject, t: Tread): Planted[] {
  const size = m.size,
    c = Math.cos(m.angle),
    n = Math.sin(m.angle)
  const inward = (w: readonly [number, number]): [number, number] => {
    const x = (w[0] - s.x) / size,
      y = (w[1] - s.y) / size
    return [x * c + y * n, -x * n + y * c]
  }
  const outward = (b: readonly [number, number]): [number, number] => [
    s.x + (b[0] * c - b[1] * n) * size,
    s.y + (b[0] * n + b[1] * c) * size,
  ]
  const speed = Math.hypot(m.vx, m.vy)
  const dir: [number, number] =
    speed > 0.05 ? [(m.vx * c + m.vy * n) / speed, (-m.vx * n + m.vy * c) / speed] : [1, 0]
  const moving = m.speed > 0.1 && m.go > 0.12
  // 利き足は個体で変え、並んだ獣が同じ足から出ないようにする。
  const flip = m.seed & 1
  return legs.map((i): Planted => {
    const [off, duty] = beatOf(t, k.pace, flip ? i ^ 1 : i)
    const u = m.phase / TAU - off - Math.floor(m.phase / TAU - off)
    const long = duty * k.cycle
    const home = t.home[i]
    const fore = i < 2
    const lift = t.lift[fore ? 0 : 1] * (0.7 + 0.3 * k.pace) * (1 - (t.drag?.[i] ?? 0) * 0.85)
    const front: [number, number] = [home[0] + dir[0] * long * 0.5, home[1] + dir[1] * long * 0.5]
    let h: Hold | undefined = k.holds[i]
    if (!h) {
      const x = moving && u < duty ? 0.5 - u / duty : 0
      h = {
        at: outward([home[0] + dir[0] * long * x, home[1] + dir[1] * long * x]),
        from: [...home],
        up: moving && u >= duty,
        shuffle: 0,
      }
      if (h.up) h.from = [home[0] - dir[0] * long * 0.5, home[1] - dir[1] * long * 0.5]
      k.holds[i] = h
    }
    let now = inward(h.at)
    const far = Math.hypot(now[0] - home[0], now[1] - home[1])
    const span = Math.max(long * 0.62, 0.3 * Math.abs(home[0]) + 0.25)
    // 地域の移動などで離れすぎた足は、置き直す。
    if (far > span * 2.2) h.at = outward((now = [...home]))
    else if (far > span) {
      const q = span / far
      now = [home[0] + (now[0] - home[0]) * q, home[1] + (now[1] - home[1]) * q]
      h.at = outward(now)
    }
    if (moving) {
      h.shuffle = 0
      if (u < duty) {
        if (h.up) {
          h.up = false
          // 着いた瞬間から描くまでに体が進んだ分だけ、置き場所を戻す。
          const gone = (u / duty) * long
          h.at = outward((now = [front[0] - dir[0] * gone, front[1] - dir[1] * gone]))
        }
        const q = u / duty
        return {
          at: [now[0], now[1], 0],
          toe: q > 0.72 ? ((q - 0.72) / 0.28) ** 1.5 * 0.85 : 0,
          fold: 0,
          down: true,
        }
      }
      if (!h.up) {
        h.up = true
        h.from = now
      }
      const q = (u - duty) / (1 - duty)
      // 蹴った足は一度残ってから一気に前へ出て、着く直前に地面の速さへ合わせる。
      const e = ease(clamp(q * 1.06))
      const x = mix(h.from[0], front[0], e),
        y = mix(h.from[1], front[1], e)
      h.at = outward([x, y])
      const high = Math.sin(Math.PI * clamp(q) ** 0.85)
      return {
        at: [x, y, lift * high * (0.35 + 0.65 * m.go)],
        toe: 0.95 * (1 - q) ** 1.3 - 0.28 * smooth(0.6, 1, q),
        fold: high * (1 - 0.55 * q) * (0.45 + 0.4 * k.pace),
        down: false,
      }
    }
    // 止まる時に浮いていた足と、体を回して離れた足は、一本ずつ踏み替える。
    if (h.up) {
      h.up = false
      h.from = now
      h.shuffle = 0.4
    }
    const busy = k.holds.some((o, j) => j !== i && o && o.shuffle > 0)
    if (!h.shuffle && !busy && far > (t.loose ?? 0.13)) {
      h.shuffle = 0.001
      h.from = now
    }
    if (h.shuffle > 0) {
      h.shuffle = Math.min(1, h.shuffle + m.dt / 0.26)
      const e = ease(h.shuffle)
      const aim: [number, number] = [home[0] + 0.02 * sideOf(i), home[1]]
      now = [mix(h.from[0], aim[0], e), mix(h.from[1], aim[1], e)]
      h.at = outward(now)
      const z = Math.sin(Math.PI * h.shuffle) * lift * 0.6
      if (h.shuffle >= 1) h.shuffle = 0
      return { at: [now[0], now[1], z], toe: z * 2, fold: z * 2, down: z < 0.005 }
    }
    return { at: [now[0], now[1], 0], toe: 0, fold: 0, down: true }
  })
}
// 動作で地面から離していた足は、離していた先の真下に着き直す。
export function release(k: Memo, m: Puppet, s: Subject, i: number, at: Vec) {
  const h = k.holds[i]
  if (!h) return
  const c = Math.cos(m.angle),
    n = Math.sin(m.angle)
  h.at = [s.x + (at[0] * c - at[1] * n) * m.size, s.y + (at[0] * n + at[1] * c) * m.size]
  h.from = [at[0], at[1]]
}
// 胴の上下と前後の傾き。u は位相の割合。
export type Sway = { rise: number; pitch: number; flex: number; roll: number; nod: number }
export function sway(k: Memo, m: Puppet, kind?: Tread['kind']): Sway {
  const a = m.phase,
    { go } = m
  // 兎は歩くときも、後ろ脚を揃えて跳ねる。
  const hop = kind === 'hop'
  const g = hop ? 0.8 : clamp(k.pace - 1),
    t = hop ? 0 : clamp(1 - Math.abs(k.pace - 1)),
    w = hop ? 0 : clamp(1 - k.pace)
  const near = (at: number) => Math.cos(a - at * TAU)
  return {
    // 疾走は、前脚が離れて四本とも浮く時に最も高く、前脚が着いた時に最も低い。
    rise:
      go *
      (w * 0.012 * Math.cos(2 * a) + t * 0.05 * Math.cos(2 * a - 5.2) + g * 0.075 * near(0.97)),
    pitch: go * (w * 0.025 * Math.sin(2 * a) + t * 0.02 * Math.sin(2 * a) - g * 0.17 * near(0.3)),
    // 正なら背を丸め、後ろ脚を前へ引き寄せる。
    flex: go * (g * near(0.96) + t * 0.12 * Math.cos(2 * a)),
    roll: go * (w * 0.07 + t * 0.02 + g * 0.03) * Math.sin(a + (m.seed & 1 ? Math.PI : 0)),
    nod: go * (w * 0.5 * Math.sin(2 * a - 0.9) + t * 0.25 * Math.sin(2 * a) + g * near(0.72)),
  }
}
