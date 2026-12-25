import { clamp, ease, mix } from '../../../core/math.ts'
import { trait } from '../../../core/rng.ts'
import type { Bob } from '../../core/sway.ts'
import type { Puppet } from '../../core/puppet.ts'
import { add, blend, type Vec } from '../../core/rig.ts'
import type { Dress } from '../../core/volume.ts'
import type { Act, Subject } from '../../subject.ts'

// 四つ足、鳥、翼のある獣の姿勢。前が x、右が y、地面が z=0。脚は [左前, 右前, 左後, 右後]。
export type Four<T> = [T, T, T, T]
export const legs = [0, 1, 2, 3] as const
export type Leg = (typeof legs)[number]
export const sideOf = (i: number) => (i & 1 ? 1 : -1)
// 角度は [前へ倒す, 右へ傾ける, 右へ回す]。
export type Stance = {
  // 背の真ん中の位置と、胸、腰の向き。腰の倒れが負なら背を丸め、後ろ脚を腹の下へ入れる。
  at: Vec
  turn: Vec
  waist: Vec
  // 首の付け根、首の先、頭。倒れは地面に対する角度で、胴が揺れても顔の向きは変わらない。
  neck: Vec
  crest: Vec
  head: Vec
  jaw: number
  // 尾の [下げる, 横へ振る, 先へ行くほど巻く]。
  tail: Vec
  // 脚の先を置く所と、地面に着いた足から離れてそこへ行く度合い。
  feet: Four<Vec>
  loose: Four<number>
  toes: Four<number>
  // 1で力が抜け、手足と首が胴に付いて回る。
  limp: number
}
export const four = <T>(f: (i: Leg) => T): Four<T> => [f(0), f(1), f(2), f(3)]
export const every = (v: number): Four<number> => [v, v, v, v]
export const mixed = (a: Stance, b: Stance, t: number): Stance =>
  t <= 0
    ? a
    : {
        at: blend(a.at, b.at, t),
        turn: blend(a.turn, b.turn, t),
        waist: blend(a.waist, b.waist, t),
        neck: blend(a.neck, b.neck, t),
        crest: blend(a.crest, b.crest, t),
        head: blend(a.head, b.head, t),
        jaw: mix(a.jaw, b.jaw, t),
        tail: blend(a.tail, b.tail, t),
        // 地面に着いていた足は、離れ始めた時に相手の置き場所から始める。
        feet: four((i) => {
          const p = a.loose[i] < 0.01 ? 1 : b.loose[i] < 0.01 ? 0 : t
          return blend(a.feet[i], b.feet[i], p)
        }),
        loose: four((i) => mix(a.loose[i], b.loose[i], t)),
        toes: four((i) => mix(a.toes[i], b.toes[i], t)),
        limp: mix(a.limp, b.limp, t),
      }
export const posed = (a: Stance, more: Partial<Stance>, t = 1): Stance =>
  mixed(a, { ...a, ...more }, t)
// 今の値に足す。
export type Nudge = { [K in keyof Stance]?: Stance[K] extends Vec ? Vec : number }
export function nudge(p: Stance, by: Nudge, t = 1): Stance {
  const out = { ...p }
  for (const k of ['at', 'turn', 'waist', 'neck', 'crest', 'head', 'tail'] as const) {
    const v = by[k]
    if (v) out[k] = add(p[k], [v[0] * t, v[1] * t, v[2] * t])
  }
  if (by.jaw) out.jaw = p.jaw + by.jaw * t
  return out
}

