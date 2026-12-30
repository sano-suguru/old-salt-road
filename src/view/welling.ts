import { chance } from '../art/grain.ts'
import { clamp, mix, TAU } from '../core/math.ts'
import { flowFrame, threadFrame, type Scuffs, type Tint } from '../render/scuffs.ts'
import type { Game } from '../sim/game.ts'
import { lightAt } from '../sim/lamps.ts'
import { quell } from '../sim/quell.ts'
import { rate } from '../sim/state.ts'
import { driven, welling } from '../sim/story.ts'
import { strokes } from '../world/lay/outside.ts'
import { dry } from '../world/land.ts'
import type { Pos, Site } from '../world/site.ts'

// 楔を打つたびに、根元の割れ目から押し出されて広がる神の血。
type Bead = { x: number; y: number; z: number; turn: number; far: number; wide: number }
export type Wedge = {
  id: string
  layer: number
  x: number
  y: number
  z: number
  // 水か血に浸かり、筋になって流れる代わりに、水面が波打って濁る。
  wet: boolean
  runs: readonly (readonly Bead[])[]
}
const pace = 0.17
// 打った回数ごとの、流れが届く長さ（m）。
const reach = [0, 2.4, 3.6, 4.7, 5.7, 8] as const
const stakeFlood: Flood = { count: 9, from: 1.4, long: reach[strokes], broad: 0.24 }
const lasts = { stroke: 2.4, last: 5 } as const
// 根元の岩の下から出て、曲がりながら細くなる流れを決める。壁は越えない。
type Flood = { count: number; from: number; long: number; broad: number }
function flows(g: Game, w: Pos, seed: number, o: Flood) {
  const { space, site } = g,
    room = site.room({ ...w, z: w.z + 0.4 }),
    { count } = o
  return Array.from({ length: count }, (_, k) => {
    const out: Bead[] = [],
      from = ((k + 0.7 * chance(k, 1, seed)) / count) * TAU,
      share = 0.45 + 0.55 * chance(k, 2, seed),
      broad = o.broad * (1 + 1.1 * chance(k, 3, seed) * share)
    let x = w.x + Math.cos(from) * o.from,
      y = w.y + Math.sin(from) * o.from,
      turn = from
    for (let i = 0; i * pace < o.long * share; i++) {
      const z = space.stand(w.layer, x, y, w.z + 0.4)
      if (Math.abs(z - w.z) > 1 || site.room({ layer: w.layer, x, y, z: z + 0.4 }) !== room) break
      const u = (i * pace) / (o.long * share)
      out.push({
        x,
        y,
        z,
        turn,
        // 短い流れほど遅く伸び、打ち終える時にそろって止まる。
        far: (i * pace) / share,
        // 所々の窪みに溜まって広がる。
        wide:
          broad *
          (1.2 - 0.6 * u) *
          (0.78 + 0.4 * chance(i, k, seed + 5) + (chance(i >> 1, k, seed + 6) > 0.84 ? 0.7 : 0)),
      })
      // 低い方へ寄りながら、石の間を縫うように折れる。
      const e = 0.5,
        dip = (a: number, b: number) =>
          space.stand(w.layer, x - a, y - b, z) - space.stand(w.layer, x + a, y + b, z),
        bend = from + (chance(i >> 2, k, seed + 9) - 0.5) * 2.5,
        dx = Math.cos(bend) + clamp(dip(e, 0) * 4, -1, 1),
        dy = Math.sin(bend) + clamp(dip(0, e) * 4, -1, 1)
      const want = Math.atan2(dy, dx)
      turn += Math.atan2(Math.sin(want - turn), Math.cos(want - turn)) * 0.45
      x += Math.cos(turn) * pace
      y += Math.sin(turn) * pace
    }
    return out
  })
}
const known = new WeakMap<Site, Wedge[]>()
export function wedges(g: Game): readonly Wedge[] {
  const old = known.get(g.site)
  if (old) return old
  const all = g.site.items
    .filter((i) => i.part === 'stakeDriven')
    .map((i, n) => {
      const at = {
        id: i.when!.slice('stake/'.length),
        layer: i.layer,
        x: i.x,
        y: i.y,
        z: g.space.stand(i.layer, i.x + 1.6, i.y, i.z + 1),
      }
      const wet = g.space.water(at.layer, at.x, at.y) !== dry
      return Object.assign(at, { wet, runs: wet ? [] : flows(g, at, 40 + n * 13, stakeFlood) })
    })
  known.set(g.site, all)
  return all
}
const since = (g: Game, id: string, k: number) => {
  const at = g.flag(welling(id))
  return at ? (g.tick + k - at) / rate : Infinity
}
// 打ち終えた楔から、光が消えていく範囲。根元から外へ広がる。
export const hush = (g: Game, id: string, k: number) =>
  Math.max(0.01, 48 * clamp((since(g, id, k) - 0.8) / 2.6))
