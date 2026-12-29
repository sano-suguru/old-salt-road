import { clamp, dist, toward, wrap } from '../../core/math.ts'
import type { Pos } from '../../world/site.ts'
import { bleeding } from '../hurt.ts'
import { foeOf, isAnimal, isDead, type FoeDef } from '../data/foes.ts'
import type { Game } from '../game.ts'
import { lightAt } from '../lamps.ts'
import { isNight, rate, stageOf, type Foe } from '../state.ts'

// 戸を破ろうとする音の主に付ける印。
export const pounding = 'door/'
// 帰って来た家の主は、前しか見ていない。正面に立つか、触れるか、大きな音を立てた時だけ気づく。
const heedless = (f: Foe) => !!f.form['own'] && (f.form['step'] ?? 0) >= 2 && f.mind !== 'chase'
const unseen = (f: Foe, p: { x: number; y: number }) =>
  dist(f, p) > 0.7 && (Math.abs(wrap(toward(f, p) - f.facing)) > 0.8 || dist(f, p) > 2.6)
// 目、耳、鼻、神の血への反応。何を知っているかだけを決め、どう動くかは決めない。
export type View = {
  // 主人公が見えているか、主人公までの距離、狙う相手。
  sees: boolean
  d: number
  target: (Pos & { id: string; r: number; tall: number }) | undefined
  // この tick に初めて物音を聞いた。
  heard: boolean
}
// 主人公の見つかりやすさ。明るさ、姿勢、草、動きで決まる。
export function exposure(g: Game) {
  const h = g.state.hero
  if (h.dead !== undefined) return 0
  const light = lightAt(g, h),
    foot = g.space.footing(h)
  let v = 0.16 + 0.84 * Math.min(1, light * 1.15)
  if (h.left?.id === 'torch' && h.left.loaded !== false) v = Math.max(v, 1.15)
  if (h.crouch) v *= 0.62 * (1 - foot.cover)
  else v *= 1 - foot.cover * 0.35
  if (h.speed < 0.2) v *= 0.85
  else if (h.running) v *= 1.2
  if (h.cls === 'hunter' && h.crouch) v *= 0.85
  if (h.right?.coat) v = Math.max(v, 0.5)
  if (h.hidden) v *= 0.05
  const { weather } = g.state
  if (!h.layer && weather.kind === 'fog') v *= 0.6
  if (!h.layer && weather.kind === 'storm') v *= 0.75
  return v
}
// 昼の死者が気づく、寄り始める、襲う、諦める距離（m）。
export const span = {
  watch: 10,
  stalk: 6,
  strike: 3,
  quit: 9,
  // 持ち場を離れる距離。門番は、槍の届く所までしか出ない。
  roam: 13,
  post: 4,
} as const
// 昼の死者は鈍い。地下は昼でも暗いので、夜と同じに動く。
export const drowsy = (g: Game, f: Foe) => isDead(f.kind) && !f.layer && !isNight(g.state)
// 後ろから見ているか。
export const behind = (f: Foe, p: { x: number; y: number }) =>
  Math.abs(wrap(toward(f, p) - f.facing)) > 1.9
