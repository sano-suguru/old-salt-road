import { clamp, mix } from '../../core/math.ts'
import { blend, type Vec } from '../core/rig.ts'
import type { Act } from '../subject.ts'
import { curve, path, type Rows } from './curve.ts'
import { hold, type Stance, type Stroke } from './stroke.ts'

// 弓を引く、放つ、次の矢を抜く動き。
const reloadAt = 24
const lane = 0.1
const carried = {
  hand: [0.12, -0.31, 0.93],
  dir: [0.9, 0.06, -0.42],
  up: [0.42, 0, 0.9],
} as const satisfies Record<string, Vec>
const aimed: Vec = [0.61, lane, 1.4]
const nock: Vec = [0.45, lane + 0.01, 1.4]
const anchor: Vec = [0.03, lane + 0.03, 1.43]
// 放った手は後ろへ抜け、右肩の矢筒から次の矢を取って弦へ運ぶ。
const loosed: Rows = [
  [0, ...anchor],
  [2.5, -0.2, 0.3, 1.4],
  [6, -0.16, 0.3, 1.56],
  [9.5, -0.13, 0.17, 1.66],
  [12, -0.1, 0.22, 1.72],
  [17, 0.22, 0.2, 1.46],
  [reloadAt, ...nock],
]
const spent: Rows = [loosed[0]!, loosed[1]!, loosed.at(-1)!]
const bow: Rows = [
  [0, ...aimed],
  [3, 0.64, lane - 0.02, 1.38],
  [10, 0.52, lane - 0.1, 1.2],
  [16, 0.5, lane - 0.06, 1.22],
  [reloadAt, ...aimed],
]
// 弓は放した反動で前へ倒れ、矢をつがえる間は寝かせる。
const cant: Rows = [
  [0, 0, 0],
  [3, 0.35, 0.1],
  [10, 0.1, 0.75],
  [17, 0, 0.6],
  [reloadAt, 0, 0.12],
]
// 狙う高さに合わせて、両腕を肩の高さを中心に回す。
export const pitched = ([x, y, z]: Vec, pitch: number, about = 1.36): Vec => {
  const c = Math.cos(pitch),
    q = Math.sin(pitch)
  return [x * c - (z - about) * q, y, about + x * q + (z - about) * c]
}
const span = (act: Act) => Math.max(0.01, act.wind + act.hit + act.rest)

// free は下げた右手の位置、deep は構えの深さ。draw は power を引いた深さとし、
// loose と reload は動作の全体を、放してから次をつがえるまでの一続きに写す。
export function archery(act: Act | undefined, free: Vec, deep: number, nocked: boolean): Stroke {
  const pitch = act?.pitch ?? 0
  let since: number | undefined
  if (act?.name === 'loose') since = Math.min(6, (act.t / span(act)) * 6)
  if (act?.name === 'reload') since = 6 + clamp(act.t / span(act)) * (reloadAt - 6)
  const pull = act?.name === 'draw' && nocked ? clamp(act.power ?? act.t / span(act)) : 0
  // 引き始めは速く、頬の近くでゆっくり止める。
  const draw = 1 - (1 - pull) ** 2
  // 矢が尽きたら矢筒へは手を伸ばさず、弦の横へ戻す。
  const right =
    since === undefined ? blend(nock, anchor, draw) : path(nocked ? loosed : spent, since, nock)
  const left = since === undefined ? aimed : path(bow, since, aimed)
  const [fall, slant] = since === undefined ? [0, 0.12 * (1 - draw)] : curve(cant, since)
  const dir: Vec = [Math.cos(pitch - fall!), 0, Math.sin(pitch - fall!)]
  const up: Vec = [-dir[2] * Math.cos(slant!), Math.sin(slant!), dir[0] * Math.cos(slant!)]
  const strain = since === undefined ? draw : Math.max(0, 1 - since / 5)
  return {
    hand: blend(free, pitched(right, pitch), deep),
    blade: blend(carried.dir, dir, deep),
    left: blend(carried.hand, pitched(left, pitch), deep),
    both: 1,
    pinch: deep,
    bow: {
      draw: since === undefined ? draw * deep : 0,
      arrow: nocked && deep > 0.4 && (since === undefined || since > 11),
      up: blend(carried.up, up, deep),
    },
    body: hold({
      weight: deep,
      turn: (0.8 + 0.22 * strain) * deep,
      lean: (-0.02 - 0.07 * strain) * deep,
      side: 0.03 * deep,
      ahead: 0.05 * deep,
      dip: (0.05 + 0.035 * strain) * deep,
      left: [0.27, 0, 0],
      right: [-0.2, 0, 0],
    }),
  }
}