// 押し出された直後は速く、だんだん重く、にじむ速さになる。
export function spread(n: number, t: number) {
  const u = clamp(t / (n >= strokes ? lasts.last : lasts.stroke))
  return mix(reach[n - 1] ?? 0, reach[n] ?? 0, 1 - (1 - u) ** 2.6)
}
// 根元の水に広がる血の、中心、広がり、冷えた度合い。
export function taint(g: Game, k: number): readonly [number, number, number, number] | undefined {
  const { hero } = g.state
  for (const w of wedges(g)) {
    if (!w.wet || w.layer !== hero.layer || Math.hypot(w.x - hero.x, w.y - hero.y) > 24) continue
    // 水が満ちている間は、深い所の濁りは見えない。
    if (g.space.water(w.layer, w.x, w.y) - w.z > 1) continue
    const done = driven(g, w.id),
      n = done ? strokes : g.flag(`stroke/${w.id}`),
      t = since(g, w.id, k)
    if (n) return [w.x, w.y, 1.3 + spread(n, t) * 0.72, done ? clamp((t - 1.2) / 4) : 0]
  }
  return undefined
}
const edge: Tint = [0.045, 0.008, 0.01],
  wet: Tint = [0.125, 0.02, 0.017],
  cold: Tint = [0.075, 0.023, 0.02],
  blend = (a: Tint, b: Tint, t: number): Tint => [
    mix(a[0], b[0], t),
    mix(a[1], b[1], t),
    mix(a[2], b[2], t),
  ]
export function wells(g: Game, out: Scuffs, k: number, beat: number, gore: number) {
  if (gore <= 0) return
  const h = g.state.hero
  for (const w of wedges(g)) {
    if (w.wet || w.layer !== h.layer || Math.hypot(w.x - h.x, w.y - h.y) > 24) continue
    const done = driven(g, w.id),
      n = done ? strokes : g.flag(`stroke/${w.id}`)
    if (!n) continue
    const t = since(g, w.id, k),
      long = spread(n, t),
      // 打った勢いで一度ふくらみ、引いていく。
      swell = 1 + (done ? 0.3 : 0.2) * Math.exp(-t * 1.6),
      still = done ? clamp((t - 1.2) / 4) : 0,
      shown = w.runs.map((run) => run.filter((b) => b.far < long))
    const lay = (grow: number, tint: Tint, alpha: number) =>
      shown.forEach((run, r) =>
        run.forEach((b, i) => {
          // 流れの先は、丸く膨らんだ頭になる。
          const left = long - b.far,
            wide =
              b.wide * swell * grow * clamp(left / 0.25, 0.4, 1) * (1 + 0.35 * Math.exp(-left * 4))
          out.put(flowFrame((r + i) % 2), b, {
            size: wide / 0.42,
            flip: (i & 2) > 0,
            tint,
            alpha,
            rim: 0,
            far: 24,
          })
        }),
      )
    lay(1, edge, 1)
    lay(0.7, blend(wet, cold, still), 0.92)
    // 濡れた面が空の明るさを所々で返し、冷えると黒い皺になる。
    shown.forEach((run, r) =>
      run.forEach((b, i) => {
        if (chance(i, r, 79) > 0.24 || long - b.far < 0.2) return
        out.put(threadFrame, b, {
          size: 0.45 + 0.35 * chance(i, r, 80),
          flip: r % 2 > 0,
          tint: blend([0.36, 0.2, 0.18], edge, still),
          alpha: 0.5 + 0.4 * still,
          rim: 0,
          far: 24,
        })
      }),
    )
    const glow = (1 - clamp((t - 0.6) / 2.2) * (done ? 1 : 0)) * (0.6 + 0.4 * beat)
    if (glow <= 0.02) continue
    const lit = Math.sqrt(lightAt(g, { ...w, layer: w.layer })),
      tint = blend([2.2, 0.5, 0.09], [0.34, 0.07, 0.02], lit)
    shown.forEach((run, r) =>
      run.forEach((b, i) => {
        // 光る筋は所々で途切れさせる。つなげると溶岩に見える。
        if (chance(i >> 1, r, 77) < 0.6) return
        out.put(threadFrame, b, {
          size: 0.55 + 0.4 * chance(i, r, 78),
          flip: i % 2 > 0,
          tint,
          alpha: glow * clamp((long - b.far) / 0.4),
          rim: 0,
          far: 24,
        })
      }),
    )
  }
}

