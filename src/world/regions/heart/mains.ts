import { curved } from '../../land.ts'
import type { Pulse } from '../../pulse.ts'
import type { Site } from '../../site.ts'

// 島の各地から広間へ来る管。古い管ほど、丁寧に受けてある。
export const core = { x: 1039, y: 267 } as const
const step = Math.PI / 24
// 両手の届く所。手前の骨に隠れないよう、真西から少し手前へ寄せる。
export const palms = { turn: -0.42 } as const
export const beside = (r: number, side = 0) => ({
  x: core.x - Math.cos(palms.turn) * r - Math.sin(palms.turn) * side,
  y: core.y - Math.sin(palms.turn) * r + Math.cos(palms.turn) * side,
})
const mains = [
  { turn: 3 * step, old: true },
  { turn: -step, old: false },
  { turn: -5 * step, old: true },
  { turn: -19 * step, old: true },
  { turn: 21 * step, old: false },
] as const
const out = (turn: number, r: number, side = 0) => ({
  x: core.x + Math.cos(turn) * r - Math.sin(turn) * side,
  y: core.y + Math.sin(turn) * r + Math.cos(turn) * side,
})
// 遠い袋から先にふくらみ、血が心臓へ寄っていくように見える。
const swell = (m: (typeof mains)[number], far: boolean): Pulse => ({
  parts: [m.old ? 'heartSacOld' : 'heartSacNew'],
  cave: 'heart',
  ...out(m.turn, far ? 12.8 : 10.6),
  base: core,
  up: far ? 4.1 : 4.5,
  turn: m.turn,
  size: far ? 0.9 : 1,
  swell: 0.26,
  late: far,
})
const mainPulse: readonly Pulse[] = mains.flatMap((m) => [swell(m, true), swell(m, false)])
// 血は西の口から心臓へ入る。広間の入口の床からも、同じ所へ流れ込む。
const flows = [
  [
    { x: 1024, y: 269 },
    { x: 1028.4, y: 269.4 },
    { x: 1034, y: 269 },
  ],
  [
    { x: 1036.4, y: 283.4 },
    { x: 1030.8, y: 280.6 },
    { x: 1028.6, y: 275.6 },
    { x: 1030.6, y: 271 },
    { x: 1034, y: 269.2 },
  ],
] as const
const rills = flows.flatMap((path, i) => {
  const line = curved(path, 2.7)
  return line.slice(1).map((p, k): Pulse => {
    const a = line[k]!
    return {
      parts: ['heartRill', 'heartRillLit'],
      cave: 'heart',
      x: (a.x + p.x) / 2,
      y: (a.y + p.y) / 2,
      turn: Math.atan2(p.y - a.y, p.x - a.x),
      // 二つの流れは、骨の門で一つになる。
      wait: 0.15 + (i ? k : k + 5) * 0.13,
    }
  })
})
export const heartPulse: readonly Pulse[] = [
  ...mainPulse,
  ...rills,
  {
    parts: ['heartHoldA', 'heartHoldB', 'heartHoldC'],
    cave: 'heart',
    ...core,
    turn: palms.turn,
    wait: 1.45,
  },
]
export function gather(s: Site) {
  for (const { turn, old } of mains)
    s.put(old ? 'heartMainOld' : 'heartMainNew', core.x, core.y, { turn, lit: true })
  const read = (i: number) => {
    const p = out(mains[i]!.turn, 14.2, 2.4)
    return s.at(p.x, p.y)
  }
  s.post('main/old', 'sign', '水盤の縁の字', read(0), {
    text: '「グレンハイムの分。朝と夕に一杯、礼を言ってから」。縁は、額を付けた跡で丸く減っている。',
    reach: 2.2,
  })
  s.post('main/new', 'sign', '管に打った札', read(4), {
    text: '「採取局　七号」。釘の周りだけ、肉が盛り上がって固い。誰かが、薬を塗った布を巻いている。',
    reach: 2.2,
  })
}
