import { chance } from '../art/grain.ts'
import { clamp, mix, toward, type Spot } from '../core/math.ts'
import {
  blotFrame,
  chalkFrame,
  crackFrame,
  seamFrame,
  flowFrame,
  footFrame,
  wingFrame,
  type Scuffs,
  type Tint,
} from '../render/scuffs.ts'
import type { Game } from '../sim/game.ts'
import { burst } from '../sim/foes/giants.ts'
import { lightAt } from '../sim/lamps.ts'
import type { Foe, Mark, Print } from '../sim/state.ts'
import { banks, flanks } from '../world/regions/field/land.ts'
import { ways, type Soil } from '../world/soil.ts'

// 足跡と血痕の色を、古さと地面の材から決める。
const blend = (a: Tint, b: Tint, t: number): Tint => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
  mix(a[2], b[2], t),
]
// 鮮やかな赤から、半時間で濁り、半日で褐色の染みになる。
const fresh: Tint = [0.27, 0.01, 0.014],
  clotted: Tint = [0.115, 0.014, 0.016],
  dried: Tint = [0.06, 0.036, 0.026]
const live: Tint = [0.9, 0.24, 0.04],
  soot: Tint = [0.03, 0.026, 0.03]
export function stain(kind: Mark['kind'], hours: number): { tint: Tint; alpha: number } {
  const set = clamp(hours / 0.7),
    old = clamp((hours - 0.7) / 11)
  if (kind === 'ember')
    return { tint: blend(live, soot, clamp(hours * 3)), alpha: 0.85 - 0.3 * old }
  return { tint: blend(blend(fresh, clotted, set), dried, old), alpha: 0.95 - 0.33 * old }
}
// 窪みの色。湿った地面ほど暗く、縁が盛り上がる。
const hollow: Partial<Record<Soil, { tint: Tint; rim: number }>> = {
  mud: { tint: [0.022, 0.022, 0.032], rim: 0.1 },
  ash: { tint: [0.028, 0.028, 0.038], rim: 0.1 },
  sand: { tint: [0.13, 0.095, 0.07], rim: 0.05 },
  earth: { tint: [0.03, 0.022, 0.024], rim: 0.03 },
  gore: { tint: [0.1, 0.02, 0.02], rim: 0.03 },
  flesh: { tint: [0.12, 0.012, 0.02], rim: 0 },
}
const plain = { tint: [0.06, 0.05, 0.04] as Tint, rim: 0 }
// 足跡を読める濃さ。狩人は、消えかけた跡まで見分ける。
export function legible(p: Pick<Print, 'soil' | 't'>, time: number, hunter: boolean) {
  const { mark, keep } = ways[p.soil],
    left = 1 - (time - p.t) / (keep * (hunter ? 1 : 0.55))
  if (left <= 0) return 0
  return clamp(left * 2.4) * mix(hunter ? 0.72 : 0.5, hunter ? 0.98 : 0.86, mark)
}
// 飛ぶ敵の影。高いほど大きく薄く、降りてくるほど小さく濃くなり、襲われる所と向きが読める。
export function shadows(g: Game, out: Scuffs, place: (f: Foe) => Place) {
  const h = g.state.hero
  for (const f of g.active) {
    if (f.kind !== 'wyvern' || f.dead !== undefined || f.layer !== h.layer) continue
    const p = place(f)
    if (p.aloft < 0.5 || Math.hypot(p.x - h.x, p.y - h.y) > 40) continue
    const up = clamp(p.aloft / 15)
    out.put(
      wingFrame,
      { x: p.x, y: p.y, z: g.space.ground(f.layer, p.x, p.y), turn: p.facing },
      {
        size: 1.15 + up * 0.75,
        flip: false,
        tint: [0.01, 0.012, 0.02],
        alpha: mix(0.8, 0.45, up),
        rim: -1,
        far: 44,
      },
    )
  }
}
// 床下から突き上げる者の真上。割れ目が足元から広がり、広がりきった時に飛び出す。
export function cracks(g: Game, out: Scuffs) {
  const h = g.state.hero
  for (const f of g.active) {
    if (f.kind !== 'bowel' || f.dead !== undefined || f.layer !== h.layer) continue
    // 傷ついて逃げ込んだ穴は、開いたまま残る。
    if (
      f.form['holeX'] !== undefined &&
      Math.hypot(f.form['holeX'] - h.x, f.form['holeY']! - h.y) < 20
    ) {
      const x = f.form['holeX'],
        y = f.form['holeY']!
      out.put(
        crackFrame,
        { x, y, z: g.space.stand(f.layer, x, y, f.z), turn: 1.1 },
        { flip: false, rim: 0.12, far: 20, size: 1.7, tint: [0.012, 0.006, 0.008], alpha: 0.92 },
      )
    }
    const t = f.act?.name === 'rear' ? 1 : clamp((f.form['wait'] ?? 0) / burst)
    if (!t || Math.hypot(f.x - h.x, f.y - h.y) > 20) continue
    const p = { x: f.x, y: f.y, z: g.space.stand(f.layer, f.x, f.y, f.z), turn: 0 },
      size = 0.7 + 1.1 * t,
      base = { flip: false, rim: 0.12, far: 20 }
    out.put(crackFrame, p, { ...base, size, tint: [0.012, 0.006, 0.008], alpha: 0.92 })
    // 裂け目の底に、神の血が見えてくる。暗い所では光って足元を知らせ、明るい所では濡れた赤に沈む。
    const lit = Math.sqrt(lightAt(g, { ...p, layer: f.layer })),
      tint = blend([2, 0.48, 0.1], [0.13, 0.012, 0.01], lit)
    out.put(seamFrame, p, { ...base, size, tint, alpha: 0.2 + 0.75 * t })
  }
}
type Place = { x: number; y: number; facing: number; aloft: number }
// 土手や車輪の脇の踏み跡は地面に重ねるだけ。足音や草に隠れられる場所を変えない。
function worn(g: Game, out: Scuffs, path: readonly Spot[], bank: boolean) {
  const h = g.state.hero,
    lip = path.at(-1)!,
    turn = toward(path[0]!, lip)
  for (let i = 0; i < path.length; i++) {
    const p = path[i]!
    if (Math.abs(p.x - h.x) > 16 || Math.abs(p.y - h.y) > 16) continue
    const z = g.space.ground(0, p.x, p.y)
    out.put(
      flowFrame(i),
      { ...p, z, turn: i * 1.5 },
      {
        size: 0.95 + chance(i, 3, 6) * 0.24,
        flip: false,
        tint: bank ? [0.28, 0.16, 0.08] : [0.31, 0.2, 0.11],
        alpha: bank ? 0.55 : 0.43,
        rim: 0,
        far: 15,
      },
    )
    if (!bank) continue
    // 上り口の小片から、泥を引きずった筋が、縁に覗く白い岩まで続く。
    if (i === 2 || p === lip)
      out.put(
        chalkFrame,
        { ...p, z, turn: turn - Math.PI / 2 + 0.4 * (chance(p.x, p.y, 2) - 0.5) },
        {
          size: p === lip ? 2.05 : 1.3,
          flip: p !== lip,
          tint: [0.84, 0.8, 0.69],
          alpha: 0.92,
          rim: 0.08,
          far: 15,
        },
      )
    else if (i % 2) {
      // 滑って泥を引いた溝に、石の粉が付いた靴底の跡が左右交互に残る。
      const left = i % 4 === 1,
        step = { ...p, z, turn: turn + (left ? 0.2 : -0.15) }
      out.put(footFrame('drag'), step, {
        size: 1.68,
        flip: left,
        tint: [0.06, 0.04, 0.025],
        alpha: 0.82,
        rim: 0.12,
        far: 15,
      })
      out.put(footFrame('boot'), step, {
        size: 1.25,
        flip: left,
        tint: [0.77, 0.67, 0.5],
        alpha: 0.68 + 0.22 * chance(p.x, p.y, 3),
        rim: 0,
        far: 15,
      })
    }
  }
}
export const range = { hunter: 26, other: 11 } as const
export function marks(g: Game, out: Scuffs, gore: number) {
  out.clear()
  const { state } = g,
    h = state.hero,
    hunter = h.cls === 'hunter',
    far = hunter ? range.hunter : range.other
  const close = (p: { layer: number; x: number; y: number; z: number }, r: number) =>
    p.layer === h.layer &&
    Math.abs(p.x - h.x) < r &&
    Math.abs(p.y - h.y) < r &&
    Math.abs(p.z - h.z) < 8
  if (!h.layer && state.region === 'field') {
    for (const path of flanks) worn(g, out, path, false)
    for (const path of banks) worn(g, out, path, true)
  }
  for (const p of state.prints) {
    if (!close(p, far)) continue
    const alpha = legible(p, state.time, hunter)
    if (alpha < 0.04) continue
    const { tint, rim } = hollow[p.soil] ?? plain
    out.put(footFrame(p.foot), p, {
      size: p.size,
      flip: p.left,
      tint,
      alpha,
      rim: rim * alpha,
      far,
    })
  }
  if (gore <= 0) return
  const sight = hunter ? range.hunter : 16
  for (const m of state.marks) {
    if (!close(m, sight)) continue
    const r = (m.r + 0.05) * (gore < 1 ? 0.6 : 1),
      { tint, alpha } = stain(m.kind, state.time - m.t),
      // 位置から決め、古い跡が消えて並びがずれても形を変えない。
      vary = chance(Math.round(m.x * 24), Math.round(m.y * 24), 5)
    out.put(blotFrame(r < 0.13 ? 0 : r < 0.2 ? 1 : r < 0.32 ? 2 : 3, vary > 0.5 ? 1 : 0), m, {
      size: 0.8 + ((vary * 2) % 1) * 0.5,
      flip: false,
      tint,
      alpha,
      rim: 0,
      far: sight,
    })
  }
}
