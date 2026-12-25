import { clamp, smooth } from '../core/math.ts'
import type { Cue, Hearing } from './cue.ts'

export type Spot = {
  // 画面の上での向き。0が右、増えるほど時計回り（π/2 が下＝手前）。
  turn: number
  far: number
  gain: number
  // 左右（-1〜1）と、手前側にある度合い（0〜1）。
  pan: number
  behind: number
  // 残す高さの上限と下限（Hz）。
  low: number
  high: number
  // 残響へ送る割合。
  wet: number
  // 上の階なら1、下の階なら-1。
  floor: number
}
// 一つの階の高さの目安。これより差があれば、床を隔てているとみなす。
const storey = 1.9

export type Reach = 'world' | 'wide' | 'screen'

// 音の届く距離から、その場所での大きさを決める。届く距離の端では0にする。
export function fall(far: number, loud: number) {
  const reach = Math.max(3, loud)
  const size = clamp((reach / 15) ** 0.38, 0.5, 1.5)
  const near = 1 / (1 + (far / (2.2 + reach * 0.13)) ** 1.35)
  return size * near * (1 - smooth(reach * 0.75, reach * 1.35, far))
}

export function locate(h: Hearing, cue: Cue, reach: Reach = 'world'): Spot {
  if (reach === 'screen')
    return {
      turn: 0,
      far: 0,
      gain: 1,
      pan: 0,
      behind: 0,
      low: 20000,
      high: 10,
      wet: 0,
      floor: 0,
    }
  const dx = cue.x - h.x
  const dy = cue.y - h.y
  const dz = cue.z - h.z
  const flat = Math.hypot(dx, dy)
  const far = Math.hypot(flat, dz * 1.4)
  const c = Math.cos(h.right)
  const s = Math.sin(h.right)
  const across = dx * c + dy * s
  const down = dy * c - dx * s
  // すぐ足元の音は、向きを付けずに中央で鳴らす。
  const spread = flat / (flat + 1.1)
  const covered = h.indoors || h.under || (cue.muffle ?? 0) > 0.25
  const floor = covered && cue.stuff !== 'ceiling' && Math.abs(dz) > storey ? Math.sign(dz) : 0
  const muffle = clamp((cue.muffle ?? 0) + (floor ? 0.35 : 0))
  // 遠いほど高い音から失われる。壁は低い音だけを通す。
  const airy = 17000 / (1 + far / 26)
  const wall = 340 + 16000 * (1 - muffle) ** 3.2
  if (reach === 'wide') {
    // 地鳴りや雷は遠くても聞こえ、向きも緩くだけ付ける。
    return {
      turn: Math.atan2(down, across),
      far,
      gain: 0.62 + 0.38 / (1 + far / 45),
      pan: (across / (flat + 14)) * 0.6,
      behind: clamp(down / (flat + 14)) * 0.5,
      low: Math.min(15000 / (1 + far / 120), 900 + 14000 * (1 - muffle) ** 2),
      high: 20,
      wet: 0.45,
      floor: 0,
    }
  }
  return {
    turn: Math.atan2(down, across),
    far,
    gain: fall(far, cue.loud) * (1 - 0.42 * muffle),
    pan: flat ? (across / flat) * spread * 0.94 : 0,
    behind: flat ? clamp(down / flat) * spread : 0,
    low: Math.max(320, Math.min(airy, wall)),
    // 上の階の音は床板だけを伝い、下の階の音は低く残る。空の音は細い。
    high: floor > 0 ? 105 : !covered && dz > 6 ? 140 : 18,
    wet: clamp(0.12 + far / 38 + muffle * 0.18, 0, 0.75),
    floor,
  }
}

// 残す順番。危険な音は遠くても、危険のない近い音より先に残す。
export const rank = (danger: number, gain: number) => danger * 1.6 + Math.min(1, gain)