// 倒れた体へ地面の下から集まる血と、手を当てた所から広がる血。地面の割れ目に沿って、細い筋だけが透ける。
type Vessels = { key: string; runs: readonly (readonly Bead[])[] }
const under = new WeakMap<Game, Vessels>()
const vessels = (g: Game, at: Pos, o: Flood) => {
  const key = `${at.layer}/${at.x.toFixed(2)}/${at.y.toFixed(2)}/${o.long}`,
    old = under.get(g)
  if (old?.key === key) return old.runs
  const runs = flows(g, at, 7 + Math.round(at.x * 3 + at.y), o)
  under.set(g, { key, runs })
  return runs
}
const gathering: Flood = { count: 11, from: 0.25, long: 4.6, broad: 0.09 },
  spreading: Flood = { count: 15, from: 0.3, long: quell.far, broad: 0.08 }
// 血の流れる位置を、外から内へ、または内から外へ送る。glow は流れの頭ほど明るい。
export function pulses(g: Game, out: Scuffs, k: number) {
  const h = g.state.hero,
    a = h.act
  if (a?.name === 'rise') {
    const t = (a.t + k) / rate
    // 二度の鼓動で引き寄せ、息を吹き返すころには、体の周りにだけ残る。
    const at = clamp((t + 0.15) / 1.35),
      fade = clamp((3.1 - t) / 1.3),
      throb =
        Math.exp(-Math.max(0, t - 0.27) * 5) * +(t > 0.27) +
        Math.exp(-Math.max(0, t - 0.87) * 4) * +(t > 0.87)
    vesselsOf(g, out, h, gathering, (far) => {
      const edge = gathering.long * (1 - at) ** 1.4
      return (
        fade *
        clamp(1.3 - Math.max(0, far - edge - 0.8) * 0.8) *
        (0.55 + 0.7 * throb) *
        clamp((far - edge * 0.15) / 0.2 + 1)
      )
    })
    return
  }
  const q = g.state.quell
  if (!q || q.layer !== h.layer) return
  const t = (g.tick + k - q.t) / rate
  if (t < 0 || t > 4.2) return
  vesselsOf(g, out, q, spreading, (far) => {
    // 打った瞬間に走り抜け、止まっている間は弱く脈を打って、消える。
    const head = t * 22 - far
    if (head < 0) return 0
    return (
      (0.95 * Math.exp(-head * 0.16) + 0.42 * (0.6 + 0.4 * Math.cos(t * 5.2))) *
      clamp((4.2 - t) / 0.9)
    )
  })
}
function vesselsOf(g: Game, out: Scuffs, at: Pos, o: Flood, glow: (far: number) => number) {
  const lit = Math.sqrt(lightAt(g, at)),
    hot = blend([2.6, 0.72, 0.13], [1.25, 0.3, 0.05], lit)
  vessels(g, at, o).forEach((run, r) =>
    run.forEach((b, i) => {
      const v = glow(b.far)
      if (v < 0.03) return
      // 筋の両脇の土は、湿って暗い。
      out.put(flowFrame((r + i) % 2), b, {
        size: b.wide / 0.42,
        flip: (i & 2) > 0,
        tint: edge,
        alpha: clamp(v * 1.4) * 0.85,
        rim: 0,
        far: 24,
      })
      if (chance(i, r, 91) < 0.18) return
      out.put(threadFrame, b, {
        size: 0.42 + 0.3 * chance(i, r, 92),
        flip: i % 2 > 0,
        tint: hot,
        alpha: clamp(v),
        rim: 0,
        far: 24,
      })
    }),
  )
}