// 足を地面に置いた場所。世界の座標で覚え、体が動いても滑らせない。
export type Hold = {
  at: [number, number]
  // 足が浮いてから着くまでに使う、離れた時の体から見た位置。
  from: [number, number]
  up: boolean
  shuffle: number
}
// 一体ごとの続き。Puppet に置けない四つ足の分だけを、別に覚える。
export type Memo = {
  // 0 が歩き、1 が速足、2 が全力疾走。
  pace: number
  cycle: number
  holds: Hold[]
  last: Stance | undefined
  from: Stance | undefined
  mode: string
  since: number
  span: number
  springs: Record<string, { p: number[]; v: number[] }>
  bobs: Record<string, Bob>
  values: Record<string, number>
}
const memos = new WeakMap<Puppet, Memo>()
export function memoOf(m: Puppet): Memo {
  let k = memos.get(m)
  if (!k)
    memos.set(
      m,
      (k = {
        pace: 0,
        cycle: 1,
        holds: [],
        last: undefined,
        from: undefined,
        mode: '',
        since: -99,
        span: 0.2,
        springs: {},
        bobs: {},
        values: {},
      }),
    )
  return k
}
// 姿勢の種類が変わったら、直前の姿勢から混ぜる。
export function settle(k: Memo, m: Puppet, mode: string, span: number, pose: Stance): Stance {
  if (k.mode !== mode) {
    k.since = k.mode ? m.time : -99
    k.mode = mode
    k.from = k.last
    k.span = span
  }
  const e = ease(clamp((m.time - k.since) / k.span))
  return (k.last = k.from && e < 1 ? mixed(k.from, pose, e) : pose)
}
// ばねで遅れて付いてくる値。首と頭の重さを出す。
export function lag(
  k: Memo,
  key: string,
  to: readonly number[],
  pull: number,
  drag: number,
  dt: number,
): number[] {
  const s = (k.springs[key] ??= { p: [...to], v: to.map(() => 0) })
  const n = Math.ceil(dt / 0.008)
  for (let i = 0; i < n; i++)
    for (let j = 0; j < to.length; j++) {
      s.v[j]! += ((to[j]! - s.p[j]!) * pull - s.v[j]! * drag) * (dt / n)
      s.p[j]! += s.v[j]! * (dt / n)
    }
  return s.p
}
// 目標へ指数的に近づき、描くたびに続きから動く値。
export function drift(k: Memo, key: string, to: number, rate: number, dt: number) {
  const v = k.values[key] ?? to
  return (k.values[key] = v + (to - v) * (1 - Math.exp(-dt * rate)))
}
// 動作の進み具合。w は溜め、h は打つ勢い、r は構えへの戻り、fly は有効時間の割合。
export type Swing = { name: string; w: number; h: number; r: number; fly: number; t: number }
const none: Swing = { name: '', w: 0, h: 0, r: 0, fly: 0, t: 0 }
export function swing(act: Act | undefined, quick = 0.13): Swing {
  if (!act) return none
  const { name, t, wind, hit, rest } = act
  const past = t - wind
  return {
    name,
    t,
    // 溜めの終わりは止まって見せ、そこから一気に出す。
    w: ease(clamp(t / Math.max(0.03, wind * 0.72))),
    h: 1 - (1 - clamp(past / Math.max(0.04, Math.min(quick, hit || quick)))) ** 2,
    r: ease(clamp((past - hit - rest * 0.22) / Math.max(0.05, rest * 0.78))),
    fly: clamp(past / Math.max(0.05, hit)),
  }
}
// 構え、溜め、打ち、構えの順に混ぜる。
export const struck = (base: Stance, k: Swing, wind: Stance, hit: Stance) =>
  mixed(mixed(mixed(base, wind, k.w), hit, k.h), base, k.r)