export type Room = 'open' | 'trees' | 'street' | 'room' | 'stone' | 'mine' | 'flesh' | 'title'
export function room(h: Pick<Hearing, 'region' | 'indoors' | 'under'>): Room {
  if (h.region === 'title' || h.region.startsWith('end')) return 'title'
  if (h.region === 'heart') return 'flesh'
  if (h.under) return h.region === 'mine' ? 'mine' : 'stone'
  if (h.indoors) return h.region === 'fortress' ? 'stone' : 'room'
  if (h.region === 'city' || h.region === 'fortress') return 'street'
  return h.region === 'forest' ? 'trees' : 'open'
}
type Shape = {
  s: number
  // 最初の跳ね返り（秒、大きさ）
  early: readonly (readonly [number, number])[]
  late: number
  // 高い音の残り方と、出力の大きさ
  bright: number
  low: number
  out: number
}
export const rooms: Record<Room, Shape> = {
  open: {
    s: 0.9,
    early: [
      [0.09, 0.25],
      [0.21, 0.16],
    ],
    late: 0.12,
    bright: 0.16,
    low: 0,
    out: 0.35,
  },
  // 幹に散る短い響き
  trees: {
    s: 0.8,
    early: [
      [0.031, 0.5],
      [0.053, 0.4],
      [0.088, 0.35],
      [0.13, 0.25],
      [0.19, 0.18],
    ],
    late: 0.2,
    bright: 0.3,
    low: 0,
    out: 0.5,
  },
  // 向かい合う壁の間の往復
  street: {
    s: 1.4,
    early: [
      [0.024, 0.6],
      [0.049, 0.5],
      [0.076, 0.42],
      [0.103, 0.3],
      [0.17, 0.25],
    ],
    late: 0.35,
    bright: 0.4,
    low: 0,
    out: 0.6,
  },
  room: {
    s: 0.45,
    early: [
      [0.007, 0.7],
      [0.013, 0.6],
      [0.019, 0.5],
      [0.027, 0.36],
    ],
    late: 0.6,
    bright: 0.32,
    low: 0.15,
    out: 0.75,
  },
  stone: {
    s: 2.3,
    early: [
      [0.012, 0.5],
      [0.021, 0.5],
      [0.037, 0.42],
      [0.058, 0.35],
    ],
    late: 0.8,
    bright: 0.5,
    low: 0.15,
    out: 0.95,
  },
  mine: {
    s: 3.1,
    early: [
      [0.034, 0.5],
      [0.072, 0.45],
      [0.16, 0.5],
      [0.33, 0.35],
      [0.52, 0.22],
    ],
    late: 0.75,
    bright: 0.2,
    low: 0.4,
    out: 1,
  },
  // 濡れた肉の壁は高い音を吸い、低い音だけを返す
  flesh: {
    s: 2.4,
    early: [
      [0.018, 0.4],
      [0.044, 0.45],
      [0.097, 0.3],
    ],
    late: 0.9,
    bright: 0.07,
    low: 0.8,
    out: 1.25,
  },
  title: {
    s: 4,
    early: [
      [0.05, 0.3],
      [0.13, 0.25],
    ],
    late: 0.8,
    bright: 0.25,
    low: 0.3,
    out: 1,
  },
}
// 残響の波形。左右で違う雑音を減衰させ、時間とともに高域を落とす。
export function echo(
  at: Room,
  rate: number,
  r: () => number,
): [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>] {
  const { s, early, late, bright, low } = rooms[at]
  const make = (side: number) => {
    const out = new Float32Array(Math.round(s * rate))
    let held = 0
    let deep = 0
    let sum = 0
    const start = (early.at(-1)![0] * 0.5 + 0.004) * rate
    for (let i = 0; i < out.length; i++) {
      const age = i / out.length
      const open = Math.max(0.015, bright * (1 - age) ** 1.5)
      const x = r() * 2 - 1
      held += (x - held) * open
      deep += (x - deep) * 0.02
      const y = (held / Math.sqrt(open) + deep * 6 * low) * Math.exp(-6.9 * age)
      out[i] = y * Math.min(1, i / start)
      sum += out[i]! ** 2
    }
    const gain = late / Math.sqrt(sum)
    for (let i = 0; i < out.length; i++) out[i]! *= gain
    for (const [t, g] of early) {
      const n = Math.round(t * (side ? 1.09 : 0.95) * rate)
      const width = Math.max(2, Math.round((rate * 0.0004) / Math.max(0.1, bright)))
      for (let i = 0; i < width; i++) out[n + i]! += (g * 0.5) / Math.sqrt(width)
    }
    return out
  }
  return [make(0), make(1)]
}