// 弩。ふだんは腰の前に斜めに抱え、構えると台尻を右肩へ当てて頬を寄せる。
const cradled: Stance = {
  hand: [0.12, 0.2, 0.96],
  blade: [0.72, -0.62, 0.3],
  edge: [0.62, 0.72, 0],
}
const shoulderAt: Vec = [0.12, 0.13, 1.33]
// 足で先の輪を踏み、背を伸ばして両手で弦を引き上げ、矢を溝へ置く。
const crank: Rows = [
  [0, 0.2, 0.14, 1.1],
  [6, 0.3, 0.04, 0.72],
  [11, 0.3, 0.02, 0.5],
  [17, 0.27, 0.02, 0.56],
  [27, 0.2, 0.03, 0.96],
  [31, 0.24, 0.02, 0.98],
  [38, 0.02, 0.3, 0.92],
  [45, 0.24, 0.02, 1.02],
  [52, 0.22, 0.1, 1.14],
]
const stoop: Rows = [
  [0, 0, 0.1, 0, 0, 0.02],
  [7, 0, 0.8, 0, 0, 0.16],
  [13, 0, 1, 0, 0.02, 0.2],
  [18, 0, 0.85, 0, 0, 0.12],
  [27, 0, 0.18, 0, -0.04, 0],
  [32, 0, 0.3, 0, 0, 0.03],
  [40, 0.3, 0.26, 0, 0, 0.04],
  [52, 0, 0.1, 0, 0, 0.02],
]
const down: Rows = [
  [0, 0.7, -0.4, 0.3],
  [7, 0.15, 0, -0.98],
  [30, 0.12, 0, -0.99],
  [36, 0.6, -0.2, -0.6],
  [52, 0.8, -0.3, 0.3],
]
const grip: Rows = [
  [0, 0.12, 0.2, 0.98],
  [7, 0.24, 0.02, 1.02],
  [30, 0.24, 0.02, 1.02],
  [37, 0.2, 0.16, 1],
  [52, 0.12, 0.2, 1],
]
export function crossbow(
  act: Act | undefined,
  deep: number,
  nocked: boolean,
): Stroke & { loaded: boolean; cocked: number } {
  const pitch = act?.pitch ?? 0
  if (act?.name === 'reload') {
    const t = clamp(act.t / span(act)) * 52
    const [turn, lean, side, ahead, dip] = curve(stoop, t)
    const stock = path(grip, t, cradled.hand)
    // 踏んでいる間は弩が主役で、右手は弦と矢の間を行き来する。
    return {
      hand: path(crank, t, cradled.hand),
      blade: path(down, t, cradled.blade),
      edge: [0, 1, 0],
      left: stock,
      both: 1,
      loaded: t > 43,
      cocked: clamp((t - 16) / 10),
      body: hold({
        weight: clamp(Math.min(t / 6, (52 - t) / 6)),
        turn: turn!,
        lean: lean!,
        side: side!,
        ahead: ahead!,
        dip: dip!,
        left: [0.3, 0, 0],
        right: [-0.06, 0, 0],
      }),
    }
  }
  const since = act?.name === 'loose' ? act.t * 30 : 99
  const kick = since < 14 ? Math.sin(Math.min(1, since / 14) ** 0.5 * Math.PI) : 0
  const dir: Vec = [Math.cos(pitch + kick * 0.12), 0, Math.sin(pitch + kick * 0.12)]
  const hand = pitched([shoulderAt[0] - kick * 0.05, shoulderAt[1], shoulderAt[2]], pitch)
  const fore = pitched([0.46 - kick * 0.05, 0.07, 1.33], pitch)
  return {
    hand: blend(cradled.hand, hand, deep),
    blade: blend(cradled.blade, dir, deep),
    edge: blend(cradled.edge!, [0, 1, 0], deep),
    left: blend([0.36, -0.02, 1.06], fore, deep),
    both: 1,
    loaded: nocked && act?.name !== 'loose',
    cocked: nocked && act?.name !== 'loose' ? 1 : 0,
    body: hold({
      weight: deep,
      turn: 0.55 * deep,
      lean: mix(0, 0.1 - kick * 0.12, deep),
      ahead: (0.06 - kick * 0.04) * deep,
      dip: 0.07 * deep,
      left: [0.26, 0, 0],
      right: [-0.2, 0, 0.1],
    }),
  }
}