// 物音の聞こえる距離に掛ける割合。しゃがんで歩く音は、耳元まで来ないと届かない。
// 仕事をしている昼の死者は、歩く足音にも手を止めない。鐘、大槌、銃の音は、昼でもよく届く。
const blast = 16
const muted = (g: Game, f: Foe, n: { loud: number; by: string }, dull: boolean) => {
  if (dull && n.loud >= blast) return 0.75
  if (n.by !== 'hero' || !isDead(f.kind) || f.mind === 'chase') return dull ? 0.5 : 1
  // 物音を調べている者は、手を止めて耳を澄ましている。
  return (
    (dull && f.mind !== 'wary' ? (g.state.hero.running ? 0.5 : 0.32) : 1) * (n.loud < 3.3 ? 0.4 : 1)
  )
}
// 血の匂いが届く距離。
const scentOf = (g: Game, d: FoeDef) => {
  const h = g.state.hero
  return (
    (d.smell ?? 0) *
    (stageOf(h.vein) * 0.16 +
      (h.cls === 'robber' ? 0.14 : 0) +
      Math.min(0.5, bleeding(h) * 0.5) +
      (h.right?.coat ? 0.4 : 0) +
      (h.soaked > g.state.time ? 1.6 : 0))
  )
}
const rivals: Partial<Record<string, (kind: string) => boolean>> = {
  wolf: (k) => isDead(k) || k === 'hound' || k === 'ghoul',
  ghoul: (k) => k === 'walker' || k === 'crawler',
  stag: (k) => !isAnimal(k) && k !== 'stag',
  hound: (k) => k === 'hare' || k === 'hen',
  wyvern: (k) => isDead(k),
  bowel: (k) => isDead(k),
  deserter: (k) => isDead(k) || k === 'ghoul' || k === 'hound' || k === 'wolf',
  basilisk: (k) => isDead(k),
}
// 争う相手か。確定した攻撃は、相手を変えても向きを変えない。
export const hostile = (a: Foe, b: Foe) =>
  a.kind !== b.kind &&
  (!!rivals[a.kind]?.(b.kind) || !!rivals[b.kind]?.(a.kind)) &&
  !(a.band && a.band === b.band)