// 打たれた跳ねと、よろめき。
export function jolted(p: Stance, s: Subject, m: Puppet, tall: number): Stance {
  const h = clamp(1 - (s.hurt ?? 9) / 0.42) ** 1.6
  const side = m.seed % 2 ? 1 : -1
  let out = p
  if (h > 0.01)
    out = nudge(
      out,
      {
        at: [-0.12 * tall, 0.1 * side * tall, -0.09 * tall],
        turn: [-0.18, 0.28 * side, -0.25 * side],
        waist: [-0.35, 0, -0.4 * side],
        neck: [-0.45, 0.3 * side, 0.9 * side],
        crest: [-0.3, 0, 0.9 * side],
        head: [-0.4, 0.5 * side, 1.1 * side],
        jaw: 0.5,
      },
      h,
    )
  const loose = clamp((s.stagger ?? 0) / 0.3)
  if (loose > 0) {
    const sway = Math.sin(m.time * 7 + m.seed)
    out = nudge(
      out,
      {
        at: [-0.04 * tall, 0.1 * sway * tall, -0.17 * tall],
        turn: [0.16, 0.22 * sway, 0.1 * sway],
        waist: [-0.2, 0.1 * sway, 0.3 * sway],
        neck: [0.45, 0.2 * sway, 0.3 * sway],
        crest: [0.35, 0.2 * sway, 0.4 * sway],
        head: [0.3, 0.3 * sway, 0.4 * sway],
        jaw: 0.25,
      },
      loose,
    )
  }
  return out
}
// 倒れる側。打たれた向きが分かれば、そちらへ倒す。
export const sideFell = (s: Subject) =>
  s.fell === undefined ? (s.seed & 1 ? 1 : -1) : Math.sin(s.fell - s.facing) >= 0 ? 1 : -1
// 脚が抜け、横へ倒れて床で一度弾む。half は胴の半分の幅、reach は投げ出した脚の長さ。
export function toppled(
  base: Stance,
  s: Subject,
  since: number,
  o: { half: number; reach: number; fore: number; hind: number; still?: boolean },
): Stance {
  const side = sideFell(s),
    q = (n: number) => trait(s.seed, n) - 0.5
  const buckle = ease(clamp(since / 0.3)),
    tip = clamp((since - 0.15) / 0.4)
  const bounce = tip >= 1 ? Math.max(0, Math.sin(clamp((since - 0.55) / 0.26) * Math.PI)) : 0
  // 倒れた後も、しばらく脚だけが引きつる。
  const kick = o.still
    ? 0
    : Math.max(0, Math.sin((since - 0.9) * 9)) * clamp((2.4 - since) / 1.5) * (since > 0.9 ? 1 : 0)
  const knelt = nudge(base, {
    at: [0.05 * o.reach, 0.1 * side * o.reach, -0.42 * o.reach],
    turn: [0.25, 0.25 * side, 0],
    neck: [0.5, 0, 0.2 * side],
    crest: [0.6, 0, 0.2 * side],
    head: [0.5, 0.2 * side, 0],
  })
  const down: Stance = {
    at: [0, side * o.reach * 0.35, o.half * (1 + 0.35 * bounce)],
    turn: [0.03 * q(3), side * (1.48 - 0.1 * bounce), 0.4 * q(4)],
    waist: [-0.15 + 0.5 * q(5), 0.12 * side, 0.1 * side],
    neck: [0.25 + 0.9 * q(6), 0, side * (0.22 - 0.3 * bounce)],
    crest: [0.35 + 0.9 * q(6), 0, side * 0.3],
    head: [0.5 + 0.9 * q(6), 0.3 * q(8), side * 0.28],
    jaw: 0.32,
    tail: [0.4 + q(7), side * 0.3, 0.2],
    feet: [
      [o.fore + o.reach * (0.32 + 0.5 * q(9)), -0.02, -o.reach * (0.86 - 0.1 * kick)],
      [o.fore + o.reach * (0.05 + 0.5 * q(10) + 0.12 * kick), 0.02, -o.reach * 0.78],
      [-o.hind + o.reach * (0.12 + 0.6 * q(11)), -0.02, -o.reach * (0.9 - 0.16 * kick)],
      [-o.hind - o.reach * (0.2 + 0.5 * q(12) - 0.16 * kick), 0.02, -o.reach * 0.84],
    ],
    loose: every(1),
    toes: every(0.5),
    limp: 1,
  }
  return mixed(mixed(base, knelt, buckle), down, tip * tip)
}
export const worn = (own: Dress, s: Subject): Dress => ({
  ...own,
  fade: s.fade ?? 1,
  seed: s.seed % 97,
  flash: (s.hurt ?? 9) < 0.09 ? 0.6 : 0,
  gore: 0.02 + clamp(s.gore ?? 0) * 0.45,
  wet: Math.max(own.wet ?? 0, clamp(s.wet ?? 0)),
})