export function sense(g: Game, f: Foe, d: FoeDef): View {
  const h = g.state.hero,
    away = dist(f, h)
  const view: View = { sees: false, d: away, target: undefined, heard: false }
  const day = drowsy(g, f),
    dull = day && f.mind !== 'chase' && f.mind !== 'notice',
    // 壁を向いて眠る者は、姿を見ない。
    sleeps = dull && d.brain === 'runner' && f.mind !== 'wary'
  if (h.dead === undefined && f.layer === h.layer && !g.state.after) {
    const eye = { x: f.x, y: f.y, z: f.z + (f.aloft ?? 0) + d.tall * 0.85 },
      body = { x: h.x, y: h.y, z: h.z + (h.crouch ? 0.75 : 1.35) }
    const chasing = f.mind === 'chase'
    let range = d.sight * g.shown * (chasing ? 1.5 : 1)
    // 塀や屋根の上に立つ姿は、空を背にして目に付く。
    const above = h.z - f.z - 1.6
    if (above > 0 && !h.crouch && !h.layer && !g.site.room(h))
      range *= 1 + Math.min(0.5, above * 0.12)
    // 寝かされた者は、枕元まで来た者にだけ気づく。
    if (day && f.form['fixed'] && !chasing) range = Math.min(range, 2.6)
    else if (day && d.brain !== 'runner') range = span.watch * Math.min(1.2, g.shown * 1.1)
    if (sleeps) range = 0
    // 神の血の匂いは、死者を振り向かせる。
    const scent = scentOf(g, d) * (dull ? 0.35 : 1)
    // 空から見下ろす者は、輪を描いていても獲物から目を離さない。
    const wide =
        !chasing && f.mind !== 'watch' && f.mind !== 'stalk' ? 1.25 : d.size === 'air' ? 3.2 : 1.9,
      front = Math.abs(wrap(toward(f, h) - f.facing)) < wide
    // しゃがんで背後に付けば、触れる近さでも気づかれない。
    const soft = h.crouch && !chasing && (d.helmed || (isDead(f.kind) && behind(f, h)))
    const close = away < d.r + 1 && !h.hidden && !soft
    if ((away < range && front) || close) {
      if (!(heedless(f) && unseen(f, h)) && g.space.ray(f.layer, eye, body) > 0.97) view.sees = true
    }
    if (view.sees) {
      const k = clamp(1 - away / Math.max(range, 1.8))
      f.aware = Math.min(
        1,
        f.aware + (dull ? 0.03 + k * 0.05 : 0.018 + k * 0.12) * (h.crouch ? 0.7 : 1),
      )
      f.seen = { layer: h.layer, x: h.x, y: h.y, z: h.z, t: g.tick }
      f.target = 'hero'
    } else if (away < scent && g.tick % 15 === f.seed % 15) {
      f.aware = Math.min(1, f.aware + 0.1)
      if (f.aware > 0.5) {
        f.seen = { layer: h.layer, x: h.x, y: h.y, z: h.z, t: g.tick }
        f.target = 'hero'
        view.heard = true
      }
    } else f.aware = Math.max(0, f.aware - (chasing ? 0.0022 : 0.005))
  } else f.aware = Math.max(0, f.aware - 0.006)
  if (d.hear)
    for (const n of g.state.noises) {
      if (n.by === f.id || n.layer !== f.layer) continue
      // 戸を破る音はほかの死者を呼ぶが、もう追っている者は相手から気を逸らさない。
      const pounds = n.by.startsWith(pounding)
      if (pounds && f.mind === 'chase') continue
      if (d.helmed && f.mind !== 'chase' && n.loud < 2.4) continue
      const own = n.by !== 'hero' && n.by !== '' && !pounds && !n.by.startsWith('folk')
      if (own && !rivals[f.kind]) continue
      let far = n.loud * d.hear * muted(g, f, n, dull)
      const s = Math.hypot(n.x - f.x, n.y - f.y)
      if (s > far || (sleeps && n.loud < 8 && s > 1.4)) continue
      if (Math.abs(n.z - f.z) > 1.8) far *= 0.62
      // 戸や壁越しの音は、すぐ外にいる者にも弱まって届く。
      if (g.space.ray(f.layer, { ...f, z: f.z + 1.2 }, { x: n.x, y: n.y, z: n.z + 0.8 }) < 0.95)
        far *= 0.6
      if (s > far) continue
      const near = 1 - s / far
      f.aware = Math.min(1, f.aware + 0.12 + near * 0.5)
      // 遠くでも、手を止めて見に行く。
      if (dull && n.loud >= blast) f.aware = Math.max(f.aware, 0.4)
      // 音だけでは、おおよその場所しか分からない。
      const slack = (1 - near) * 2.4,
        r = g.random('ear')
      if (!view.sees)
        f.seen = {
          layer: n.layer,
          x: n.x + (r() - 0.5) * slack,
          y: n.y + (r() - 0.5) * slack,
          z: n.z,
          t: g.tick,
        }
      if (n.by === 'hero') f.target = 'hero'
      view.heard = true
    }
  // 狙う相手。近くの争う相手がいれば、そちらへ向くこともある。
  if (h.dead === undefined && f.target === 'hero' && f.seen && g.tick - f.seen.t < 2 * rate)
    view.target = { ...(view.sees ? h : f.seen), id: 'hero', r: 0.3, tall: 1.7 }
  if (rivals[f.kind]) {
    let best = view.sees ? away * 0.55 : 9
    for (const o of g.active) {
      if (
        o === f ||
        o.dead !== undefined ||
        o.layer !== f.layer ||
        o.form['hidden'] ||
        !hostile(f, o)
      )
        continue
      const s = dist(f, o)
      if (
        s < best &&
        Math.abs(o.z - f.z) < 1.5 &&
        g.space.ray(f.layer, { ...f, z: f.z + 1 }, { x: o.x, y: o.y, z: o.z + 0.8 }) > 0.95
      ) {
        best = s
        const od = foeOf(o.kind)
        view.target = { layer: o.layer, x: o.x, y: o.y, z: o.z, id: o.id, r: od.r, tall: od.tall }
      }
    }
  }
  return view
}
// 火を嫌う者が感じる火の近さ（0〜1）。
export function heat(g: Game, p: Pos, r = 5) {
  let v = 0
  for (const l of g.lamps) {
    if (l.layer !== p.layer || !['fire', 'torch', 'blaze'].includes(l.kind)) continue
    const d = Math.hypot(l.x - p.x, l.y - p.y)
    if (d < r) v = Math.max(v, 1 - d / r)
  }
  return v
}
